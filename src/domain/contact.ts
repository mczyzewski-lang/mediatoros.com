import type { Case, CaseStatus, Consent, PartyId } from './types';
import { PARTY_IDS } from './types';
import { clone, firstName, logEvent, nextId } from './util';
import { DEMO_NOW } from './time';

export interface HaltState {
  halted: boolean;
  reason?: string;
}

/** Automatic invitations stop as soon as anything suggests a person should not be chased. */
export function invitesHalted(c: Case): HaltState {
  if (c.status === 'paused') return { halted: true, reason: 'This case is on hold.' };
  if (c.status === 'stopped') return { halted: true, reason: 'Mediation was stopped for this case.' };
  if (c.status === 'closed') return { halted: true, reason: 'This case is closed.' };
  for (const id of PARTY_IDS) {
    const p = c.parties[id];
    if (p.consent.safety === 'needs-assessment') {
      return { halted: true, reason: `A safety assessment is needed before anyone is contacted again.` };
    }
  }
  for (const id of PARTY_IDS) {
    const p = c.parties[id];
    if (p.consent.participation === 'declined') {
      return { halted: true, reason: `${firstName(p.name)} declined to take part.` };
    }
  }
  return { halted: false };
}

export function canAttemptContact(c: Case, id: PartyId, max: number): { ok: boolean; reason?: string } {
  const halt = invitesHalted(c);
  if (halt.halted) return { ok: false, reason: halt.reason };
  const p = c.parties[id];
  if (p.consent.participation === 'given') return { ok: false, reason: `${firstName(p.name)} has already replied.` };
  if (p.attempts.length >= max) {
    return { ok: false, reason: `Limit of ${max} attempts reached. No further invitations are prepared.` };
  }
  return { ok: true };
}

export function logAttempt(c: Case, id: PartyId, max: number): Case {
  if (!canAttemptContact(c, id, max).ok) return c;
  const next = clone(c);
  const p = next.parties[id];
  p.attempts.push({ id: nextId('t', p.attempts), on: DEMO_NOW, channel: p.safeChannel, outcome: 'no-reply' });
  logEvent(next, `Contact attempt ${p.attempts.length} of ${max} recorded for ${firstName(p.name)} (demo, nothing sent).`);
  return next;
}

export function recordParticipation(c: Case, id: PartyId, value: Consent['participation']): Case {
  const next = clone(c);
  const p = next.parties[id];
  p.consent.participation = value;
  p.consent.recordedOn = DEMO_NOW;
  const last = p.attempts[p.attempts.length - 1];
  if (last && value !== 'pending') last.outcome = 'replied';
  if (value === 'declined') {
    logEvent(next, `${firstName(p.name)} declined to take part. Automatic invitations stopped for this case.`);
  } else if (value === 'given') {
    logEvent(next, `${firstName(p.name)} agreed to take part. This covers taking part only.`);
  } else {
    logEvent(next, `Consent for ${firstName(p.name)} set back to awaiting reply.`);
  }
  return next;
}

export function recordSafety(c: Case, id: PartyId, value: Consent['safety']): Case {
  const next = clone(c);
  const p = next.parties[id];
  p.consent.safety = value;
  logEvent(
    next,
    value === 'needs-assessment'
      ? `Safety assessment needed (raised for ${firstName(p.name)}). Automatic invitations stopped.`
      : value === 'clear'
        ? `Safety screening for ${firstName(p.name)} recorded as complete.`
        : `Safety screening for ${firstName(p.name)} reset.`,
  );
  return next;
}

export function setCaseStatus(c: Case, status: CaseStatus, reason: string): Case {
  const next = clone(c);
  next.status = status;
  next.statusReason = status === 'active' ? undefined : reason;
  if (status === 'closed') next.stage = 'closed';
  if (status !== 'active') {
    for (const s of next.sessions) if (s.status === 'confirmed') s.status = 'cancelled';
  }
  const label: Record<CaseStatus, string> = {
    active: 'Case resumed.',
    paused: `Case put on hold. ${reason}`,
    stopped: `Mediation stopped. ${reason}`,
    closed: `Case closed. ${reason}`,
  };
  logEvent(next, label[status].trim());
  return next;
}
