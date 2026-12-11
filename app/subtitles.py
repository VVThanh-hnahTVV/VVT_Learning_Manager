"""Xử lý phụ đề: parse SRT, chuyển SRT -> WebVTT, dựng transcript cho AI."""
from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

# 00:01:02,345  hoặc  00:01:02.345
_TS = re.compile(r"(\d{1,2}):(\d{2}):(\d{2})[,\.](\d{1,3})")
_TS_LINE = re.compile(
    r"(\d{1,2}:\d{2}:\d{2}[,\.]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[,\.]\d{1,3})"
)


@dataclass
class Cue:
    start: float  # giây
    end: float
    text: str


def _ts_to_seconds(ts: str) -> float:
    m = _TS.match(ts.strip())
    if not m:
        return 0.0
    h, mm, ss, ms = m.groups()
    ms = (ms + "000")[:3]
    return int(h) * 3600 + int(mm) * 60 + int(ss) + int(ms) / 1000.0


def _read_text(path: Path) -> str:
    data = path.read_bytes()
    for enc in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            return data.decode(enc)
        except UnicodeDecodeError:
            continue
    return data.decode("utf-8", errors="replace")


def parse_srt(path: Path) -> list[Cue]:
    """Đọc file .srt thành danh sách Cue. Khá khoan dung với định dạng lệch."""
    text = _read_text(path).replace("\r\n", "\n").replace("\r", "\n")
    cues: list[Cue] = []
    blocks = re.split(r"\n\s*\n", text)
    for block in blocks:
        lines = [ln for ln in block.split("\n") if ln.strip() != ""]
        if not lines:
            continue
        # Bỏ dòng số thứ tự nếu có
        if lines[0].strip().isdigit():
            lines = lines[1:]
        if not lines:
            continue
        m = _TS_LINE.search(lines[0])
        if not m:
            continue
        start = _ts_to_seconds(m.group(1))
        end = _ts_to_seconds(m.group(2))
        content = " ".join(ln.strip() for ln in lines[1:]).strip()
        # Bỏ tag HTML đơn giản trong phụ đề
        content = re.sub(r"<[^>]+>", "", content)
        if content:
            cues.append(Cue(start=start, end=end, text=content))
    return cues


def _fmt_vtt_ts(seconds: float) -> str:
    if seconds < 0:
        seconds = 0
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = int(seconds % 60)
    ms = int(round((seconds - int(seconds)) * 1000))
    if ms == 1000:
        ms = 0
        s += 1
    return f"{h:02d}:{m:02d}:{s:02d}.{ms:03d}"


def srt_to_vtt(path: Path) -> str:
    """Chuyển file .srt sang chuỗi WebVTT (thẻ <track> chỉ nhận VTT)."""
    cues = parse_srt(path)
    out = ["WEBVTT", ""]
    for c in cues:
        out.append(f"{_fmt_vtt_ts(c.start)} --> {_fmt_vtt_ts(c.end)}")
        out.append(c.text)
        out.append("")
    return "\n".join(out)


def cues_to_json(cues: list[Cue]) -> list[dict]:
    return [{"start": round(c.start, 2), "end": round(c.end, 2), "text": c.text} for c in cues]


def _fmt_clock(seconds: float) -> str:
    m = int(seconds // 60)
    s = int(seconds % 60)
    return f"{m:02d}:{s:02d}"


def build_transcript(cues: list[Cue], with_timestamps: bool = True) -> str:
    """Ghép các cue thành transcript cho AI."""
    if not cues:
        return ""
    lines = []
    for c in cues:
        if with_timestamps:
            lines.append(f"[{_fmt_clock(c.start)}] {c.text}")
        else:
            lines.append(c.text)
    return "\n".join(lines)


def window(cues: list[Cue], center_sec: float, radius: float = 90.0) -> list[Cue]:
    """Lấy các cue trong khoảng [center-radius, center+radius]."""
    lo = center_sec - radius
    hi = center_sec + radius
    return [c for c in cues if c.end >= lo and c.start <= hi]
