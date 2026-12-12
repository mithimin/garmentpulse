// apps/web/language/suggestText.ts
//
// The words of the "Suggest machines" box (components/SuggestMachinesDialog.tsx),
// in English and Bangla. DRAFT: the Bangla words need a Bangla speaker to check them.

import type { Language } from '@garmentpulse/shared';

const WORDS = {
  open: { en: 'Suggest machines', bn: 'মেশিন প্রস্তাব করুন' },
  title: { en: 'Suggested machines', bn: 'প্রস্তাবিত মেশিন' },
  intro: {
    en: 'Each worker without a machine gets the next free one, in floor and seat order. Change any of them, then press Save.',
    bn: 'যাদের মেশিন নেই তারা ফ্লোর ও আসন অনুযায়ী পরের খালি মেশিনটি পাবে। দরকার হলে বদলান, তারপর সেভ করুন।',
  },
  none: { en: 'Leave without a machine', bn: 'মেশিন ছাড়া রাখুন' },
  notEnough: {
    en: 'There are not enough free machines for everyone. Workers left without one: {n}.',
    bn: 'সবার জন্য যথেষ্ট খালি মেশিন নেই। মেশিন ছাড়া থাকবে: {n} জন।',
  },
  twice: {
    en: 'One machine is chosen for two workers. Give each worker a different one.',
    bn: 'একটি মেশিন দুজনকে দেওয়া হয়েছে। প্রত্যেককে আলাদা মেশিন দিন।',
  },
  changed: {
    en: 'Something changed while you were looking. Close this box and try again.',
    bn: 'আপনি দেখার সময় কিছু বদলে গেছে। বাক্সটি বন্ধ করে আবার চেষ্টা করুন।',
  },
  save: { en: 'Save', bn: 'সেভ করুন' },
} satisfies Record<string, Record<Language, string>>;

export function suggestText(key: keyof typeof WORDS, language: Language): string {
  return WORDS[key][language];
}
