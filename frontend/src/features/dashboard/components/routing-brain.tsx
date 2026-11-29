import { useEffect, useRef } from "react";

import { useThemeStore } from "@/hooks/use-theme";

// A deterministic star field lets the same points move continuously between telemetry polls.
function scatter(i: number, salt: number) {
  const n = Math.sin((i + 1) * 127.1 + salt * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

const points = Array.from({ length: 1250 }, (_, i) => {
  const depth = 1 - 2 * (i + 0.5) / 1250;
  const theta = scatter(i, 1) * Math.PI * 2;
  const shell = 0.18 + 0.82 * Math.sqrt(scatter(i, 2));
  const r = Math.sqrt(1 - depth * depth) * shell;
  return { x: r * Math.cos(theta), y: depth * shell, z: r * Math.sin(theta) };
});

export function RoutingBrain({ creates, streams, working = false }: { creates: number; streams: number; working?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx || !canvas) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const palette = getComputedStyle(canvas);
    let primary = palette.getPropertyValue("--primary").trim();
    let streamColor = palette.getPropertyValue("--chart-2").trim();
    let frame = 0;
    let last = -Infinity;
    const intensity = Math.min(1, (working ? 0.65 : 0) + Math.log2(1 + creates + streams) / 3);
    const animate = () => intensity > 0 && !motion.matches && !document.hidden;
    function draw(time: number) {
      if (!canvas || !ctx) return;
      if (time - last >= 32) {
        last = time;
        const phase = animate() ? time / 1000 : 0;
        ctx.clearRect(0, 0, 540, 380);
        const tilt = phase * 0.38;
        const glow = ctx.createRadialGradient(270, 185, 0, 270, 185, 145);
        glow.addColorStop(0, primary);
        glow.addColorStop(1, "transparent");
        ctx.fillStyle = glow;
        ctx.globalAlpha = 0.22 + 0.09 * Math.sin(phase * 3);
        ctx.fillRect(100, 25, 340, 320);
        ctx.globalAlpha = 1;
        for (const [i, p] of points.entries()) {
          const depth = p.z * Math.cos(tilt) - p.x * Math.sin(tilt);
          const x = 270 + (p.x * Math.cos(tilt) + p.z * Math.sin(tilt)) * 125;
          const y = 185 + p.y * 123 + depth * 19;
          const pulse = intensity * Math.pow(Math.max(0, Math.cos(p.y * 5 - phase * 3 + depth)), 4);
          ctx.fillStyle = streams > 0 && i % 4 === 0 ? streamColor : primary;
          ctx.globalAlpha = Math.min(1, 0.24 + (depth + 1) * 0.25 + pulse * 0.25);
          ctx.beginPath();
          ctx.arc(x, y, 1.1 + (depth + 1) * 0.75 + pulse * 2.4, 0, 2 * Math.PI);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (let i = 0; i < 2; i++) {
          ctx.beginPath();
          ctx.strokeStyle = i === 0 ? primary : streamColor;
          ctx.lineWidth = i === 0 ? 1.7 : 1;
          ctx.setLineDash(i === 0 ? [125, 9, 4, 9] : [2, 6]);
          ctx.lineDashOffset = phase * (i === 0 ? -12 : 8);
          ctx.ellipse(270, 185, 156 + 9 * i, 141 + 9 * i, -0.12, 0, 2 * Math.PI);
          ctx.stroke();
        }
      }
      if (animate()) frame = requestAnimationFrame(draw);
    }
    function update() {
      cancelAnimationFrame(frame);
      last = -Infinity;
      draw(performance.now());
    }
    const unsubscribe = useThemeStore.subscribe((state, previous) => {
      if (state.theme === previous.theme) return;
      primary = palette.getPropertyValue("--primary").trim();
      streamColor = palette.getPropertyValue("--chart-2").trim();
      update();
    });
    update();
    motion.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      unsubscribe();
      cancelAnimationFrame(frame);
      motion.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [creates, streams, working]);
  return <canvas ref={ref} width={540} height={380} className="mx-auto block w-full max-w-[540px]" aria-hidden="true" />;
}
