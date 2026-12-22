import type { PortalView } from '../domain/portal';
import type { CSSProperties } from 'react';

/** Small, non-interactive picture of a person's portal, drawn from the same view model. */
export function PortalPreview({ view }: { view: PortalView }) {
  const style = { '--brand': view.brand.colour, '--brand-ink': view.brand.textOn } as CSSProperties;
  return (
    <div className="phone" style={style} role="img" aria-label={`Preview of the client portal for ${view.brand.name || 'your practice'}`}>
      <div className="phone-screen">
        <div className="phone-brand">
          <span className="brand-badge">{view.brand.initials || '·'}</span>
          <span className="phone-brand-name">{view.brand.name || 'Your practice'}</span>
        </div>
        <div className="phone-body">
          <p className="phone-hello">Hello {view.firstName}</p>
          <div className="phone-card">
            <span className="phone-label">Your next session</span>
            <strong>{view.session ? view.session.when : 'Time to be confirmed'}</strong>
            {view.session && <span className="phone-sub">{view.session.zone} time</span>}
          </div>
          <div className="phone-card">
            <span className="phone-label">Topics for the session</span>
            {view.agenda.slice(0, 3).map((t) => (
              <span key={t.title} className="phone-row">{t.title}</span>
            ))}
          </div>
          <span className="phone-button">Review shared draft</span>
          <span className="phone-address">{view.brand.domain || 'portal.example'}</span>
        </div>
      </div>
    </div>
  );
}
