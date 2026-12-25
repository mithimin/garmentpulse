// apps/mobile/src/components/introArtSvg.ts
//
// The drawings of the opening intro film, built as SVG text (the same way as the
// logo in `logoArtSvg.ts`). The film happens on ONE long factory floor made of three
// parts side by side (the sewing floor, the broken machine, the manager's desk).
// A camera glides along it (see `introTimeline.ts`). Things that move (warning,
// phone, message, technician, wrench, tick) are separate see-through drawings.
// Every drawing is 360 wide and 800 tall, so they all line up.
// The drawings contain no words, so they work in Bangla and in English.
// Owned by Rubaiya.

import { logoArtSvg } from './logoArtSvg';

/** One part of the factory floor is this wide and tall. */
export const PART_WIDTH = 360;
export const PART_HEIGHT = 800;

/** Soft colour blends used by more than one drawing. */
const DEFS = `<defs>
<linearGradient id="inWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6E7D6"/><stop offset="1" stop-color="#EFDCC6"/></linearGradient>
<linearGradient id="inFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9A98A"/><stop offset="1" stop-color="#B08D6E"/></linearGradient>
<linearGradient id="inSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#BFD6EC"/><stop offset="1" stop-color="#EAF2F8"/></linearGradient>
<linearGradient id="inWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C89B6D"/><stop offset="1" stop-color="#A77A50"/></linearGradient>
<linearGradient id="inSteel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7C848D"/><stop offset=".45" stop-color="#E6EAEE"/><stop offset="1" stop-color="#7C848D"/></linearGradient>
<radialGradient id="inLight" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#FFF4CF" stop-opacity=".75"/><stop offset="1" stop-color="#FFF4CF" stop-opacity="0"/></radialGradient>
</defs>`;

// The older drawing helpers use a floor at 286; `DOWN` moves them to the film's floor at 500.
const DOWN = 214;
const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PART_WIDTH} ${PART_HEIGHT}">${DEFS}<g transform="translate(0 ${DOWN})">${body}</g></svg>`;

/** The logo's sewing machine, placed inside another drawing. */
const LOGO_INSIDE = logoArtSvg()
  .replace(/^[\s\S]*?<svg[^>]*>/, '')
  .replace(/<\/svg>\s*$/, '');

const machine = (x: number, y: number, scale: number) =>
  `<g transform="translate(${x} ${y}) scale(${scale})">${LOGO_INSIDE}</g>`;

/** A wooden sewing table with steel legs. `y` is the top of the table. */
const table = (x: number, y: number, width: number, legs: number) =>
  `<path d="M${x + 12} ${y + 8}v${legs}M${x + width - 12} ${y + 8}v${legs}" stroke="#5F6872" stroke-width="7" stroke-linecap="round"/><path d="M${x + 12} ${y + legs * 0.65}H${x + width - 12}" stroke="#5F6872" stroke-width="4"/><rect x="${x}" y="${y}" width="${width}" height="11" rx="4" fill="url(#inWood)"/><rect x="${x + 3}" y="${y + 1.5}" width="${width - 6}" height="2" rx="1" fill="#FFFFFF" opacity=".3"/>`;

/** The wall with its windows, the pillar between parts, and the floor. */
const room = () => {
  const windows = [34, 136, 238]
    .map(
      (x) =>
        `<rect x="${x}" y="-20" width="88" height="158" rx="44" fill="#8B6A55"/><rect x="${x + 5}" y="-15" width="78" height="148" rx="39" fill="url(#inSky)"/><path d="M${x + 44} -15v148M${x + 5} 62h78" stroke="#8B6A55" stroke-width="3"/>`,
    )
    .join('');
  return `<rect y="${-DOWN}" width="360" height="${PART_HEIGHT}" fill="url(#inWall)"/>${windows}<rect x="-9" y="${-DOWN}" width="18" height="500" fill="#D9BFA2"/><rect x="351" y="${-DOWN}" width="18" height="500" fill="#D9BFA2"/><rect y="286" width="360" height="300" fill="url(#inFloor)"/><path d="M0 286H360M0 362H360M0 468H360" stroke="#8B6A55" stroke-width="2" opacity=".45"/>`;
};

/** A hanging factory lamp with its soft light. */
const lamp = (x: number) =>
  `<path d="M${x} ${-DOWN}v${DOWN - 82}" stroke="#5B3C2E" stroke-width="2"/><path d="M${x - 46} 22L${x - 13} -68h26l33 90z" fill="url(#inLight)"/><path d="M${x - 17} -68q17-28 34 0z" fill="#5B3C2E"/><ellipse cx="${x}" cy="-68" rx="11" ry="3" fill="#FFF0BC"/>`;

type Look = { skin: string; hair: string; top: string; shade: string; cap?: string };

const WORKER: Look = { skin: '#C98F68', hair: '#2B1B14', top: '#7F9FC2', shade: '#5F7FA4' };
const TECH: Look = {
  skin: '#B97D55',
  hair: '#1F1410',
  top: '#5B3C2E',
  shade: '#432C20',
  cap: '#2F4F73',
};

/**
 * A person from the waist up, facing us. (x, y) is the middle of the neck.
 * `worried` raises the eyebrows and turns the mouth down.
 */
const person = (x: number, y: number, look: Look, worried = false) => {
  const head = look.cap
    ? `<path d="M-25-30q0-27 25-27t25 27z" fill="${look.cap}"/><path d="M-27-32q27-9 54 0l-2 5q-25-7-50 0z" fill="#22395A"/>`
    : `<circle cx="21" cy="-44" r="13" fill="${look.hair}"/><path d="M-25-24q-3-34 25-34t25 34q-7-20-25-21t-25 21z" fill="${look.hair}"/>`;
  const brows = worried ? 'M-15-33l10-4M15-33l-10-4' : 'M-15-35q5-3 10 0M5-35q5-3 10 0';
  const mouth = worried ? 'M-7-10q7-6 14 0' : 'M-8-13q8 7 16 0';
  return `<g transform="translate(${x} ${y})"><path d="M-48 96q0-78 30-88q18 9 36 0q30 10 30 88z" fill="${look.top}"/><path d="M-30 96q-2-48 5-70M30 96q2-48-5-70" stroke="${look.shade}" stroke-width="3" fill="none"/><path d="M-9-8h18v18q-9 8-18 0z" fill="${look.skin}"/><ellipse cx="0" cy="-26" rx="23" ry="27" fill="${look.skin}"/><circle cx="-23" cy="-24" r="4.5" fill="${look.skin}"/><circle cx="23" cy="-24" r="4.5" fill="${look.skin}"/>${head}<circle cx="-9" cy="-27" r="2.6" fill="#2B1B14"/><circle cx="9" cy="-27" r="2.6" fill="#2B1B14"/><path d="${brows}" stroke="${look.hair}" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M0-24l-2 8h4" stroke="#8C5A3C" stroke-width="1.4" fill="none"/><path d="${mouth}" stroke="#7A3F30" stroke-width="2.2" stroke-linecap="round" fill="none"/></g>`;
};

/** One leg with a shoe, from the hip down. Two of them make a walk. */
const leg = (x: number, hip: number, colour: string) =>
  `<path d="M${x} ${hip}v62" stroke="${colour}" stroke-width="19" stroke-linecap="round"/><ellipse cx="${x + 4}" cy="${hip + 69}" rx="15" ry="7" fill="#2F2420"/>`;

/** The worker stands here; the technician stops on the other side of the machine. */
const WORKER_X = 52;
export const TECH_X = 312;
/** Where the technician's legs turn (in drawing units, for the walking swing). */
export const HIP = { x: TECH_X, y: 268 + DOWN };
/** Where the technician's arm turns while using the wrench. */
export const SHOULDER = { x: TECH_X - 20, y: 222 + DOWN };

/** The three still parts of the factory floor, from left to right. */
export const INTRO_PARTS: readonly string[] = [
  svg(
    `${room()}${lamp(92)}${lamp(268)}` +
      `${table(24, 222, 100, 58)}${machine(40, 172, 0.55)}${table(236, 222, 100, 58)}${machine(252, 172, 0.55)}` +
      `<ellipse cx="180" cy="362" rx="140" ry="9" fill="#5B3C2E" opacity=".18"/>${table(62, 308, 236, 52)}${machine(86, 169, 1.5)}`,
  ),
  svg(
    `${room()}${lamp(180)}` +
      `<ellipse cx="180" cy="342" rx="150" ry="9" fill="#5B3C2E" opacity=".18"/>` +
      `${leg(WORKER_X - 14, 262, '#3F4E63')}${leg(WORKER_X + 14, 262, '#3F4E63')}${person(WORKER_X, 170, WORKER, true)}` +
      `${table(84, 270, 192, 66)}${machine(75, 120, 1.6)}`,
  ),
  svg(
    `${room()}${lamp(200)}` +
      `<ellipse cx="190" cy="360" rx="130" ry="9" fill="#5B3C2E" opacity=".18"/>` +
      `${person(190, 190, { skin: '#D6A079', hair: '#2B1B14', top: '#F1E4D6', shade: '#C9B096' })}` +
      `${table(92, 282, 196, 72)}<rect x="144" y="222" width="92" height="56" rx="6" fill="#2F2420"/><rect x="149" y="227" width="82" height="46" rx="3" fill="#FFFBEF"/><rect x="155" y="234" width="46" height="6" rx="3" fill="#D9C6B6"/><rect x="155" y="247" width="68" height="6" rx="3" fill="#D9C6B6"/><rect x="155" y="260" width="68" height="6" rx="3" fill="#D9C6B6"/>`,
  ),
];

/** The see-through drawings that move. */
export const INTRO_ACTORS = {
  /** The warning above the broken machine. */
  warning: svg(
    `<circle cx="180" cy="66" r="40" fill="#E8A33D" opacity=".3"/><path d="M180 38l29 50h-58z" fill="#F6C85F" stroke="#6E4E0E" stroke-width="3" stroke-linejoin="round"/><path d="M180 54v16" stroke="#6E4E0E" stroke-width="5" stroke-linecap="round"/><circle cx="180" cy="79" r="3" fill="#6E4E0E"/>`,
  ),
  /** The snapped thread hanging loose; it goes away once the machine is fixed. */
  thread: svg(
    `<path d="M116 236q-14 16 4 24t-8 16" stroke="#4A78A8" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,
  ),
  /** The worker smiling again, laid over the worried one. */
  happy: svg(person(WORKER_X, 170, WORKER)),
  /** The phone the worker lifts, with the report button. */
  phone: svg(
    `<rect x="54" y="182" width="50" height="88" rx="10" fill="#2F2420"/><rect x="58" y="189" width="42" height="72" rx="5" fill="#FFFBEF"/>${machine(62, 195, 0.27)}<rect x="64" y="228" width="30" height="5" rx="2.5" fill="#D9C6B6"/><rect x="64" y="240" width="30" height="14" rx="7" fill="#5B3C2E"/><path d="M71 247h16m-5-4l5 4-5 4" stroke="#FFFFFF" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M36 270q10-28 26-28v18q-10 2-12 14z" fill="${WORKER.skin}"/><circle cx="58" cy="246" r="8" fill="${WORKER.skin}"/>`,
  ),
  /** The message that flies to the manager (drawn where it starts). */
  message: svg(
    `<rect x="58" y="118" width="48" height="33" rx="6" fill="#5B3C2E" stroke="#F1E4D6" stroke-width="2"/><path d="M61 123l21 16 21-16" stroke="#F1E4D6" stroke-width="3" fill="none"/>`,
  ),
  /** The manager's screen lighting up with the new report. */
  alert: svg(
    `<rect x="149" y="227" width="82" height="46" rx="3" fill="#F6E3B4"/>${machine(152, 230, 0.34)}<circle cx="214" cy="250" r="12" fill="#5B3C2E"/><path d="M214 243v8" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/><circle cx="214" cy="256" r="1.8" fill="#FFFFFF"/>`,
  ),
  legBack: svg(leg(TECH_X - 13, 268, '#3A2A22')),
  legFront: svg(leg(TECH_X + 13, 268, '#2F4F73')),
  technician: svg(
    `${person(TECH_X, 176, TECH)}<path d="M${TECH_X + 36} 228v34" stroke="${TECH.top}" stroke-width="17" stroke-linecap="round"/><rect x="${TECH_X + 20}" y="268" width="42" height="28" rx="5" fill="#2F4F73"/><path d="M${TECH_X + 31} 268v-7h20v7" stroke="#2F2420" stroke-width="4" fill="none"/><path d="M${TECH_X + 20} 278h42" stroke="#96B3D0" stroke-width="2.5"/>`,
  ),
  /** The arm and wrench, shown once the technician has arrived. */
  wrench: svg(
    `<path d="M${TECH_X - 20} 222L${TECH_X - 58} 206" stroke="${TECH.top}" stroke-width="18" stroke-linecap="round"/><g transform="translate(${TECH_X - 58} 206) rotate(24)"><rect x="-46" y="-5" width="46" height="10" rx="5" fill="url(#inSteel)" stroke="#4B535C"/><path d="M-44-7a13 13 0 1 0 0 14l-11-3v-8z" fill="url(#inSteel)" stroke="#4B535C"/></g><circle cx="${TECH_X - 57}" cy="207" r="9" fill="${TECH.skin}"/>`,
  ),
  tick: svg(
    `<circle cx="180" cy="66" r="40" fill="#DDE8C8"/><circle cx="180" cy="66" r="30" fill="#5E7F2E"/><path d="M165 67l11 11 21-23" stroke="#FFFFFF" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
} as const;
