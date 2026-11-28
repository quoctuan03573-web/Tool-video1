import json
import math
import re
import subprocess
from pathlib import Path

AUDIO_TIMEBASE = "microseconds"
MAX_TAIL_PADDING_US = 500_000  # 0.5s bounded end hold


def sec_to_us(seconds: float) -> int:
    return int(round(float(seconds) * 1_000_000))


def us_to_sec(us: int) -> float:
    return round(us / 1_000_000, 6)


def align_us_to_frame_ceil(duration_us: int, fps: int = 30) -> tuple[int, int]:
    frames = max(1, math.ceil((duration_us * fps) / 1_000_000))
    aligned_us = int(round((frames * 1_000_000) / fps))
    return frames, aligned_us


def probe_decoded_audio_us(audio_path: Path, fps: int = 30) -> dict:
    """
    Measures true decoded audio duration in integer microseconds using ffprobe +
    ffmpeg null decode, preventing pymediainfo VBR MP3 header under-estimation
    (e.g. the 358ms VBR bug discovered in Phase 5A).
    """
    audio_path = Path(audio_path)
    if not audio_path.is_file():
        raise FileNotFoundError(f"Audio file not found: {audio_path}")

    probe_out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration,bit_rate,format_name:stream=duration,codec_name,sample_rate,start_time",
            "-of",
            "json",
            str(audio_path),
        ],
        text=True,
    )
    meta = json.loads(probe_out)
    stream = (meta.get("streams") or [{}])[0]
    container_sec = float(meta.get("format", {}).get("duration") or stream.get("duration") or 0.0)
    container_us = sec_to_us(container_sec)

    decoded_us = container_us
    dec = subprocess.run(
        ["ffmpeg", "-v", "info", "-i", str(audio_path), "-f", "null", "-"],
        capture_output=True,
        text=True,
    )
    if dec.returncode == 0:
        matches = re.findall(r"time=(\d+):(\d+):(\d+(?:\.\d+)?)", dec.stderr or "")
        if matches:
            h, m, s = matches[-1]
            dec_sec = int(h) * 3600 + int(m) * 60 + float(s)
            if dec_sec > 0:
                decoded_us = sec_to_us(dec_sec)

    # ffprobe has microsecond precision when matching decoded stream; otherwise trust decoded_us
    canonical_us = (
        container_us
        if abs(container_us - decoded_us) <= 15_000 and container_us > 0
        else max(decoded_us, container_us)
    )
    frames, aligned_us = align_us_to_frame_ceil(canonical_us, fps)
    return {
        "timebase": AUDIO_TIMEBASE,
        "codec": stream.get("codec_name", "unknown"),
        "sampleRate": int(stream["sample_rate"]) if stream.get("sample_rate") else None,
        "encoderDelaySec": float(stream.get("start_time") or 0.0),
        "containerDurationUs": container_us,
        "decodedDurationUs": decoded_us,
        "canonicalDurationUs": canonical_us,
        "fps": fps,
        "frameCount": frames,
        "frameAlignedDurationUs": aligned_us,
    }


def verify_audio_end_safety(
    decoded_duration_us: int,
    spoken_end_us: int,
    last_subtitle_end_us: int,
    timeline_duration_us: int,
) -> list[str]:
    issues = []
    if timeline_duration_us <= 0:
        issues.append("Timeline duration must be positive.")
    if spoken_end_us > timeline_duration_us + 10_000:
        issues.append(
            f"Final syllable clipped: spoken end {us_to_sec(spoken_end_us)}s > timeline {us_to_sec(timeline_duration_us)}s"
        )
    if last_subtitle_end_us > timeline_duration_us + 10_000:
        issues.append(
            f"Last subtitle exceeds timeline: {us_to_sec(last_subtitle_end_us)}s > {us_to_sec(timeline_duration_us)}s"
        )
    if timeline_duration_us - decoded_duration_us > MAX_TAIL_PADDING_US:
        issues.append(
            f"Excessive tail padding: {(timeline_duration_us - decoded_duration_us)/1000:.1f}ms > {MAX_TAIL_PADDING_US/1000:.0f}ms"
        )
    return issues

