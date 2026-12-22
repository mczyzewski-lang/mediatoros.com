import { useState } from 'react';
import { useStore } from '../state/store';
import { href } from '../state/router';
import { queryCases, STAGE_LABEL, STATUS_LABEL, type CaseQuery } from '../domain/cases';
import { agreedCount } from '../domain/agreement';
import { upcomingSession } from '../domain/availability';
import { caseTitle } from '../domain/util';
import { formatDayTime } from '../domain/time';
import type { CaseStatus } from '../domain/types';
import { AvatarPair, EmptyState, Icon, Pill, type Tone } from '../ui/kit';

const DEFAULT: CaseQuery = { search: '', status: 'all', stage: 'all', sort: 'updated' };
export const STATUS_TONE: Record<CaseStatus, Tone> = { active: 'agreed', paused: 'open', stopped: 'alert', closed: 'neutral' };

export function Cases() {
  const { state } = useStore();
  const [q, setQ] = useState<CaseQuery>(DEFAULT);
  const list = queryCases(state.cases, q);
  const count = (s: CaseStatus) => state.cases.filter((c) => c.status === s).length;
  const filtered = q.search !== '' || q.status !== 'all' || q.stage !== 'all';

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Cases</h1>
          <p className="muted" data-testid="case-counts">
            {state.cases.length} cases · {count('active')} active · {count('paused')} on hold · {count('closed') + count('stopped')} closed or stopped
          </p>
        </div>
        <a className="btn btn-primary" href={href('/app/cases/new')}><Icon name="plus" /> New case</a>
      </header>

      <div className="filters" role="search">
        <div className="field">
          <label htmlFor="case-search">Search</label>
          <input id="case-search" type="search" placeholder="Name or case number" value={q.search} onChange={(e) => setQ({ ...q, search: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="case-status">Status</label>
          <select id="case-status" value={q.status} onChange={(e) => setQ({ ...q, status: e.target.value as CaseQuery['status'] })}>
            <option value="all">All statuses</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="case-stage">Stage</label>
          <select id="case-stage" value={q.stage} onChange={(e) => setQ({ ...q, stage: e.target.value as CaseQuery['stage'] })}>
            <option value="all">All stages</option>
            {Object.entries(STAGE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="case-sort">Sort by</label>
          <select id="case-sort" value={q.sort} onChange={(e) => setQ({ ...q, sort: e.target.value as CaseQuery['sort'] })}>
            <option value="updated">Recently updated</option>
            <option value="number">Case number</option>
            <option value="session">Next session</option>
            <option value="name">Name</option>
          </select>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">{list.length} case{list.length === 1 ? '' : 's'} shown</p>
      {list.length === 0 ? (
        <EmptyState title="No cases match" action={<button type="button" className="btn btn-primary" onClick={() => setQ(DEFAULT)}>Clear search and filters</button>}>
          Try a different name or case number, or remove a filter.
        </EmptyState>
      ) : (
        <>
          <ul className="case-list" data-testid="case-list">
            <li className="case-list-head" aria-hidden="true">
              <span>Case</span><span>Stage</span><span>Topics</span><span>Next session</span><span>Status</span>
            </li>
            {list.map((c) => {
              const s = upcomingSession(c);
              return (
                <li key={c.id}>
                  <a className="case-row" href={href(`/case/${c.id}`)}>
                    <span className="case-row-main">
                      <AvatarPair a={c.parties.a.initials} b={c.parties.b.initials} />
                      <span><strong>{caseTitle(c)}</strong><span className="muted">#{c.id} · {c.kind}</span></span>
                    </span>
                    <span data-label="Stage">{STAGE_LABEL[c.stage]}</span>
                    <span data-label="Topics" className="num">{c.issues.length ? `${agreedCount(c)} of ${c.issues.length} agreed` : 'None yet'}</span>
                    <span data-label="Next session" className="num">{s ? formatDayTime(s.start) : 'Not booked'}</span>
                    <span data-label="Status"><Pill tone={STATUS_TONE[c.status]}>{STATUS_LABEL[c.status]}</Pill></span>
                  </a>
                </li>
              );
            })}
          </ul>
          {filtered && <button type="button" className="btn btn-quiet" onClick={() => setQ(DEFAULT)}>Clear search and filters</button>}
        </>
      )}
    </div>
  );
}
