import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { IssueStatus, PartyId } from '../domain/types';
import { WaveBackground } from './WaveBackground';

/** The MediatorOS symbol: two lines that become one, on a rounded tile. */
export function Mark({ size = 28, light = false, animated = false }: { size?: number; light?: boolean; animated?: boolean }) {
  return (
    <svg className={`mark${animated ? ' mark-anim' : ''}`} viewBox="3 3 42 42" width={size} height={size} aria-hidden="true" focusable="false">
      <rect x="3" y="3" width="42" height="42" rx="11" fill={light ? '#FFFFFF' : '#153E35'} />
      <path className="mark-low" pathLength={1} d="M12 33C22 33 22 24 29 24" fill="none" stroke={light ? '#3F8A63' : '#D7F59C'} strokeWidth="4" strokeLinecap="round" />
      <path className="mark-top" pathLength={1} d="M12 15C22 15 22 24 29 24H37" fill="none" stroke={light ? '#153E35' : '#FFFFFF'} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className={`logo${light ? ' logo-light' : ''}`}>
      <Mark light={light} />
      <span className="logo-word">Mediator<i>OS</i></span>
    </span>
  );
}

/** Loading indicator: the symbol draws itself while something is being prepared. */
export function BrandLoader({ label }: { label: string }) {
  return (
    <div className="brand-loader" role="status">
      <Mark size={56} animated />
      <span>{label}</span>
    </div>
  );
}

const ICONS: Record<string, string> = {
  arrow: 'M5 12h14M13 6l6 6-6 6',
  back: 'M19 12H5M11 6l-6 6 6 6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  cases: 'M4 7h6l2 2h8v10H4z',
  calendar: 'M5 6h14v14H5zM5 10h14M9 3v5M15 3v5',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  brand: 'M12 4a8 8 0 1 0 0 16c1.5 0 2-1 2-2s-.5-2 1-2h2a3 3 0 0 0 3-3c0-5-3.6-9-8-9z',
  billing: 'M4 7h16v11H4zM4 11h16',
  settings: 'M5 8h9M18 8h1M5 16h1M10 16h9M16 6v4M8 14v4',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  print: 'M7 9V4h10v5M7 17H5v-7h14v7h-2M7 14h10v6H7z',
  alert: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z',
  list: 'M8 7h11M8 12h11M8 17h11M4 7h.01M4 12h.01M4 17h.01',
};

export function Icon({ name, size = 18 }: { name: keyof typeof ICONS | string; size?: number }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={ICONS[name] ?? ''} />
    </svg>
  );
}

export type Tone = 'agreed' | 'open' | 'proposed' | 'neutral' | 'alert';
export function Pill({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`pill pill-${tone}`}>{children}</span>;
}
export const ISSUE_TONE: Record<IssueStatus, Tone> = { agreed: 'agreed', open: 'open', proposed: 'proposed' };

export function Avatar({ initials, who, size }: { initials: string; who: PartyId | 'm'; size?: 'lg' }) {
  return <span className={`avatar avatar-${who}${size ? ` avatar-${size}` : ''}`} aria-hidden="true">{initials}</span>;
}

export function AvatarPair({ a, b }: { a: string; b: string }) {
  return (
    <span className="avatar-pair">
      <Avatar initials={a} who="a" />
      <Avatar initials={b} who="b" />
    </span>
  );
}

export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label}>
      <span style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
    </div>
  );
}

interface DialogProps {
  open: boolean;
  onClose(): void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  variant?: 'sheet' | 'wide';
}

/** Native modal dialog: focus is trapped and Escape closes it without extra code. */
export function Dialog({ open, onClose, title, children, footer, variant }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`dialog${variant ? ` dialog-${variant}` : ''}`}
      aria-labelledby={id}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className="dialog-inner">
          <header className="dialog-head">
            <h2 id={id}>{title}</h2>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <Icon name="close" />
            </button>
          </header>
          <div className="dialog-body">{children}</div>
          {footer && <footer className="dialog-foot">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty case-stage">
      <WaveBackground />
      <div className="empty-card">
        <Mark size={36} />
        <h3>{title}</h3>
        {children && <p>{children}</p>}
        {action && <div className="empty-action">{action}</div>}
      </div>
    </div>
  );
}

// Minimal toast: one polite live region for confirmations.
type Listener = (message: string) => void;
const listeners = new Set<Listener>();
export function toast(message: string): void {
  listeners.forEach((l) => l(message));
}
export function Toaster() {
  const [message, setMessage] = useState('');
  useEffect(() => {
    let timer = 0;
    const l: Listener = (m) => {
      setMessage(m);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setMessage(''), 4000);
    };
    listeners.add(l);
    return () => {
      listeners.delete(l);
      window.clearTimeout(timer);
    };
  }, []);
  return (
    <div className="toaster" role="status" aria-live="polite">
      {message && <div className="toast">{message}</div>}
    </div>
  );
}

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode }) {
  const id = useId();
  const describedBy = error ? `${id}-e` : hint ? `${id}-h` : undefined;
  return (
    <div className={`field${error ? ' field-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {error ? <p className="field-msg" id={`${id}-e`}>{error}</p> : hint ? <p className="field-hint" id={`${id}-h`}>{hint}</p> : null}
    </div>
  );
}
