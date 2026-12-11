'use client';

// apps/web/app/owner/plan/page.tsx
//
// The owner's PLAN page (tasks GP-64 and GP-65): the free and the paid plan side by side,
// what each includes (docs/prd.md section 6), and which one this factory is on.
// Nothing can be changed here yet: choosing "paid" needs payment first, or
// anyone could upgrade for free.

import { FREE_PLAN_LIMITS } from '@garmentpulse/shared';
import type { Language, Plan } from '@garmentpulse/shared';
import { useAuth } from '../../../auth/AuthContext';
import { Card } from '../../../components/Card';
import { useLanguage } from '../../../language/LanguageContext';
import { lastMonths, planText, upToPeople } from '../../../language/planText';
import type { PlanWord } from '../../../language/planText';

/** One line of a plan: what it is about, and what the plan gives. */
const ROWS: { label: PlanWord; free: PlanWord; paid: PlanWord }[] = [
  { label: 'price', free: 'freePrice', paid: 'paidPrice' },
  { label: 'reports', free: 'yes', paid: 'yes' },
  { label: 'costs', free: 'yes', paid: 'yes' },
  { label: 'chatbot', free: 'yes', paid: 'yes' },
  // The camera feature is not built (docs/mvp.md section 3).
  { label: 'camera', free: 'no', paid: 'later' },
  // The two rows below show the free plan's numbers (FREE_PLAN_LIMITS), see the page.
  { label: 'users', free: 'no', paid: 'unlimited' },
  { label: 'history', free: 'no', paid: 'twelveMonths' },
];

const PLANS: Plan[] = ['free', 'paid'];

/** What one plan says about one row. The free numbers come from the shared limits. */
function cell(row: (typeof ROWS)[number], plan: Plan, language: Language): string {
  if (plan === 'free' && row.label === 'users' && FREE_PLAN_LIMITS.users !== null) {
    return upToPeople(FREE_PLAN_LIMITS.users, language);
  }
  if (plan === 'free' && row.label === 'history' && FREE_PLAN_LIMITS.history_months !== null) {
    return lastMonths(FREE_PLAN_LIMITS.history_months, language);
  }
  return planText(row[plan], language);
}

export default function OwnerPlanPage() {
  const { language } = useLanguage();
  const { profile } = useAuth();
  // An older database does not say the plan; every factory starts on free.
  const current: Plan = profile?.factory?.plan ?? 'free';

  return (
    <>
      <div className="greeting">
        <h1>{planText('title', language)}</h1>
        <p className="greeting-line">{planText('help', language)}</p>
      </div>
      <div className="code-cards">
        {PLANS.map((plan) => (
          <Card key={plan} className="card-list code-card">
            <h2>{planText(plan, language)}</h2>
            {plan === current ? (
              <p className="plan-current">{planText('yourPlan', language)}</p>
            ) : plan === 'paid' ? (
              <p>{planText('comingSoon', language)}</p>
            ) : null}
            <dl className="plan-list">
              {ROWS.map((row) => (
                <div key={row.label}>
                  <dt>{planText(row.label, language)}</dt>
                  <dd>{cell(row, plan, language)}</dd>
                </div>
              ))}
            </dl>
          </Card>
        ))}
      </div>
      <p className="greeting-line">{planText('noteHistory', language)}</p>
      <p className="greeting-line">{planText('noteFull', language)}</p>
    </>
  );
}
