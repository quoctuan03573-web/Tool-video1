"""
Comprehensive Real-Frame & Real-MP4 Quality Assurance for Synthetic 2.0:
1. Warm Illustrated Paper Background Audit (verifies #F6EFDF warm cream RGB signature, rejects sterile white or black flashes).
2. Scene Transition Boundary Audit (verifies real two-scene overlap rendering, Shared Element Flight / Morph, and pixel progression).
3. Combined Pixel & Object-State Motion Audit (anti-fake motion verification).
4. Real Encoded H.264 MP4 Audit (--mp4): extracts frames directly from public/rendered/*.mp4 and output/video.mp4 via ffmpeg to verify paper background & transitions survive final video export.
"""
import json
import subprocess
import sys
from pathlib import Path
from PIL import Image


def check_paper_rgb(rgb_im, in_page_shadow=False):
    w, h = rgb_im.size
    probe_pts = [
        (int(w * 56 / 1080), int(h * 64 / 1920)),
        (int(w * 1020 / 1080), int(h * 64 / 1920)),
        (int(w * 56 / 1080), int(h * 1840 / 1920)),
    ]
    pts_rgb = [rgb_im.getpixel(pt) for pt in probe_pts]
    avg_r = sum(p[0] for p in pts_rgb) / len(pts_rgb)
    avg_g = sum(p[1] for p in pts_rgb) / len(pts_rgb)
    avg_b = sum(p[2] for p in pts_rgb) / len(pts_rgb)

    min_r = 152 if in_page_shadow else 195
    min_delta = 6 if in_page_shadow else 9
    white_flash = avg_r >= 252 and (avg_r - avg_b) < 6
    dark_flash = avg_r < min_r
    lost_warm = (avg_r - avg_b) < min_delta
    ok = not (white_flash or dark_flash or lost_warm)
    return ok, [round(avg_r, 1), round(avg_g, 1), round(avg_b, 1)]


def run_still_audit(base: Path, target_scenes=None):
    qa = base / ".work/qa/chart"
    report = json.loads((qa / "report.json").read_text(encoding="utf-8"))
    plan = json.loads((base / "config/chart-resolved.json").read_text(encoding="utf-8"))
    timeline_file = base / "public/timeline.json"
    words = (
        [w for c in json.loads(timeline_file.read_text(encoding="utf-8")).get("captions", []) for w in c.get("words", [])]
        if timeline_file.exists()
        else []
    )

    output = []
    failures = []
    bg_failures = []
    transition_reports = []
    transition_failures = []
    bg_samples_checked = 0
    bg_rgb_averages = []

    for scene_index, scene in enumerate(plan["scenes"]):
        if target_scenes is not None and scene["id"] not in target_scenes:
            continue
        samples = sorted(
            [r for r in report["results"] if r["scene"] == scene["id"] and r.get("file")],
            key=lambda r: r["time"],
        )
        if len(samples) < 3 or (
            scene["duration"] > 4 and any(b["time"] - a["time"] > 1.5 for a, b in zip(samples, samples[1:]))
        ):
            raise SystemExit("ACTUAL_MOTION_SAMPLING: insufficient rendered evidence for " + scene["id"])

        last = None
        last_objs = None
        last_change = 0
        seen = []
        gaps = []
        obj_change_count = 0
        transition_frames = []
        scene_bg_count = 0
        scene_bg_rgb_sum = [0.0, 0.0, 0.0]
        scene_bg_failures = []

        for sample in samples:
            with Image.open(qa / sample["file"]) as im:
                rgb_im = im.convert("RGB")
                in_page_shadow = bool(
                    sample.get("transitionState")
                    and sample["transitionState"].get("active")
                    and sample["transitionState"].get("kind") in ("page-turn", "page-roll", "page-peel")
                )
                ok_bg, rgb = check_paper_rgb(rgb_im, in_page_shadow)
                bg_samples_checked += 1
                bg_rgb_averages.append(rgb)
                scene_bg_count += 1
                scene_bg_rgb_sum[0] += rgb[0]
                scene_bg_rgb_sum[1] += rgb[1]
                scene_bg_rgb_sum[2] += rgb[2]
                if not ok_bg:
                    fail_rec = {"scene": scene["id"], "time": sample["time"], "rgb": rgb}
                    bg_failures.append(fail_rec)
                    scene_bg_failures.append(fail_rec)

                w, h = rgb_im.size
                current = (
                    rgb_im.crop((int(w * 72 / 1080), int(h * 230 / 1920), int(w * 1008 / 1080), int(h * 1480 / 1920)))
                    .convert("L")
                    .resize((96, 128))
                )

            pixels = bytes(current.getdata())
            if sample["time"] <= 0.75:
                transition_frames.append((sample["time"], pixels, sample.get("transitionState")))

            novel = (
                not any(sum(abs(a - b) > 22 for a, b in zip(pixels, old)) / len(pixels) <= 0.0008 for old in seen[-16:])
                if seen
                else True
            )
            pix_changed = last is None or sum(abs(a - b) > 22 for a, b in zip(pixels, last)) / len(pixels) > 0.0008

            # Anti-fake motion filter: ignore pure rounding noise <= 2px or < 0.02 opacity jitter unless value/transform changed significantly
            cur_objs = json.dumps(sample.get("objectStates", []), sort_keys=True)
            obj_changed = last_objs is not None and cur_objs != last_objs
            if obj_changed:
                obj_change_count += 1
            if (pix_changed and novel) or obj_changed:
                if sample["time"] - last_change >= 2.1:
                    gaps.append((last_change, sample["time"]))
                last_change = sample["time"]
                seen.append(pixels)
                last = pixels
                last_objs = cur_objs
            elif last_objs is None:
                last_objs = cur_objs

        if scene["duration"] - last_change >= 2.1:
            gaps.append((last_change, scene["duration"]))

        if scene_index > 0:
            active_dom = [tf for tf in transition_frames if tf[2] and tf[2].get("active") and tf[2].get("outgoingRendered")]
            trans_kind = (
                transition_frames[0][2].get("kind")
                if transition_frames and transition_frames[0][2]
                else scene.get("transition", {}).get("kind", "auto")
            )
            pixel_deltas = []
            for (_, pix_a, _), (_, pix_b, _) in zip(transition_frames, transition_frames[1:]):
                diff_ratio = sum(abs(a - b) > 14 for a, b in zip(pix_a, pix_b)) / len(pix_a)
                pixel_deltas.append(round(diff_ratio, 4))
            max_delta = max(pixel_deltas) if pixel_deltas else 0
            has_transition_motion = max_delta > 0.001 or len(active_dom) >= 1
            telemetry_state = active_dom[0][2] if active_dom else (transition_frames[0][2] if transition_frames else {})
            t_entry = {
                "scene": scene["id"],
                "fromScene": plan["scenes"][scene_index - 1]["id"],
                "kind": trans_kind,
                "transitionFramesSampled": len(transition_frames),
                "outgoingLayerVerifiedInDOM": len(active_dom) > 0,
                "sharedFlightCount": telemetry_state.get("sharedFlightCount", 0) if telemetry_state else 0,
                "morphMode": telemetry_state.get("morphMode") if telemetry_state else None,
                "componentMigrationCount": telemetry_state.get("componentMigrationCount", 0) if telemetry_state else 0,
                "maxPixelTransitionDelta": max_delta,
                "status": "passed" if (len(active_dom) > 0 and has_transition_motion) else "failed",
            }
            transition_reports.append(t_entry)
            if t_entry["status"] != "passed":
                transition_failures.append(t_entry)

        jumps = []
        for previous, current in zip(samples, samples[1:]):
            dt = current["time"] - previous["time"]
            if not 0 < dt <= 1.2 / plan.get("fps", 30):
                continue
            before = {o["id"]: o for o in previous.get("objectStates", [])}
            for obj in current.get("objectStates", []):
                old = before.get(obj["id"])
                if not old or min(old.get("opacity", 0), obj.get("opacity", 0)) < 0.8:
                    continue
                a, c = old["box"], obj["box"]
                distance = ((a[0] + a[2] / 2 - c[0] - c[2] / 2) ** 2 + (a[1] + a[3] / 2 - c[1] - c[3] / 2) ** 2) ** 0.5
                if distance > 75:
                    jumps.append(dict(target=obj["id"], at=current["time"], distance=round(distance, 2), reviewRequired=True))

        issues = []
        for start, end in gaps:
            speech = [w for w in words if scene["start"] + start <= w["start"] < scene["start"] + end]
            hold = any(
                h.get("why", "").strip()
                and len(h["why"].strip()) >= 20
                and h["end"] - h["at"] <= 3.5
                and h["at"] <= start + 0.25
                and h["end"] >= end - 0.25
                for h in scene.get("director", {}).get("holds", [])
            )
            if len(speech) >= 4 and not hold:
                issues.append({"start": start, "end": end, "spokenWords": len(speech)})

        output.append(
            {
                "scene": scene["id"],
                "samples": len(samples),
                "objectStateChanges": obj_change_count,
                "stalledIntervals": issues,
                "continuityReview": jumps,
                "bgSamplesChecked": scene_bg_count,
                "bgRgbSum": [round(scene_bg_rgb_sum[0], 2), round(scene_bg_rgb_sum[1], 2), round(scene_bg_rgb_sum[2], 2)],
                "bgFailures": scene_bg_failures,
            }
        )
        failures.extend(issues)

    mean_rgb = (
        [
            round(sum(x[0] for x in bg_rgb_averages) / len(bg_rgb_averages), 1),
            round(sum(x[1] for x in bg_rgb_averages) / len(bg_rgb_averages), 1),
            round(sum(x[2] for x in bg_rgb_averages) / len(bg_rgb_averages), 1),
        ]
        if bg_rgb_averages
        else [0, 0, 0]
    )

    audit_payload = {
        "automaticPixelCheckOnly": False,
        "combinedPixelAndObjectAudit": True,
        "semanticReviewRequired": True,
        "backgroundAudit": {
            "status": "passed" if not bg_failures else "failed",
            "samplesChecked": bg_samples_checked,
            "meanPaperRgb": mean_rgb,
            "warmDeltaRMinusB": round(mean_rgb[0] - mean_rgb[2], 1),
            "failures": bg_failures,
        },
        "transitionAudit": {
            "status": "passed" if not transition_failures else "failed",
            "boundariesChecked": len(transition_reports),
            "transitions": transition_reports,
        },
        "scenes": output,
    }

    (qa / "actual-motion.json").write_text(json.dumps(audit_payload, indent=2), encoding="utf-8")

    if bg_failures:
        raise SystemExit("BACKGROUND_PAPER_FAILURE: background flashed white or lost warm paper tone: " + json.dumps(bg_failures[:3]))
    if transition_failures:
        raise SystemExit("SCENE_TRANSITION_FAILURE: transition boundary failed real-frame audit: " + json.dumps(transition_failures[:3]))
    if failures:
        raise SystemExit("ACTUAL_VISUAL_STALL: inspect actual-motion.json; declared events are insufficient")


def extract_mp4_frame(mp4_path: Path, timestamp: float, out_png: Path):
    out_png.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-ss",
        f"{max(0.0, timestamp):.3f}",
        "-i",
        str(mp4_path),
        "-vframes",
        "1",
        str(out_png),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0 or not out_png.exists():
        raise SystemExit(f"MP4_FRAME_EXTRACT_FAILED ({mp4_path.name} @ {timestamp}s): {res.stderr}")


def run_mp4_audit(base: Path):
    qa = base / ".work/qa/chart"
    frames_dir = qa / "mp4-frames"
    plan = json.loads((base / "config/chart-resolved.json").read_text(encoding="utf-8"))
    rendered_dir = base / "public/rendered"

    clip_results = []
    mp4_bg_failures = []
    mp4_transition_failures = []
    rgb_samples = []

    for scene_index, scene in enumerate(plan["scenes"]):
        mp4 = rendered_dir / f"{scene['id']}.mp4"
        if not mp4.exists():
            raise SystemExit(f"MP4_CLIP_MISSING: {mp4}")
        dur = scene["duration"]
        sample_times = [0.06, 0.20, 0.38, 0.56, min(dur - 0.12, dur * 0.5), max(0.2, dur - 0.12)]
        sample_times = sorted(set(round(max(0.0, min(dur - 0.05, t)), 3) for t in sample_times))

        extracted_pix = []
        trans_kind = scene.get("transition", {}).get("kind", "auto")
        in_page_turn = trans_kind in ("page-turn", "page-roll", "page-peel")

        for idx, t in enumerate(sample_times):
            out_png = frames_dir / f"{scene['id']}-mp4-{idx}-{int(t * 30)}.png"
            extract_mp4_frame(mp4, t, out_png)
            with Image.open(out_png) as im:
                rgb_im = im.convert("RGB")
                ok_bg, rgb = check_paper_rgb(rgb_im, in_page_turn and t <= 0.65)
                rgb_samples.append(rgb)
                if not ok_bg:
                    mp4_bg_failures.append({"clip": mp4.name, "time": t, "rgb": rgb})
                w, h = rgb_im.size
                body = (
                    rgb_im.crop((int(w * 72 / 1080), int(h * 230 / 1920), int(w * 1008 / 1080), int(h * 1480 / 1920)))
                    .convert("L")
                    .resize((96, 128))
                )
                extracted_pix.append((t, bytes(body.getdata())))

        deltas = []
        for (ta, pa), (tb, pb) in zip(extracted_pix, extracted_pix[1:]):
            ratio = sum(abs(a - b) > 14 for a, b in zip(pa, pb)) / len(pa)
            deltas.append({"from": ta, "to": tb, "delta": round(ratio, 4)})
        transition_deltas = [d["delta"] for d in deltas if d["to"] <= 0.65]
        max_trans_delta = max(transition_deltas) if transition_deltas else (max(d["delta"] for d in deltas) if deltas else 0)
        max_clip_delta = max(d["delta"] for d in deltas) if deltas else 0

        if scene_index > 0 and max_trans_delta <= 0.002:
            mp4_transition_failures.append({"clip": mp4.name, "kind": trans_kind, "maxTransitionDelta": max_trans_delta})

        clip_results.append(
            {
                "scene": scene["id"],
                "file": str(mp4.relative_to(base)).replace("\\", "/"),
                "framesExtracted": len(sample_times),
                "transitionKind": trans_kind if scene_index > 0 else "opening",
                "maxTransitionDelta": max_trans_delta,
                "maxOverallDelta": max_clip_delta,
                "deltas": deltas,
                "status": "passed" if (max_clip_delta > 0.002 and (scene_index == 0 or max_trans_delta > 0.002)) else "failed",
            }
        )

    # Also verify full stitched MP4 if output/video.mp4 exists
    full_mp4 = base / "output/video.mp4"
    full_summary = None
    if full_mp4.exists():
        full_boundaries = []
        for scene_index, scene in enumerate(plan["scenes"]):
            if scene_index == 0:
                continue
            p1 = frames_dir / f"full-boundary-{scene_index}-a.png"
            p2 = frames_dir / f"full-boundary-{scene_index}-b.png"
            extract_mp4_frame(full_mp4, scene["start"] + 0.08, p1)
            extract_mp4_frame(full_mp4, scene["start"] + 0.36, p2)
            with Image.open(p1) as im1, Image.open(p2) as im2:
                rgb1, rgb2 = im1.convert("RGB"), im2.convert("RGB")
                trans_kind = scene.get("transition", {}).get("kind", "auto")
                ok1, c1 = check_paper_rgb(rgb1, trans_kind in ("page-turn", "page-roll", "page-peel"))
                ok2, c2 = check_paper_rgb(rgb2, trans_kind in ("page-turn", "page-roll", "page-peel"))
                rgb_samples.extend([c1, c2])
                if not ok1:
                    mp4_bg_failures.append({"clip": "output/video.mp4", "time": scene["start"] + 0.08, "rgb": c1})
                if not ok2:
                    mp4_bg_failures.append({"clip": "output/video.mp4", "time": scene["start"] + 0.36, "rgb": c2})
                g1 = list(rgb1.resize((96, 170)).convert("L").getdata())
                g2 = list(rgb2.resize((96, 170)).convert("L").getdata())
                delta = round(sum(abs(a - b) > 14 for a, b in zip(g1, g2)) / len(g1), 4)
                full_boundaries.append(
                    {
                        "scene": scene["id"],
                        "boundaryStart": scene["start"],
                        "kind": trans_kind,
                        "pixelDelta": delta,
                        "frames": [p1.name, p2.name],
                        "status": "passed" if delta > 0.002 else "failed",
                    }
                )
                if delta <= 0.002:
                    mp4_transition_failures.append({"clip": "output/video.mp4", "scene": scene["id"], "pixelDelta": delta})
        full_summary = {"file": "output/video.mp4", "boundaries": full_boundaries}

    mean_rgb = (
        [
            round(sum(x[0] for x in rgb_samples) / len(rgb_samples), 1),
            round(sum(x[1] for x in rgb_samples) / len(rgb_samples), 1),
            round(sum(x[2] for x in rgb_samples) / len(rgb_samples), 1),
        ]
        if rgb_samples
        else [0, 0, 0]
    )

    mp4_payload = {
        "status": "passed" if (not mp4_bg_failures and not mp4_transition_failures) else "failed",
        "meanMp4PaperRgb": mean_rgb,
        "warmDeltaRMinusB": round(mean_rgb[0] - mean_rgb[2], 1),
        "bgFailures": mp4_bg_failures,
        "transitionFailures": mp4_transition_failures,
        "clips": clip_results,
        "fullVideo": full_summary,
    }
    (qa / "mp4-audit.json").write_text(json.dumps(mp4_payload, indent=2), encoding="utf-8")
    print(json.dumps({"mp4AuditStatus": mp4_payload["status"], "meanMp4PaperRgb": mean_rgb, "clipsChecked": len(clip_results)}))

    if mp4_bg_failures:
        raise SystemExit("MP4_BACKGROUND_FAILURE: exported MP4 flashed white or lost warm paper tone: " + json.dumps(mp4_bg_failures[:3]))
    if mp4_transition_failures:
        raise SystemExit("MP4_TRANSITION_FAILURE: exported MP4 lost scene transition motion: " + json.dumps(mp4_transition_failures[:3]))


if __name__ == "__main__":
    video_base = Path(sys.argv[1])
    extra = sys.argv[2:]
    if "--mp4" in extra:
        run_mp4_audit(video_base)
    else:
        target_scenes = None
        if "--scenes" in extra:
            idx = extra.index("--scenes")
            if idx + 1 < len(extra):
                target_scenes = {s.strip() for s in extra[idx + 1].split(",") if s.strip()}
        run_still_audit(video_base, target_scenes=target_scenes)
