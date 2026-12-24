'use client';

// apps/web/components/OwnerCostAlerts.tsx
//
// Tells the OWNER when a repair cost starts waiting for their approval, or the
// manager answers a question about it (FR-05, card GP-62). It watches the shared list of repair costs that the owner layout
// already keeps live (data/ExpensesData.tsx):
//   - a pop-up in the corner, which opens the Repair costs page when tapped;
//   - a browser notification, if the owner has turned browser alerts on (the
//     browser asks for permission only after a click on the button).
// The first list the page loads is only remembered, not announced, so costs that
// were already waiting do not pop up every time the page opens.
// Owned by Mithi.

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { Expense } from '@garmentpulse/shared';
import { needsOwnerOnExpense } from '@garmentpulse/shared';
import { formatTaka } from '../language/format';
import { useLanguage } from '../language/LanguageContext';
import { screenText } from '../language/screenText';

type Alert = { id: number; title: string; text: string; amount: string };

const SHOW_SECONDS = 8;
const OPEN_PAGE = '/owner/expenses';

export function OwnerCostAlerts({ expenses }: { expenses: Expense[] | null }) {
  const { language } = useLanguage();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  // Ids of the costs that were waiting last time. null until the first list arrives.
  const knownRef = useRef<Set<string> | null>(null);
  const nextIdRef = useRef(0);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(
    'unsupported',
  );

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPermission(Notification.permission);
    }
  }, []);

  useEffect(() => {
    if (!expenses) return;
    const waiting = expenses.filter(needsOwnerOnExpense);
    const keyOf = (expense: Expense) => `${expense.id}:${expense.last_message_from}`;
    const previous = knownRef.current;
    knownRef.current = new Set(waiting.map(keyOf));
    if (!previous) return; // the first load: remember only, announce nothing

    const fresh = waiting.filter((expense) => !previous.has(keyOf(expense)));
    if (fresh.length === 0) return;

    const newAlerts: Alert[] = fresh.map((expense) => {
      nextIdRef.current += 1;
      return {
        id: nextIdRef.current,
        title: screenText(
          expense.last_message_from === 'manager' ? 'noticeCostAnswered' : 'ownerAlertTitle',
          language,
        ),
        text: `${expense.report.machine.name}: ${expense.reason}`,
        amount: formatTaka(expense.amount, language),
      };
    });
    setAlerts((list) => [...list, ...newAlerts]);

    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        for (const alert of newAlerts) {
          new Notification(alert.title, {
            body: `${alert.text} (${alert.amount})`,
          });
        }
      }
    }
  }, [expenses, language]);

  // Each pop-up leaves by itself after a few seconds.
  useEffect(() => {
    if (alerts.length === 0) return;
    const timer = setTimeout(() => setAlerts((list) => list.slice(1)), SHOW_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [alerts]);

  async function turnOnBrowserAlerts() {
    if (!('Notification' in window)) return;
    const answer = await Notification.requestPermission();
    setPermission(answer);
  }

  const showEnable = permission === 'default';

  if (alerts.length === 0 && !showEnable) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        top: 16,
        right: 16,
        zIndex: 50,
        display: 'grid',
        gap: 8,
        maxWidth: 320,
      }}
    >
      {alerts.map((alert) => (
        <div
          key={alert.id}
          style={{
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderLeft: '4px solid #d97706',
            borderRadius: 8,
            padding: '10px 12px',
            boxShadow: '0 4px 12px rgba(15, 23, 42, 0.15)',
            display: 'flex',
            gap: 10,
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Link href={OPEN_PAGE} style={{ color: 'inherit', textDecoration: 'none' }}>
            <strong>{alert.title}</strong>
            <br />
            {alert.text} ({alert.amount})
          </Link>
          <button
            type="button"
            aria-label={screenText('alertClose', language)}
            onClick={() => setAlerts((list) => list.filter((item) => item.id !== alert.id))}
            style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: 18 }}
          >
            ×
          </button>
        </div>
      ))}
      {showEnable && (
        <button
          type="button"
          onClick={() => void turnOnBrowserAlerts()}
          style={{
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: 8,
            padding: '8px 12px',
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          {screenText('ownerAlertEnable', language)}
        </button>
      )}
    </div>
  );
}
