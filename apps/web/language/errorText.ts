// apps/web/language/errorText.ts
//
// Friendly sentences for every error code in docs/api-contract.md, in English and
// Bangla. The website never shows a raw code like WRONG_PLATFORM to a person.
// DRAFT: the Bangla words are a first try and need a Bangla speaker to read them.
// Owned by Mithi.

import type { ErrorCode, ExpenseErrorCode, FactoryErrorCode, Language } from '@garmentpulse/shared';
import {
  isErrorCode,
  isExpenseErrorCode,
  isFactoryErrorCode,
  UNKNOWN_ERROR,
} from '@garmentpulse/shared';

type Words = Record<Language, string>;

export const ERROR_TEXT: Record<ErrorCode | typeof UNKNOWN_ERROR, Words> = {
  ACCOUNT_BANNED: {
    en: 'This account has been blocked. Talk to the manager or owner of your factory.',
    bn: 'এই অ্যাকাউন্ট বন্ধ করা হয়েছে। আপনার কারখানার ব্যবস্থাপক বা মালিকের সাথে কথা বলুন।',
  },
  MACHINE_TAKEN: {
    en: 'This machine already has a worker or a worker code. Choose another machine.',
    bn: 'এই মেশিনের জন্য আগে থেকেই একজন শ্রমিক বা শ্রমিক কোড আছে। অন্য মেশিন বাছুন।',
  },
  NOT_AUTHENTICATED: {
    en: 'We could not sign you in. Check your email and password.',
    bn: 'আপনাকে লগ ইন করা গেল না। ইমেইল ও পাসওয়ার্ড দেখে নিন।',
  },
  WRONG_PLATFORM: {
    en: 'This website is for managers and the owner. Please use the phone app instead.',
    bn: 'এই ওয়েবসাইট ম্যানেজার ও মালিকের জন্য। অনুগ্রহ করে ফোন অ্যাপ ব্যবহার করুন।',
  },
  NOT_ALLOWED: {
    en: 'You are not allowed to do this.',
    bn: 'আপনার এটি করার অনুমতি নেই।',
  },
  NOT_FOUND: { en: 'We could not find that.', bn: 'এটি খুঁজে পাওয়া যায়নি।' },
  INVALID_INPUT: {
    en: 'Please fill in every box.',
    bn: 'অনুগ্রহ করে সবগুলো ঘর পূরণ করুন।',
  },
  TECHNICIAN_BUSY: {
    en: 'That technician is busy with another job.',
    bn: 'ওই টেকনিশিয়ান অন্য কাজে ব্যস্ত।',
  },
  REPORT_ALREADY_ASSIGNED: {
    en: 'This report already has a technician.',
    bn: 'এই রিপোর্টে আগেই একজন টেকনিশিয়ান আছেন।',
  },
  JOB_NOT_ACCEPTED: {
    en: 'The technician must accept the job first.',
    bn: 'আগে টেকনিশিয়ানকে কাজটি গ্রহণ করতে হবে।',
  },
  JOB_ALREADY_ACCEPTED: {
    en: 'The technician already accepted this job.',
    bn: 'টেকনিশিয়ান এই কাজটি আগেই গ্রহণ করেছেন।',
  },
  INVALID_STATUS_CHANGE: {
    en: 'The status cannot be changed like that.',
    bn: 'স্ট্যাটাস এভাবে বদলানো যাবে না।',
  },
  [UNKNOWN_ERROR]: {
    en: 'Something went wrong. Please try again.',
    bn: 'কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।',
  },
};

/**
 * Sentences for the two sign-up problems. These codes are planned in the API
 * contract (section 4.7) but not in the shared error list yet, so they live here.
 */
const SIGNUP_ERROR_TEXT: Record<string, Words> = {
  EMAIL_TAKEN: {
    en: 'This email already has an account. Please go to the login page.',
    bn: 'এই ইমেইলে আগেই একটি অ্যাকাউন্ট আছে। অনুগ্রহ করে লগইন পেজে যান।',
  },
  USER_LIMIT_REACHED: {
    en: 'This factory is on the free plan and has reached its limit of people. The owner can upgrade the plan.',
    bn: 'এই ফ্যাক্টরি ফ্রি প্ল্যানে আছে এবং জনসংখ্যার সীমায় পৌঁছে গেছে। মালিক প্ল্যান আপগ্রেড করতে পারেন।',
  },
  INVALID_CODE: {
    en: 'That code is wrong, already used or too old. Ask the owner for a new code.',
    bn: 'কোডটি ভুল, আগেই ব্যবহার করা হয়েছে অথবা মেয়াদ শেষ। মালিকের কাছে নতুন কোড চান।',
  },
};

/**
 * Sentences for the repair cost problems (contract section 4.8). The shared
 * toolbox keeps these codes in their own list (EXPENSE_ERROR_CODES).
 */
const EXPENSE_ERROR_TEXT: Record<ExpenseErrorCode, Words> = {
  RECEIPT_REQUIRED: {
    en: 'A cost needs both an invoice photo and a receipt photo.',
    bn: 'খরচের জন্য ইনভয়েস ও রসিদ দুটোর ছবিই লাগবে।',
  },
  EXPENSE_NOT_APPROVED: {
    en: 'Only an approved cost can be recorded.',
    bn: 'শুধু অনুমোদিত খরচ নথিভুক্ত করা যায়।',
  },
  EXPENSE_ALREADY_DECIDED: {
    en: 'This cost has already been decided.',
    bn: 'এই খরচের সিদ্ধান্ত আগেই নেওয়া হয়েছে।',
  },
  EXPENSE_ALREADY_RECORDED: {
    en: 'This cost has already been recorded.',
    bn: 'এই খরচ আগেই নথিভুক্ত করা হয়েছে।',
  },
};

/** Sentences for the paid plan problems (contract section 4.15). Bangla is a draft. */
const PLAN_ERROR_TEXT: Record<string, Words> = {
  ALREADY_ON_PAID_PLAN: {
    en: 'This factory is already on the paid plan.',
    bn: 'এই ফ্যাক্টরি আগে থেকেই পেইড প্ল্যানে আছে।',
  },
};

/** Sentences for the factory layout problems (contract section 4.9). Bangla is a draft. */
const FACTORY_ERROR_TEXT: Record<FactoryErrorCode, Words> = {
  NAME_TAKEN: {
    en: 'That floor number, name or code is already used. It may be in the removed list.',
    bn: 'এই ফ্লোর নম্বর, নাম বা কোড আগেই ব্যবহার করা হয়েছে। সরানো তালিকায়ও থাকতে পারে।',
  },
  SEAT_TAKEN: {
    en: 'Another machine stands on that seat of that floor.',
    bn: 'ওই ফ্লোরের ওই আসনে আরেকটি মেশিন আছে।',
  },
  FLOOR_NOT_EMPTY: { en: 'This floor still has machines.', bn: 'এই ফ্লোরে এখনো মেশিন আছে।' },
  MACHINE_TYPE_IN_USE: {
    en: 'A machine still has this type.',
    bn: 'একটি মেশিন এখনো এই ধরনের।',
  },
  MACHINE_HAS_OPEN_REPORT: {
    en: 'This machine has an unfinished report.',
    bn: 'এই মেশিনের একটি অসমাপ্ত রিপোর্ট আছে।',
  },
  MACHINE_HAS_HISTORY: {
    en: 'This machine has old reports, so it cannot be deleted for ever.',
    bn: 'এই মেশিনের পুরোনো রিপোর্ট আছে, তাই চিরতরে মোছা যাবে না।',
  },
  NOT_REMOVED: { en: 'Remove it first.', bn: 'আগে এটি সরান।' },
};

/** Turns an error from a backend call into a friendly sentence. */
export function errorSentence(error: unknown, language: Language): string {
  const message = error instanceof Error ? error.message : '';
  const signUpSentence = SIGNUP_ERROR_TEXT[message];
  if (signUpSentence) return signUpSentence[language];
  if (isExpenseErrorCode(message)) return EXPENSE_ERROR_TEXT[message][language];
  if (isFactoryErrorCode(message)) return FACTORY_ERROR_TEXT[message][language];
  const planSentence = PLAN_ERROR_TEXT[message];
  if (planSentence) return planSentence[language];
  return ERROR_TEXT[isErrorCode(message) ? message : UNKNOWN_ERROR][language];
}

// join_factory answers NOT_ALLOWED for two reasons only: the account is already an
// owner of that factory, or it is not an owner account. Say that, in plain words.
const JOIN_NOT_ALLOWED: Record<Language, string> = {
  en: 'This account cannot join. It is already an owner of this factory, or it is not an owner account. Use another account.',
  bn: 'এই অ্যাকাউন্ট দিয়ে যোগ দেওয়া যাবে না। এটি আগে থেকেই এই ফ্যাক্টরির মালিক, অথবা এটি মালিকের অ্যাকাউন্ট নয়। অন্য অ্যাকাউন্ট ব্যবহার করুন।',
};

export function joinErrorSentence(error: unknown, language: Language): string {
  const message = error instanceof Error ? error.message : '';
  return message === 'NOT_ALLOWED' ? JOIN_NOT_ALLOWED[language] : errorSentence(error, language);
}
