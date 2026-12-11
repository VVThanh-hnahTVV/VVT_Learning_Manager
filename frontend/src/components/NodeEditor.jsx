import { useEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Tooltip from "@mui/material/Tooltip";
import Chip from "@mui/material/Chip";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PushPinOutlinedIcon from "@mui/icons-material/PushPinOutlined";
import { fmt, KCOLORS, kcolorHex } from "../util.js";

export default function NodeEditor({ node, isRoot, hasLesson, videoRef, onSave, onAddChild, onDelete, onLink, onJump, onBack }) {
  const [title, setTitle] = useState(node.title || "");
  const [body, setBody] = useState(node.body || "");
  const dirty = useRef(false);
  const titleRef = useRef(null);

  // Nạp lại khi đổi sang node khác
  useEffect(() => {
    setTitle(node.title || "");
    setBody(node.body || "");
    dirty.current = false;
    if ((node.title || "") === "Node mới") {
      setTimeout(() => { titleRef.current && titleRef.current.select(); }, 50);
    }
  }, [node.id]);

  const flush = () => {
    if (!dirty.current) return;
    dirty.current = false;
    onSave(node.id, { title: title.trim() || "Node mới", body });
  };

  const setColor = (c) => onSave(node.id, { color: c });

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 1 }}>
        <Button size="small" startIcon={<ArrowBackIcon />} onClick={() => { flush(); onBack(); }}>
          Sơ đồ
        </Button>
        <Box sx={{ flex: 1 }} />
        {!isRoot && (
          <Tooltip title="Xóa node này">
            <IconButton size="small" color="error" onClick={() => onDelete(node)}>
              <DeleteOutlineIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      <TextField
        inputRef={titleRef}
        fullWidth
        size="small"
        label="Tiêu đề node"
        value={title}
        onChange={(e) => { setTitle(e.target.value); dirty.current = true; }}
        onBlur={flush}
        sx={{ mb: 1.4 }}
      />

      <Box sx={{ display: "flex", gap: 0.6, mb: 1.4, flexWrap: "wrap", alignItems: "center" }}>
        {KCOLORS.map(([name, hex]) => (
          <Box
            key={name}
            onClick={() => setColor(name)}
            sx={{
              width: 22, height: 22, borderRadius: "50%", bgcolor: hex, cursor: "pointer",
              border: 2, borderColor: node.color === name ? "text.primary" : "transparent",
              transition: "transform .1s", "&:hover": { transform: "scale(1.15)" },
            }}
          />
        ))}
        <Box sx={{ flex: 1 }} />
        {node.lesson_id ? (
          <Chip
            size="small"
            color="primary"
            variant="outlined"
            icon={<PlayArrowIcon />}
            label={node.t != null ? fmt(node.t) : "bài"}
            onClick={() => onJump(node)}
          />
        ) : hasLesson ? (
          <Chip
            size="small"
            variant="outlined"
            icon={<PushPinOutlinedIcon />}
            label="Gắn mốc video"
            onClick={() => onLink(node.id)}
          />
        ) : null}
      </Box>

      <TextField
        fullWidth
        multiline
        label="Ghi chú"
        placeholder="Viết nội dung cho node này…"
        value={body}
        onChange={(e) => { setBody(e.target.value); dirty.current = true; }}
        onBlur={flush}
        sx={{ flex: 1, minHeight: 0, "& .MuiInputBase-root": { height: "100%", alignItems: "flex-start", overflow: "auto" } }}
      />

      <Box sx={{ mt: 1.4 }}>
        <Button
          fullWidth
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => { flush(); onAddChild(node.id); }}
        >
          Thêm node con
        </Button>
      </Box>
    </Box>
  );
}
