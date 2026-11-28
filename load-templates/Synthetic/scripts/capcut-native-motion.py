"""Optional, schema-verified pyCapCut adapter. Never claims GUI fidelity.

The half-canvas position convention follows pyCapCut's documented demo and
the host exporter's existing native-theory mapping. AUTO remains gated.
"""
from copy import deepcopy
import hashlib
import json
import math
from pathlib import Path

SUPPORTED_MODES = {"LEGACY", "AUTO", "HYBRID", "NATIVE_PREFERRED"}


def local_asset(base, relative, digest=None):
    path = (base / relative).resolve(strict=True)
    if not path.is_relative_to(base.resolve()) or not path.is_file():
        raise ValueError("Native asset leaves video directory")
    if digest and hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError("Native asset changed after preparation")
    return path


def position(cx, cy, width=1080, height=1920):
    if not all(math.isfinite(v) for v in (cx, cy, width, height)) or min(width, height) <= 0:
        raise ValueError("Invalid native canvas/coordinate")
    return (2 * cx / width - 1, 1 - 2 * cy / height)


def segment_offset(scene_start, local_time, segment_start, segment_duration):
    offset = round((scene_start + local_time - segment_start) * 1_000_000)
    if not 0 <= offset <= segment_duration:
        raise ValueError("Keyframe outside native segment")
    return offset


def sample_reflow(target, tolerance_px=.75):
    track = next(t for t in target["program"]["tracks"] if t["id"] == target["rowId"])
    if track["removed"]:
        raise ValueError("Removal collapse remains in the intermediate plate")
    a, b = track["keyframes"]
    distance = (b["rank"] - a["rank"]) * target["rowPitch"]
    # For cubic smoothstep, max |f''|=6. Linear chord error <=6*h*h/8.
    intervals = max(1, math.ceil(math.sqrt(.75 * abs(distance) / tolerance_px)))
    if intervals > 64:
        raise ValueError("Native easing would exceed bounded keyframe budget")
    values = [(target["start"] - target["sceneStart"], 0.0)]
    for index in range(intervals + 1):
        p = index / intervals
        value = distance * p * p * (3 - 2 * p)
        values.append((a["at"] + (b["at"] - a["at"]) * p, value))
    return sorted(dict(values).items())


def add_property(cc, segment, name, values, *, is_text=False):
    if name not in {"position_x", "position_y", "scale_x", "scale_y", "rotation", "alpha"}:
        raise ValueError("Unsupported native motion property")
    if is_text and name == "alpha":
        raise ValueError("Installed SDK does not confirm text alpha keyframes")
    last = -1
    for time_offset, value in values:
        if not isinstance(time_offset, int) or time_offset < last or not 0 <= time_offset <= segment.target_timerange.duration or not math.isfinite(value):
            raise ValueError("Invalid native keyframe")
        if name == "alpha" and not 0 <= value <= 1:
            raise ValueError("Opacity must be 0..1")
        if name.startswith("scale") and value <= 0:
            raise ValueError("Scale must be positive")
        segment.add_keyframe(getattr(cc.KeyframeProperty, name), time_offset, value)
        last = time_offset


def load_manifest(base, config, plan):
    mode = config.get("exportStrategy", "LEGACY")
    if mode not in SUPPORTED_MODES:
        raise ValueError("Unknown native export strategy")
    if mode == "LEGACY":
        if any("native-" in scene.get("media", "") for scene in config.get("scenes", [])):
            raise ValueError("Restore original media before selecting LEGACY on a prepared native plan")
        return None
    entry = config.get("nativeExport")
    if not entry:
        raise ValueError("Run capcut-native-prepare.mjs before native export")
    file = local_asset(base, entry["manifest"], entry["sha256"])
    manifest = json.loads(file.read_text(encoding="utf-8"))
    plan_hash = hashlib.sha256((base / "config/chart-resolved.json").read_bytes()).hexdigest()
    if manifest["sourceFileSha256"] != plan_hash or manifest["mode"] != mode:
        raise ValueError("Native manifest belongs to a different plan or mode")
    if len(config["scenes"]) != len(plan["scenes"]) or any(abs(exported["start"] - scene["start"]) > .000001 for exported, scene in zip(config["scenes"], plan["scenes"])):
        raise ValueError("Native scene timing changed after preparation")
    if manifest.get("sceneMedia") != {scene["id"]: config["scenes"][index]["media"] for index, scene in enumerate(plan["scenes"])}:
        raise ValueError("Native plate media changed after preparation")
    for target in manifest["targets"]:
        scene = next((s for s in plan["scenes"] if s["id"] == target["sceneId"]), None)
        visual = next((v for v in scene["visuals"] if v["id"] == target["visualId"]), None) if scene else None
        track = next((t for t in visual.get("filterReflow", {}).get("tracks", []) if t["id"] == target["rowId"]), None) if visual else None
        if not track or track["removed"] or target["program"] != visual["filterReflow"]:
            raise ValueError("Native row program differs from canonical behavior")
        expected_start = scene["start"] + target["handoffFrame"] / plan["fps"]
        expected_handoff = math.ceil(visual["filterReflow"]["phases"]["remove"] * plan["fps"])
        expected_end = scene["start"] + visual.get("end", scene["duration"])
        if target["handoffFrame"] != expected_handoff or abs(target["end"] - expected_end) > .000001 or abs(target["start"] - expected_start) > .000001 or target["sceneStart"] != scene["start"]:
            raise ValueError("Native segment timing differs from canonical scene")
        if not math.isfinite(target["rowPitch"]) or target["rowPitch"] <= 0:
            raise ValueError("Invalid measured native row pitch")
        local_asset(base, target["media"], target["mediaSha256"])
        local_asset(base, target["fullMedia"], target["fullMediaSha256"])
    if manifest.get("font"):
        local_asset(base, manifest["font"], manifest["fontSha256"])
    return manifest


def rgb(value):
    if value.startswith("#"):
        return tuple(int(value[i:i+2], 16) / 255 for i in (1, 3, 5))
    import re
    numbers = re.findall(r"[\d.]+", value)
    if len(numbers) < 3:
        raise ValueError("Unsupported measured text color")
    return tuple(float(v) / 255 for v in numbers[:3])


def add_native_layers(cc, draft, base, manifest):
    if manifest is None:
        return None
    report = {"schemaVersion": 1, "mode": manifest["mode"], "guiValidation": "GUI_VALIDATION_NOT_AVAILABLE_USER_DISABLED",
              "visualFidelity": "NOT_VERIFIED_IN_CAPCUT", "decisions": manifest["decisions"],
              "rows": [], "nativeRows": 0, "nativeTextSegments": 0, "nativeKeyframes": 0}
    width, height = manifest["canvas"]["width"], manifest["canvas"]["height"]

    class NativeText(cc.TextSegment):
        def export_material(self):
            result = super().export_material()
            content = json.loads(result["content"])
            for style in content["styles"]:
                style["range"] = [0, len(self.text.encode("utf-16-le")) // 2]
                style["font"] = {"id": "", "path": str(font_path).replace("\\", "/")}
            result.update(content=json.dumps(content, ensure_ascii=False), font_path=str(font_path).replace("\\", "/"),
                          font_name="Segoe UI Semibold", font_title="Segoe UI Semibold")
            return result

    font_path = local_asset(base, manifest["font"], manifest["fontSha256"]) if manifest.get("font") else None
    for index, target in enumerate(manifest["targets"]):
        start, end = round(target["start"] * 1e6), round(target["end"] * 1e6)
        span = cc.Timerange(start, end - start)
        row_name = "Native " + target["id"]
        draft.add_track(cc.TrackType.video, row_name, absolute_index=100 + index)
        segment = cc.VideoSegment(str(local_asset(base, target["media"], target["mediaSha256"])), span, volume=0)
        samples = sample_reflow(target)
        motion = [(segment_offset(target["sceneStart"], time, target["start"], span.duration), -2 * delta / height) for time, delta in samples]
        add_property(cc, segment, "position_y", motion)
        draft.add_segment(segment, row_name)
        report["nativeRows"] += 1
        report["nativeKeyframes"] += len(motion)
        entry = {"id": target["id"], "rowId": target["rowId"], "sceneId": target["sceneId"],
                 "start": target["start"], "end": target["end"], "keyframes": len(motion), "text": [], "imageEditable": True}
        for text in target["texts"]:
            if text["index"] not in target["editableTextIndices"]:
                entry["text"].append({"text": text["text"], "editable": False, "reason": "RASTER_TEXT_OR_MULTILINE_METRICS_UNVERIFIED"})
                continue
            box = text["box"]
            x, y = position(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, width, height)
            style = cc.TextStyle(size=text["fontPx"] / 6, color=rgb(text["color"]), align=1, auto_wrapping=False)
            native = NativeText(text["text"], span, style=style, clip_settings=cc.ClipSettings(transform_x=x, transform_y=y))
            name = row_name + " text " + str(text["index"])
            draft.add_track(cc.TrackType.text, name, absolute_index=1000 + index * 16 + text["index"])
            add_property(cc, native, "position_y", [(time, y + value) for time, value in motion], is_text=True)
            draft.add_segment(native, name)
            report["nativeTextSegments"] += 1
            report["nativeKeyframes"] += len(motion)
            entry["text"].append({"text": text["text"], "editable": True, "fontPx": text["fontPx"], "font": "Segoe UI Semibold", "visualValidation": "SCHEMA_ONLY"})
        report["rows"].append(entry)
    return report
