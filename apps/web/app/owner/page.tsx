'use client';

// apps/web/app/owner/page.tsx
//
// The owner's Dashboard page (docs/mvp.md 2.5). It is READ-ONLY and shows:
//   - a greeting ("Have a good day, Mr. Rahman") with today's date and a short line,
//   - a READ-ONLY badge and a month picker,
//   - three count boxes: Waiting, In progress, Resolved,
//   - a Total expense box for the chosen month (approved repair costs),
//   - a "Materials and parts used" table of those approved costs,
//   - a "Cost by machine" panel with a bar for each machine and the total.
// The side menu comes from app/owner/layout.tsx. The list of reports is on
// app/owner/reports/page.tsx. Data comes from the real backend when connected
// (lib/backend.ts), otherwise from the fake data, and updates live.
// Owned by Mithi.

import { useState } from 'react';
import { isInQueue, STATUS_LABELS } from '@garmentpulse/shared';
import type { Expense, Language } from '@garmentpulse/shared';
import { useAuth } from '../../auth/AuthContext';
import { CountBox } from '../../components/CountBox';
import { DataGate } from '../../components/DataGate';
import { averageFixMs, formatDuration, resolvedToday, startedInLastHour } from '../../data/stats';
import { useExpenses } from '../../data/useExpenseData';
import { useOwnerSummary, useReports } from '../../data/useDashboardData';
import { formatToday } from '../../language/greeting';
import { useLanguage } from '../../language/LanguageContext';
import { localizeDigits } from '../../language/format';
import { screenText } from '../../language/screenText';
import { personName } from '../../language/localNames';
import './owner-dashboard.css';

// Words for this page only. They are in both languages, as the rules ask.
const TEXT = {
  en: {
    readOnly: 'Read-only',
    totalExpense: 'Total expense',
    purchases: (n: number, m: number) => `${n} purchases in ${m} machines`,
    noPurchases: 'No approved costs this month',
    materials: 'Materials and parts used',
    date: 'Date',
    machine: 'Machine',
    part: 'Material / part',
    cost: 'Cost (BDT)',
    total: 'Total for the month',
    costByMachine: 'Cost by machine',
    fixes: (n: number) => (n === 1 ? '1 fix' : `${n} fixes`),
    machinesTotal: (amount: string, m: number) => `Total BDT ${amount} across ${m} machines`,
    prev: 'Previous month',
    next: 'Next month',
    none: 'No costs to show',
    unknownPart: 'Part not listed',
  },
  bn: {
    readOnly: 'শুধু দেখার জন্য',
    totalExpense: 'মোট খরচ',
    purchases: (n: number, m: number) => `${n}টি কেনা, ${m}টি মেশিনে`,
    noPurchases: 'এই মাসে কোনো অনুমোদিত খরচ নেই',
    materials: 'ব্যবহৃত উপাদান ও যন্ত্রাংশ',
    date: 'তারিখ',
    machine: 'মেশিন',
    part: 'উপাদান / যন্ত্রাংশ',
    cost: 'খরচ (টাকা)',
    total: 'মাসের মোট',
    costByMachine: 'মেশিন অনুযায়ী খরচ',
    fixes: (n: number) => `${n}টি মেরামত`,
    machinesTotal: (amount: string, m: number) => `মোট ${amount} টাকা, ${m}টি মেশিনে`,
    prev: 'আগের মাস',
    next: 'পরের মাস',
    none: 'দেখানোর মতো খরচ নেই',
    unknownPart: 'যন্ত্রাংশের নাম নেই',
  },
};

/** The money as a number with commas, in the right digits. */
function money(amount: number, language: Language): string {
  return localizeDigits(amount.toLocaleString('en-US', { maximumFractionDigits: 2 }), language);
}

/** Whether a cost was sent in the given month. */
function inMonth(expense: Expense, month: Date): boolean {
  const sent = new Date(expense.created_at);
  return sent.getFullYear() === month.getFullYear() && sent.getMonth() === month.getMonth();
}

export default function OwnerPage() {
  const { profile } = useAuth();
  const { language } = useLanguage();
  const summary = useOwnerSummary();
  const reports = useReports();
  const expenses = useExpenses();
  const t = TEXT[language];

  // The month shown in the picker. 0 = this month, -1 = last month, and so on.
  const [monthOffset, setMonthOffset] = useState(0);

  const now = new Date();
  const list = reports.data ?? [];
  const resolvedList = resolvedToday(list, now);
  const averageFix = averageFixMs(resolvedList);
  const queueCount = list.filter(isInQueue).length;

  const shownMonth = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const monthLabel = shownMonth.toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-US', {
    month: 'long',
    year: 'numeric',
  });

  // Only approved costs count as money used. Waiting and rejected costs are left out.
  const approved = (expenses.data ?? [])
    .filter((e) => e.status === 'approved' && inMonth(e, shownMonth))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const totalExpense = approved.reduce((sum, e) => sum + e.amount, 0);

  // Cost by machine: sum and count of costs for each machine, biggest first.
  const byMachine = new Map<string, { name: string; amount: number; fixes: number }>();
  for (const e of approved) {
    const entry = byMachine.get(e.report.machine.id) ?? {
      name: e.report.machine.name,
      amount: 0,
      fixes: 0,
    };
    entry.amount += e.amount;
    entry.fixes += 1;
    byMachine.set(e.report.machine.id, entry);
  }
  const machines = [...byMachine.values()].sort((a, b) => b.amount - a.amount);
  const biggest = machines.length > 0 ? machines[0].amount : 0;
  const machineCount = machines.length;
  const purchaseCount = approved.length;

  /** Puts numbers into a sentence like "{n} waiting", in the right digits. */
  const fill = (text: string, values: Record<string, string | number>) =>
    Object.entries(values).reduce(
      (result, [key, value]) => result.replace(`{${key}}`, localizeDigits(String(value), language)),
      text,
    );

  // "Mr. Rahman" is a title and a name, so the owner is greeted by the full name.
  const name = profile ? personName(profile, language) : '';

  return (
    <>
      <div className="greeting">
        <h1>
          <span className="greeting-hello">{screenText('greetDay', language)}</span>{' '}
          <span className="greeting-name">{name}</span>
        </h1>
        <p className="greeting-line">
          {formatToday(now, language)}
          {summary.data
            ? ` · ${fill(screenText('ownerLine', language), {
                waiting: summary.data.waiting,
                progress: summary.data.in_progress,
              })}`
            : ''}
        </p>
      </div>

      <div className="owner-top-row">
        <span className="owner-badge">{t.readOnly}</span>
        <div className="owner-month">
          <button
            type="button"
            className="owner-month-button"
            aria-label={t.prev}
            onClick={() => setMonthOffset((m) => m - 1)}
          >
            ‹
          </button>
          <span className="owner-month-label">{localizeDigits(monthLabel, language)}</span>
          <button
            type="button"
            className="owner-month-button"
            aria-label={t.next}
            disabled={monthOffset >= 0}
            onClick={() => setMonthOffset((m) => Math.min(0, m + 1))}
          >
            ›
          </button>
        </div>
      </div>

      <DataGate state={summary}>
        {(counts) => (
          <div className="count-grid count-grid-three">
            <CountBox
              label={STATUS_LABELS.waiting[language]}
              count={counts.waiting}
              tone="waiting"
              tag={
                queueCount === 0
                  ? screenText('tagNobodyWaiting', language)
                  : fill(screenText('tagNeedTechnician', language), { n: queueCount })
              }
            />
            <CountBox
              label={STATUS_LABELS.in_progress[language]}
              count={counts.in_progress}
              tone="progress"
              tag={fill(screenText('tagStartedHour', language), {
                n: startedInLastHour(list, now),
              })}
            />
            <CountBox
              label={STATUS_LABELS.resolved[language]}
              count={counts.resolved}
              tone="resolved"
              tag={
                averageFix === null
                  ? screenText('tagNoneToday', language)
                  : fill(screenText('tagResolvedToday', language), {
                      n: resolvedList.length,
                      t: formatDuration(averageFix, language),
                    })
              }
            />
          </div>
        )}
      </DataGate>

      <div className="owner-cost-row">
        <div className="owner-cost-box">
          <div className="owner-cost-label">{t.totalExpense}</div>
          <div className="owner-cost-number">BDT {money(totalExpense, language)}</div>
          <div className="owner-cost-note">
            {purchaseCount === 0
              ? t.noPurchases
              : localizeDigits(t.purchases(purchaseCount, machineCount), language)}
          </div>
        </div>
      </div>

      <div className="owner-panels">
        <section className="owner-panel" aria-labelledby="owner-materials-title">
          <h2 id="owner-materials-title">{t.materials}</h2>
          {approved.length === 0 ? (
            <p className="owner-empty">{t.none}</p>
          ) : (
            <table className="owner-table">
              <thead>
                <tr>
                  <th scope="col">{t.date}</th>
                  <th scope="col">{t.machine}</th>
                  <th scope="col">{t.part}</th>
                  <th scope="col" className="num">
                    {t.cost}
                  </th>
                </tr>
              </thead>
              <tbody>
                {approved.map((e) => (
                  <tr key={e.id}>
                    <td>
                      {localizeDigits(
                        new Date(e.created_at).toLocaleDateString(
                          language === 'bn' ? 'bn-BD' : 'en-GB',
                          { day: 'numeric', month: 'short' },
                        ),
                        language,
                      )}
                    </td>
                    <td>{e.report.machine.name}</td>
                    <td>
                      {e.part_type ? e.part_type.name : t.unknownPart}
                      <span className="owner-part-kind">{e.reason}</span>
                    </td>
                    <td className="num">{money(e.amount, language)}</td>
                  </tr>
                ))}
                <tr className="owner-table-total">
                  <td colSpan={3}>{t.total}</td>
                  <td className="num">{money(totalExpense, language)}</td>
                </tr>
              </tbody>
            </table>
          )}
        </section>

        <section className="owner-panel" aria-labelledby="owner-machines-title">
          <h2 id="owner-machines-title">{t.costByMachine}</h2>
          {machines.length === 0 ? (
            <p className="owner-empty">{t.none}</p>
          ) : (
            <>
              {machines.map((m) => (
                <div className="owner-machine-row" key={m.name}>
                  <div className="owner-machine-head">
                    <span>
                      {m.name}
                      <span className="owner-machine-sub"> · {t.fixes(m.fixes)}</span>
                    </span>
                    <span>{money(m.amount, language)}</span>
                  </div>
                  <div className="owner-bar" aria-hidden="true">
                    <div
                      className="owner-bar-fill"
                      style={{ width: `${biggest > 0 ? (m.amount / biggest) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ))}
              <div className="owner-machine-total">
                {t.machinesTotal(money(totalExpense, language), machineCount)}
              </div>
            </>
          )}
        </section>
      </div>
    </>
  );
}
