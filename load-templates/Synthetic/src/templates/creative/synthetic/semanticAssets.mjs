const normalize = text =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export const CANONICAL_OBJECT_KINDS = [
  'phone',
  'laptop',
  'document',
  'book',
  'pen',
  'milk-tea',
  'shopping-cart',
  'store',
  'customer',
  'student',
  'product-box',
  'building',
  'map',
  'money-bag',
  'clock',
  'magnifier',
  'scanner',
  'scale-balance',
  'brain',
  'lightbulb',
  'target',
  'shield',
  'magnet',
  'gear-system',
  'battery-meter',
  'lock-key',
  'seedling-growth',
  'trash-bin',
  'trophy',
  'funnel',
];

const SEMANTIC_RULES = [
  {kind: 'milk-tea', roles: ['product', 'consumable'], keywords: ['milk tea', 'tra sua', 'ly tra sua', 'bubble tea', 'boba', 'ca phe', 'ly nuoc', 'do uong', 'drink', 'cup']},
  {kind: 'shopping-cart', roles: ['container', 'commerce'], keywords: ['shopping cart', 'gio hang', 'xe day', 'mua sam', 'cart', 'basket', 'gio mua']},
  {kind: 'store', roles: ['place', 'commerce'], keywords: ['store', 'cua hang', 'shop', 'sieu thi', 'quan', 'tiem', 'retail', 'showroom']},
  {kind: 'customer', roles: ['actor', 'buyer'], keywords: ['customer', 'khach hang', 'nguoi mua', 'nguoi tieu dung', 'consumer', 'buyer', 'shopper']},
  {kind: 'student', roles: ['actor', 'learner'], keywords: ['student', 'sinh vien', 'hoc vien', 'nguoi hoc', 'researcher', 'nghien cuu vien', 'dap vien', 'nhan vat']},
  {kind: 'product-box', roles: ['object', 'product'], keywords: ['product box', 'san pham', 'hang hoa', 'hop san pham', 'package', 'brand', 'thuong hieu', 'dong goi']},
  {kind: 'money-bag', roles: ['metric', 'cost'], keywords: ['money bag', 'tui tien', 'gia ca', 'chi phi', 'doanh thu', 'loi nhuan', 'tien bac', 'price', 'cost', 'budget', 'wallet']},
  {kind: 'phone', roles: ['device', 'interface'], keywords: ['smartphone', 'dien thoai', 'mobile app', 'phone']},
  {kind: 'laptop', roles: ['device', 'software'], keywords: ['laptop', 'computer', 'may tinh', 'phan mem', 'spss', 'smartpls', 'amos', 'man hinh']},
  {kind: 'document', roles: ['artifact', 'data'], keywords: ['document', 'tai lieu', 'tap tai lieu', 'phieu khao sat', 'bang hoi', 'excel', 'sheet', 'bao cao', 'spreadsheet']},
  {kind: 'book', roles: ['knowledge', 'study'], keywords: ['book', 'sach', 'giao trinh', 'so tay', 'notebook', 'ly thuyet', 'reading', 'doc sach']},
  {kind: 'pen', roles: ['tool', 'writing'], keywords: ['pen', 'pencil', 'but', 'ghi chep', 'highlighter']},
  {kind: 'building', roles: ['place', 'organization'], keywords: ['building', 'toa nha', 'cong ty', 'doanh nghiep', 'truong hoc', 'office', 'enterprise']},
  {kind: 'map', roles: ['location', 'journey'], keywords: ['map', 'ban do', 'lo trinh', 'location', 'route']},
  {kind: 'clock', roles: ['time', 'deadline'], keywords: ['clock', 'dong ho', 'thoi gian', 'tien do', 'timer', 'deadline', 'lich hoc']},
  {kind: 'magnifier', roles: ['inspection', 'search'], keywords: ['magnifier', 'kinh lup', 'soi', 'ngoai lai', 'outlier', 'inspect']},
  {kind: 'scanner', roles: ['inspection', 'verification'], keywords: ['scanner', 'may quet', 'quet du lieu', 'data scanner', 'kiem dinh']},
  {kind: 'funnel', roles: ['filtering', 'cleaning'], keywords: ['funnel', 'pheu loc', 'pheu', 'sang loc', 'lam sach du lieu']},
  {kind: 'scale-balance', roles: ['comparison', 'tradeoff'], keywords: ['scale balance', 'can bang', 'can nhac', 'tradeoff', 'weigh balance', 'chiec can']},
  {kind: 'brain', roles: ['cognition', 'memory'], keywords: ['brain', 'nao bo', 'tri nao', 'ghi nho', 'tu duy', 'nhan thuc', 'cognitive', 'memory']},
  {kind: 'lightbulb', roles: ['idea', 'insight'], keywords: ['lightbulb', 'bong den', 'y tuong', 'sang tao', 'insight', 'idea']},
  {kind: 'target', roles: ['goal', 'accuracy'], keywords: ['target', 'muc tieu', 'bullseye', 'goal', 'accuracy']},
  {kind: 'shield', roles: ['protection', 'reliability'], keywords: ['shield', 'la chan', 'do tin cay', 'reliability', 'alpha', 'bao ve', 'trust']},
  {kind: 'magnet', roles: ['attraction', 'influence'], keywords: ['magnet', 'nam cham', 'thu hut', 'attraction']},
  {kind: 'gear-system', roles: ['mechanism', 'workflow'], keywords: ['gear system', 'banh rang', 'he thong co che', 'quy trinh', 'engine', 'algorithm', 'thuat toan']},
  {kind: 'battery-meter', roles: ['energy', 'capacity'], keywords: ['battery meter', 'pin dien thoai', 'pin nang luong', 'nang luong tap trung', 'overload', 'qua tai pin']},
  {kind: 'lock-key', roles: ['security', 'solution'], keywords: ['lock key', 'o khoa', 'chia khoa', 'bi quyet', 'unlock', 'khoa ung dung']},
  {kind: 'seedling-growth', roles: ['growth', 'progress'], keywords: ['seedling growth', 'mam cay', 'cay xanh', 'tang truong', 'phat trien', 'growth', 'seedling']},
  {kind: 'trash-bin', roles: ['discard', 'clean'], keywords: ['trash bin', 'thung rac', 'don rac', 'xoa bo', 'discard', 'garbage']},
  {kind: 'trophy', roles: ['success', 'achievement'], keywords: ['trophy', 'cup vo dich', 'thanh cong', 'award']},
];

// Technical / specialized entities that require custom SVG generation unless explicitly present in asset registry
const SPECIALIZED_OBJECT_HINTS = [
  {pattern: /\bro\b|mang loc|membrane/i, suggestedId: 'ro-membrane', parts: ['housing', 'spiral-membrane', 'water-pores']},
  {pattern: /bom tang ap|pressure pump|may bom|pump/i, suggestedId: 'pressure-pump', parts: ['impeller', 'motor-body', 'flow-gauge']},
  {pattern: /binh chua|water tank|be chua|tank/i, suggestedId: 'water-tank', parts: ['vessel', 'water-level', 'valve']},
  {pattern: /voi nuoc|clean faucet|faucet/i, suggestedId: 'clean-faucet', parts: ['spout', 'handle', 'water-drop']},
  {pattern: /tds|cam bien nuoc|sensor/i, suggestedId: 'tds-sensor', parts: ['probe', 'meter-arc', 'led-status']},
  {pattern: /tam pin|solar panel|pin mat troi|quang dien/i, suggestedId: 'solar-panel', parts: ['pv-cells', 'frame', 'sun-rays']},
  {pattern: /hoa luoi|inverter|bien tan/i, suggestedId: 'inverter-box', parts: ['chassis', 'sine-wave', 'ac-dc-indicator']},
  {pattern: /cong to|grid meter|dong ho dien/i, suggestedId: 'grid-meter', parts: ['dial', 'kwh-readout', 'bidirectional-arrow']},
  {pattern: /thiet bi gia dinh|appliances|tu lanh|may lanh/i, suggestedId: 'home-appliances', parts: ['house-outline', 'appliance-plug', 'power-flow']},
  {pattern: /drone|flycam|uav/i, suggestedId: 'drone', parts: ['body', 'rotors', 'camera-gimbal']},
  {pattern: /stethoscope|ong nghe/i, suggestedId: 'stethoscope', parts: ['earpieces', 'tube', 'chestpiece']},
];

export function resolveSemanticObjectKind(input, fallback = 'document') {
  const raw = String(input ?? '').trim();
  if (!raw) return fallback;
  if (CANONICAL_OBJECT_KINDS.includes(raw)) return raw;
  const norm = normalize(raw);
  const hyphened = norm.replace(/\s+/g, '-');
  if (CANONICAL_OBJECT_KINDS.includes(hyphened)) {
    return hyphened;
  }
  const tokens = norm.split(' ').filter(Boolean);
  for (const hint of SPECIALIZED_OBJECT_HINTS) {
    if (hint.pattern.test(norm) || hint.pattern.test(raw)) {
      return hyphened || hint.suggestedId;
    }
  }
  for (const rule of SEMANTIC_RULES) {
    if (rule.keywords.some(kw => norm === kw || (kw.includes(' ') ? norm.includes(kw) : tokens.includes(kw)))) {
      return rule.kind;
    }
  }
  return CANONICAL_OBJECT_KINDS.includes(fallback) ? fallback : 'document';
}

export function suggestObjectsForNarration(text) {
  const norm = normalize(text);
  const tokens = norm.split(' ').filter(Boolean);
  const found = [];
  for (const rule of SEMANTIC_RULES) {
    if (
      rule.keywords.some(kw => (kw.includes(' ') ? norm.includes(kw) : tokens.includes(kw))) &&
      !found.includes(rule.kind)
    ) {
      found.push(rule.kind);
    }
  }
  return found.length ? found.slice(0, 4) : ['lightbulb', 'gear-system', 'target'];
}

export function searchSemanticAssets(query, options = {}) {
  const raw = String(query ?? '').trim();
  const norm = normalize(raw);
  const tokens = norm.split(' ').filter(Boolean);
  const hyphened = norm.replace(/\s+/g, '-');
  const registryAssets = Array.isArray(options.registryAssets) ? options.registryAssets : [];
  const candidates = [];

  // 1. Check dynamically registered assets first (SVG / React component / local raster)
  for (const asset of registryAssets) {
    let score = 0;
    const idNorm = normalize(asset.id);
    const nameNorm = normalize(asset.name);
    const descNorm = normalize(asset.description);
    const tagNorms = (asset.tags ?? []).map(normalize);
    const roleNorms = (asset.semanticRoles ?? []).map(normalize);

    if (asset.id === raw || idNorm === norm) score = 1.0;
    else if (nameNorm === norm) score = 0.94;
    else if (tagNorms.some(t => t && (norm.includes(t) || t.includes(norm)))) score = 0.86;
    else {
      const overlap = tokens.filter(
        t => t.length >= 2 && (idNorm.includes(t) || nameNorm.includes(t) || descNorm.includes(t) || tagNorms.some(g => g.includes(t))),
      );
      if (overlap.length) {
        score = Math.min(0.84, 0.35 + overlap.length * 0.2);
      }
    }
    if (options.role && roleNorms.includes(normalize(options.role))) {
      score = Math.min(1, score + 0.12);
    }
    if (score > 0.35) {
      candidates.push({
        source: 'registry',
        id: asset.id,
        kind: asset.kind,
        score: Number(score.toFixed(2)),
        asset,
      });
    }
  }

  // 2. Check specialized objects that MUST NOT silently fall back to unrelated catalog icons
  const specialized = SPECIALIZED_OBJECT_HINTS.find(h => h.pattern.test(norm) || h.pattern.test(raw));
  if (!specialized) {
    // 3. Score built-in 30 canonical objects
    if (CANONICAL_OBJECT_KINDS.includes(raw) || CANONICAL_OBJECT_KINDS.includes(hyphened)) {
      const exactId = CANONICAL_OBJECT_KINDS.includes(raw) ? raw : hyphened;
      candidates.push({source: 'builtin', id: exactId, kind: 'svg-builtin', score: 0.98});
    } else {
      for (const rule of SEMANTIC_RULES) {
        let score = 0;
        for (const kw of rule.keywords) {
          const hit = kw.includes(' ') ? norm.includes(kw) : tokens.includes(kw);
          if (hit) score = Math.max(score, kw === norm ? 0.96 : kw.includes(' ') ? 0.85 : 0.72);
        }
        if (options.role && rule.roles.includes(normalize(options.role)) && score > 0) {
          score = Math.min(0.99, score + 0.08);
        }
        if (score >= 0.65) {
          candidates.push({source: 'builtin', id: rule.kind, kind: 'svg-builtin', score: Number(score.toFixed(2))});
        }
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const top = candidates[0] ?? null;
  const matched = Boolean(top && top.score >= 0.65);

  // Composition awareness: detect multi-object situational phrases (e.g. "người mua hàng lựa chọn sản phẩm")
  const situationObjects = [];
  for (const rule of SEMANTIC_RULES) {
    if (rule.keywords.some(kw => (kw.includes(' ') ? norm.includes(kw) : tokens.includes(kw)))) {
      if (!situationObjects.includes(rule.kind)) situationObjects.push(rule.kind);
    }
  }

  if (matched) {
    return {
      matched: true,
      missing: false,
      query: raw,
      bestMatch: top,
      candidates: candidates.slice(0, 5),
      suggestedComposition: situationObjects.length > 1 ? situationObjects.slice(0, 4) : [top.id],
      creationSpec: null,
    };
  }

  const suggestedId =
    specialized?.suggestedId ??
    (/^[a-z0-9][a-z0-9-]*$/.test(raw) ? raw : hyphened || 'custom-object');

  return {
    matched: false,
    missing: true,
    query: raw,
    bestMatch: null,
    candidates: candidates.slice(0, 3),
    suggestedComposition: situationObjects.length ? situationObjects.slice(0, 4) : [],
    creationSpec: {
      suggestedId,
      name: raw,
      description: options.context || `Custom illustrated paper SVG asset for ${raw}`,
      recommendedKind: 'svg',
      suggestedParts: specialized?.parts ?? ['main-body', 'detail-accent', 'indicator'],
    },
  };
}
