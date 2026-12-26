'use client';

// apps/web/app/owner/page.tsx
//
// The owner's Dashboard page (docs/mvp.md 2.5). It is READ-ONLY and shows, like the design picture:
//   - a greeting ("Have a good day, Mr. Rahman") with today's date and a short line,
//   - a month picker,
//   - three count boxes: Waiting, In progress, Resolved,
//   - three cost boxes: Total expense, Waiting for your decision, Rejected costs,
//   - a "Materials and parts used" table with All / Outside / In stock filters and a Download button,
//   - a "Cost by machine" panel with a bar for each machine and the total.
// The side menu comes from app/owner/layout.tsx. The list of reports is on
// app/owner/reports/page.tsx. With the real backend the costs come from it; with the
// fake data the costs come from owner-dashboard-demo.ts (the picture's numbers).
// Each part of the page has its own file in ./_dashboard; this file only puts them
// together. Owned by Mithi.

import { useAuth } from '../../auth/AuthContext';
import { useExpenses } from '../../data/useExpenseData';
import { useOwnerSummary, useReports } from '../../data/useDashboardData';
import { api } from '../../lib/backend';
import { formatToday } from '../../language/greeting';
import { useLanguage } from '../../language/LanguageContext';
import { screenText } from '../../language/screenText';
import { personName } from '../../language/localNames';
import { CostBoxes } from './_dashboard/CostBoxes';
import { costByMachine, periodRows } from './_dashboard/cost-rows';
import { fill } from './_dashboard/fill';
import { MachinePanel } from './_dashboard/MachinePanel';
import { MaterialsPanel } from './_dashboard/MaterialsPanel';
import { PeriodPicker } from './_dashboard/PeriodPicker';
import { StatusBoxes } from './_dashboard/StatusBoxes';
import { useCostPeriod } from './_dashboard/useCostPeriod';
import './owner-dashboard.css';

export default function OwnerPage() {
  const { profile } = useAuth();
  const { language } = useLanguage();
  const summary = useOwnerSummary();
  const reports = useReports();
  const expenses = useExpenses();
  const now = new Date();
  const picker = useCostPeriod(Boolean(api), now, language);
  const { view, period, periodLabel } = picker;

  const monthRows = periodRows(Boolean(api), expenses.data ?? [], period, view);
  const total = monthRows.reduce((sum, r) => sum + r.amount, 0);
  const machines = costByMachine(monthRows);
  const allExpenses = api ? (expenses.data ?? []) : [];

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
            ? ` · ${fill(
                screenText('ownerLine', language),
                { waiting: summary.data.waiting, progress: summary.data.in_progress },
                language,
              )}`
            : ''}
        </p>
      </div>

      <PeriodPicker picker={picker} />
      <StatusBoxes summary={summary} reports={reports} now={now} />
      <CostBoxes
        monthRows={monthRows}
        total={total}
        machineCount={machines.length}
        allExpenses={allExpenses}
        period={period}
        view={view}
      />

      <div className="owner-panels">
        <MaterialsPanel monthRows={monthRows} total={total} view={view} periodLabel={periodLabel} />
        <MachinePanel machines={machines} total={total} />
      </div>
    </>
  );
}
