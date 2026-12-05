// supabase/functions/transcribe-voice/index.ts
//
// The server function `transcribe_voice` (GP-59, DRAFT, waiting for Sakib's review).
// The worker's app sends a short voice recording. This function checks who is calling,
// sends the audio to the Google speech service, and returns the words it heard.
// The text is only a suggestion: the app shows it and the worker can change it.
//
// Nothing is saved. The audio and the text are never written to a table and never logged.
// The Google key is read from a Supabase secret (SPEECH_API_KEY). It never goes in an app.
//
// The contract (docs/api-contract.md section 4.10) is NOT updated by this draft yet.

import { createClient } from 'npm:@supabase/supabase-js@2';
import { MAX_AUDIO_BASE64_LENGTH, detectAudioFormat } from './audio.ts';

const SPEECH_URL = 'https://speech.googleapis.com/v1/speech:recognize';

/** The language codes the Google service expects for each app language. */
const GOOGLE_LANGUAGE: Record<string, string> = { bn: 'bn-BD', en: 'en-US' };

function reply(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function fail(status: number, code: string): Response {
  return reply(status, { error: code });
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method !== 'POST') return fail(405, 'INVALID_INPUT');

  // 1. The caller must be logged in. Their login token is passed on to the database.
  const authorization = request.headers.get('Authorization') ?? '';
  if (!authorization.startsWith('Bearer ')) return fail(401, 'NOT_AUTHENTICATED');

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { global: { headers: { Authorization: authorization } } },
  );

  // 2. Only a worker may use it. The database says who the caller is and what role they have.
  const { data: profile, error: profileError } = await supabase.rpc('get_my_profile');
  if (profileError || !profile) return fail(401, 'NOT_AUTHENTICATED');
  if ((profile as { role?: string }).role !== 'worker') return fail(403, 'NOT_ALLOWED');

  // 3. Check the input.
  let body: { audio_base64?: unknown; language?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail(400, 'INVALID_INPUT');
  }
  const audio = body.audio_base64;
  const language = body.language;
  if (typeof audio !== 'string' || audio.length === 0 || audio.length > MAX_AUDIO_BASE64_LENGTH) {
    return fail(400, 'INVALID_INPUT');
  }
  if (typeof language !== 'string' || !(language in GOOGLE_LANGUAGE)) {
    return fail(400, 'INVALID_INPUT');
  }
  const format = detectAudioFormat(audio);
  if (!format) return fail(400, 'INVALID_INPUT');

  // 4. Ask the speech service. Its key is a Supabase secret, set by the team.
  const apiKey = Deno.env.get('SPEECH_API_KEY');
  if (!apiKey) return fail(500, 'TRANSCRIPTION_FAILED');

  const config =
    format.kind === 'webm'
      ? { encoding: 'WEBM_OPUS', languageCode: GOOGLE_LANGUAGE[language] }
      : {
          encoding: 'LINEAR16',
          sampleRateHertz: format.sampleRateHertz,
          languageCode: GOOGLE_LANGUAGE[language],
        };

  let result: { results?: { alternatives?: { transcript?: string }[] }[] };
  try {
    const response = await fetch(SPEECH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({ config, audio: { content: audio } }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) return fail(502, 'TRANSCRIPTION_FAILED');
    result = await response.json();
  } catch {
    return fail(502, 'TRANSCRIPTION_FAILED');
  }

  // 5. Join the parts of the answer into one text. Nothing is logged.
  const text = (result.results ?? [])
    .map((part) => part.alternatives?.[0]?.transcript ?? '')
    .join(' ')
    .trim();

  return reply(200, { text, language });
});
