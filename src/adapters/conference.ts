import type { PartyId, RoomState } from '../domain/types';

/**
 * Simulated conference adapter: room layout only. There is no camera,
 * microphone, stream, recording or transcript anywhere in this project.
 */
export interface ConferenceAdapter {
  readonly connected: false;
  readonly notice: string;
  /** Who a participant can currently see. */
  visibleTo(room: RoomState, viewer: 'mediator' | PartyId): ('mediator' | PartyId)[];
}

function placeOfMediator(room: RoomState): string {
  return room.mediator === 'joint' ? 'joint' : `separate-${room.mediator}`;
}
function placeOf(room: RoomState, id: PartyId): string {
  const p = room[id];
  return p === 'separate' ? `separate-${id}` : p === 'waiting' ? `waiting-${id}` : 'joint';
}

export const simulatedConference: ConferenceAdapter = {
  connected: false,
  notice: 'Simulation only. No audio or video is connected, and nothing is recorded or transcribed.',
  visibleTo(room, viewer) {
    if (!room.started || room.ended) return [];
    const where = (who: 'mediator' | PartyId) => (who === 'mediator' ? placeOfMediator(room) : placeOf(room, who));
    const mine = where(viewer);
    return (['mediator', 'a', 'b'] as const).filter((who) => who !== viewer && where(who) === mine);
  },
};
