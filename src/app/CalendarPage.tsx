import { useStore } from '../state/store';
import { href } from '../state/router';
import { caseTitle } from '../domain/util';
import { WEEK_DAYS, dayKey, formatDay, formatTime, tzCity, DEMO_TODAY, MEDIATOR_TZ } from '../domain/time';
import { Icon, Pill } from '../ui/kit';

export function CalendarPage() {
  const { state } = useStore();
  const all = state.cases.flatMap((c) => c.sessions.filter((s) => s.status !== 'cancelled').map((s) => ({ c, s })));
  const inWeek = all.filter(({ s }) => (WEEK_DAYS as readonly string[]).includes(dayKey(s.start)));
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Calendar</h1>
          <p className="muted">Week of 11 January 2027 · times in London · {inWeek.length} session{inWeek.length === 1 ? '' : 's'} booked</p>
        </div>
      </header>
      <ol className="cal">
        {WEEK_DAYS.map((day) => {
          const items = inWeek.filter(({ s }) => dayKey(s.start) === day).sort((x, y) => x.s.start.localeCompare(y.s.start));
          return (
            <li key={day} className={`cal-day${day === DEMO_TODAY ? ' cal-today' : ''}`}>
              <h2>{formatDay(`${day}T12:00:00.000Z`)}{day === DEMO_TODAY && <Pill tone="agreed">Today</Pill>}</h2>
              {items.length === 0 ? <p className="muted">No sessions</p> : (
                <ul className="rows">
                  {items.map(({ c, s }) => (
                    <li key={`${c.id}-${s.id}`} data-testid="cal-session">
                      <a className="row-link" href={href(`/case/${c.id}/availability`)}>
                        <span className="row-time num">{formatTime(s.start)}</span>
                        <span className="row-main">
                          <strong>{caseTitle(c)}</strong>
                          <span className="muted">
                            #{c.id} · {(['a', 'b'] as const).filter((id) => c.parties[id].timezone !== MEDIATOR_TZ)
                              .map((id) => `${formatTime(s.start, c.parties[id].timezone)} in ${tzCity(c.parties[id].timezone)}`).join(' · ') || 'All in London time'}
                          </span>
                        </span>
                        {s.status === 'completed' ? <Pill>Finished</Pill> : <Icon name="arrow" />}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
      <p className="muted small">Example view. No external calendar is connected in the demo.</p>
    </div>
  );
}
