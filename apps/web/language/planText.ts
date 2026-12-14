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
    en: 'About BDT 15,000 to 25,000 a month, by factory size (not final)',
    bn: 'মাসে প্রায় ১৫,০০০ থেকে ২৫,০০০ টাকা, ফ্যাক্টরির আকার অনুযায়ী (চূড়ান্ত নয়)',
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
  testMode: {
    en: 'Test mode: pretend money only. No real money is taken and no bank is used yet.',
    bn: 'টেস্ট মোড: শুধু নকল টাকা। এখনো কোনো আসল টাকা কাটা হয় না এবং কোনো ব্যাংক ব্যবহার হয় না।',
  },
  upgrade: { en: 'Upgrade to paid (test)', bn: 'পেইডে যান (টেস্ট)' },
  upgradeTitle: { en: 'Upgrade to the paid plan', bn: 'পেইড প্ল্যানে যান' },
  upgradeAsk: {
    en: 'The paid plan costs {amount} a month. This is a test price, not the final price. The paid plan has no limit on people and keeps all history.',
    bn: 'পেইড প্ল্যানের দাম মাসে {amount}। এটি পরীক্ষার দাম, চূড়ান্ত দাম নয়। পেইড প্ল্যানে মানুষের সংখ্যার সীমা নেই এবং সব ইতিহাস রাখা হয়।',
  },
  continueToPay: { en: 'Continue to test payment', bn: 'টেস্ট পেমেন্টে যান' },
  checkoutTitle: { en: 'Test payment page', bn: 'টেস্ট পেমেন্ট পাতা' },
  checkoutHelp: {
    en: 'This page pretends to be the payment company page. You do not type any card details here.',
    bn: 'এই পাতাটি পেমেন্ট কোম্পানির পাতার নকল। এখানে কার্ডের কোনো তথ্য লিখতে হয় না।',
  },
  pretendResult: { en: 'Pretend result', bn: 'নকল ফলাফল' },
  resultSuccess: { en: 'The payment goes through', bn: 'পেমেন্ট সফল হবে' },
  resultDeclined: { en: 'The card is declined', bn: 'কার্ড ফিরিয়ে দেওয়া হবে' },
  payNow: { en: 'Pay {amount} (test)', bn: '{amount} দিন (টেস্ট)' },
  paying: { en: 'Paying...', bn: 'পেমেন্ট হচ্ছে...' },
  paidDone: {
    en: 'Paid. Your factory is on the paid plan now.',
    bn: 'পেমেন্ট হয়েছে। আপনার ফ্যাক্টরি এখন পেইড প্ল্যানে আছে।',
  },
  declinedDone: {
    en: 'The test card was declined. Nothing was charged.',
    bn: 'টেস্ট কার্ড ফিরিয়ে দেওয়া হয়েছে। কোনো টাকা কাটা হয়নি।',
  },
  back: { en: 'Back', bn: 'ফিরে যান' },
  cancel: { en: 'Cancel', bn: 'বাতিল' },
  tryAgain: { en: 'Try again', bn: 'আবার চেষ্টা করুন' },
  finish: { en: 'Done', bn: 'শেষ' },
  paymentsTitle: { en: 'Payments', bn: 'পেমেন্ট' },
  paymentsNone: { en: 'No payments yet.', bn: 'এখনো কোনো পেমেন্ট নেই।' },
  paymentPaid: { en: 'Paid', bn: 'পরিশোধ হয়েছে' },
  paymentFailed: { en: 'Declined', bn: 'ফিরিয়ে দেওয়া হয়েছে' },
  paymentWaiting: { en: 'Waiting for payment', bn: 'পেমেন্টের অপেক্ষায়' },
  coversUntil: { en: 'Covers until', bn: 'মেয়াদ শেষ' },
  paidUntilNote: { en: 'Paid plan covers until', bn: 'পেইড প্ল্যানের মেয়াদ শেষ' },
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
