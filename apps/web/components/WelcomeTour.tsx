'use client';

// apps/web/components/WelcomeTour.tsx
//
// A short guided demo for a manager or an owner who opens the website for the
// first time. It has one card for the welcome and then one card for EVERY item in
// that role's sidebar, in the same order as the menu, so the person knows what each
// page can do. It is shown in English or Bangla. It opens once per person and is
// remembered in this browser (a flag in local storage, keyed by the person's id).
// The person can skip it at any time. Opening it again from the Settings menu is
// not built yet.
// It only describes the pages. It changes nothing and calls no backend function.
// Owned by Mithi.

import { useEffect, useState } from 'react';
import type { Role } from '@garmentpulse/shared';
import { useAuth } from '../auth/AuthContext';
import { useLanguage } from '../language/LanguageContext';
import { Button } from './Button';
import { Dialog } from './Dialog';

type Card = { title: { en: string; bn: string }; text: { en: string; bn: string } };

// The cards for each role, in the same order as the sidebar. Words are in both
// languages. The Bangla needs a Bangla speaker to check it.
const TOUR: Record<'manager' | 'owner', Card[]> = {
  manager: [
    {
      title: { en: 'Welcome to GarmentPulse', bn: 'গার্মেন্টপালসে স্বাগতম' },
      text: {
        en: 'You manage the repairs of your factory. This tour shows every page in the menu. You can skip it at any time.',
        bn: 'আপনি আপনার কারখানার মেরামত দেখাশোনা করেন। এই ভ্রমণে মেনুর প্রতিটি পাতা দেখানো হবে। যেকোনো সময় বাদ দিতে পারবেন।',
      },
    },
    {
      title: { en: 'Dashboard', bn: 'ড্যাশবোর্ড' },
      text: {
        en: 'The start page. You see new reports, machines in progress, resolved fixes and free technicians. New reports appear live, within 5 seconds.',
        bn: 'শুরুর পাতা। এখানে নতুন রিপোর্ট, চলমান কাজ, আজ সমাধান হওয়া মেরামত আর খালি টেকনিশিয়ান দেখা যায়। নতুন রিপোর্ট ৫ সেকেন্ডের মধ্যে সরাসরি আসে।',
      },
    },
    {
      title: { en: 'Machines', bn: 'মেশিন' },
      text: {
        en: 'The Machine map shows every machine in the factory and its colour: running, down, or being fixed. You can filter it by floor.',
        bn: 'মেশিন মানচিত্রে কারখানার প্রতিটি মেশিন ও তার রং দেখা যায়: চলছে, বন্ধ, বা মেরামত হচ্ছে। ফ্লোর অনুযায়ী ফিল্টার করা যায়।',
      },
    },
    {
      title: { en: 'Invite codes', bn: 'আমন্ত্রণ কোড' },
      text: {
        en: 'Make one-time codes for new workers and technicians. A code works once and ends after 7 days.',
        bn: 'নতুন কর্মী ও টেকনিশিয়ানদের জন্য একবারের কোড বানান। কোড একবার কাজ করে এবং ৭ দিনে শেষ হয়।',
      },
    },
    {
      title: { en: 'Technicians', bn: 'টেকনিশিয়ান' },
      text: {
        en: 'See which technicians are free or busy. Assign a free technician to a waiting report.',
        bn: 'কোন টেকনিশিয়ান খালি বা ব্যস্ত দেখুন। অপেক্ষারত রিপোর্টে একজন খালি টেকনিশিয়ান দিন।',
      },
    },
    {
      title: { en: 'Repair costs', bn: 'মেরামতের খরচ' },
      text: {
        en: 'Technicians send repair costs here. Approved costs wait for you to record them.',
        bn: 'টেকনিশিয়ানরা মেরামতের খরচ এখানে পাঠান। অনুমোদিত খরচ আপনার রেকর্ড করার অপেক্ষায় থাকে।',
      },
    },
    {
      title: { en: 'Factory setup', bn: 'কারখানার বিন্যাস' },
      text: {
        en: 'Add, change or remove floors, machine types and machines. You can also give a machine to a worker.',
        bn: 'ফ্লোর, মেশিনের ধরন আর মেশিন যোগ, বদল বা সরাতে পারবেন। কোনো কর্মীকে মেশিন দিতেও পারবেন।',
      },
    },
    {
      title: { en: 'People', bn: 'মানুষ' },
      text: {
        en: 'See the workers and technicians of your factory. You can ban a person, and a ban cannot be undone.',
        bn: 'আপনার কারখানার কর্মী ও টেকনিশিয়ানদের দেখুন। কাউকে ব্যান করতে পারবেন, এবং ব্যান আর ফেরানো যায় না।',
      },
    },
  ],
  owner: [
    {
      title: { en: 'Welcome to GarmentPulse', bn: 'গার্মেন্টপালসে স্বাগতম' },
      text: {
        en: 'You watch over your factory. This tour shows every page in the menu. You can skip it at any time.',
        bn: 'আপনি আপনার কারখানার দেখাশোনা করেন। এই ভ্রমণে মেনুর প্রতিটি পাতা দেখানো হবে। যেকোনো সময় বাদ দিতে পারবেন।',
      },
    },
    {
      title: { en: 'My factories', bn: 'আমার ফ্যাক্টরিগুলো' },
      text: {
        en: 'At the top of the menu you see your factory name. Tap it to switch to another factory you own, or to create a new one.',
        bn: 'মেনুর ওপরে আপনার ফ্যাক্টরির নাম দেখা যায়। নামে ট্যাপ করলে আপনার অন্য ফ্যাক্টরিতে যেতে পারবেন, বা নতুন একটি খুলতে পারবেন।',
      },
    },
    {
      title: { en: 'Dashboard', bn: 'ড্যাশবোর্ড' },
      text: {
        en: 'Three count boxes show how many reports are waiting, in progress, and resolved.',
        bn: 'তিনটি গণনার ঘর দেখায় কতগুলো রিপোর্ট অপেক্ষায়, চলছে এবং সমাধান হয়েছে।',
      },
    },
    {
      title: { en: 'Reports', bn: 'রিপোর্ট' },
      text: {
        en: 'A read-only list of all reports. You can watch them, but you cannot change them.',
        bn: 'সব রিপোর্টের একটি শুধু-পড়ার তালিকা। আপনি দেখতে পারবেন, কিন্তু বদলাতে পারবেন না।',
      },
    },
    {
      title: { en: 'Repair costs', bn: 'মেরামতের খরচ' },
      text: {
        en: 'Set a limit for each part type. A cost over its limit waits here for your yes or no.',
        bn: 'প্রতিটি যন্ত্রাংশের জন্য একটি সীমা ঠিক করুন। সীমার বেশি খরচ আপনার হ্যাঁ বা না-এর জন্য এখানে অপেক্ষা করে।',
      },
    },
    {
      title: { en: 'Factory setup', bn: 'কারখানার বিন্যাস' },
      text: {
        en: 'Look at the floors, machine types and machines. Only the manager changes the factory layout.',
        bn: 'ফ্লোর, মেশিনের ধরন আর মেশিন দেখুন। কারখানার বিন্যাস শুধু ম্যানেজার বদলান।',
      },
    },
    {
      title: { en: 'Manager codes', bn: 'ম্যানেজার কোড' },
      text: {
        en: 'Make one-time codes for new managers. A code works once and ends after 7 days.',
        bn: 'নতুন ম্যানেজারদের জন্য একবারের কোড বানান। কোড একবার কাজ করে এবং ৭ দিনে শেষ হয়।',
      },
    },
    {
      title: { en: 'People', bn: 'মানুষ' },
      text: {
        en: 'See the managers of your factory. You can ban a manager, and a ban cannot be undone.',
        bn: 'আপনার কারখানার ম্যানেজারদের দেখুন। কোনো ম্যানেজারকে ব্যান করতে পারবেন, এবং ব্যান আর ফেরানো যায় না।',
      },
    },
    {
      title: { en: 'Plan', bn: 'প্ল্যান' },
      text: {
        en: 'Shows whether your factory is on the free or the paid plan, and what the plan allows.',
        bn: 'আপনার কারখানা ফ্রি না পেইড প্ল্যানে আছে, আর প্ল্যানে কী কী সুবিধা আছে তা দেখায়।',
      },
    },
  ],
};

/** The name of the remembered flag for one person. */
function flagKey(personId: string): string {
  return `garmentpulse-web-tour-done:${personId}`;
}

export function WelcomeTour({ role }: { role: Role }) {
  const { profile } = useAuth();
  const { language } = useLanguage();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  // Open once, the first time this person is seen on this device.
  useEffect(() => {
    if (!profile || (role !== 'manager' && role !== 'owner')) return;
    try {
      if (!window.localStorage.getItem(flagKey(profile.id))) setOpen(true);
    } catch {
      // Storage blocked: the tour simply does not remember itself.
    }
  }, [profile, role]);

  if (!open || !profile || (role !== 'manager' && role !== 'owner')) return null;

  const cards = TOUR[role];
  const card = cards[step];
  const isLast = step === cards.length - 1;
  const isBangla = language === 'bn';

  function finish() {
    try {
      if (profile) window.localStorage.setItem(flagKey(profile.id), 'yes');
    } catch {
      // Not remembering is fine: it opens again next time.
    }
    setOpen(false);
  }

  return (
    <Dialog label={isBangla ? 'ঘুরে দেখা' : 'Welcome tour'} onClose={finish}>
      <p>
        {step + 1} / {cards.length}
      </p>
      <h2>{isBangla ? card.title.bn : card.title.en}</h2>
      <p>{isBangla ? card.text.bn : card.text.en}</p>
      <div className="dialog-actions">
        <Button onClick={finish}>{isBangla ? 'বাদ দিন' : 'Skip'}</Button>
        {step > 0 && <Button onClick={() => setStep(step - 1)}>{isBangla ? 'আগে' : 'Back'}</Button>}
        {isLast ? (
          <Button kind="main" onClick={finish}>
            {isBangla ? 'শুরু করুন' : 'Start'}
          </Button>
        ) : (
          <Button kind="main" onClick={() => setStep(step + 1)}>
            {isBangla ? 'পরের' : 'Next'}
          </Button>
        )}
      </div>
    </Dialog>
  );
}
