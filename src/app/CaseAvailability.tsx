import { useState } from 'react';
import type { Case } from '../domain/types';
import { useStore } from '../state/store';
import { canBook, commonSlots, mediatorBusy, upcomingSession } from '../domain/availability';
import { invitesHalted } from '../domain/contact';
import { firstName } from '../domain/util';
import { DAY_HOURS, MEDIATOR_TZ, WEEK_DAYS, formatDay, formatDayTime, formatTime, slotKey, tzCity } from '../domain/time';
import { invitationFor } from '../adapters/documents';
import { Dialog, EmptyState, Pill, toast } from '../ui/kit';
import { InvitationCard } from '../ui/Documents';

type Who = 'm' | 'a' | 'b';

export function CaseAvailability({ c }: { c: Case }) {
  const { state, actions } = useStore();
  const [who, setWho] = useState<Who>('m');
  const [zone, setZone] = useState(MEDIATOR_TZ);
  const [pending, setPending] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [showInvites, setShowInvites] = useState(false);

  const a = c.parties.a, b = c.parties.b;
  const names: Record<Who, string> = { m: 'You', a: firstName(a.name), b: firstName(b.name) };
  const lists: Record<Who, string[]> = { m: state.mediatorAvailability, a: a.availability, b: b.availability };
  const busy = mediatorBusy(state.cases, c.id);
  const common = commonSlots(lists.m, lists.a, lists.b, busy);
  const session = upcomingSession(c);
  const halt = invitesHalted(c);
  const consentMissing = a.consent.participation !== 'given' || b.consent.participation !== 'given';
  const blocked = !canBook(c) || halt.halted ? halt.reason ?? 'This case is not active.' : consentMissing ? 'Both people need to agree to take part before a session is booked.' : null;
  const zones = [...new Set([MEDIATOR_TZ, a.timezone, b.timezone])];
  const zoneOwner = (z: string) => [z === MEDIATOR_TZ ? 'you' : '', z === a.timezone ? names.a : '', z === b.timezone ? names.b : ''].filter(Boolean).join(', ');
  const threeZones = (k: string) => zones.map((z) => `${formatTime(k, z)} ${tzCity(z)}`).join(' · ');

  const toggle = (key: string) => (who === 'm' ? actions.toggleMediatorSlot(key) : actions.togglePartySlot(c.id, who, key));
  const confirm = () => {
    if (!pending) return;
    actions.bookSession(c.id, pending);
    toast(session ? 'Session moved. Updated invitations are in preview.' : 'Session confirmed. Invitations are in preview.');
    setPending(null);
  };

  return (
    <div className="stack">
      {session && (
        <section className="banner banner-ok" aria-label="Booked session" data-testid="booked">
          <div>
            <strong>Session booked: {formatDayTime(session.start)} London</strong>
            <span className="muted">{threeZones(session.start)}</span>
          </div>
          <div className="btn-row">
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setShowInvites(true)}>View invitations</button>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => { actions.cancelSession(c.id); toast('Booking cancelled.'); }}>Cancel booking</button>
          </div>
        </section>
      )}
      {blocked && <div className="banner banner-alert" role="status"><div><strong>Booking is not available.</strong> {blocked}</div></div>}

      <div className="grid-2 grid-avail">
        <section className="card" aria-labelledby="av-grid">
          <h2 id="av-grid">Week of 11 January</h2>
          <div className="avail-controls">
            <fieldset className="seg-field">
              <legend>Mark availability for</legend>
              <div className="seg" role="radiogroup">
                {(['m', 'a', 'b'] as Who[]).map((w) => (
                  <label key={w} className={who === w ? 'on' : ''}>
                    <input type="radio" name="avail-who" checked={who === w} onChange={() => setWho(w)} />
                    <span className={`dot dot-${w}`} aria-hidden="true" />{names[w]}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="field">
              <label htmlFor="av-zone">Show times in</label>
              <select id="av-zone" value={zone} onChange={(e) => setZone(e.target.value)}>
                {zones.map((z) => <option key={z} value={z}>{tzCity(z)} ({zoneOwner(z)})</option>)}
              </select>
            </div>
          </div>
          <table className="avail" data-testid="avail-grid">
            <caption className="sr-only">Availability grid. Each cell shows who is free. Select a cell to change {names[who] === 'You' ? 'your' : `${names[who]}’s`} availability.</caption>
            <thead>
              <tr>
                <th scope="col"><span className="sr-only">Time</span></th>
                {WEEK_DAYS.map((d) => <th key={d} scope="col">{formatDay(`${d}T12:00:00.000Z`).replace(',', '').split(' ').slice(0, 2).join(' ')}</th>)}
              </tr>
            </thead>
            <tbody>
              {DAY_HOURS.map((h) => (
                <tr key={h}>
                  <th scope="row" className="num">{formatTime(slotKey(WEEK_DAYS[0], h), zone)}</th>
                  {WEEK_DAYS.map((d) => {
                    const key = slotKey(d, h);
                    const isBusy = busy.includes(key);
                    const on = lists[who].includes(key);
                    const isCommon = common.includes(key);
                    const isBooked = session?.start === key;
                    const free = (['m', 'a', 'b'] as Who[]).filter((w) => lists[w].includes(key));
                    const label = `${formatDayTime(key, zone)}. ${free.length ? `Free: ${free.map((w) => names[w]).join(', ')}` : 'Nobody free'}${isBusy ? '. You have another session' : ''}${isBooked ? '. Booked' : isCommon ? '. Shared time' : ''}`;
                    return (
                      <td key={d}>
                        <button type="button" data-slot={key} className={`slot${isCommon ? ' slot-common' : ''}${isBooked ? ' slot-booked' : ''}${isBusy ? ' slot-busy' : ''}`}
                          aria-pressed={on} aria-label={label} onClick={() => toggle(key)}>
                          <span className="slot-dots" aria-hidden="true">
                            {(['m', 'a', 'b'] as Who[]).map((w) => <span key={w} className={`dot dot-${w}${lists[w].includes(key) ? ' dot-on' : ''}`} />)}
                          </span>
                          {isBusy && <span className="slot-note" aria-hidden="true">Busy</span>}
                          {isBooked && <span className="slot-note" aria-hidden="true">Booked</span>}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="legend">
            <span><span className="dot dot-m dot-on" /> You</span>
            <span><span className="dot dot-a dot-on" /> {names.a}</span>
            <span><span className="dot dot-b dot-on" /> {names.b}</span>
            <span><span className="legend-common" /> All three free</span>
          </p>
          <p className="muted small">Days follow London time. “Busy” marks a session you hold for another case.</p>
        </section>

        <section className="card" aria-labelledby="av-common">
          <h2 id="av-common">Shared times</h2>
          <p className="sr-only" aria-live="polite">{common.length} shared time{common.length === 1 ? '' : 's'}</p>
          {common.length === 0 ? (
            <EmptyState title="No shared time this week"
              action={<button type="button" className="btn btn-primary" onClick={() => setAsking(true)} disabled={Boolean(blocked)}>Ask both for more times</button>}>
              There is no slot that you, {names.a} and {names.b} can all make. Add more of your own availability, or ask each of them separately.
            </EmptyState>
          ) : (
            <ul className="common" data-testid="common-list">
              {common.map((k) => {
                const isBooked = session?.start === k;
                return (
                  <li key={k}>
                    <span><strong className="num">{formatDayTime(k)}</strong><span className="muted num">{threeZones(k)}</span></span>
                    {isBooked ? <Pill tone="agreed">Booked</Pill> : (
                      <button type="button" className="btn btn-primary btn-small" disabled={Boolean(blocked)} onClick={() => setPending(k)}>
                        {session ? 'Move here' : 'Book'}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {session && !common.includes(session.start) && (
            <p className="banner banner-warn" role="status">The booked time is no longer free for all three. Move the session or check with them.</p>
          )}
        </section>
      </div>

      <Dialog open={pending !== null} onClose={() => setPending(null)} title={session ? 'Move the session?' : 'Confirm this time?'} variant="wide"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setPending(null)}>Not yet</button>
            <button type="button" className="btn btn-primary" onClick={confirm}>{session ? 'Move session' : 'Confirm time'}</button>
          </>
        }>
        {pending && (
          <>
            <p><strong className="num">{formatDayTime(pending)} London</strong><br /><span className="muted num">{threeZones(pending)}</span></p>
            <p className="muted">Each person gets a separate invitation in their own time zone. These are previews: nothing is sent in the demo.</p>
            <div className="invite-pair">
              {(['a', 'b'] as const).map((id) => <InvitationCard key={id} inv={invitationFor(c, id, state.brand, { id: 'preview', start: pending, durationMin: 60, status: 'confirmed' })} brand={state.brand} />)}
            </div>
          </>
        )}
      </Dialog>
      <Dialog open={showInvites && Boolean(session)} onClose={() => setShowInvites(false)} title="Invitations in preview" variant="wide"
        footer={<button type="button" className="btn btn-primary" onClick={() => setShowInvites(false)}>Close</button>}>
        <div className="invite-pair">
          {session && (['a', 'b'] as const).map((id) => <InvitationCard key={id} inv={invitationFor(c, id, state.brand, session)} brand={state.brand} />)}
        </div>
      </Dialog>
      <Dialog open={asking} onClose={() => setAsking(false)} title="Ask for more times" variant="wide"
        footer={<button type="button" className="btn btn-primary" onClick={() => setAsking(false)}>Close preview</button>}>
        <p className="muted">Separate requests, one for each person. Previews only: nothing is sent in the demo.</p>
        <div className="invite-pair">
          {(['a', 'b'] as const).map((id) => {
            const inv = invitationFor(c, id, state.brand);
            return <InvitationCard key={id} brand={state.brand} inv={{ ...inv, subject: 'Could you offer a few more times?', lines: [inv.lines[0]!, 'We could not find a time that suits everyone this week. Could you add a few more times you can make?', inv.lines[2]!, state.brand.name] }} />;
          })}
        </div>
      </Dialog>
    </div>
  );
}
