// Mover sin atravesar: al arrastrar, el mueble avanza a pasitos y se para (o resbala) al tocar
// la pared, una estructura u otro mueble. Funciones puras, en cm.
import type { Item, Opening, Room, WallId } from '../model/types';
import { bodiesOf, clampItem, clash, itemBody, type Body } from './collisions';
import { wallLength } from './geometry';

/** Paso máximo de cada tramo del camino (cm). */
const STEP = 4;

/** Lo sólido con lo que puede chocar `item`: estructuras y los demás muebles (no aberturas). */
export function solidsFor(item: Item, room: Room, others: Item[]): Body[] {
  return bodiesOf(
    room,
    [] as Opening[],
    others.filter((o) => o.id !== item.id),
  ).filter((b) => !b.noCollide);
}

/** Cuánto se mete `item` en lo sólido (suma de profundidades, cm). */
export function penetration(item: Item, room: Room, solids: Body[]): number {
  const a = itemBody(item, room);
  if (a.noCollide) return 0;
  let sum = 0;
  for (const b of solids) sum += clash(a, b)?.depth ?? 0;
  return sum;
}

const at = (item: Item, x: number, z: number): Item =>
  item.placement.mode === 'floor'
    ? { ...item, placement: { ...item.placement, x: Math.round(x), z: Math.round(z) } }
    : item;

/**
 * Lleva un mueble de suelo hacia (tx, tz) sin atravesar nada. Si ya estaba metido en algo,
 * se le deja salir pero no meterse más. Devuelve la posición a la que llega.
 */
export function moveFloor(
  item: Item,
  room: Room,
  solids: Body[],
  tx: number,
  tz: number,
): { x: number; z: number } {
  const p = item.placement;
  if (p.mode !== 'floor') return { x: 0, z: 0 };
  let cur = clampItem(item, room);
  const target = clampItem(at(item, tx, tz), room).placement as { x: number; z: number };
  let pen = penetration(cur, room, solids);
  const ok = (cand: Item) => {
    const q = penetration(cand, room, solids);
    if (q <= pen + 0.01) {
      pen = Math.min(pen, q);
      return true;
    }
    return false;
  };
  // cada paso sale de donde está el mueble (nunca salta al otro lado de algo)
  for (let k = 0; k < 400; k++) {
    const c = cur.placement as { x: number; z: number };
    const dx = target.x - c.x;
    const dz = target.z - c.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.5) break;
    const f = Math.min(1, STEP / d);
    const sx = Math.round(dx * f) || Math.sign(dx);
    const sz = Math.round(dz * f) || Math.sign(dz);
    const tries = [
      at(cur, c.x + sx, c.z + sz),
      ...(sx ? [at(cur, c.x + sx, c.z)] : []),
      ...(sz ? [at(cur, c.x, c.z + sz)] : []),
    ].map((t) => clampItem(t, room));
    const next = tries.find(
      (t) =>
        ((t.placement as { x: number }).x !== c.x || (t.placement as { z: number }).z !== c.z) &&
        ok(t),
    );
    if (!next) break;
    cur = next;
  }
  const end = cur.placement as { x: number; z: number };
  return { x: end.x, z: end.z };
}

/** Igual para algo colgado en la pared: a lo largo de la pared y en altura. */
export function moveWall(
  item: Item,
  room: Room,
  solids: Body[],
  wall: WallId,
  along: number,
  y: number,
): { wall: WallId; along: number; y: number } {
  const p = item.placement;
  if (p.mode !== 'wall') return { wall, along, y };
  const make = (w: WallId, a: number, yy: number): Item =>
    clampItem(
      { ...item, y: Math.round(yy), placement: { mode: 'wall', wall: w, along: Math.round(a) } },
      room,
    );
  // al cambiar de pared se prueba directamente el sitio nuevo
  if (wall !== p.wall) {
    const cand = make(wall, along, y);
    const okNew = penetration(cand, room, solids) <= penetration(item, room, solids) + 0.01;
    const res = okNew ? cand : item;
    const rp = res.placement as { wall: WallId; along: number };
    return { wall: rp.wall, along: rp.along, y: res.y };
  }
  let cur = clampItem(item, room);
  let pen = penetration(cur, room, solids);
  const len = wallLength(wall, room);
  const ta = Math.min(Math.max(along, 0), len);
  for (let k = 0; k < 400; k++) {
    const ca = (cur.placement as { along: number }).along;
    const da = ta - ca;
    const dy = y - cur.y;
    const d = Math.hypot(da, dy);
    if (d < 0.5) break;
    const f = Math.min(1, STEP / d);
    const sa = Math.round(da * f) || Math.sign(da);
    const sy = Math.round(dy * f) || Math.sign(dy);
    const tries = [
      make(wall, ca + sa, cur.y + sy),
      ...(sa ? [make(wall, ca + sa, cur.y)] : []),
      ...(sy ? [make(wall, ca, cur.y + sy)] : []),
    ];
    let next: Item | null = null;
    for (const t of tries) {
      const moved = (t.placement as { along: number }).along !== ca || t.y !== cur.y;
      if (!moved) continue;
      const q = penetration(t, room, solids);
      if (q <= pen + 0.01) {
        pen = Math.min(pen, q);
        next = t;
        break;
      }
    }
    if (!next) break;
    cur = next;
  }
  return { wall, along: (cur.placement as { along: number }).along, y: cur.y };
}
