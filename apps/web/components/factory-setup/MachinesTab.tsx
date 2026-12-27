// apps/web/components/factory-setup/MachinesTab.tsx
//
// The "Machines" list of the Factory setup page.

import { Button } from '../Button';
import { DataTable } from '../DataTable';
import { EmptyMessage } from '../StateMessage';
import { layoutApi } from '../../data/layoutApi';
import type { Layout } from '../../data/layoutApi';
import { machineName, personName } from '../../language/localNames';
import { machineForm } from './forms';
import { AddButton, RemovedList, RowActions, SmallButton, TableHead } from './ListParts';
import type { LayoutActions } from './useLayoutActions';
import { useLayoutText } from './useLayoutText';

export function MachinesTab({
  data,
  canEdit,
  setForm,
  askRemove,
  askDelete,
  askDeleteMachine,
  act,
  problem,
}: {
  data: Layout;
  canEdit: boolean;
} & Pick<
  LayoutActions,
  'setForm' | 'askRemove' | 'askDelete' | 'askDeleteMachine' | 'act' | 'problem'
>) {
  const words = useLayoutText();
  const { language, t } = words;
  const missing = data.floors.length === 0 || data.types.length === 0;
  return (
    <>
      {canEdit && missing ? <p>{t('needFirst')}</p> : null}
      <AddButton
        canEdit={canEdit}
        label={t('addMachine')}
        onClick={() => setForm(machineForm(words, data))}
        disabled={missing}
      />
      {data.machines.length === 0 ? (
        <EmptyMessage />
      ) : (
        <DataTable stack>
          <TableHead
            canEdit={canEdit}
            titles={[t('name'), t('codeShort'), t('type'), t('floor'), t('seatShort'), t('worker')]}
          />
          <tbody>
            {data.machines.map((machine) => (
              <tr key={machine.id}>
                <td data-label={t('name')}>{machineName(machine, language)}</td>
                <td data-label={t('codeShort')} className="code">
                  {machine.code ?? '—'}
                </td>
                <td data-label={t('type')}>
                  {machine.type ? machineName(machine.type, language) : '—'}
                </td>
                <td data-label={t('floor')}>{machine.floor ?? '—'}</td>
                <td data-label={t('seatShort')}>{machine.seat ?? '—'}</td>
                <td data-label={t('worker')}>
                  {machine.worker
                    ? personName(machine.worker, language)
                    : machine.code_waiting
                      ? t('codeWaiting')
                      : '—'}
                </td>
                <RowActions canEdit={canEdit}>
                  <SmallButton
                    label={t('change')}
                    onClick={() => setForm(machineForm(words, data, machine))}
                  />
                  <SmallButton
                    label={t('remove')}
                    onClick={() => askRemove(machineName(machine, language), [machine], null)}
                  />
                  <Button
                    small
                    kind="danger"
                    onClick={() => askDeleteMachine(machine, machineName(machine, language))}
                  >
                    {t('deleteForever')}
                  </Button>
                </RowActions>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <RemovedList
        canEdit={canEdit}
        problem={problem}
        items={data.removedMachines.map((machine) => ({
          key: machine.id,
          name: machineName(machine, language),
          restore: () => void act(machine.id, () => layoutApi.restoreMachine(machine.id)),
          remove: machine.has_history
            ? undefined
            : () =>
                askDelete(machineName(machine, language), () =>
                  layoutApi.deleteMachine(machine.id),
                ),
        }))}
      />
    </>
  );
}
