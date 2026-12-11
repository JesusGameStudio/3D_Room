// Trozos de pared alrededor de puertas y ventanas. Funciones puras, en cm.
import type { Opening, Room, Structure, WallId } from '../model/types';
import { wallLength } from './geometry';

/** Rectángulo en el plano de una pared: a lo largo (a) y en altura (y). */
export interface WallRect {
  a0: number;
  a1: number;
  y0: number;
  y1: number;
}

/** Divide una pared de `len` × `height` en rectángulos que dejan libres los huecos. */
export function wallPieces(len: number, height: number, holes: WallRect[]): WallRect[] {
  const hs = holes
    .map((h) => ({
      a0: Math.max(0, h.a0),
      a1: Math.min(len, h.a1),
      y0: Math.max(0, h.y0),
      y1: Math.min(height, h.y1),
    }))
    .filter((h) => h.a1 > h.a0 && h.y1 > h.y0)
    .sort((a, b) => a.a0 - b.a0);
  const out: WallRect[] = [];
  let cursor = 0;
  for (const h of hs) {
    if (h.a0 > cursor) out.push({ a0: cursor, a1: h.a0, y0: 0, y1: height });
    const a0 = Math.max(h.a0, cursor);
    if (h.a1 <= a0) continue;
    if (h.y0 > 0) out.push({ a0, a1: h.a1, y0: 0, y1: h.y0 });
    if (h.y1 < height) out.push({ a0, a1: h.a1, y0: h.y1, y1: height });
    cursor = h.a1;
  }
  if (cursor < len) out.push({ a0: cursor, a1: len, y0: 0, y1: height });
  return out;
}

/** Recorta los rectángulos a la franja de alturas [y0, y1]. */
export function clipY(rects: WallRect[], y0: number, y1: number): WallRect[] {
  return rects
    .map((r) => ({ ...r, y0: Math.max(r.y0, y0), y1: Math.min(r.y1, y1) }))
    .filter((r) => r.y1 - r.y0 > 0.01);
}

export const openingHole = (o: Opening): WallRect => ({
  a0: o.along - o.width / 2,
  a1: o.along + o.width / 2,
  y0: o.sill,
  y1: o.sill + o.height,
});

/** Los trozos de cada pared de la habitación, con sus huecos. */
export function roomWallPieces(room: Room, openings: Opening[]): Record<WallId, WallRect[]> {
  const out = {} as Record<WallId, WallRect[]>;
  for (const w of ['N', 'S', 'W', 'E'] as WallId[])
    out[w] = wallPieces(
      wallLength(w, room),
      room.height,
      openings.filter((o) => o.wall === w).map(openingHole),
    );
  return out;
}

/** Viga pegada a una pared y casi tan larga como ella (como la de la pared de la cama). */
export function beamAlong(room: Room, wall: WallId): Structure | undefined {
  return room.structures.find((s) => {
    if (s.kind !== 'beam') return false;
    const along = wall === 'N' || wall === 'S' ? s.w : s.d;
    if (along < wallLength(wall, room) * 0.8) return false;
    switch (wall) {
      case 'N':
        return s.z - s.d / 2 < 1;
      case 'S':
        return s.z + s.d / 2 > room.length - 1;
      case 'W':
        return s.x - s.w / 2 < 1;
      case 'E':
        return s.x + s.w / 2 > room.width - 1;
    }
  });
}
