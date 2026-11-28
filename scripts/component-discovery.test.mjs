import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {test} from 'node:test';
import {COMPONENT_INDEX, findLocalComponents, loadLocalComponent} from './component-discovery.mjs';
import {runCreateTemplateWorkflow} from './create-template.mjs';

const project = process.cwd();
const intent = 'Cho số liệu hiện dần trên cùng một nền khi lời đọc tới';

test('Vietnamese intent returns a compact local candidate and detail is loaded separately', async () => {
  const candidates = findLocalComponents(project, intent);
  assert.equal(candidates.length, 1);
  const [match] = candidates;
  assert.deepEqual(findLocalComponents(project, 'Cho so lieu hien dan'), candidates);
  assert.deepEqual(findLocalComponents(project, intent, '16:9'), []);
  assert.deepEqual(findLocalComponents(project, 'làm mây bay chậm'), []);
  assert.deepEqual(findLocalComponents(project, 'phân tích số liệu trên cùng một nền'), []);
  assert.equal(match.id, 'synthetic-number-visual');
  assert.equal(match.props, undefined);
  const {component, document} = loadLocalComponent(project, match.id);
  assert.equal(component.exportName, 'NumberVisual');
  assert.equal(component.audio, 'silent');
  assert.ok(document.text.includes(component.exportName));
  const result = await runCreateTemplateWorkflow({mode: 'dry-run', projectRoot: project,
    promptText: 'Tên: test-intent-reuse\r\n' + intent});
  assert.equal(result.ok, true);
  assert.equal(result.spec.slug, 'test-intent-reuse');
  assert.deepEqual(result.spec.localComponentCandidates, candidates);
});

test('preview entries and entries with missing exports never become candidates', () => {
  const scratch = path.join(project, '.test-work');
  fs.mkdirSync(scratch, {recursive: true});
  const fixture = fs.mkdtempSync(path.join(scratch, 'component-discovery-'));
  const index = JSON.parse(fs.readFileSync(path.join(project, COMPONENT_INDEX), 'utf8'));
  const [component] = index.shared.components;
  index.shared.components = [
    {...component, id: 'preview', status: 'preview'},
    {...component, id: 'missing-export', exportName: 'MissingExport'},
  ];
  for (const filename of [COMPONENT_INDEX, component.module]) fs.mkdirSync(path.join(fixture, path.dirname(filename)), {recursive: true});
  fs.writeFileSync(path.join(fixture, COMPONENT_INDEX), JSON.stringify(index));
  fs.copyFileSync(path.join(project, component.module), path.join(fixture, component.module));
  assert.deepEqual(findLocalComponents(fixture, intent), []);
  assert.throws(() => loadLocalComponent(fixture, 'preview'), /unavailable/);
  assert.throws(() => loadLocalComponent(fixture, 'missing-export'), /unavailable/);
});

test('specific effect wording outranks a shared alias and local captions stay discoverable', () => {
  const ids = intent => findLocalComponents(project, intent).map(item => item.id);
  assert.deepEqual(ids('Nhấn vùng giao diện bằng cách quét vùng sáng qua bảng'),
    ['sweeping-spotlight', 'rounded-outline-trace']);
  assert.deepEqual(ids('Nhấn vùng giao diện bằng cách vẽ đường viền quanh thẻ'),
    ['rounded-outline-trace', 'sweeping-spotlight']);
  assert.deepEqual(ids('Phụ đề tiếng Việt tô sáng từng từ'), ['continuous-karaoke-captions']);
  assert.deepEqual(ids('Nhấn tiêu đề bằng nhạc nền'), []);
});

test('web demo discovery exposes a callable capture tool and the camera', () => {
  const request = 'Dựng video dọc minh họa trang kết quả. Khi đọc đến Sig., phóng vào đúng cột đó và vẽ viền quanh ô đang giải thích.';
  const entries = findLocalComponents(project, request);
  const tool = entries.find(item => item.id === 'web-region-capture');
  assert.equal(tool?.kind, 'tool');
  assert.ok(entries.some(item => item.id === 'web-capture-camera'));
  const {component} = loadLocalComponent(project, tool.id);
  assert.equal(component.exportName, 'captureWeb');
  assert.match(component.command, /capture-web\.mjs/);
  assert.deepEqual(findLocalComponents(project,'Ghi trực tiếp cửa sổ SPSS trên máy Windows'), []);
  const edit = 'Chụp bảng kết quả từ trang web, cho camera phóng vào ô cần giải thích và dùng vệt sáng để nhấn vùng trong bảng theo lời đọc.';
  assert.deepEqual(new Set(findLocalComponents(project, edit).map(item => item.id)),
    new Set(['web-region-capture', 'web-capture-camera', 'sweeping-spotlight']));
});
