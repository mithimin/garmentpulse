// apps/mobile/src/language/chatText.ts
//
// The words on the chat screen for workers and technicians (GP-54, GP-55): the tab
// name, the first message, the box to type in, and the note that answers are only
// suggestions. Bangla words are drafts that a Bangla speaker still needs to check.

import type { Language } from '@garmentpulse/shared';

type Words = Record<Language, string>;

export const CHAT_TEXT: Record<
  'tabLabel' | 'title' | 'greeting' | 'placeholder' | 'send' | 'suggestionNote',
  Words
> = {
  tabLabel: { en: 'Help', bn: 'সাহায্য' },
  title: { en: 'Help chat', bn: 'সাহায্যের চ্যাট' },
  greeting: {
    en: 'Hello! Ask me a question and I will try to help.',
    bn: 'নমস্কার! একটি প্রশ্ন করুন, আমি সাহায্য করার চেষ্টা করব।',
  },
  placeholder: { en: 'Type your question', bn: 'আপনার প্রশ্ন লিখুন' },
  send: { en: 'Send', bn: 'পাঠান' },
  suggestionNote: {
    en: 'These are only suggestions. They do not change anything.',
    bn: 'এগুলো শুধু পরামর্শ। কিছু বদলায় না।',
  },
};
