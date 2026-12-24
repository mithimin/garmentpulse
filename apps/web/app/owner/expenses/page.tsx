'use client';

// apps/web/app/owner/expenses/page.tsx
//
// The owner's "Repair costs" page (FR-05, card GP-49; docs/api-contract.md 4.8).
// At the top the limit for each part. Beside it the limits that are set, and every
// cost with its part's limit. Below them every repair cost. The owner approves the
// waiting ones, or asks about them. The costs come from
// app/owner/layout.tsx (data/ExpensesData.tsx) and update live. Owned by Mithi.

import { CostLimitTable } from '../../../components/CostLimitTable';
import { DataGate } from '../../../components/DataGate';
import { EveryCostTable } from '../../../components/EveryCostTable';
import { PartLimitsCard } from '../../../components/PartLimitsCard';
import { OwnerCostList } from '../../../components/OwnerCostList';
import { useSharedExpenses } from '../../../data/ExpensesData';
import { usePartTypes } from '../../../data/useExpenseData';
import './owner-costs.css';
import { useLanguage } from '../../../language/LanguageContext';
import { screenText } from '../../../language/screenText';

export default function OwnerExpensesPage() {
  const { language } = useLanguage();
  const expenses = useSharedExpenses();
  // One list for both boxes, so a saved limit shows in the table at once.
  const parts = usePartTypes();

  return (
    <>
      <div className="greeting">
        <h1>{screenText('menuExpenses', language)}</h1>
        <p className="greeting-line">{screenText('expensesSubOwner', language)}</p>
      </div>
      <div className="expense-page owner-costs-page">
        <div className="owner-limits-row">
          <PartLimitsCard parts={parts} />
          <DataGate state={parts}>
            {(partList) => (
              <div className="owner-limits-side">
                <CostLimitTable parts={partList} />
                <DataGate state={expenses}>
                  {(rows) => <EveryCostTable expenses={rows} parts={partList} />}
                </DataGate>
              </div>
            )}
          </DataGate>
        </div>
        <DataGate state={expenses}>
          {(rows) => <OwnerCostList role="owner" expenses={rows} onChanged={expenses.reload} />}
        </DataGate>
      </div>
    </>
  );
}
