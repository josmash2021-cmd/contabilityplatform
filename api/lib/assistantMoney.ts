// ── The assistant's money rules (pure): it counts exactly like the app's screens, here, so Claude never adds ──
// Owner, 2026-11-30 ("la burbuja con cabeza de contador", artifact "Burbuja contadora"): every number the assistant
// says must be the screen's number, and the server does the sums and the comparisons.
//   Personal: spending = money out except paying a credit card (Inicio, ¿En qué se fue?, Presupuestos: owner,
//             2026-11-24); money in = money in except the card's side of that payment. Money moved between their
//             own accounts ("transfer") is inside the screens' numbers (as Transferencias); it's also given apart
//             so the answer can say it's still theirs.
//   Business: Gastos/Reportes' rule (isBusinessSpending): no transfers, withdrawals, loan payments, card payments,
//             remittances, personal money or duplicates. Profit itself comes from Reportes (get_profit).
// Used by api/lib/assistantTools.ts; tested in api/lib/assistantMoney.test.ts.
import { accountKind } from "./banks";
import { isBusinessSpending } from "./expenses";

export type MoneyMode = "business" | "personal";

const cents = (v: unknown): number => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};
const dollars = (c: number) => c / 100;

/** Money that moved between the person's own accounts. */
export const OWN_TRANSFER: ReadonlySet<string> = new Set(["transfer", "transfer_income"]);

export type BankRow = {
  type: string | null;
  category: string | null;
  amount: string | number | null;
  isDuplicate?: boolean | number | null;
  /** Confirmed in Por revisar / Movimientos (isReconciled). */
  reviewed?: boolean | number | null;
};
export type CategoryTotal = { type: "income" | "expense"; category: string; total: number; count: number };
export type BankTotals = {
  moneyIn: number;
  moneyOut: number;
  count: number;
  byCategory: CategoryTotal[];
  /** Movements the screens leave out of money in / money out (card payments; for a business also transfers, loans…). */
  notCounted: CategoryTotal[];
  /** Money moved between their own accounts (out / in). Personal: already inside moneyOut / moneyIn. */
  ownTransfers: { out: number; in: number };
  /** Movements in the range nobody has confirmed yet: the totals can still change. */
  waitingForReview: number;
};

/** Whether the screens count this movement in money in / money out. */
export function countsOnScreens(row: BankRow, mode: MoneyMode): boolean {
  const type = row.type === "income" ? "income" : "expense";
  const category = (row.category ?? "").trim() || "other";
  if (category === "card_payment") return false;
  // A copy of another movement (marked in Por revisar, or a pending row left behind when it posted): never counted.
  if (row.isDuplicate === true || row.isDuplicate === 1) return false;
  if (mode === "personal") return true;
  if (type === "expense") return isBusinessSpending({ type, category, isDuplicate: row.isDuplicate ?? null });
  return !OWN_TRANSFER.has(category);
}

/** Money in and out of the bank for a range, by the screens' rule for this side of the app. */
export function bankTotals(rows: readonly BankRow[], mode: MoneyMode): BankTotals {
  const counted = new Map<string, { type: "income" | "expense"; category: string; cents: number; count: number }>();
  const left = new Map<string, { type: "income" | "expense"; category: string; cents: number; count: number }>();
  let inC = 0, outC = 0, n = 0, ownOut = 0, ownIn = 0, waiting = 0;
  for (const r of rows) {
    const amount = Math.abs(cents(r.amount));
    if (!amount) continue;
    n++;
    const type: "income" | "expense" = r.type === "income" ? "income" : "expense";
    const category = (r.category ?? "").trim() || "other";
    if (!(r.reviewed === true || r.reviewed === 1)) waiting++;
    if (OWN_TRANSFER.has(category)) { if (type === "income") ownIn += amount; else ownOut += amount; }
    const on = countsOnScreens(r, mode);
    const map = on ? counted : left;
    const key = `${type}|${category}`;
    const a = map.get(key) ?? { type, category, cents: 0, count: 0 };
    a.cents += amount; a.count++;
    map.set(key, a);
    if (on) { if (type === "income") inC += amount; else outC += amount; }
  }
  const list = (m: typeof counted): CategoryTotal[] => [...m.values()]
    .map((a) => ({ type: a.type, category: a.category, total: dollars(a.cents), count: a.count }))
    .sort((a, b) => b.total - a.total || a.category.localeCompare(b.category));
  return {
    moneyIn: dollars(inC), moneyOut: dollars(outC), count: n,
    byCategory: list(counted), notCounted: list(left),
    ownTransfers: { out: dollars(ownOut), in: dollars(ownIn) },
    waitingForReview: waiting,
  };
}

/** Now against before, worked out in cents: the change and its percent (null when there was nothing before). */
export function diff(now: number, before: number): { now: number; before: number; change: number; percent: number | null } {
  const c = cents(now), p = cents(before);
  return { now: dollars(c), before: dollars(p), change: dollars(c - p), percent: p === 0 ? null : Math.round(((c - p) / Math.abs(p)) * 100) };
}

export type Line = { category: string; total: number };
export type LineChange = { category: string; now: number; before: number; change: number };

/** What changed most between two periods, line by line (largest change first, either way). */
export function biggestChanges(now: readonly Line[], before: readonly Line[], limit = 8): LineChange[] {
  const by = new Map<string, { now: number; before: number }>();
  for (const l of now) { const a = by.get(l.category) ?? { now: 0, before: 0 }; a.now += cents(l.total); by.set(l.category, a); }
  for (const l of before) { const a = by.get(l.category) ?? { now: 0, before: 0 }; a.before += cents(l.total); by.set(l.category, a); }
  return [...by.entries()]
    .map(([category, a]) => ({ category, now: dollars(a.now), before: dollars(a.before), change: dollars(a.now - a.before), abs: Math.abs(a.now - a.before) }))
    .filter((x) => x.abs !== 0)
    .sort((a, b) => b.abs - a.abs || a.category.localeCompare(b.category))
    .slice(0, limit)
    .map((x) => ({ category: x.category, now: x.now, before: x.before, change: x.change }));
}

// ── Balances ──

export type AccountIn = { id: number; bankName: string | null; accountNumber: string | null; accountType: string | null; currentBalance: string | number | null; itemKey: string | null };
export type InstitutionIn = { itemId: string; name: string | null; status: string | null; bankUpdatedAt: Date | string | null; liveBalanceAt: Date | string | null };

const timeOf = (v: Date | string | null | undefined): number | null => {
  if (!v) return null;
  const t = v instanceof Date ? v.getTime() : Date.parse(/Z$|[+-]\d\d:?\d\d$/.test(v) ? v : `${v.replace(" ", "T")}Z`);
  return Number.isFinite(t) ? t : null;
};
const minutesAgo = (t: number | null, nowMs: number) => (t === null ? null : Math.max(0, Math.round((nowMs - t) / 60_000)));
/** Inicio's rule for savings: the account's name says so. */
const isSavings = (name: string | null) => /sav|ahorro/i.test(name ?? "");

/**
 * What's in each account now, as Inicio and Banco show it, with how fresh each bank's numbers are:
 * the balance (the bank itself, when the live balance is newer than Plaid's copy) and the movements (Plaid's copy).
 */
export function balancesView(accounts: readonly AccountIn[], institutions: readonly InstitutionIn[], nowMs: number) {
  const list = accounts.map((a) => {
    const kind = accountKind(a.accountType);
    return { id: Number(a.id), bank: a.bankName ?? "", last4: (a.accountNumber ?? "").slice(-4) || null, kind, savings: kind === "cash" && isSavings(a.bankName), balance: dollars(cents(a.currentBalance)), itemKey: a.itemKey };
  });
  const cash = list.filter((a) => a.kind === "cash");
  const checking = cash.filter((a) => !a.savings);
  const spendFrom = checking.length > 0 ? checking : cash;
  const sum = (xs: typeof list) => xs.reduce((s, a) => s + cents(a.balance), 0);
  const owed = (kind: string) => list.filter((a) => a.kind === kind).reduce((s, a) => s + Math.max(0, cents(a.balance)), 0);
  const cashC = sum(cash), cardsC = owed("credit"), loansC = owed("loan");
  const keys = [...new Set(list.map((a) => a.itemKey).filter((k): k is string => !!k))];
  const banks = keys.map((k) => {
    const inst = institutions.find((i) => i.itemId === k);
    const bankAt = timeOf(inst?.bankUpdatedAt ?? null), liveAt = timeOf(inst?.liveBalanceAt ?? null);
    const fromBankItself = liveAt !== null && (bankAt === null || liveAt > bankAt);
    const balanceAt = fromBankItself ? liveAt : bankAt;
    return {
      bank: inst?.name || list.find((a) => a.itemKey === k)?.bank || "",
      balanceMinutesAgo: minutesAgo(balanceAt, nowMs),
      balanceFromBankItself: fromBankItself,
      movementsMinutesAgo: minutesAgo(bankAt, nowMs),
      needsReconnect: inst?.status === "needs_reconnect",
    };
  });
  return {
    accounts: list.map((a) => ({ id: a.id, bank: a.bank, last4: a.last4, kind: a.kind, savings: a.savings, balance: a.balance })),
    totals: {
      cash: dollars(cashC),
      checking: dollars(sum(spendFrom)),
      savings: dollars(sum(cash.filter((a) => a.savings))),
      owedOnCards: dollars(cardsC),
      owedOnLoans: dollars(loansC),
      net: dollars(cashC - cardsC - loansC),
    },
    banks,
  };
}

// ── Time ──

/** The business's UTC offset in hours right now (US Central: -6, or -5 in summer), as Reportes takes the browser's. */
export function centralOffsetHours(d: Date = new Date(), timeZone = "America/Chicago"): number {
  const at = (tz: string) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(d).map((x) => [x.type, x.value]));
    return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute));
  };
  return Math.round((at(timeZone) - at("UTC")) / 3_600_000);
}
