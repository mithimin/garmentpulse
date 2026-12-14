// apps/web/data/adminApi.ts
//
// Everything the /admin page asks for (docs/api-contract.md 4.18), from the real
// backend or from the fake factories when none is connected. An admin is not a
// factory person (no profile), so this login is kept apart from AuthContext.
// The database is the real lock: every call checks that the caller is an admin.

import type { AdminFactory, FactoryKey } from '@garmentpulse/shared';
import { fakeCreateFactory, fakeListFactories, fakeNewFactoryKey } from '../auth/fakeFactories';
import { api, backendIsReal, supabase } from '../lib/backend';

const FAKE_ADMIN_EMAIL = 'admin@example.com';
const FAKE_SESSION_KEY = 'garmentpulse-web-fake-admin';

/** True when an admin is still logged in (for example after a page refresh). */
export async function restoreAdmin(): Promise<boolean> {
  if (!backendIsReal) return window.sessionStorage.getItem(FAKE_SESSION_KEY) === 'yes';
  const { data } = await supabase!.auth.getSession();
  if (!data.session) return false;
  try {
    return (await api!.amIAdmin()).is_admin;
  } catch {
    return false;
  }
}

/** NOT_AUTHENTICATED for a wrong email or password, NOT_ALLOWED for a non-admin. */
export async function loginAdmin(email: string, password: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail === '' || password === '') throw new Error('INVALID_INPUT');
  if (!backendIsReal) {
    if (cleanEmail !== FAKE_ADMIN_EMAIL) throw new Error('NOT_AUTHENTICATED');
    window.sessionStorage.setItem(FAKE_SESSION_KEY, 'yes');
    return;
  }
  const { error } = await supabase!.auth.signInWithPassword({ email: cleanEmail, password });
  if (error) throw new Error('NOT_AUTHENTICATED');
  if (!(await api!.amIAdmin()).is_admin) {
    await supabase!.auth.signOut();
    throw new Error('NOT_ALLOWED');
  }
}

export async function logOutAdmin(): Promise<void> {
  if (!backendIsReal) window.sessionStorage.removeItem(FAKE_SESSION_KEY);
  else await supabase!.auth.signOut();
}

export async function listFactories(): Promise<AdminFactory[]> {
  return backendIsReal ? api!.adminListFactories() : fakeListFactories();
}

export async function createFactory(factoryName: string): Promise<FactoryKey> {
  return backendIsReal ? api!.adminCreateFactory(factoryName) : fakeCreateFactory(factoryName);
}

export async function newFactoryKey(factoryId: string): Promise<FactoryKey> {
  return backendIsReal ? api!.adminNewFactoryKey(factoryId) : fakeNewFactoryKey(factoryId);
}
