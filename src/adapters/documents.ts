import type { Case, PartyId, PracticeBrand, Session } from '../domain/types';
import { simulatedCalendar } from './calendar';
import { firstName } from '../domain/util';

export interface InvitationPreview {
  to: string;
  channel: string;
  subject: string;
  lines: string[];
}

const CHANNEL: Record<string, string> = { email: 'Email', sms: 'Text message', phone: 'Phone call script', post: 'Letter' };

/** Each person gets their own invitation. It never names the other person's details or times. */
export function invitationFor(c: Case, id: PartyId, brand: PracticeBrand, session?: Session): InvitationPreview {
  const p = c.parties[id];
  const link = `https://${brand.domain || 'portal.example'}/c/${c.id}-${id}`;
  if (session) {
    const entry = simulatedCalendar.describe(c, session, id);
    return {
      to: p.name, channel: CHANNEL[p.safeChannel]!, subject: `Your mediation session with ${brand.name}`,
      lines: [
        `Dear ${firstName(p.name)},`,
        `Your joint mediation session is booked for ${entry.when} (${entry.zone}).`,
        `Your private link: ${link}`,
        'Taking part is voluntary. You can ask to pause or stop at any point.',
        brand.name,
      ],
    };
  }
  return {
    to: p.name, channel: CHANNEL[p.safeChannel]!, subject: `An invitation from ${brand.name}`,
    lines: [
      `Dear ${firstName(p.name)},`,
      `${brand.name} would like to invite you to family mediation. A mediator will explain how it works before you decide anything.`,
      `You can reply, or tell us when suits you, here: ${link}`,
      'Taking part is voluntary. Saying yes to a first conversation does not commit you to anything further.',
      brand.name,
    ],
  };
}

/** Printing goes through the browser, which can also save a PDF. */
export function printDocument(): boolean {
  try {
    window.print();
    return true;
  } catch {
    return false;
  }
}
