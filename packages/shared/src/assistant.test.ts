// packages/shared/src/assistant.test.ts
//
// Checks the chatbot with a pretend database and a pretend AI: who may ask, what
// is sent to the AI (never names or emails), and how failures reach the apps.
// The real database rules are tested by supabase/tests/api_rules_check.sql.

import { describe, expect, it } from 'vitest';
import { handle, hidePersonalDetails } from '../../../supabase/functions/assistant/index';
import { ApiError } from './api';
import { askAssistant, readYesNo, type FunctionsClient } from './assistant';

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
    if (/list_my_(reports|report_history|jobs)$/.test(address)) {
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

const question = { message: 'Why does Tariq not come?', language: 'en', can_confirm: true };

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
      ask({ message: 'Give Nila Akter a machine', language: 'en', can_confirm: true }),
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

  it('lets the manager, and not the owner, delete a machine for ever', async () => {
    const call = [{ name: 'delete_machine_for_ever', args: { machine: 'sm-14' } }];
    const manager = await run('manager', call);
    expect(manager.body.actions).toEqual([
      { kind: 'delete_machine', machine_id: 'm1', machine: 'Sewing machine 14' },
    ]);
    expect(manager.written).toEqual([]);
    expect((await run('owner', call)).body.actions).toBeUndefined();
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

  const phone = async (role: string, calls: { name: string; args: object }[], job: object) => {
    const written: string[] = [];
    const fetcher = (async (url: string | URL | Request) => {
      const name = String(url).split('/').pop()!;
      const json = (body: unknown) => new Response(JSON.stringify(body));
      if (name === 'get_my_profile') {
        return json({ role, display_name: 'Nila Akter', machine: report.machine });
      }
      if (name === 'list_my_jobs') return json([job]);
      if (name === 'list_part_types') return json([{ id: 'p1', name: 'Needle', limit: null }]);
      if (name.startsWith('list_')) return json([]);
      if (name === 'use_assistant_quota') return json({ left_this_hour: 19 });
      if (String(url).startsWith(settings.supabaseUrl)) written.push(name);
      return json({
        candidates: [{ content: { parts: calls.map((functionCall) => ({ functionCall })) } }],
      });
    }) as typeof fetch;
    const body = await (await handle(ask(question), settings, fetcher)).json();
    expect(written).toEqual([]);
    return body;
  };
  const job = { ...report, id: 'r1' };
  const machine = 'Sewing machine 14';

  it('lets a worker report their own machine, and nothing else', async () => {
    const body = await phone(
      'worker',
      [
        { name: 'report_problem', args: { description: 'Needle breaks' } },
        { name: 'accept_job', args: { job: 'J-1' } },
      ],
      job,
    );
    expect(body.actions).toEqual([
      { kind: 'create_report', machine_id: 'm1', machine, description: 'Needle breaks' },
    ]);
  });

  it('lets a technician accept, start and send a cost in one answer', async () => {
    const body = await phone(
      'technician',
      [
        { name: 'accept_job', args: { job: 'J-1' } },
        { name: 'start_job', args: { job: 'J-1' } },
        {
          name: 'send_repair_cost',
          args: { job: 'J-1', part: 'needle', taka: 80, reason: 'Needles' },
        },
      ],
      job,
    );
    expect(body.actions).toEqual([
      { kind: 'accept_job', report_id: 'r1', machine },
      { kind: 'update_job_status', report_id: 'r1', machine, status: 'in_progress' },
      {
        kind: 'submit_expense',
        report_id: 'r1',
        part_type_id: 'p1',
        part: 'Needle',
        machine,
        amount: 80,
        reason: 'Needles',
      },
    ]);
  });

  it('does not offer to finish a job that is not accepted, and says why', async () => {
    const body = await phone('technician', [{ name: 'finish_job', args: { job: 'J-1' } }], job);
    expect(body).toEqual({ reply: 'Accept the job first.' });
  });

  it('offers no work to an old app that cannot show Yes and No', async () => {
    let sent = '';
    const fetcher = (async (url: string | URL | Request, init?: RequestInit) => {
      const name = String(url).split('/').pop()!;
      const json = (body: unknown) => new Response(JSON.stringify(body));
      if (name === 'get_my_profile') return json({ role: 'worker', machine: report.machine });
      if (name.startsWith('list_')) return json([]);
      if (name === 'use_assistant_quota') return json({ left_this_hour: 19 });
      sent = String(init?.body);
      return json({ candidates: [{ content: { parts: [{ text: 'Please update the app.' }] } }] });
    }) as typeof fetch;
    const response = await handle(
      ask({ message: 'Report a problem', language: 'en' }),
      settings,
      fetcher,
    );
    expect(await response.json()).toEqual({ reply: 'Please update the app.' });
    expect(sent).not.toContain('functionDeclarations');
    expect(sent).toContain('cannot do work from the chat');
  });

  it('reads a typed yes or no, and nothing longer', () => {
    expect(['Yes', 'yes!', ' ok ', 'হ্যাঁ'].map(readYesNo)).toEqual(['yes', 'yes', 'yes', 'yes']);
    expect(['No', 'না।'].map(readYesNo)).toEqual(['no', 'no']);
    expect(['Yes or no', 'no thread left'].map(readYesNo)).toEqual([null, null]);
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
