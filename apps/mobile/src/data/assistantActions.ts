// apps/mobile/src/data/assistantActions.ts
//
// The work the chatbot PROPOSES to a worker or a technician (docs/api-contract.md
// 4.11): how to say each piece in words, and how to do it once the person presses
// Yes. It is done with the normal calls, as that person, so the database's rules
// still apply.

import { STATUS_LABELS } from '@garmentpulse/shared';
import type { Language, PhoneAction } from '@garmentpulse/shared';
import { api } from '../backend/supabase';
import { CHAT_ACTION_TEXT } from '../language/chatText';
import { localizeDigits } from '../language/format';

/** One sentence for the chat, saying exactly what will happen. */
export function describeAction(action: PhoneAction, language: Language): string {
  const values: Record<string, unknown> = { ...action };
  if (action.kind === 'update_job_status') values.status = STATUS_LABELS[action.status][language];
  if (action.kind === 'submit_expense') {
    values.amount = localizeDigits(String(action.amount), language);
  }
  return CHAT_ACTION_TEXT[action.kind][language].replace(/\{(\w+)\}/g, (_, key: string) =>
    String(values[key] ?? ''),
  );
}

export async function runAction(action: PhoneAction): Promise<unknown> {
  switch (action.kind) {
    case 'create_report':
      return api.createReport(action.machine_id, action.description);
    case 'accept_job':
      return api.acceptJob(action.report_id);
    case 'update_job_status':
      return api.updateJobStatus(action.report_id, action.status);
    case 'submit_expense':
      return api.submitExpense({
        reportId: action.report_id,
        partTypeId: action.part_type_id,
        amount: action.amount,
        reason: action.reason,
      });
  }
}
