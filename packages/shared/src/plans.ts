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
