/// <reference types="node" />
// packages/shared/src/plans.test.ts
//
// Makes sure the free plan numbers shown in the apps are the same numbers the
// database enforces (see plans.ts).

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FREE_PLAN_LIMITS, PAID_PLAN_LIMITS, PAID_PLAN_TEST_PRICE, paidCoversUntil } from './plans';

const paymentMigration = readFileSync(
  new URL('../../../supabase/migrations/20261212130000_plan_payments.sql', import.meta.url),
  'utf8',
);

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

describe('paid plan', () => {
  it('has no limit on people or history', () => {
    expect(PAID_PLAN_LIMITS).toEqual({ users: null, history_months: null });
  });

  it('the test price is a whole, positive number of taka', () => {
    expect(PAID_PLAN_TEST_PRICE.amount).toBeGreaterThan(0);
    expect(Number.isInteger(PAID_PLAN_TEST_PRICE.amount)).toBe(true);
    expect(PAID_PLAN_TEST_PRICE.currency).toBe('BDT');
  });

  it('a paid month covers one month after the payment', () => {
    expect(paidCoversUntil('2026-12-12T10:00:00.000Z')).toBe('2027-01-12T10:00:00.000Z');
  });

  it('a paid month started on the 31st ends on the last day of a short month', () => {
    expect(paidCoversUntil('2027-01-31T00:00:00.000Z')).toBe('2027-02-28T00:00:00.000Z');
    expect(paidCoversUntil('2028-01-31T00:00:00.000Z')).toBe('2028-02-29T00:00:00.000Z');
  });
});

describe('paying for the paid plan', () => {
  it('the server price is the same as the apps test price', () => {
    expect(paymentMigration).toContain(`select ${PAID_PLAN_TEST_PRICE.amount};`);
  });

  it('the server gives a paid payment one month', () => {
    expect(paymentMigration).toContain("covers_until = now() + interval '1 month'");
  });
});
