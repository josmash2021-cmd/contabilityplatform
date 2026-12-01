// Christmas on the site and in the app (owner, 2026-12-01: design E "Lazo y nieve", Moderno hat, the "Dorada con nieve"
// bubble). It turns itself on December 1 and off after Three Kings' Day (January 6), on Alabama days; Admin · Sistema
// can keep it off or turn it on now. The greeting follows the date: "Feliz Navidad" only on the 25th.

/** "auto": December 1 to January 6. "on": now, whatever the date (to look at it). "off": not this year. */
export type HolidayMode = "auto" | "on" | "off";
export const HOLIDAY_MODES: readonly HolidayMode[] = ["auto", "on", "off"];

/** The greeting of the day (the words are in src/i18n/copy/holiday.ts). */
export type HolidayGreeting = "fiestas" | "nochebuena" | "navidad" | "finDeAno" | "anoNuevo" | "reyes";

function parts(day: string): { m: number; d: number; y: number } {
  const [y, m, d] = day.split("-").map(Number);
  return { y, m, d };
}

/** December 1 through January 6 (an Alabama day, "YYYY-MM-DD"). */
export function inHolidaySeason(day: string): boolean {
  const { m, d } = parts(day);
  return m === 12 || (m === 1 && d <= 6);
}

export function holidayOn(mode: HolidayMode, day: string): boolean {
  return mode === "on" || (mode === "auto" && inHolidaySeason(day));
}

/** What Inicio and the site say that day. Outside the season it says "Felices fiestas" (only seen when it's on by hand). */
export function holidayGreeting(day: string): HolidayGreeting {
  const { m, d } = parts(day);
  if (m === 12 && d === 24) return "nochebuena";
  if (m === 12 && d === 25) return "navidad";
  if (m === 12 && d === 31) return "finDeAno";
  if (m === 1 && d <= 5) return "anoNuevo";
  if (m === 1 && d === 6) return "reyes";
  return "fiestas";
}

/** The year people are starting ("Empieza 2027 con tus cuentas en orden"): next year in December, this one in January. */
export function holidayYear(day: string): number {
  const { y, m } = parts(day);
  return m === 12 ? y + 1 : y;
}

export function isHolidayMode(v: unknown): v is HolidayMode {
  return typeof v === "string" && (HOLIDAY_MODES as readonly string[]).includes(v);
}
