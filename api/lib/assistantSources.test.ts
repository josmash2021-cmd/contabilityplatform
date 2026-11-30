import { describe, expect, it } from "vitest";
import { MAX_SOURCES, addDays, lastWeek, parseSources, salesWindow, sourcesFromCalls, type ToolCall } from "./assistantTools";

const call = (name: string, input: Record<string, unknown>, output: unknown): ToolCall => ({ name, input, output });

describe("sourcesFromCalls", () => {
  it("links each tool that found something to its screen, with the range it used", () => {
    const s = sourcesFromCalls([
      call("get_sales_summary", { from: "2026-11-01", to: "2026-11-21" }, { from: "2026-11-01", to: "2026-11-21", total: 320, count: 1 }),
      call("get_bank_summary", { from: "2026-11-01", to: "2026-11-21" }, { from: "2026-11-01", to: "2026-11-21", count: 4, byCategory: [{}] }),
      call("get_bills_due", { until: "2026-11-27" }, { count: 2, total: 640, bills: [{}, {}] }),
    ], "business");
    expect(s).toEqual([
      { kind: "sales", path: "/reports", from: "2026-11-01", to: "2026-11-21", count: 1 },
      { kind: "bank", path: "/bank", from: "2026-11-01", to: "2026-11-21" },
      { kind: "bills", path: "/vendors", count: 2, amount: 640 },
    ]);
  });

  it("skips calls that found nothing", () => {
    expect(sourcesFromCalls([
      call("get_sales_summary", { from: "2026-11-01", to: "2026-11-21" }, { total: 0, count: 0 }),
      call("list_bank_transactions", { from: "2026-11-01", to: "2026-11-21" }, { movements: [] }),
      call("get_receivables", {}, { invoices: [], count: 0 }),
      call("get_goals", {}, { goals: [] }),
    ], "business")).toEqual([]);
  });

  it("links money owed to the list and to the invoices themselves", () => {
    const s = sourcesFromCalls([call("get_receivables", {}, {
      count: 4, totalOwed: 2000,
      invoices: [{ saleId: 7, client: "Carlos Ruiz", balance: 850 }, { saleId: 9, client: "Ana", balance: 100 }, { saleId: 11, client: "Luis", balance: 50 }, { saleId: 12, client: "Rosa", balance: 1000 }],
    })], "business");
    expect(s[0]).toEqual({ kind: "receivables", path: "/invoices", count: 4, amount: 2000 });
    expect(s.slice(1).map((x) => x.path)).toEqual(["/invoices?id=s7", "/invoices?id=s9", "/invoices?id=s11"]);
    expect(s[1]).toMatchObject({ kind: "invoice", name: "Carlos Ruiz", amount: 850 });
  });

  it("personal bank links open the month when the range sits inside one", () => {
    const one = sourcesFromCalls([call("get_bank_summary", { from: "2026-11-01", to: "2026-11-21" }, { count: 3 })], "personal");
    expect(one[0].path).toBe("/personal/transactions?year=2026&month=11");
    const two = sourcesFromCalls([call("list_bank_transactions", { from: "2026-10-01", to: "2026-11-21" }, { movements: [{}] })], "personal");
    expect(two[0]).toMatchObject({ kind: "bankTx", path: "/personal/transactions", count: 1 });
  });

  it("removes repeats and stops at the maximum", () => {
    const same = call("get_bank_summary", { from: "2026-11-01", to: "2026-11-21" }, { count: 1 });
    expect(sourcesFromCalls([same, same], "business")).toHaveLength(1);
    const many = Array.from({ length: 10 }, (_, i) => call("get_bank_summary", { from: `2026-0${(i % 9) + 1}-01`, to: `2026-0${(i % 9) + 1}-28` }, { count: 1 }));
    expect(sourcesFromCalls(many, "business")).toHaveLength(MAX_SOURCES);
  });

  it("ignores tools it doesn't know and results that aren't objects", () => {
    expect(sourcesFromCalls([call("something_else", {}, { count: 5 }), call("get_sales_summary", {}, "plain text")], "business")).toEqual([]);
  });
});

describe("parseSources", () => {
  it("reads back what was saved", () => {
    const saved = JSON.stringify([{ kind: "sales", path: "/reports", from: "2026-11-01", to: "2026-11-21", count: 1 }]);
    expect(parseSources(saved)).toEqual([{ kind: "sales", path: "/reports", from: "2026-11-01", to: "2026-11-21", count: 1, name: undefined, amount: undefined }]);
  });

  it("drops anything that isn't a known source with an in-app path", () => {
    const bad = JSON.stringify([
      { kind: "sales", path: "https://evil.example.com" }, { kind: "sales", path: "//evil.example.com" }, { kind: "nope", path: "/x" }, { path: "/reports" }, "x", null,
      { kind: "goals", path: "/personal/goals" },
    ]);
    expect(parseSources(bad)).toEqual([{ kind: "goals", path: "/personal/goals", from: undefined, to: undefined, count: undefined, name: undefined, amount: undefined }]);
    expect(parseSources("not json")).toEqual([]);
    expect(parseSources(null)).toEqual([]);
    expect(parseSources("")).toEqual([]);
  });
});

describe("lastWeek", () => {
  it("is Monday to Sunday of the week before", () => {
    // 2026-11-21 is a Saturday.
    expect(lastWeek("2026-11-21")).toEqual({ from: "2026-11-09", to: "2026-11-15", monday: "2026-11-16" });
    // On a Monday, it's the 7 days just before.
    expect(lastWeek("2026-11-16")).toEqual({ from: "2026-11-09", to: "2026-11-15", monday: "2026-11-16" });
    // On a Sunday, the week that ended the Sunday before.
    expect(lastWeek("2026-11-22")).toEqual({ from: "2026-11-09", to: "2026-11-15", monday: "2026-11-16" });
    // Across a year.
    expect(lastWeek("2027-01-02")).toEqual({ from: "2026-12-21", to: "2026-12-27", monday: "2026-12-28" });
  });

  it("addDays crosses months without time zones moving the day", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2026-03-08", -1)).toBe("2026-03-07");
  });
});

describe("salesWindow", () => {
  it("counts a sale on the day it was made in Alabama, not the UTC day", () => {
    const w = salesWindow("2026-11-01", "2026-11-21");
    expect(w.start.toISOString()).toBe("2026-11-01T05:00:00.000Z"); // still daylight time on Nov 1 at midnight
    expect(w.end.toISOString()).toBe("2026-11-22T06:00:00.000Z");
    // A sale at 7 pm on the 21st (Central) is 1 am on the 22nd in UTC: it belongs to the 21st.
    const evening = new Date("2026-11-22T01:00:00Z");
    expect(evening >= w.start && evening < w.end).toBe(true);
  });
  it("follows daylight saving time", () => {
    expect(salesWindow("2026-07-04", "2026-07-04").start.toISOString()).toBe("2026-07-04T05:00:00.000Z");
    expect(salesWindow("2026-12-25", "2026-12-25").end.toISOString()).toBe("2026-12-26T06:00:00.000Z");
  });
});

describe("sources of the accountant's tools (owner, 2026-11-30)", () => {
  it("profit and spending go to Reportes and Gastos, balances to Banco, a comparison carries both ranges", () => {
    expect(sourcesFromCalls([
      call("get_profit", { from: "2026-11-01", to: "2026-11-30" }, { from: "2026-11-01", to: "2026-11-30", salesCount: 24, expensesCount: 40, profit: 4534.4 }),
      call("get_expenses_summary", { from: "2026-11-01", to: "2026-11-30" }, { from: "2026-11-01", to: "2026-11-30", count: 40, byCategory: [{}] }),
      call("get_balances", {}, { accounts: [{}], totals: {} }),
      call("compare_periods", { from: "2026-11-01", to: "2026-11-30", prevFrom: "2026-10-01", prevTo: "2026-10-31" }, { from: "2026-11-01", to: "2026-11-30", prevFrom: "2026-10-01", prevTo: "2026-10-31" }),
    ], "business")).toEqual([
      { kind: "profit", path: "/reports", from: "2026-11-01", to: "2026-11-30" },
      { kind: "expenses", path: "/expenses", from: "2026-11-01", to: "2026-11-30", count: 40 },
      { kind: "balances", path: "/bank" },
      { kind: "compare", path: "/reports", from: "2026-11-01", to: "2026-11-30", prevFrom: "2026-10-01", prevTo: "2026-10-31" },
    ]);
  });
  it("personal: balances go to Banco, a comparison to that month's Movimientos; and they survive being saved", () => {
    const s = sourcesFromCalls([
      call("get_balances", {}, { accounts: [{}] }),
      call("compare_periods", { from: "2026-11-01", to: "2026-11-30", prevFrom: "2026-10-01", prevTo: "2026-10-31" }, {}),
    ], "personal");
    expect(s).toEqual([
      { kind: "balances", path: "/personal/bank" },
      { kind: "compare", path: "/personal/transactions?year=2026&month=11", from: "2026-11-01", to: "2026-11-30", prevFrom: "2026-10-01", prevTo: "2026-10-31" },
    ]);
    expect(parseSources(JSON.stringify(s))).toEqual(s);
  });
});
