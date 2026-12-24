'use client';

// apps/web/components/CostLimitTable.tsx
//
// The table beside the owner's part limit box: every repair cost, newest first, with
// its part, its amount and that part's limit NOW. The page gives it the same part list
// as the limit box, so a newly saved limit shows here at once. A cost keeps the status
// it got when it was sent, so nothing here decides anything.

import type { Expense, PartType } from '@garmentpulse/shared';
import { useLanguage } from '../language/LanguageContext';
import { formatTaka } from '../language/format';
import { machineName } from '../language/localNames';
import { screenText } from '../language/screenText';
import { Card } from './Card';
import { DataTable } from './DataTable';
import { EmptyMessage } from './StateMessage';

type CostLimitTableProps = {
  expenses: readonly Expense[];
  parts: readonly PartType[];
};

export function CostLimitTable({ expenses, parts }: CostLimitTableProps) {
  const { language } = useLanguage();
  const rows = [...expenses].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <Card className="card-list cost-limit-card">
      <h2>{screenText('costLimitTitle', language)}</h2>
      <p className="limit-help">{screenText('costLimitHelp', language)}</p>
      {rows.length === 0 ? (
        <EmptyMessage text={screenText('noExpenses', language)} />
      ) : (
        <div className="cost-limit-scroll">
          <DataTable>
            <thead>
              <tr>
                <th>{screenText('costLimitPart', language)}</th>
                <th>{screenText('costLimitAmount', language)}</th>
                <th>{screenText('costLimitLimit', language)}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((expense) => {
                const limit = parts.find((p) => p.id === expense.part_type?.id)?.limit;
                return (
                  <tr key={expense.id}>
                    <td>
                      <strong>{expense.part_type?.name ?? '—'}</strong>
                      <span className="cell-sub">
                        {machineName(expense.report.machine, language)}
                      </span>
                    </td>
                    <td>{formatTaka(expense.amount, language)}</td>
                    <td>
                      {limit
                        ? formatTaka(limit.amount, language)
                        : expense.part_type
                          ? screenText('costLimitNone', language)
                          : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
        </div>
      )}
    </Card>
  );
}
