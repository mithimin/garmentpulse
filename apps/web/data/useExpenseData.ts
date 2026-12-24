'use client';

// apps/web/data/useExpenseData.ts
//
// Everything the Repair costs screens ask the backend for, in one place:
//   useExpenses()       every repair cost, newest first, updating live
//   useExpenseLimit()   the owner's expense limit
//   decideExpense()     the owner approves or rejects
//   recordExpense()     the manager records an approved cost
//   setExpenseLimit()   the owner changes the limit
// With the real backend connected (lib/backend.ts) they use the ready-made calls
// from @garmentpulse/shared (docs/api-contract.md 4.8). Otherwise they use the
// fake costs in fakeExpenseStore.ts.
// Owned by Mithi.

import type {
  Expense,
  ExpenseDecision,
  ExpenseLimit,
  PartLimitChange,
  PartType,
} from '@garmentpulse/shared';
import { api } from '../lib/backend';
import {
  addFakePartType,
  decideFakeExpense,
  getFakeExpenseLimit,
  getFakeExpenses,
  getFakePartHistory,
  getFakePartTypes,
  recordFakeExpense,
  setFakeExpenseLimit,
  setFakePartLimit,
} from './fakeExpenseStore';
import { useBackendData } from './useBackendData';

async function loadExpenses(): Promise<Expense[]> {
  return api ? api.listExpenses() : getFakeExpenses();
}

async function loadExpenseLimit(): Promise<ExpenseLimit> {
  return api ? api.getExpenseLimit() : getFakeExpenseLimit();
}

export const useExpenses = () => useBackendData(loadExpenses, true, 'expenses');
export const useExpenseLimit = () => useBackendData(loadExpenseLimit);

export async function loadPartTypes(): Promise<PartType[]> {
  return api ? api.listPartTypes() : getFakePartTypes();
}

/** Every part type with its current limit (owner's list). */
export const usePartTypes = () => useBackendData(loadPartTypes);

export async function addPartType(name: string): Promise<PartType> {
  return api ? api.addPartType(name) : addFakePartType(name);
}

/** Sets a new limit for one part. Can be called any number of times. */
export async function setPartLimit(partId: string, amount: number): Promise<PartType> {
  return api ? api.setPartLimit(partId, amount) : setFakePartLimit(partId, amount);
}

/** Every limit ever set on one part, newest first. */
export async function partLimitHistory(partId: string): Promise<PartLimitChange[]> {
  return api ? api.getPartLimitHistory(partId) : getFakePartHistory(partId);
}

export async function decideExpense(
  expenseId: string,
  decision: ExpenseDecision,
  reason?: string,
): Promise<Expense> {
  return api
    ? api.decideExpense(expenseId, decision, reason)
    : decideFakeExpense(expenseId, decision, reason);
}

export async function recordExpense(expenseId: string): Promise<Expense> {
  return api ? api.recordExpense(expenseId) : recordFakeExpense(expenseId);
}

export async function setExpenseLimit(amount: number): Promise<ExpenseLimit> {
  return api ? api.setExpenseLimit(amount) : setFakeExpenseLimit(amount);
}
