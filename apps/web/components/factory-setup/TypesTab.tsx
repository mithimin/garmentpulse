// apps/web/components/factory-setup/TypesTab.tsx
//
// The "Machine types" list of the Factory setup page.

import { DataTable } from '../DataTable';
import { EmptyMessage } from '../StateMessage';
import { layoutApi } from '../../data/layoutApi';
import type { Layout } from '../../data/layoutApi';
import { machineName } from '../../language/localNames';
import { typeForm } from './forms';
import { AddButton, RemovedList, RowActions, SmallButton, TableHead } from './ListParts';
import type { LayoutActions } from './useLayoutActions';
import { useLayoutText } from './useLayoutText';

export function TypesTab({
  data,
  canEdit,
  setForm,
  askRemove,
  askDelete,
  act,
  problem,
}: {
  data: Layout;
  canEdit: boolean;
} & Pick<LayoutActions, 'setForm' | 'askRemove' | 'askDelete' | 'act' | 'problem'>) {
  const words = useLayoutText();
  const { language, t } = words;
  return (
    <>
      <AddButton canEdit={canEdit} label={t('addType')} onClick={() => setForm(typeForm(words))} />
      {data.types.length === 0 ? (
        <EmptyMessage />
      ) : (
        <DataTable stack>
          <TableHead canEdit={canEdit} titles={[t('name'), t('machineCount')]} />
          <tbody>
            {data.types.map((type) => (
              <tr key={type.id}>
                <td data-label={t('name')}>{machineName(type, language)}</td>
                <td data-label={t('machineCount')}>{type.machine_count}</td>
                <RowActions canEdit={canEdit}>
                  <SmallButton label={t('change')} onClick={() => setForm(typeForm(words, type))} />
                  <SmallButton
                    label={t('remove')}
                    onClick={() =>
                      askRemove(
                        machineName(type, language),
                        data.machines.filter((m) => m.type?.id === type.id),
                        () => layoutApi.removeMachineType(type.id),
                      )
                    }
                  />
                </RowActions>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <RemovedList
        canEdit={canEdit}
        problem={problem}
        items={data.removedTypes.map((type) => ({
          key: type.id,
          name: machineName(type, language),
          restore: () => void act(type.id, () => layoutApi.restoreMachineType(type.id)),
          remove: () =>
            askDelete(machineName(type, language), () => layoutApi.deleteMachineType(type.id)),
        }))}
      />
    </>
  );
}
