// apps/mobile/src/components/introTimeline.ts
//
// The "script" of the intro film: where the camera and every moving thing are at
// each moment. Times are in seconds. It is plain numbers with no screen code, so it
// can be read (and changed) like a shot list.
// Owned by Rubaiya.

/** How long the film is, in seconds. */
export const FILM_SECONDS = 21;

/** [time, value] pairs. Between two pairs the value glides softly. */
type Keys = readonly (readonly [number, number])[];

/** The moments we calculate: ten per second. */
export const TIMES: number[] = Array.from({ length: FILM_SECONDS * 10 + 1 }, (_, i) => i / 10);

/** The value of a track at one moment, easing in and out between its keys. */
function valueAt(keys: Keys, time: number): number {
  let [fromTime, from] = keys[0]!;
  if (time <= fromTime) return from;
  for (const [toTime, to] of keys) {
    if (time <= toTime && toTime > fromTime) {
      const p = (time - fromTime) / (toTime - fromTime);
      return from + (to - from) * p * p * (3 - 2 * p);
    }
    fromTime = toTime;
    from = to;
  }
  return from;
}

const track = (keys: Keys) => TIMES.map((time) => valueAt(keys, time));

/** Swings between -size and +size between two times, and rests at 0 otherwise. */
const swing = (start: number, end: number, beat: number, size: number) =>
  TIMES.map((time) =>
    time < start || time > end ? 0 : Math.sin(((time - start) / beat) * Math.PI) * size,
  );

/** The camera: which point of the long floor is in the middle, and how close we are. */
export const CAMERA_X = track([
  [0, 180],
  [3.5, 180],
  [6, 540],
  [10.6, 540],
  [12.8, 900],
  [14, 900],
  [16.8, 540],
]);
export const CAMERA_ZOOM = track([
  [0, 1.14],
  [3.5, 1],
  [6, 1],
  [10, 1.1],
  [12.8, 1.02],
  [16.8, 1.02],
  [19, 1.1],
  [21, 1],
]);

export const WARNING = track([
  [6, 0],
  [6.4, 1],
  [7, 0.45],
  [7.6, 1],
  [8.2, 0.45],
  [8.8, 1],
  [17.6, 1],
  [18, 0],
]);
export const PHONE = track([
  [8.4, 0],
  [9.3, 1],
  [12, 1],
  [12.8, 0],
]);
/** The message: seen or not, then how far it has flown (0 to 1). */
export const MESSAGE = track([
  [10.3, 0],
  [10.7, 1],
  [12.6, 1],
  [13, 0],
]);
export const MESSAGE_WAY = track([
  [10.6, 0],
  [12.8, 1],
]);
export const ALERT = track([
  [12.8, 0],
  [13.2, 1],
]);

/** How far right of the machine the technician still is, in drawing units. */
export const TECH_AWAY = track([
  [13.4, 400],
  [17, 0],
]);
export const TECH_SEEN = track([
  [13.2, 0],
  [13.6, 1],
]);
/** Legs swing in degrees, and the body bobs a little, while walking. */
export const LEG_SWING = swing(13.4, 17, 0.36, 24);
export const WALK_BOB = swing(13.4, 17, 0.36, 4).map((value) => -Math.abs(value));
export const WRENCH_SEEN = track([
  [17, 0],
  [17.3, 1],
]);
export const WRENCH_TURN = swing(17.3, 19.4, 0.35, 9);
/** 1 once the machine works again. */
export const DONE = track([
  [18.2, 0],
  [18.6, 1],
]);
export const BROKEN = DONE.map((value) => 1 - value);
export const TICK = track([
  [18.2, 0],
  [18.7, 1],
]);

/** The four lines of words, each shown during its part of the film. */
export const CAPTIONS = [
  {
    id: 'welcome',
    seen: track([
      [0.3, 0],
      [1, 1],
      [4, 1],
      [4.6, 0],
    ]),
  },
  {
    id: 'broken',
    seen: track([
      [5.4, 0],
      [6, 1],
      [8.6, 1],
      [9.1, 0],
    ]),
  },
  {
    id: 'report',
    seen: track([
      [9.2, 0],
      [9.8, 1],
      [14, 1],
      [14.5, 0],
    ]),
  },
  {
    id: 'fixed',
    seen: track([
      [14.6, 0],
      [15.2, 1],
    ]),
  },
] as const;
