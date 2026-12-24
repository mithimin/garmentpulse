'use client';

// apps/web/components/ExpenseNotices.tsx
//
// Puts repair-cost news into the bell (data/NotificationsData.tsx), with no pop-up:
//   - the OWNER gets a notice when a cost starts waiting for their approval, or the
//     manager answers a question about it;
//   - the MANAGER gets a notice when the owner asks about a cost, or a cost is
//     approved and waits to be recorded.
// It watches the shared list of repair costs (data/ExpensesData.tsx). The first list
// the page loads is only remembered, so old items do not flood the bell on each visit.
// Owned by Mithi.

import { useEffect, useRef } from 'react';
import type { Expense } from '@garmentpulse/shared';
import { canRecordExpense, needsManagerAnswer, needsOwnerOnExpense } from '@garmentpulse/shared';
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
    const needsYou = expenses.filter((e) =>
      role === 'owner' ? needsOwnerOnExpense(e) : canRecordExpense(e) || needsManagerAnswer(e),
    );
    // Who wrote last is part of the key, so every new round of the talk is news.
    const keyOf = (e: Expense) => `${e.id}:${e.last_message_from}:${e.status}`;
    const previous = knownRef.current;
    knownRef.current = new Set(needsYou.map(keyOf));
    if (!previous) return; // the first load: remember only

    for (const expense of needsYou) {
      if (previous.has(keyOf(expense))) continue;
      const label =
        role === 'owner'
          ? expense.last_message_from === 'manager'
            ? 'noticeCostAnswered'
            : 'noticeCostWaitingOwner'
          : needsManagerAnswer(expense)
            ? 'noticeCostQuestion'
            : 'noticeCostToRecord';
      add(
        `${screenText(label, language)}: ${expense.report.machine.name} · ${formatTaka(expense.amount, language)}`,
      );
    }
  }, [expenses, role, language, add]);

  return null;
}
