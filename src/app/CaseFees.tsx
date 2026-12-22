import type { Case, PartyId, ShareStatus } from '../domain/types';
import { useStore } from '../state/store';
import { shareAmount } from '../domain/billing';
import { firstName, money } from '../domain/util';
import { Pill } from '../ui/kit';
import { SHARE_LABEL, SHARE_TONE } from './Pages';

const NEXT: Record<ShareStatus, { label: string; to: ShareStatus }[]> = {
  'not-requested': [{ label: 'Mark as requested', to: 'requested' }],
  requested: [{ label: 'Mark as paid', to: 'paid' }, { label: 'Undo request', to: 'not-requested' }],
  paid: [{ label: 'Undo payment', to: 'requested' }],
};

export function CaseFees({ c }: { c: Case }) {
  const { actions } = useStore();
  const inv = c.invoice;
  const pct = inv.shares.a.percent;
  const names = { a: firstName(c.parties.a.name), b: firstName(c.parties.b.name) };
  return (
    <div className="grid-2">
      <section className="card" aria-labelledby="fee-split">
        <h2 id="fee-split">Fee split</h2>
        <p>{inv.description} · <strong className="num">{money(inv.total)}</strong></p>
        <div className="btn-row">
          <button type="button" className="btn btn-ghost btn-small" aria-pressed={pct === 50} onClick={() => actions.setSplit(c.id, 50)}>50 / 50</button>
          <button type="button" className="btn btn-ghost btn-small" aria-pressed={pct === 60} onClick={() => actions.setSplit(c.id, 60)}>60 / 40</button>
          <button type="button" className="btn btn-ghost btn-small" aria-pressed={pct === 100} onClick={() => actions.setSplit(c.id, 100)}>{names.a} pays all</button>
        </div>
        <div className="field">
          <label htmlFor="split">{names.a}’s share: <span className="num" data-testid="split-label">{pct}%</span> · {names.b}’s share: <span className="num">{100 - pct}%</span></label>
          <input id="split" type="range" min={0} max={100} step={5} value={pct} onChange={(e) => actions.setSplit(c.id, Number(e.target.value))} />
        </div>
        <p className="muted small">The split is whatever the two people agreed with you. The demo takes no payment and sends no request.</p>
      </section>
      <section className="card" aria-labelledby="fee-shares">
        <h2 id="fee-shares">Each person’s share</h2>
        <ul className="shares" data-testid="shares">
          {(['a', 'b'] as PartyId[]).map((id) => {
            const st = inv.shares[id].status;
            return (
              <li key={id} data-party={id}>
                <div><strong>{c.parties[id].name}</strong><span className="num">{money(shareAmount(inv, id))}</span><Pill tone={SHARE_TONE[st]}>{SHARE_LABEL[st]}</Pill></div>
                <div className="btn-row">
                  {NEXT[st].map((n) => <button key={n.to} type="button" className="btn btn-ghost btn-small" onClick={() => actions.setShareStatus(c.id, id, n.to)}>{n.label}</button>)}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="muted small">Each person sees only their own share in their portal.</p>
      </section>
    </div>
  );
}
