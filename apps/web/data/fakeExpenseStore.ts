// apps/web/data/fakeExpenseStore.ts
//
// FAKE repair costs that can CHANGE, used when the real backend is not connected
// (lib/backend.ts). It starts as a copy of FAKE_EXPENSES and FAKE_EXPENSE_LIMIT
// from @garmentpulse/shared. Approving, asking, answering, recording and setting the limit
// change the copy in memory, so the screens really move while testing. A page
// refresh (also switching between the manager and owner login pages) puts it back.
// It copies the rules and error codes of docs/api-contract.md section 4.8.
// Owned by Mithi.

import {
  ApiError,
  canDecideExpense,
  canManagerWriteOnExpense,
  canRecordExpense,
  FAKE_EXPENSE_LIMIT,
  FAKE_EXPENSE_MESSAGES,
  FAKE_EXPENSES,
  FAKE_PART_TYPES,
  FAKE_PEOPLE,
  MAX_EXPENSE_MESSAGE_LENGTH,
} from '@garmentpulse/shared';
import type {
  Expense,
  ExpenseDecision,
  ExpenseLimit,
  ExpenseMessage,
  PartLimitChange,
  PartType,
  Role,
} from '@garmentpulse/shared';

let expenses: Expense[] = FAKE_EXPENSES.map((expense) => ({ ...expense }));
let limit: ExpenseLimit = { ...FAKE_EXPENSE_LIMIT };
let messages: ExpenseMessage[] = FAKE_EXPENSE_MESSAGES.map((message) => ({ ...message }));

// Part types and their limit history, in memory (reset on reload, like the costs).
let partTypes: PartType[] = FAKE_PART_TYPES.map((part) => ({ ...part }));
let partHistory: Record<string, PartLimitChange[]> = {};

/** A short wait, so buttons show "Saving..." like with a real backend. */
const wait = () => new Promise((resolve) => setTimeout(resolve, 300));

function fakePerson(role: Role): Expense['technician'] {
  const person = FAKE_PEOPLE.find((p) => p.role === role);
  if (!person) throw new ApiError('NOT_FOUND');
  return { id: person.id, display_name: person.display_name };
}

function find(expenseId: string): Expense {
  const expense = expenses.find((e) => e.id === expenseId);
  if (!expense) throw new ApiError('NOT_FOUND');
  return expense;
}

function save(updated: Expense): Expense {
  expenses = expenses.map((e) => (e.id === updated.id ? updated : e));
  return updated;
}

export function getFakeExpenses(): Expense[] {
  return expenses.map((expense) => ({ ...expense }));
}

export function getFakeExpenseLimit(): ExpenseLimit {
  return { ...limit };
}

/** The owner approves a waiting cost. */
export async function decideFakeExpense(
  expenseId: string,
  decision: ExpenseDecision,
): Promise<Expense> {
  await wait();
  const expense = find(expenseId);
  if (!canDecideExpense(expense)) throw new ApiError('EXPENSE_ALREADY_DECIDED');
  const now = new Date().toISOString();
  return save({
    ...expense,
    status: decision,
    decided_by: fakePerson('owner'),
    decided_at: now,
    updated_at: now,
  });
}

export async function getFakeExpenseMessages(expenseId: string): Promise<ExpenseMessage[]> {
  find(expenseId);
  return messages.filter((message) => message.expense_id === expenseId);
}

/** The owner asks about a waiting cost; the manager answers once asked. */
export async function sendFakeExpenseMessage(
  expenseId: string,
  role: ExpenseMessage['author_role'],
  body: string,
): Promise<ExpenseMessage> {
  await wait();
  const clean = body.trim();
  if (!clean || clean.length > MAX_EXPENSE_MESSAGE_LENGTH) throw new ApiError('INVALID_INPUT');
  const expense = find(expenseId);
  if (expense.status !== 'waiting') throw new ApiError('EXPENSE_ALREADY_DECIDED');
  if (role === 'manager' && !canManagerWriteOnExpense(expense)) throw new ApiError('NOT_ALLOWED');
  const now = new Date().toISOString();
  const message: ExpenseMessage = {
    id: `em-${messages.length + 1}-${Date.now()}`,
    expense_id: expenseId,
    author: fakePerson(role),
    author_role: role,
    body: clean,
    created_at: now,
  };
  messages = [...messages, message];
  save({ ...expense, last_message_from: role, updated_at: now });
  return message;
}

/** The manager records an approved cost. */
export async function recordFakeExpense(expenseId: string): Promise<Expense> {
  await wait();
  const expense = find(expenseId);
  if (expense.status !== 'approved') throw new ApiError('EXPENSE_NOT_APPROVED');
  if (!canRecordExpense(expense)) throw new ApiError('EXPENSE_ALREADY_RECORDED');
  const now = new Date().toISOString();
  return save({
    ...expense,
    recorded_by: fakePerson('manager'),
    recorded_at: now,
    updated_at: now,
  });
}

/** The owner sets the limit. Older costs keep their status. */
export async function setFakeExpenseLimit(amount: number): Promise<ExpenseLimit> {
  await wait();
  limit = { amount, updated_at: new Date().toISOString() };
  return { ...limit };
}

// ---- part types and their limits (added 2026-11-30) -------------------------

const owner = (): PartLimitChange['set_by'] => {
  const person = FAKE_PEOPLE.find((p) => p.role === 'owner');
  if (!person) throw new ApiError('NOT_FOUND');
  return { id: person.id, display_name: person.display_name };
};

export async function getFakePartTypes(): Promise<PartType[]> {
  return partTypes.map((part) => ({ ...part }));
}

export async function addFakePartType(name: string): Promise<PartType> {
  await wait();
  const clean = name.trim();
  if (clean.length < 1 || clean.length > 40) throw new ApiError('INVALID_INPUT');
  if (partTypes.some((p) => p.name.toLowerCase() === clean.toLowerCase())) {
    throw new ApiError('INVALID_INPUT');
  }
  const part: PartType = {
    id: `pt-${partTypes.length + 1}-${Date.now()}`,
    name: clean,
    limit: null,
  };
  partTypes = [...partTypes, part];
  return { ...part };
}

export async function setFakePartLimit(partId: string, amount: number): Promise<PartType> {
  await wait();
  if (!Number.isFinite(amount) || amount < 0 || amount > 10_000_000) {
    throw new ApiError('INVALID_INPUT');
  }
  const part = partTypes.find((p) => p.id === partId);
  if (!part) throw new ApiError('NOT_FOUND');
  const change: PartLimitChange = { amount, set_at: new Date().toISOString(), set_by: owner() };
  partHistory = { ...partHistory, [partId]: [change, ...(partHistory[partId] ?? [])] };
  part.limit = change;
  return { ...part };
}

export async function getFakePartHistory(partId: string): Promise<PartLimitChange[]> {
  if (!partTypes.some((p) => p.id === partId)) throw new ApiError('NOT_FOUND');
  return partHistory[partId] ?? [];
}
