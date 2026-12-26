// apps/web/app/owner/_dashboard/cost-rows.ts
//
// The sums behind the owner's Dashboard: turns costs into table rows for one month
// or year, and adds them up. Nothing here draws anything on the screen.

import type { Expense, Language } from '@garmentpulse/shared';
import { localizeDigits } from '../../../language/format';
import { DEMO_COSTS } from '../owner-dashboard-demo';
import type { CostKind, CostSource } from '../owner-dashboard-demo';

export type View = 'month' | 'year';

/** One row of the materials table, whether it came from the backend or the demo. */
export type Row = {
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

export type MachineCost = { name: string; amount: number; fixes: number };

/** The money as a number with commas, in the right digits. */
export function money(amount: number, language: Language): string {
  return localizeDigits(amount.toLocaleString('en-US', { maximumFractionDigits: 2 }), language);
}

/** Whether a row falls in the chosen period: one month, or the whole year. */
export function inPeriod(date: Date, period: Date, view: View): boolean {
  if (view === 'year') return date.getFullYear() === period.getFullYear();
  return date.getFullYear() === period.getFullYear() && date.getMonth() === period.getMonth();
}

/** Turns a YYYY-MM-DD demo date into a Date at noon, so the day never shifts. */
function demoDate(text: string): Date {
  const [y, m, d] = text.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

/**
 * One list of rows for the period, newest first. Only approved costs count as
 * money used. `real` says whether the real backend is connected; if not, the demo
 * costs are used.
 */
export function periodRows(real: boolean, expenses: Expense[], period: Date, view: View): Row[] {
  const rows: Row[] = real
    ? expenses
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
  return rows.sort((a, b) => b.date.getTime() - a.date.getTime());
}

/** Cost by machine: sum and count for each machine, biggest first. */
export function costByMachine(rows: Row[]): MachineCost[] {
  const byMachine = new Map<string, MachineCost>();
  for (const r of rows) {
    const entry = byMachine.get(r.machineKey) ?? { name: r.machine, amount: 0, fixes: 0 };
    entry.amount += r.amount;
    entry.fixes += 1;
    byMachine.set(r.machineKey, entry);
  }
  return [...byMachine.values()].sort((a, b) => b.amount - a.amount);
}
