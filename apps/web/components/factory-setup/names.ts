// apps/web/components/factory-setup/names.ts
//
// Small helpers for the names of things on the Factory setup page.

/**
 * Nobody types a Bangla name any more. One saved earlier is kept while the English
 * name stays the same, so changing a floor or seat does not wipe it.
 */
export function keptNameBn(
  old: { name: string; name_bn?: string | null } | undefined,
  name: string,
) {
  return old && old.name === name.trim() ? (old.name_bn ?? null) : null;
}

export const floorLabel = (floor: { number: number; name: string | null }) =>
  floor.name ? `${floor.number} · ${floor.name}` : String(floor.number);
