import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "./useMediaQuery";

const COLORS = ["#ff5c39", "#ffc857", "#6fffe1", "#fff6ea", "#ff8f6b", "#ffb4c4"];

export default function ConfettiBurst() {
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (reduced) return;
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    const pieces = Array.from({ length: 84 }, () => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.15;
      const speed = (5 + Math.random() * 8) * dpr;
      return {
        x: canvas.width / 2 + (Math.random() - 0.5) * canvas.width * 0.18,
        y: canvas.height * 0.42,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        g: (0.16 + Math.random() * 0.08) * dpr,
        s: (5 + Math.random() * 7) * dpr,
        r: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.25,
        color: COLORS[Math.floor(Math.random() * COLORS.length)] ?? COLORS[0],
        life: 1,
      };
    });
    let raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const piece of pieces) {
        piece.vy += piece.g;
        piece.x += piece.vx;
        piece.y += piece.vy;
        piece.r += piece.vr;
        piece.life -= 0.009;
        if (piece.life <= 0) continue;
        alive = true;
        ctx.save();
        ctx.translate(piece.x, piece.y);
        ctx.rotate(piece.r);
        ctx.globalAlpha = Math.max(0, piece.life);
        ctx.fillStyle = piece.color;
        ctx.fillRect(-piece.s / 2, -piece.s / 4, piece.s, piece.s / 2);
        ctx.restore();
      }
      if (alive) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);

  if (reduced) return null;
  return <canvas ref={ref} className="confetti" aria-hidden="true" />;
}
