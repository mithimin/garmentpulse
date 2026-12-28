# GarmentPulse API Contract

**Status:** v1 confirmed by Sakib and **built**. The first 12 functions below exist in the backend (`supabase/migrations/`) and passed the rules check (`supabase/tests/api_rules_check.sql`). **Section 4.7 (sign-up with invite codes) is also BUILT and proven on the real project (decided and built on 2026-10-19; 12 real sign-up checks passed).** Rubaiya and Mithi still review it (plan step ★2).
**Owner:** Sakib (backend). Changes need Sakib's review.
**Expenses and owner approval (sections 3, 4.8, 6 and 7): BUILT and tested on the real project (2026-11-26).** On 2026-11-30 the limit became **one limit for each part type** (needles, motor belt, ...), changed as often as the owner wants, with full history. Photos are no longer needed, and the job's details are saved with each cost. The combined database file is `20261202100000_expense_part_limits_without_photos.sql`, run on the real project and proven (299 database checks and 38 real client checks passed). See section 4.8 below. The database, the ready-made calls and the fake data are in place; the phone and website screens are being built.
**Last updated:** 2026-11-26
**Source of truth for product rules:** [`prd.md`](./prd.md) and [`mvp.md`](./mvp.md). **For how things are built:** [`architecture.md`](./architecture.md).

---

## 1. What This File Is (In Plain Words)

The two apps (GarmentPulse Mobile and GarmentPulse Web) and the backend are built by different people. This file is the **written agreement between them**, like a restaurant menu:

- The backend (kitchen) promises to offer these "dishes" (functions).
- The apps (customers) order them using the exact names and details written here.

So Rubaiya and Mithi can build their screens **with fake data and without waiting for the backend**, and Sakib can build the backend **without guessing what the apps need**.

Rules for this file:

- If this file and the PRD or MVP plan disagree about a **product rule**, they win. Fix this file.
- Function names, input names, and error codes here are **exact**. Do not rename them in app code.
- **Adding** a new function is allowed through a pull request that Sakib reviews. **Changing or removing** an existing one must be announced to Rubaiya and Mithi first.
- Items marked **(proposed)** are new ideas added while writing this contract. They are not in `architecture.md` yet. Sakib must confirm them.
- This contract covers the MVP and the **second step** (expenses and owner approval, section 4.8; see [`mvp.md`](./mvp.md) section 3.1). The chatbot, voice, and camera alerts get their own functions later.

---

## 2. Ground Rules for Calling the Backend

### 2.1 How a call looks

The backend is Supabase. Apps call a function like this (TypeScript):

```ts
const { data, error } = await supabase.rpc('create_report', {
  machine_id: '0b2c…',
  description: 'The needle keeps breaking',
});
```

(`rpc` means "remote procedure call": the app asks the database to run one of its ready-made functions.)

- Input names are `snake_case`, exactly as written in this file.
- The apps **never write to tables directly**. They only call functions (architecture NFR-02: roles are checked on the server).
- Every function needs a logged-in user. A call without login fails with `NOT_AUTHENTICATED`.

### 2.2 Errors

When something is wrong, the call returns `error`. Its **`error.message` is a short code in CAPITALS** (for example `TECHNICIAN_BUSY`). The app must **turn the code into a friendly sentence in its own screen text, in both Bangla and English**. Apps never show the raw code to users.

The full list of codes is in Section 6.

### 2.3 Lists

- Lists (reports, machines, technicians) come back in full, newest first. The MVP has no paging.
- **(proposed)** If a factory grows large, paging is added later without changing the names here.

### 2.4 Live updates (Realtime)

A new or changed report must reach the manager's screen **within 5 seconds** (FR-01). Apps get this by subscribing to Supabase Realtime on the `reports` table. Realtime only sends rows the person is allowed to see, so the same security rules apply. Details are in Section 7.

### 2.5 Who is who

| Role | App | Short meaning |
|---|---|---|
| `worker` | Mobile | Reports broken machines |
| `technician` | Mobile | Repairs machines, sends repair costs (4.8) |
| `manager` | Web | Sees all reports, assigns technicians, records expenses (4.8) |
| `owner` | Web | Watches everything; cannot change reports; approves big expenses and sets the limit (4.8) |

A role may only use its own app. Logging in on the wrong app fails with `WRONG_PLATFORM`.

### 2.6 Report statuses

Everyone uses the same three words: `waiting`, `in_progress`, `resolved`.

- A report is **in the queue** when its status is `waiting` and `technician` is `null` (nobody has been assigned yet).
- A report is **assigned** when `technician` is set. It stays `waiting` until the technician starts work.
- Allowed moves: `waiting` → `in_progress` → `resolved`. Nothing moves backwards. `resolved` is final.

### 2.7 Not in the MVP

The AI chatbot, voice input, camera presence alerts, push notifications, free/paid plans, and the 12-month history limit. (Sign-up with invite codes **is** in the MVP: see section 4.7. An **owner** account is made on the website, and the owner then creates the factory (section 4.10), or it is made by hand. Invoices, receipts and owner approval were not in the MVP; they are the second step, section 4.8.)

### 2.8 Many factories (added 2026-12-11, task GP-67)

Many factories share one system. Think of one school building with many locked classrooms: each factory only ever sees its own room.

- Every person belongs to **one** factory, except owners, who may have several (section 4.19). `get_my_profile()` says which one is being looked at (`factory`).
- **No function takes a factory id.** The database knows it from who is logged in, so an app cannot ask for another factory.
- Every list holds only things of the caller's factory. An id from another factory is answered with `NOT_FOUND`, exactly as if it did not exist.
- The same machine name, machine code, seat, floor number, machine type or part name may exist in two factories.
- Row Level Security and live updates follow the same rule, and so does the chatbot (it only calls these functions as the person).
- An invite code belongs to the factory of the person who made it. Whoever signs up with it joins that factory. An account approved by hand carries its factory in `approved_accounts`.
- Emails stay unique across the whole system: one email is one account.
- Each new factory starts with the five part types.
- Everything that existed before this change is in the factory called **First factory**.
- A new factory is made by its owner, after making an account (section 4.10).
- Each factory has a plan, `free` by default. `get_my_profile()` says which (`factory.plan`) and what it allows (`factory.limits`). **Only the server changes a plan (section 4.15).** The database side of paying is built, but no payment company is connected yet, so the website's upgrade button stays hidden. The test-mode upgrade on the Plan page uses fake data only.
- **The free plan's limits (added 2026-12-12, task GP-65)** are enforced by the database:
  - **At most 25 people** in a factory, every role counted. A code of a full factory is refused with `USER_LIMIT_REACHED`, both by `check_invite_code` (before the account exists) and by the sign-up guard. `create_invite_code` also refuses when people plus unused, unexpired codes reach the limit. Nobody already in is removed. People on the hand-approved list are not counted against the limit.
  - **History of 3 months.** Reports and repair costs that are **finished** (`resolved` reports; `approved` or `rejected` costs) and were made more than 3 months ago are left out of `list_reports`, `list_my_reports`, `list_my_report_history`, `list_my_jobs`, `list_expenses`, `list_my_expenses` and the counts of `get_owner_summary`. They are **hidden, not deleted**. Unfinished reports and costs waiting for the owner always show. `get_report` and `get_expense` still answer for an id you know.
  - The **paid** plan has no limit of people and hides nothing.

---

## 3. Data Shapes

These are copied into `packages/shared/src/types.ts`. If they ever disagree, this file wins.

```ts
type Role = 'worker' | 'technician' | 'manager' | 'owner';
type Platform = 'mobile' | 'web';
type ReportStatus = 'waiting' | 'in_progress' | 'resolved';
type TechnicianAvailability = 'free' | 'busy';

type Plan = 'free' | 'paid';
type PlanLimits = { users: number | null; history_months: number | null }; // null = no limit (paid)

type Factory = { id: string; name: string; name: string; plan?: Plan; limits?: PlanLimits }; // section 2.8; plan for GP-64, limits for GP-65

// Paying for the paid plan (section 4.15)
type PlanPaymentStatus = 'pending' | 'paid' | 'failed';
type PlanPayment = {
  id: string;
  amount: number; // taka
  currency: 'BDT';
  status: PlanPaymentStatus;
  paid_by: Person;
  created_at: string; // ISO date and time
  covers_until: string | null; // set only when paid
};

type Profile = {
  id: string;
  display_name: string;
  display_name_bn?: string | null; // the name in Bangla letters, if one was written
  email: string;
  role: Role;
  factory?: Factory; // the person's own factory (added 2026-12-11)
  machine?: Machine | null; // a worker's own machine (added 2026-11-22); null when none is assigned
};

type Machine = {
  id: string;
  name: string;
  name_bn?: string | null;
  code?: string | null;
  seat?: string | null; // the fixed place on the Machine map, such as "A3"
  floor?: number | null; // the floor of the factory, 1 to 99
};

type Report = {
  id: string;
  machine: {
    id: string;
    name: string;
    name_bn?: string | null;
    code?: string | null;
    seat?: string | null;
    floor?: number | null;
  };
  description: string;
  status: ReportStatus;
  reported_by: { id: string; display_name: string; display_name_bn?: string | null };
  technician: { id: string; display_name: string; display_name_bn?: string | null } | null; // null = not assigned yet
  accepted_at: string | null; // set when the technician accepts the job
  created_at: string; // ISO date and time
  updated_at: string;
};

type Technician = {
  id: string;
  display_name: string;
  display_name_bn?: string | null;
  availability: TechnicianAvailability;
};

// The live state of one machine, for the worker's machine map (section 4.2)
type MachineState = 'ok' | 'down' | 'waiting' | 'in_progress';
type MachineStateRow = { machine_id: string; state: MachineState }; // nothing else is ever sent

type OwnerSummary = { waiting: number; in_progress: number; resolved: number };

// Expenses and owner approval (section 4.8)
type ExpenseStatus = 'waiting' | 'approved' | 'rejected'; // 'rejected' only on old costs
type Person = { id: string; display_name: string; display_name_bn?: string | null };
type PartLimit = { amount: number; set_at: string; set_by: Person }; // one limit that was set
type PartType = { id: string; name: string; limit: PartLimit | null }; // null = no limit yet
type PartLimitChange = PartLimit; // one row of a part's history
type Expense = {
  id: string;
  report: { id: string; description: string; machine: Machine };
  part_type: { id: string; name: string } | null; // null only for costs sent before 2026-11-30
  amount: number; // taka, more than 0, at most 2 decimals
  reason: string; // what the money was for
  status: ExpenseStatus;
  technician: Person; // who sent it
  job_details: JobDetails | null; // a copy of the job's details taken when the receipt was sent (added 2026-12-01); null for older receipts
  limit_at_submit: number | null; // the part's limit when it was sent; null = no limit was set
  decided_by: Person | null; // the owner; null when nobody had to decide, or not decided yet
  decided_at: string | null;
  rejection_reason: string | null; // set only on old rejected costs
  recorded_by: Person | null; // the manager
  recorded_at: string | null; // null = not recorded yet
  last_message_from: 'manager' | 'owner' | null; // who wrote the newest question or answer
  created_at: string;
  updated_at: string;
};
type ExpenseMessage = {
  id: string;
  expense_id: string;
  author: Person;
  author_role: 'manager' | 'owner';
  body: string; // 1 to 1000 characters
  created_at: string;
};
type ExpenseLimit = { amount: number | null; updated_at: string | null }; // null = the owner has not set one

// Factory layout (section 4.9)
type Floor = { number: number; name: string | null; machine_count: number };
type MachineType = { id: string; name: string; name_bn: string | null; machine_count: number };
type FactoryMachine = Machine & {
  type: { id: string; name: string; name_bn: string | null } | null;
  worker: Person | null; // who has this machine
  code_waiting: boolean; // an unused worker code holds it
};
type FactoryWorker = {
  id: string;
  display_name: string;
  display_name_bn?: string | null;
  machine: Machine | null;
};
type RemovedMachine = FactoryMachine & { removed_at: string; has_history: boolean }; // floor and seat = the old place

// Sign-up with invite codes (section 4.7)
type InviteRole = 'worker' | 'technician' | 'manager' | 'owner'; // owner codes: section 4.19
type MyFactory = { id: string; name: string; location: string | null; plan: Plan; is_creator: boolean; current: boolean };
type FactoryOwner = { id: string; display_name: string; display_name_bn?: string | null; email: string; is_creator: boolean };
type InviteCode = { code: string; role: InviteRole; created_at: string; expires_at: string };
```

A technician is **busy** when they have at least one assigned report that is not `resolved`, and **free** otherwise. The backend calculates this when reading. It is never stored.

**Bangla names (`display_name_bn`, `name_bn`).** These fields are **optional** and always present in the answers once the backend has them. They are `null` when nobody has written a Bangla name, and then the app shows the English name. **Nothing is generated or translated automatically in the database**: a person types each one (a Bangla speaker for the test data, the person themselves at sign-up, and Sakib for machines). They appear on people (`Profile`, `Technician`, and `reported_by` and `technician` inside a `Report`) and on machines (`Machine`, and `machine` inside a `Report`). A Bangla name is 1 to 80 letters or empty. Report descriptions typed by workers are never changed. (Changed on 2026-12-24: the website has no Bangla name boxes for machines and machine types any more. In Bangla it writes common machine words and numbers in Bangla by itself, only on the screen; other names show as typed.)

**Machine code (`code`).** An **optional** short label for a machine, such as `SM-01` (Sewing machine 01) or `CM-03` (Cutting machine 03), added on 2026-11-02 for the website's Machine map. It is `null` when a machine has none. Each machine's code is unique, written in capital letters, numbers and dashes (1 to 20 characters), and typed by Sakib: nothing is generated. It appears on machines (`Machine`, and `machine` inside a `Report`). Apps show it next to or under the machine's name.

**Machine seat (`seat`).** An **optional** fixed place of a machine on the website's Machine map, added on 2026-11-07: one capital letter for the row and a place number, for example `A3` (row A, place 3). It is `null` when a machine has none, and the map then sorts by name. A seat is unique **on its floor** (the same seat name is used once on every floor, for example `A1` on floors 1, 2 and 3), and a machine that has a seat must also have a `floor`. It is typed by Sakib. It appears on machines (`Machine`, and `machine` inside a `Report`), next to `code`.

**Machine floor (`floor`).** An **optional** whole number from 1 to 99 for the floor of the factory a machine stands on, added on 2026-11-14 for the worker's machine map. It is `null` when a machine has none. It appears on machines (`Machine`, and `machine` inside a `Report`), next to `code` and `seat`. The row letter and the place number are in `seat` (`A3` = row A, place 3).

---

## 4. Functions

### 4.1 Account and login

#### Log in (Supabase Auth, no custom function)

Email and password. After login the app calls `get_my_profile()`. If the person's role does not belong to this app, the app must sign out and show the message for `WRONG_PLATFORM`.

#### `get_my_profile()` — Mobile, Web

- **Inputs:** none
- **Returns:** `Profile`. For a worker it includes `machine`, the machine that belongs to this worker (`id`, `name`, `name_bn`, `code`, `seat`, `floor`), or `null` when none is assigned yet. `machine` is always `null` for technicians, managers and owners.
- **Rules (added 2026-11-22):** only a worker can have a machine, and one machine belongs to at most one worker (the database enforces both). In the MVP a machine is assigned by hand in SQL; a worker who signs up with a code has none until it is set, and the phone then shows "No machine assigned yet".
- **Errors:** `NOT_AUTHENTICATED`

### 4.2 Machines

#### `list_machines()` — Mobile (worker), Web (manager)

- **Inputs:** none
- **Returns:** `Machine[]` (sorted by name). Feeds the worker's dropdown. Removed machines (section 4.9) are not in it, nor in `list_machine_states()` or `list_free_machines()`.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (technician and owner do not need it)

#### `list_machine_states()` — Mobile, Web (every logged-in role)

Added on 2026-11-14 for the worker's machine map. A worker may not read other people's reports, so this function gives **only the colour of every machine**, with no report text and no names.

- **Inputs:** none
- **Returns:** `MachineStateRow[]`, one row per machine (sorted by machine name). Each row has exactly two keys, `machine_id` and `state`. Only machines of the caller's factory.
- **The four states:**
  - `ok`: the machine has no open report (a resolved report means `ok` again);
  - `down`: a report is `waiting` and **has no technician yet** (the queue);
  - `waiting`: a technician is **assigned** but has not started (the report is still `waiting`);
  - `in_progress`: the report is `in_progress`.
  If a machine has several open reports, the one furthest along wins: `in_progress`, then `waiting`, then `down`.
- **Live updates:** the same states are kept in a small locked table, `machine_states`, that every logged-in person may **read** (and nobody may write: a trigger in the database keeps it up to date by itself). The apps subscribe to Realtime on `machine_states`, so a change reaches every open map within 5 seconds, like `reports`.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (a login with no person behind it)

#### `list_floor_seats(floor_number)` — Mobile (technician), Web (manager, owner)

Added on 2026-12-27 for the technician's small floor map, so it is as big as the manager's map.

- **Inputs:** `floor_number` (a whole number)
- **Returns:** `string[]`, the seats that have a machine on that floor, such as `["A1", "A2", "B1"]`. Nothing else: no ids, names or people. Removed machines are left out. An unknown floor gives an empty list. Only the caller's factory.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (worker)

### 4.3 Reports

#### `create_report(machine_id, description)` — Mobile (worker)

- **Inputs:** `machine_id` (text), `description` (text, 1 to 500 characters after trimming)
- **Returns:** `Report` (status `waiting`, `technician` null: it enters the queue)
- **Rule (added 2026-12-03):** a worker may report only for **their own machine** (`profile.machine`, given by the manager with the invite code). Any other machine gives `NOT_ALLOWED`. A worker with no machine yet may report nothing.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (not a worker, or not their own machine), `NOT_FOUND` (no such machine), `INVALID_INPUT`

#### `list_my_reports()` — Mobile (worker)

- **Inputs:** none
- **Returns:** `Report[]` (only the worker's own reports **on her own machine**, added 2026-12-05; a worker with no machine gets an empty list)
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

#### `list_my_report_history()` — Mobile (worker)

Added 2026-12-06. The worker's **report history**.

- **Inputs:** none
- **Returns:** `Report[]`: every report this worker ever made, on any machine, newest first.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

#### `list_reports(status?)` — Web (manager, owner)

- **Inputs:** `status` (optional: one of the three statuses)
- **Returns:** `Report[]` (all reports of the caller's factory)
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (worker or technician), `INVALID_INPUT`

#### `get_report(report_id)` — Mobile, Web

- **Inputs:** `report_id`
- **Returns:** `Report`
- **Who may see it:** the worker who made it, the technician it is assigned to, the manager, the owner.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_FOUND` (also used when the person may not see it, so nobody can probe for report ids)

### 4.4 Dispatch (manager)

#### `list_technicians()` — Web (manager)

- **Inputs:** none
- **Returns:** `Technician[]` with `availability` (`free` or `busy`)
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

#### `assign_technician(report_id, technician_id)` — Web (manager)

- **Inputs:** `report_id`, `technician_id`
- **Returns:** `Report` (with `technician` set; status stays `waiting` until the technician starts)
- **Rules:** the technician must be **free**. The report must not be `resolved` and must not already have a technician.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND`, `TECHNICIAN_BUSY`, `REPORT_ALREADY_ASSIGNED`, `INVALID_STATUS_CHANGE` (report already resolved)

### 4.5 Technician jobs

#### `list_my_jobs(include_past?)` — Mobile (technician)

- **Inputs:** `include_past` (optional true/false, default false)
- **Returns:** `Report[]` assigned to this technician. With `include_past` true, resolved jobs are included too (this is the "past jobs" list).
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

#### `accept_job(report_id)` — Mobile (technician)

- **Inputs:** `report_id`
- **Returns:** `Report` (with `accepted_at` set; status is still `waiting`)
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (not a technician, or the report is assigned to someone else), `NOT_FOUND`, `JOB_ALREADY_ACCEPTED`

#### `update_job_status(report_id, status)` — Mobile (technician)

- **Inputs:** `report_id`, `status` (`in_progress` or `resolved`)
- **Returns:** `Report`
- **Rules:** the technician must have accepted the job first. Moves go forward only (`waiting` → `in_progress` → `resolved`). A technician may jump straight from `in_progress` to `resolved`.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND`, `JOB_NOT_ACCEPTED`, `INVALID_STATUS_CHANGE`, `INVALID_INPUT`

### 4.6 Owner view

#### `get_owner_summary()` — Web (owner)

- **Inputs:** none
- **Returns:** `OwnerSummary` (the three count boxes: Waiting, In progress, Resolved)
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

The owner's list of reports uses `list_reports(status?)`. The owner has no function that changes a **report**. (The owner's actions that change anything are making manager invite codes, section 4.7, and deciding on expenses and setting the expense limit, section 4.8.)

### 4.7 Sign-up with invite codes (decided and built on 2026-10-19)

A new person signs up with an **invite code**. The code decides their role, so nobody can choose a role for themselves.

**The code rules**

- Made by the **owner** (for role `manager`) or by a **manager** (for roles `worker` and `technician`). Nobody else makes codes. **Owner** accounts are never created by sign-up with a code. Sakib approves them by hand: he writes the email, role and name into a locked table, `approved_accounts` (see `supabase/approve_test_accounts.sql`), and the sign-up guard then lets exactly that email in with exactly that role. The same table is used for the test accounts.
- 10 letters and numbers (no look-alike characters such as `0` and `O`). People may type it in capitals or small letters.
- Works **once**, and **expires after 7 days**.
- The one exception to "never without a code": a new **owner** account needs no code (section 4.10).
- A new person can log in **right away**. There is no email confirmation in the MVP.

#### Sign-up itself (Supabase Auth, no custom function)

Apps use the ready-made helper `signUpWithCode(client, { platform, fullName, fullNameBn?, email, password, code })` in `packages/shared` (`platform` is `'mobile'` or `'web'`). It returns the new person's `Profile`, and every failure is an `ApiError` whose `code` is one of the codes below. The helper is tested with a pretend client **and proven against the real login service** (the real client check, `supabase/tests/real_client.check.ts`, 12 sign-up checks). Under the hood it does these things in order:

1. Calls `check_invite_code(code)` to get the role, or `INVALID_CODE`.
2. The app makes sure the role belongs to its own platform (a worker or technician code only on the phone app, a manager code only on the website). If not, it stops with `WRONG_PLATFORM`.
3. Calls Supabase Auth's `signUp` with the email, the password and `{ display_name, invite_code }`. The database refuses any sign-up that has neither a good code nor a pre-approved email (no account is created at all), creates the profile with the **role from the code**, and marks the code as used. A session comes back, so the person is logged in. The app then calls `get_my_profile()` like after any login.

Errors from the helper: `INVALID_CODE`, `EMAIL_TAKEN` (that email already has an account), `INVALID_INPUT` (empty name, bad email, or a password that is too short), `WRONG_PLATFORM`.

#### `check_invite_code(code)` — Mobile, Web (works **before** login)

- **Inputs:** `code` (text)
- **Returns:** `{ role: InviteRole }`
- **Errors:** `INVALID_CODE` (wrong, already used, expired, empty or badly formed), `USER_LIMIT_REACHED` (the code is good, but its factory is on the free plan and full)

#### `create_invite_code(role, machine_id?)` — Web (owner, manager)

- **Inputs:** `role` (`manager`, `worker` or `technician`); `machine_id` (optional text: the worker's machine, see below)
- **Returns:** `InviteCode` (with `machine_id` set for a worker code, `null` otherwise)
- **Rules:** the owner may make `manager` codes, and the factory's creator also `owner` codes (section 4.19). A manager may make `worker` and `technician` codes only.
- **Worker machine (added 2026-12-03):** a `worker` code must name a machine. The machine must be **free**: no worker has it, and no unused worker code that is still good (not expired) holds it. An expired code frees its machine. When the worker signs up with the code, that machine becomes their own machine. A `manager` or `technician` code takes no machine (giving one is `INVALID_INPUT`).
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (this person may not make that kind of code), `INVALID_INPUT` (not one of the three roles, or a machine given for a non-worker code), `NOT_FOUND` (a worker code with no machine, no such machine, or a removed one), `MACHINE_TAKEN` (the machine already has a worker or an unused worker code holds it), `USER_LIMIT_REACHED` (the free plan is full: people plus unused codes)

#### `list_free_machines()` — Web (manager)

Added 2026-12-03. The machines a manager may give to a new worker: those with no worker and no unused, unexpired worker code.

- **Inputs:** none
- **Returns:** `Machine[]` (sorted by name)
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (not a manager)

#### `list_invite_codes()` — Web (owner, manager)

- **Inputs:** none
- **Returns:** `InviteCode[]` (only the codes **this person made** that are not yet used and not yet expired, newest first)
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

### 4.8 Expenses and owner approval (FR-04, FR-05)

Added and built on 2026-11-26. **Changed on 2026-11-30: repair costs no longer need photos.** The photo rules, the storage box and the photo functions were removed (see the migration `20261202100000_expense_part_limits_without_photos.sql`). Apps use the ready-made call `createApi` in `packages/shared` and the fake data (`FAKE_EXPENSES`, `FAKE_EXPENSE_LIMIT`).

**The flow**

1. The **technician** sends a cost for their own job: the **part**, the amount and what the money was for.
2. The database compares the amount with the **limit of the chosen part type** and sets the status:
   - `approved`: the amount is **at or under** the limit;
   - `waiting`: the amount is **over** the limit, **or the owner has not set a limit for that part yet**.
3. For a `waiting` expense the **owner** says yes (`approved`), or first **asks a question** about it. The manager answers, they can go back and forth, and then the owner approves. There is no rejecting (changed 2026-12-24, task GP-98).
4. The **manager** records the expense. Only an `approved` expense can be recorded.

**Rules**

- Photos are not needed. Old expenses sent with photos keep them (their paths stay in the list), and new ones have none.
- The status is decided **when the expense is sent**. Changing the limit later does not change older expenses.
- `approved` is final. Costs rejected before 2026-12-24 keep the status `rejected` and the owner's reason, and are final too.
- A cost stays `waiting` while questions are asked. Only the owner and the manager read or write them; the technician and workers never see them.
- The owner starts the conversation. The manager can write once a question exists. Messages are never edited or deleted, and none can be added after the approval.
- One job may have several expenses.
- Nothing is edited or deleted by any app. Recording is not a status: it sets `recorded_by` and `recorded_at`.
- Workers see no expenses.

#### `submit_expense(report_id, amount, reason)` — Mobile (technician)

#### `submit_expense(report_id, part_type_id, amount, reason)` — Mobile (technician)

- **Inputs:** `report_id`; `part_type_id` (the part the cost is for, from `list_part_types()`); `amount` (number in taka, more than 0, at most 10,000,000, at most 2 decimals); `reason` (text, 1 to 500 characters after trimming)
- **Returns:** `Expense` (status `approved` or `waiting`)
- **Job details (added 2026-12-01):** the database copies the job's details into the receipt itself (`job_details`: machine and place, problem, who reported it and when, accepted time, job status, finished time). The app does not send them, so they cannot be changed on the way. The copy never changes later.
- **Receipt wording:** the app calls this action **Send receipt**.
- **Rules:** the part type must exist. The cost is approved by itself when its amount is at or under the **current limit of that part type**; over it, or when that part has no limit yet, it is `waiting`. The report must be assigned to this technician and be `in_progress` or `resolved`.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (not a technician, or the report is assigned to someone else), `NOT_FOUND` (no such report or part type), `JOB_NOT_ACCEPTED`, `INVALID_STATUS_CHANGE` (accepted but not started), `INVALID_INPUT` (for example a part id that is not an id, or no part)

#### `list_my_expenses()` — Mobile (technician)

- **Inputs:** none
- **Returns:** `Expense[]` (only the ones this technician sent, newest first)
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

#### `list_expenses(status?)` — Web (manager, owner)

- **Inputs:** `status` (optional: `waiting`, `approved` or `rejected`)
- **Returns:** `Expense[]` (newest first)
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `INVALID_INPUT`

#### `get_expense(expense_id)` — Mobile, Web

- **Inputs:** `expense_id`
- **Returns:** `Expense`
- **Who may see it:** the technician who sent it, the manager, the owner.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_FOUND` (also used when the person may not see it)

#### `list_expense_messages(expense_id)` — Web (manager, owner)

- **Inputs:** `expense_id`
- **Returns:** `ExpenseMessage[]`, oldest first. Empty when nobody asked anything.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND`

#### `send_expense_message(expense_id, body)` — Web (manager, owner)

- **Inputs:** `expense_id`; `body` (text, 1 to 1000 characters after trimming)
- **Returns:** `ExpenseMessage`. The cost's `updated_at` changes, so live updates on `expenses` reach both screens.
- **Rules:** the cost must be `waiting`. The owner may write at any time; the manager only after the owner has written.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (not a manager or owner, or the manager before any question), `NOT_FOUND`, `EXPENSE_ALREADY_DECIDED`, `INVALID_INPUT`

#### `decide_expense(expense_id, decision, reason?)` — Web (owner)

- **Inputs:** `expense_id`; `decision` (only `approved`; `rejected` gives `INVALID_INPUT` since 2026-12-24); `reason` (ignored, kept so older apps keep working)
- **Returns:** `Expense`
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND`, `EXPENSE_ALREADY_DECIDED` (the status is not `waiting`), `INVALID_INPUT`

#### `record_expense(expense_id)` — Web (manager)

- **Inputs:** `expense_id`
- **Returns:** `Expense` (with `recorded_by` and `recorded_at` set)
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND`, `EXPENSE_NOT_APPROVED` (still waiting, or rejected), `EXPENSE_ALREADY_RECORDED`

#### Part types and their limits (added 2026-11-30)

A **part type** is one kind of part a repair cost can be for (for example Needles). The team starts with five: Needles, Motor belt, Heating plate, Heating wire and Other parts. The owner may add more. Nobody may delete one.

Every limit the owner sets is kept as a new row. Old limits are never changed or deleted, so the full history stays. The newest row is the current limit. A part with no limit yet waits for the owner.

#### `list_part_types()` — Mobile (technician), Web (manager, owner)

- **Inputs:** none
- **Returns:** `PartType[]` sorted by name. Each part has its current `limit` (or `null` when none was ever set).
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (worker)

#### `add_part_type(name)` — Web (owner)

- **Inputs:** `name` (text, 1 to 40 characters after trimming; the same name ignoring capitals and spaces at the ends cannot be added twice)
- **Returns:** `PartType` (with `limit` null)
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `INVALID_INPUT` (empty, too long, or already on the list)

#### `set_part_limit(part_type_id, amount)` — Web (owner)

- **Inputs:** `part_type_id`; `amount` (number in taka, 0 to 10,000,000, at most 2 decimals). `0` means every cost for this part waits for the owner.
- **Returns:** `PartType` with the new `limit`. Can be called as many times as the owner needs. Each call adds a row to the history.
- **Rules:** a cost that was already sent keeps its status. Only costs sent after the change use the new limit.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND` (no such part type), `INVALID_INPUT`

#### `get_part_limit_history(part_type_id)` — Web (owner)

- **Inputs:** `part_type_id`
- **Returns:** `PartLimitChange[]`, newest first: `{ amount, set_at, set_by }` for every limit ever set on this part. Empty when none was set.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND`

#### `get_expense_limit()` — Web (owner)

**Single limit (older, kept so nothing breaks).** Since 2026-11-30 a cost is decided by the limit of its **part type** (see `set_part_limit`), so this single limit is not used for costs any more. The web page should show the part limits instead.

- **Inputs:** none
- **Returns:** `ExpenseLimit`
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

#### `set_expense_limit(amount)` — Web (owner)

- **Inputs:** `amount` (number in taka, 0 to 10,000,000, at most 2 decimals). `0` means every expense waits for the owner. A limit cannot be removed once set, only changed.
- **Returns:** `ExpenseLimit`
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `INVALID_INPUT`

---

### 4.9 Factory layout, edited by hand (FR-08)

Added 2026-12-06 (task GP-36). The **manager** changes the layout. The **owner** may only read the lists. Workers and technicians use none of these. The AI agent that builds a layout by itself is **not** built yet.

**Rules**

- A floor is a number from 1 to 99 with an optional name (1 to 40 characters).
- A machine type is a name (1 to 40 characters, unique ignoring capitals) with an optional Bangla name.
- A machine needs a name (1 to 80, unique), a type and a floor. Its code, seat and Bangla name are optional. Codes and seats are saved in capitals. A code is unique; a seat is unique on its floor.
- **Removing a machine in use (website, added 2026-12-24).** The database rule below stays. To remove a machine a worker has, or a floor or type with machines on it, the website first asks the manager, takes each machine from its worker (`set_worker_machine` with no machine), removes the machines and then the floor or type. It stops before changing anything when one has an unfinished report or an unused worker code. The manager then gives those workers a machine by hand from a notice. The phone asks for the profile every 10 seconds, so the machine updates there.
- **Remove only hides.** Nothing is lost, and the manager can bring it back.
- **Delete for ever** is a second step: it works only on something already removed (`NOT_REMOVED` otherwise).
- **Delete for ever in one press (website, added 2026-12-27).** On a machine still in use, the website removes it (taking it from its worker) and then deletes it. It first refuses a machine that was ever reported, and if the database refuses the delete, it brings the machine back and returns it to its worker. The database rules are unchanged.
- A machine can be removed only when it has **no unfinished report**, **no worker** and **no unused worker code**. A removed machine leaves every list and the map and frees its seat, but old reports and repair costs still show it. Its name and code stay taken.
- A brought-back machine returns to its old floor and seat. If another machine has that seat now, it returns with no seat. A removed floor or type that it needs comes back with it.
- A machine that was **ever reported can never be deleted for ever**.
- A floor or type can be removed when no shown machine uses it, and deleted for ever when no machine at all (shown or removed) belongs to it. A removed floor number or type name stays taken.
- A machine belongs to at most one worker. Giving a machine that another worker has, or that an unused worker code holds, is refused. Free it first.
- The manager and the owner can list both the shown and the removed things.

#### `list_floors()` — Web (manager, owner)

- **Returns:** `Floor[]`, lowest floor first
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

#### `add_floor(floor_number, name?)` — Web (manager)

- **Returns:** `Floor`
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `INVALID_INPUT`, `NAME_TAKEN` (that floor number exists)

#### `rename_floor(floor_number, name?)` — Web (manager)

- **Inputs:** an empty `name` clears it
- **Returns:** `Floor`
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND`, `INVALID_INPUT`

#### `remove_floor(floor_number)` — Web (manager)

- **Returns:** `{ number }` (the floor is hidden, not deleted)
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND`, `FLOOR_NOT_EMPTY`

#### `list_removed_floors()` — Web (manager, owner)

- **Returns:** `Floor[]` that were removed
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

#### `restore_floor(floor_number)` — Web (manager)

- **Returns:** `Floor`
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND` (no removed floor with that number)

#### `delete_floor(floor_number)` — Web (manager)

- **Returns:** `{ number }`. For ever.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND`, `NOT_REMOVED`, `FLOOR_NOT_EMPTY` (a removed machine belongs to it)

#### `list_machine_types()` — Web (manager, owner)

- **Returns:** `MachineType[]` sorted by name
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

#### `add_machine_type(name, name_bn?)` — Web (manager)

- **Returns:** `MachineType`
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `INVALID_INPUT`, `NAME_TAKEN`

#### `rename_machine_type(machine_type_id, name, name_bn?)` — Web (manager)

- **Returns:** `MachineType`
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND`, `INVALID_INPUT`, `NAME_TAKEN`

#### `remove_machine_type(machine_type_id)` — Web (manager)

- **Returns:** `{ id }` (the type is hidden, not deleted)
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND`, `MACHINE_TYPE_IN_USE` (a shown machine has this type)

#### `list_removed_machine_types()` — Web (manager, owner)

- **Returns:** `MachineType[]` that were removed
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

#### `restore_machine_type(machine_type_id)` — Web (manager)

- **Returns:** `MachineType`
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND` (no removed type with that id)

#### `delete_machine_type(machine_type_id)` — Web (manager)

- **Returns:** `{ id }`. For ever.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND`, `NOT_REMOVED`, `MACHINE_TYPE_IN_USE` (a removed machine has this type)

#### `list_factory_machines()` — Web (manager, owner)

- **Returns:** `FactoryMachine[]` (not removed), sorted by name
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

#### `add_machine(name, machine_type_id, floor_number, code?, seat?, name_bn?)` — Web (manager)

- **Returns:** `FactoryMachine`
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND` (no such type or floor), `INVALID_INPUT`, `NAME_TAKEN` (name or code), `SEAT_TAKEN`

#### `update_machine(machine_id, name, machine_type_id, floor_number, code?, seat?, name_bn?)` — Web (manager)

- **Rules:** every detail is replaced; an optional one left empty is cleared.
- **Returns:** `FactoryMachine`
- **Errors:** as `add_machine`; `NOT_FOUND` also for no such machine or a removed one

#### `remove_machine(machine_id)` — Web (manager)

- **Returns:** `{ id }` (the machine is hidden, never deleted by this)
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND`, `MACHINE_HAS_OPEN_REPORT`, `MACHINE_TAKEN` (it has a worker or an unused worker code)

#### `list_removed_machines()` — Web (manager, owner)

- **Returns:** `RemovedMachine[]` sorted by name
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

#### `restore_machine(machine_id)` — Web (manager)

- **Returns:** `FactoryMachine` (its `seat` is null when the old seat is taken now)
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND` (no removed machine with that id)

#### `delete_machine(machine_id)` — Web (manager)

- **Returns:** `{ id }`. For ever.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND`, `NOT_REMOVED`, `MACHINE_HAS_HISTORY`

#### `list_workers()` — Web (manager, owner)

- **Returns:** `FactoryWorker[]` sorted by name
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

#### `set_worker_machine(worker_id, machine_id?)` — Web (manager)

- **Inputs:** leave `machine_id` empty (null) to take the worker's machine away
- **Returns:** `FactoryWorker`
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND` (not a worker, no such machine, or a removed one), `MACHINE_TAKEN`

---

### 4.10 A new owner makes an account, then creates a factory (task GP-92, changed 2026-12-14)

Anyone who owns a garment factory can join without asking the team. There is **no admin** and **no pass key** (they existed for one day, task GP-89, and were removed).

1. On the website the owner makes an account with email and password.
2. The account has no factory yet. The website says so and asks whether to create one.
3. The owner types the factory's name, location and phone number. The database creates the factory and makes this person its owner.

#### Owner account (Supabase Auth, no custom function) — Web

Apps use the ready-made helper `signUpOwner(client, { fullName, fullNameBn?, email, password })` in `packages/shared`. It calls Supabase Auth's `signUp` with `{ signup_as: 'owner', display_name }`. The person is logged in right away.

**Rules** (checked by the database's sign-up guard):

- It happens only when **no** `invite_code` is sent. A wrong or empty code is refused.
- The person's name is 1 to 80 characters. A role or factory id sent by the app is ignored.
- Until `create_factory`, the account has no profile: it sees no data, and `get_my_profile()` answers `NOT_ALLOWED`. When that happens on the owner login, the website opens the create-factory page.

**Errors from the helper:** `INVALID_INPUT`, `EMAIL_TAKEN`

#### `create_factory(factory_name, location, phone)` — Web

- **Inputs:** `factory_name` (1 to 80 characters after trimming); `location` (1 to 200 characters); `phone` (exactly 11 digits, English or Bangla, saved as English; spaces or dashes may be typed between them and are not counted; no `+`)
- **Returns:** the new owner's `Profile`. The factory starts empty, on the free plan, with the five part types.
- **Rules:** a new account, or an owner adding another factory (section 4.19). Two factories may have the same name, but not two of the same owner (`NAME_TAKEN`).
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (not an owner), `INVALID_INPUT`, `NAME_TAKEN`

---

### 4.12 Save a whole layout at once (task GP-86, added 2026-12-12)

The first step of the AI layout agent (PRD FR-08). The AI will only **propose** a layout (a later task). A person checks it, and only then is it saved with this one function. It is **all or nothing**: if one thing is wrong, nothing is saved.

```ts
type LayoutProposal = {
  floors: { number: number; name?: string | null }[];
  machine_types: { name: string; name_bn?: string | null }[];
  machines: {
    name: string;
    name_bn?: string | null;
    type: string; // the machine type NAME (capitals do not count)
    floor: number;
    code?: string | null;
    seat?: string | null;
  }[];
};
```

#### `apply_layout(layout)` — Web (manager)

- **Inputs:** `layout` (a `LayoutProposal`). At most 99 floors, 40 machine types and 500 machines, and at least one thing to save.
- **Returns:** `{ floors_added, machine_types_added, machines_added }` (numbers).
- **Rules:** every machine is saved by the same rules as `add_machine` (unique name and code, seat unique on its floor, capitals). A floor or type that is already shown in this factory is reused. A removed floor or type keeps its number or name taken (`NAME_TAKEN`). The same floor number or type name twice in one layout is `INVALID_INPUT`. A machine's type must be in the layout or already shown (`NOT_FOUND`), and so must its floor.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (not a manager), `INVALID_INPUT`, `NOT_FOUND`, `NAME_TAKEN`, `SEAT_TAKEN`

---

### 4.13 The AI proposes a layout (task GP-87, added 2026-12-12)

The second step of the AI layout agent (PRD FR-08). The website never talks to the AI directly: it calls a small server program, the **Edge Function** `design_layout` (`supabase/functions/design_layout/`), which holds the secret key. It **saves nothing**. The website shows the proposal, and only after the manager agrees does it call `apply_layout` (section 4.12).

#### Edge Function `design_layout` — Web (manager)

Apps use the ready-made call `designLayout` in `packages/shared`.

- **Inputs:** `floor_count` (1 to 20: floors 1, 2, 3 ...); `rows_per_floor` (1 to 26: rows A, B, C ...); `seats_per_row` (1 to 30); `machine_types` (1 to 20 of `{ name, name_bn?, count }`, names unique ignoring capitals; the total of the counts is at most 500 and at most floors x rows x seats); `description` (optional text, up to 500 characters).
- **Returns:** `{ layout: LayoutProposal }` (the shape in section 4.12). A suggestion from an AI that has already passed strict checks.
- **Checks on the AI's answer** (it is never trusted): floors are exactly 1 to `floor_count`; the machine types are exactly the asked ones; each type has exactly its count; names, codes and seats are unique, in the right format and inside the grid; nothing clashes with machines the factory already has (shown or removed). A wrong answer is sent back to the AI once. After two wrong answers the call fails with `ASSISTANT_UNAVAILABLE`: a layout that failed a check is never returned.
- **What the AI sees:** only the form, the description (emails and long numbers removed) and the names and codes already used in the factory. No names of people.
- **Nothing is changed or saved.** It counts one question of the person's chatbot quota (`use_assistant_quota`).
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (not a manager), `INVALID_INPUT`, `ASSISTANT_BUSY`, `ASSISTANT_UNAVAILABLE`

---

### 4.14 Give machines to several workers at once (task GP-35, added 2026-12-12)

The website suggests pairs (workers with no machine, matched to free machines, **no AI**). The manager checks them and then saves them with this function.

#### `apply_worker_assignments(assignments)` — Web (manager)

- **Inputs:** `assignments`: 1 to 500 of `{ worker_id, machine_id }`, each worker once and each machine once.
- **Returns:** `{ assigned: number }`
- **Rules:** all or nothing. It never moves anybody: a worker who already has a machine is refused (`INVALID_INPUT`). Each pair follows the rules of `set_worker_machine`.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (not a manager), `INVALID_INPUT`, `NOT_FOUND`, `MACHINE_TAKEN`

---

### 4.15 Paying for the paid plan (added 2026-12-12)

Paying happens in two steps. First the owner starts a payment: the server makes a **waiting** payment. Then a payment company tells the server whether the money came in. **Only the server changes a plan**, so an owner can never switch the factory to paid by themselves.

**Status:** the database side is built. No payment company is connected yet, so no payment is marked paid in the real system. The website shows the payment list. Its upgrade button stays hidden until a payment company is connected.

**Rules**

- The price is **5,000 taka for one month**. This is a **test price**, not the final price (docs/prd.md section 9). The server sets the price (`paid_plan_price()`). Apps never send an amount.
- Only the **owner**, and only for a factory on the **free** plan.
- At most **one waiting payment** per factory. Asking again gives the same waiting payment.
- A paid payment covers one month from the moment it was marked paid.
- Nothing ends a paid month yet, and nothing moves a factory back to free. That is not built yet.

#### `start_plan_payment()` — Web (owner)

- **Inputs:** none
- **Returns:** `PlanPayment` (status `pending`, `covers_until` null). If a payment is already waiting, that one is returned.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (not an owner), `ALREADY_ON_PAID_PLAN`

#### `list_plan_payments()` — Web (owner)

- **Inputs:** none
- **Returns:** `PlanPayment[]`, newest first, only of the caller's factory. The three-month history rule (section 2.8) does not hide payments.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

**Server only.** No app may call these. Only the server (the service role) may run them:

- `mark_plan_payment_paid(payment_id)`: the payment went through. Sets the status to `paid`, sets `covers_until` to one month later, and sets the factory's plan to `paid`. Errors: `NOT_FOUND`, `INVALID_STATUS_CHANGE` (the payment is not waiting).
- `mark_plan_payment_failed(payment_id)`: the payment was refused. Sets the status to `failed`. The plan does not change. Same errors.

---

### 4.17 Forgot password (manager and owner, website, added 2026-12-14)

A manager or the owner who forgot the password asks for a reset link. Supabase Auth sends the email, and the link opens the new-password page. **There is no custom database function for this.** The website uses Supabase Auth's own calls.

- **Request:** `resetPasswordForEmail(email, { redirectTo })`. The link opens `/reset-password` (manager) or `/owner-reset-password` (owner). The page always says "If this email has an account, a link has been sent", so nobody can find out which emails are registered.
- **Set the new password:** `updateUser({ password })`, after the reset link has logged the person in. The password must be at least 6 letters or numbers. Afterwards the reset login is signed out, and the person logs in again.
- **Setup:** the reset links need the two redirect addresses (`…/reset-password` and `…/owner-reset-password`) added in the Supabase dashboard under the authentication URL settings. This is a dashboard setting, not a database change.
- **Errors on the page:** `INVALID_INPUT` (empty email or a short password), `NOT_AUTHENTICATED` (the link is old or already used).
### 4.16 People and bans (added 2026-12-14)

The manager sees the workers and technicians of the factory and can **ban** them. The owner does the same for managers. A banned person cannot use the apps. **A ban is final: there is no unban.** Nothing is deleted when someone is banned; their account and history stay in the database. The lists refresh by themselves every 5 seconds on the website.

- **Rules:** the manager may ban workers and technicians only. The owner may ban managers only. Nobody can ban themselves, and nobody can touch a person of another factory (`NOT_FOUND`). A banned person's next sign-in is refused with `ACCOUNT_BANNED`, and the apps sign them out when they next ask for the profile. Banning someone who is already banned changes nothing.
- **The database refuses a banned person everywhere (task GP-91).** A banned person may still sign in to Supabase Auth, or already be logged in, but every function that needs a login answers `ACCOUNT_BANNED`, the direct reads and live updates (reports, expenses, machine states, old photos) show nothing, and no upload is accepted. `get_my_role()`, `my_factory_id()`, `is_in_my_factory()` and `am_i_admin()` answer with nothing or `false`. `check_invite_code` and `check_factory_key` answer as they do for any visitor.
- **A ban cancels the person's unused invite codes.** They are not deleted; they simply stop working, and a worker code lets go of its machine.

#### `list_people()` — Web (manager, owner)

- **Inputs:** none
- **Returns:** `ManagedPerson[]` sorted by name. The manager gets workers and technicians; the owner gets managers. Only the caller's factory.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (worker or technician)

#### `ban_person(person_id)` — Web (manager, owner)

- **Inputs:** `person_id`
- **Returns:** `{ id, banned: true }`
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (not allowed to ban this kind of person, or banning yourself), `NOT_FOUND` (no such person in this factory), `INVALID_INPUT`

#### `get_my_profile()` change

A banned person's `get_my_profile()` fails with `ACCOUNT_BANNED`. The apps treat it like any sign-in failure: they sign out and show the sentence for `ACCOUNT_BANNED`.

---

### 4.19 Several factories and several owners (task GP-94, added 2026-12-15)

One owner can have several factories and move between them. One factory can have several owners.

**Rules**

- The app always shows **one** factory at a time. The database remembers which one, so it is the same after logging in again. Switching on one device also switches the others.
- Every factory has its own people, machines, reports, costs and plan, exactly as before.
- Managers, workers and technicians still belong to one factory and cannot switch.
- The owner who created a factory is its **creator**. Only the creator makes owner codes and removes owners. Nobody can remove the creator. Partners can do everything else an owner can.
- An **owner code** is an invite code with role `owner`: it works once, for 7 days, and only together with the factory's name. A partner counts as one person of the free plan.
- A removed owner loses the factory at once. Their account and what they did stay. With no factory left they are like a new account: `get_my_profile()` answers `NOT_ALLOWED` and the website offers to create a factory or use a code.

**A new partner** signs up on the website like any new owner (section 4.10): name, email and password. The next page asks them to create a factory or to type an owner code. With a code they give the factory name and the code (`join_factory`; the database checks both).

`create_invite_code('owner')` (section 4.7) is allowed for the factory's creator only. `list_invite_codes()` lists only the codes made for the factory being looked at. `check_invite_code` may answer `owner`. `create_factory` (section 4.10) also works for an owner who already has a factory: the new one becomes the one shown, and a name the same owner already uses is refused (`NAME_TAKEN`).

#### `list_my_factories()` — Web (owner)

- **Returns:** `MyFactory[]`, in the order joined
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

#### `switch_factory(factory_id)` — Web (owner)

- **Returns:** `Profile`, now of that factory
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `NOT_FOUND` (not one of the caller's factories)

#### `join_factory(factory_name, code)` — Web (an owner, or an account with no factory)

- **Returns:** `Profile`, now of that factory
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (not an owner, or already an owner there), `INVALID_CODE` (wrong, used or expired code, or the wrong factory name), `USER_LIMIT_REACHED`, `INVALID_INPUT`

#### `list_factory_owners()` — Web (owner)

- **Returns:** `FactoryOwner[]`, the creator first
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`

#### `remove_factory_owner(person_id)` — Web (the creator)

- **Returns:** `{ id, removed: true }`. Their unused codes for this factory stop working.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED` (not the creator, or removing yourself), `NOT_FOUND` (not a partner of this factory), `INVALID_INPUT`

---

### 4.11 The chatbot (FR-07)

Added 2026-12-05 (task GP-57). The apps never talk to the AI (Google Gemini) directly: they call a small server program, the **Edge Function** `assistant` (`supabase/functions/assistant/`), which holds the secret key. **Every role** may use it: workers and technicians on the phone, the manager and the owner on the website (added for GP-56).

#### Edge Function `assistant` — Mobile (worker, technician), Web (manager, owner)

Apps use the ready-made call `askAssistant` in `packages/shared`.

- **Inputs:** `message` (text, 1 to 500 characters after trimming); `language` (`en` or `bn`); `history` (optional: up to the last 6 turns, each `{ from: 'user' | 'assistant', text }`); `can_confirm` (optional true/false, default false; added 2026-12-28): the app shows Yes and No buttons. Without it the server proposes no work, so an older app is never told to press buttons it does not have. `askAssistantWithActions` sends true.
- **Returns:** `{ reply: string, actions?: AssistantAction[] }`. A suggestion from an AI: it may be wrong. `actions` is work the AI proposes (see below).
- **What the AI sees:** only what the person may already read.
  - A worker: their machine, their latest reports on it and their report history.
  - A technician: their open and newest past jobs, earlier problems on those machines that they handled, their own repair costs and the part limits.
  - The manager: report counts, machines by floor and type, open and newest resolved reports, which technicians are free or busy, repair costs and part limits.
  - The owner: the same, but without the free or busy list.
- **Names:** email addresses and the names of workers, managers and owners are never sent. Technician names (also the ones on a worker's own reports) are swapped for codes (`TECH-1`) before sending and swapped back in the answer. Emails, long numbers and known names are removed from typed text. (Names the server does not know cannot be recognised.)
- **The server changes nothing,** and chats are not stored.
- **Proposed work (added 2026-12-24).** The AI may propose work; the app or website shows each piece and does it **only after the person presses Yes**, with the normal functions as that person, so every database rule still applies. The shape of `AssistantAction` is in `packages/shared/src/assistant.ts`. At most 20 in one answer.
  - Worker (added 2026-12-24): send a problem report for their own machine.
  - Technician (added 2026-12-24): accept a job, start it, finish it, send a repair cost.
  - Manager: assign a technician; record an approved cost; add, rename or remove a floor or machine type; add, change, remove, bring back or delete for ever a machine (delete for ever added 2026-12-27; never a machine that was reported); give or take a worker's machine.
  - Owner: add a part type; set a part's limit.
  - Never: approve or reject a cost, make an invite code, ban a person, delete a floor or machine type for ever, remove an owner. A whole layout is still designed with `design_layout` (4.13).
  - For the manager, worker names are swapped for codes (`WORKER-1`) like technician names.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `INVALID_INPUT`, `ASSISTANT_BUSY` (too many questions), `ASSISTANT_UNAVAILABLE` (the AI did not answer)

#### `use_assistant_quota()` — called by the chatbot server

- **Returns:** `{ left_this_hour: number }`. Counts one question. At most 20 an hour and 60 a day for each person.
- **Errors:** `NOT_AUTHENTICATED`, `NOT_ALLOWED`, `ASSISTANT_BUSY`

---

## 5. Who Calls What

| Function | Worker (Mobile) | Technician (Mobile) | Manager (Web) | Owner (Web) |
|---|---|---|---|---|
| `get_my_profile` | yes | yes | yes | yes |
| `list_machines` | yes | no | yes | no |
| `list_machine_states` | yes | yes | yes | yes |
| `list_floor_seats` | no | yes | yes | yes |
| `create_report` | yes | no | no | no |
| `list_my_reports` | yes | no | no | no |
| `list_my_report_history` | yes | no | no | no |
| `assistant` (Edge Function) and `use_assistant_quota` | yes | yes | yes | yes |
| `list_reports` | no | no | yes | yes (read-only) |
| `get_report` | own | assigned | yes | yes |
| `list_technicians` | no | no | yes | no |
| `assign_technician` | no | no | yes | no |
| `list_my_jobs` | no | yes | no | no |
| `accept_job` | no | yes | no | no |
| `update_job_status` | no | yes | no | no |
| `get_owner_summary` | no | no | no | yes |
| `create_factory` | no | no | no | yes (a new account or an owner) |
| `list_my_factories`, `switch_factory`, `join_factory`, `list_factory_owners` | no | no | no | yes |
| `remove_factory_owner` | no | no | no | yes (the creator) |
| `check_invite_code` | before login | before login | before login | no (owners use no code) |
| `create_invite_code` | no | no | yes (worker codes with a free machine, and technician codes) | yes (manager codes) |
| `list_free_machines` | no | no | yes | no |
| `list_invite_codes` | no | no | yes (own codes) | yes (own codes) |
| `submit_expense` | no | yes (own jobs) | no | no |
| `list_my_expenses` | no | yes | no | no |
| `list_expenses` | no | no | yes | yes |
| `get_expense` | no | own | yes | yes |
| `decide_expense` | no | no | no | yes (approve only) |
| `list_expense_messages`, `send_expense_message` | no | no | yes (answers) | yes (asks) |
| `record_expense` | no | no | yes | no |
| `get_expense_limit` | no | no | no | yes |
| `set_expense_limit` | no | no | no | yes (single limit, not used for costs since 2026-11-30) |
| `list_part_types` | no | yes | yes | yes |
| `add_part_type` | no | no | no | yes |
| `set_part_limit` | no | no | no | yes |
| `start_plan_payment` | no | no | no | yes (waiting payment, free plan only) |
| `list_plan_payments` | no | no | no | yes |
| `get_part_limit_history` | no | no | no | yes |
| `apply_layout` | no | no | yes | no |
| `apply_worker_assignments` | no | no | yes | no |
| `design_layout` (Edge Function) | no | no | yes | no |
| `list_floors`, `list_machine_types`, `list_factory_machines`, `list_removed_floors`, `list_removed_machine_types`, `list_removed_machines`, `list_workers` | no | no | yes | yes |
| `add_floor`, `rename_floor`, `remove_floor`, `add_machine_type`, `rename_machine_type`, `remove_machine_type`, `add_machine`, `update_machine`, `remove_machine`, `restore_floor`, `restore_machine_type`, `restore_machine`, `delete_floor`, `delete_machine_type`, `delete_machine`, `set_worker_machine` | no | no | yes | no |

---

## 6. Error Codes

| Code | Plain meaning |
|---|---|
| `NOT_AUTHENTICATED` | The person is not logged in (or the login has expired). |
| `WRONG_PLATFORM` | The person's role belongs to the other app (for example a manager logging in on the phone app). |
| `NOT_ALLOWED` | The person's role may not do this. |
| `NOT_FOUND` | The machine, report, or technician does not exist, or the person may not see it. |
| `INVALID_INPUT` | An input is missing, empty, too long, or not one of the allowed values. |
| `TECHNICIAN_BUSY` | The chosen technician already has an unfinished job. |
| `REPORT_ALREADY_ASSIGNED` | The report already has a technician. |
| `JOB_NOT_ACCEPTED` | The technician must accept the job before changing its status. |
| `JOB_ALREADY_ACCEPTED` | The technician already accepted this job. |
| `INVALID_STATUS_CHANGE` | That status move is not allowed (backwards, or the report is already resolved). |
| `MACHINE_TAKEN` | The machine already belongs to a worker, or an unused worker code holds it. (Section 4.7, added 2026-12-03) |
| `INVALID_CODE` | The invite code is wrong, already used, or expired. |
| `NAME_TAKEN` | That floor number, name or machine code is already used. (Section 4.9) |
| `SEAT_TAKEN` | Another machine stands on that seat of that floor. (Section 4.9) |
| `FLOOR_NOT_EMPTY` | The floor still has machines. (Section 4.9) |
| `MACHINE_TYPE_IN_USE` | A machine still has that type. (Section 4.9) |
| `MACHINE_HAS_OPEN_REPORT` | The machine has an unfinished report. (Section 4.9) |
| `MACHINE_HAS_HISTORY` | The machine was reported before, so it can never be deleted for ever. (Section 4.9) |
| `NOT_REMOVED` | Only something already removed can be deleted for ever. (Section 4.9) |
| `USER_LIMIT_REACHED` | The factory is on the free plan and holds as many people (with unused invite codes) as the plan allows. (Section 2.8) |
| `ALREADY_ON_PAID_PLAN` | The factory is already on the paid plan, so there is nothing to pay for. (Section 4.15) |
| `ASSISTANT_BUSY` | Too many questions to the chatbot. Try again later. (Section 4.11) |
| `ASSISTANT_UNAVAILABLE` | The chatbot cannot answer right now. (Section 4.11) |
| `EMAIL_TAKEN` | That email already has an account. (Both sign-up codes live in their own list, `SIGN_UP_ERROR_CODES`, until both apps have their sentences. Read them with `getApiErrorCode`.) |
| `EXPENSE_NOT_APPROVED` | Only an approved expense can be recorded. (Section 4.8) |
| `EXPENSE_ALREADY_DECIDED` | The expense is not waiting for the owner any more, so it cannot be approved or talked about. (Section 4.8) |
| `EXPENSE_ALREADY_RECORDED` | The manager already recorded this expense. (Section 4.8) |
| `ACCOUNT_BANNED` | The person was banned by a manager or owner. Every function that needs a login answers with this. (Section 4.16) |

The four expense codes live in their own list, `EXPENSE_ERROR_CODES` (read them with `getApiErrorCode`), until both apps have their sentences.

These codes live in `packages/shared/src/errors.ts`.

---

## 7. Live Updates and Alerts

- **Realtime (live updates):** the apps subscribe to changes on `reports`. A new report, a new assignment, and every status change reach the worker, technician, manager, and owner who are allowed to see that report, within 5 seconds.
- **Machine states:** the apps may also subscribe to changes on `machine_states` (every logged-in person may read it). A new report, an assignment, a start and a resolve change a machine's state, and the change reaches every open map within 5 seconds. The table holds only a machine id, one of four words and the factory id, and a person gets only the rows of their own factory.
- **Technician availability** changes whenever a job is assigned or resolved. The manager's screen must refresh the free/busy list when a report changes.
- **Expenses:** apps may also subscribe to changes on `expenses` (a new question or answer changes the cost too). The technician (own ones), the manager and the owner receive them, so the manager sees the owner's decision without a refresh.
- **Push notifications** are not in the MVP. In-app live updates are enough.

---

## 8. Decisions and Open Questions

### Decided while writing this contract (confirmed by Sakib on 2026-10-18)

1. **Accepting a job does not change the status.** `accept_job` sets `accepted_at`; the status stays `waiting` until the technician moves it to `in_progress`. This keeps the "3 statuses only" rule from the design system.
2. **The queue is not a status.** A queued report is `waiting` with no technician.
3. **One factory in the MVP.** *(Changed on 2026-12-11: many factories now share the system, see section 2.8. Still no function takes a factory id.)*
4. **No auto-assign.** When a technician becomes free, the manager assigns the next queued report by hand.

### Decided for expenses (by Sakib, 2026-11-26)

- Expenses and owner approval are the **second step** and start now.
- **Photos are not required** (changed 2026-11-30; they were required on 2026-11-26).
- **Before the owner sets a limit, every expense waits for the owner.**
- **A rejected expense stays**, and the technician may send a new one. *(Changed on 2026-12-24: the owner no longer rejects. The owner asks questions, the manager answers, then the owner approves. Old rejected costs stay readable.)*

### Decided for part limits (by Sakib, 2026-11-30)

- Each **part type** has its own limit. This replaces the single limit for new costs.
- The part types are a fixed list that **only the owner** can add to. One cost has **one** part.
- The owner may change a limit **as often as needed**, and **every change is kept**.

### Answered (by Sakib, 2026-10-18)

- **How do accounts and roles get created?** *(Changed on 2026-10-19; it was "by hand only" on 2026-10-18.)* People **sign up with an invite code** (section 4.7). The owner makes manager codes, and a manager makes worker and technician codes. The code decides the role. A code works once and expires after 7 days. There is no email confirmation. **Owner accounts** are still made by hand by Sakib. The earlier idea of functions named `sign_up`, `create_manager_code` and `list_manager_codes` became `check_invite_code`, `create_invite_code` and `list_invite_codes`, plus the helper `signUpWithCode`. *(Changed on 2026-12-11: registering a new factory also makes its owner, section 4.10.)*
- **How is the code enforced?** By a guard in the database that runs at sign-up and refuses any sign-up without a good code. A small function, `check_invite_code`, lets the apps ask first, so they can show a clear `INVALID_CODE` message.
- **Bangla names for people and machines** (accepted 2026-10-19, built 2026-10-20). Optional fields `display_name_bn` and `name_bn`, `null` when nobody wrote one (see section 3). A person types them: at sign-up there is an **optional "name in Bangla" box** (`fullNameBn` in `signUpWithCode`, saved as `display_name_bn` by the sign-up guard; longer than 80 letters is refused with `INVALID_INPUT`). A pre-approved account can carry one too. Machines get theirs from Sakib. Nothing is translated automatically.
- **Where do the machines come from?** Typed in by hand as test data (`supabase/seed.sql`). No function adds machines in the MVP.
- **Can a manager reassign a report** after it was assigned? **No**, not in the MVP.
- **Which status moves are allowed for a technician?** Any forward move after the job is accepted: `waiting` to `in_progress` to `resolved`, and also straight from `waiting` to `resolved`. Backwards moves and repeats give `INVALID_STATUS_CHANGE`.
- **One unfinished job per technician.** The database enforces it, so a second assignment gives `TECHNICIAN_BUSY` even if two managers try at the same moment.

### Still open (the team must answer before the related step)

- **Word list (plan step ★3):** the exact Bangla and English words for the three statuses and the free/busy labels are still to be agreed.

---

## 9. How This File Will Be Used

1. Rubaiya and Mithi build screens against **fake data** that has exactly the shapes in Section 3.
2. Sakib builds the real functions to match Sections 4 and 6.
3. In Round 4 (★4), the apps swap fake data for real calls. Nothing should need renaming, because the names are already agreed here.
4. Database tests check every function against this file.
