import { useState } from 'react';
import type { Case, Issue, IssueStatus } from '../domain/types';
import { useStore } from '../state/store';
import { validateIssuePatch, type IssuePatch } from '../domain/agreement';
import { firstName, money } from '../domain/util';
import { DEMO_NOW, formatDate } from '../domain/time';
import { Dialog, toast } from '../ui/kit';

const STATUS: { value: IssueStatus; label: string; hint: string }[] = [
  { value: 'open', label: 'Open', hint: 'Still being discussed.' },
  { value: 'proposed', label: 'Proposed', hint: 'A wording is on the table. It stays out of any draft.' },
  { value: 'agreed', label: 'Agreed', hint: 'Both people confirmed this exact wording.' },
];

function Form({ c, issue, context, onClose }: { c: Case; issue: Issue; context: 'session' | 'preparation' | 'agreement'; onClose(): void }) {
  const { actions } = useStore();
  const [status, setStatus] = useState<IssueStatus>(issue.status);
  const [wording, setWording] = useState(issue.wording);
  const [amountText, setAmountText] = useState(issue.amount !== undefined ? String(issue.amount) : '');
  const [confirmed, setConfirmed] = useState(issue.confirmedByBoth);
  const [errors, setErrors] = useState<string[]>([]);
  const hasAmount = issue.category === 'money';
  const shared = (['a', 'b'] as const).flatMap((id) => {
    const p = issue.positions[id];
    return p?.shared ? [{ id, name: firstName(c.parties[id].name), p }] : [];
  });

  const changeAmount = (next: string) => {
    const cleaned = next.replace(/[^0-9.]/g, '');
    // Keep a figure already written into the wording in step with the amount field.
    if (amountText && cleaned && wording.includes(amountText)) setWording(wording.split(amountText).join(cleaned));
    setAmountText(cleaned);
    if (issue.confirmedByBoth && cleaned !== String(issue.amount ?? '')) setConfirmed(false);
  };

  const save = () => {
    const amount = hasAmount && amountText !== '' ? Number(amountText) : undefined;
    const patch: IssuePatch = { status, wording: wording.trim(), amount, confirmedByBoth: status === 'agreed' && confirmed };
    if (status === 'agreed' && (issue.status !== 'agreed' || wording.trim() !== issue.wording.trim() || amount !== issue.amount)) {
      patch.source = `Recorded by the mediator ${context === 'session' ? 'in session' : context === 'preparation' ? 'in preparation' : 'after the session'}, ${formatDate(DEMO_NOW)}`;
    }
    const found = validateIssuePatch(issue, patch);
    setErrors(found);
    if (found.length) return;
    actions.updateIssue(c.id, issue.id, patch);
    toast(`“${issue.title}” saved as ${status}.`);
    onClose();
  };

  return (
    <form className="issue-form" onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
      {issue.question && <p className="issue-q">{issue.question}</p>}
      {shared.length > 0 && (
        <div className="issue-positions">
          {shared.map(({ id, name, p }) => (
            <p key={id}><strong>{name}</strong>{p.amount !== undefined ? ` · ${money(p.amount)}` : ''}<br />{p.text}</p>
          ))}
        </div>
      )}
      <fieldset className="seg-field">
        <legend>Status</legend>
        <div className="seg" role="radiogroup">
          {STATUS.map((s) => (
            <label key={s.value} className={status === s.value ? 'on' : ''}>
              <input type="radio" name="issue-status" value={s.value} checked={status === s.value} onChange={() => setStatus(s.value)} />
              {s.label}
            </label>
          ))}
        </div>
        <p className="field-hint">{STATUS.find((s) => s.value === status)!.hint}</p>
      </fieldset>
      {hasAmount && (
        <div className="field">
          <label htmlFor="issue-amount">Amount in pounds (typed by you)</label>
          <input id="issue-amount" name="amount" type="text" inputMode="decimal" autoComplete="off" value={amountText} onChange={(e) => changeAmount(e.target.value)} aria-describedby="issue-amount-h" />
          <p className="field-hint" id="issue-amount-h">Enter the figure both people settled on. The software does not suggest one.</p>
        </div>
      )}
      <div className="field">
        <label htmlFor="issue-wording">Wording</label>
        <textarea id="issue-wording" name="wording" rows={4} value={wording}
          onChange={(e) => { setWording(e.target.value); if (issue.confirmedByBoth) setConfirmed(false); }}
          placeholder={status === 'open' ? 'Optional while the topic is open' : 'Write the arrangement in plain words'} />
      </div>
      {status === 'agreed' && (
        <label className="check">
          <input type="checkbox" name="confirmed" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          <span>Both {firstName(c.parties.a.name)} and {firstName(c.parties.b.name)} confirmed this exact wording to me.</span>
        </label>
      )}
      {errors.length > 0 && (
        <ul className="form-alert" role="alert">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
      )}
      <div className="dialog-foot dialog-foot-inline">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button type="submit" className="btn btn-primary">Save arrangement</button>
      </div>
    </form>
  );
}

export function IssueEditor({ c, issueId, context, onClose }: { c: Case; issueId: string | null; context: 'session' | 'preparation' | 'agreement'; onClose(): void }) {
  const issue = c.issues.find((i) => i.id === issueId);
  return (
    <Dialog open={Boolean(issue)} onClose={onClose} title={issue ? issue.title : ''}>
      {issue && <Form key={issue.id} c={c} issue={issue} context={context} onClose={onClose} />}
    </Dialog>
  );
}
