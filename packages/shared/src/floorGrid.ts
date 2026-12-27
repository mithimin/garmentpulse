// packages/shared/src/floorGrid.ts
//
// Works out how big the phone's small floor map must be, so it matches the manager's
// map: as many rows (A, B, C ...) and places (1, 2, 3 ...) as the seats on that floor
// really use. `seats` comes from list_floor_seats (docs/api-contract.md 4.2).

export type FloorGrid = {
  rows: number;
  places: number;
  /** The seats that have a machine, such as "A3". */
  taken: Set<string>;
};

const SEAT = /^([A-Z])(\d{1,2})$/;

/**
 * `own` is the seat of the machine being looked for; it is always on the map.
 * With no seats (not downloaded yet, or no internet) the map is a plain block that
 * is at least 3 rows of 5 places, with every place drawn.
 */
export function floorGrid(seats: readonly string[], own: string): FloorGrid {
  const known = seats.length > 0;
  let rows = known ? 1 : 3;
  let places = known ? 1 : 5;
  const taken = new Set<string>();
  for (const seat of [...seats, own]) {
    const match = SEAT.exec(seat);
    if (!match) continue;
    rows = Math.max(rows, match[1]!.charCodeAt(0) - 64);
    places = Math.max(places, Number(match[2]));
    taken.add(seat);
  }
  if (!known) {
    for (let row = 0; row < rows; row++) {
      for (let place = 1; place <= places; place++) {
        taken.add(`${String.fromCharCode(65 + row)}${place}`);
      }
    }
  }
  return { rows, places, taken };
}
