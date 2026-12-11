import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Build ra thẳng thư mục web/ mà FastAPI đang serve.
export default defineConfig({
  plugins: [react()],
  base: "/",
  build: {
    outDir: "../web",
    emptyOutDir: true,
  },
  server: {
    // chỉ dùng khi chạy `vite` dev (không bắt buộc) — proxy API sang uvicorn.
    proxy: {
      "/api": "http://127.0.0.1:8777",
    },
  },
});
