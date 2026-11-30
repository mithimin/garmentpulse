// packages/shared/src/expenses.ts
//
// The limits both apps need for their repair cost forms. The rules come from
// docs/api-contract.md section 4.8; the server enforces every one of them.
// Repair costs no longer need photos (the photo helpers were removed), so a
// technician only types the amount and the reason.
//
// Owned by Sakib.

/** The largest amount of one cost, and of the owner's limit, in taka. */
export const MAX_EXPENSE_AMOUNT = 10_000_000;
/** The longest "what was the money for" text. */
export const MAX_EXPENSE_REASON_LENGTH = 500;
/** The longest "why not" text the owner writes. */
export const MAX_REJECTION_REASON_LENGTH = 300;
