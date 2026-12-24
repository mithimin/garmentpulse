// apps/web/language/hintText.ts
//
// What each form box asks for, with a short example, so a first-time person knows
// what to write. It is shown inside the box (under a dropdown, which has no room
// inside), so keep it short. English and Bangla.

import type { Language } from '@garmentpulse/shared';

const HINTS = {
  fullName: { en: 'Full name, e.g. Rahim Uddin', bn: 'পুরো নাম, যেমন: রহিম উদ্দিন' },
  newEmail: { en: 'Email, e.g. rahim@gmail.com', bn: 'ইমেইল, যেমন: rahim@gmail.com' },
  loginEmail: { en: 'Email, e.g. rahim@gmail.com', bn: 'ইমেইল, যেমন: rahim@gmail.com' },
  newPassword: { en: 'Password (6+ letters)', bn: 'পাসওয়ার্ড (৬+ অক্ষর)' },
  loginPassword: { en: 'Your password', bn: 'আপনার পাসওয়ার্ড' },
  inviteCode: { en: 'Invite code from the owner', bn: 'মালিকের দেওয়া ইনভাইট কোড' },
  factoryName: {
    en: 'Factory name, e.g. Rahim Garments',
    bn: 'ফ্যাক্টরির নাম, যেমন: রহিম গার্মেন্টস',
  },
  joinFactoryName: { en: "Your partner's factory name", bn: 'পার্টনারের ফ্যাক্টরির নাম' },
  ownerCode: { en: 'Code from your partner', bn: 'পার্টনারের দেওয়া কোড' },
  location: { en: 'Area, e.g. Mirpur, Dhaka', bn: 'ঠিকানা, যেমন: মিরপুর, ঢাকা' },
  phone: { en: '11 digits: 01712345678', bn: '১১ সংখ্যা: ০১৭১২৩৪৫৬৭৮' },
  expenseQuestion: { en: 'e.g. Why does it cost this much?', bn: 'যেমন: এত টাকা লাগছে কেন?' },
  expenseAnswer: {
    en: 'Why, which part, what we paid, the market price',
    bn: 'কেন, কোন পার্ট, কত দিলাম, বাজারদর কত',
  },
  partPick: { en: 'Choose a part to see its limit.', bn: 'সীমা দেখতে একটি পার্টস বেছে নিন।' },
  partLimit: { en: 'Taka, e.g. 500', bn: 'টাকা, যেমন: ৫০০' },
  newPart: { en: 'e.g. Oil pump', bn: 'যেমন: তেলের পাম্প' },
  workerMachine: {
    en: 'The new worker will work at this machine.',
    bn: 'নতুন কর্মী এই মেশিনে কাজ করবেন।',
  },
  floorNumber: { en: 'e.g. 2', bn: 'যেমন: ২' },
  floorName: { en: 'e.g. Sewing floor', bn: 'যেমন: সেলাই ফ্লোর' },
  typeName: { en: 'e.g. Sewing machine', bn: 'যেমন: Sewing machine' },
  machineName: { en: 'e.g. Sewing machine 12', bn: 'যেমন: Sewing machine 12' },
  machineType: { en: 'What kind of machine it is.', bn: 'এটা কোন ধরনের মেশিন।' },
  machineFloor: { en: 'The floor where the machine stands.', bn: 'মেশিনটি কোন ফ্লোরে আছে।' },
  machineCode: { en: 'e.g. SM-01 (may be empty)', bn: 'যেমন: SM-01 (খালি রাখা যায়)' },
  machineSeat: { en: 'e.g. A3 (may be empty)', bn: 'যেমন: A3 (খালি রাখা যায়)' },
  assignMachine: { en: 'The machine this worker works at.', bn: 'এই কর্মী যে মেশিনে কাজ করেন।' },
  floorCount: { en: '1 to 20, e.g. 3', bn: '১ থেকে ২০, যেমন: ৩' },
  rows: { en: '1 to 26, e.g. 4', bn: '১ থেকে ২৬, যেমন: ৪' },
  seats: { en: '1 to 30, e.g. 10', bn: '১ থেকে ৩০, যেমন: ১০' },
  typeCount: { en: 'e.g. 20', bn: 'যেমন: ২০' },
  layoutWish: { en: 'e.g. Cutting machines on floor 1', bn: 'যেমন: কাটিং মেশিন ১ নম্বর ফ্লোরে' },
};

export type HintKey = keyof typeof HINTS;

export function hintText(key: HintKey, language: Language): string {
  return HINTS[key][language];
}
