// packages/shared/src/phone.ts
//
// The rule for a factory's phone number, the same as the database's rule in
// create_factory: exactly 11 digits. Spaces and dashes may be typed between
// them and are not counted.

export function isFactoryPhone(phone: string): boolean {
  const typed = phone.trim();
  return /^[0-9 -]{11,20}$/.test(typed) && typed.replace(/[^0-9]/g, '').length === 11;
}
