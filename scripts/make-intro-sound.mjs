// scripts/make-intro-sound.mjs
//
// Makes the sound effects of the phone app's intro film, as one sound file that is
// exactly as long as the film: apps/mobile/assets/sounds/intro.wav. The sounds are
// calculated here from simple waves, so we do not need anyone else's recordings.
// The times match apps/mobile/src/components/introTimeline.ts: if a moment moves
// there, move it here too and run:  node scripts/make-intro-sound.mjs

import { Buffer } from 'node:buffer';
import { writeFileSync } from 'node:fs';

const RATE = 22050;
const SECONDS = 21;
const samples = new Float32Array(RATE * SECONDS);

// A repeatable "random" hiss, so the file is the same every time it is made.
let seed = 7;
const noise = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed / 2147483647) * 2 - 1;
};

/** Adds a sound that starts at `at` and lasts `length` seconds. */
function add(at, length, wave) {
  const first = Math.round(at * RATE);
  const count = Math.round(length * RATE);
  for (let i = 0; i < count && first + i < samples.length; i++) {
    const t = i / RATE;
    // a very short fade in and out, so nothing clicks by accident
    const edge = Math.min(1, t / 0.004, (length - t) / 0.01);
    samples[first + i] += wave(t, t / length) * edge;
  }
}

const sine = (hz, t) => Math.sin(2 * Math.PI * hz * t);

/** A note like a small bell. */
const bell = (at, hz, loud = 0.3, length = 0.6) =>
  add(at, length, (t) => (sine(hz, t) + 0.3 * sine(hz * 2.01, t)) * Math.exp(-t * 7) * loud);

/** A short dry knock: a footstep or a tool. */
const knock = (at, hz, loud) =>
  add(at, 0.09, (t) => (sine(hz, t) + noise() * 0.6) * Math.exp(-t * 55) * loud);

/** A sewing machine running: quick soft ticks over a low hum. */
function sewing(from, to, loud) {
  for (let t = from; t < to; t += 0.085) knock(t, 210, loud);
  add(from, to - from, (t) => sine(95, t) * loud * 0.35);
}

// 1. the sewing floor at work
sewing(0.2, 5.9, 0.12);
// 2. the thread snaps, then the warning beeps
add(5.95, 0.16, (t) => noise() * Math.exp(-t * 30) * 0.8);
add(6.0, 0.4, (t) => sine(900 - 1500 * t, t) * Math.exp(-t * 8) * 0.4);
for (const at of [6.5, 7.6, 8.7]) {
  add(at, 0.16, (t) => sine(880, t) * 0.25);
  add(at + 0.2, 0.16, (t) => sine(660, t) * 0.25);
}
// 3. the phone appears (pop), the button is pressed, the message flies (whoosh)
add(9.2, 0.18, (t) => sine(300 + 2600 * t, t) * Math.exp(-t * 14) * 0.45);
knock(10.3, 700, 0.35);
let smooth = 0;
add(10.6, 2.2, (t, p) => {
  smooth += (noise() - smooth) * (0.04 + 0.3 * Math.sin(Math.PI * p));
  return (
    smooth * Math.sin(Math.PI * p) * 0.9 + sine(300 + 250 * t, t) * Math.sin(Math.PI * p) * 0.07
  );
});
bell(12.9, 988, 0.35);
bell(13.05, 1319, 0.35);
// 4. the technician walks over
for (let i = 0, t = 13.5; t < 17; i++, t += 0.36) knock(t, i % 2 ? 130 : 160, 0.45);
// 5. the wrench clicks, then a happy tune and the machine runs again
for (let t = 17.3; t < 18.2; t += 0.12) knock(t, 1500, 0.28);
[523, 659, 784, 1047].forEach((hz, i) => bell(18.25 + i * 0.14, hz, 0.3, i === 3 ? 1.2 : 0.5));
sewing(19.4, 20.8, 0.09);

// Write it as a plain WAV file (one channel, 16 bits).
const data = Buffer.alloc(samples.length * 2);
samples.forEach((value, i) =>
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, value)) * 32767), i * 2),
);
const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + data.length, 4);
header.write('WAVEfmt ', 8);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(1, 22);
header.writeUInt32LE(RATE, 24);
header.writeUInt32LE(RATE * 2, 28);
header.writeUInt16LE(2, 32);
header.writeUInt16LE(16, 34);
header.write('data', 36);
header.writeUInt32LE(data.length, 40);

const out = new URL('../apps/mobile/assets/sounds/intro.wav', import.meta.url);
writeFileSync(out, Buffer.concat([header, data]));
console.log(`intro.wav written (${Math.round((data.length + 44) / 1024)} KB)`);
