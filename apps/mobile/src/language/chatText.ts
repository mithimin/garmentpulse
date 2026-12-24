// apps/mobile/src/language/chatText.ts
//
// The words on the chat screen for workers and technicians (GP-54, GP-55): the tab
// name, the first message, the box to type in, the note that answers are only
// suggestions, and the words for work the chatbot offers to do (with Yes and No). Bangla words are drafts that a Bangla speaker still needs to check.

import type { Language, PhoneAction } from '@garmentpulse/shared';

type Words = Record<Language, string>;

export const CHAT_TEXT: Record<
  | 'tabLabel'
  | 'title'
  | 'greeting'
  | 'placeholder'
  | 'send'
  | 'suggestionNote'
  | 'thinking'
  | 'busy'
  | 'unavailable'
  | 'goReport',
  Words
> = {
  tabLabel: { en: 'Help', bn: 'সাহায্য' },
  title: { en: 'Help chat', bn: 'সাহায্যের চ্যাট' },
  greeting: {
    en: 'Hello! Ask me a question, or tell me what to do. I will ask you before I do it.',
    bn: 'নমস্কার! প্রশ্ন করুন, অথবা কী করতে হবে বলুন। করার আগে আমি আপনাকে জিজ্ঞাসা করব।',
  },
  placeholder: { en: 'Type your question', bn: 'আপনার প্রশ্ন লিখুন' },
  send: { en: 'Send', bn: 'পাঠান' },
  suggestionNote: {
    en: 'An AI writes these answers. They can be wrong. Do not type names or phone numbers.',
    bn: 'উত্তরগুলো এআই লেখে। ভুল হতে পারে। নাম বা ফোন নম্বর লিখবেন না।',
  },
  thinking: { en: 'Thinking...', bn: 'ভাবছি...' },
  busy: {
    en: 'Too many questions. Please try again later.',
    bn: 'অনেক বেশি প্রশ্ন হয়েছে। পরে আবার চেষ্টা করুন।',
  },
  unavailable: {
    en: 'The helper cannot answer right now. Please try again.',
    bn: 'এখন উত্তর দেওয়া যাচ্ছে না। আবার চেষ্টা করুন।',
  },
  goReport: { en: 'Report a problem', bn: 'সমস্যা রিপোর্ট করুন' },
};

/** One sentence for each piece of work. Words in {curly brackets} are filled in. */
export const CHAT_ACTION_TEXT: Record<PhoneAction['kind'], Words> = {
  create_report: {
    en: 'Report a problem on {machine}: "{description}"',
    bn: '{machine}-এর সমস্যা জানানো: "{description}"',
  },
  accept_job: { en: 'Accept the job on {machine}', bn: '{machine}-এর কাজটি নেওয়া' },
  update_job_status: {
    en: 'Change the job on {machine} to: {status}',
    bn: '{machine}-এর কাজের অবস্থা বদলে করা: {status}',
  },
  submit_expense: {
    en: 'Send a repair cost for {machine}: {part}, {amount} taka, for "{reason}"',
    bn: '{machine}-এর মেরামত খরচ পাঠানো: {part}, {amount} টাকা, কারণ "{reason}"',
  },
};

/** The words around the Yes and No buttons. */
export const CHAT_CONFIRM_TEXT = {
  yes: { en: 'Yes, do it', bn: 'হ্যাঁ, করুন' },
  no: { en: 'No', bn: 'না' },
  doing: { en: 'Doing it...', bn: 'করা হচ্ছে...' },
  done: { en: 'Done.', bn: 'হয়ে গেছে।' },
  part: { en: 'Only part of it was done.', bn: 'কিছু অংশ হয়েছে, সব নয়।' },
  notDone: { en: 'Not done.', bn: 'করা হয়নি।' },
  badInput: {
    en: 'Some details are not right. Please tell me again.',
    bn: 'কিছু তথ্য ঠিক নেই। আবার বলুন।',
  },
} satisfies Record<string, Words>;
