// Pure domain types. No React, no DOM: safe to share with React Native or
// to run inside a Capacitor shell later.

export type PartyId = 'a' | 'b';
export const PARTY_IDS: readonly PartyId[] = ['a', 'b'];

export type Stage = 'intake' | 'preparation' | 'scheduling' | 'session' | 'agreement' | 'closed';
export type CaseStatus = 'active' | 'paused' | 'stopped' | 'closed';
export type ContactChannel = 'email' | 'sms' | 'phone' | 'post';

/** Consent to take part in mediation. It never implies consent to share or publish anything. */
export interface Consent {
  participation: 'pending' | 'given' | 'declined';
  safety: 'not-assessed' | 'clear' | 'needs-assessment';
  recordedOn?: string;
}

export interface ContactAttempt {
  id: string;
  on: string;
  channel: ContactChannel;
  outcome: 'no-reply' | 'replied';
}

export interface Party {
  id: PartyId;
  name: string;
  initials: string;
  timezone: string;
  email: string;
  phone: string;
  safeChannel: ContactChannel;
  safeChannelNote: string;
  consent: Consent;
  attempts: ContactAttempt[];
  /** Slot start times (UTC ISO) this person said they can do. */
  availability: string[];
}

export interface Slot {
  start: string;
  durationMin: number;
}

export interface Session extends Slot {
  id: string;
  status: 'confirmed' | 'completed' | 'cancelled';
}

export type RoomPlace = 'waiting' | 'joint' | 'separate';
/** Simulated meeting room. No media, no recording, no transcript. */
export interface RoomState {
  started: boolean;
  ended: boolean;
  mediator: 'joint' | PartyId;
  a: RoomPlace;
  b: RoomPlace;
}

export type IssueStatus = 'open' | 'proposed' | 'agreed';
export type IssueCategory =
  | 'schedule' | 'weekends' | 'holidays' | 'money' | 'handover' | 'communication' | 'property' | 'other';

/** One person's answer on a topic. `shared: false` means it stays in their own portal. */
export interface Position {
  text: string;
  amount?: number;
  shared: boolean;
}

export interface Issue {
  id: string;
  title: string;
  category: IssueCategory;
  status: IssueStatus;
  question?: string;
  positions: Record<PartyId, Position | null>;
  /** Wording recorded by the mediator (a proposal, or the agreed arrangement). */
  wording: string;
  amount?: number;
  /** True only when the mediator recorded that both people confirmed the wording. */
  confirmedByBoth: boolean;
  source?: string;
}

export interface AgreementClause {
  issueId: string;
  heading: string;
  text: string;
  source: string;
}

export interface AgreementFlag {
  id: string;
  text: string;
}

export type Acceptance = 'pending' | 'accepted' | 'withdrawn';

export interface AgreementVersion {
  version: number;
  createdOn: string;
  intro: string;
  clauses: AgreementClause[];
  missing: { issueId: string; title: string; status: IssueStatus }[];
  flags: AgreementFlag[];
  status: 'draft' | 'reviewed' | 'shared' | 'superseded';
  /** A draft whose underlying arrangements changed before it was checked. */
  outdated: boolean;
  sharedOn?: string;
  supersededReason?: string;
  acceptances: Record<PartyId, Acceptance>;
}

export type ShareStatus = 'not-requested' | 'requested' | 'paid';
export interface InvoiceShare {
  percent: number;
  status: ShareStatus;
}
export interface Invoice {
  total: number;
  description: string;
  shares: Record<PartyId, InvoiceShare>;
}

export interface PracticeBrand {
  name: string;
  initials: string;
  colour: string;
  domain: string;
}

export interface Task {
  id: string;
  text: string;
  due: string;
  done: boolean;
}

export interface CaseDocument {
  id: string;
  name: string;
  visibility: 'mediator' | 'both' | PartyId;
  addedOn: string;
}

export interface TimelineEvent {
  id: string;
  on: string;
  text: string;
}

export interface Case {
  id: string;
  kind: string;
  stage: Stage;
  status: CaseStatus;
  statusReason?: string;
  parties: Record<PartyId, Party>;
  sessions: Session[];
  room: RoomState;
  issues: Issue[];
  versions: AgreementVersion[];
  tasks: Task[];
  documents: CaseDocument[];
  timeline: TimelineEvent[];
  invoice: Invoice;
  updatedOn: string;
}

export interface AppState {
  schema: number;
  brand: PracticeBrand;
  cases: Case[];
  nextCaseNumber: number;
  /** Example process setting: how many invitations before a person is left alone. */
  maxContactAttempts: number;
  mediatorAvailability: string[];
}
