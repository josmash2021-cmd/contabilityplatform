// Christmas (contracts/holiday.ts): whether it's on today (the server decides, on Alabama days, with Admin · Sistema's
// setting) and the greeting of the day in the person's language. One small cached question for the whole session.
import { useSyncExternalStore } from "react";
import { trpc } from "@/providers/trpc";
import { useCopy } from "@/i18n/useI18n";
import { holidayCopy } from "@/i18n/copy/holiday";
import { holidayGreeting, holidayYear } from "@contracts/holiday";
import { alabamaDay } from "@contracts/taxRules";
import { getOrbTheme, onOrbTheme } from "@/components/assistant/orb";

export function useHoliday() {
  const q = trpc.admin.holidayStatus.useQuery(undefined, { staleTime: 10 * 60_000, refetchOnWindowFocus: false, retry: false });
  const t = useCopy(holidayCopy);
  const day = q.data?.day ?? alabamaDay();
  return { on: !!q.data?.on, greeting: t.greeting[holidayGreeting(day)], year: holidayYear(day), t };
}

/** "Felices fiestas, María" (the greeting of the day), or null when it isn't Christmas (then the usual "Hola"). */
export function useHolidayHello(): ((name: string) => string) | null {
  const { on, greeting, t } = useHoliday();
  return on ? (name: string) => t.hello(greeting, name) : null;
}

/** The bubble's theme (orb.ts), for the still pictures of it that React draws. */
export function useOrbTheme() {
  return useSyncExternalStore(onOrbTheme, getOrbTheme, getOrbTheme);
}
