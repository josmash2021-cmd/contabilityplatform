// Snowflakes (owner, 2026-12-01: "copos de nieve, no pelotitas"): real six-armed flakes in three clean designs and three
// depths (far ones small and crisp, middle ones, a few big soft ones close by), each turning slowly as it falls, a slow
// gust of wind, coming in softly. On light screens each flake has a faint blue-gray edge so it reads on white.
// One canvas the size of its box; 30 frames a second at most; nothing while it's off screen or the tab is hidden;
// nothing at all with reduced motion or Save-Data. Never takes taps.
import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/hooks/useInView";
import { cn } from "@/lib/utils";

type Flake = { x: number; y: number; r: number; v: number; a: number; amp: number; fr: number; ph: number; rot: number; spin: number; sp: HTMLCanvasElement; z: number };

function crystal(kind: number, blur: number, dark: boolean): HTMLCanvasElement {
  const n = 96, m = n / 2, R = n * 0.4, sp = document.createElement("canvas");
  sp.width = sp.height = n;
  const g = sp.getContext("2d");
  if (!g) return sp;
  g.lineCap = "round"; g.lineJoin = "round";
  const arms = (draw: () => void) => { for (let k = 0; k < 6; k++) { g.save(); g.translate(m, m); g.rotate((k * Math.PI) / 3); draw(); g.restore(); } };
  const shape = () => {
    g.beginPath();
    arms(() => {
      g.moveTo(0, 0); g.lineTo(0, -R);
      if (kind === 0) for (const [at, l] of [[0.45, 0.26], [0.72, 0.2]]) { g.moveTo(0, -R * at); g.lineTo(-R * l, -R * (at + l * 0.9)); g.moveTo(0, -R * at); g.lineTo(R * l, -R * (at + l * 0.9)); }
      if (kind === 1) { g.moveTo(-R * 0.16, -R * 0.62); g.lineTo(0, -R * 0.8); g.lineTo(R * 0.16, -R * 0.62); g.moveTo(-R * 0.12, -R * 0.3); g.lineTo(R * 0.12, -R * 0.3); }
      if (kind === 2) { g.moveTo(0, -R * 0.55); g.lineTo(-R * 0.2, -R * 0.68); g.moveTo(0, -R * 0.55); g.lineTo(R * 0.2, -R * 0.68); g.moveTo(0, -R * 0.78); g.lineTo(-R * 0.12, -R * 0.88); g.moveTo(0, -R * 0.78); g.lineTo(R * 0.12, -R * 0.88); }
    });
    if (kind === 1) for (let k = 0; k <= 6; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 3, px = m + Math.cos(a) * R * 0.2, py = m + Math.sin(a) * R * 0.2; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
    g.stroke();
  };
  if (blur && "filter" in g) g.filter = `blur(${blur}px)`;
  if (!dark) { g.strokeStyle = "rgba(100,116,139,.55)"; g.lineWidth = n * 0.085; shape(); }
  g.strokeStyle = "#ffffff"; g.lineWidth = n * (dark ? 0.055 : 0.05);
  if (dark) { g.shadowColor = "rgba(255,255,255,.7)"; g.shadowBlur = n * 0.05; }
  shape();
  return sp;
}

export function Snowfall({ tone, className, density = 1 }: { tone: "dark" | "light"; className?: string; density?: number }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLCanvasElement>(null);
  const saveData = typeof navigator !== "undefined" && !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

  useEffect(() => {
    const c = ref.current;
    if (!c || reduce || saveData) return;
    const x = c.getContext("2d");
    if (!x) return;
    const dark = tone === "dark";
    const SHARP = [0, 1, 2].map((k) => crystal(k, 0, dark)), SOFT = [0, 1, 2].map((k) => crystal(k, 3.5, dark));
    let W = 0, H = 0, dpr = 1, fl: Flake[] = [];
    const rnd = ([a, b]: [number, number]) => a + Math.random() * (b - a);
    const seed = () => {
      const base = ((W * H) / (dark ? 9000 : 15000)) * density;
      const LAYERS: { n: number; r: [number, number]; v: [number, number]; a: [number, number]; amp: [number, number]; set: HTMLCanvasElement[]; z: number }[] = [
        { n: base * 0.55, r: [2.4, 3.6], v: [9, 15], a: [0.4, 0.62], amp: [2, 4], set: SHARP, z: 0 },
        { n: base * 0.35, r: [4.2, 6.2], v: [17, 26], a: [0.6, 0.85], amp: [4, 7], set: SHARP, z: 0.5 },
        { n: Math.max(2, base * 0.08), r: [9, 13], v: [28, 40], a: [0.22, 0.38], amp: [8, 12], set: SOFT, z: 1 },
      ];
      fl = LAYERS.flatMap((L) => Array.from({ length: Math.round(L.n) }, () => ({
        x: Math.random() * W, y: Math.random() * H, r: rnd(L.r), v: rnd(L.v), a: rnd(L.a), amp: rnd(L.amp), fr: 0.35 + Math.random() * 0.5,
        ph: Math.random() * 6.3, rot: Math.random() * 6.3, spin: (Math.random() < 0.5 ? -1 : 1) * (0.15 + Math.random() * 0.35),
        sp: L.set[(Math.random() * 3) | 0], z: L.z,
      })));
    };
    const size = () => {
      const r = c.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height); dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      seed();
    };
    size();
    let raf = 0, last = 0, lastDraw = 0, t = 0, seen = true;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now; t += dt;
      for (const f of fl) {
        f.y += f.v * dt; f.x += (7 * Math.sin(t * 0.17) + 3.5 * Math.sin(t * 0.43 + 1)) * (0.35 + f.z) * dt; f.rot += f.spin * dt;
        if (f.y > H + 16) { f.y = -16; f.x = Math.random() * W; }
        if (f.x > W + 16) f.x = -16; if (f.x < -16) f.x = W + 16;
      }
      if (now - lastDraw < 32) return;
      lastDraw = now;
      const f0 = Math.min(1, t / 1.8), fade = f0 * f0 * (3 - 2 * f0);
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
      for (const f of fl) {
        const px = f.x + Math.sin(t * f.fr + f.ph) * f.amp, s = f.r * 2.5;
        x.globalAlpha = f.a * fade * Math.max(0, Math.min(1, (H - f.y) / 70, (f.y + 20) / 50));
        x.setTransform(dpr, 0, 0, dpr, 0, 0); x.translate(px, f.y); x.rotate(f.rot);
        x.drawImage(f.sp, -s / 2, -s / 2, s, s);
      }
      x.globalAlpha = 1;
    };
    const start = () => { if (!raf && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } };
    const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
    const io = new IntersectionObserver((es) => { seen = es[0]?.isIntersecting ?? true; if (seen) start(); else stop(); });
    io.observe(c);
    const ro = new ResizeObserver(() => size());
    ro.observe(c);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);
    start();
    return () => { stop(); io.disconnect(); ro.disconnect(); document.removeEventListener("visibilitychange", onVis); };
  }, [tone, density, reduce, saveData]);

  if (reduce || saveData) return null;
  return <canvas ref={ref} aria-hidden="true" data-holiday-snow={tone} className={cn("pointer-events-none", className)} />;
}
