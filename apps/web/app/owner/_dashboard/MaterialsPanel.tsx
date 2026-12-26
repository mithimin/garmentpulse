// apps/web/app/owner/_dashboard/MaterialsPanel.tsx
//
// The "Materials and parts used" table, with its filter buttons and Download button.

import { useState } from 'react';
import { localizeDigits } from '../../../language/format';
import { useLanguage } from '../../../language/LanguageContext';
import { money } from './cost-rows';
import type { Row, View } from './cost-rows';
import { downloadCsv } from './download-csv';
import { TEXT } from './text';

type Filter = 'all' | 'outside' | 'stock';

export function MaterialsPanel({
  monthRows,
  total,
  view,
  periodLabel,
}: {
  monthRows: Row[];
  total: number;
  view: View;
  periodLabel: string;
}) {
  const { language } = useLanguage();
  const t = TEXT[language];
  const [filter, setFilter] = useState<Filter>('all');

  const outsideRows = monthRows.filter((r) => r.source === 'outside');
  const stockRows = monthRows.filter((r) => r.source === 'stock');

  // The table follows the filter pills.
  const tableRows =
    filter === 'all'
      ? monthRows
      : monthRows.filter((r) => r.source === (filter === 'outside' ? 'outside' : 'stock'));

  return (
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
  );
}
