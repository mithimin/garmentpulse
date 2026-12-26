// apps/web/components/factory-setup/FloorsTab.tsx
//
// The "Floors" list of the Factory setup page.

import { DataTable } from '../DataTable';
import { EmptyMessage } from '../StateMessage';
import { layoutApi } from '../../data/layoutApi';
import type { Layout } from '../../data/layoutApi';
import { floorForm } from './forms';
import { floorLabel } from './names';
import { AddButton, RemovedList, RowActions, SmallButton, TableHead } from './ListParts';
import type { LayoutActions } from './useLayoutActions';
import { useLayoutText } from './useLayoutText';

export function FloorsTab({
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
  const { t } = words;
  return (
    <>
      <AddButton
        canEdit={canEdit}
        label={t('addFloor')}
        onClick={() => setForm(floorForm(words))}
      />
      {data.floors.length === 0 ? (
        <EmptyMessage />
      ) : (
        <DataTable stack>
          <TableHead canEdit={canEdit} titles={[t('floor'), t('name'), t('machineCount')]} />
          <tbody>
            {data.floors.map((floor) => (
              <tr key={floor.number}>
                <td data-label={t('floor')}>{floor.number}</td>
                <td data-label={t('name')}>{floor.name ?? '—'}</td>
                <td data-label={t('machineCount')}>{floor.machine_count}</td>
                <RowActions canEdit={canEdit}>
                  <SmallButton
                    label={t('change')}
                    onClick={() => setForm(floorForm(words, floor))}
                  />
                  <SmallButton
                    label={t('remove')}
                    onClick={() =>
                      askRemove(
                        `${t('floor')} ${floorLabel(floor)}`,
                        data.machines.filter((m) => m.floor === floor.number),
                        () => layoutApi.removeFloor(floor.number),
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
        items={data.removedFloors.map((floor) => ({
          key: String(floor.number),
          name: `${t('floor')} ${floorLabel(floor)}`,
          restore: () => void act(String(floor.number), () => layoutApi.restoreFloor(floor.number)),
          remove: () =>
            askDelete(`${t('floor')} ${floorLabel(floor)}`, () =>
              layoutApi.deleteFloor(floor.number),
            ),
        }))}
      />
    </>
  );
}
