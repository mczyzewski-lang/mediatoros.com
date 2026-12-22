import type { AppState } from '../domain/types';

const KEY = 'mediatoros-demo-v1';

// sessionStorage throws in sandboxed iframes and some private modes.
// Every access is guarded, and the app simply runs from memory when it fails.
function store(): Storage | null {
  try {
    const s = window.sessionStorage;
    s.getItem(KEY);
    return s;
  } catch {
    return null;
  }
}

export function loadState(schema: number): AppState | null {
  try {
    const raw = store()?.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppState;
    return parsed && parsed.schema === schema && Array.isArray(parsed.cases) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveState(state: AppState): void {
  try {
    store()?.setItem(KEY, JSON.stringify(state));
  } catch {
    /* memory only */
  }
}

export function clearState(): void {
  try {
    store()?.removeItem(KEY);
  } catch {
    /* memory only */
  }
}
