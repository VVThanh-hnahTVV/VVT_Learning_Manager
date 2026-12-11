import { useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import CheckIcon from "@mui/icons-material/Check";

import { useApp } from "../AppContext.jsx";
import Ring from "./Ring.jsx";

function StatusDot({ status }) {
  if (status === "done")
    return (
      <Box sx={{ width: 16, height: 16, mt: "2px", borderRadius: "50%", bgcolor: "success.main", color: "#0b1", display: "grid", placeItems: "center", flexShrink: 0 }}>
        <CheckIcon sx={{ fontSize: 11, color: "#fff" }} />
      </Box>
    );
  const color = status === "doing" ? "secondary.main" : "divider";
  return (
    <Box sx={{ width: 16, height: 16, mt: "2px", borderRadius: "50%", border: 2, borderColor: color, flexShrink: 0, position: "relative" }}>
      {status === "doing" && <Box sx={{ position: "absolute", inset: "2px", borderRadius: "50%", bgcolor: "secondary.main" }} />}
    </Box>
  );
}

export default function LeftPane({ course, lessons, selId, onSelect, collapsed }) {
  const { togglePane } = useApp();
  const [closed, setClosed] = useState(() => new Set());

  const toggleMod = (key) =>
    setClosed((s) => {
      const n = new Set(s);
      n.has(key) ? n.delete(key) : n.add(key);
      return n;
    });

  const les = (id) => lessons[id] || {};
  const statusOf = (l) => {
    const s = les(l.id);
    const done = s.completed ?? l.completed;
    const pct = s.watched_pct ?? l.watched_pct;
    return done ? "done" : pct > 0 ? "doing" : "todo";
  };

  return (
    <Box sx={{ bgcolor: "background.paper", borderRight: 1, borderColor: "divider", display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 }}>
      <Box sx={{ flexShrink: 0, px: 1.5, py: 1.2, borderBottom: 1, borderColor: "divider", display: "flex", alignItems: "center", gap: 1 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, color: "text.secondary", letterSpacing: ".04em" }}>
          BÀI HỌC
        </Typography>
        <IconButton size="small" sx={{ ml: "auto" }} onClick={() => togglePane("left")} title="Thu gọn">
          <ChevronLeftIcon fontSize="small" />
        </IconButton>
      </Box>

      <Box sx={{ flex: 1, overflowY: "auto", minHeight: 0 }}>
        <Box sx={{ px: 2, py: 1.8, borderBottom: 1, borderColor: "divider" }}>
          <Box sx={{ display: "flex", gap: 1.5, alignItems: "center" }}>
            <Ring value={course.progress_pct} />
            <Typography sx={{ fontWeight: 600, fontSize: 15, lineHeight: 1.25 }}>{course.name}</Typography>
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: "block" }}>
            {course.completed_lessons}/{course.total_lessons} bài đã học
          </Typography>
        </Box>

        {course.modules.map((m) => {
          const isClosed = closed.has(m.key);
          return (
            <Box key={m.key} sx={{ borderBottom: 1, borderColor: "divider" }}>
              <Box
                onClick={() => toggleMod(m.key)}
                sx={{ display: "flex", alignItems: "center", gap: 1, px: 2, py: 1.3, cursor: "pointer", color: "text.secondary", userSelect: "none", "&:hover": { bgcolor: "action.hover", color: "text.primary" } }}
              >
                <ExpandMoreIcon sx={{ fontSize: 18, transition: "transform .15s", transform: isClosed ? "rotate(-90deg)" : "none" }} />
                <Typography sx={{ fontSize: 13, fontWeight: 500, flex: 1, minWidth: 0 }}>{m.name}</Typography>
                <Typography variant="caption" color="text.disabled">{m.completed}/{m.total}</Typography>
              </Box>
              {!isClosed &&
                m.lessons.map((l) => {
                  const s = les(l.id);
                  const active = l.id === selId;
                  const pct = s.watched_pct ?? l.watched_pct;
                  const noteCount = (s.notes ? s.notes.length : l.note_count) || 0;
                  const bmCount = (s.bookmarks ? s.bookmarks.length : l.bookmark_count) || 0;
                  return (
                    <Box
                      key={l.id}
                      onClick={() => onSelect(l.id)}
                      sx={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 1.2,
                        pl: "18px",
                        pr: 2,
                        py: 1,
                        cursor: "pointer",
                        borderLeft: 3,
                        borderColor: active ? "primary.main" : "transparent",
                        bgcolor: active ? "action.selected" : "transparent",
                        "&:hover": { bgcolor: active ? "action.selected" : "action.hover" },
                      }}
                    >
                      <StatusDot status={statusOf(l)} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontSize: 13, lineHeight: 1.38, fontWeight: active ? 600 : 400 }}>{l.title}</Typography>
                        <Box sx={{ display: "flex", gap: 1, mt: 0.3, fontSize: 11, color: "text.disabled", flexWrap: "wrap" }}>
                          {pct > 0 && !(s.completed ?? l.completed) && <span>{pct}%</span>}
                          {noteCount > 0 && <span>📝 {noteCount}</span>}
                          {bmCount > 0 && <span>⭐ {bmCount}</span>}
                          {l.subs && l.subs.vi && <Box component="span" sx={{ color: "primary.main" }}>vi</Box>}
                        </Box>
                      </Box>
                    </Box>
                  );
                })}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
