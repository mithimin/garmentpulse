// packages/shared/src/assistant.test.ts
//
// Checks the chatbot with a pretend database and a pretend AI: who may ask, what
// is sent to the AI (never names or emails), and how failures reach the apps.
// The real database rules are tested by supabase/tests/api_rules_check.sql.

import { describe, expect, it } from 'vitest';
import { handle, hidePersonalDetails } from '../../../supabase/functions/assistant/index';
import { ApiError } from './api';
import { askAssistant, type FunctionsClient } from './assistant';

const settings = {
  supabaseUrl: 'https://db.test',
  supabaseKey: 'public-key',
  geminiKey: 'pretend-key',
  geminiModel: 'pretend-model',
};

const report = {
  machine: { id: 'm1', name: 'Sewing machine 14', code: 'SM-14', floor: 3, seat: 'A4' },
  description: 'Nila here, call 01712345678 or nila@example.com. Needle breaks.',
  status: 'waiting',
  accepted_at: null,
  created_at: '2026-12-05T10:00:00Z',
  reported_by: { display_name: 'Nila Akter' },
  technician: { display_name: 'Tariq Hasan' },
};

function pretend(role: string, quota: 'ok' | 'full' = 'ok') {
  const sentToAi: string[] = [];
  const fetcher = (async (url: string | URL | Request, init?: RequestInit) => {
    const address = String(url);
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    if (address.endsWith('/get_my_profile')) {
      return json({ role, display_name: 'Nila Akter', machine: report.machine });
    }
    if (address.endsWith('/list_my_reports') || address.endsWith('/list_my_jobs')) {
      return json([report]);
    }
    if (address.endsWith('/list_my_expenses') || address.endsWith('/list_part_types')) {
      return json([]);
    }
    if (address.endsWith('/use_assistant_quota')) {
      return quota === 'ok'
        ? json({ left_this_hour: 19 })
        : json({ message: 'ASSISTANT_BUSY' }, 400);
    }
    sentToAi.push(String(init?.body));
    return json({ candidates: [{ content: { parts: [{ text: 'Check the needle.' }] } }] });
  }) as typeof fetch;
  return { fetcher, sentToAi };
}

const ask = (body: unknown, login = 'Bearer pretend') =>
  new Request('https://fn.test', {
    method: 'POST',
    headers: login ? { Authorization: login } : {},
    body: JSON.stringify(body),
  });

const question = { message: 'Why does Tariq not come?', language: 'en' };

describe('chatbot server', () => {
  it('answers a worker and never sends names, emails or phone numbers to the AI', async () => {
    const { fetcher, sentToAi } = pretend('worker');
    const response = await handle(ask(question), settings, fetcher);
    expect(await response.json()).toEqual({ reply: 'Check the needle.' });
    expect(sentToAi).toHaveLength(1);
    expect(sentToAi[0]).toContain('Needle breaks');
    expect(sentToAi[0]).not.toMatch(/Nila|Akter|Tariq|Hasan|example\.com|01712345678/);
  });

  it('answers a technician', async () => {
    const { fetcher } = pretend('technician');
    expect((await handle(ask(question), settings, fetcher)).status).toBe(200);
  });

  it.each(['manager', 'owner'])(
    'answers the %s with technician codes, and shows the names again',
    async (role) => {
      const sent: string[] = [];
      const calls: string[] = [];
      const tech = { id: 't1', display_name: 'Tariq Hasan' };
      const fetcher = (async (url: string | URL | Request, init?: RequestInit) => {
        const name = String(url).split('/').pop()!;
        const json = (body: unknown) => new Response(JSON.stringify(body));
        calls.push(name);
        if (name === 'get_my_profile') return json({ role, display_name: 'Farhan Ali' });
        if (name === 'list_reports') return json([{ ...report, technician: tech }]);
        if (name === 'list_technicians') return json([{ ...tech, availability: 'busy' }]);
        if (name === 'list_factory_machines') return json([{ ...report.machine, worker: null }]);
        if (name.startsWith('list_')) return json([]);
        if (name === 'use_assistant_quota') return json({ left_this_hour: 19 });
        sent.push(String(init?.body));
        return json({ candidates: [{ content: { parts: [{ text: 'TECH-1 is busy.' }] } }] });
      }) as typeof fetch;
      const response = await handle(
        ask({ message: 'Is Tariq free? Farhan asks.', language: 'en' }),
        settings,
        fetcher,
      );
      expect(await response.json()).toEqual({ reply: 'Tariq Hasan is busy.' });
      expect(sent[0]).toContain('Is TECH-1 free?');
      expect(sent[0]).toContain('2026-12-05');
      expect(sent[0]).not.toMatch(/Tariq|Hasan|Farhan|Nila|example\.com|01712345678/);
      expect(calls.includes('list_technicians')).toBe(role === 'manager');
    },
  );

  it('refuses a role it does not know', async () => {
    const { fetcher, sentToAi } = pretend('visitor');
    expect((await handle(ask(question), settings, fetcher)).status).toBe(403);
    expect(sentToAi).toHaveLength(0);
  });

  it('refuses no login, a bad question and too many questions', async () => {
    const { fetcher, sentToAi } = pretend('worker', 'full');
    expect((await handle(ask(question, ''), settings, fetcher)).status).toBe(401);
    expect((await handle(ask({ message: ' ', language: 'en' }), settings, fetcher)).status).toBe(
      400,
    );
    expect(
      (await handle(ask({ message: 'x'.repeat(501), language: 'en' }), settings, fetcher)).status,
    ).toBe(400);
    expect((await handle(ask(question), settings, fetcher)).status).toBe(429);
    expect(sentToAi).toHaveLength(0);
  });

  it('hides a phone number written in Bangla digits', () => {
    expect(hidePersonalDetails('call ০১৭১২৩৪৫৬৭৮ now', [])).toBe('call [number] now');
  });

  it('keeps ordinary words when it hides names', () => {
    expect(hidePersonalDetails('The motor is hot, floor 3', [{ display_name: 'Mo Ali' }])).toBe(
      'The motor is hot, floor 3',
    );
  });
});

describe('askAssistant', () => {
  const client = (data: unknown, error: unknown): FunctionsClient => ({
    functions: { invoke: () => Promise.resolve({ data, error }) },
  });

  it('returns the reply', async () => {
    expect(
      await askAssistant(client({ reply: 'Hi' }, null), { message: 'a', language: 'en' }),
    ).toBe('Hi');
  });

  it('passes on the server code, and hides unknown failures', async () => {
    const failure = (error: string) => ({ context: { json: () => Promise.resolve({ error }) } });
    for (const [sent, code] of [
      ['ASSISTANT_BUSY', 'ASSISTANT_BUSY'],
      ['boom', 'ASSISTANT_UNAVAILABLE'],
    ]) {
      await expect(
        askAssistant(client(null, failure(sent!)), { message: 'a', language: 'en' }),
      ).rejects.toEqual(new ApiError(code as 'ASSISTANT_BUSY'));
    }
  });
});
