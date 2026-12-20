'use client';

// apps/web/app/owner/page.tsx
//
// The owner's Dashboard page (docs/mvp.md 2.5). It is READ-ONLY and shows, like the design picture:
//   - a greeting ("Have a good day, Mr. Rahman") with today's date and a short line,
//   - a month picker,
//   - three count boxes: Waiting, In progress, Resolved,
//   - four cost boxes: Total expense, Bought from outside, From stock, Outside instruments,
//   - a "Materials and parts used" table with All / Outside / In stock filters and a Download button,
//   - a "Cost by machine" panel with a bar for each machine and the total.
// The side menu comes from app/owner/layout.tsx. The list of reports is on
// app/owner/reports/page.tsx. With the real backend the costs come from it; with the
// fake data the costs come from owner-dashboard-demo.ts (the picture's numbers).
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
import { api } from '../../lib/backend';
import { formatToday } from '../../language/greeting';
import { useLanguage } from '../../language/LanguageContext';
import { localizeDigits } from '../../language/format';
import { screenText } from '../../language/screenText';
import { personName } from '../../language/localNames';
import { DEMO_COSTS } from './owner-dashboard-demo';
import type { CostKind, CostSource } from './owner-dashboard-demo';
import './owner-dashboard.css';

// Words for this page only. They are in both languages, as the rules ask.
const TEXT = {
  en: {
    totalExpense: 'Total expense',
    purchases: (n: number, m: number) => `${n} purchases in ${m} machines`,
    noPurchases: 'No approved costs this month',
    boughtOutside: 'Bought from outside',
    fromStock: 'From stock',
    outsideInstruments: 'Outside instruments',
    sourceNotRecorded: 'Not recorded yet',
    waitingOwner: 'Waiting for your decision',
    waitingCount: (n: number) => (n === 1 ? '1 cost to decide' : `${n} costs to decide`),
    rejectedCosts: 'Rejected costs',
    rejectedCount: (n: number) => (n === 1 ? '1 cost rejected' : `${n} costs rejected`),
    share: (p: number) => `${p}% of total`,
    purchaseCount: (n: number) => (n === 1 ? '1 purchase' : `${n} purchases`),
    hiredTool: (n: number) => (n === 1 ? '1 hired tool' : `${n} hired tools`),
    materials: 'Materials and parts used',
    all: 'All',
    outside: 'Outside',
    inStock: 'In stock',
    date: 'Date',
    machine: 'Machine',
    part: 'Material / part',
    source: 'Source',
    receipt: 'Receipt',
    cost: 'Cost (BDT)',
    total: 'Total for the month',
    totalYear: 'Total for the year',
    monthView: 'Month',
    yearView: 'Year',
    download: 'Download',
    footnote: 'Times in Bangladesh time (BST).',
    costByMachine: 'Cost by machine',
    fixes: (n: number) => (n === 1 ? '1 fix' : `${n} fixes`),
    machinesTotal: (amount: string, m: number) => `Total BDT ${amount} across ${m} machines`,
    prev: 'Previous month',
    next: 'Next month',
    prevYear: 'Previous year',
    nextYear: 'Next year',
    none: 'No costs to show',
    unknownPart: 'Part not listed',
    kind: { part: 'Part', material: 'Material', instrument: 'Instrument' },
    sourceLabel: { outside: 'Outside', stock: 'In stock' },
  },
  bn: {
    totalExpense: 'মোট খরচ',
    purchases: (n: number, m: number) => `${n}টি কেনা, ${m}টি মেশিনে`,
    noPurchases: 'এই মাসে কোনো অনুমোদিত খরচ নেই',
    boughtOutside: 'বাইরে থেকে কেনা',
    fromStock: 'স্টক থেকে',
    outsideInstruments: 'বাইরের যন্ত্রপাতি',
    sourceNotRecorded: 'এখনো লেখা হয়নি',
    waitingOwner: 'আপনার সিদ্ধান্তের অপেক্ষায়',
    waitingCount: (n: number) => `${n}টি খরচ সিদ্ধান্তের অপেক্ষায়`,
    rejectedCosts: 'বাতিল খরচ',
    rejectedCount: (n: number) => `${n}টি খরচ বাতিল`,
    share: (p: number) => `মোটের ${p}%`,
    purchaseCount: (n: number) => `${n}টি কেনা`,
    hiredTool: (n: number) => `${n}টি ভাড়ার যন্ত্র`,
    materials: 'ব্যবহৃত উপাদান ও যন্ত্রাংশ',
    all: 'সব',
    outside: 'বাইরে',
    inStock: 'স্টকে',
    date: 'তারিখ',
    machine: 'মেশিন',
    part: 'উপাদান / যন্ত্রাংশ',
    source: 'উৎস',
    receipt: 'রসিদ',
    cost: 'খরচ (টাকা)',
    total: 'মাসের মোট',
    totalYear: 'বছরের মোট',
    monthView: 'মাস',
    yearView: 'বছর',
    download: 'ডাউনলোড',
    footnote: 'সময় বাংলাদেশ সময় (BST)।',
    costByMachine: 'মেশিন অনুযায়ী খরচ',
    fixes: (n: number) => `${n}টি মেরামত`,
    machinesTotal: (amount: string, m: number) => `মোট ${amount} টাকা, ${m}টি মেশিনে`,
    prev: 'আগের মাস',
    next: 'পরের মাস',
    prevYear: 'আগের বছর',
    nextYear: 'পরের বছর',
    none: 'দেখানোর মতো খরচ নেই',
    unknownPart: 'যন্ত্রাংশের নাম নেই',
    kind: { part: 'যন্ত্রাংশ', material: 'উপাদান', instrument: 'যন্ত্র' },
    sourceLabel: { outside: 'বাইরে', stock: 'স্টকে' },
  },
};

type Filter = 'all' | 'outside' | 'stock';
type View = 'month' | 'year';

/** One row of the materials table, whether it came from the backend or the demo. */
type Row = {
  id: string;
  date: Date;
  machine: string;
  part: string;
  kind: CostKind | null; // null = not recorded (real backend)
  source: CostSource | null; // null = not recorded (real backend)
  receipt: string | null; // null = not recorded (real backend)
  amount: number;
  machineKey: string;
};

/** The money as a number with commas, in the right digits. */
function money(amount: number, language: Language): string {
  return localizeDigits(amount.toLocaleString('en-US', { maximumFractionDigits: 2 }), language);
}

/** Whether a row falls in the chosen period: one month, or the whole year. */
function inPeriod(date: Date, period: Date, view: View): boolean {
  if (view === 'year') return date.getFullYear() === period.getFullYear();
  return date.getFullYear() === period.getFullYear() && date.getMonth() === period.getMonth();
}

/** Turns a YYYY-MM-DD demo date into a Date at noon, so the day never shifts. */
function demoDate(text: string): Date {
  const [y, m, d] = text.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

/** Saves the visible rows as a CSV file the owner can open in a spreadsheet. */
function downloadCsv(rows: Row[], filename: string) {
  const header = ['Date', 'Machine', 'Material / part', 'Source', 'Receipt', 'Cost (BDT)'];
  const lines = rows.map((r) =>
    [
      r.date.toISOString().slice(0, 10),
      r.machine,
      r.part,
      r.source ?? '',
      r.receipt ?? '',
      String(r.amount),
    ]
      .map((cell) => `"${cell.replace(/"/g, '""')}"`)
      .join(','),
  );
  const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function OwnerPage() {
  const { profile } = useAuth();
  const { language } = useLanguage();
  const summary = useOwnerSummary();
  const reports = useReports();
  const expenses = useExpenses();
  const t = TEXT[language];

  // The demo costs are for November 2026, so the picker starts there in fake mode.
  // 0 = this month, -1 = last month, and so on.
  const [monthOffset, setMonthOffset] = useState(api ? 0 : -1);
  // The year view: 0 = this year, -1 = last year, and so on.
  const [yearOffset, setYearOffset] = useState(0);
  const [view, setView] = useState<View>('month');
  const [filter, setFilter] = useState<Filter>('all');

  const now = new Date();
  const list = reports.data ?? [];
  const resolvedList = resolvedToday(list, now);
  const averageFix = averageFixMs(resolvedList);
  const queueCount = list.filter(isInQueue).length;

  // The period the costs are shown for: one month, or one whole year.
  const shownMonth = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const shownYear = new Date(now.getFullYear() + yearOffset, 0, 1);
  const period = view === 'year' ? shownYear : shownMonth;
  const periodLabel =
    view === 'year'
      ? String(shownYear.getFullYear())
      : shownMonth.toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-US', {
          month: 'long',
          year: 'numeric',
        });
  const atLatest = view === 'year' ? yearOffset >= 0 : monthOffset >= 0;

  // Build one list of rows for the period. Only approved costs count as money used.
  const monthRows: Row[] = api
    ? (expenses.data ?? [])
        .filter((e: Expense) => e.status === 'approved')
        .map((e: Expense) => ({
          id: e.id,
          date: new Date(e.created_at),
          machine: e.report.machine.name,
          part: e.part_type ? e.part_type.name : '',
          kind: 'part' as CostKind,
          source: null,
          receipt: null,
          amount: e.amount,
          machineKey: e.report.machine.id,
        }))
        .filter((r) => inPeriod(r.date, period, view))
    : DEMO_COSTS.map((d) => ({
        id: d.id,
        date: demoDate(d.date),
        machine: d.machine,
        part: d.part,
        kind: d.kind,
        source: d.source,
        receipt: d.receipt,
        amount: d.amount,
        machineKey: d.machine,
      })).filter((r) => inPeriod(r.date, period, view));
  monthRows.sort((a, b) => b.date.getTime() - a.date.getTime());

  const total = monthRows.reduce((sum, r) => sum + r.amount, 0);
  const outsideRows = monthRows.filter((r) => r.source === 'outside');
  const stockRows = monthRows.filter((r) => r.source === 'stock');
  const outsideTotal = outsideRows.reduce((sum, r) => sum + r.amount, 0);
  const outsidePercent = total > 0 ? Math.floor((outsideTotal / total) * 100) : 0;

  // Costs waiting for the owner now (all time, not only this month), and costs rejected in the period.
  // Only the real backend has these; the fake data shows zero.
  const allExpenses = api ? (expenses.data ?? []) : [];
  const waitingRows = allExpenses.filter((e: Expense) => e.status === 'waiting');
  const waitingTotal = waitingRows.reduce((sum: number, e: Expense) => sum + e.amount, 0);
  const rejectedCount = allExpenses.filter(
    (e: Expense) => e.status === 'rejected' && inPeriod(new Date(e.created_at), period, view),
  ).length;

  // The table follows the filter pills.
  const tableRows =
    filter === 'all'
      ? monthRows
      : monthRows.filter((r) => r.source === (filter === 'outside' ? 'outside' : 'stock'));

  // Cost by machine: sum and count for each machine, biggest first.
  const byMachine = new Map<string, { name: string; amount: number; fixes: number }>();
  for (const r of monthRows) {
    const entry = byMachine.get(r.machineKey) ?? { name: r.machine, amount: 0, fixes: 0 };
    entry.amount += r.amount;
    entry.fixes += 1;
    byMachine.set(r.machineKey, entry);
  }
  const machines = [...byMachine.values()].sort((a, b) => b.amount - a.amount);
  const biggest = machines.length > 0 ? machines[0].amount : 0;
  const machineCount = machines.length;

  /** Puts numbers into a sentence like "{n} waiting", in the right digits. */
  const fill = (text: string, values: Record<string, string | number>) =>
    Object.entries(values).reduce(
      (result, [key, value]) => result.replace(`{${key}}`, localizeDigits(String(value), language)),
      text,
    );

  // "Mr. Rahman" is a title and a name, so the owner is greeted by the full name.
  const name = profile ? personName(profile, language) : '';

  // Dash for a value the real backend does not have yet.
  const notRecorded = t.sourceNotRecorded;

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
        <div className="owner-view" role="group" aria-label={t.monthView}>
          {(
            [
              ['month', t.monthView],
              ['year', t.yearView],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`owner-filter${view === key ? ' owner-filter-on' : ''}`}
              aria-pressed={view === key}
              onClick={() => setView(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="owner-month">
          <button
            type="button"
            className="owner-month-button"
            aria-label={view === 'year' ? t.prevYear : t.prev}
            onClick={() =>
              view === 'year' ? setYearOffset((y) => y - 1) : setMonthOffset((m) => m - 1)
            }
          >
            ‹
          </button>
          <span className="owner-month-label">{localizeDigits(periodLabel, language)}</span>
          <button
            type="button"
            className="owner-month-button"
            aria-label={view === 'year' ? t.nextYear : t.next}
            disabled={atLatest}
            onClick={() =>
              view === 'year'
                ? setYearOffset((y) => Math.min(0, y + 1))
                : setMonthOffset((m) => Math.min(0, m + 1))
            }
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
          <div className="owner-cost-number">BDT {money(total, language)}</div>
          <div className="owner-cost-note">
            {monthRows.length === 0
              ? t.noPurchases
              : localizeDigits(t.purchases(monthRows.length, machineCount), language)}
          </div>
        </div>
        <div className="owner-cost-box">
          <div className="owner-cost-label">{t.boughtOutside}</div>
          <div className="owner-cost-number">
            {api ? notRecorded : `BDT ${money(outsideTotal, language)}`}
          </div>
          <div className="owner-cost-note">
            {api
              ? ''
              : `${localizeDigits(t.purchaseCount(outsideRows.length), language)} · ${localizeDigits(t.share(outsidePercent), language)}`}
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

      <div className="owner-panels">
        <section className="owner-panel" aria-labelledby="owner-materials-title">
          <div className="owner-panel-head">
            <h2 id="owner-materials-title">{t.materials}</h2>
            <div className="owner-filters" role="group" aria-label={t.materials}>
              {(
                [
                  ['all', t.all, monthRows.length],
                  ['outside', t.outside, outsideRows.length],
                  ['stock', t.inStock, stockRows.length],
                ] as const
              ).map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  className={`owner-filter${filter === key ? ' owner-filter-on' : ''}`}
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                >
                  {label} {localizeDigits(String(count), language)}
                </button>
              ))}
            </div>
          </div>

          {monthRows.length === 0 ? (
            <p className="owner-empty">{t.none}</p>
          ) : (
            <table className="owner-table">
              <thead>
                <tr>
                  <th scope="col">{t.date}</th>
                  <th scope="col">{t.machine}</th>
                  <th scope="col">{t.part}</th>
                  <th scope="col">{t.source}</th>
                  <th scope="col">{t.receipt}</th>
                  <th scope="col" className="num">
                    {t.cost}
                  </th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      {localizeDigits(
                        r.date.toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', {
                          day: 'numeric',
                          month: 'short',
                        }),
                        language,
                      )}
                    </td>
                    <td>{r.machine}</td>
                    <td>
                      {r.part || t.unknownPart}
                      {r.kind ? <span className="owner-part-kind">{t.kind[r.kind]}</span> : null}
                    </td>
                    <td>
                      {r.source ? (
                        <span className={`owner-source owner-source-${r.source}`}>
                          {t.sourceLabel[r.source]}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>{r.receipt ?? '—'}</td>
                    <td className="num">{money(r.amount, language)}</td>
                  </tr>
                ))}
                {filter === 'all' ? (
                  <tr className="owner-table-total">
                    <td colSpan={5}>{view === 'year' ? t.totalYear : t.total}</td>
                    <td className="num">{money(total, language)}</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          )}

          <div className="owner-panel-foot">
            <span className="owner-footnote">{t.footnote}</span>
            <button
              type="button"
              className="owner-download"
              disabled={tableRows.length === 0}
              onClick={() =>
                downloadCsv(tableRows, `materials-${periodLabel.replace(/\s+/g, '-')}.csv`)
              }
            >
              {t.download}
            </button>
          </div>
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
                {t.machinesTotal(money(total, language), machineCount)}
              </div>
            </>
          )}
        </section>
      </div>
    </>
  );
}
