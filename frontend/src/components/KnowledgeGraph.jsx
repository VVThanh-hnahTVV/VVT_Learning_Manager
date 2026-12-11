import { useMemo } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import AddIcon from "@mui/icons-material/Add";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { fmt, kcolorHex } from "../util.js";

const NODE_W = 158;
const NODE_H = 48;
const H_GAP = 22;
const V_GAP = 46;
const PAD = 20;

// Bố cục cây dọc gọn (tidy tree): root trên cùng, con tỏa xuống.
function computeLayout(nodes) {
  const childrenOf = {};
  for (const n of nodes) {
    const p = n.parent || "__root__";
    (childrenOf[p] = childrenOf[p] || []).push(n);
  }
  for (const k in childrenOf) childrenOf[k].sort((a, b) => (a.order || 0) - (b.order || 0));
  const roots = childrenOf["__root__"] || [];

  const pos = {};
  let leaf = 0;
  let maxDepth = 0;
  const step = NODE_W + H_GAP;
  const rowH = NODE_H + V_GAP;

  const walk = (node, depth) => {
    maxDepth = Math.max(maxDepth, depth);
    const kids = childrenOf[node.id] || [];
    if (!kids.length) {
      pos[node.id] = { x: leaf * step, y: depth * rowH };
      leaf++;
    } else {
      kids.forEach((k) => walk(k, depth + 1));
      const first = pos[kids[0].id].x;
      const last = pos[kids[kids.length - 1].id].x;
      pos[node.id] = { x: (first + last) / 2, y: depth * rowH };
    }
  };
  roots.forEach((r) => walk(r, 0));

  const width = Math.max(leaf, 1) * step - H_GAP + PAD * 2;
  const height = (maxDepth + 1) * rowH - V_GAP + PAD * 2;
  return { pos, width, height, byId: Object.fromEntries(nodes.map((n) => [n.id, n])) };
}

export default function KnowledgeGraph({ nodes, selectedId, onSelect, onAddChild }) {
  const { pos, width, height, byId } = useMemo(() => computeLayout(nodes), [nodes]);

  const cx = (id) => pos[id].x + PAD + NODE_W / 2;
  const topY = (id) => pos[id].y + PAD;
  const botY = (id) => pos[id].y + PAD + NODE_H;

  const edges = nodes
    .filter((n) => n.parent && pos[n.parent] && pos[n.id])
    .map((n) => {
      const x1 = cx(n.parent), y1 = botY(n.parent);
      const x2 = cx(n.id), y2 = topY(n.id);
      const my = (y1 + y2) / 2;
      return { id: n.id, d: `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}` };
    });

  return (
    <Box sx={{ width: "100%", height: "100%", overflow: "auto" }}>
      <Box sx={{ position: "relative", width: Math.max(width, 100), height: Math.max(height, 100), minWidth: "100%" }}>
        <Box component="svg" width={Math.max(width, 100)} height={Math.max(height, 100)} sx={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          {edges.map((e) => (
            <path key={e.id} d={e.d} fill="none" stroke="currentColor" strokeWidth={1.6} opacity={0.35} />
          ))}
        </Box>

        {nodes.map((n) => {
          if (!pos[n.id]) return null;
          const hex = kcolorHex(n.color);
          const sel = n.id === selectedId;
          return (
            <Box
              key={n.id}
              onClick={() => onSelect(n.id)}
              sx={{
                position: "absolute",
                left: pos[n.id].x + PAD,
                top: pos[n.id].y + PAD,
                width: NODE_W,
                height: NODE_H,
                px: 1.2,
                display: "flex",
                alignItems: "center",
                gap: 0.6,
                bgcolor: "background.paper",
                border: 2,
                borderColor: sel ? "primary.main" : "divider",
                borderLeft: "4px solid",
                borderLeftColor: hex,
                borderRadius: 1.5,
                cursor: "pointer",
                boxShadow: sel ? 3 : 0,
                transition: "border-color .15s, box-shadow .15s",
                "&:hover": { borderColor: "primary.main" },
                "&:hover .addbtn": { opacity: 1 },
              }}
            >
              <Typography sx={{ fontWeight: 600, fontSize: 12.5, lineHeight: 1.2, flex: 1, minWidth: 0, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>
                {n.title}
              </Typography>
              {n.lesson_id && (
                <PlayArrowIcon sx={{ fontSize: 13, color: "primary.main", flexShrink: 0 }} />
              )}
              <Box
                className="addbtn"
                onClick={(e) => { e.stopPropagation(); onAddChild(n.id); }}
                title="Thêm node con"
                sx={{
                  position: "absolute",
                  bottom: -11,
                  left: "50%",
                  transform: "translateX(-50%)",
                  width: 22,
                  height: 22,
                  borderRadius: "50%",
                  bgcolor: "primary.main",
                  color: "primary.contrastText",
                  display: "grid",
                  placeItems: "center",
                  opacity: { xs: 1, md: 0 },
                  transition: "opacity .15s",
                  zIndex: 2,
                  "&:hover": { filter: "brightness(1.1)" },
                }}
              >
                <AddIcon sx={{ fontSize: 16 }} />
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
