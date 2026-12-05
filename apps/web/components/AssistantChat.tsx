'use client';

// apps/web/components/AssistantChat.tsx
//
// The chat screen for the "Ask a question" page (GP-56, interface only). A person
// types a question, it appears in the chat, and a DEMO answer comes back. The
// answers are fake: no data is read and nothing is sent to a server yet. The
// same screen is used by the manager and the owner pages. Words come from
// language/screenText.ts in English and Bangla. Owned by Mithi.

import { useState, type FormEvent } from 'react';
import { useLanguage } from '../language/LanguageContext';
import { screenText, type ScreenTextKey } from '../language/screenText';
import '../app/assistant.css';

type ChatMessage = { id: number; from: 'you' | 'helper'; text: string };

// Each example question has the words that match it and the fake answer to show.
const EXAMPLES: { question: ScreenTextKey; answer: ScreenTextKey; words: string[] }[] = [
  { question: 'assistantSuggestDown', answer: 'assistantDemoDown', words: ['down', 'বন্ধ'] },
  { question: 'assistantSuggestFree', answer: 'assistantDemoFree', words: ['free', 'ফ্রি'] },
  { question: 'assistantSuggestOpen', answer: 'assistantDemoOpen', words: ['waiting', 'অপেক্ষা'] },
];

export function AssistantChat() {
  const { language } = useLanguage();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [nextId, setNextId] = useState(1);

  // Adds one question from the person and the matching (or polite "unknown") reply.
  function ask(text: string) {
    const clean = text.trim();
    if (clean === '') return;
    const lower = clean.toLowerCase();
    const match = EXAMPLES.find((example) =>
      example.words.some((word) => lower.includes(word.toLowerCase())),
    );
    const reply = match
      ? screenText(match.answer, language)
      : screenText('assistantUnknown', language);
    setMessages((old) => [
      ...old,
      { id: nextId, from: 'you', text: clean },
      { id: nextId + 1, from: 'helper', text: reply },
    ]);
    setNextId((id) => id + 2);
    setDraft('');
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    ask(draft);
  }

  return (
    <section className="assistant" aria-label={screenText('assistantTitle', language)}>
      <p className="assistant-note">{screenText('assistantDemoNote', language)}</p>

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

      <div className="assistant-examples">
        <h2>{screenText('assistantSuggestTitle', language)}</h2>
        <div className="assistant-example-list">
          {EXAMPLES.map((example) => (
            <button
              key={example.question}
              type="button"
              className="assistant-example"
              onClick={() => ask(screenText(example.question, language))}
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
          placeholder={screenText('assistantPlaceholder', language)}
          onChange={(event) => setDraft(event.target.value)}
          aria-label={screenText('assistantPlaceholder', language)}
        />
        <button type="submit" className="assistant-send">
          {screenText('assistantSend', language)}
        </button>
      </form>
    </section>
  );
}
