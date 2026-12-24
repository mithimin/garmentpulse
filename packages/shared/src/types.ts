// packages/shared/src/types.ts
//
// The "shapes" of the information the backend sends to the apps.
// These copy Section 3 of docs/api-contract.md exactly. If this file and the
// contract disagree, the contract wins: fix this file. Owned by Sakib.

/** The four kinds of people who use GarmentPulse. */
export type Role = 'worker' | 'technician' | 'manager' | 'owner';

/** Which app a person uses: workers and technicians use the phone app, the rest use the web app. */
export type Platform = 'mobile' | 'web';

/** The three report statuses (same words for everyone). */
export type ReportStatus = 'waiting' | 'in_progress' | 'resolved';

/** Whether a technician can take a new job right now. */
export type TechnicianAvailability = 'free' | 'busy';

export const ROLES: readonly Role[] = ['worker', 'technician', 'manager', 'owner'];
export const REPORT_STATUSES: readonly ReportStatus[] = ['waiting', 'in_progress', 'resolved'];

/** Which app each role belongs to (PRD section 3, architecture section 3). */
export const PLATFORM_FOR_ROLE: Record<Role, Platform> = {
  worker: 'mobile',
  technician: 'mobile',
  manager: 'web',
  owner: 'web',
};

/**
 * The OPTIONAL Bangla name of a person or a machine (`display_name_bn`, `name_bn`).
 * Nobody generates it: a person types it (a Bangla speaker for the test data,
 * the person themselves at sign-up). It is `null` (or missing) when nobody has
 * written one yet, and the app then shows the English name.
 */
export type BanglaName = string | null;

/** What a factory pays for (docs/prd.md section 6). Free is the default. */
export type Plan = 'free' | 'paid';

/**
 * What the factory's plan allows. null = no limit (the paid plan).
 * `history_months`: finished reports and costs older than this are hidden.
 */
export type PlanLimits = { users: number | null; history_months: number | null };

/** How one try to pay for the paid plan ended. */
export type PlanPaymentStatus = 'pending' | 'paid' | 'failed';

/**
 * One try to pay for the paid plan. Until a payment company is chosen, these
 * are TEST payments (pretend money, see docs/mvp.md section 6). `covers_until`
 * is set only when the payment went through.
 */
export type PlanPayment = {
  id: string;
  amount: number; // taka
  currency: 'BDT';
  status: PlanPaymentStatus;
  paid_by: Person;
  created_at: string; // ISO date and time
  covers_until: string | null;
};

/**
 * The factory a person belongs to. Many factories share one system, and the
 * database only ever sends a person things of their own factory, so apps never
 * choose or send a factory id.
 */
export type Factory = { id: string; name: string; plan?: Plan; limits?: PlanLimits };

export type Profile = {
  id: string;
  display_name: string;
  /** The person's name in Bangla letters, if they gave one. */
  display_name_bn?: BanglaName;
  email: string;
  role: Role;
  /** The person's factory (from `get_my_profile()`). */
  factory?: Factory;
  /** A worker's own machine. `null` when none is assigned (and always for other roles). */
  machine?: Machine | null;
};

export type Machine = {
  id: string;
  /** A short name people recognise, for example "Sewing machine 14". */
  name: string;
  /** The machine's name in Bangla letters, if one was written. */
  name_bn?: BanglaName;
  /** A short unique code such as "SM-01", if one was written. `null` when none. */
  code?: string | null;
  /** The machine's fixed place on the Machine map, such as "A3" (row A, place 3). `null` when none. */
  seat?: string | null;
  /** The floor of the factory the machine stands on (1, 2, 3 ...). `null` when none. */
  floor?: number | null;
};

export type Report = {
  id: string;
  machine: {
    id: string;
    name: string;
    name_bn?: BanglaName;
    code?: string | null;
    seat?: string | null;
    floor?: number | null;
  };
  /** The worker's typed description of the problem. */
  description: string;
  status: ReportStatus;
  reported_by: { id: string; display_name: string; display_name_bn?: BanglaName };
  /** null means nobody is assigned yet. */
  technician: { id: string; display_name: string; display_name_bn?: BanglaName } | null;
  /** Set when the technician accepts the job. null until then. */
  accepted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Technician = {
  id: string;
  display_name: string;
  display_name_bn?: BanglaName;
  availability: TechnicianAvailability;
};

/** The three count boxes on the owner's screen. */
/**
 * The live state of one machine, for the worker's machine map (docs/api-contract.md 4.2).
 *   ok           no open report
 *   down         a report is waiting and nobody is assigned yet (the queue)
 *   waiting      a technician is assigned but has not started
 *   in_progress  the technician is working on it
 */
export const MACHINE_STATES = ['ok', 'down', 'waiting', 'in_progress'] as const;
export type MachineState = (typeof MACHINE_STATES)[number];

/** One row of `list_machine_states()`: the machine and its state, nothing else. */
export type MachineStateRow = { machine_id: string; state: MachineState };

export type OwnerSummary = Record<ReportStatus, number>;

// -----------------------------------------------------------------------------
// Sign-up with invite codes (docs/api-contract.md section 4.7)
// -----------------------------------------------------------------------------

/** The roles an invite code can give. The owner is never created by a code. */
/** `owner` codes make a partner owner; only the factory's creator makes them. */
export type InviteRole = 'worker' | 'technician' | 'manager' | 'owner';

export const INVITE_ROLES: readonly InviteRole[] = ['worker', 'technician', 'manager', 'owner'];

/** An invite code as the owner or a manager sees it in their list. */
// A person a manager or owner can ban (docs/api-contract.md section 4.16).
// The manager sees workers and technicians; the owner sees managers.
export type ManagedPerson = {
  id: string;
  display_name: string;
  display_name_bn?: string | null;
  role: Role;
  banned: boolean;
};

export type InviteCode = {
  /** 10 capital letters and digits, without look-alikes (no 0, O, 1 or I). */
  code: string;
  role: InviteRole;
  /** A worker code's machine: the worker's own machine once they sign up. `null` for other roles. */
  machine_id?: string | null;
  created_at: string;
  /** A code stops working 7 days after it was made. */
  expires_at: string;
};

/** The answer to "is this code good?" (before sign-up). */
export type CodeCheck = { role: InviteRole };

// -----------------------------------------------------------------------------
// Expenses and owner approval (docs/api-contract.md section 4.8)
// -----------------------------------------------------------------------------

/**
 * What can happen to a repair cost. `approved` is final. `rejected` only exists on
 * costs from before the owner started asking questions instead (GP-98).
 */
export type ExpenseStatus = 'waiting' | 'approved' | 'rejected';

export const EXPENSE_STATUSES: readonly ExpenseStatus[] = ['waiting', 'approved', 'rejected'];

/** The owner's answer to a waiting cost: yes. (Not sure yet? Ask a question.) */
export type ExpenseDecision = Extract<ExpenseStatus, 'approved'>;

/** A person as they appear inside an expense. */
export type Person = { id: string; display_name: string; display_name_bn?: BanglaName };

/** A kind of part a repair cost can be for, with its current limit (`null` = none set yet). */
export type PartType = {
  id: string;
  name: string;
  limit: PartLimit | null;
};

/** The limit of one part. Every change is kept as a new row (see `getPartLimitHistory`). */
export type PartLimit = {
  amount: number;
  set_at: string;
  set_by: Person;
};

/** One row of a part's limit history, newest first. */
export type PartLimitChange = PartLimit;

/**
 * A copy of the job's details, taken when the receipt was sent. It never
 * changes after that. `null` on older receipts sent before this was added.
 */
export type JobDetails = {
  machine: Report['machine'];
  /** What the worker wrote about the problem. */
  problem: string;
  reported_by: Person;
  reported_at: string;
  accepted_at: string | null;
  /** The job's status when the receipt was sent. */
  job_status: ReportStatus;
  /** When the job was finished. `null` if it was not finished yet. */
  finished_at: string | null;
};

export type Expense = {
  id: string;
  /** The repair job the money was spent on. */
  report: { id: string; description: string; machine: Report['machine'] };
  /** The part the cost is for. `null` only for costs sent before part types existed. */
  part_type: { id: string; name: string } | null;
  /** Taka: more than 0, at most 2 decimals. */
  amount: number;
  /** What the money was for. */
  reason: string;
  status: ExpenseStatus;
  /** The technician who sent it. */
  technician: Person;
  /** The job's details at the time the receipt was sent. `null` for older receipts. */
  job_details: JobDetails | null;
  /** The owner's limit at the moment it was sent. `null` = no limit was set. */
  limit_at_submit: number | null;
  /** The owner. `null` when nobody had to decide, or nobody has decided yet. */
  decided_by: Person | null;
  decided_at: string | null;
  /** Set only on old costs the owner rejected. */
  rejection_reason: string | null;
  /** The manager who recorded it. `recorded_at` is `null` until then. */
  recorded_by: Person | null;
  recorded_at: string | null;
  /** Who wrote the newest question or answer. `null` = nobody asked anything. */
  last_message_from: ExpenseMessage['author_role'] | null;
  created_at: string;
  updated_at: string;
};

/** One question (from the owner) or answer (from the manager) about a cost. */
export type ExpenseMessage = {
  id: string;
  expense_id: string;
  author: Person;
  author_role: 'manager' | 'owner';
  body: string;
  created_at: string;
};

/** The owner's limit. `amount: null` means the owner has not set one. */
export type ExpenseLimit = { amount: number | null; updated_at: string | null };

// -----------------------------------------------------------------------------
// Factory layout, edited by the manager (docs/api-contract.md section 4.9)
// -----------------------------------------------------------------------------

export type Floor = {
  /** 1 to 99. */
  number: number;
  name: string | null;
  /** Machines on this floor now (retired ones do not count). */
  machine_count: number;
};

export type MachineTypeRef = { id: string; name: string; name_bn: BanglaName };

export type MachineType = MachineTypeRef & { machine_count: number };

/** A machine as the manager and the owner see it on the layout screens. */
export type FactoryMachine = Machine & {
  type: MachineTypeRef | null;
  /** The worker who has this machine, if any. */
  worker: { id: string; display_name: string; display_name_bn?: BanglaName } | null;
  /** True while an unused worker invite code holds the machine. */
  code_waiting: boolean;
};

export type FactoryWorker = {
  id: string;
  display_name: string;
  display_name_bn?: BanglaName;
  machine: Machine | null;
};

/** A removed (hidden) machine. `floor` and `seat` are the place it had. */
export type RemovedMachine = FactoryMachine & {
  removed_at: string;
  /** True when it was ever reported: then it can never be deleted for ever. */
  has_history: boolean;
};

// -----------------------------------------------------------------------------
// Several factories and several owners (docs/api-contract.md section 4.19)
// -----------------------------------------------------------------------------

/** One of the logged-in owner's factories. */
export type MyFactory = {
  id: string;
  name: string;
  /** Empty for factories made before locations were asked. */
  location: string | null;
  plan: Plan;
  /** True when this owner created it: only they add or remove owners. */
  is_creator: boolean;
  /** The one the owner is looking at now. */
  current: boolean;
};

/** An owner of the factory the caller is looking at. */
export type FactoryOwner = {
  id: string;
  display_name: string;
  display_name_bn?: string | null;
  email: string;
  is_creator: boolean;
};
