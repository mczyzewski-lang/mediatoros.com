import type { AppState, Case, Issue, IssueCategory, IssueStatus, Party, PartyId, Position } from '../domain/types';
import { DEFAULT_BRAND, initialsFrom } from '../domain/brand';
import { slotKey } from '../domain/time';

// Every person, practice and figure below is invented for the demo.

const at = (day: string, hour: number) => slotKey(day, hour);
const MON = '2027-01-11', TUE = '2027-01-12', WED = '2027-01-13', THU = '2027-01-14', FRI = '2027-01-15';

function party(id: PartyId, name: string, p: Partial<Party> & Pick<Party, 'email' | 'phone'>): Party {
  return {
    id, name, initials: initialsFrom(name), timezone: 'Europe/London', safeChannel: 'email',
    safeChannelNote: 'Email at any time.', consent: { participation: 'given', safety: 'clear', recordedOn: '2027-01-04T10:00:00.000Z' },
    attempts: [], availability: [], ...p,
  };
}

const pos = (text: string, shared = true, amount?: number): Position => ({ text, shared, ...(amount !== undefined ? { amount } : {}) });

function issue(
  id: string, title: string, category: IssueCategory, status: IssueStatus,
  o: { a?: Position; b?: Position; wording?: string; amount?: number; question?: string; source?: string } = {},
): Issue {
  return {
    id, title, category, status, positions: { a: o.a ?? null, b: o.b ?? null }, wording: o.wording ?? '',
    confirmedByBoth: status === 'agreed', ...(o.amount !== undefined ? { amount: o.amount } : {}),
    ...(o.question ? { question: o.question } : {}), ...(o.source ? { source: o.source } : status === 'agreed' ? { source: 'Recorded by the mediator' } : {}),
  };
}

const room = { started: false, ended: false, mediator: 'joint' as const, a: 'waiting' as const, b: 'waiting' as const };
const fee = (total: number, a: Case['invoice']['shares']['a'], b: Case['invoice']['shares']['b'], description = 'Joint session (fixed fee)') =>
  ({ total, description, shares: { a, b } });

const PREP_SOURCE = 'Agreed in preparation, confirmed by both on 8 Jan 2027';

const case1042: Case = {
  id: '1042', kind: 'Child arrangements and finances', stage: 'preparation', status: 'active',
  parties: {
    a: party('a', 'Alex Morgan', {
      email: 'alex.morgan@example.com', phone: '07700 900142', safeChannel: 'email',
      safeChannelNote: 'Personal email only. Do not use the work address.',
      availability: [at(MON, 14), at(TUE, 10), at(TUE, 14), at(WED, 9), at(THU, 15)],
    }),
    b: party('b', 'Jamie Reed', {
      email: 'jamie.reed@example.org', phone: '07700 900358', safeChannel: 'sms', timezone: 'Europe/Madrid',
      safeChannelNote: 'Text first. Calls after 6pm Madrid time.',
      availability: [at(MON, 14), at(TUE, 11), at(TUE, 14), at(THU, 14), at(FRI, 10)],
    }),
  },
  sessions: [], room,
  issues: [
    issue('i1', 'School weeks', 'schedule', 'agreed', {
      a: pos('Monday to Wednesday with me in term time, then Wednesday after school to Friday with Jamie.'),
      b: pos('Happy with the split week if the Wednesday handover happens at school.'),
      wording: 'In term time the children stay with Alex from Monday to Wednesday morning, and with Jamie from Wednesday after school to Friday.',
      source: PREP_SOURCE,
    }),
    issue('i2', 'Weekends', 'weekends', 'agreed', {
      a: pos('Alternate weekends works for me.'), b: pos('Alternate weekends, ending Sunday evening.'),
      wording: 'Weekends alternate between Alex and Jamie, from Friday after school until Sunday at 6pm.',
      source: PREP_SOURCE,
    }),
    issue('i3', 'Handovers', 'handover', 'agreed', {
      a: pos('At school whenever we can.'),
      b: pos('I would rather not do handovers at the flat for now.', false),
      wording: 'Handovers take place at school. Outside term they take place at 6pm at the leisure centre car park.',
      source: PREP_SOURCE,
    }),
    issue('i4', 'School and health information', 'communication', 'agreed', {
      a: pos('I worry about being left off the school email list.', false),
      b: pos('We should both get reports and appointment letters.'),
      wording: 'Both parents receive school reports and health appointment letters, and either may contact the school directly.',
      source: PREP_SOURCE,
    }),
    issue('i5', 'Monthly support', 'money', 'open', {
      a: pos('£650 a month would cover half of childcare and clubs.', true, 650),
      b: pos('I can manage £500 a month alongside rent on the new flat.', true, 500),
    }),
    issue('i6', 'Holiday priority', 'holidays', 'open', {
      question: 'When a holiday week overlaps the other parent’s weekend, which one applies?',
      a: pos('Holiday weeks should come first, and the missed weekend is swapped.'),
      b: pos('Weekends should stay fixed unless we both agree a swap in advance.'),
    }),
  ],
  versions: [],
  tasks: [
    { id: 'k1', text: 'Book the joint session with Alex and Jamie', due: MON, done: false },
    { id: 'k2', text: 'Re-read both positions on monthly support before the session', due: MON, done: false },
    { id: 'k3', text: 'Send intake forms', due: '2027-01-05', done: true },
  ],
  documents: [
    { id: 'd1', name: 'Intake form · Alex Morgan', visibility: 'a', addedOn: '2027-01-05T09:10:00.000Z' },
    { id: 'd2', name: 'Intake form · Jamie Reed', visibility: 'b', addedOn: '2027-01-06T18:40:00.000Z' },
    { id: 'd3', name: 'Agreement to mediate', visibility: 'both', addedOn: '2027-01-04T10:00:00.000Z' },
  ],
  timeline: [
    { id: 'e1', on: '2027-01-04T09:00:00.000Z', text: 'Case opened after a joint enquiry.' },
    { id: 'e2', on: '2027-01-04T10:00:00.000Z', text: 'Alex and Jamie each agreed to take part. Safety screening completed separately.' },
    { id: 'e3', on: '2027-01-06T18:40:00.000Z', text: 'Both intake forms received.' },
    { id: 'e4', on: '2027-01-08T16:20:00.000Z', text: 'Four topics confirmed by both in preparation calls.' },
    { id: 'e5', on: '2027-01-09T11:05:00.000Z', text: 'Availability received from both for the week of 11 Jan.' },
  ],
  invoice: fee(480, { percent: 50, status: 'not-requested' }, { percent: 50, status: 'not-requested' }),
  updatedOn: '2027-01-09T11:05:00.000Z',
};

const case1038: Case = {
  id: '1038', kind: 'Property and finances', stage: 'session', status: 'active',
  parties: {
    a: party('a', 'Priya Nair', { email: 'priya.nair@example.com', phone: '07700 900211', safeChannelNote: 'Email. Phone only by arrangement.' }),
    b: party('b', 'Tom Okafor', { email: 'tom.okafor@example.net', phone: '07700 900467', safeChannel: 'phone', safeChannelNote: 'Calls on weekday mornings.' }),
  },
  sessions: [{ id: 's1', start: at(MON, 10), durationMin: 60, status: 'confirmed' }], room,
  issues: [
    issue('i1', 'Family home', 'property', 'proposed', {
      a: pos('Sell in the spring and split the proceeds.'), b: pos('I would like twelve months to try to buy Priya out.'),
      wording: 'Tom has until 31 December 2027 to buy out Priya’s share; if not, the house goes on the market in January 2028.',
    }),
    issue('i2', 'Joint savings', 'money', 'agreed', {
      a: pos('Equal split.'), b: pos('Equal split is fine.'),
      wording: 'The joint savings account is closed and the balance divided equally.', source: 'Agreed in session one, 17 Dec 2026',
    }),
    issue('i3', 'Car loan', 'money', 'agreed', {
      a: pos('Tom keeps the car and the loan.'), b: pos('Agreed, I keep both.'),
      wording: 'Tom keeps the car and takes over the remaining loan payments.', source: 'Agreed in session one, 17 Dec 2026',
    }),
    issue('i4', 'Pensions', 'money', 'open', { question: 'Is a pension valuation needed before this can be discussed?', a: pos('I would like both pensions valued first.') }),
    issue('i5', 'Household contents', 'property', 'open', { b: pos('We can sort the furniture between us.') }),
  ],
  versions: [],
  tasks: [
    { id: 'k1', text: 'Ask both to bring mortgage statements to today’s session', due: MON, done: true },
    { id: 'k2', text: 'Follow up on pension valuation request', due: WED, done: false },
  ],
  documents: [
    { id: 'd1', name: 'Mortgage statement (shared by Priya)', visibility: 'both', addedOn: '2027-01-07T08:30:00.000Z' },
    { id: 'd2', name: 'Session one summary', visibility: 'both', addedOn: '2026-12-18T12:00:00.000Z' },
  ],
  timeline: [
    { id: 'e1', on: '2026-12-02T10:00:00.000Z', text: 'Case opened. Referred by a solicitor.' },
    { id: 'e2', on: '2026-12-17T15:00:00.000Z', text: 'Session one held. Savings and car loan agreed.' },
    { id: 'e3', on: '2027-01-07T08:30:00.000Z', text: 'Priya shared a mortgage statement with both.' },
    { id: 'e4', on: '2027-01-08T09:15:00.000Z', text: 'Session two confirmed for Mon 11 Jan, 10:00.' },
  ],
  invoice: fee(720, { percent: 50, status: 'paid' }, { percent: 50, status: 'requested' }, 'Two joint sessions'),
  updatedOn: '2027-01-08T09:15:00.000Z',
};

const case1045: Case = {
  id: '1045', kind: 'Child arrangements', stage: 'scheduling', status: 'active',
  parties: {
    a: party('a', 'Hannah Whitfield', {
      email: 'hannah.whitfield@example.com', phone: '07700 900523', safeChannelNote: 'Email only.',
      availability: [at(WED, 10), at(THU, 14)],
    }),
    b: party('b', 'Marcus Bell', {
      email: 'marcus.bell@example.org', phone: '07700 900684', safeChannel: 'post',
      safeChannelNote: 'Letter to the address on file. No email yet.',
      consent: { participation: 'pending', safety: 'not-assessed' },
      attempts: [
        { id: 't1', on: '2027-01-05T09:00:00.000Z', channel: 'post', outcome: 'no-reply' },
        { id: 't2', on: '2027-01-08T09:00:00.000Z', channel: 'post', outcome: 'no-reply' },
      ],
    }),
  },
  sessions: [], room,
  issues: [
    issue('i1', 'Weekday routine', 'schedule', 'open', { a: pos('School nights with me, one midweek tea with Marcus.') }),
    issue('i2', 'Weekends', 'weekends', 'open', { a: pos('Every other weekend from Saturday morning.') }),
    issue('i3', 'Phone calls', 'communication', 'open', { a: pos('A call before bedtime on the nights apart.', false) }),
  ],
  versions: [],
  tasks: [{ id: 'k1', text: 'Decide whether to write to Marcus a third time', due: TUE, done: false }],
  documents: [{ id: 'd1', name: 'Intake form · Hannah Whitfield', visibility: 'a', addedOn: '2027-01-04T14:00:00.000Z' }],
  timeline: [
    { id: 'e1', on: '2027-01-04T13:00:00.000Z', text: 'Case opened at Hannah’s request.' },
    { id: 'e2', on: '2027-01-05T09:00:00.000Z', text: 'First letter prepared for Marcus.' },
    { id: 'e3', on: '2027-01-08T09:00:00.000Z', text: 'Second letter prepared for Marcus. No reply so far.' },
  ],
  invoice: fee(480, { percent: 50, status: 'not-requested' }, { percent: 50, status: 'not-requested' }),
  updatedOn: '2027-01-08T09:00:00.000Z',
};

const case1031: Case = {
  id: '1031', kind: 'Child arrangements', stage: 'agreement', status: 'active',
  parties: {
    a: party('a', 'Sofia Marino', { email: 'sofia.marino@example.com', phone: '07700 900735', safeChannelNote: 'Email, evenings preferred.' }),
    b: party('b', 'Daniel Marino', { email: 'daniel.marino@example.net', phone: '07700 900846', safeChannel: 'sms', safeChannelNote: 'Text messages.' }),
  },
  sessions: [{ id: 's1', start: '2027-01-07T11:00:00.000Z', durationMin: 60, status: 'completed' }],
  room: { started: true, ended: true, mediator: 'joint', a: 'joint', b: 'joint' },
  issues: [
    issue('i1', 'Term-time week', 'schedule', 'agreed', {
      wording: 'Luca lives with Sofia during the school week and has tea with Daniel every Tuesday and Thursday until 7pm.',
      source: 'Recorded in session, 7 Jan 2027',
    }),
    issue('i2', 'Weekends', 'weekends', 'agreed', {
      wording: 'Luca spends alternate weekends with Daniel, Saturday 10am to Sunday 5pm.', source: 'Recorded in session, 7 Jan 2027',
    }),
    issue('i3', 'School holidays', 'holidays', 'agreed', {
      wording: 'School holidays are shared equally. Holiday weeks take priority over the weekend pattern, which resumes afterwards.',
      source: 'Recorded in session, 7 Jan 2027',
    }),
    issue('i4', 'Football club fees', 'money', 'proposed', { wording: 'Daniel pays the club fees and Sofia pays for kit.' }),
  ],
  versions: [{
    version: 1, createdOn: '2027-01-08T10:00:00.000Z',
    intro: 'This draft sets out arrangements that Sofia Marino and Daniel Marino each confirmed in mediation. It is a working summary for them to check. It is not a court order and it is not legal advice.',
    clauses: [
      { issueId: 'i1', heading: 'Term-time week', text: 'Luca lives with Sofia during the school week and has tea with Daniel every Tuesday and Thursday until 7pm.', source: 'Recorded in session, 7 Jan 2027' },
      { issueId: 'i2', heading: 'Weekends', text: 'Luca spends alternate weekends with Daniel, Saturday 10am to Sunday 5pm.', source: 'Recorded in session, 7 Jan 2027' },
      { issueId: 'i3', heading: 'School holidays', text: 'School holidays are shared equally. Holiday weeks take priority over the weekend pattern, which resumes afterwards.', source: 'Recorded in session, 7 Jan 2027' },
    ],
    missing: [{ issueId: 'i4', title: 'Football club fees', status: 'proposed' }],
    flags: [], status: 'shared', outdated: false, sharedOn: '2027-01-08T15:00:00.000Z',
    acceptances: { a: 'accepted', b: 'pending' },
  }],
  tasks: [{ id: 'k1', text: 'Check whether Daniel has read the shared draft', due: TUE, done: false }],
  documents: [{ id: 'd1', name: 'Draft arrangements · version 1', visibility: 'both', addedOn: '2027-01-08T15:00:00.000Z' }],
  timeline: [
    { id: 'e1', on: '2026-12-10T09:00:00.000Z', text: 'Case opened.' },
    { id: 'e2', on: '2027-01-07T12:00:00.000Z', text: 'Joint session held. Three arrangements recorded as agreed.' },
    { id: 'e3', on: '2027-01-08T15:00:00.000Z', text: 'Version 1 checked by the mediator and shared to both portals.' },
    { id: 'e4', on: '2027-01-09T20:10:00.000Z', text: 'Sofia confirmed version 1 in her portal.' },
  ],
  invoice: fee(480, { percent: 60, status: 'paid' }, { percent: 40, status: 'paid' }),
  updatedOn: '2027-01-09T20:10:00.000Z',
};

const case1047: Case = {
  id: '1047', kind: 'Child arrangements and finances', stage: 'intake', status: 'active',
  parties: {
    a: party('a', 'Grace Adeyemi', {
      email: 'grace.adeyemi@example.com', phone: '07700 900951', safeChannel: 'phone',
      safeChannelNote: 'Call the mobile between 10am and 2pm only. Leave no voicemail.',
      consent: { participation: 'given', safety: 'needs-assessment', recordedOn: '2027-01-08T11:00:00.000Z' },
    }),
    b: party('b', 'Luke Brennan', {
      email: 'luke.brennan@example.org', phone: '07700 900062', safeChannelNote: 'Email.',
      consent: { participation: 'pending', safety: 'not-assessed' },
      attempts: [{ id: 't1', on: '2027-01-07T09:00:00.000Z', channel: 'email', outcome: 'no-reply' }],
    }),
  },
  sessions: [], room, issues: [], versions: [],
  tasks: [{ id: 'k1', text: 'Arrange a separate safety assessment call with Grace', due: MON, done: false }],
  documents: [],
  timeline: [
    { id: 'e1', on: '2027-01-06T15:30:00.000Z', text: 'Case opened at Grace’s request.' },
    { id: 'e2', on: '2027-01-07T09:00:00.000Z', text: 'First invitation prepared for Luke.' },
    { id: 'e3', on: '2027-01-08T11:00:00.000Z', text: 'Safety assessment needed (raised for Grace). Automatic invitations stopped.' },
  ],
  invoice: fee(480, { percent: 50, status: 'not-requested' }, { percent: 50, status: 'not-requested' }),
  updatedOn: '2027-01-08T11:00:00.000Z',
};

const case1044: Case = {
  id: '1044', kind: 'Finances', stage: 'session', status: 'active',
  parties: {
    a: party('a', 'Mei Lin Chen', { email: 'meilin.chen@example.com', phone: '07700 900173', safeChannelNote: 'Email.' }),
    b: party('b', 'Oliver Grant', {
      email: 'oliver.grant@example.net', phone: '+971 50 555 0143', timezone: 'Asia/Dubai',
      safeChannelNote: 'Email. Works Sunday to Thursday, Dubai time.',
    }),
  },
  sessions: [{ id: 's1', start: at(WED, 9), durationMin: 60, status: 'confirmed' }], room,
  issues: [
    issue('i1', 'Overseas income', 'money', 'open', {
      question: 'Which exchange rate date applies to Oliver’s salary?',
      a: pos('Use the rate on the day each payment is made.'), b: pos('A fixed rate, reviewed once a year, is simpler.'),
    }),
    issue('i2', 'Flat rental income', 'property', 'proposed', {
      a: pos('Split the rent equally until the flat is sold.'), b: pos('Equal split after the letting agent’s fee.'),
      wording: 'Rental income from the flat is shared equally after the letting agent’s fee.',
    }),
    issue('i3', 'Travel costs for visits', 'money', 'agreed', {
      wording: 'Oliver pays for his own flights. Mei Lin covers airport transfers in the UK.', source: 'Agreed by email, confirmed by both on 6 Jan 2027',
    }),
  ],
  versions: [],
  tasks: [{ id: 'k1', text: 'Check both have the session time in their own time zone', due: TUE, done: false }],
  documents: [{ id: 'd1', name: 'Letting agent statement', visibility: 'both', addedOn: '2027-01-05T07:45:00.000Z' }],
  timeline: [
    { id: 'e1', on: '2026-12-21T09:00:00.000Z', text: 'Case opened.' },
    { id: 'e2', on: '2027-01-06T06:20:00.000Z', text: 'Travel costs confirmed by both.' },
    { id: 'e3', on: '2027-01-07T10:00:00.000Z', text: 'Session confirmed for Wed 13 Jan, 09:00 London (13:00 Dubai).' },
  ],
  invoice: fee(540, { percent: 30, status: 'requested' }, { percent: 70, status: 'requested' }, 'Joint session with overseas scheduling'),
  updatedOn: '2027-01-07T10:00:00.000Z',
};

const case1036: Case = {
  id: '1036', kind: 'Child arrangements', stage: 'preparation', status: 'paused',
  statusReason: 'Both asked for a pause while they try couples counselling. Review on 1 Feb.',
  parties: {
    a: party('a', 'Imogen Clarke', { email: 'imogen.clarke@example.com', phone: '07700 900284', safeChannelNote: 'Email.' }),
    b: party('b', 'Ravi Shah', { email: 'ravi.shah@example.org', phone: '07700 900395', safeChannel: 'sms', safeChannelNote: 'Text messages.' }),
  },
  sessions: [], room,
  issues: [
    issue('i1', 'Living arrangements', 'schedule', 'open', { a: pos('Nothing should change while we are in counselling.'), b: pos('Agreed, keep things as they are for now.') }),
    issue('i2', 'Nursery pick-ups', 'handover', 'proposed', { wording: 'Ravi collects on Mondays and Tuesdays, Imogen on the other days.' }),
  ],
  versions: [],
  tasks: [{ id: 'k1', text: 'Review with both on 1 Feb', due: '2027-02-01', done: false }],
  documents: [{ id: 'd1', name: 'Agreement to mediate', visibility: 'both', addedOn: '2026-12-01T10:00:00.000Z' }],
  timeline: [
    { id: 'e1', on: '2026-12-01T09:30:00.000Z', text: 'Case opened.' },
    { id: 'e2', on: '2026-12-15T17:00:00.000Z', text: 'Case put on hold at the request of both.' },
  ],
  invoice: fee(240, { percent: 50, status: 'paid' }, { percent: 50, status: 'paid' }, 'Preparation meetings'),
  updatedOn: '2026-12-15T17:00:00.000Z',
};

const case1026: Case = {
  id: '1026', kind: 'Finances', stage: 'closed', status: 'closed', statusReason: 'Arrangements confirmed by both.',
  parties: {
    a: party('a', 'Eleanor Hughes', { email: 'eleanor.hughes@example.com', phone: '07700 900406', safeChannelNote: 'Email.' }),
    b: party('b', 'Robert Hughes', { email: 'robert.hughes@example.net', phone: '07700 900517', safeChannel: 'phone', safeChannelNote: 'Landline, afternoons.' }),
  },
  sessions: [{ id: 's1', start: '2026-12-09T14:00:00.000Z', durationMin: 60, status: 'completed' }],
  room: { started: true, ended: true, mediator: 'joint', a: 'joint', b: 'joint' },
  issues: [
    issue('i1', 'Holiday cottage', 'property', 'agreed', { wording: 'The cottage is sold and the proceeds divided 55/45 in Eleanor’s favour.', source: 'Recorded in session, 9 Dec 2026' }),
    issue('i2', 'Shared credit card', 'money', 'agreed', { wording: 'Robert clears the shared credit card from his share of the sale.', source: 'Recorded in session, 9 Dec 2026' }),
  ],
  versions: [{
    version: 1, createdOn: '2026-12-10T09:00:00.000Z',
    intro: 'This draft sets out arrangements that Eleanor Hughes and Robert Hughes each confirmed in mediation. It is a working summary for them to check. It is not a court order and it is not legal advice.',
    clauses: [
      { issueId: 'i1', heading: 'Holiday cottage', text: 'The cottage is sold and the proceeds divided 55/45 in Eleanor’s favour.', source: 'Recorded in session, 9 Dec 2026' },
      { issueId: 'i2', heading: 'Shared credit card', text: 'Robert clears the shared credit card from his share of the sale.', source: 'Recorded in session, 9 Dec 2026' },
    ],
    missing: [], flags: [], status: 'shared', outdated: false, sharedOn: '2026-12-10T11:00:00.000Z',
    acceptances: { a: 'accepted', b: 'accepted' },
  }],
  tasks: [],
  documents: [{ id: 'd1', name: 'Draft arrangements · version 1', visibility: 'both', addedOn: '2026-12-10T11:00:00.000Z' }],
  timeline: [
    { id: 'e1', on: '2026-11-18T09:00:00.000Z', text: 'Case opened.' },
    { id: 'e2', on: '2026-12-09T15:00:00.000Z', text: 'Joint session held. Both topics agreed.' },
    { id: 'e3', on: '2026-12-12T08:00:00.000Z', text: 'Both confirmed version 1. Case closed.' },
  ],
  invoice: fee(480, { percent: 50, status: 'paid' }, { percent: 50, status: 'paid' }),
  updatedOn: '2026-12-12T08:00:00.000Z',
};

export function seedState(): AppState {
  return {
    schema: 1,
    brand: { ...DEFAULT_BRAND },
    cases: JSON.parse(JSON.stringify([case1042, case1038, case1045, case1031, case1047, case1044, case1036, case1026])) as Case[],
    nextCaseNumber: 1048,
    maxContactAttempts: 4,
    mediatorAvailability: [
      at(MON, 14), at(MON, 15), at(TUE, 10), at(TUE, 11), at(TUE, 14), at(WED, 9), at(WED, 10), at(WED, 15),
      at(THU, 14), at(THU, 15), at(FRI, 10), at(FRI, 11),
    ],
  };
}
