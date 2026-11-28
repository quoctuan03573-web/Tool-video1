"""
Shared Subtitle Quality Guard (Python Parity Bridge for scripts/capcut-draft.py)

Mirrors scripts/subtitle-quality-guard.mjs for:
- WCAG 2.1 contrast calculation & alpha compositing
- Capability-driven subtitle theme resolution (DIRECT_TEXT | LIGHT_PLATE | DARK_PLATE)
- Unicode NFC/NFD grapheme-safe, word-boundary-safe, font-aware & semantic line breaking
- Timed narration word segmentation (never blindly stuffing 7 long Vietnamese words into 1 overflowing box)
"""

import re
import unicodedata

CLAUSE_BREAK_BEFORE = {
    "và", "nhưng", "hoặc", "nếu", "khi", "để", "với", "trong", "từ", "đến",
    "bằng", "qua", "theo", "vì", "nên", "mà", "còn",
    "and", "but", "or", "when", "with", "from", "to", "via", "using", "while", "where",
}

NO_END_LINE_TOKENS = {
    "là", "của", "các", "những", "một", "sự", "tính", "độ", "mức", "hệ",
    "biến", "giả", "mô", "phân", "kiểm",
    "the", "a", "an", "of", "in", "on", "for", "to", "by", "is", "are",
}


def hex_to_rgb01(color_hex):
    h = str(color_hex or "").strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) < 6:
        return (32 / 255, 50 / 255, 57 / 255)
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


def relative_luminance_rgb01(rgb):
    def lin(c):
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2])


def contrast_ratio_rgb01(fg, bg):
    l1 = relative_luminance_rgb01(fg)
    l2 = relative_luminance_rgb01(bg)
    hi, lo = max(l1, l2), min(l1, l2)
    return round((hi + 0.05) / (lo + 0.05), 2)


def composite_rgb01(fg, bg, alpha):
    a = max(0.0, min(1.0, float(alpha)))
    return tuple(fg[i] * a + bg[i] * (1.0 - a) for i in range(3))


def split_graphemes(text):
    """Unicode grapheme-safe splitting preserving combining marks (NFC & NFD)."""
    s = unicodedata.normalize("NFC", str(text or ""))
    clusters = []
    for ch in s:
        if clusters and unicodedata.combining(ch):
            clusters[-1] += ch
        else:
            clusters.append(ch)
    return clusters


def measure_text_width_px(text, font_family="Be Vietnam Pro", font_size_px=44, font_weight=700):
    fam = str(font_family or "").lower()
    if "times" in fam:
        family_scale = 0.50
    elif "be vietnam" in fam:
        family_scale = 0.57
    elif "mono" in fam or "consolas" in fam:
        family_scale = 0.61
    else:
        family_scale = 0.55

    weight_scale = 1.05 if font_weight >= 700 else (1.02 if font_weight >= 600 else 1.0)
    graphemes = split_graphemes(text)
    units = 0.0
    for g in graphemes:
        base = unicodedata.normalize("NFD", g)[0] if g else ""
        if g == " ":
            units += 0.30
        elif base in "ilI1!.,;:'`|":
            units += 0.32
        elif base in "fjrt()[]-/":
            units += 0.42
        elif base in "mwMW@%#&":
            units += 0.84
        elif base.isupper():
            units += 0.68
        elif g in "βασ²³≤≥≠×±":
            units += 0.62
        else:
            units += 0.56
    return round(units * font_size_px * (family_scale / 0.56) * weight_scale, 1)


def wrap_subtitle_text(raw_text, max_width_px=820, max_lines=2, font_family="Be Vietnam Pro", font_size_px=44, font_weight=700):
    """
    Grapheme-safe, word-boundary-safe, semantic Vietnamese/English line breaker.
    Never splits inside a word/syllable. Prefers 1-2 balanced semantic lines.
    """
    normalized = re.sub(r"\s+", " ", unicodedata.normalize("NFC", str(raw_text or ""))).strip()
    if not normalized:
        return ""

    if measure_text_width_px(normalized, font_family, font_size_px, font_weight) <= max_width_px:
        return normalized

    tokens = normalized.split(" ")
    if len(tokens) == 1:
        return tokens[0]

    lower_tokens = [re.sub(r'^[.,;:!?()\[\]"\'“”]+|[.,;:!?()\[\]"\'“”]+$', "", t).lower() for t in tokens]

    best_two = None
    best_score = -1e9
    for i in range(1, len(tokens)):
        l1 = " ".join(tokens[:i])
        l2 = " ".join(tokens[i:])
        w1 = measure_text_width_px(l1, font_family, font_size_px, font_weight)
        w2 = measure_text_width_px(l2, font_family, font_size_px, font_weight)
        if w1 > max_width_px or w2 > max_width_px:
            continue

        score = 100.0
        ratio = min(w1, w2) / max(1.0, max(w1, w2))
        score -= (1.0 - ratio) * 18.0

        prev_tok, next_tok = tokens[i - 1], tokens[i]
        prev_low, next_low = lower_tokens[i - 1], lower_tokens[i]

        if re.search(r"[.,;:!?]$", prev_tok):
            score += 26.0
        if next_low in CLAUSE_BREAK_BEFORE:
            score += 14.0
        if prev_low == "là" and len(tokens) - i >= 2:
            score += 22.0
        if len(tokens) - i == 1 and not re.search(r"[.,;:!?]$", prev_tok):
            score -= 24.0
        if prev_low in NO_END_LINE_TOKENS and prev_low != "là":
            score -= 18.0
        if prev_tok[:1].isupper() and next_tok[:1].isupper() and not re.search(r"[.,;:!?]$", prev_tok):
            score -= 20.0
        if next_tok in ("=", "<", ">", "≤", "≥") or prev_tok in ("=", "<", ">", "≤", "≥"):
            score -= 28.0

        if score > best_score:
            best_score = score
            best_two = f"{l1}\n{l2}"

    if best_two is not None and max_lines >= 2:
        return best_two

    # Controlled greedy word-boundary fallback (never splits inside a word)
    lines = []
    cur = []
    for tok in tokens:
        cand = " ".join(cur + [tok])
        if cur and measure_text_width_px(cand, font_family, font_size_px, font_weight) > max_width_px:
            lines.append(" ".join(cur))
            cur = [tok]
        else:
            cur.append(tok)
    if cur:
        lines.append(" ".join(cur))
    return "\n".join(lines)


def segment_words_semantically(words, max_words=6, max_width_px=820, max_lines=2, font_family="Be Vietnam Pro", font_size_px=44):
    """
    Segments timed narration words into readable 1-2 line subtitle groups respecting
    punctuation, natural speech pauses (>= 0.28s), and width budgets without dropping words.
    """
    groups = []
    cur = []
    max_total_width = max_width_px * max_lines * 0.90

    for idx, w in enumerate(words):
        cand = cur + [w]
        cand_text = " ".join(x["word"] for x in cand)
        cand_width = measure_text_width_px(cand_text, font_family, font_size_px, 700)

        gap = (w["start"] - cur[-1]["end"]) if cur else 0.0
        prev_punct = bool(cur and re.search(r"[.,;:!?]$", cur[-1]["word"]))

        if cur and (
            len(cand) > max_words
            or cand_width > max_total_width
            or (prev_punct and len(cur) >= 3)
            or (gap >= 0.30 and len(cur) >= 3)
        ):
            groups.append(cur)
            cur = [w]
        else:
            cur = cand

    if cur:
        groups.append(cur)
    return groups


def resolve_capcut_subtitle_theme(manifest):
    """
    Reads subtitlePolicy from a template's capability-manifest.json and ensures
    verified WCAG >= 4.5:1 contrast for CapCut native TextSegments.
    """
    if not isinstance(manifest, dict):
        return None
    sp = manifest.get("subtitlePolicy")
    if not isinstance(sp, dict):
        return None

    bg_hex = sp.get("backgroundColor") or manifest.get("themeTokenReferences", {}).get("bg") or "#F5F0DF"
    bg_rgb = hex_to_rgb01(bg_hex)
    strategy = sp.get("strategy", "LIGHT_PLATE")
    text_hex = sp.get("textColor", "#203239")
    text_rgb = hex_to_rgb01(text_hex)
    plate_hex = sp.get("plateColor") if strategy in ("LIGHT_PLATE", "DARK_PLATE") else None
    plate_alpha = float(sp.get("plateAlpha", 0.94 if strategy == "LIGHT_PLATE" else 0.85)) if plate_hex else 0.0

    eff_bg = composite_rgb01(hex_to_rgb01(plate_hex), bg_rgb, plate_alpha) if plate_hex else bg_rgb
    ratio = contrast_ratio_rgb01(text_rgb, eff_bg)

    # Safe automatic contrast fallback if configured color fails 4.5:1
    if ratio < 4.5:
        if relative_luminance_rgb01(bg_rgb) >= 0.45:
            text_hex = "#203239"
            text_rgb = hex_to_rgb01(text_hex)
            plate_hex = "#FFF9EB"
            plate_alpha = 0.94
        else:
            text_hex = "#F8FAFC"
            text_rgb = hex_to_rgb01(text_hex)
            plate_hex = "#0F172A"
            plate_alpha = 0.85
        eff_bg = composite_rgb01(hex_to_rgb01(plate_hex), bg_rgb, plate_alpha)
        ratio = contrast_ratio_rgb01(text_rgb, eff_bg)

    return {
        "preset": sp.get("preset", "light-adaptive"),
        "strategy": strategy,
        "textHex": text_hex,
        "textRgb01": text_rgb,
        "highlightHex": sp.get("highlightColor", "#006C65"),
        "highlightRgb01": hex_to_rgb01(sp.get("highlightColor", "#006C65")),
        "highlightBgHex": sp.get("highlightBgColor", "#F7D773"),
        "plateHex": plate_hex,
        "plateAlpha": plate_alpha,
        "contrastRatio": ratio,
        "fontFamily": sp.get("fontFamily", "Times New Roman"),
        "fontFile": sp.get("fontFile", "timesbd.ttf"),
        "fontSizeCapCut": float(sp.get("fontSizeCapCut", 8.8)),
        "fontSizePx": int(sp.get("fontSizePx", 46)),
        "maxLineWidth": float(sp.get("maxLineWidthRatio", 0.86)),
        "maxWidthPx": int(sp.get("maxWidthPx", 840)),
        "maxLines": int(sp.get("maxLines", 2)),
        "transformY": float(sp.get("capcutTransformY", -0.68)),
        "karaokeMode": sp.get("karaokeMode", "word"),
        "phraseWindowMaxWords": int(sp.get("phraseWindowMaxWords", 2)),
    }


def compute_wrapped_word_utf16_ranges(wrapped_text):
    """
    Computes exact UTF-16-LE [start, end] ranges for each word token in a
    pre-wrapped multi-line caption string (preserving spaces and '\\n' cleanly).
    Returns list of (word_index_or_None, piece_str, utf16_start, utf16_end).
    """
    parts = re.split(r"(\s+)", wrapped_text)
    pos = 0
    word_idx = 0
    out = []
    for part in parts:
        if not part:
            continue
        length_u16 = len(part.encode("utf-16-le")) // 2
        if part.isspace():
            out.append((None, part, pos, pos + length_u16))
        else:
            out.append((word_idx, part, pos, pos + length_u16))
            word_idx += 1
        pos += length_u16
    return out

