// Christmas pieces (owner, 2026-12-01: design E "Lazo y nieve", the "Moderno" hat; the approved artifact "Navidad en
// la app"): Santa's hat for the logo, the hanging ornaments (gold glass balls and little trees), the red bow and the
// small tree beside the greeting. Pure drawings; the motion lives in index.css (.hol-*), still with reduced motion.
import { useId, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { ornamentGeometry as geometry, type OrnamentKind } from "./ornamentGeometry";

const uid = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, "");

// ── Santa's hat, "Moderno": in the logo's own 24-unit box, resting on its right bar, tilted right ──
const HAT_BODY = "M -7.6 -1.4 C -7 -9 -2.5 -14.2 4 -15 C 8 -15.4 11.2 -13.6 12.2 -10 C 10.2 -11 8.4 -10.8 7.3 -9.2 C 6.2 -7.6 6.1 -4.8 6.6 -1.4 Z";
export function SantaHat() {
  const id = uid(useId());
  return (
    <g className="hol-hat" transform="translate(19.5 6.3) rotate(16) scale(.52)" data-holiday-hat="">
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff7a80" /><stop offset=".5" stopColor="#e5262f" /><stop offset="1" stopColor="#a5111b" /></linearGradient>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#dde5ef" /></linearGradient>
        <radialGradient id={`${id}p`} cx="35%" cy="30%" r="70%"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#d6dee9" /></radialGradient>
      </defs>
      <path d={HAT_BODY} fill={`url(#${id}b)`} stroke="none" />
      <path d="M -5.6 -3.2 C -5 -8.5 -2 -12.2 2.6 -13.2" fill="none" stroke="rgba(255,255,255,.4)" strokeWidth={1.1} strokeLinecap="round" />
      <rect x={-9.6} y={-2.6} width={19.2} height={5.2} rx={2.6} fill={`url(#${id}w)`} stroke="none" />
      <circle cx={12.4} cy={-9.4} r={2.6} fill={`url(#${id}p)`} stroke="none" />
    </g>
  );
}

// ── A hanging ornament: a hairline gold thread that unrolls from the top, then a gold glass ball or a little tree
//    that comes down with it out of a blur and settles; it sways very slowly and a glint crosses it now and then ──
export function Ornament({ len, r, kind, delay, index, light, style }: { len: number; r: number; kind: OrnamentKind; delay: number; index: number; light?: boolean; style?: CSSProperties }) {
  const id = uid(useId());
  const g = geometry(len, r, kind);
  const { cx, L, loopY } = g;
  const thr = light ? "#b08a3a" : "#fde68a";
  const glint = g.tree
    ? { x: cx - g.b * 3, y: g.ty - g.b, w: g.b * 0.8, h: g.th + g.b * 2, gx: g.b * 5.2, oy: g.ty + g.th / 2 }
    : { x: cx - r * 3, y: g.cy - r * 2, w: r * 0.8, h: r * 4, gx: r * 5.2, oy: g.cy };
  let treePath = "";
  if (g.tree) {
    const y1 = g.ty + g.th * 0.36, y2 = g.ty + g.th * 0.67, y3 = g.ty + g.th, b = g.b;
    const R: [number, number][] = [[b * 0.52, y1], [b * 0.3, y1], [b * 0.8, y2], [b * 0.54, y2], [b, y3]];
    treePath = `M ${cx} ${g.ty} ` + R.map(([dx, y]) => `L ${cx + dx} ${y}`).join(" ") + ` Q ${cx} ${y3 + g.th * 0.07} ${cx - b} ${y3} ` + R.slice(0, 4).reverse().map(([dx, y]) => `L ${cx - dx} ${y}`).join(" ") + " Z";
  }
  const star = Array.from({ length: 10 }, (_, k) => {
    const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? g.rs * 0.46 : g.rs;
    return `${(cx + Math.cos(a) * rr).toFixed(2)},${(g.sy + Math.sin(a) * rr).toFixed(2)}`;
  }).join(" ");
  const vars = { "--d": `${delay}s`, "--L": `${L}px`, ...style } as CSSProperties;
  return (
    <svg width={g.W} height={g.H} viewBox={`0 0 ${g.W} ${g.H}`} aria-hidden="true" data-holiday-ornament={kind} className={cn("hol-orn pointer-events-none absolute overflow-visible", light && "hol-light")} style={vars}>
      <defs>
        <linearGradient id={`${id}t`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={L}>
          <stop offset="0" stopColor={thr} stopOpacity="0" /><stop offset=".35" stopColor={thr} stopOpacity={light ? 0.3 : 0.35} /><stop offset="1" stopColor={thr} stopOpacity={light ? 0.85 : 0.9} />
        </linearGradient>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8a6a24" /><stop offset=".35" stopColor="#f7e7b0" /><stop offset=".6" stopColor="#d4b062" /><stop offset="1" stopColor="#7a5a1c" /></linearGradient>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".55" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        {g.tree ? (
          <>
            <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#86efac" /><stop offset=".32" stopColor="#10b981" /><stop offset=".7" stopColor="#047857" /><stop offset="1" stopColor="#064e3b" /></linearGradient>
            <linearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff3c4" /><stop offset=".5" stopColor="#f2b632" /><stop offset="1" stopColor="#b7791f" /></linearGradient>
            <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff6d5" /><stop offset=".45" stopColor="#f6c453" /><stop offset="1" stopColor="#a86d10" /></linearGradient>
          </>
        ) : (
          <>
            <radialGradient id={`${id}b`} cx="34%" cy="28%" r="78%" fx="30%" fy="24%"><stop offset="0" stopColor="#fff1c2" /><stop offset=".38" stopColor="#f2b632" /><stop offset=".78" stopColor="#a86d10" /><stop offset="1" stopColor="#4d3005" /></radialGradient>
            <linearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".55" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" stopOpacity=".5" /></linearGradient>
          </>
        )}
        <clipPath id={`${id}k`}>{g.tree ? <path d={treePath} /> : <circle cx={cx} cy={g.cy} r={r} />}</clipPath>
      </defs>
      <g className="hol-swing" style={{ "--t": `${5.2 + (index % 3) * 0.7}s`, "--a": `${1.4 + (index % 2)}deg`, transformOrigin: `${cx}px 0px` } as CSSProperties}>
        <line className="hol-thr" x1={cx} y1={0} x2={cx} y2={L} stroke={`url(#${id}t)`} strokeWidth={1} strokeLinecap="round" strokeDasharray={L} />
        <g className="hol-bob" style={{ transformOrigin: `${cx}px ${loopY - 1.6}px` }}>
          <circle cx={cx} cy={loopY} r={1.6} fill="none" stroke={light ? "#b08a3a" : "#f6d98b"} strokeWidth={0.9} />
          {g.tree ? (
            <>
              <rect x={cx - g.b * 0.13} y={g.ty + g.th - 1} width={g.b * 0.26} height={r * 0.3 + 1} rx={1} fill={`url(#${id}c)`} />
              <path d={treePath} fill={`url(#${id}b)`} stroke={`url(#${id}b)`} strokeWidth={r * 0.22} strokeLinejoin="round" />
              <path d={`M ${cx - g.b * 0.07} ${g.ty + g.th * 0.08} L ${cx - g.b * 0.34} ${g.ty + g.th * 0.29} M ${cx - g.b * 0.36} ${g.ty + g.th * 0.43} L ${cx - g.b * 0.6} ${g.ty + g.th * 0.6}`} fill="none" stroke="rgba(255,255,255,.55)" strokeWidth={Math.max(0.8, r * 0.1)} strokeLinecap="round" />
              <path d={`M ${cx - g.b * 0.34} ${g.ty + g.th * 0.29} Q ${cx} ${g.ty + g.th * 0.4} ${cx + g.b * 0.4} ${g.ty + g.th * 0.25}`} fill="none" stroke={`url(#${id}l)`} strokeWidth={Math.max(0.8, r * 0.09)} strokeLinecap="round" />
              <path d={`M ${cx - g.b * 0.6} ${g.ty + g.th * 0.61} Q ${cx} ${g.ty + g.th * 0.75} ${cx + g.b * 0.64} ${g.ty + g.th * 0.57}`} fill="none" stroke={`url(#${id}l)`} strokeWidth={Math.max(0.8, r * 0.09)} strokeLinecap="round" />
              {([[0.14, 0.5], [-0.4, 0.86], [0.48, 0.88], [-0.12, 0.2]] as const).map(([dx, fy]) => <circle key={`${dx}`} cx={cx + g.b * dx} cy={g.ty + g.th * fy} r={Math.max(0.8, r * 0.085)} fill="#f6d36b" />)}
              <polygon points={star} fill={`url(#${id}s)`} stroke={`url(#${id}s)`} strokeWidth={0.6} strokeLinejoin="round" />
            </>
          ) : (
            <>
              <rect x={cx - r * 0.3} y={g.capTop} width={r * 0.6} height={g.capH} rx={1.4} fill={`url(#${id}c)`} />
              <line x1={cx - r * 0.3} y1={g.capTop + g.capH * 0.45} x2={cx + r * 0.3} y2={g.capTop + g.capH * 0.45} stroke="rgba(80,55,10,.35)" strokeWidth={0.6} />
              <circle cx={cx} cy={g.cy} r={r} fill={`url(#${id}b)`} />
              <circle cx={cx} cy={g.cy} r={r - 0.7} fill="none" stroke={`url(#${id}r)`} strokeWidth={1.3} />
              <path d={`M ${cx - r * 0.62} ${g.cy - r * 0.12} A ${r * 0.66} ${r * 0.66} 0 0 1 ${cx - r * 0.1} ${g.cy - r * 0.64}`} fill="none" stroke="rgba(255,255,255,.82)" strokeWidth={Math.max(1.1, r * 0.16)} strokeLinecap="round" />
              <circle cx={cx + r * 0.34} cy={g.cy + r * 0.42} r={Math.max(0.7, r * 0.07)} fill="rgba(255,255,255,.55)" />
            </>
          )}
          <g clipPath={`url(#${id}k)`}>
            <g transform={`rotate(24 ${cx} ${glint.oy})`}>
              <rect className="hol-glint" x={glint.x} y={glint.y} width={glint.w} height={glint.h} fill={`url(#${id}g)`} style={{ "--gx": `${glint.gx.toFixed(1)}px`, "--gt": `${7.5 + index * 0.8}s` } as CSSProperties} />
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}

// ── The red bow (one, on a corner, like a gift: owner, "solo 1 lazo"): pops in with a soft spring ──
export function HolidayBow({ className, delay = 1 }: { className?: string; delay?: number }) {
  const id = uid(useId());
  const fill = `url(#${id}w)`;
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" data-holiday-bow="" className={cn("hol-bow pointer-events-none absolute overflow-visible", className)} style={{ "--d": `${delay}s` } as CSSProperties}>
      <defs>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stopColor="#ff7b7b" /><stop offset=".45" stopColor="#e02424" /><stop offset="1" stopColor="#8f1218" /></linearGradient>
        <linearGradient id={`${id}k`} x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stopColor="#f04a4a" /><stop offset="1" stopColor="#9b1c1c" /></linearGradient>
      </defs>
      <path d="M18 20 C 15 26, 12 32, 8.5 38.5 L 13.6 36.6 L 15.8 40 C 18 33, 19.6 27, 21.2 21 Z" fill={fill} />
      <path d="M22 20 C 25 26, 28 32, 31.5 38.5 L 26.4 36.6 L 24.2 40 C 22 33, 20.4 27, 18.8 21 Z" fill={fill} />
      <path d="M20 18 C 12 7, 1.5 7.5, 2.6 17 C 3.6 25.5, 13 23.5, 20 18 Z" fill={fill} />
      <path d="M20 18 C 28 7, 38.5 7.5, 37.4 17 C 36.4 25.5, 27 23.5, 20 18 Z" fill={fill} />
      <path d="M20 18 C 14.5 12, 7.5 12, 7.6 17 C 7.8 21, 14 21, 20 18 Z" fill="rgba(80,8,12,.28)" />
      <path d="M20 18 C 25.5 12, 32.5 12, 32.4 17 C 32.2 21, 26 21, 20 18 Z" fill="rgba(80,8,12,.28)" />
      <path d="M5 14.5 C 7 10.5, 12 10, 15.5 13 M35 14.5 C 33 10.5, 28 10, 24.5 13" fill="none" stroke="rgba(255,255,255,.45)" strokeWidth={1.1} strokeLinecap="round" />
      <rect x={16.4} y={14.2} width={7.2} height={8} rx={2.8} fill={`url(#${id}k)`} />
      <path d="M17.8 16 C 19 15.2, 21 15.2, 22.2 16" fill="none" stroke="rgba(255,255,255,.5)" strokeWidth={0.9} strokeLinecap="round" />
    </svg>
  );
}

// ── The little tree beside the greeting ──
export function TreeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("hol-tree inline-block shrink-0", className)}>
      <path d="M12 4 L17 10 H14.5 L19 15.5 H16 L20 21 H4 L8 15.5 H5 L9.5 10 H7 Z" fill="#16a34a" />
      <rect x={10.8} y={20.5} width={2.4} height={2.5} rx={0.6} fill="#92400e" />
      <path d="M12 .6 C12.2 2.3 13.1 3.2 14.8 3.4 C13.1 3.6 12.2 4.5 12 6.2 C11.8 4.5 10.9 3.6 9.2 3.4 C10.9 3.2 11.8 2.3 12 .6 Z" fill="#f2b632" />
      {([[10, 13, "#ef4444"], [14, 17.5, "#f2b632"], [9.5, 18.5, "#3b82f6"], [13.6, 11.5, "#f2b632"]] as const).map(([cx, cy, c]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={1.05} fill={c} />)}
    </svg>
  );
}
