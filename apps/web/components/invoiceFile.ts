// apps/web/components/invoiceFile.ts
//
// Makes the invoice of one repair cost as a real PDF file, which the manager saves
// on the computer and can print later. The PDF is built in the browser from the
// cost the page already shows. Nothing is sent to the backend or stored on the
// server. The Bangla font (public/fonts/NotoSansBengali-Regular.ttf) is embedded in
// the PDF so Bangla letters print correctly. Labels are in English and Bangla.
// Owned by Mithi.

import 'regenerator-runtime/runtime';
import { PDFDocument, rgb } from 'pdf-lib';
import type { PDFFont, PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import type { Expense, Language } from '@garmentpulse/shared';
import { formatDateTime, formatTaka } from '../language/format';
import { machineName, personName } from '../language/localNames';

const LABELS = {
  title: { en: 'Repair cost invoice', bn: 'মেরামতের খরচের ইনভয়েস' },
  amount: { en: 'Amount', bn: 'পরিমাণ' },
  machine: { en: 'Machine', bn: 'মেশিন' },
  part: { en: 'Part', bn: 'যন্ত্রাংশ' },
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

const FONT_PATH = '/fonts/NotoSansBengali-Regular.ttf';

// A4 page size in PDF points, and the margins around the content.
const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN = 50;
const LABEL_WIDTH = 150;

const BROWN = rgb(0.29, 0.18, 0.11);
const MUTED = rgb(0.48, 0.35, 0.25);
const INK = rgb(0.17, 0.13, 0.09);
const LINE = rgb(0.89, 0.85, 0.8);
const TINT = rgb(0.96, 0.94, 0.91);

type InvoiceRow = { label: string; value: string };

/** The rows of the invoice, in the same order as the details pop-up. */
function invoiceRows(expense: Expense, language: Language): InvoiceRow[] {
  const L = (pair: { en: string; bn: string }) => pair[language];
  const recorded = expense.recorded_by
    ? `${personName(expense.recorded_by, language)}${
        expense.recorded_at ? ` · ${formatDateTime(expense.recorded_at, language)}` : ''
      }`
    : L(LABELS.notRecorded);

  return [
    { label: L(LABELS.machine), value: machineName(expense.report.machine, language) },
    { label: L(LABELS.part), value: expense.part_type?.name ?? '-' },
    { label: L(LABELS.reason), value: expense.reason },
    { label: L(LABELS.job), value: expense.report.description },
    { label: L(LABELS.technician), value: personName(expense.technician, language) },
    { label: L(LABELS.sentOn), value: formatDateTime(expense.created_at, language) },
    { label: L(LABELS.status), value: L(LABELS.statusWord[expense.status]) },
    { label: L(LABELS.recordedBy), value: recorded },
  ];
}

/**
 * Splits a long text into lines that fit the width, by words. Bangla and English
 * both use spaces between words, so this works for both.
 */
function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length > 0 ? lines : [''];
}

/** Builds the invoice as PDF bytes. */
export async function buildInvoicePdf(expense: Expense, language: Language): Promise<Uint8Array> {
  const fontBytes = await fetch(FONT_PATH).then((response) => {
    if (!response.ok) throw new Error('The invoice font could not be loaded.');
    return response.arrayBuffer();
  });

  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(fontBytes, { subset: true });
  const page: PDFPage = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const valueWidth = PAGE_WIDTH - MARGIN * 2 - LABEL_WIDTH - 12;

  let y = PAGE_HEIGHT - MARGIN;

  // Header: the app name and the title.
  page.drawText('GarmentPulse', { x: MARGIN, y, size: 10, font, color: MUTED });
  y -= 26;
  page.drawText(LABELS.title[language], { x: MARGIN, y, size: 22, font, color: BROWN });
  y -= 14;
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: PAGE_WIDTH - MARGIN, y },
    thickness: 2,
    color: BROWN,
  });
  y -= 28;

  // The amount, in a light box.
  const boxHeight = 62;
  page.drawRectangle({
    x: MARGIN,
    y: y - boxHeight + 22,
    width: PAGE_WIDTH - MARGIN * 2,
    height: boxHeight,
    color: TINT,
  });
  page.drawText(LABELS.amount[language], {
    x: MARGIN + 14,
    y: y + 4,
    size: 10,
    font,
    color: MUTED,
  });
  page.drawText(formatTaka(expense.amount, language), {
    x: MARGIN + 14,
    y: y - 22,
    size: 22,
    font,
    color: INK,
  });
  y -= boxHeight + 16;

  // The rows: a label on the left, the value on the right, with a line under each.
  for (const row of invoiceRows(expense, language)) {
    const lines = wrapText(row.value, font, 11, valueWidth);
    const rowHeight = lines.length * 15 + 14;
    page.drawText(row.label, { x: MARGIN, y: y - 14, size: 10, font, color: MUTED });
    lines.forEach((text, index) => {
      page.drawText(text, {
        x: MARGIN + LABEL_WIDTH + 12,
        y: y - 14 - index * 15,
        size: 11,
        font,
        color: INK,
      });
    });
    y -= rowHeight;
    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: PAGE_WIDTH - MARGIN, y },
      thickness: 0.5,
      color: LINE,
    });
  }

  // Footer: when the invoice was made.
  page.drawText(formatDateTime(expense.created_at, language), {
    x: MARGIN,
    y: MARGIN,
    size: 9,
    font,
    color: MUTED,
  });

  return pdf.save();
}

/** Saves the invoice of one cost as a PDF file on this computer. */
export async function downloadInvoicePdf(expense: Expense, language: Language): Promise<void> {
  const bytes = await buildInvoicePdf(expense, language);
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `invoice-${expense.id}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
