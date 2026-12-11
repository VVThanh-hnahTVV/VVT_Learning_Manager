"use strict";

// ---------------- Helpers ----------------
const $ = (sel, root = document) => root.querySelector(sel);
const main = () => document.getElementById("main");

function h(tag, attrs = {}, children = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (k === "html") e.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined) e.setAttribute(k, v);
  }
  (Array.isArray(children) ? children : [children]).forEach((c) => {
    if (c == null) return;
    e.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  });
  return e;
}

function esc(s) {
  return (s ?? "").toString().replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
}

function fmt(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(sec / 60), s = sec % 60;
  if (m >= 60) { const hh = Math.floor(m / 60); return `${hh}:${String(m % 60).padStart(2, "0")}:${String(s).padStart(2, "0")}`; }
  return `${m}:${String(s).padStart(2, "0")}`;
}

async function api(url, opts) {
  const r = await fetch(url, opts);
  if (!r.ok) {
    let msg = r.statusText;
    try { msg = (await r.json()).detail || msg; } catch (e) {}
    throw new Error(msg);
  }
  return r.json();
}

let toastTimer;
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}

// ---------------- State ----------------
const S = {
  config: null,
  course: null,      // tree của khóa đang mở
  lesson: null,      // bài đang xem
  cues: [],          // transcript cues của sub đang chọn
  subPath: null,     // đường dẫn sub đang chọn (dùng cho AI + transcript)
  progress: null,    // .coursehub.json của khóa hiện tại
  activeTab: "transcript",
  lastSave: 0,
  chatHistory: [],
  knowledge: [],
};

// ---------------- Init ----------------
async function init() {
  document.getElementById("brand").addEventListener("click", showDashboard);
  try {
    S.config = await api("/api/config");
    const aib = document.getElementById("ai-badge");
    aib.textContent = S.config.ai_enabled ? "AI: bật" : "AI: tắt";
    aib.className = "badge " + (S.config.ai_enabled ? "on" : "off");
    const rb = document.getElementById("root-badge");
    rb.textContent = S.config.course_root;
    rb.title = S.config.course_root;
  } catch (e) { toast("Không kết nối được server"); }
  showDashboard();
}

// ---------------- Dashboard ----------------
async function showDashboard() {
  S.course = S.lesson = null;
  main().innerHTML = "";
  const wrap = h("div", { class: "dashboard" });
  wrap.appendChild(h("h1", {}, "Khóa học của bạn"));
  wrap.appendChild(h("div", { class: "sub" }, "Chọn một khóa để bắt đầu học."));
  const grid = h("div", { class: "course-grid" });
  wrap.appendChild(grid);
  main().appendChild(wrap);
  grid.appendChild(h("div", { class: "empty-hint" }, "Đang quét khóa học…"));

  try {
    const { courses } = await api("/api/courses");
    grid.innerHTML = "";
    if (!courses.length) { grid.appendChild(h("div", { class: "empty-hint" }, "Chưa tìm thấy khóa học nào có video.")); return; }
    for (const c of courses) {
      const card = h("div", { class: "course-card", onclick: () => openCourse(c.id, c.continue_lesson) }, [
        h("div", { class: "title" }, c.name),
        h("div", { class: "meta" }, `${c.completed_lessons}/${c.total_lessons} bài · ${c.progress_pct}%`),
        h("div", { class: "progress-bar" }, [h("div", { style: `width:${c.progress_pct}%` })]),
        c.continue_lesson ? h("div", { class: "continue" }, "▶ Tiếp tục xem") : h("div", { class: "meta" }, "Chưa bắt đầu"),
      ]);
      grid.appendChild(card);
    }
  } catch (e) { grid.innerHTML = ""; grid.appendChild(h("div", { class: "empty-hint" }, "Lỗi: " + e.message)); }
}

// ---------------- Course view ----------------
async function openCourse(courseId, autoLesson) {
  main().innerHTML = "";
  const view = h("div", { class: "course-view" });
  const sidebar = h("div", { class: "sidebar" });
  const playerArea = h("div", { class: "player-area" });
  view.append(sidebar, playerArea);
  main().appendChild(view);
  sidebar.appendChild(h("div", { class: "empty-hint" }, "Đang tải…"));

  try {
    S.course = await api("/api/courses/" + encodeURIComponent(courseId));
    S.progress = await api("/api/progress?course=" + encodeURIComponent(courseId));
    renderSidebar(sidebar);
    renderPlayerShell(playerArea);
    // Chọn bài: tiếp tục dở, hoặc bài đầu
    let target = autoLesson;
    if (!target) { const first = firstLesson(); target = first ? first.id : null; }
    if (target) selectLesson(target); else playerArea.querySelector(".player-area").innerHTML = "";
  } catch (e) { sidebar.innerHTML = ""; sidebar.appendChild(h("div", { class: "empty-hint" }, "Lỗi: " + e.message)); }
}

function firstLesson() {
  for (const m of S.course.modules) if (m.lessons.length) return m.lessons[0];
  return null;
}
function findLesson(id) {
  for (const m of S.course.modules) for (const l of m.lessons) if (l.id === id) return l;
  return null;
}

function renderSidebar(sidebar) {
  sidebar.innerHTML = "";
  const head = h("div", { class: "course-head" }, [
    h("button", { class: "ghost", onclick: showDashboard }, "← Trang chủ"),
    h("div", { class: "name" }, S.course.name),
    h("div", { class: "meta muted" }, `${S.course.completed_lessons}/${S.course.total_lessons} bài · ${S.course.progress_pct}%`),
    h("div", { class: "progress-bar", style: "margin-top:8px" }, [h("div", { style: `width:${S.course.progress_pct}%` })]),
    h("div", { style: "display:flex;gap:6px;margin-top:10px" }, [
      h("button", { onclick: openKnowledge }, "🌳 Cây kiến thức"),
      h("button", { class: "ghost", onclick: exportObsidian, title: "Xuất Markdown + Canvas cho Obsidian" }, "⬇ Obsidian"),
    ]),
  ]);
  sidebar.appendChild(head);

  S.course.modules.forEach((m, idx) => {
    const lessonsBox = h("div", { class: "lessons" });
    m.lessons.forEach((l) => {
      const item = h("div", { class: "lesson-item", "data-lid": l.id, onclick: () => selectLesson(l.id) }, [
        h("div", { class: "check" }, l.completed ? "✓" : ""),
        h("div", { class: "lt" }, [
          document.createTextNode(l.title),
          h("div", { class: "tags" }, tagText(l)),
        ]),
      ]);
      lessonsBox.appendChild(item);
    });
    const collapsed = S.course.modules.length > 1 && idx !== 0 ? "" : "";
    const mod = h("div", { class: "module" }, [
      h("div", { class: "mhead", onclick: (e) => e.currentTarget.parentElement.classList.toggle("collapsed") }, [
        h("span", { class: "caret" }, "▾"),
        h("span", {}, `${m.name}`),
        h("span", { class: "muted", style: "margin-left:auto" }, `${m.completed}/${m.total}`),
      ]),
      lessonsBox,
    ]);
    sidebar.appendChild(mod);
  });
}

function tagText(l) {
  const parts = [];
  if (l.watched_pct > 0 && !l.completed) parts.push(`${l.watched_pct}%`);
  if (l.note_count) parts.push(`📝${l.note_count}`);
  if (l.bookmark_count) parts.push(`⭐${l.bookmark_count}`);
  if (l.subs && l.subs.vi) parts.push("vi");
  return parts.join("  ");
}

function renderPlayerShell(area) {
  area.innerHTML = "";
  area.appendChild(h("div", { class: "player-empty" }, "Chọn một bài ở thanh bên để bắt đầu."));
}

// ---------------- Select & play lesson ----------------
function selectLesson(lessonId) {
  const l = findLesson(lessonId);
  if (!l) return;
  S.lesson = l;
  S.chatHistory = [];
  // đánh dấu active ở sidebar
  document.querySelectorAll(".lesson-item").forEach((n) => n.classList.toggle("active", n.dataset.lid === lessonId));

  // chọn sub mặc định
  S.subPath = l.subs ? (l.subs.en || l.subs.vi || (l.subs.others[0] && l.subs.others[0].path) || null) : null;

  const area = main().querySelector(".player-area");
  area.innerHTML = "";

  // video
  const video = h("video", { id: "player", controls: "", preload: "metadata" });
  const videoWrap = h("div", { class: "video-wrap" }, [video]);
  area.appendChild(videoWrap);
  video.src = "/api/stream?path=" + encodeURIComponent(l.video_path);
  rebuildTrack(video);

  // lesson bar
  const subSelect = buildSubSelect(video);
  area.appendChild(h("div", { class: "lesson-bar" }, [
    h("div", { class: "lt" }, l.title),
    h("button", { onclick: () => addBookmark() }, "⭐ Đánh dấu mốc này"),
    h("button", { onclick: () => toggleComplete() , id: "btn-complete"}, l.completed ? "✓ Đã học xong" : "Đánh dấu đã học"),
    subSelect,
  ]));

  // tabs
  const tabNames = [["transcript", "Phụ đề"], ["notes", "Ghi chú"], ["bookmarks", "Đánh dấu"], ["doc", "Mô tả"], ["ai", "AI"]];
  const tabs = h("div", { class: "tabs" });
  tabNames.forEach(([key, label]) => {
    tabs.appendChild(h("div", { class: "tab" + (key === S.activeTab ? " active" : ""), "data-tab": key, onclick: () => switchTab(key) }, label));
  });
  area.appendChild(tabs);
  const body = h("div", { class: "tab-body", id: "tab-body" });
  area.appendChild(body);

  // player events
  setupPlayer(video);
  loadTranscript();
  renderTab();
}

function buildSubSelect(video) {
  const subs = S.lesson.subs || {};
  const opts = [];
  if (subs.en) opts.push(["en", "English", subs.en]);
  if (subs.vi) opts.push(["vi", "Tiếng Việt", subs.vi]);
  (subs.others || []).forEach((o, i) => opts.push(["o" + i, o.label, o.path]));
  const wrap = h("span", { class: "sub-select" });
  if (!opts.length) { wrap.appendChild(h("span", { class: "muted" }, "Không có phụ đề")); return wrap; }
  const sel = h("select");
  opts.forEach(([val, label, path]) => {
    const o = h("option", { value: path }, label);
    if (path === S.subPath) o.selected = true;
    sel.appendChild(o);
  });
  sel.addEventListener("change", () => {
    S.subPath = sel.value;
    rebuildTrack(video);
    loadTranscript();
    if (S.activeTab === "transcript") renderTab();
  });
  wrap.append(h("span", { class: "muted", style: "margin-right:6px" }, "Phụ đề:"), sel);
  return wrap;
}

function rebuildTrack(video) {
  [...video.querySelectorAll("track")].forEach((t) => t.remove());
  if (!S.subPath) return;
  const track = h("track", {
    kind: "subtitles", default: "",
    srclang: S.subPath.includes("_vi") ? "vi" : "en",
    src: "/api/subtitle?path=" + encodeURIComponent(S.subPath),
    label: "Phụ đề",
  });
  video.appendChild(track);
  setTimeout(() => { if (video.textTracks[0]) video.textTracks[0].mode = "showing"; }, 200);
}

// ---------------- Player + progress ----------------
function setupPlayer(video) {
  const st = (S.progress.lessons || {})[S.lesson.id];
  video.addEventListener("loadedmetadata", () => {
    if (st && st.position_sec > 3 && st.position_sec < video.duration - 5) {
      video.currentTime = st.position_sec;
      toast("Tiếp tục từ " + fmt(st.position_sec));
    }
  });
  video.addEventListener("timeupdate", () => {
    syncTranscript(video.currentTime);
    const now = Date.now();
    if (now - S.lastSave > 5000) { S.lastSave = now; saveProgress(video); }
  });
  video.addEventListener("pause", () => saveProgress(video));
  video.addEventListener("ended", () => { saveProgress(video, true); });
  window.addEventListener("beforeunload", () => beaconProgress(video));
  window.__video = video;
}

async function saveProgress(video, completed) {
  if (!S.lesson || !video.duration) return;
  try {
    const les = await api("/api/progress", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        course: S.course.id, lesson_id: S.lesson.id,
        position_sec: video.currentTime, duration_sec: video.duration,
        completed: completed === true ? true : undefined,
      }),
    });
    applyLessonState(les);
  } catch (e) {}
}

function beaconProgress(video) {
  if (!S.lesson || !video || !video.duration) return;
  const payload = JSON.stringify({
    course: S.course.id, lesson_id: S.lesson.id,
    position_sec: video.currentTime, duration_sec: video.duration,
  });
  navigator.sendBeacon("/api/progress-beacon", new Blob([payload], { type: "application/json" }));
}

function applyLessonState(les) {
  // cập nhật state cục bộ + UI sidebar
  S.progress.lessons = S.progress.lessons || {};
  S.progress.lessons[S.lesson.id] = les;
  S.lesson.completed = les.completed;
  S.lesson.watched_pct = les.watched_pct;
  S.lesson.note_count = (les.notes || []).length;
  S.lesson.bookmark_count = (les.bookmarks || []).length;
  const item = document.querySelector(`.lesson-item[data-lid="${cssEsc(S.lesson.id)}"]`);
  if (item) {
    item.querySelector(".check").textContent = les.completed ? "✓" : "";
    item.querySelector(".tags").textContent = tagText(S.lesson);
  }
  const btn = document.getElementById("btn-complete");
  if (btn) btn.textContent = les.completed ? "✓ Đã học xong" : "Đánh dấu đã học";
}

function cssEsc(s) { return (window.CSS && CSS.escape) ? CSS.escape(s) : s.replace(/"/g, '\\"'); }

async function toggleComplete() {
  const want = !S.lesson.completed;
  const les = await api("/api/progress", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ course: S.course.id, lesson_id: S.lesson.id, completed: want }),
  });
  applyLessonState(les);
  toast(want ? "Đã đánh dấu học xong" : "Bỏ đánh dấu");
}

// ---------------- Transcript ----------------
async function loadTranscript() {
  S.cues = [];
  if (!S.subPath) return;
  try {
    const { cues } = await api("/api/transcript?path=" + encodeURIComponent(S.subPath));
    S.cues = cues;
    if (S.activeTab === "transcript") renderTab();
  } catch (e) {}
}

function syncTranscript(t) {
  if (S.activeTab !== "transcript" || !S.cues.length) return;
  const body = document.getElementById("tab-body");
  if (!body) return;
  const cur = body.querySelector(".cue.active");
  let active = null;
  const nodes = body.querySelectorAll(".cue");
  for (let i = 0; i < S.cues.length; i++) {
    if (t >= S.cues[i].start && t <= S.cues[i].end) { active = nodes[i]; break; }
    if (t >= S.cues[i].start) active = nodes[i];
  }
  if (active && active !== cur) {
    if (cur) cur.classList.remove("active");
    active.classList.add("active");
    active.scrollIntoView({ block: "nearest" });
  }
}

// ---------------- Tabs ----------------
function switchTab(key) {
  S.activeTab = key;
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === key));
  renderTab();
}

function renderTab() {
  const body = document.getElementById("tab-body");
  if (!body) return;
  body.innerHTML = "";
  if (S.activeTab === "transcript") renderTranscript(body);
  else if (S.activeTab === "notes") renderNotes(body);
  else if (S.activeTab === "bookmarks") renderBookmarks(body);
  else if (S.activeTab === "doc") renderDoc(body);
  else if (S.activeTab === "ai") renderAI(body);
}

function renderTranscript(body) {
  if (!S.subPath) { body.appendChild(h("div", { class: "empty-hint" }, "Bài này không có phụ đề.")); return; }
  if (!S.cues.length) { body.appendChild(h("div", { class: "empty-hint" }, "Đang tải phụ đề…")); return; }
  const frag = document.createDocumentFragment();
  S.cues.forEach((c) => {
    frag.appendChild(h("div", { class: "cue", onclick: () => seek(c.start) }, [
      h("span", { class: "t" }, fmt(c.start)),
      h("span", {}, c.text),
    ]));
  });
  body.appendChild(frag);
}

function seek(t) {
  const v = window.__video;
  if (v) { v.currentTime = t; v.play().catch(() => {}); }
}

// ---------------- Notes ----------------
function lessonState() { return (S.progress.lessons || {})[S.lesson.id] || { notes: [], bookmarks: [] }; }

function renderNotes(body) {
  const v = window.__video;
  const cur = v ? v.currentTime : 0;
  const ta = h("textarea", { rows: 2, placeholder: "Ghi chú tại " + fmt(cur) + "…" });
  const addRow = h("div", { class: "add-row" }, [
    ta,
    h("button", { class: "primary", onclick: async () => {
      if (!ta.value.trim()) return;
      const t = (window.__video ? window.__video.currentTime : 0);
      try {
        await api("/api/notes", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ course: S.course.id, lesson_id: S.lesson.id, t, text: ta.value.trim() }) });
        await refreshLessonState();
        renderTab(); toast("Đã lưu ghi chú");
      } catch (e) { toast("Lỗi: " + e.message); }
    } }, "Thêm"),
  ]);
  body.appendChild(addRow);

  const notes = (lessonState().notes || []);
  if (!notes.length) { body.appendChild(h("div", { class: "empty-hint" }, "Chưa có ghi chú nào.")); return; }
  notes.forEach((n) => {
    const row = h("div", { class: "item-row" });
    row.appendChild(h("div", { class: "actions" }, [
      h("button", { onclick: () => editNote(n) }, "Sửa"),
      h("button", { onclick: () => delNote(n.id) }, "Xóa"),
    ]));
    row.appendChild(h("span", { class: "t", onclick: () => seek(n.t) }, "⏱ " + fmt(n.t)));
    row.appendChild(h("div", { class: "note-text" }, n.text));
    body.appendChild(row);
  });
}

async function editNote(n) {
  const text = prompt("Sửa ghi chú:", n.text);
  if (text == null) return;
  await api("/api/notes/" + n.id, { method: "PUT", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ course: S.course.id, lesson_id: S.lesson.id, text }) });
  await refreshLessonState(); renderTab();
}
async function delNote(id) {
  if (!confirm("Xóa ghi chú này?")) return;
  await api(`/api/notes/${id}?course=${encodeURIComponent(S.course.id)}&lesson_id=${encodeURIComponent(S.lesson.id)}`, { method: "DELETE" });
  await refreshLessonState(); renderTab();
}

// ---------------- Bookmarks ----------------
const COLORS = [["red", "#ff5c6c"], ["yellow", "#f5c451"], ["green", "#35c37a"], ["blue", "#5b8cff"]];

async function addBookmark() {
  const t = window.__video ? window.__video.currentTime : 0;
  const label = prompt("Nhãn cho mốc này:", "Quan trọng");
  if (label == null) return;
  await api("/api/bookmarks", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ course: S.course.id, lesson_id: S.lesson.id, t, label: label || "Quan trọng", color: "red" }) });
  await refreshLessonState();
  if (S.activeTab === "bookmarks") renderTab();
  toast("Đã đánh dấu " + fmt(t));
}

function renderBookmarks(body) {
  body.appendChild(h("div", { class: "muted", style: "margin-bottom:12px" }, "Mẹo: nút “⭐ Đánh dấu mốc này” phía trên lưu mốc tại vị trí đang xem."));
  const bms = (lessonState().bookmarks || []);
  if (!bms.length) { body.appendChild(h("div", { class: "empty-hint" }, "Chưa có mốc đánh dấu nào.")); return; }
  bms.forEach((b) => {
    const color = (COLORS.find((c) => c[0] === b.color) || COLORS[0])[1];
    const row = h("div", { class: "item-row" }, [
      h("div", { class: "actions" }, [h("button", { onclick: () => delBookmark(b.id) }, "Xóa")]),
      h("span", { class: "dot", style: `background:${color}` }),
      h("span", { class: "t", onclick: () => seek(b.t) }, "⏱ " + fmt(b.t)),
      h("span", { style: "margin-left:8px" }, b.label),
    ]);
    body.appendChild(row);
  });
}
async function delBookmark(id) {
  await api(`/api/bookmarks/${id}?course=${encodeURIComponent(S.course.id)}&lesson_id=${encodeURIComponent(S.lesson.id)}`, { method: "DELETE" });
  await refreshLessonState(); renderTab();
}

async function refreshLessonState() {
  S.progress = await api("/api/progress?course=" + encodeURIComponent(S.course.id));
  const les = (S.progress.lessons || {})[S.lesson.id];
  if (les) applyLessonState(les);
}

// ---------------- Doc (mô tả / quiz) ----------------
function renderDoc(body) {
  if (!S.lesson.description_path) { body.appendChild(h("div", { class: "empty-hint" }, "Bài này không có file mô tả.")); return; }
  const iframe = h("iframe", { class: "doc", sandbox: "", src: "/api/doc?path=" + encodeURIComponent(S.lesson.description_path) });
  body.appendChild(iframe);
}

// ---------------- AI ----------------
function renderAI(body) {
  if (!S.config.ai_enabled) {
    body.appendChild(h("div", { class: "empty-hint", html:
      "Tính năng AI đang tắt. Hãy thêm <code>ANTHROPIC_API_KEY</code> vào file <code>.env</code> rồi khởi động lại server." }));
    return;
  }
  if (!S.subPath) { body.appendChild(h("div", { class: "empty-hint" }, "Bài này không có phụ đề nên AI chưa có nội dung để đọc.")); return; }

  const actions = h("div", { class: "ai-actions" }, [
    h("button", { class: "primary", onclick: () => aiSummary(false) }, "📄 Tóm tắt bài"),
    h("button", { onclick: () => aiExplain() }, "💡 Giải thích đoạn đang xem"),
    h("button", { class: "ghost", onclick: () => aiSummary(true) }, "↻ Tóm tắt lại"),
  ]);
  body.appendChild(actions);
  const out = h("div", { class: "ai-output", id: "ai-output" }, h("span", { class: "muted" }, "Bấm một nút ở trên, hoặc hỏi đáp bên dưới."));
  body.appendChild(out);

  body.appendChild(h("div", { style: "margin:18px 0 8px;font-weight:600" }, "Hỏi đáp về bài này"));
  const log = h("div", { class: "chat-log", id: "chat-log" });
  body.appendChild(log);
  S.chatHistory.forEach((m) => log.appendChild(h("div", { class: "chat-msg " + m.role }, m.content)));
  const input = h("input", { type: "text", placeholder: "Nhập câu hỏi… (Enter để gửi)" });
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") aiChat(input); });
  body.appendChild(h("div", { class: "chat-input" }, [input, h("button", { class: "primary", onclick: () => aiChat(input) }, "Gửi")]));
}

function streamAI(url, payload, target) {
  target.textContent = "";
  return new Promise(async (resolve) => {
    let acc = "";
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!r.ok) { let d = r.statusText; try { d = (await r.json()).detail; } catch (e) {} target.textContent = "Lỗi: " + d; return resolve(acc); }
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop();
        for (const p of parts) {
          const line = p.trim();
          if (!line.startsWith("data:")) continue;
          const data = JSON.parse(line.slice(5).trim());
          if (data.error) { target.textContent = data.error; return resolve(acc); }
          if (data.done) return resolve(acc);
          if (data.text) { acc += data.text; target.textContent = acc; target.scrollIntoView({ block: "nearest" }); }
        }
      }
    } catch (e) { target.textContent = "Lỗi: " + e.message; }
    resolve(acc);
  });
}

function aiSummary(refresh) {
  const out = document.getElementById("ai-output");
  streamAI("/api/ai/summary", {
    course: S.course.id, lesson_id: S.lesson.id, title: S.lesson.title, sub_path: S.subPath, refresh,
  }, out);
}

function aiExplain() {
  const out = document.getElementById("ai-output");
  const t = window.__video ? window.__video.currentTime : 0;
  streamAI("/api/ai/explain", { title: S.lesson.title, sub_path: S.subPath, t, radius: 90 }, out);
}

async function aiChat(input) {
  const q = input.value.trim();
  if (!q) return;
  input.value = "";
  const log = document.getElementById("chat-log");
  log.appendChild(h("div", { class: "chat-msg user" }, q));
  const ansEl = h("div", { class: "chat-msg assistant" }, "…");
  log.appendChild(ansEl);
  ansEl.scrollIntoView({ block: "nearest" });
  const history = S.chatHistory.slice();
  const ans = await streamAI("/api/ai/chat", { title: S.lesson.title, sub_path: S.subPath, question: q, history }, ansEl);
  S.chatHistory.push({ role: "user", content: q });
  S.chatHistory.push({ role: "assistant", content: ans });
}

// ================= Modal helper =================
function modal(title, contentNode, onOk, okLabel = "Lưu") {
  const overlay = h("div", { class: "modal-overlay" });
  const okBtn = h("button", { class: "primary", onclick: async () => {
    const r = onOk ? onOk() : true;
    if (r instanceof Promise) { okBtn.disabled = true; try { await r; } finally { okBtn.disabled = false; } }
    close();
  } }, okLabel);
  function close() { overlay.remove(); document.removeEventListener("keydown", onKey); }
  function onKey(e) { if (e.key === "Escape") close(); }
  const box = h("div", { class: "modal-box" }, [
    h("div", { class: "modal-title" }, title),
    contentNode,
    h("div", { class: "modal-actions" }, [h("button", { class: "ghost", onclick: close }, "Hủy"), okBtn]),
  ]);
  overlay.appendChild(box);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
  document.addEventListener("keydown", onKey);
  document.body.appendChild(overlay);
  return { close };
}

const KCOLORS = [["blue", "#5b8cff"], ["green", "#35c37a"], ["yellow", "#f5c451"], ["red", "#ff5c6c"], ["purple", "#b57cff"]];

function nodeForm(initial) {
  const v = initial || {};
  const titleIn = h("input", { type: "text", value: v.title || "", placeholder: "Tiêu đề nhánh…" });
  const bodyIn = h("textarea", { rows: 4, placeholder: "Nội dung / diễn giải (tùy chọn)…" }, v.body || "");
  const colorSel = h("select");
  KCOLORS.forEach(([val, hex]) => { const o = h("option", { value: val }, val); if ((v.color || "blue") === val) o.selected = true; colorSel.appendChild(o); });
  const rows = [
    h("label", { class: "flabel" }, "Tiêu đề"), titleIn,
    h("label", { class: "flabel" }, "Nội dung"), bodyIn,
    h("label", { class: "flabel" }, "Màu"), colorSel,
  ];
  let linkChk = null;
  if (S.lesson) {
    const t = window.__video ? window.__video.currentTime : 0;
    linkChk = h("input", { type: "checkbox" });
    if (v.lesson_id) linkChk.checked = true;
    rows.push(h("label", { class: "flabel row" }, [linkChk, document.createTextNode(` Gắn với bài "${S.lesson.title}" tại ${fmt(t)}`)]));
  }
  const wrap = h("div", { class: "form" }, rows);
  wrap.getValues = () => {
    const out = { title: titleIn.value.trim(), body: bodyIn.value.trim(), color: colorSel.value };
    if (linkChk && linkChk.checked) { out.lesson_id = S.lesson.id; out.t = window.__video ? window.__video.currentTime : 0; }
    return out;
  };
  setTimeout(() => titleIn.focus(), 50);
  return wrap;
}

// ================= Knowledge tree =================
async function openKnowledge() {
  const area = main().querySelector(".player-area");
  if (!area) return;
  area.innerHTML = "";
  const { nodes } = await api("/api/knowledge?course=" + encodeURIComponent(S.course.id));
  S.knowledge = nodes;
  const header = h("div", { class: "lesson-bar" }, [
    h("div", { class: "lt" }, "🌳 Cây kiến thức — " + S.course.name),
    h("button", { class: "primary", onclick: () => addKnode(null) }, "+ Nhánh gốc"),
    h("button", { onclick: startSlides }, "▶ Trình chiếu"),
    h("button", { class: "ghost", onclick: exportObsidian }, "⬇ Obsidian"),
    S.lesson ? h("button", { class: "ghost", onclick: () => selectLesson(S.lesson.id) }, "← Về bài học") : null,
  ]);
  area.appendChild(header);
  const body = h("div", { class: "tab-body" }, []);
  const treeBox = h("div", { class: "ktree", id: "ktree" });
  body.appendChild(treeBox);
  area.appendChild(body);
  renderTree(treeBox);
}

function childrenOf(parent) {
  return S.knowledge.filter((n) => (n.parent || null) === parent).sort((a, b) => (a.order || 0) - (b.order || 0));
}

function renderTree(box) {
  box.innerHTML = "";
  const roots = childrenOf(null);
  if (!roots.length) { box.appendChild(h("div", { class: "empty-hint" }, "Chưa có nhánh nào. Bấm “+ Nhánh gốc” để bắt đầu vẽ bản đồ kiến thức.")); return; }
  const ul = h("div", { class: "knodes" });
  roots.forEach((r) => ul.appendChild(renderNode(r, 0)));
  box.appendChild(ul);
}

function renderNode(node, depth) {
  const hex = (KCOLORS.find((c) => c[0] === node.color) || KCOLORS[0])[1];
  const kids = childrenOf(node.id);
  const wrap = h("div", { class: "knode", style: `--kc:${hex}` });
  const rowChildren = [
    h("span", { class: "kcaret", onclick: (e) => { e.stopPropagation(); wrap.classList.toggle("collapsed"); } }, kids.length ? "▾" : "•"),
    h("span", { class: "ktitle" }, node.title),
  ];
  if (node.lesson_id) {
    rowChildren.push(h("span", { class: "klink", title: "Mở bài học tại mốc này", onclick: (e) => { e.stopPropagation(); jumpTo(node); } }, "▶ " + (node.t != null ? fmt(node.t) : "bài")));
  }
  rowChildren.push(h("span", { class: "kactions" }, [
    h("button", { title: "Thêm nhánh con", onclick: (e) => { e.stopPropagation(); addKnode(node.id); } }, "+"),
    h("button", { title: "Sửa", onclick: (e) => { e.stopPropagation(); editKnode(node); } }, "✎"),
    h("button", { title: "Xóa", onclick: (e) => { e.stopPropagation(); delKnode(node); } }, "🗑"),
  ]));
  const row = h("div", { class: "krow" }, rowChildren);
  wrap.appendChild(row);
  if (node.body) wrap.appendChild(h("div", { class: "kbody" }, node.body));
  if (kids.length) {
    const childBox = h("div", { class: "knodes" });
    kids.forEach((k) => childBox.appendChild(renderNode(k, depth + 1)));
    wrap.appendChild(childBox);
  }
  return wrap;
}

function jumpTo(node) {
  if (!node.lesson_id) return;
  const l = findLesson(node.lesson_id);
  if (!l) { toast("Không tìm thấy bài học liên kết"); return; }
  selectLesson(node.lesson_id);
  if (node.t != null) setTimeout(() => seek(node.t), 600);
}

function addKnode(parent) {
  const form = nodeForm({});
  modal(parent ? "Thêm nhánh con" : "Thêm nhánh gốc", form, async () => {
    const vals = form.getValues();
    if (!vals.title) { toast("Nhập tiêu đề"); return; }
    await api("/api/knowledge", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ course: S.course.id, parent, ...vals }) });
    await reloadKnowledge();
  });
}

function editKnode(node) {
  const form = nodeForm(node);
  modal("Sửa nhánh", form, async () => {
    const vals = form.getValues();
    await api("/api/knowledge/" + node.id, { method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ course: S.course.id, title: vals.title, body: vals.body, color: vals.color }) });
    await reloadKnowledge();
  });
}

async function delKnode(node) {
  const kids = childrenOf(node.id);
  const msg = kids.length ? `Xóa "${node.title}" và toàn bộ nhánh con?` : `Xóa "${node.title}"?`;
  if (!confirm(msg)) return;
  await api(`/api/knowledge/${node.id}?course=${encodeURIComponent(S.course.id)}`, { method: "DELETE" });
  await reloadKnowledge();
}

async function reloadKnowledge() {
  const { nodes } = await api("/api/knowledge?course=" + encodeURIComponent(S.course.id));
  S.knowledge = nodes;
  const box = document.getElementById("ktree");
  if (box) renderTree(box);
}

// ================= Slide mode =================
function flattenTree() {
  const out = [];
  const rec = (parent, path) => {
    childrenOf(parent).forEach((n) => {
      const p = path.concat(n.title);
      out.push({ node: n, path: p });
      rec(n.id, p);
    });
  };
  rec(null, []);
  return out;
}

function startSlides() {
  const slides = flattenTree();
  if (!slides.length) { toast("Chưa có nhánh nào để trình chiếu"); return; }
  let i = 0;
  const overlay = h("div", { class: "slides-overlay" });
  const content = h("div", { class: "slide" });
  const counter = h("div", { class: "slide-counter" });
  function render() {
    const { node, path } = slides[i];
    const hex = (KCOLORS.find((c) => c[0] === node.color) || KCOLORS[0])[1];
    content.style.setProperty("--kc", hex);
    content.innerHTML = "";
    content.appendChild(h("div", { class: "slide-crumb" }, path.slice(0, -1).join("  ›  ")));
    content.appendChild(h("div", { class: "slide-title" }, node.title));
    if (node.body) content.appendChild(h("div", { class: "slide-body" }, node.body));
    if (node.lesson_id) content.appendChild(h("button", { class: "ghost", onclick: () => { close(); jumpTo(node); } }, "▶ Mở bài học tại " + (node.t != null ? fmt(node.t) : "")));
    counter.textContent = `${i + 1} / ${slides.length}`;
  }
  function go(d) { i = (i + d + slides.length) % slides.length; render(); }
  function close() { overlay.remove(); document.removeEventListener("keydown", onKey); }
  function onKey(e) {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); go(1); }
    else if (e.key === "ArrowLeft") go(-1);
  }
  overlay.append(
    h("button", { class: "slide-close", onclick: close }, "✕"),
    h("button", { class: "slide-nav left", onclick: () => go(-1) }, "‹"),
    content,
    h("button", { class: "slide-nav right", onclick: () => go(1) }, "›"),
    counter,
  );
  document.addEventListener("keydown", onKey);
  document.body.appendChild(overlay);
  render();
}

// ================= Obsidian export =================
async function exportObsidian() {
  let vaults = [];
  try { vaults = (await api("/api/obsidian/vaults")).vaults; } catch (e) {}
  const sel = h("select");
  sel.appendChild(h("option", { value: "" }, "Ngay trong folder khóa học (mặc định)"));
  vaults.forEach((v) => sel.appendChild(h("option", { value: v.path }, "Vault: " + v.name + " (" + v.path + ")")));
  const form = h("div", { class: "form" }, [
    h("div", { class: "muted" }, "Xuất ghi chú, đánh dấu và cây kiến thức ra file Markdown + Canvas (.canvas) để mở trong Obsidian."),
    h("label", { class: "flabel" }, "Lưu vào"),
    sel,
  ]);
  modal("Xuất sang Obsidian", form, async () => {
    const r = await api("/api/obsidian/export", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ course: S.course.id, vault: sel.value || null }) });
    toast("Đã xuất: " + r.markdown + " + .canvas");
  }, "Xuất");
}

init();
