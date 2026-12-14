// apps/web/auth/fakePeople.ts
//
// The FAKE version of the People list and the ban button (docs/api-contract.md
// section 4.16). Used only when no real backend is connected. It keeps the list of
// banned people in this browser (localStorage, the same notebook the fake invite
// codes use) and works like the real functions: a manager sees workers and
// technicians, an owner sees managers, and a banned person cannot sign in.
// Owned by Mithi.

import { FAKE_PEOPLE } from '@garmentpulse/shared';
import type { ManagedPerson, Role } from '@garmentpulse/shared';
import { listSignedUpAccounts } from './fakeAccounts';

const KEY = 'gp-fake-banned-people';

function bannedIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const list = JSON.parse(window.localStorage.getItem(KEY) ?? '[]') as string[];
    return new Set(list);
  } catch {
    return new Set();
  }
}

function saveBannedIds(ids: Set<string>): void {
  window.localStorage.setItem(KEY, JSON.stringify([...ids]));
}

/** True when this fake person was banned (fake sign-in refuses them). */
export function isFakeBanned(personId: string): boolean {
  return bannedIds().has(personId);
}

/** The people the caller may ban: workers and technicians for a manager, managers for an owner. */
export function listFakePeople(callerRole: Role): ManagedPerson[] {
  const wanted: Role[] = callerRole === 'owner' ? ['manager'] : ['worker', 'technician'];
  const banned = bannedIds();
  return [...FAKE_PEOPLE, ...listSignedUpAccounts()]
    .filter((p) => wanted.includes(p.role))
    .map((p) => ({
      id: p.id,
      display_name: p.display_name,
      display_name_bn: p.display_name_bn ?? null,
      role: p.role,
      banned: banned.has(p.id),
    }))
    .sort((a, b) => a.display_name.localeCompare(b.display_name));
}

/** Bans or unbans one fake person. Returns the new state, like the real function. */
export function setFakeBanned(personId: string, banned: boolean): { id: string; banned: boolean } {
  const ids = bannedIds();
  if (banned) ids.add(personId);
  else ids.delete(personId);
  saveBannedIds(ids);
  return { id: personId, banned };
}
