// packages/shared/src/layoutDesign.ts
//
// How the website asks the "design a layout" server for a PROPOSAL
// (docs/api-contract.md section 4.13). The server saves nothing: the website shows
// the proposal, and only after the manager agrees does it call apply_layout.

import { ApiError } from './api';
import { getApiErrorCode } from './errors';
import type { FunctionsClient } from './assistant';

/** A layout the AI proposes, and that apply_layout (section 4.12) can save. */
export type LayoutProposal = {
  floors: { number: number; name?: string | null }[];
  machine_types: { name: string; name_bn?: string | null }[];
  machines: {
    name: string;
    name_bn?: string | null;
    type: string; // the machine type NAME
    floor: number;
    code?: string | null;
    seat?: string | null;
  }[];
};

/** What `apply_layout` answers: how much was added. */
export type LayoutApplied = {
  floors_added: number;
  machine_types_added: number;
  machines_added: number;
};

/** The short form the manager fills. */
export type LayoutForm = {
  floor_count: number; // 1 to 20: floors 1, 2, 3 ...
  rows_per_floor: number; // 1 to 26: rows A, B, C ...
  seats_per_row: number; // 1 to 30
  machine_types: { name: string; name_bn?: string | null; count: number }[]; // 1 to 20 types
  description?: string; // up to 500 characters
};

/** The longest description the server accepts. */
export const MAX_LAYOUT_DESCRIPTION_LENGTH = 500;

/** Asks for a layout proposal. Throws `ApiError` when it cannot. */
export async function designLayout(
  client: FunctionsClient,
  form: LayoutForm,
): Promise<LayoutProposal> {
  const { data, error } = await client.functions.invoke('design_layout', {
    body: { ...form, description: form.description ?? '' },
  });
  if (error) {
    const response = (error as { context?: { json?: () => Promise<unknown> } }).context;
    const body = (await response?.json?.().catch(() => null)) as { error?: string } | null;
    const code = getApiErrorCode({ message: body?.error });
    throw new ApiError(code === 'UNKNOWN' ? 'ASSISTANT_UNAVAILABLE' : code);
  }
  const layout = (data as { layout?: unknown } | null)?.layout;
  if (typeof layout !== 'object' || layout === null) throw new ApiError('ASSISTANT_UNAVAILABLE');
  return layout as LayoutProposal;
}
