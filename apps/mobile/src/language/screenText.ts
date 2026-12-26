// apps/mobile/src/language/screenText.ts
//
// The words on this app's own screens, in English and Bangla: button names,
// field labels, and the friendly sentences for error codes.
// (Words for statuses, free/busy and roles do NOT go here. They come from
// `labels.ts` in @garmentpulse/shared, so the phone and the website agree.)
//
// DRAFT: the Bangla sentences below are a first suggestion and should be read by
// a Bangla speaker on the team before release.
// Owned by Rubaiya.

import type { ApiErrorCode, ErrorCode, Language, Role } from '@garmentpulse/shared';
import { ROLE_LABELS, UNKNOWN_ERROR } from '@garmentpulse/shared';

type Words = Record<Language, string>;

export const LOGIN_TEXT = {
  appName: { en: 'GarmentPulse', bn: 'গার্মেন্টপালস' },
  /** The app name in two parts, so "Pulse" can be drawn in blue on the login screen. */
  appNameFirst: { en: 'Garment', bn: 'গার্মেন্ট' },
  appNameSecond: { en: 'Pulse', bn: 'পালস' },
  tagline: { en: 'For workers and technicians', bn: 'শ্রমিক ও টেকনিশিয়ানদের জন্য' },
  roleLabel: { en: 'I am a', bn: 'আমি একজন' },
  /** Shown when the chosen role (worker/technician) does not match the account. */
  roleMismatch: {
    en: 'This account is for the other role. Please choose the other button above.',
    bn: 'এই অ্যাকাউন্টটি অন্য ভূমিকার। অনুগ্রহ করে উপরের অন্য বোতামটি বেছে নিন।',
  },
  emailLabel: { en: 'Email', bn: 'ইমেইল' },
  emailHint: { en: 'name@example.com', bn: 'name@example.com' },
  passwordLabel: { en: 'Password', bn: 'পাসওয়ার্ড' },
  passwordHint: { en: 'Type your password', bn: 'আপনার পাসওয়ার্ড লিখুন' },
  loginButton: { en: 'Log in', bn: 'লগ ইন' },
  loading: { en: 'Loading…', bn: 'লোড হচ্ছে…' },
  /** The link under the login button that opens the sign-up screen. */
  noAccount: { en: 'New here?', bn: 'নতুন?' },
  goToSignUp: { en: 'Sign up with a code', bn: 'কোড দিয়ে সাইন আপ করুন' },
  /** The small word between the login button and the sign-up link. */
  or: { en: 'or', bn: 'অথবা' },
  /** The line at the bottom of the login card (draft Bangla, needs a Bangla speaker). */
  secure: { en: 'Secure & Confidential', bn: 'নিরাপদ ও গোপনীয়' },
  showPassword: { en: 'Show password', bn: 'পাসওয়ার্ড দেখান' },
  hidePassword: { en: 'Hide password', bn: 'পাসওয়ার্ড লুকান' },
  /** The link under the password box that opens "Forgot password". */
  forgotLink: { en: 'Forgot password?', bn: 'পাসওয়ার্ড ভুলে গেছেন?' },
} satisfies Record<string, Words>;

/** Words on the "Forgot password" screen (draft Bangla, needs a Bangla speaker). */
export const FORGOT_TEXT = {
  title: { en: 'Forgot your password?', bn: 'পাসওয়ার্ড ভুলে গেছেন?' },
  emailHelp: {
    en: 'Type your email. We will send you a code to make a new password.',
    bn: 'আপনার ইমেইল লিখুন। নতুন পাসওয়ার্ড বানানোর জন্য একটি কোড পাঠানো হবে।',
  },
  sendCode: { en: 'Send code', bn: 'কোড পাঠান' },
  codeSent: {
    en: 'If this email has an account, a code has been sent. Check your inbox and type the code below.',
    bn: 'এই ইমেইলের অ্যাকাউন্ট থাকলে একটি কোড পাঠানো হয়েছে। ইনবক্স দেখে নিচে কোডটি লিখুন।',
  },
  codeLabel: { en: 'Code from the email', bn: 'ইমেইলের কোড' },
  newPasswordLabel: { en: 'New password', bn: 'নতুন পাসওয়ার্ড' },
  newPasswordHint: { en: 'At least 6 letters or numbers', bn: 'কমপক্ষে ৬টি অক্ষর বা সংখ্যা' },
  savePassword: { en: 'Save password', bn: 'পাসওয়ার্ড সেভ করুন' },
  passwordChanged: {
    en: 'Your password is changed. Log in with it now.',
    bn: 'পাসওয়ার্ড বদলানো হয়েছে। এখন নতুন পাসওয়ার্ড দিয়ে লগ ইন করুন।',
  },
  backToLogin: { en: 'Back to login', bn: 'লগ ইনে ফিরে যান' },
} satisfies Record<string, Words>;

/** The one sentence that is special to "Forgot password". Other codes use ERROR_TEXT. */
export const FORGOT_ERROR_TEXT: Partial<Record<ApiErrorCode, Words>> = {
  INVALID_CODE: {
    en: 'That code is wrong or too old. Check the email, or go back and ask for a new code.',
    bn: 'এই কোডটি ভুল বা পুরনো। ইমেইল দেখে নিন, অথবা ফিরে গিয়ে নতুন কোড চান।',
  },
  INVALID_INPUT: {
    en: 'Please fill in every box. The new password needs at least 6 letters or numbers.',
    bn: 'সবগুলো ঘর পূরণ করুন। নতুন পাসওয়ার্ডে কমপক্ষে ৬টি অক্ষর বা সংখ্যা লাগবে।',
  },
};

/** Words on the sign-up screen (name, email, password and invite code). */
export const SIGNUP_TEXT = {
  title: { en: 'Create your account', bn: 'আপনার অ্যাকাউন্ট খুলুন' },
  intro: {
    en: 'Ask your manager for an invite code, then choose Worker or Technician to match the code.',
    bn: 'আপনার ম্যানেজারের কাছ থেকে একটি কোড নিন, তারপর কোডের সাথে মিলিয়ে শ্রমিক বা টেকনিশিয়ান বেছে নিন।',
  },
  nameLabel: { en: 'Full name', bn: 'পুরো নাম' },
  nameHint: { en: 'Type your full name', bn: 'আপনার পুরো নাম লিখুন' },
  // Optional box: the name in Bangla letters (Bangla words are a draft for a Bangla speaker).
  nameBnLabel: { en: 'Your name in Bangla (optional)', bn: 'বাংলায় আপনার নাম (ঐচ্ছিক)' },
  nameBnHint: { en: 'You can leave this empty', bn: 'চাইলে ফাঁকা রাখতে পারেন' },
  passwordHint: { en: 'At least 6 letters', bn: 'কমপক্ষে ৬টি অক্ষর' },
  codeLabel: { en: 'Invite code', bn: 'আমন্ত্রণ কোড' },
  codeHint: { en: 'The code from your manager', bn: 'ম্যানেজারের দেওয়া কোড' },
  signUpButton: { en: 'Sign up', bn: 'সাইন আপ' },
  haveAccount: { en: 'Already have an account?', bn: 'আগেই অ্যাকাউন্ট আছে?' },
  goToLogin: { en: 'Log in', bn: 'লগ ইন' },
} satisfies Record<string, Words>;

/** Sentence for when the invite code is for the other role than the chosen button. */
export const codeIsFor = (role: Role): Words => {
  const word = ROLE_LABELS[role];
  return {
    en: `This code is for a ${word.en}. Please choose ${word.en} above.`,
    bn: `এই কোডটি ${word.bn}-এর জন্য। অনুগ্রহ করে উপরে ${word.bn} বেছে নিন।`,
  };
};

/**
 * Friendly sentences for the errors a sign-up can give. INVALID_CODE and
 * EMAIL_TAKEN are not in the shared ERROR_CODES list yet (Sakib's note), so this
 * is a small separate table. Anything not listed uses ERROR_TEXT.UNKNOWN.
 */
export const SIGNUP_ERROR_TEXT: Partial<Record<ApiErrorCode, Words>> = {
  INVALID_CODE: {
    en: 'That code is wrong, already used or too old. Ask your manager for a new code.',
    bn: 'এই কোডটি ভুল, আগেই ব্যবহার হয়েছে বা পুরনো। ম্যানেজারের কাছ থেকে নতুন কোড নিন।',
  },
  EMAIL_TAKEN: {
    en: 'This email already has an account. Please log in.',
    bn: 'এই ইমেইল দিয়ে আগেই একটি অ্যাকাউন্ট খোলা হয়েছে। লগ ইন পেজে যান।',
  },
  USER_LIMIT_REACHED: {
    en: 'This factory has reached the limit of its free plan. Ask your manager or the owner.',
    bn: 'এই ফ্যাক্টরি ফ্রি প্ল্যানের সীমায় পৌঁছে গেছে। ম্যানেজার বা মালিকের সাথে কথা বলুন।',
  },
  WRONG_PLATFORM: {
    en: 'This code is for the website. The phone app is for workers and technicians.',
    bn: 'এই কোডটি ওয়েবসাইটের জন্য। ফোন অ্যাপ শ্রমিক ও টেকনিশিয়ানদের জন্য।',
  },
  INVALID_INPUT: {
    en: 'Please type your name, a real email and a password of at least 6 letters.',
    bn: 'অনুগ্রহ করে নাম, সঠিক ইমেইল ও কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড লিখুন।',
  },
};

/** Words on the worker screens (tabs, report form, report list and detail). */
export const WORKER_TEXT = {
  tabHome: { en: 'Home', bn: 'হোম' },
  tabReport: { en: 'Report', bn: 'রিপোর্ট' },
  tabMyReports: { en: 'My reports', bn: 'আমার রিপোর্ট' },

  homeHello: { en: 'Hello', bn: 'হ্যালো' },
  homeIntro: {
    en: 'If a machine is broken, tell us here. A technician will be sent to fix it.',
    bn: 'কোনো মেশিন নষ্ট হলে এখানে জানান। ঠিক করতে একজন টেকনিশিয়ান পাঠানো হবে।',
  },
  homeReportButton: { en: 'Report a problem', bn: 'সমস্যা জানান' },
  homeLatestTitle: { en: 'Your latest report', bn: 'আপনার সর্বশেষ রিপোর্ট' },
  homeNoReports: {
    en: 'You have not reported anything yet.',
    bn: 'আপনি এখনো কোনো রিপোর্ট করেননি।',
  },
  logoutButton: { en: 'Log out', bn: 'লগ আউট' },

  reportTitle: { en: 'Report a problem', bn: 'সমস্যা জানান' },
  machineLabel: { en: 'Which machine?', bn: 'কোন মেশিন?' },
  machineHint: { en: 'Choose a machine', bn: 'একটি মেশিন বেছে নিন' },
  machineMissing: { en: 'Choose a machine first.', bn: 'আগে একটি মেশিন বেছে নিন।' },
  descriptionLabel: { en: 'What is wrong?', bn: 'সমস্যাটি কী?' },
  descriptionHint: {
    en: 'For example: the needle keeps breaking',
    bn: 'যেমন: সুই বারবার ভেঙে যাচ্ছে',
  },
  descriptionMissing: {
    en: 'Write a few words about the problem.',
    bn: 'সমস্যাটি নিয়ে কয়েকটি কথা লিখুন।',
  },
  descriptionTooLong: {
    en: 'This is too long. Please use 500 letters or fewer.',
    bn: 'লেখাটি খুব বড়। ৫০০ অক্ষর বা তার কম লিখুন।',
  },
  sendButton: { en: 'Send report', bn: 'রিপোর্ট পাঠান' },
  sending: { en: 'Sending…', bn: 'পাঠানো হচ্ছে…' },
  sentTitle: { en: 'Report sent', bn: 'রিপোর্ট পাঠানো হয়েছে' },
  sentBody: {
    en: 'The manager can now see it. You can follow it in My reports.',
    bn: 'ম্যানেজার এখন এটি দেখতে পারবেন। আমার রিপোর্টে এর অবস্থা দেখুন।',
  },
  sentViewButton: { en: 'See my reports', bn: 'আমার রিপোর্ট দেখুন' },
  sentAnotherButton: { en: 'Report another problem', bn: 'আরেকটি সমস্যা জানান' },
  closeButton: { en: 'Close', bn: 'বন্ধ করুন' },

  myReportsTitle: { en: 'My reports', bn: 'আমার রিপোর্ট' },
  myReportsEmpty: { en: 'You have no reports yet.', bn: 'আপনার এখনো কোনো রিপোর্ট নেই।' },
  olderReportsTitle: { en: 'Report history', bn: 'আগের রিপোর্ট' },
  detailTitle: { en: 'Report details', bn: 'রিপোর্টের বিবরণ' },
  back: { en: 'Back', bn: 'ফিরে যান' },
  problemLabel: { en: 'Problem', bn: 'সমস্যা' },
  reportedAtLabel: { en: 'Reported', bn: 'রিপোর্টের সময়' },
  technicianLabel: { en: 'Technician', bn: 'টেকনিশিয়ান' },
  noTechnicianYet: {
    en: 'Nobody is assigned yet. Your report is waiting in the queue.',
    bn: 'এখনো কাউকে দেওয়া হয়নি। আপনার রিপোর্ট সারিতে অপেক্ষা করছে।',
  },
  progressLabel: { en: 'Progress', bn: 'অগ্রগতি' },
  loadingList: { en: 'Loading…', bn: 'লোড হচ্ছে…' },
} satisfies Record<string, Words>;

/** Words on the technician screens (tabs, job list, job page, history). */
export const TECH_TEXT = {
  tabJobs: { en: 'Jobs', bn: 'কাজ' },
  tabHistory: { en: 'History', bn: 'ইতিহাস' },

  jobsTitle: { en: 'My jobs', bn: 'আমার কাজ' },
  historyTitle: { en: 'Past jobs', bn: 'আগের কাজ' },
  jobTitle: { en: 'Job details', bn: 'কাজের বিবরণ' },

  hello: { en: 'Hello', bn: 'হ্যালো' },
  youAre: { en: 'You are', bn: 'আপনি এখন' },
  freeHint: {
    en: 'No open job. Waiting for the manager.',
    bn: 'এখন কোনো বাকি কাজ নেই। ম্যানেজারের অপেক্ষায়।',
  },
  busyHint: { en: 'You have a job to finish.', bn: 'আপনার একটি কাজ শেষ করা বাকি।' },
  noJobs: { en: 'You have no open jobs right now.', bn: 'এখন কোনো বাকি কাজ নেই' },
  noHistory: { en: 'You have no finished jobs yet.', bn: 'আপনার এখনো কোনো শেষ করা কাজ নেই।' },
  needsAccept: { en: 'New: please accept', bn: 'নতুন: কাজটি নিন' },
  logoutButton: { en: 'Log out', bn: 'লগ আউট' },

  reportedByLabel: { en: 'Reported by', bn: 'রিপোর্ট করেছেন' },
  problemLabel: { en: 'Problem', bn: 'সমস্যা' },
  reportedAtLabel: { en: 'Reported', bn: 'রিপোর্টের সময়' },
  acceptedAtLabel: { en: 'Accepted', bn: 'কাজ নেওয়া হয়েছে' },
  notAcceptedYet: { en: 'Not accepted yet', bn: 'এখনো গ্রহণ করা হয়নি' },
  progressLabel: { en: 'Progress', bn: 'অগ্রগতি' },
  whereLabel: { en: 'Where', bn: 'কোথায়' },
  nextJob: { en: 'Next', bn: 'পরের কাজ' },
  downFor: { en: 'Down for', bn: 'বন্ধ আছে' },
  currentJob: { en: 'You are working on', bn: 'আপনি এখন করছেন' },
  stepAssigned: { en: 'Assigned to you', bn: 'আপনাকে দেওয়া হয়েছে' },
  youWorking: { en: 'You are working on it', bn: 'আপনি কাজ করছেন' },
  repairTook: { en: 'Repair took', bn: 'মেরামতে সময় লেগেছে' },

  acceptButton: { en: 'Accept job', bn: 'কাজটি নিন' },
  startButton: { en: 'Start work', bn: 'কাজ শুরু করুন' },
  fixedButton: { en: 'Mark as fixed', bn: 'মেরামত শেষ করুন' },
  working: { en: 'Saving…', bn: 'সংরক্ষণ হচ্ছে…' },
  doneNote: { en: 'This job is finished. Well done!', bn: 'কাজটি শেষ হয়েছে। চমৎকার!' },
} satisfies Record<string, Words>;

/**
 * One friendly sentence for each error code, in both languages.
 * The app never shows a raw code like WRONG_PLATFORM to a person.
 */
export const ERROR_TEXT: Record<ErrorCode | typeof UNKNOWN_ERROR, Words> = {
  ACCOUNT_BANNED: {
    en: 'This account has been blocked. Talk to the manager of your factory.',
    bn: 'এই অ্যাকাউন্ট বন্ধ করা হয়েছে। আপনার কারখানার ব্যবস্থাপকের সাথে কথা বলুন।',
  },
  MACHINE_TAKEN: {
    en: 'This machine already has a worker. Please ask your manager.',
    bn: 'এই মেশিনে আগে থেকেই একজন শ্রমিক আছে। ম্যানেজারকে বলুন।',
  },
  NOT_AUTHENTICATED: {
    en: 'We could not log you in. Check your email and password.',
    bn: 'লগ ইন করা যায়নি। ইমেইল আর পাসওয়ার্ড ঠিক আছে কি না দেখে নিন।',
  },
  WRONG_PLATFORM: {
    en: 'This phone app is for workers and technicians. Please use the website instead.',
    bn: 'এই ফোন অ্যাপ শ্রমিক ও টেকনিশিয়ানদের জন্য। অনুগ্রহ করে ওয়েবসাইট ব্যবহার করুন।',
  },
  NOT_ALLOWED: {
    en: 'You are not allowed to do this.',
    bn: 'আপনার এই কাজটি করার অনুমতি নেই।',
  },
  NOT_FOUND: {
    en: 'We could not find that.',
    bn: 'এটা খুঁজে পাওয়া যায়নি।',
  },
  INVALID_INPUT: {
    en: 'Please type your email and password.',
    bn: 'সব ঘর পূরণ করুন।',
  },
  TECHNICIAN_BUSY: {
    en: 'That technician is busy with another job.',
    bn: 'ওই টেকনিশিয়ান অন্য কাজে ব্যস্ত।',
  },
  REPORT_ALREADY_ASSIGNED: {
    en: 'This report already has a technician.',
    bn: 'এই রিপোর্টের জন্য আগেই একজন টেকনিশিয়ান আছেন।',
  },
  JOB_NOT_ACCEPTED: {
    en: 'Please accept the job first.',
    bn: 'টেকনিশিয়ানকে আগে কাজটি নিতে হবে।',
  },
  JOB_ALREADY_ACCEPTED: {
    en: 'You already accepted this job.',
    bn: 'টেকনিশিয়ান এই কাজটি আগেই নিয়েছেন।',
  },
  INVALID_STATUS_CHANGE: {
    en: 'The status cannot be changed like that.',
    bn: 'স্ট্যাটাস এভাবে বদলানো যাবে না।',
  },
  UNKNOWN: {
    en: 'Something went wrong. Please try again.',
    bn: 'কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।',
  },
};

/**
 * Words on the worker's machine map (floors, rows, the colours, and the report
 * card). Status words "Waiting" and "In progress" come from `labels.ts` in
 * @garmentpulse/shared; "OK" and "Down" are only used on the map, so they live here.
 * DRAFT: the Bangla words need a Bangla speaker to read them.
 */
export const MAP_TEXT = {
  title: { en: 'Machine map', bn: 'মেশিন ম্যাপ' },
  floor: { en: 'Floor', bn: 'ফ্লোর' },
  row: { en: 'Row', bn: 'সারি' },
  machine: { en: 'Machine', bn: 'মেশিন' },
  hint: {
    en: 'Tap a machine that stopped working.',
    bn: 'যে মেশিনটি বন্ধ হয়েছে তাতে ট্যাপ করুন।',
  },
  ok: { en: 'OK', bn: 'ঠিক আছে' },
  down: { en: 'Down', bn: 'বন্ধ' },
  downCount: { en: 'down', bn: 'টি বন্ধ' },
  noneDown: { en: 'All machines OK', bn: 'সব মেশিন ঠিক আছে' },
  downOnFloor: { en: 'A machine on this floor is down', bn: 'এই ফ্লোরের একটি মেশিন বন্ধ' },
  sheetTitle: { en: 'Report this machine', bn: 'এই মেশিনটির কথা জানান' },
  whereLabel: { en: 'Where', bn: 'কোথায়' },
  descriptionLabel: { en: 'What is wrong?', bn: 'কী সমস্যা?' },
  moreLabel: { en: 'Add more words (optional)', bn: 'আরও কিছু লিখুন (ঐচ্ছিক)' },
  problemNeedle: { en: 'Needle broke', bn: 'সুই ভেঙেছে' },
  problemThread: { en: 'Thread keeps breaking', bn: 'সুতা ছিঁড়ে যাচ্ছে' },
  problemNoise: { en: 'Strange noise or smell', bn: 'অদ্ভুত শব্দ বা গন্ধ' },
  problemStart: { en: 'Machine will not start', bn: 'মেশিন চালু হচ্ছে না' },
  descriptionHint: {
    en: 'Type a few words about the problem',
    bn: 'সমস্যাটি কয়েকটি শব্দে লিখুন',
  },
  send: { en: 'Send report', bn: 'রিপোর্ট পাঠান' },
  cancel: { en: 'Cancel', bn: 'বাতিল' },
  close: { en: 'Close', bn: 'বন্ধ করুন' },
  emptyError: {
    en: 'Please pick a problem or type what is wrong.',
    bn: 'অনুগ্রহ করে একটি সমস্যা বেছে নিন বা লিখুন কী হয়েছে।',
  },
  sentNote: {
    en: 'Report sent. The machine now shows as down.',
    bn: 'রিপোর্ট পাঠানো হয়েছে। মেশিনটি এখন বন্ধ দেখাচ্ছে।',
  },
  infoDown: {
    en: 'This machine is down. A manager will send a technician.',
    bn: 'এই মেশিনটি বন্ধ। ম্যানেজার একজন টেকনিশিয়ান পাঠাবেন।',
  },
  infoWaiting: {
    en: 'A technician is assigned and will start soon.',
    bn: 'একজন টেকনিশিয়ান নির্ধারিত হয়েছেন এবং শীঘ্রই কাজ শুরু করবেন।',
  },
  infoInProgress: {
    en: 'A technician is fixing this machine now.',
    bn: 'একজন টেকনিশিয়ান এখন এই মেশিনটি ঠিক করছেন।',
  },
  demoButton: { en: 'Demo: a machine stops', bn: 'ডেমো: একটি মেশিন বন্ধ হলো' },
  demoNote: {
    en: 'Demo data. This map is not connected to the backend yet.',
    bn: 'ডেমো তথ্য। এই ম্যাপ এখনো ব্যাকএন্ডের সাথে যুক্ত নয়।',
  },
} satisfies Record<string, Words>;

/**
 * Words under the picture of the worker's own machine on the Home screen.
 * "OK" and "Down" come from MAP_TEXT, and "Technician assigned" from TRACK_TEXT.
 * DRAFT: the Bangla words need a Bangla speaker to read them.
 */
export const MY_MACHINE_TEXT = {
  title: { en: 'My machine', bn: 'আমার মেশিন' },
  fixing: { en: 'Being fixed', bn: 'ঠিক করা হচ্ছে' },
  noMachine: {
    en: 'No machine is assigned to you yet. Please ask your manager.',
    bn: 'এখনো আপনার জন্য কোনো মেশিন ঠিক করা হয়নি। ম্যানেজারকে বলুন।',
  },
  reportButton: { en: 'Report a problem', bn: 'সমস্যা জানান' },
  // one friendly sentence for each look (DRAFT Bangla)
  sentenceOk: { en: 'Your machine is running well.', bn: 'আপনার মেশিন ভালো চলছে।' },
  sentenceDown: {
    en: 'Your report is sent. A manager will send a technician.',
    bn: 'আপনার রিপোর্ট পাঠানো হয়েছে। ম্যানেজার একজন টেকনিশিয়ান পাঠাবেন।',
  },
  sentenceAssigned: { en: 'is coming to fix your machine.', bn: 'আপনার মেশিন ঠিক করতে আসছেন।' },
  sentenceAssignedNoName: {
    en: 'A technician is coming to fix your machine.',
    bn: 'একজন টেকনিশিয়ান আপনার মেশিন ঠিক করতে আসছেন।',
  },
  sentenceFixing: { en: 'is fixing your machine now.', bn: 'এখন আপনার মেশিন ঠিক করছেন।' },
  sentenceFixingNoName: {
    en: 'A technician is fixing your machine now.',
    bn: 'একজন টেকনিশিয়ান এখন আপনার মেশিন ঠিক করছেন।',
  },
  // the small badge: "5 days running well"
  runningToday: { en: 'Running well today', bn: 'আজ ভালো চলছে' },
  runningDays: { en: 'days running well', bn: 'দিন ভালো চলছে' },
  runningDay: { en: 'day running well', bn: 'দিন ভালো চলছে' },
} satisfies Record<string, Words>;

/**
 * Words used on both the worker and technician screens: the "no internet" message
 * under a pull-down refresh, and the three-card guide shown the first time.
 * DRAFT: the Bangla words need a Bangla speaker to read them.
 */
// The settings panel opened by the gear icon in the top bar (worker and technician).
export const SETTINGS_TEXT = {
  gearLabel: { en: 'Settings', bn: 'সেটিংস' },
  title: { en: 'Settings', bn: 'সেটিংস' },
  languageTitle: { en: 'Language', bn: 'ভাষা' },
  english: { en: 'English', bn: 'English' },
  bangla: { en: 'বাংলা', bn: 'বাংলা' },
  accountTitle: { en: 'Account', bn: 'অ্যাকাউন্ট' },
  close: { en: 'Close', bn: 'বন্ধ করুন' },
};

// The log-out button in the settings panel and its "are you sure?" question.
export const LOGOUT_TEXT = {
  label: { en: 'Log out', bn: 'লগ আউট' },
  confirmTitle: { en: 'Log out now?', bn: 'এখন লগ আউট করবেন?' },
  confirmBody: {
    en: 'You will need to log in again to see your work.',
    bn: 'আপনার কাজ দেখতে আবার লগ ইন করতে হবে।',
  },
  cancel: { en: 'Stay', bn: 'থাকুন' },
  confirm: { en: 'Log out', bn: 'লগ আউট' },
};

export const COMMON_TEXT = {
  noInternet: {
    en: 'Could not update. Check your internet, then pull down to try again.',
    bn: 'হালনাগাদ করা যায়নি। ইন্টারনেট দেখে নিন, তারপর নিচে টেনে আবার চেষ্টা করুন।',
  },
  guideNext: { en: 'Next', bn: 'পরেরটি' },
  guideDone: { en: 'Got it', bn: 'বুঝেছি' },
  guideSkip: { en: 'Skip', bn: 'বাদ দিন' },
  workerTitle1: { en: 'See your machine', bn: 'আপনার মেশিন দেখুন' },
  workerBody1: {
    en: 'Your own machine is on the Home screen. Its colour shows what is happening.',
    bn: 'হোম স্ক্রিনে আপনার নিজের মেশিন দেখা যায়। রঙ দেখে বোঝা যায় কী হচ্ছে।',
  },
  workerTitle2: { en: 'Report a problem', bn: 'সমস্যা জানান' },
  workerBody2: {
    en: 'If it breaks, press the big button and pick the problem.',
    bn: 'মেশিন নষ্ট হলে বড় বোতাম চেপে সমস্যাটি বেছে নিন।',
  },
  workerTitle3: { en: 'Watch the repair', bn: 'মেরামত দেখুন' },
  workerBody3: {
    en: 'See who is coming and when it is fixed. Pull the screen down to update it.',
    bn: 'কে আসছেন আর কখন ঠিক হলো দেখুন। হালনাগাদ করতে স্ক্রিন নিচে টানুন।',
  },
  techTitle1: { en: 'New jobs', bn: 'নতুন কাজ' },
  techBody1: {
    en: 'A beep plays when a new job comes. The job that waited longest is on top.',
    bn: 'নতুন কাজ এলে বিপ বাজে। সবচেয়ে বেশি অপেক্ষার কাজ সবার উপরে থাকে।',
  },
  techTitle2: { en: 'Find the machine', bn: 'মেশিন খুঁজুন' },
  techBody2: {
    en: 'Each job shows the floor, row and seat, with a small map.',
    bn: 'প্রতিটি কাজে ফ্লোর, সারি ও সিট আর একটি ছোট ম্যাপ দেখা যায়।',
  },
  techTitle3: { en: 'Update the job', bn: 'কাজ আপডেট করুন' },
  techBody3: {
    en: 'Accept the job, start work, then mark it fixed.',
    bn: 'কাজটি নিন, শুরু করুন, তারপর ঠিক হলে জানান।',
  },
} satisfies Record<string, Words>;

/**
 * Words on the worker's live repair tracker (the step-by-step card for the worker's
 * latest report that is not finished yet).
 * DRAFT: the Bangla words need a Bangla speaker to read them.
 */
export const TRACK_TEXT = {
  title: { en: 'Your repair', bn: 'আপনার মেরামত' },
  reported: { en: 'Reported', bn: 'রিপোর্ট করা হয়েছে' },
  assigned: { en: 'Technician assigned', bn: 'টেকনিশিয়ান নির্ধারিত' },
  waitingTech: { en: 'Waiting for a technician', bn: 'টেকনিশিয়ানের অপেক্ষায়' },
  fixing: { en: 'Fixing now', bn: 'এখন ঠিক করা হচ্ছে' },
  notStarted: { en: 'Not started yet', bn: 'এখনো শুরু হয়নি' },
  done: { en: 'Done', bn: 'শেষ' },
  doneDetail: { en: 'The machine is ready', bn: 'মেশিন প্রস্তুত' },
  isWorking: { en: 'is working on it', bn: 'কাজ করছেন' },
  openHint: { en: 'Tap to see the report', bn: 'রিপোর্ট দেখতে ট্যাপ করুন' },
} satisfies Record<string, Words>;

/**
 * Words for the worker's status alert: a short banner that appears on the
 * worker's phone when a report changes (the technician accepts it, starts it,
 * or finishes it). "{machine}" is replaced with the machine's name.
 */
export const ALERT_TEXT = {
  title: { en: 'Update on your report', bn: 'আপনার রিপোর্টের খবর' },
  accepted: {
    en: 'A technician accepted the report for {machine}.',
    bn: '{machine} এর রিপোর্ট একজন টেকনিশিয়ান নিয়েছেন।',
  },
  in_progress: { en: 'Work has started on {machine}.', bn: '{machine} এর কাজ শুরু হয়েছে।' },
  resolved: { en: '{machine} is fixed.', bn: '{machine} মেরামত হয়ে গেছে।' },
  openButton: { en: 'See details', bn: 'বিস্তারিত দেখুন' },
  closeButton: { en: 'Close', bn: 'বন্ধ করুন' },
  // The technician's banner for a new job (the Bangla is a draft for a Bangla speaker to check).
  newJobTitle: { en: 'New job assigned', bn: 'নতুন কাজ দেওয়া হয়েছে' },
  newJob: { en: 'A new job for you: {machine}.', bn: 'আপনার জন্য নতুন কাজ: {machine}।' },
  seeJobButton: { en: 'See job', bn: 'কাজ দেখুন' },
} satisfies Record<string, Words>;

/**
 * Words on the "send a repair cost" screen (docs/api-contract.md section 4.8).
 * A repair cost needs the amount, what it was for, and two photos: the invoice
 * (the bill from the shop) and the receipt (proof of payment).
 */
export const COST_TEXT = {
  partLabel: { en: 'What part was bought?', bn: 'কোন পার্ট কেনা হয়েছে?' },
  partLoading: { en: 'Loading the parts...', bn: 'পার্টের তালিকা আসছে...' },
  needPart: { en: 'Please choose the part.', bn: 'অনুগ্রহ করে পার্টটি বেছে নিন।' },
  sendCostButton: { en: 'Send repair cost', bn: 'মেরামতের খরচ পাঠান' },
  backToJob: { en: 'Back to job', bn: 'কাজের পাতায় ফিরুন' },
  costTitle: { en: 'Repair cost', bn: 'মেরামতের খরচ' },
  costHint: {
    en: 'Check the job details, then write the amount and what the money was for. The manager gets this as the receipt.',
    bn: 'কাজের তথ্য দেখুন, তারপর টাকার পরিমাণ আর কিসের জন্য খরচ লিখুন। ম্যানেজার এটি রসিদ হিসেবে পাবেন।',
  },
  jobDetailsTitle: { en: 'Job details', bn: 'কাজের তথ্য' },
  amountLabel: { en: 'Amount (taka)', bn: 'টাকার পরিমাণ (টাকা)' },
  amountPlaceholder: { en: 'For example 450', bn: 'যেমন 450' },
  reasonLabel: { en: 'What was the money for?', bn: 'টাকাটা কিসের জন্য?' },
  reasonPlaceholder: { en: 'For example: a packet of needles', bn: 'যেমন: একপ্যাকেট সূঁচ' },
  invoiceLabel: { en: 'Invoice photo', bn: 'ইনভয়েসের ছবি' },
  receiptLabel: { en: 'Receipt photo', bn: 'রসিদের ছবি' },
  pickPhoto: { en: 'Choose photo', bn: 'ছবি বাছুন' },
  photoChosen: { en: 'Photo chosen', bn: 'ছবি বাছা হয়েছে' },
  photoMissing: { en: 'No photo yet', bn: 'এখনো ছবি নেই' },
  submitButton: { en: 'Send receipt', bn: 'রসিদ পাঠান' },
  sending: { en: 'Sending…', bn: 'পাঠানো হচ্ছে…' },
  sentApproved: {
    en: 'The cost was sent and is approved.',
    bn: 'খরচ পাঠানো হয়েছে এবং অনুমোদিত হয়েছে।',
  },
  sentWaiting: {
    en: 'The cost was sent. It is over the limit, so the owner must approve it.',
    bn: 'খরচ পাঠানো হয়েছে। সীমার বেশি হওয়ায় মালিককে অনুমোদন দিতে হবে।',
  },
  needAmount: {
    en: 'Please write a valid amount, more than 0.',
    bn: 'সঠিক টাকার পরিমাণ লিখুন, ০ এর বেশি।',
  },
  needReason: { en: 'Please write what the money was for.', bn: 'টাকাটা কিসের জন্য লিখুন।' },
  needBothPhotos: {
    en: 'Please choose both photos. No receipt, no cost.',
    bn: 'দুটি ছবিই বাছুন। রসিদ ছাড়া খরচ পাঠানো যাবে না।',
  },
  photoNotAllowed: {
    en: 'Please choose a JPG or PNG photo that is under 5 MB.',
    bn: '৫ এমবির কম আকারের JPG বা PNG ছবি বাছুন।',
  },
} satisfies Record<string, Words>;

/** Friendly sentences for the repair cost error codes (section 6). */
export const COST_ERROR_TEXT: Partial<Record<ApiErrorCode, Words>> = {
  RECEIPT_REQUIRED: {
    en: 'A photo is missing. Please choose both photos again.',
    bn: 'একটি ছবি নেই। দুটি ছবি আবার বাছুন।',
  },
  JOB_NOT_ACCEPTED: {
    en: 'Please accept the job first.',
    bn: 'আগে কাজটি নিন।',
  },
  INVALID_STATUS_CHANGE: {
    en: 'You can send a cost only after you start the work.',
    bn: 'কাজ শুরু করার পরেই খরচ পাঠানো যাবে।',
  },
  NOT_FOUND: {
    en: 'This job could not be found. Go back and try again.',
    bn: 'এই কাজটি খুঁজে পাওয়া যায়নি। ফিরে গিয়ে আবার চেষ্টা করুন।',
  },
  INVALID_INPUT: {
    en: 'Some details are not right. Please check the amount, the reason and the photos.',
    bn: 'কিছু তথ্য ঠিক নেই। টাকার পরিমাণ, কারণ আর ছবিগুলো দেখুন।',
  },
};

/** Words on the technician's "My costs" tab (draft Bangla, needs a Bangla speaker). */
export const COSTS_LIST_TEXT = {
  tab: { en: 'Costs', bn: 'খরচ' },
  title: { en: 'My costs', bn: 'আমার খরচ' },
  none: { en: 'You have not sent any cost yet.', bn: 'আপনি এখনো কোনো খরচ পাঠাননি।' },
  loading: { en: 'Loading your costs...', bn: 'আপনার খরচ আসছে...' },
  failed: {
    en: 'Could not load your costs. Pull down to try again.',
    bn: 'খরচ আনা যায়নি। আবার চেষ্টা করতে নিচের দিকে টানুন।',
  },
  taka: { en: 'taka', bn: 'টাকা' },
  why: { en: 'Why it was rejected:', bn: 'যে কারণে বাতিল হলো:' },
} satisfies Record<string, Words>;

/** The technician's work summary and earlier repairs on one machine. */
export const HISTORY_TEXT = {
  summaryTitle: { en: 'My work', bn: 'আমার কাজের হিসাব' },
  week: { en: 'Fixed in the last 7 days', bn: 'গত ৭ দিনে ঠিক করেছেন' },
  month: { en: 'Fixed in the last 30 days', bn: 'গত ৩০ দিনে ঠিক করেছেন' },
  average: { en: 'Usual repair time (30 days)', bn: 'গড় মেরামতের সময় (৩০ দিন)' },
  machineTitle: {
    en: 'Your earlier repairs on this machine',
    bn: 'এই মেশিনে আপনার আগের মেরামত',
  },
  machineNone: {
    en: 'You have not repaired this machine before.',
    bn: 'আপনি আগে এই মেশিন মেরামত করেননি।',
  },
} satisfies Record<string, Words>;

/** The words of the "read aloud" button (`components/ReadAloudButton.tsx`). */
export const READ_TEXT = {
  listen: { en: 'Read aloud', bn: 'পড়ে শোনান' },
  stop: { en: 'Stop reading', bn: 'পড়া থামান' },
  noVoice: {
    en: 'This phone has no voice for this language. Add one in the phone settings.',
    bn: 'এই ফোনে এই ভাষার কোনো কণ্ঠ নেই। ফোনের সেটিংস থেকে যোগ করুন।',
  },
} as const;

/** The words of the opening intro (`screens/IntroScreen.tsx`), one title and line per part of the film. */
export const INTRO_TEXT = {
  welcomeTitle: { en: 'Welcome to GarmentPulse', bn: 'GarmentPulse-এ স্বাগতম' },
  welcomeBody: {
    en: 'It helps your factory when a sewing machine breaks.',
    bn: 'সেলাই মেশিন নষ্ট হলে এটি আপনার কারখানাকে সাহায্য করে।',
  },
  brokenTitle: { en: 'A machine stops', bn: 'একটি মেশিন থেমে গেল' },
  brokenBody: {
    en: 'The thread snaps and the work waits.',
    bn: 'সুতা ছিঁড়ে যায়, কাজ আটকে থাকে।',
  },
  reportTitle: { en: 'Report it from your phone', bn: 'ফোন থেকে জানান' },
  reportBody: {
    en: 'The manager sees it and sends a free technician.',
    bn: 'ম্যানেজার দেখে একজন ফাঁকা টেকনিশিয়ান পাঠান।',
  },
  fixedTitle: { en: 'Fixed, and back to work', bn: 'ঠিক হলো, আবার কাজ শুরু' },
  fixedBody: {
    en: 'The technician repairs it and everyone sees the status.',
    bn: 'টেকনিশিয়ান মেরামত করেন, আর সবাই অবস্থা দেখতে পান।',
  },
  skip: { en: 'Skip', bn: 'বাদ দিন' },
  soundOff: { en: 'Turn sound off', bn: 'শব্দ বন্ধ করুন' },
  soundOn: { en: 'Turn sound on', bn: 'শব্দ চালু করুন' },
  again: { en: 'Watch again', bn: 'আবার দেখুন' },
  start: { en: 'Get started', bn: 'শুরু করুন' },
  watch: { en: 'Watch intro', bn: 'পরিচিতি দেখুন' },
} as const;
