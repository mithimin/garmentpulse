// apps/web/data/designLayoutApi.ts
//
// The ONE place the "Design with AI" box asks for a layout PROPOSAL
// (docs/api-contract.md 4.13). With the real backend connected it asks the
// design_layout server. Without it, it builds a simple pretend proposal, so the
// screen can be tried. Neither one saves anything: saving is apply_layout.

import { designLayout } from '@garmentpulse/shared';
import type { LayoutForm, LayoutProposal } from '@garmentpulse/shared';
import { supabase } from '../lib/backend';

/** A plain grid: types in order, filling floors, rows and seats one after another. */
export function pretendProposal(form: LayoutForm): LayoutProposal {
  const machines: LayoutProposal['machines'] = [];
  let index = 0;
  for (const type of form.machine_types) {
    const prefix =
      type.name
        .replace(/[^A-Za-z]/g, '')
        .slice(0, 2)
        .toUpperCase() || 'M';
    for (let n = 1; n <= type.count; n++) {
      const floor = Math.floor(index / (form.rows_per_floor * form.seats_per_row)) + 1;
      const inFloor = index % (form.rows_per_floor * form.seats_per_row);
      const row = String.fromCharCode(65 + Math.floor(inFloor / form.seats_per_row));
      const place = (inFloor % form.seats_per_row) + 1;
      machines.push({
        name: `${type.name} ${String(n).padStart(2, '0')}`,
        name_bn: null,
        type: type.name,
        floor,
        code: `${prefix}-${String(n).padStart(2, '0')}`,
        seat: `${row}${place}`,
      });
      index++;
    }
  }
  return {
    floors: Array.from({ length: form.floor_count }, (_, i) => ({ number: i + 1, name: null })),
    machine_types: form.machine_types.map((t) => ({ name: t.name, name_bn: t.name_bn ?? null })),
    machines,
  };
}

export async function proposeLayout(form: LayoutForm): Promise<LayoutProposal> {
  return supabase ? designLayout(supabase, form) : pretendProposal(form);
}
