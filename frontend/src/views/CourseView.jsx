import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";

import { useApp } from "../AppContext.jsx";
import { api, apiJSON } from "../api.js";
import LeftPane from "../components/LeftPane.jsx";
import Player from "../components/Player.jsx";
import Transcript from "../components/Transcript.jsx";
import RightTabs from "../components/RightTabs.jsx";
import KnowledgeFullView from "./KnowledgeFullView.jsx";
import Slides from "../components/Slides.jsx";
import ObsidianDialog from "../components/ObsidianDialog.jsx";
import { fmt } from "../util.js";

function findLesson(course, id) {
  if (!course) return null;
  for (const m of course.modules) for (const l of m.lessons) if (l.id === id) return l;
  return null;
}
function firstLesson(course) {
  if (!course) return null;
  for (const m of course.modules) if (m.lessons.length) return m.lessons[0];
  return null;
}
function defaultSub(lesson) {
  const s = lesson?.subs || {};
  return s.en || s.vi || (s.others && s.others[0] && s.others[0].path) || null;
}

// Đảm bảo mỗi khóa luôn có đúng 1 node gốc chung.
async function ensureSingleRoot(courseId, courseName, nodes) {
  const roots = (nodes || []).filter((n) => !n.parent).sort((a, b) => (a.order || 0) - (b.order || 0));
  if (roots.length === 1) return nodes;
  if (roots.length === 0) {
    await apiJSON("POST", "/api/knowledge", { course: courseId, parent: null, title: courseName, color: "blue" });
  } else {
    const root = roots[0];
    for (const r of roots.slice(1)) {
      await apiJSON("PUT", "/api/knowledge/" + r.id, { course: courseId, parent: root.id });
    }
  }
  const kn = await api("/api/knowledge?course=" + encodeURIComponent(courseId));
  return kn.nodes || [];
}

export default function CourseView({ courseId, initialLessonId, showKnowledgeFull }) {
  const { navigate, setCrumb, toast, panes } = useApp();
  const [course, setCourse] = useState(null);
  const [lessons, setLessons] = useState({}); // progress.lessons
  const [knowledge, setKnowledge] = useState([]);
  const [selId, setSelId] = useState(null);
  const [subPath, setSubPath] = useState(null);
  const [activeTab, setActiveTab] = useState("knowledge");
  const [err, setErr] = useState("");
  const [slidesOpen, setSlidesOpen] = useState(false);
  const [obsidianOpen, setObsidianOpen] = useState(false);

  const videoRef = useRef(null);

  // ----- Load course -----
  useEffect(() => {
    let alive = true;
    setCourse(null);
    setErr("");
    (async () => {
      try {
        const [c, prog, kn] = await Promise.all([
          api("/api/courses/" + encodeURIComponent(courseId)),
          api("/api/progress?course=" + encodeURIComponent(courseId)),
          api("/api/knowledge?course=" + encodeURIComponent(courseId)).catch(() => ({ nodes: [] })),
        ]);
        if (!alive) return;
        setCourse(c);
        setLessons(prog.lessons || {});
        const fixed = await ensureSingleRoot(courseId, c.name, kn.nodes || []);
        if (!alive) return;
        setKnowledge(fixed);
        const target = initialLessonId || (firstLesson(c) && firstLesson(c).id) || null;
        setSelId(target);
      } catch (e) {
        if (alive) setErr(e.message);
      }
    })();
    return () => {
      alive = false;
    };
  }, [courseId, initialLessonId]);

  const lesson = useMemo(() => findLesson(course, selId), [course, selId]);

  // Reset phụ đề mặc định khi đổi bài
  useEffect(() => {
    setSubPath(defaultSub(lesson));
  }, [lesson]);

  // Breadcrumb
  useEffect(() => {
    if (!course) return;
    if (showKnowledgeFull) {
      setCrumb([
        { text: "Khóa học", onClick: () => navigate({ view: "dashboard" }) },
        { text: course.name, onClick: () => navigate({ view: "course", courseId, lessonId: selId }) },
        { text: "Cây tri thức" },
      ]);
    } else {
      setCrumb([
        { text: "Khóa học", onClick: () => navigate({ view: "dashboard" }) },
        { text: course.name },
      ]);
    }
  }, [course, showKnowledgeFull, courseId, selId, navigate, setCrumb]);

  // ----- Helpers -----
  const getLes = useCallback((id) => lessons[id] || {}, [lessons]);

  const refreshProgress = useCallback(async () => {
    try {
      const prog = await api("/api/progress?course=" + encodeURIComponent(courseId));
      setLessons(prog.lessons || {});
    } catch (e) {}
  }, [courseId]);

  const onProgress = useCallback((les) => {
    if (!selId) return;
    setLessons((m) => ({ ...m, [selId]: { ...(m[selId] || {}), ...les } }));
  }, [selId]);

  const seek = useCallback((t) => {
    const v = videoRef.current;
    if (v) {
      v.currentTime = t;
      v.play().catch(() => {});
    }
  }, []);

  const selectLesson = useCallback((id) => {
    if (showKnowledgeFull) {
      navigate({ view: "course", courseId, lessonId: id });
    }
    setSelId(id);
  }, [showKnowledgeFull, navigate, courseId]);

  const jumpTo = useCallback((node) => {
    if (!node.lesson_id) return;
    if (!findLesson(course, node.lesson_id)) {
      toast("Không tìm thấy bài học liên kết");
      return;
    }
    if (showKnowledgeFull) navigate({ view: "course", courseId, lessonId: node.lesson_id });
    setSelId(node.lesson_id);
    if (node.t != null) setTimeout(() => seek(node.t), 600);
  }, [course, showKnowledgeFull, navigate, courseId, seek, toast]);

  // ----- Knowledge ops -----
  const reloadKnowledge = useCallback(async () => {
    try {
      const kn = await api("/api/knowledge?course=" + encodeURIComponent(courseId));
      setKnowledge(kn.nodes || []);
    } catch (e) {}
  }, [courseId]);

  const rootId = useMemo(() => {
    const r = knowledge.find((n) => !n.parent);
    return r ? r.id : null;
  }, [knowledge]);

  const addNode = useCallback(async (parentId) => {
    try {
      const node = await apiJSON("POST", "/api/knowledge", { course: courseId, parent: parentId || null, title: "Node mới", color: "blue" });
      await reloadKnowledge();
      return node.id;
    } catch (e) {
      toast("Lỗi: " + e.message);
      return null;
    }
  }, [courseId, reloadKnowledge, toast]);

  const updateNode = useCallback(async (id, fields) => {
    try {
      await apiJSON("PUT", "/api/knowledge/" + id, { course: courseId, ...fields });
      await reloadKnowledge();
    } catch (e) {
      toast("Lỗi: " + e.message);
    }
  }, [courseId, reloadKnowledge, toast]);

  const linkNode = useCallback(async (id) => {
    if (!selId) { toast("Chưa mở bài học để gắn mốc"); return; }
    const t = videoRef.current ? videoRef.current.currentTime : 0;
    await updateNode(id, { lesson_id: selId, t });
    toast("Đã gắn mốc " + fmt(t));
  }, [selId, updateNode, toast]);

  const delNode = useCallback(async (node, onDone) => {
    if (!node.parent) { toast("Không thể xóa node gốc của khóa"); return; }
    const kids = knowledge.filter((n) => (n.parent || null) === node.id);
    if (!window.confirm(kids.length ? `Xóa "${node.title}" và toàn bộ node con?` : `Xóa "${node.title}"?`)) return;
    try {
      await api(`/api/knowledge/${node.id}?course=${encodeURIComponent(courseId)}`, { method: "DELETE" });
      await reloadKnowledge();
      onDone && onDone();
    } catch (e) {
      toast("Lỗi: " + e.message);
    }
  }, [knowledge, courseId, reloadKnowledge, toast]);

  const knowledgeOps = {
    knowledge,
    rootId,
    hasLesson: !!selId,
    addNode,
    updateNode,
    linkNode,
    del: delNode,
    jumpTo,
    openSlides: () => setSlidesOpen(true),
    openObsidian: () => setObsidianOpen(true),
    openFull: () => navigate({ view: "knowledge", courseId }),
  };

  // ----- Bookmark add (từ nút trên player) -----
  const addBookmark = useCallback(async () => {
    if (!selId) return;
    const t = videoRef.current ? videoRef.current.currentTime : 0;
    const label = window.prompt("Nhãn cho mốc quan trọng này:", "Quan trọng");
    if (label == null) return;
    try {
      await apiJSON("POST", "/api/bookmarks", {
        course: courseId,
        lesson_id: selId,
        t,
        label: label || "Quan trọng",
        color: "yellow",
      });
      await refreshProgress();
      toast("Đã đánh dấu mốc");
    } catch (e) {
      toast("Lỗi: " + e.message);
    }
  }, [selId, courseId, refreshProgress, toast]);

  const delBookmark = useCallback(async (id) => {
    try {
      await api(`/api/bookmarks/${id}?course=${encodeURIComponent(courseId)}&lesson_id=${encodeURIComponent(selId)}`, { method: "DELETE" });
      await refreshProgress();
    } catch (e) {
      toast("Lỗi: " + e.message);
    }
  }, [courseId, selId, refreshProgress]);

  const toggleComplete = useCallback(async () => {
    if (!selId) return;
    const want = !(getLes(selId).completed ?? lesson?.completed);
    try {
      const les = await apiJSON("POST", "/api/progress", { course: courseId, lesson_id: selId, completed: want });
      onProgress(les);
      toast(want ? "Đã đánh dấu học xong" : "Bỏ đánh dấu hoàn thành");
    } catch (e) {
      toast("Lỗi: " + e.message);
    }
  }, [selId, getLes, lesson, courseId, onProgress, toast]);

  if (err) {
    return <Box sx={{ p: 4 }}><Typography color="error">Lỗi: {err}</Typography></Box>;
  }
  if (!course) {
    return <Box sx={{ height: "100%", display: "grid", placeItems: "center" }}><CircularProgress /></Box>;
  }

  // ----- Knowledge full-screen -----
  if (showKnowledgeFull) {
    return (
      <>
        <KnowledgeFullView course={course} ops={knowledgeOps} onBack={() => navigate({ view: "course", courseId, lessonId: selId })} />
        {slidesOpen && <Slides knowledge={knowledge} onClose={() => setSlidesOpen(false)} onJump={jumpTo} />}
        {obsidianOpen && <ObsidianDialog courseId={courseId} onClose={() => setObsidianOpen(false)} />}
      </>
    );
  }

  const left = panes.left, right = panes.right;
  const cols = `${left === "open" ? "320px" : "0px"} minmax(0,1fr) ${right === "open" ? "372px" : "0px"}`;

  return (
    <Box sx={{ position: "relative", height: "100%", display: "grid", gridTemplateColumns: cols, transition: "grid-template-columns .3s" }}>
      <LeftPane
        course={course}
        lessons={lessons}
        selId={selId}
        onSelect={selectLesson}
        collapsed={left === "closed"}
      />

      <Box sx={{ display: "flex", flexDirection: "column", overflow: "hidden", bgcolor: "background.default", minWidth: 0 }}>
        {lesson ? (
          <>
            <Player
              key={lesson.id}
              lesson={lesson}
              courseId={courseId}
              resumeAt={getLes(lesson.id).position_sec || 0}
              completed={getLes(lesson.id).completed ?? lesson.completed}
              subPath={subPath}
              onSubChange={setSubPath}
              videoRef={videoRef}
              onProgress={onProgress}
              onAddBookmark={addBookmark}
              onToggleComplete={toggleComplete}
            />
            <Box sx={{ flex: 1, overflowY: "auto", minHeight: 0 }}>
              <Transcript subPath={subPath} videoRef={videoRef} onSeek={seek} />
              <Description lesson={lesson} />
            </Box>
          </>
        ) : (
          <Box sx={{ height: "100%", display: "grid", placeItems: "center", color: "text.secondary" }}>
            Chọn một bài ở bên trái để bắt đầu.
          </Box>
        )}
      </Box>

      <RightTabs
        activeTab={activeTab}
        onTab={setActiveTab}
        collapsed={right === "closed"}
        lesson={lesson}
        lessonState={getLes(selId)}
        knowledgeOps={knowledgeOps}
        videoRef={videoRef}
        subPath={subPath}
        courseId={courseId}
        onSeek={seek}
        onDelBookmark={delBookmark}
      />

      {slidesOpen && <Slides knowledge={knowledge} onClose={() => setSlidesOpen(false)} onJump={jumpTo} />}
      {obsidianOpen && <ObsidianDialog courseId={courseId} onClose={() => setObsidianOpen(false)} />}
    </Box>
  );
}

function Description({ lesson }) {
  return (
    <Box className="read" sx={{ px: { xs: 2, md: 3.5 }, py: 3, pb: 6, maxWidth: "76ch", lineHeight: 1.7 }}>
      <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1.5 }}>
        Mô tả bài học
      </Typography>
      {lesson.description_path ? (
        <Box
          component="iframe"
          sandbox=""
          src={"/api/doc?path=" + encodeURIComponent(lesson.description_path)}
          sx={{ width: "100%", minHeight: 420, border: 0, bgcolor: "#fff", borderRadius: 2 }}
        />
      ) : (
        <Typography color="text.secondary">Bài này không có phần mô tả riêng.</Typography>
      )}
    </Box>
  );
}
