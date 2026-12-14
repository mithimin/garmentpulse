// supabase/tests/real_client.check.ts
//
// "Real client" check for the backend. Run by hand, on purpose.
//
// What it does, in plain words:
//   api_rules_check.sql pretends to be each person INSIDE the database. This
//   file does it the way the real apps do: it logs in with email and password
//   through the real login service, then calls the backend through
//   `createApi(...)` from packages/shared (the same helpers Rubaiya and Mithi
//   use). It proves that:
//     1. the real login works for all 5 test accounts,
//     2. the shared helpers work with the real Supabase library,
//     3. wrong roles are refused,
//     4. a new report reaches the manager's screen within 5 seconds
//        (FR-01, the "5-second rule"),
//     5. live updates respect the security rules: a technician who is not on
//        the report does NOT receive it,
//     6. SIGN-UP WITH INVITE CODES works through the real login service: the
//        owner and a manager make codes, pretend new people sign up with
//        them with `signUpWithCode`, and every cheat is refused (a used code,
//        the wrong app, a made-up code, the same email twice, no code at all,
//        and a role typed into the sign-up form),
//     7. EXPENSES work through the real services: real photo uploads into the
//        private box, wrong files refused, the owner's approval, the manager's
//        record, and who may open a photo,
//     8. TWO FACTORIES stay apart (GP-70): a brand new factory sees nothing of
//        the first one, also not through live updates. (The full wall test of
//        every table and function is factory_walls_check.sql.)
//
// HOW TO RUN (on your own computer; nothing secret is ever saved in a file)
//   1. In your terminal, type the values. `read -s` hides what you type and
//      keeps passwords out of your command history:
//
//        export GP_SUPABASE_URL="https://<your-project-id>.supabase.co"
//        export GP_SUPABASE_ANON_KEY="<the public anon key>"
//        read -s "GP_PW_NILA?Nila password: "     && export GP_PW_NILA
//        read -s "GP_PW_TARIQ?Tariq password: "   && export GP_PW_TARIQ
//        read -s "GP_PW_HASAN?Hasan password: "   && export GP_PW_HASAN
//        read -s "GP_PW_FARHAN?Farhan password: " && export GP_PW_FARHAN
//        read -s "GP_PW_OWNER?Owner password: "   && export GP_PW_OWNER
//        read -s "GP_PW_ADMIN?Admin password: "   && export GP_PW_ADMIN
//
//      The admin is the test admin admin@example.com (make it once with
//      `node scripts/make-admin.mjs`).
//
//   2. From the top folder of the project:
//
//        npx vitest run --config supabase/tests/vitest.real.config.mts
//
//   If a value is missing, the whole check is skipped with a clear message.
//   Never put the service-role (secret) key anywhere near this file.
//
// WHAT IT LEAVES BEHIND
//   Each run creates ONE real report (description starts with
//   "Real client check") and does not remove it. It stays waiting in the
//   queue. Delete the leftovers with this line in the Supabase SQL Editor:
//
//        delete from public.reports where description like 'Real client check%';
//
//   The sign-up part also leaves pretend accounts (realcheck-...@example.com)
//   and invite codes. At the end of the run it prints the exact lines to
//   delete them. Sign-up must be switched ON in the Supabase dashboard
//   (Authentication, Email, with email confirmation OFF) for this part.
//
//   The two-factories part leaves one pretend factory with two accounts. The
//   lines to delete it are printed at the end of the run.
//
//   The expense part leaves one expense, two photos and two Needles limits
//   behind. supabase/reset_demo_data.sql removes the first and the last; delete
//   the photos in the dashboard under Storage > expense-photos. Run the reset
//   BEFORE any line that deletes reports: a report with an expense is protected.
//
// Owned by Sakib. It is never run by `npm run check` or by CI.

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ApiError,
  createApi,
  signUpFactory,
  signUpWithCode,
  type Api,
  type Role,
} from '@garmentpulse/shared';

const URL = process.env.GP_SUPABASE_URL;
const ANON_KEY = process.env.GP_SUPABASE_ANON_KEY;

/** The five test accounts: email, the password variable to read, and the role we expect. */
const PEOPLE = {
  nila: { email: 'nila@example.com', passwordVar: 'GP_PW_NILA', role: 'worker' },
  tariq: { email: 'tariq@example.com', passwordVar: 'GP_PW_TARIQ', role: 'technician' },
  hasan: { email: 'hasan@example.com', passwordVar: 'GP_PW_HASAN', role: 'technician' },
  farhan: { email: 'farhan@example.com', passwordVar: 'GP_PW_FARHAN', role: 'manager' },
  owner: { email: 'owner@example.com', passwordVar: 'GP_PW_OWNER', role: 'owner' },
} as const satisfies Record<string, { email: string; passwordVar: string; role: Role }>;

type PersonName = keyof typeof PEOPLE;

const missing = [
  ['GP_SUPABASE_URL', URL],
  ['GP_SUPABASE_ANON_KEY', ANON_KEY],
  ...Object.values(PEOPLE).map((p) => [p.passwordVar, process.env[p.passwordVar]] as const),
  ['GP_PW_ADMIN', process.env.GP_PW_ADMIN] as const,
]
  .filter(([, value]) => !value)
  .map(([name]) => name);

if (missing.length > 0) {
  console.warn(
    `\nReal client check SKIPPED. These values are not set: ${missing.join(', ')}.\n` +
      'See the steps at the top of supabase/tests/real_client.check.ts.\n',
  );
}

/** The failure code of a call that must fail (for example NOT_ALLOWED). */
async function codeOf(call: Promise<unknown>): Promise<string> {
  try {
    await call;
  } catch (error) {
    if (error instanceof ApiError) return error.code;
    throw error;
  }
  return 'NO_ERROR';
}

describe.skipIf(missing.length > 0)('real client check', () => {
  const clients = {} as Record<PersonName, SupabaseClient>;
  const apis = {} as Record<PersonName, Api>;
  const description = `Real client check ${new Date().toISOString()}`;
  let newReportId = '';

  /** A client that behaves like an app: no saved session, no background refresh. */
  function newClient(): SupabaseClient {
    return createClient(URL!, ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  beforeAll(async () => {
    for (const name of Object.keys(PEOPLE) as PersonName[]) {
      const person = PEOPLE[name];
      const client = newClient();
      const { error } = await client.auth.signInWithPassword({
        email: person.email,
        password: process.env[person.passwordVar]!,
      });
      if (error) {
        // "Invalid API key" means the public anon key is wrong, not the password.
        const hint = /api key/i.test(error.message)
          ? 'The public anon key looks wrong: check GP_SUPABASE_ANON_KEY (the full long key, no spaces, not the secret key).'
          : `Check ${person.passwordVar}, or reset that password in the dashboard.`;
        throw new Error(`Could not log in as ${person.email} (${error.message}). ${hint}`);
      }
      clients[name] = client;
      apis[name] = createApi(client);
    }
  });

  afterAll(async () => {
    await Promise.all(Object.values(clients).map((client) => client.removeAllChannels()));
    await Promise.all(Object.values(clients).map((client) => client.auth.signOut()));
    if (newReportId) {
      console.log(
        `\nThis run left one waiting report (id ${newReportId}). Delete leftovers in the SQL Editor:\n` +
          `  delete from public.reports where description like 'Real client check%';\n`,
      );
    }
  });

  describe('login and roles', () => {
    for (const name of Object.keys(PEOPLE) as PersonName[]) {
      it(`${PEOPLE[name].email} logs in and gets role ${PEOPLE[name].role}`, async () => {
        const profile = await apis[name].getMyProfile();
        expect(profile.email).toBe(PEOPLE[name].email);
        expect(profile.role).toBe(PEOPLE[name].role);
      });
    }

    it('somebody who is not logged in is refused', async () => {
      const code = await codeOf(createApi(newClient()).listReports());
      expect(code).not.toBe('NO_ERROR');
    });
  });

  describe('wrong roles are refused', () => {
    it('a worker cannot list all reports', async () => {
      expect(await codeOf(apis.nila.listReports())).toBe('NOT_ALLOWED');
    });

    it('a worker cannot assign a technician', async () => {
      expect(await codeOf(apis.nila.assignTechnician('x', 'y'))).toBe('NOT_ALLOWED');
    });

    it('a technician cannot create a report', async () => {
      const machines = await apis.nila.listMachines();
      expect(await codeOf(apis.tariq.createReport(machines[0].id, 'not allowed'))).toBe(
        'NOT_ALLOWED',
      );
    });

    it('the owner cannot assign (read-only)', async () => {
      expect(await codeOf(apis.owner.assignTechnician('x', 'y'))).toBe('NOT_ALLOWED');
    });
  });

  describe('reading', () => {
    it('a worker sees the machine list', async () => {
      const machines = await apis.nila.listMachines();
      expect(machines.map((m) => m.name)).toContain('Sewing machine 01');
    });

    it('people and machines carry the optional Bangla name fields (empty means null)', async () => {
      const machines = await apis.nila.listMachines();
      expect(machines.length).toBeGreaterThan(0);
      for (const machine of machines) {
        expect(machine).toHaveProperty('name_bn');
        expect(machine).toHaveProperty('code');
        expect(machine).toHaveProperty('seat');
        expect(machine).toHaveProperty('floor');
      }
      const profile = await apis.nila.getMyProfile();
      expect(profile).toHaveProperty('display_name_bn');
    });

    it('the manager sees the technicians with free or busy', async () => {
      const technicians = await apis.farhan.listTechnicians();
      const names = technicians.map((t) => t.display_name);
      expect(names).toContain('Tariq Hasan');
      expect(names).toContain('Hasan Ali');
      for (const t of technicians) expect(['free', 'busy']).toContain(t.availability);
    });

    it('the owner sees the three count boxes', async () => {
      const summary = await apis.owner.getOwnerSummary();
      expect(Object.keys(summary).sort()).toEqual(['in_progress', 'resolved', 'waiting']);
    });
  });

  describe('live updates and the 5-second rule', () => {
    it('a new report reaches the manager within 5 seconds, and not an unrelated technician', async () => {
      // A worker may report only for their OWN machine.
      const machineId = (await apis.nila.getMyProfile()).machine!.id;

      let managerHeardAt = 0;
      let technicianHeard = false;
      let workerHeard = false;

      /**
       * Listen for new rows on `reports` and return once the channel is ready.
       * It prints what it sees (the channel status and any change it receives)
       * so that, if no change arrives, the printout shows where it got stuck.
       */
      const listen = async (label: string, client: SupabaseClient, onRow: () => void) => {
        // Make sure the live-update connection carries this person's login.
        const { data } = await client.auth.getSession();
        await client.realtime.setAuth(data.session!.access_token);

        await new Promise<void>((resolve, reject) => {
          client
            .channel(`check-${label}-${Math.random().toString(36).slice(2)}`)
            .on(
              'postgres_changes',
              { event: 'INSERT', schema: 'public', table: 'reports' },
              (payload) => {
                const row = payload.new as { description?: string };
                console.log(`  [${label}] received a new report: "${row.description}"`);
                if (row.description === description) onRow();
              },
            )
            .subscribe((status, error) => {
              console.log(`  [${label}] live-update channel status: ${status}`);
              if (status === 'SUBSCRIBED') resolve();
              if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
                reject(new Error(`Live updates failed: ${status} ${error?.message ?? ''}`));
              }
            });
        });
      };

      await listen('manager', clients.farhan, () => {
        managerHeardAt = Date.now();
      });
      await listen('technician', clients.tariq, () => {
        technicianHeard = true;
      });
      // A control: the worker who creates the report may always see her own report.
      await listen('worker', clients.nila, () => {
        workerHeard = true;
      });

      // "SUBSCRIBED" can arrive a moment before Supabase really starts sending
      // changes, so let the three listeners settle before the report is made.
      await new Promise((resolve) => setTimeout(resolve, 2000));

      const sentAt = Date.now();
      const report = await apis.nila.createReport(machineId, description);
      newReportId = report.id;

      expect(report.status).toBe('waiting');
      expect(report.technician).toBeNull();

      // Wait up to 5 seconds for the manager to hear about it.
      while (managerHeardAt === 0 && Date.now() - sentAt < 5000) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      const seconds = managerHeardAt === 0 ? Infinity : (managerHeardAt - sentAt) / 1000;
      console.log(`Manager heard about the new report after ${seconds} seconds.`);
      console.log(`The worker's own control listener heard it: ${workerHeard}`);
      expect(seconds).toBeLessThan(5);

      // Give a wrong listener a moment: Tariq has nothing to do with this report.
      await new Promise((resolve) => setTimeout(resolve, 2000));
      expect(technicianHeard).toBe(false);
    });

    it('the manager can read the new report, and so can the worker who made it', async () => {
      const managerList = await apis.farhan.listReports('waiting');
      expect(managerList.map((r) => r.id)).toContain(newReportId);

      const mine = await apis.nila.getReport(newReportId);
      expect(mine.description).toBe(description);
    });

    it('an unrelated technician cannot open that report', async () => {
      expect(await codeOf(apis.tariq.getReport(newReportId))).toBe('NOT_FOUND');
    });

    // Many factories (GP-67): the five test people share one factory, and the map
    // table only hands them rows of that factory. (A SECOND factory is tried in
    // "two factories stay apart" below.)
    it('the test people belong to one factory and only get its machine rows', async () => {
      const mine = (await apis.farhan.getMyProfile()).factory;
      expect(mine?.name).toBeTruthy();
      for (const name of ['nila', 'tariq', 'farhan', 'owner'] as const) {
        expect((await apis[name].getMyProfile()).factory).toEqual(mine);
        const { data, error } = await clients[name].from('machine_states').select('factory_id');
        expect(error).toBeNull();
        expect(data!.length).toBeGreaterThan(0);
        expect(data!.every((row) => row.factory_id === mine!.id)).toBe(true);
      }
    });

    // The worker machine map: every logged-in person can read the live state of every
    // machine (and nothing else), through list_machine_states() and through live updates.
    it('every logged-in person can read the machine states, with two keys only', async () => {
      for (const name of ['nila', 'tariq', 'farhan', 'owner'] as const) {
        const states = await apis[name].listMachineStates();
        expect(states.length).toBeGreaterThan(0);
        for (const row of states) {
          expect(Object.keys(row).sort()).toEqual(['machine_id', 'state']);
          expect(['ok', 'down', 'waiting', 'in_progress']).toContain(row.state);
        }
      }
    });

    it('a finished job changes the live machine state for an unrelated technician within 5 seconds', async () => {
      // Nila's machine has Tariq's job in progress (the seed) and the new report
      // from above. When Tariq finishes, the machine turns from in_progress to down.
      const machineId = (await apis.nila.getMyProfile()).machine!.id;
      const job = (await apis.tariq.listMyJobs()).find(
        (r) => r.machine.id === machineId && r.status === 'in_progress',
      );
      if (!job) {
        console.log(
          "  Tariq has no job in progress on Nila's machine (leftovers from an earlier run): skipped. Reset and seed first.",
        );
        return;
      }
      let heardAt = 0;

      const { data } = await clients.hasan.auth.getSession();
      await clients.hasan.realtime.setAuth(data.session!.access_token);
      await new Promise<void>((resolve, reject) => {
        clients.hasan
          .channel(`check-machine-states-${Math.random().toString(36).slice(2)}`)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'machine_states' },
            (payload) => {
              const row = payload.new as { machine_id?: string; state?: string };
              console.log(`  [machine map] ${row.machine_id} is now ${row.state}`);
              if (row.machine_id === machineId && row.state === 'down') heardAt = Date.now();
            },
          )
          .subscribe((status, error) => {
            console.log(`  [machine map] live-update channel status: ${status}`);
            if (status === 'SUBSCRIBED') resolve();
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              reject(new Error(`Live updates failed: ${status} ${error?.message ?? ''}`));
            }
          });
      });
      // "SUBSCRIBED" can arrive a moment before changes are really sent.
      await new Promise((resolve) => setTimeout(resolve, 2000));

      const sentAt = Date.now();
      await apis.tariq.updateJobStatus(job.id, 'resolved');
      while (heardAt === 0 && Date.now() - sentAt < 5000) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      const seconds = heardAt === 0 ? Infinity : (heardAt - sentAt) / 1000;
      console.log(`The machine map heard the new state after ${seconds} seconds.`);
      expect(seconds).toBeLessThan(5);

      const after = await apis.nila.listMachineStates();
      expect(after.find((row) => row.machine_id === machineId)?.state).toBe('down');
    });
  });

  // ---------------------------------------------------------------------------
  // Two factories stay apart (GP-70), through the REAL login and live updates
  // ---------------------------------------------------------------------------
  // A pretend NEW factory is registered, with its own manager. It must see nothing
  // of the first factory: not in lists, not in tables, and not as a live update.
  describe('two factories stay apart', () => {
    const stamp = Date.now().toString(36);
    const password = `Rc-${crypto.randomUUID()}`;
    const factoryName = `Real client check factory ${stamp}`;
    let ownerB: SupabaseClient;
    let managerB: SupabaseClient;
    let factoryA = '';
    let factoryB = '';

    beforeAll(async () => {
      factoryA = (await apis.farhan.getMyProfile()).factory!.id;

      // The team's test admin makes the factory and its pass key (GP-89).
      const admin = newClient();
      const signedIn = await admin.auth.signInWithPassword({
        email: 'admin@example.com',
        password: process.env.GP_PW_ADMIN ?? '',
      });
      expect(signedIn.error).toBeNull();
      const { key } = await createApi(admin).adminCreateFactory(factoryName);

      ownerB = newClient();
      const owner = await signUpFactory(ownerB, {
        factoryName,
        factoryKey: key,
        fullName: 'Pretend Owner B',
        email: `realcheck-factory-owner-${stamp}@example.com`,
        password,
      });
      factoryB = owner.factory!.id;

      managerB = newClient();
      const { code } = await createApi(ownerB).createInviteCode('manager');
      await signUpWithCode(managerB, {
        platform: 'web',
        fullName: 'Pretend Manager B',
        email: `realcheck-factory-manager-${stamp}@example.com`,
        password,
        code,
      });
    });

    afterAll(async () => {
      await Promise.all([ownerB, managerB].map((client) => client?.removeAllChannels()));
      const theirs = `(select id from public.factories where name = '${factoryName}')`;
      console.log(
        `\nThis run left a pretend factory behind. Delete it in the Supabase SQL Editor:\n` +
          `  begin;\n` +
          ['invite_codes', 'machine_states', 'machines', 'machine_types', 'factory_floors']
            .map((table) => `  delete from public.${table} where factory_id in ${theirs};\n`)
            .join('') +
          `  delete from auth.users where email like 'realcheck-factory-%-${stamp}@example.com';\n` +
          `  delete from public.part_types where factory_id in ${theirs};\n` +
          `  delete from public.factories where name = '${factoryName}';\n` +
          `  commit;\n`,
      );
    });

    it('the new factory is another factory, and starts with nothing', async () => {
      expect(factoryB).not.toBe(factoryA);
      const api = createApi(ownerB);
      expect(await api.listReports()).toEqual([]);
      expect(await api.listExpenses()).toEqual([]);
      expect(await api.listFactoryMachines()).toEqual([]);
      expect(await api.listWorkers()).toEqual([]);
      expect(await codeOf(api.getReport(newReportId))).toBe('NOT_FOUND');
      for (const table of ['reports', 'expenses', 'machine_states']) {
        const { data, error } = await ownerB.from(table).select('factory_id');
        expect(error).toBeNull();
        expect(data).toEqual([]);
      }
    });

    it('live updates of one factory never reach the other', async () => {
      type Heard = { table: string; factory_id?: string };
      const listen = async (client: SupabaseClient, heard: Heard[]) => {
        const { data } = await client.auth.getSession();
        await client.realtime.setAuth(data.session!.access_token);
        await new Promise<void>((resolve, reject) => {
          const channel = client.channel(`check-walls-${Math.random().toString(36).slice(2)}`);
          for (const table of ['reports', 'machine_states']) {
            // Only new and changed rows. A DELETE message is not filtered by
            // Supabase, but it carries nothing except a random id.
            for (const event of ['INSERT', 'UPDATE'] as const) {
              channel.on(
                'postgres_changes' as 'system',
                { event, schema: 'public', table },
                (payload: { new?: { factory_id?: string } }) => {
                  heard.push({ table, factory_id: payload.new?.factory_id });
                },
              );
            }
          }
          channel.subscribe((status, error) => {
            if (status === 'SUBSCRIBED') resolve();
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              reject(new Error(`Live updates failed: ${status} ${error?.message ?? ''}`));
            }
          });
        });
      };

      const heardA: Heard[] = [];
      const heardB: Heard[] = [];
      await listen(clients.farhan, heardA);
      await listen(managerB, heardB);
      await new Promise((resolve) => setTimeout(resolve, 2000));

      // Factory A: a new report, and a machine that is added and taken away again.
      const machineId = (await apis.nila.getMyProfile()).machine!.id;
      await apis.nila.createReport(machineId, `${description} (walls)`);
      const added = await apis.farhan.addMachine({
        name: `Real client check machine ${stamp}`,
        machineTypeId: (await apis.farhan.listMachineTypes())[0].id,
        floorNumber: (await apis.farhan.listFloors())[0].number,
      });
      await apis.farhan.removeMachine(added.id);
      await apis.farhan.deleteMachine(added.id);

      // Factory B: its own first machine, to prove that its listener works.
      const api = createApi(managerB);
      await api.addFloor(1);
      const type = await api.addMachineType('Pretend type');
      await api.addMachine({ name: 'Pretend machine', machineTypeId: type.id, floorNumber: 1 });

      await new Promise((resolve) => setTimeout(resolve, 5000));

      expect(heardA.some((h) => h.table === 'reports')).toBe(true);
      expect(heardB.some((h) => h.factory_id === factoryB)).toBe(true);
      expect(heardA.filter((h) => h.factory_id !== factoryA)).toEqual([]);
      expect(heardB.filter((h) => h.factory_id !== factoryB)).toEqual([]);
    });
  });

  // ---------------------------------------------------------------------------
  // Sign-up with invite codes, through the REAL login service
  // ---------------------------------------------------------------------------
  // The owner and a manager make codes; pretend new people (realcheck-...@example.com)
  // sign up with them; and every cheat is tried. Each run leaves a few pretend
  // accounts and codes behind; the cleanup lines are printed at the end.
  describe('sign-up with invite codes', () => {
    const stamp = Date.now().toString(36);
    const emailOf = (name: string) => `realcheck-${name}-${stamp}@example.com`;
    // A throw-away password for the pretend people (they are deleted afterwards).
    const password = `Rc-${crypto.randomUUID()}`;
    const madeCodes: string[] = [];
    const codes = {} as Record<'worker' | 'worker2' | 'technician' | 'manager', string>;
    let workerMachineId = '';
    let workerClient: SupabaseClient;

    const CODE_SHAPE = /^[A-HJ-NP-Z2-9]{10}$/;

    /** True when a login with the pretend password fails (= no such account). */
    async function loginFails(email: string): Promise<boolean> {
      const { error } = await newClient().auth.signInWithPassword({ email, password });
      return error !== null;
    }

    afterAll(() => {
      console.log(
        `\nThis run left pretend sign-ups behind. Delete them in the Supabase SQL Editor:\n` +
          `  delete from auth.users where email like 'realcheck-%-${stamp}@example.com';\n` +
          (madeCodes.length > 0
            ? `  delete from public.invite_codes where code in (${madeCodes.map((c) => `'${c}'`).join(', ')});\n`
            : ''),
      );
    });

    it('the manager makes worker and technician codes, and the owner makes a manager code', async () => {
      // A worker code names a FREE machine (the manager picks it).
      const free = await apis.farhan.listFreeMachines();
      expect(free.length).toBeGreaterThanOrEqual(2);
      workerMachineId = free[0].id;
      const worker = await apis.farhan.createInviteCode('worker', free[0].id);
      const worker2 = await apis.farhan.createInviteCode('worker', free[1].id);
      const technician = await apis.farhan.createInviteCode('technician');
      const manager = await apis.owner.createInviteCode('manager');

      codes.worker = worker.code;
      codes.worker2 = worker2.code;
      codes.technician = technician.code;
      codes.manager = manager.code;
      madeCodes.push(worker.code, worker2.code, technician.code, manager.code);

      for (const made of [worker, worker2, technician, manager]) {
        expect(made.code).toMatch(CODE_SHAPE);
      }
      expect([worker.role, worker2.role, technician.role, manager.role]).toEqual([
        'worker',
        'worker',
        'technician',
        'manager',
      ]);
    });

    it('a visitor who is not logged in can check a code, even in small letters', async () => {
      const visitor = createApi(newClient());
      expect((await visitor.checkInviteCode(codes.worker)).role).toBe('worker');
      expect((await visitor.checkInviteCode(` ${codes.worker.toLowerCase()} `)).role).toBe(
        'worker',
      );
    });

    it('a new worker signs up on the phone with a worker code, and is logged in right away', async () => {
      workerClient = newClient();
      const profile = await signUpWithCode(workerClient, {
        platform: 'mobile',
        fullName: 'Real Check Worker',
        email: emailOf('worker'),
        password,
        code: codes.worker.toLowerCase(),
      });

      expect(profile.role).toBe('worker');
      expect(profile.display_name).toBe('Real Check Worker');
      // The worker got the machine the manager picked with the code.
      expect(profile.machine?.id).toBe(workerMachineId);
      expect(profile.email).toBe(emailOf('worker'));
      expect(await createApi(workerClient).listMyReports()).toEqual([]);
    });

    it("the new worker still cannot do a manager's job or make codes", async () => {
      const api = createApi(workerClient);
      expect(await codeOf(api.listReports())).toBe('NOT_ALLOWED');
      expect(await codeOf(api.createInviteCode('worker'))).toBe('NOT_ALLOWED');
    });

    it('a used code cannot be used again, and no account is created', async () => {
      const failure = await codeOf(
        signUpWithCode(newClient(), {
          platform: 'mobile',
          fullName: 'Second Person',
          email: emailOf('second'),
          password,
          code: codes.worker,
        }),
      );
      expect(failure).toBe('INVALID_CODE');
      expect(await loginFails(emailOf('second'))).toBe(true);
    });

    it('a manager code on the phone app is refused (WRONG_PLATFORM) and nothing is created', async () => {
      const failure = await codeOf(
        signUpWithCode(newClient(), {
          platform: 'mobile',
          fullName: 'Wrong App',
          email: emailOf('wrongapp'),
          password,
          code: codes.manager,
        }),
      );
      expect(failure).toBe('WRONG_PLATFORM');
      expect(await loginFails(emailOf('wrongapp'))).toBe(true);
    });

    it('a worker code on the website is refused (WRONG_PLATFORM), and the code stays unused', async () => {
      const failure = await codeOf(
        signUpWithCode(newClient(), {
          platform: 'web',
          fullName: 'Wrong App',
          email: emailOf('wrongweb'),
          password,
          code: codes.worker2,
        }),
      );
      expect(failure).toBe('WRONG_PLATFORM');
      expect((await createApi(newClient()).checkInviteCode(codes.worker2)).role).toBe('worker');
    });

    it('a made-up code is refused', async () => {
      const failure = await codeOf(
        signUpWithCode(newClient(), {
          platform: 'mobile',
          fullName: 'Made Up',
          email: emailOf('madeup'),
          password,
          code: 'ABCDEFGHJK',
        }),
      );
      expect(failure).toBe('INVALID_CODE');
      expect(await loginFails(emailOf('madeup'))).toBe(true);
    });

    it('the same email cannot sign up twice (EMAIL_TAKEN), and the code stays unused', async () => {
      const failure = await codeOf(
        signUpWithCode(newClient(), {
          platform: 'mobile',
          fullName: 'Same Email',
          email: emailOf('worker'),
          password,
          code: codes.worker2,
        }),
      );
      expect(failure).toBe('EMAIL_TAKEN');
      expect((await createApi(newClient()).checkInviteCode(codes.worker2)).role).toBe('worker');
    });

    it('signing up straight with Supabase and no code is refused, whatever role is typed', async () => {
      const { error } = await newClient().auth.signUp({
        email: emailOf('nocode'),
        password,
        options: { data: { display_name: 'No Code', role: 'manager' } },
      });
      expect(error).not.toBeNull();
      expect(await loginFails(emailOf('nocode'))).toBe(true);
    });

    it('a role typed into the sign-up is ignored: the code decides', async () => {
      const sneaky = newClient();
      const { data, error } = await sneaky.auth.signUp({
        email: emailOf('tech'),
        password,
        options: {
          data: { invite_code: codes.technician, display_name: 'Real Check Tech', role: 'owner' },
        },
      });
      expect(error).toBeNull();
      expect(data.session).not.toBeNull();

      const profile = await createApi(sneaky).getMyProfile();
      expect(profile.role).toBe('technician');
      expect(profile.display_name).toBe('Real Check Tech');
    });

    it("the manager's list no longer shows the used codes, only the unused one", async () => {
      const listed = (await apis.farhan.listInviteCodes()).map((c) => c.code);
      expect(listed).not.toContain(codes.worker);
      expect(listed).not.toContain(codes.technician);
      expect(listed).toContain(codes.worker2);
    });

    it('a new person can give an optional Bangla name at sign-up, and it is saved', async () => {
      const bnClient = newClient();
      const profile = await signUpWithCode(bnClient, {
        platform: 'mobile',
        fullName: 'Real Check Bangla',
        fullNameBn: 'রিয়েল চেক',
        email: emailOf('bn'),
        password,
        code: codes.worker2,
      });
      expect(profile.display_name).toBe('Real Check Bangla');
      expect(profile.display_name_bn).toBe('রিয়েল চেক');
    });
  });

  // ---------------------------------------------------------------------------
  // Expenses and the owner's approval, through the REAL database and storage
  // ---------------------------------------------------------------------------
  // The database check uses pretend photo rows. This part uploads real files, so
  // it proves the size limit, the file types and who may open a photo. It uses
  // the shared toolbox (createApi), exactly like the apps.
  describe('factory layout (changes nothing in the end)', () => {
    it('the manager builds, removes, brings back and deletes a machine', async () => {
      const stamp = Date.now().toString(36);
      const used = [
        ...(await apis.farhan.listFloors()),
        ...(await apis.farhan.listRemovedFloors()),
      ].map((f) => f.number);
      const free = Array.from({ length: 99 }, (_, i) => 99 - i).find((n) => !used.includes(n))!;
      await apis.farhan.addFloor(free, 'Real check floor');
      const type = await apis.farhan.addMachineType(`Check ${stamp}`);
      const machine = await apis.farhan.addMachine({
        name: `Real check machine ${stamp}`,
        machineTypeId: type.id,
        floorNumber: free,
        seat: 'A1',
      });
      expect((await apis.owner.listFactoryMachines()).map((m) => m.id)).toContain(machine.id);
      expect(await codeOf(apis.owner.removeMachine(machine.id))).toBe('NOT_ALLOWED');
      expect(await codeOf(apis.farhan.removeFloor(free))).toBe('FLOOR_NOT_EMPTY');
      expect(await codeOf(apis.farhan.deleteMachine(machine.id))).toBe('NOT_REMOVED');
      await apis.farhan.removeMachine(machine.id);
      expect((await apis.owner.listRemovedMachines()).map((m) => m.id)).toContain(machine.id);
      expect((await apis.farhan.restoreMachine(machine.id)).seat).toBe('A1');
      await apis.farhan.removeMachine(machine.id);
      await apis.farhan.deleteMachine(machine.id);
      await apis.farhan.removeMachineType(type.id);
      await apis.farhan.deleteMachineType(type.id);
      await apis.farhan.removeFloor(free);
      await apis.farhan.deleteFloor(free);
    });

    it('a worker gets her report history, and only a worker', async () => {
      const current = await apis.nila.listMyReports();
      const history = (await apis.nila.listMyReportHistory()).map((report) => report.id);
      for (const report of current) expect(history).toContain(report.id);
      expect(await codeOf(apis.farhan.listMyReportHistory())).toBe('NOT_ALLOWED');
    });
  });

  describe('expenses', () => {
    const BUCKET = 'expense-photos';
    // The smallest possible real PNG picture (one pixel).
    const PNG = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    );
    const folder = {} as Record<'hasan' | 'tariq' | 'nila', string>;
    const paths = { invoice: '', receipt: '' };
    let jobId = '';
    let expenseId = '';
    let partId = '';

    /** Try an upload and say whether the storage service accepted it. */
    async function uploads(who: PersonName, path: string, body = PNG, contentType = 'image/png') {
      const { error } = await clients[who].storage.from(BUCKET).upload(path, body, { contentType });
      return error === null;
    }

    /** Uploads one photo straight into storage, the way the phone does, and returns its path. */
    async function uploadPhoto(who: PersonName, ownerId: string): Promise<string> {
      const path = `${ownerId}/${crypto.randomUUID()}.png`;
      const { error } = await clients[who].storage
        .from(BUCKET)
        .upload(path, PNG, { contentType: 'image/png' });
      if (error) throw new Error(`Photo upload failed: ${error.message}`);
      return path;
    }

    /** True when this person can get a link to the photo AND the link really opens. */
    async function canOpen(client: SupabaseClient, path: string): Promise<boolean> {
      const { data, error } = await client.storage.from(BUCKET).createSignedUrl(path, 300);
      if (error || !data) return false;
      return (await fetch(data.signedUrl)).ok;
    }

    beforeAll(async () => {
      for (const name of ['hasan', 'tariq', 'nila'] as const) {
        folder[name] = (await apis[name].getMyProfile()).id;
      }
      // A job for Hasan: reported, assigned, accepted and started.
      const own = (await apis.nila.getMyProfile()).machine!;
      const report = await apis.nila.createReport(
        own.id,
        `Real client check (expense) ${new Date().toISOString()}`,
      );
      jobId = report.id;
      // Needs Hasan to be free: run the reset and the seed first.
      await apis.farhan.assignTechnician(jobId, folder.hasan);
      await apis.hasan.acceptJob(jobId);
      await apis.hasan.updateJobStatus(jobId, 'in_progress');
    });

    afterAll(async () => {
      // Finish the job so Hasan is free again.
      if (jobId) await apis.hasan.updateJobStatus(jobId, 'resolved').catch(() => undefined);
      console.log(
        `\nThis run left an expense, test photos and part limits behind.\n` +
          `  Run supabase/reset_demo_data.sql, then delete the photos under Storage > ${BUCKET}.\n`,
      );
    });

    it('a technician uploads real photos into his own folder (the storage rules for old photos still work)', async () => {
      paths.invoice = await uploadPhoto('hasan', folder.hasan);
      paths.receipt = await uploadPhoto('hasan', folder.hasan);
      expect(paths.invoice).not.toBe(paths.receipt);
      // Storage refuses a photo in someone else's folder.
      expect(await uploads('hasan', `${folder.tariq}/${crypto.randomUUID()}.png`)).toBe(false);
    });

    it('wrong uploads are refused: type, size, folder, person and overwriting', async () => {
      const mine = `${folder.hasan}/${crypto.randomUUID()}`;
      const tooBig = Buffer.alloc(5 * 1024 * 1024 + 1);
      expect(await uploads('hasan', `${mine}.png`, PNG, 'application/pdf')).toBe(false);
      expect(await uploads('hasan', `${mine}.png`, tooBig)).toBe(false);
      expect(await uploads('hasan', `${folder.tariq}/${crypto.randomUUID()}.png`)).toBe(false);
      expect(await uploads('nila', `${folder.nila}/${crypto.randomUUID()}.png`)).toBe(false);
      expect(await uploads('hasan', paths.receipt)).toBe(false);
      const { error } = await clients.hasan.storage
        .from(BUCKET)
        .upload(paths.receipt, PNG, { contentType: 'image/png', upsert: true });
      expect(error).not.toBeNull();
    });

    it('a cost over the limit waits, and the manager hears about it within 5 seconds', async () => {
      // The limit of ONE part decides. The owner can change it as often as needed.
      const parts = await apis.hasan.listPartTypes();
      partId = parts.find((p) => p.name === 'Needles')!.id;
      await apis.owner.setPartLimit(partId, 900);
      expect((await apis.owner.setPartLimit(partId, 100)).limit?.amount).toBe(100);
      const history = await apis.owner.getPartLimitHistory(partId);
      expect(history.slice(0, 2).map((row) => row.amount)).toEqual([100, 900]);
      expect(await codeOf(apis.farhan.setPartLimit(partId, 5))).toBe('NOT_ALLOWED');

      const { data } = await clients.farhan.auth.getSession();
      await clients.farhan.realtime.setAuth(data.session!.access_token);
      let heardAt = 0;
      await new Promise<void>((resolve, reject) => {
        clients.farhan
          .channel(`check-expenses-${Math.random().toString(36).slice(2)}`)
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'expenses' }, () => {
            heardAt = Date.now();
          })
          .subscribe((status, error) => {
            if (status === 'SUBSCRIBED') resolve();
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              reject(new Error(`Live updates failed: ${status} ${error?.message ?? ''}`));
            }
          });
      });
      await new Promise((resolve) => setTimeout(resolve, 2000));

      const sentAt = Date.now();
      const expense = await apis.hasan.submitExpense({
        reportId: jobId,
        partTypeId: partId,
        amount: 500,
        reason: 'Real client check part',
      });
      expenseId = expense.id;
      expect(expense.status).toBe('waiting');

      while (heardAt === 0 && Date.now() - sentAt < 5000) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      expect(heardAt).toBeGreaterThan(0);
    });

    it('the manager is blocked until the owner approves, then records it', async () => {
      expect(await codeOf(apis.farhan.recordExpense(expenseId))).toBe('EXPENSE_NOT_APPROVED');
      expect((await apis.owner.decideExpense(expenseId, 'approved')).status).toBe('approved');
      const recorded = await apis.farhan.recordExpense(expenseId);
      expect(recorded.recorded_at).not.toBeNull();
      // Every list shows it to the right people.
      expect((await apis.hasan.listMyExpenses()).map((e) => e.id)).toContain(expenseId);
      expect((await apis.farhan.listExpenses('approved')).map((e) => e.id)).toContain(expenseId);
      expect((await apis.owner.getExpense(expenseId)).amount).toBe(500);
    });

    it('the technician, the manager and the owner can open the receipt photo', async () => {
      for (const name of ['hasan', 'farhan', 'owner'] as const) {
        expect(await canOpen(clients[name], paths.receipt)).toBe(true);
      }
    });

    it('a worker, another technician and a visitor cannot open it', async () => {
      for (const client of [clients.nila, clients.tariq, newClient()]) {
        expect(await canOpen(client, paths.receipt)).toBe(false);
      }
      const { data } = newClient().storage.from(BUCKET).getPublicUrl(paths.receipt);
      expect((await fetch(data.publicUrl)).ok).toBe(false);
    });
  });
});
