// apps/web/auth/fakeAuth.ts
//
// A FAKE login, used until Sakib's real backend exists. It looks up the email in
// the shared fake people list (FAKE_PEOPLE) and returns that person's profile,
// the same shape the real `get_my_profile()` will return (docs/api-contract.md 4.1).
//
// Fake rules (only for building screens):
//   - Any password works, as long as it is not empty.
//   - An email of the other website role (manager on the owner login, or the
//     owner on the manager login) fails with NOT_AUTHENTICATED.
//   - Accounts made on the sign-up page can log in too (see fakeAccounts.ts).
//   - A worker or technician email fails with WRONG_PLATFORM, because they use
//     the phone app and not the website.
//
// Failures throw an Error whose message is an error code from the contract, exactly
// like the real backend will. The page turns the code into a friendly sentence.
// When the real backend is ready, only this file (and AuthContext) is swapped out.
// Owned by Mithi.

import { FAKE_PEOPLE, FREE_PLAN_LIMITS, PLATFORM_FOR_ROLE } from '@garmentpulse/shared';
import { isFakeBanned } from './fakePeople';
import type { OwnerSignUpInput, Profile, Role } from '@garmentpulse/shared';
import {
  addNewOwner,
  addSignedUpAccount,
  checkInviteCode,
  crossOutInviteCode,
  currentNewOwner,
  listNewOwners,
  listSignedUpAccounts,
  removeNewOwner,
  setCurrentNewOwner,
} from './fakeAccounts';
import { fakeJoinFactory, fakeOwnerAfterLogin } from './fakeFactoryStore';

/** Pretends to wait for the network, so the "Loading" message can be seen. */
const FAKE_DELAY_MS = 400;

export async function fakeLogin(email: string, password: string, loginFor: Role): Promise<Profile> {
  await new Promise((resolve) => setTimeout(resolve, FAKE_DELAY_MS));

  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail === '' || password === '') {
    throw new Error('INVALID_INPUT');
  }

  const person = [...FAKE_PEOPLE, ...listSignedUpAccounts()].find(
    (p) => p.email.toLowerCase() === cleanEmail,
  );
  if (!person) {
    // An owner who has no factory yet goes to onboarding.
    if (loginFor === 'owner' && listNewOwners().some((o) => o.email === cleanEmail)) {
      setCurrentNewOwner(cleanEmail);
      throw new Error('NO_FACTORY');
    }
    throw new Error('NOT_AUTHENTICATED');
  }

  // A banned person cannot sign in (section 4.16). Same message as the real app.
  if (isFakeBanned(person.id)) {
    throw new Error('ACCOUNT_BANNED');
  }

  // Workers and technicians must use the phone app, not the website.
  if (PLATFORM_FOR_ROLE[person.role] !== 'web') {
    throw new Error('WRONG_PLATFORM');
  }

  // The manager login and the owner login are separate doors. An account that
  // belongs to the other door gets the same answer as a wrong password, so the
  // page does not reveal that the other door exists.
  if (person.role !== loginFor) {
    throw new Error('NOT_AUTHENTICATED');
  }

  if (person.role === 'owner') {
    const shown = fakeOwnerAfterLogin(person);
    if (shown) return shown;
    // Removed from their only factory: they are like a new account again.
    if (!listNewOwners().some((o) => o.email === cleanEmail)) {
      addNewOwner({ display_name: person.display_name, email: cleanEmail });
    }
    setCurrentNewOwner(cleanEmail);
    throw new Error('NO_FACTORY');
  }

  return person;
}

/** Sign-up error codes (docs/api-contract.md 4.7). */
export type SignUpErrorCode = 'EMAIL_TAKEN' | 'INVALID_CODE';

export type SignUpInput = {
  fullName: string;
  email: string;
  password: string;
  /** The invite code. It decides the role: nobody picks their own role. */
  code: string;
  /** Only with an owner code: the factory's name. */
  factoryName?: string;
};

/**
 * A FAKE sign-up with an invite code (docs/api-contract.md 4.7). Steps, in order:
 * the code must be good (INVALID_CODE), its role must belong to the website
 * (WRONG_PLATFORM for worker and technician codes), the email must be new
 * (EMAIL_TAKEN). The code is crossed out after use. Owners never sign up.
 */
export async function fakeSignUp(input: SignUpInput): Promise<Profile> {
  await new Promise((resolve) => setTimeout(resolve, FAKE_DELAY_MS));

  const fullName = input.fullName.trim();
  const email = input.email.trim().toLowerCase();
  if (fullName === '' || !email.includes('@') || input.password.length < 6) {
    throw new Error('INVALID_INPUT');
  }

  const role = checkInviteCode(input.code);
  if (role === null) throw new Error('INVALID_CODE' satisfies SignUpErrorCode);
  if (PLATFORM_FOR_ROLE[role] !== 'web') throw new Error('WRONG_PLATFORM');
  if ((role === 'owner') !== Boolean(input.factoryName?.trim())) {
    throw new Error('INVALID_CODE' satisfies SignUpErrorCode);
  }

  const taken = [...FAKE_PEOPLE, ...listSignedUpAccounts()].some(
    (p) => p.email.toLowerCase() === email,
  );
  if (taken) throw new Error('EMAIL_TAKEN' satisfies SignUpErrorCode);

  if (role === 'owner') {
    const newOwner: Profile = { id: `u-new-${Date.now()}`, display_name: fullName, email, role };
    const joined = fakeJoinFactory(newOwner, input.factoryName ?? '', input.code);
    addSignedUpAccount(joined);
    return joined;
  }

  crossOutInviteCode(input.code);
  const profile: Profile = { id: `u-new-${Date.now()}`, display_name: fullName, email, role };
  addSignedUpAccount(profile);
  return profile;
}

/**
 * A FAKE owner account (docs/api-contract.md 4.10): no factory yet. Only the
 * account is pretended.
 */
export async function fakeSignUpOwner(input: OwnerSignUpInput): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, FAKE_DELAY_MS));

  const fullName = input.fullName.trim();
  const email = input.email.trim().toLowerCase();
  if (fullName === '' || !email.includes('@') || input.password.length < 6) {
    throw new Error('INVALID_INPUT');
  }

  const taken =
    [...FAKE_PEOPLE, ...listSignedUpAccounts()].some((p) => p.email.toLowerCase() === email) ||
    listNewOwners().some((o) => o.email === email);
  if (taken) throw new Error('EMAIL_TAKEN' satisfies SignUpErrorCode);

  addNewOwner({ display_name: fullName, email });
  setCurrentNewOwner(email);
}

export function fakeHasOwnerAccount(): boolean {
  return currentNewOwner() !== null;
}

export function fakeLogOutOwnerAccount(): void {
  setCurrentNewOwner(null);
}

export type NewFactoryInput = { factoryName: string; location: string; phone: string };

/**
 * A FAKE factory creation. The screens still show the shared demo data, while
 * the real backend gives a new factory an empty one.
 */
export async function fakeCreateFactory(input: NewFactoryInput): Promise<Profile> {
  await new Promise((resolve) => setTimeout(resolve, FAKE_DELAY_MS));

  const owner = currentNewOwner();
  if (!owner) throw new Error('NOT_AUTHENTICATED');
  const name = input.factoryName.trim();
  if (name === '' || input.location.trim() === '' || input.phone.trim() === '') {
    throw new Error('INVALID_INPUT');
  }

  const profile: Profile = {
    id: `u-new-${Date.now()}`,
    display_name: owner.display_name,
    email: owner.email,
    role: 'owner',
    factory: { id: `f-new-${Date.now()}`, name, plan: 'free', limits: FREE_PLAN_LIMITS },
  };
  addSignedUpAccount(profile);
  removeNewOwner(owner.email);
  setCurrentNewOwner(null);
  return profile;
}

/** A FAKE account with no factory joins one with an owner code. */
export async function fakeJoinAsNewOwner(name: string, code: string): Promise<Profile> {
  const owner = currentNewOwner();
  if (!owner) throw new Error('NOT_AUTHENTICATED');
  const profile = fakeJoinFactory(
    { id: `u-new-${Date.now()}`, ...owner, role: 'owner' },
    name,
    code,
  );
  addSignedUpAccount(profile);
  removeNewOwner(owner.email);
  setCurrentNewOwner(null);
  return profile;
}
