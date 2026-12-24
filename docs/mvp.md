# GarmentPulse - MVP Plan

**Project:** GarmentPulse
**Course:** CSE327, Group 2
**Document purpose:** This file explains, in simple words, **which features** go into the first working version (the MVP), **which ones wait** for later, and **in what order** we build them. Anyone reading it later should know what the MVP is and why, without asking the team.

**Related documents:**

- [prd.md](prd.md) - **what** the full app should do (all features, including the ones cut here).
- [architecture.md](architecture.md) - **how** the app is built (technology and quality rules).
- [plan.md](plan.md) - **who** builds it and **when** (schedule and team).

---

## 1. What is the MVP?

The MVP is the **smallest version that still solves the first part of the main problem**: a machine breaks, a worker reports it, the manager sends a free technician, and the technician fixes it and updates the status.

If the MVP works end to end, the team has proof that the idea works. Everything else is added after that.

**The MVP goal in one sentence:**
> A worker reports a broken machine, the manager sends a free technician, the technician fixes it and updates the status, and the owner can watch it all.

---

## 2. Features in the MVP

Each feature below comes from [prd.md](prd.md). The number (for example FR-01) links back to the PRD.

### 2.1 Login, sign-up and roles (must have)

- Each person logs in with email and password.
- The app knows the role: **worker, technician, manager or owner**.
- Each role only sees and does what it is allowed to do. The server checks this, not only the app (see NFR-02 in [architecture.md](architecture.md)).
- A new person can **sign up**, but only with an **invite code**. The code decides their role, so nobody can choose a role for themselves:
  - The **owner** makes **manager** codes.
  - A **manager** makes **worker** and **technician** codes.
  - **Owner** accounts are never created by sign-up. Sakib makes them by hand. (Since several factories: see section 3.1, a new owner makes an account and creates the factory.)
- A code works **once** and **expires after 7 days**. A wrong, used or expired code is refused.
- A new person can log in **right away**. The MVP does not ask them to confirm their email.
- Workers and technicians sign up on the **phone app**. Managers sign up on the **website**.

### 2.2 Report a machine problem (FR-01)

- The worker picks the **machine** from a simple dropdown.
- **Added on 2026-11-22:** a worker works at **one machine** (our faculty said so). The phone's Home screen shows **only her own machine**, as a picture that changes colour with what is happening to it (running well, down, technician coming, being fixed), and a button to report a problem with it. The whole-factory map of the first idea (2026-11-14) is **not** on the worker's Home any more: the manager's Machine map on the website shows the whole factory. The dropdown stays as the simple way to report. The backend gives each worker an optional `machine` with her profile (`get_my_profile()`; one machine belongs to at most one worker and only a worker can have one) and `list_machine_states()` for the colour (see `docs/api-contract.md` sections 3 and 4.2). The colour list holds only a machine id and one of four words, never report text or names.
- The worker types a short **description** of the problem.
- The worker can see the **status** of their own reports (for example: waiting, in progress, resolved).

### 2.3 Manager dashboard and dispatch (FR-02)

- The manager sees **all reports** in one list. New reports show up live.
- The manager sees each technician as **free** or **busy**.
- The manager **assigns a free technician** to a report.
- If all technicians are busy, the report waits in a **queue**.

### 2.4 Technician job list and status (FR-03)

- The technician sees **jobs assigned to them**.
- The technician can **accept** a job and change its status (waiting, in progress, resolved).
- Each status change is visible to the **worker** and the **manager**.
- The technician can see their **past jobs**.

### 2.5 Owner view (read-only for reports)

- The owner logs in on the **web app**.
- The owner can **see all reports and their status**. This is for watching only.
- The owner web app has **three pages**:
  - **Dashboard:** a greeting and three count boxes (Waiting, In progress, Resolved).
  - **Reports:** a read-only list of all reports.
  - **Manager codes:** a button to make a one-time **manager invite code**, and the list of unused codes (see 2.1).
- The owner cannot approve, change or assign any report in the MVP. Making manager codes is the owner's only action that changes anything in the MVP. Approving **expenses** is added in the second step (see section 3.1).

### 2.6 Simple language support (section 5 of PRD)

- The app has **2 languages: Bangla and English**.
- The language **switch is small** and sits in the **top-right corner** of the app, on every screen. It is a small, simple button, not a big one.
- **Easy-to-tap buttons** (48 px tall on phones) and **simple dropdowns** for the main actions.
- **Colour-coded status** (for example: waiting = yellow, in progress = blue, resolved = green).

---

## 3. Features NOT in the MVP (for later)

These are in the full PRD but are **moved to later versions** to keep the first version small.

| Feature | PRD reference | Why it waits |
|---|---|---|
| Camera presence monitoring | FR-06 | Needs camera hardware and a detection service. It is also a paid-only feature. |
| Push notifications to phones | FR-05, FR-06 | Can start with in-app status updates only. |
| AI factory layout (an AI agent designs each factory's floors, rows, seats and machines by itself, from information about that factory) | FR-08 | It needs an AI service, a secret key and probably money. Changing the layout **by hand** is being built first (section 3.1), and the AI agent will later use the same database. |

### 3.1 Second step: being built now (decided 2026-11-26)

The MVP flow is built, so the team starts these features. They are **not** part of the MVP checklist in section 5, and the MVP must keep working while they are added. Nothing else in the table above has started.

| Feature | PRD reference | What it means |
|---|---|---|
| Repair cost receipt (was: invoice and receipt photos) | FR-04 | The technician sends a repair cost: the part, the amount and what it was for. The database saves the job's details with it. The manager records it. Photos are not needed (changed 2026-11-30). |
| Owner approval for big costs | FR-05 | The owner sets a limit **for each part type** and may change it as often as needed (every change is kept). A cost over its part's limit waits until the owner approves it. The owner may first ask the manager questions about it (changed 2026-12-24; rejecting was removed). |
| Simple AI chatbot: worker help with reporting, technician repair tips, manager and owner questions (added 2026-12-04 by Sakib and Mithi, moved from section 3) | FR-07 | The chatbot is built after the core flow works. Each role only gets answers about its own data. |
| Voice input for reports, Bangla and English (added 2026-12-04 by Sakib and Mithi, moved from section 3) | FR-01 | Typing still works. Voice is an extra way to report. |
| Factory layout by hand (added 2026-12-03) | FR-08 (hand editing only) | The **manager** adds, changes and removes floors, machine types and machines, and gives or takes away a worker's machine. The **owner** can look but not change. "Remove" only **hides**, and the manager can bring it back. Deleting for ever is a second step; a machine with any report can never be deleted. The AI agent is **not** part of this. |
| Several factories in one system (added 2026-12-11, moved from section 3) | Section 6 | Many factories share one system, and each sees only its own machines, reports, costs and people. An invite code decides the factory as well as the role. A new owner makes an account and then creates the factory (changed 2026-12-14). This replaces the rule that owner accounts are made only by hand. Tests must prove that one factory can never see another's data. The factory that exists now keeps all of its data. |
| Owner onboarding (added 2026-12-14, replaces the admin and pass keys of the same day) | Section 6 | A new owner makes an account with email and password, then creates the factory (name, location, phone) and becomes its owner. No admin is needed. |
| Several factories per owner, several owners per factory (added 2026-12-15) | Section 6 | An owner switches between their factories and creates more from one menu. The creator of a factory makes a one-time owner code, and a partner joins with the factory name and code. Only the creator adds or removes owners. Each factory has its own plan. |
| Free and paid plans (added 2026-12-11, moved from section 3) | Section 6, NFR-04 | Each factory has a plan, and free is the default. The database enforces the free plan's limits on users and history. The owner upgrades by paying on the website, in **test mode** (pretend money) first. Built after several factories, because a plan belongs to a factory. Camera presence monitoring is still in section 3. |

**Order for each feature:** (1) the function names in [api-contract.md](api-contract.md), (2) the database and its checks, (3) the shared toolbox and fake data, (4) the phone and website screens. The apps wait for step 3 before building on fake data, and for the database before using real data.

**Out of scope everywhere (already in PRD section 7):** stock, production planning, payroll, face recognition.

---

## 4. Build order

We build in this order so each step can be tested before the next one starts:

1. **Login and roles** - everyone can log in and see only their own screens.
2. **Report a problem** - worker creates a report, sees its status.
3. **Manager dashboard and dispatch** - manager sees reports, assigns free technicians, queue works.
4. **Technician jobs and status** - technician accepts jobs and updates status. Worker, manager and owner see the change.
5. **Owner view** - owner sees all reports and their status (read-only).
6. **Language switch and simple style** - Bangla / English switch in the top-right corner and colour status on every screen.

Test each step before moving on. Step 6 can run in parallel with steps 3 to 5 if needed.

---

## 5. Done means done (MVP checklist)

The MVP is finished when all of these are true:

- [ ] A worker can log in, report a machine problem, and see its status.
- [ ] The manager sees the report within **5 seconds** (see NFR and FR-01 in [prd.md](prd.md)).
- [ ] The manager can assign a free technician, and the report waits in a queue when all are busy.
- [ ] A technician can accept a job, change its status, and see past jobs.
- [ ] The owner can see all reports and their status on the web app, but cannot change any report.
- [ ] A worker cannot open owner or manager screens, even by typing the address.
- [ ] The owner can make a manager invite code, and a new manager can sign up with it and log in right away.
- [ ] A manager can make worker and technician invite codes, and a new worker or technician can sign up with one on the phone app.
- [ ] Sign-up is refused with a wrong, already used or expired code, and nobody can choose their own role.
- [ ] The main screens work in both Bangla and English.

---

## 6. Open decisions

These are not decided yet. The team should answer them before building the related step.

- **Platform for the first test:** Decided: the worker and technician mobile apps are tested on **both Android and iPhone**. The owner uses the web app, so there is no owner mobile app.
- **Voice input:** Changed on 2026-12-04 by Sakib and Mithi: voice input and the AI chatbot are now being built (section 3.1). Earlier decision: it waited for a later version.
- **Chatbot, invoice and receipt, owner approval:** Changed on 2026-12-04: the chatbot is now being built too (section 3.1). **Changed by Sakib on 2026-11-26:** invoice, receipt and owner approval are being built as the second step (section 3.1). Earlier history: **confirmed by Sakib on 2026-11-22:** invoice and receipt stay **out of the MVP** (Rubaiya asked). It needs an invoices table, storage for receipt photos, new functions and the owner's expense limit, which is too much new security work before the demo.
- **Sign-up:** Decided on 2026-10-19: sign-up with invite codes is **in the MVP** (see 2.1). The owner makes manager codes, a manager makes worker and technician codes, a code works once and expires after 7 days, and there is no email confirmation. Owner accounts are still made by hand.
- **Owner expense limit:** Changed on 2026-11-30: the owner sets **one limit for each part type** in the app (second step). A part with no limit waits for the owner. The amounts are the owner's choice.
- **Several factories and paid plans:** Decided on 2026-12-11: the team starts both (section 3.1).
- **Free plan user limit:** Decided on 2026-12-12: **25 people** in a factory (every role counts). Built in the database (task GP-65).
- **Free plan history:** Decided on 2026-12-12: **3 months**. Finished reports and costs older than that are hidden (not deleted) on the free plan. This follows [prd.md](prd.md) section 6, which gives 12 months to the **paid** version.
- **Payment company:** Not decided. The team must choose one that offers a test mode and open the test account.
- **Subscription price:** Still an estimate in [prd.md](prd.md) section 9. It must be confirmed before real payments.
