import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import Tooltip from "@mui/material/Tooltip";
import AddIcon from "@mui/icons-material/Add";
import SlideshowIcon from "@mui/icons-material/Slideshow";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import OpenInFullIcon from "@mui/icons-material/OpenInFull";

import KnowledgeGraph from "./KnowledgeGraph.jsx";
import NodeEditor from "./NodeEditor.jsx";

export default function KnowledgePanel({ ops, videoRef }) {
  const [selectedId, setSelectedId] = useState(null);
  const nodes = ops.knowledge;
  const selected = selectedId ? nodes.find((n) => n.id === selectedId) : null;

  const addChild = async (parentId) => {
    const id = await ops.addNode(parentId);
    if (id) setSelectedId(id);
  };

  const handleDelete = (node) => {
    ops.del(node, () => setSelectedId(node.parent || null));
  };

  return (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column", minHeight: 0 }}>
      {selected ? (
        <NodeEditor
          node={selected}
          isRoot={!selected.parent}
          hasLesson={ops.hasLesson}
          videoRef={videoRef}
          onSave={ops.updateNode}
          onAddChild={addChild}
          onDelete={handleDelete}
          onLink={ops.linkNode}
          onJump={ops.jumpTo}
          onBack={() => setSelectedId(null)}
        />
      ) : (
        <>
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.6, mb: 1 }}>
            <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={() => addChild(ops.rootId)} sx={{ flex: 1 }} disabled={!ops.rootId}>
              Node mới
            </Button>
            <Tooltip title="Trình chiếu ôn tập">
              <IconButton size="small" onClick={ops.openSlides}><SlideshowIcon fontSize="small" /></IconButton>
            </Tooltip>
            <Tooltip title="Xuất Obsidian">
              <IconButton size="small" onClick={ops.openObsidian}><FileDownloadOutlinedIcon fontSize="small" /></IconButton>
            </Tooltip>
            <Tooltip title="Mở toàn màn hình">
              <IconButton size="small" onClick={ops.openFull}><OpenInFullIcon fontSize="small" /></IconButton>
            </Tooltip>
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5 }}>
            Bấm vào một node để ghi chú · rê chuột lên node để thêm node con
          </Typography>
          <Box sx={{ flex: 1, minHeight: 0, border: 1, borderColor: "divider", borderRadius: 1.5 }}>
            {nodes.length ? (
              <KnowledgeGraph nodes={nodes} selectedId={selectedId} onSelect={setSelectedId} onAddChild={addChild} />
            ) : (
              <Box sx={{ height: "100%", display: "grid", placeItems: "center", color: "text.secondary", p: 2, textAlign: "center" }}>
                Đang khởi tạo cây tri thức…
              </Box>
            )}
          </Box>
        </>
      )}
    </Box>
  );
}
