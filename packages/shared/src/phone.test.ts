// packages/shared/src/phone.test.ts
//
// Checks the factory phone number rule.

import { describe, expect, it } from 'vitest';
import { isFactoryPhone } from './phone';

describe('isFactoryPhone', () => {
  it('accepts exactly 11 digits, with or without spaces and dashes', () => {
    expect(isFactoryPhone('01712345678')).toBe(true);
    expect(isFactoryPhone(' 01712-345 678 ')).toBe(true);
  });

  it('refuses fewer or more digits, letters and a + sign', () => {
    for (const wrong of ['', '0171234567', '017123456789', '01712 34567a', '+8801712345678']) {
      expect(isFactoryPhone(wrong)).toBe(false);
    }
  });
});
