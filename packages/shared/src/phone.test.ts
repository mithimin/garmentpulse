// packages/shared/src/phone.test.ts
//
// Checks the factory phone number rule.

import { describe, expect, it } from 'vitest';
import { isFactoryPhone, toEnglishDigits } from './phone';

describe('isFactoryPhone', () => {
  it('accepts exactly 11 digits, with or without spaces and dashes', () => {
    expect(isFactoryPhone('01712345678')).toBe(true);
    expect(isFactoryPhone(' 01712-345 678 ')).toBe(true);
  });

  it('accepts Bangla digits', () => {
    expect(isFactoryPhone('০১৭১২ ৩৪৫৬৭৮')).toBe(true);
    expect(isFactoryPhone('০১৭১২৩৪৫৬৭')).toBe(false);
    expect(toEnglishDigits('০১৭১২-৩৪৫৬৭৮')).toBe('01712-345678');
  });

  it('refuses fewer or more digits, letters and a + sign', () => {
    for (const wrong of ['', '0171234567', '017123456789', '01712 34567a', '+8801712345678']) {
      expect(isFactoryPhone(wrong)).toBe(false);
    }
  });
});
