import { useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";

import { fmt, kcolorHex } from "../util.js";

function flatten(nodes) {
  const out = [];
  const childrenOf = (p) => nodes.filter((n) => (n.parent || null) === p).sort((a, b) => (a.order || 0) - (b.order || 0));
  const rec = (p, path) =>
    childrenOf(p).forEach((n) => {
      const np = path.concat(n.title);
      out.push({ node: n, path: np });
      rec(n.id, np);
    });
  rec(null, []);
  return out;
}

export default function Slides({ knowledge, onClose, onJump }) {
  const slides = useMemo(() => flatten(knowledge), [knowledge]);
  const [i, setI] = useState(0);

  useEffect(() => {
    if (!slides.length) onClose();
  }, [slides.length, onClose]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        setI((x) => (x + 1) % slides.length);
      } else if (e.key === "ArrowLeft") setI((x) => (x - 1 + slides.length) % slides.length);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [slides.length, onClose]);

  if (!slides.length) return null;
  const { node, path } = slides[i];
  const hex = kcolorHex(node.color);

  return (
    <Box sx={{ position: "fixed", inset: 0, zIndex: 1300, bgcolor: "background.default", display: "grid", placeItems: "center", p: 6 }}>
      <IconButton onClick={onClose} sx={{ position: "fixed", top: 16, right: 20 }}><CloseIcon /></IconButton>
      <IconButton onClick={() => setI((x) => (x - 1 + slides.length) % slides.length)} sx={{ position: "fixed", left: 20, top: "50%" }}><ChevronLeftIcon fontSize="large" /></IconButton>
      <IconButton onClick={() => setI((x) => (x + 1) % slides.length)} sx={{ position: "fixed", right: 20, top: "50%" }}><ChevronRightIcon fontSize="large" /></IconButton>

      <Box sx={{ maxWidth: 860, width: "100%", textAlign: "center", borderTop: "4px solid", borderColor: hex, pt: 4 }}>
        <Typography color="text.secondary" sx={{ mb: 2, minHeight: 20 }}>{path.slice(0, -1).join("  ›  ")}</Typography>
        <Typography sx={{ fontWeight: 700, fontSize: { xs: 26, md: 38 }, lineHeight: 1.2, mb: 2.5, letterSpacing: "-0.02em" }}>{node.title}</Typography>
        {node.body && (
          <Typography className="read" sx={{ fontSize: 19, lineHeight: 1.6, mb: 2.5, whiteSpace: "pre-wrap" }}>{node.body}</Typography>
        )}
        {node.lesson_id && (
          <Button startIcon={<PlayArrowIcon />} onClick={() => { onClose(); onJump(node); }}>
            Mở bài học tại {node.t != null ? fmt(node.t) : ""}
          </Button>
        )}
      </Box>

      <Typography sx={{ position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)", color: "text.disabled", fontVariantNumeric: "tabular-nums" }}>
        {i + 1} / {slides.length}
      </Typography>
    </Box>
  );
}
