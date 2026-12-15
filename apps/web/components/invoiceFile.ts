// apps/web/components/invoiceFile.ts
//
// Makes the invoice of one repair cost as a simple HTML file, so the manager can
// save it on the computer and open or print it later. Nothing is sent to the
// backend and nothing is stored on the server: the file is built in the browser
// from the cost the page already shows. Labels are in English and Bangla.
// Owned by Mithi.

import type { Expense, Language } from '@garmentpulse/shared';
import { formatDateTime, formatTaka } from '../language/format';
import { machineName, personName } from '../language/localNames';

const LABELS = {
  title: { en: 'Repair cost invoice', bn: 'মেরামতের খরচের ইনভয়েস' },
  machine: { en: 'Machine', bn: 'মেশিন' },
  part: { en: 'Part', bn: 'যন্ত্রাংশ' },
  amount: { en: 'Amount', bn: 'পরিমাণ' },
  reason: { en: 'What it was for', bn: 'কিসের জন্য' },
  job: { en: 'Job', bn: 'কাজ' },
  technician: { en: 'Technician', bn: 'টেকনিশিয়ান' },
  sentOn: { en: 'Sent on', bn: 'পাঠানোর তারিখ' },
  status: { en: 'Status', bn: 'অবস্থা' },
  recordedBy: { en: 'Recorded by', bn: 'রেকর্ড করেছেন' },
  notRecorded: { en: 'Not recorded yet', bn: 'এখনো রেকর্ড হয়নি' },
  statusWord: {
    waiting: { en: 'Waiting for the owner', bn: 'মালিকের অপেক্ষায়' },
    approved: { en: 'Approved', bn: 'অনুমোদিত' },
    rejected: { en: 'Rejected', bn: 'বাতিল' },
  },
};

/** Escapes text so it can sit safely inside the HTML file. */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Builds the whole invoice page for one cost, as text (HTML). */
export function buildInvoiceHtml(expense: Expense, language: Language): string {
  const L = (pair: { en: string; bn: string }) => escapeHtml(pair[language]);
  const row = (label: string, value: string) => `<tr><th>${label}</th><td>${value}</td></tr>`;
  const recorded = expense.recorded_by
    ? `${escapeHtml(personName(expense.recorded_by, language))}${
        expense.recorded_at ? ` · ${escapeHtml(formatDateTime(expense.recorded_at, language))}` : ''
      }`
    : L(LABELS.notRecorded);

  const rows = [
    row(L(LABELS.machine), escapeHtml(machineName(expense.report.machine, language))),
    row(L(LABELS.part), escapeHtml(expense.part_type?.name ?? '-')),
    row(L(LABELS.amount), escapeHtml(formatTaka(expense.amount, language))),
    row(L(LABELS.reason), escapeHtml(expense.reason)),
    row(L(LABELS.job), escapeHtml(expense.report.description)),
    row(L(LABELS.technician), escapeHtml(personName(expense.technician, language))),
    row(L(LABELS.sentOn), escapeHtml(formatDateTime(expense.created_at, language))),
    row(L(LABELS.status), L(LABELS.statusWord[expense.status])),
    row(L(LABELS.recordedBy), recorded),
  ].join('\n');

  return `<!DOCTYPE html>
<html lang="${language === 'bn' ? 'bn' : 'en'}">
<head>
<meta charset="utf-8">
<title>${L(LABELS.title)}</title>
<style>
  body { font-family: sans-serif; margin: 32px; color: #222; }
  h1 { font-size: 22px; margin-bottom: 4px; }
  .amount { font-size: 20px; font-weight: bold; margin: 12px 0 20px; }
  table { border-collapse: collapse; width: 100%; max-width: 680px; }
  th, td { border: 1px solid #ccc; padding: 8px 10px; text-align: left; vertical-align: top; }
  th { width: 36%; background: #f4f1ec; }
</style>
</head>
<body>
<h1>${L(LABELS.title)}</h1>
<p class="amount">${escapeHtml(formatTaka(expense.amount, language))}</p>
<table>
${rows}
</table>
</body>
</html>
`;
}

/** Saves the invoice of one cost as an .html file on this computer. */
export function downloadInvoice(expense: Expense, language: Language): void {
  const html = buildInvoiceHtml(expense, language);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `invoice-${expense.id}.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
