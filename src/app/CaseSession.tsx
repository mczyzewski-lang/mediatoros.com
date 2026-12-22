import { useState } from 'react';
import type { Case, PartyId, RoomPlace } from '../domain/types';
import { useStore } from '../state/store';
import { href } from '../state/router';
import { agreedCount, issueLabel } from '../domain/agreement';
import { upcomingSession } from '../domain/availability';
import { firstName } from '../domain/util';
import { formatDayTime } from '../domain/time';
import { simulatedConference } from '../adapters/conference';
import { Avatar, Dialog, ISSUE_TONE, Icon, Pill, toast } from '../ui/kit';
import { WaveBackground } from '../ui/WaveBackground';
import { IssueEditor } from './IssueEditor';

const PLACE: Record<RoomPlace, string> = { waiting: 'In the waiting area', joint: 'In the joint room', separate: 'In a separate room' };

function Agenda({ c, onRecord }: { c: Case; onRecord(id: string): void }) {
  return (
    <ul className="agenda" data-testid="agenda">
      {c.issues.length === 0 && <li className="muted">No topics yet. Add them under Preparation.</li>}
      {c.issues.map((i) => (
        <li key={i.id} data-issue={i.id}>
          <div><strong>{i.title}</strong><Pill tone={ISSUE_TONE[i.status]}>{issueLabel(i)}</Pill></div>
          {i.wording && <p className="muted">{i.wording}</p>}
          <button type="button" className="btn btn-ghost btn-small" onClick={() => onRecord(i.id)}>
            {i.status === 'agreed' ? 'Change' : 'Record outcome'}<span className="sr-only"> for {i.title}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function CaseSession({ c }: { c: Case }) {
  const { actions } = useStore();
  const [editing, setEditing] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const room = c.room;
  const session = upcomingSession(c);
  const names = { a: firstName(c.parties.a.name), b: firstName(c.parties.b.name) };
  const live = room.started && !room.ended;
  const here = simulatedConference.visibleTo(room, 'mediator').filter((w): w is PartyId => w !== 'mediator');
  const elsewhere = (['a', 'b'] as PartyId[]).filter((id) => !here.includes(id));
  const roomName = room.mediator === 'joint' ? 'Joint room' : `Separate room with ${names[room.mediator]}`;

  const move = (id: PartyId, place: RoomPlace) => {
    const patch: Parameters<typeof actions.setRoom>[1] = { [id]: place };
    if (room.mediator === id && place !== 'separate') patch.mediator = 'joint';
    actions.setRoom(c.id, patch);
  };
  const speakSeparately = (id: PartyId) => actions.setRoom(c.id, { mediator: id, [id]: 'separate' });
  const sees = (id: PartyId) => {
    const v = simulatedConference.visibleTo(room, id).map((w) => (w === 'mediator' ? 'you' : names[w]));
    return v.length ? `Sees ${v.join(' and ')}` : 'Sees nobody';
  };
  const record = (id: string) => { setSheet(false); setEditing(id); };

  return (
    <div className="stack">
      <div className="banner banner-warn" role="note" data-testid="no-connection">
        <Icon name="alert" />
        <div><strong>No call is connected.</strong> {simulatedConference.notice}</div>
      </div>
      <div className="grid-2 grid-session">
        <section className="card room" aria-labelledby="room-h">
          <header className="topic-head">
            <h2 id="room-h">{live ? roomName : 'Session room'}</h2>
            <span className="muted num">{session ? `${formatDayTime(session.start)} London` : room.ended ? 'Session finished' : 'No time booked'}</span>
          </header>

          {!live ? (
            <div className="room-idle case-stage">
              <WaveBackground />
              <div className="empty-card">
                <h3>{room.ended ? 'The session has finished' : 'The room is not open yet'}</h3>
                <p>{room.ended ? 'Arrangements you recorded are on the Agreement tab.' : session ? 'Open it when you are ready. Both people start in the waiting area.' : 'You can book a time first, or open the room now to try it.'}</p>
                <div className="btn-row center">
                  {room.ended ? <a className="btn btn-primary" href={href(`/case/${c.id}/agreement`)}>Go to agreement</a> : (
                    <button type="button" className="btn btn-primary" disabled={c.status !== 'active'}
                      onClick={() => actions.setRoom(c.id, { started: true, ended: false, mediator: 'joint', a: 'waiting', b: 'waiting' }, 'Session room opened (simulation).')}>
                      Open the room
                    </button>
                  )}
                  {!room.ended && !session && <a className="btn btn-ghost" href={href(`/case/${c.id}/availability`)}>Find a time</a>}
                  {room.ended && <button type="button" className="btn btn-ghost" onClick={() => actions.setRoom(c.id, { started: false, ended: false, mediator: 'joint', a: 'waiting', b: 'waiting' })}>Reset the room</button>}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="tiles" data-testid="tiles" aria-label={`People in the ${roomName.toLowerCase()}`}>
                <div className="tile tile-m"><Avatar initials="You" who="m" size="lg" /><span>You (mediator)</span></div>
                {here.map((id) => (
                  <div key={id} className={`tile tile-${id}`} data-party={id}><Avatar initials={c.parties[id].initials} who={id} size="lg" /><span>{c.parties[id].name}</span></div>
                ))}
                {here.length === 0 && <div className="tile tile-empty"><span>Nobody else is in this room</span></div>}
              </div>
              <ul className="people" data-testid="people">
                {(['a', 'b'] as PartyId[]).map((id) => (
                  <li key={id} data-party={id}>
                    <div className="people-who">
                      <Avatar initials={c.parties[id].initials} who={id} />
                      <span><strong>{names[id]}</strong><span className="muted">{PLACE[room[id]]} · {sees(id)}</span></span>
                    </div>
                    <div className="btn-row">
                      {room[id] !== 'joint' && <button type="button" className="btn btn-ghost btn-small" onClick={() => move(id, 'joint')}>{room[id] === 'waiting' ? 'Admit to joint room' : 'Return to joint room'}</button>}
                      {room.mediator !== id && <button type="button" className="btn btn-ghost btn-small" onClick={() => speakSeparately(id)}>Speak separately</button>}
                      {room[id] !== 'waiting' && <button type="button" className="btn btn-quiet btn-small" onClick={() => move(id, 'waiting')}>Move to waiting area</button>}
                    </div>
                  </li>
                ))}
              </ul>
              {elsewhere.length > 0 && room.mediator !== 'joint' && (
                <p className="muted small">{elsewhere.map((id) => names[id]).join(' and ')} cannot see or hear this separate conversation.</p>
              )}
              <div className="room-actions">
                {room.mediator !== 'joint' && <button type="button" className="btn btn-ghost" onClick={() => actions.setRoom(c.id, { mediator: 'joint' })}>Go back to the joint room</button>}
                <button type="button" className="btn btn-ghost agenda-toggle" onClick={() => setSheet(true)}><Icon name="list" /> Agenda · {agreedCount(c)} of {c.issues.length}</button>
                <button type="button" className="btn btn-primary" onClick={() => { actions.setRoom(c.id, { ended: true }, 'Session ended. Nothing was recorded or transcribed.'); toast('Session ended.'); }}>End session</button>
              </div>
            </>
          )}
        </section>

        <aside className="card agenda-panel" aria-labelledby="agenda-h">
          <header className="topic-head">
            <h2 id="agenda-h">Agenda</h2>
            <Pill tone="agreed">{agreedCount(c)} of {c.issues.length} agreed</Pill>
          </header>
          <p className="muted small">You record outcomes yourself. No notes about the conversation are kept.</p>
          <Agenda c={c} onRecord={record} />
        </aside>
      </div>
      {!live && <button type="button" className="btn btn-ghost agenda-toggle" onClick={() => setSheet(true)}><Icon name="list" /> Agenda · {agreedCount(c)} of {c.issues.length}</button>}

      <Dialog open={sheet} onClose={() => setSheet(false)} title="Agenda" variant="sheet">
        <Agenda c={c} onRecord={record} />
      </Dialog>
      <IssueEditor c={c} issueId={editing} context="session" onClose={() => setEditing(null)} />
    </div>
  );
}
