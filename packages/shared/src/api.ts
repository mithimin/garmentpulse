// packages/shared/src/api.ts
//
// Ready-made, typed wrappers for the backend functions in docs/api-contract.md
// (section 4). Instead of typing function names by hand, an app writes:
//
//     const api = createApi(supabase);
//     const reports = await api.listMyReports();
//
// Why this file exists:
//   * The exact function names and input names live in ONE place, so a typo
//     cannot sneak into an app.
//   * Every call returns the shapes from types.ts.
//   * Every failure becomes an `ApiError` with a known `code` (see errors.ts).
//     The app turns the code into a friendly sentence. It never shows the raw code.
//
// It does not need the Supabase library. It only needs something with an
// `rpc(name, args)` method, which is exactly what the Supabase client has.
// The apps write no other backend calls: they never touch tables directly
// (docs/api-contract.md section 2.1).
//
// If a function in the contract changes, change it here too. Owned by Sakib.

import { toEnglishDigits } from './phone';
import type { LayoutApplied, LayoutProposal } from './layoutDesign';
import { getApiErrorCode, UNKNOWN_ERROR, type ApiErrorCode } from './errors';
import {
  PLATFORM_FOR_ROLE,
  FactoryMachine,
  FactoryWorker,
  Floor,
  RemovedMachine,
  MachineType,
} from './types';
import type {
  CodeCheck,
  Expense,
  PartLimitChange,
  PartType,
  ExpenseDecision,
  ExpenseLimit,
  ExpenseMessage,
  ExpenseStatus,
  InviteCode,
  ManagedPerson,
  InviteRole,
  FactoryOwner,
  MyFactory,
  Machine,
  MachineStateRow,
  OwnerSummary,
  Platform,
  PlanPayment,
  Profile,
  Report,
  ReportStatus,
  Technician,
} from './types';

/** The smallest part of the Supabase client these wrappers need. */
export type RpcClient = {
  rpc(
    name: string,
    args?: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: { message?: string } | null }>;
};

/** What a failed backend call turns into. `code` is one of the contract's error codes. */
export class ApiError extends Error {
  readonly code: ApiErrorCode;

  constructor(code: ApiErrorCode) {
    super(code);
    this.name = 'ApiError';
    this.code = code;
  }
}

/** The two statuses a technician may move a job to (contract section 4.5). */
export type JobStatusUpdate = Extract<ReportStatus, 'in_progress' | 'resolved'>;

/** What a technician sends for one repair cost (contract section 4.8). */
export type NewExpense = {
  reportId: string;
  /** The part the cost is for (an id from `listPartTypes`). */
  partTypeId: string;
  /** Taka: more than 0, at most 2 decimals. */
  amount: number;
  reason: string;
};

/** What the manager sends to add or change a machine (contract section 4.9). */
export type MachineInput = {
  name: string;
  machineTypeId: string;
  floorNumber: number;
  /** Left empty (null) means "no code" / "no seat" / "no Bangla name". */
  code?: string | null;
  seat?: string | null;
  nameBn?: string | null;
};

const machineArgs = (m: MachineInput) => ({
  name: m.name,
  machine_type_id: m.machineTypeId,
  floor_number: m.floorNumber,
  code: m.code ?? null,
  seat: m.seat ?? null,
  name_bn: m.nameBn ?? null,
});

/** Builds the wrappers around a Supabase client (or anything with `rpc`). */
export function createApi(client: RpcClient) {
  async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
    const { data, error } = await client.rpc(name, args);
    if (error) {
      throw new ApiError(getApiErrorCode(error));
    }
    return data as T;
  }

  return {
    // 4.1 Account and login (the login itself is Supabase Auth, not a wrapper)
    getMyProfile: () => call<Profile>('get_my_profile'),

    // 4.2 Machines
    listMachines: () => call<Machine[]>('list_machines'),
    listMachineStates: () => call<MachineStateRow[]>('list_machine_states'),
    /** The seat names used on one floor (such as "A3"), for the small floor map. */
    listFloorSeats: (floorNumber: number) =>
      call<string[]>('list_floor_seats', { floor_number: floorNumber }),

    // 4.3 Reports
    createReport: (machineId: string, description: string) =>
      call<Report>('create_report', { machine_id: machineId, description }),
    listMyReports: () => call<Report[]>('list_my_reports'),
    /** Worker: every report this person ever made, also on an earlier machine. */
    listMyReportHistory: () => call<Report[]>('list_my_report_history'),
    listReports: (status?: ReportStatus) =>
      call<Report[]>('list_reports', { status: status ?? null }),
    getReport: (reportId: string) => call<Report>('get_report', { report_id: reportId }),

    // 4.4 Dispatch (manager)
    listTechnicians: () => call<Technician[]>('list_technicians'),
    assignTechnician: (reportId: string, technicianId: string) =>
      call<Report>('assign_technician', { report_id: reportId, technician_id: technicianId }),

    // 4.5 Technician jobs
    listMyJobs: (includePast = false) =>
      call<Report[]>('list_my_jobs', { include_past: includePast }),
    acceptJob: (reportId: string) => call<Report>('accept_job', { report_id: reportId }),
    updateJobStatus: (reportId: string, status: JobStatusUpdate) =>
      call<Report>('update_job_status', { report_id: reportId, status }),

    // 4.6 Owner view
    getOwnerSummary: () => call<OwnerSummary>('get_owner_summary'),

    // 4.7 Invite codes for sign-up
    /** Works BEFORE login. Fails with INVALID_CODE for a wrong, used or expired code. */
    checkInviteCode: (code: string) => call<CodeCheck>('check_invite_code', { code }),
    /** Owner: manager codes. Manager: worker and technician codes. */
    /** A worker code must name a free machine (`machineId`). Other codes take none. */
    createInviteCode: (role: InviteRole, machineId?: string | null) =>
      call<InviteCode>('create_invite_code', { role, machine_id: machineId ?? null }),
    /** Manager: the machines no worker has and no unused worker code holds. */
    listFreeMachines: () => call<Machine[]>('list_free_machines'),
    /** The caller's own codes that are not used and not expired. */
    listInviteCodes: () => call<InviteCode[]>('list_invite_codes'),

    // 4.16 People and bans (manager: workers and technicians; owner: managers)
    /** Lists the people this caller may ban. */
    listPeople: () => call<ManagedPerson[]>('list_people'),
    /** Bans one person of the same factory. A ban is final (there is no unban). */
    banPerson: (personId: string) =>
      call<{ id: string; banned: boolean }>('ban_person', { person_id: personId }),

    // 4.8 Expenses and owner approval
    /** Technician. No photos are needed. */
    submitExpense: (expense: NewExpense) =>
      call<Expense>('submit_expense', {
        report_id: expense.reportId,
        part_type_id: expense.partTypeId,
        amount: expense.amount,
        reason: expense.reason,
      }),
    /** Technician: the costs this person sent. */
    listMyExpenses: () => call<Expense[]>('list_my_expenses'),
    /** Manager and owner: every cost, newest first. */
    listExpenses: (status?: ExpenseStatus) =>
      call<Expense[]>('list_expenses', { status: status ?? null }),
    getExpense: (expenseId: string) => call<Expense>('get_expense', { expense_id: expenseId }),
    /** Owner. Approves a waiting cost. There is no rejecting: ask a question instead. */
    decideExpense: (expenseId: string, decision: ExpenseDecision) =>
      call<Expense>('decide_expense', { expense_id: expenseId, decision, reason: null }),
    /** Manager and owner: the questions and answers about one cost, oldest first. */
    listExpenseMessages: (expenseId: string) =>
      call<ExpenseMessage[]>('list_expense_messages', { expense_id: expenseId }),
    /** The owner asks. The manager can answer once a question exists. */
    sendExpenseMessage: (expenseId: string, body: string) =>
      call<ExpenseMessage>('send_expense_message', { expense_id: expenseId, body }),
    /** Manager. Only an approved cost can be recorded. */
    recordExpense: (expenseId: string) =>
      call<Expense>('record_expense', { expense_id: expenseId }),
    /** Owner. */
    getExpenseLimit: () => call<ExpenseLimit>('get_expense_limit'),
    /** Owner. The single limit: no longer used for costs (kept so nothing breaks). */
    setExpenseLimit: (amount: number) => call<ExpenseLimit>('set_expense_limit', { amount }),

    // 4.8 Part types and their limits (added 2026-11-30)
    /** Technician, manager and owner: every part type with its current limit. */
    listPartTypes: () => call<PartType[]>('list_part_types'),
    /** Owner. A name can be added once (capitals and spaces at the ends do not count). */
    addPartType: (name: string) => call<PartType>('add_part_type', { name }),
    /** Owner. Can be called any number of times; every call is kept in the history. */
    setPartLimit: (partTypeId: string, amount: number) =>
      call<PartType>('set_part_limit', { part_type_id: partTypeId, amount }),
    /** Owner. Every limit ever set on this part, newest first. */
    getPartLimitHistory: (partTypeId: string) =>
      call<PartLimitChange[]>('get_part_limit_history', { part_type_id: partTypeId }),

    // 4.9 Factory layout. The manager changes it; the owner may only read the lists.
    listFloors: () => call<Floor[]>('list_floors'),
    addFloor: (floorNumber: number, name?: string | null) =>
      call<Floor>('add_floor', { floor_number: floorNumber, name: name ?? null }),
    renameFloor: (floorNumber: number, name?: string | null) =>
      call<Floor>('rename_floor', { floor_number: floorNumber, name: name ?? null }),
    /** Remove = hide. It can be brought back; `deleteFloor` then deletes it for ever. */
    removeFloor: (floorNumber: number) =>
      call<{ number: number }>('remove_floor', { floor_number: floorNumber }),
    listRemovedFloors: () => call<Floor[]>('list_removed_floors'),
    restoreFloor: (floorNumber: number) =>
      call<Floor>('restore_floor', { floor_number: floorNumber }),
    deleteFloor: (floorNumber: number) =>
      call<{ number: number }>('delete_floor', { floor_number: floorNumber }),
    listMachineTypes: () => call<MachineType[]>('list_machine_types'),
    addMachineType: (name: string, nameBn?: string | null) =>
      call<MachineType>('add_machine_type', { name, name_bn: nameBn ?? null }),
    renameMachineType: (machineTypeId: string, name: string, nameBn?: string | null) =>
      call<MachineType>('rename_machine_type', {
        machine_type_id: machineTypeId,
        name,
        name_bn: nameBn ?? null,
      }),
    removeMachineType: (machineTypeId: string) =>
      call<{ id: string }>('remove_machine_type', { machine_type_id: machineTypeId }),
    listRemovedMachineTypes: () => call<MachineType[]>('list_removed_machine_types'),
    restoreMachineType: (machineTypeId: string) =>
      call<MachineType>('restore_machine_type', { machine_type_id: machineTypeId }),
    deleteMachineType: (machineTypeId: string) =>
      call<{ id: string }>('delete_machine_type', { machine_type_id: machineTypeId }),
    listFactoryMachines: () => call<FactoryMachine[]>('list_factory_machines'),
    addMachine: (machine: MachineInput) =>
      call<FactoryMachine>('add_machine', machineArgs(machine)),
    /** Replaces every detail: anything left empty is cleared. */
    updateMachine: (machineId: string, machine: MachineInput) =>
      call<FactoryMachine>('update_machine', { machine_id: machineId, ...machineArgs(machine) }),
    /** Remove = hide. Nothing is deleted; `restoreMachine` brings it back. */
    removeMachine: (machineId: string) =>
      call<{ id: string }>('remove_machine', { machine_id: machineId }),
    listRemovedMachines: () => call<RemovedMachine[]>('list_removed_machines'),
    restoreMachine: (machineId: string) =>
      call<FactoryMachine>('restore_machine', { machine_id: machineId }),
    /** For ever. Only a removed machine that was never reported. */
    deleteMachine: (machineId: string) =>
      call<{ id: string }>('delete_machine', { machine_id: machineId }),
    listWorkers: () => call<FactoryWorker[]>('list_workers'),
    /** `null` takes the worker's machine away. */
    setWorkerMachine: (workerId: string, machineId: string | null) =>
      call<FactoryWorker>('set_worker_machine', { worker_id: workerId, machine_id: machineId }),

    // 4.12 Save a whole layout at once (all or nothing).
    applyLayout: (layout: LayoutProposal) => call<LayoutApplied>('apply_layout', { layout }),

    // 4.14 Give machines to several workers at once (all or nothing).
    applyWorkerAssignments: (assignments: { worker_id: string; machine_id: string }[]) =>
      call<{ assigned: number }>('apply_worker_assignments', { assignments }),

    // 4.15 Paying for the paid plan (the owner only; the server marks payments paid)
    /** Owner, free plan only. Returns the waiting payment (or the one already waiting). */
    startPlanPayment: () => call<PlanPayment>('start_plan_payment'),
    /** Owner. The factory's payments, newest first. */
    listPlanPayments: () => call<PlanPayment[]>('list_plan_payments'),

    // 4.10 A new owner creates their factory
    /** For a new account or an owner. The app then shows the new factory. */
    createFactory: (factoryName: string, location: string, phone: string) =>
      call<Profile>('create_factory', {
        factory_name: factoryName,
        location,
        // A number typed in Bangla digits is sent in English digits.
        phone: toEnglishDigits(phone),
      }),

    // 4.19 Several factories and several owners
    listMyFactories: () => call<MyFactory[]>('list_my_factories'),
    switchFactory: (factoryId: string) =>
      call<Profile>('switch_factory', { factory_id: factoryId }),
    /** An account that already exists joins a factory with its owner code. */
    joinFactory: (factoryName: string, code: string) =>
      call<Profile>('join_factory', {
        factory_name: factoryName,
        code: code.trim().toUpperCase(),
      }),
    listFactoryOwners: () => call<FactoryOwner[]>('list_factory_owners'),
    /** Creator only. */
    removeFactoryOwner: (personId: string) =>
      call<{ id: string; removed: true }>('remove_factory_owner', { person_id: personId }),
  };
}

/** The wrappers' type, handy for apps that pass the api around. */
export type Api = ReturnType<typeof createApi>;

// -----------------------------------------------------------------------------
// Sign-up with an invite code (docs/api-contract.md section 4.7)
// -----------------------------------------------------------------------------

/** Supabase's own default for the shortest password. */
export const MIN_PASSWORD_LENGTH = 6;

/** The longest name the sign-up guard in the database accepts. */
export const MAX_NAME_LENGTH = 80;

/**
 * The smallest part of the Supabase client that sign-up needs: the `rpc`
 * method above, plus `auth.signUp`. The real Supabase client has both.
 */
export type SignUpClient = RpcClient & {
  auth: {
    signUp(credentials: {
      email: string;
      password: string;
      options?: { data?: Record<string, unknown> };
    }): PromiseLike<{
      data: { user: { identities?: unknown[] | null } | null; session: unknown | null };
      error: { message?: string } | null;
    }>;
  };
};

export type SignUpInput = {
  /** Only for a partner owner's code: the factory's name (4.19). */
  factoryName?: string;
  /** Which app is asking: workers and technicians sign up on mobile, managers on web. */
  platform: Platform;
  fullName: string;
  /**
   * OPTIONAL: the person's name in Bangla letters. Empty or missing means "no
   * Bangla name"; the apps then show the English name. At most 80 letters.
   */
  fullNameBn?: string;
  email: string;
  password: string;
  /** The invite code the person was given. Small letters and spaces are fine. */
  code: string;
};

/** Turns the message of a failed Supabase sign-up into one of our codes. */
function signUpErrorCode(message: string | undefined): ApiErrorCode {
  const text = (message ?? '').toLowerCase();
  if (text.includes('already') && (text.includes('registered') || text.includes('exists'))) {
    return 'EMAIL_TAKEN';
  }
  // Our sign-up guard in the database refused the new person. The code was good
  // a moment ago (we checked it), so it was probably used or expired in between.
  if (text.includes('database error saving new user')) {
    return 'INVALID_CODE';
  }
  if (text.includes('password') || text.includes('email address') || text.includes('invalid')) {
    return 'INVALID_INPUT';
  }
  return UNKNOWN_ERROR;
}

/**
 * Signs a new person up with an email, a password and an invite code, and
 * returns their profile (so the app knows the role and can open the right
 * screens). The steps, in order:
 *
 *   1. Check the name (and the optional Bangla name), email and password.
 *      (INVALID_INPUT)
 *   2. Ask the backend if the code is good. (INVALID_CODE)
 *   3. Make sure the code's role belongs to THIS app. (WRONG_PLATFORM)
 *      Nothing has been created yet if it does not.
 *   4. Sign up with Supabase. The database guard checks the code again and
 *      gives the person the role OF THE CODE. A role typed by the person is
 *      ignored. (EMAIL_TAKEN, INVALID_CODE, INVALID_INPUT)
 *   5. Read the new person's profile. They are already logged in.
 *
 * Every problem becomes an `ApiError` with one of the codes in errors.ts. The
 * app turns the code into a friendly sentence. After this returns, the app
 * should give its live-update connection the login (`realtime.setAuth`), just
 * like after any login.
 */
export async function signUpWithCode(client: SignUpClient, input: SignUpInput): Promise<Profile> {
  const fullName = input.fullName.trim();
  const fullNameBn = (input.fullNameBn ?? '').trim();
  const email = input.email.trim().toLowerCase();
  const code = input.code.trim().toUpperCase();

  // 1. The easy mistakes, caught before anything is sent.
  if (
    fullName.length < 1 ||
    fullName.length > MAX_NAME_LENGTH ||
    fullNameBn.length > MAX_NAME_LENGTH ||
    !email.includes('@') ||
    input.password.length < MIN_PASSWORD_LENGTH
  ) {
    throw new ApiError('INVALID_INPUT');
  }

  const api = createApi(client);

  // 2. Is the code good? (This works before login.)
  const { role } = await api.checkInviteCode(code);

  // 3. Does the code's role belong to this app?
  if (PLATFORM_FOR_ROLE[role] !== input.platform) {
    throw new ApiError('WRONG_PLATFORM');
  }

  // Only an owner code goes with a factory name. A partner form with a manager
  // code must not quietly make a manager account. Nothing is created yet.
  if ((role === 'owner') !== Boolean(input.factoryName?.trim())) {
    throw new ApiError('INVALID_CODE');
  }

  // 4. Sign up. The role comes from the code, never from us.
  const { data, error } = await client.auth.signUp({
    email,
    password: input.password,
    options: {
      data: {
        display_name: fullName,
        invite_code: code,
        // An owner code also needs the factory's name.
        ...(input.factoryName ? { factory_name: input.factoryName.trim() } : {}),
        // Only sent when the person wrote one.
        ...(fullNameBn ? { display_name_bn: fullNameBn } : {}),
      },
    },
  });
  if (error) {
    throw new ApiError(signUpErrorCode(error.message));
  }
  // When an email already has an account, Supabase may answer "success" with an
  // empty list of identities instead of an error.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new ApiError('EMAIL_TAKEN');
  }
  // No session means the project still asks for email confirmation, which the
  // MVP switches off. Tell the app plainly that something is set up wrong.
  if (!data.session) {
    throw new ApiError(UNKNOWN_ERROR);
  }

  // 5. The new person is logged in. Read their profile.
  return api.getMyProfile();
}

export type OwnerSignUpInput = {
  fullName: string;
  /** OPTIONAL: the owner's name in Bangla letters. */
  fullNameBn?: string;
  email: string;
  password: string;
};

/**
 * Makes a new OWNER account with no factory yet (docs/api-contract.md 4.10).
 * Website only. They are logged in right away and then call `createFactory`.
 * Problems: INVALID_INPUT, EMAIL_TAKEN.
 */
export async function signUpOwner(client: SignUpClient, input: OwnerSignUpInput): Promise<void> {
  const fullName = input.fullName.trim();
  const fullNameBn = (input.fullNameBn ?? '').trim();
  const email = input.email.trim().toLowerCase();

  if (
    fullName.length < 1 ||
    fullName.length > MAX_NAME_LENGTH ||
    fullNameBn.length > MAX_NAME_LENGTH ||
    !email.includes('@') ||
    input.password.length < MIN_PASSWORD_LENGTH
  ) {
    throw new ApiError('INVALID_INPUT');
  }

  const { data, error } = await client.auth.signUp({
    email,
    password: input.password,
    options: {
      data: {
        signup_as: 'owner',
        display_name: fullName,
        ...(fullNameBn ? { display_name_bn: fullNameBn } : {}),
      },
    },
  });
  if (error) {
    // No invite code is sent here, so "invalid code" would make no sense.
    const code = signUpErrorCode(error.message);
    throw new ApiError(code === 'INVALID_CODE' ? UNKNOWN_ERROR : code);
  }
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new ApiError('EMAIL_TAKEN');
  }
  if (!data.session) {
    throw new ApiError(UNKNOWN_ERROR);
  }
}
