"""Tiện ích đường dẫn an toàn — chặn path traversal ra ngoài COURSE_ROOT."""
from __future__ import annotations

import re
from pathlib import Path

from fastapi import HTTPException

from .config import settings


def safe_resolve(rel_path: str) -> Path:
    """Nhận đường dẫn tương đối tính từ COURSE_ROOT, trả về Path tuyệt đối đã kiểm tra.

    Ném HTTPException nếu đường dẫn thoát ra ngoài gốc.
    """
    if rel_path is None:
        raise HTTPException(status_code=400, detail="Thiếu tham số path")
    # Chuẩn hóa, bỏ dấu / đầu để luôn là tương đối.
    cleaned = rel_path.replace("\\", "/").lstrip("/")
    target = (settings.course_root / cleaned).resolve()
    try:
        target.relative_to(settings.course_root)
    except ValueError:
        raise HTTPException(status_code=403, detail="Đường dẫn không hợp lệ")
    return target


def rel_from_root(path: Path) -> str:
    """Đường dẫn tương đối (dùng / ) tính từ COURSE_ROOT."""
    return path.resolve().relative_to(settings.course_root).as_posix()


_num_re = re.compile(r"(\d+)")


def natural_key(name: str):
    """Khóa sắp xếp tự nhiên: '2' đứng trước '10'."""
    parts = _num_re.split(name)
    key = []
    for i, p in enumerate(parts):
        if i % 2 == 1:
            key.append((1, int(p), ""))
        elif p:
            key.append((0, 0, p.lower()))
    return key
