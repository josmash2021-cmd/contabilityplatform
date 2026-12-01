// Christmas on/off (Admin · Sistema): the mode is kept in systemSettings ("holiday_mode": auto | on | off; auto when
// there's nothing saved) and read with a short cache, since every page asks for it. Whether it's on today is decided
// here, on Alabama days (contracts/holiday.ts).
import { getDb } from "../queries/connection";
import { alabamaDay } from "../../contracts/taxRules";
import { holidayOn, isHolidayMode, type HolidayMode } from "../../contracts/holiday";
import { readSetting, writeSetting } from "./maintenance";

type Db = ReturnType<typeof getDb>;

export const HOLIDAY_KEY = "holiday_mode";
const CACHE_MS = 60_000;
let cache: { at: number; mode: HolidayMode } | null = null;

export async function readHolidayMode(db: Db, now = Date.now()): Promise<HolidayMode> {
  if (cache && now - cache.at < CACHE_MS) return cache.mode;
  const v = await readSetting(db, HOLIDAY_KEY);
  const mode: HolidayMode = isHolidayMode(v) ? v : "auto";
  cache = { at: now, mode };
  return mode;
}

export async function holidayStatus(db: Db, now = new Date()): Promise<{ mode: HolidayMode; on: boolean; day: string }> {
  const mode = await readHolidayMode(db, now.getTime());
  const day = alabamaDay(now);
  return { mode, on: holidayOn(mode, day), day };
}

export async function writeHolidayMode(db: Db, mode: HolidayMode): Promise<HolidayMode> {
  await writeSetting(db, HOLIDAY_KEY, mode);
  cache = null;
  const saved = await readHolidayMode(db);
  if (saved !== mode) throw new Error("holiday mode not saved");
  return saved;
}
