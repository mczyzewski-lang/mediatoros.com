import type { AgreementClause, AgreementFlag, AgreementVersion, Case, Issue, Party, PartyId } from './types';
import { clone, firstName, logEvent, money } from './util';
import { DEMO_NOW } from './time';

/** Only wording the mediator recorded as confirmed by both people may reach a draft. */
export function isInDraft(i: Issue): boolean {
  return i.status === 'agreed' && i.confirmedByBoth && i.wording.trim().length > 0;
}

export function agreedCount(c: Case): number {
  return c.issues.filter((i) => i.status === 'agreed').length;
}

export function latestVersion(c: Case): AgreementVersion | undefined {
  return c.versions[c.versions.length - 1];
}

/** Short label shown beside a topic, e.g. "£650 vs £500". Never a suggested figure. */
export function issueLabel(i: Issue): string {
  if (i.status === 'agreed') return i.amount !== undefined ? `Agreed · ${money(i.amount)}` : 'Agreed';
  if (i.status === 'proposed') return i.amount !== undefined ? `Proposed · ${money(i.amount)}` : 'Proposed';
  const a = i.positions.a;
  const b = i.positions.b;
  if (a?.shared && b?.shared && a.amount !== undefined && b.amount !== undefined && a.amount !== b.amount) {
    return `${money(a.amount)} vs ${money(b.amount)}`;
  }
  return i.question ? 'Open question' : 'Open';
}

const HOLIDAY = /holiday|half[- ]term|christmas|easter/i;
const PRIORITY = /priorit|preceden|comes? first|takes? over|instead of|replac|overrid/i;

/** Rule-based checks. They point at gaps; they never propose terms. */
export function detectFlags(issues: Issue[]): AgreementFlag[] {
  const flags: AgreementFlag[] = [];
  const inDraft = issues.filter(isInDraft);
  const weekend = inDraft.find((i) => i.category === 'weekends');
  const holidayTopics = issues.filter((i) => i.category === 'holidays');
  const holidayMentioned = holidayTopics.length > 0 || inDraft.some((i) => HOLIDAY.test(i.wording));
  const priorityAgreed =
    inDraft.some((i) => i.category === 'holidays' && PRIORITY.test(i.wording)) ||
    (weekend !== undefined && HOLIDAY.test(weekend.wording) && PRIORITY.test(weekend.wording));
  if (weekend && holidayMentioned && !priorityAgreed) {
    flags.push({
      id: 'holiday-weekend',
      text:
        'Weekends and holidays can overlap. Nothing agreed so far says which arrangement applies when a holiday week falls on the other parent’s weekend.',
    });
  }
  for (const i of inDraft) {
    if (i.amount !== undefined && !i.wording.replace(/,/g, '').includes(String(i.amount))) {
      flags.push({ id: `amount-${i.id}`, text: `“${i.title}” records ${money(i.amount)}, but the wording does not mention that figure.` });
    }
  }
  return flags;
}

export interface IssuePatch {
  title?: string;
  status?: Issue['status'];
  wording?: string;
  amount?: number | undefined;
  confirmedByBoth?: boolean;
  source?: string;
}

export function validateIssuePatch(issue: Issue, patch: IssuePatch): string[] {
  const merged = { ...issue, ...patch };
  const errors: string[] = [];
  if (!merged.title.trim()) errors.push('Give the topic a title.');
  if (merged.status !== 'open' && !merged.wording.trim()) errors.push('Write the wording before changing the status.');
  if (merged.status === 'agreed' && !merged.confirmedByBoth) {
    errors.push('Tick the box to record that both people confirmed this wording.');
  }
  if (merged.amount !== undefined && (!Number.isFinite(merged.amount) || merged.amount <= 0)) {
    errors.push('Enter an amount greater than zero, or leave it empty.');
  }
  if (
    merged.status !== 'open' && merged.amount !== undefined && merged.amount > 0 &&
    !merged.wording.replace(/,/g, '').includes(String(merged.amount))
  ) {
    errors.push(`The wording should mention ${money(merged.amount)} so the figure and the text match.`);
  }
  return errors;
}

/** Withdraws the mediator's check and both confirmations when agreed content changes. */
function invalidate(c: Case, reason: string): void {
  const v = latestVersion(c);
  if (!v) return;
  if (v.status === 'reviewed' || v.status === 'shared') {
    const wasShared = v.status === 'shared';
    v.status = 'superseded';
    v.supersededReason = reason;
    for (const id of ['a', 'b'] as PartyId[]) {
      if (v.acceptances[id] === 'accepted') v.acceptances[id] = 'withdrawn';
    }
    logEvent(
      c,
      wasShared
        ? `Version ${v.version} withdrawn: ${reason} Mediator check and earlier confirmations no longer apply.`
        : `Version ${v.version} needs a new check: ${reason}`,
    );
  } else if (v.status === 'draft') {
    v.outdated = true;
  }
}

export function updateIssue(c: Case, issueId: string, patch: IssuePatch): Case {
  const next = clone(c);
  const issue = next.issues.find((i) => i.id === issueId);
  if (!issue) return c;
  const before = JSON.stringify([issue.title, issue.status, issue.wording.trim(), issue.amount ?? null, issue.confirmedByBoth]);
  Object.assign(issue, patch);
  if ('amount' in patch && patch.amount === undefined) delete issue.amount;
  if (issue.status !== 'agreed') issue.confirmedByBoth = false;
  if (issue.status === 'open' && !issue.wording.trim()) delete issue.amount;
  const after = JSON.stringify([issue.title, issue.status, issue.wording.trim(), issue.amount ?? null, issue.confirmedByBoth]);
  if (before === after) return c;
  const statusText = issue.status === 'agreed' ? 'recorded as agreed' : issue.status === 'proposed' ? 'recorded as a proposal' : 'set to open';
  logEvent(next, `“${issue.title}” ${statusText} by the mediator${issue.amount !== undefined ? ` (${money(issue.amount)})` : ''}.`);
  invalidate(next, `“${issue.title}” changed.`);
  return next;
}

export function addIssue(c: Case, title: string): Case {
  const next = clone(c);
  let n = next.issues.length + 1;
  while (next.issues.some((i) => i.id === `i${n}`)) n += 1;
  next.issues.push({
    id: `i${n}`, title: title.trim(), category: 'other', status: 'open',
    positions: { a: null, b: null }, wording: '', confirmedByBoth: false,
  });
  logEvent(next, `Topic “${title.trim()}” added.`);
  invalidate(next, `Topic “${title.trim()}” was added.`);
  return next;
}

export function updatePosition(c: Case, issueId: string, id: PartyId, text: string, amount: number | undefined, shared: boolean): Case {
  const next = clone(c);
  const issue = next.issues.find((i) => i.id === issueId);
  if (!issue) return c;
  issue.positions[id] = text.trim() ? { text: text.trim(), shared, ...(amount !== undefined ? { amount } : {}) } : null;
  next.updatedOn = DEMO_NOW;
  return next;
}

export interface DraftText {
  intro: string;
  clauses: AgreementClause[];
}
export type DraftWriter = (issues: Issue[], parties: Record<PartyId, Party>) => DraftText;

/** Builds a draft from confirmed arrangements only. Replaces an unchecked draft, otherwise adds a version. */
export function generateDraft(c: Case, write: DraftWriter): Case {
  const next = clone(c);
  const text = write(next.issues.filter(isInDraft), next.parties);
  const latest = latestVersion(next);
  const version: AgreementVersion = {
    version: latest ? (latest.status === 'draft' ? latest.version : latest.version + 1) : 1,
    createdOn: DEMO_NOW,
    intro: text.intro,
    clauses: text.clauses,
    missing: next.issues.filter((i) => !isInDraft(i)).map((i) => ({ issueId: i.id, title: i.title, status: i.status })),
    flags: detectFlags(next.issues),
    status: 'draft',
    outdated: false,
    acceptances: { a: 'pending', b: 'pending' },
  };
  if (latest && latest.status === 'draft') next.versions[next.versions.length - 1] = version;
  else next.versions.push(version);
  if (next.stage !== 'closed') next.stage = 'agreement';
  logEvent(next, `Draft version ${version.version} generated from ${version.clauses.length} confirmed arrangement${version.clauses.length === 1 ? '' : 's'} (simulated AI).`);
  return next;
}

export function markReviewed(c: Case): Case {
  const v = latestVersion(c);
  if (!v || v.status !== 'draft' || v.outdated || v.clauses.length === 0) return c;
  const next = clone(c);
  latestVersion(next)!.status = 'reviewed';
  logEvent(next, `Version ${v.version} checked by the mediator.`);
  return next;
}

export function shareVersion(c: Case): Case {
  const v = latestVersion(c);
  if (!v || v.status !== 'reviewed') return c;
  const next = clone(c);
  const nv = latestVersion(next)!;
  nv.status = 'shared';
  nv.sharedOn = DEMO_NOW;
  logEvent(next, `Version ${v.version} shared to both portals (demo only, nothing sent).`);
  return next;
}

export function acceptVersion(c: Case, id: PartyId): Case {
  const v = latestVersion(c);
  if (!v || v.status !== 'shared' || v.acceptances[id] === 'accepted') return c;
  const next = clone(c);
  latestVersion(next)!.acceptances[id] = 'accepted';
  logEvent(next, `${firstName(c.parties[id].name)} confirmed version ${v.version} in their portal.`);
  return next;
}
