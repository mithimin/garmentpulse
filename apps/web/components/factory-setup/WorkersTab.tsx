// apps/web/components/factory-setup/WorkersTab.tsx
//
// The "Workers" list: which worker has which machine.

import { DataTable } from '../DataTable';
import { InviteCodeLink } from '../InviteCodeLink';
import { EmptyMessage } from '../StateMessage';
import type { Layout } from '../../data/layoutApi';
import { machineName, personName } from '../../language/localNames';
import { suggestText } from '../../language/suggestText';
import { workerForm } from './forms';
import { AddButton, RowActions, SmallButton, TableHead } from './ListParts';
import type { LayoutActions } from './useLayoutActions';
import { useLayoutText } from './useLayoutText';

export function WorkersTab({
  data,
  canEdit,
  setForm,
  onSuggest,
}: {
  data: Layout;
  canEdit: boolean;
  onSuggest: (data: Layout) => void;
} & Pick<LayoutActions, 'setForm'>) {
  const words = useLayoutText();
  const { language, t } = words;
  // The manager can go straight to the codes page to invite a new worker.
  const invite = canEdit ? <InviteCodeLink role="manager" /> : null;
  return data.workers.length === 0 ? (
    <>
      <div className="workers-actions">{invite}</div>
      <EmptyMessage />
    </>
  ) : (
    <>
      {/* Suggest machines on the left, the invite button on the right. */}
      <div className="workers-actions">
        <AddButton
          canEdit={canEdit}
          label={suggestText('open', language)}
          onClick={() => onSuggest(data)}
          disabled={data.workers.every((w) => w.machine)}
        />
        {invite}
      </div>
      <DataTable stack>
        <TableHead canEdit={canEdit} titles={[t('worker'), t('machine')]} />
        <tbody>
          {data.workers.map((worker) => (
            <tr key={worker.id}>
              <td data-label={t('worker')}>{personName(worker, language)}</td>
              <td data-label={t('machine')}>
                {worker.machine ? machineName(worker.machine, language) : t('noMachine')}
              </td>
              <RowActions canEdit={canEdit}>
                <SmallButton
                  label={t('change')}
                  onClick={() => setForm(workerForm(words, data, worker))}
                />
              </RowActions>
            </tr>
          ))}
        </tbody>
      </DataTable>
    </>
  );
}
