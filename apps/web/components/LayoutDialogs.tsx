'use client';

// apps/web/components/LayoutDialogs.tsx
//
// The two pop-up boxes of the Factory setup page:
//   - FormDialog:    a few boxes to fill in, and a Save button,
//   - ConfirmDialog: "are you sure?" before something is deleted for ever.
// Both stay open and show a friendly sentence when the backend says no.

import { useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { Field, SelectInput, TextInput } from './Field';
import { errorSentence } from '../language/errorText';
import { useLanguage } from '../language/LanguageContext';
import { layoutText } from '../language/layoutText';
import { screenText } from '../language/screenText';

export type FormField = {
  key: string;
  label: string;
  /** A small line under the box: what to write, with an example. */
  hint?: string;
  value: string;
  /** Given: a dropdown. Left out: a text box. */
  options?: { value: string; label: string }[];
  maxLength?: number;
  number?: boolean;
};

export type FormRequest = {
  title: string;
  fields: FormField[];
  save: (values: Record<string, string>) => Promise<unknown>;
};

export type ConfirmRequest = {
  title: string;
  text: string;
  /** The word on the red button, when it is not the title. */
  yes?: string;
  /** Why it cannot be done now: shown in the box, and the button is off. */
  blocked?: string;
  run: () => Promise<unknown>;
};

/** The sentence for a failed save, with clearer words for a wrongly typed box. */
function useProblem() {
  const { language } = useLanguage();
  const [problem, setProblem] = useState<unknown>(null);
  const text = !problem
    ? ''
    : problem instanceof Error && problem.message === 'INVALID_INPUT'
      ? layoutText('checkBoxes', language)
      : errorSentence(problem, language);
  return { text, setProblem };
}

export function FormDialog({
  request,
  onClose,
  onDone,
}: {
  request: FormRequest;
  onClose: () => void;
  onDone: () => void;
}) {
  const { language } = useLanguage();
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(request.fields.map((f) => [f.key, f.value])),
  );
  const [busy, setBusy] = useState(false);
  const problem = useProblem();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    problem.setProblem(null);
    try {
      await request.save(values);
      onDone();
    } catch (error) {
      problem.setProblem(error);
      setBusy(false);
    }
  }

  return (
    <Dialog label={request.title} onClose={onClose}>
      <h2>{request.title}</h2>
      <form className="layout-form" onSubmit={submit} noValidate>
        {request.fields.map((field) => (
          <Field
            key={field.key}
            label={field.label}
            hint={field.options ? undefined : field.hint}
            below={field.options ? field.hint : undefined}
          >
            {(id) =>
              field.options ? (
                <SelectInput
                  id={id}
                  value={values[field.key]}
                  onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}
                >
                  {field.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </SelectInput>
              ) : (
                <TextInput
                  id={id}
                  inputMode={field.number ? 'numeric' : undefined}
                  maxLength={field.maxLength}
                  value={values[field.key]}
                  onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}
                />
              )
            }
          </Field>
        ))}
        {problem.text ? (
          <p className="field-error" role="alert">
            {problem.text}
          </p>
        ) : null}
        <div className="dialog-actions layout-actions">
          <Button onClick={onClose}>{screenText('cancel', language)}</Button>
          <Button kind="main" type="submit" disabled={busy}>
            {layoutText('save', language)}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function ConfirmDialog({
  request,
  onClose,
  onDone,
}: {
  request: ConfirmRequest;
  onClose: () => void;
  onDone: () => void;
}) {
  const { language } = useLanguage();
  const [busy, setBusy] = useState(false);
  const problem = useProblem();

  async function run() {
    setBusy(true);
    problem.setProblem(null);
    try {
      await request.run();
      onDone();
    } catch (error) {
      problem.setProblem(error);
      setBusy(false);
    }
  }

  return (
    <Dialog label={request.title} onClose={onClose}>
      <h2>{request.title}</h2>
      <p className="dialog-sub">{request.text}</p>
      {request.blocked || problem.text ? (
        <p className="field-error" role="alert">
          {request.blocked ?? problem.text}
        </p>
      ) : null}
      <div className="dialog-actions layout-actions">
        <Button onClick={onClose}>{screenText('cancel', language)}</Button>
        <Button
          kind="danger"
          onClick={() => void run()}
          disabled={busy || Boolean(request.blocked)}
        >
          {request.yes ?? request.title}
        </Button>
      </div>
    </Dialog>
  );
}
