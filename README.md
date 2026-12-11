# VVT Learning Manager (CourseHub)

Web app chạy **local** để quản lý việc tự học từ kho khóa học video trên máy: duyệt khóa, xem video
kèm phụ đề song ngữ, theo dõi tiến độ, ghi chú & đánh dấu theo mốc thời gian, dựng **cây kiến thức
(mindmap) phân tầng**, và dùng **AI (Claude)** để tóm tắt / giải thích / hỏi đáp dựa trên phụ đề.

Tiến độ và ghi chú được lưu trong file ẩn `.coursehub.json` **ngay trong từng folder khóa học** —
không khóa cứng dữ liệu vào app, copy khóa đi đâu là mang theo ghi chú tới đó.

> Quét thư mục gốc chứa các khóa (mặc định là thư mục cha của app). Mỗi khóa là một folder, trong đó
> mỗi bài gồm `Tên.mp4` + phụ đề `Tên.en_US.srt` / `Tên_vi.srt` + file mô tả `Tên (Description).html`.

---

## ✨ Tính năng

- **Duyệt khóa học** theo cây *Khóa → Module → Bài*, kèm % hoàn thành và "Tiếp tục xem".
- **Xem video** phát trực tiếp (hỗ trợ HTTP Range → tua/seek mượt), phụ đề **English / Tiếng Việt**
  chọn được (tự chuyển `.srt` → WebVTT).
- **Transcript tương tác**: danh sách phụ đề bấm để nhảy tới mốc, dòng đang phát tự được highlight.
- **Tiến độ & resume**: tự nhớ chỗ xem dở, tự đánh dấu hoàn thành khi xem ≥ 90%.
- **Ghi chú** gắn mốc thời gian, **đánh dấu** các đoạn quan trọng.
- 🌳 **Cây kiến thức (mindmap) phân tầng**: thêm nhánh gốc / nhánh con không giới hạn, gắn nhánh với
  bài học tại mốc thời gian, và **chế độ trình chiếu slide** để ôn tập trực quan.
- ⬇ **Kết nối Obsidian**: xuất ghi chú + đánh dấu + cây kiến thức ra **Markdown** và **`.canvas`**
  (JSON Canvas) để mở thành sơ đồ trực quan trong Obsidian; tự phát hiện vault có sẵn.
- 🤖 **AI (Claude)**: *Tóm tắt bài*, *Giải thích đoạn đang xem*, *Hỏi đáp* — dùng phụ đề làm ngữ
  cảnh, trả lời tiếng Việt, hiển thị dần (streaming), có cache để không gọi lại tốn tiền.

---

## 🧱 Công nghệ

- **Backend**: Python 3.10+ · FastAPI · Uvicorn · chạy bằng [`uv`](https://docs.astral.sh/uv/).
- **Frontend**: React 18 + Material UI (MUI) + MUI X Charts, build bằng [Vite](https://vite.dev/).
  Nguồn ở `frontend/`, build ra thư mục `web/` để FastAPI phục vụ tĩnh.
- **AI**: Anthropic SDK (Claude). Mặc định model `claude-sonnet-5-5`, đổi được trong `.env`.
- **Lưu trữ**: file JSON ẩn trong từng folder khóa học (không cần database).

> **Chạy app không cần Node** — bản build đã nằm sẵn trong `web/`. Chỉ khi muốn **sửa giao diện**
> mới cần build lại: `cd frontend && npm install && npm run build` (hoặc `npm run dev` để build theo
> dõi thay đổi). Runtime vẫn chỉ cần `./run.sh`.

---

## 🚀 Cài đặt & chạy

Yêu cầu: `uv`, `ffmpeg` (tùy chọn), và một thư mục chứa các khóa học video.

```bash
# 1. Clone
git clone https://github.com/VVThanh-hnahTVV/VVT_Learning_Manager.git
cd VVT_Learning_Manager

# 2. Cấu hình
cp .env.example .env     # mở .env chỉnh COURSE_ROOT và (tùy chọn) ANTHROPIC_API_KEY

# 3. Chạy (uv tự tạo môi trường & cài thư viện ở lần đầu)
./run.sh                 # hoặc: uv run uvicorn app.main:app --host 127.0.0.1 --port 8777
```

Mở trình duyệt: **http://127.0.0.1:8777**

### Biến môi trường (`.env`)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `COURSE_ROOT` | thư mục cha của app | Thư mục gốc chứa các folder khóa học |
| `ANTHROPIC_API_KEY` | *(trống)* | Khóa API Claude. Trống → AI tắt, các tính năng khác vẫn chạy |
| `AI_MODEL` | `claude-sonnet-5-5` | Model AI. Đặt `claude-haiku-5-5` để rẻ gần như miễn phí |
| `HOST` / `PORT` | `127.0.0.1` / `8777` | Địa chỉ server (nên giữ localhost) |

---

## 🤖 Bật tính năng AI

Tính năng AI dùng **Claude API** (console.anthropic.com), **tách biệt với gói Claude Pro** —
Pro không bao gồm API, cần nạp credit riêng (pay-as-you-go). Chi phí rất thấp vì chỉ gửi phụ đề:
một bài ~10 phút tốn **~$0.015** với Sonnet, hoặc **~$0.0005** với Haiku.

1. Tạo key tại https://console.anthropic.com/settings/keys và nạp một ít credit.
2. Dán vào `.env`: `ANTHROPIC_API_KEY=sk-ant-...` (tiết kiệm thì thêm `AI_MODEL=claude-haiku-5-5`).
3. Khởi động lại server.

---

## 📂 Cấu trúc project

```
coursehub-app/
├─ app/
│  ├─ main.py         # FastAPI: routes + phục vụ frontend
│  ├─ config.py       # đọc .env, cấu hình
│  ├─ paths.py        # resolve đường dẫn an toàn (chặn path traversal)
│  ├─ scanner.py      # quét khóa → module → bài; bỏ qua subtree git repo
│  ├─ storage.py      # đọc/ghi .coursehub.json (tiến độ, ghi chú, cây kiến thức)
│  ├─ subtitles.py    # parse SRT, SRT→VTT, dựng transcript cho AI
│  ├─ ai.py           # Claude: tóm tắt / giải thích / hỏi đáp (SSE streaming)
│  └─ obsidian.py     # xuất Markdown + .canvas (JSON Canvas)
├─ frontend/          # nguồn giao diện React + MUI (Vite)
│  ├─ index.html · vite.config.js · package.json
│  └─ src/            # App, views (Dashboard, CourseView…), components (Player, Transcript…)
├─ web/               # BẢN BUILD (Vite) mà FastAPI phục vụ: index.html + assets/ + logo/favicon
├─ pyproject.toml · run.sh · .env.example · .gitignore
```

### Mô hình dữ liệu `.coursehub.json`

Mỗi folder khóa học có một file lưu: tiến độ + vị trí xem dở của từng bài, ghi chú/đánh dấu gắn
timestamp, cây kiến thức toàn khóa, và cache kết quả AI.

---

## 🔒 An toàn

- Chỉ bind `127.0.0.1` — chỉ truy cập được từ máy bạn.
- Chặn **path traversal**: mọi đường dẫn phải nằm trong `COURSE_ROOT`.
- `.env` (chứa API key) và `.coursehub.json` đã nằm trong `.gitignore`, **không bị commit**.
- Phụ đề/video stream trực tiếp từ đĩa, không sao chép dữ liệu ra ngoài.

---

## 🗺️ Dự kiến phát triển

- [ ] Tìm kiếm full-text xuyên toàn bộ phụ đề → nhảy tới đúng phút trong video.
- [ ] Hỗ trợ **Ollama** (AI chạy local, miễn phí, offline).
- [ ] Đọc PDF / Markdown (Obsidian) trong khóa; phát file âm thanh `.wav`.
- [ ] Xuất ghi chú sang Anki (flashcard).

---

## 📝 Giấy phép

Dự án cá nhân phục vụ việc tự học.
