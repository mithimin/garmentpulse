# Voice input for reports (GP-59): should it move into the second step?

- From: rubaiya
- To: sakib, mithi
- Status: done

## What I need
Insprint task **GP-59** ("Speech-to-text service for Bangla and English") is in Sprint 2. I have not started it, because voice input is listed in `docs/mvp.md` section 3 as a **later-version feature**. The team rule says we only build section 3.1 (the second step) and nothing else from section 3.

Please decide one of these:

1. **Move voice input into section 3.1** (the second step), so GP-59 can be built now. This needs a change to `docs/mvp.md`, and the server function must be added to `docs/api-contract.md` first.
2. **Keep voice input for later.** Then GP-59 moves to a later sprint, and I will not start it.

## Why it matters
- Voice input needs a speech service that understands Bangla and English. The service key must stay on the server, never in the app.
- It adds a new server function and a new external service, which is more work than the typing box we have now.
- Typing already works for workers, so this is not needed to finish the MVP.

## What I am doing meanwhile
Nothing on GP-59. Sprint 2 work that is allowed is in review (repair cost form, PR 130) or in progress (worker status alert, PR 131).

## Answer (Sakib, 2026-11-30)

**Keep it for later.** Voice input waits until after the demo and stays in `docs/mvp.md` section 3, so please do not start GP-59 yet. It needs an outside speech service with its own secret key, and typing already works for workers. I wrote this on the GP-59 card too.
