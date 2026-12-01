import { describe, expect, it } from "vitest";
import { balancesView, bankTotals, biggestChanges, centralOffsetHours, countsOnScreens, diff, type BankRow } from "./assistantMoney";

const row = (type: "income" | "expense", category: string, amount: number, extra: Partial<BankRow> = {}): BankRow => ({ type, category, amount: String(amount), reviewed: 1, ...extra });

describe("bankTotals: the screens' numbers", () => {
  // The preview's November for María: $4,212.35 out of the bank, of which $800 paid the card and $400 went to savings.
  const nov: BankRow[] = [
    row("expense", "rent", 1250), row("expense", "food", 486.2), row("expense", "gasolina", 212.75), row("expense", "utilities", 298.4),
    row("expense", "fast_food", 164), row("expense", "shopping", 301), row("expense", "remittance", 300),
    row("expense", "card_payment", 800), row("expense", "transfer", 400),
    row("income", "paycheck", 1210), row("income", "paycheck", 1210), row("income", "card_payment", 800), row("income", "transfer_income", 400, { reviewed: 0 }),
  ];

  it("personal: paying the card is neither spending nor money in; own transfers stay in, and are given apart", () => {
    const t = bankTotals(nov, "personal");
    expect(t.moneyOut).toBe(3412.35);
    expect(t.moneyIn).toBe(2820);
    expect(t.ownTransfers).toEqual({ out: 400, in: 400 });
    expect(t.notCounted.map((c) => `${c.type}:${c.category}:${c.total}`)).toEqual(["expense:card_payment:800", "income:card_payment:800"]);
    expect(t.waitingForReview).toBe(1);
    expect(t.byCategory[0]).toEqual({ type: "income", category: "paycheck", total: 2420, count: 2 });
  });

  it("business: Gastos' rule (no transfers, card payments, loans, withdrawals, remittances, duplicates)", () => {
    const t = bankTotals([
      row("expense", "supplies", 386.4), row("expense", "gasolina", 214.2), row("expense", "loan", 300), row("expense", "cash_withdrawal", 200),
      row("expense", "remittance", 150), row("expense", "transfer", 1000), row("expense", "supplies", 386.4, { isDuplicate: 1 }),
      row("income", "deposit", 2400), row("income", "transfer_income", 500),
    ], "business");
    expect(t.moneyOut).toBe(600.6);
    expect(t.moneyIn).toBe(2400);
    expect(t.notCounted.reduce((s, c) => s + Math.round(c.total * 100), 0)).toBe(253640);
  });

  it("countsOnScreens agrees with the two sides", () => {
    expect(countsOnScreens(row("expense", "transfer", 1), "personal")).toBe(true);
    expect(countsOnScreens(row("expense", "transfer", 1), "business")).toBe(false);
    expect(countsOnScreens(row("income", "card_payment", 1), "personal")).toBe(false);
    // A pending copy left behind when it posted (marked a duplicate) isn't counted on either side.
    expect(countsOnScreens(row("expense", "food", 1, { isDuplicate: 1 }), "personal")).toBe(false);
  });
});

describe("comparisons are worked out in cents", () => {
  it("diff", () => {
    expect(diff(4534.4, 5320)).toEqual({ now: 4534.4, before: 5320, change: -785.6, percent: -15 });
    expect(diff(10, 0).percent).toBeNull();
  });
  it("biggestChanges: largest either way, nothing that didn't move", () => {
    const c = biggestChanges(
      [{ category: "remittance", total: 300 }, { category: "food", total: 486.2 }, { category: "rent", total: 1250 }, { category: "shopping", total: 301 }],
      [{ category: "remittance", total: 150 }, { category: "food", total: 344.9 }, { category: "rent", total: 1250 }, { category: "shopping", total: 330 }, { category: "gym", total: 10 }],
    );
    expect(c).toEqual([
      { category: "remittance", now: 300, before: 150, change: 150 },
      { category: "food", now: 486.2, before: 344.9, change: 141.3 },
      { category: "shopping", now: 301, before: 330, change: -29 },
      { category: "gym", now: 0, before: 10, change: -10 },
    ]);
  });
});

describe("balancesView", () => {
  const now = Date.parse("2026-11-30T15:00:00Z");
  const v = balancesView([
    { id: 1, bankName: "Wells Fargo Checking", accountNumber: "1234", accountType: "depository", currentBalance: "1846.20", itemKey: "it1" },
    { id: 2, bankName: "Wells Fargo Savings", accountNumber: "9876", accountType: "depository", currentBalance: "3200", itemKey: "it1" },
    { id: 3, bankName: "Capital One", accountNumber: "5555", accountType: "credit", currentBalance: "612.40", itemKey: "it2" },
  ], [
    { itemId: "it1", name: "Wells Fargo", status: "ok", bankUpdatedAt: new Date("2026-11-30T12:00:00Z"), liveBalanceAt: new Date("2026-11-30T14:55:00Z") },
    { itemId: "it2", name: "Capital One", status: "needs_reconnect", bankUpdatedAt: "2026-11-27 15:00:00", liveBalanceAt: null },
  ], now);

  it("adds up like Inicio: checking apart from savings, what's owed apart", () => {
    expect(v.totals).toEqual({ cash: 5046.2, checking: 1846.2, savings: 3200, owedOnCards: 612.4, owedOnLoans: 0, net: 4433.8 });
    expect(v.accounts.map((a) => a.last4)).toEqual(["1234", "9876", "5555"]);
  });
  it("says how fresh each bank is, and whether the balance came from the bank itself", () => {
    expect(v.banks).toEqual([
      { bank: "Wells Fargo", balanceMinutesAgo: 5, balanceFromBankItself: true, movementsMinutesAgo: 180, needsReconnect: false },
      { bank: "Capital One", balanceMinutesAgo: 4320, balanceFromBankItself: false, movementsMinutesAgo: 4320, needsReconnect: true },
    ]);
  });
});

describe("centralOffsetHours", () => {
  it("is -6 in winter and -5 in summer", () => {
    expect(centralOffsetHours(new Date("2026-11-30T12:00:00Z"))).toBe(-6);
    expect(centralOffsetHours(new Date("2026-07-01T12:00:00Z"))).toBe(-5);
  });
});
