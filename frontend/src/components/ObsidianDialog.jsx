import { useEffect, useState } from "react";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";

import { useApp } from "../AppContext.jsx";
import { api, apiJSON } from "../api.js";

export default function ObsidianDialog({ courseId, onClose }) {
  const { toast } = useApp();
  const [vaults, setVaults] = useState([]);
  const [vault, setVault] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api("/api/obsidian/vaults")
      .then((d) => setVaults(d.vaults || []))
      .catch(() => {});
  }, []);

  const doExport = async () => {
    setBusy(true);
    try {
      const r = await apiJSON("POST", "/api/obsidian/export", { course: courseId, vault: vault || null });
      toast("Đã xuất: " + r.markdown);
      onClose();
    } catch (e) {
      toast("Lỗi: " + e.message);
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>Xuất sang Obsidian</DialogTitle>
      <DialogContent>
        <Typography color="text.secondary" sx={{ mb: 2, lineHeight: 1.6 }}>
          Xuất ghi chú, đánh dấu và cây kiến thức ra Markdown + Canvas (.canvas) để mở trong Obsidian.
        </Typography>
        <TextField select label="Lưu vào" value={vault} onChange={(e) => setVault(e.target.value)} fullWidth size="small">
          <MenuItem value="">Ngay trong folder khóa học (mặc định)</MenuItem>
          {vaults.map((v) => (
            <MenuItem key={v.path} value={v.path}>
              Vault: {v.name} ({v.path})
            </MenuItem>
          ))}
        </TextField>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Hủy</Button>
        <Button variant="contained" onClick={doExport} disabled={busy}>Xuất</Button>
      </DialogActions>
    </Dialog>
  );
}
