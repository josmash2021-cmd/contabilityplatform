import { describe, expect, it } from "vitest";
import { movementDay } from "../bank-router";

// Owner, 2026-11-30: "hay transacciones viejas que salen de primero, como si fueran nuevas". Plaid's `date` is the
// day the bank posted a movement; `authorized_date` the day of the purchase.
describe("movementDay", () => {
  const bought = { date: "2026-11-26", authorized_date: "2026-11-20" };
  it("personal: the day of the purchase, so it doesn't jump to the top when the bank posts it", () => {
    expect(movementDay(bought, "personal")).toBe("2026-11-20");
  });
  it("business: the bank's posting day, like the statement and Cuadrar", () => {
    expect(movementDay(bought, "business")).toBe("2026-11-26");
  });
  it("without a purchase day, or a strange one, it's the posting day", () => {
    expect(movementDay({ date: "2026-11-26", authorized_date: null }, "personal")).toBe("2026-11-26");
    expect(movementDay({ date: "2026-11-26" }, "personal")).toBe("2026-11-26");
    expect(movementDay({ date: "2026-11-26", authorized_date: "2026-11-28" }, "personal")).toBe("2026-11-26");
    expect(movementDay({ date: "2026-11-26", authorized_date: "11/20/2026" }, "personal")).toBe("2026-11-26");
  });
});
