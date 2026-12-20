'use client';

// apps/web/auth/AuthContext.tsx
//
// Remembers WHO is logged in and lets any page log in or out. The person is kept
// in the browser tab's session memory, so a page refresh does not log them out,
// but closing the tab does. `ready` is false for a moment while we check that
// memory, so pages do not flash the wrong screen.
// With the real backend connected (lib/backend.ts) the login is Supabase Auth and
// Supabase remembers the session itself. Without it, the fake login and the tab's
// session memory are used. Owned by Mithi.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { OwnerSignUpInput, Plan, PlanLimits, Profile, Role } from '@garmentpulse/shared';
import { api, backendIsReal } from '../lib/backend';
import {
  fakeCreateFactory,
  fakeHasOwnerAccount,
  fakeJoinAsNewOwner,
  fakeLogin,
  fakeLogOutOwnerAccount,
  fakeSignUp,
  fakeSignUpOwner,
} from './fakeAuth';
import {
  realCreateFactory,
  realHasSession,
  realJoinAsNewOwner,
  realLogin,
  realLogOut,
  realRestore,
  realSignUp,
  realSignUpOwner,
} from './realAuth';
import type { NewFactoryInput, SignUpInput } from './fakeAuth';
import { markNewSignUp } from './tourMarker';

const STORAGE_KEY = 'garmentpulse-web-user';

type AuthValue = {
  profile: Profile | null;
  ready: boolean;
  logIn: (email: string, password: string, loginFor: Role) => Promise<Profile>;
  signUp: (input: SignUpInput) => Promise<Profile>;
  /** A new owner's account. It has no factory until createFactory. */
  signUpOwner: (input: OwnerSignUpInput) => Promise<void>;
  /** True when an account is logged in that has no factory yet (onboarding). */
  hasOwnerAccount: () => Promise<boolean>;
  createFactory: (input: NewFactoryInput) => Promise<Profile>;
  /** An account with no factory joins one with an owner code. */
  joinAsOwner: (factoryName: string, code: string) => Promise<Profile>;
  /** Keeps a changed profile, for example after switching factories. */
  adoptProfile: (person: Profile) => void;
  logOut: () => void;
  /** Changes the plan of the logged-in person's factory (fake mode only, see Plan page). */
  setFactoryPlan: (plan: Plan, limits: PlanLimits) => void;
  /** Real backend only: reads the person's profile again (for example after the plan changed). */
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (backendIsReal) {
      // Real backend: Supabase remembers the session itself.
      void realRestore().then((person) => {
        setProfile(person);
        setReady(true);
      });
      return;
    }
    try {
      const saved = window.sessionStorage.getItem(STORAGE_KEY);
      if (saved) setProfile(JSON.parse(saved) as Profile);
    } catch {
      // Storage blocked or broken: start logged out.
    }
    setReady(true);
  }, []);

  const logIn = useCallback(async (email: string, password: string, loginFor: Role) => {
    if (backendIsReal) {
      const person = await realLogin(email, password, loginFor);
      setProfile(person);
      return person;
    }
    const person = await fakeLogin(email, password, loginFor);
    setProfile(person);
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(person));
    } catch {
      // Not saving is fine: the person just stays logged in until refresh.
    }
    return person;
  }, []);

  const signUp = useCallback(async (input: SignUpInput) => {
    if (backendIsReal) {
      const person = await realSignUp(input);
      setProfile(person);
      markNewSignUp(person.id);
      return person;
    }
    const person = await fakeSignUp(input);
    setProfile(person);
    markNewSignUp(person.id);
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(person));
    } catch {
      // Not saving is fine: the person just stays logged in until refresh.
    }
    return person;
  }, []);

  const signUpOwner = useCallback(async (input: OwnerSignUpInput) => {
    if (backendIsReal) await realSignUpOwner(input);
    else await fakeSignUpOwner(input);
  }, []);

  const hasOwnerAccount = useCallback(
    () => (backendIsReal ? realHasSession() : Promise.resolve(fakeHasOwnerAccount())),
    [],
  );

  const createFactory = useCallback(async (input: NewFactoryInput) => {
    if (backendIsReal) {
      const person = await realCreateFactory(input);
      setProfile(person);
      markNewSignUp(person.id);
      return person;
    }
    const person = await fakeCreateFactory(input);
    setProfile(person);
    markNewSignUp(person.id);
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(person));
    } catch {
      // Not saving is fine: the person just stays logged in until refresh.
    }
    return person;
  }, []);

  const adoptProfile = useCallback((person: Profile) => {
    setProfile(person);
    if (backendIsReal) return;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(person));
    } catch {
      // Not saving is fine: it just does not survive a refresh.
    }
  }, []);

  const joinAsOwner = useCallback(
    async (factoryName: string, code: string) => {
      const person = backendIsReal
        ? await realJoinAsNewOwner(factoryName, code)
        : await fakeJoinAsNewOwner(factoryName, code);
      adoptProfile(person);
      markNewSignUp(person.id);
      return person;
    },
    [adoptProfile],
  );

  const logOut = useCallback(() => {
    setProfile(null);
    if (backendIsReal) void realLogOut();
    else fakeLogOutOwnerAccount();
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing to clean up.
    }
  }, []);

  // Fake mode only: after a test payment the factory's plan changes here, and the
  // change is kept in the tab's session memory like the login itself.
  const setFactoryPlan = useCallback((plan: Plan, limits: PlanLimits) => {
    setProfile((previous) => {
      if (!previous?.factory) return previous;
      const next: Profile = { ...previous, factory: { ...previous.factory, plan, limits } };
      try {
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Not saving is fine: the new plan shows until the page is refreshed.
      }
      return next;
    });
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!backendIsReal || !api) return;
    const person = await api.getMyProfile();
    setProfile(person);
  }, []);

  const value = useMemo(
    () => ({
      profile,
      ready,
      logIn,
      signUp,
      signUpOwner,
      hasOwnerAccount,
      createFactory,
      joinAsOwner,
      adoptProfile,
      logOut,
      setFactoryPlan,
      refreshProfile,
    }),
    [
      profile,
      ready,
      logIn,
      signUp,
      signUpOwner,
      hasOwnerAccount,
      createFactory,
      joinAsOwner,
      adoptProfile,
      logOut,
      setFactoryPlan,
      refreshProfile,
    ],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Gives a page the logged-in person (or null) and the log in / log out actions. */
export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
