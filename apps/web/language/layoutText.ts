// apps/web/language/layoutText.ts
//
// The words of the Factory setup page (components/FactorySetup.tsx), in English
// and Bangla. DRAFT: the Bangla words need a Bangla speaker to check them.

import type { Language } from '@garmentpulse/shared';

const WORDS = {
  title: { en: 'Factory setup', bn: 'ফ্যাক্টরি সাজানো' },
  helpManager: {
    en: 'Add floors and machine types first, then the machines on them.',
    bn: 'আগে ফ্লোর ও মেশিনের ধরন যোগ করুন, তারপর মেশিন যোগ করুন।',
  },
  helpOwner: {
    en: 'You can look here. Only the manager can change it.',
    bn: 'আপনি এখানে দেখতে পারেন। শুধু ম্যানেজার বদলাতে পারেন।',
  },
  floors: { en: 'Floors', bn: 'ফ্লোর' },
  types: { en: 'Machine types', bn: 'মেশিনের ধরন' },
  machines: { en: 'Machines', bn: 'মেশিন' },
  workers: { en: 'Workers', bn: 'শ্রমিক' },
  addFloor: { en: 'Add a floor', bn: 'ফ্লোর যোগ করুন' },
  addType: { en: 'Add a machine type', bn: 'মেশিনের ধরন যোগ করুন' },
  addMachine: { en: 'Add a machine', bn: 'মেশিন যোগ করুন' },
  needFirst: {
    en: 'Add a floor and a machine type before you add a machine.',
    bn: 'মেশিন যোগ করার আগে একটি ফ্লোর ও একটি মেশিনের ধরন যোগ করুন।',
  },
  floor: { en: 'Floor', bn: 'ফ্লোর' },
  floorNumber: { en: 'Floor number (1 to 99)', bn: 'ফ্লোর নম্বর (১ থেকে ৯৯)' },
  name: { en: 'Name', bn: 'নাম' },
  nameOptional: { en: 'Name (optional)', bn: 'নাম (ইচ্ছা হলে)' },
  type: { en: 'Type', bn: 'ধরন' },
  code: { en: 'Code, like SM-01 (optional)', bn: 'কোড, যেমন SM-01 (ইচ্ছা হলে)' },
  codeShort: { en: 'Code', bn: 'কোড' },
  seat: { en: 'Seat, like A3 (optional)', bn: 'আসন, যেমন A3 (ইচ্ছা হলে)' },
  seatShort: { en: 'Seat', bn: 'আসন' },
  worker: { en: 'Worker', bn: 'শ্রমিক' },
  machine: { en: 'Machine', bn: 'মেশিন' },
  machineCount: { en: 'Machines', bn: 'মেশিন' },
  codeWaiting: { en: 'A worker code is waiting', bn: 'একটি শ্রমিক কোড অপেক্ষায় আছে' },
  noMachine: { en: 'No machine', bn: 'কোনো মেশিন নেই' },
  change: { en: 'Change', bn: 'বদলান' },
  remove: { en: 'Remove', bn: 'সরান' },
  bringBack: { en: 'Bring back', bn: 'ফিরিয়ে আনুন' },
  deleteForever: { en: 'Delete for ever', bn: 'চিরতরে মুছুন' },
  removedTitle: { en: 'Removed (hidden)', bn: 'সরানো (লুকানো)' },
  keptForHistory: {
    en: 'Kept, because it has old reports.',
    bn: 'রাখা হয়েছে, কারণ এর পুরোনো রিপোর্ট আছে।',
  },
  confirmDelete: {
    en: 'Delete "{name}" for ever? This cannot be undone.',
    bn: '"{name}" চিরতরে মুছবেন? এটি আর ফেরানো যাবে না।',
  },
  save: { en: 'Save', bn: 'সেভ করুন' },
  takenOnRemove: {
    en: 'An unused worker code is holding a machine here. Wait until it is used or expires.',
    bn: 'একটি অব্যবহৃত শ্রমিক কোড এখানকার একটি মেশিন ধরে আছে। কোড ব্যবহার বা মেয়াদ শেষ হওয়া পর্যন্ত অপেক্ষা করুন।',
  },
  removeAsk: { en: 'Remove "{name}"?', bn: '"{name}" সরাবেন?' },
  removeWarning: {
    en: '{count} machine(s) will be removed.',
    bn: '{count}টি মেশিন সরানো হবে।',
  },
  willNeedMachine: {
    en: 'These workers will need a new machine: {names}.',
    bn: 'এই শ্রমিকদের নতুন মেশিন লাগবে: {names}।',
  },
  needMachineTitle: { en: 'Assign a machine', bn: 'মেশিন দিন' },
  assignMachine: { en: 'Assign a machine', bn: 'মেশিন দিন' },
  assignTo: { en: 'Assign a machine to {name}', bn: '{name}-কে মেশিন দিন' },
  checkBoxes: {
    en: 'Something typed is not right. Please check each box.',
    bn: 'লেখায় কিছু ভুল আছে। প্রতিটি ঘর দেখে নিন।',
  },
  noMachinesYet: {
    en: 'No machines yet. Add them on the Factory setup page.',
    bn: 'এখনো কোনো মেশিন নেই। ফ্যাক্টরি সাজানো পেজ থেকে যোগ করুন।',
  },
  openSetup: { en: 'Open Factory setup', bn: 'ফ্যাক্টরি সাজানো খুলুন' },
} satisfies Record<string, Record<Language, string>>;

export function layoutText(key: keyof typeof WORDS, language: Language): string {
  return WORDS[key][language];
}
