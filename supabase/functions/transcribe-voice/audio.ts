// supabase/functions/transcribe-voice/audio.ts
//
// Small checks on a voice recording (GP-59, DRAFT, waiting for Sakib's review).
// They look at the first bytes of the audio to find its format, so the app does not
// need to say it. Only WebM (Opus) and WAV (16-bit PCM) are accepted, because the
// Google speech service does not read m4a directly.

export type AudioFormat = { kind: 'webm' } | { kind: 'wav'; sampleRateHertz: number };

/** The longest recording text the function accepts (about 700 KB of audio). */
export const MAX_AUDIO_BASE64_LENGTH = 1_000_000;

/** Turns the first bytes of base64 text into bytes. Returns null if it is not base64. */
function firstBytes(base64: string, count: number): Uint8Array | null {
  // Four base64 characters make three bytes, so read a little more than needed.
  const piece = base64.slice(0, Math.ceil(count / 3) * 4);
  try {
    const binary = atob(piece);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.slice(0, count);
  } catch {
    return null;
  }
}

/**
 * Finds the format from the file's first bytes.
 * WebM starts with the bytes 1A 45 DF A3. WAV starts with "RIFF" and has "WAVE" at byte 8.
 * Returns null for anything else (for example m4a), so the caller can refuse it.
 */
export function detectAudioFormat(audioBase64: string): AudioFormat | null {
  const head = firstBytes(audioBase64, 44);
  if (!head || head.length < 4) return null;

  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) {
    return { kind: 'webm' };
  }

  const text = (from: number, to: number) => String.fromCharCode(...head.slice(from, to));
  if (head.length >= 44 && text(0, 4) === 'RIFF' && text(8, 12) === 'WAVE') {
    // The sample rate is a 32-bit number at byte 24, stored little-endian (lowest byte first).
    const sampleRateHertz = head[24] | (head[25] << 8) | (head[26] << 16) | (head[27] << 24);
    const bitsPerSample = head[34] | (head[35] << 8);
    // Only 16-bit audio is accepted, because that is what the speech service reads from WAV.
    if (bitsPerSample !== 16 || sampleRateHertz <= 0) return null;
    return { kind: 'wav', sampleRateHertz };
  }

  return null;
}
