import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";

import { fmt } from "../util.js";

const COLORS = { red: "#FF6B78", yellow: "#F3B24A", green: "#49CE8B", blue: "#8795FF" };

export default function Bookmarks({ lessonState, onSeek, onDel }) {
  const bms = (lessonState && lessonState.bookmarks) || [];
  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        Dùng nút ⭐ trên video để đánh dấu mốc quan trọng.
      </Typography>
      {bms.length === 0 ? (
        <Typography color="text.secondary" sx={{ textAlign: "center", py: 3 }}>Chưa có mốc nào.</Typography>
      ) : (
        bms.map((b) => (
          <Box key={b.id} sx={{ display: "flex", alignItems: "center", gap: 1, bgcolor: "action.hover", border: 1, borderColor: "divider", borderRadius: 1.5, px: 1.5, py: 1, mb: 1 }}>
            <Box sx={{ width: 11, height: 11, borderRadius: "50%", bgcolor: COLORS[b.color] || COLORS.yellow, flexShrink: 0 }} />
            <Box component="span" onClick={() => onSeek(b.t)} sx={{ color: "primary.main", cursor: "pointer", fontWeight: 600, fontSize: 12.5, fontVariantNumeric: "tabular-nums", "&:hover": { textDecoration: "underline" } }}>
              ⏱ {fmt(b.t)}
            </Box>
            <Typography sx={{ flex: 1, minWidth: 0 }} noWrap>{b.label}</Typography>
            <IconButton size="small" onClick={() => onDel(b.id)}><DeleteOutlineIcon sx={{ fontSize: 16 }} /></IconButton>
          </Box>
        ))
      )}
    </Box>
  );
}
