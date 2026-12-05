'use client';

// apps/web/components/AssistantChat.tsx
//
// The chat screen behind the round chat button (GP-56). With the real backend, a
// question goes to the chatbot server (askAssistant, docs/api-contract.md section
// 4.11), which answers with an AI using only what this person may see. Without it
// (fake mode), fixed DEMO answers are shown. The chat is saved in this browser for
// each person, so old chats stay there. The same
// screen is used by the manager and the owner. Words come from
// language/screenText.ts in English and Bangla. Owned by Mithi.

import { useEffect, useState, type FormEvent } from 'react';
import { MAX_ASSISTANT_MESSAGE_LENGTH, askAssistant, getApiErrorCode } from '@garmentpulse/shared';
import { useAuth } from '../auth/AuthContext';
import { useLanguage } from '../language/LanguageContext';
import { screenText, type ScreenTextKey } from '../language/screenText';
import { supabase } from '../lib/backend';
import '../app/assistant.css';

type ChatMessage = { id: number; from: 'you' | 'helper'; text: string };

// The old chat is kept in this browser, one saved chat for each logged-in person.
function chatKey(personId: string) {
  return `garmentpulse-helper-chat-${personId}`;
}

function loadChat(personId: string): ChatMessage[] {
  try {
    const saved = window.localStorage.getItem(chatKey(personId));
    return saved ? (JSON.parse(saved) as ChatMessage[]) : [];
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
      const reply = supabase
        ? await askAssistant(supabase, {
            message: clean,
            language,
            history: before.map((m) => ({
              from: m.from === 'you' ? 'user' : 'assistant',
              text: m.text,
            })),
          })
        : demoAnswer(clean);
      setMessages([...before, mine, { id: before.length + 1, from: 'helper', text: reply }]);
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
    </section>
  );
}
