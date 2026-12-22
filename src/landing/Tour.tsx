import { useState } from 'react';
import { Dialog, Icon, Mark } from '../ui/kit';
import { href } from '../state/router';
import type { LandingCopy } from './copy';

const LINKS = ['/case/1042/preparation', '/case/1042/availability', '/case/1042/session', '/case/1042/session', '/case/1042/agreement', '/portal/a'];

export function Tour({ open, onClose, t }: { open: boolean; onClose(): void; t: LandingCopy['tour'] }) {
  const [step, setStep] = useState(0);
  const s = t.steps[step]!;
  const close = () => {
    onClose();
    setStep(0);
  };
  return (
    <Dialog open={open} onClose={close} title={t.title}
      footer={
        <>
          <button type="button" className="btn btn-quiet" onClick={close}>{t.skip}</button>
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
            <Icon name="back" /> {t.back}
          </button>
          {step < t.steps.length - 1 ? (
            <button type="button" className="btn btn-primary" onClick={() => setStep(step + 1)}>{t.next} <Icon name="arrow" /></button>
          ) : (
            <a className="btn btn-primary" href={href('/case/1042')}>{t.last} <Icon name="arrow" /></a>
          )}
        </>
      }>
      <div className="tour-mark"><Mark size={40} /></div>
      <ol className="tour-dots" aria-label={t.progress}>
        {t.steps.map((x, i) => (
          <li key={x.title}>
            <button type="button" className={i === step ? 'on' : ''} aria-label={t.stepAria(i + 1, x.title)} aria-current={i === step ? 'step' : undefined} onClick={() => setStep(i)} />
          </li>
        ))}
      </ol>
      <p className="eyebrow">{t.step(step + 1, t.steps.length)}</p>
      <h3 className="tour-title" aria-live="polite">{s.title}</h3>
      <p className="tour-body">{s.body}</p>
      <a className="text-link" href={href(LINKS[step]!)}>{s.cta} {t.inDemo} <Icon name="arrow" size={16} /></a>
    </Dialog>
  );
}
