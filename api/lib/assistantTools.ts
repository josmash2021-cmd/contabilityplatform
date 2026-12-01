// Read-only tools the assistant uses to answer questions about the user's own money.
// Every query is scoped to the asking user's id; nothing here writes data.
// Each call is recorded (name, input, result) so the answer can say where its numbers came from:
// sourcesFromCalls() turns those calls into links to the app's screens and records.
// The numbers are the screens' numbers (owner, 2026-11-30): profit and spending come from Reportes/Gastos'
// own functions (api/reports-router.ts), bank totals and comparisons from api/lib/assistantMoney.ts (the screens'
// rule, worked out in cents), so the assistant never adds or compares by itself.
import { z } from "zod";
import { and, desc, eq, gte, isNotNull, like, lt, or, sql } from "drizzle-orm";
import type { AnyMySqlColumn } from "drizzle-orm/mysql-core";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { bankAccounts, bankTransactions, personalCategories, personalGoals, sales } from "@db/schema";
import { bills, vendors } from "@db/vendorsSchema";
import type { getDb } from "../queries/connection";
import { isMissingTable } from "./dbErrors";
import { budgetPercent, budgetStatus, spendingByCategory } from "./budgets";
import { startOfDayIn, addDays as addDaysIso } from "./ventas";
import { BUSINESS_TIME_ZONE } from "./quotes";
import { inRange, type SpendItem } from "./expenses";
import { displayNameOf } from "./reviewEngine";
import { itemKeyOf } from "./bankInstitutions";
import { bankInstitutionsTable } from "./brandSchema";
import { ensureBrandTables } from "./brandTables";
import { balancesView, bankTotals, biggestChanges, centralOffsetHours, diff, type BankRow, type InstitutionIn } from "./assistantMoney";
import { isUnbookedBank, loadSpend, salesTotals, spendByCategory, spendSum } from "../reports-router";

/** A sale belongs to the day it was made in Alabama (like Ventas), not to the UTC day: [from 00:00, to+1 00:00) Central. */
export function salesWindow(from: string, to: string): { start: Date; end: Date } {
  return { start: startOfDayIn(from, BUSINESS_TIME_ZONE), end: startOfDayIn(addDaysIso(to, 1), BUSINESS_TIME_ZONE) };
}

type Db = ReturnType<typeof getDb>;
export type AssistantMode = "business" | "personal";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD");
const range = z.object({
  from: isoDate.describe("First day, YYYY-MM-DD"),
  to: isoDate.describe("Last day, YYYY-MM-DD (inclusive)"),
});

const money = (v: unknown) => Math.round(Number(v ?? 0) * 100) / 100;
const cents = (v: unknown) => Math.round(Number(v ?? 0) * 100) || 0;
/** A DATE column as "YYYY-MM-DD", formatted by MySQL so no time zone can shift the day. */
const ymd = (col: AnyMySqlColumn) => sql<string>`DATE_FORMAT(${col}, '%Y-%m-%d')`;
const json = (v: unknown) => JSON.stringify(v);

// ── Recording the calls (for the sources under each answer) ──

/** One tool call the model made while answering, with what the tool gave back. */
export type ToolCall = { name: string; input: Record<string, unknown>; output: unknown };
export type CallRecorder = (call: ToolCall) => void;

/** A betaZodTool whose result is also handed to `record` (parsed back from the JSON the model sees). */
function recorded<S extends z.ZodType>(
  record: CallRecorder | undefined,
  def: { name: string; description: string; inputSchema: S; run: (args: z.infer<S>) => Promise<string> },
) {
  return betaZodTool({
    name: def.name,
    description: def.description,
    inputSchema: def.inputSchema,
    run: async (args: z.infer<S>) => {
      const out = await def.run(args);
      if (record) {
        let parsed: unknown = out;
        try { parsed = JSON.parse(out); } catch { /* plain text result */ }
        record({ name: def.name, input: (args ?? {}) as Record<string, unknown>, output: parsed });
      }
      return out;
    },
  });
}

// ── Shared queries (also used by the weekly summary, which never calls the model) ──

export type Receivable = { saleId: number; client: string; balance: number; dueDate: string | null; late: boolean };

/**
 * What clients still owe: pending sales (an issued invoice is a sale), less what was already paid on them.
 * The invoice tables are created on first use, so without them the sale total is the balance and there's no due date.
 */
export async function receivablesOf(db: Db, userId: number, today: string): Promise<Receivable[]> {
  type Row = { id: number; client: string | null; total: string; paid: string | null; dueDate: string | null };
  let rows: Row[];
  try {
    const res = await db.execute(sql`
      SELECT s.id, s.customerName AS client, s.total,
        (SELECT SUM(CASE WHEN p.kind = 'refund' THEN -p.amount ELSE p.amount END) FROM invoicePayments p WHERE p.saleId = s.id AND p.userId = ${userId}) AS paid,
        DATE_FORMAT(i.dueDate, '%Y-%m-%d') AS dueDate
      FROM sales s LEFT JOIN invoices i ON i.saleId = s.id AND i.userId = ${userId}
      WHERE s.createdBy = ${userId} AND s.status = 'pending'
      ORDER BY s.createdAt ASC LIMIT 200`);
    rows = (res as unknown as [Row[]])[0];
  } catch (e) {
    if (!isMissingTable(e)) throw e;
    rows = await db.select({ id: sales.id, client: sales.customerName, total: sales.total, paid: sql<string | null>`NULL`, dueDate: sql<string | null>`NULL` })
      .from(sales).where(and(eq(sales.createdBy, userId), eq(sales.status, "pending"))).orderBy(sales.createdAt).limit(200);
  }
  return rows
    .map((r) => {
      const balance = Math.max(0, money(money(r.total) - money(r.paid)));
      const dueDate = r.dueDate || null;
      return { saleId: Number(r.id), client: r.client || "", balance, dueDate, late: dueDate !== null && dueDate < today };
    })
    .filter((r) => r.balance > 0);
}

export type BillDue = { id: number; vendor: string; amount: number; dueDate: string; late: boolean };

/** Unpaid vendor bills due on or before `until` (late ones included). Nothing when Proveedores was never used. */
export async function billsDueOf(db: Db, userId: number, today: string, until: string): Promise<BillDue[]> {
  try {
    type Row = { id: number; vendor: string | null; amount: string; dueDate: string };
    const rows: Row[] = await db.select({ id: bills.id, vendor: vendors.name, amount: bills.amount, dueDate: sql<string>`DATE_FORMAT(${bills.dueDate}, '%Y-%m-%d')` })
      .from(bills).leftJoin(vendors, eq(vendors.id, bills.vendorId))
      .where(and(eq(bills.userId, userId), eq(bills.status, "unpaid"), sql`${bills.dueDate} <= ${until}`))
      .orderBy(bills.dueDate).limit(50);
    return rows.map((b) => ({ id: Number(b.id), vendor: b.vendor ?? "", amount: money(b.amount), dueDate: b.dueDate, late: b.dueDate < today }));
  } catch (e) {
    if (isMissingTable(e)) return [];
    throw e;
  }
}

// ── The tools ──

/** Bank movements and balances (both modes), counted like the screens (api/lib/assistantMoney.ts). */
function bankTools(db: Db, userId: number, mode: AssistantMode, record?: CallRecorder) {
  const inDays = (from: string, to: string) => and(eq(bankTransactions.userId, userId), sql`${bankTransactions.transactionDate} >= ${from}`, sql`${bankTransactions.transactionDate} <= ${to}`);
  return [
    recorded(record, {
      name: "get_bank_summary",
      description: mode === "personal"
        ? "Money in and money out of their connected banks for a date range, counted exactly like Inicio, Movimientos and Presupuestos (paying a credit card is neither spending nor money in), by category. Also money moved between their own accounts (ownTransfers: already inside the totals, as the screens show it), what the screens leave out (notCounted) and how many movements still wait for review. Use for 'how much did I spend/earn' and category questions. To compare two periods use compare_periods."
        : "Money in and out of the business's connected banks for a date range. Money out follows Gastos' rule (no transfers between their accounts, card payments, loan payments, cash withdrawals, remittances, personal money or duplicates); notCounted lists the rest. Bank deposits aren't sales: for profit use get_profit, for spending get_expenses_summary.",
      inputSchema: range,
      run: async ({ from, to }) => {
        const rows: BankRow[] = await db.select({ type: bankTransactions.type, category: bankTransactions.category, amount: bankTransactions.amount, isDuplicate: bankTransactions.isDuplicate, reviewed: bankTransactions.isReconciled })
          .from(bankTransactions).where(inDays(from, to));
        const t = bankTotals(rows, mode);
        return json({
          from, to, ...t,
          note: rows.length === 0 ? "No bank movements in this range (the bank may not be connected or synced)."
            : mode === "personal" ? "moneyOut/moneyIn are the screens' numbers. ownTransfers.out is inside moneyOut (shown as Transferencias) but it's still their money: say so when it matters."
              : "moneyOut is business spending out of the bank by Gastos' rule.",
        });
      },
    }),
    recorded(record, {
      name: "list_bank_transactions",
      description: "Individual bank movements in a date range, newest first. Optionally filter by text in the description or merchant, by type, or by category. Each one says whether it's confirmed (reviewed).",
      inputSchema: range.extend({
        search: z.string().max(60).optional().describe("Text to find in the description or merchant, e.g. a merchant name"),
        type: z.enum(["income", "expense"]).optional(),
        category: z.string().max(40).optional(),
        limit: z.number().int().min(1).max(50).optional().describe("Max rows, default 20"),
      }),
      run: async ({ from, to, search, type, category, limit }) => {
        const conds = [inDays(from, to)];
        if (search) {
          const like1 = `%${search.replace(/[%_\\]/g, "")}%`;
          conds.push(or(like(bankTransactions.description, like1), like(bankTransactions.merchantName, like1)));
        }
        if (type) conds.push(eq(bankTransactions.type, type));
        if (category) conds.push(sql`${bankTransactions.category} = ${category}`);
        type Row = { id: number; date: string; description: string; merchantName: string | null; amount: string; type: string; category: string; accountId: number | null; reviewed: boolean | number | null };
        const rows: Row[] = await db
          .select({ id: bankTransactions.id, date: ymd(bankTransactions.transactionDate), description: bankTransactions.description, merchantName: bankTransactions.merchantName, amount: bankTransactions.amount, type: bankTransactions.type, category: bankTransactions.category, accountId: bankTransactions.bankAccountId, reviewed: bankTransactions.isReconciled })
          .from(bankTransactions).where(and(...conds)).orderBy(desc(bankTransactions.transactionDate)).limit(limit ?? 20);
        return json({ from, to, movements: rows.map(({ merchantName, reviewed, ...r }) => ({ ...r, id: Number(r.id), name: displayNameOf(r.description, merchantName), amount: money(r.amount), reviewed: Number(reviewed) === 1 })) });
      },
    }),
    recorded(record, {
      name: "get_balances",
      description: "What's in each connected account right now (checking, savings, cards, loans), as Inicio and Banco show it, and the totals: checking (what Inicio's Para gastar starts from), savings, owed on cards and loans, and net = cash minus what's owed. Also how fresh each bank is: balanceMinutesAgo, balanceFromBankItself (asked to the bank directly) and movementsMinutesAgo (the bank's last update of the movements). Use for 'how much do I have', 'my balance', 'what do I owe on my card'.",
      inputSchema: z.object({}),
      run: async () => {
        type Acct = { id: number; bankName: string | null; accountNumber: string | null; accountType: string | null; currentBalance: string | null; plaidItemId: string | null; plaidAccessToken: string | null };
        const accts: Acct[] = await db.select({
          id: bankAccounts.id, bankName: bankAccounts.bankName, accountNumber: bankAccounts.accountNumber, accountType: bankAccounts.accountType,
          currentBalance: bankAccounts.currentBalance, plaidItemId: bankAccounts.plaidItemId, plaidAccessToken: bankAccounts.plaidAccessToken,
        }).from(bankAccounts).where(and(eq(bankAccounts.userId, userId), eq(bankAccounts.isActive, true), isNotNull(bankAccounts.plaidAccessToken)));
        let insts: InstitutionIn[] = [];
        try {
          await ensureBrandTables(db);
          insts = await db.select({ itemId: bankInstitutionsTable.itemId, name: bankInstitutionsTable.name, status: bankInstitutionsTable.status, bankUpdatedAt: bankInstitutionsTable.bankUpdatedAt, liveBalanceAt: bankInstitutionsTable.liveBalanceAt })
            .from(bankInstitutionsTable).where(eq(bankInstitutionsTable.userId, userId));
        } catch (e) {
          if (!isMissingTable(e)) throw e;
        }
        // The token only groups accounts by connection (itemKeyOf); it never leaves this function.
        const v = balancesView(accts.map((a) => ({ id: Number(a.id), bankName: a.bankName, accountNumber: a.accountNumber, accountType: a.accountType, currentBalance: a.currentBalance, itemKey: itemKeyOf(accts, a) })), insts, Date.now());
        return json({ ...v, note: accts.length === 0 ? "No connected bank accounts." : undefined });
      },
    }),
  ];
}

/** Gastos' categories, largest first. */
function categoryLines(items: readonly SpendItem[]) {
  return spendByCategory(items).map((r) => ({ category: r.category ?? "other", total: money(r.total), count: Number(r.count) })).sort((a, b) => b.total - a.total);
}
/** The largest single expenses: who, when, how much, and whether it's a bank charge nobody recorded yet. */
function largestOf(items: readonly SpendItem[], n: number) {
  return [...items].sort((a, b) => b.amountCents - a.amountCents).slice(0, n)
    .map((i) => ({ date: i.date, who: i.who, category: i.category, amount: i.amountCents / 100, notRecordedYet: i.source === "bank" }));
}

/** Sales, expenses, profit, what clients owe and vendor bills (business mode). */
function businessTools(db: Db, userId: number, today: string, record?: CallRecorder) {
  return [
    recorded(record, {
      name: "get_sales_summary",
      description: "Completed sales recorded in the app for a date range: total, number of sales, average ticket, by payment method, and the top clients.",
      inputSchema: range,
      run: async ({ from, to }) => {
        const win = salesWindow(from, to);
        const where = and(
          eq(sales.createdBy, userId), eq(sales.status, "completed"),
          gte(sales.createdAt, win.start), lt(sales.createdAt, win.end),
        );
        type ByMethod = { method: string; total: string; n: number };
        const byMethod: ByMethod[] = await db.select({ method: sales.paymentMethod, total: sql<string>`sum(${sales.total})`, n: sql<number>`count(*)` })
          .from(sales).where(where).groupBy(sales.paymentMethod);
        type ByClient = { client: string | null; total: string; n: number };
        const byClient: ByClient[] = await db.select({ client: sales.customerName, total: sql<string>`sum(${sales.total})`, n: sql<number>`count(*)` })
          .from(sales).where(where).groupBy(sales.customerName).orderBy(desc(sql`sum(${sales.total})`)).limit(5);
        const total = byMethod.reduce((s, r) => s + money(r.total), 0);
        const count = byMethod.reduce((s, r) => s + Number(r.n), 0);
        return json({
          from, to, total: money(total), count, averageTicket: count ? money(total / count) : 0,
          byPaymentMethod: byMethod.map((r) => ({ method: r.method, total: money(r.total), count: Number(r.n) })),
          topClients: byClient.map((r) => ({ client: r.client || "(sin cliente)", total: money(r.total), count: Number(r.n) })),
        });
      },
    }),
    recorded(record, {
      name: "get_expenses_summary",
      description: "What the business spent in a date range, counted exactly like Gastos and Reportes: every recorded expense plus the business bank charges no expense records yet (notRecordedYet). By category, the largest ones, and the charges still waiting in Por revisar.",
      inputSchema: range,
      run: async ({ from, to }) => {
        const items = await loadSpend(db, userId, { startDate: from, endDate: to }, today);
        const review = items.filter((i) => i.inReview);
        const unbooked = items.filter(isUnbookedBank);
        return json({
          from, to,
          total: spendSum(items),
          count: items.length,
          byCategory: categoryLines(items),
          largest: largestOf(items, 5),
          notRecordedYet: { total: spendSum(unbooked), count: unbooked.length },
          waitingInReview: { total: spendSum(review), count: review.length },
        });
      },
    }),
    recorded(record, {
      name: "get_profit",
      description: "Profit for a date range exactly as Reportes shows it: income = sales that were paid (completed), expenses = Gastos' total (recorded expenses plus business bank charges not recorded yet), profit = income minus expenses. Also what clients still owe right now (an invoice isn't income until it's paid) and the charges still waiting in Por revisar (they're counted as business spending; if one is personal, the profit goes up). Use for 'how much did I make', 'my profit', 'cuánto gané'.",
      inputSchema: range,
      run: async ({ from, to }) => {
        const r = { startDate: from, endDate: to };
        const [inc, spend, owed] = await Promise.all([salesTotals(db, userId, r, centralOffsetHours()), loadSpend(db, userId, r, today), receivablesOf(db, userId, today)]);
        const review = spend.filter((i) => i.inReview);
        return json({
          from, to,
          income: inc.total, salesCount: inc.count,
          expenses: spendSum(spend), expensesCount: spend.length,
          profit: (cents(inc.total) - cents(spendSum(spend))) / 100,
          expensesNotRecordedYet: spendSum(spend.filter(isUnbookedBank)),
          topExpenses: categoryLines(spend).slice(0, 6),
          owedNow: { total: money(owed.reduce((s, o) => s + o.balance, 0)), count: owed.length, late: owed.filter((o) => o.late).length },
          waitingInReview: { total: spendSum(review), count: review.length },
          note: "Reportes counts a sale when it's paid; what clients still owe comes in when they pay.",
        });
      },
    }),
    recorded(record, {
      name: "compare_periods",
      description: "Compares two date ranges for the business, worked out by the server exactly like Reportes: income (paid sales), expenses, profit, the expense lines that changed most (largest change first) and the largest single expenses of the first range. Use for 'why did I make less', 'compared to last month', 'what changed'. Never compare numbers yourself.",
      inputSchema: range.extend({ prevFrom: isoDate.describe("First day of the period to compare with, YYYY-MM-DD"), prevTo: isoDate.describe("Last day of that period, YYYY-MM-DD (inclusive)") }),
      run: async ({ from, to, prevFrom, prevTo }) => {
        const tz = centralOffsetHours();
        const all = { startDate: from < prevFrom ? from : prevFrom, endDate: to > prevTo ? to : prevTo };
        const [cur, prev, spend] = await Promise.all([
          salesTotals(db, userId, { startDate: from, endDate: to }, tz), salesTotals(db, userId, { startDate: prevFrom, endDate: prevTo }, tz), loadSpend(db, userId, all, today),
        ]);
        const now = inRange(spend, from, to), before = inRange(spend, prevFrom, prevTo);
        const profitNow = (cents(cur.total) - cents(spendSum(now))) / 100, profitBefore = (cents(prev.total) - cents(spendSum(before))) / 100;
        return json({
          from, to, prevFrom, prevTo,
          income: diff(cur.total, prev.total), expenses: diff(spendSum(now), spendSum(before)), profit: diff(profitNow, profitBefore),
          sales: { now: cur.count, before: prev.count },
          biggestExpenseChanges: biggestChanges(categoryLines(now), categoryLines(before)),
          largestNow: largestOf(now, 3),
        });
      },
    }),
    recorded(record, {
      name: "get_receivables",
      description: "Who owes the business money right now: unpaid invoices and pending sales, with the balance still owed, the due date and whether it's late. Use for 'who owes me', 'what's overdue', 'how much am I owed'.",
      inputSchema: z.object({}),
      run: async () => {
        const list = await receivablesOf(db, userId, today);
        return json({
          today,
          totalOwed: money(list.reduce((s, r) => s + r.balance, 0)),
          count: list.length,
          lateCount: list.filter((r) => r.late).length,
          invoices: list.sort((a, b) => Number(b.late) - Number(a.late) || b.balance - a.balance).slice(0, 25),
        });
      },
    }),
    recorded(record, {
      name: "get_bills_due",
      description: "Unpaid vendor bills (Proveedores) due on or before a date, including late ones. Use for 'what do I have to pay this week', 'what do I owe my vendors'.",
      inputSchema: z.object({ until: isoDate.describe("Last due date to include, YYYY-MM-DD") }),
      run: async ({ until }) => {
        const list = await billsDueOf(db, userId, today, until);
        return json({ today, until, total: money(list.reduce((s, b) => s + b.amount, 0)), count: list.length, bills: list });
      },
    }),
  ];
}

/** Savings goals and category budgets (personal mode). */
function personalTools(db: Db, userId: number, today: string, record?: CallRecorder) {
  return [
    recorded(record, {
      name: "compare_periods",
      description: "Compares two date ranges of their bank movements, worked out by the server with the screens' rule (paying a credit card left out): money out, money in, the spending categories that changed most (largest change first) and the money moved to their own accounts in each. Use for 'why did I have less this month', 'compared to last month', 'what changed'. Never compare numbers yourself.",
      inputSchema: range.extend({ prevFrom: isoDate.describe("First day of the period to compare with, YYYY-MM-DD"), prevTo: isoDate.describe("Last day of that period, YYYY-MM-DD (inclusive)") }),
      run: async ({ from, to, prevFrom, prevTo }) => {
        const lo = from < prevFrom ? from : prevFrom, hi = to > prevTo ? to : prevTo;
        type Row = BankRow & { date: string };
        const rows: Row[] = await db.select({ date: ymd(bankTransactions.transactionDate), type: bankTransactions.type, category: bankTransactions.category, amount: bankTransactions.amount, isDuplicate: bankTransactions.isDuplicate, reviewed: bankTransactions.isReconciled })
          .from(bankTransactions).where(and(eq(bankTransactions.userId, userId), sql`${bankTransactions.transactionDate} >= ${lo}`, sql`${bankTransactions.transactionDate} <= ${hi}`));
        const now = bankTotals(rows.filter((r) => r.date >= from && r.date <= to), "personal");
        const before = bankTotals(rows.filter((r) => r.date >= prevFrom && r.date <= prevTo), "personal");
        const spending = (t: typeof now) => t.byCategory.filter((c) => c.type === "expense");
        return json({
          from, to, prevFrom, prevTo,
          moneyOut: diff(now.moneyOut, before.moneyOut), moneyIn: diff(now.moneyIn, before.moneyIn),
          biggestSpendingChanges: biggestChanges(spending(now), spending(before)),
          ownTransfersOut: diff(now.ownTransfers.out, before.ownTransfers.out),
          waitingForReview: now.waitingForReview,
          count: now.count + before.count,
        });
      },
    }),
    recorded(record, {
      name: "get_goals",
      description: "The user's savings goals: target, saved so far, progress and deadline.",
      inputSchema: z.object({}),
      run: async () => {
        type Goal = { name: string; target: string; current: string; deadline: string | null; active: boolean | null };
        const rows: Goal[] = await db.select({ name: personalGoals.name, target: personalGoals.targetAmount, current: personalGoals.currentAmount, deadline: ymd(personalGoals.deadline), active: personalGoals.isActive })
          .from(personalGoals).where(eq(personalGoals.userId, userId));
        return json({
          goals: rows.map((g) => ({
            name: g.name, target: money(g.target), saved: money(g.current),
            progressPercent: money(g.target) > 0 ? Math.round((money(g.current) / money(g.target)) * 100) : 0,
            deadline: g.deadline, active: g.active !== false,
          })),
        });
      },
    }),
    recorded(record, {
      name: "get_budgets",
      description: "This month's category budgets: the monthly limit, what was spent so far and whether it is near or over the limit.",
      inputSchema: z.object({}),
      run: async () => {
        const month = today.slice(0, 7);
        type Limit = { name: string; limit: string | null };
        const limits: Limit[] = await db.select({ name: personalCategories.name, limit: personalCategories.budgetLimit })
          .from(personalCategories).where(and(eq(personalCategories.userId, userId), isNotNull(personalCategories.budgetLimit)));
        type Tx = { type: string; category: string; amount: string };
        const txs: Tx[] = await db.select({ type: bankTransactions.type, category: bankTransactions.category, amount: bankTransactions.amount })
          .from(bankTransactions).where(and(eq(bankTransactions.userId, userId), sql`DATE_FORMAT(${bankTransactions.transactionDate}, '%Y-%m') = ${month}`));
        const spent = spendingByCategory(txs);
        return json({
          month,
          budgets: limits.map((l) => ({ category: l.name, limit: money(l.limit) })).filter((l) => l.limit > 0).map((l) => {
            const s = spent.get(l.category) ?? 0;
            return { ...l, spent: s, percent: budgetPercent(s, l.limit), status: budgetStatus(s, l.limit) };
          }),
        });
      },
    }),
  ];
}

/** The tools for this user's mode. `record` hears every call, for the sources under the answer. */
export function assistantTools(db: Db, userId: number, mode: AssistantMode, today: string, record?: CallRecorder) {
  return [...bankTools(db, userId, mode, record), ...(mode === "business" ? businessTools(db, userId, today, record) : personalTools(db, userId, today, record))];
}

// ── Sources: where the numbers in an answer came from ──

export type SourceKind = "bank" | "bankTx" | "sales" | "expenses" | "receivables" | "invoice" | "bills" | "goals" | "budgets" | "balances" | "profit" | "compare";
const SOURCE_KINDS: readonly string[] = ["bank", "bankTx", "sales", "expenses", "receivables", "invoice", "bills", "goals", "budgets", "balances", "profit", "compare"];
/** Facts only (the page turns them into words in the user's language) and the screen to open. */
export type AssistantSource = { kind: SourceKind; path: string; from?: string; to?: string; prevFrom?: string; prevTo?: string; count?: number; name?: string; amount?: number };

/** At most this many links under one answer. */
export const MAX_SOURCES = 6;

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** "/personal/transactions?year=2026&month=11" when the range sits inside one month (that screen opens on it). */
function personalMonthPath(from?: string, to?: string): string {
  if (from && to && from.slice(0, 7) === to.slice(0, 7) && /^\d{4}-\d{2}$/.test(from.slice(0, 7))) {
    return `/personal/transactions?year=${Number(from.slice(0, 4))}&month=${Number(from.slice(5, 7))}`;
  }
  return "/personal/transactions";
}

/**
 * Turns the tool calls behind an answer into links: the screen each number lives on, and for
 * money owed, the invoices themselves. Calls that found nothing don't become a source.
 */
export function sourcesFromCalls(calls: readonly ToolCall[], mode: AssistantMode): AssistantSource[] {
  const out: AssistantSource[] = [];
  const seen = new Set<string>();
  const add = (s: AssistantSource) => {
    const key = `${s.kind}|${s.path}|${s.from ?? ""}|${s.to ?? ""}|${s.prevFrom ?? ""}`;
    if (seen.has(key) || out.length >= MAX_SOURCES) return;
    seen.add(key);
    out.push(s);
  };
  for (const c of calls) {
    const o = obj(c.output);
    const from = str(o.from) ?? str(c.input.from);
    const to = str(o.to) ?? str(c.input.to);
    switch (c.name) {
      case "get_bank_summary":
        if ((num(o.count) ?? arr(o.byCategory).length) > 0) add({ kind: "bank", path: mode === "business" ? "/bank" : personalMonthPath(from, to), from, to });
        break;
      case "list_bank_transactions": {
        const n = arr(o.movements).length;
        if (n > 0) add({ kind: "bankTx", path: mode === "business" ? "/bank" : personalMonthPath(from, to), from, to, count: n });
        break;
      }
      case "get_sales_summary":
        if ((num(o.count) ?? 0) > 0) add({ kind: "sales", path: "/reports", from, to, count: num(o.count) });
        break;
      case "get_expenses_summary":
        if ((num(o.count) ?? arr(o.byCategory).length) > 0) add({ kind: "expenses", path: "/expenses", from, to, count: num(o.count) });
        break;
      case "get_profit":
        if ((num(o.salesCount) ?? 0) > 0 || (num(o.expensesCount) ?? 0) > 0) add({ kind: "profit", path: "/reports", from, to });
        break;
      case "get_balances":
        if (arr(o.accounts).length > 0) add({ kind: "balances", path: mode === "business" ? "/bank" : "/personal/bank" });
        break;
      case "compare_periods":
        add({ kind: "compare", path: mode === "business" ? "/reports" : personalMonthPath(from, to), from, to, prevFrom: str(o.prevFrom) ?? str(c.input.prevFrom), prevTo: str(o.prevTo) ?? str(c.input.prevTo) });
        break;
      case "get_receivables": {
        const list = arr(o.invoices).map(obj);
        if (list.length === 0) break;
        add({ kind: "receivables", path: "/invoices", count: num(o.count) ?? list.length, amount: num(o.totalOwed) });
        for (const r of list.slice(0, 3)) {
          const id = num(r.saleId);
          if (id) add({ kind: "invoice", path: `/invoices?id=s${id}`, name: str(r.client), amount: num(r.balance) });
        }
        break;
      }
      case "get_bills_due":
        if ((num(o.count) ?? 0) > 0) add({ kind: "bills", path: "/vendors", count: num(o.count), amount: num(o.total) });
        break;
      case "get_goals":
        if (arr(o.goals).length > 0) add({ kind: "goals", path: "/personal/goals", count: arr(o.goals).length });
        break;
      case "get_budgets":
        if (arr(o.budgets).length > 0) add({ kind: "budgets", path: "/personal/budgets", count: arr(o.budgets).length });
        break;
    }
  }
  return out;
}

/** Parses sources saved with a message; anything malformed is dropped (never shown as a broken link). */
export function parseSources(raw: unknown): AssistantSource[] {
  if (typeof raw !== "string" || !raw) return [];
  let v: unknown;
  try { v = JSON.parse(raw); } catch { return []; }
  return arr(v).map(obj).filter((s) => typeof s.kind === "string" && SOURCE_KINDS.includes(s.kind) && typeof s.path === "string" && s.path.startsWith("/") && !s.path.startsWith("//"))
    .slice(0, MAX_SOURCES)
    .map((s) => ({ kind: s.kind as SourceKind, path: s.path as string, from: str(s.from), to: str(s.to), prevFrom: str(s.prevFrom), prevTo: str(s.prevTo), count: num(s.count), name: str(s.name), amount: num(s.amount) }));
}

// ── The week, for the summary card ──

/** Days as "YYYY-MM-DD" (UTC math, so no time zone moves them). */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Last week, Monday to Sunday, for a given today (also "YYYY-MM-DD"). On a Monday, it's the 7 days before. */
export function lastWeek(today: string): { from: string; to: string; monday: string } {
  const dow = new Date(`${today}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  const sinceMonday = (dow + 6) % 7;
  const monday = addDays(today, -sinceMonday);
  return { from: addDays(monday, -7), to: addDays(monday, -1), monday };
}
