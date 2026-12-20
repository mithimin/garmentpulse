// apps/web/auth/fakeFactoryStore.ts
//
// FAKE factories and their owners (docs/api-contract.md 4.19), used only when no
// backend is connected. Kept in this browser. The screens still show the same
// demo data for every factory; the real database keeps them apart.

import { ApiError, FREE_PLAN_LIMITS } from '@garmentpulse/shared';
import type { FactoryOwner, MyFactory, Profile } from '@garmentpulse/shared';
import { crossOutInviteCode, ownerCodeFactory } from './fakeAccounts';

const KEY = 'garmentpulse-web-fake-owner-factories';

type Owner = Omit<FactoryOwner, 'display_name_bn'>;
type FakeFactory = { id: string; name: string; location: string | null; owners: Owner[] };

function read(): FakeFactory[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(value) ? (value as FakeFactory[]) : [];
  } catch {
    return [];
  }
}

function write(list: FakeFactory[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Storage blocked: the fake data just will not be remembered.
  }
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const asOwner = (person: Profile, isCreator: boolean): Owner => ({
  id: person.id,
  display_name: person.display_name,
  email: person.email,
  is_creator: isCreator,
});

/** All factories, with the person's own one written down the first time. */
function ensure(person: Profile): FakeFactory[] {
  const list = read();
  const mine = person.factory;
  if (mine && !list.some((f) => f.id === mine.id)) {
    list.push({ id: mine.id, name: mine.name, location: null, owners: [asOwner(person, true)] });
    write(list);
  }
  return list;
}

const owns = (factory: FakeFactory, person: Profile) =>
  factory.owners.some((o) => o.email === person.email);

function lookingAt(person: Profile, factory: FakeFactory): Profile {
  return {
    ...person,
    factory: { id: factory.id, name: factory.name, plan: 'free', limits: FREE_PLAN_LIMITS },
  };
}

export function fakeMyFactories(person: Profile): MyFactory[] {
  return ensure(person)
    .filter((f) => owns(f, person))
    .map((f) => ({
      id: f.id,
      name: f.name,
      location: f.location,
      plan: 'free',
      is_creator: f.owners.some((o) => o.email === person.email && o.is_creator),
      current: f.id === person.factory?.id,
    }));
}

export function fakeAddFactory(person: Profile, name: string, location: string): Profile {
  const list = ensure(person);
  if (name.trim() === '' || location.trim() === '') throw new ApiError('INVALID_INPUT');
  if (list.some((f) => owns(f, person) && same(f.name, name))) throw new ApiError('NAME_TAKEN');
  const factory: FakeFactory = {
    id: `f-new-${Date.now()}`,
    name: name.trim(),
    location: location.trim(),
    owners: [asOwner(person, true)],
  };
  write([...list, factory]);
  remember(person, factory.id);
  return lookingAt(person, factory);
}

export function fakeSwitchFactory(person: Profile, factoryId: string): Profile {
  const factory = ensure(person).find((f) => f.id === factoryId && owns(f, person));
  if (!factory) throw new ApiError('NOT_FOUND');
  remember(person, factory.id);
  return lookingAt(person, factory);
}

const LAST_KEY = 'garmentpulse-web-fake-last-factory';

function lastChoices(): Record<string, string> {
  try {
    return JSON.parse(window.localStorage.getItem(LAST_KEY) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

/** Like the database: the factory last looked at is shown again after logging in. */
function remember(person: Profile, factoryId: string): void {
  try {
    window.localStorage.setItem(
      LAST_KEY,
      JSON.stringify({ ...lastChoices(), [person.email]: factoryId }),
    );
  } catch {
    // Storage blocked: the choice just will not be remembered.
  }
}

/** What an owner sees after logging in, or null when they own no factory any more. */
export function fakeOwnerAfterLogin(person: Profile): Profile | null {
  const mine = ensure(person).filter((f) => owns(f, person));
  const wanted = [lastChoices()[person.email], person.factory?.id];
  const factory = wanted.map((id) => mine.find((f) => f.id === id)).find(Boolean) ?? mine[0];
  return factory ? lookingAt(person, factory) : null;
}

/** Joins with an owner code, for a new partner or an existing account. */
export function fakeJoinFactory(person: Profile, name: string, code: string): Profile {
  const codeFactory = ownerCodeFactory(code);
  const list = read();
  const factory = list.find((f) => same(f.name, name));
  if (!factory || codeFactory === null || !same(codeFactory, name)) {
    throw new ApiError('INVALID_CODE');
  }
  if (owns(factory, person)) throw new ApiError('NOT_ALLOWED');
  factory.owners.push(asOwner(person, false));
  write(list);
  crossOutInviteCode(code);
  remember(person, factory.id);
  return lookingAt(person, factory);
}

export function fakeFactoryOwners(person: Profile): FactoryOwner[] {
  return ensure(person).find((f) => f.id === person.factory?.id)?.owners ?? [];
}

export function fakeRemoveOwner(person: Profile, ownerId: string): void {
  const list = ensure(person);
  const factory = list.find((f) => f.id === person.factory?.id);
  if (!factory) throw new ApiError('NOT_FOUND');
  factory.owners = factory.owners.filter((o) => o.is_creator || o.id !== ownerId);
  write(list);
}
