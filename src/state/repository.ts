import type { AppState, Case } from '../domain/types';
import { seedState } from '../data/seed';
import { clearState, loadState, saveState } from './storage';

/**
 * Simulated repository. The interface is what a real API client would
 * implement; this one keeps everything in memory with an optional
 * sessionStorage mirror.
 */
export interface CaseRepository {
  load(): AppState;
  save(state: AppState): void;
  reset(): AppState;
}

export const memoryRepository: CaseRepository = {
  load: () => loadState(seedState().schema) ?? seedState(),
  save: saveState,
  reset: () => {
    clearState();
    return seedState();
  },
};

export function findCase(state: AppState, id: string): Case | undefined {
  return state.cases.find((c) => c.id === id);
}
