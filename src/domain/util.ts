import type { Case, PartyId, TimelineEvent } from './types';
import { DEMO_NOW } from './time';

/** State is plain JSON, so a JSON round trip is a safe deep copy everywhere (web, RN). */
export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function nextId(prefix: string, list: { id: string }[]): string {
  let n = list.length + 1;
  while (list.some((x) => x.id === `${prefix}${n}`)) n += 1;
  return `${prefix}${n}`;
}

export function logEvent(c: Case, text: string): void {
  const event: TimelineEvent = { id: nextId('e', c.timeline), on: DEMO_NOW, text };
  c.timeline.push(event);
  c.updatedOn = DEMO_NOW;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

export function caseTitle(c: Case): string {
  return `${c.parties.a.name} & ${c.parties.b.name}`;
}

export function other(id: PartyId): PartyId {
  return id === 'a' ? 'b' : 'a';
}

export function money(amount: number): string {
  return `£${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
}
