import { describe, expect, it } from 'vitest';
import { seedState } from '../src/data/seed';
import type { Case } from '../src/domain/types';
import { bookSession, cancelSession, commonSlots, mediatorBusy, toggleSlot, upcomingSession } from '../src/domain/availability';
import { canAttemptContact, invitesHalted, logAttempt, recordParticipation, recordSafety, setCaseStatus } from '../src/domain/contact';
import {
  acceptVersion, agreedCount, detectFlags, generateDraft, isInDraft, issueLabel, latestVersion, markReviewed, shareVersion,
  updateIssue, validateIssuePatch,
} from '../src/domain/agreement';
import { recommend, quote, PLANS } from '../src/domain/pricing';
import { setSplit, shareAmount, setShareStatus } from '../src/domain/billing';
import { buildPortalView } from '../src/domain/portal';
import { createCase, queryCases, validateNewCase, type NewCaseInput } from '../src/domain/cases';
import { normaliseBrand, textOn, DEFAULT_BRAND } from '../src/domain/brand';
import { decisionsFor } from '../src/domain/attention';
import { slotKey, formatTime } from '../src/domain/time';
import { simulatedDraftWriter } from '../src/adapters/ai';
import { simulatedConference } from '../src/adapters/conference';
import { invitationFor } from '../src/adapters/documents';

const state = () => seedState();
const c1042 = (): Case => state().cases.find((c) => c.id === '1042')!;
const MON14 = slotKey('2027-01-11', 14);
const TUE14 = slotKey('2027-01-12', 14);
const SUPPORT = { status: 'agreed' as const, amount: 575, wording: 'Jamie will pay Alex £575 a month.', confirmedByBoth: true };

describe('seed', () => {
  it('has at least six distinct cases, each with its own history', () => {
    const s = state();
    expect(s.cases.length).toBeGreaterThanOrEqual(6);
    expect(new Set(s.cases.map((c) => c.id)).size).toBe(s.cases.length);
    expect(new Set(s.cases.map((c) => c.timeline.map((e) => e.text).join('|'))).size).toBe(s.cases.length);
  });
  it('case 1042 starts with 4 of 6 agreed, one amount difference and one open question', () => {
    const c = c1042();
    expect(agreedCount(c)).toBe(4);
    expect(c.issues).toHaveLength(6);
    expect(issueLabel(c.issues.find((i) => i.id === 'i5')!)).toBe('£650 vs £500');
    expect(issueLabel(c.issues.find((i) => i.id === 'i6')!)).toBe('Open question');
  });
});

describe('availability', () => {
  it('computes the real three-way overlap', () => {
    const s = state();
    const c = c1042();
    expect(commonSlots(s.mediatorAvailability, c.parties.a.availability, c.parties.b.availability, mediatorBusy(s.cases, c.id))).toEqual([MON14, TUE14]);
  });
  it('excludes slots held by another case and slots in the past', () => {
    const all = [MON14, TUE14];
    expect(commonSlots(all, all, all, [MON14])).toEqual([TUE14]);
    expect(commonSlots(all, all, all, [], '2027-01-12T00:00:00.000Z')).toEqual([TUE14]);
  });
  it('returns nothing when one person has no matching time', () => {
    const s = state();
    const c = c1042();
    const a = toggleSlot(toggleSlot(c.parties.a.availability, MON14), TUE14);
    expect(commonSlots(s.mediatorAvailability, a, c.parties.b.availability)).toEqual([]);
  });
  it('books once and reschedules without creating a duplicate', () => {
    let c = bookSession(c1042(), MON14);
    expect(c.sessions.filter((x) => x.status === 'confirmed')).toHaveLength(1);
    c = bookSession(c, TUE14);
    expect(c.sessions).toHaveLength(1);
    expect(upcomingSession(c)!.start).toBe(TUE14);
    expect(bookSession(c, TUE14)).toBe(c);
    expect(upcomingSession(cancelSession(c))).toBeUndefined();
  });
  it('shows the same instant in each time zone', () => {
    expect(formatTime(MON14, 'Europe/London')).toBe('14:00');
    expect(formatTime(MON14, 'Europe/Madrid')).toBe('15:00');
    expect(formatTime(MON14, 'Asia/Dubai')).toBe('18:00');
  });
});

describe('contact and consent', () => {
  const c1045 = () => state().cases.find((c) => c.id === '1045')!;
  it('stops at the configured number of attempts', () => {
    let c = c1045();
    expect(c.parties.b.attempts).toHaveLength(2);
    c = logAttempt(logAttempt(c, 'b', 4), 'b', 4);
    expect(c.parties.b.attempts).toHaveLength(4);
    expect(canAttemptContact(c, 'b', 4).ok).toBe(false);
    expect(logAttempt(c, 'b', 4)).toBe(c);
    expect(canAttemptContact(c, 'b', 5).ok).toBe(true);
  });
  it('a refusal halts invitations for the whole case', () => {
    const c = recordParticipation(c1045(), 'b', 'declined');
    expect(invitesHalted(c).halted).toBe(true);
    expect(canAttemptContact(c, 'a', 4).ok).toBe(false);
    expect(canAttemptContact(c, 'b', 4).ok).toBe(false);
  });
  it('a safety concern halts invitations, and clearing it resumes them', () => {
    const flagged = recordSafety(c1045(), 'a', 'needs-assessment');
    expect(invitesHalted(flagged).halted).toBe(true);
    expect(canAttemptContact(flagged, 'b', 4).ok).toBe(false);
    expect(invitesHalted(recordSafety(flagged, 'a', 'clear')).halted).toBe(false);
  });
  it('pausing or stopping cancels the booking and halts invitations', () => {
    const c = setCaseStatus(bookSession(c1042(), MON14), 'paused', 'Asked for a pause.');
    expect(upcomingSession(c)).toBeUndefined();
    expect(invitesHalted(c).halted).toBe(true);
    expect(invitesHalted(setCaseStatus(c, 'active', '')).halted).toBe(false);
  });
});

describe('agreement', () => {
  it('requires explicit confirmation before a topic counts as agreed', () => {
    const issue = c1042().issues.find((i) => i.id === 'i5')!;
    expect(validateIssuePatch(issue, { ...SUPPORT, confirmedByBoth: false })).not.toHaveLength(0);
    expect(validateIssuePatch(issue, { ...SUPPORT, wording: 'Jamie will pay Alex monthly.' })).not.toHaveLength(0);
    expect(validateIssuePatch(issue, SUPPORT)).toEqual([]);
  });
  it('never puts open or proposed topics into the draft', () => {
    let c = updateIssue(c1042(), 'i5', { status: 'proposed', amount: 575, wording: 'Jamie will pay Alex £575 a month.' });
    c = generateDraft(c, simulatedDraftWriter);
    const v = latestVersion(c)!;
    expect(v.clauses.map((x) => x.issueId)).toEqual(['i1', 'i2', 'i3', 'i4']);
    expect(v.missing.map((m) => m.issueId)).toEqual(['i5', 'i6']);
    expect(v.clauses.every((x) => x.source.length > 0)).toBe(true);
    expect(JSON.stringify(v.clauses)).not.toContain('575');
  });
  it('does not work out a compromise figure', () => {
    const c = generateDraft(c1042(), simulatedDraftWriter);
    expect(JSON.stringify(c)).not.toContain('575');
    expect(c.issues.find((i) => i.id === 'i5')!.amount).toBeUndefined();
  });
  it('flags the holiday and weekend overlap until a priority rule is agreed', () => {
    const c = c1042();
    expect(detectFlags(c.issues).map((f) => f.id)).toContain('holiday-weekend');
    const resolved = updateIssue(c, 'i6', { status: 'agreed', confirmedByBoth: true, wording: 'Holiday weeks take priority over the weekend pattern.' });
    expect(detectFlags(resolved.issues).map((f) => f.id)).not.toContain('holiday-weekend');
    expect(detectFlags(c.issues.filter((i) => i.category !== 'weekends'))).toEqual([]);
  });
  it('needs a mediator check before sharing', () => {
    let c = generateDraft(updateIssue(c1042(), 'i5', SUPPORT), simulatedDraftWriter);
    expect(shareVersion(c)).toBe(c);
    expect(acceptVersion(c, 'a')).toBe(c);
    c = shareVersion(markReviewed(c));
    expect(latestVersion(c)!.status).toBe('shared');
  });
  it('withdraws the check and both confirmations when the amount changes', () => {
    let c = shareVersion(markReviewed(generateDraft(updateIssue(c1042(), 'i5', SUPPORT), simulatedDraftWriter)));
    c = acceptVersion(acceptVersion(c, 'a'), 'b');
    expect(latestVersion(c)!.acceptances).toEqual({ a: 'accepted', b: 'accepted' });
    c = updateIssue(c, 'i5', { ...SUPPORT, amount: 590, wording: 'Jamie will pay Alex £590 a month.' });
    const v1 = latestVersion(c)!;
    expect(v1.status).toBe('superseded');
    expect(v1.acceptances).toEqual({ a: 'withdrawn', b: 'withdrawn' });
    expect(buildPortalView(c, 'a', DEFAULT_BRAND).agreement.state).toBe('updating');
    c = generateDraft(c, simulatedDraftWriter);
    const v2 = latestVersion(c)!;
    expect(v2.version).toBe(2);
    expect(v2.status).toBe('draft');
    expect(v2.acceptances).toEqual({ a: 'pending', b: 'pending' });
    expect(v2.clauses.find((x) => x.issueId === 'i5')!.text).toContain('£590');
  });
  it('a no-op save does not withdraw anything', () => {
    const c = shareVersion(markReviewed(generateDraft(updateIssue(c1042(), 'i5', SUPPORT), simulatedDraftWriter)));
    expect(updateIssue(c, 'i5', SUPPORT)).toBe(c);
  });
  it('regenerating an unchecked draft keeps the version number', () => {
    let c = generateDraft(c1042(), simulatedDraftWriter);
    c = updateIssue(c, 'i5', SUPPORT);
    expect(latestVersion(c)!.outdated).toBe(true);
    expect(markReviewed(c)).toBe(c);
    c = generateDraft(c, simulatedDraftWriter);
    expect(c.versions).toHaveLength(1);
    expect(c.issues.filter(isInDraft)).toHaveLength(5);
  });
});

describe('portal view model', () => {
  const shared = () => shareVersion(markReviewed(generateDraft(updateIssue(bookSession(c1042(), MON14), 'i5', SUPPORT), simulatedDraftWriter)));
  it('never carries the other person’s private data', () => {
    const c = shared();
    for (const [me, them] of [['a', 'b'], ['b', 'a']] as const) {
      const json = JSON.stringify(buildPortalView(c, me, DEFAULT_BRAND));
      const o = c.parties[them];
      for (const secret of [o.email, o.phone, o.safeChannelNote, ...o.availability]) expect(json).not.toContain(secret);
      for (const i of c.issues) {
        const p = i.positions[them];
        if (p) expect(json).not.toContain(p.text);
      }
      expect(json).not.toContain('Source');
      expect(json).not.toContain(String(shareAmount(c.invoice, them) + 1));
    }
  });
  it('shows a person their own answers, including private ones, and their own time zone', () => {
    const v = buildPortalView(shared(), 'b', DEFAULT_BRAND);
    expect(v.ownAnswers.some((a) => !a.shared)).toBe(true);
    expect(v.session!.when).toContain('15:00');
    expect(v.session!.zone).toBe('Madrid');
  });
  it('invitations are separate and use each person’s own time', () => {
    const c = shared();
    const a = invitationFor(c, 'a', DEFAULT_BRAND, upcomingSession(c)).lines.join(' ');
    const b = invitationFor(c, 'b', DEFAULT_BRAND, upcomingSession(c)).lines.join(' ');
    expect(a).toContain('14:00');
    expect(b).toContain('15:00');
    expect(a).not.toContain('Jamie');
    expect(b).not.toContain('Alex');
  });
});

describe('pricing', () => {
  it('prices plans with overage', () => {
    expect(quote(PLANS[0]!, 3, 1).total).toBe(39 + 2 * 25);
    expect(quote(PLANS[1]!, 8, 1).total).toBe(99 + 3 * 19);
    expect(quote(PLANS[2]!, 25, 5).total).toBe(299 + 5 * 15);
  });
  it('recommends the cheapest plan that covers the team', () => {
    expect(recommend(1, 1).best!.plan.id).toBe('solo');
    expect(recommend(4, 1).best!.plan.id).toBe('professional');
    expect(recommend(8, 1).best!.plan.id).toBe('professional');
    expect(recommend(20, 1).best!.plan.id).toBe('practice');
    expect(recommend(2, 3).best!.plan.id).toBe('practice');
    expect(recommend(2, 6).best).toBeUndefined();
  });
});

describe('billing', () => {
  it('splits the fee so shares always add up', () => {
    let c = setSplit(c1042(), 33);
    expect(shareAmount(c.invoice, 'a') + shareAmount(c.invoice, 'b')).toBe(480);
    c = setSplit(c, 130);
    expect(c.invoice.shares).toMatchObject({ a: { percent: 100 }, b: { percent: 0 } });
  });
  it('tracks each share separately', () => {
    const c = setShareStatus(c1042(), 'a', 'paid');
    expect(c.invoice.shares.a.status).toBe('paid');
    expect(c.invoice.shares.b.status).toBe('not-requested');
  });
});

describe('cases', () => {
  const input: NewCaseInput = {
    kind: 'Finances',
    a: { name: 'Nadia Farouk', email: 'nadia@example.com', phone: '', safeChannel: 'email', timezone: 'Europe/London' },
    b: { name: 'Owen Price', email: 'owen@example.com', phone: '', safeChannel: 'email', timezone: 'Europe/Dublin' },
  };
  it('accepts two separate people', () => expect(validateNewCase(input)).toEqual({}));
  it('rejects the same person or shared contact details', () => {
    expect(validateNewCase({ ...input, b: { ...input.b, name: 'nadia farouk' } })['b.name']).toBeTruthy();
    expect(validateNewCase({ ...input, b: { ...input.b, email: 'NADIA@example.com' } })['b.email']).toBeTruthy();
    expect(validateNewCase({ ...input, a: { ...input.a, name: 'Nadia', email: 'nope' } })).toMatchObject({ 'a.name': expect.any(String), 'a.email': expect.any(String) });
    expect(validateNewCase({ ...input, a: { ...input.a, safeChannel: 'sms' } })['a.phone']).toBeTruthy();
  });
  it('creates a case that starts with consent pending and no invitations', () => {
    const c = createCase('1048', input);
    expect(c.parties.a.consent.participation).toBe('pending');
    expect(c.parties.b.attempts).toEqual([]);
    expect(c.parties.b.initials).toBe('OP');
  });
  it('searches, filters and sorts', () => {
    const s = state();
    const q = { search: '', status: 'all', stage: 'all', sort: 'number' } as const;
    expect(queryCases(s.cases, { ...q, search: 'jamie' }).map((c) => c.id)).toEqual(['1042']);
    expect(queryCases(s.cases, { ...q, search: '#1038' }).map((c) => c.id)).toEqual(['1038']);
    expect(queryCases(s.cases, { ...q, status: 'paused' }).map((c) => c.id)).toEqual(['1036']);
    expect(queryCases(s.cases, { ...q, search: 'zzz' })).toEqual([]);
    expect(queryCases(s.cases, q)[0]!.id).toBe('1047');
    expect(queryCases(s.cases, { ...q, sort: 'session' })[0]!.id).toBe('1038');
  });
});

describe('brand, room and decisions', () => {
  it('keeps brand input safe and text readable', () => {
    const b = normaliseBrand({ initials: 'a!b c d', colour: 'red', domain: 'https://My Portal.example/x' }, DEFAULT_BRAND);
    expect(b.initials).toBe('ABC');
    expect(b.colour).toBe(DEFAULT_BRAND.colour);
    expect(b.domain).toBe('myportal.examplex');
    expect(textOn('#FFE98A')).toBe('#153E35');
    expect(textOn('#2F5D8A')).toBe('#FFFFFF');
  });
  it('separate rooms hide people from each other', () => {
    const room = { started: true, ended: false, mediator: 'a' as const, a: 'separate' as const, b: 'joint' as const };
    expect(simulatedConference.visibleTo(room, 'mediator')).toEqual(['a']);
    expect(simulatedConference.visibleTo(room, 'b')).toEqual([]);
    expect(simulatedConference.visibleTo({ ...room, mediator: 'joint', a: 'joint' }, 'b')).toEqual(['mediator', 'a']);
    expect(simulatedConference.visibleTo({ ...room, mediator: 'joint', a: 'waiting', b: 'waiting' }, 'a')).toEqual([]);
    expect(simulatedConference.connected).toBe(false);
  });
  it('lists decisions only the mediator can make', () => {
    const s = state();
    const all = s.cases.flatMap((c) => decisionsFor(c, s.cases, s.mediatorAvailability, s.maxContactAttempts));
    expect(all.map((d) => d.caseId)).toEqual(['1047', '1036']);
    const c = c1042();
    c.parties.a.availability = [slotKey('2027-01-15', 16)];
    expect(decisionsFor(c, s.cases, s.mediatorAvailability, 4)[0]!.text).toContain('No shared time');
  });
});
