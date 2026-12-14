// packages/shared/src/errors.ts
//
// The list of error codes the backend can send (see Section 6 of
// docs/api-contract.md). When a backend call fails, error.message is one of
// these CAPITAL-LETTER codes. Apps turn each code into a friendly sentence in
// their own screens (Bangla and English). They never show the raw code to a person.
// Owned by Sakib.

export const ERROR_CODES = [
  'NOT_AUTHENTICATED',
  'WRONG_PLATFORM',
  'NOT_ALLOWED',
  'NOT_FOUND',
  'INVALID_INPUT',
  'TECHNICIAN_BUSY',
  'REPORT_ALREADY_ASSIGNED',
  'JOB_NOT_ACCEPTED',
  'JOB_ALREADY_ACCEPTED',
  'INVALID_STATUS_CHANGE',
  'MACHINE_TAKEN',
  'ACCOUNT_BANNED', // the person was banned by a manager or owner (section 4.16)
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

/** Used when a call fails with something that is not one of the known codes. */
export const UNKNOWN_ERROR = 'UNKNOWN' as const;

/** True when the text is one of the known error codes. */
export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && (ERROR_CODES as readonly string[]).includes(value);
}

/**
 * Reads the error code out of a failed backend call (the `error` object that
 * Supabase returns). Anything unrecognised becomes 'UNKNOWN' so the app can
 * show a general "something went wrong" sentence.
 */
export function getErrorCode(error: unknown): ErrorCode | typeof UNKNOWN_ERROR {
  const message =
    typeof error === 'object' && error !== null && 'message' in error
      ? (error as { message: unknown }).message
      : undefined;
  return isErrorCode(message) ? message : UNKNOWN_ERROR;
}

// -----------------------------------------------------------------------------
// Sign-up error codes (docs/api-contract.md section 4.7)
// -----------------------------------------------------------------------------
// These two codes belong to sign-up with invite codes. They are kept in their
// OWN small list for now, on purpose: both apps keep one friendly sentence for
// every code in ERROR_CODES above, so adding them there would stop both apps
// from compiling until each app has written the two sentences. The website
// already reads them by name. When both apps have their sentences, these two
// codes move into ERROR_CODES and this list goes away.

export const SIGN_UP_ERROR_CODES = ['INVALID_CODE', 'EMAIL_TAKEN'] as const;

export type SignUpErrorCode = (typeof SIGN_UP_ERROR_CODES)[number];

/** True when the text is one of the sign-up error codes. */
export function isSignUpErrorCode(value: unknown): value is SignUpErrorCode {
  return typeof value === 'string' && (SIGN_UP_ERROR_CODES as readonly string[]).includes(value);
}

// -----------------------------------------------------------------------------
// Expense error codes (docs/api-contract.md section 4.8)
// -----------------------------------------------------------------------------
// Kept in their OWN list for the same reason as the sign-up codes: adding them
// to ERROR_CODES would stop both apps from compiling until each app has written
// the four sentences. They move into ERROR_CODES once both apps have them.

export const EXPENSE_ERROR_CODES = [
  'RECEIPT_REQUIRED',
  'EXPENSE_NOT_APPROVED',
  'EXPENSE_ALREADY_DECIDED',
  'EXPENSE_ALREADY_RECORDED',
] as const;

export type ExpenseErrorCode = (typeof EXPENSE_ERROR_CODES)[number];

/** True when the text is one of the expense error codes. */
export function isExpenseErrorCode(value: unknown): value is ExpenseErrorCode {
  return typeof value === 'string' && (EXPENSE_ERROR_CODES as readonly string[]).includes(value);
}

// -----------------------------------------------------------------------------
// Factory layout error codes (docs/api-contract.md section 4.9)
// -----------------------------------------------------------------------------
// Kept in their OWN list until the website has its sentences for them.

export const FACTORY_ERROR_CODES = [
  'NAME_TAKEN',
  'SEAT_TAKEN',
  'FLOOR_NOT_EMPTY',
  'MACHINE_TYPE_IN_USE',
  'MACHINE_HAS_OPEN_REPORT',
  'MACHINE_HAS_HISTORY',
  'NOT_REMOVED',
] as const;

export type FactoryErrorCode = (typeof FACTORY_ERROR_CODES)[number];

/** True when the text is one of the factory layout error codes. */
export function isFactoryErrorCode(value: unknown): value is FactoryErrorCode {
  return typeof value === 'string' && (FACTORY_ERROR_CODES as readonly string[]).includes(value);
}

// -----------------------------------------------------------------------------
// Chatbot error codes (docs/api-contract.md section 4.11)
// -----------------------------------------------------------------------------

export const ASSISTANT_ERROR_CODES = ['ASSISTANT_BUSY', 'ASSISTANT_UNAVAILABLE'] as const;

export type AssistantErrorCode = (typeof ASSISTANT_ERROR_CODES)[number];

/** True when the text is one of the chatbot error codes. */
export function isAssistantErrorCode(value: unknown): value is AssistantErrorCode {
  return typeof value === 'string' && (ASSISTANT_ERROR_CODES as readonly string[]).includes(value);
}

// -----------------------------------------------------------------------------
// Plan error codes (docs/api-contract.md section 4.7 and 6, task GP-65)
// -----------------------------------------------------------------------------
// The free plan holds only so many people. Kept in their OWN list, like the
// other families, until both apps have a sentence for them in every place.

export const PLAN_ERROR_CODES = ['USER_LIMIT_REACHED', 'ALREADY_ON_PAID_PLAN'] as const;

export type PlanErrorCode = (typeof PLAN_ERROR_CODES)[number];

/** True when the text is one of the plan error codes. */
export function isPlanErrorCode(value: unknown): value is PlanErrorCode {
  return typeof value === 'string' && (PLAN_ERROR_CODES as readonly string[]).includes(value);
}

// -----------------------------------------------------------------------------
// Factory pass key error (docs/api-contract.md section 4.10, task GP-89)
// -----------------------------------------------------------------------------
// Only the website registers factories, so the phone app needs no sentence for it.

export const KEY_ERROR_CODES = ['INVALID_KEY'] as const;

export type KeyErrorCode = (typeof KEY_ERROR_CODES)[number];

/** True when the text is the pass key error code. */
export function isKeyErrorCode(value: unknown): value is KeyErrorCode {
  return typeof value === 'string' && (KEY_ERROR_CODES as readonly string[]).includes(value);
}

/** Every code a backend call or a sign-up can fail with. */
export type ApiErrorCode =
  | ErrorCode
  | SignUpErrorCode
  | ExpenseErrorCode
  | FactoryErrorCode
  | AssistantErrorCode
  | PlanErrorCode
  | KeyErrorCode
  | typeof UNKNOWN_ERROR;

/**
 * Like getErrorCode, but it also recognises the sign-up codes
 * (INVALID_CODE and EMAIL_TAKEN) and the expense codes.
 * Anything unrecognised becomes 'UNKNOWN'.
 */
export function getApiErrorCode(error: unknown): ApiErrorCode {
  const message =
    typeof error === 'object' && error !== null && 'message' in error
      ? (error as { message: unknown }).message
      : undefined;
  if (
    isErrorCode(message) ||
    isSignUpErrorCode(message) ||
    isExpenseErrorCode(message) ||
    isFactoryErrorCode(message) ||
    isAssistantErrorCode(message) ||
    isPlanErrorCode(message) ||
    isKeyErrorCode(message)
  ) {
    return message;
  }
  return UNKNOWN_ERROR;
}
