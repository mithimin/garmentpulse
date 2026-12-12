// apps/web/data/fakePlanStore.ts
//
// FAKE payments for the paid plan, used only while the real backend is not
// connected (lib/backend.ts). Nobody is charged and no bank or payment company
// is contacted. The owner's Plan page uses it to try the whole upgrade flow:
// ask, pretend payment page, result, payment history.
//
// The payments are kept in this browser tab's session memory (sessionStorage),
// so they survive a page refresh but not closing the tab. When the real payment
// company is chosen, this file is replaced by real calls.
//
// The rules copied here: a payment that goes through covers one month
// (paidCoversUntil in @garmentpulse/shared); a declined one covers nothing.
// Owned by Mithi.

import { PAID_PLAN_TEST_PRICE, paidCoversUntil } from '@garmentpulse/shared';
import type { PlanPayment, Person } from '@garmentpulse/shared';

const STORAGE_KEY = 'garmentpulse-web-fake-plan-payments';

/** What the pretend payment page does: the pretend card goes through, or is declined. */
export type PretendResult = 'success' | 'declined';

/** Pretends to wait for the payment company, so "Paying..." can be seen. */
const FAKE_DELAY_MS = 800;

function readAll(): PlanPayment[] {
  try {
    const text = window.sessionStorage.getItem(STORAGE_KEY);
    const value: unknown = text ? JSON.parse(text) : [];
    return Array.isArray(value) ? (value as PlanPayment[]) : [];
  } catch {
    return [];
  }
}

function writeAll(list: PlanPayment[]): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Storage blocked: the payment is shown once and then forgotten on refresh.
  }
}

/** Every try to pay, newest first. */
export function listFakePlanPayments(): PlanPayment[] {
  return readAll();
}

/**
 * Makes one TEST payment for the paid plan. `result` comes from the pretend
 * payment page. Resolves with the payment record that was kept.
 */
export async function payFakePlan(result: PretendResult, payer: Person): Promise<PlanPayment> {
  await new Promise((resolve) => setTimeout(resolve, FAKE_DELAY_MS));

  const createdAt = new Date().toISOString();
  const succeeded = result === 'success';
  const payment: PlanPayment = {
    id: `pay-test-${Date.now()}`,
    amount: PAID_PLAN_TEST_PRICE.amount,
    currency: PAID_PLAN_TEST_PRICE.currency,
    status: succeeded ? 'paid' : 'failed',
    paid_by: { id: payer.id, display_name: payer.display_name },
    created_at: createdAt,
    covers_until: succeeded ? paidCoversUntil(createdAt) : null,
  };
  writeAll([payment, ...readAll()]);
  return payment;
}
