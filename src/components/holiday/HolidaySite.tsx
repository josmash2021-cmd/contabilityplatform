// Christmas on the site's home page (design E): soft gold lights behind (gradient only, no shape: owner), gold balls
// and little trees hanging from under the menu in the band above the content (so they never cover text), snowflakes
// in front, the greeting of the day above the title, and one red bow on the corner of the app's window.
// Each piece shows only while Christmas is on (useHoliday).
import type { CSSProperties, RefObject } from "react";
import { useHoliday } from "@/hooks/useHoliday";
import { useMedia } from "@/hooks/useMedia";
import { HolidayBow, Ornament, TreeIcon } from "./pieces";
import { ornamentBox, type OrnamentKind } from "./ornamentGeometry";
import { Snowfall } from "./Snowfall";

type Hang = { x: number; len: number; r: number; kind: OrnamentKind };
// Positions in % of the page's content width (max-w-7xl); every piece ends above where the content starts
// (pt-40 / pt-36 / pt-32 under the 64 px menu).
const WIDE: Hang[] = [
  { x: 3, len: 40, r: 15, kind: "ball" }, { x: 27, len: 18, r: 11, kind: "tree" }, { x: 51, len: 34, r: 13, kind: "ball" },
  { x: 76, len: 14, r: 12, kind: "tree" }, { x: 97.5, len: 30, r: 13, kind: "ball" },
];
const MID: Hang[] = [{ x: 5, len: 22, r: 11, kind: "ball" }, { x: 30, len: 10, r: 9, kind: "tree" }, { x: 70, len: 16, r: 10, kind: "ball" }, { x: 95, len: 8, r: 9, kind: "tree" }];
const PHONE: Hang[] = [{ x: 6, len: 12, r: 9, kind: "ball" }, { x: 94, len: 8, r: 9, kind: "tree" }];

export function HeroOrnaments() {
  const { on } = useHoliday();
  const wide = useMedia("(min-width: 1024px)");
  const mid = useMedia("(min-width: 640px)");
  if (!on) return null;
  const list = wide ? WIDE : mid ? MID : PHONE;
  return (
    <div aria-hidden="true" data-holiday-hang="" className="pointer-events-none absolute inset-x-0 top-16 z-[1] mx-auto h-24 max-w-7xl">
      {list.map((o, i) => {
        const w = ornamentBox(o.len, o.r, o.kind).w;
        return <Ornament key={`${o.x}-${o.kind}`} len={o.len} r={o.r} kind={o.kind} delay={0.35 + i * 0.12} index={i} style={{ left: `calc(${o.x}% - ${w / 2}px)`, top: 0 }} />;
      })}
    </div>
  );
}

const GLOWS = [
  { l: "6%", t: "14%", s: 300, d: 0, dur: 26 }, { l: "36%", t: "56%", s: 220, d: 6, dur: 22 }, { l: "58%", t: "4%", s: 260, d: 11, dur: 28 },
  { l: "82%", t: "44%", s: 320, d: 3, dur: 24 }, { l: "20%", t: "76%", s: 200, d: 15, dur: 30 }, { l: "70%", t: "80%", s: 240, d: 9, dur: 25 },
];
/** Soft gold light behind everything: only a radial gradient that fades to nothing, rising slowly. */
export function HeroGlow() {
  const { on } = useHoliday();
  if (!on) return null;
  return (
    <div aria-hidden="true" data-holiday-glow="" className="hol-glow-in pointer-events-none absolute inset-0 overflow-hidden mix-blend-screen">
      {GLOWS.map((g) => (
        <div key={g.l + g.t} className="hol-glow absolute rounded-full"
          style={{ left: g.l, top: g.t, width: g.s, height: g.s, background: "radial-gradient(closest-side, rgba(246,196,83,.22), rgba(246,196,83,.1) 42%, rgba(246,196,83,.03) 70%, rgba(246,196,83,0))", filter: "blur(8px)", "--t": `${g.dur}s`, "--d": `-${g.d}s` } as CSSProperties} />
      ))}
    </div>
  );
}

/** Snow in front of the hero, but never over its words (`avoid` = the words' column). */
export function HeroSnow({ avoid }: { avoid?: RefObject<HTMLElement | null> }) {
  const { on } = useHoliday();
  if (!on) return null;
  return <Snowfall tone="dark" density={0.8} avoid={avoid} className="absolute inset-0 z-[2] h-full w-full" />;
}

/** "Felices fiestas · Empieza 2027 con tus cuentas en orden", with the little tree, above the title. */
export function HeroEyebrow() {
  const { on, greeting, year, t } = useHoliday();
  const phone = useMedia("(max-width: 639px)");
  if (!on) return null;
  return (
    <p data-holiday-eyebrow="" className="animate-hero-in mb-4 inline-flex items-center gap-2 text-[13px] font-semibold text-amber-200 [animation-delay:40ms] sm:text-sm">
      <TreeIcon className="h-[18px] w-[18px]" />
      <span>{phone ? t.eyebrowShort(greeting, year) : t.eyebrow(greeting, year)}</span>
    </p>
  );
}

/** One red bow on the top left corner of the app's window, like a gift. */
export function HeroBow() {
  const { on } = useHoliday();
  if (!on) return null;
  return <HolidayBow delay={1} className="-left-5 -top-5 z-10 h-12 w-12 sm:-left-6 sm:-top-6 sm:h-14 sm:w-14" />;
}
