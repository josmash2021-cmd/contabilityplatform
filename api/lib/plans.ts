// ── Plan prices (US cents) ──
// The account's mode decides which plans exist, and the plan (tier) decides the
// price. Always read the mode from the user's DB row, never from client input,
// or a business account could pay a personal price.
//
//   Business:  Básico $79/$790 · Pro $159/$1,590 · Negocio $199/$1,990
//   Personal:  Básico free (taxes) · Pro $39/$390 (accounting)
//
// Keep src/components/marketing/content.ts (landing prices) in step with this file.

import { PERSONAL_BANK_LIMITS } from "@contracts/planFeatures";

export type Plan = "monthly" | "annual";
export type AccountMode = "business" | "personal";
export type Tier = "basic" | "pro" | "business";

type PriceTable = Record<AccountMode, Partial<Record<Tier, Record<Plan, number>>>>;

// Prices since PRICES_CHANGED_AT (owner, 2026-12-01: business Básico $79, Pro $159, Negocio $199; personal Pro $39).
const PRICES: PriceTable = {
  business: {
    basic: { monthly: 7900, annual: 79000 }, // Básico $79 / $790
    pro: { monthly: 15900, annual: 159000 }, // Pro $159 / $1,590
    business: { monthly: 19900, annual: 199000 }, // Negocio $199 / $1,990
  },
  personal: {
    // "basic" is free: no checkout.
    pro: { monthly: 3900, annual: 39000 }, // $39 / $390
  },
};
export const PRICES_CHANGED_AT = new Date("2026-12-01T12:20:00Z");

/**
 * What each period sold, oldest first (`from` = when it went on sale). A subscription keeps paying the price it
 * started with in Stripe (nobody's price changes by itself), so its payments are read with its own period's table
 * first: $80 was Pro until 2026-12-01 10:23 UTC and Básico for the few hours after.
 */
const PRICE_HISTORY: { from: Date; table: PriceTable }[] = [
  {
    from: new Date(0),
    table: {
      business: { basic: { monthly: 4000, annual: 40000 }, pro: { monthly: 8000, annual: 80000 }, business: { monthly: 15000, annual: 150000 } },
      personal: { pro: { monthly: 4000, annual: 40000 } },
    },
  },
  {
    from: new Date("2026-12-01T10:23:00Z"),
    table: {
      business: { basic: { monthly: 8000, annual: 80000 }, pro: { monthly: 16000, annual: 160000 }, business: { monthly: 20000, annual: 200000 } },
      personal: { pro: { monthly: 3900, annual: 39000 } },
    },
  },
  { from: PRICES_CHANGED_AT, table: PRICES },
];

export function accountMode(modePreference: string | null | undefined): AccountMode {
  return modePreference === "personal" ? "personal" : "business";
}

/** The plan sold before tiers existed ($80 business, $40 personal): Pro in both modes today. */
export function defaultTier(): Tier {
  return "pro";
}

/** True when this tier can be bought for this mode (personal Básico is free, so it can't). */
export function isPaidTier(mode: AccountMode, tier: Tier): boolean {
  return PRICES[mode][tier] !== undefined;
}

export function planAmountCents(plan: Plan, mode: AccountMode, tier: Tier = defaultTier()): number {
  const prices = PRICES[mode][tier];
  if (!prices) throw new Error(`No price for ${mode}/${tier}`);
  return prices[plan];
}

/**
 * Which tier a payment was for, from what Stripe charged. Null when the amount matches no plan.
 * `since`: when its subscription started. Its own period's prices are tried first (its renewals still charge
 * them), then every period from the newest back.
 */
export function tierFromAmountCents(cents: number, plan: Plan, mode: AccountMode, since?: Date | string | null): Tier | null {
  const at = since != null ? new Date(since).getTime() : NaN;
  const newest = [...PRICE_HISTORY].reverse();
  const own = Number.isFinite(at) ? newest.find((p) => p.from.getTime() <= at) : undefined;
  for (const { table } of own ? [own, ...newest.filter((p) => p !== own)] : newest) {
    for (const [tier, prices] of Object.entries(table[mode]) as [Tier, Record<Plan, number>][]) {
      if (prices[plan] === cents) return tier;
    }
  }
  return null;
}

// Banks (Plaid connections; one bank can bring checking and savings) each business plan may connect.
const BANK_LIMITS: Record<Tier, number> = { basic: 1, pro: 3, business: 6 };

/**
 * How many banks this account may connect. Personal: Pro up to 4.
 * With no known paid plan (free trial, or an old payment we can't match) the account
 * gets the most its mode allows, so nobody loses a bank they already use.
 */
export function bankLimit(mode: AccountMode, tier: Tier | null): number | null {
  if (mode === "personal") return PERSONAL_BANK_LIMITS.pro;
  return tier ? BANK_LIMITS[tier] : BANK_LIMITS.business;
}

/** Plan names as the customer sees them, for Stripe products and receipts. */
export function tierName(_mode: AccountMode, tier: Tier): string {
  if (tier === "basic") return "Básico";
  if (tier === "pro") return "Pro";
  return "Negocio";
}

/**
 * Stable Stripe lookup key per recurring price: one per mode, tier, period and amount, so a new price never
 * reuses an old one. The plans sold before tiers ($80 business Pro, $40 personal Pro) kept their original keys
 * while they cost that.
 */
export function priceLookupKey(plan: Plan, mode: AccountMode, tier: Tier = defaultTier()): string {
  const cents = planAmountCents(plan, mode, tier);
  if (mode === "business" && tier === "pro" && cents === (plan === "monthly" ? 8000 : 80000)) return plan === "monthly" ? "contability_monthly_80" : "contability_annual_800";
  if (mode === "personal" && tier === "pro" && cents === (plan === "monthly" ? 4000 : 40000)) return plan === "monthly" ? "aethel_personal_monthly_40" : "aethel_personal_annual_400";
  return `pbs_${mode}_${tier}_${plan}_${cents / 100}`;
}
