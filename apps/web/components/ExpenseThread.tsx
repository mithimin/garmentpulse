'use client';

// apps/web/components/ExpenseThread.tsx
//
// The message box inside a repair cost's pop-up (components/ExpenseDialog.tsx).
// Instead of rejecting a cost that looks too high, the owner asks about it here.
// The receipt is pinned at the top, the manager answers underneath, and they can
// go back and forth until the owner approves. The database decides who may write
// (docs/api-contract.md 4.8): the owner asks; the manager answers once asked.
// Owned by Mithi.

import { useCallback, useEffect, useState } from 'react';
import type { Expense, Role } from '@garmentpulse/shared';
import {
  canDecideExpense,
  canManagerWriteOnExpense,
  MAX_EXPENSE_MESSAGE_LENGTH,
  ROLE_LABELS,
} from '@garmentpulse/shared';
import { listExpenseMessages, sendExpenseMessage } from '../data/useExpenseData';
import { useBackendData } from '../data/useBackendData';
import { useLanguage } from '../language/LanguageContext';
import { errorSentence } from '../language/errorText';
import { formatDateTime, formatTaka } from '../language/format';
import { hintText } from '../language/hintText';
import { machineName, personName } from '../language/localNames';
import { screenText } from '../language/screenText';
import { Button } from './Button';
import { Field, TextAreaInput } from './Field';

type ExpenseThreadProps = {
  expense: Expense;
  role: Extract<Role, 'manager' | 'owner'>;
  /** Loads the cost list again after a message is sent. */
  onChanged: () => Promise<void>;
};

export function ExpenseThread({ expense, role, onChanged }: ExpenseThreadProps) {
  const { language } = useLanguage();
  const load = useCallback(() => listExpenseMessages(expense.id), [expense.id]);
  // Asks again every few seconds, so an answer appears while the box is open.
  const messages = useBackendData(load);
  const [text, setText] = useState('');
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<unknown>(null);

  // A new message changes the cost, which arrives live: fetch the messages at once.
  const { reload } = messages;
  useEffect(() => {
    void reload();
  }, [expense.updated_at, reload]);

  const isOwner = role === 'owner';
  const canWrite = isOwner ? canDecideExpense(expense) : canManagerWriteOnExpense(expense);

  async function send() {
    if (!text.trim()) {
      setMissing(true);
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      await sendExpenseMessage(expense.id, text.trim());
      setText('');
    } catch (error) {
      setProblem(error);
    }
    // Also after a failure: the cost may have been approved meanwhile.
    await reload();
    await onChanged();
    setBusy(false);
  }

  return (
    <section className="talk" aria-label={screenText('talkTitle', language)}>
      <h3>{screenText('talkTitle', language)}</h3>

      <div className="talk-receipt">
        <span className="talk-receipt-tag">{screenText('talkReceipt', language)}</span>
        <strong>
          {machineName(expense.report.machine, language)}
          {expense.part_type ? ` · ${expense.part_type.name}` : ''}
        </strong>
        <strong>{formatTaka(expense.amount, language)}</strong>
        <span>{expense.reason}</span>
        <span className="cell-sub">
          {personName(expense.technician, language)} ·{' '}
          {formatDateTime(expense.created_at, language)}
        </span>
      </div>

      <ul className="talk-list" aria-live="polite">
        {(messages.data ?? []).map((message) => (
          <li
            key={message.id}
            className={message.author_role === role ? 'talk-message talk-mine' : 'talk-message'}
          >
            <span className="talk-who">
              {personName(message.author, language)} ({ROLE_LABELS[message.author_role][language]})
              · {formatDateTime(message.created_at, language)}
            </span>
            <span className="talk-body">{message.body}</span>
          </li>
        ))}
      </ul>

      {messages.error || problem ? (
        <p className="field-error" role="alert">
          {errorSentence(problem ?? messages.error, language)}
        </p>
      ) : null}

      {expense.status === 'waiting' && expense.last_message_from === 'owner' && isOwner ? (
        <p className="cell-sub">{screenText('talkWaitingAnswer', language)}</p>
      ) : null}

      {canWrite ? (
        <>
          <Field
            label={screenText(isOwner ? 'talkAskLabel' : 'talkAnswerLabel', language)}
            hint={hintText(isOwner ? 'expenseQuestion' : 'expenseAnswer', language)}
            error={missing ? screenText('talkMissing', language) : ''}
          >
            {(id) => (
              <TextAreaInput
                id={id}
                rows={3}
                maxLength={MAX_EXPENSE_MESSAGE_LENGTH}
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  setMissing(false);
                }}
              />
            )}
          </Field>
          <div className="talk-send">
            <Button disabled={busy} onClick={() => void send()}>
              {screenText(
                busy ? 'saving' : isOwner ? 'talkSendQuestion' : 'talkSendAnswer',
                language,
              )}
            </Button>
          </div>
        </>
      ) : null}
    </section>
  );
}
