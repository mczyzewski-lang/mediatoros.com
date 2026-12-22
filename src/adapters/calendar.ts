import type { Case, PartyId, Session } from '../domain/types';
import { formatDayTime, formatTime, addMinutes, tzCity, MEDIATOR_TZ } from '../domain/time';

export interface CalendarEntry {
  title: string;
  when: string;
  zone: string;
}

/** Simulated calendar adapter. A real one would write to the mediator's calendar provider. */
export interface CalendarAdapter {
  describe(c: Case, session: Session, viewer: 'mediator' | PartyId): CalendarEntry;
}

export const simulatedCalendar: CalendarAdapter = {
  describe(c, session, viewer) {
    const tz = viewer === 'mediator' ? MEDIATOR_TZ : c.parties[viewer].timezone;
    return {
      title: viewer === 'mediator' ? `Case #${c.id} joint session` : 'Mediation session',
      when: `${formatDayTime(session.start, tz)} to ${formatTime(addMinutes(session.start, session.durationMin), tz)}`,
      zone: `${tzCity(tz)} time`,
    };
  },
};
