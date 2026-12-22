import type { Case } from './types';
import { PARTY_IDS } from './types';
import { commonSlots, mediatorBusy, upcomingSession } from './availability';
import { latestVersion } from './agreement';
import { firstName } from './util';

export interface Decision {
  caseId: string;
  text: string;
  to: string;
}

/** Things only the mediator can decide. Derived from state, never stored. */
export function decisionsFor(c: Case, all: Case[], mediatorAvailability: string[], maxAttempts: number): Decision[] {
  if (c.status === 'closed' || c.status === 'stopped') return [];
  const out: Decision[] = [];
  const add = (text: string, tab = '') => out.push({ caseId: c.id, text, to: `/case/${c.id}${tab}` });
  if (c.status === 'paused') {
    add('On hold. Decide whether to resume or close.');
    return out;
  }
  for (const id of PARTY_IDS) {
    const p = c.parties[id];
    if (p.consent.safety === 'needs-assessment') add(`Safety assessment needed before any further contact (${firstName(p.name)}).`);
    if (p.consent.participation === 'declined') add(`${firstName(p.name)} declined to take part. Decide how to close.`);
    if (p.consent.participation === 'pending' && p.attempts.length >= maxAttempts) {
      add(`${firstName(p.name)} has not replied after ${p.attempts.length} attempts. No more invitations will be prepared.`);
    }
  }
  const { a, b } = c.parties;
  if (!upcomingSession(c) && !c.room.ended && a.availability.length > 0 && b.availability.length > 0 &&
    commonSlots(mediatorAvailability, a.availability, b.availability, mediatorBusy(all, c.id)).length === 0) {
    add('No shared time this week. Ask for more availability or add your own.', '/availability');
  }
  const v = latestVersion(c);
  if (v?.status === 'draft' && !v.outdated) add(`Draft version ${v.version} is waiting for your check.`, '/agreement');
  if (v && (v.status === 'superseded' || v.outdated)) add('Arrangements changed after the last draft. Generate a new one.', '/agreement');
  if (v?.status === 'reviewed') add(`Version ${v.version} is checked and ready to share.`, '/agreement');
  return out;
}
