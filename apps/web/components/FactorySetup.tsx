'use client';

// apps/web/components/FactorySetup.tsx
//
// The "Factory setup" page: floors, machine types, machines, and which worker
// has which machine (docs/api-contract.md 4.9). The manager changes things; the
// owner sees the same lists with no buttons (`canEdit` false). The database
// checks every rule again, so this page only has to show its answers.
// "Remove" only hides, and can be brought back. "Delete for ever" is a second
// step, offered only on something already removed.
// This file holds only the tabs and the pop-up boxes. Each list, the forms and
// the button actions have their own file in ./factory-setup.

import { useState } from 'react';
import { Button } from './Button';
import { Card } from './Card';
import { DataGate } from './DataGate';
import { DesignLayoutDialog } from './DesignLayoutDialog';
import { NeedsMachine } from './NeedsMachine';
import { SuggestMachinesDialog } from './SuggestMachinesDialog';
import { ConfirmDialog, FormDialog } from './LayoutDialogs';
import { loadLayout } from '../data/layoutApi';
import type { Layout } from '../data/layoutApi';
import { useBackendData } from '../data/useBackendData';
import { designLayoutText } from '../language/designLayoutText';
import { FloorsTab } from './factory-setup/FloorsTab';
import { MachinesTab } from './factory-setup/MachinesTab';
import { TypesTab } from './factory-setup/TypesTab';
import { useLayoutActions } from './factory-setup/useLayoutActions';
import { useLayoutText } from './factory-setup/useLayoutText';
import { WorkersTab } from './factory-setup/WorkersTab';

const TABS = ['floors', 'types', 'machines', 'workers'] as const;
type Tab = (typeof TABS)[number];

export function FactorySetup({ canEdit }: { canEdit: boolean }) {
  const { language, t } = useLayoutText();
  const layout = useBackendData(loadLayout);
  const [tab, setTab] = useState<Tab>('floors');
  const [designing, setDesigning] = useState(false);
  const [suggesting, setSuggesting] = useState<Layout | null>(null);
  const {
    form,
    setForm,
    confirm,
    setConfirm,
    problem,
    setProblem,
    act,
    done,
    askDelete,
    askDeleteMachine,
    askRemove,
  } = useLayoutActions(layout.reload);
  const shared = { canEdit, setForm, askRemove, askDelete, askDeleteMachine, act, problem };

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
        {(data) => (
          <Card className="card-list layout-card">
            {tab === 'floors' ? <FloorsTab data={data} {...shared} /> : null}
            {tab === 'types' ? <TypesTab data={data} {...shared} /> : null}
            {tab === 'machines' ? <MachinesTab data={data} {...shared} /> : null}
            {tab === 'workers' ? (
              <WorkersTab data={data} onSuggest={setSuggesting} {...shared} />
            ) : null}
          </Card>
        )}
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
