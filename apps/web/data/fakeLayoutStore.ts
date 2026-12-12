// apps/web/data/fakeLayoutStore.ts
//
// A PRETEND factory layout, used when the real backend is not connected
// (lib/backend.ts). It keeps floors, machine types, machines and workers in the
// browser's memory, so a page refresh starts again. It follows the main rules of
// docs/api-contract.md 4.9, so the screen shows the same messages as for real.
// It is only for building screens: the Machine map and the invite codes keep
// their own pretend lists.

import { ApiError, FAKE_PEOPLE } from '@garmentpulse/shared';
import type { FactoryMachine, MachineInput } from '@garmentpulse/shared';
import { FAKE_FLOOR_MACHINES } from './fakeMachines';
import type { LayoutApi } from './layoutApi';

type FloorRow = { number: number; name: string | null; removed: boolean };
type TypeRow = { id: string; name: string; name_bn: string | null; removed: boolean };
type MachineRow = {
  id: string;
  name: string;
  name_bn: string | null;
  code: string | null;
  seat: string | null;
  floor: number;
  typeId: string;
  removedAt: string | null;
};

const kindOf = (name: string) => name.replace(/\s*\d+$/, '');

const floors: FloorRow[] = [1, 2, 3].map((number) => ({ number, name: null, removed: false }));
const types: TypeRow[] = [...new Set(FAKE_FLOOR_MACHINES.map((m) => kindOf(m.name)))].map(
  (name, i) => ({ id: `type-${i + 1}`, name, name_bn: null, removed: false }),
);
let machines: MachineRow[] = FAKE_FLOOR_MACHINES.map((m, i) => ({
  id: m.id,
  name: m.name,
  name_bn: m.name_bn ?? null,
  code: m.code ?? null,
  seat: null,
  floor: Math.min(3, Math.floor(i / 15) + 1),
  typeId: types.find((t) => t.name === kindOf(m.name))?.id ?? types[0].id,
  removedAt: null,
}));
const workers = FAKE_PEOPLE.filter((p) => p.role === 'worker').map((p) => ({
  id: p.id,
  display_name: p.display_name,
  display_name_bn: p.display_name_bn ?? null,
  machineId: p.machine?.id ?? null,
}));

const fail = (code: ConstructorParameters<typeof ApiError>[0]): never => {
  throw new ApiError(code);
};
const clean = (text: string | null | undefined) => text?.trim() || null;
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function floorRow(number: number, removed: boolean): FloorRow {
  return floors.find((f) => f.number === number && f.removed === removed) ?? fail('NOT_FOUND');
}
function typeRow(id: string, removed: boolean): TypeRow {
  return types.find((t) => t.id === id && t.removed === removed) ?? fail('NOT_FOUND');
}
function machineRow(id: string, removed: boolean): MachineRow {
  return (
    machines.find((m) => m.id === id && (m.removedAt !== null) === removed) ?? fail('NOT_FOUND')
  );
}

function asFloor(f: FloorRow) {
  const count = machines.filter((m) => !m.removedAt && m.floor === f.number).length;
  return { number: f.number, name: f.name, machine_count: count };
}
function asType(t: TypeRow) {
  const count = machines.filter((m) => !m.removedAt && m.typeId === t.id).length;
  return { id: t.id, name: t.name, name_bn: t.name_bn, machine_count: count };
}
function asMachine(m: MachineRow): FactoryMachine {
  const type = types.find((t) => t.id === m.typeId);
  const worker = workers.find((w) => w.machineId === m.id);
  return {
    id: m.id,
    name: m.name,
    name_bn: m.name_bn,
    code: m.code,
    seat: m.seat,
    floor: m.floor,
    type: type ? { id: type.id, name: type.name, name_bn: type.name_bn } : null,
    worker: worker
      ? {
          id: worker.id,
          display_name: worker.display_name,
          display_name_bn: worker.display_name_bn,
        }
      : null,
    code_waiting: false,
  };
}
function asWorker(w: (typeof workers)[number]) {
  const machine = machines.find((m) => m.id === w.machineId);
  return {
    id: w.id,
    display_name: w.display_name,
    display_name_bn: w.display_name_bn,
    machine: machine ? asMachine(machine) : null,
  };
}

/** The checked details of a machine, ready to save. `ownId` is the machine being changed. */
function checkedMachine(input: MachineInput, ownId?: string) {
  const name = input.name.trim();
  const code = clean(input.code)?.toUpperCase() ?? null;
  const seat = clean(input.seat)?.toUpperCase() ?? null;
  if (!name || name.length > 80) fail('INVALID_INPUT');
  if (code && !/^[A-Z0-9-]{1,20}$/.test(code)) fail('INVALID_INPUT');
  if (seat && !/^[A-Z][0-9]{1,2}$/.test(seat)) fail('INVALID_INPUT');
  floorRow(input.floorNumber, false);
  typeRow(input.machineTypeId, false);
  const others = machines.filter((m) => m.id !== ownId);
  if (others.some((m) => same(m.name, name) || (code !== null && m.code === code))) {
    fail('NAME_TAKEN');
  }
  if (
    others.some((m) => !m.removedAt && seat && m.seat === seat && m.floor === input.floorNumber)
  ) {
    fail('SEAT_TAKEN');
  }
  return {
    name,
    code,
    seat,
    name_bn: clean(input.nameBn),
    floor: input.floorNumber,
    typeId: input.machineTypeId,
  };
}

function checkedTypeName(name: string, ownId?: string): string {
  const text = name.trim();
  if (!text || text.length > 40) fail('INVALID_INPUT');
  if (types.some((t) => t.id !== ownId && same(t.name, text))) fail('NAME_TAKEN');
  return text;
}

export const fakeLayout: LayoutApi = {
  listFloors: async () =>
    floors
      .filter((f) => !f.removed)
      .sort((a, b) => a.number - b.number)
      .map(asFloor),
  listRemovedFloors: async () => floors.filter((f) => f.removed).map(asFloor),
  addFloor: async (number, name) => {
    if (!Number.isInteger(number) || number < 1 || number > 99) fail('INVALID_INPUT');
    if (floors.some((f) => f.number === number)) fail('NAME_TAKEN');
    const row = { number, name: clean(name), removed: false };
    floors.push(row);
    return asFloor(row);
  },
  renameFloor: async (number, name) => {
    const row = floorRow(number, false);
    row.name = clean(name);
    return asFloor(row);
  },
  removeFloor: async (number) => {
    const row = floorRow(number, false);
    if (asFloor(row).machine_count > 0) fail('FLOOR_NOT_EMPTY');
    row.removed = true;
    return { number };
  },
  restoreFloor: async (number) => {
    const row = floorRow(number, true);
    row.removed = false;
    return asFloor(row);
  },
  deleteFloor: async (number) => {
    const row = floorRow(number, true);
    if (machines.some((m) => m.floor === number)) fail('FLOOR_NOT_EMPTY');
    floors.splice(floors.indexOf(row), 1);
    return { number };
  },

  listMachineTypes: async () =>
    types
      .filter((t) => !t.removed)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(asType),
  listRemovedMachineTypes: async () => types.filter((t) => t.removed).map(asType),
  addMachineType: async (name, nameBn) => {
    const row = {
      id: `type-${Date.now()}`,
      name: checkedTypeName(name),
      name_bn: clean(nameBn),
      removed: false,
    };
    types.push(row);
    return asType(row);
  },
  renameMachineType: async (id, name, nameBn) => {
    const row = typeRow(id, false);
    row.name = checkedTypeName(name, id);
    row.name_bn = clean(nameBn);
    return asType(row);
  },
  removeMachineType: async (id) => {
    const row = typeRow(id, false);
    if (asType(row).machine_count > 0) fail('MACHINE_TYPE_IN_USE');
    row.removed = true;
    return { id };
  },
  restoreMachineType: async (id) => {
    const row = typeRow(id, true);
    row.removed = false;
    return asType(row);
  },
  deleteMachineType: async (id) => {
    const row = typeRow(id, true);
    if (machines.some((m) => m.typeId === id)) fail('MACHINE_TYPE_IN_USE');
    types.splice(types.indexOf(row), 1);
    return { id };
  },

  listFactoryMachines: async () =>
    machines
      .filter((m) => !m.removedAt)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(asMachine),
  listRemovedMachines: async () =>
    machines
      .filter((m) => m.removedAt)
      .map((m) => ({ ...asMachine(m), removed_at: m.removedAt ?? '', has_history: false })),
  addMachine: async (input) => {
    const row = { id: `machine-${Date.now()}`, removedAt: null, ...checkedMachine(input) };
    machines.push(row);
    return asMachine(row);
  },
  updateMachine: async (id, input) => {
    const row = machineRow(id, false);
    Object.assign(row, checkedMachine(input, id));
    return asMachine(row);
  },
  removeMachine: async (id) => {
    const row = machineRow(id, false);
    if (workers.some((w) => w.machineId === id)) fail('MACHINE_TAKEN');
    row.removedAt = new Date().toISOString();
    return { id };
  },
  restoreMachine: async (id) => {
    const row = machineRow(id, true);
    const seatTaken = machines.some(
      (m) => !m.removedAt && row.seat && m.seat === row.seat && m.floor === row.floor,
    );
    if (seatTaken) row.seat = null;
    row.removedAt = null;
    floors.filter((f) => f.number === row.floor).forEach((f) => (f.removed = false));
    types.filter((t) => t.id === row.typeId).forEach((t) => (t.removed = false));
    return asMachine(row);
  },
  deleteMachine: async (id) => {
    machineRow(id, true);
    machines = machines.filter((m) => m.id !== id);
    return { id };
  },

  listWorkers: async () => workers.map(asWorker),
  setWorkerMachine: async (workerId, machineId) => {
    const worker = workers.find((w) => w.id === workerId) ?? fail('NOT_FOUND');
    if (machineId) {
      machineRow(machineId, false);
      if (workers.some((w) => w.id !== workerId && w.machineId === machineId)) {
        fail('MACHINE_TAKEN');
      }
    }
    worker.machineId = machineId;
    return asWorker(worker);
  },

  // All or nothing: every pair is checked before any worker changes.
  applyWorkerAssignments: async (assignments) => {
    const seen = new Set<string>();
    for (const a of assignments) {
      const worker = workers.find((w) => w.id === a.worker_id) ?? fail('NOT_FOUND');
      machineRow(a.machine_id, false);
      if (worker.machineId || seen.has(a.worker_id) || seen.has(a.machine_id))
        fail('INVALID_INPUT');
      if (workers.some((w) => w.machineId === a.machine_id)) fail('MACHINE_TAKEN');
      seen.add(a.worker_id).add(a.machine_id);
    }
    for (const a of assignments) {
      const worker = workers.find((w) => w.id === a.worker_id);
      if (worker) worker.machineId = a.machine_id;
    }
    return { assigned: assignments.length };
  },

  // All or nothing, like the real one: if anything fails, the old lists come back.
  applyLayout: async (layout) => {
    const saved = {
      floors: floors.map((f) => ({ ...f })),
      types: types.map((x) => ({ ...x })),
      machines: machines.map((m) => ({ ...m })),
    };
    const counts = { floors_added: 0, machine_types_added: 0, machines_added: 0 };
    try {
      for (const f of layout.floors) {
        const old = floors.find((x) => x.number === f.number);
        if (old?.removed) fail('NAME_TAKEN');
        if (!old) {
          floors.push({ number: f.number, name: clean(f.name), removed: false });
          counts.floors_added++;
        }
      }
      for (const x of layout.machine_types) {
        const old = types.find((y) => same(y.name, x.name.trim()));
        if (old?.removed) fail('NAME_TAKEN');
        if (!old) {
          types.push({
            id: `type-${Date.now()}-${types.length}`,
            name: checkedTypeName(x.name),
            name_bn: clean(x.name_bn),
            removed: false,
          });
          counts.machine_types_added++;
        }
      }
      for (const m of layout.machines) {
        const type =
          types.find((y) => !y.removed && same(y.name, m.type.trim())) ?? fail('NOT_FOUND');
        const row = {
          id: `machine-${Date.now()}-${machines.length}`,
          removedAt: null,
          ...checkedMachine({
            name: m.name,
            machineTypeId: type.id,
            floorNumber: m.floor,
            code: m.code,
            seat: m.seat,
            nameBn: m.name_bn,
          }),
        };
        machines.push(row);
        counts.machines_added++;
      }
    } catch (error) {
      floors.splice(0, floors.length, ...saved.floors);
      types.splice(0, types.length, ...saved.types);
      machines = saved.machines;
      throw error;
    }
    return counts;
  },
};
