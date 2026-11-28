"""Extract ordered text/image evidence. Standard library only; never execute DOCX content."""
import hashlib
import json
import posixpath
import re
import sys
import zipfile
from pathlib import Path
import xml.etree.ElementTree as ET

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
V = '{urn:schemas-microsoft-com:vml}'
REL = '{http://schemas.openxmlformats.org/package/2006/relationships}'

def xml(data):
    if b'<!DOCTYPE' in data.upper() or b'<!ENTITY' in data.upper():
        raise ValueError('Unsupported XML entity declaration')
    return ET.fromstring(data)

def extract(source, output):
    output = Path(output).resolve()
    output.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(source) as archive:
        entries = archive.infolist()
        if len(entries) > 10000 or sum(i.file_size for i in entries) > 200 * 1024 * 1024:
            raise ValueError('DOCX exceeds extraction limit')
        if len({i.filename for i in entries}) != len(entries):
            raise ValueError('Duplicate ZIP entries')
        for item in entries:
            if item.filename.startswith('/') or '\\' in item.filename or '..' in item.filename.split('/'):
                raise ValueError('Unsafe ZIP entry')
        if archive.getinfo('word/document.xml').file_size > 20 * 1024 * 1024:
            raise ValueError('Document XML exceeds extraction limit')
        document = xml(archive.read('word/document.xml'))
        rels = {}
        if 'word/_rels/document.xml.rels' in archive.namelist():
            for rel in xml(archive.read('word/_rels/document.xml.rels')):
                rels[rel.attrib['Id']] = rel.attrib
        assets, occurrences, blocks, warnings = {}, [], [], []
        section = 'document'
        scene_hint = None
        body = document.find(W + 'body')
        if body is None:
            raise ValueError('Missing document body')
        parents = {child: parent for parent in body.iter() for child in parent}
        for p in body.iter(W + 'p'):
            ancestor = parents.get(p)
            nested = False
            while ancestor is not None:
                if ancestor.tag == W + 'p': nested = True; break
                ancestor = parents.get(ancestor)
            if nested: continue  # outer paragraph already includes text-box content
            text = ''.join(n.text or '' if n.tag == W + 't' else '\n' if n.tag == W + 'br' else '\t' for n in p.iter() if n.tag in [W + 't', W + 'br', W + 'tab'])
            marker = re.match(r'^\s*(?:cảnh|scene)\s*(\d+)\b', text, re.I)
            style = p.find('./' + W + 'pPr/' + W + 'pStyle')
            if marker or (style is not None and re.match(r'Heading[1-6]', style.attrib.get(W + 'val', ''), re.I)):
                section = f'section-{len(blocks)+1:03d}'
                scene_hint = int(marker.group(1)) if marker else None
            parts = []
            for n in p.iter():
                if n.tag == W + 't':
                    if n.text: parts.append({'type': 'text', 'text': n.text})
                elif n.tag in [W + 'br', W + 'tab']:
                    parts.append({'type': 'text', 'text': '\n' if n.tag == W + 'br' else '\t'})
                elif n.tag in [A + 'blip', V + 'imagedata']:
                    rid = n.attrib.get(R + 'embed') or n.attrib.get(R + 'id') or n.attrib.get(R + 'link')
                    rel = rels.get(rid)
                    if not rel or rel.get('TargetMode') == 'External':
                        warnings.append(f'External/missing image relationship {rid}; image not downloaded')
                        continue
                    target = posixpath.normpath(posixpath.join('word', rel['Target']))
                    if not target.startswith('word/media/') or target not in archive.namelist():
                        warnings.append(f'Missing/unsupported embedded image {rid}')
                        continue
                    ext = Path(target).suffix.lower()
                    if ext not in ['.png', '.jpg', '.jpeg', '.webp', '.gif']:
                        warnings.append(f'Unsupported image format {ext}: {rid}')
                        continue
                    data = archive.read(target)
                    digest = hashlib.sha256(data).hexdigest()
                    aid = 'image-' + digest[:16]
                    filename = aid + ext
                    destination = output / filename
                    if destination.is_symlink(): raise ValueError('Image destination is a symlink')
                    if destination.exists() and destination.read_bytes() != data: raise ValueError('Image file conflict')
                    destination.write_bytes(data)
                    assets[aid] = {'id': aid, 'src': 'document-images/' + filename, 'sha256': digest, 'bytes': len(data)}
                    occurrence = {'id': f'placement-{len(occurrences)+1:03d}', 'assetId': aid, 'blockId': f'block-{len(blocks)+1:03d}', 'sectionId': section, 'sceneHint': scene_hint}
                    occurrences.append(occurrence)
                    parts.append({'type': 'image', 'occurrenceId': occurrence['id'], 'assetId': aid})
            if any(n.tag.endswith('}chart') for n in p.iter()): warnings.append('Embedded chart requires visual review or an exported image')
            if any(n.tag.endswith('}oMath') or n.tag == W + 'txbxContent' for n in p.iter()): warnings.append('Equation/text box requires review; normal text/image order does not preserve its layout or math')
            if not text.strip() and not parts: continue
            blocks.append({'id': f'block-{len(blocks)+1:03d}', 'sectionId': section, 'sceneHint': scene_hint, 'text': text, 'parts': parts})
        if not blocks: raise ValueError('No readable document body; do not continue with an empty script')
        for occurrence in occurrences:
            index = next(i for i, b in enumerate(blocks) if b['id'] == occurrence['blockId'])
            occurrence['nearbyTextBefore'] = next((b['text'] for b in reversed(blocks[:index+1]) if b['sectionId'] == occurrence['sectionId'] and b['text'].strip()), '')
            occurrence['nearbyTextAfter'] = next((b['text'] for b in blocks[index+1:] if b['sectionId'] == occurrence['sectionId'] and b['text'].strip()), '')
        headers = [i.filename for i in entries if re.match(r'word/(header|footer)\d+\.xml$', i.filename)]
        if headers: warnings.append('Headers/footers are not narration; check them manually if they contain required images')
        return {'schemaVersion': 1, 'status': 'needs-review' if warnings else 'ready', 'blocks': blocks, 'assets': list(assets.values()), 'imageOccurrences': occurrences, 'warnings': list(dict.fromkeys(warnings))}

if __name__ == '__main__':
    try:
        print(json.dumps(extract(sys.argv[1], sys.argv[2]), ensure_ascii=True))
    except Exception as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
