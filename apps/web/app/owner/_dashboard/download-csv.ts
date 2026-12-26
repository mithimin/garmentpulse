// apps/web/app/owner/_dashboard/download-csv.ts
//
// The Download button's job: save the shown cost rows as a file.

import type { Row } from './cost-rows';

/** Saves the visible rows as a CSV file the owner can open in a spreadsheet. */
export function downloadCsv(rows: Row[], filename: string) {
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
