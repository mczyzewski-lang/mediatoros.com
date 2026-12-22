import type { CSSProperties } from 'react';
import type { AgreementVersion, Case, PracticeBrand } from '../domain/types';
import type { InvitationPreview } from '../adapters/documents';
import { textOn } from '../domain/brand';
import { caseTitle } from '../domain/util';
import { formatDate } from '../domain/time';

export function brandStyle(brand: PracticeBrand): CSSProperties {
  return { '--brand': brand.colour, '--brand-ink': textOn(brand.colour) } as CSSProperties;
}

export function InvitationCard({ inv, brand }: { inv: InvitationPreview; brand: PracticeBrand }) {
  return (
    <article className="invite" style={brandStyle(brand)}>
      <header>
        <span className="brand-badge">{brand.initials || '·'}</span>
        <span><strong>To {inv.to}</strong><span className="muted">{inv.channel} · preview only, not sent</span></span>
      </header>
      <p className="invite-subject">{inv.subject}</p>
      {inv.lines.map((l, i) => <p key={i}>{l}</p>)}
    </article>
  );
}

/** The mediator's view of a draft, also used for printing. */
export function AgreementDocument({ c, v, brand, showSources = true }: { c: Case; v: AgreementVersion; brand: PracticeBrand; showSources?: boolean }) {
  return (
    <article className="doc print-doc" style={brandStyle(brand)}>
      <header className="doc-head">
        <span className="brand-badge">{brand.initials || '·'}</span>
        <div>
          <strong>{brand.name || 'Your practice'}</strong>
          <span className="muted">{brand.domain}</span>
        </div>
      </header>
      <p className="doc-kicker">Draft for discussion · Version {v.version} · {formatDate(v.createdOn)}</p>
      <h3>Summary of arrangements: {caseTitle(c)}</h3>
      <p>{v.intro}</p>
      {v.clauses.length === 0 && <p className="muted">No arrangement has been confirmed by both people yet.</p>}
      <ol className="doc-clauses">
        {v.clauses.map((cl) => (
          <li key={cl.issueId}>
            <h4>{cl.heading}</h4>
            <p>{cl.text}</p>
            {showSources && <p className="doc-source">Source: {cl.source}</p>}
          </li>
        ))}
      </ol>
      <p className="doc-foot">Working draft prepared with {brand.name || 'the practice'}. Not signed, not a court order, not legal advice. Case #{c.id}.</p>
    </article>
  );
}
