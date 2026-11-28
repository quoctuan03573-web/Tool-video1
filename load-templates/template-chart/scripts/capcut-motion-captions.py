"""Opt-in frozen karaoke groups shared with React. No change to legacy exports."""
from copy import deepcopy
from pathlib import Path
import hashlib
import json
import os
import shutil


def add_captions(cc, draft, base, plan, timeline, total):
    relative = plan.get('nativeCaptionTrack', '')
    file = (base / relative).resolve(strict=True)
    if not file.is_relative_to(base) or not relative:
        raise ValueError('Native caption track must be video-local')
    track = json.loads(file.read_text(encoding='utf-8-sig'))
    voice = base / 'public/voice.mp3'
    if track.get('audioSha256') != hashlib.sha256(voice.read_bytes()).hexdigest():
        raise ValueError('Native caption track belongs to a different narration')
    groups = track['segments']
    expected = [w['word'] for w in timeline['words']]
    if [w['text'] for g in groups for w in g['words']] != expected:
        raise ValueError('Native captions do not preserve the approved words')
    font = Path(os.environ.get('WINDIR', 'C:/Windows')) / 'Fonts/timesbd.ttf'
    if not font.is_file():
        raise ValueError('Times New Roman Bold is required')
    frozen_font = base / 'public/fonts/timesbd.ttf'
    frozen_font.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(font, frozen_font)
    theme=plan.get('captionTheme',{})
    rgb=lambda value:[int(value.lstrip('#')[i:i+2],16)/255 for i in (0,2,4)]
    ink = rgb(theme['ink']) if theme.get('ink') else [32/255, 50/255, 57/255]
    teal = rgb(theme['accent']) if theme.get('accent') else [0,108/255,101/255]

    class Caption(cc.TextSegment):
        def __init__(self, group, active, start, end):
            self.active = active
            self.group = group
            self.frozen = '\n'.join(group['lines'])
            super().__init__(self.frozen, cc.Timerange(start, end-start),
                style=cc.TextStyle(size=theme.get('fontSize',46)/6, bold=True, color=tuple(ink), align=1,
                                   auto_wrapping=False, max_line_width=.83),
                clip_settings=cc.ClipSettings(transform_y=1-2*1630/1920))

        def export_material(self):
            material = super().export_material()
            content = json.loads(material['content'])
            template = content['styles'][0]
            styles = []
            cursor = 0
            for i, word in enumerate(self.group['words']):
                # Locate the same Unicode token inside the frozen line breaks.
                begin = self.frozen.find(word['text'], cursor)
                if begin < 0:
                    raise ValueError('Native caption wrapping changed a word')
                stop = begin+len(word['text'])
                style = deepcopy(template)
                style['range'] = [len(self.frozen[:begin].encode('utf-16-le'))//2,
                                  len(self.frozen[:stop].encode('utf-16-le'))//2]
                style['fill']['content']['solid']['color'] = teal if i == self.active else ink
                style['font'] = {'id':'', 'path':frozen_font.as_posix()}
                styles.append(style)
                cursor = stop
            content['styles'] = styles
            material.update(content=json.dumps(content, ensure_ascii=False), font_path=frozen_font.as_posix(),
                            font_name='Times New Roman', font_title='Times New Roman')
            return material

    count = 0
    last_end = 0
    for i, group in enumerate(groups):
        start = round(group['start']*1e6)
        next_start = round(groups[i+1]['start']*1e6) if i+1 < len(groups) else total
        end = min(total, next_start, round((group['end']+theme.get('holdGap',.65))*1e6))
        if start < last_end or end <= start:
            raise ValueError('Native caption group overlap or invalid duration')
        points = sorted({start, end, *[max(start,min(end,round(w[k]*1e6))) for w in group['words'] for k in ('start','end')]})
        for a,b in zip(points,points[1:]):
            if b <= a:
                continue
            mid = (a+b)/2e6
            active = next((j for j,w in enumerate(group['words']) if w['start'] <= mid < w['end']), None)
            draft.add_segment(Caption(group,active,a,b), 'Captions')
            count += 1
        last_end = end
    return {'status':'PASS', 'groups':len(groups), 'segments':count, 'font':'Times New Roman Bold',
            'spelling':'approved-script', 'frozenWrapping':True, 'wordTimesUnchanged':True,
            'plate':'template paper; fixed subtitle safe region' if theme else 'fixed region baked in silent visual layer',
            'wordHighlight':'native teal; per-word yellow background unsupported by this adapter',
            'guiStatus':'PENDING_USER_VALIDATION'}
