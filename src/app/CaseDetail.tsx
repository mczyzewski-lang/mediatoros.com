import { useState } from 'react';
import type { Case, CaseStatus, PartyId } from '../domain/types';
import { useStore } from '../state/store';
import { href } from '../state/router';
import { STAGE_LABEL, STATUS_LABEL } from '../domain/cases';
import { agreedCount } from '../domain/agreement';
import { canAttemptContact, invitesHalted } from '../domain/contact';
import { upcomingSession } from '../domain/availability';
import { caseTitle, firstName } from '../domain/util';
import { formatDate, formatDayTime, tzCity } from '../domain/time';
import { invitationFor } from '../adapters/documents';
import { Avatar, AvatarPair, Dialog, Icon, Pill, Progress, toast, type Tone } from '../ui/kit';
import { InvitationCard } from '../ui/Documents';
import { STATUS_TONE } from './Cases';
import { CaseAvailability } from './CaseAvailability';
import { CasePreparation } from './CasePreparation';
import { CaseSession } from './CaseSession';
import { CaseAgreement } from './CaseAgreement';
import { CaseFees } from './CaseFees';

const TABS = [
  ['overview', 'Overview'], ['preparation', 'Preparation'], ['availability', 'Availability'],
  ['session', 'Session'], ['agreement', 'Agreement'], ['fees', 'Fees'],
] as const;

const CHANNEL = { email: 'Email', sms: 'Text message', phone: 'Phone call', post: 'Letter' };
const PARTICIPATION: Record<string, [string, Tone]> = { pending: ['Awaiting reply', 'open'], given: ['Agreed to take part', 'agreed'], declined: ['Declined', 'alert'] };
const SAFETY: Record<string, [string, Tone]> = { 'not-assessed': ['Not yet screened', 'neutral'], clear: ['Screening complete', 'agreed'], 'needs-assessment': ['Assessment needed', 'alert'] };
const VISIBILITY = { mediator: 'Mediator only', both: 'Shared with both', a: '', b: '' };

function PartyCard({ c, id }: { c: Case; id: PartyId }) {
  const { state, actions } = useStore();
  const [invite, setInvite] = useState(false);
  const p = c.parties[id];
  const name = firstName(p.name);
  const max = state.maxContactAttempts;
  const can = canAttemptContact(c, id, max);
  const [pLabel, pTone] = PARTICIPATION[p.consent.participation]!;
  const [sLabel, sTone] = SAFETY[p.consent.safety]!;
  const locked = c.status !== 'active';
  return (
    <section className="card party" aria-labelledby={`party-${id}`} data-testid={`party-${id}`}>
      <header className="party-head">
        <Avatar initials={p.initials} who={id} size="lg" />
        <div><h2 id={`party-${id}`}>{p.name}</h2><span className="muted">{tzCity(p.timezone)} time</span></div>
      </header>
      <dl className="facts">
        <div><dt>Safe contact</dt><dd>{CHANNEL[p.safeChannel]}<span className="muted">{p.safeChannelNote}</span></dd></div>
        <div><dt>Details</dt><dd className="break">{p.email}{p.phone && <><br /><span className="num">{p.phone}</span></>}</dd></div>
        <div>
          <dt>Taking part</dt>
          <dd>
            <Pill tone={pTone}>{pLabel}</Pill>
            <span className="btn-row">
              {p.consent.participation !== 'given' && <button type="button" className="btn btn-ghost btn-small" disabled={locked} onClick={() => actions.recordParticipation(c.id, id, 'given')}>Record consent</button>}
              {p.consent.participation !== 'declined' && <button type="button" className="btn btn-ghost btn-small" disabled={locked} onClick={() => actions.recordParticipation(c.id, id, 'declined')}>Record refusal</button>}
              {p.consent.participation === 'declined' && <button type="button" className="btn btn-ghost btn-small" disabled={locked} onClick={() => actions.recordParticipation(c.id, id, 'pending')}>Undo</button>}
            </span>
            <span className="muted small">Consent covers taking part only. It is not permission to share or publish anything {name} says.</span>
          </dd>
        </div>
        <div>
          <dt>Safety</dt>
          <dd>
            <Pill tone={sTone}>{sLabel}</Pill>
            <span className="btn-row">
              {p.consent.safety !== 'needs-assessment' && <button type="button" className="btn btn-ghost btn-small" disabled={locked} onClick={() => actions.recordSafety(c.id, id, 'needs-assessment')}>Flag for assessment</button>}
              {p.consent.safety !== 'clear' && <button type="button" className="btn btn-ghost btn-small" disabled={locked} onClick={() => actions.recordSafety(c.id, id, 'clear')}>Mark screening complete</button>}
            </span>
          </dd>
        </div>
        <div>
          <dt>Contact attempts</dt>
          <dd>
            <span className="attempts" aria-label={`${p.attempts.length} of ${max} attempts used`}>
              {Array.from({ length: max }, (_, i) => <span key={i} className={i < p.attempts.length ? 'used' : ''} />)}
              <span className="num">{Math.min(p.attempts.length, max)} of {max}</span>
            </span>
            <button type="button" className="btn btn-ghost btn-small" disabled={!can.ok} onClick={() => setInvite(true)}>Preview next invitation</button>
            {!can.ok && <span className="muted small" data-testid={`attempt-reason-${id}`}>{can.reason}</span>}
          </dd>
        </div>
      </dl>
      <Dialog open={invite} onClose={() => setInvite(false)} title={`Invitation for ${name}`}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setInvite(false)}>Close</button>
            <button type="button" className="btn btn-primary" onClick={() => { actions.logAttempt(c.id, id); setInvite(false); toast('Attempt recorded. Nothing was sent.'); }}>Record attempt (demo)</button>
          </>
        }>
        <InvitationCard inv={invitationFor(c, id, state.brand)} brand={state.brand} />
        <p className="muted small">Sent through {name}’s safe channel only. In the demo nothing is sent.</p>
      </Dialog>
    </section>
  );
}

const REASONS: Record<'paused' | 'stopped' | 'closed', string[]> = {
  paused: ['One or both asked for a pause.', 'Waiting for outside advice or documents.', 'Safety assessment under way.'],
  stopped: ['One person no longer wishes to take part.', 'Mediation is not suitable at this time.', 'No reply after the agreed contact attempts.'],
  closed: ['Arrangements confirmed by both.', 'Ended by agreement without a written summary.'],
};

function StatusControls({ c }: { c: Case }) {
  const { actions } = useStore();
  const [target, setTarget] = useState<'paused' | 'stopped' | 'closed' | null>(null);
  const [reason, setReason] = useState('');
  const open = (t: 'paused' | 'stopped' | 'closed') => { setTarget(t); setReason(REASONS[t][0]!); };
  const title: Record<string, string> = { paused: 'Put this case on hold?', stopped: 'Stop mediation for this case?', closed: 'Close this case?' };
  const apply = (status: CaseStatus) => { actions.setCaseStatus(c.id, status, reason); setTarget(null); toast(`Case #${c.id}: ${STATUS_LABEL[status].toLowerCase()}.`); };
  return (
    <div className="btn-row">
      {c.status === 'active' ? (
        <>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => open('paused')}>Put on hold</button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => open('stopped')}>Stop mediation</button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => open('closed')}>Close case</button>
        </>
      ) : (
        <button type="button" className="btn btn-ghost btn-small" onClick={() => { actions.setCaseStatus(c.id, 'active', ''); toast(`Case #${c.id} resumed.`); }}>
          {c.status === 'paused' ? 'Resume case' : 'Reopen case'}
        </button>
      )}
      <Dialog open={target !== null} onClose={() => setTarget(null)} title={target ? title[target]! : ''}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setTarget(null)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={() => target && apply(target)}>Confirm</button>
          </>
        }>
        <p>Invitations stop and any booked session is cancelled. You can {target === 'paused' ? 'resume' : 'reopen'} the case later.</p>
        <div className="field">
          <label htmlFor="status-reason">Reason for the case record</label>
          <select id="status-reason" value={reason} onChange={(e) => setReason(e.target.value)}>
            {(target ? REASONS[target] : []).map((r) => <option key={r}>{r}</option>)}
          </select>
        </div>
      </Dialog>
    </div>
  );
}

function Overview({ c }: { c: Case }) {
  const { actions } = useStore();
  const halt = invitesHalted(c);
  const s = upcomingSession(c);
  return (
    <>
      {halt.halted && (
        <div className="banner banner-alert" role="status" data-testid="halt-banner">
          <Icon name="alert" />
          <div><strong>Automatic invitations are stopped.</strong> {halt.reason} Nothing more is prepared until you decide what happens next.</div>
        </div>
      )}
      <div className="grid-2">
        <div className="stack">
          <PartyCard c={c} id="a" />
          <PartyCard c={c} id="b" />
        </div>
        <div className="stack">
          <section className="card" aria-labelledby="ov-state">
            <h2 id="ov-state">Where this case stands</h2>
            <dl className="facts">
              <div><dt>Stage</dt><dd>{STAGE_LABEL[c.stage]}</dd></div>
              <div><dt>Status</dt><dd><Pill tone={STATUS_TONE[c.status]}>{STATUS_LABEL[c.status]}</Pill>{c.statusReason && <span className="muted">{c.statusReason}</span>}</dd></div>
              <div><dt>Next session</dt><dd className="num">{s ? `${formatDayTime(s.start)} London` : 'Not booked'}</dd></div>
            </dl>
            <StatusControls c={c} />
          </section>
          <section className="card" aria-labelledby="ov-tasks">
            <h2 id="ov-tasks">Tasks</h2>
            {c.tasks.length === 0 ? <p className="muted">No tasks for this case.</p> : (
              <ul className="tasks">
                {c.tasks.map((t) => (
                  <li key={t.id}>
                    <label className="check">
                      <input type="checkbox" checked={t.done} onChange={() => actions.toggleTask(c.id, t.id)} />
                      <span className={t.done ? 'struck' : ''}>{t.text}</span>
                    </label>
                    <span className="muted small num">Due {formatDate(`${t.due}T12:00:00.000Z`)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card" aria-labelledby="ov-docs">
            <h2 id="ov-docs">Documents</h2>
            {c.documents.length === 0 ? <p className="muted">No documents yet.</p> : (
              <ul className="docs">
                {c.documents.map((d) => (
                  <li key={d.id}>
                    <span>{d.name}</span>
                    <span className="muted small"><Icon name="lock" size={14} /> {d.visibility === 'a' || d.visibility === 'b' ? `${firstName(c.parties[d.visibility].name)} and mediator` : VISIBILITY[d.visibility]} · {formatDate(d.addedOn)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card" aria-labelledby="ov-time">
            <h2 id="ov-time">Timeline</h2>
            <ol className="timeline" data-testid="timeline">
              {[...c.timeline].reverse().map((e) => (
                <li key={e.id}><span className="muted small num">{formatDate(e.on)}</span><span>{e.text}</span></li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}

export function CaseDetail({ c, tab }: { c: Case; tab: string }) {
  const agreed = agreedCount(c);
  const current = TABS.some(([k]) => k === tab) ? tab : 'overview';
  return (
    <div className="page">
      <a className="back-link" href={href('/app/cases')}><Icon name="back" size={16} /> Cases</a>
      <header className="case-head">
        <AvatarPair a={c.parties.a.initials} b={c.parties.b.initials} />
        <div className="case-head-main">
          <p className="case-ref">CASE #{c.id} · {c.kind}</p>
          <h1>{caseTitle(c)}</h1>
        </div>
        <div className="case-head-side">
          <Pill tone={STATUS_TONE[c.status]}>{STATUS_LABEL[c.status]}</Pill>
          {c.issues.length > 0 && <Pill tone="agreed">{agreed} of {c.issues.length} agreed</Pill>}
        </div>
      </header>
      {c.issues.length > 0 && <Progress value={agreed} max={c.issues.length} label="Topics agreed" />}
      <nav className="tabs" aria-label="Case sections">
        {TABS.map(([k, label]) => (
          <a key={k} href={href(k === 'overview' ? `/case/${c.id}` : `/case/${c.id}/${k}`)} aria-current={current === k ? 'page' : undefined}>{label}</a>
        ))}
      </nav>
      {current === 'overview' && <Overview c={c} />}
      {current === 'preparation' && <CasePreparation c={c} />}
      {current === 'availability' && <CaseAvailability c={c} />}
      {current === 'session' && <CaseSession c={c} />}
      {current === 'agreement' && <CaseAgreement c={c} />}
      {current === 'fees' && <CaseFees c={c} />}
    </div>
  );
}
