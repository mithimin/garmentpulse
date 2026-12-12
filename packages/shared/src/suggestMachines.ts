// packages/shared/src/suggestMachines.ts
//
// The plain rule behind "Suggest machines" (task GP-35). No AI: the app stores
// nothing about what a worker is good at, so a fair, predictable rule is best.
// Each worker WITHOUT a machine gets the next FREE machine, in floor and seat
// order. Nobody who already has a machine is moved. The manager checks the list
// before it is saved with apply_worker_assignments (contract section 4.14).

import type { FactoryMachine, FactoryWorker } from './types';

export type MachineSuggestion = {
  /** One row for each worker without a machine. `machineId` null: none left. */
  rows: { worker: FactoryWorker; machineId: string | null }[];
  /** The free machines, in the order they are handed out. */
  free: FactoryMachine[];
};

const place = (seat: string | null | undefined): [string, number] =>
  seat ? [seat[0]!, Number(seat.slice(1))] : ['￿', 0];

/** Floor first, then row and place, then name. Machines with no floor or seat go last. */
function byPlace(a: FactoryMachine, b: FactoryMachine): number {
  const [rowA, numberA] = place(a.seat);
  const [rowB, numberB] = place(b.seat);
  return (
    (a.floor ?? 1000) - (b.floor ?? 1000) ||
    rowA.localeCompare(rowB) ||
    numberA - numberB ||
    a.name.localeCompare(b.name)
  );
}

export function suggestMachines(
  workers: FactoryWorker[],
  machines: FactoryMachine[],
): MachineSuggestion {
  // Free means: no worker has it, and no unused worker code is holding it.
  const free = machines.filter((m) => !m.worker && !m.code_waiting).sort(byPlace);
  const rows = workers
    .filter((w) => !w.machine)
    .sort((a, b) => a.display_name.localeCompare(b.display_name))
    .map((worker, i) => ({ worker, machineId: free[i]?.id ?? null }));
  return { rows, free };
}
