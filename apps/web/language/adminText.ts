// apps/web/language/adminText.ts
//
// The words of the /admin page (task GP-89), in English and Bangla.
// DRAFT: the Bangla words are a first try and need a Bangla speaker to read them.

import type { Language } from '@garmentpulse/shared';

const WORDS = {
  loginTitle: { en: 'Admin Login', bn: 'অ্যাডমিন লগইন' },
  title: { en: 'Factories', bn: 'ফ্যাক্টরি' },
  intro: {
    en: 'Make a factory here, then give its name and pass key to its owner.',
    bn: 'এখানে ফ্যাক্টরি তৈরি করুন, তারপর নাম ও পাস কী মালিককে দিন।',
  },
  newName: { en: 'New factory name', bn: 'নতুন ফ্যাক্টরির নাম' },
  create: { en: 'Create factory', bn: 'ফ্যাক্টরি তৈরি করুন' },
  name: { en: 'Name', bn: 'নাম' },
  made: { en: 'Made on', bn: 'তৈরির তারিখ' },
  plan: { en: 'Plan', bn: 'প্ল্যান' },
  planFree: { en: 'Free', bn: 'ফ্রি' },
  planPaid: { en: 'Paid', bn: 'পেইড' },
  keyState: { en: 'Pass key', bn: 'পাস কী' },
  stateNone: { en: 'No key', bn: 'কোনো কী নেই' },
  stateWaiting: { en: 'Not used yet', bn: 'এখনো ব্যবহার হয়নি' },
  stateUsed: { en: 'Used by the owner', bn: 'মালিক ব্যবহার করেছেন' },
  owner: { en: 'Owner', bn: 'মালিক' },
  ownerYes: { en: 'Registered', bn: 'নিবন্ধিত' },
  ownerNo: { en: 'Not yet', bn: 'এখনো না' },
  newKey: { en: 'New key', bn: 'নতুন কী' },
  confirmTitle: { en: 'Make a new key?', bn: 'নতুন কী তৈরি করবেন?' },
  confirmText: {
    en: 'The old key stops working. An owner who already registered keeps their account.',
    bn: 'পুরোনো কী আর কাজ করবে না। আগে নিবন্ধিত মালিকের অ্যাকাউন্ট থাকবে।',
  },
  keyTitle: { en: 'Pass key', bn: 'পাস কী' },
  keyOnce: {
    en: 'Copy it now and give it to the owner. It is shown only this one time.',
    bn: 'এখনই কপি করে মালিককে দিন। এটি শুধু একবারই দেখানো হয়।',
  },
  copy: { en: 'Copy', bn: 'কপি করুন' },
  copied: { en: 'Copied', bn: 'কপি হয়েছে' },
  done: { en: 'Done', bn: 'হয়ে গেছে' },
  notAdmin: { en: 'This account is not an admin.', bn: 'এই অ্যাকাউন্টটি অ্যাডমিন নয়।' },
  nameTaken: {
    en: 'A factory with this name already exists.',
    bn: 'এই নামে একটি ফ্যাক্টরি আগে থেকেই আছে।',
  },
} satisfies Record<string, Record<Language, string>>;

export function adminText(key: keyof typeof WORDS, language: Language): string {
  return WORDS[key][language];
}
