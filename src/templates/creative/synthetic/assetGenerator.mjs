const ALLOWED_TAGS = new Set([
  'svg',
  'g',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polygon',
  'polyline',
  'text',
  'tspan',
]);

const FORBIDDEN_TAG_RE = /<\s*(script|foreignObject|iframe|object|embed|style|audio|video|canvas)\b/i;
const EVENT_ATTR_RE = /\bon[a-z]+\s*=/i;
const UNSAFE_URI_RE = /javascript:|data:\s*text\/html|https?:\/\/|xlink:href\s*=\s*["']https?:/i;
const ALLOWED_ATTRS = new Set([
  'id',
  'class',
  'd',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'width',
  'height',
  'points',
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-opacity',
  'opacity',
  'transform',
  'text-anchor',
  'font-size',
  'font-weight',
  'font-family',
  'data-part',
  'data-motion',
  'viewBox',
]);

const DEFAULT_TOKENS = {
  ink: '#22312B',
  strokeWidth: 2.8,
  paper: '#FBF7EC',
  warm: '#F3D99B',
  teal: '#CBEAD6',
  blue: '#D7E8F7',
  coral: '#F7C9B5',
  plum: '#E3D4F5',
  soft: '#EFE7D4',
};

function decodeXmlEntities(text) {
  return String(text ?? '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function escapeXmlAttr(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function parseAttributes(attrString) {
  const attrs = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match;
  while ((match = re.exec(attrString))) {
    attrs[match[1]] = decodeXmlEntities(match[2] ?? match[3] ?? '');
  }
  return attrs;
}

export function parseSafeSvgNodes(svgMarkup) {
  const validation = validateSvgAsset(svgMarkup);
  if (!validation.valid) {
    throw Error('SVG_ASSET_INVALID: ' + validation.issues.join('; '));
  }
  const inner = String(svgMarkup)
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();
  const rootMatch = inner.match(/^<svg\b([^>]*)>([\s\S]*)<\/svg>\s*$/i);
  if (!rootMatch) throw Error('SVG_PARSE_ERROR: missing <svg> root');

  const body = rootMatch[2];
  const stack = [{tag: 'svg', attrs: parseAttributes(rootMatch[1]), children: []}];
  const tokenRe = /<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9:-]*)([^>]*?)(\/?)\s*>|([^<]+)/g;
  let tok;
  while ((tok = tokenRe.exec(body))) {
    if (tok[5] !== undefined) {
      const txt = decodeXmlEntities(tok[5]).trim();
      if (txt && (stack[stack.length - 1].tag === 'text' || stack[stack.length - 1].tag === 'tspan')) {
        stack[stack.length - 1].text = (stack[stack.length - 1].text ? stack[stack.length - 1].text + ' ' : '') + txt;
      }
      continue;
    }
    const isClose = tok[1] === '/';
    const tag = tok[2];
    const attrStr = tok[3] ?? '';
    const selfClose = tok[4] === '/';
    if (!ALLOWED_TAGS.has(tag)) throw Error('SVG_DISALLOWED_TAG: ' + tag);
    if (isClose) {
      if (stack.length <= 1 || stack[stack.length - 1].tag !== tag) {
        throw Error('SVG_UNBALANCED_TAG: </' + tag + '>');
      }
      const node = stack.pop();
      stack[stack.length - 1].children.push(node);
    } else {
      const parsedAttrs = parseAttributes(attrStr);
      const safeAttrs = {};
      for (const [k, v] of Object.entries(parsedAttrs)) {
        if (ALLOWED_ATTRS.has(k)) safeAttrs[k] = v;
      }
      const node = {tag, attrs: safeAttrs, children: []};
      if (selfClose) {
        stack[stack.length - 1].children.push(node);
      } else {
        stack.push(node);
      }
    }
  }
  if (stack.length !== 1) throw Error('SVG_UNCLOSED_TAG: ' + stack[stack.length - 1].tag);
  return {
    viewBox: validation.viewBox,
    parts: validation.parts,
    nodes: stack[0].children,
  };
}

export function validateSvgAsset(svgMarkup, options = {}) {
  const issues = [];
  const raw = String(svgMarkup ?? '').trim();
  if (!raw) return {valid: false, issues: ['SVG_EMPTY'], viewBox: [0, 0, 180, 180], elementCount: 0, parts: []};
  if (new TextEncoder().encode(raw).length > (options.maxBytes ?? 120 * 1024)) {
    issues.push('SVG_SIZE_EXCEEDED: exceeds 120KB limit');
  }
  if (FORBIDDEN_TAG_RE.test(raw)) issues.push('SVG_UNSAFE_TAG: forbidden script/foreignObject/iframe/embed tag');
  if (EVENT_ATTR_RE.test(raw)) issues.push('SVG_UNSAFE_EVENT_ATTR: inline event handler forbidden');
  if (UNSAFE_URI_RE.test(raw)) issues.push('SVG_EXTERNAL_OR_JS_URI: external/javascript URIs forbidden');
  if (/url\s*\(/i.test(raw)) issues.push('SVG_URL_REF_FORBIDDEN: url() references not allowed');

  const rootMatch = raw.match(/^<svg\b([^>]*)>([\s\S]*)<\/svg>\s*$/i);
  if (!rootMatch) {
    issues.push('SVG_MISSING_ROOT: must be wrapped cleanly in <svg>...</svg>');
    return {valid: false, issues, viewBox: [0, 0, 180, 180], elementCount: 0, parts: []};
  }
  const rootAttrs = parseAttributes(rootMatch[1]);
  const vbRaw = String(rootAttrs.viewBox ?? '').trim();
  const vbNums = vbRaw.split(/[\s,]+/).map(Number);
  const viewBox =
    vbNums.length === 4 && vbNums.every(Number.isFinite) && vbNums[2] > 0 && vbNums[3] > 0
      ? vbNums
      : null;
  if (!viewBox) issues.push('SVG_INVALID_VIEWBOX: valid numeric viewBox="x y w h" required');

  const body = rootMatch[2].replace(/<!--[\s\S]*?-->/g, '');
  const tagStack = [];
  const parts = new Set();
  let elementCount = 0;
  const tagRe = /<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9:-]*)([^>]*?)(\/?)\s*>/g;
  let m;
  while ((m = tagRe.exec(body))) {
    const isClose = m[1] === '/';
    const tag = m[2];
    const attrStr = m[3] ?? '';
    const selfClose = m[4] === '/';
    if (!ALLOWED_TAGS.has(tag)) {
      issues.push('SVG_DISALLOWED_TAG: ' + tag);
      continue;
    }
    if (isClose) {
      if (!tagStack.length || tagStack[tagStack.length - 1] !== tag) {
        issues.push('SVG_SYNTAX_UNBALANCED: </' + tag + '>');
      } else {
        tagStack.pop();
      }
      continue;
    }
    elementCount++;
    const attrs = parseAttributes(attrStr);
    if (attrs['data-part']) parts.add(attrs['data-part']);
    if (tag === 'rect' && viewBox) {
      const rw = Number(attrs.width ?? 0);
      const rh = Number(attrs.height ?? 0);
      const fill = String(attrs.fill ?? '').trim().toLowerCase();
      const isPureWhite = ['#fff', '#ffffff', 'white', 'rgb(255,255,255)', 'rgb(255, 255, 255)'].includes(fill);
      if (isPureWhite && rw >= viewBox[2] * 0.85 && rh >= viewBox[3] * 0.85) {
        issues.push('SVG_WHITE_BACKGROUND_RECT: full-canvas white background rect violates transparent warm paper contract');
      }
    }
    if (!selfClose) tagStack.push(tag);
  }
  if (tagStack.length) issues.push('SVG_SYNTAX_UNCLOSED: <' + tagStack[tagStack.length - 1] + '>');
  if (elementCount === 0) issues.push('SVG_EMPTY_GRAPHIC: no vector elements found');
  if (elementCount > (options.maxElements ?? 240)) {
    issues.push(`SVG_TOO_COMPLEX: ${elementCount} elements exceeds limit 240`);
  }

  return {
    valid: issues.length === 0,
    issues,
    viewBox: viewBox ?? [0, 0, 180, 180],
    elementCount,
    parts: [...parts],
  };
}

function resolveColorToken(col) {
  if (!col) return undefined;
  const trimmed = String(col).trim();
  if (trimmed in DEFAULT_TOKENS) return DEFAULT_TOKENS[trimmed];
  return trimmed;
}

function shapeToSvg(el) {
  const fill = resolveColorToken(el.fill) ?? 'none';
  const stroke = resolveColorToken(el.stroke) ?? DEFAULT_TOKENS.ink;
  const strokeWidth = el.strokeWidth ?? DEFAULT_TOKENS.strokeWidth;
  const common = [];
  if (el.opacity !== undefined) common.push(`opacity="${el.opacity}"`);
  if (el.transform) common.push(`transform="${escapeXmlAttr(el.transform)}"`);
  const tail = common.length ? ' ' + common.join(' ') : '';
  switch (el.tag) {
    case 'path':
      return `<path d="${escapeXmlAttr(el.d ?? '')}" fill="${escapeXmlAttr(fill)}" stroke="${escapeXmlAttr(stroke)}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${el.dash ? ` stroke-dasharray="${escapeXmlAttr(el.dash)}"` : ''}${tail} />`;
    case 'rect':
      return `<rect x="${el.x ?? 0}" y="${el.y ?? 0}" width="${el.width ?? 10}" height="${el.height ?? 10}" rx="${el.rx ?? 0}" fill="${escapeXmlAttr(fill)}" stroke="${escapeXmlAttr(stroke)}" stroke-width="${strokeWidth}"${tail} />`;
    case 'circle':
      return `<circle cx="${el.cx ?? 0}" cy="${el.cy ?? 0}" r="${el.r ?? 5}" fill="${escapeXmlAttr(fill)}" stroke="${escapeXmlAttr(stroke)}" stroke-width="${strokeWidth}"${tail} />`;
    case 'ellipse':
      return `<ellipse cx="${el.cx ?? 0}" cy="${el.cy ?? 0}" rx="${el.rx ?? 5}" ry="${el.ry ?? 5}" fill="${escapeXmlAttr(fill)}" stroke="${escapeXmlAttr(stroke)}" stroke-width="${strokeWidth}"${tail} />`;
    case 'line':
      return `<line x1="${el.x1 ?? 0}" y1="${el.y1 ?? 0}" x2="${el.x2 ?? 0}" y2="${el.y2 ?? 0}" stroke="${escapeXmlAttr(stroke)}" stroke-width="${strokeWidth}" stroke-linecap="round"${el.dash ? ` stroke-dasharray="${escapeXmlAttr(el.dash)}"` : ''}${tail} />`;
    case 'polygon':
      return `<polygon points="${escapeXmlAttr(el.points ?? '')}" fill="${escapeXmlAttr(fill)}" stroke="${escapeXmlAttr(stroke)}" stroke-width="${strokeWidth}" stroke-linejoin="round"${tail} />`;
    case 'text':
      return `<text x="${el.x ?? 0}" y="${el.y ?? 0}" text-anchor="${escapeXmlAttr(el.anchor ?? 'middle')}" font-size="${el.fontSize ?? 14}" font-weight="${el.fontWeight ?? 700}" fill="${escapeXmlAttr(resolveColorToken(el.fill) ?? DEFAULT_TOKENS.ink)}"${tail}>${escapeXmlAttr(el.text ?? '')}</text>`;
    default:
      throw Error('UNSUPPORTED_SVG_SPEC_TAG: ' + el.tag);
  }
}

export function buildSvgFromSpec(spec) {
  if (!spec?.id || !Array.isArray(spec.layers) || !spec.layers.length) {
    throw Error('SVG_SPEC_INVALID: id and non-empty layers[] are required.');
  }
  const vb = Array.isArray(spec.viewBox) && spec.viewBox.length === 4 ? spec.viewBox : [0, 0, 180, 180];
  const groups = spec.layers.map(layer => {
    const attrs = [];
    if (layer.part) attrs.push(`data-part="${escapeXmlAttr(layer.part)}"`);
    if (layer.motion) attrs.push(`data-motion="${escapeXmlAttr(layer.motion)}"`);
    if (layer.transform) attrs.push(`transform="${escapeXmlAttr(layer.transform)}"`);
    const attrStr = attrs.length ? ' ' + attrs.join(' ') : '';
    const inner = (layer.shapes ?? []).map(shapeToSvg).join('\n    ');
    return `  <g${attrStr}>\n    ${inner}\n  </g>`;
  });
  const svg = `<svg viewBox="${vb.join(' ')}" fill="none">\n${groups.join('\n')}\n</svg>`;
  const validation = validateSvgAsset(svg);
  if (!validation.valid) {
    throw Error(`SVG_GENERATED_INVALID (${spec.id}): ${validation.issues.join('; ')}`);
  }
  const parsed = parseSafeSvgNodes(svg);
  return {
    id: spec.id,
    name: spec.name ?? spec.id,
    description: spec.description ?? '',
    svg,
    viewBox: validation.viewBox,
    parts: validation.parts,
    nodes: parsed.nodes,
  };
}
