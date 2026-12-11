# Postman collection of the backend calls

**Postman** is a free program that lets you send a web request by pressing a button and see the answer. This folder lets you try **every backend call** of GarmentPulse by hand, without the apps.

Think of the backend as a restaurant kitchen and the contract (`docs/api-contract.md`) as its menu. Each request in this collection orders one dish.

## Files

| File | What it is |
|---|---|
| `garmentpulse.postman_collection.json` | All the requests (54 backend functions, the login and sign-up calls, and the chatbot). **Made by a script. Do not edit by hand.** |
| `garmentpulse.postman_environment.json` | The empty form for your own settings (project address, public key, email, password). It holds **no secrets**. |

## Set it up (once)

1. Install Postman. In Postman choose **Import** and pick both files.
2. Choose the environment **GarmentPulse** (top right).
3. Fill in two values in the environment:
   - `url`: the project address (the `NEXT_PUBLIC_SUPABASE_URL` line of `apps/web/.env.local`).
   - `publishable_key`: the **public** key (the `NEXT_PUBLIC_SUPABASE_ANON_KEY` line).
4. **Never** type the secret key here, and never save a real password into a file you share. If you export the environment, wipe `password` and `access_token` first.

## Use it

1. Fill in `email` and `password` of the person you want to be (for example a test account).
2. Run **0 Log in and sign up > Log in**. It saves the login in `access_token`. Every other request uses it.
3. Run any request. A good first one is `get_my_profile`.
4. To become somebody else, change `email` and `password` and run **Log in** again.

Some requests save a value for the next one. For example `create_report` saves `report_id`, so `get_report` works right after. You can also type an id into the environment yourself.

## Reading an answer

- **It worked:** status `200` and the data.
- **It failed:** status `400` or more, and a short CAPITAL code in `message`, such as `NOT_ALLOWED` or `TECHNICIAN_BUSY`. The codes are listed in section 6 of `docs/api-contract.md`.
- `Empty JWT is sent in Authorization header` means you have not run **Log in** yet.

## Keeping it up to date

The collection is made from `docs/api-contract.md`. After the contract changes, run:

```bash
node scripts/make-postman.mjs
```

`npm run check` fails with "out of date" if you forget, so the collection can never miss a function.

## Careful

These calls change **real data** on the project you point `url` at. Use the test accounts and expect that reports, codes and machines are created.
