import type { Case, CaseStatus, ContactChannel, Party, PartyId, Stage } from './types';
import { upcomingSession } from './availability';
import { initialsFrom } from './brand';
import { caseTitle } from './util';
import { DEMO_NOW } from './time';

export const STAGE_LABEL: Record<Stage, string> = {
  intake: 'Intake', preparation: 'Preparation', scheduling: 'Scheduling', session: 'Session', agreement: 'Agreement', closed: 'Closed',
};
export const STATUS_LABEL: Record<CaseStatus, string> = { active: 'Active', paused: 'On hold', stopped: 'Stopped', closed: 'Closed' };
export const CASE_KINDS = ['Child arrangements', 'Finances', 'Child arrangements and finances', 'Property and finances'] as const;

export type CaseSort = 'updated' | 'number' | 'session' | 'name';
export interface CaseQuery {
  search: string;
  status: CaseStatus | 'all';
  stage: Stage | 'all';
  sort: CaseSort;
}

export function queryCases(cases: Case[], q: CaseQuery): Case[] {
  const needle = q.search.trim().toLowerCase().replace(/^#/, '');
  const filtered = cases.filter((c) => {
    if (q.status !== 'all' && c.status !== q.status) return false;
    if (q.stage !== 'all' && c.stage !== q.stage) return false;
    if (!needle) return true;
    return `${c.id} ${caseTitle(c)} ${c.kind}`.toLowerCase().includes(needle);
  });
  const sessionKey = (c: Case) => upcomingSession(c)?.start ?? '9999';
  return [...filtered].sort((x, y) => {
    switch (q.sort) {
      case 'number': return Number(y.id) - Number(x.id);
      case 'name': return caseTitle(x).localeCompare(caseTitle(y));
      case 'session': return sessionKey(x).localeCompare(sessionKey(y)) || Number(y.id) - Number(x.id);
      default: return y.updatedOn.localeCompare(x.updatedOn) || Number(y.id) - Number(x.id);
    }
  });
}

export interface PartyInput {
  name: string;
  email: string;
  phone: string;
  safeChannel: ContactChannel;
  timezone: string;
}
export interface NewCaseInput {
  kind: string;
  a: PartyInput;
  b: PartyInput;
}
export type NewCaseErrors = Partial<Record<'kind' | `${PartyId}.${keyof PartyInput}`, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const digits = (v: string) => v.replace(/\D/g, '');

/** Two people must be two people: separate names and separate ways to reach them. */
export function validateNewCase(input: NewCaseInput): NewCaseErrors {
  const errors: NewCaseErrors = {};
  if (!input.kind.trim()) errors.kind = 'Choose what the case is about.';
  for (const id of ['a', 'b'] as PartyId[]) {
    const p = input[id];
    if (p.name.trim().length < 3 || !/\s/.test(p.name.trim())) errors[`${id}.name`] = 'Enter a first name and a surname.';
    if (!EMAIL.test(p.email.trim())) errors[`${id}.email`] = 'Enter an email address, such as name@example.com.';
    if (p.phone.trim() && digits(p.phone).length < 7) errors[`${id}.phone`] = 'Enter a full phone number, or leave it empty.';
    if ((p.safeChannel === 'sms' || p.safeChannel === 'phone') && !p.phone.trim()) {
      errors[`${id}.phone`] = 'Add a phone number, or choose another safe way to make contact.';
    }
  }
  const same = (x: string, y: string) => x.trim().toLowerCase() === y.trim().toLowerCase();
  if (!errors['b.name'] && same(input.a.name, input.b.name)) errors['b.name'] = 'This is the same name as the first person. A case needs two different people.';
  if (!errors['b.email'] && same(input.a.email, input.b.email)) errors['b.email'] = 'Each person needs their own email address, so invitations stay separate.';
  if (!errors['b.phone'] && input.b.phone.trim() && digits(input.a.phone) === digits(input.b.phone)) {
    errors['b.phone'] = 'Each person needs their own phone number.';
  }
  return errors;
}

function newParty(id: PartyId, p: PartyInput): Party {
  return {
    id, name: p.name.trim().replace(/\s+/g, ' '), initials: initialsFrom(p.name), timezone: p.timezone,
    email: p.email.trim(), phone: p.phone.trim(), safeChannel: p.safeChannel,
    safeChannelNote: 'Not yet confirmed with this person.',
    consent: { participation: 'pending', safety: 'not-assessed' }, attempts: [], availability: [],
  };
}

export function createCase(id: string, input: NewCaseInput): Case {
  return {
    id, kind: input.kind, stage: 'intake', status: 'active',
    parties: { a: newParty('a', input.a), b: newParty('b', input.b) },
    sessions: [],
    room: { started: false, ended: false, mediator: 'joint', a: 'waiting', b: 'waiting' },
    issues: [], versions: [],
    tasks: [
      { id: 'k1', text: 'Confirm a safe way to contact each person', due: '2027-01-12', done: false },
      { id: 'k2', text: 'Complete safety screening with each person separately', due: '2027-01-13', done: false },
    ],
    documents: [],
    timeline: [{ id: 'e1', on: DEMO_NOW, text: 'Case opened by the mediator.' }],
    invoice: { total: 480, description: 'Joint session (fixed fee)', shares: { a: { percent: 50, status: 'not-requested' }, b: { percent: 50, status: 'not-requested' } } },
    updatedOn: DEMO_NOW,
  };
}
