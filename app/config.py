"""Cấu hình app, đọc từ biến môi trường / file .env."""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

# app/config.py -> app/ -> coursehub-app/ -> COURSE/
APP_DIR = Path(__file__).resolve().parent.parent
DEFAULT_COURSE_ROOT = APP_DIR.parent

# Nạp .env nằm cạnh pyproject.toml (nếu có)
load_dotenv(APP_DIR / ".env")


class Settings:
    def __init__(self) -> None:
        root = os.environ.get("COURSE_ROOT", str(DEFAULT_COURSE_ROOT))
        self.course_root: Path = Path(root).expanduser().resolve()
        self.anthropic_api_key: str = os.environ.get("ANTHROPIC_API_KEY", "").strip()
        self.ai_model: str = os.environ.get("AI_MODEL", "claude-sonnet-5-5").strip()
        self.host: str = os.environ.get("HOST", "127.0.0.1").strip()
        self.port: int = int(os.environ.get("PORT", "8777"))

    @property
    def ai_enabled(self) -> bool:
        return bool(self.anthropic_api_key)


settings = Settings()

# Tên folder của chính app — scanner sẽ bỏ qua.
APP_FOLDER_NAME = APP_DIR.name

# Các folder không coi là khóa học / không duyệt vào.
IGNORED_DIRS = {
    APP_FOLDER_NAME,
    "node_modules",
    "site-packages",
    ".obsidian",
    "__pycache__",
    ".git",
    ".venv",
    "venv",
    ".idea",
    ".vscode",
}

# File lưu tiến độ trong mỗi folder khóa học.
STATE_FILENAME = ".coursehub.json"
