// packages/shared/src/suggestMachines.test.ts
//
// Checks the "Suggest machines" rule: who gets which free machine.

import { describe, expect, it } from 'vitest';
import { suggestMachines } from './suggestMachines';
import type { FactoryMachine, FactoryWorker } from './types';

const machine = (id: string, floor: number | null, seat: string | null, extra = {}) =>
  ({
    id,
    name: id,
    floor,
    seat,
    type: null,
    worker: null,
    code_waiting: false,
    ...extra,
  }) as FactoryMachine;
const worker = (name: string, has = false) =>
  ({
    id: name,
    display_name: name,
    machine: has ? machine('x', 1, 'A1') : null,
  }) as FactoryWorker;

describe('suggestMachines', () => {
  it('hands out free machines by floor, row and place (A2 before A10)', () => {
    const { rows } = suggestMachines(
      [worker('Cara'), worker('Asha'), worker('Bina')],
      [machine('f2', 2, 'A1'), machine('a10', 1, 'A10'), machine('a2', 1, 'A2')],
    );
    expect(rows.map((r) => [r.worker.id, r.machineId])).toEqual([
      ['Asha', 'a2'],
      ['Bina', 'a10'],
      ['Cara', 'f2'],
    ]);
  });
  it('leaves workers who already have a machine alone', () => {
    const { rows } = suggestMachines([worker('Asha', true)], [machine('m', 1, 'A1')]);
    expect(rows).toEqual([]);
  });
  it('never offers a machine with a worker or a waiting code', () => {
    const { free } = suggestMachines(
      [worker('Asha')],
      [
        machine('taken', 1, 'A1', { worker: { id: 'w', display_name: 'W' } }),
        machine('held', 1, 'A2', { code_waiting: true }),
        machine('open', 1, 'A3'),
      ],
    );
    expect(free.map((m) => m.id)).toEqual(['open']);
  });
  it('says who is left without one', () => {
    const { rows } = suggestMachines([worker('A'), worker('B')], [machine('only', 1, 'A1')]);
    expect(rows.map((r) => r.machineId)).toEqual(['only', null]);
  });
  it('puts machines with no floor or seat last', () => {
    const { free } = suggestMachines([], [machine('none', null, null), machine('seat', 3, 'B1')]);
    expect(free.map((m) => m.id)).toEqual(['seat', 'none']);
  });
});
