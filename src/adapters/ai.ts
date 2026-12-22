import type { DraftWriter } from '../domain/agreement';

/**
 * Simulated drafting assistant. It arranges wording the mediator already
 * recorded into a document using local templates. It adds no terms, calls no
 * service and sees nothing that was said in a session. A production adapter
 * would implement the same DraftWriter signature.
 */
export const simulatedDraftWriter: DraftWriter = (issues, parties) => ({
  intro:
    `This draft sets out arrangements that ${parties.a.name} and ${parties.b.name} each confirmed in mediation. ` +
    'It is a working summary for them to check. It is not a court order and it is not legal advice.',
  clauses: issues.map((i) => {
    const text = i.wording.trim();
    return {
      issueId: i.id,
      heading: i.title,
      text: /[.!?]$/.test(text) ? text : `${text}.`,
      source: i.source ?? 'Recorded by the mediator',
    };
  }),
});

export const AI_LABEL = 'Simulated AI · For mediator review';
