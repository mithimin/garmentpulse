// packages/shared/src/expenses.test.ts
//
// Checks the expense part of the toolbox with a pretend backend: the function
// and input names match docs/api-contract.md section 4.8, and the fake expenses
// obey the product rules. The real services are tested by
// supabase/tests/real_client.check.ts. Run with: npm test
// Owned by Sakib.

import { describe, expect, it } from 'vitest';
import { createApi, type RpcClient } from './api';
import { getApiErrorCode, getErrorCode } from './errors';
import { FAKE_EXPENSES, FAKE_PART_TYPES, FAKE_REPORTS } from './fixtures';
import { canDecideExpense, canRecordExpense, expenseStatusFor } from './helpers';
import { EXPENSE_STATUS_LABELS, EXPENSE_WAITING_ON_OWNER_LABEL, LANGUAGES } from './labels';
import { EXPENSE_STATUSES } from './types';

describe('expense calls match the contract', () => {
  it('uses the exact function and input names', async () => {
    const calls: unknown[] = [];
    const client: RpcClient = {
      rpc: (name, args) => {
        calls.push({ name, args });
        return Promise.resolve({ data: null, error: null });
      },
    };
    const api = createApi(client);

    await api.submitExpense({
      reportId: 'r1',
      partTypeId: 'pt-needles',
      amount: 450.5,
      reason: 'Needles',
    });
    await api.listMyExpenses();
    await api.listExpenses();
    await api.listExpenses('waiting');
    await api.getExpense('e1');
    await api.decideExpense('e1', 'approved');
    await api.listExpenseMessages('e1');
    await api.sendExpenseMessage('e1', 'Why so much?');
    await api.recordExpense('e1');
    await api.getExpenseLimit();
    await api.setExpenseLimit(1000);
    await api.listPartTypes();
    await api.addPartType('Thread');
    await api.setPartLimit('pt-needles', 500);
    await api.setPartLimit('pt-needles', 800);
    await api.getPartLimitHistory('pt-needles');

    expect(calls).toEqual([
      {
        name: 'submit_expense',
        args: {
          report_id: 'r1',
          part_type_id: 'pt-needles',
          amount: 450.5,
          reason: 'Needles',
        },
      },
      { name: 'list_my_expenses', args: undefined },
      { name: 'list_expenses', args: { status: null } },
      { name: 'list_expenses', args: { status: 'waiting' } },
      { name: 'get_expense', args: { expense_id: 'e1' } },
      { name: 'decide_expense', args: { expense_id: 'e1', decision: 'approved', reason: null } },
      { name: 'list_expense_messages', args: { expense_id: 'e1' } },
      { name: 'send_expense_message', args: { expense_id: 'e1', body: 'Why so much?' } },
      { name: 'record_expense', args: { expense_id: 'e1' } },
      { name: 'get_expense_limit', args: undefined },
      { name: 'set_expense_limit', args: { amount: 1000 } },
      { name: 'list_part_types', args: undefined },
      { name: 'add_part_type', args: { name: 'Thread' } },
      { name: 'set_part_limit', args: { part_type_id: 'pt-needles', amount: 500 } },
      { name: 'set_part_limit', args: { part_type_id: 'pt-needles', amount: 800 } },
      { name: 'get_part_limit_history', args: { part_type_id: 'pt-needles' } },
    ]);
  });

  it('keeps the expense error codes apart from the older list', () => {
    const failure = { message: 'EXPENSE_NOT_APPROVED' };
    expect(getApiErrorCode(failure)).toBe('EXPENSE_NOT_APPROVED');
    expect(getErrorCode(failure)).toBe('UNKNOWN');
  });
});

describe('expense rules and fake data', () => {
  it('approves at or under the limit and waits otherwise', () => {
    expect(expenseStatusFor(999, 1000)).toBe('approved');
    expect(expenseStatusFor(1000, 1000)).toBe('approved');
    expect(expenseStatusFor(1000.01, 1000)).toBe('waiting');
    expect(expenseStatusFor(1, null)).toBe('waiting');
    expect(expenseStatusFor(1, 0)).toBe('waiting');
  });

  it('has a word for every status in both languages', () => {
    for (const status of EXPENSE_STATUSES) {
      for (const lang of LANGUAGES) expect(EXPENSE_STATUS_LABELS[status][lang]).not.toBe('');
    }
  });

  it('has the "Waiting on owner" words in both languages (GP-53)', () => {
    for (const lang of LANGUAGES) {
      expect(EXPENSE_WAITING_ON_OWNER_LABEL[lang]).not.toBe('');
    }
    expect(EXPENSE_WAITING_ON_OWNER_LABEL.en).toBe('Waiting on owner');
  });

  it('offers the right buttons on the fake costs', () => {
    expect(FAKE_EXPENSES.filter(canDecideExpense).map((e) => e.id)).toEqual(['e-4']);
    expect(FAKE_EXPENSES.filter(canRecordExpense).map((e) => e.id)).toEqual(['e-3']);
  });

  it('obeys the rules of the real database', () => {
    for (const e of FAKE_EXPENSES) {
      const report = FAKE_REPORTS.find((r) => r.id === e.report.id)!;
      expect(report.technician?.id).toBe(e.technician.id);
      expect(report.status).not.toBe('waiting');
      expect(e.status === 'rejected').toBe(e.rejection_reason !== null);
      if (e.recorded_at !== null) expect(e.status).toBe('approved');
      // A status the limit of ITS part gives, unless the owner decided it.
      if (e.decided_at === null) {
        const part = FAKE_PART_TYPES.find((p) => p.id === e.part_type?.id);
        expect(e.status).toBe(expenseStatusFor(e.amount, part?.limit?.amount ?? null));
      }
    }
  });
});
