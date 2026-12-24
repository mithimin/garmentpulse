'use client';

// apps/web/components/NeedsMachine.tsx
//
// A notice for the manager: the workers who have no machine (for example after
// their machine or floor was removed), each with a button to give them one by
// hand. It shows nothing when every worker has a machine.

import { useState } from 'react';
import { Button } from './Button';
import { FormDialog } from './LayoutDialogs';
import type { FormRequest } from './LayoutDialogs';
import { layoutApi } from '../data/layoutApi';
import { REFRESH_EVENT, useBackendData } from '../data/useBackendData';
import { useLanguage } from '../language/LanguageContext';
import { layoutText } from '../language/layoutText';
import { machineName, personName } from '../language/localNames';
import { screenText } from '../language/screenText';

async function loadNeeds() {
  const [workers, machines] = await Promise.all([
    layoutApi.listWorkers(),
    layoutApi.listFactoryMachines(),
  ]);
  return {
    waiting: workers.filter((w) => !w.machine),
    free: machines.filter((m) => !m.worker && !m.code_waiting),
  };
}

export function NeedsMachine() {
  const { language } = useLanguage();
  const needs = useBackendData(loadNeeds);
  const [form, setForm] = useState<FormRequest | null>(null);
  const data = needs.data;
  if (!data || data.waiting.length === 0) return null;

  return (
    <section className="card needs-machine" role="status">
      <h2>{layoutText('needMachineTitle', language)}</h2>
      {data.free.length === 0 ? <p>{screenText('noFreeMachine', language)}</p> : null}
      <ul>
        {data.waiting.map((worker) => {
          const name = personName(worker, language);
          const title = layoutText('assignTo', language).replace('{name}', name);
          return (
            <li key={worker.id}>
              <span>{name}</span>
              <Button
                small
                disabled={data.free.length === 0}
                onClick={() =>
                  setForm({
                    title,
                    fields: [
                      {
                        key: 'machine',
                        label: layoutText('machine', language),
                        value: '',
                        options: [
                          { value: '', label: screenText('chooseOne', language) },
                          ...data.free.map((m) => ({
                            value: m.id,
                            label: machineName(m, language),
                          })),
                        ],
                      },
                    ],
                    save: (v) => layoutApi.setWorkerMachine(worker.id, v.machine || null),
                  })
                }
              >
                {layoutText('assignMachine', language)}
              </Button>
            </li>
          );
        })}
      </ul>
      {form ? (
        <FormDialog
          request={form}
          onClose={() => setForm(null)}
          onDone={() => {
            setForm(null);
            // Every list on the page reads again, this one too.
            window.dispatchEvent(new Event(REFRESH_EVENT));
          }}
        />
      ) : null}
    </section>
  );
}
