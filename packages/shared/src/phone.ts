// packages/shared/src/phone.ts
//
// The rule for a factory's phone number, the same as the database's rule in
// create_factory: exactly 11 digits. Spaces and dashes may be typed between
// them and are not counted. The digits may be English (0-9) or Bangla (০-৯).

/** The same number with Bangla digits written as English digits. */
export function toEnglishDigits(text: string): string {
  return text.replace(/[০-৯]/g, (digit) => String('০১২৩৪৫৬৭৮৯'.indexOf(digit)));
}

export function isFactoryPhone(phone: string): boolean {
  const typed = toEnglishDigits(phone).trim();
  return /^[0-9 -]{11,20}$/.test(typed) && typed.replace(/[^0-9]/g, '').length === 11;
}
