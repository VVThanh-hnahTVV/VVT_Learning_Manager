"""Xuất ghi chú / đánh dấu / cây kiến thức sang Obsidian: Markdown + Canvas (.canvas).

- Markdown: 1 file tổng hợp theo khóa (ghi chú, mốc đánh dấu, outline cây kiến thức) với wikilink.
- Canvas: file .canvas (JSON Canvas spec của Obsidian) để xem cây kiến thức dạng sơ đồ trực quan.
"""
from __future__ import annotations

import json
from pathlib import Path

from . import storage
from .config import IGNORED_DIRS, settings
from .paths import natural_key, safe_resolve

# Màu -> preset màu của Obsidian Canvas (1..6) và mã hex cho markdown callout.
_CANVAS_COLOR = {"red": "1", "yellow": "3", "green": "4", "blue": "5", "purple": "6"}


def find_vaults(max_depth: int = 4) -> list[dict]:
    """Tìm các vault Obsidian (folder chứa .obsidian) trong COURSE_ROOT."""
    root = settings.course_root
    vaults = []
    root_parts = len(root.parts)
    for dirpath, dirnames, _ in _walk(root, max_depth, root_parts):
        if ".obsidian" in dirnames:
            vault = Path(dirpath)
            vaults.append({"name": vault.name, "path": vault.relative_to(root).as_posix() or "."})
            dirnames[:] = [d for d in dirnames if d != ".obsidian"]
    return vaults


def _walk(root: Path, max_depth: int, root_parts: int):
    import os

    for dirpath, dirnames, filenames in os.walk(root):
        depth = len(Path(dirpath).parts) - root_parts
        if depth >= max_depth:
            dirnames[:] = []
        dirnames[:] = [d for d in dirnames if d not in IGNORED_DIRS and not d.startswith(".") or d == ".obsidian"]
        # giữ .obsidian để phát hiện, nhưng không đi sâu vào nó
        yield dirpath, dirnames, filenames


def _fmt_clock(t):
    if t is None:
        return ""
    m = int(t // 60)
    s = int(t % 60)
    return f"{m:02d}:{s:02d}"


def _children_map(nodes):
    cmap = {}
    for n in nodes:
        cmap.setdefault(n.get("parent"), []).append(n)
    for k in cmap:
        cmap[k].sort(key=lambda x: (x.get("order", 0), natural_key(x.get("title", ""))))
    return cmap


def _outline(nodes) -> str:
    cmap = _children_map(nodes)
    lines = []

    def rec(parent, depth):
        for n in cmap.get(parent, []):
            indent = "  " * depth
            clock = _fmt_clock(n.get("t"))
            suffix = f" _(⏱ {clock})_" if clock else ""
            lines.append(f"{indent}- **{n['title']}**{suffix}")
            if n.get("body"):
                for bl in n["body"].splitlines():
                    lines.append(f"{indent}  {bl}")
            rec(n["id"], depth + 1)

    rec(None, 0)
    return "\n".join(lines) if lines else "_(Chưa có nhánh kiến thức nào)_"


def build_markdown(course: str) -> str:
    data = storage.load(course)
    lessons = data.get("lessons", {})
    out = [f"# {course}", "", "> Xuất từ CourseHub. File này tương thích Obsidian (hỗ trợ wikilink, outline).", ""]

    out.append("## 🌳 Cây kiến thức\n")
    out.append(_outline(data.get("knowledge", [])))
    out.append("")

    # Ghi chú & đánh dấu theo bài
    any_notes = False
    out.append("## 📝 Ghi chú & ⭐ Đánh dấu theo bài\n")
    for lid in sorted(lessons.keys(), key=natural_key):
        les = lessons[lid]
        notes = les.get("notes", [])
        bms = les.get("bookmarks", [])
        if not notes and not bms:
            continue
        any_notes = True
        title = Path(lid).stem
        out.append(f"### {title}")
        if bms:
            out.append("**Mốc quan trọng:**")
            for b in sorted(bms, key=lambda x: x.get("t", 0)):
                out.append(f"- ⭐ `{_fmt_clock(b.get('t'))}` — {b.get('label','')}")
        if notes:
            out.append("**Ghi chú:**")
            for n in sorted(notes, key=lambda x: x.get("t", 0)):
                text = n.get("text", "").replace("\n", " ")
                out.append(f"- `{_fmt_clock(n.get('t'))}` — {text}")
        out.append("")
    if not any_notes:
        out.append("_(Chưa có ghi chú hay đánh dấu nào)_\n")

    return "\n".join(out)


def build_canvas(course: str) -> str:
    """Dựng file .canvas (JSON Canvas) từ cây kiến thức để Obsidian hiển thị sơ đồ."""
    data = storage.load(course)
    nodes_in = data.get("knowledge", [])
    cmap = _children_map(nodes_in)

    COL_W, NODE_W, NODE_H, ROW_H = 340, 260, 90, 120
    canvas_nodes = []
    canvas_edges = []
    leaf_counter = {"y": 0}

    def layout(node_id, depth) -> float:
        """Trả về vị trí y (tâm) của node; đặt node + cạnh tới con."""
        kids = cmap.get(node_id, [])
        if node_id is not None:
            node = next(n for n in nodes_in if n["id"] == node_id)
        else:
            node = None

        if not kids:
            y = leaf_counter["y"] * ROW_H
            leaf_counter["y"] += 1
            center = y
        else:
            child_centers = [layout(k["id"], depth + 1) for k in kids]
            center = sum(child_centers) / len(child_centers)

        if node is not None:
            x = depth * COL_W
            text = f"**{node['title']}**"
            if node.get("body"):
                text += "\n\n" + node["body"]
            if node.get("t") is not None:
                text += f"\n\n⏱ {_fmt_clock(node['t'])}"
            cn = {
                "id": node["id"],
                "type": "text",
                "text": text,
                "x": int(x),
                "y": int(center - NODE_H / 2),
                "width": NODE_W,
                "height": NODE_H,
            }
            col = _CANVAS_COLOR.get(node.get("color"))
            if col:
                cn["color"] = col
            canvas_nodes.append(cn)
            for k in kids:
                canvas_edges.append({
                    "id": f"{node['id']}-{k['id']}",
                    "fromNode": node["id"], "fromSide": "right",
                    "toNode": k["id"], "toSide": "left",
                })
        else:
            # node gốc ảo: nối trực tiếp các gốc thật (không tạo cạnh)
            pass
        return center

    layout(None, 0)

    # Nếu có nhiều node gốc, không cần node ảo — chúng đã ở cột 0.
    canvas = {"nodes": canvas_nodes, "edges": canvas_edges}
    return json.dumps(canvas, ensure_ascii=False, indent=2)


def export(course: str, vault_rel: str | None = None) -> dict:
    """Ghi file markdown + canvas. Mặc định ghi vào chính folder khóa học.
    Nếu chọn vault, ghi vào <vault>/CourseHub/."""
    course_dir = safe_resolve(course)
    if vault_rel:
        dest = safe_resolve(vault_rel) / "CourseHub"
    else:
        dest = course_dir
    dest.mkdir(parents=True, exist_ok=True)

    safe_name = course.replace("/", "-")
    md_path = dest / f"{safe_name} — Ghi chú.md"
    canvas_path = dest / f"{safe_name} — Cây kiến thức.canvas"

    md_path.write_text(build_markdown(course), encoding="utf-8")
    canvas_path.write_text(build_canvas(course), encoding="utf-8")

    from .paths import rel_from_root

    return {
        "markdown": rel_from_root(md_path),
        "canvas": rel_from_root(canvas_path),
        "dest": rel_from_root(dest),
    }
