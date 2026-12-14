// apps/web/auth/fakeFactories.ts
//
// FAKE factories and pass keys (docs/api-contract.md 4.10 and 4.18), used only
// when no backend is connected. They are kept in this browser (localStorage), so
// a key made on the /admin page can be typed on the registration page. The real
// database stores only a scrambled key; this pretend list keeps it as text,
// because nothing here is secret or real.

import type { AdminFactory, FactoryKey } from '@garmentpulse/shared';

const STORE_KEY = 'garmentpulse-web-fake-factories';

type FakeFactory = AdminFactory & { key: string | null };

const FIRST: FakeFactory = {
  id: 'f-first',
  name: 'First factory',
  plan: 'free',
  created_at: '2026-10-18T00:00:00Z',
  has_owner: true,
  key_state: 'none',
  key_created_at: null,
  key: null,
};

function read(): FakeFactory[] {
  try {
    const text = window.localStorage.getItem(STORE_KEY);
    const value: unknown = text ? JSON.parse(text) : null;
    return Array.isArray(value) ? (value as FakeFactory[]) : [FIRST];
  } catch {
    return [FIRST];
  }
}

function write(list: FakeFactory[]): void {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(list));
  } catch {
    // Storage blocked: the fake data just will not be remembered.
  }
}

/** Capitals, spaces and dashes do not matter, like in the database. */
const plain = (key: string) => key.replace(/[\s-]/g, '').toUpperCase();

function makeKey(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = window.crypto.getRandomValues(new Uint8Array(16));
  const text = Array.from(bytes, (byte) => letters[byte % letters.length]).join('');
  return text.match(/.{4}/g)!.join('-');
}

export function fakeListFactories(): AdminFactory[] {
  return read()
    .map(withoutKey)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** The same shape the real list sends: never the key. */
function withoutKey(factory: FakeFactory): AdminFactory {
  const copy: AdminFactory & { key?: string | null } = { ...factory };
  delete copy.key;
  return copy;
}

export function fakeCreateFactory(factoryName: string): FactoryKey {
  const name = factoryName.trim();
  if (name.length < 1 || name.length > 80) throw new Error('INVALID_INPUT');
  const list = read();
  if (list.some((f) => f.name.toLowerCase() === name.toLowerCase())) throw new Error('NAME_TAKEN');
  const key = makeKey();
  const now = new Date().toISOString();
  const factory: FakeFactory = {
    id: `f-new-${Date.now()}`,
    name,
    plan: 'free',
    created_at: now,
    has_owner: false,
    key_state: 'waiting',
    key_created_at: now,
    key,
  };
  write([...list, factory]);
  return { factory: { id: factory.id, name }, key };
}

export function fakeNewFactoryKey(factoryId: string): FactoryKey {
  const list = read();
  const factory = list.find((f) => f.id === factoryId);
  if (!factory) throw new Error('NOT_FOUND');
  factory.key = makeKey();
  factory.key_state = 'waiting';
  factory.key_created_at = new Date().toISOString();
  write(list);
  return { factory: { id: factory.id, name: factory.name }, key: factory.key };
}

/** The factory this name and unused key belong to, or INVALID_KEY. */
export function fakeCheckFactoryKey(factoryName: string, factoryKey: string): AdminFactory {
  const found = read().find(
    (f) =>
      f.key_state === 'waiting' &&
      f.key !== null &&
      plain(f.key) === plain(factoryKey) &&
      f.name.toLowerCase() === factoryName.trim().toLowerCase(),
  );
  if (!found) throw new Error('INVALID_KEY');
  return found;
}

/** Marks the key as used: an owner has registered with it. */
export function fakeUseFactoryKey(factoryId: string): void {
  write(read().map((f) => (f.id === factoryId ? { ...f, key_state: 'used', has_owner: true } : f)));
}
