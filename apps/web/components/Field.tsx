// apps/web/components/Field.tsx
//
// A text box or a dropdown with a label ABOVE it and an error message right
// UNDER it (design system section 9.4). Every input must have a visible label.
// `Field` wraps the label and message; `TextInput`, `TextAreaInput` (several lines)
// and `SelectInput` are the boxes.
// Owned by Mithi.

import { createContext, useContext, useId } from 'react';
import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

type FieldProps = {
  label: string;
  error?: string;
  /** What to write, with a short example. It shows inside the empty box. */
  hint?: string;
  /** A line under the box, for a dropdown, which cannot show it inside. */
  below?: string;
  /** Receives the id to put on the box, so the label is joined to it. */
  children: (id: string) => ReactNode;
};

const HintContext = createContext<string | undefined>(undefined);

export function Field({ label, error, hint, below, children }: FieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <HintContext.Provider value={hint}>{children(id)}</HintContext.Provider>
      {below ? <span className="field-hint">{below}</span> : null}
      {error ? (
        <span className="field-error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

// Every box sits inside a small wrapper, so a thin stitch line can be sewn just inside the edge
// (see `.input-wrap::after` in globals.css). A box cannot hold a stitch line by itself.
export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const hint = useContext(HintContext);
  return (
    <span className="input-wrap">
      <input className="input" placeholder={hint} {...props} />
    </span>
  );
}

export function TextAreaInput(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const hint = useContext(HintContext);
  return (
    <span className="input-wrap">
      <textarea className="input input-area" placeholder={hint} {...props} />
    </span>
  );
}

export function SelectInput(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="input-wrap">
      <select className="input" {...props} />
    </span>
  );
}
