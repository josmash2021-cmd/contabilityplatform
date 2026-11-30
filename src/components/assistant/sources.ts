// Where an answer's numbers came from, in words: "Ventas · 1–21 nov", "Ganancia · 1–30 nov", "1–30 nov contra 1–31 oct".
// The server sends facts only (api/lib/assistantTools.ts sourcesFromCalls); the Asistente page and the bubble name
// them in the person's language and link each one to its screen.
import { formatCurrency } from "@/lib/utils";
import type { AssistantCopy } from "@/i18n/copy/assistant";

export type SourceFacts = { kind: string; path: string; from?: string; to?: string; prevFrom?: string; prevTo?: string; count?: number; name?: string; amount?: number };

/** "1–21 nov" inside one month, else "28 oct – 3 nov". */
export function rangeLabel(from: string | undefined, to: string | undefined, locale: string): string {
  if (!from || !to) return "";
  const d = (s: string) => new Date(`${s}T12:00:00`);
  const month = (s: string) => d(s).toLocaleDateString(locale, { month: "short" }).replace(".", "");
  if (from === to) return `${d(from).getDate()} ${month(from)}`;
  if (from.slice(0, 7) === to.slice(0, 7)) return `${d(from).getDate()}–${d(to).getDate()} ${month(to)}`;
  return `${d(from).getDate()} ${month(from)} – ${d(to).getDate()} ${month(to)}`;
}

export function sourceLabel(s: SourceFacts, t: AssistantCopy, locale: string): string {
  const range = rangeLabel(s.from, s.to, locale);
  switch (s.kind) {
    case "bank": return t.source.bank(range);
    case "bankTx": return t.source.bankTx(s.count ?? 0, range);
    case "sales": return t.source.sales(range);
    case "expenses": return t.source.expenses(range);
    case "receivables": return t.source.receivables(s.count ?? 0);
    case "invoice": return t.source.invoice(s.name ?? "", formatCurrency(s.amount ?? 0));
    case "bills": return t.source.bills(s.count ?? 0);
    case "goals": return t.source.goals;
    case "balances": return t.source.balances;
    case "profit": return t.source.profit(range);
    case "compare": return t.source.compare(range, rangeLabel(s.prevFrom, s.prevTo, locale));
    default: return t.source.budgets;
  }
}
