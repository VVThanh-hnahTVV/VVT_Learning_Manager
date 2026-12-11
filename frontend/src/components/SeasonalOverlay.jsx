import { useEffect, useRef } from "react";

// Hiệu ứng "rơi" theo mùa (tuyết / hoa đào / lá phong / hoa nắng) vẽ trên canvas.
export default function SeasonalOverlay({ season }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let W = 0, H = 0, raf = 0, particles = [];
    const rand = (a, b) => a + Math.random() * (b - a);

    const spawn = (initial) => {
      const size = rand(season.sizes[0], season.sizes[1]);
      return {
        x: rand(0, W || window.innerWidth),
        y: initial ? rand(-H, H) : -size,
        size,
        speed: rand(season.speed[0], season.speed[1]),
        drift: rand(8, 30),
        freq: rand(0.4, 1.1),
        angle: rand(0, Math.PI * 2),
        spin: rand(-0.9, 0.9),
      };
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    particles = Array.from({ length: season.count }, () => spawn(true));
    const alpha = season.key === "winter" ? 0.9 : 0.82;
    let last = performance.now();

    const frame = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = alpha;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const p of particles) {
        p.y += p.speed * dt;
        p.x += Math.sin(p.angle + (now / 1000) * p.freq) * p.drift * dt;
        p.angle += p.spin * dt;
        if (p.y > H + p.size) Object.assign(p, spawn(false));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.font = p.size + "px serif";
        ctx.fillText(season.emoji, 0, 0);
        ctx.restore();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [season.key, season.count, season.emoji]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 1200 }}
    />
  );
}
