// apps/web/language/planText.ts
//
// The words of the owner's Plan page (app/owner/plan), in English and Bangla.
// What each plan includes comes from docs/prd.md section 6.
// DRAFT: the Bangla words need a Bangla speaker to check them.

import type { Language } from '@garmentpulse/shared';

const WORDS = {
  title: { en: 'Plan', bn: 'প্ল্যান' },
  help: {
    en: 'See which plan your factory is on, and what each plan includes.',
    bn: 'আপনার ফ্যাক্টরি কোন প্ল্যানে আছে এবং কোন প্ল্যানে কী আছে দেখুন।',
  },
  free: { en: 'Free', bn: 'ফ্রি' },
  paid: { en: 'Paid', bn: 'পেইড' },
  yourPlan: { en: 'Your plan', bn: 'আপনার প্ল্যান' },
  comingSoon: {
    en: 'Paying is not ready yet. Coming soon.',
    bn: 'টাকা দেওয়ার ব্যবস্থা এখনো তৈরি হয়নি। শিগগিরই আসছে।',
  },
  price: { en: 'Price', bn: 'দাম' },
  freePrice: { en: 'BDT 0', bn: '০ টাকা' },
  paidPrice: {
    en: 'About BDT 3,000 to 10,000 a month, by factory size (not final)',
    bn: 'মাসে প্রায় ৩,০০০ থেকে ১০,০০০ টাকা, ফ্যাক্টরির আকার অনুযায়ী (চূড়ান্ত নয়)',
  },
  reports: { en: 'Reporting and sending technicians', bn: 'রিপোর্ট ও টেকনিশিয়ান পাঠানো' },
  costs: { en: 'Repair costs and owner approval', bn: 'মেরামত খরচ ও মালিকের অনুমোদন' },
  chatbot: { en: 'AI chatbot', bn: 'এআই চ্যাটবট' },
  camera: { en: 'Camera presence monitoring', bn: 'ক্যামেরা দিয়ে উপস্থিতি দেখা' },
  users: { en: 'Users', bn: 'ব্যবহারকারী' },
  history: { en: 'History kept', bn: 'ইতিহাস রাখা হয়' },
  yes: { en: 'Yes', bn: 'আছে' },
  no: { en: 'No', bn: 'নেই' },
  later: { en: 'Later', bn: 'পরে আসবে' },
  unlimited: { en: 'Unlimited', bn: 'সীমাহীন' },
  twelveMonths: { en: 'Kept for at least 12 months', bn: 'কমপক্ষে ১২ মাস রাখা হয়' },
  noteFull: {
    en: 'When a free factory is full, new invite codes and sign-ups are refused. Nobody is removed.',
    bn: 'ফ্রি ফ্যাক্টরি ভরে গেলে নতুন ইনভাইট কোড ও সাইন-আপ বন্ধ থাকে। কাউকে সরানো হয় না।',
  },
  noteHistory: {
    en: 'On the free plan, finished reports and costs older than the history limit are hidden, not deleted. Work that is not finished always shows.',
    bn: 'ফ্রি প্ল্যানে সীমার চেয়ে পুরোনো শেষ হওয়া রিপোর্ট ও খরচ লুকানো থাকে, মোছা হয় না। শেষ হয়নি এমন কাজ সবসময় দেখা যায়।',
  },
} satisfies Record<string, Record<Language, string>>;

export type PlanWord = keyof typeof WORDS;

export function planText(key: PlanWord, language: Language): string {
  return WORDS[key][language];
}

/** "Up to 25 people" (the number comes from the plan's limits, not from here). */
export function upToPeople(count: number, language: Language): string {
  return language === 'bn' ? `সর্বোচ্চ ${count} জন` : `Up to ${count} people`;
}

/** "Last 3 months" (finished work older than this is hidden). */
export function lastMonths(count: number, language: Language): string {
  return language === 'bn'
    ? `শেষ ${count} মাস`
    : `Last ${count} ${count === 1 ? 'month' : 'months'}`;
}
