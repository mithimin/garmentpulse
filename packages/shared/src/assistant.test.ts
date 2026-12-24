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

describe('work the chatbot proposes', () => {
  const tech = { id: 't1', display_name: 'Tariq Hasan' };
  const worker = { id: 'w1', display_name: 'Nila Akter', machine: null };

  function factory(role: string, calls: { name: string; args: object }[]) {
    const sent: string[] = [];
    const written: string[] = [];
    const fetcher = (async (url: string | URL | Request, init?: RequestInit) => {
      const name = String(url).split('/').pop()!;
      const json = (body: unknown) => new Response(JSON.stringify(body));
      if (name === 'get_my_profile') return json({ role, display_name: 'Farhan Ali' });
      if (name === 'list_reports') {
        return json([{ ...report, id: 'r1', technician: null }]);
      }
      if (name === 'list_technicians') return json([{ ...tech, availability: 'free' }]);
      if (name === 'list_workers') return json([worker]);
      if (name === 'list_factory_machines') {
        return json([{ ...report.machine, type: null, worker: null }]);
      }
      if (name === 'list_part_types') return json([{ id: 'p1', name: 'Needle', limit: null }]);
      if (name.startsWith('list_')) return json([]);
      if (name === 'use_assistant_quota') return json({ left_this_hour: 19 });
      if (url.toString().startsWith(settings.supabaseUrl)) written.push(name);
      sent.push(String(init?.body));
      return json({
        candidates: [{ content: { parts: calls.map((functionCall) => ({ functionCall })) } }],
      });
    }) as typeof fetch;
    return { fetcher, sent, written };
  }

  const run = async (role: string, calls: { name: string; args: object }[]) => {
    const pretended = factory(role, calls);
    const response = await handle(
      ask({ message: 'Give Nila Akter a machine', language: 'en' }),
      settings,
      pretended.fetcher,
    );
    return { ...pretended, body: await response.json() };
  };

  it('turns codes and names into ids, changes nothing and hides names', async () => {
    const { body, sent, written } = await run('manager', [
      { name: 'assign_technician', args: { report: 'R-1', technician: 'TECH-1' } },
      { name: 'set_worker_machine', args: { worker: 'WORKER-1', machine: 'SM-14' } },
    ]);
    expect(body.actions).toEqual([
      {
        kind: 'assign_technician',
        report_id: 'r1',
        technician_id: 't1',
        machine: 'Sewing machine 14',
        technician: 'Tariq Hasan',
      },
      {
        kind: 'set_worker_machine',
        worker_id: 'w1',
        worker: 'Nila Akter',
        machine_id: 'm1',
        machine: 'Sewing machine 14',
      },
    ]);
    expect(sent[0]).toContain('Give WORKER-1 a machine');
    expect(sent[0]).not.toMatch(/Nila|Akter|Tariq|Hasan|Farhan/);
    expect(written).toEqual([]);
  });

  it('has no tool for approving costs or making invite codes', async () => {
    const { body, sent } = await run('owner', [
      { name: 'decide_expense', args: { cost: 'C-1' } },
      { name: 'assign_technician', args: { report: 'R-1', technician: 'TECH-1' } },
    ]);
    expect(body.actions).toBeUndefined();
    expect(sent[0]).toContain('set_part_limit');
    expect(sent[0]).not.toMatch(/"name":"(decide|approve|create_invite|assign|ban)/);
  });

  it('lets the owner set a part limit', async () => {
    const { body } = await run('owner', [
      { name: 'set_part_limit', args: { part: 'needle', taka: 500 } },
    ]);
    expect(body.actions).toEqual([
      { kind: 'set_part_limit', part_type_id: 'p1', part: 'Needle', amount: 500 },
    ]);
  });

  it('gives a worker no tools', async () => {
    const { fetcher, sentToAi } = pretend('worker');
    await handle(ask(question), settings, fetcher);
    expect(sentToAi[0]).not.toContain('functionDeclarations');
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
