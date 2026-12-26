// apps/web/app/owner/_dashboard/fill.ts
//
// Puts numbers into a sentence like "{n} waiting", in the right digits.

import type { Language } from '@garmentpulse/shared';
import { localizeDigits } from '../../../language/format';

export function fill(
  text: string,
  values: Record<string, string | number>,
  language: Language,
): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replace(`{${key}}`, localizeDigits(String(value), language)),
    text,
  );
}
