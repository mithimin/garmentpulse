'use client';

// apps/web/components/SuggestMachinesDialog.tsx
//
// The "Suggest machines" box on the Factory setup page (task GP-35). It lists the
// workers who have no machine, with a free machine already picked for each (a
// plain rule, no AI). The manager can change any choice, and nothing is saved
// until "Save". The database saves all the pairs together, or none.

import { useState } from 'react';
import { suggestMachines } from '@garmentpulse/shared';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { Field, SelectInput } from './Field';
import { layoutApi } from '../data/layoutApi';
import type { Layout } from '../data/layoutApi';
import { errorSentence } from '../language/errorText';
import { useLanguage } from '../language/LanguageContext';
import { machineName, personName } from '../language/localNames';
import { screenText } from '../language/screenText';
import { suggestText } from '../language/suggestText';

export function SuggestMachinesDialog({
  layout,
  onClose,
  onDone,
}: {
  layout: Layout;
  onClose: () => void;
  onDone: () => void;
}) {
  const { language } = useLanguage();
  const t = (key: Parameters<typeof suggestText>[0]) => suggestText(key, language);
  const [suggestion] = useState(() => suggestMachines(layout.workers, layout.machines));
  const [picked, setPicked] = useState<Record<string, string>>(() =>
    Object.fromEntries(suggestion.rows.map((r) => [r.worker.id, r.machineId ?? ''])),
  );
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const pairs = Object.entries(picked)
    .filter(([, machineId]) => machineId)
    .map(([worker_id, machine_id]) => ({ worker_id, machine_id }));
  const twice = new Set(pairs.map((p) => p.machine_id)).size !== pairs.length;
  const left = suggestion.rows.length - suggestion.free.length;

  async function save() {
    setBusy(true);
    setProblem('');
    try {
      await layoutApi.applyWorkerAssignments(pairs);
      onDone();
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      setProblem(
        code === 'INVALID_INPUT' || code === 'MACHINE_TAKEN' || code === 'NOT_FOUND'
          ? t('changed')
          : errorSentence(error, language),
      );
      setBusy(false);
    }
  }

  return (
    <Dialog label={t('title')} onClose={onClose} wide>
      <h2>{t('title')}</h2>
      <p className="dialog-sub">{t('intro')}</p>
      <div className="layout-form design-preview">
        {suggestion.rows.map(({ worker }) => (
          <Field key={worker.id} label={personName(worker, language)}>
            {(id) => (
              <SelectInput
                id={id}
                value={picked[worker.id]}
                onChange={(e) => setPicked({ ...picked, [worker.id]: e.target.value })}
              >
                <option value="">{t('none')}</option>
                {suggestion.free.map((m) => (
                  <option key={m.id} value={m.id}>
                    {machineName(m, language)}
                    {m.seat ? ` · ${m.floor} · ${m.seat}` : ''}
                  </option>
                ))}
              </SelectInput>
            )}
          </Field>
        ))}
      </div>
      {left > 0 ? (
        <p className="layout-note">{t('notEnough').replace('{n}', String(left))}</p>
      ) : null}
      {twice || problem ? (
        <p className="field-error" role="alert">
          {twice ? t('twice') : problem}
        </p>
      ) : null}
      <div className="dialog-actions layout-actions">
        <Button onClick={onClose}>{screenText('cancel', language)}</Button>
        <Button
          kind="main"
          onClick={() => void save()}
          disabled={busy || twice || pairs.length === 0}
        >
          {t('save')}
        </Button>
      </div>
    </Dialog>
  );
}
