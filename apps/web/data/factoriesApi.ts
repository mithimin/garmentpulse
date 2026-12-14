// apps/web/data/factoriesApi.ts
//
// The ONE place the screens ask about the owner's factories and partner owners
// (docs/api-contract.md 4.19): the real backend, or the fake store without it.

import type { FactoryOwner, MyFactory, Profile } from '@garmentpulse/shared';
import {
  fakeAddFactory,
  fakeFactoryOwners,
  fakeJoinFactory,
  fakeMyFactories,
  fakeRemoveOwner,
  fakeSwitchFactory,
} from '../auth/fakeFactoryStore';
import { api } from '../lib/backend';

export async function myFactories(person: Profile): Promise<MyFactory[]> {
  return api ? api.listMyFactories() : fakeMyFactories(person);
}

/** Each of these three returns the profile of the factory now shown. */
export async function addFactory(
  person: Profile,
  name: string,
  location: string,
  phone: string,
): Promise<Profile> {
  if (api) return api.createFactory(name, location, phone);
  return fakeAddFactory(person, name, location);
}

export async function switchFactory(person: Profile, factoryId: string): Promise<Profile> {
  return api ? api.switchFactory(factoryId) : fakeSwitchFactory(person, factoryId);
}

export async function joinFactory(person: Profile, name: string, code: string): Promise<Profile> {
  return api ? api.joinFactory(name, code) : fakeJoinFactory(person, name, code);
}

export async function factoryOwners(person: Profile): Promise<FactoryOwner[]> {
  return api ? api.listFactoryOwners() : fakeFactoryOwners(person);
}

export async function removeOwner(person: Profile, ownerId: string): Promise<void> {
  if (api) await api.removeFactoryOwner(ownerId);
  else fakeRemoveOwner(person, ownerId);
}
