// apps/web/auth/inviteCodes.ts
//
// The ONE place the code pages ask for invite codes (docs/api-contract.md 4.7).
// With the real backend connected (lib/backend.ts) it calls `create_invite_code`
// and `list_invite_codes`. Without it, it uses the FAKE codes saved in the browser
// (auth/fakeAccounts.ts). The pages do not need to know which one is used.
// Owned by Mithi.

import { FAKE_MACHINES } from '@garmentpulse/shared';
import type { InviteCode, InviteRole, Machine } from '@garmentpulse/shared';
import { api } from '../lib/backend';
import {
  createInviteCode as fakeCreate,
  listInviteCodes as fakeList,
  takenFakeMachineIds,
} from './fakeAccounts';

/**
 * Makes a new one-time code for the given role and returns it. A worker code
 * needs the machine the new worker will get.
 */
export async function makeCode(
  role: InviteRole,
  machineId?: string,
  /** Fake mode only: the factory being looked at. The database knows it by itself. */
  factoryName?: string,
): Promise<InviteCode> {
  return api
    ? api.createInviteCode(role, machineId ?? null)
    : fakeCreate(role, machineId ?? null, factoryName);
}

/** The machines a manager may give to a new worker (fake mode hides machines already held). */
export async function freeMachines(): Promise<Machine[]> {
  if (api) return api.listFreeMachines();
  const taken = takenFakeMachineIds();
  return FAKE_MACHINES.filter((m) => !taken.has(m.id));
}

/** The unused, not-yet-expired codes this person made (newest first). */
export async function myUnusedCodes(factoryName?: string): Promise<InviteCode[]> {
  if (api) return api.listInviteCodes();
  return fakeList().filter((c) => !c.factory_name || c.factory_name === factoryName);
}
