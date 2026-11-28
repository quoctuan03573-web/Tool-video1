import {searchSemanticAssets, suggestObjectsForNarration} from './semanticAssets.mjs';

const normalize = text =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9.%+-]+/g, ' ')
    .trim();

const INTENT_RULES = [
  {
    intent: 'device-mechanism',
    keywords: ['cau tao', 'nguyen ly', 'thiet bi', 'may loc', 'pin mat troi', 'hoa luoi', 'bom tang ap', 'mang loc', 'bo phan', 'van hanh', 'co che hoat dong'],
    preferredVisualTypes: ['scene-story', 'composition', 'custom'],
    preferredInteractions: ['open', 'reveal-content', 'follow-path', 'move-into'],
  },
  {
    intent: 'process',
    keywords: ['buoc', 'quy trinh', 'trinh tu', 'loc', 'lam sach', 'giai doan', 'chuyen sang', 'dau tien', 'tiep theo'],
    preferredVisualTypes: ['scene-story', 'table', 'process'],
    preferredInteractions: ['pick-up', 'move-into', 'filter', 'connect-flow'],
  },
  {
    intent: 'cause-effect',
    keywords: ['tac dong', 'anh huong', 'dan den', 'gay ra', 'mo hinh', 'hoi quy', 'p value', 'beta', 'r2'],
    preferredVisualTypes: ['model', 'composition', 'bars'],
    preferredInteractions: ['connect-flow', 'highlight', 'transform-into'],
  },
  {
    intent: 'classification',
    keywords: ['phan loai', 'nhom', 'nhan to', 'efa', 'tach biet', 'gom nhom', 'tai chieu'],
    preferredVisualTypes: ['grouping', 'scene-story'],
    preferredInteractions: ['group', 'split-classify', 'split'],
  },
  {
    intent: 'comparison',
    keywords: ['so sanh', 'hon', 'thap hon', 'giua', '5 diem', '7 diem', 'truoc va sau', 'thay vi'],
    preferredVisualTypes: ['bars', 'scene-story', 'table'],
    preferredInteractions: ['weigh-compare', 'reorder', 'highlight'],
  },
  {
    intent: 'growth',
    keywords: ['tang truong', 'tang len', 'suy giam', 'theo thoi gian', 'tien do', 'phan tram', 'duong cong'],
    preferredVisualTypes: ['line', 'bars', 'number'],
    preferredInteractions: ['grow-scale', 'follow-path'],
  },
  {
    intent: 'abstract-metaphor',
    keywords: ['tu duy', 'nhieu loan', 'tap trung', 'tri nho', 'an du', 'can bang', 'niem tin', 'quyet dinh'],
    preferredVisualTypes: ['composition', 'custom', 'scene-story'],
    preferredInteractions: ['transform-into', 'merge', 'expand'],
  },
  {
    intent: 'problem',
    keywords: ['sai lam', 'nguy hiem', 'do vo', 'loi', 'rac', 'hut can', 'tu huy', 'sai 1 ly', 'that bai'],
    preferredVisualTypes: ['scene-story', 'composition', 'table'],
    preferredInteractions: ['scan-detect', 'highlight', 'pick-up'],
  },
];

// Extract candidate object/concept phrases for asset matching
function extractMentionedEntities(text) {
  const candidates = [];
  const norm = normalize(text);
  const phraseBank = [
    'may loc nuoc', 'mang loc ro', 'bom tang ap', 'binh chua', 'voi nuoc', 'cam bien tds',
    'tam pin mat troi', 'bo hoa luoi', 'bien tan', 'cong to dien', 'thiet bi gia dinh',
    'gio hang', 'cua hang', 'ly tra sua', 'khach hang', 'san pham', 'tui tien',
    'dien thoai', 'pin dien thoai', 'o khoa', 'la chan', 'dong ho',
    'laptop', 'spss', 'bang hoi', 'phieu khao sat', 'kinh lup', 'may quet', 'pheu loc', 'thung rac',
    'sach', 'nao bo', 'bong den', 'chiec can', 'nam cham', 'banh rang', 'mam cay',
    'drone', 'stethoscope', 'thermostat',
  ];
  for (const phrase of phraseBank) {
    if (norm.includes(phrase) && !candidates.includes(phrase)) candidates.push(phrase);
  }
  return candidates;
}

function classifyIntent(text) {
  const norm = normalize(text);
  for (const rule of INTENT_RULES) {
    if (rule.keywords.some(kw => norm.includes(kw))) {
      return rule;
    }
  }
  return {
    intent: 'data-evidence',
    preferredVisualTypes: ['composition', 'scene-story', 'bars'],
    preferredInteractions: ['connect-flow', 'highlight'],
  };
}

export function analyzeNarration(scriptBlocks = [], timeline = {}, sourceFacts = []) {
  const blocks = Array.isArray(scriptBlocks) ? scriptBlocks : [];
  const words = (timeline?.captions ?? []).flatMap(c => c.words ?? []);
  const segments = timeline?.segments ?? [];

  return blocks.map((block, index) => {
    const text = String(block.text ?? '');
    const norm = normalize(text);
    const intentRule = classifyIntent(text);
    const mentionedNumbers = [...text.matchAll(/[-+]?\d+(?:[.,]\d+)?%?/g)].map(m => m[0]);
    const matchingFacts = (sourceFacts ?? []).filter(f =>
      text.includes(String(f.value)) || norm.includes(normalize(f.label)),
    );
    const segTiming = segments[index];
    const entities = extractMentionedEntities(text);
    const fallbackSuggestions = suggestObjectsForNarration(text);

    return {
      index,
      id: block.id ?? `block-${index + 1}`,
      text,
      start: segTiming?.start ?? null,
      end: segTiming?.end ?? null,
      wordCount: text.split(/\s+/).filter(Boolean).length,
      intent: intentRule.intent,
      preferredVisualTypes: intentRule.preferredVisualTypes,
      preferredInteractions: intentRule.preferredInteractions,
      mentionedEntities: entities.length ? entities : fallbackSuggestions,
      mentionedNumbers,
      linkedFactIds: matchingFacts.map(f => f.id),
      alignedWordsSample: segTiming
        ? words.filter(w => w.start >= segTiming.start && w.start < segTiming.end).slice(0, 6)
        : [],
    };
  });
}

export function proposeVisualConcepts(analyzedBlocks = [], registryAssets = []) {
  const missingAssets = [];
  const seenMissing = new Set();

  const proposals = analyzedBlocks.map((seg, index) => {
    const prevSeg = index > 0 ? analyzedBlocks[index - 1] : null;
    const assetMatches = [];
    for (const entity of seg.mentionedEntities) {
      const search = searchSemanticAssets(entity, {registryAssets, context: seg.text});
      assetMatches.push(search);
      if (search.missing && search.creationSpec && !seenMissing.has(search.creationSpec.suggestedId)) {
        seenMissing.add(search.creationSpec.suggestedId);
        missingAssets.push({
          sceneIndex: index,
          blockId: seg.id,
          query: entity,
          ...search.creationSpec,
        });
      }
    }

    const resolvedIds = assetMatches.flatMap(m => (m.matched && m.bestMatch ? [m.bestMatch.id] : m.creationSpec ? [m.creationSpec.suggestedId] : []));
    const prevIds = prevSeg
      ? prevSeg.mentionedEntities
          .map(e => searchSemanticAssets(e, {registryAssets}).bestMatch?.id ?? e)
          .filter(Boolean)
      : [];
    const sharedCandidates = resolvedIds.filter(id => prevIds.includes(id));

    let recommendedTransition = null;
    if (index > 0) {
      if (sharedCandidates.length) {
        recommendedTransition = {kind: 'shared-element', sharedIds: sharedCandidates, reason: 'Duy trì vật thể chung giữa 2 cảnh liên tiếp'};
      } else if (prevSeg?.preferredVisualTypes[0] === 'scene-story' && ['bars', 'table', 'line'].includes(seg.preferredVisualTypes[0])) {
        recommendedTransition = {kind: 'object-to-chart', reason: 'Chuyển từ minh họa cụ thể sang phân tích số liệu'};
      } else if (seg.intent === 'device-mechanism') {
        recommendedTransition = {kind: 'camera-zoom', reason: 'Phóng vào cơ chế bên trong thiết bị'};
      } else if (seg.intent === 'abstract-metaphor') {
        recommendedTransition = {kind: 'iris-reveal', reason: 'Mở khung tư duy & phép ẩn dụ mới'};
      } else {
        recommendedTransition = {kind: index % 2 === 0 ? 'paper-slide' : 'camera-pan', reason: 'Chuyển trang mượt trên nền giấy kem ấm'};
      }
    }

    const dur = seg.start !== null && seg.end !== null ? Math.max(2, seg.end - seg.start) : 5;
    const beatCount = dur > 6 ? 3 : 2;
    const storyboardBeats = Array.from({length: beatCount}, (_, bi) => ({
      atOffsetRatio: Number((bi / beatCount).toFixed(2)),
      purpose: bi === 0 ? 'Giới thiệu tình huống / đối tượng chính' : bi === 1 ? 'Tương tác hoặc biến đổi chứng minh' : 'Chốt kết quả & thông điệp',
      action: seg.preferredInteractions[bi % seg.preferredInteractions.length] ?? 'highlight',
      beforeState: bi === 0 ? 'hidden' : 'active-initial',
      afterState: bi === beatCount - 1 ? 'resolved-highlighted' : 'interacting',
    }));

    return {
      blockId: seg.id,
      intent: seg.intent,
      primaryVisualType: seg.preferredVisualTypes[0],
      alternativeVisualTypes: seg.preferredVisualTypes.slice(1),
      presentation: seg.preferredVisualTypes[0] === 'scene-story' ? 'free' : 'auto',
      objectsNeeded: resolvedIds,
      hasMissingAssets: assetMatches.some(m => m.missing),
      continuityFromPrevious: sharedCandidates,
      recommendedTransition,
      storyboardBeats,
    };
  });

  return {
    proposals,
    missingAssets,
  };
}

export function generateCreativeDirectorBrief(scriptBlocks, timeline, sourceFacts, registryAssets = []) {
  const analyzed = analyzeNarration(scriptBlocks, timeline, sourceFacts);
  const {proposals, missingAssets} = proposeVisualConcepts(analyzed, registryAssets);
  return {
    schemaVersion: 2,
    engine: 'Synthetic 2.0 AI Creative Director',
    summary: {
      totalBlocks: analyzed.length,
      intentsDetected: analyzed.map(a => a.intent),
      missingAssetCount: missingAssets.length,
    },
    analyzedSegments: analyzed,
    visualProposals: proposals,
    missingAssets,
  };
}

