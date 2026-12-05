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
  const { data, error } = await client.functions.invoke('assistant', {
    body: {
      message: question.message,
      language: question.language,
      history: question.history ?? [],
    },
  });
  if (error) {
    // The server's code is inside the failed response.
    const response = (error as { context?: { json?: () => Promise<unknown> } }).context;
    const body = (await response?.json?.().catch(() => null)) as { error?: string } | null;
    const code = getApiErrorCode({ message: body?.error });
    throw new ApiError(code === 'UNKNOWN' ? 'ASSISTANT_UNAVAILABLE' : code);
  }
  const reply = (data as { reply?: unknown } | null)?.reply;
  if (typeof reply !== 'string' || !reply) throw new ApiError('ASSISTANT_UNAVAILABLE');
  return reply;
}
