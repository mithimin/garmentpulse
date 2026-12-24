// apps/web/language/localNames.ts
//
// Shows a person's name or a machine's name in the language the website is in.
//
// The backend will (after the first full test) give every person and machine an OPTIONAL
// Bangla name next to the English one:
//   person:  display_name    + display_name_bn
//   machine: name            + name_bn
// (agreed on 2026-10-19).
//
// These helpers use the Bangla name when the site is in Bangla AND the backend sent one.
// A machine (or machine type) without one is written in Bangla automatically when every
// word of its name is a known machine word or a number ("Sewing machine 12"). Any other
// name, and every person's name, is shown as it was typed. Nothing is saved.
// The words workers type into a report are never changed here.
// Owned by Mithi.

import type { Language } from '@garmentpulse/shared';
import { localizeDigits } from './format';

/** A person as the backend sends them. The Bangla name is optional (and null when not written yet). */
type Person = { display_name: string; display_name_bn?: string | null };

/** A machine as the backend sends it. The Bangla name is optional (and null when not written yet). */
type Machine = { name: string; name_bn?: string | null };

/** Uses the Bangla text in Bangla mode when there is some, otherwise the English text. */
function pick(english: string, bangla: string | null | undefined, language: Language): string {
  const text = bangla?.trim();
  return language === 'bn' && text ? text : english;
}

/** The words garment factories use in machine names. Add a word here to translate it. */
const MACHINE_WORDS: Record<string, string> = {
  sewing: 'সেলাই',
  machine: 'মেশিন',
  cutting: 'কাটিং',
  knitting: 'নিটিং',
  button: 'বোতাম',
  buttonhole: 'বোতামঘর',
  overlock: 'ওভারলক',
  flatlock: 'ফ্ল্যাটলক',
  embroidery: 'এমব্রয়ডারি',
  iron: 'ইস্ত্রি',
  ironing: 'ইস্ত্রি',
  steam: 'স্টিম',
  press: 'প্রেস',
  pressing: 'প্রেসিং',
  washing: 'ওয়াশিং',
  dryer: 'ড্রায়ার',
  dyeing: 'ডাইং',
  printing: 'প্রিন্টিং',
  finishing: 'ফিনিশিং',
  packing: 'প্যাকিং',
};

/** The Bangla way to write a machine name, or nothing when a word in it is not known. */
function banglaMachineName(name: string): string | undefined {
  const words = name.trim().split(/\s+/);
  const out = words.map((word) =>
    /^\d+$/.test(word) ? localizeDigits(word, 'bn') : MACHINE_WORDS[word.toLowerCase()],
  );
  return out.every(Boolean) ? out.join(' ') : undefined;
}

/** A person's name in the current language, for example "Farhan Kabir" or the Bangla spelling. */
export function personName(person: Person, language: Language): string {
  return pick(person.display_name, person.display_name_bn, language);
}

/** Only the first word of a person's name (for the greeting), in the current language. */
export function personFirstName(person: Person, language: Language): string {
  return personName(person, language).split(/\s+/)[0] ?? '';
}

/** A machine's name in the current language, for example "Sewing machine 02". */
export function machineName(machine: Machine, language: Language): string {
  return pick(machine.name, machine.name_bn?.trim() || banglaMachineName(machine.name), language);
}
