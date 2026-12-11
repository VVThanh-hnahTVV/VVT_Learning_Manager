"""Quét hệ thống file: khóa học -> module -> bài (ghép video + phụ đề + mô tả)."""
from __future__ import annotations

import os
from pathlib import Path

from . import storage
from .config import IGNORED_DIRS, STATE_FILENAME, settings
from .paths import natural_key, rel_from_root

VIDEO_EXTS = {".mp4", ".webm", ".m4v", ".mkv", ".mov"}


def _is_ignored_dir(name: str) -> bool:
    return name in IGNORED_DIRS or name.startswith(".")


def list_courses() -> list[dict]:
    """Danh sách khóa học (folder cấp 1 trong COURSE_ROOT) + tiến độ tổng hợp."""
    root = settings.course_root
    courses = []
    for entry in sorted(root.iterdir(), key=lambda p: natural_key(p.name)):
        if not entry.is_dir() or _is_ignored_dir(entry.name):
            continue
        videos = _find_videos(entry)
        if not videos:
            continue  # bỏ folder không có video nào
        total = len(videos)
        state = storage.load(entry.name)
        lessons_state = state.get("lessons", {})
        completed = 0
        last_watched = None  # (updated_at, lesson_id)
        for v in videos:
            lid = v.relative_to(entry).as_posix()
            st = lessons_state.get(lid)
            if st:
                if st.get("completed"):
                    completed += 1
        # bài đang xem dở gần nhất
        continue_lesson = None
        best_pos = -1.0
        for lid, st in lessons_state.items():
            if not st.get("completed") and st.get("position_sec", 0) > 1:
                if st.get("position_sec", 0) > best_pos:
                    best_pos = st["position_sec"]
                    continue_lesson = lid
        courses.append(
            {
                "id": entry.name,
                "name": entry.name,
                "total_lessons": total,
                "completed_lessons": completed,
                "progress_pct": int(completed / total * 100) if total else 0,
                "continue_lesson": continue_lesson,
            }
        )
    return courses


def _find_videos(course_dir: Path) -> list[Path]:
    """Tìm video bài học, BỎ QUA các subtree là git repo (code mẫu/dữ liệu, không phải bài học)
    và các folder ẩn/ignored. Dùng os.walk để prune sớm -> nhanh trên repo lớn."""
    out: list[Path] = []
    for dirpath, dirnames, filenames in os.walk(course_dir):
        # Nếu folder hiện tại là gốc 1 git repo -> bỏ toàn bộ subtree (gồm cả file ở đây).
        if ".git" in dirnames:
            dirnames[:] = []
            continue
        # Prune folder ẩn / ignored để không đi vào.
        dirnames[:] = [d for d in dirnames if not _is_ignored_dir(d)]
        for f in filenames:
            if Path(f).suffix.lower() in VIDEO_EXTS:
                out.append(Path(dirpath) / f)
    out.sort(key=lambda p: natural_key(p.as_posix()))
    return out


def _subs_for(video: Path) -> dict:
    """Tìm phụ đề đi kèm video. Trả {'en': relpath|None, 'vi': relpath|None, 'others': [...]}"""
    folder = video.parent
    stem = video.stem  # tên không đuôi .mp4
    result = {"en": None, "vi": None, "others": []}
    for srt in folder.glob("*.srt"):
        name = srt.stem  # vd '8. What Are Tokens.en_US' hoặc '...._vi'
        if not name.startswith(stem):
            continue
        suffix = name[len(stem):].lower()  # phần đứng sau tên video
        rel = rel_from_root(srt)
        if "_vi" in suffix or suffix.endswith(".vi"):
            result["vi"] = rel
        elif "en" in suffix or suffix == "":
            result["en"] = rel
        else:
            result["others"].append({"label": suffix.strip("._") or "sub", "path": rel})
    return result


def _description_for(video: Path) -> str | None:
    """Tìm file mô tả '<stem> (Description).html'."""
    folder = video.parent
    stem = video.stem
    cand = folder / f"{stem} (Description).html"
    if cand.exists():
        return rel_from_root(cand)
    return None


def get_course_tree(course: str) -> dict:
    """Trả cấu trúc module -> bài cho một khóa học, kèm tiến độ."""
    from fastapi import HTTPException

    from .paths import safe_resolve

    course_dir = safe_resolve(course)
    if not course_dir.is_dir():
        raise HTTPException(status_code=404, detail="Không tìm thấy khóa học")

    videos = _find_videos(course_dir)
    state = storage.load(course)
    lessons_state = state.get("lessons", {})

    # Nhóm theo folder cha tương đối với course_dir
    modules: dict[str, list[dict]] = {}
    for v in videos:
        rel_dir = v.parent.relative_to(course_dir).as_posix()
        module_key = rel_dir if rel_dir != "." else ""
        lid = v.relative_to(course_dir).as_posix()
        st = lessons_state.get(lid, {})
        subs = _subs_for(v)
        lesson = {
            "id": lid,
            "title": v.stem,
            "video_path": rel_from_root(v),
            "subs": subs,
            "description_path": _description_for(v),
            "completed": bool(st.get("completed")),
            "position_sec": st.get("position_sec", 0),
            "watched_pct": st.get("watched_pct", 0),
            "note_count": len(st.get("notes", [])),
            "bookmark_count": len(st.get("bookmarks", [])),
        }
        modules.setdefault(module_key, []).append(lesson)

    module_list = []
    for key in sorted(modules.keys(), key=natural_key):
        lessons = modules[key]
        done = sum(1 for l in lessons if l["completed"])
        module_list.append(
            {
                "name": key if key else "(Chung)",
                "key": key,
                "lessons": lessons,
                "completed": done,
                "total": len(lessons),
            }
        )

    total = len(videos)
    completed = sum(1 for m in module_list for l in m["lessons"] if l["completed"])
    return {
        "id": course,
        "name": course,
        "modules": module_list,
        "total_lessons": total,
        "completed_lessons": completed,
        "progress_pct": int(completed / total * 100) if total else 0,
    }
