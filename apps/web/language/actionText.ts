// apps/web/language/actionText.ts
//
// The sentences on the chatbot's "Yes or No" card, in English and Bangla. Words
// in {curly brackets} are filled in (data/assistantActions.ts).

import type { WebAction, Language } from '@garmentpulse/shared';

type Key = WebAction['kind'] | 'take_worker_machine' | 'code' | 'seat';

const TEXT: Record<Key, Record<Language, string>> = {
  assign_technician: {
    en: 'Send {technician} to {machine}',
    bn: '{machine}-এ {technician}-কে পাঠানো',
  },
  record_expense: {
    en: 'Record the repair cost of {amount} taka for {machine}',
    bn: '{machine}-এর {amount} টাকার মেরামত খরচ রেকর্ড করা',
  },
  add_floor: {
    en: 'Add floor {floor_number}{name}',
    bn: '{floor_number} নম্বর ফ্লোর যোগ করা{name}',
  },
  rename_floor: {
    en: 'Rename floor {floor_number} to "{name}"',
    bn: '{floor_number} নম্বর ফ্লোরের নাম "{name}" করা',
  },
  remove_floor: { en: 'Remove floor {floor_number}', bn: '{floor_number} নম্বর ফ্লোর সরানো' },
  add_machine_type: { en: 'Add the machine type "{name}"', bn: '"{name}" মেশিনের ধরন যোগ করা' },
  rename_machine_type: {
    en: 'Rename the machine type "{old_name}" to "{name}"',
    bn: '"{old_name}" ধরনের নাম "{name}" করা',
  },
  remove_machine_type: {
    en: 'Remove the machine type "{name}"',
    bn: '"{name}" মেশিনের ধরন সরানো',
  },
  add_machine: {
    en: 'Add the machine "{name}" ({type}) on floor {floor_number}',
    bn: '{floor_number} নম্বর ফ্লোরে "{name}" ({type}) মেশিন যোগ করা',
  },
  update_machine: {
    en: 'Change "{machine}": name "{name}", type {type}, floor {floor_number}',
    bn: '"{machine}" বদলানো: নাম "{name}", ধরন {type}, ফ্লোর {floor_number}',
  },
  remove_machine: {
    en: 'Remove "{machine}". A worker who has it will need another machine',
    bn: '"{machine}" সরানো। যে কর্মীর এটি আছে তার আরেকটি মেশিন লাগবে',
  },
  restore_machine: { en: 'Bring back "{machine}"', bn: '"{machine}" ফিরিয়ে আনা' },
  delete_machine: {
    en: 'Delete "{machine}" FOR EVER. This cannot be undone. A worker who has it will need another machine',
    bn: '"{machine}" চিরতরে মোছা। এটি আর ফেরানো যাবে না। যে কর্মীর এটি আছে তার আরেকটি মেশিন লাগবে',
  },
  set_worker_machine: {
    en: 'Give {worker} the machine "{machine}"',
    bn: '{worker}-কে "{machine}" মেশিন দেওয়া',
  },
  take_worker_machine: {
    en: 'Take the machine away from {worker}',
    bn: '{worker}-এর কাছ থেকে মেশিন সরানো',
  },
  add_part_type: { en: 'Add the part "{name}"', bn: '"{name}" পার্টস যোগ করা' },
  set_part_limit: {
    en: 'Set the limit for {part} to {amount} taka',
    bn: '{part}-এর সীমা {amount} টাকা করা',
  },
  code: { en: 'code', bn: 'কোড' },
  seat: { en: 'seat', bn: 'সিট' },
};

export const actionText = (key: Key, language: Language) => TEXT[key][language];
