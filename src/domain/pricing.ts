export interface Plan {
  id: 'solo' | 'professional' | 'practice';
  name: string;
  monthly: number;
  includedCases: number;
  overage: number;
  mediators: number;
}

/** Concept pricing in euros per month. Nothing here is sold in the demo. */
export const PLANS: readonly Plan[] = [
  { id: 'solo', name: 'Solo', monthly: 39, includedCases: 1, overage: 25, mediators: 1 },
  { id: 'professional', name: 'Professional', monthly: 99, includedCases: 5, overage: 19, mediators: 1 },
  { id: 'practice', name: 'Practice', monthly: 299, includedCases: 20, overage: 15, mediators: 5 },
];

export interface Quote {
  plan: Plan;
  eligible: boolean;
  extraCases: number;
  total: number;
}

export function quote(plan: Plan, newCases: number, mediators: number): Quote {
  const cases = Math.max(0, Math.floor(newCases));
  const extraCases = Math.max(0, cases - plan.includedCases);
  return { plan, eligible: mediators <= plan.mediators, extraCases, total: plan.monthly + extraCases * plan.overage };
}

export interface Recommendation {
  quotes: Quote[];
  /** Cheapest plan that covers the team; undefined when the team is larger than any plan. */
  best?: Quote;
}

export function recommend(newCases: number, mediators: number): Recommendation {
  const quotes = PLANS.map((p) => quote(p, newCases, Math.max(1, Math.floor(mediators))));
  const eligible = quotes.filter((q) => q.eligible);
  // On a tie the larger plan wins: same cost, more headroom.
  const best = eligible.reduce<Quote | undefined>((acc, q) => (!acc || q.total <= acc.total ? q : acc), undefined);
  return { quotes, best };
}
