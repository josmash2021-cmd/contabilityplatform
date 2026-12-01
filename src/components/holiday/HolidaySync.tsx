// While Christmas is on, every drawing of the bubble (the app's assistant and the site's help) is the "Dorada con nieve"
// one: gold star and snowflakes inside (orb.ts theme). Mounted once at the app's root.
import { useEffect } from "react";
import { useHoliday } from "@/hooks/useHoliday";
import { setOrbTheme } from "@/components/assistant/orb";

export function HolidaySync() {
  const { on } = useHoliday();
  useEffect(() => { setOrbTheme(on ? "holiday" : "default"); }, [on]);
  return null;
}
