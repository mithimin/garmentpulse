'use client';

// apps/web/components/CostLimitTable.tsx
//
// The box beside the owner's part limit box: every part that has a limit, with its
// name and that limit. The page gives it the same part list as the limit box, so a
// newly saved limit shows here at once.

import type { PartType } from '@garmentpulse/shared';
import { useLanguage } from '../language/LanguageContext';
import { formatTaka } from '../language/format';
import { screenText } from '../language/screenText';
import { Card } from './Card';
import { DataTable } from './DataTable';
import { EmptyMessage } from './StateMessage';

type CostLimitTableProps = {
  parts: readonly PartType[];
};

export function CostLimitTable({ parts }: CostLimitTableProps) {
  const { language } = useLanguage();
  const limited = parts.flatMap((part) => (part.limit ? [{ part, limit: part.limit }] : []));

  return (
    <Card className="card-list cost-limit-card">
      <h2>{screenText('setLimitsTitle', language)}</h2>
      {limited.length === 0 ? (
        <EmptyMessage text={screenText('setLimitsNone', language)} />
      ) : (
        <DataTable>
          <thead>
            <tr>
              <th>{screenText('costLimitPart', language)}</th>
              <th>{screenText('costLimitLimit', language)}</th>
            </tr>
          </thead>
          <tbody>
            {limited.map(({ part, limit }) => (
              <tr key={part.id}>
                <td>
                  <strong>{part.name}</strong>
                </td>
                <td>{formatTaka(limit.amount, language)}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </Card>
  );
}
