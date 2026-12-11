import { useState } from "react";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Button from "@mui/material/Button";
import FormControlLabel from "@mui/material/FormControlLabel";
import Checkbox from "@mui/material/Checkbox";
import Stack from "@mui/material/Stack";

import { KCOLORS, fmt } from "../util.js";

export default function NodeFormDialog({ state, lessonTitle, videoRef, onSave, onClose }) {
  const isEdit = state.mode === "edit";
  const node = state.node || {};
  const [title, setTitle] = useState(node.title || "");
  const [body, setBody] = useState(node.body || "");
  const [color, setColor] = useState(node.color || "blue");
  const [link, setLink] = useState(false);
  const [busy, setBusy] = useState(false);

  const t = videoRef?.current ? videoRef.current.currentTime : 0;
  const heading = isEdit ? "Sửa nhánh" : state.parent ? "Thêm nhánh con" : "Thêm nhánh gốc";

  const submit = async () => {
    if (!title.trim()) return;
    setBusy(true);
    try {
      await onSave({ title: title.trim(), body: body.trim(), color, link });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>{heading}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          <TextField label="Tiêu đề" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus fullWidth size="small" />
          <TextField label="Nội dung (tùy chọn)" value={body} onChange={(e) => setBody(e.target.value)} multiline minRows={3} fullWidth size="small" />
          <TextField label="Màu" select value={color} onChange={(e) => setColor(e.target.value)} size="small" sx={{ maxWidth: 200 }}>
            {KCOLORS.map(([val, hex]) => (
              <MenuItem key={val} value={val}>
                <span style={{ display: "inline-block", width: 12, height: 12, borderRadius: 3, background: hex, marginRight: 8, verticalAlign: "middle" }} />
                {val}
              </MenuItem>
            ))}
          </TextField>
          {!isEdit && lessonTitle && (
            <FormControlLabel
              control={<Checkbox checked={link} onChange={(e) => setLink(e.target.checked)} />}
              label={`Gắn với bài "${lessonTitle}" tại ${fmt(t)}`}
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Hủy</Button>
        <Button variant="contained" onClick={submit} disabled={busy || !title.trim()}>Lưu</Button>
      </DialogActions>
    </Dialog>
  );
}
