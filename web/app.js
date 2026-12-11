"use strict";

// ==================== Helpers ====================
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

function fmt(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(sec / 60), s = sec % 60;
  if (m >= 60) { const hh = Math.floor(m / 60); return `${hh}:${String(m % 60).padStart(2, "0")}:${String(s).padStart(2, "0")}`; }
  return `${m}:${String(s).padStart(2, "0")}`;
}

function baseTitle(id) {
  return (id || "").split("/").pop().replace(/\.(mp4|webm|mkv|m4v|mov)$/i, "");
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
  toastTimer = setTimeout(() => t.classList.remove("show"), 2400);
}

function cssEsc(s) { return (window.CSS && CSS.escape) ? CSS.escape(s) : s.replace(/"/g, '\\"'); }

// ==================== State ====================
const S = {
  config: null, course: null, lesson: null,
  cues: [], subPath: null, progress: null,
  activeTab: "notes", lastSave: 0, chatHistory: [], knowledge: [],
  pane: { left: "open", right: "open" },
};

// ==================== Theme ====================
function currentTheme() { return document.documentElement.getAttribute("data-theme") || "dark"; }
function setTheme(t) {
  document.documentElement.setAttribute("data-theme", t);
  try { localStorage.setItem("ch_theme", t); } catch (e) {}
  const ic = document.getElementById("theme-ic");
  if (ic) ic.textContent = t === "light" ? "☀" : "☾";
}
function toggleTheme() { setTheme(currentTheme() === "light" ? "dark" : "light"); }

// ==================== Panes (collapse) ====================
function loadPaneState() {
  try {
    S.pane.left = localStorage.getItem("ch_left") === "closed" ? "closed" : "open";
    S.pane.right = localStorage.getItem("ch_right") === "closed" ? "closed" : "open";
  } catch (e) {}
}
function applyPaneState() {
  const view = main().querySelector(".course-view");
  if (view) { view.setAttribute("data-left", S.pane.left); view.setAttribute("data-right", S.pane.right); }
  const bl = document.getElementById("toggle-left"), br = document.getElementById("toggle-right");
  if (bl) bl.setAttribute("aria-pressed", String(S.pane.left === "open"));
  if (br) br.setAttribute("aria-pressed", String(S.pane.right === "open"));
}
function toggleLeft() {
  S.pane.left = S.pane.left === "open" ? "closed" : "open";
  try { localStorage.setItem("ch_left", S.pane.left); } catch (e) {}
  applyPaneState();
}
function toggleRight() {
  S.pane.right = S.pane.right === "open" ? "closed" : "open";
  try { localStorage.setItem("ch_right", S.pane.right); } catch (e) {}
  applyPaneState();
}

function setView(v) { document.getElementById("app").setAttribute("data-view", v); }

function setCrumb(parts) {
  const c = document.getElementById("crumb");
  c.innerHTML = "";
  parts.forEach((p, i) => {
    if (i) c.appendChild(h("span", { class: "sep" }, "›"));
    if (p.onClick) c.appendChild(h("a", { onclick: p.onClick }, p.text));
    else c.appendChild(h("span", { class: "cur" }, p.text));
  });
}

// ==================== Init ====================
function init() {
  loadPaneState();
  setTheme(currentTheme());
  document.getElementById("brand").addEventListener("click", showDashboard);
  document.getElementById("theme-btn").addEventListener("click", toggleTheme);
  document.getElementById("toggle-left").addEventListener("click", toggleLeft);
  document.getElementById("toggle-right").addEventListener("click", toggleRight);
  document.addEventListener("keydown", (e) => {
    if (e.altKey && e.key === "1") { e.preventDefault(); toggleLeft(); }
    else if (e.altKey && e.key === "2") { e.preventDefault(); toggleRight(); }
  });

  api("/api/config").then((cfg) => {
    S.config = cfg;
    const pill = document.getElementById("ai-pill");
    pill.textContent = cfg.ai_enabled ? "AI sẵn sàng" : "AI tắt";
    pill.className = "ai-pill " + (cfg.ai_enabled ? "on" : "");
    pill.title = cfg.ai_enabled ? "AI: " + cfg.ai_model : "Thêm ANTHROPIC_API_KEY vào .env để bật AI";
    document.getElementById("brand").title = "Về trang chủ · " + cfg.course_root;
  }).catch(() => toast("Không kết nối được server"));

  showDashboard();
}

// ==================== Dashboard ====================
async function showDashboard() {
  S.course = S.lesson = null;
  setView("dashboard");
  setCrumb([]);
  main().innerHTML = "";
  const wrap = h("div", { class: "dashboard" }, [
    h("h1", { class: "dash-title" }, "Không gian học tập"),
    h("div", { class: "dash-sub" }, "Chọn chỗ bạn dừng lại, hoặc mở một khóa mới."),
  ]);
  const body = h("div", {}, h("div", { class: "empty-hint" }, "Đang quét khóa học…"));
  wrap.appendChild(body);
  main().appendChild(wrap);

  try {
    const { courses } = await api("/api/courses");
    body.innerHTML = "";
    if (!courses.length) { body.appendChild(h("div", { class: "empty-hint" }, "Chưa tìm thấy khóa học nào có video trong thư mục.")); return; }

    const resuming = courses.filter((c) => c.continue_lesson);
    if (resuming.length) {
      const grid = h("div", { class: "resume-grid" });
      resuming.forEach((c) => {
        grid.appendChild(h("div", { class: "resume-card", onclick: () => openCourse(c.id, c.continue_lesson) }, [
          h("div", { class: "play" }, "▶"),
          h("div", {}, [
            h("div", { class: "rc-course" }, c.name),
            h("div", { class: "rc-lesson" }, baseTitle(c.continue_lesson)),
            h("div", { class: "rc-meta" }, `Hoàn thành ${c.completed_lessons}/${c.total_lessons} bài`),
          ]),
        ]));
      });
      body.appendChild(h("section", { class: "hero" }, [h("div", { class: "hero-label" }, "Tiếp tục học"), grid]));
    }

    body.appendChild(h("div", { class: "section-label" }, "Thư viện khóa học"));
    const grid = h("div", { class: "course-grid" });
    courses.forEach((c) => {
      grid.appendChild(h("div", { class: "course-card", onclick: () => openCourse(c.id, c.continue_lesson) }, [
        h("div", { class: "cc-top" }, [
          ring(c.progress_pct),
          h("div", { class: "title" }, c.name),
        ]),
        h("div", { class: "bar" }, h("i", { style: `width:${c.progress_pct}%` })),
        h("div", { class: "cc-foot" }, [
          h("span", {}, `${c.completed_lessons}/${c.total_lessons} bài`),
          h("span", { class: "go" }, c.continue_lesson ? "Tiếp tục" : c.progress_pct ? "Xem tiếp" : "Bắt đầu"),
        ]),
      ]));
    });
    body.appendChild(grid);
  } catch (e) { body.innerHTML = ""; body.appendChild(h("div", { class: "empty-hint" }, "Lỗi: " + e.message)); }
}

function ring(pct) {
  return h("div", { class: "ring", style: `--p:${pct}` }, h("span", { class: "pct" }, pct + "%"));
}

// ==================== Course view (3 cột) ====================
async function openCourse(courseId, autoLesson) {
  setView("course");
  main().innerHTML = "";
  const loading = h("div", { class: "empty-hint" }, "Đang tải khóa học…");
  main().appendChild(loading);
  try {
    S.course = await api("/api/courses/" + encodeURIComponent(courseId));
    S.progress = await api("/api/progress?course=" + encodeURIComponent(courseId));
  } catch (e) { loading.textContent = "Lỗi: " + e.message; return; }

  setCrumb([{ text: "Khóa học", onClick: showDashboard }, { text: S.course.name }]);

  main().innerHTML = "";
  const view = h("div", { class: "course-view" });

  // --- Panel trái ---
  const left = h("aside", { class: "pane pane-left" }, [
    h("div", { class: "pane-head" }, [
      h("span", { class: "ph-title" }, "BÀI HỌC"),
      h("button", { class: "collapse-x", title: "Thu gọn", onclick: toggleLeft }, "‹"),
    ]),
    h("div", { class: "pane-scroll", id: "lesson-list" }),
  ]);

  // --- Giữa ---
  const center = h("section", { class: "pane-center" }, h("div", { class: "player-empty" }, "Chọn một bài ở bên trái để bắt đầu."));

  // --- Panel phải (tabs) ---
  const right = h("aside", { class: "pane pane-right" }, [
    h("div", { class: "pane-head" }, [
      buildTabs(),
      h("button", { class: "collapse-x", title: "Thu gọn", onclick: toggleRight }, "›"),
    ]),
    h("div", { class: "pane-scroll tab-body", id: "tab-body" }, h("div", { class: "empty-hint" }, "Chọn một bài để xem ghi chú.")),
  ]);

  view.append(
    left, center, right,
    h("button", { class: "rail rail-left", onclick: toggleLeft }, "Bài học ›"),
    h("button", { class: "rail rail-right", onclick: toggleRight }, "‹ Ghi chú"),
  );
  main().appendChild(view);
  applyPaneState();

  renderLeftPane(document.getElementById("lesson-list"));

  let target = autoLesson;
  if (!target) { const f = firstLesson(); target = f ? f.id : null; }
  if (target) selectLesson(target);
}

function buildTabs() {
  const tabs = h("div", { class: "tabs" });
  [["notes", "Ghi chú"], ["transcript", "Phụ đề"], ["ai", "AI"], ["bookmarks", "Đánh dấu"]].forEach(([key, label]) => {
    tabs.appendChild(h("div", { class: "tab" + (key === S.activeTab ? " active" : ""), "data-tab": key, onclick: () => switchTab(key) }, label));
  });
  return tabs;
}

function firstLesson() { for (const m of S.course.modules) if (m.lessons.length) return m.lessons[0]; return null; }
function findLesson(id) { for (const m of S.course.modules) for (const l of m.lessons) if (l.id === id) return l; return null; }

function renderLeftPane(box) {
  box.innerHTML = "";
  box.appendChild(h("div", { class: "course-summary" }, [
    h("div", { class: "cs-top" }, [ring(S.course.progress_pct), h("div", { class: "cs-name" }, S.course.name)]),
    h("div", { class: "cs-meta" }, `${S.course.completed_lessons}/${S.course.total_lessons} bài đã học`),
  ]));
  box.appendChild(h("div", { class: "course-tools" }, [
    h("button", { onclick: openKnowledge }, "🌳 Cây kiến thức"),
    h("button", { class: "ghost", onclick: exportObsidian, title: "Xuất Markdown + Canvas cho Obsidian" }, "⬇ Obsidian"),
  ]));
  S.course.modules.forEach((m, idx) => {
    const lessonsBox = h("div", { class: "lessons" });
    m.lessons.forEach((l) => lessonsBox.appendChild(lessonItem(l)));
    const mod = h("div", { class: "module" + (idx !== 0 && S.course.modules.length > 1 ? "" : "") }, [
      h("div", { class: "mhead", onclick: (e) => e.currentTarget.parentElement.classList.toggle("collapsed") }, [
        h("span", { class: "caret" }, "▾"),
        h("span", {}, m.name),
        h("span", { class: "mcount" }, `${m.completed}/${m.total}`),
      ]),
      lessonsBox,
    ]);
    box.appendChild(mod);
  });
}

function statusClass(l) { return l.completed ? "done" : (l.watched_pct > 0 ? "doing" : "todo"); }

function lessonItem(l) {
  const item = h("div", { class: "lesson-item", "data-lid": l.id, onclick: () => selectLesson(l.id) }, [
    h("div", { class: "status " + statusClass(l) }),
    h("div", { style: "flex:1;min-width:0" }, [
      h("div", { class: "li-title" }, l.title),
      lessonTags(l),
    ]),
  ]);
  if (S.lesson && S.lesson.id === l.id) item.classList.add("active");
  return item;
}

function lessonTags(l) {
  const box = h("div", { class: "li-tags" });
  if (l.watched_pct > 0 && !l.completed) box.appendChild(h("span", { class: "tg" }, `${l.watched_pct}%`));
  if (l.note_count) box.appendChild(h("span", { class: "tg" }, `📝 ${l.note_count}`));
  if (l.bookmark_count) box.appendChild(h("span", { class: "tg" }, `⭐ ${l.bookmark_count}`));
  if (l.subs && l.subs.vi) box.appendChild(h("span", { class: "tg vi" }, "vi"));
  return box;
}

// ==================== Chọn & phát bài ====================
function selectLesson(lessonId) {
  const l = findLesson(lessonId);
  if (!l) return;
  if (document.getElementById("app").getAttribute("data-view") !== "course") { openCourse(S.course.id, lessonId); return; }
  S.lesson = l;
  S.chatHistory = [];
  document.querySelectorAll(".lesson-item").forEach((n) => n.classList.toggle("active", n.dataset.lid === lessonId));

  S.subPath = l.subs ? (l.subs.en || l.subs.vi || (l.subs.others[0] && l.subs.others[0].path) || null) : null;

  const center = main().querySelector(".pane-center");
  center.innerHTML = "";
  const video = h("video", { id: "player", controls: "", preload: "metadata" });
  center.appendChild(h("div", { class: "video-wrap" }, video));
  video.src = "/api/stream?path=" + encodeURIComponent(l.video_path);
  rebuildTrack(video);

  const scroll = h("div", { class: "center-scroll" }, [
    h("div", { class: "lesson-bar" }, [
      h("div", { class: "lt" }, l.title),
      h("button", { class: "mark", onclick: addBookmark }, "⭐ Đánh dấu mốc này"),
      h("button", { id: "btn-complete", onclick: toggleComplete }, l.completed ? "✓ Đã học xong" : "Đánh dấu đã học"),
      buildSubSelect(video),
    ]),
    renderDescription(),
  ]);
  center.appendChild(scroll);

  setupPlayer(video);
  loadTranscript();
  renderTab();
}

function renderDescription() {
  const box = h("div", { class: "lesson-desc" });
  box.appendChild(h("h2", {}, "Mô tả bài học"));
  if (S.lesson.description_path) {
    box.appendChild(h("iframe", { class: "doc", sandbox: "", src: "/api/doc?path=" + encodeURIComponent(S.lesson.description_path) }));
  } else {
    box.appendChild(h("div", { class: "empty-hint" }, "Bài này không có phần mô tả riêng."));
  }
  return box;
}

function buildSubSelect(video) {
  const subs = S.lesson.subs || {};
  const opts = [];
  if (subs.en) opts.push(["English", subs.en]);
  if (subs.vi) opts.push(["Tiếng Việt", subs.vi]);
  (subs.others || []).forEach((o) => opts.push([o.label, o.path]));
  const wrap = h("span", { class: "sub-select" });
  if (!opts.length) { wrap.appendChild(h("span", {}, "Không có phụ đề")); return wrap; }
  const sel = h("select");
  opts.forEach(([label, path]) => { const o = h("option", { value: path }, label); if (path === S.subPath) o.selected = true; sel.appendChild(o); });
  sel.addEventListener("change", () => {
    S.subPath = sel.value; rebuildTrack(video); loadTranscript();
    if (S.activeTab === "transcript") renderTab();
  });
  wrap.append(h("span", {}, "Phụ đề"), sel);
  return wrap;
}

function rebuildTrack(video) {
  [...video.querySelectorAll("track")].forEach((t) => t.remove());
  if (!S.subPath) return;
  const track = h("track", {
    kind: "subtitles", default: "",
    srclang: S.subPath.includes("_vi") ? "vi" : "en",
    src: "/api/subtitle?path=" + encodeURIComponent(S.subPath), label: "Phụ đề",
  });
  video.appendChild(track);
  setTimeout(() => { if (video.textTracks[0]) video.textTracks[0].mode = "showing"; }, 200);
}

// ==================== Player + tiến độ ====================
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
  video.addEventListener("ended", () => saveProgress(video, true));
  window.addEventListener("beforeunload", () => beaconProgress(video));
  window.__video = video;
}

async function saveProgress(video, completed) {
  if (!S.lesson || !video.duration) return;
  try {
    const les = await api("/api/progress", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ course: S.course.id, lesson_id: S.lesson.id, position_sec: video.currentTime, duration_sec: video.duration, completed: completed === true ? true : undefined }),
    });
    applyLessonState(les);
  } catch (e) {}
}

function beaconProgress(video) {
  if (!S.lesson || !video || !video.duration) return;
  const payload = JSON.stringify({ course: S.course.id, lesson_id: S.lesson.id, position_sec: video.currentTime, duration_sec: video.duration });
  navigator.sendBeacon("/api/progress-beacon", new Blob([payload], { type: "application/json" }));
}

function applyLessonState(les) {
  S.progress.lessons = S.progress.lessons || {};
  S.progress.lessons[S.lesson.id] = les;
  S.lesson.completed = les.completed;
  S.lesson.watched_pct = les.watched_pct;
  S.lesson.note_count = (les.notes || []).length;
  S.lesson.bookmark_count = (les.bookmarks || []).length;
  const item = document.querySelector(`.lesson-item[data-lid="${cssEsc(S.lesson.id)}"]`);
  if (item) {
    const dot = item.querySelector(".status");
    if (dot) dot.className = "status " + statusClass(S.lesson);
    const old = item.querySelector(".li-tags");
    if (old) old.replaceWith(lessonTags(S.lesson));
  }
  const btn = document.getElementById("btn-complete");
  if (btn) btn.textContent = les.completed ? "✓ Đã học xong" : "Đánh dấu đã học";
}

async function toggleComplete() {
  const want = !S.lesson.completed;
  const les = await api("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ course: S.course.id, lesson_id: S.lesson.id, completed: want }) });
  applyLessonState(les);
  toast(want ? "Đã đánh dấu học xong" : "Bỏ đánh dấu hoàn thành");
}

// ==================== Transcript ====================
async function loadTranscript() {
  S.cues = [];
  if (!S.subPath) return;
  try { S.cues = (await api("/api/transcript?path=" + encodeURIComponent(S.subPath))).cues; if (S.activeTab === "transcript") renderTab(); } catch (e) {}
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

// ==================== Tabs (panel phải) ====================
function switchTab(key) {
  S.activeTab = key;
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === key));
  renderTab();
}

function renderTab() {
  const body = document.getElementById("tab-body");
  if (!body) return;
  body.innerHTML = "";
  if (!S.lesson) { body.appendChild(h("div", { class: "empty-hint" }, "Chọn một bài để bắt đầu.")); return; }
  if (S.activeTab === "transcript") renderTranscript(body);
  else if (S.activeTab === "notes") renderNotes(body);
  else if (S.activeTab === "bookmarks") renderBookmarks(body);
  else if (S.activeTab === "ai") renderAI(body);
}

function renderTranscript(body) {
  if (!S.subPath) { body.appendChild(h("div", { class: "empty-hint" }, "Bài này không có phụ đề.")); return; }
  if (!S.cues.length) { body.appendChild(h("div", { class: "empty-hint" }, "Đang tải phụ đề…")); return; }
  const frag = document.createDocumentFragment();
  S.cues.forEach((c) => frag.appendChild(h("div", { class: "cue", onclick: () => seek(c.start) }, [h("span", { class: "t" }, fmt(c.start)), h("span", {}, c.text)])));
  body.appendChild(frag);
}

function seek(t) { const v = window.__video; if (v) { v.currentTime = t; v.play().catch(() => {}); } }

// ==================== Ghi chú ====================
function lessonState() { return (S.progress.lessons || {})[S.lesson.id] || { notes: [], bookmarks: [] }; }

function renderNotes(body) {
  const cur = window.__video ? window.__video.currentTime : 0;
  const ta = h("textarea", { rows: 3, placeholder: "Viết điều bạn vừa hiểu…" });
  body.appendChild(h("div", { class: "add-row" }, [
    h("div", { class: "ar-top" }, "📝 Ghi chú tại " + fmt(cur)),
    ta,
    h("div", { class: "ar-actions" }, h("button", { class: "primary", onclick: async () => {
      if (!ta.value.trim()) return;
      const t = window.__video ? window.__video.currentTime : 0;
      try {
        await api("/api/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ course: S.course.id, lesson_id: S.lesson.id, t, text: ta.value.trim() }) });
        await refreshLessonState(); renderTab(); toast("Đã lưu ghi chú");
      } catch (e) { toast("Lỗi: " + e.message); }
    } }, "Thêm ghi chú")),
  ]));

  const notes = lessonState().notes || [];
  if (!notes.length) { body.appendChild(h("div", { class: "empty-hint" }, "Chưa có ghi chú. Dừng video ở đoạn hay và ghi lại.")); return; }
  notes.forEach((n) => body.appendChild(h("div", { class: "item-row" }, [
    h("div", { class: "ir-head" }, [
      h("span", { class: "t", onclick: () => seek(n.t) }, "⏱ " + fmt(n.t)),
      h("div", { class: "actions" }, [h("button", { onclick: () => editNote(n) }, "Sửa"), h("button", { onclick: () => delNote(n.id) }, "Xóa")]),
    ]),
    h("div", { class: "note-text" }, n.text),
  ])));
}

async function editNote(n) {
  const text = prompt("Sửa ghi chú:", n.text);
  if (text == null) return;
  await api("/api/notes/" + n.id, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ course: S.course.id, lesson_id: S.lesson.id, text }) });
  await refreshLessonState(); renderTab();
}
async function delNote(id) {
  if (!confirm("Xóa ghi chú này?")) return;
  await api(`/api/notes/${id}?course=${encodeURIComponent(S.course.id)}&lesson_id=${encodeURIComponent(S.lesson.id)}`, { method: "DELETE" });
  await refreshLessonState(); renderTab();
}

// ==================== Đánh dấu ====================
const COLORS = [["red", "#FF6B78"], ["yellow", "#F3B24A"], ["green", "#49CE8B"], ["blue", "#8795FF"]];

async function addBookmark() {
  if (!S.lesson) return;
  const t = window.__video ? window.__video.currentTime : 0;
  const label = prompt("Nhãn cho mốc quan trọng này:", "Quan trọng");
  if (label == null) return;
  await api("/api/bookmarks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ course: S.course.id, lesson_id: S.lesson.id, t, label: label || "Quan trọng", color: "yellow" }) });
  await refreshLessonState();
  if (S.activeTab === "bookmarks") renderTab();
  toast("Đã đánh dấu mốc " + fmt(t));
}

function renderBookmarks(body) {
  body.appendChild(h("div", { class: "empty-hint", style: "text-align:left;padding:0 0 12px;color:var(--text-dim)" }, "Dùng nút ⭐ trên video để đánh dấu mốc quan trọng."));
  const bms = lessonState().bookmarks || [];
  if (!bms.length) { body.appendChild(h("div", { class: "empty-hint" }, "Chưa có mốc nào.")); return; }
  bms.forEach((b) => {
    const color = (COLORS.find((c) => c[0] === b.color) || COLORS[1])[1];
    body.appendChild(h("div", { class: "item-row" }, h("div", { class: "ir-head" }, [
      h("span", { class: "dot", style: `background:${color}` }),
      h("span", { class: "t", onclick: () => seek(b.t) }, "⏱ " + fmt(b.t)),
      h("span", { style: "flex:1" }, b.label),
      h("div", { class: "actions" }, h("button", { onclick: () => delBookmark(b.id) }, "Xóa")),
    ])));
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

// ==================== AI ====================
function renderAI(body) {
  if (!S.config || !S.config.ai_enabled) {
    body.appendChild(h("div", { class: "empty-hint", html: "Tính năng AI đang tắt.<br>Thêm <code>ANTHROPIC_API_KEY</code> vào file <code>.env</code> rồi khởi động lại server." }));
    return;
  }
  if (!S.subPath) { body.appendChild(h("div", { class: "empty-hint" }, "Bài này không có phụ đề nên AI chưa có nội dung để đọc.")); return; }
  body.appendChild(h("div", { class: "ai-actions" }, [
    h("button", { class: "primary", onclick: () => aiSummary(false) }, "📄 Tóm tắt bài"),
    h("button", { onclick: aiExplain }, "💡 Giải thích đoạn đang xem"),
    h("button", { class: "ghost", onclick: () => aiSummary(true) }, "↻ Tóm tắt lại"),
  ]));
  body.appendChild(h("div", { class: "ai-output", id: "ai-output" }, h("span", { style: "color:var(--text-dim)" }, "Bấm một nút ở trên, hoặc đặt câu hỏi bên dưới.")));
  body.appendChild(h("div", { class: "ai-sub" }, "Hỏi đáp về bài này"));
  const log = h("div", { class: "chat-log", id: "chat-log" });
  body.appendChild(log);
  S.chatHistory.forEach((m) => log.appendChild(h("div", { class: "chat-msg " + m.role }, m.content)));
  const input = h("input", { type: "text", placeholder: "Nhập câu hỏi rồi Enter…" });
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
      const reader = r.body.getReader(), dec = new TextDecoder();
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split("\n\n"); buf = parts.pop();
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

function aiSummary(refresh) { streamAI("/api/ai/summary", { course: S.course.id, lesson_id: S.lesson.id, title: S.lesson.title, sub_path: S.subPath, refresh }, document.getElementById("ai-output")); }
function aiExplain() { const t = window.__video ? window.__video.currentTime : 0; streamAI("/api/ai/explain", { title: S.lesson.title, sub_path: S.subPath, t, radius: 90 }, document.getElementById("ai-output")); }

async function aiChat(input) {
  const q = input.value.trim(); if (!q) return;
  input.value = "";
  const log = document.getElementById("chat-log");
  log.appendChild(h("div", { class: "chat-msg user" }, q));
  const ansEl = h("div", { class: "chat-msg assistant" }, "…");
  log.appendChild(ansEl); ansEl.scrollIntoView({ block: "nearest" });
  const ans = await streamAI("/api/ai/chat", { title: S.lesson.title, sub_path: S.subPath, question: q, history: S.chatHistory.slice() }, ansEl);
  S.chatHistory.push({ role: "user", content: q }, { role: "assistant", content: ans });
}

// ==================== Modal ====================
function modal(title, contentNode, onOk, okLabel = "Lưu") {
  const overlay = h("div", { class: "modal-overlay" });
  const okBtn = h("button", { class: "primary", onclick: async () => {
    const r = onOk ? onOk() : true;
    if (r instanceof Promise) { okBtn.disabled = true; try { await r; } finally { okBtn.disabled = false; } }
    close();
  } }, okLabel);
  function close() { overlay.remove(); document.removeEventListener("keydown", onKey); }
  function onKey(e) { if (e.key === "Escape") close(); }
  overlay.appendChild(h("div", { class: "modal-box" }, [
    h("div", { class: "modal-title" }, title), contentNode,
    h("div", { class: "modal-actions" }, [h("button", { class: "ghost", onclick: close }, "Hủy"), okBtn]),
  ]));
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
  document.addEventListener("keydown", onKey);
  document.body.appendChild(overlay);
  return { close };
}

const KCOLORS = [["blue", "#8795FF"], ["green", "#49CE8B"], ["yellow", "#F3B24A"], ["red", "#FF6B78"], ["purple", "#B57CFF"]];

function nodeForm(initial) {
  const v = initial || {};
  const titleIn = h("input", { type: "text", value: v.title || "", placeholder: "Tiêu đề nhánh…" });
  const bodyIn = h("textarea", { rows: 4, placeholder: "Nội dung / diễn giải (tùy chọn)…" }, v.body || "");
  const colorSel = h("select");
  KCOLORS.forEach(([val]) => { const o = h("option", { value: val }, val); if ((v.color || "blue") === val) o.selected = true; colorSel.appendChild(o); });
  const rows = [h("label", { class: "flabel" }, "Tiêu đề"), titleIn, h("label", { class: "flabel" }, "Nội dung"), bodyIn, h("label", { class: "flabel" }, "Màu"), colorSel];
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

// ==================== Cây kiến thức ====================
async function openKnowledge() {
  setView("knowledge");
  main().innerHTML = "";
  setCrumb([{ text: "Khóa học", onClick: showDashboard }, { text: S.course.name, onClick: () => openCourse(S.course.id, S.lesson ? S.lesson.id : null) }, { text: "Cây kiến thức" }]);
  try { S.knowledge = (await api("/api/knowledge?course=" + encodeURIComponent(S.course.id))).nodes; } catch (e) { S.knowledge = []; }
  const view = h("div", { class: "ktree-view" }, [
    h("div", { class: "ktree-bar" }, [
      h("div", { class: "kt-title" }, "🌳 " + S.course.name),
      h("button", { class: "primary", onclick: () => addKnode(null) }, "+ Nhánh gốc"),
      h("button", { onclick: startSlides }, "▶ Trình chiếu"),
      h("button", { class: "ghost", onclick: exportObsidian }, "⬇ Obsidian"),
      h("button", { class: "ghost", onclick: () => openCourse(S.course.id, S.lesson ? S.lesson.id : null) }, "← Về bài học"),
    ]),
    h("div", { class: "ktree", id: "ktree" }),
  ]);
  main().appendChild(view);
  renderTree(document.getElementById("ktree"));
}

function childrenOf(parent) { return S.knowledge.filter((n) => (n.parent || null) === parent).sort((a, b) => (a.order || 0) - (b.order || 0)); }

function renderTree(box) {
  box.innerHTML = "";
  const roots = childrenOf(null);
  if (!roots.length) { box.appendChild(h("div", { class: "empty-hint" }, "Chưa có nhánh nào. Bấm “+ Nhánh gốc” để bắt đầu vẽ bản đồ kiến thức.")); return; }
  const ul = h("div", { class: "knodes" });
  roots.forEach((r) => ul.appendChild(renderNode(r, 0)));
  box.appendChild(ul);
}

function renderNode(node) {
  const hex = (KCOLORS.find((c) => c[0] === node.color) || KCOLORS[0])[1];
  const kids = childrenOf(node.id);
  const wrap = h("div", { class: "knode", style: `--kc:${hex}` });
  const row = [
    h("span", { class: "kcaret", onclick: (e) => { e.stopPropagation(); wrap.classList.toggle("collapsed"); } }, kids.length ? "▾" : "•"),
    h("span", { class: "ktitle" }, node.title),
  ];
  if (node.lesson_id) row.push(h("span", { class: "klink", title: "Mở bài học tại mốc này", onclick: (e) => { e.stopPropagation(); jumpTo(node); } }, "▶ " + (node.t != null ? fmt(node.t) : "bài")));
  row.push(h("span", { class: "kactions" }, [
    h("button", { title: "Thêm nhánh con", onclick: (e) => { e.stopPropagation(); addKnode(node.id); } }, "+"),
    h("button", { title: "Sửa", onclick: (e) => { e.stopPropagation(); editKnode(node); } }, "✎"),
    h("button", { title: "Xóa", onclick: (e) => { e.stopPropagation(); delKnode(node); } }, "🗑"),
  ]));
  wrap.appendChild(h("div", { class: "krow" }, row));
  if (node.body) wrap.appendChild(h("div", { class: "kbody" }, node.body));
  if (kids.length) { const cb = h("div", { class: "knodes" }); kids.forEach((k) => cb.appendChild(renderNode(k))); wrap.appendChild(cb); }
  return wrap;
}

function jumpTo(node) {
  if (!node.lesson_id) return;
  if (!findLesson(node.lesson_id)) { toast("Không tìm thấy bài học liên kết"); return; }
  openCourse(S.course.id, node.lesson_id);
  if (node.t != null) setTimeout(() => seek(node.t), 800);
}

function addKnode(parent) {
  const form = nodeForm({});
  modal(parent ? "Thêm nhánh con" : "Thêm nhánh gốc", form, async () => {
    const vals = form.getValues();
    if (!vals.title) { toast("Nhập tiêu đề"); return; }
    await api("/api/knowledge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ course: S.course.id, parent, ...vals }) });
    await reloadKnowledge();
  });
}
function editKnode(node) {
  const form = nodeForm(node);
  modal("Sửa nhánh", form, async () => {
    const vals = form.getValues();
    await api("/api/knowledge/" + node.id, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ course: S.course.id, title: vals.title, body: vals.body, color: vals.color }) });
    await reloadKnowledge();
  });
}
async function delKnode(node) {
  const kids = childrenOf(node.id);
  if (!confirm(kids.length ? `Xóa "${node.title}" và toàn bộ nhánh con?` : `Xóa "${node.title}"?`)) return;
  await api(`/api/knowledge/${node.id}?course=${encodeURIComponent(S.course.id)}`, { method: "DELETE" });
  await reloadKnowledge();
}
async function reloadKnowledge() {
  S.knowledge = (await api("/api/knowledge?course=" + encodeURIComponent(S.course.id))).nodes;
  const box = document.getElementById("ktree"); if (box) renderTree(box);
}

// ==================== Slide ====================
function flattenTree() {
  const out = [];
  const rec = (parent, path) => childrenOf(parent).forEach((n) => { const p = path.concat(n.title); out.push({ node: n, path: p }); rec(n.id, p); });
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
    content.style.setProperty("--kc", (KCOLORS.find((c) => c[0] === node.color) || KCOLORS[0])[1]);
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

// ==================== Obsidian ====================
async function exportObsidian() {
  let vaults = [];
  try { vaults = (await api("/api/obsidian/vaults")).vaults; } catch (e) {}
  const sel = h("select");
  sel.appendChild(h("option", { value: "" }, "Ngay trong folder khóa học (mặc định)"));
  vaults.forEach((v) => sel.appendChild(h("option", { value: v.path }, "Vault: " + v.name + " (" + v.path + ")")));
  modal("Xuất sang Obsidian", h("div", { class: "form" }, [
    h("div", { style: "color:var(--text-dim);line-height:1.6" }, "Xuất ghi chú, đánh dấu và cây kiến thức ra Markdown + Canvas (.canvas) để mở trong Obsidian."),
    h("label", { class: "flabel" }, "Lưu vào"), sel,
  ]), async () => {
    const r = await api("/api/obsidian/export", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ course: S.course.id, vault: sel.value || null }) });
    toast("Đã xuất: " + r.markdown);
  }, "Xuất");
}

init();
