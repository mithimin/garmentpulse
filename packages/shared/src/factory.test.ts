// packages/shared/src/factory.test.ts
//
// Checks the factory layout part of the toolbox with a pretend backend: the
// function and input names match docs/api-contract.md section 4.9. The real
// rules are tested by supabase/tests/api_rules_check.sql. Run with: npm test

import { describe, expect, it } from 'vitest';
import { createApi, type RpcClient } from './api';
import { getApiErrorCode, getErrorCode } from './errors';

describe('factory layout calls match the contract', () => {
  it('uses the exact function and input names', async () => {
    const calls: unknown[] = [];
    const client: RpcClient = {
      rpc: (name, args) => {
        calls.push(args === undefined ? [name] : [name, args]);
        return Promise.resolve({ data: null, error: null });
      },
    };
    const api = createApi(client);
    const machine = { name: 'Sewing machine 26', machineTypeId: 't1', floorNumber: 3 };
    const sent = {
      name: 'Sewing machine 26',
      machine_type_id: 't1',
      floor_number: 3,
      code: null,
      seat: null,
      name_bn: null,
    };

    await api.listMyReportHistory();
    await api.listFloors();
    await api.addFloor(4);
    await api.renameFloor(4, 'Top floor');
    await api.removeFloor(4);
    await api.listMachineTypes();
    await api.addMachineType('Washing');
    await api.renameMachineType('t1', 'Sewing');
    await api.removeMachineType('t1');
    await api.listFactoryMachines();
    await api.addMachine(machine);
    await api.updateMachine('m1', machine);
    await api.removeMachine('m1');
    await api.listRemovedFloors();
    await api.restoreFloor(4);
    await api.deleteFloor(4);
    await api.listRemovedMachineTypes();
    await api.restoreMachineType('t1');
    await api.deleteMachineType('t1');
    await api.listRemovedMachines();
    await api.restoreMachine('m1');
    await api.deleteMachine('m1');
    await api.listWorkers();
    await api.setWorkerMachine('w1', null);
    await api.applyLayout({ floors: [], machine_types: [], machines: [] });
    await api.applyWorkerAssignments([]);

    expect(calls).toEqual([
      ['list_my_report_history'],
      ['list_floors'],
      ['add_floor', { floor_number: 4, name: null }],
      ['rename_floor', { floor_number: 4, name: 'Top floor' }],
      ['remove_floor', { floor_number: 4 }],
      ['list_machine_types'],
      ['add_machine_type', { name: 'Washing', name_bn: null }],
      ['rename_machine_type', { machine_type_id: 't1', name: 'Sewing', name_bn: null }],
      ['remove_machine_type', { machine_type_id: 't1' }],
      ['list_factory_machines'],
      ['add_machine', sent],
      ['update_machine', { machine_id: 'm1', ...sent }],
      ['remove_machine', { machine_id: 'm1' }],
      ['list_removed_floors'],
      ['restore_floor', { floor_number: 4 }],
      ['delete_floor', { floor_number: 4 }],
      ['list_removed_machine_types'],
      ['restore_machine_type', { machine_type_id: 't1' }],
      ['delete_machine_type', { machine_type_id: 't1' }],
      ['list_removed_machines'],
      ['restore_machine', { machine_id: 'm1' }],
      ['delete_machine', { machine_id: 'm1' }],
      ['list_workers'],
      ['set_worker_machine', { worker_id: 'w1', machine_id: null }],
      ['apply_layout', { layout: { floors: [], machine_types: [], machines: [] } }],
      ['apply_worker_assignments', { assignments: [] }],
    ]);
  });

  it('recognises the layout error codes, apart from the older list', () => {
    const failure = { message: 'SEAT_TAKEN' };
    expect(getApiErrorCode(failure)).toBe('SEAT_TAKEN');
    expect(getErrorCode(failure)).toBe('UNKNOWN');
  });
});
