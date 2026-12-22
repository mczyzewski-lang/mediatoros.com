import type { Case, Invoice, PartyId, ShareStatus } from './types';
import { clone, firstName, logEvent } from './util';

export function shareAmount(invoice: Invoice, id: PartyId): number {
  // B takes the remainder so the two shares always add up to the total.
  const a = Math.round(invoice.total * invoice.shares.a.percent) / 100;
  return id === 'a' ? a : Math.round((invoice.total - a) * 100) / 100;
}

export function setSplit(c: Case, percentA: number): Case {
  const pct = Math.min(100, Math.max(0, Math.round(percentA)));
  if (pct === c.invoice.shares.a.percent) return c;
  const next = clone(c);
  next.invoice.shares.a.percent = pct;
  next.invoice.shares.b.percent = 100 - pct;
  logEvent(next, `Fee split set to ${pct}/${100 - pct}.`);
  return next;
}

export function setShareStatus(c: Case, id: PartyId, status: ShareStatus): Case {
  if (c.invoice.shares[id].status === status) return c;
  const next = clone(c);
  next.invoice.shares[id].status = status;
  const label: Record<ShareStatus, string> = { 'not-requested': 'reset to not requested', requested: 'marked as requested', paid: 'marked as paid' };
  logEvent(next, `${firstName(c.parties[id].name)}’s share of the fee ${label[status]} (demo, no payment taken).`);
  return next;
}
