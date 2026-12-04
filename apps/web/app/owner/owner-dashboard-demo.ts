// apps/web/app/owner/owner-dashboard-demo.ts
//
// Demo costs for the owner's Dashboard, copied from the design picture (November 2026).
// They are used ONLY when the website runs with the fake data (no real backend).
// The real backend has no receipt numbers and no "Outside / In stock" source yet, so
// in real mode the dashboard uses the real costs and shows a dash for those fields.
// Owned by Mithi.

export type CostSource = 'outside' | 'stock';
export type CostKind = 'part' | 'material' | 'instrument';

export type DemoCost = {
  id: string;
  date: string; // YYYY-MM-DD
  machine: string;
  part: string;
  kind: CostKind;
  source: CostSource;
  receipt: string;
  amount: number; // taka
};

export const DEMO_COSTS: DemoCost[] = [
  {
    id: 'd-1',
    date: '2026-11-04',
    machine: 'Cutting machine 03',
    part: 'Motor belt',
    kind: 'part',
    source: 'outside',
    receipt: 'GP-0003',
    amount: 450,
  },
  {
    id: 'd-2',
    date: '2026-11-06',
    machine: 'Sewing machine 12',
    part: 'Needle bar set',
    kind: 'part',
    source: 'outside',
    receipt: 'GP-0005',
    amount: 1200,
  },
  {
    id: 'd-3',
    date: '2026-11-09',
    machine: 'Sewing machine 12',
    part: 'Machine oil (1 L)',
    kind: 'material',
    source: 'stock',
    receipt: 'GP-0006',
    amount: 380,
  },
  {
    id: 'd-4',
    date: '2026-11-11',
    machine: 'Overlock machine 05',
    part: 'Looper',
    kind: 'part',
    source: 'stock',
    receipt: 'GP-0008',
    amount: 650,
  },
  {
    id: 'd-5',
    date: '2026-11-14',
    machine: 'Cutting machine 03',
    part: 'Cutting blade',
    kind: 'part',
    source: 'outside',
    receipt: 'GP-0009',
    amount: 1850,
  },
  {
    id: 'd-6',
    date: '2026-11-16',
    machine: 'Iron press 02',
    part: 'Heating element',
    kind: 'part',
    source: 'outside',
    receipt: 'GP-0011',
    amount: 2400,
  },
  {
    id: 'd-7',
    date: '2026-11-18',
    machine: 'Overlock machine 05',
    part: 'Special wrench (hired for the day)',
    kind: 'instrument',
    source: 'outside',
    receipt: 'GP-0012',
    amount: 700,
  },
];
