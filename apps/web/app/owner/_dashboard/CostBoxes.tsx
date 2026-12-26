// apps/web/app/owner/_dashboard/CostBoxes.tsx
//
// The three cost boxes: Total expense, Waiting for your decision, Rejected costs.

import type { Expense } from '@garmentpulse/shared';
import { localizeDigits } from '../../../language/format';
import { useLanguage } from '../../../language/LanguageContext';
import { inPeriod, money } from './cost-rows';
import type { Row, View } from './cost-rows';
import { TEXT } from './text';

export function CostBoxes({
  monthRows,
  total,
  machineCount,
  allExpenses,
  period,
  view,
}: {
  monthRows: Row[];
  total: number;
  machineCount: number;
  /** Only the real backend has these; the fake data gives an empty list. */
  allExpenses: Expense[];
  period: Date;
  view: View;
}) {
  const { language } = useLanguage();
  const t = TEXT[language];

  // Costs waiting for the owner now (all time, not only this month), and costs rejected in the period.
  const waitingRows = allExpenses.filter((e: Expense) => e.status === 'waiting');
  const waitingTotal = waitingRows.reduce((sum: number, e: Expense) => sum + e.amount, 0);
  const rejectedCount = allExpenses.filter(
    (e: Expense) => e.status === 'rejected' && inPeriod(new Date(e.created_at), period, view),
  ).length;

  return (
    <div className="owner-cost-row">
      <div className="owner-cost-box">
        <div className="owner-cost-label">{t.totalExpense}</div>
        <div className="owner-cost-number">BDT {money(total, language)}</div>
        <div className="owner-cost-note">
          {monthRows.length === 0
            ? t.noPurchases
            : localizeDigits(t.purchases(monthRows.length, machineCount), language)}
        </div>
      </div>
      <div className="owner-cost-box">
        <div className="owner-cost-label">{t.waitingOwner}</div>
        <div className="owner-cost-number">BDT {money(waitingTotal, language)}</div>
        <div className="owner-cost-note">
          {localizeDigits(t.waitingCount(waitingRows.length), language)}
        </div>
      </div>
      <div className="owner-cost-box">
        <div className="owner-cost-label">{t.rejectedCosts}</div>
        <div className="owner-cost-number">{localizeDigits(String(rejectedCount), language)}</div>
        <div className="owner-cost-note">
          {localizeDigits(t.rejectedCount(rejectedCount), language)}
        </div>
      </div>
    </div>
  );
}
