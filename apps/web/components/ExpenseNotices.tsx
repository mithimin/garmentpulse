'use client';

// apps/web/components/ExpenseNotices.tsx
//
// Puts repair-cost news into the bell (data/NotificationsData.tsx), with no pop-up:
//   - the OWNER gets a notice when a cost starts waiting for their approval;
//   - the MANAGER gets a notice when a cost is approved and waits to be recorded.
// It watches the shared list of repair costs (data/ExpensesData.tsx). The first list
// the page loads is only remembered, so old items do not flood the bell on each visit.
// Owned by Mithi.

import { useEffect, useRef } from 'react';
import type { Expense } from '@garmentpulse/shared';
import { canDecideExpense, canRecordExpense } from '@garmentpulse/shared';
import { useNotifications } from '../data/NotificationsData';
import { formatTaka } from '../language/format';
import { useLanguage } from '../language/LanguageContext';
import { screenText } from '../language/screenText';

export function ExpenseNotices({
  role,
  expenses,
}: {
  role: 'manager' | 'owner';
  expenses: Expense[] | null;
}) {
  const { language } = useLanguage();
  const { add } = useNotifications();
  // Ids of the costs that were in the "needs you" state last time. null until the first list.
  const knownRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!expenses) return;
    const needsYou = expenses.filter(role === 'owner' ? canDecideExpense : canRecordExpense);
    const previous = knownRef.current;
    knownRef.current = new Set(needsYou.map((e) => e.id));
    if (!previous) return; // the first load: remember only

    const label =
      role === 'owner'
        ? screenText('noticeCostWaitingOwner', language)
        : screenText('noticeCostToRecord', language);
    for (const expense of needsYou) {
      if (previous.has(expense.id)) continue;
      add(`${label}: ${expense.report.machine.name} · ${formatTaka(expense.amount, language)}`);
    }
  }, [expenses, role, language, add]);

  return null;
}
