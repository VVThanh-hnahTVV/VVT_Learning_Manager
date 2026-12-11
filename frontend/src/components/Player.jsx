import { useEffect, useRef } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";

import { useApp } from "../AppContext.jsx";
import { apiJSON, beacon } from "../api.js";
import { fmt } from "../util.js";

export default function Player({
  lesson,
  courseId,
  resumeAt,
  completed,
  subPath,
  onSubChange,
  videoRef,
  onProgress,
  onAddBookmark,
  onToggleComplete,
}) {
  const { toast } = useApp();
  const lastSave = useRef(0);

  const subs = lesson.subs || {};
  const subOpts = [];
  if (subs.en) subOpts.push(["English", subs.en]);
  if (subs.vi) subOpts.push(["Tiếng Việt", subs.vi]);
  (subs.others || []).forEach((o) => subOpts.push([o.label, o.path]));

  async function save(forceCompleted) {
    const v = videoRef.current;
    if (!v || !v.duration) return;
    try {
      const les = await apiJSON("POST", "/api/progress", {
        course: courseId,
        lesson_id: lesson.id,
        position_sec: v.currentTime,
        duration_sec: v.duration,
        completed: forceCompleted === true ? true : undefined,
      });
      onProgress(les);
    } catch (e) {}
  }

  // Gắn sự kiện lên video
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const onLoaded = () => {
      if (resumeAt > 3 && resumeAt < v.duration - 5) {
        v.currentTime = resumeAt;
        toast("Tiếp tục từ " + fmt(resumeAt));
      }
    };
    const onTime = () => {
      const now = Date.now();
      if (now - lastSave.current > 5000) {
        lastSave.current = now;
        save();
      }
    };
    const onPause = () => save();
    const onEnded = () => save(true);
    const onUnload = () => {
      if (v.duration) {
        beacon({ course: courseId, lesson_id: lesson.id, position_sec: v.currentTime, duration_sec: v.duration });
      }
    };
    v.addEventListener("loadedmetadata", onLoaded);
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("pause", onPause);
    v.addEventListener("ended", onEnded);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      v.removeEventListener("loadedmetadata", onLoaded);
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("pause", onPause);
      v.removeEventListener("ended", onEnded);
      window.removeEventListener("beforeunload", onUnload);
      // Lưu lần cuối khi rời bài
      if (v.duration) {
        beacon({ course: courseId, lesson_id: lesson.id, position_sec: v.currentTime, duration_sec: v.duration });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Bật phụ đề khi đổi track
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const id = setTimeout(() => {
      const tracks = v.textTracks;
      for (let i = 0; i < tracks.length; i++) tracks[i].mode = "showing";
    }, 200);
    return () => clearTimeout(id);
  }, [subPath, videoRef]);

  return (
    <>
      <Box sx={{ bgcolor: "#000", display: "flex", justifyContent: "center", flexShrink: 0 }}>
        <Box
          component="video"
          ref={videoRef}
          controls
          preload="metadata"
          src={"/api/stream?path=" + encodeURIComponent(lesson.video_path)}
          sx={{ width: "100%", maxHeight: "62vh" }}
        >
          {subPath && (
            <track
              key={subPath}
              kind="subtitles"
              default
              srcLang={subPath.includes("_vi") ? "vi" : "en"}
              src={"/api/subtitle?path=" + encodeURIComponent(subPath)}
              label="Phụ đề"
            />
          )}
        </Box>
      </Box>

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.2,
          flexWrap: "wrap",
          px: { xs: 2, md: 3.5 },
          py: 1.5,
          borderBottom: 1,
          borderColor: "divider",
          bgcolor: "background.paper",
        }}
      >
        <Typography sx={{ fontWeight: 600, fontSize: 16, flex: 1, minWidth: 220 }}>{lesson.title}</Typography>
        <Button size="small" color="secondary" startIcon={<StarBorderIcon />} onClick={onAddBookmark} sx={{ bgcolor: "action.hover" }}>
          Đánh dấu mốc này
        </Button>
        <Button
          size="small"
          variant={completed ? "contained" : "outlined"}
          color={completed ? "success" : "inherit"}
          startIcon={completed ? <CheckCircleIcon /> : <CheckCircleOutlineIcon />}
          onClick={onToggleComplete}
        >
          {completed ? "Đã học xong" : "Đánh dấu đã học"}
        </Button>
        {subOpts.length > 0 ? (
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.8 }}>
            <Typography variant="caption" color="text.secondary">Phụ đề</Typography>
            <Select size="small" value={subPath || ""} onChange={(e) => onSubChange(e.target.value)} sx={{ fontSize: 13 }}>
              {subOpts.map(([label, path]) => (
                <MenuItem key={path} value={path}>{label}</MenuItem>
              ))}
            </Select>
          </Box>
        ) : (
          <Typography variant="caption" color="text.secondary">Không có phụ đề</Typography>
        )}
      </Box>
    </>
  );
}
