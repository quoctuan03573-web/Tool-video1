import argparse
from copy import deepcopy
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import zlib
import time
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]


def read_json(file):
    return json.loads(file.read_text(encoding="utf-8-sig"))


def local_file(base, relative):
    file = (base / relative).resolve(strict=True)
    if not file.is_relative_to(base) or not file.is_file():
        raise ValueError(f"Expected a file within the video directory: {relative}")
    return file


def micros(seconds):
    return round(seconds * 1_000_000)


def add_chart_subtitles(cc, draft, options, words, total):
    groups = options["groups"]
    if [(w["word"], w["start"], w["end"]) for g in groups for w in g["words"]] != [
        (w["word"], w["start"], w["end"]) for w in words
    ]:
        raise ValueError("Adaptive subtitles differ from the approved timeline. Prepare Chart again.")

    ink = (37 / 255, 53 / 255, 46 / 255)
    palette = {"teal": (23 / 255, 102 / 255, 93 / 255), "amber": (137 / 255, 81 / 255, 13 / 255)}

    class RichCaption(cc.TextSegment):
        def __init__(self, tokens, active, start, end, reveal=False):
            self.tokens = tokens
            self.active = active
            self.reveal = reveal
            super().__init__(" ".join(w["word"] for w in tokens), cc.Timerange(start, end - start),
                             style=cc.TextStyle(size=50 / 6, bold=True, color=ink, align=1,
                                                auto_wrapping=True, max_line_width=.83),
                             clip_settings=cc.ClipSettings(transform_y=1 - 2 * 1605 / 1920))

        def export_material(self):
            material = super().export_material()
            content = json.loads(material["content"])
            base_style = content["styles"][0]
            position = 0
            styles = []
            for index, word in enumerate(self.tokens):
                piece = word["word"] + (" " if index < len(self.tokens) - 1 else "")
                stop = position + len(piece.encode("utf-16-le")) // 2
                style = deepcopy(base_style)
                style["range"] = [position, stop]
                color = palette.get(word.get("color"), palette["teal"] if index == self.active else ink)
                style["fill"]["content"]["solid"]["color"] = list(color)
                if self.reveal and self.active is not None and index > self.active:
                    style["fill"]["alpha"] = 0.0
                styles.append(style)
                position = stop
            if options.get("fontPath"):
                for style in styles: style["font"] = {"id":"", "path":options["fontPath"]}
                material.update(font_path=options["fontPath"], font_name="Times New Roman", font_title="Times New Roman")
            content["styles"] = styles
            material["content"] = json.dumps(content, ensure_ascii=False)
            return material

    mode = options.get("mode", "karaoke")
    if mode not in ("phrase", "word", "karaoke"):
        raise ValueError("Unknown Chart subtitle mode")
    previous_end = 0
    for index, group in enumerate(groups):
        tokens = group["words"]
        group_start = micros(tokens[0]["start"])
        next_start = micros(groups[index + 1]["words"][0]["start"]) if index + 1 < len(groups) else total
        group_end = min(total, next_start, micros(tokens[-1]["end"]))
        if group_start < previous_end or group_end <= group_start:
            raise ValueError("Invalid adaptive subtitle timing")
        if mode == "phrase":
            draft.add_segment(RichCaption(tokens, None, group_start, group_end), "Captions")
        else:
            for word_index, word in enumerate(tokens):
                start = micros(word["start"])
                end = min(group_end, micros(tokens[word_index + 1]["start"])) if word_index + 1 < len(tokens) else group_end
                if end > start:
                    draft.add_segment(RichCaption(tokens, word_index, start, end, reveal=mode == "word"), "Captions")
        previous_end = group_end


def main():
    import sys
    if len(sys.argv)>1 and re.fullmatch(r'[a-z0-9][a-z0-9-]*',sys.argv[1]):
        selected_config=ROOT/'videos'/sys.argv[1]/'config/capcut.json'
        if selected_config.exists() and read_json(selected_config).get('continuousWorkspace'):
            plugin_spec=importlib.util.spec_from_file_location('continuous_export',ROOT/'scripts/continuous-workspace-export.py')
            plugin=importlib.util.module_from_spec(plugin_spec);plugin_spec.loader.exec_module(plugin)
            plugin.export_workspace(ROOT,sys.argv[1]);return
    parser = argparse.ArgumentParser(description="Create an editable CapCut draft inside a video directory")
    parser.add_argument("slug")
    parser.add_argument("--silent-demo", action="store_true", help="Export an explicitly declared silent Chart demo without fabricated caption review")
    parser.add_argument("--update", action="store_true", help="Replace only an unchanged tool-published cache-managed draft; preserve media/history")
    args = parser.parse_args()
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", args.slug):
        parser.error("Invalid video slug")

    videos = ROOT / "videos"
    base = videos / args.slug
    if base.resolve(strict=True) != base or not base.is_dir():
        parser.error("Expected a real video directory inside videos/")
    work = base / ".work"
    if work.resolve() != work:
        parser.error("The .work directory must be local to this video")
    temp = work / "temp"
    if temp.resolve() != temp:
        parser.error("The temp directory must be local to this video")
    temp.mkdir(parents=True, exist_ok=True)
    for key in ("TMP", "TEMP", "TMPDIR"):
        os.environ[key] = str(temp)

    try:
        import pycapcut as cc
    except ModuleNotFoundError as error:
        if error.name != "pycapcut":
            raise
        parser.error("Install pyCapCut with python -m pip install --no-cache-dir -r scripts/requirements-capcut.txt")

    template_file = local_file(base, "template.txt")
    template = template_file.read_text(encoding="utf-8-sig").strip()
    is_synthetic = template in ("creative/synthetic", "Synthetic", "synthetic")
    is_managed_chart = template == "creative/template-chart" or is_synthetic
    paper = template in ("creative/illustrated-paper-clean", "creative-illustrated-paper-clean", "creative/template-chart", "creative/synthetic", "Synthetic", "synthetic")

    plan = read_json(local_file(base, "config/capcut.json"))
    cache_guard = None
    if plan.get("sceneAssetCache", {}).get("runtimeActive"):
        cache_spec = importlib.util.spec_from_file_location("capcut_cache_validation", ROOT / "scripts/capcut-cache-validation.py")
        cache_guard = importlib.util.module_from_spec(cache_spec); cache_spec.loader.exec_module(cache_guard)
        cache_guard.verify_asset_ledger(base, plan)
    elif args.update:
        raise ValueError("--update requires the explicit cache-managed pipeline")
    if is_managed_chart:
        checked = read_json(local_file(base, "config/chart-layout.json"))
        if plan.get("chartLayoutFingerprint") != checked.get("fingerprint"):
            raise ValueError("Chart/Synthetic draft layout has not passed current visual QA")
        for relative, expected_hash in checked.get("runtimeFiles", {}).items():
            runtime_file = ROOT / relative
            if not runtime_file.resolve().is_relative_to(ROOT) or hashlib.sha256(runtime_file.read_bytes()).hexdigest() != expected_hash:
                raise ValueError("Renderer changed after layout QA; run verification again")
        if not checked.get("runtimeFiles"):
            raise ValueError("QA report lacks renderer fingerprint")
        if checked.get("plan") != read_json(local_file(base, "config/chart-resolved.json")):
            raise ValueError("Content changed after layout QA; run verification again")
        starts = {scene["id"]: scene["start"] for scene in checked["plan"]["scenes"]}
        expected_blocks = [dict(text=b["text"], lines=b["lines"], box=b["box"], fontPx=34 if is_synthetic else 36,
                                start=starts[scene["scene"]] + b["at"], end=starts[scene["scene"]] + b["end"])
                           for scene in checked["scenes"] for b in scene["theory"]]
        if plan.get("theory", []) != expected_blocks:
            raise ValueError("Native theory differs from measured QA layout; rerun verification")
    if args.silent_demo:
        preparation = read_json(local_file(base, "config/chart-preparation.json"))
        if not is_managed_chart or preparation.get("demo") is not True:
            raise ValueError("--silent-demo requires an explicitly declared Chart or Synthetic demo")
        if (base / "public/voice.mp3").exists():
            raise ValueError("Silent demo mode cannot bypass review for a narrated video")
        chart = read_json(local_file(base, "config/chart-resolved.json"))
        total = micros(chart["scenes"][-1]["start"] + chart["scenes"][-1]["duration"])
        demo_timeline = base / "public" / "timeline.json"
        timeline = read_json(local_file(base, "public/timeline.json")) if demo_timeline.exists() else {"captions": []}
        narration = None
    else:
        timeline = read_json(local_file(base, "public/timeline.json"))
        report = read_json(local_file(base, "public/timeline.caption-check.json"))
        voice = local_file(base, "public/voice.mp3")
        if report.get("status") != "passed" or report.get("verbatim") is not True:
            raise ValueError("Resolve caption review before creating the draft")
        if report.get("audioSha256") and report["audioSha256"].lower() != hashlib.sha256(voice.read_bytes()).hexdigest():
            raise ValueError("Caption report belongs to a different voice file")

        total = micros(timeline["duration"])
        narration = cc.AudioMaterial(str(voice))
        # Phase 5B Audio Timeline Synchronization:
        # Measure true decoded PCM duration via ffprobe/ffmpeg so VBR MP3 header
        # estimation bugs in pymediainfo (e.g. -358ms) never clip the final syllable.
        audio_sync_spec = importlib.util.spec_from_file_location("audio_timeline", ROOT / "scripts/audio_timeline.py")
        audio_sync = importlib.util.module_from_spec(audio_sync_spec)
        audio_sync_spec.loader.exec_module(audio_sync)
        probed_audio = audio_sync.probe_decoded_audio_us(voice, fps=checked["plan"]["fps"] if is_managed_chart else 30)
        canonical_audio_us = probed_audio["canonicalDurationUs"]
        if abs(narration.duration - canonical_audio_us) > 5_000:
            narration.duration = canonical_audio_us
        if total <= 0 or abs(canonical_audio_us - total) > 250_000:
            raise ValueError(
                f"Timeline duration ({total} us) does not match decoded narration ({canonical_audio_us} us)"
            )
        words_list = timeline.get("words") or []
        spoken_end_us = micros(words_list[-1]["end"]) if words_list else 0
        total = max(min(total, canonical_audio_us), min(spoken_end_us, canonical_audio_us))
        end_issues = audio_sync.verify_audio_end_safety(
            decoded_duration_us=canonical_audio_us,
            spoken_end_us=spoken_end_us,
            last_subtitle_end_us=min(spoken_end_us, total),
            timeline_duration_us=total,
        )
        if end_issues:
            raise ValueError("Audio end safety check failed: " + "; ".join(end_issues))
    name = f"{args.slug} - CapCut"
    native_adapter = None
    native_manifest = None
    if plan.get("exportStrategy", "LEGACY") != "LEGACY" or plan.get("nativeOriginal"):
        if not is_managed_chart:
            raise ValueError("Native motion is only supported for Synthetic and Template-chart")
        spec = importlib.util.spec_from_file_location("capcut_native_motion", ROOT / "scripts/capcut-native-motion.py")
        native_adapter = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(native_adapter)
        native_manifest = native_adapter.load_manifest(base, plan, checked["plan"])
    draft_root = videos / "CapCut Drafts"
    draft_root.mkdir(exist_ok=True)
    if draft_root.resolve() != draft_root:
        raise ValueError("The CapCut discovery directory must be a real directory")
    discovery = draft_root / args.slug
    if (discovery.exists() or discovery.is_symlink()) and not (args.update and cache_guard and discovery.is_junction() and discovery.resolve()==base):
        raise FileExistsError(f"CapCut discovery entry already exists: {discovery}")
    destination = base
    if ((base / "draft_content.json").exists() or (base / "draft_meta_info.json").exists()) and not (args.update and cache_guard):
        raise FileExistsError(f"Draft already exists: {base}")


    staging = work / f"capcut-{uuid4().hex}"
    staging.mkdir()
    draft = cc.DraftFolder(str(staging)).create_draft(name, 1080, 1920, fps=checked["plan"]["fps"] if is_managed_chart else 30)
    if paper:
        # A local opaque background prevents CapCut's black canvas showing through.
        background = base / "public" / "paper-background.png"
        def chunk(kind, data):
            return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xffffffff)
        bg_rgb = (246, 239, 223) if is_managed_chart else (255, 253, 248)
        pixels = (b"\x00" + bytes(bg_rgb) * 1080) * 1920
        background.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 1080, 1920, 8, 2, 0, 0, 0))
                               + chunk(b"IDAT", zlib.compress(pixels)) + chunk(b"IEND", b""))
        draft.add_track(cc.TrackType.video, "Paper background")
        draft.add_segment(cc.VideoSegment(str(background), cc.Timerange(0, total)), "Paper background")
    draft.add_track(cc.TrackType.video, "Scenes")
    draft.add_track(cc.TrackType.audio, "Narration")
    draft.add_track(cc.TrackType.text, "Titles")
    draft.add_track(cc.TrackType.text, "Captions")
    if narration is not None:
        draft.add_segment(cc.AudioSegment(narration, cc.Timerange(0, total)), "Narration")

    ink = (37 / 255, 53 / 255, 46 / 255) if paper else (1.0, 1.0, 1.0)
    # Capability-driven Subtitle Theme & Parity (for contract-managed templates with subtitlePolicy)
    sub_guard = None
    sub_theme = None
    tpl_slug = template.split("/")[-1] if "/" in template else template
    cap_manifest_path = ROOT / "config" / "template-capabilities" / f"{tpl_slug}.json"
    if not is_managed_chart and cap_manifest_path.is_file():
        try:
            cap_manifest = read_json(cap_manifest_path)
            if isinstance(cap_manifest.get("subtitlePolicy"), dict):
                sg_spec = importlib.util.spec_from_file_location("subtitle_guard", ROOT / "scripts/subtitle_guard.py")
                sub_guard = importlib.util.module_from_spec(sg_spec)
                sg_spec.loader.exec_module(sub_guard)
                sub_theme = sub_guard.resolve_capcut_subtitle_theme(cap_manifest)
        except Exception:
            sub_guard = None
            sub_theme = None

    title_ink = sub_theme["textRgb01"] if sub_theme else ink
    title_style = cc.TextStyle(size=14, bold=True, color=title_ink, align=1, auto_wrapping=True)
    if sub_theme:
        caption_style = cc.TextStyle(
            size=sub_theme["fontSizeCapCut"],
            bold=True,
            color=sub_theme["textRgb01"],
            align=1,
            auto_wrapping=False,
            max_line_width=sub_theme["maxLineWidth"],
        )
    else:
        caption_style = cc.TextStyle(size=9, color=ink, align=1, auto_wrapping=True)
    scenes = plan["scenes"]
    starts = [micros(scene["start"]) for scene in scenes]
    if not starts or starts[0] != 0 or sorted(set(starts)) != starts or starts[-1] >= total:
        raise ValueError("Scene starts must increase from zero and stay inside the narration")
    for scene, start, end in zip(scenes, starts, starts[1:] + [total]):
        span = cc.Timerange(start, end - start)
        media = cc.VideoMaterial(str(local_file(base, scene["media"])))
        settings = cc.ClipSettings()
        if paper:
            # Fit the complete illustration into the paper body's safe area.
            fit = min(936 / media.width, 1000 / media.height)
            scale = fit / min(1080 / media.width, 1920 / media.height)
            settings = cc.ClipSettings(scale_x=scale, scale_y=scale, transform_y=0.08)
        if scene.get("renderMode") == "remotion":
            settings = cc.ClipSettings()
            if scene.get("title"):
                raise ValueError("Rendered full scenes must include their own title")
        segment = cc.VideoSegment(media, span, volume=0.0, clip_settings=settings)
        if scene.get("intro"):
            try:
                effect = cc.IntroType[scene["intro"]]
            except KeyError:
                raise ValueError(f"Unknown installed CapCut intro: {scene['intro']}")
            segment.add_animation(effect, min(500_000, span.duration))
        draft.add_segment(segment, "Scenes")
        if scene.get("title"):
            draft.add_segment(cc.TextSegment(scene["title"], span, style=title_style,
                clip_settings=cc.ClipSettings(transform_y=0.72)), "Titles")

    if native_adapter:
        native_report = native_adapter.add_native_layers(cc, draft, base, native_manifest)
        (work / "native-export-report.json").write_text(json.dumps(native_report, ensure_ascii=False, indent=2), encoding="utf-8")

    captions = timeline["captions"]
    if not captions and not args.silent_demo:
        raise ValueError("Expected aligned captions")
    if plan.get("motionQuality",{}).get("enabled"):
        spec = importlib.util.spec_from_file_location("motion_captions", ROOT / "scripts/capcut-motion-captions.py")
        motion_captions = importlib.util.module_from_spec(spec);spec.loader.exec_module(motion_captions)
        native_caption_report = motion_captions.add_captions(cc,draft,base,plan,timeline,total)
        (work/"native-motion-caption-report.json").write_text(json.dumps(native_caption_report,ensure_ascii=False,indent=2),encoding="utf-8")
    elif is_managed_chart and "chartSubtitles" in plan:
        adaptive = plan["chartSubtitles"]
        if adaptive["groups"] != read_json(local_file(base, "config/chart-subtitles.json")):
            raise ValueError("Adaptive subtitles changed after verification")
        system_font = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts/timesbd.ttf"
        if not system_font.is_file():
            raise ValueError("Times New Roman Bold is required for Chart subtitles. Install it; do not silently substitute a font.")
        native_font = base / "public/fonts/timesbd.ttf"
        native_font.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(system_font, native_font)
        adaptive = dict(adaptive, fontPath=native_font.as_posix())
        add_chart_subtitles(cc, draft, adaptive, [word for cue in captions for word in cue["words"]], total)
    elif sub_theme and sub_guard:
        words = [word for cue in captions for word in cue["words"]]
        groups = sub_guard.segment_words_semantically(
            words,
            max_words=6,
            max_width_px=sub_theme["maxWidthPx"],
            max_lines=sub_theme["maxLines"],
            font_family=sub_theme["fontFamily"],
            font_size_px=sub_theme["fontSizePx"],
        )
        # Resolve real Times New Roman Bold font file when configured (never silently substitute!)
        native_font_path = None
        if str(sub_theme.get("fontFamily", "")).lower().startswith("times"):
            system_font = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts" / sub_theme.get("fontFile", "timesbd.ttf")
            if not system_font.is_file():
                raise ValueError(f"Required font {system_font} is missing. Install Times New Roman Bold; do not silently substitute.")
            native_font = base / "public/fonts" / system_font.name
            native_font.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(system_font, native_font)
            native_font_path = native_font.as_posix()

        plate_bg = None
        if sub_theme.get("plateHex"):
            plate_bg = cc.TextBackground(
                color=sub_theme["plateHex"],
                style=1,
                alpha=sub_theme["plateAlpha"],
                round_radius=0.18,
                height=0.22,
                width=0.18,
            )

        karaoke_mode = sub_theme.get("karaokeMode", "word")
        ink_rgb = list(sub_theme["textRgb01"])
        active_rgb = list(sub_theme.get("highlightRgb01", (0.0, 108 / 255, 101 / 255)))

        class AcademicKaraokeCaption(cc.TextSegment):
            def __init__(self, wrapped_text, active_word_indices, seg_start, seg_end):
                self._wrapped_text = wrapped_text
                self._active_set = set(active_word_indices)
                seg_kwargs = {
                    "style": caption_style,
                    "clip_settings": cc.ClipSettings(transform_y=sub_theme["transformY"]),
                }
                if plate_bg is not None:
                    seg_kwargs["background"] = deepcopy(plate_bg)
                super().__init__(wrapped_text, cc.Timerange(seg_start, seg_end - seg_start), **seg_kwargs)

            def export_material(self):
                material = super().export_material()
                content = json.loads(material["content"])
                base_style = content["styles"][0]
                ranges = sub_guard.compute_wrapped_word_utf16_ranges(self._wrapped_text)
                styles = []
                for w_idx, _piece, u_start, u_end in ranges:
                    st = deepcopy(base_style)
                    st["range"] = [u_start, u_end]
                    is_active = w_idx is not None and w_idx in self._active_set
                    st["fill"]["content"]["solid"]["color"] = active_rgb if is_active else ink_rgb
                    if native_font_path:
                        st["font"] = {"id": "", "path": native_font_path}
                    styles.append(st)
                if native_font_path:
                    material.update(
                        font_path=native_font_path,
                        font_name=sub_theme["fontFamily"],
                        font_title=sub_theme["fontFamily"],
                    )
                content["styles"] = styles
                material["content"] = json.dumps(content, ensure_ascii=False)
                return material

        previous_end = 0
        for g_idx, group in enumerate(groups):
            group_start = micros(group[0]["start"])
            next_start = micros(groups[g_idx + 1][0]["start"]) if g_idx + 1 < len(groups) else total
            group_end = min(total, next_start, micros(group[-1]["end"]))
            if group_start < previous_end or group_end <= group_start:
                raise ValueError(f"Invalid semantic caption group timing at group {g_idx + 1}")
            raw_caption = " ".join(w["word"] for w in group)
            wrapped_caption = sub_guard.wrap_subtitle_text(
                raw_caption,
                max_width_px=sub_theme["maxWidthPx"],
                max_lines=sub_theme["maxLines"],
                font_family=sub_theme["fontFamily"],
                font_size_px=sub_theme["fontSizePx"],
                font_weight=700,
            )
            if karaoke_mode == "word":
                for w_idx, w in enumerate(group):
                    w_start = micros(w["start"])
                    w_end = min(group_end, micros(group[w_idx + 1]["start"])) if w_idx + 1 < len(group) else group_end
                    if w_end > w_start:
                        draft.add_segment(AcademicKaraokeCaption(wrapped_caption, [w_idx], w_start, w_end), "Captions")
            elif karaoke_mode == "phrase":
                win = max(1, min(5, int(sub_theme.get("phraseWindowMaxWords", 2))))
                for p_start_idx in range(0, len(group), win):
                    p_indices = list(range(p_start_idx, min(len(group), p_start_idx + win)))
                    p_start = micros(group[p_indices[0]]["start"])
                    next_after = p_indices[-1] + 1
                    p_end = min(group_end, micros(group[next_after]["start"])) if next_after < len(group) else group_end
                    if p_end > p_start:
                        draft.add_segment(AcademicKaraokeCaption(wrapped_caption, p_indices, p_start, p_end), "Captions")
            else:
                draft.add_segment(AcademicKaraokeCaption(wrapped_caption, [], group_start, group_end), "Captions")
            previous_end = group_end
    else:
        group_size = plan.get("captionWords", 3 if paper else 7)
        if type(group_size) is not int or not 1 <= group_size <= 7:
            raise ValueError("captionWords must be an integer from 1 to 7")
        words = [word for cue in captions for word in cue["words"]]
        previous_end = 0
        for index in range(0, len(words), group_size):
            group = words[index:index + group_size]
            start = micros(group[0]["start"])
            next_start = micros(words[index + group_size]["start"]) if index + group_size < len(words) else total
            end = min(total, next_start, micros(group[-1]["end"]))
            if start < previous_end or end <= start:
                raise ValueError(f"Invalid word-group timing at word {index + 1}")
            caption = " ".join(word["word"] for word in group)
            draft.add_segment(cc.TextSegment(caption, cc.Timerange(start, end - start), style=caption_style,
                clip_settings=cc.ClipSettings(transform_y=-0.65)), "Captions")
            previous_end = end

    # Explanation blocks are timed independently from scene titles and subtitles.
    blocks = plan.get("theory", [])
    if blocks:
        draft.add_track(cc.TrackType.text, "Theory")
    previous_end = 0
    for index, block in enumerate(blocks):
        start = micros(block["start"])
        end = micros(block["end"])
        if start < previous_end or end <= start or end > total:
            raise ValueError(f"Invalid theory block timing at block {index + 1}")
        text = block["text"]
        if not isinstance(text, str) or not text.strip():
            raise ValueError(f"Empty theory block {index + 1}")
        if is_managed_chart:
            box = block.get("box")
            lines = block.get("lines")
            if not box or not lines or " ".join(lines).split() != text.split():
                raise ValueError("Template Chart needs measured layout. Run template-chart-verify.mjs first.")
            if not (72 <= box["x"] and box["x"] + box["width"] <= 1008 and
                    box["y"] >= 250 and box["y"] + box["height"] <= 1481):
                raise ValueError("Theory box leaves the safe explanation region")
            # CapCut coordinates use half-canvas units with positive Y pointing up.
            cx = box["x"] + box["width"] / 2
            cy = box["y"] + box["height"] / 2
            settings = cc.ClipSettings(transform_x=2 * cx / 1080 - 1, transform_y=1 - 2 * cy / 1920)
            # Native draft font sizes use canvas-relative units (6 px per unit at 1080).
            style = cc.TextStyle(size=block.get("fontPx", 36) / 6, color=ink, align=1,
                                 auto_wrapping=False, max_line_width=box["width"] / 1080)
            draft.add_segment(cc.TextSegment("\n".join(lines), cc.Timerange(start, end - start),
                                             style=style, clip_settings=settings), "Theory")
        else:
            draft.add_segment(cc.TextSegment(text, cc.Timerange(start, end - start),
                style=cc.TextStyle(size=11, color=ink, align=1, auto_wrapping=True),
                clip_settings=cc.ClipSettings(transform_y=-0.25)), "Theory")
        previous_end = end

    audio_mode_file = base / "audio.txt"
    audio_mode = audio_mode_file.read_text(encoding="utf-8-sig").strip() if audio_mode_file.is_file() else "voice-only"
    extra_audio = plan.get("audio", []) if audio_mode in ("full", "music", "sfx") else []
    for index, cue in enumerate(extra_audio, 1):
        material = cc.AudioMaterial(str(local_file(base, cue["media"])))
        start = micros(cue["start"])
        duration = min(material.duration, micros(cue["duration"]), total - start)
        if start < 0 or duration <= 0 or not 0 <= cue["volume"] <= 1:
            raise ValueError(f"Invalid audio cue {index}")
        track = f"{cue['role']} {index}"
        draft.add_track(cc.TrackType.audio, track)
        draft.add_segment(cc.AudioSegment(material, cc.Timerange(start, duration), volume=cue["volume"]), track)

    draft.save()
    staged = staging / name
    content = read_json(staged / "draft_content.json")
    meta_path = staged / "draft_meta_info.json"
    meta = read_json(meta_path)
    now = time.time_ns() // 1000
    meta.update(draft_id=content["id"], draft_name=name, draft_fold_path=discovery.as_posix(),
                draft_root_path=draft_root.as_posix(), tm_draft_create=now, tm_draft_modified=now,
                tm_duration=content["duration"])
    meta_path.write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
    if cache_guard:
        final_check = cache_guard.validate_draft(base, content, plan, total)
        cache_guard.atomic(work / "scene-cache/final-draft-validation.json", final_check)
        cache_guard.publish(staged, base, content, meta, args.update)
        staged.rmdir(); staging.rmdir()
        if not discovery.exists():
            quote = lambda value: "'" + str(value).replace("'", "''") + "'"
            command = "New-Item -ItemType Junction -Path " + quote(discovery) + " -Target " + quote(base) + " -ErrorAction Stop | Out-Null"
            subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", command], check=True)
        print(base); print(f"CapCut save location: {draft_root}")
        return
    # Publish the content last so a partially prepared draft cannot be opened.
    for file in staged.iterdir():
        if file.name != "draft_content.json":
            file.rename(destination / file.name)
    (staged / "draft_content.json").rename(destination / "draft_content.json")
    staged.rmdir()
    staging.rmdir()
    # CapCut appends this discovery directory to its chosen save location.
    # The junction stores no second copy of project media.
    quote = lambda value: "'" + str(value).replace("'", "''") + "'"
    command = "New-Item -ItemType Junction -Path " + quote(discovery) + " -Target " + quote(destination) + " -ErrorAction Stop | Out-Null"
    subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", command], check=True)
    print(destination)
    print(f"CapCut save location: {draft_root}")


if __name__ == "__main__":
    import sys
    selected = sys.argv[1] if len(sys.argv)>1 else ""
    config_path = ROOT / "videos" / selected / "config/capcut.json" if re.fullmatch(r"[a-z0-9][a-z0-9-]*", selected) else None
    if config_path and config_path.exists() and read_json(config_path).get("sceneAssetCache",{}).get("runtimeActive"):
        lock_spec = importlib.util.spec_from_file_location("cache_publish_lock", ROOT / "scripts/capcut-cache-validation.py")
        lock_module = importlib.util.module_from_spec(lock_spec); lock_spec.loader.exec_module(lock_module)
        with lock_module.project_lock(config_path.parents[1].resolve()):main()
    else:main()
