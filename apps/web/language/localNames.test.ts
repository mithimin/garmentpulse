// apps/web/language/localNames.test.ts
//
// Checks that machine names are written in Bangla automatically, and that names
// we cannot translate are left as they were typed.

import { describe, expect, it } from 'vitest';
import { machineName, personName } from './localNames';

describe('names in Bangla', () => {
  it('writes a machine name of known words and numbers in Bangla', () => {
    expect(machineName({ name: 'Sewing machine 12' }, 'bn')).toBe('সেলাই মেশিন ১২');
    expect(machineName({ name: 'Sewing machine 12' }, 'en')).toBe('Sewing machine 12');
  });

  it('leaves a name with an unknown word as typed', () => {
    expect(machineName({ name: 'Juki machine 2' }, 'bn')).toBe('Juki machine 2');
  });

  it('never changes a person name', () => {
    expect(personName({ display_name: 'Rahim Uddin' }, 'bn')).toBe('Rahim Uddin');
  });
});
