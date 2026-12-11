"""Tính năng AI: dùng Claude để tóm tắt / giải thích / hỏi đáp dựa trên phụ đề."""
from __future__ import annotations

from collections.abc import Iterator

from .config import settings

SYSTEM_PROMPT = (
    "Bạn là trợ giảng giúp người học hiểu nội dung video. "
    "Người học là người Việt. Luôn trả lời bằng tiếng Việt rõ ràng, có cấu trúc "
    "(dùng tiêu đề, gạch đầu dòng khi hợp lý). Giữ nguyên các thuật ngữ kỹ thuật tiếng Anh "
    "nhưng giải thích nghĩa. Chỉ bám vào nội dung transcript được cung cấp; nếu transcript "
    "không đủ thông tin thì nói rõ, đừng bịa."
)


class AINotConfigured(Exception):
    pass


def _client():
    if not settings.ai_enabled:
        raise AINotConfigured("Chưa cấu hình ANTHROPIC_API_KEY trong file .env")
    import anthropic

    return anthropic.Anthropic(api_key=settings.anthropic_api_key)


def _stream_messages(messages: list[dict], max_tokens: int = 2048) -> Iterator[str]:
    client = _client()
    with client.messages.stream(
        model=settings.ai_model,
        max_tokens=max_tokens,
        system=SYSTEM_PROMPT,
        messages=messages,
    ) as stream:
        for text in stream.text_stream:
            yield text


def stream_summary(title: str, transcript: str) -> Iterator[str]:
    prompt = (
        f"Đây là transcript (phụ đề kèm mốc thời gian) của bài học '{title}'.\n\n"
        f"Hãy:\n"
        f"1. Tóm tắt bài học trong vài câu.\n"
        f"2. Liệt kê các ý/khái niệm chính (có thể kèm mốc thời gian [mm:ss]).\n"
        f"3. Nêu những điểm quan trọng cần ghi nhớ.\n\n"
        f"--- TRANSCRIPT ---\n{transcript}"
    )
    return _stream_messages([{"role": "user", "content": prompt}], max_tokens=2048)


def stream_explain(title: str, clock: str, window_transcript: str) -> Iterator[str]:
    prompt = (
        f"Trong bài '{title}', người học đang xem quanh mốc {clock}. "
        f"Dưới đây là đoạn transcript quanh thời điểm đó. "
        f"Hãy giải thích rõ ràng, dễ hiểu đoạn này đang nói về điều gì, "
        f"và làm rõ các thuật ngữ xuất hiện.\n\n"
        f"--- ĐOẠN TRANSCRIPT ---\n{window_transcript}"
    )
    return _stream_messages([{"role": "user", "content": prompt}], max_tokens=1500)


def stream_chat(title: str, transcript: str, history: list[dict], question: str) -> Iterator[str]:
    context = (
        f"Bối cảnh: người học đang hỏi về bài '{title}'. "
        f"Transcript bài học (dùng làm căn cứ trả lời):\n\n{transcript}"
    )
    messages: list[dict] = [{"role": "user", "content": context},
                            {"role": "assistant", "content": "Mình đã đọc transcript. Bạn hỏi gì về bài này?"}]
    for h in history[-8:]:
        role = "user" if h.get("role") == "user" else "assistant"
        messages.append({"role": role, "content": str(h.get("content", ""))})
    messages.append({"role": "user", "content": question})
    return _stream_messages(messages, max_tokens=2048)
