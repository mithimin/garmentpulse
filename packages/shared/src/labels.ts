// packages/shared/src/labels.ts
//
// The WORD LIST (plan step ★3): the exact words both apps show for statuses,
// availability and roles, in English and Bangla. Keeping them in one place
// means the phone app and the website always say the same thing.
//
// DRAFT: the Bangla words below are a first suggestion. The team must read
// them together and fix any word that sounds wrong to a factory worker.
// After that, change the words HERE only. Never copy them into an app.
// Owned by Sakib.

import type { ExpenseStatus, ReportStatus, Role, TechnicianAvailability } from './types';

export type Language = 'en' | 'bn';

export const LANGUAGES: readonly Language[] = ['en', 'bn'];

type Words = Record<Language, string>;

export const STATUS_LABELS: Record<ReportStatus, Words> = {
  // Waiting and In progress were changed on 2026-11-02 after a Bangla speaker read them
  // (docs/bangla-review-sheet.md, Part H). The other words were said to be OK.
  waiting: { en: 'Waiting', bn: 'অপেক্ষায়' },
  in_progress: { en: 'In progress', bn: 'কাজ চলছে' },
  resolved: { en: 'Resolved', bn: 'সমাধান হয়েছে' },
};

// The Bangla words for expense statuses come from docs/design-system.md section 4.2.
// A Bangla speaker has not read them on a screen yet.
export const EXPENSE_STATUS_LABELS: Record<ExpenseStatus, Words> = {
  waiting: { en: 'Waiting', bn: 'অপেক্ষমাণ' },
  approved: { en: 'Approved', bn: 'অনুমোদিত' },
  rejected: { en: 'Rejected', bn: 'প্রত্যাখ্যাত' },
};

/**
 * The label for a cost that is still waiting for the owner (GP-53). The same
 * cost shows "Approved" or "Rejected" once the owner decides. The Bangla is a
 * draft that a Bangla speaker still needs to check.
 */
export const EXPENSE_WAITING_ON_OWNER_LABEL: Words = {
  en: 'Waiting on owner',
  bn: 'মালিকের সিদ্ধান্তের অপেক্ষায়',
};

export const AVAILABILITY_LABELS: Record<TechnicianAvailability, Words> = {
  free: { en: 'Free', bn: 'খালি' },
  busy: { en: 'Busy', bn: 'ব্যস্ত' },
};

export const ROLE_LABELS: Record<Role, Words> = {
  worker: { en: 'Worker', bn: 'শ্রমিক' },
  technician: { en: 'Technician', bn: 'টেকনিশিয়ান' },
  manager: { en: 'Manager', bn: 'ম্যানেজার' },
  owner: { en: 'Owner', bn: 'মালিক' },
};
