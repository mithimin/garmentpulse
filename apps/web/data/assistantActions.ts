// apps/web/data/assistantActions.ts
//
// The work the chatbot PROPOSES to a manager or owner (docs/api-contract.md 4.11):
// how to say each piece in words, and how to do it once the person presses Yes.
// It is done with the normal calls, as that person, so the database's rules still
// apply. Without a real backend, `demoActions` makes a simple pretend proposal.

import { ApiError, type WebAction, type Language } from '@garmentpulse/shared';
import { localizeDigits } from '../language/format';
import { actionText } from '../language/actionText';
import { layoutApi } from './layoutApi';
import { deleteMachineForEver, removeMachines } from './removeFromLayout';
import { assignTechnician, loadReports, loadTechnicians } from './useDashboardData';
import { loadPartTypes, addPartType, recordExpense, setPartLimit } from './useExpenseData';

/** One sentence for the card, saying exactly what will happen. */
export function describeAction(action: WebAction, language: Language): string {
  const values: Record<string, unknown> = { ...action };
  if (action.kind === 'add_floor') values.name = action.name ? ` (${action.name})` : '';
  let text = actionText(action.kind, language);
  if (action.kind === 'set_worker_machine' && !action.machine) {
    text = actionText('take_worker_machine', language);
  }
  if (action.kind === 'add_machine' || action.kind === 'update_machine') {
    text += [
      action.code ? `, ${actionText('code', language)} ${action.code}` : '',
      action.seat ? `, ${actionText('seat', language)} ${action.seat}` : '',
    ].join('');
  }
  return text.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = values[key];
    return typeof value === 'number'
      ? localizeDigits(String(value), language)
      : String(value ?? '');
  });
}

async function typeId(action: { machine_type_id: string | null; type: string }) {
  if (action.machine_type_id) return action.machine_type_id;
  // The kind was added by an earlier step of the same answer.
  const types = await layoutApi.listMachineTypes();
  const found = types.find((t) => t.name.toLowerCase() === action.type.toLowerCase());
  if (!found) throw new ApiError('NOT_FOUND');
  return found.id;
}

export async function runAction(action: WebAction): Promise<unknown> {
  switch (action.kind) {
    case 'assign_technician':
      return assignTechnician(action.report_id, action.technician_id);
    case 'record_expense':
      return recordExpense(action.expense_id);
    case 'add_floor':
      return layoutApi.addFloor(action.floor_number, action.name);
    case 'rename_floor':
      return layoutApi.renameFloor(action.floor_number, action.name);
    case 'remove_floor':
      return layoutApi.removeFloor(action.floor_number);
    case 'add_machine_type':
      return layoutApi.addMachineType(action.name, null);
    case 'rename_machine_type':
      return layoutApi.renameMachineType(action.machine_type_id, action.name, null);
    case 'remove_machine_type':
      return layoutApi.removeMachineType(action.machine_type_id);
    case 'add_machine':
    case 'update_machine': {
      const machine = {
        name: action.name,
        machineTypeId: await typeId(action),
        floorNumber: action.floor_number,
        code: action.code,
        seat: action.seat,
        nameBn: action.kind === 'update_machine' ? action.name_bn : null,
      };
      return action.kind === 'add_machine'
        ? layoutApi.addMachine(machine)
        : layoutApi.updateMachine(action.machine_id, machine);
    }
    case 'remove_machine': {
      const machines = await layoutApi.listFactoryMachines();
      const found = machines.find((m) => m.id === action.machine_id);
      if (!found) throw new ApiError('NOT_FOUND');
      return removeMachines([found]);
    }
    case 'restore_machine':
      return layoutApi.restoreMachine(action.machine_id);
    case 'delete_machine': {
      const found = [
        ...(await layoutApi.listFactoryMachines()),
        ...(await layoutApi.listRemovedMachines()),
      ].find((m) => m.id === action.machine_id);
      if (!found) throw new ApiError('NOT_FOUND');
      return deleteMachineForEver(found);
    }
    case 'set_worker_machine':
      return layoutApi.setWorkerMachine(action.worker_id, action.machine_id);
    case 'add_part_type':
      return addPartType(action.name);
    case 'set_part_limit':
      return setPartLimit(action.part_type_id, action.amount);
  }
}

/** Fake mode only: there is no AI, so two kinds of request are recognised by word. */
export async function demoActions(text: string, role: string): Promise<WebAction[]> {
  const lower = text.toLowerCase();
  if (role === 'manager' && /assign|send|পাঠা/.test(lower)) {
    const report = (await loadReports()).find((r) => r.status === 'waiting' && !r.technician);
    const free = (await loadTechnicians()).find((t) => t.availability === 'free');
    if (!report || !free) return [];
    return [
      {
        kind: 'assign_technician',
        report_id: report.id,
        technician_id: free.id,
        machine: report.machine.name,
        technician: free.display_name,
      },
    ];
  }
  const amount = Number(lower.match(/\d+/)?.[0]);
  if (role === 'owner' && /limit|লিমিট|সীমা/.test(lower) && amount >= 0) {
    const part = (await loadPartTypes())[0];
    if (!part) return [];
    return [{ kind: 'set_part_limit', part_type_id: part.id, part: part.name, amount }];
  }
  return [];
}
