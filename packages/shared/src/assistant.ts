// packages/shared/src/assistant.ts
//
// How the apps talk to the chatbot server (docs/api-contract.md section 4.11).
// The apps never talk to the AI directly and never hold its key.

import { ApiError } from './api';
import { getApiErrorCode } from './errors';

/** The longest question the chatbot accepts. */
export const MAX_ASSISTANT_MESSAGE_LENGTH = 500;

export type AssistantTurn = { from: 'user' | 'assistant'; text: string };

export type AssistantQuestion = {
  message: string;
  language: 'en' | 'bn';
  /** The last few turns of this chat, oldest first. */
  history?: AssistantTurn[];
};

/**
 * One piece of work the AI proposes to the person. NOTHING has
 * happened yet: the app must ask the person first, then do it with the normal
 * calls (createApi). The names are for showing; the ids are for the call.
 */
export type AssistantAction = PhoneAction | WebAction;

/** Work for a worker or a technician (the phone app). */
export type PhoneAction =
  | { kind: 'create_report'; machine_id: string; machine: string; description: string }
  | { kind: 'accept_job'; report_id: string; machine: string }
  | {
      kind: 'update_job_status';
      report_id: string;
      machine: string;
      status: 'in_progress' | 'resolved';
    }
  | {
      kind: 'submit_expense';
      report_id: string;
      part_type_id: string;
      part: string;
      machine: string;
      amount: number;
      reason: string;
    };

/** Work for the manager or the owner (the website). */
export type WebAction =
  | {
      kind: 'assign_technician';
      report_id: string;
      technician_id: string;
      machine: string;
      technician: string;
    }
  | { kind: 'record_expense'; expense_id: string; machine: string; amount: number }
  | { kind: 'add_floor'; floor_number: number; name: string | null }
  | { kind: 'rename_floor'; floor_number: number; name: string }
  | { kind: 'remove_floor'; floor_number: number }
  | { kind: 'add_machine_type'; name: string }
  | { kind: 'rename_machine_type'; machine_type_id: string; old_name: string; name: string }
  | { kind: 'remove_machine_type'; machine_type_id: string; name: string }
  | ({ kind: 'add_machine' } & ProposedMachine)
  | ({
      kind: 'update_machine';
      machine_id: string;
      machine: string;
      name_bn: string | null;
    } & ProposedMachine)
  | {
      kind: 'remove_machine' | 'restore_machine' | 'delete_machine';
      machine_id: string;
      machine: string;
    }
  | {
      kind: 'set_worker_machine';
      worker_id: string;
      worker: string;
      machine_id: string | null;
      machine: string | null;
    }
  | { kind: 'add_part_type'; name: string }
  | { kind: 'set_part_limit'; part_type_id: string; part: string; amount: number };

type ProposedMachine = {
  name: string;
  /** null when an earlier action in the same answer adds this kind: find it by `type`. */
  machine_type_id: string | null;
  type: string;
  floor_number: number;
  code: string | null;
  seat: string | null;
};

export type AssistantAnswer<A extends AssistantAction = AssistantAction> = {
  reply: string;
  actions: A[];
};

/** The part of the Supabase client that is needed. */
export type FunctionsClient = {
  functions: {
    invoke(
      name: string,
      options: { body: Record<string, unknown> },
    ): PromiseLike<{ data: unknown; error: unknown }>;
  };
};

/** Sends one question and returns the answer. Throws `ApiError` when it cannot. */
export async function askAssistant(
  client: FunctionsClient,
  question: AssistantQuestion,
): Promise<string> {
  return (await invoke(client, question, false)).reply;
}

/**
 * The same, with the work the AI proposes. Only call this from a screen that shows
 * Yes and No buttons: it tells the server that it may offer work.
 */
export async function askAssistantWithActions<A extends AssistantAction = AssistantAction>(
  client: FunctionsClient,
  question: AssistantQuestion,
): Promise<AssistantAnswer<A>> {
  return invoke<A>(client, question, true);
}

/** What the person typed, when it is only a yes or a no to the offer on screen. */
export function readYesNo(text: string): 'yes' | 'no' | null {
  const clean = text
    .trim()
    .toLowerCase()
    .replace(/[.!।\s]+$/u, '');
  if (
    ['yes', 'y', 'yes do it', 'yes, do it', 'do it', 'ok', 'okay', 'হ্যাঁ', 'হ্যা'].includes(clean)
  ) {
    return 'yes';
  }
  return ['no', 'n', 'না'].includes(clean) ? 'no' : null;
}

async function invoke<A extends AssistantAction>(
  client: FunctionsClient,
  question: AssistantQuestion,
  canConfirm: boolean,
): Promise<AssistantAnswer<A>> {
  const { data, error } = await client.functions.invoke('assistant', {
    body: {
      message: question.message,
      language: question.language,
      history: question.history ?? [],
      can_confirm: canConfirm,
    },
  });
  if (error) {
    // The server's code is inside the failed response.
    const response = (error as { context?: { json?: () => Promise<unknown> } }).context;
    const body = (await response?.json?.().catch(() => null)) as { error?: string } | null;
    const code = getApiErrorCode({ message: body?.error });
    throw new ApiError(code === 'UNKNOWN' ? 'ASSISTANT_UNAVAILABLE' : code);
  }
  const answer = data as { reply?: unknown; actions?: unknown } | null;
  const reply = answer?.reply;
  if (typeof reply !== 'string' || !reply) throw new ApiError('ASSISTANT_UNAVAILABLE');
  const actions = Array.isArray(answer?.actions) ? (answer.actions as A[]) : [];
  return { reply, actions };
}
