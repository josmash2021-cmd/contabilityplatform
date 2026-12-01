// Christmas in the app's Inicio (design E): gold balls and little trees hanging from the top of the page into the free
// space beside the greeting (never over words: they live in a spacer between the greeting and the button), the
// greeting of the day with a little tree, one red bow on the first card, and light snowflakes falling.
// Each piece shows only while Christmas is on (useHoliday).
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useHoliday } from "@/hooks/useHoliday";
import { HolidayBow, Ornament, TreeIcon } from "./pieces";
import { ornamentBox, type OrnamentKind } from "./ornamentGeometry";
import { Snowfall } from "./Snowfall";

/**
 * A spacer for the greeting's row: it takes the free width and hangs up to five pieces from `lift` px above it (the
 * top of the page), each ending above the row's bottom. Nothing when the space is too small.
 */
export function HeaderOrnaments({ lift, small }: { lift: number; small?: boolean }) {
  const { on } = useHoliday();
  const ref = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => { if (e) setBox({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [on]);
  if (!on) return null;
  const area = (box?.h ?? 0) + lift;
  const n = box ? Math.max(0, Math.min(5, Math.floor((box.w - 8) / (small ? 48 : 72)))) : 0;
  const RS = small ? [8, 8, 7, 8, 7] : [12, 13, 11, 12, 11], EXTRA = [2, 12, 6, 16, 8], JIT = [-0.08, 0.06, -0.04, 0.08, -0.05];
  const items = Array.from({ length: n }, (_, i) => {
    const kind: OrnamentKind = i % 2 ? "tree" : "ball", r = RS[i];
    const len = Math.round(area - (ornamentBox(0, r, kind).h - 8) - 4 - EXTRA[i]);
    return { kind, r, len, x: box ? ((i + 0.5 + JIT[i]) * box.w) / n : 0 };
  }).filter((o) => o.len >= 2);
  return (
    <span ref={ref} aria-hidden="true" data-holiday-hang="" className="pointer-events-none relative min-w-0 flex-1 self-stretch">
      <span className="absolute inset-x-0 bottom-0" style={{ top: -lift }}>
        {items.map((o, i) => (
          <Ornament key={`${i}-${o.kind}`} len={o.len} r={o.r} kind={o.kind} delay={0.35 + i * 0.12} index={i} light
            style={{ left: o.x - ornamentBox(o.len, o.r, o.kind).w / 2, top: 0 }} />
        ))}
      </span>
    </span>
  );
}

export function HelloTree({ className = "h-[1em] w-[1em]" }: { className?: string }) {
  const { on } = useHoliday();
  if (!on) return null;
  return <TreeIcon className={`ml-1.5 -mt-1 align-middle ${className}`} />;
}

/** The red bow on a card's top left corner (the card needs `relative`). */
export function CardBow() {
  const { on } = useHoliday();
  if (!on) return null;
  return <HolidayBow delay={1.1} className="-left-3 -top-3.5 h-7 w-7 sm:h-8 sm:w-8" />;
}

/** Light snowflakes over Inicio (under menus, sheets and the bubble; never takes taps). */
export function InicioSnow() {
  const { on } = useHoliday();
  if (!on || typeof document === "undefined") return null;
  return createPortal(<Snowfall tone="light" density={0.55} className="fixed inset-0 z-[1] h-full w-full" />, document.body);
}
