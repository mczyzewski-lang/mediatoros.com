import { useEffect, useState } from 'react';
import type { Case, PartyId } from '../domain/types';
import { useStore } from '../state/store';
import { href } from '../state/router';
import { isInDraft, issueLabel, latestVersion } from '../domain/agreement';
import { firstName } from '../domain/util';
import { formatDate } from '../domain/time';
import { AI_LABEL } from '../adapters/ai';
import { printDocument } from '../adapters/documents';
import { BrandLoader, Dialog, EmptyState, ISSUE_TONE, Icon, Pill, toast, type Tone } from '../ui/kit';
import { AgreementDocument } from '../ui/Documents';
import { IssueEditor } from './IssueEditor';

const CHECKS = [
  'Every clause matches what both people confirmed to me.',
  'I have read the checks and the list of topics left out.',
  'Nothing here goes beyond what was agreed.',
];
const V_STATUS: Record<string, [string, Tone]> = {
  draft: ['Draft · not checked', 'open'], reviewed: ['Checked by mediator', 'agreed'], shared: ['Shared with both', 'agreed'], superseded: ['Withdrawn', 'alert'],
};
const ACCEPT: Record<string, [string, Tone]> = { pending: ['Not confirmed yet', 'open'], accepted: ['Confirmed', 'agreed'], withdrawn: ['Confirmation withdrawn', 'alert'] };

export function CaseAgreement({ c }: { c: Case }) {
  const { state, actions } = useStore();
  const [editing, setEditing] = useState<string | null>(null);
  const [ticks, setTicks] = useState<boolean[]>(CHECKS.map(() => false));
  const [sharing, setSharing] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const v = latestVersion(c);
  const ready = c.issues.filter(isInDraft).length;
  const needsNew = !v || v.outdated || v.status === 'superseded';
  const old = c.versions.find((x) => x.version === viewing);
  const locked = c.status !== 'active';

  const [drafting, setDrafting] = useState(false);
  useEffect(() => {
    if (!drafting) return;
    const timer = window.setTimeout(() => {
      actions.generateDraft(c.id);
      setTicks(CHECKS.map(() => false));
      setDrafting(false);
      toast('Draft generated. Check it before sharing.');
    }, 900);
    return () => window.clearTimeout(timer);
  }, [drafting]); // eslint-disable-line react-hooks/exhaustive-deps
  const generate = () => setDrafting(true);
  const print = () => { if (!printDocument()) toast('Printing is not available in this frame. Open the demo in its own tab.'); };

  return (
    <div className="grid-2 grid-agree">
      <section className="card" aria-labelledby="ag-rec">
        <h2 id="ag-rec">Arrangements you recorded</h2>
        <p className="muted small">Only topics marked agreed, with both people’s confirmation, go into a draft.</p>
        {c.issues.length === 0 ? <p className="muted">No topics yet. Add them under Preparation.</p> : (
          <ul className="agenda" data-testid="recorded">
            {c.issues.map((i) => (
              <li key={i.id} data-issue={i.id}>
                <div><strong>{i.title}</strong><Pill tone={ISSUE_TONE[i.status]}>{issueLabel(i)}</Pill></div>
                {i.wording && <p className="muted">{i.wording}</p>}
                <button type="button" className="btn btn-ghost btn-small" disabled={locked} onClick={() => setEditing(i.id)}>
                  {i.status === 'agreed' ? 'Change' : 'Record outcome'}<span className="sr-only"> for {i.title}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="stack" aria-labelledby="ag-draft">
        <div className="card">
          <header className="topic-head">
            <h2 id="ag-draft">Draft summary</h2>
            <span className="ai-label" data-testid="ai-label">{AI_LABEL}</span>
          </header>

          {v && v.status === 'superseded' && (
            <div className="banner banner-alert" role="status" data-testid="invalidated">
              <Icon name="alert" />
              <div><strong>Version {v.version} no longer applies.</strong> {v.supersededReason} Your check and both people’s confirmations were withdrawn. Generate a new draft and check it again.</div>
            </div>
          )}
          {v && v.status === 'draft' && v.outdated && (
            <div className="banner banner-warn" role="status"><Icon name="alert" /><div><strong>This draft is out of date.</strong> An arrangement changed after it was generated.</div></div>
          )}

          {needsNew && (
            ready === 0 && !v ? (
              <EmptyState title="Nothing to draft yet">Record at least one arrangement as agreed, with both people’s confirmation.</EmptyState>
            ) : drafting ? (
              <BrandLoader label="Building the draft from confirmed arrangements…" />
            ) : (
              <div className="thumb-bar">
                <button type="button" className="btn btn-primary btn-block" disabled={ready === 0 || locked} onClick={generate} data-testid="generate">
                  {v ? 'Generate new draft' : 'Generate draft'} from {ready} confirmed arrangement{ready === 1 ? '' : 's'}
                </button>
              </div>
            )
          )}

          {v && !needsNew && (
            <>
              <p className="version-line"><Pill tone={V_STATUS[v.status]![1]}>{V_STATUS[v.status]![0]}</Pill><span className="muted num">Version {v.version} · {formatDate(v.createdOn)}</span></p>
              <AgreementDocument c={c} v={v} brand={state.brand} />

              <h3>Left out of this draft</h3>
              {v.missing.length === 0 ? <p className="muted">Every topic is covered.</p> : (
                <ul className="missing" data-testid="missing">
                  {v.missing.map((m) => <li key={m.issueId}><span>{m.title}</span><Pill tone={ISSUE_TONE[m.status]}>{m.status === 'agreed' ? 'Awaiting confirmation' : m.status === 'proposed' ? 'Proposed' : 'Open'}</Pill></li>)}
                </ul>
              )}
              <h3>Checks</h3>
              {v.flags.length === 0 ? <p className="muted">No conflicts found by the rules.</p> : (
                <ul className="flags" data-testid="flags">
                  {v.flags.map((f) => <li key={f.id}><Icon name="alert" size={16} /> {f.text}</li>)}
                </ul>
              )}

              {v.status === 'draft' && (
                <fieldset className="review">
                  <legend>Your check</legend>
                  {CHECKS.map((label, i) => (
                    <label className="check" key={label}>
                      <input type="checkbox" checked={ticks[i]} onChange={(e) => setTicks(ticks.map((t, j) => (j === i ? e.target.checked : t)))} />
                      <span>{label}</span>
                    </label>
                  ))}
                  <div className="thumb-bar">
                    <button type="button" className="btn btn-primary btn-block" disabled={!ticks.every(Boolean) || v.clauses.length === 0 || locked} data-testid="mark-reviewed"
                      onClick={() => { actions.markReviewed(c.id); toast('Marked as checked. You can now share it.'); }}>
                      Mark as checked
                    </button>
                  </div>
                  {!ticks.every(Boolean) && <p className="muted small">Tick all three to continue. Sharing stays locked until you have checked the draft.</p>}
                </fieldset>
              )}
              {v.status === 'reviewed' && (
                <div className="thumb-bar">
                  <button type="button" className="btn btn-primary btn-block" disabled={locked} onClick={() => setSharing(true)} data-testid="share">Share with both (demo)</button>
                </div>
              )}
              {v.status === 'shared' && (
                <div className="accepts" data-testid="accepts">
                  <h3>Confirmations</h3>
                  {(['a', 'b'] as PartyId[]).map((id) => (
                    <p key={id} data-party={id}>
                      <span>{c.parties[id].name}</span>
                      <Pill tone={ACCEPT[v.acceptances[id]]![1]}>{ACCEPT[v.acceptances[id]]![0]}</Pill>
                      <a className="text-link" href={href(`/portal/${id}?case=${c.id}`)}>Open {firstName(c.parties[id].name)}’s portal <Icon name="arrow" size={16} /></a>
                    </p>
                  ))}
                  <p className="muted small">Each person confirms separately in their own portal. A confirmation here is not a signature and has no legal effect by itself.</p>
                </div>
              )}
              <div className="btn-row">
                <button type="button" className="btn btn-ghost btn-small" onClick={print}><Icon name="print" size={16} /> Print or save as PDF</button>
              </div>
            </>
          )}
        </div>

        {c.versions.length > 0 && (
          <div className="card">
            <h2>Versions</h2>
            <ul className="versions" data-testid="versions">
              {[...c.versions].reverse().map((x) => (
                <li key={x.version}>
                  <span className="num">Version {x.version} · {formatDate(x.createdOn)}</span>
                  <Pill tone={V_STATUS[x.status]![1]}>{x.outdated ? 'Out of date' : V_STATUS[x.status]![0]}</Pill>
                  <button type="button" className="btn btn-quiet btn-small" onClick={() => setViewing(x.version)}>Preview<span className="sr-only"> version {x.version}</span></button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <IssueEditor c={c} issueId={editing} context="agreement" onClose={() => setEditing(null)} />
      <Dialog open={sharing} onClose={() => setSharing(false)} title="Share this draft with both people?"
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setSharing(false)}>Not yet</button>
            <button type="button" className="btn btn-primary" data-testid="share-confirm" onClick={() => { actions.shareVersion(c.id); setSharing(false); toast('Shared to both portals in the demo.'); }}>Share in the demo</button>
          </>
        }>
        <p>In the demo nothing is sent. Version {v?.version} will appear in each person’s portal preview, where they confirm it separately.</p>
        <p className="muted">If you change any arrangement afterwards, this version is withdrawn and both confirmations are cleared.</p>
      </Dialog>
      <Dialog open={Boolean(old)} onClose={() => setViewing(null)} title={old ? `Version ${old.version}` : ''} variant="wide"
        footer={<button type="button" className="btn btn-primary" onClick={() => setViewing(null)}>Close</button>}>
        {old && (
          <>
            <p><Pill tone={V_STATUS[old.status]![1]}>{V_STATUS[old.status]![0]}</Pill> {old.supersededReason && <span className="muted">{old.supersededReason}</span>}</p>
            <div className="doc-preview"><AgreementDocument c={c} v={old} brand={state.brand} /></div>
          </>
        )}
      </Dialog>
    </div>
  );
}
