'use client';

// apps/web/app/owner/plan/page.tsx
//
// The owner's PLAN page (tasks GP-64, GP-65 and the upgrade step): the free and
// the paid plan side by side, what each includes (docs/prd.md section 6), and
// which one this factory is on.
// The owner can upgrade to the paid plan ONLY in test mode, with fake data
// (fake mode: no real backend connected). The real backend cannot change a plan
// yet: there is no payment company and no database function for it, so with the
// real backend the page only says "coming soon" (docs/mvp.md section 3.1).
// The paid card has a "Contact us" button that opens a box with the team's details.
// Owned by Mithi.

import { useEffect, useState } from 'react';
import { FREE_PLAN_LIMITS, PAID_PLAN_LIMITS } from '@garmentpulse/shared';
import type { Language, Plan, PlanPayment } from '@garmentpulse/shared';
import { useAuth } from '../../../auth/AuthContext';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Dialog } from '../../../components/Dialog';
import { UpgradeDialog } from '../../../components/UpgradeDialog';
import { api, backendIsReal } from '../../../lib/backend';
import { listFakePlanPayments } from '../../../data/fakePlanStore';
import { errorSentence } from '../../../language/errorText';
import { useLanguage } from '../../../language/LanguageContext';
import { formatDateTime } from '../../../language/format';
import { lastMonths, planText, upToPeople } from '../../../language/planText';
import type { PlanWord } from '../../../language/planText';

/** One line of a plan: what it is about, and what the plan gives. */
const ROWS: { label: PlanWord; free: PlanWord; paid: PlanWord }[] = [
  { label: 'price', free: 'freePrice', paid: 'paidPrice' },
  { label: 'reports', free: 'yes', paid: 'yes' },
  { label: 'costs', free: 'yes', paid: 'yes' },
  { label: 'chatbot', free: 'yes', paid: 'yes' },
  // The two rows below show the free plan's numbers (FREE_PLAN_LIMITS), see the page.
  { label: 'users', free: 'no', paid: 'unlimited' },
  { label: 'history', free: 'no', paid: 'twelveMonths' },
];

const PLANS: Plan[] = ['free', 'paid'];

// The team's contact details for the "Contact us" box.
const CONTACT_EMAILS = [
  'mdsakibuzzaman2005@gmail.com',
  'mithiminhaz9@gmail.com',
  'rubaiyareza00@gmail.com',
];
// A made-up number, only a placeholder. No Bangladeshi mobile number starts with
// 010, so nobody's real phone rings if somebody calls it.
const CONTACT_PHONE = '01048 273916';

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

/** Reads the payments: from the real backend when it is connected, else the fake list. */
async function readPayments(): Promise<PlanPayment[]> {
  return api ? api.listPlanPayments() : listFakePlanPayments();
}

export default function OwnerPlanPage() {
  const { language } = useLanguage();
  const { profile, setFactoryPlan, refreshProfile } = useAuth();
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [payments, setPayments] = useState<PlanPayment[]>([]);
  const [loadProblem, setLoadProblem] = useState<unknown>(null);

  // An older database does not say the plan; every factory starts on free.
  const current: Plan = profile?.factory?.plan ?? 'free';
  // Fake mode only: the real backend cannot take a payment yet.
  const testPaying = !backendIsReal;
  const canUpgrade = testPaying && current === 'free' && profile !== null;

  // Once the page is in the browser: read the plan (real backend) and the payments,
  // which say how long a paid plan lasts.
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        await refreshProfile();
        const list = await readPayments();
        if (!cancelled) setPayments(list);
      } catch (problem) {
        if (!cancelled) setLoadProblem(problem);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [refreshProfile]);

  // After a test payment: read the list again.
  const refreshPayments = () => {
    readPayments().then(setPayments).catch(setLoadProblem);
  };
  const latestPaidUntil = payments.find((p) => p.status === 'paid')?.covers_until ?? null;

  return (
    <>
      <div className="greeting">
        <h1>{planText('title', language)}</h1>
        <p className="greeting-line">{planText('help', language)}</p>
      </div>
      {testPaying ? <p className="plan-test-banner">{planText('testMode', language)}</p> : null}
      <div className="code-cards">
        {PLANS.map((plan) => (
          <Card key={plan} className="card-list code-card">
            <h2>{planText(plan, language)}</h2>
            {plan === current ? (
              <p className="plan-current">{planText('yourPlan', language)}</p>
            ) : null}
            {plan === 'paid' && current === 'paid' && latestPaidUntil ? (
              <p>
                {planText('paidUntilNote', language)} {formatDateTime(latestPaidUntil, language)}
              </p>
            ) : null}
            {plan === 'paid' && canUpgrade ? (
              <Button kind="main" onClick={() => setUpgradeOpen(true)}>
                {planText('upgrade', language)}
              </Button>
            ) : null}
            {plan === 'paid' && current !== 'paid' && !canUpgrade ? (
              <p>{planText('comingSoon', language)}</p>
            ) : null}
            <dl className="plan-list">
              {/* The Free card does not list the chatbot. The chatbot itself still works on it. */}
              {ROWS.filter((row) => !(plan === 'free' && row.label === 'chatbot')).map((row) => (
                <div key={row.label}>
                  <dt>{planText(row.label, language)}</dt>
                  <dd>{cell(row, plan, language)}</dd>
                </div>
              ))}
            </dl>
            {plan === 'paid' ? (
              <div className="plan-contact">
                <Button kind="main" onClick={() => setContactOpen(true)}>
                  {planText('contactUs', language)}
                </Button>
              </div>
            ) : null}
          </Card>
        ))}
      </div>
      {loadProblem ? (
        <p className="field-error" role="alert">
          {errorSentence(loadProblem, language)}
        </p>
      ) : null}

      {contactOpen ? (
        <Dialog label={planText('contactUs', language)} onClose={() => setContactOpen(false)}>
          <h2>{planText('contactUs', language)}</h2>
          <p>{planText('contactHelp', language)}</p>
          <dl className="plan-list">
            <div>
              <dt>{planText('contactEmail', language)}</dt>
              <dd>
                {CONTACT_EMAILS.map((email) => (
                  <a key={email} className="plan-contact-email" href={`mailto:${email}`}>
                    {email}
                  </a>
                ))}
              </dd>
            </div>
            <div>
              <dt>{planText('contactPhone', language)}</dt>
              <dd className="plan-contact-phone">{CONTACT_PHONE}</dd>
            </div>
          </dl>
          <div className="dialog-actions">
            <Button kind="main" onClick={() => setContactOpen(false)}>
              {planText('close', language)}
            </Button>
          </div>
        </Dialog>
      ) : null}

      {upgradeOpen && profile ? (
        <UpgradeDialog
          payer={{ id: profile.id, display_name: profile.display_name }}
          onClose={() => setUpgradeOpen(false)}
          onPaid={() => setFactoryPlan('paid', PAID_PLAN_LIMITS)}
          onTried={refreshPayments}
        />
      ) : null}
    </>
  );
}
