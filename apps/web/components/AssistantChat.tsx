'use client';

// apps/web/components/AssistantChat.tsx
//
// The chat screen behind the round chat button (GP-56). With the real backend, a
// question goes to the chatbot server (askAssistant, docs/api-contract.md section
// 4.11), which answers with an AI using only what this person may see. Without it
// (fake mode), fixed DEMO answers are shown. The chat is saved in this browser for
// each person, so old chats stay there. The same
// screen is used by the manager and the owner. The AI may PROPOSE work (send a
// technician, change a machine, set a limit): a box in the middle of the screen
// says exactly what, and nothing happens until the person presses Yes. Words come from
// language/screenText.ts in English and Bangla. Owned by Mithi.

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  MAX_ASSISTANT_MESSAGE_LENGTH,
  askAssistantWithActions,
  getApiErrorCode,
  type AssistantAction,
} from '@garmentpulse/shared';
import { useAuth } from '../auth/AuthContext';
import { demoActions, describeAction, runAction } from '../data/assistantActions';
import { REFRESH_EVENT } from '../data/useBackendData';
import { useLanguage } from '../language/LanguageContext';
import { screenText, type ScreenTextKey } from '../language/screenText';
import { supabase } from '../lib/backend';
import { ConfirmDialog } from './LayoutDialogs';
import '../app/assistant.css';

type Outcome = 'done' | 'part' | 'no';
type ChatMessage = {
  id: number;
  from: 'you' | 'helper';
  text: string;
  actions?: AssistantAction[];
  /** Missing while the box is still open. */
  outcome?: Outcome;
};

const OUTCOME_WORDS = {
  done: 'assistantDone',
  part: 'assistantPartDone',
  no: 'assistantNotDone',
} as const;

// The old chat is kept in this browser, one saved chat for each logged-in person.
function chatKey(personId: string) {
  return `garmentpulse-helper-chat-${personId}`;
}

function loadChat(personId: string): ChatMessage[] {
  try {
    const saved = window.localStorage.getItem(chatKey(personId));
    const messages = saved ? (JSON.parse(saved) as ChatMessage[]) : [];
    // An old proposal is never done later: the factory may have changed since.
    return messages.map((m) => (m.actions && !m.outcome ? { ...m, outcome: 'no' } : m));
  } catch {
    // Storage blocked or broken: start with an empty chat.
    return [];
  }
}

function saveChat(personId: string, messages: ChatMessage[]) {
  try {
    window.localStorage.setItem(chatKey(personId), JSON.stringify(messages));
  } catch {
    // Not saving is fine: the chat is still there until the page is closed.
  }
}

// Each example question has the words that match it and the fake answer to show.
const EXAMPLES: { question: ScreenTextKey; answer: ScreenTextKey; words: string[] }[] = [
  { question: 'assistantSuggestDown', answer: 'assistantDemoDown', words: ['down', 'বন্ধ'] },
  { question: 'assistantSuggestFree', answer: 'assistantDemoFree', words: ['free', 'ফ্রি'] },
  { question: 'assistantSuggestOpen', answer: 'assistantDemoOpen', words: ['waiting', 'অপেক্ষা'] },
];

export function AssistantChat() {
  const { language } = useLanguage();
  const { profile } = useAuth();
  const personId = profile?.id ?? null;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [failure, setFailure] = useState<'assistantBusy' | 'assistantUnavailable' | null>(null);

  // The message whose work is waiting for a Yes or No, and how much of it is done.
  const [asking, setAsking] = useState<number | null>(null);
  const doneSteps = useRef(0);
  const proposal = messages.find((m) => m.id === asking)?.actions;

  async function doAll(actions: AssistantAction[]) {
    try {
      // After a failure, a second try starts where it stopped.
      while (doneSteps.current < actions.length) {
        await runAction(actions[doneSteps.current]!);
        doneSteps.current += 1;
      }
    } finally {
      window.dispatchEvent(new Event(REFRESH_EVENT));
    }
  }

  function close(outcome: Outcome) {
    setMessages((all) => all.map((m) => (m.id === asking ? { ...m, outcome } : m)));
    setAsking(null);
  }

  // Load the saved chat for this person once they are known (after the page is ready).
  useEffect(() => {
    if (personId === null) return;
    setMessages(loadChat(personId));
    setLoadedFor(personId);
  }, [personId]);

  // Save after every change, but only once the saved chat has been loaded.
  useEffect(() => {
    if (personId !== null && loadedFor === personId) saveChat(personId, messages);
  }, [messages, personId, loadedFor]);

  // The fixed answer used in fake mode.
  function demoAnswer(text: string) {
    const lower = text.toLowerCase();
    const match = EXAMPLES.find((example) =>
      example.words.some((word) => lower.includes(word.toLowerCase())),
    );
    return screenText(match ? match.answer : 'assistantUnknown', language);
  }

  // Adds one question from the person and then the reply to it.
  async function ask(text: string) {
    const clean = text.trim();
    if (clean === '' || waiting) return;
    const before = messages;
    const mine: ChatMessage = { id: before.length, from: 'you', text: clean };
    setMessages([...before, mine]);
    setDraft('');
    setFailure(null);
    setWaiting(true);
    try {
      let reply: string;
      let actions: AssistantAction[];
      if (supabase) {
        ({ reply, actions } = await askAssistantWithActions(supabase, {
          message: clean,
          language,
          history: before.map((m) => ({
            from: m.from === 'you' ? 'user' : 'assistant',
            // The AI must know whether its proposal was really done.
            text: m.actions ? `${m.text} [${m.outcome === 'done' ? 'done' : 'not done'}]` : m.text,
          })),
        }));
      } else {
        actions = await demoActions(clean, profile?.role ?? '');
        reply = actions.length ? screenText('assistantCheck', language) : demoAnswer(clean);
      }
      const id = before.length + 1;
      setMessages([
        ...before,
        mine,
        { id, from: 'helper', text: reply, ...(actions.length ? { actions } : {}) },
      ]);
      if (actions.length) {
        doneSteps.current = 0;
        setAsking(id);
      }
    } catch (error) {
      // Put the question back so it can be sent again.
      setMessages(before);
      setDraft(clean);
      setFailure(
        getApiErrorCode(error) === 'ASSISTANT_BUSY' ? 'assistantBusy' : 'assistantUnavailable',
      );
    } finally {
      setWaiting(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(draft);
  }

  return (
    <section className="assistant" aria-label={screenText('assistantTitle', language)}>
      <p className="assistant-note">
        {screenText(supabase ? 'assistantAiNote' : 'assistantDemoNote', language)}
      </p>

      <div className="assistant-chat" aria-live="polite">
        {messages.length === 0 ? (
          <p className="assistant-hello">{screenText('assistantHello', language)}</p>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={
                message.from === 'you' ? 'chat-bubble chat-you' : 'chat-bubble chat-helper'
              }
            >
              <span className="chat-name">
                {message.from === 'you'
                  ? screenText('assistantYou', language)
                  : screenText('assistantHelper', language)}
              </span>
              <p>{message.text}</p>
              {message.actions ? (
                <ul>
                  {message.actions.map((action, i) => (
                    <li key={i}>{describeAction(action, language)}</li>
                  ))}
                </ul>
              ) : null}
              {message.outcome ? (
                <strong>{screenText(OUTCOME_WORDS[message.outcome], language)}</strong>
              ) : null}
            </div>
          ))
        )}
      </div>

      {waiting ? (
        <p className="assistant-note">{screenText('assistantThinking', language)}</p>
      ) : null}
      {failure ? (
        <p className="assistant-note" role="alert">
          {screenText(failure, language)}
        </p>
      ) : null}

      <div className="assistant-examples">
        <h2>{screenText('assistantSuggestTitle', language)}</h2>
        <div className="assistant-example-list">
          {EXAMPLES.map((example) => (
            <button
              key={example.question}
              type="button"
              className="assistant-example"
              onClick={() => void ask(screenText(example.question, language))}
              disabled={waiting}
            >
              {screenText(example.question, language)}
            </button>
          ))}
        </div>
      </div>

      <form className="assistant-form" onSubmit={onSubmit}>
        <input
          type="text"
          className="assistant-input"
          value={draft}
          maxLength={MAX_ASSISTANT_MESSAGE_LENGTH}
          disabled={waiting}
          placeholder={screenText('assistantPlaceholder', language)}
          onChange={(event) => setDraft(event.target.value)}
          aria-label={screenText('assistantPlaceholder', language)}
        />
        <button type="submit" className="assistant-send" disabled={waiting}>
          {screenText('assistantSend', language)}
        </button>
      </form>
      {proposal ? (
        <ConfirmDialog
          request={{
            title: screenText('assistantAskTitle', language),
            text: proposal.map((a) => `• ${describeAction(a, language)}`).join('\n'),
            yes: screenText('assistantYes', language),
            run: () => doAll(proposal),
          }}
          onClose={() => close(doneSteps.current > 0 ? 'part' : 'no')}
          onDone={() => close('done')}
        />
      ) : null}
    </section>
  );
}
