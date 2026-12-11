// Busca propuestas de distribución sin bloquear la página.
import { proposeLayouts } from '../logic/proposals';
import type { Item, Opening, Room } from '../model/types';

interface Req {
  room: Room;
  openings: Opening[];
  placed: Item[];
  stored: Item[];
}

self.onmessage = (e: MessageEvent<Req>) => {
  const { room, openings, placed, stored } = e.data;
  try {
    self.postMessage({ ok: true, proposals: proposeLayouts(room, openings, placed, stored) });
  } catch (err) {
    self.postMessage({ ok: false, error: String(err) });
  }
};
