import { useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";

import { fmt, kcolorHex } from "../util.js";

function NodeRow({ node, nodes, ops }) {
  const [open, setOpen] = useState(true);
  const kids = nodes.filter((n) => (n.parent || null) === node.id).sort((a, b) => (a.order || 0) - (b.order || 0));
  const hex = kcolorHex(node.color);

  return (
    <Box sx={{ my: 0.8 }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          px: 1.2,
          py: 1,
          bgcolor: "background.default",
          border: 1,
          borderColor: "divider",
          borderLeft: "3px solid",
          borderLeftColor: hex,
          borderRadius: 1,
          "&:hover .kact": { opacity: 1 },
        }}
      >
        <Box
          component="span"
          onClick={() => kids.length && setOpen((o) => !o)}
          sx={{ width: 16, cursor: kids.length ? "pointer" : "default", color: "text.disabled", display: "flex", alignItems: "center" }}
        >
          {kids.length ? (
            <ArrowDropDownIcon sx={{ transition: "transform .15s", transform: open ? "none" : "rotate(-90deg)" }} />
          ) : (
            "•"
          )}
        </Box>
        <Typography sx={{ fontWeight: 600, flex: 1, minWidth: 0, fontSize: 14 }}>{node.title}</Typography>
        {node.lesson_id && (
          <Box
            component="span"
            onClick={() => ops.jumpTo(node)}
            sx={{ color: "primary.main", cursor: "pointer", fontSize: 12, whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", "&:hover": { textDecoration: "underline" } }}
          >
            <PlayArrowIcon sx={{ fontSize: 14 }} />
            {node.t != null ? fmt(node.t) : "bài"}
          </Box>
        )}
        <Box className="kact" sx={{ display: "flex", gap: 0.2, opacity: { xs: 1, md: 0.25 }, transition: "opacity .15s" }}>
          <IconButton size="small" title="Thêm nhánh con" onClick={() => ops.addChild(node.id)}><AddIcon sx={{ fontSize: 16 }} /></IconButton>
          <IconButton size="small" title="Sửa" onClick={() => ops.edit(node)}><EditIcon sx={{ fontSize: 15 }} /></IconButton>
          <IconButton size="small" title="Xóa" onClick={() => ops.del(node)}><DeleteOutlineIcon sx={{ fontSize: 16 }} /></IconButton>
        </Box>
      </Box>
      {node.body && (
        <Box className="read" sx={{ ml: 2.5, my: 0.6, px: 1.5, py: 1, color: "text.secondary", borderLeft: "2px dashed", borderColor: "divider", whiteSpace: "pre-wrap", fontSize: 13.5, lineHeight: 1.6 }}>
          {node.body}
        </Box>
      )}
      {open && kids.length > 0 && (
        <Box sx={{ pl: 2 }}>
          {kids.map((k) => (
            <NodeRow key={k.id} node={k} nodes={nodes} ops={ops} />
          ))}
        </Box>
      )}
    </Box>
  );
}

export default function KnowledgeTree({ nodes, ops, emptyText }) {
  const roots = nodes.filter((n) => (n.parent || null) === null).sort((a, b) => (a.order || 0) - (b.order || 0));
  if (!roots.length) {
    return (
      <Typography color="text.secondary" sx={{ textAlign: "center", py: 4 }}>
        {emptyText || "Chưa có nhánh nào."}
      </Typography>
    );
  }
  return (
    <Box>
      {roots.map((r) => (
        <NodeRow key={r.id} node={r} nodes={nodes} ops={ops} />
      ))}
    </Box>
  );
}
