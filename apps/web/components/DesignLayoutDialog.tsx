'use client';

// apps/web/components/DesignLayoutDialog.tsx
//
// The "Design with AI" box on the Factory setup page (docs/api-contract.md 4.12
// and 4.13). Three steps in one box:
//   1. the manager fills a short form,
//   2. the AI PROPOSES a layout (nothing is saved),
//   3. the manager looks at it and presses "Save layout", or goes back and changes
//      the form. Only that last press saves, in one go, all or nothing.
// The server and the database check everything again, so this box only shows
// their answers in friendly sentences.

import { useState } from 'react';
import type { FormEvent } from 'react';
import { MAX_LAYOUT_DESCRIPTION_LENGTH, getApiErrorCode } from '@garmentpulse/shared';
import type { LayoutForm, LayoutProposal } from '@garmentpulse/shared';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { Field, TextAreaInput, TextInput } from './Field';
import { layoutApi } from '../data/layoutApi';
import { proposeLayout } from '../data/designLayoutApi';
import { errorSentence } from '../language/errorText';
import { useLanguage } from '../language/LanguageContext';
import { designLayoutText } from '../language/designLayoutText';
import { screenText } from '../language/screenText';
import { hintText } from '../language/hintText';

type TypeRow = { name: string; count: string };

const PREVIEW_ROWS = 8;

export function DesignLayoutDialog({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: () => void;
}) {
  const { language } = useLanguage();
  const t = (key: Parameters<typeof designLayoutText>[0]) => designLayoutText(key, language);

  const [floors, setFloors] = useState('');
  const [rows, setRows] = useState('');
  const [seats, setSeats] = useState('');
  const [types, setTypes] = useState<TypeRow[]>([{ name: '', count: '' }]);
  const [description, setDescription] = useState('');
  const [proposal, setProposal] = useState<LayoutProposal | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  function sentence(error: unknown): string {
    const code = getApiErrorCode(error instanceof Error ? { message: error.message } : error);
    if (code === 'INVALID_INPUT') return t('checkForm');
    if (code === 'ASSISTANT_BUSY') return t('busy');
    if (code === 'ASSISTANT_UNAVAILABLE') return t('unavailable');
    return errorSentence(error, language);
  }

  function readForm(): LayoutForm {
    return {
      floor_count: Number(floors),
      rows_per_floor: Number(rows),
      seats_per_row: Number(seats),
      machine_types: types.map((x) => ({ name: x.name.trim(), count: Number(x.count) })),
      description: description.trim(),
    };
  }

  async function design(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem('');
    try {
      setProposal(await proposeLayout(readForm()));
    } catch (error) {
      setProblem(sentence(error));
    }
    setBusy(false);
  }

  async function save() {
    if (!proposal) return;
    setBusy(true);
    setProblem('');
    try {
      await layoutApi.applyLayout(proposal);
      onDone();
    } catch (error) {
      setProblem(sentence(error));
      setBusy(false);
    }
  }

  const setType = (index: number, change: Partial<TypeRow>) =>
    setTypes(types.map((x, i) => (i === index ? { ...x, ...change } : x)));

  const numberBox = (label: string, hint: string, value: string, set: (v: string) => void) => (
    <Field label={label} hint={hint}>
      {(id) => (
        <TextInput
          id={id}
          inputMode="numeric"
          maxLength={2}
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      )}
    </Field>
  );

  const problemLine = problem ? (
    <p className="field-error" role="alert">
      {problem}
    </p>
  ) : null;

  if (proposal) {
    return (
      <Dialog label={t('previewTitle')} onClose={onClose} wide>
        <h2>{t('previewTitle')}</h2>
        <p className="dialog-sub">
          {t('summary')
            .replace('{floors}', String(proposal.floors.length))
            .replace('{types}', String(proposal.machine_types.length))
            .replace('{machines}', String(proposal.machines.length))}
        </p>
        <div className="layout-form design-preview">
          {proposal.floors.map((floor) => {
            const here = proposal.machines.filter((m) => m.floor === floor.number);
            return (
              <section key={floor.number} className="design-floor">
                <h3>
                  {t('floor')} {floor.number}
                  {floor.name ? ` · ${floor.name}` : ''}{' '}
                  <span className="layout-note">
                    ({t('machines')}: {here.length})
                  </span>
                </h3>
                <ul className="design-machines">
                  {here.slice(0, PREVIEW_ROWS).map((m) => (
                    <li key={m.name}>
                      <span>{m.name}</span>
                      <span className="code">{m.code}</span>
                      <span>
                        {m.type} · {m.seat}
                      </span>
                    </li>
                  ))}
                  {here.length > PREVIEW_ROWS ? (
                    <li className="layout-note">
                      {t('moreMachines').replace('{n}', String(here.length - PREVIEW_ROWS))}
                    </li>
                  ) : null}
                </ul>
              </section>
            );
          })}
        </div>
        {problemLine}
        <div className="dialog-actions layout-actions">
          <Button onClick={() => setProposal(null)} disabled={busy}>
            {t('change')}
          </Button>
          <Button kind="main" onClick={() => void save()} disabled={busy}>
            {t('save')}
          </Button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog label={t('title')} onClose={onClose} wide>
      <h2>{t('title')}</h2>
      <p className="dialog-sub">{t('intro')}</p>
      <form className="layout-form" onSubmit={design} noValidate>
        {numberBox(t('floorCount'), hintText('floorCount', language), floors, setFloors)}
        {numberBox(t('rows'), hintText('rows', language), rows, setRows)}
        {numberBox(t('seats'), hintText('seats', language), seats, setSeats)}
        <h3 className="layout-removed-title">{t('machineTypes')}</h3>
        {types.map((row, index) => (
          <div key={index} className="design-type-row">
            <Field label={t('typeName')} hint={hintText('typeName', language)}>
              {(id) => (
                <TextInput
                  id={id}
                  maxLength={40}
                  value={row.name}
                  onChange={(e) => setType(index, { name: e.target.value })}
                />
              )}
            </Field>
            <Field label={t('typeCount')} hint={hintText('typeCount', language)}>
              {(id) => (
                <TextInput
                  id={id}
                  inputMode="numeric"
                  maxLength={3}
                  value={row.count}
                  onChange={(e) => setType(index, { count: e.target.value })}
                />
              )}
            </Field>
            {types.length > 1 ? (
              <Button small onClick={() => setTypes(types.filter((_, i) => i !== index))}>
                {t('removeType')}
              </Button>
            ) : null}
          </div>
        ))}
        {types.length < 20 ? (
          <div>
            <Button small onClick={() => setTypes([...types, { name: '', count: '' }])}>
              {t('addType')}
            </Button>
          </div>
        ) : null}
        <Field label={t('description')} hint={hintText('layoutWish', language)}>
          {(id) => (
            <TextAreaInput
              id={id}
              rows={3}
              maxLength={MAX_LAYOUT_DESCRIPTION_LENGTH}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          )}
        </Field>
        <p className="layout-note">{t('note')}</p>
        {busy ? <p role="status">{t('working')}</p> : null}
        {problemLine}
        <div className="dialog-actions layout-actions">
          <Button onClick={onClose}>{screenText('cancel', language)}</Button>
          <Button kind="main" type="submit" disabled={busy}>
            {t('design')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
