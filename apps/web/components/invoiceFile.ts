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
  @page { size: A4; margin: 18mm; }
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", "Nirmala UI", "Noto Sans Bengali", Arial, sans-serif; color: #2b2118; margin: 0; padding: 28px; background: #fff; }
  .header { border-bottom: 3px solid #4a2f1d; padding-bottom: 12px; margin-bottom: 22px; display: flex; justify-content: space-between; align-items: flex-end; }
  .brand { font-size: 13px; letter-spacing: 2px; text-transform: uppercase; color: #7a5a40; }
  h1 { font-size: 24px; margin: 4px 0 0; color: #4a2f1d; }
  .amount-box { background: #f4efe8; border-radius: 8px; padding: 14px 18px; margin-bottom: 22px; }
  .amount-box .label { font-size: 12px; color: #7a5a40; text-transform: uppercase; letter-spacing: 1px; }
  .amount-box .value { font-size: 26px; font-weight: bold; color: #2b2118; margin-top: 2px; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border-bottom: 1px solid #e2d8cc; padding: 10px 12px; text-align: left; vertical-align: top; font-size: 14px; }
  th { width: 30%; color: #5b4632; background: #faf7f3; font-weight: 600; }
  td { color: #2b2118; }
  tr { page-break-inside: avoid; }
  .footer { margin-top: 28px; font-size: 11px; color: #8a7666; }
  @media print { body { padding: 0; } .no-print { display: none; } }
</style>
</head>
<body>
<div class="header">
  <div><div class="brand">GarmentPulse</div><h1>${L(LABELS.title)}</h1></div>
</div>
<div class="amount-box">
  <div class="label">${L(LABELS.amount)}</div>
  <div class="value">${escapeHtml(formatTaka(expense.amount, language))}</div>
</div>
<table>
${rows}
</table>
<p class="footer">${escapeHtml(formatDateTime(expense.created_at, language))}</p>
</body>
</html>
`;
}

/**
 * Opens the invoice in a new tab, formatted for A4 paper, and opens the print
 * dialog. The manager picks "Save as PDF" there. This keeps the formatting and
 * the Bangla letters, which the browser draws correctly.
 */
export function saveInvoiceAsPdf(expense: Expense, language: Language): void {
  const html = buildInvoiceHtml(expense, language);
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.onload = () => win.print();
}
