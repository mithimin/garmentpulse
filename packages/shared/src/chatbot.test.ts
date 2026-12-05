// packages/shared/src/chatbot.test.ts
//
// Checks the stand-in chatbot answers (GP-54, GP-55): the right answer for a
// keyword, the fallback for anything else, and both languages always filled in.

import { describe, expect, it } from 'vitest';
import { LANGUAGES } from './labels';
import { chatbotAnswer } from './chatbot';

describe('chatbotAnswer', () => {
  it('answers a worker about reporting a problem', () => {
    const answer = chatbotAnswer('worker', 'How do I report a problem?');
    expect(answer.en).toContain('Report a problem');
  });

  it('answers a technician about sending a receipt', () => {
    const answer = chatbotAnswer('technician', 'What about the part cost?');
    expect(answer.en).toContain('Send receipt');
  });

  it('answers in Bangla when the question is in Bangla', () => {
    const answer = chatbotAnswer('worker', 'আমার মেশিনে সমস্যা');
    expect(answer.bn).toContain('সমস্যা জানান');
  });

  it('gives the fallback when no keyword matches', () => {
    const answer = chatbotAnswer('worker', 'what is the weather');
    expect(answer.en).toContain('I can help with');
  });

  it('always fills in both languages', () => {
    const roles = ['worker', 'technician'] as const;
    for (const role of roles) {
      for (const question of ['report', 'receipt', 'hello']) {
        const answer = chatbotAnswer(role, question);
        for (const lang of LANGUAGES) expect(answer[lang]).not.toBe('');
      }
    }
  });
});
