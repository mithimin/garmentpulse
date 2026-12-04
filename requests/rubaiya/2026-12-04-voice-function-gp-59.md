# Voice input for reports (GP-59): draft of the server function

- From: rubaiya
- To: sakib, mithi
- Status: open (waiting for Sakib's review)

## What I need

Sakib and Mithi agreed on 2026-12-04 to start voice input now (`docs/mvp.md` section 3.1, PR #148, merged). Before any speech code is written, the new server function needs to be in `docs/api-contract.md`, and Sakib needs to review it.

I drafted the function below. I did **not** change `docs/api-contract.md` yet, because `npm run check` fails when a contract function has no matching migration and no matching error code in `packages/shared`. The rule is that nothing goes to GitHub until the check passes. The draft goes into the contract in the same pull request as the code, or in a pull request of its own once Sakib agrees.

Please decide:

1. Is a server function (an **Edge Function**, a small server program that runs outside the database) the right way to call the speech service? I think yes, because the service's secret key must stay on the server.
2. Which speech service should we use? It must understand Bangla and English. This is **not chosen yet**. Mithi and Sakib, please pick one, or tell me which two to compare.

## The draft (to copy into `docs/api-contract.md` as section 4.10, once agreed)

### 4.10 Voice input for reports (GP-59, proposed)

**Status: proposed (2026-12-04).** Not built yet. Sakib must review and confirm this section before any speech code is written.

This is **not** a database function (`rpc`). The speech service needs a secret key, and the key must stay on the server, never in an app. So the call goes to a server function named `transcribe_voice`. The server function checks the login and the role itself, before it calls the speech service.

#### `transcribe_voice(audio_base64, language)` — Mobile (worker)

- **Inputs:**
  - `audio_base64` (text): the recording, encoded as text. 1 to 1,000,000 characters (about 700 KB of audio). Accepted formats: `m4a`, `wav` and `webm`.
  - `language` (text): `bn` (Bangla) or `en` (English). The app passes the language the worker chose on the screen.
- **Returns:** `{ text: string, language: 'bn' | 'en' }`. `text` is the words the service heard. It is **only a suggestion**: the worker reads it and can change it before sending the report. The app must not send it on its own.
- **Rules:**
  - Only the worker may use it. Nothing is stored: the audio is not saved after the text comes back, and nothing is written to any table.
  - Report text is never logged on the server.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (not a worker), `INVALID_INPUT` (empty, too long, wrong format, or language not `bn` or `en`), `TRANSCRIPTION_FAILED` (the speech service failed or did not answer in time; the worker types the report instead)

**Who calls it (proposed):** worker (mobile) only.

**Error code (proposed):** `TRANSCRIPTION_FAILED`: the voice service failed or did not answer. The worker types the report instead.

## Why it matters

- Voice input is an extra way to report. Typing still works.
- It adds a new outside service with its own secret key, which costs money and needs setup.
