// apps/web/auth/inviteCodes.ts
//
// The ONE place the code pages ask for invite codes (docs/api-contract.md 4.7).
// With the real backend connected (lib/backend.ts) it calls `create_invite_code`
// and `list_invite_codes`. Without it, it uses the FAKE codes saved in the browser
// (auth/fakeAccounts.ts). The pages do not need to know which one is used.
// Owned by Mithi.

import type { InviteCode, InviteRole } from '@garmentpulse/shared';
import type { Machine } from '@garmentpulse/shared';
import { api } from '../lib/backend';
import { FAKE_FLOOR_MACHINES } from '../data/fakeMachines';
import { createInviteCode as fakeCreate, listInviteCodes as fakeList } from './fakeAccounts';

/** Fake version: hide a machine that has a waiting worker code or that a fake worker already has. */
function freeFakeMachines(): Machine[] {
  const taken = new Set<string>([
    ...fakeList()
      .filter((c) => c.role === 'worker' && c.machine_code)
      .map((c) => c.machine_code as string),
    // Nila works at SM-14 in the fake data, so that machine is already taken.
    'SM-14',
  ]);
  return FAKE_FLOOR_MACHINES.filter((m) => m.code && !taken.has(m.code));
}

/** Makes a new one-time code for the given role and returns it. A worker code needs the machine code (such as SM-01). */
export async function makeCode(role: InviteRole, machineCode?: string): Promise<InviteCode> {
  return api ? api.createInviteCode(role, machineCode) : fakeCreate(role, machineCode);
}

/** The machines a manager can still pick for a worker code (taken machines are left out). */
export async function machinesForCodes(): Promise<Machine[]> {
  return api ? api.listFreeWorkerMachines() : freeFakeMachines();
}

/** The unused, not-yet-expired codes this person made (newest first). */
export async function myUnusedCodes(): Promise<InviteCode[]> {
  return api ? api.listInviteCodes() : fakeList();
}
