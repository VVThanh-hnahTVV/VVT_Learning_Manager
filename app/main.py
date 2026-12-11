"""CourseHub — FastAPI backend + phục vụ frontend tĩnh."""
from __future__ import annotations

import json
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import ai, obsidian, scanner, storage, subtitles
from .config import APP_DIR, settings
from .paths import safe_resolve

app = FastAPI(title="CourseHub")

WEB_DIR = APP_DIR / "web"

VIDEO_MEDIA = {
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".m4v": "video/mp4",
    ".mkv": "video/x-matroska",
    ".mov": "video/quicktime",
}


# ---------- API: duyệt khóa học ----------

@app.get("/api/config")
def api_config():
    return {
        "course_root": str(settings.course_root),
        "ai_enabled": settings.ai_enabled,
        "ai_model": settings.ai_model,
    }


@app.get("/api/courses")
def api_courses():
    return {"courses": scanner.list_courses()}


@app.get("/api/courses/{course:path}")
def api_course(course: str):
    return scanner.get_course_tree(course)


# ---------- API: stream video (có Range) ----------

@app.get("/api/stream")
def api_stream(path: str):
    target = safe_resolve(path)
    if not target.is_file():
        raise HTTPException(status_code=404, detail="Không tìm thấy video")
    media = VIDEO_MEDIA.get(target.suffix.lower(), "application/octet-stream")
    # FileResponse của Starlette tự xử lý header Range -> tua được.
    return FileResponse(str(target), media_type=media)


# ---------- API: phụ đề (SRT -> VTT) ----------

@app.get("/api/subtitle")
def api_subtitle(path: str):
    target = safe_resolve(path)
    if not target.is_file():
        raise HTTPException(status_code=404, detail="Không tìm thấy phụ đề")
    vtt = subtitles.srt_to_vtt(target)
    return Response(content=vtt, media_type="text/vtt; charset=utf-8")


@app.get("/api/transcript")
def api_transcript(path: str):
    target = safe_resolve(path)
    if not target.is_file():
        raise HTTPException(status_code=404, detail="Không tìm thấy phụ đề")
    cues = subtitles.parse_srt(target)
    return {"cues": subtitles.cues_to_json(cues)}


# ---------- API: tài liệu mô tả / quiz ----------

@app.get("/api/doc")
def api_doc(path: str):
    target = safe_resolve(path)
    if not target.is_file():
        raise HTTPException(status_code=404, detail="Không tìm thấy tài liệu")
    try:
        html = target.read_text(encoding="utf-8", errors="replace")
    except OSError:
        raise HTTPException(status_code=500, detail="Không đọc được tài liệu")
    return HTMLResponse(content=html)


# ---------- API: tiến độ ----------

class ProgressIn(BaseModel):
    course: str
    lesson_id: str
    position_sec: float | None = None
    duration_sec: float | None = None
    completed: bool | None = None


@app.get("/api/progress")
def api_get_progress(course: str):
    return storage.load(course)


@app.post("/api/progress")
async def api_post_progress(body: ProgressIn):
    les = storage.update_progress(
        body.course, body.lesson_id, body.position_sec, body.duration_sec, body.completed
    )
    return les


@app.post("/api/progress-beacon")
async def api_progress_beacon(request: Request):
    # sendBeacon gửi raw JSON, content-type có thể là text/plain.
    raw = await request.body()
    try:
        data = json.loads(raw.decode("utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JSONResponse({"ok": False}, status_code=400)
    storage.update_progress(
        data.get("course"),
        data.get("lesson_id"),
        data.get("position_sec"),
        data.get("duration_sec"),
        data.get("completed"),
    )
    return {"ok": True}


# ---------- API: ghi chú ----------

class NoteIn(BaseModel):
    course: str
    lesson_id: str
    t: float = 0.0
    text: str


class NoteUpdate(BaseModel):
    course: str
    lesson_id: str
    text: str


@app.post("/api/notes")
def api_add_note(body: NoteIn):
    return storage.add_note(body.course, body.lesson_id, body.t, body.text)


@app.put("/api/notes/{note_id}")
def api_update_note(note_id: str, body: NoteUpdate):
    return storage.update_note(body.course, body.lesson_id, note_id, body.text)


@app.delete("/api/notes/{note_id}")
def api_delete_note(note_id: str, course: str, lesson_id: str):
    storage.delete_note(course, lesson_id, note_id)
    return {"ok": True}


# ---------- API: đánh dấu ----------

class BookmarkIn(BaseModel):
    course: str
    lesson_id: str
    t: float = 0.0
    label: str = "Quan trọng"
    color: str = "red"


@app.post("/api/bookmarks")
def api_add_bookmark(body: BookmarkIn):
    return storage.add_bookmark(body.course, body.lesson_id, body.t, body.label, body.color)


@app.delete("/api/bookmarks/{bookmark_id}")
def api_delete_bookmark(bookmark_id: str, course: str, lesson_id: str):
    storage.delete_bookmark(course, lesson_id, bookmark_id)
    return {"ok": True}


# ---------- API: cây kiến thức ----------

class KnowledgeIn(BaseModel):
    course: str
    title: str
    parent: str | None = None
    body: str = ""
    lesson_id: str | None = None
    t: float | None = None
    color: str = "blue"


class KnowledgeUpdate(BaseModel):
    course: str
    title: str | None = None
    body: str | None = None
    color: str | None = None
    parent: str | None = None
    lesson_id: str | None = None
    t: float | None = None


@app.get("/api/knowledge")
def api_get_knowledge(course: str):
    return {"nodes": storage.get_knowledge(course)}


@app.post("/api/knowledge")
def api_add_knowledge(body: KnowledgeIn):
    return storage.add_knowledge(
        body.course, body.title, body.parent, body.body, body.lesson_id, body.t, body.color
    )


@app.put("/api/knowledge/{node_id}")
def api_update_knowledge(node_id: str, body: KnowledgeUpdate):
    fields = {k: v for k, v in body.model_dump().items() if k != "course" and v is not None}
    return storage.update_knowledge(body.course, node_id, fields)


@app.delete("/api/knowledge/{node_id}")
def api_delete_knowledge(node_id: str, course: str):
    n = storage.delete_knowledge(course, node_id)
    return {"ok": True, "deleted": n}


# ---------- API: Obsidian export ----------

@app.get("/api/obsidian/vaults")
def api_vaults():
    return {"vaults": obsidian.find_vaults()}


class ExportIn(BaseModel):
    course: str
    vault: str | None = None


@app.post("/api/obsidian/export")
def api_export(body: ExportIn):
    return obsidian.export(body.course, body.vault)


# ---------- API: AI ----------

class SummaryIn(BaseModel):
    course: str
    lesson_id: str
    title: str
    sub_path: str
    refresh: bool = False


class ExplainIn(BaseModel):
    title: str
    sub_path: str
    t: float = 0.0
    radius: float = 90.0


class ChatMsg(BaseModel):
    role: str
    content: str


class ChatIn(BaseModel):
    title: str
    sub_path: str
    question: str
    history: list[ChatMsg] = []


def _sse(gen) -> StreamingResponse:
    """Bọc generator text thành Server-Sent Events."""

    def event_stream():
        try:
            for chunk in gen:
                yield f"data: {json.dumps({'text': chunk}, ensure_ascii=False)}\n\n"
        except ai.AINotConfigured as e:
            yield f"data: {json.dumps({'error': str(e)}, ensure_ascii=False)}\n\n"
        except Exception as e:  # noqa: BLE001
            yield f"data: {json.dumps({'error': f'Lỗi AI: {e}'}, ensure_ascii=False)}\n\n"
        yield "data: {\"done\": true}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


def _load_transcript(sub_path: str):
    target = safe_resolve(sub_path)
    if not target.is_file():
        raise HTTPException(status_code=404, detail="Không tìm thấy phụ đề cho bài này")
    return subtitles.parse_srt(target)


@app.post("/api/ai/summary")
def api_ai_summary(body: SummaryIn):
    if not settings.ai_enabled:
        raise HTTPException(status_code=400, detail="Chưa cấu hình ANTHROPIC_API_KEY trong .env")

    cache = storage.get_ai_cache(body.course, body.lesson_id, "summary")
    if cache and not body.refresh:
        def cached_gen():
            yield cache["content"]
        return _sse(cached_gen())

    cues = _load_transcript(body.sub_path)
    transcript = subtitles.build_transcript(cues, with_timestamps=True)

    def gen_and_cache():
        acc = []
        for chunk in ai.stream_summary(body.title, transcript):
            acc.append(chunk)
            yield chunk
        storage.save_ai_cache(body.course, body.lesson_id, "summary", "".join(acc), settings.ai_model)

    return _sse(gen_and_cache())


@app.post("/api/ai/explain")
def api_ai_explain(body: ExplainIn):
    if not settings.ai_enabled:
        raise HTTPException(status_code=400, detail="Chưa cấu hình ANTHROPIC_API_KEY trong .env")
    cues = _load_transcript(body.sub_path)
    win = subtitles.window(cues, body.t, body.radius)
    if not win:
        win = cues[:40]
    win_text = subtitles.build_transcript(win, with_timestamps=True)
    m = int(body.t // 60)
    s = int(body.t % 60)
    clock = f"{m:02d}:{s:02d}"
    return _sse(ai.stream_explain(body.title, clock, win_text))


@app.post("/api/ai/chat")
def api_ai_chat(body: ChatIn):
    if not settings.ai_enabled:
        raise HTTPException(status_code=400, detail="Chưa cấu hình ANTHROPIC_API_KEY trong .env")
    cues = _load_transcript(body.sub_path)
    transcript = subtitles.build_transcript(cues, with_timestamps=False)
    history = [{"role": h.role, "content": h.content} for h in body.history]
    return _sse(ai.stream_chat(body.title, transcript, history, body.question))


# ---------- Frontend tĩnh ----------

@app.get("/")
def index():
    return FileResponse(str(WEB_DIR / "index.html"))


app.mount("/", StaticFiles(directory=str(WEB_DIR), html=True), name="web")
