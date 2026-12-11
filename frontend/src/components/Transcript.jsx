import { useEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";

import { api } from "../api.js";
import { fmt } from "../util.js";

export default function Transcript({ subPath, videoRef, onSeek }) {
  const [cues, setCues] = useState([]);
  const [active, setActive] = useState(-1);
  const [collapsed, setCollapsed] = useState(false);
  const boxRef = useRef(null);
  const cuesRef = useRef([]);

  useEffect(() => {
    setCues([]);
    setActive(-1);
    if (!subPath) return;
    let alive = true;
    api("/api/transcript?path=" + encodeURIComponent(subPath))
      .then((d) => {
        if (alive) {
          setCues(d.cues || []);
          cuesRef.current = d.cues || [];
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [subPath]);

  // Đồng bộ dòng đang phát
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    let cur = -1;
    const onTime = () => {
      const t = v.currentTime;
      const cs = cuesRef.current;
      let a = -1;
      for (let i = 0; i < cs.length; i++) {
        if (t >= cs[i].start && t <= cs[i].end) {
          a = i;
          break;
        }
        if (t >= cs[i].start) a = i;
      }
      if (a !== cur) {
        cur = a;
        setActive(a);
      }
    };
    v.addEventListener("timeupdate", onTime);
    return () => v.removeEventListener("timeupdate", onTime);
  }, [videoRef, cues]);

  // Cuộn nội bộ tới dòng active
  useEffect(() => {
    if (active < 0 || !boxRef.current) return;
    const box = boxRef.current;
    const el = box.querySelector(`[data-i="${active}"]`);
    if (el) {
      const top = el.offsetTop - (box.clientHeight - el.clientHeight) / 2;
      box.scrollTop = Math.max(0, top);
    }
  }, [active]);

  return (
    <Box sx={{ borderBottom: 1, borderColor: "divider", bgcolor: "background.paper" }}>
      <Box
        onClick={() => setCollapsed((c) => !c)}
        sx={{ display: "flex", alignItems: "center", gap: 1, px: { xs: 2, md: 3.5 }, py: 1.3, cursor: "pointer", userSelect: "none", color: "text.secondary", "&:hover": { color: "text.primary" } }}
      >
        <ExpandMoreIcon sx={{ fontSize: 18, transition: "transform .15s", transform: collapsed ? "rotate(-90deg)" : "none" }} />
        <Typography sx={{ fontSize: 13, fontWeight: 600 }}>Phụ đề</Typography>
      </Box>
      {!collapsed && (
        <Box ref={boxRef} sx={{ position: "relative", maxHeight: 260, overflowY: "auto", px: { xs: 1.5, md: 3 }, pb: 1.8 }}>
          {!subPath ? (
            <Typography color="text.secondary" sx={{ py: 1.2 }}>Bài này không có phụ đề.</Typography>
          ) : cues.length === 0 ? (
            <Typography color="text.secondary" sx={{ py: 1.2 }}>Đang tải phụ đề…</Typography>
          ) : (
            cues.map((c, i) => (
              <Box
                key={i}
                data-i={i}
                onClick={() => onSeek(c.start)}
                className="read"
                sx={{
                  display: "flex",
                  gap: 1.2,
                  px: 1.1,
                  py: 0.7,
                  borderRadius: 1,
                  cursor: "pointer",
                  lineHeight: 1.55,
                  bgcolor: i === active ? "rgba(243,178,74,0.18)" : "transparent",
                  boxShadow: i === active ? "inset 2px 0 0 #F3B24A" : "none",
                  "&:hover": { bgcolor: i === active ? "rgba(243,178,74,0.22)" : "action.hover" },
                }}
              >
                <Box component="span" sx={{ flexShrink: 0, width: 46, color: "primary.main", fontVariantNumeric: "tabular-nums", fontSize: 12 }}>
                  {fmt(c.start)}
                </Box>
                <span>{c.text}</span>
              </Box>
            ))
          )}
        </Box>
      )}
    </Box>
  );
}
