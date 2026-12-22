import { useStore } from '../state/store';
import { href, siteHome } from '../state/router';
import { findCase } from '../state/repository';
import { buildPortalView } from '../domain/portal';
import { shareAmount } from '../domain/billing';
import { caseTitle, firstName, money } from '../domain/util';
import { simulatedDraftWriter } from '../adapters/ai';
import { invitationFor } from '../adapters/documents';
import { isInDraft, latestVersion } from '../domain/agreement';
import { upcomingSession } from '../domain/availability';
import type { AgreementVersion, ShareStatus } from '../domain/types';
import { DEMO_NOW } from '../domain/time';
import { Icon, Pill, type Tone } from '../ui/kit';
import { BrandFields } from '../ui/BrandFields';
import { AgreementDocument, InvitationCard } from '../ui/Documents';
import { PortalPreview } from '../portal/PortalPreview';

export const SHARE_LABEL: Record<ShareStatus, string> = { 'not-requested': 'Not requested', requested: 'Requested', paid: 'Paid' };
export const SHARE_TONE: Record<ShareStatus, Tone> = { 'not-requested': 'neutral', requested: 'open', paid: 'agreed' };

export function BrandingPage() {
  const { state } = useStore();
  const c = findCase(state, '1042') ?? state.cases[0]!;
  const text = simulatedDraftWriter(c.issues.filter(isInDraft), c.parties);
  const sample: AgreementVersion = latestVersion(c) ?? {
    version: 1, createdOn: DEMO_NOW, intro: text.intro, clauses: text.clauses.slice(0, 2), missing: [], flags: [],
    status: 'draft', outdated: false, acceptances: { a: 'pending', b: 'pending' },
  };
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Branding</h1>
          <p className="muted">How your practice appears to clients. The mediator workspace keeps its own colours.</p>
        </div>
      </header>
      <div className="grid-2 grid-brand">
        <section className="card" aria-labelledby="b-edit">
          <h2 id="b-edit">Your practice</h2>
          <BrandFields withDomain />
          <p className="muted small">Changes apply straight away to invitations, both portals and documents in this demo.</p>
          <div className="btn-row">
            <a className="btn btn-ghost" href={href(`/portal/a?case=${c.id}`)}>Open {firstName(c.parties.a.name)}’s portal</a>
            <a className="btn btn-ghost" href={href(`/portal/b?case=${c.id}`)}>Open {firstName(c.parties.b.name)}’s portal</a>
          </div>
        </section>
        <div className="stack">
          <section className="card" aria-labelledby="b-inv">
            <h2 id="b-inv">Invitation</h2>
            <InvitationCard inv={invitationFor(c, 'a', state.brand, upcomingSession(c))} brand={state.brand} />
          </section>
          <section className="card" aria-labelledby="b-portal">
            <h2 id="b-portal">Client portal</h2>
            <PortalPreview view={buildPortalView(c, 'a', state.brand)} />
          </section>
          <section className="card" aria-labelledby="b-doc">
            <h2 id="b-doc">Document</h2>
            <AgreementDocument c={c} v={{ ...sample, clauses: sample.clauses.slice(0, 2) }} brand={state.brand} showSources={false} />
          </section>
        </div>
      </div>
    </div>
  );
}

export function BillingPage() {
  const { state } = useStore();
  const shares = state.cases.flatMap((c) => (['a', 'b'] as const).map((id) => ({ amount: shareAmount(c.invoice, id), status: c.invoice.shares[id].status })));
  const sum = (s: ShareStatus) => shares.filter((x) => x.status === s).reduce((n, x) => n + x.amount, 0);
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Billing</h1>
          <p className="muted">Each person’s share of a fee is tracked separately. No payment is taken in the demo.</p>
        </div>
      </header>
      <dl className="stats">
        <div><dt>Paid</dt><dd className="num">{money(sum('paid'))}</dd></div>
        <div><dt>Requested</dt><dd className="num">{money(sum('requested'))}</dd></div>
        <div><dt>Not yet requested</dt><dd className="num">{money(sum('not-requested'))}</dd></div>
      </dl>
      <ul className="bill-list">
        {state.cases.map((c) => (
          <li key={c.id} className="card">
            <div className="bill-head">
              <span><strong>#{c.id} · {caseTitle(c)}</strong><span className="muted">{c.invoice.description} · <span className="num">{money(c.invoice.total)}</span> · split {c.invoice.shares.a.percent}/{c.invoice.shares.b.percent}</span></span>
              <a className="btn btn-ghost btn-small" href={href(`/case/${c.id}/fees`)}>Edit split</a>
            </div>
            <div className="bill-shares">
              {(['a', 'b'] as const).map((id) => (
                <span key={id}>{firstName(c.parties[id].name)} <span className="num">{money(shareAmount(c.invoice, id))}</span> <Pill tone={SHARE_TONE[c.invoice.shares[id].status]}>{SHARE_LABEL[c.invoice.shares[id].status]}</Pill></span>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

const INTEGRATIONS = [
  { name: 'Calendar', text: 'Two-way sync with the mediator’s own calendar so bookings and busy times stay in step.' },
  { name: 'Video meetings', text: 'A meeting provider with waiting rooms and separate rooms, opened from the case.' },
  { name: 'Document signing', text: 'Sending a checked draft on to a signing service chosen by the practice.' },
  { name: 'Accounting', text: 'Passing fee requests to the practice’s bookkeeping software.' },
];

export function SettingsPage() {
  const { state, actions } = useStore();
  const n = state.maxContactAttempts;
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Settings</h1>
          <p className="muted">An example process setting, and the kinds of connection a live product could offer.</p>
        </div>
      </header>
      <section className="card" aria-labelledby="s-proc">
        <h2 id="s-proc">Contact attempts</h2>
        <p>How many times an invitation is prepared for someone who has not replied. After that the case waits for your decision. Four is an example, not a rule.</p>
        <div className="stepper" role="group" aria-label="Maximum contact attempts">
          <button type="button" className="btn btn-ghost" onClick={() => actions.setMaxAttempts(n - 1)} disabled={n <= 1} aria-label="Fewer attempts">−</button>
          <output className="num" aria-live="polite" data-testid="max-attempts">{n}</output>
          <button type="button" className="btn btn-ghost" onClick={() => actions.setMaxAttempts(n + 1)} disabled={n >= 6} aria-label="More attempts">+</button>
        </div>
        <p className="muted small">Invitations always stop at once if someone declines or a safety assessment is needed, whatever this number says.</p>
      </section>
      <section aria-labelledby="s-int">
        <h2 id="s-int">Integrations</h2>
        <p className="muted">Examples only. Nothing here is connected and there is nothing to sign in to.</p>
        <ul className="integrations">
          {INTEGRATIONS.map((i) => (
            <li key={i.name} className="card">
              <div className="bill-head"><strong>{i.name}</strong><Pill>Example · not connected</Pill></div>
              <p>{i.text}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function MorePage({ embed, onReset }: { embed: boolean; onReset(): void }) {
  const links = [
    { to: '/app/branding', label: 'Branding', icon: 'brand', text: 'Name, colour and portal address' },
    { to: '/app/billing', label: 'Billing', icon: 'billing', text: 'Fee shares for each person' },
    { to: '/app/settings', label: 'Settings', icon: 'settings', text: 'Contact attempts and integrations' },
  ];
  return (
    <div className="page">
      <h1>More</h1>
      <ul className="rows card">
        {links.map((l) => (
          <li key={l.to}>
            <a className="row-link" href={href(l.to)}>
              <Icon name={l.icon} size={22} />
              <span className="row-main"><strong>{l.label}</strong><span className="muted">{l.text}</span></span>
              <Icon name="arrow" />
            </a>
          </li>
        ))}
      </ul>
      <div className="btn-row">
        <button type="button" className="btn btn-ghost" onClick={onReset}>Reset demo</button>
        {!embed && <a className="btn btn-ghost" href={href(siteHome())}>Back to site</a>}
      </div>
    </div>
  );
}
