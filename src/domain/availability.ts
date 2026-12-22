import type { Case, Session } from './types';
import { clone, logEvent, nextId } from './util';
import { DEMO_NOW, formatDayTime } from './time';

export function toggleSlot(list: string[], key: string): string[] {
  return list.includes(key) ? list.filter((k) => k !== key) : [...list, key].sort();
}

export function upcomingSession(c: Case): Session | undefined {
  return c.sessions.find((s) => s.status === 'confirmed');
}

/** Slots the mediator cannot offer to this case because another case holds them. */
export function mediatorBusy(cases: Case[], exceptCaseId: string): string[] {
  return cases
    .filter((c) => c.id !== exceptCaseId)
    .flatMap((c) => c.sessions.filter((s) => s.status === 'confirmed').map((s) => s.start));
}

/** The real overlap: all three said yes, the slot is in the future and not taken elsewhere. */
export function commonSlots(
  mediator: string[], a: string[], b: string[], busy: string[] = [], now: string = DEMO_NOW,
): string[] {
  const inA = new Set(a);
  const inB = new Set(b);
  const taken = new Set(busy);
  return [...new Set(mediator)]
    .filter((k) => inA.has(k) && inB.has(k) && !taken.has(k) && k > now)
    .sort();
}

export function canBook(c: Case): boolean {
  return c.status === 'active';
}

/** Books the session, or moves the existing booking. A case never holds two upcoming sessions. */
export function bookSession(c: Case, start: string, durationMin = 60): Case {
  const next = clone(c);
  const existing = upcomingSession(next);
  if (existing) {
    if (existing.start === start) return c;
    const from = existing.start;
    existing.start = start;
    existing.durationMin = durationMin;
    logEvent(next, `Session moved from ${formatDayTime(from)} to ${formatDayTime(start)} (London time).`);
  } else {
    next.sessions.push({ id: nextId('s', next.sessions), start, durationMin, status: 'confirmed' });
    next.room = { started: false, ended: false, mediator: 'joint', a: 'waiting', b: 'waiting' };
    logEvent(next, `Session confirmed for ${formatDayTime(start)} (London time). Separate invitations prepared.`);
  }
  if (next.stage === 'intake' || next.stage === 'preparation' || next.stage === 'scheduling') next.stage = 'session';
  return next;
}

export function cancelSession(c: Case): Case {
  const next = clone(c);
  const existing = upcomingSession(next);
  if (!existing) return c;
  existing.status = 'cancelled';
  logEvent(next, `Booking for ${formatDayTime(existing.start)} cancelled.`);
  if (next.stage === 'session') next.stage = 'scheduling';
  return next;
}
