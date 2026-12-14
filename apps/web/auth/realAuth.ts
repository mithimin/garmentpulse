// apps/web/auth/realAuth.ts
//
// The REAL login, used when the backend values are filled in (see lib/backend.ts).
// Login is Supabase Auth (email and password), then `get_my_profile()` tells us
// who the person is (docs/api-contract.md 4.1). Same rules as the fake login:
//   - A worker or technician is signed out again with WRONG_PLATFORM.
//   - A manager on the owner login (or the owner on the manager login) is signed
//     out again with NOT_AUTHENTICATED, so the page does not reveal the other door.
//   - An owner account with no factory yet stays logged in and fails with
//     NO_FACTORY (the website's own word), so the login page opens onboarding.
// Failures throw an Error whose message is an error code from the contract.
// Owned by Mithi.

import { ApiError, PLATFORM_FOR_ROLE, signUpOwner, signUpWithCode } from '@garmentpulse/shared';
import type { OwnerSignUpInput, Profile, Role } from '@garmentpulse/shared';
import type { NewFactoryInput } from './fakeAuth';
import { api, supabase } from '../lib/backend';

export async function realLogin(email: string, password: string, loginFor: Role): Promise<Profile> {
  if (!supabase || !api) throw new Error('NOT_AUTHENTICATED');

  const cleanEmail = email.trim();
  if (cleanEmail === '' || password === '') throw new Error('INVALID_INPUT');

  const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
  if (error) throw new Error('NOT_AUTHENTICATED');

  try {
    const profile = await api.getMyProfile();
    if (PLATFORM_FOR_ROLE[profile.role] !== 'web') throw new Error('WRONG_PLATFORM');
    if (profile.role !== loginFor) throw new Error('NOT_AUTHENTICATED');
    return profile;
  } catch (error) {
    // No profile (the database says NOT_ALLOWED): an owner without a factory.
    const noProfile = error instanceof ApiError && error.code === 'NOT_ALLOWED';
    if (noProfile && loginFor === 'owner') throw new Error('NO_FACTORY', { cause: error });
    await supabase.auth.signOut();
    if (noProfile) throw new Error('NOT_AUTHENTICATED', { cause: error });
    throw error;
  }
}

/**
 * The REAL sign-up with an invite code. The shared helper checks the code, refuses
 * the wrong app (WRONG_PLATFORM), creates the account and returns the new profile.
 * The person is logged in right away. Failures throw an Error whose message is a code.
 */
export async function realSignUp(input: {
  fullName: string;
  email: string;
  password: string;
  code: string;
  factoryName?: string;
}): Promise<Profile> {
  if (!supabase) throw new Error('NOT_AUTHENTICATED');
  return signUpWithCode(supabase, { platform: 'web', ...input });
}

/** A new owner's account, with no factory yet. They are logged in. */
export async function realSignUpOwner(input: OwnerSignUpInput): Promise<void> {
  if (!supabase) throw new Error('NOT_AUTHENTICATED');
  await signUpOwner(supabase, input);
}

export async function realHasSession(): Promise<boolean> {
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  return data.session !== null;
}

/** Creates the factory; the person becomes its owner. */
export async function realCreateFactory(input: NewFactoryInput): Promise<Profile> {
  if (!api) throw new Error('NOT_AUTHENTICATED');
  return api.createFactory(input.factoryName, input.location, input.phone);
}

/** Asks Supabase if someone is still logged in (for example after a page refresh). */
export async function realRestore(): Promise<Profile | null> {
  if (!supabase || !api) return null;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  try {
    const profile = await api.getMyProfile();
    return PLATFORM_FOR_ROLE[profile.role] === 'web' ? profile : null;
  } catch {
    return null;
  }
}

export async function realLogOut(): Promise<void> {
  await supabase?.auth.signOut();
}

/** A logged-in account with no factory joins one with an owner code. */
export async function realJoinAsNewOwner(name: string, code: string): Promise<Profile> {
  if (!api) throw new Error('NOT_AUTHENTICATED');
  return api.joinFactory(name, code);
}
