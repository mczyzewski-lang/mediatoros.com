import { useState } from 'react';
import type { Case, Issue, PartyId } from '../domain/types';
import { useStore } from '../state/store';
import { issueLabel } from '../domain/agreement';
import { firstName, money } from '../domain/util';
import { Dialog, EmptyState, ISSUE_TONE, Icon, Pill, toast } from '../ui/kit';
import { IssueEditor } from './IssueEditor';

function PositionCell({ c, issue, id }: { c: Case; issue: Issue; id: PartyId }) {
  const p = issue.positions[id];
  return (
    <div className={`position position-${id}`}>
      <span className="position-who">{firstName(c.parties[id].name)}</span>
      {!p ? <p className="muted">No answer yet.</p>
        : !p.shared ? <p className="muted"><Icon name="lock" size={14} /> Answered privately. Not shown here.</p>
        : <p>{p.amount !== undefined && <strong className="num">{money(p.amount)} · </strong>}{p.text}</p>}
    </div>
  );
}

function PositionsDialog({ c, issue, onClose }: { c: Case; issue: Issue; onClose(): void }) {
  const { actions } = useStore();
  const init = (id: PartyId) => ({ text: issue.positions[id]?.shared ? issue.positions[id]!.text : '', amount: issue.positions[id]?.amount !== undefined ? String(issue.positions[id]!.amount) : '' });
  const [form, setForm] = useState({ a: init('a'), b: init('b') });
  const save = () => {
    for (const id of ['a', 'b'] as PartyId[]) {
      const existing = issue.positions[id];
      if (existing && !existing.shared) continue;
      const amount = form[id].amount ? Number(form[id].amount) : undefined;
      actions.updatePosition(c.id, issue.id, id, form[id].text, amount && amount > 0 ? amount : undefined, true);
    }
    toast('Shared positions updated.');
    onClose();
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }}>
      <p className="muted">Update what each person asked you to put forward, for example after a preparation call.</p>
      {(['a', 'b'] as PartyId[]).map((id) => {
        const name = firstName(c.parties[id].name);
        const priv = issue.positions[id] && !issue.positions[id]!.shared;
        return priv ? (
          <p key={id} className="banner"><Icon name="lock" size={16} /> {name} answered privately. Only {name} can change or share that answer.</p>
        ) : (
          <div key={id} className="field">
            <label htmlFor={`pos-${id}`}>{name}’s shared position</label>
            <textarea id={`pos-${id}`} rows={3} value={form[id].text} onChange={(e) => setForm({ ...form, [id]: { ...form[id], text: e.target.value } })} />
            {issue.category === 'money' && (
              <>
                <label htmlFor={`pos-amt-${id}`}>{name}’s figure in pounds (optional)</label>
                <input id={`pos-amt-${id}`} type="text" inputMode="decimal" value={form[id].amount}
                  onChange={(e) => setForm({ ...form, [id]: { ...form[id], amount: e.target.value.replace(/[^0-9.]/g, '') } })} />
              </>
            )}
          </div>
        );
      })}
      <div className="dialog-foot dialog-foot-inline">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button type="submit" className="btn btn-primary">Save positions</button>
      </div>
    </form>
  );
}

export function CasePreparation({ c }: { c: Case }) {
  const { actions } = useStore();
  const [editing, setEditing] = useState<string | null>(null);
  const [positions, setPositions] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const posIssue = c.issues.find((i) => i.id === positions);
  const add = () => {
    if (title.trim().length < 2) return;
    actions.addIssue(c.id, title);
    setTitle('');
    setAdding(false);
    toast('Topic added.');
  };
  return (
    <div className="stack">
      <div className="section-head">
        <p className="muted">Only answers each person chose to share appear here. Figures are theirs; nothing is calculated between them.</p>
        <button type="button" className="btn btn-ghost" onClick={() => setAdding(true)}><Icon name="plus" /> Add topic</button>
      </div>
      {c.issues.length === 0 ? (
        <EmptyState title="No topics yet" action={<button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>Add the first topic</button>}>
          Topics appear here once intake forms come back, or you can add them yourself.
        </EmptyState>
      ) : (
        <ul className="topics" data-testid="topics">
          {c.issues.map((i) => (
            <li key={i.id} className="card topic" data-issue={i.id}>
              <header className="topic-head">
                <h2>{i.title}</h2>
                <Pill tone={ISSUE_TONE[i.status]}>{issueLabel(i)}</Pill>
              </header>
              {i.question && <p className="issue-q">{i.question}</p>}
              <div className="positions">
                <PositionCell c={c} issue={i} id="a" />
                <PositionCell c={c} issue={i} id="b" />
              </div>
              {i.wording && (
                <p className="topic-wording"><span className="position-who">{i.status === 'agreed' ? 'Agreed wording' : 'Wording on the table'}</span>{i.wording}</p>
              )}
              <div className="btn-row">
                <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditing(i.id)}>Change status or wording</button>
                <button type="button" className="btn btn-quiet btn-small" onClick={() => setPositions(i.id)}>Edit shared positions</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <IssueEditor c={c} issueId={editing} context="preparation" onClose={() => setEditing(null)} />
      <Dialog open={Boolean(posIssue)} onClose={() => setPositions(null)} title={posIssue ? `Shared positions: ${posIssue.title}` : ''}>
        {posIssue && <PositionsDialog key={posIssue.id} c={c} issue={posIssue} onClose={() => setPositions(null)} />}
      </Dialog>
      <Dialog open={adding} onClose={() => setAdding(false)} title="Add a topic">
        <form onSubmit={(e) => { e.preventDefault(); add(); }}>
          <div className="field">
            <label htmlFor="new-topic">Topic title</label>
            <input id="new-topic" type="text" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="dialog-foot dialog-foot-inline">
            <button type="button" className="btn btn-ghost" onClick={() => setAdding(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={title.trim().length < 2}>Add topic</button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
