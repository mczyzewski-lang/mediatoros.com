import type { Acceptance, AgreementClause, Case, IssueStatus, PartyId, PracticeBrand, ShareStatus } from './types';
import { shareAmount } from './billing';
import { textOn } from './brand';
import { latestVersion } from './agreement';
import { upcomingSession } from './availability';
import { caseTitle, firstName } from './util';
import { formatDayTime, tzCity } from './time';

/**
 * Everything one person's portal may show. Views render this object and never
 * touch the source Case, so the other person's answers, contact details and
 * availability cannot reach the screen by accident.
 */
export interface PortalView {
  partyId: PartyId;
  brand: { name: string; initials: string; colour: string; textOn: string; domain: string };
  caseRef: string;
  caseTitle: string;
  firstName: string;
  participation: 'pending' | 'given' | 'declined';
  caseStatus: Case['status'];
  session: { when: string; zone: string } | null;
  ownAnswers: { issueId: string; topic: string; text: string; amount?: number; shared: boolean }[];
  agenda: { title: string; status: IssueStatus }[];
  agreement:
    | { state: 'none' }
    | { state: 'updating' }
    | { state: 'shared'; version: number; intro: string; clauses: Pick<AgreementClause, 'heading' | 'text'>[]; yours: Acceptance };
  fee: { amount: number; status: ShareStatus };
}

export function buildPortalView(c: Case, id: PartyId, brand: PracticeBrand): PortalView {
  const me = c.parties[id];
  const session = upcomingSession(c);
  const latest = latestVersion(c);
  let agreement: PortalView['agreement'] = { state: 'none' };
  if (latest?.status === 'shared') {
    agreement = {
      state: 'shared',
      version: latest.version,
      intro: latest.intro,
      clauses: latest.clauses.map((cl) => ({ heading: cl.heading, text: cl.text })),
      yours: latest.acceptances[id],
    };
  } else if (c.versions.some((v) => v.sharedOn)) {
    agreement = { state: 'updating' };
  }
  return {
    partyId: id,
    brand: { ...brand, textOn: textOn(brand.colour) },
    caseRef: c.id,
    caseTitle: caseTitle(c),
    firstName: firstName(me.name),
    participation: me.consent.participation,
    caseStatus: c.status,
    session: session ? { when: formatDayTime(session.start, me.timezone), zone: tzCity(me.timezone) } : null,
    ownAnswers: c.issues.flatMap((i) => {
      const p = i.positions[id];
      return p ? [{ issueId: i.id, topic: i.title, text: p.text, shared: p.shared, ...(p.amount !== undefined ? { amount: p.amount } : {}) }] : [];
    }),
    agenda: c.issues.map((i) => ({ title: i.title, status: i.status })),
    agreement,
    fee: { amount: shareAmount(c.invoice, id), status: c.invoice.shares[id].status },
  };
}
