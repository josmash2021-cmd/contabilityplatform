// Snowflakes (owner, 2026-12-01: "copos de nieve, no pelotitas"): real six-armed flakes in three clean designs and three
// depths (far ones small and crisp, middle ones, a few big soft ones close by), each turning slowly as it falls, a slow
// gust of wind, coming in softly. On light screens each flake has a faint blue-gray edge so it reads on white.
// One canvas the size of its box; 30 frames a second at most; nothing while it's off screen or the tab is hidden;
// nothing at all with reduced motion or Save-Data. Never takes taps.
// `avoid` (owner, 2026-12-01: no snow behind the hero's words): no flake is drawn over that element, they fade out
// softly as they reach it. Beside something else (the hero on computers) its whole side stays clear, top to bottom;
// stacked (phones) its rows stay clear, edge to edge.
import { useEffect, useRef, type RefObject } from "react";
import { useReducedMotion } from "@/hooks/useInView";
import { cn } from "@/lib/utils";

type Zone = { x0: number; x1: number; y0: number; y1: number };
const FAR = 1e9, FEATHER = 56;

/** The part of the canvas to keep clear of flakes, in the canvas's own pixels. */
function zoneOf(el: HTMLElement, box: DOMRect): Zone {
  const r = el.getBoundingClientRect();
  const x0 = r.left - box.left, x1 = r.right - box.left;
  if (r.width < box.width * 0.75) return (x0 + x1) / 2 < box.width / 2 ? { x0: -FAR, x1, y0: -FAR, y1: FAR } : { x0, x1: FAR, y0: -FAR, y1: FAR };
  return { x0: -FAR, x1: FAR, y0: r.top - box.top, y1: r.bottom - box.top };
}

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

export function Snowfall({ tone, className, density = 1, avoid }: { tone: "dark" | "light"; className?: string; density?: number; avoid?: RefObject<HTMLElement | null> }) {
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
    let W = 0, H = 0, dpr = 1, fl: Flake[] = [], zone: Zone | null = null;
    const measure = () => { const el = avoid?.current; zone = el ? zoneOf(el, c.getBoundingClientRect()) : null; };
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
      seed(); measure();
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
        let clear = 1;
        if (zone) {
          const d = Math.hypot(Math.max(zone.x0 - px, 0, px - zone.x1), Math.max(zone.y0 - f.y, 0, f.y - zone.y1)) - s * 0.4;
          const k = Math.max(0, Math.min(1, d / FEATHER));
          clear = k * k * (3 - 2 * k);
          if (!clear) continue;
        }
        x.globalAlpha = f.a * fade * clear * Math.max(0, Math.min(1, (H - f.y) / 70, (f.y + 20) / 50));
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
    // the words change height (the "¿Te pasa esto?" groups): only the clear part moves, the flakes stay where they are
    const ra = new ResizeObserver(() => measure());
    if (avoid?.current) ra.observe(avoid.current);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);
    start();
    return () => { stop(); io.disconnect(); ro.disconnect(); ra.disconnect(); document.removeEventListener("visibilitychange", onVis); };
  }, [tone, density, reduce, saveData, avoid]);

  if (reduce || saveData) return null;
  return <canvas ref={ref} aria-hidden="true" data-holiday-snow={tone} className={cn("pointer-events-none", className)} />;
}
