import { useEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

import { useApp } from "../AppContext.jsx";
import { streamSSE } from "../api.js";

export default function AIPanel({ lesson, subPath, courseId, videoRef }) {
  const { config } = useApp();
  const [output, setOutput] = useState("");
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const logRef = useRef(null);

  useEffect(() => {
    setOutput("");
    setMessages([]);
  }, [lesson?.id]);

  if (!config || !config.ai_enabled) {
    return (
      <Typography color="text.secondary" sx={{ textAlign: "center", py: 4 }}>
        Tính năng AI đang tắt. Thêm <code>ANTHROPIC_API_KEY</code> vào <code>.env</code> rồi khởi động lại server.
      </Typography>
    );
  }
  if (!subPath) {
    return (
      <Typography color="text.secondary" sx={{ textAlign: "center", py: 4 }}>
        Bài này không có phụ đề nên AI chưa có nội dung để đọc.
      </Typography>
    );
  }

  const summary = (refresh) => {
    setBusy(true);
    streamSSE("/api/ai/summary", { course: courseId, lesson_id: lesson.id, title: lesson.title, sub_path: subPath, refresh }, setOutput).finally(() => setBusy(false));
  };
  const explain = () => {
    const t = videoRef?.current ? videoRef.current.currentTime : 0;
    setBusy(true);
    streamSSE("/api/ai/explain", { title: lesson.title, sub_path: subPath, t, radius: 90 }, setOutput).finally(() => setBusy(false));
  };
  const ask = async () => {
    const q = question.trim();
    if (!q || busy) return;
    setQuestion("");
    const history = messages.slice();
    setMessages((m) => [...m, { role: "user", content: q }, { role: "assistant", content: "…" }]);
    setBusy(true);
    const full = await streamSSE("/api/ai/chat", { title: lesson.title, sub_path: subPath, question: q, history }, (acc) => {
      setMessages((m) => {
        const copy = m.slice();
        copy[copy.length - 1] = { role: "assistant", content: acc };
        return copy;
      });
    });
    setMessages((m) => {
      const copy = m.slice();
      copy[copy.length - 1] = { role: "assistant", content: full || "(trống)" };
      return copy;
    });
    setBusy(false);
    setTimeout(() => logRef.current?.scrollIntoView({ block: "nearest" }), 30);
  };

  return (
    <Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mb: 1.5 }}>
        <Button variant="contained" size="small" onClick={() => summary(false)} disabled={busy}>📄 Tóm tắt bài</Button>
        <Button variant="outlined" size="small" onClick={explain} disabled={busy}>💡 Giải thích đoạn đang xem</Button>
        <Button size="small" onClick={() => summary(true)} disabled={busy}>↻ Tóm tắt lại</Button>
      </Box>

      <Box className="read" sx={{ bgcolor: "action.hover", border: 1, borderColor: "divider", borderRadius: 1.5, p: 1.8, minHeight: 44, whiteSpace: "pre-wrap", lineHeight: 1.68 }}>
        {output || <Box component="span" sx={{ color: "text.secondary" }}>Bấm một nút ở trên, hoặc đặt câu hỏi bên dưới.</Box>}
      </Box>

      <Typography sx={{ mt: 2.5, mb: 1, fontWeight: 600, fontSize: 13 }}>Hỏi đáp về bài này</Typography>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1, mb: 1.5 }}>
        {messages.map((m, i) => (
          <Box
            key={i}
            className="read"
            sx={{
              px: 1.6,
              py: 1.3,
              borderRadius: 1.5,
              whiteSpace: "pre-wrap",
              lineHeight: 1.6,
              bgcolor: m.role === "user" ? "action.selected" : "action.hover",
              border: m.role === "assistant" ? 1 : 0,
              borderColor: "divider",
            }}
          >
            {m.content}
          </Box>
        ))}
        <div ref={logRef} />
      </Box>
      <Box sx={{ display: "flex", gap: 1 }}>
        <TextField
          fullWidth
          size="small"
          placeholder="Nhập câu hỏi rồi Enter…"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") ask(); }}
        />
        <Button variant="contained" onClick={ask} disabled={busy}>Gửi</Button>
      </Box>
    </Box>
  );
}
