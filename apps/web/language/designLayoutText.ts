// apps/web/language/designLayoutText.ts
//
// The words of the "Design with AI" box (components/DesignLayoutDialog.tsx), in
// English and Bangla. DRAFT: the Bangla words need a Bangla speaker to check them.

import type { Language } from '@garmentpulse/shared';

const WORDS = {
  open: { en: 'Suggest a layout', bn: 'এআই দিয়ে সাজান' },
  title: { en: 'Design the layout with AI', bn: 'এআই দিয়ে ফ্যাক্টরি সাজান' },
  intro: {
    en: 'Tell us the size of your factory. The AI suggests a layout. Nothing is saved until you press Save layout.',
    bn: 'আপনার ফ্যাক্টরির আকার বলুন। এআই একটি সাজানো প্রস্তাব দেবে। "সেভ করুন" চাপার আগে কিছুই সেভ হবে না।',
  },
  floorCount: { en: 'Number of floors (1 to 20)', bn: 'ফ্লোরের সংখ্যা (১ থেকে ২০)' },
  rows: { en: 'Rows on each floor (1 to 26)', bn: 'প্রতি ফ্লোরে সারি (১ থেকে ২৬)' },
  seats: { en: 'Seats in each row (1 to 30)', bn: 'প্রতি সারিতে আসন (১ থেকে ৩০)' },
  machineTypes: { en: 'Machine types', bn: 'মেশিনের ধরন' },
  typeName: { en: 'Type name', bn: 'ধরনের নাম' },
  typeCount: { en: 'How many', bn: 'কতগুলো' },
  addType: { en: 'Add another type', bn: 'আরেকটি ধরন যোগ করুন' },
  removeType: { en: 'Remove', bn: 'সরান' },
  description: {
    en: 'Anything else the AI should know (optional)',
    bn: 'এআইকে আর কিছু জানাতে চান? (ইচ্ছা হলে)',
  },
  note: {
    en: 'An AI writes the suggestion. It can be wrong, so check it. Do not type names or phone numbers.',
    bn: 'প্রস্তাবটি এআই লেখে। ভুল হতে পারে, তাই দেখে নিন। নাম বা ফোন নম্বর লিখবেন না।',
  },
  design: { en: 'Design', bn: 'সাজান' },
  working: {
    en: 'The AI is working. This usually takes a few seconds.',
    bn: 'এআই কাজ করছে। সাধারণত কয়েক সেকেন্ড লাগে।',
  },
  previewTitle: { en: 'The suggested layout', bn: 'প্রস্তাবিত সাজানো' },
  summary: {
    en: '{floors} floors, {types} machine types, {machines} machines.',
    bn: '{floors}টি ফ্লোর, {types}টি মেশিনের ধরন, {machines}টি মেশিন।',
  },
  floor: { en: 'Floor', bn: 'ফ্লোর' },
  machines: { en: 'Machines', bn: 'মেশিন' },
  seatsUsed: { en: 'Seats', bn: 'আসন' },
  moreMachines: { en: '… and {n} more', bn: '… আরও {n}টি' },
  change: { en: 'Change the form', bn: 'ফর্ম বদলান' },
  save: { en: 'Save layout', bn: 'সেভ করুন' },
  saved: {
    en: 'Saved: {machines} machines added.',
    bn: 'সেভ হয়েছে: {machines}টি মেশিন যোগ হয়েছে।',
  },
  checkForm: {
    en: 'Something typed is not right. Check the numbers and the type names. Each type needs a different name, and the machines must fit in the empty seats.',
    bn: 'লেখায় কিছু ভুল আছে। সংখ্যা ও ধরনের নাম দেখুন। প্রতিটি ধরনের নাম আলাদা হতে হবে, আর মেশিনগুলো খালি আসনের মধ্যে ধরতে হবে।',
  },
  busy: {
    en: 'Too many questions. Please try again later.',
    bn: 'অনেক বেশি প্রশ্ন হয়েছে। পরে আবার চেষ্টা করুন।',
  },
  unavailable: {
    en: 'The AI could not make a good layout. Please try again.',
    bn: 'এআই ভালো সাজানো দিতে পারেনি। আবার চেষ্টা করুন।',
  },
} satisfies Record<string, Record<Language, string>>;

export function designLayoutText(key: keyof typeof WORDS, language: Language): string {
  return WORDS[key][language];
}
