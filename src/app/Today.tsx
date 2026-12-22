import { useStore } from '../state/store';
import { href } from '../state/router';
import { findCase } from '../state/repository';
import { decisionsFor } from '../domain/attention';
import { upcomingSession } from '../domain/availability';
import { latestVersion } from '../domain/agreement';
import { caseTitle } from '../domain/util';
import { DEMO_TODAY, dayKey, formatTime, tzCity } from '../domain/time';
import { AvatarPair, Icon, Pill } from '../ui/kit';
import { WaveBackground } from '../ui/WaveBackground';

export function Today() {
  const { state, actions } = useStore();
  const sessions = state.cases
    .flatMap((c) => c.sessions.filter((s) => s.status !== 'cancelled' && dayKey(s.start) === DEMO_TODAY).map((s) => ({ c, s })))
    .sort((x, y) => x.s.start.localeCompare(y.s.start));
  const tasks = state.cases
    .filter((c) => c.status === 'active')
    .flatMap((c) => c.tasks.filter((t) => !t.done).map((t) => ({ c, t })))
    .sort((x, y) => x.t.due.localeCompare(y.t.due) || Number(x.c.id) - Number(y.c.id));
  const next = tasks[0];
  const decisions = state.cases.flatMap((c) => decisionsFor(c, state.cases, state.mediatorAvailability, state.maxContactAttempts));
  const active = state.cases.filter((c) => c.status === 'active').length;

  const demo = findCase(state, '1042');
  const v = demo ? latestVersion(demo) : undefined;
  const route = demo ? [
    { label: 'Compare what Alex and Jamie shared', to: '/case/1042/preparation', done: false },
    { label: 'Book a time all three can make', to: '/case/1042/availability', done: Boolean(upcomingSession(demo)) || demo.room.ended },
    { label: 'Open the session room', to: '/case/1042/session', done: demo.room.started },
    { label: 'Record monthly support as agreed', to: '/case/1042/session', done: demo.issues.find((i) => i.id === 'i5')?.status === 'agreed' },
    { label: 'Generate and check the draft', to: '/case/1042/agreement', done: v?.status === 'reviewed' || v?.status === 'shared' },
    { label: 'Share it, then confirm in each portal', to: '/case/1042/agreement', done: v?.status === 'shared' && v.acceptances.a === 'accepted' && v.acceptances.b === 'accepted' },
  ] : [];

  return (
    <div className="page">
      <section className="welcome case-stage" aria-labelledby="today-h">
        <WaveBackground />
        <div className="welcome-inner">
          <p className="eyebrow">Monday 11 January 2027 · demo date</p>
          <h1 id="today-h">Good morning</h1>
          <p>{sessions.length} session{sessions.length === 1 ? '' : 's'} today · {active} active cases · {decisions.length} need{decisions.length === 1 ? 's' : ''} a decision</p>
        </div>
      </section>

      <div className="grid-2">
        <div className="stack">
          <section className="card" aria-labelledby="t-sessions">
            <h2 id="t-sessions">Today’s sessions</h2>
            {sessions.length === 0 ? <p className="muted">No sessions today.</p> : (
              <ul className="rows">
                {sessions.map(({ c, s }) => (
                  <li key={`${c.id}-${s.id}`}>
                    <a className="row-link" href={href(`/case/${c.id}/session`)}>
                      <span className="row-time num">{formatTime(s.start)}</span>
                      <span className="row-main">
                        <strong>{caseTitle(c)}</strong>
                        <span className="muted">Case #{c.id} · {c.kind}{c.parties.b.timezone !== c.parties.a.timezone ? ` · ${formatTime(s.start, c.parties.b.timezone)} in ${tzCity(c.parties.b.timezone)}` : ''}</span>
                      </span>
                      {s.status === 'completed' ? <Pill>Finished</Pill> : <Icon name="arrow" />}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <a className="text-link" href={href('/app/calendar')}>See the week <Icon name="arrow" size={16} /></a>
          </section>

          <section className="card" aria-labelledby="t-task">
            <h2 id="t-task">Next task</h2>
            {next ? (
              <div className="next-task">
                <label className="check">
                  <input type="checkbox" checked={false} onChange={() => actions.toggleTask(next.c.id, next.t.id)} />
                  <span>{next.t.text}</span>
                </label>
                <a className="muted" href={href(`/case/${next.c.id}`)}>Case #{next.c.id} · {caseTitle(next.c)}</a>
                <p className="muted small">{tasks.length - 1} more open task{tasks.length - 1 === 1 ? '' : 's'} across your cases</p>
              </div>
            ) : <p className="muted">Nothing outstanding.</p>}
          </section>
        </div>

        <div className="stack">
          <section className="card" aria-labelledby="t-dec">
            <h2 id="t-dec">Needs your decision</h2>
            {decisions.length === 0 ? <p className="muted">No cases are waiting on you.</p> : (
              <ul className="rows">
                {decisions.map((d, i) => {
                  const c = findCase(state, d.caseId)!;
                  return (
                    <li key={i}>
                      <a className="row-link" href={href(d.to)}>
                        <AvatarPair a={c.parties.a.initials} b={c.parties.b.initials} />
                        <span className="row-main"><strong>#{c.id} · {caseTitle(c)}</strong><span className="muted">{d.text}</span></span>
                        <Icon name="arrow" />
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {demo && (
            <section className="card" aria-labelledby="t-route">
              <h2 id="t-route">Three-minute route · case #1042</h2>
              <ol className="route">
                {route.map((r, i) => (
                  <li key={r.label} className={r.done ? 'done' : ''}>
                    <span className="route-no">{r.done ? <Icon name="check" size={14} /> : i + 1}</span>
                    <a href={href(r.to)}>{r.label}{r.done && <span className="sr-only"> (done)</span>}</a>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
