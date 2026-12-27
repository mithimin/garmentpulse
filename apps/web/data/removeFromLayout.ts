// apps/web/data/removeFromLayout.ts
//
// Removing machines that are in use. The database only removes a machine nobody
// has, so the website first takes it from its worker and then removes it
// (docs/api-contract.md 4.9). Everything that could stop the removal is checked
// before anything changes. Deleting for ever does the same and then deletes; it
// is refused for a machine that was ever reported.

import { ApiError } from '@garmentpulse/shared';
import type { FactoryMachine, RemovedMachine } from '@garmentpulse/shared';
import { layoutApi } from './layoutApi';
import { loadReports } from './useDashboardData';

export async function removeMachines(machines: FactoryMachine[]): Promise<void> {
  const reports = await loadReports();
  const ids = new Set(machines.map((m) => m.id));
  if (reports.some((r) => r.status !== 'resolved' && ids.has(r.machine.id))) {
    throw new ApiError('MACHINE_HAS_OPEN_REPORT');
  }
  if (machines.some((m) => m.code_waiting)) throw new ApiError('MACHINE_TAKEN');
  for (const machine of machines) {
    if (machine.worker) await layoutApi.setWorkerMachine(machine.worker.id, null);
    await layoutApi.removeMachine(machine.id);
  }
}

export async function deleteMachineForEver(
  machine: FactoryMachine | RemovedMachine,
): Promise<void> {
  if ('removed_at' in machine) {
    await layoutApi.deleteMachine(machine.id);
    return;
  }
  const reports = (await loadReports()).filter((r) => r.machine.id === machine.id);
  if (reports.some((r) => r.status !== 'resolved')) throw new ApiError('MACHINE_HAS_OPEN_REPORT');
  if (reports.length > 0) throw new ApiError('MACHINE_HAS_HISTORY');
  // The database only deletes a removed machine, so it is removed first.
  await removeMachines([machine]);
  try {
    await layoutApi.deleteMachine(machine.id);
  } catch (error) {
    // The free plan hides old reports from the check above: put everything back.
    await layoutApi.restoreMachine(machine.id);
    if (machine.worker) await layoutApi.setWorkerMachine(machine.worker.id, machine.id);
    throw error;
  }
}
