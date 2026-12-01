// ── What each plan includes (shared by the server, which enforces it, and the client, which shows locks) ──
// Plans: personal Básico (free) · personal Pro ($39) · business Básico ($79) · Pro ($159) · Negocio ($199) (prices: api/lib/plans.ts).
// Keep in step with the landing page cards (src/i18n/copy/marketing.ts) and api/lib/plans.ts.

export type PlanMode = "business" | "personal";
export type PlanTier = "basic" | "pro" | "business";

export type Feature =
  | "taxes" // Impuestos: documents, preparer and tracking
  | "budgets" // personal: category budgets with alerts
  | "receipts" // business: receipt photos on expenses (Básico has a monthly cap)
  | "vendors" // business: vendors and bills to pay
  | "quotes" // business: quotes and recurring invoices
  | "accountant" // business: accountant view, Excel and PDF
  | "clientReports" // business: reports by client and by service
  | "team"; // business: users (Pro 5, Negocio 20, the owner included) plus the accountant

const FEATURES: Record<PlanMode, Partial<Record<PlanTier, readonly Feature[]>>> = {
  personal: {
    basic: ["taxes"],
    pro: ["taxes", "budgets"],
  },
  business: {
    basic: ["receipts"],
    pro: ["receipts", "taxes", "vendors", "quotes", "accountant", "team"],
    business: ["receipts", "taxes", "vendors", "quotes", "accountant", "clientReports", "team"],
  },
};

/** The plan with everything, used during the free trial and for admins. */
export function topTier(mode: PlanMode): PlanTier {
  return mode === "business" ? "business" : "pro";
}

export function planHas(mode: PlanMode, tier: PlanTier, feature: Feature): boolean {
  return FEATURES[mode][tier]?.includes(feature) ?? false;
}

/** The cheapest plan of this mode that includes the feature, for "available in …" messages. */
export function cheapestTierWith(mode: PlanMode, feature: Feature): PlanTier | null {
  const order: PlanTier[] = mode === "business" ? ["basic", "pro", "business"] : ["basic", "pro"];
  return order.find((t) => planHas(mode, t, feature)) ?? null;
}

// ── Assistant: "límite xN", each x is 20 questions a month ──
export const QUESTIONS_PER_X = 20;
const ASSISTANT_X: Record<PlanMode, Partial<Record<PlanTier, number>>> = {
  personal: { basic: 5, pro: 15 },
  business: { basic: 5, pro: 10, business: 20 },
};

/** The plan's assistant limit as it's sold: "límite x5", "x10"… */
export function assistantX(mode: PlanMode, tier: PlanTier): number {
  return ASSISTANT_X[mode][tier] ?? 0;
}

/** Questions per calendar month for this plan (e.g. business Pro: x10 = 200). */
export function assistantMonthlyLimit(mode: PlanMode, tier: PlanTier): number {
  return assistantX(mode, tier) * QUESTIONS_PER_X;
}

/** Receipt photos per calendar month; null = no limit. */
export function receiptPhotosPerMonth(tier: PlanTier): number | null {
  return tier === "basic" ? 20 : null;
}

/** Banks (Plaid connections) per business plan. */
export const BUSINESS_BANK_LIMITS: Record<PlanTier, number> = { basic: 1, pro: 3, business: 6 };
/** Banks per personal plan: Básico (free) connects none; Pro up to 4. */
export const PERSONAL_BANK_LIMITS: Record<"basic" | "pro", number> = { basic: 0, pro: 4 };

/** Users per business plan (the owner included); the accountant is extra. */
const TEAM_SEATS: Record<PlanTier, number> = { basic: 1, pro: 5, business: 20 };
export function teamSeats(tier: PlanTier): number {
  return TEAM_SEATS[tier];
}

/** Priority support: business Pro and Negocio. */
export function prioritySupport(mode: PlanMode, tier: PlanTier): boolean {
  return mode === "business" && tier !== "basic";
}
