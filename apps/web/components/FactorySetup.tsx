'use client';

// apps/web/components/FactorySetup.tsx
//
// The "Factory setup" page: floors, machine types, machines, and which worker
// has which machine (docs/api-contract.md 4.9). The manager changes things; the
// owner sees the same lists with no buttons (`canEdit` false). The database
// checks every rule again, so this page only has to show its answers.
// "Remove" only hides, and can be brought back. "Delete for ever" is a second
// step, offered only on something already removed.

import { useState } from 'react';
import type { ReactNode } from 'react';
import type { FactoryMachine, FactoryWorker, Floor, MachineType } from '@garmentpulse/shared';
import { Button } from './Button';
import { Card } from './Card';
import { DataGate } from './DataGate';
import { DataTable } from './DataTable';
import { DesignLayoutDialog } from './DesignLayoutDialog';
import { InviteCodeLink } from './InviteCodeLink';
import { NeedsMachine } from './NeedsMachine';
import { SuggestMachinesDialog } from './SuggestMachinesDialog';
import { ConfirmDialog, FormDialog } from './LayoutDialogs';
import type { ConfirmRequest, FormRequest } from './LayoutDialogs';
import { EmptyMessage } from './StateMessage';
import { layoutApi, loadLayout } from '../data/layoutApi';
import type { Layout } from '../data/layoutApi';
import { REFRESH_EVENT, useBackendData } from '../data/useBackendData';
import { removeMachines } from '../data/removeFromLayout';
import { errorSentence } from '../language/errorText';
import { useLanguage } from '../language/LanguageContext';
import { designLayoutText } from '../language/designLayoutText';
import { screenText } from '../language/screenText';
import { layoutText } from '../language/layoutText';
import { suggestText } from '../language/suggestText';
import { machineName, personName } from '../language/localNames';
import { localizeDigits } from '../language/format';
import { hintText } from '../language/hintText';

const TABS = ['floors', 'types', 'machines', 'workers'] as const;
type Tab = (typeof TABS)[number];

/**
 * Nobody types a Bangla name any more. One saved earlier is kept while the English
 * name stays the same, so changing a floor or seat does not wipe it.
 */
function keptNameBn(old: { name: string; name_bn?: string | null } | undefined, name: string) {
  return old && old.name === name.trim() ? (old.name_bn ?? null) : null;
}

export function FactorySetup({ canEdit }: { canEdit: boolean }) {
  const { language } = useLanguage();
  const layout = useBackendData(loadLayout);
  const [tab, setTab] = useState<Tab>('floors');
  const [form, setForm] = useState<FormRequest | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [problem, setProblem] = useState<{ key: string; text: string } | null>(null);
  const [designing, setDesigning] = useState(false);
  const [suggesting, setSuggesting] = useState<Layout | null>(null);

  const t = (key: Parameters<typeof layoutText>[0]) => layoutText(key, language);

  /** For the one-click actions (remove, bring back). */
  async function act(key: string, run: () => Promise<unknown>) {
    setProblem(null);
    try {
      await run();
    } catch (error) {
      setProblem({ key, text: errorSentence(error, language) });
    }
    await layout.reload();
  }

  function done() {
    setForm(null);
    setConfirm(null);
    setProblem(null);
    // The lists and the "assign a machine" notice read again.
    window.dispatchEvent(new Event(REFRESH_EVENT));
  }

  const askDelete = (name: string, run: () => Promise<unknown>) =>
    setConfirm({
      title: t('deleteForever'),
      text: t('confirmDelete').replace('{name}', name),
      run,
    });

  const floorLabel = (floor: { number: number; name: string | null }) =>
    floor.name ? `${floor.number} · ${floor.name}` : String(floor.number);

  /**
   * Every removal opens a box in the middle of the screen first; anything that goes
   * wrong is written in that box. Machines that go with it are taken from their
   * workers, and the box says who will need a new one.
   */
  function askRemove(
    name: string,
    machines: FactoryMachine[],
    then: (() => Promise<unknown>) | null,
  ) {
    setProblem(null);
    const parts = [t('removeAsk').replace('{name}', name)];
    // For a single machine the question already names it.
    if (then && machines.length > 0) {
      const count = localizeDigits(String(machines.length), language);
      parts.push(t('removeWarning').replace('{count}', count));
    }
    const names = machines.flatMap((m) => (m.worker ? [personName(m.worker, language)] : []));
    if (names.length > 0) parts.push(t('willNeedMachine').replace('{names}', names.join(', ')));
    setConfirm({
      title: t('remove'),
      text: parts.join(' '),
      blocked: machines.some((m) => m.code_waiting) ? t('takenOnRemove') : undefined,
      run: async () => {
        await removeMachines(machines);
        await then?.();
      },
    });
  }

  // ---- the forms ----------------------------------------------------------

  const floorForm = (floor?: Floor): FormRequest => ({
    title: floor ? `${t('floor')} ${floor.number}` : t('addFloor'),
    fields: [
      ...(floor
        ? []
        : [
            {
              key: 'number',
              label: t('floorNumber'),
              value: '',
              number: true,
              hint: hintText('floorNumber', language),
            },
          ]),
      {
        key: 'name',
        label: t('nameOptional'),
        value: floor?.name ?? '',
        maxLength: 40,
        hint: hintText('floorName', language),
      },
    ],
    save: (v) =>
      floor
        ? layoutApi.renameFloor(floor.number, v.name)
        : layoutApi.addFloor(Number(v.number) || 0, v.name),
  });

  const typeForm = (type?: MachineType): FormRequest => ({
    title: type ? t('change') : t('addType'),
    fields: [
      {
        key: 'name',
        label: t('name'),
        value: type?.name ?? '',
        maxLength: 40,
        hint: hintText('typeName', language),
      },
    ],
    save: (v) =>
      type
        ? layoutApi.renameMachineType(type.id, v.name, keptNameBn(type, v.name))
        : layoutApi.addMachineType(v.name, null),
  });

  const machineForm = (data: Layout, machine?: FactoryMachine): FormRequest => ({
    title: machine ? t('change') : t('addMachine'),
    fields: [
      {
        key: 'name',
        label: t('name'),
        value: machine?.name ?? '',
        maxLength: 80,
        hint: hintText('machineName', language),
      },
      {
        key: 'type',
        label: t('type'),
        hint: hintText('machineType', language),
        value: machine?.type?.id ?? '',
        options: [
          { value: '', label: screenText('chooseOne', language) },
          ...data.types.map((x) => ({ value: x.id, label: machineName(x, language) })),
        ],
      },
      {
        key: 'floor',
        label: t('floor'),
        hint: hintText('machineFloor', language),
        value: String(machine?.floor ?? ''),
        options: [
          { value: '', label: screenText('chooseOne', language) },
          ...data.floors.map((x) => ({ value: String(x.number), label: floorLabel(x) })),
        ],
      },
      {
        key: 'code',
        label: t('code'),
        value: machine?.code ?? '',
        maxLength: 20,
        hint: hintText('machineCode', language),
      },
      {
        key: 'seat',
        label: t('seat'),
        value: machine?.seat ?? '',
        maxLength: 3,
        hint: hintText('machineSeat', language),
      },
    ],
    save: (v) => {
      const input = {
        name: v.name,
        machineTypeId: v.type,
        floorNumber: Number(v.floor),
        code: v.code || null,
        seat: v.seat || null,
        nameBn: keptNameBn(machine, v.name),
      };
      return machine ? layoutApi.updateMachine(machine.id, input) : layoutApi.addMachine(input);
    },
  });

  const workerForm = (data: Layout, worker: FactoryWorker): FormRequest => {
    // Only machines that are free, plus the one this worker has now.
    const free = data.machines.filter(
      (m) => m.id === worker.machine?.id || (!m.worker && !m.code_waiting),
    );
    return {
      title: personName(worker, language),
      fields: [
        {
          key: 'machine',
          label: t('machine'),
          hint: hintText('assignMachine', language),
          value: worker.machine?.id ?? '',
          options: [
            { value: '', label: t('noMachine') },
            ...free.map((m) => ({ value: m.id, label: machineName(m, language) })),
          ],
        },
      ],
      save: (v) => layoutApi.setWorkerMachine(worker.id, v.machine || null),
    };
  };

  // ---- the lists ----------------------------------------------------------

  const actions = (children: ReactNode) =>
    canEdit ? <td className="actions layout-row-actions">{children}</td> : null;

  const small = (label: string, onClick: () => void) => (
    <Button small onClick={onClick}>
      {label}
    </Button>
  );

  /** The hidden things under a list: bring back, or delete for ever. */
  const removed = (
    items: { key: string; name: string; restore: () => void; remove?: () => void }[],
  ) =>
    items.length === 0 ? null : (
      <>
        <h3 className="layout-removed-title">{t('removedTitle')}</h3>
        <ul className="layout-removed">
          {items.map((item) => (
            <li key={item.key}>
              <span>{item.name}</span>
              {problem?.key === item.key ? (
                <span className="field-error" role="alert">
                  {problem.text}
                </span>
              ) : null}
              {canEdit ? (
                <span className="layout-row-actions">
                  {small(t('bringBack'), item.restore)}
                  {item.remove ? (
                    <Button small kind="danger" onClick={item.remove}>
                      {t('deleteForever')}
                    </Button>
                  ) : (
                    <span className="layout-note">{t('keptForHistory')}</span>
                  )}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </>
    );

  const head = (...titles: string[]) => (
    <thead>
      <tr>
        {titles.map((title) => (
          <th key={title}>{title}</th>
        ))}
        {canEdit ? <th aria-hidden="true" /> : null}
      </tr>
    </thead>
  );

  const addButton = (label: string, onClick: () => void, disabled = false) =>
    canEdit ? (
      <div>
        <Button kind="main" onClick={onClick} disabled={disabled}>
          {label}
        </Button>
      </div>
    ) : null;

  function floorsTab(data: Layout) {
    return (
      <>
        {addButton(t('addFloor'), () => setForm(floorForm()))}
        {data.floors.length === 0 ? (
          <EmptyMessage />
        ) : (
          <DataTable stack>
            {head(t('floor'), t('name'), t('machineCount'))}
            <tbody>
              {data.floors.map((floor) => (
                <tr key={floor.number}>
                  <td data-label={t('floor')}>{floor.number}</td>
                  <td data-label={t('name')}>{floor.name ?? '—'}</td>
                  <td data-label={t('machineCount')}>{floor.machine_count}</td>
                  {actions(
                    <>
                      {small(t('change'), () => setForm(floorForm(floor)))}
                      {small(t('remove'), () =>
                        askRemove(
                          `${t('floor')} ${floorLabel(floor)}`,
                          data.machines.filter((m) => m.floor === floor.number),
                          () => layoutApi.removeFloor(floor.number),
                        ),
                      )}
                    </>,
                  )}
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
        {removed(
          data.removedFloors.map((floor) => ({
            key: String(floor.number),
            name: `${t('floor')} ${floorLabel(floor)}`,
            restore: () =>
              void act(String(floor.number), () => layoutApi.restoreFloor(floor.number)),
            remove: () =>
              askDelete(`${t('floor')} ${floorLabel(floor)}`, () =>
                layoutApi.deleteFloor(floor.number),
              ),
          })),
        )}
      </>
    );
  }

  function typesTab(data: Layout) {
    return (
      <>
        {addButton(t('addType'), () => setForm(typeForm()))}
        {data.types.length === 0 ? (
          <EmptyMessage />
        ) : (
          <DataTable stack>
            {head(t('name'), t('machineCount'))}
            <tbody>
              {data.types.map((type) => (
                <tr key={type.id}>
                  <td data-label={t('name')}>{machineName(type, language)}</td>
                  <td data-label={t('machineCount')}>{type.machine_count}</td>
                  {actions(
                    <>
                      {small(t('change'), () => setForm(typeForm(type)))}
                      {small(t('remove'), () =>
                        askRemove(
                          machineName(type, language),
                          data.machines.filter((m) => m.type?.id === type.id),
                          () => layoutApi.removeMachineType(type.id),
                        ),
                      )}
                    </>,
                  )}
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
        {removed(
          data.removedTypes.map((type) => ({
            key: type.id,
            name: machineName(type, language),
            restore: () => void act(type.id, () => layoutApi.restoreMachineType(type.id)),
            remove: () =>
              askDelete(machineName(type, language), () => layoutApi.deleteMachineType(type.id)),
          })),
        )}
      </>
    );
  }

  function machinesTab(data: Layout) {
    const missing = data.floors.length === 0 || data.types.length === 0;
    return (
      <>
        {canEdit && missing ? <p>{t('needFirst')}</p> : null}
        {addButton(t('addMachine'), () => setForm(machineForm(data)), missing)}
        {data.machines.length === 0 ? (
          <EmptyMessage />
        ) : (
          <DataTable stack>
            {head(t('name'), t('codeShort'), t('type'), t('floor'), t('seatShort'), t('worker'))}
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
                  {actions(
                    <>
                      {small(t('change'), () => setForm(machineForm(data, machine)))}
                      {small(t('remove'), () =>
                        askRemove(machineName(machine, language), [machine], null),
                      )}
                    </>,
                  )}
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
        {removed(
          data.removedMachines.map((machine) => ({
            key: machine.id,
            name: machineName(machine, language),
            restore: () => void act(machine.id, () => layoutApi.restoreMachine(machine.id)),
            remove: machine.has_history
              ? undefined
              : () =>
                  askDelete(machineName(machine, language), () =>
                    layoutApi.deleteMachine(machine.id),
                  ),
          })),
        )}
      </>
    );
  }

  function workersTab(data: Layout) {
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
          {addButton(
            suggestText('open', language),
            () => setSuggesting(data),
            data.workers.every((w) => w.machine),
          )}
          {invite}
        </div>
        <DataTable stack>
          {head(t('worker'), t('machine'))}
          <tbody>
            {data.workers.map((worker) => (
              <tr key={worker.id}>
                <td data-label={t('worker')}>{personName(worker, language)}</td>
                <td data-label={t('machine')}>
                  {worker.machine ? machineName(worker.machine, language) : t('noMachine')}
                </td>
                {actions(small(t('change'), () => setForm(workerForm(data, worker))))}
              </tr>
            ))}
          </tbody>
        </DataTable>
      </>
    );
  }

  const views = { floors: floorsTab, types: typesTab, machines: machinesTab, workers: workersTab };

  return (
    <>
      <div className="greeting">
        <h1>{t('title')}</h1>
        <p className="greeting-line">{t(canEdit ? 'helpManager' : 'helpOwner')}</p>
        {canEdit ? (
          <div>
            <Button kind="main" onClick={() => setDesigning(true)}>
              {designLayoutText('open', language)}
            </Button>
          </div>
        ) : null}
      </div>
      {canEdit ? <NeedsMachine /> : null}
      <div className="filter-tabs" role="group" aria-label={t('title')}>
        {TABS.map((name) => (
          <button
            key={name}
            type="button"
            className={name === tab ? 'filter-tab filter-tab-active' : 'filter-tab'}
            aria-pressed={name === tab}
            onClick={() => {
              setTab(name);
              setProblem(null);
            }}
          >
            {t(name)}
          </button>
        ))}
      </div>
      <DataGate state={layout}>
        {(data) => <Card className="card-list layout-card">{views[tab](data)}</Card>}
      </DataGate>
      {suggesting ? (
        <SuggestMachinesDialog
          layout={suggesting}
          onClose={() => setSuggesting(null)}
          onDone={() => {
            setSuggesting(null);
            void layout.reload();
          }}
        />
      ) : null}
      {designing ? (
        <DesignLayoutDialog
          onClose={() => setDesigning(false)}
          onDone={() => {
            setDesigning(false);
            void layout.reload();
          }}
        />
      ) : null}
      {form ? <FormDialog request={form} onClose={() => setForm(null)} onDone={done} /> : null}
      {confirm ? (
        <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} onDone={done} />
      ) : null}
    </>
  );
}
