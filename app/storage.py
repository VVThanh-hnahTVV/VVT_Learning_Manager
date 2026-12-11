"""Đọc/ghi tiến độ, ghi chú, đánh dấu vào .coursehub.json trong mỗi folder khóa học."""
from __future__ import annotations

import json
import os
import tempfile
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path

from .config import STATE_FILENAME, settings
from .paths import safe_resolve

_lock = threading.Lock()


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _course_dir(course: str) -> Path:
    path = safe_resolve(course)
    if not path.is_dir():
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Không tìm thấy khóa học")
    return path


def _state_path(course: str) -> Path:
    return _course_dir(course) / STATE_FILENAME


def load(course: str) -> dict:
    path = _state_path(course)
    if not path.exists():
        return {"version": 1, "updated_at": None, "lessons": {}}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return {"version": 1, "updated_at": None, "lessons": {}}
    data.setdefault("version", 1)
    data.setdefault("lessons", {})
    data.setdefault("knowledge", [])  # cây kiến thức toàn khóa
    return data


def _save(course: str, data: dict) -> None:
    data["updated_at"] = _now()
    path = _state_path(course)
    # Ghi atomic: file tạm cùng thư mục + rename.
    fd, tmp = tempfile.mkstemp(dir=str(path.parent), prefix=".coursehub-", suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)


def _lesson(data: dict, lesson_id: str) -> dict:
    lessons = data.setdefault("lessons", {})
    return lessons.setdefault(
        lesson_id,
        {
            "completed": False,
            "position_sec": 0.0,
            "duration_sec": 0.0,
            "watched_pct": 0,
            "bookmarks": [],
            "notes": [],
            "ai_cache": {},
        },
    )


# ---------- Tiến độ ----------

def update_progress(
    course: str,
    lesson_id: str,
    position_sec: float | None = None,
    duration_sec: float | None = None,
    completed: bool | None = None,
) -> dict:
    with _lock:
        data = load(course)
        les = _lesson(data, lesson_id)
        if duration_sec is not None and duration_sec > 0:
            les["duration_sec"] = round(duration_sec, 2)
        if position_sec is not None:
            les["position_sec"] = round(position_sec, 2)
        dur = les.get("duration_sec") or 0
        if dur > 0:
            pct = min(100, int(les["position_sec"] / dur * 100))
            # % chỉ tăng, không tụt khi tua lui.
            les["watched_pct"] = max(les.get("watched_pct", 0), pct)
            if les["watched_pct"] >= 90:
                les["completed"] = True
        if completed is not None:
            les["completed"] = bool(completed)
            if completed and les.get("watched_pct", 0) < 100:
                les["watched_pct"] = 100 if dur == 0 else les["watched_pct"]
        _save(course, data)
        return les


# ---------- Ghi chú ----------

def add_note(course: str, lesson_id: str, t: float, text: str) -> dict:
    with _lock:
        data = load(course)
        les = _lesson(data, lesson_id)
        note = {
            "id": uuid.uuid4().hex[:12],
            "t": round(float(t), 2),
            "text": text,
            "created_at": _now(),
            "updated_at": _now(),
        }
        les["notes"].append(note)
        les["notes"].sort(key=lambda n: n["t"])
        _save(course, data)
        return note


def update_note(course: str, lesson_id: str, note_id: str, text: str) -> dict:
    with _lock:
        data = load(course)
        les = _lesson(data, lesson_id)
        for n in les["notes"]:
            if n["id"] == note_id:
                n["text"] = text
                n["updated_at"] = _now()
                _save(course, data)
                return n
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Không tìm thấy ghi chú")


def delete_note(course: str, lesson_id: str, note_id: str) -> None:
    with _lock:
        data = load(course)
        les = _lesson(data, lesson_id)
        les["notes"] = [n for n in les["notes"] if n["id"] != note_id]
        _save(course, data)


# ---------- Đánh dấu ----------

def add_bookmark(course: str, lesson_id: str, t: float, label: str, color: str) -> dict:
    with _lock:
        data = load(course)
        les = _lesson(data, lesson_id)
        bm = {
            "id": uuid.uuid4().hex[:12],
            "t": round(float(t), 2),
            "label": label or "Quan trọng",
            "color": color or "red",
            "created_at": _now(),
        }
        les["bookmarks"].append(bm)
        les["bookmarks"].sort(key=lambda b: b["t"])
        _save(course, data)
        return bm


def delete_bookmark(course: str, lesson_id: str, bookmark_id: str) -> None:
    with _lock:
        data = load(course)
        les = _lesson(data, lesson_id)
        les["bookmarks"] = [b for b in les["bookmarks"] if b["id"] != bookmark_id]
        _save(course, data)


# ---------- Cache AI ----------

def save_ai_cache(course: str, lesson_id: str, key: str, content: str, model: str) -> None:
    with _lock:
        data = load(course)
        les = _lesson(data, lesson_id)
        les.setdefault("ai_cache", {})[key] = {
            "content": content,
            "model": model,
            "created_at": _now(),
        }
        _save(course, data)


def get_ai_cache(course: str, lesson_id: str, key: str) -> dict | None:
    data = load(course)
    les = data.get("lessons", {}).get(lesson_id)
    if not les:
        return None
    return (les.get("ai_cache") or {}).get(key)


# ---------- Cây kiến thức (mindmap phân tầng) ----------

def get_knowledge(course: str) -> list[dict]:
    return load(course).get("knowledge", [])


def add_knowledge(
    course: str,
    title: str,
    parent: str | None = None,
    body: str = "",
    lesson_id: str | None = None,
    t: float | None = None,
    color: str = "blue",
) -> dict:
    with _lock:
        data = load(course)
        nodes = data.setdefault("knowledge", [])
        ids = {n["id"] for n in nodes}
        if parent is not None and parent not in ids:
            parent = None  # cha không tồn tại -> thành node gốc
        node = {
            "id": uuid.uuid4().hex[:12],
            "parent": parent,
            "title": title.strip() or "Nhánh mới",
            "body": body or "",
            "lesson_id": lesson_id,
            "t": round(float(t), 2) if t is not None else None,
            "color": color or "blue",
            "created_at": _now(),
            "order": len(nodes),
        }
        nodes.append(node)
        _save(course, data)
        return node


def update_knowledge(course: str, node_id: str, fields: dict) -> dict:
    allowed = {"title", "body", "color", "parent", "lesson_id", "t"}
    with _lock:
        data = load(course)
        nodes = data.get("knowledge", [])
        for n in nodes:
            if n["id"] == node_id:
                for k, v in fields.items():
                    if k in allowed:
                        n[k] = v
                _save(course, data)
                return n
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Không tìm thấy nhánh")


def delete_knowledge(course: str, node_id: str) -> int:
    """Xóa 1 nhánh và toàn bộ con cháu. Trả số node đã xóa."""
    with _lock:
        data = load(course)
        nodes = data.get("knowledge", [])
        children = {}
        for n in nodes:
            children.setdefault(n.get("parent"), []).append(n["id"])
        to_delete = set()
        stack = [node_id]
        while stack:
            cur = stack.pop()
            to_delete.add(cur)
            stack.extend(children.get(cur, []))
        data["knowledge"] = [n for n in nodes if n["id"] not in to_delete]
        _save(course, data)
        return len(to_delete)
