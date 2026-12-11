// Imán de rejilla y encaje de bordes. Funciones puras, en cm.
import type { Item, Room, WallId } from '../model/types';
import { extent, itemFootprint, type Extent } from './geometry';

/** Distancia (cm) a la que un borde se pega a otro. */
export const EDGE_SNAP = 4;

/** Línea guía en planta: x = at (o z = at), de `from` a `to` en el otro eje. */
export interface Guide {
  axis: 'x' | 'z';
  at: number;
  from: number;
  to: number;
}

export const snapStep = (v: number, step: number) => Math.round(v / step) * step;

interface Best {
  delta: number;
  at: number;
  lo: number;
  hi: number;
}

/** El encaje más cercano de los bordes `edges` contra los objetivos, o null. */
function bestSnap(
  edges: number[],
  targets: { at: number; lo: number; hi: number }[],
  threshold: number,
): Best | null {
  let best: Best | null = null;
  for (const e of edges)
    for (const t of targets) {
      const delta = t.at - e;
      if (Math.abs(delta) <= threshold && (!best || Math.abs(delta) < Math.abs(best.delta)))
        best = { delta, at: t.at, lo: t.lo, hi: t.hi };
    }
  return best;
}

/**
 * Posición de un mueble de suelo que se arrastra a (x, z): primero intenta encajar sus bordes
 * con las paredes y con los bordes de `others`; si no hay nada cerca, usa la rejilla de `step`.
 */
export function snapFloor(
  item: Item,
  room: Room,
  others: Extent[],
  x: number,
  z: number,
  step: number,
  threshold = EDGE_SNAP,
): { x: number; z: number; guides: Guide[] } {
  const p = item.placement;
  if (p.mode !== 'floor') return { x, z, guides: [] };
  const at = (px: number, pz: number) =>
    extent(itemFootprint({ ...item, placement: { ...p, x: px, z: pz } }, room));
  const e = at(x, z);
  const xTargets = [
    { at: 0, lo: 0, hi: room.length },
    { at: room.width, lo: 0, hi: room.length },
    ...others.flatMap((o) => [
      { at: o.minX, lo: o.minZ, hi: o.maxZ },
      { at: o.maxX, lo: o.minZ, hi: o.maxZ },
    ]),
  ];
  const zTargets = [
    { at: 0, lo: 0, hi: room.width },
    { at: room.length, lo: 0, hi: room.width },
    ...others.flatMap((o) => [
      { at: o.minZ, lo: o.minX, hi: o.maxX },
      { at: o.maxZ, lo: o.minX, hi: o.maxX },
    ]),
  ];
  const bx = bestSnap([e.minX, e.maxX], xTargets, threshold);
  const bz = bestSnap([e.minZ, e.maxZ], zTargets, threshold);
  const nx = bx ? Math.round(x + bx.delta) : snapStep(x, step);
  const nz = bz ? Math.round(z + bz.delta) : snapStep(z, step);
  const f = at(nx, nz);
  const guides: Guide[] = [];
  if (bx)
    guides.push({
      axis: 'x',
      at: bx.at,
      from: Math.min(f.minZ, bx.lo),
      to: Math.max(f.maxZ, bx.hi),
    });
  if (bz)
    guides.push({
      axis: 'z',
      at: bz.at,
      from: Math.min(f.minX, bz.lo),
      to: Math.max(f.maxX, bz.hi),
    });
  return { x: nx, z: nz, guides };
}

/** Lo mismo a lo largo de una pared: encaja con las esquinas y con otros objetos de esa pared. */
export function snapWallAlong(
  item: Item,
  others: Item[],
  wallLen: number,
  along: number,
  step: number,
  threshold = EDGE_SNAP,
): number {
  if (item.placement.mode !== 'wall') return along;
  const wall: WallId = item.placement.wall;
  const targets = [0, wallLen];
  for (const o of others)
    if (o.id !== item.id && o.placement.mode === 'wall' && o.placement.wall === wall)
      targets.push(o.placement.along - o.w / 2, o.placement.along + o.w / 2);
  const b = bestSnap(
    [along - item.w / 2, along + item.w / 2],
    targets.map((t) => ({ at: t, lo: 0, hi: 0 })),
    threshold,
  );
  return b ? Math.round(along + b.delta) : snapStep(along, step);
}
