// Christmas on the site and in the app (contracts/holiday.ts): when it's on and what the greeting says each day.
import { describe, expect, it } from "vitest";
import { holidayGreeting, holidayOn, holidayYear, inHolidaySeason, isHolidayMode } from "../../contracts/holiday";

describe("Christmas season", () => {
  it("runs from December 1 through Three Kings' Day", () => {
    expect(inHolidaySeason("2026-11-30")).toBe(false);
    expect(inHolidaySeason("2026-12-01")).toBe(true);
    expect(inHolidaySeason("2026-12-31")).toBe(true);
    expect(inHolidaySeason("2027-01-06")).toBe(true);
    expect(inHolidaySeason("2027-01-07")).toBe(false);
    expect(inHolidaySeason("2027-07-04")).toBe(false);
  });
  it("auto follows the dates, on shows it any day, off never", () => {
    expect(holidayOn("auto", "2026-12-10")).toBe(true);
    expect(holidayOn("auto", "2026-11-10")).toBe(false);
    expect(holidayOn("on", "2026-06-10")).toBe(true);
    expect(holidayOn("off", "2026-12-25")).toBe(false);
  });
  it("only says Merry Christmas on the 25th", () => {
    expect(holidayGreeting("2026-12-01")).toBe("fiestas");
    expect(holidayGreeting("2026-12-23")).toBe("fiestas");
    expect(holidayGreeting("2026-12-24")).toBe("nochebuena");
    expect(holidayGreeting("2026-12-25")).toBe("navidad");
    expect(holidayGreeting("2026-12-26")).toBe("fiestas");
    expect(holidayGreeting("2026-12-31")).toBe("finDeAno");
    expect(holidayGreeting("2027-01-01")).toBe("anoNuevo");
    expect(holidayGreeting("2027-01-05")).toBe("anoNuevo");
    expect(holidayGreeting("2027-01-06")).toBe("reyes");
  });
  it("speaks of the year that's starting", () => {
    expect(holidayYear("2026-12-01")).toBe(2027);
    expect(holidayYear("2027-01-03")).toBe(2027);
  });
  it("only takes the three modes", () => {
    expect(isHolidayMode("auto")).toBe(true);
    expect(isHolidayMode("on")).toBe(true);
    expect(isHolidayMode("off")).toBe(true);
    expect(isHolidayMode("")).toBe(false);
    expect(isHolidayMode("maybe")).toBe(false);
  });
});
