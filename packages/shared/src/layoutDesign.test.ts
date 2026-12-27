// packages/shared/src/layoutDesign.test.ts
//
// Checks the "design a layout" server with a pretend database and a pretend AI:
// who may use it, that a bad AI answer is never passed on, what is sent to the AI,
// and how failures reach the website.

import { describe, expect, it } from 'vitest';
import {
  buildLayout,
  checkProposal,
  handle,
  readForm,
  type LayoutForm,
} from '../../../supabase/functions/design_layout/index';
import { ApiError } from './api';
import { designLayout, type LayoutProposal } from './layoutDesign';
import type { FunctionsClient } from './assistant';

const settings = {
  supabaseUrl: 'https://db.test',
  supabaseKey: 'public-key',
  geminiKey: 'pretend-key',
  geminiModel: 'pretend-model',
};

const form: LayoutForm = {
  floor_count: 2,
  rows_per_floor: 2,
  seats_per_row: 3,
  machine_types: [
    { name: 'Sewing', name_bn: null, count: 3 },
    { name: 'Cutting', name_bn: null, count: 1 },
  ],
  description: 'Mail me at boss@example.com or call 01712345678. Sewing on floor 1.',
};
const none = { names: [], codes: [], seats: [] };

const good = (): LayoutProposal => ({
  floors: [
    { number: 1, name: 'Sewing floor' },
    { number: 2, name: null },
  ],
  machine_types: [
    { name: 'Sewing', name_bn: 'সেলাই' },
    { name: 'cutting', name_bn: null },
  ],
  machines: [
    { name: 'Sewing 1', type: 'Sewing', floor: 1, code: 'sm-01', seat: 'A1' },
    { name: 'Sewing 2', type: 'Sewing', floor: 1, code: 'SM-02', seat: 'A2' },
    { name: 'Sewing 3', type: 'Sewing', floor: 2, code: 'SM-03', seat: 'A1' },
    { name: 'Cutting 1', type: 'Cutting', floor: 2, code: 'CM-01', seat: 'B3' },
  ],
});

describe('readForm', () => {
  const body = () => JSON.parse(JSON.stringify(form));
  it('accepts a good form', () => expect(readForm(body()).floor_count).toBe(2));
  const bad: [string, (b: Record<string, unknown>) => void][] = [
    ['no floors', (b) => (b.floor_count = 0)],
    ['21 floors', (b) => (b.floor_count = 21)],
    ['27 rows', (b) => (b.rows_per_floor = 27)],
    ['31 seats', (b) => (b.seats_per_row = 31)],
    ['floors as text', (b) => (b.floor_count = '2')],
    ['no types', (b) => (b.machine_types = [])],
    [
      'a type twice',
      (b) =>
        (b.machine_types = [
          { name: 'A', count: 1 },
          { name: 'a', count: 1 },
        ]),
    ],
    ['more machines than seats', (b) => (b.machine_types = [{ name: 'A', count: 13 }])],
    ['a long description', (b) => (b.description = 'x'.repeat(501))],
    ['a count of zero', (b) => (b.machine_types = [{ name: 'A', count: 0 }])],
  ];
  for (const [name, change] of bad) {
    it(`refuses ${name}`, () => {
      const b = body();
      change(b);
      expect(() => readForm(b)).toThrow('INVALID_INPUT');
    });
  }
  it('refuses something that is not an object', () => {
    expect(() => readForm(null)).toThrow('INVALID_INPUT');
    expect(() => readForm([])).toThrow('INVALID_INPUT');
  });
});

type Mutable = {
  floors: { number: number; name?: string | null }[];
  machine_types: { name: string; name_bn?: string | null }[];
  machines: Record<string, unknown>[];
} & Record<string, unknown>;

describe('checkProposal', () => {
  it('accepts a good proposal and tidies it (capitals, type names)', () => {
    const out = checkProposal(good(), form, none);
    expect(out.machines[0]!.code).toBe('SM-01');
    expect(out.machine_types[1]!.name).toBe('Cutting');
  });
  const bad: [string, (p: Mutable) => void][] = [
    ['a missing floor', (p) => p.floors.pop()],
    ['floors out of order', (p) => (p.floors[0].number = 2)],
    ['an unknown type', (p) => (p.machines[0].type = 'Glue')],
    ['a missing machine', (p) => p.machines.pop()],
    ['the wrong count for a type', (p) => (p.machines[3].type = 'Sewing')],
    ['a duplicate name', (p) => (p.machines[1].name = 'sewing 1')],
    ['a duplicate code', (p) => (p.machines[1].code = 'SM-01')],
    ['a bad code', (p) => (p.machines[1].code = 'sm 02!')],
    ['a duplicate seat on the same floor', (p) => (p.machines[1].seat = 'A1')],
    ['no seat', (p) => (p.machines[1].seat = null)],
    ['a bad seat', (p) => (p.machines[1].seat = '1A')],
    ['a row outside the grid', (p) => (p.machines[1].seat = 'C1')],
    ['a place outside the grid', (p) => (p.machines[1].seat = 'A4')],
    ['a floor that does not exist', (p) => (p.machines[1].floor = 3)],
    ['an extra machine type', (p) => p.machine_types.push({ name: 'Glue' })],
    ['an answer that is not an object', (p) => Object.keys(p).forEach((k) => delete p[k])],
  ];
  for (const [name, change] of bad) {
    it(`refuses ${name}`, () => {
      const p = good();
      change(p);
      expect(() => checkProposal(p, form, none)).toThrow();
    });
  }
  it('refuses a name, code or seat the factory already has', () => {
    expect(() => checkProposal(good(), form, { ...none, names: ['sewing 1'] })).toThrow();
    expect(() => checkProposal(good(), form, { ...none, codes: ['SM-01'] })).toThrow();
    expect(() => checkProposal(good(), form, { ...none, seats: ['1:A1'] })).toThrow();
  });
  it('allows the same seat name on another floor', () => {
    expect(checkProposal(good(), form, { ...none, seats: ['3:A1'] })).toBeTruthy();
  });
});

describe('buildLayout', () => {
  it('follows the floors the AI planned', () => {
    const placement = [
      { type: 'cutting', floor: 1, count: 1 },
      { type: 'Sewing', floor: 2, count: 3 },
    ];
    const out = buildLayout({ placement }, form, none);
    expect(out.machines.map((m) => `${m.name}:${m.floor}:${m.seat}`)).toEqual([
      'Cutting 01:1:A1',
      'Sewing 01:2:A1',
      'Sewing 02:2:A2',
      'Sewing 03:2:A3',
    ]);
  });
  it('skips nonsense in the plan and still places every machine', () => {
    const placement = [
      { type: 'Glue', floor: 1, count: 2 },
      { type: 'Sewing', floor: 9, count: 3 },
    ];
    const out = buildLayout({ placement }, form, none);
    expect(checkProposal(out, form, none).machines).toHaveLength(4);
  });
  it('never takes a seat, name or code the factory already has', () => {
    const existing = { names: ['sewing 01'], codes: ['SE-02'], seats: ['1:A1'] };
    const out = buildLayout(null, form, existing);
    expect(checkProposal(out, form, existing)).toBeTruthy();
    expect(out.machines[0]).toMatchObject({ name: 'Sewing 03', code: 'SE-03', seat: 'A2' });
  });
  it('gives different codes to types that start the same', () => {
    const types = [
      { name: 'Sewing', count: 2 },
      { name: 'Serger', count: 2 },
    ];
    const two = { ...form, machine_types: types };
    expect(checkProposal(buildLayout(null, two, none), two, none).machines).toHaveLength(4);
  });
  it('builds 500 machines', () => {
    const big = {
      ...form,
      floor_count: 5,
      rows_per_floor: 10,
      seats_per_row: 10,
      machine_types: [{ name: 'Sewing', count: 500 }],
    };
    expect(checkProposal(buildLayout(null, big, none), big, none).machines).toHaveLength(500);
  });
});

function pretend(role: string, aiAnswers: unknown[], quota: 'ok' | 'full' = 'ok') {
  const sentToAi: string[] = [];
  let aiCalls = 0;
  const fetcher = (async (url: string | URL | Request, init?: RequestInit) => {
    const address = String(url);
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    if (address.endsWith('/get_my_profile')) return json({ role, display_name: 'Farhan Rahman' });
    if (address.endsWith('/list_factory_machines')) {
      return json([{ name: 'Old machine', code: 'OLD-1', floor: 1, seat: 'B1' }]);
    }
    if (address.endsWith('/list_removed_machines')) return json([]);
    if (address.endsWith('/use_assistant_quota')) {
      return quota === 'ok'
        ? json({ left_this_hour: 3 })
        : json({ message: 'ASSISTANT_BUSY' }, 400);
    }
    if (address.includes('generativelanguage')) {
      sentToAi.push(String(init?.body));
      const next = aiAnswers[Math.min(aiCalls++, aiAnswers.length - 1)];
      if (next === 'down') return json({}, 500);
      const text = typeof next === 'string' ? next : JSON.stringify(next);
      return json({ candidates: [{ content: { parts: [{ text }] } }] });
    }
    return json({ message: 'NOT_FOUND' }, 404);
  }) as typeof fetch;
  return { fetcher, sentToAi, calls: () => aiCalls };
}

const post = (body: unknown, login = 'Bearer token') =>
  new Request('https://x.test/design_layout', {
    method: 'POST',
    headers: { Authorization: login, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

describe('the design_layout server', () => {
  it('returns the checked layout for a manager', async () => {
    const p = pretend('manager', [good()]);
    const res = await handle(post(form), settings, p.fetcher);
    expect(res.status).toBe(200);
    const { layout } = (await res.json()) as { layout: LayoutProposal };
    expect(layout.machines).toHaveLength(4);
    expect(layout.machines[0]!.code).toBe('SE-01');
  });
  it('asks again once when the answer cannot be read, then succeeds', async () => {
    const p = pretend('manager', ['not json at all', good()]);
    const res = await handle(post(form), settings, p.fetcher);
    expect(res.status).toBe(200);
    expect(p.calls()).toBe(2);
  });
  it('gives up after two unreadable answers when there is a description', async () => {
    const p = pretend('manager', ['not json']);
    const res = await handle(post(form), settings, p.fetcher);
    expect(res.status).toBe(503);
    expect(p.calls()).toBe(2);
  });
  it('still gives a layout when the AI fails and there is no description', async () => {
    for (const bad of ['down', 'not json']) {
      const p = pretend('manager', [bad]);
      const res = await handle(post({ ...form, description: '' }), settings, p.fetcher);
      expect(res.status).toBe(200);
      expect(p.calls()).toBe(1);
      const { layout } = (await res.json()) as { layout: LayoutProposal };
      expect(layout.machines).toHaveLength(4);
    }
  });
  it('refuses more machines than there are empty seats, before asking the AI', async () => {
    const p = pretend('manager', [good()]);
    const full = { ...form, machine_types: [{ name: 'Sewing', count: 12 }] };
    const res = await handle(post(full), settings, p.fetcher);
    expect(res.status).toBe(400);
    expect(p.calls()).toBe(0);
  });
  for (const role of ['worker', 'technician', 'owner']) {
    it(`refuses a ${role} and never calls the AI`, async () => {
      const p = pretend(role, [good()]);
      const res = await handle(post(form), settings, p.fetcher);
      expect(res.status).toBe(403);
      expect(p.calls()).toBe(0);
    });
  }
  it('refuses a call with no login', async () => {
    const p = pretend('manager', [good()]);
    const res = await handle(post(form, ''), settings, p.fetcher);
    expect(res.status).toBe(401);
    expect(p.calls()).toBe(0);
  });
  it('refuses a bad form before anything else', async () => {
    const p = pretend('manager', [good()]);
    const res = await handle(post({ ...form, floor_count: 0 }), settings, p.fetcher);
    expect(res.status).toBe(400);
    expect(p.calls()).toBe(0);
  });
  it('says busy when the quota is used up, and never calls the AI', async () => {
    const p = pretend('manager', [good()], 'full');
    const res = await handle(post(form), settings, p.fetcher);
    expect(res.status).toBe(429);
    expect(p.calls()).toBe(0);
  });
  it('says unavailable when the AI is down or no key is set', async () => {
    expect((await handle(post(form), settings, pretend('manager', ['down']).fetcher)).status).toBe(
      503,
    );
    const none = { ...settings, geminiKey: '' };
    expect((await handle(post(form), none, pretend('manager', [good()]).fetcher)).status).toBe(503);
  });
  it('sends the AI no emails, long numbers or person names', async () => {
    const p = pretend('manager', [good()]);
    await handle(post(form), settings, p.fetcher);
    const sent = p.sentToAi[0]!;
    expect(sent).not.toContain('boss@example.com');
    expect(sent).not.toContain('01712345678');
    expect(sent).not.toContain('Farhan');
    expect(sent).not.toContain('pretend-key');
    expect(sent).toContain('[email]');
  });
});

describe('designLayout (the website call)', () => {
  const client = (data: unknown, error: unknown): FunctionsClient => ({
    functions: { invoke: async () => ({ data, error }) },
  });
  it('returns the layout', async () => {
    expect((await designLayout(client({ layout: good() }, null), form)).machines).toHaveLength(4);
  });
  it('turns a failed answer into the server code', async () => {
    const failure = { context: { json: async () => ({ error: 'ASSISTANT_BUSY' }) } };
    await expect(designLayout(client(null, failure), form)).rejects.toEqual(
      new ApiError('ASSISTANT_BUSY'),
    );
  });
  it('says unavailable for an answer with no layout', async () => {
    await expect(designLayout(client({}, null), form)).rejects.toEqual(
      new ApiError('ASSISTANT_UNAVAILABLE'),
    );
  });
});
