'use client';

// apps/web/components/PartLimitsCard.tsx
//
// The owner's "Limit for each part" box on the Repair costs page. The owner picks
// a part, sees its limit, types a new one and presses Save. Every change is kept, so
// the owner can change a limit as many times as needed, and can open the list of
// all changes. The owner can also add a new part. A part up to its limit is
// approved by itself, a bigger one (or a part with no limit) waits for the owner
// (docs/api-contract.md section 4.8). Works with the real backend or the fake
// data in fakeExpenseStore.ts. Owned by Mithi.

import { useState } from 'react';
import type { FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { ApiError } from '@garmentpulse/shared';
import type { PartLimitChange, PartType } from '@garmentpulse/shared';
import { addPartType, partLimitHistory, setPartLimit, usePartTypes } from '../data/useExpenseData';
import { useLanguage } from '../language/LanguageContext';
import { errorSentence } from '../language/errorText';
import { englishDigits, formatDateTime, formatTaka } from '../language/format';
import { screenText } from '../language/screenText';
import { hintText } from '../language/hintText';
import { Button } from './Button';
import { Card } from './Card';
import { DataGate } from './DataGate';
import { Field, SelectInput, TextInput } from './Field';

/** The typed text as an amount, or null when it is not a valid limit. */
function parseLimit(text: string): number | null {
  const plain = englishDigits(text).replace(/[,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(plain)) return null;
  const value = Number(plain);
  return value <= 10_000_000 ? value : null;
}

export function PartLimitsCard() {
  const { language } = useLanguage();
  const parts = usePartTypes();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [problem, setProblem] = useState<unknown>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<PartLimitChange[] | null>(null);
  const [newName, setNewName] = useState('');
  const [addedNote, setAddedNote] = useState(false);
  const [nameRefused, setNameRefused] = useState(false);
  // The box starts folded. Clicking the header opens or folds the whole box.
  const [open, setOpen] = useState(false);

  return (
    <Card className="card-list limit-card">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            width: '100%',
            padding: 0,
            border: 'none',
            background: 'none',
            color: 'inherit',
            font: 'inherit',
            textAlign: 'left',
            cursor: 'pointer',
          }}
        >
          {screenText('partLimitsTitle', language)}
          <ChevronDown
            size={20}
            strokeWidth={1.8}
            aria-hidden="true"
            style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}
          />
        </button>
      </h2>
      {open ? (
        <>
          <p className="limit-help">{screenText('partLimitsHelpReal', language)}</p>
          <DataGate state={parts}>
            {(list) => {
              const chosen: PartType | undefined = list.find((p) => p.id === chosenId);
              const current = chosen?.limit ?? null;

              async function save(event: FormEvent) {
                event.preventDefault();
                if (!chosen) return;
                setSaved(false);
                setProblem(null);
                const amount = parseLimit(text);
                if (amount === null) {
                  setInvalid(true);
                  return;
                }
                setBusy(true);
                try {
                  await setPartLimit(chosen.id, amount);
                  setText('');
                  setSaved(true);
                  parts.reload();
                  if (history !== null) setHistory(await partLimitHistory(chosen.id));
                } catch (error) {
                  setProblem(error);
                }
                setBusy(false);
              }

              async function toggleHistory() {
                if (!chosen) return;
                if (history !== null) {
                  setHistory(null);
                  return;
                }
                try {
                  setHistory(await partLimitHistory(chosen.id));
                } catch (error) {
                  setProblem(error);
                }
              }

              async function addPart(event: FormEvent) {
                event.preventDefault();
                setProblem(null);
                setAddedNote(false);
                setNameRefused(false);
                setSaved(false);
                setBusy(true);
                try {
                  const added = await addPartType(newName);
                  setNewName('');
                  setAddedNote(true);
                  setChosenId(added.id);
                  // The list of changes on screen belonged to the part shown before.
                  setHistory(null);
                  parts.reload();
                } catch (error) {
                  // INVALID_INPUT here means the name is already on the list (or too long).
                  if (error instanceof ApiError && error.code === 'INVALID_INPUT') {
                    setNameRefused(true);
                  } else {
                    setProblem(error);
                  }
                }
                setBusy(false);
              }

              return (
                <div className="part-limits">
                  <Field
                    label={screenText('partPick', language)}
                    below={hintText('partPick', language)}
                  >
                    {(id) => (
                      <SelectInput
                        id={id}
                        value={chosen?.id ?? ''}
                        onChange={(event) => {
                          setChosenId(event.target.value);
                          setHistory(null);
                          setSaved(false);
                          setInvalid(false);
                        }}
                      >
                        <option value="">{screenText('chooseOne', language)}</option>
                        {list.map((part) => (
                          <option key={part.id} value={part.id}>
                            {part.name}
                          </option>
                        ))}
                      </SelectInput>
                    )}
                  </Field>

                  <p className="limit-now" hidden={!chosen}>
                    {current === null
                      ? screenText('partLimitNoneYet', language)
                      : screenText('partLimitCurrent', language).replace(
                          '{amount}',
                          formatTaka(current.amount, language),
                        )}
                  </p>

                  <form className="limit-form" onSubmit={(event) => void save(event)} noValidate>
                    <Field
                      label={screenText('limitInputLabel', language)}
                      hint={hintText('partLimit', language)}
                      error={invalid ? screenText('limitInvalid', language) : undefined}
                    >
                      {(fieldId) => (
                        <TextInput
                          id={fieldId}
                          inputMode="decimal"
                          autoComplete="off"
                          value={text}
                          onChange={(event) => {
                            setText(event.target.value);
                            setInvalid(false);
                            setSaved(false);
                          }}
                        />
                      )}
                    </Field>
                    <Button
                      type="submit"
                      kind="main"
                      disabled={busy || !chosen || text.trim() === ''}
                    >
                      {screenText(busy ? 'saving' : 'limitSave', language)}
                    </Button>
                  </form>
                  {saved ? (
                    <p className="limit-saved" role="status">
                      {screenText('limitSaved', language)}
                    </p>
                  ) : null}

                  <Button
                    type="button"
                    kind="second"
                    onClick={() => void toggleHistory()}
                    disabled={!chosen}
                  >
                    {screenText(
                      history !== null ? 'partLimitHideHistory' : 'partLimitShowHistory',
                      language,
                    )}
                  </Button>
                  {history !== null ? (
                    history.length === 0 ? (
                      <p className="limit-help">{screenText('partLimitHistoryNone', language)}</p>
                    ) : (
                      <ul className="limit-history">
                        {history.map((row) => (
                          <li key={row.set_at + row.amount}>
                            {screenText('partLimitHistoryRow', language)
                              .replace('{amount}', formatTaka(row.amount, language))
                              .replace('{name}', row.set_by.display_name)
                              .replace('{when}', formatDateTime(row.set_at, language))}
                          </li>
                        ))}
                      </ul>
                    )
                  ) : null}

                  <form className="limit-form" onSubmit={(event) => void addPart(event)} noValidate>
                    <Field
                      label={screenText('partAddLabel', language)}
                      hint={hintText('newPart', language)}
                      error={nameRefused ? screenText('partAddRefused', language) : undefined}
                    >
                      {(fieldId) => (
                        <TextInput
                          id={fieldId}
                          autoComplete="off"
                          value={newName}
                          maxLength={40}
                          onChange={(event) => {
                            setNewName(event.target.value);
                            setAddedNote(false);
                            setNameRefused(false);
                          }}
                        />
                      )}
                    </Field>
                    <Button type="submit" kind="second" disabled={busy || newName.trim() === ''}>
                      {screenText('partAddSave', language)}
                    </Button>
                  </form>
                  {addedNote ? (
                    <p className="limit-saved" role="status">
                      {screenText('partAddSaved', language)}
                    </p>
                  ) : null}

                  {problem ? (
                    <p className="field-error" role="alert">
                      {errorSentence(problem, language)}
                    </p>
                  ) : null}
                </div>
              );
            }}
          </DataGate>
        </>
      ) : null}
    </Card>
  );
}
