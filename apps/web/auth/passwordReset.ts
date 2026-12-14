// apps/web/auth/passwordReset.ts
//
// "Forgot password" for managers and the owner (website only). With the real
// backend, Supabase Auth sends the reset email and checks the new password, so
// there is no custom database function for this. Without the backend (fake
// mode), nothing is sent or checked, so the screens can be tried.
// The reset link opens /reset-password (manager) or /owner-reset-password (owner),
// which keeps the login in the right portal. Owned by Mithi.

import { supabase } from '../lib/backend';

export type PortalRole = 'manager' | 'owner';

/**
 * Asks Supabase to email a reset link. It gives the same answer whether or not
 * the email has an account, so nobody can find out which emails are registered.
 */
export async function requestPasswordReset(email: string, role: PortalRole): Promise<void> {
  const cleanEmail = email.trim();
  if (cleanEmail === '') throw new Error('INVALID_INPUT');
  if (!supabase) return; // fake mode: nothing is sent

  const path = role === 'owner' ? '/owner-reset-password' : '/reset-password';
  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo: `${window.location.origin}${path}`,
  });
  if (error) throw new Error('UNKNOWN');
}

/**
 * Saves the new password. The reset link logs the person in for this step, so a
 * missing session means the link is old or already used.
 */
export async function setNewPassword(password: string): Promise<void> {
  if (password.length < 6) throw new Error('INVALID_INPUT');
  if (!supabase) return; // fake mode: nothing is saved

  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('NOT_AUTHENTICATED');

  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw new Error('UNKNOWN');
  // Log out the reset session, so the person logs in again with the new password.
  await supabase.auth.signOut();
}
