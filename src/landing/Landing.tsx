import { useEffect, useState } from 'react';
import { useStore } from '../state/store';
import { href, setSiteLang } from '../state/router';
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
import { COPY, type Lang, type LandingCopy } from './copy';
import founderPhoto from '../assets/kamil-jura.jpg';
import founderSmall from '../assets/kamil-jura-small.jpg';

function scrollToId(id: string) {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

/** Demo data is English. On the Polish page, known topic names and status labels are shown in Polish. */
const topic = (t: LandingCopy, title: string) => t.topics[title] ?? title;
function label(t: LandingCopy, text: string): string {
  const [head, ...rest] = text.split(' · ');
  return [t.labels[head!] ?? head, ...rest].join(' · ');
}

function HeroCard({ c, t }: { c: Case; t: LandingCopy }) {
  const agreed = agreedCount(c);
  const rows = ['i1', 'i5', 'i6'].map((id) => c.issues.find((i) => i.id === id)).filter((i) => i !== undefined);
  return (
    <div className="case-stage hero-stage">
      <WaveBackground />
      <article className="case-card" aria-label={t.card.aria(c.id)}>
        <header className="case-card-top">
          <span className="case-ref">{t.card.ref(c.id)}</span>
          <Pill tone="agreed">{t.card.agreed(agreed, c.issues.length)}</Pill>
        </header>
        <div className="case-people">
          <AvatarPair a={c.parties.a.initials} b={c.parties.b.initials} />
          <strong>{caseTitle(c)}</strong>
        </div>
        <Progress value={agreed} max={c.issues.length} label={t.card.progress} />
        <h2 className="case-card-h">{t.card.agenda}</h2>
        <ul className="agenda-rows">
          {rows.map((i) => (
            <li key={i.id}>
              <span>{topic(t, i.title)}</span>
              <Pill tone={ISSUE_TONE[i.status]}>{label(t, issueLabel(i))}</Pill>
            </li>
          ))}
        </ul>
        <a className="btn btn-primary btn-block" href={href(`/case/${c.id}`)}>{t.card.open(c.id)} <span aria-hidden="true">→</span></a>
      </article>
    </div>
  );
}

type StageKey = 'preparation' | 'availability' | 'session' | 'agreement';
const STAGES: StageKey[] = ['preparation', 'availability', 'session', 'agreement'];

function stageFacts(key: StageKey, c: Case, mediatorAvailability: string[], all: Case[], t: LandingCopy): { lead: string; facts: string[] } {
  const s = t.sample;
  const a = firstName(c.parties.a.name), b = firstName(c.parties.b.name);
  const open = c.issues.filter((i) => i.status !== 'agreed');
  switch (key) {
    case 'preparation':
      return {
        lead: s.prepLead(a, b),
        facts: [s.topicsAgreed(agreedCount(c), c.issues.length), ...open.slice(0, 2).map((i) => `${topic(t, i.title)}: ${label(t, issueLabel(i))}`)],
      };
    case 'availability': {
      const session = upcomingSession(c);
      const common = commonSlots(mediatorAvailability, c.parties.a.availability, c.parties.b.availability, mediatorBusy(all, c.id));
      return {
        lead: s.schedLead,
        facts: session
          ? [s.booked(formatDayTime(session.start)), s.sees(b, formatDayTime(session.start, c.parties.b.timezone)), s.invites]
          : [s.shared(common.length), s.noSession, s.invites],
      };
    }
    case 'session':
      return { lead: s.sessionLead, facts: [c.room.ended ? s.room.ended : c.room.started ? s.room.open : s.room.idle, s.noCall, s.noRecording] };
    default: {
      const v = latestVersion(c);
      const status = !v ? s.version.none
        : v.status === 'shared' ? s.version.shared(v.version)
        : v.status === 'reviewed' ? s.version.reviewed(v.version)
        : v.status === 'superseded' ? s.version.superseded(v.version)
        : s.version.draft(v.version);
      return { lead: s.agreeLead, facts: [status, s.confirmed(c.issues.filter((i) => i.status === 'agreed').length), s.stillOpen(open.length)] };
    }
  }
}

function SampleCase({ c, t }: { c: Case; t: LandingCopy }) {
  const { state } = useStore();
  const [stage, setStage] = useState<StageKey>('preparation');
  const info = stageFacts(stage, c, state.mediatorAvailability, state.cases, t);
  const index = STAGES.indexOf(stage);
  return (
    <section className="sample" id="how" aria-labelledby="sample-h">
      <p className="eyebrow eyebrow-lime">{t.sample.eyebrow}</p>
      <h2 className="section-title" id="sample-h">{t.sample.title}</h2>
      <div className="sample-steps" role="group" aria-label={t.sample.stagesAria}>
        {STAGES.map((k, i) => (
          <button key={k} type="button" className="btn btn-lime" aria-pressed={stage === k} onClick={() => setStage(k)}>
            <span className="step-no">0{i + 1}</span> {t.sample.stages[k]}
          </button>
        ))}
      </div>
      <div className="sample-preview" aria-live="polite">
        <div>
          <p className="sample-stage-name">0{index + 1} · {t.sample.inCase(t.sample.stages[stage], c.id)}</p>
          <p className="sample-lead">{info.lead}</p>
        </div>
        <ul className="sample-facts">
          {info.facts.map((f) => <li key={f}>{f}</li>)}
        </ul>
        <a className="btn btn-lime" href={href(`/case/${c.id}/${stage}`)}>{t.sample.openStage} <Icon name="arrow" /></a>
      </div>
    </section>
  );
}

function Problem({ t }: { t: LandingCopy }) {
  const p = t.problem;
  return (
    <section className="land-section container" id="problem" aria-labelledby="problem-h">
      <p className="eyebrow">{p.eyebrow}</p>
      <h2 className="section-title" id="problem-h">{p.title}</h2>
      <p className="section-lead">{p.lead}</p>
      <ul className="swap">
        <li className="swap-head" aria-hidden="true"><span>{p.without}</span><span>{p.with}</span></li>
        {p.items.map((i) => (
          <li key={i.pain}>
            <p className="swap-pain"><span className="sr-only">{p.without}: </span>{i.pain}</p>
            <p className="swap-fix"><Icon name="check" size={18} /><span><span className="sr-only">{p.with}: </span>{i.fix}</span></p>
          </li>
        ))}
      </ul>
      <p className="swap-close">{p.close}</p>
      <a className="btn btn-primary btn-large" href={href('/case/1042')}>{p.cta} <Icon name="arrow" /></a>
    </section>
  );
}

function Fit({ t }: { t: LandingCopy }) {
  const f = t.fit;
  return (
    <section className="land-section container" id="cases" aria-labelledby="fit-h">
      <p className="eyebrow">{f.eyebrow}</p>
      <h2 className="section-title" id="fit-h">{f.title}</h2>
      <p className="section-lead">{f.lead}</p>
      <div className="fit-grid">
        {f.cases.map((c) => <article className="feature" key={c.h}><h3>{c.h}</h3><p>{c.p}</p></article>)}
      </div>
      <p className="fit-other">{f.other}</p>
      <div className="fit-who">
        <div>
          <h3>{f.whoTitle}</h3>
          <ul className="tick-list">{f.who.map((w) => <li key={w}><Icon name="check" size={18} />{w}</li>)}</ul>
        </div>
        <div>
          <h3>{f.notTitle}</h3>
          <ul className="tick-list tick-no">{f.not.map((w) => <li key={w}><Icon name="close" size={18} />{w}</li>)}</ul>
        </div>
      </div>
      <a className="btn btn-primary btn-large" href={href('/app')}>{t.hero.primary} <Icon name="arrow" /></a>
    </section>
  );
}

function Founder({ t }: { t: LandingCopy['founder'] }) {
  return (
    <section className="land-section container" id="founder" aria-labelledby="founder-h">
      <div className="founder">
        <figure className="founder-photo">
          <img src={founderPhoto} alt={t.alt} width={720} height={900} loading="lazy" />
        </figure>
        <div className="founder-copy">
          <p className="eyebrow">{t.eyebrow}</p>
          <h2 className="section-title" id="founder-h">{t.title}</h2>
          <p className="founder-lead">{t.lead}</p>
          <p>{t.story}</p>
          <p>{t.body}</p>
          <p className="founder-media">{t.media}</p>
          <blockquote className="founder-quote">
            <p>{t.quote}</p>
            <footer>
              <img src={founderSmall} alt="" width={48} height={48} loading="lazy" />
              <span><strong>Kamil Jura</strong><span>{t.role}</span></span>
            </footer>
          </blockquote>
          <dl className="founder-facts">
            {t.facts.map((f) => <div key={f.n}><dt className="num">{f.n}</dt><dd>{f.t}</dd></div>)}
          </dl>
        </div>
      </div>
    </section>
  );
}

function Pricing({ t }: { t: LandingCopy['pricing'] }) {
  const [cases, setCases] = useState(8);
  const [mediators, setMediators] = useState(1);
  const rec = recommend(cases, mediators);
  return (
    <section className="land-section" id="pricing" aria-labelledby="pricing-h">
      <p className="eyebrow">{t.eyebrow}</p>
      <h2 className="section-title" id="pricing-h">{t.title}</h2>
      <p className="section-lead">{t.lead}</p>
      <div className="plans">
        {PLANS.map((p) => (
          <article key={p.id} className={`plan${rec.best?.plan.id === p.id ? ' plan-best' : ''}`}>
            <h3>{p.name}</h3>
            <p className="plan-price"><span className="num">€{p.monthly}</span> <span className="per">{t.perMonth}</span></p>
            <ul>
              <li>{t.included(p.includedCases)}</li>
              <li>{t.extra(p.overage)}</li>
              <li>{t.mediators(p.mediators)}</li>
              <li>{t.portals}</li>
            </ul>
          </article>
        ))}
      </div>
      <div className="calc">
        <div className="calc-inputs">
          <h3>{t.calcTitle}</h3>
          <div className="field-row">
            <div className="field">
              <label htmlFor="calc-cases">{t.cases}</label>
              <input id="calc-cases" type="number" inputMode="numeric" min={0} max={500} value={cases}
                onChange={(e) => setCases(Math.min(500, Math.max(0, Math.floor(Number(e.target.value) || 0))))} />
            </div>
            <div className="field">
              <label htmlFor="calc-med">{t.meds}</label>
              <input id="calc-med" type="number" inputMode="numeric" min={1} max={50} value={mediators}
                onChange={(e) => setMediators(Math.min(50, Math.max(1, Math.floor(Number(e.target.value) || 1))))} />
            </div>
          </div>
        </div>
        <div className="calc-result" aria-live="polite">
          <table className="calc-table">
            <caption className="sr-only">{t.caption}</caption>
            <thead><tr><th scope="col">{t.cols[0]}</th><th scope="col">{t.cols[1]}</th><th scope="col" className="r">{t.cols[2]}</th></tr></thead>
            <tbody>
              {rec.quotes.map((q) => (
                <tr key={q.plan.id} className={rec.best?.plan.id === q.plan.id ? 'best' : ''}>
                  <th scope="row">{q.plan.name}{rec.best?.plan.id === q.plan.id && <Pill tone="agreed">{t.best}</Pill>}</th>
                  <td>{q.eligible ? (q.extraCases ? `${q.extraCases} × €${q.plan.overage}` : t.none) : t.covers(q.plan.mediators)}</td>
                  <td className="r num">{q.eligible ? `€${q.total}` : t.na}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="calc-summary num">
            {rec.best ? <strong>{t.summary(cases, mediators, rec.best.plan.name, rec.best.total)}</strong> : t.tooMany(mediators)}
            {rec.best && cases > 0 && <span className="per-case"> {t.perCase((rec.best.total / cases).toFixed(rec.best.total % cases === 0 ? 0 : 2))}</span>}
          </p>
        </div>
      </div>
    </section>
  );
}

export function Landing({ lang }: { lang: Lang }) {
  const { state } = useStore();
  const [tour, setTour] = useState(false);
  const t = COPY[lang];
  const c = findCase(state, '1042') ?? state.cases[0]!;
  useEffect(() => {
    setSiteLang(lang);
    document.documentElement.lang = t.htmlLang;
    return () => { document.documentElement.lang = 'en-GB'; };
  }, [lang, t.htmlLang]);
  return (
    <div className="landing" lang={t.htmlLang}>
      <a className="skip-link" href={href('/app')}>{t.skip}</a>
      <header className="land-nav container">
        <a href={href(lang === 'pl' ? '/pl' : '/')} aria-label="MediatorOS"><Logo /></a>
        <nav aria-label={t.nav.main}>
          <button type="button" className="nav-link" onClick={() => scrollToId('how')}>{t.nav.how}</button>
          <button type="button" className="nav-link" onClick={() => scrollToId('founder')}>{t.nav.founder}</button>
          <button type="button" className="nav-link" onClick={() => scrollToId('cases')}>{t.nav.cases}</button>
          <button type="button" className="nav-link" onClick={() => scrollToId('white-label')}>{t.nav.whiteLabel}</button>
          <button type="button" className="nav-link" onClick={() => scrollToId('pricing')}>{t.nav.pricing}</button>
          <a className="nav-link lang-switch" href={href(t.switchTo.to)} aria-label={t.switchTo.aria} lang={lang === 'pl' ? 'en' : 'pl'}>{t.switchTo.label}</a>
          <a className="btn btn-primary btn-small" href={href('/app')}>{t.nav.demo}</a>
        </nav>
      </header>

      <main>
        <section className="hero container" aria-labelledby="hero-h">
          <div className="hero-copy">
            <h1 className="marketing-title" id="hero-h">{t.hero.titleStart}<em>{t.hero.titleEm}</em></h1>
            <p className="hero-sub">{t.hero.sub}</p>
            <div className="hero-cta">
              <a className="btn btn-primary btn-large" href={href('/app')}>{t.hero.primary}</a>
              <button type="button" className="btn btn-ghost btn-large" onClick={() => setTour(true)}>{t.hero.secondary}</button>
            </div>
            <p className="hero-proof">
              <span className="proof-dot"><Icon name="check" size={16} /></span>
              {t.hero.proof}
            </p>
            {t.hero.demoNote && <p className="hero-note">{t.hero.demoNote}</p>}
          </div>
          <HeroCard c={c} t={t} />
        </section>

        <div className="container">
          <dl className="proof-strip">
            {t.proof.map((x) => <div key={x.n}><dt className="num">{x.n}</dt><dd>{x.t}</dd></div>)}
          </dl>
        </div>

        <Problem t={t} />

        <Founder t={t.founder} />

        <div className="container"><SampleCase c={c} t={t} /></div>

        <section className="land-section container" aria-labelledby="feat-h">
          <p className="eyebrow">{t.features.eyebrow}</p>
          <h2 className="section-title" id="feat-h">{t.features.title}</h2>
          <div className="features">
            {t.features.items.map((f, i) => i === 1 ? (
              <article className="feature feature-wave case-stage" key={f.h}>
                <WaveBackground />
                <div className="feature-inner"><h3>{f.h}</h3><p>{f.p}</p></div>
              </article>
            ) : (
              <article className="feature" key={f.h}><h3>{f.h}</h3><p>{f.p}</p></article>
            ))}
          </div>
          <p className="disclaimer">{t.features.disclaimer}</p>
        </section>

        <Fit t={t} />

        <section className="land-section container" id="white-label" aria-labelledby="wl-h">
          <p className="eyebrow">{t.wl.eyebrow}</p>
          <h2 className="section-title" id="wl-h">{t.wl.title}</h2>
          <div className="wl">
            <div className="wl-form">
              <p className="section-lead">{t.wl.lead}</p>
              <BrandFields labels={t.brand} />
              <a className="text-link" href={href('/portal/a')}>{t.wl.seePortal(firstName(c.parties.a.name))} <Icon name="arrow" size={16} /></a>
            </div>
            <PortalPreview view={buildPortalView(c, 'a', state.brand)} />
          </div>
        </section>

        <div className="container"><Pricing t={t.pricing} /></div>

        <section className="land-section container" aria-labelledby="faq-h">
          <p className="eyebrow">{t.faq.eyebrow}</p>
          <h2 className="section-title" id="faq-h">{t.faq.title}</h2>
          <div className="faq">
            {t.faq.items.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <div className="container">
          <section className="final-cta" aria-labelledby="cta-h">
            <svg className="brand-watermark" viewBox="0 0 48 30" fill="none" strokeWidth="4.5" strokeLinecap="round" aria-hidden="true" focusable="false">
              <path d="M4 27C20 27 20 15 31 15" stroke="#D7F59C" />
              <path d="M4 3C20 3 20 15 31 15H44" stroke="#FFFFFF" />
            </svg>
            <h2 className="section-title" id="cta-h">{t.cta.title}</h2>
            <p>{t.cta.sub}</p>
            <div className="hero-cta">
              <a className="btn btn-lime btn-large" href={href('/app')}>{t.hero.primary}</a>
              <button type="button" className="btn btn-outline-light btn-large" onClick={() => setTour(true)}>{t.hero.secondary}</button>
            </div>
          </section>
        </div>
      </main>

      <div className="brand-rule container" aria-hidden="true">
        <svg viewBox="0 0 26 14" width="52" height="28" fill="none" strokeWidth="1.2" strokeLinecap="round">
          <path d="M1 12C10 12 10 7 17 7" stroke="#81AB89" />
          <path d="M1 2C10 2 10 7 17 7H26" stroke="#153E35" />
        </svg>
      </div>
      <footer className="land-foot container">
        <Logo />
        <p>{t.foot}</p>
      </footer>
      <Tour open={tour} onClose={() => setTour(false)} t={t.tour} />
    </div>
  );
}
