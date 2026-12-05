// packages/shared/src/chatbot.ts
//
// The answers the phone chat gives to a WORKER (GP-54) and a TECHNICIAN (GP-55).
//
// This is a STAND-IN. It looks for a few simple words in the question and gives a
// fixed answer. The real chatbot is a backend function that the team has not built
// yet (GP-57, owned by Sakib). When it exists, the apps will call it instead, and this
// file can go. Answers are suggestions only: they never change any report or cost.
//
// The Bangla answers are drafts. A Bangla speaker still needs to check them.

import type { Language } from './labels';

export type ChatRole = 'worker' | 'technician';

type Words = Record<Language, string>;

type Topic = {
  /** Words to look for in the question (lower case). Bangla words are matched as written. */
  keywords: readonly string[];
  answer: Words;
};

const WORKER_TOPICS: readonly Topic[] = [
  {
    keywords: ['report', 'problem', 'broken', 'help', 'রিপোর্ট', 'সমস্যা', 'খারাপ'],
    answer: {
      en: "On the Home screen, tap 'Report a problem'. Pick what is wrong, type a short note, and send it. Your manager will see it.",
      bn: "হোম স্ক্রিনে 'সমস্যা জানান' বোতামে চাপ দিন। কী সমস্যা তা লিখে পাঠান। ম্যানেজার এটি দেখতে পাবেন।",
    },
  },
  {
    keywords: ['status', 'where', 'update', 'progress', 'অবস্থা', 'কোথায়', 'কী হলো'],
    answer: {
      en: "Open the 'My reports' tab. Each report shows if it is waiting, in progress, or resolved.",
      bn: "'আমার রিপোর্ট' ট্যাবে যান। প্রতিটি রিপোর্টে দেখা যাবে সেটি অপেক্ষায়, চলছে, না সমাধান হয়েছে।",
    },
  },
];

const TECHNICIAN_TOPICS: readonly Topic[] = [
  {
    keywords: ['repair', 'fix', 'tip', 'how', 'মেরামত', 'ঠিক', 'টিপস'],
    answer: {
      en: 'Switch the machine off and let it cool before you touch it. Check the needle and the motor belt first, because they break most often. These are only suggestions.',
      bn: 'হাত দেওয়ার আগে মেশিন বন্ধ করে ঠান্ডা হতে দিন। আগে সুই আর মোটর বেল্ট দেখুন, কারণ এগুলো সবচেয়ে বেশি নষ্ট হয়। এগুলো শুধু পরামর্শ।',
    },
  },
  {
    keywords: ['cost', 'part', 'money', 'receipt', 'খরচ', 'দাম', 'যন্ত্রাংশ', 'রসিদ'],
    answer: {
      en: "After the repair, open the job and tap 'Send receipt'. Write the part, the amount and the reason. If the amount is over the limit, the owner decides.",
      bn: "মেরামতের পর কাজটি খুলে 'রসিদ পাঠান' বোতামে চাপ দিন। যন্ত্রাংশ, টাকার পরিমাণ আর কারণ লিখুন। সীমার বেশি হলে মালিক সিদ্ধান্ত নেবেন।",
    },
  },
  {
    keywords: ['accept', 'start', 'status', 'job', 'কাজ', 'শুরু', 'গ্রহণ'],
    answer: {
      en: "Open the job and tap 'Accept'. Then move it to 'In progress', and to 'Resolved' when the machine works again.",
      bn: "কাজটি খুলে 'গ্রহণ করুন' চাপুন। তারপর 'চলছে' করুন, আর মেশিন ঠিক হলে 'সমাধান' করুন।",
    },
  },
];

const FALLBACK: Record<ChatRole, Words> = {
  worker: {
    en: 'I can help with reporting a problem and checking its status. Try asking about one of those.',
    bn: 'আমি সমস্যা জানানো আর রিপোর্টের অবস্থা নিয়ে সাহায্য করতে পারি। এর একটি নিয়ে প্রশ্ন করুন।',
  },
  technician: {
    en: 'I can help with repair tips, repair costs and the steps of a job. Try asking about one of those.',
    bn: 'আমি মেরামতের টিপস, মেরামতের খরচ আর কাজের ধাপ নিয়ে সাহায্য করতে পারি। এর একটি নিয়ে প্রশ্ন করুন।',
  },
};

/** The first answer whose keyword is in the question, or the fallback for that role. */
export function chatbotAnswer(role: ChatRole, question: string): Words {
  const text = question.trim().toLowerCase();
  const topics = role === 'worker' ? WORKER_TOPICS : TECHNICIAN_TOPICS;
  const found = topics.find((topic) => topic.keywords.some((word) => text.includes(word)));
  return found ? found.answer : FALLBACK[role];
}
