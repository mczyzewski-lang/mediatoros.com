import { useState } from 'react';
import { useStore } from '../state/store';
import { href } from '../state/router';
import { findCase } from '../state/repository';
import type { Case } from '../domain/types';
import { agreedCount, issueLabel, latestVersion } from '../domain/agreement';
import { commonSlots, mediatorBusy, upcomingSession } from '../domain/availability';
import { buildPortalView } from '../domain/portal';
import { PLANS, recommend } from '../domain/pricing';
import { caseTitle, firstName } from '../domain/util';
import { formatDayTime } from '../domain/time';
import { AvatarPair, Icon, ISSUE_TONE, Logo, Pill, Progress } from '../ui/kit';
import { WaveBackground } from '../ui/WaveBackground';
import { BrandFields } from '../ui/BrandFields';
import { PortalPreview } from '../portal/PortalPreview';
import { Tour } from './Tour';
import founderPhoto from '../assets/kamil-jura.jpg';
import founderSmall from '../assets/kamil-jura-small.jpg';

function scrollToId(id: string) {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

function HeroCard({ c }: { c: Case }) {
  const agreed = agreedCount(c);
  const rows = ['i1', 'i5', 'i6'].map((id) => c.issues.find((i) => i.id === id)).filter((i) => i !== undefined);
  return (
    <div className="case-stage hero-stage">
      <WaveBackground />
      <article className="case-card" aria-label={`Sample case ${c.id}`}>
        <header className="case-card-top">
          <span className="case-ref">CASE #{c.id}</span>
          <Pill tone="agreed">{agreed} of {c.issues.length} agreed</Pill>
        </header>
        <div className="case-people">
          <AvatarPair a={c.parties.a.initials} b={c.parties.b.initials} />
          <strong>{caseTitle(c)}</strong>
        </div>
        <Progress value={agreed} max={c.issues.length} label="Topics agreed" />
        <h2 className="case-card-h">Session agenda</h2>
        <ul className="agenda-rows">
          {rows.map((i) => (
            <li key={i.id}>
              <span>{i.title}</span>
              <Pill tone={ISSUE_TONE[i.status]}>{issueLabel(i)}</Pill>
            </li>
          ))}
        </ul>
        <a className="btn btn-primary btn-block" href={href(`/case/${c.id}`)}>Open case #{c.id} <span aria-hidden="true">→</span></a>
      </article>
    </div>
  );
}

type StageKey = 'preparation' | 'availability' | 'session' | 'agreement';
const STAGES: { key: StageKey; label: string }[] = [
  { key: 'preparation', label: 'Preparation' }, { key: 'availability', label: 'Schedule' },
  { key: 'session', label: 'Session' }, { key: 'agreement', label: 'Agreement' },
];

function stageFacts(key: StageKey, c: Case, mediatorAvailability: string[], all: Case[]): { lead: string; facts: string[] } {
  const a = firstName(c.parties.a.name), b = firstName(c.parties.b.name);
  const open = c.issues.filter((i) => i.status !== 'agreed');
  switch (key) {
    case 'preparation':
      return {
        lead: `${a} and ${b} answered separately. You compare what they chose to share.`,
        facts: [`${agreedCount(c)} of ${c.issues.length} topics agreed`, ...open.slice(0, 2).map((i) => `${i.title}: ${issueLabel(i)}`)],
      };
    case 'availability': {
      const s = upcomingSession(c);
      const common = commonSlots(mediatorAvailability, c.parties.a.availability, c.parties.b.availability, mediatorBusy(all, c.id));
      return {
        lead: 'Three calendars, one real overlap, shown in each person’s own time zone.',
        facts: s
          ? [`Session booked: ${formatDayTime(s.start)} London`, `${b} sees ${formatDayTime(s.start, c.parties.b.timezone)}`, 'Separate invitations in preview']
          : [common.length ? `${common.length} shared time${common.length === 1 ? '' : 's'} this week` : 'No shared time yet', 'No session booked', 'Separate invitations in preview'],
      };
    }
    case 'session':
      return {
        lead: 'A waiting area, a joint room and separate conversations, with the agenda alongside.',
        facts: [c.room.ended ? 'Session finished' : c.room.started ? 'Room open' : 'Room not opened yet', 'No call is connected in the demo', 'Nothing is recorded or transcribed'],
      };
    default: {
      const v = latestVersion(c);
      const status = !v ? 'No draft yet'
        : v.status === 'shared' ? `Version ${v.version} shared with both`
        : v.status === 'reviewed' ? `Version ${v.version} checked, not shared`
        : v.status === 'superseded' ? `Version ${v.version} withdrawn after a change`
        : `Draft version ${v.version} awaiting your check`;
      return {
        lead: 'Only arrangements both people confirmed reach the draft, and you check it before anyone sees it.',
        facts: [status, `${c.issues.filter((i) => i.status === 'agreed').length} confirmed arrangements`, `${open.length} topic${open.length === 1 ? '' : 's'} still open`],
      };
    }
  }
}

function SampleCase({ c }: { c: Case }) {
  const { state } = useStore();
  const [stage, setStage] = useState<StageKey>('preparation');
  const info = stageFacts(stage, c, state.mediatorAvailability, state.cases);
  const index = STAGES.findIndex((s) => s.key === stage);
  return (
    <section className="sample" id="how" aria-labelledby="sample-h">
      <p className="eyebrow eyebrow-lime">Explore a sample case</p>
      <h2 className="section-title" id="sample-h">From two perspectives to one agreement.</h2>
      <div className="sample-steps" role="group" aria-label="Stages of the sample case">
        {STAGES.map((s, i) => (
          <button key={s.key} type="button" className="btn btn-lime" aria-pressed={stage === s.key} onClick={() => setStage(s.key)}>
            <span className="step-no">0{i + 1}</span> {s.label}
          </button>
        ))}
      </div>
      <div className="sample-preview" aria-live="polite">
        <div>
          <p className="sample-stage-name">0{index + 1} · {STAGES[index]!.label} in case #{c.id}</p>
          <p className="sample-lead">{info.lead}</p>
        </div>
        <ul className="sample-facts">
          {info.facts.map((f) => <li key={f}>{f}</li>)}
        </ul>
        <a className="btn btn-lime" href={href(`/case/${c.id}/${stage}`)}>Open this stage in the demo <Icon name="arrow" /></a>
      </div>
    </section>
  );
}

function Pricing() {
  const [cases, setCases] = useState(8);
  const [mediators, setMediators] = useState(1);
  const rec = recommend(cases, mediators);
  return (
    <section className="land-section" id="pricing" aria-labelledby="pricing-h">
      <p className="eyebrow">Pricing</p>
      <h2 className="section-title" id="pricing-h">Pay for the cases you open.</h2>
      <p className="section-lead">Concept pricing for discussion, billed monthly. There is no checkout in this demo.</p>
      <div className="plans">
        {PLANS.map((p) => (
          <article key={p.id} className={`plan${rec.best?.plan.id === p.id ? ' plan-best' : ''}`}>
            <h3>{p.name}</h3>
            <p className="plan-price"><span className="num">€{p.monthly}</span> <span className="per">per month</span></p>
            <ul>
              <li>{p.includedCases} new case{p.includedCases === 1 ? '' : 's'} a month included</li>
              <li>€{p.overage} for each extra case</li>
              <li>{p.mediators === 1 ? '1 mediator' : `Up to ${p.mediators} mediators`}</li>
              <li>Client portals under your brand</li>
            </ul>
          </article>
        ))}
      </div>
      <div className="calc">
        <div className="calc-inputs">
          <h3>Estimate your monthly cost</h3>
          <div className="field-row">
            <div className="field">
              <label htmlFor="calc-cases">New cases a month</label>
              <input id="calc-cases" type="number" inputMode="numeric" min={0} max={500} value={cases}
                onChange={(e) => setCases(Math.min(500, Math.max(0, Math.floor(Number(e.target.value) || 0))))} />
            </div>
            <div className="field">
              <label htmlFor="calc-med">Mediators</label>
              <input id="calc-med" type="number" inputMode="numeric" min={1} max={50} value={mediators}
                onChange={(e) => setMediators(Math.min(50, Math.max(1, Math.floor(Number(e.target.value) || 1))))} />
            </div>
          </div>
        </div>
        <div className="calc-result" aria-live="polite">
          <table className="calc-table">
            <caption className="sr-only">Estimated monthly cost by plan</caption>
            <thead><tr><th scope="col">Plan</th><th scope="col">Extra cases</th><th scope="col" className="r">Monthly total</th></tr></thead>
            <tbody>
              {rec.quotes.map((q) => (
                <tr key={q.plan.id} className={rec.best?.plan.id === q.plan.id ? 'best' : ''}>
                  <th scope="row">{q.plan.name}{rec.best?.plan.id === q.plan.id && <Pill tone="agreed">Best fit</Pill>}</th>
                  <td>{q.eligible ? (q.extraCases ? `${q.extraCases} × €${q.plan.overage}` : 'None') : `Covers ${q.plan.mediators} mediator${q.plan.mediators === 1 ? '' : 's'}`}</td>
                  <td className="r num">{q.eligible ? `€${q.total}` : 'n/a'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="calc-summary">
            {rec.best
              ? <>For {cases} new case{cases === 1 ? '' : 's'} a month and {mediators} mediator{mediators === 1 ? '' : 's'}, <strong>{rec.best.plan.name}</strong> costs the least at <strong className="num">€{rec.best.total}</strong> a month.</>
              : <>The concept plans cover up to five mediators. A team of {mediators} would need a plan that does not exist yet.</>}
          </p>
        </div>
      </div>
    </section>
  );
}

function Founder() {
  return (
    <section className="land-section container" id="founder" aria-labelledby="founder-h">
      <div className="founder">
        <figure className="founder-photo">
          <img src={founderPhoto} alt="Kamil Jura, founder of Nowy Etap, seated at a table with a laptop" width={720} height={900} loading="lazy" />
        </figure>
        <div className="founder-copy">
          <p className="eyebrow">Who built it</p>
          <h2 className="section-title" id="founder-h">Built inside a practice that handles 150+ divorces a month.</h2>
          <p className="founder-lead">
            Kamil Jura is a mediator and lawyer, and the founder of Nowy Etap, a divorce practice in Poland. His team works on more than 150 divorces every month and has taken part in over 4,000 cases covering divorce, mediation, property and arrangements for children.
          </p>
          <p>
            MediatorOS began as the tool that practice needed for itself: one place to keep both people, their available times and every document for a case in step. It was built in Poland around the way Nowy Etap works day to day, and it is now offered to other mediation practices.
          </p>
          <blockquote className="founder-quote">
            <p>“Most people do not need a war. They need a plan, calm, and someone who helps them put things in order step by step.”</p>
            <footer>
              <img src={founderSmall} alt="" width={48} height={48} loading="lazy" />
              <span><strong>Kamil Jura</strong><span>Mediator, lawyer and founder of Nowy Etap</span></span>
            </footer>
          </blockquote>
          <dl className="founder-facts">
            <div><dt className="num">150+</dt><dd>divorces a month at Nowy Etap</dd></div>
            <div><dt className="num">4,000+</dt><dd>cases the practice has taken part in</dd></div>
            <div><dt>Poland</dt><dd>where the software was built and is used</dd></div>
          </dl>
        </div>
      </div>
    </section>
  );
}

const FAQ = [
  { q: 'Who can see what each person writes?',
    a: 'Each person’s form answers stay in their own portal unless they choose to share them with the mediator for the joint session. One person’s portal never shows the other’s answers, contact details or availability.' },
  { q: 'Are sessions recorded or transcribed?',
    a: 'No. MediatorOS does not record, transcribe or analyse conversations. The mediator types in the arrangements that both people confirm, and only those reach a draft.' },
  { q: 'What does white label cover?',
    a: 'Invitations, the client portal and documents carry your practice’s name, initials, colour and address. Your clients deal with your practice; MediatorOS is the software behind it.' },
  { q: 'What is real in this demo?',
    a: 'Nothing leaves your browser. The people and cases are fictional, no messages or payments are sent, the video room has no call, and the drafting assistant is a local template. It shows how the product would work, not a live service.' },
  { q: 'Does the software mediate or give legal advice?',
    a: 'No. A person runs the mediation. Drafts are working summaries for the mediator and both people to check. They are not court orders or legal advice.' },
];

export function Landing() {
  const { state } = useStore();
  const [tour, setTour] = useState(false);
  const c = findCase(state, '1042') ?? state.cases[0]!;
  return (
    <div className="landing">
      <a className="skip-link" href={href('/app')}>Skip to the demo</a>
      <header className="land-nav container">
        <a href={href('/')} aria-label="MediatorOS home"><Logo /></a>
        <nav aria-label="Main">
          <button type="button" className="nav-link" onClick={() => scrollToId('how')}>How it works</button>
          <button type="button" className="nav-link" onClick={() => scrollToId('founder')}>Founder</button>
          <button type="button" className="nav-link" onClick={() => scrollToId('white-label')}>White label</button>
          <button type="button" className="nav-link" onClick={() => scrollToId('pricing')}>Pricing</button>
          <a className="btn btn-primary btn-small" href={href('/app')}>Open demo</a>
        </nav>
      </header>

      <main>
        <section className="hero container" aria-labelledby="hero-h">
          <div className="hero-copy">
            <h1 className="marketing-title" id="hero-h">Run your entire mediation practice in <em>one place.</em></h1>
            <p className="hero-sub">
              MediatorOS keeps both people, their available times and every document for a case in step, from the first invitation to a draft agreement you have checked.
            </p>
            <div className="hero-cta">
              <a className="btn btn-primary btn-large" href={href('/app')}>Try the live demo</a>
              <button type="button" className="btn btn-ghost btn-large" onClick={() => setTour(true)}>Walk through a case</button>
            </div>
            <p className="hero-proof">
              <span className="proof-dot"><Icon name="check" size={16} /></span>
              Built by mediators who handle 150+ divorce cases every month.
            </p>
          </div>
          <HeroCard c={c} />
        </section>

        <div className="container"><SampleCase c={c} /></div>

        <section className="land-section container" aria-labelledby="feat-h">
          <p className="eyebrow">What it takes off your desk</p>
          <h2 className="section-title" id="feat-h">The coordination, not the conversation.</h2>
          <div className="features">
            <article className="feature">
              <h3>Two people, one case file</h3>
              <p>Separate invitations, separate forms and safe ways to make contact for each person. Invitations stop when someone declines or a safety assessment is needed.</p>
            </article>
            <article className="feature feature-wave case-stage">
              <WaveBackground />
              <div className="feature-inner">
                <h3>Arrangements you record yourself</h3>
                <p>You type what both people confirmed. A draft is built from those words alone, each clause shows its source, and nothing is shared until you have checked it.</p>
              </div>
            </article>
            <article className="feature">
              <h3>Times that really overlap</h3>
              <p>Your availability and theirs, across time zones, reduced to the slots all three can make. When there is none, you see that straight away.</p>
            </article>
          </div>
          <p className="disclaimer">MediatorOS is software for mediation practices. Mediation is always led by a person.</p>
        </section>

        <Founder />

        <section className="land-section container" id="white-label" aria-labelledby="wl-h">
          <p className="eyebrow">White label</p>
          <h2 className="section-title" id="wl-h">Your clients see your practice, not ours.</h2>
          <div className="wl">
            <div className="wl-form">
              <p className="section-lead">Change the name, initials and colour. The portal, invitations and documents in the demo follow straight away.</p>
              <BrandFields />
              <a className="text-link" href={href('/portal/a')}>See the full portal as {firstName(c.parties.a.name)} <Icon name="arrow" size={16} /></a>
            </div>
            <PortalPreview view={buildPortalView(c, 'a', state.brand)} />
          </div>
        </section>

        <div className="container"><Pricing /></div>

        <section className="land-section container" aria-labelledby="faq-h">
          <p className="eyebrow">Questions</p>
          <h2 className="section-title" id="faq-h">Before you click around.</h2>
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <div className="container">
          <section className="final-cta" aria-labelledby="cta-h">
            <h2 className="section-title" id="cta-h">Take case #1042 from two positions to a checked draft.</h2>
            <p>About three minutes. No sign-up, fictional data only.</p>
            <div className="hero-cta">
              <a className="btn btn-lime btn-large" href={href('/app')}>Try the live demo</a>
              <button type="button" className="btn btn-outline-light btn-large" onClick={() => setTour(true)}>Walk through a case</button>
            </div>
          </section>
        </div>
      </main>

      <footer className="land-foot container">
        <Logo />
        <p>Interactive demo with fictional data. MediatorOS supplies software; your mediators conduct the mediation.</p>
      </footer>
      <Tour open={tour} onClose={() => setTour(false)} />
    </div>
  );
}
