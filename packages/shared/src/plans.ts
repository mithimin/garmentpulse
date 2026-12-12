// packages/shared/src/plans.ts
//
// The limits of the FREE plan (task GP-65), for the screens that show them.
// The database is the one that ENFORCES them: the same two numbers are written
// in supabase/migrations/20261212100000_free_plan_limits.sql (functions
// plan_user_limit and plan_history_months). plans.test.ts reads that file and
// fails if the numbers here and there ever differ.

import type { PlanLimits } from './types';

/** At most this many people, and finished things older than this many months are hidden. */
export const FREE_PLAN_LIMITS: PlanLimits = { users: 25, history_months: 3 };

/** The paid plan has no limit on people and hides no history (docs/prd.md section 6). */
export const PAID_PLAN_LIMITS: PlanLimits = { users: null, history_months: null };

/**
 * The TEST price of the paid plan, in taka for one month. It is NOT the final
 * price: docs/prd.md section 9 says it must be confirmed before real payments.
 */
export const PAID_PLAN_TEST_PRICE = { amount: 5000, currency: 'BDT' as const };

/** How many months one payment covers. */
export const PAID_PLAN_MONTHS = 1;

/**
 * The day a paid month ends, when it starts at `paidAt` (an ISO date and time).
 * Uses UTC so every computer gives the same answer.
 */
export function paidCoversUntil(paidAt: string): string {
  const date = new Date(paidAt);
  const day = date.getUTCDate();
  // Move to the 1st first, so the month change cannot skip into the next month.
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + PAID_PLAN_MONTHS);
  // 31 January + 1 month is 28 (or 29) February, not early March.
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date.toISOString();
}
