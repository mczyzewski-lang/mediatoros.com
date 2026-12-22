import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppState, Case, CaseStatus, Consent, PartyId, PracticeBrand, RoomState, ShareStatus } from '../domain/types';
import { memoryRepository } from './repository';
import { bookSession, cancelSession, toggleSlot } from '../domain/availability';
import { logAttempt, recordParticipation, recordSafety, setCaseStatus } from '../domain/contact';
import {
  acceptVersion, addIssue, generateDraft, markReviewed, shareVersion, updateIssue, updatePosition, type IssuePatch,
} from '../domain/agreement';
import { setShareStatus, setSplit } from '../domain/billing';
import { normaliseBrand } from '../domain/brand';
import { createCase, type NewCaseInput } from '../domain/cases';
import { clone, logEvent } from '../domain/util';
import { DEMO_NOW } from '../domain/time';
import { simulatedDraftWriter } from '../adapters/ai';

export interface Actions {
  reset(): void;
  setBrand(patch: Partial<PracticeBrand>): void;
  setMaxAttempts(n: number): void;
  toggleMediatorSlot(key: string): void;
  togglePartySlot(caseId: string, id: PartyId, key: string): void;
  bookSession(caseId: string, start: string): void;
  cancelSession(caseId: string): void;
  logAttempt(caseId: string, id: PartyId): void;
  recordParticipation(caseId: string, id: PartyId, value: Consent['participation']): void;
  recordSafety(caseId: string, id: PartyId, value: Consent['safety']): void;
  setCaseStatus(caseId: string, status: CaseStatus, reason: string): void;
  toggleTask(caseId: string, taskId: string): void;
  updateIssue(caseId: string, issueId: string, patch: IssuePatch): void;
  addIssue(caseId: string, title: string): void;
  updatePosition(caseId: string, issueId: string, id: PartyId, text: string, amount: number | undefined, shared: boolean): void;
  setRoom(caseId: string, patch: Partial<RoomState>, note?: string): void;
  generateDraft(caseId: string): void;
  markReviewed(caseId: string): void;
  shareVersion(caseId: string): void;
  acceptVersion(caseId: string, id: PartyId): void;
  setSplit(caseId: string, percentA: number): void;
  setShareStatus(caseId: string, id: PartyId, status: ShareStatus): void;
  addCase(input: NewCaseInput): string;
}

interface Store {
  state: AppState;
  actions: Actions;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => memoryRepository.load());
  const ref = useRef(state);
  ref.current = state;

  useEffect(() => {
    memoryRepository.save(state);
  }, [state]);

  const actions = useMemo<Actions>(() => {
    const onCase = (caseId: string, fn: (c: Case, s: AppState) => Case) =>
      setState((s) => ({ ...s, cases: s.cases.map((c) => (c.id === caseId ? fn(c, s) : c)) }));
    return {
      reset: () => setState(memoryRepository.reset()),
      setBrand: (patch) => setState((s) => ({ ...s, brand: normaliseBrand(patch, s.brand) })),
      setMaxAttempts: (n) => setState((s) => ({ ...s, maxContactAttempts: Math.min(6, Math.max(1, Math.round(n))) })),
      toggleMediatorSlot: (key) => setState((s) => ({ ...s, mediatorAvailability: toggleSlot(s.mediatorAvailability, key) })),
      togglePartySlot: (caseId, id, key) =>
        onCase(caseId, (c) => {
          const next = clone(c);
          next.parties[id].availability = toggleSlot(next.parties[id].availability, key);
          next.updatedOn = DEMO_NOW;
          return next;
        }),
      bookSession: (caseId, start) => onCase(caseId, (c) => bookSession(c, start)),
      cancelSession: (caseId) => onCase(caseId, cancelSession),
      logAttempt: (caseId, id) => onCase(caseId, (c, s) => logAttempt(c, id, s.maxContactAttempts)),
      recordParticipation: (caseId, id, value) => onCase(caseId, (c) => recordParticipation(c, id, value)),
      recordSafety: (caseId, id, value) => onCase(caseId, (c) => recordSafety(c, id, value)),
      setCaseStatus: (caseId, status, reason) => onCase(caseId, (c) => setCaseStatus(c, status, reason)),
      toggleTask: (caseId, taskId) =>
        onCase(caseId, (c) => {
          const next = clone(c);
          const t = next.tasks.find((x) => x.id === taskId);
          if (t) t.done = !t.done;
          return next;
        }),
      updateIssue: (caseId, issueId, patch) => onCase(caseId, (c) => updateIssue(c, issueId, patch)),
      addIssue: (caseId, title) => onCase(caseId, (c) => addIssue(c, title)),
      updatePosition: (caseId, issueId, id, text, amount, shared) =>
        onCase(caseId, (c) => updatePosition(c, issueId, id, text, amount, shared)),
      setRoom: (caseId, patch, note) =>
        onCase(caseId, (c) => {
          const next = clone(c);
          next.room = { ...next.room, ...patch };
          if (patch.ended) {
            for (const s of next.sessions) if (s.status === 'confirmed') s.status = 'completed';
          }
          if (note) logEvent(next, note);
          return next;
        }),
      generateDraft: (caseId) => onCase(caseId, (c) => generateDraft(c, simulatedDraftWriter)),
      markReviewed: (caseId) => onCase(caseId, markReviewed),
      shareVersion: (caseId) => onCase(caseId, shareVersion),
      acceptVersion: (caseId, id) => onCase(caseId, (c) => acceptVersion(c, id)),
      setSplit: (caseId, percentA) => onCase(caseId, (c) => setSplit(c, percentA)),
      setShareStatus: (caseId, id, status) => onCase(caseId, (c) => setShareStatus(c, id, status)),
      addCase: (input) => {
        const id = String(ref.current.nextCaseNumber);
        setState((s) => (s.cases.some((c) => c.id === id) ? s : { ...s, cases: [createCase(id, input), ...s.cases], nextCaseNumber: s.nextCaseNumber + 1 }));
        return id;
      },
    };
  }, []);

  const value = useMemo(() => ({ state, actions }), [state, actions]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}
