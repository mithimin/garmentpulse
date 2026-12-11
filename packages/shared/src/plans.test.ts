/// <reference types="node" />
// packages/shared/src/plans.test.ts
//
// Makes sure the free plan numbers shown in the apps are the same numbers the
// database enforces (see plans.ts).

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FREE_PLAN_LIMITS } from './plans';

const migration = readFileSync(
  new URL('../../../supabase/migrations/20261212100000_free_plan_limits.sql', import.meta.url),
  'utf8',
);

describe('free plan limits', () => {
  it('the people limit is the same in the apps and in the database', () => {
    expect(migration).toContain(`case p_plan when 'free' then ${FREE_PLAN_LIMITS.users} end`);
  });

  it('the history limit is the same in the apps and in the database', () => {
    expect(migration).toContain(
      `case p_plan when 'free' then ${FREE_PLAN_LIMITS.history_months} end`,
    );
  });
});
