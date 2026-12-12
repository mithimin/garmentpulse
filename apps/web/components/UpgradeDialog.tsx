'use client';

// apps/web/components/UpgradeDialog.tsx
//
// The pop-up that takes the owner from the free plan to the paid plan, in TEST
// mode only (fake data, see data/fakePlanStore.ts). It has four steps:
//   1. ask:      the price and what the paid plan gives, with a "Continue" button,
//   2. checkout: a pretend payment page. It asks for NO card details. The owner
//                only picks what the pretend payment should do (goes through or
//                is declined), so nobody types real money or card numbers here,
//   3. paying:   a short wait, like a real payment company would take,
//   4. done:     "Paid" or "declined", and a button to finish or try again.
// When the payment goes through, `onPaid` is called so the Plan page can switch
// the factory to the paid plan. Owned by Mithi.

import { useState } from 'react';
import { PAID_PLAN_TEST_PRICE } from '@garmentpulse/shared';
import type { PlanPayment, Person } from '@garmentpulse/shared';
import { payFakePlan } from '../data/fakePlanStore';
import type { PretendResult } from '../data/fakePlanStore';
import { errorSentence } from '../language/errorText';
import { useLanguage } from '../language/LanguageContext';
import { formatTaka } from '../language/format';
import { planText } from '../language/planText';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { Field, SelectInput } from './Field';

type Step = 'ask' | 'checkout' | 'paying' | 'done';

type UpgradeDialogProps = {
  /** The owner who is paying. */
  payer: Person;
  onClose: () => void;
  /** Called once a test payment went through (the plan must change now). */
  onPaid: (payment: PlanPayment) => void;
  /** Called after every try, paid or declined, so the history list can refresh. */
  onTried: () => void;
};

export function UpgradeDialog({ payer, onClose, onPaid, onTried }: UpgradeDialogProps) {
  const { language } = useLanguage();
  const [step, setStep] = useState<Step>('ask');
  const [pretend, setPretend] = useState<PretendResult>('success');
  const [result, setResult] = useState<PlanPayment | null>(null);
  const [problem, setProblem] = useState<unknown>(null);

  const price = formatTaka(PAID_PLAN_TEST_PRICE.amount, language);

  async function pay() {
    setStep('paying');
    setProblem(null);
    try {
      const payment = await payFakePlan(pretend, payer);
      setResult(payment);
      if (payment.status === 'paid') onPaid(payment);
      onTried();
      setStep('done');
    } catch (error) {
      setProblem(error);
      setStep('checkout');
    }
  }

  return (
    <Dialog label={planText('upgradeTitle', language)} onClose={onClose}>
      {step === 'ask' ? (
        <>
          <h2>{planText('upgradeTitle', language)}</h2>
          <p className="plan-price">{price}</p>
          <p>{planText('upgradeAsk', language).replace('{amount}', price)}</p>
          <p className="dialog-note">{planText('testMode', language)}</p>
          <div className="dialog-actions">
            <Button onClick={onClose}>{planText('cancel', language)}</Button>
            <Button kind="main" onClick={() => setStep('checkout')}>
              {planText('continueToPay', language)}
            </Button>
          </div>
        </>
      ) : null}

      {step === 'checkout' ? (
        <>
          <h2>{planText('checkoutTitle', language)}</h2>
          <p className="dialog-note">{planText('checkoutHelp', language)}</p>
          <Field label={planText('pretendResult', language)}>
            {(id) => (
              <SelectInput
                id={id}
                value={pretend}
                onChange={(event) => setPretend(event.target.value as PretendResult)}
              >
                <option value="success">{planText('resultSuccess', language)}</option>
                <option value="declined">{planText('resultDeclined', language)}</option>
              </SelectInput>
            )}
          </Field>
          {problem ? (
            <p className="field-error" role="alert">
              {errorSentence(problem, language)}
            </p>
          ) : null}
          <div className="dialog-actions">
            <Button onClick={() => setStep('ask')}>{planText('back', language)}</Button>
            <Button kind="main" onClick={() => void pay()}>
              {planText('payNow', language).replace('{amount}', price)}
            </Button>
          </div>
        </>
      ) : null}

      {step === 'paying' ? (
        <>
          <h2>{planText('paying', language)}</h2>
          <p className="dialog-note">{planText('checkoutHelp', language)}</p>
        </>
      ) : null}

      {step === 'done' && result ? (
        <>
          <h2>
            {result.status === 'paid'
              ? planText('paidDone', language)
              : planText('declinedDone', language)}
          </h2>
          <div className="dialog-actions">
            {result.status === 'failed' ? (
              <Button onClick={() => setStep('checkout')}>{planText('tryAgain', language)}</Button>
            ) : null}
            <Button kind="main" onClick={onClose}>
              {planText('finish', language)}
            </Button>
          </div>
        </>
      ) : null}
    </Dialog>
  );
}
