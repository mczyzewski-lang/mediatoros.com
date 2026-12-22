import { useState } from 'react';
import type { Route } from '../state/router';
import { href, siteHome, navigate } from '../state/router';
import { useStore } from '../state/store';
import { findCase } from '../state/repository';
import { Dialog, EmptyState, Icon, Logo, toast } from '../ui/kit';
import { Today } from './Today';
import { Cases } from './Cases';
import { NewCase } from './NewCase';
import { CalendarPage } from './CalendarPage';
import { BrandingPage, BillingPage, SettingsPage, MorePage } from './Pages';
import { CaseDetail } from './CaseDetail';

const NAV = [
  { to: '/app', label: 'Today', icon: 'home', match: (p: string[]) => p[0] === 'app' && !p[1] },
  { to: '/app/cases', label: 'Cases', icon: 'cases', match: (p: string[]) => p[0] === 'case' || p[1] === 'cases' },
  { to: '/app/calendar', label: 'Calendar', icon: 'calendar', match: (p: string[]) => p[1] === 'calendar' },
];
const SECONDARY = [
  { to: '/app/branding', label: 'Branding', icon: 'brand', key: 'branding' },
  { to: '/app/billing', label: 'Billing', icon: 'billing', key: 'billing' },
  { to: '/app/settings', label: 'Settings', icon: 'settings', key: 'settings' },
];

export function AppShell({ route }: { route: Route }) {
  const { state, actions } = useStore();
  const [confirmReset, setConfirmReset] = useState(false);
  const p = route.path.length ? route.path : ['app'];
  const moreActive = p[0] === 'app' && ['more', 'branding', 'billing', 'settings'].includes(p[1] ?? '');

  let view;
  if (p[0] === 'case') {
    const c = findCase(state, p[1] ?? '');
    view = c ? <CaseDetail c={c} tab={p[2] ?? 'overview'} /> : (
      <EmptyState title="This case is not in the demo" action={<a className="btn btn-primary" href={href('/app/cases')}>Back to cases</a>}>
        It may have been removed when the demo was reset.
      </EmptyState>
    );
  } else if (p[1] === 'cases') view = p[2] === 'new' ? <NewCase /> : <Cases />;
  else if (p[1] === 'calendar') view = <CalendarPage />;
  else if (p[1] === 'branding') view = <BrandingPage />;
  else if (p[1] === 'billing') view = <BillingPage />;
  else if (p[1] === 'settings') view = <SettingsPage />;
  else if (p[1] === 'more') view = <MorePage embed={route.embed} onReset={() => setConfirmReset(true)} />;
  else view = <Today />;

  return (
    <div className="app">
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      <div className="demo-strip" role="note">
        <span className="demo-strip-text"><span className="demo-dot" aria-hidden="true" />Interactive demo · Fictional data only</span>
        <span className="demo-strip-actions">
          <button type="button" className="strip-btn" onClick={() => setConfirmReset(true)}>Reset demo</button>
          {!route.embed && <a className="strip-btn" href={href(siteHome())}>Back to site</a>}
        </span>
      </div>
      <div className="app-frame">
        <aside className="sidebar">
          <a href={href('/app')} className="sidebar-logo" aria-label="MediatorOS, Today"><Logo light /></a>
          <nav aria-label="Mediator workspace">
            {NAV.map((n) => (
              <a key={n.to} href={href(n.to)} className="side-link" aria-current={n.match(p) ? 'page' : undefined}>
                <Icon name={n.icon} /> {n.label}
              </a>
            ))}
            <span className="side-sep" />
            {SECONDARY.map((n) => (
              <a key={n.to} href={href(n.to)} className="side-link" aria-current={p[1] === n.key ? 'page' : undefined}>
                <Icon name={n.icon} /> {n.label}
              </a>
            ))}
          </nav>
          <div className="sidebar-foot">
            <span className="brand-badge brand-badge-fixed">{state.brand.initials || '·'}</span>
            <span><span className="sidebar-foot-label">Workspace</span>{state.brand.name || 'Your practice'}</span>
          </div>
        </aside>
        <main id="main" tabIndex={-1} className="app-main">{view}</main>
      </div>
      <nav className="bottom-nav" aria-label="Mediator workspace">
        {NAV.map((n) => (
          <a key={n.to} href={href(n.to)} aria-current={n.match(p) ? 'page' : undefined}><Icon name={n.icon} size={22} />{n.label}</a>
        ))}
        <a href={href('/app/more')} aria-current={moreActive ? 'page' : undefined}><Icon name="more" size={22} />More</a>
      </nav>
      <Dialog open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset the demo?"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmReset(false)}>Keep my changes</button>
            <button type="button" className="btn btn-primary" onClick={() => {
              actions.reset();
              setConfirmReset(false);
              navigate('/app');
              toast('Demo reset to its starting state.');
            }}>Reset demo</button>
          </>
        }>
        <p>Every case, booking, draft and brand change goes back to how the demo started. This cannot be undone.</p>
      </Dialog>
    </div>
  );
}
