import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import AddIcon from "@mui/icons-material/Add";
import SlideshowIcon from "@mui/icons-material/Slideshow";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";

import KnowledgeGraph from "../components/KnowledgeGraph.jsx";
import NodeEditor from "../components/NodeEditor.jsx";

export default function KnowledgeFullView({ course, ops, onBack }) {
  const [selectedId, setSelectedId] = useState(null);
  const nodes = ops.knowledge;
  const selected = selectedId ? nodes.find((n) => n.id === selectedId) : null;

  const addChild = async (parentId) => {
    const id = await ops.addNode(parentId);
    if (id) setSelectedId(id);
  };
  const handleDelete = (node) => ops.del(node, () => setSelectedId(node.parent || null));

  return (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column", minHeight: 0 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.2, flexWrap: "wrap", px: { xs: 2, md: 4 }, py: 1.5, borderBottom: 1, borderColor: "divider", bgcolor: "background.paper" }}>
        <Typography sx={{ fontWeight: 700, fontSize: 18, flex: 1 }}>🌳 {course.name}</Typography>
        <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={() => addChild(ops.rootId)} disabled={!ops.rootId}>Node mới</Button>
        <Button size="small" startIcon={<SlideshowIcon />} onClick={ops.openSlides}>Trình chiếu</Button>
        <Button size="small" startIcon={<FileDownloadOutlinedIcon />} onClick={ops.openObsidian}>Obsidian</Button>
        <Button size="small" startIcon={<ArrowBackIcon />} onClick={onBack}>Về bài học</Button>
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, display: "flex" }}>
        <Box sx={{ flex: 1, minWidth: 0, position: "relative" }}>
          {nodes.length ? (
            <KnowledgeGraph nodes={nodes} selectedId={selectedId} onSelect={setSelectedId} onAddChild={addChild} />
          ) : (
            <Box sx={{ height: "100%", display: "grid", placeItems: "center", color: "text.secondary" }}>Đang khởi tạo cây tri thức…</Box>
          )}
        </Box>
        {selected && (
          <Box sx={{ width: { xs: 320, md: 420 }, flexShrink: 0, borderLeft: 1, borderColor: "divider", bgcolor: "background.paper", p: 2, display: "flex", flexDirection: "column", minHeight: 0 }}>
            <NodeEditor
              node={selected}
              isRoot={!selected.parent}
              hasLesson={false}
              onSave={ops.updateNode}
              onAddChild={addChild}
              onDelete={handleDelete}
              onLink={ops.linkNode}
              onJump={ops.jumpTo}
              onBack={() => setSelectedId(null)}
            />
          </Box>
        )}
      </Box>
    </Box>
  );
}
