import { useState } from 'react';
import { Dialog, Icon } from '../ui/kit';
import { href } from '../state/router';

const STEPS = [
  { title: 'Two perspectives, side by side', to: '/case/1042/preparation', cta: 'Open preparation',
    body: 'Alex and Jamie each filled in their own form. You see only the answers they chose to share: four topics already match, monthly support differs (£650 and £500), and one question about holidays is open.' },
  { title: 'A time that works for all three', to: '/case/1042/availability', cta: 'Open availability',
    body: 'Mark your own availability and theirs. The overlap is worked out for you, in each person’s time zone. If there is no shared time, the screen says so and suggests what to do next.' },
  { title: 'The session, with separate rooms', to: '/case/1042/session', cta: 'Open the session room',
    body: 'A simulated room with a waiting area, a joint room and separate conversations. There is no call in the demo, and nothing is ever recorded or transcribed.' },
  { title: 'You record what was agreed', to: '/case/1042/session', cta: 'Record an arrangement',
    body: 'When both people confirm a wording, you type it in. Try entering a monthly support figure yourself. The software never suggests an amount.' },
  { title: 'A draft you check first', to: '/case/1042/agreement', cta: 'Open the agreement',
    body: 'Generate a draft from confirmed arrangements only. Each clause shows where it came from, open topics are listed separately, and nothing is shared until you have checked it.' },
  { title: 'What each person sees', to: '/portal/a', cta: 'Open Alex’s portal',
    body: 'Each person has a portal under your practice’s name. They see their own answers and what you shared with both, and they confirm the draft separately. Change a figure afterwards and both confirmations are withdrawn.' },
];

export function Tour({ open, onClose }: { open: boolean; onClose(): void }) {
  const [step, setStep] = useState(0);
  const s = STEPS[step]!;
  const close = () => {
    onClose();
    setStep(0);
  };
  return (
    <Dialog open={open} onClose={close} title="Walk through a case"
      footer={
        <>
          <button type="button" className="btn btn-quiet" onClick={close}>Skip the tour</button>
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
            <Icon name="back" /> Back
          </button>
          {step < STEPS.length - 1 ? (
            <button type="button" className="btn btn-primary" onClick={() => setStep(step + 1)}>Next <Icon name="arrow" /></button>
          ) : (
            <a className="btn btn-primary" href={href('/case/1042')}>Open case #1042 <Icon name="arrow" /></a>
          )}
        </>
      }>
      <ol className="tour-dots" aria-label="Tour progress">
        {STEPS.map((x, i) => (
          <li key={x.title}>
            <button type="button" className={i === step ? 'on' : ''} aria-label={`Step ${i + 1}: ${x.title}`} aria-current={i === step ? 'step' : undefined} onClick={() => setStep(i)} />
          </li>
        ))}
      </ol>
      <p className="eyebrow">Step {step + 1} of {STEPS.length}</p>
      <h3 className="tour-title" aria-live="polite">{s.title}</h3>
      <p className="tour-body">{s.body}</p>
      <a className="text-link" href={href(s.to)}>{s.cta} in the demo <Icon name="arrow" size={16} /></a>
    </Dialog>
  );
}
