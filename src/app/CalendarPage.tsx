import type { CSSProperties } from 'react';
import { useStore } from '../state/store';
import { href } from '../state/router';
import { caseTitle } from '../domain/util';
import { WEEK_DAYS, dayKey, formatDay, formatDayTime, formatTime, addMinutes, slotKey, tzCity, DEMO_NOW, DEMO_TODAY, MEDIATOR_TZ } from '../domain/time';
import { Pill } from '../ui/kit';

const FIRST_HOUR = 8;
const LAST_HOUR = 18;
const HOURS = Array.from({ length: LAST_HOUR - FIRST_HOUR }, (_, i) => FIRST_HOUR + i);

/** Hours since the top of the grid, in the mediator's time zone. */
function gridHour(iso: string): number {
  const [h, m] = formatTime(iso).split(':').map(Number);
  return (h ?? 0) + (m ?? 0) / 60 - FIRST_HOUR;
}

export function CalendarPage() {
  const { state } = useStore();
  const all = state.cases.flatMap((c) => c.sessions.filter((s) => s.status !== 'cancelled').map((s) => ({ c, s })));
  const inWeek = all.filter(({ s }) => (WEEK_DAYS as readonly string[]).includes(dayKey(s.start))).sort((x, y) => x.s.start.localeCompare(y.s.start));
  const next = inWeek.find(({ s }) => s.status === 'confirmed' && s.start >= DEMO_NOW);
  const taken = new Set(inWeek.map(({ s }) => s.start));
  const open = state.mediatorAvailability.filter((k) => k > DEMO_NOW && !taken.has(k));
  const now = gridHour(DEMO_NOW);

  return (
    <div className="page page-wide">
      <header className="page-head">
        <div>
          <h1>Calendar</h1>
          <p className="muted">Week of 11 January 2027 · times in London · {inWeek.length} session{inWeek.length === 1 ? '' : 's'} booked</p>
        </div>
      </header>

      <dl className="stats cal-stats">
        <div><dt>Sessions this week</dt><dd className="num">{inWeek.length}</dd></div>
        <div><dt>Next session</dt><dd className="cal-next">{next ? <a href={href(`/case/${next.c.id}/session`)}>{formatDayTime(next.s.start)} · {caseTitle(next.c)}</a> : 'None booked'}</dd></div>
        <div><dt>Hours still open</dt><dd className="num">{open.length}</dd></div>
      </dl>

      <div className="cal-wrap" style={{ '--hours': HOURS.length } as CSSProperties}>
        <div className="cal-axis" aria-hidden="true">
          {HOURS.map((h) => <span key={h} className="num">{String(h).padStart(2, '0')}:00</span>)}
        </div>
        <ol className="cal">
          {WEEK_DAYS.map((day) => {
            const items = inWeek.filter(({ s }) => dayKey(s.start) === day);
            const today = day === DEMO_TODAY;
            const [weekday, dateNo, month] = formatDay(`${day}T12:00:00.000Z`).split(' ');
            return (
              <li key={day} className={`cal-day${today ? ' cal-today' : ''}`}>
                <h2>
                  <span className="cal-weekday">{weekday}</span>
                  <span className="cal-date num">{dateNo}</span>
                  <span className="cal-month">{month}</span>
                  {today && <Pill tone="agreed">Today</Pill>}
                </h2>
                <div className="cal-body">
                  {HOURS.filter((h) => state.mediatorAvailability.includes(slotKey(day, h)) && !taken.has(slotKey(day, h))).map((h) => (
                    <span key={h} className="cal-open" style={{ '--top': h - FIRST_HOUR, '--len': 1 } as CSSProperties} aria-hidden="true" />
                  ))}
                  {today && now >= 0 && now <= HOURS.length && <span className="cal-now" style={{ '--top': now } as CSSProperties} aria-hidden="true"><i className="num">{formatTime(DEMO_NOW)}</i></span>}
                  {items.length === 0 && <p className="cal-empty muted">No sessions</p>}
                  {items.map(({ c, s }) => {
                    const others = (['a', 'b'] as const).filter((id) => c.parties[id].timezone !== MEDIATOR_TZ)
                      .map((id) => `${formatTime(s.start, c.parties[id].timezone)} in ${tzCity(c.parties[id].timezone)}`).join(' · ');
                    return (
                      <a key={`${c.id}-${s.id}`} data-testid="cal-session" href={href(`/case/${c.id}/availability`)}
                        className={`cal-event${s.status === 'completed' ? ' cal-done' : ''}`}
                        style={{ '--top': gridHour(s.start), '--len': s.durationMin / 60 } as CSSProperties}>
                        <span className="cal-time num">{formatTime(s.start)}–{formatTime(addMinutes(s.start, s.durationMin))}</span>
                        <strong>{caseTitle(c)}</strong>
                        <span className="cal-meta">#{c.id} · {others || 'All in London time'}</span>
                        {s.status === 'completed' && <Pill>Finished</Pill>}
                      </a>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      <ul className="cal-legend" aria-label="Legend">
        <li><span className="key key-event" /> Booked session</li>
        <li><span className="key key-open" /> You are available</li>
        <li><span className="key key-now" /> Now</li>
      </ul>
      <p className="muted small">Example view. No external calendar is connected in the demo.</p>
    </div>
  );
}
