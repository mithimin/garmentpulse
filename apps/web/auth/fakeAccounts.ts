// apps/web/auth/fakeAccounts.ts
//
// FAKE storage for sign-up, used until Sakib's real backend exists.
// It keeps two small lists in this browser (localStorage, a little notebook the
// browser keeps even after the tab closes):
//   1. accounts that people made on the sign-up page, and
//   2. the invite codes people made (docs/api-contract.md 4.7): 10 letters and
//      numbers, one role each, valid for 7 days.
// A code works ONCE: when someone signs up with it, it is crossed out.
// Passwords are NOT stored (the fake login accepts any password, see fakeAuth.ts).
// When the real backend is ready, this whole file is thrown away.
// Owned by Mithi.

import { ApiError } from '@garmentpulse/shared';
import type { Profile } from '@garmentpulse/shared';

const ACCOUNTS_KEY = 'garmentpulse-web-fake-accounts';
const CODES_KEY = 'garmentpulse-web-fake-invite-codes';

export type InviteRole = 'worker' | 'technician' | 'manager' | 'owner';

/** Same shape as the planned real code (docs/api-contract.md 4.7). */
export type InviteCode = {
  code: string;
  role: InviteRole;
  /** Owner-made codes (owner and manager): the factory they belong to. */
  factory_name?: string;
  created_at: string;
  expires_at: string;
};

function readList<T>(key: string): T[] {
  try {
    const text = window.localStorage.getItem(key);
    const value: unknown = text ? JSON.parse(text) : [];
    return Array.isArray(value) ? (value as T[]) : [];
  } catch {
    return [];
  }
}

function writeList<T>(key: string, list: T[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // Storage blocked: the fake data just will not be remembered.
  }
}

/** Accounts made on the sign-up page (not the built-in fake people). */
export function listSignedUpAccounts(): Profile[] {
  return readList<Profile>(ACCOUNTS_KEY);
}

export function addSignedUpAccount(profile: Profile): void {
  // One account per email: a newer version replaces the old one.
  const others = listSignedUpAccounts().filter((p) => p.email !== profile.email);
  writeList(ACCOUNTS_KEY, [...others, profile]);
}

// A new owner who has not created a factory yet. The list is remembered by the
// browser; who is logged in right now is remembered by the tab.
const OWNERS_KEY = 'garmentpulse-web-fake-new-owners';
const CURRENT_OWNER_KEY = 'garmentpulse-web-fake-current-owner';

export type NewOwner = { display_name: string; email: string };

export function listNewOwners(): NewOwner[] {
  return readList<NewOwner>(OWNERS_KEY);
}

export function addNewOwner(owner: NewOwner): void {
  writeList(OWNERS_KEY, [...listNewOwners(), owner]);
}

export function removeNewOwner(email: string): void {
  writeList(
    OWNERS_KEY,
    listNewOwners().filter((o) => o.email !== email),
  );
}

export function currentNewOwner(): NewOwner | null {
  try {
    const email = window.sessionStorage.getItem(CURRENT_OWNER_KEY);
    return listNewOwners().find((o) => o.email === email) ?? null;
  } catch {
    return null;
  }
}

export function setCurrentNewOwner(email: string | null): void {
  try {
    if (email) window.sessionStorage.setItem(CURRENT_OWNER_KEY, email);
    else window.sessionStorage.removeItem(CURRENT_OWNER_KEY);
  } catch {
    // Storage blocked: the fake login just will not be remembered.
  }
}

/** Letters and numbers for codes: no look-alikes (no 0/O, 1/I/L). */
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 10;
const CODE_LIFETIME_DAYS = 7;

/** Makes the text of a new code, like "K7M2QX9PTB". */
function randomCodeText(): string {
  let text = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    text += CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)];
  }
  return text;
}

/** People may type a code in small letters or with spaces; compare the clean version. */
function cleanCode(code: string): string {
  return code.replace(/\s|-/g, '').toUpperCase();
}

/** Codes nobody has used yet and that have not expired, newest first. */
export function listInviteCodes(): InviteCode[] {
  const now = Date.now();
  return readList<InviteCode>(CODES_KEY).filter((c) => new Date(c.expires_at).getTime() > now);
}

/** The machine ids that an unused, not-expired worker code already holds. */
export function takenFakeMachineIds(): Set<string> {
  const taken = new Set<string>();
  for (const c of readList<InviteCode & { machine_id?: string | null }>(CODES_KEY)) {
    if (c.role === 'worker' && c.machine_id && new Date(c.expires_at).getTime() > Date.now()) {
      taken.add(c.machine_id);
    }
  }
  return taken;
}

/**
 * Makes a new one-time invite code for the given role (valid for 7 days).
 * The same rules as the real backend (docs/api-contract.md 4.7): a worker code
 * needs a machine that no unused worker code holds; other codes take no machine.
 */
export function createInviteCode(
  role: InviteRole,
  machineId?: string | null,
  factoryName?: string,
): InviteCode {
  if (role === 'worker') {
    if (!machineId) throw new ApiError('NOT_FOUND');
    if (takenFakeMachineIds().has(machineId)) throw new ApiError('MACHINE_TAKEN');
  } else if (machineId) {
    throw new ApiError('INVALID_INPUT');
  }
  const now = new Date();
  const expires = new Date(now.getTime() + CODE_LIFETIME_DAYS * 24 * 60 * 60 * 1000);
  const created: InviteCode & { machine_id?: string | null } = {
    code: randomCodeText(),
    role,
    created_at: now.toISOString(),
    expires_at: expires.toISOString(),
    machine_id: role === 'worker' ? machineId : null,
    ...(factoryName ? { factory_name: factoryName } : {}),
  };
  writeList(CODES_KEY, [created, ...listInviteCodes()]);
  return created;
}

/** The role a good code gives, or null if the code is wrong, used or expired. */
export function checkInviteCode(code: string): InviteRole | null {
  const clean = cleanCode(code);
  const found = listInviteCodes().find((c) => c.code === clean);
  return found ? found.role : null;
}

/** Crosses the code out so it cannot be used again. */
export function crossOutInviteCode(code: string): void {
  const clean = cleanCode(code);
  writeList(
    CODES_KEY,
    listInviteCodes().filter((c) => c.code !== clean),
  );
}

/** The factory name a good owner code belongs to, or null. */
export function ownerCodeFactory(code: string): string | null {
  const clean = cleanCode(code);
  const found = listInviteCodes().find((c) => c.code === clean && c.role === 'owner');
  return found?.factory_name ?? null;
}
