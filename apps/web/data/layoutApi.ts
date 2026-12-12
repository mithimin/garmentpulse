// apps/web/data/layoutApi.ts
//
// The ONE place the Factory setup page asks for floors, machine types, machines
// and workers (docs/api-contract.md 4.9). With the real backend connected it uses
// the shared calls; without it, the pretend factory in fakeLayoutStore.ts, which
// has the same function names. The page does not need to know which one is used.

import type { Api } from '@garmentpulse/shared';
import { api } from '../lib/backend';
import { fakeLayout } from './fakeLayoutStore';

export type LayoutApi = Pick<
  Api,
  | 'listFloors'
  | 'addFloor'
  | 'renameFloor'
  | 'removeFloor'
  | 'listRemovedFloors'
  | 'restoreFloor'
  | 'deleteFloor'
  | 'listMachineTypes'
  | 'addMachineType'
  | 'renameMachineType'
  | 'removeMachineType'
  | 'listRemovedMachineTypes'
  | 'restoreMachineType'
  | 'deleteMachineType'
  | 'listFactoryMachines'
  | 'addMachine'
  | 'updateMachine'
  | 'removeMachine'
  | 'listRemovedMachines'
  | 'restoreMachine'
  | 'deleteMachine'
  | 'listWorkers'
  | 'setWorkerMachine'
  | 'applyLayout'
  | 'applyWorkerAssignments'
>;

export const layoutApi: LayoutApi = api ?? fakeLayout;

/** Everything the page shows, asked for in one go. */
export async function loadLayout() {
  const [floors, types, machines, removedFloors, removedTypes, removedMachines, workers] =
    await Promise.all([
      layoutApi.listFloors(),
      layoutApi.listMachineTypes(),
      layoutApi.listFactoryMachines(),
      layoutApi.listRemovedFloors(),
      layoutApi.listRemovedMachineTypes(),
      layoutApi.listRemovedMachines(),
      layoutApi.listWorkers(),
    ]);
  return { floors, types, machines, removedFloors, removedTypes, removedMachines, workers };
}

export type Layout = Awaited<ReturnType<typeof loadLayout>>;
