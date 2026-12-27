// packages/shared/src/floorGrid.test.ts
//
// Checks the size of the phone's small floor map.

import { describe, expect, it } from 'vitest';
import { floorGrid } from './floorGrid';

describe('floorGrid', () => {
  it('is as big as the floor, not as big as the broken seat', () => {
    const seats = ['A1', 'A10', 'B5', 'C8', 'D10'];
    const grid = floorGrid(seats, 'C8');
    expect([grid.rows, grid.places]).toEqual([4, 10]);
    expect(grid.taken.has('A10')).toBe(true);
    expect(grid.taken.has('A2')).toBe(false);
  });
  it('draws a plain block when the seats are not known', () => {
    const grid = floorGrid([], 'C8');
    expect([grid.rows, grid.places]).toEqual([3, 8]);
    expect(grid.taken.size).toBe(24);
  });
  it('always has the seat of the job on it', () => {
    expect(floorGrid(['A1'], 'B3').taken.has('B3')).toBe(true);
  });
});
