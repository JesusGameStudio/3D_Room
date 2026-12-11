import { CATALOG } from '../model/catalog';
import type { Item, Room, WallId } from '../model/types';
import { normRotation, toRoom, wallLength } from './geometry';
import { snapStep } from './snapping';

/** Cambio para girar 90° un mueble de suelo, o null si no se puede. */
export function rotateItem(item: Item, dir: 1 | -1 = 1): Partial<Item> | null {
  if (item.locked || item.placement.mode !== 'floor') return null;
  return {
    placement: { ...item.placement, rotation: normRotation(item.placement.rotation + dir * 90) },
  };
}

/** Aplica un cambio y recalcula lo que depende del tamaño (patas de la litera). */
export function applyPatch(item: Item, patch: Partial<Item>): Item {
  const next = { ...item, ...patch };
  const obstacles = CATALOG[next.catalogId]?.obstacles;
  if (obstacles && (next.w !== item.w || next.d !== item.d) && !('obstacles' in patch))
    next.obstacles = obstacles(next.w, next.d);
  return next;
}

export const MIN_SIZE = 5;

export type FloorHandle = '+x' | '-x' | '+z' | '-z';
export type WallHandle = 'aL' | 'aR' | 'yB' | 'yT';
export type Handle = FloorHandle | WallHandle;

/**
 * Estira un mueble de suelo con el tirador `handle` hasta el punto (px, pz) de la habitación.
 * El lado opuesto se queda quieto.
 */
export function resizeFloor(
  item: Item,
  handle: FloorHandle,
  px: number,
  pz: number,
  step: number,
): Partial<Item> {
  const p = item.placement;
  if (p.mode !== 'floor') return {};
  const a = (-p.rotation * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const dx = px - p.x;
  const dz = pz - p.z;
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const sign = handle[0] === '+' ? 1 : -1;
  if (handle[1] === 'x') {
    const n = Math.max(MIN_SIZE, snapStep(sign > 0 ? lx + item.w / 2 : item.w / 2 - lx, step));
    const m = (sign * (n - item.w)) / 2;
    const [x, z] = toRoom({ x: p.x, z: p.z, r: p.rotation }, m, 0);
    return { w: n, placement: { ...p, x, z } };
  }
  const n = Math.max(MIN_SIZE, snapStep(sign > 0 ? lz + item.d / 2 : item.d / 2 - lz, step));
  const m = (sign * (n - item.d)) / 2;
  const [x, z] = toRoom({ x: p.x, z: p.z, r: p.rotation }, 0, m);
  return { d: n, placement: { ...p, x, z } };
}

/** Estira un objeto de pared: a lo largo (aL, aR) o en altura (yB, yT). */
export function resizeWall(
  item: Item,
  handle: WallHandle,
  along: number,
  y: number | null,
  step: number,
): Partial<Item> {
  const p = item.placement;
  if (p.mode !== 'wall') return {};
  if (handle === 'aR') {
    const left = p.along - item.w / 2;
    const w = Math.max(MIN_SIZE, snapStep(along - left, step));
    return { w, placement: { ...p, along: left + w / 2 } };
  }
  if (handle === 'aL') {
    const right = p.along + item.w / 2;
    const w = Math.max(MIN_SIZE, snapStep(right - along, step));
    return { w, placement: { ...p, along: right - w / 2 } };
  }
  if (y == null) return {};
  if (handle === 'yT') return { h: Math.max(MIN_SIZE, snapStep(y - item.y, step)) };
  const top = item.y + item.h;
  const ny = Math.min(Math.max(0, snapStep(y, step)), top - MIN_SIZE);
  return { y: ny, h: top - ny };
}

/** La pared más cercana a un punto de la planta, y la posición a lo largo de ella. */
export function nearestWall(room: Room, x: number, z: number): { wall: WallId; along: number } {
  const d: [WallId, number][] = [
    ['N', z],
    ['S', room.length - z],
    ['W', x],
    ['E', room.width - x],
  ];
  d.sort((a, b) => a[1] - b[1]);
  const wall = d[0][0];
  return { wall, along: wall === 'N' || wall === 'S' ? x : z };
}

/** Mueve con las flechas: dx/dz en planta; en los de pared, dx es a lo largo y dz baja (−) o sube. */
export function nudge(item: Item, room: Room, dx: number, dz: number): Partial<Item> {
  const p = item.placement;
  if (p.mode === 'floor') return { placement: { ...p, x: p.x + dx, z: p.z + dz } };
  const len = wallLength(p.wall, room);
  return { y: item.y - dz, placement: { ...p, along: Math.min(len, Math.max(0, p.along + dx)) } };
}

/** Copia de un objeto del catálogo, un poco desplazada. Tus muebles reales no se duplican. */
export function duplicateOf(item: Item, newId: string): Item | null {
  if (item.owned) return null;
  const p = item.placement;
  return {
    ...item,
    id: newId,
    locked: false,
    placement:
      p.mode === 'floor' ? { ...p, x: p.x + 20, z: p.z + 20 } : { ...p, along: p.along + 20 },
  };
}
