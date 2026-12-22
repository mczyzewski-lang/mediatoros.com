import { useState } from 'react';
import type { PartyId } from '../domain/types';
import { useStore } from '../state/store';
import { href, siteHome } from '../state/router';
import { findCase } from '../state/repository';
import { buildPortalView, type PortalView } from '../domain/portal';
import { money, other } from '../domain/util';
import { EmptyState, ISSUE_TONE, Icon, Pill, toast } from '../ui/kit';
import { WaveBackground } from '../ui/WaveBackground';
import { brandStyle } from '../ui/Documents';
import { printDocument } from '../adapters/documents';
import { SHARE_LABEL, SHARE_TONE } from '../app/Pages';

/** Renders a PortalView and nothing else. It has no access to the Case object. */
function PortalBody({ view, onSave, onAccept }: {
  view: PortalView;
  onSave(issueId: string, text: string, amount: number | undefined, shared: boolean): void;
  onAccept(): void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [shared, setShared] = useState(true);
  const ag = view.agreement;
  return (
    <>
      <section className="portal-hero case-stage" aria-labelledby="p-hello">
        <WaveBackground />
        <div className="portal-hero-inner">
          <p className="eyebrow">Case #{view.caseRef}</p>
          <h1 id="p-hello">Hello {view.firstName}</h1>
          <p>This is your private space with {view.brand.name || 'your mediation practice'}. Only you and your mediator can see what you write here.</p>
        </div>
      </section>

      <section className="card" aria-labelledby="p-session">
        <h2 id="p-session">Your next session</h2>
        {view.session ? (
          <p><strong className="num">{view.session.when}</strong><br /><span className="muted">{view.session.zone} time. The link to join will appear here; there is no call in this demo.</span></p>
        ) : <p className="muted">{view.caseStatus === 'active' ? 'No time has been confirmed yet. Your mediator will be in touch.' : 'Mediation is not active at the moment. Your mediator will be in touch.'}</p>}
      </section>

      <section className="card" aria-labelledby="p-forms">
        <h2 id="p-forms">Your answers</h2>
        <p className="muted small">You choose, answer by answer, whether your mediator may bring it into the joint session.</p>
        {view.ownAnswers.length === 0 ? <p className="muted">You have not been asked anything yet.</p> : (
          <ul className="answers" data-testid="own-answers">
            {view.ownAnswers.map((a) => (
              <li key={a.issueId}>
                <div className="answer-head"><strong>{a.topic}</strong><Pill tone={a.shared ? 'agreed' : 'neutral'}>{a.shared ? 'Shared with mediator' : 'Private'}</Pill></div>
                {editing === a.issueId ? (
                  <form onSubmit={(e) => { e.preventDefault(); onSave(a.issueId, text, a.amount, shared); setEditing(null); }}>
                    <label className="sr-only" htmlFor={`ans-${a.issueId}`}>Your answer on {a.topic}</label>
                    <textarea id={`ans-${a.issueId}`} rows={3} value={text} onChange={(e) => setText(e.target.value)} />
                    <label className="check"><input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} /><span>My mediator may use this in the joint session</span></label>
                    <div className="btn-row">
                      <button type="submit" className="btn btn-brand btn-small" disabled={!text.trim()}>Save answer</button>
                      <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditing(null)}>Cancel</button>
                    </div>
                  </form>
                ) : (
                  <>
                    <p>{a.amount !== undefined && <strong className="num">{money(a.amount)} · </strong>}{a.text}</p>
                    <button type="button" className="btn btn-ghost btn-small" onClick={() => { setEditing(a.issueId); setText(a.text); setShared(a.shared); }}>Edit<span className="sr-only"> answer on {a.topic}</span></button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card" aria-labelledby="p-agenda">
        <h2 id="p-agenda">Topics for the session</h2>
        {view.agenda.length === 0 ? <p className="muted">Topics will appear here before your session.</p> : (
          <ul className="missing">
            {view.agenda.map((t) => <li key={t.title}><span>{t.title}</span><Pill tone={ISSUE_TONE[t.status]}>{t.status === 'agreed' ? 'Agreed' : t.status === 'proposed' ? 'Being discussed' : 'Open'}</Pill></li>)}
          </ul>
        )}
      </section>

      <section className="card" aria-labelledby="p-draft">
        <h2 id="p-draft">Shared draft</h2>
        {ag.state === 'none' && <EmptyState title="Nothing shared yet">When your mediator has checked a draft summary, it will appear here for you to read.</EmptyState>}
        {ag.state === 'updating' && (
          <div className="banner banner-warn" role="status" data-testid="portal-updating">
            <Icon name="alert" />
            <div><strong>Your mediator is updating the draft.</strong> Something changed after it was shared, so any earlier confirmation no longer counts. You will be asked to read the new version.</div>
          </div>
        )}
        {ag.state === 'shared' && (
          <div data-testid="portal-draft">
            <article className="doc print-doc">
              <p className="doc-kicker">Draft for discussion · Version {ag.version}</p>
              <p>{ag.intro}</p>
              <ol className="doc-clauses">
                {ag.clauses.map((cl) => <li key={cl.heading}><h4>{cl.heading}</h4><p>{cl.text}</p></li>)}
              </ol>
            </article>
            {ag.yours === 'accepted' ? (
              <p className="banner banner-ok" role="status" data-testid="portal-confirmed"><Icon name="check" /> You confirmed version {ag.version}. Thank you.</p>
            ) : (
              <div className="thumb-bar">
                <button type="button" className="btn btn-brand btn-block" onClick={onAccept} data-testid="portal-accept">This reflects what we agreed</button>
              </div>
            )}
            <p className="muted small">Confirming tells your mediator the summary is accurate. It is not a signature and it is not a court order. Take advice if you are unsure.</p>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => { if (!printDocument()) toast('Printing is not available in this frame.'); }}><Icon name="print" size={16} /> Print or save as PDF</button>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="p-fee">
        <h2 id="p-fee">Your share of the fee</h2>
        <p><strong className="num">{money(view.fee.amount)}</strong> <Pill tone={SHARE_TONE[view.fee.status]}>{SHARE_LABEL[view.fee.status]}</Pill></p>
        <p className="muted small">No payment can be made in this demo.</p>
      </section>
    </>
  );
}

export function Portal({ partyId, caseId, embed }: { partyId: PartyId; caseId: string; embed: boolean }) {
  const { state, actions } = useStore();
  const c = findCase(state, caseId);
  if (!c) {
    return (
      <div className="portal"><main className="portal-main">
        <EmptyState title="This portal is not in the demo" action={<a className="btn btn-primary" href={href('/app/cases')}>Back to cases</a>} />
      </main></div>
    );
  }
  // The view model is the only thing handed to the portal body.
  const view = buildPortalView(c, partyId, state.brand);
  const o = other(partyId);
  return (
    <div className="portal" style={brandStyle(state.brand)} data-testid={`portal-${partyId}`}>
      <div className="demo-strip" role="note">
        <span className="demo-strip-text"><span className="demo-dot" aria-hidden="true" />Demo preview · What {view.firstName} sees · Fictional data only</span>
        <span className="demo-strip-actions">
          <a className="strip-btn" href={href(`/portal/${o}?case=${c.id}`)}>Switch to {c.parties[o].name.split(' ')[0]}</a>
          <a className="strip-btn" href={href(`/case/${c.id}/agreement`)}>Mediator view</a>
          {!embed && <a className="strip-btn strip-btn-wide" href={href(siteHome())}>Back to site</a>}
        </span>
      </div>
      <header className="portal-head">
        <span className="brand-badge">{view.brand.initials || '·'}</span>
        <span className="portal-name">{view.brand.name || 'Your practice'}</span>
        <span className="portal-domain">{view.brand.domain}</span>
      </header>
      <main className="portal-main" id="main">
        <PortalBody key={partyId} view={view}
          onSave={(issueId, text, amount, shared) => { actions.updatePosition(c.id, issueId, partyId, text, amount, shared); toast('Answer saved.'); }}
          onAccept={() => { actions.acceptVersion(c.id, partyId); toast('Thank you. Your mediator can see your confirmation.'); }} />
      </main>
      <footer className="portal-foot">Client portal for {view.brand.name || 'your practice'} · software by MediatorOS</footer>
    </div>
  );
}
