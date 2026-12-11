// Choques entre muebles, aberturas y estructuras. Funciones puras, en cm.
import { CATALOG } from '../model/catalog';
import type { Item, Opening, Room } from '../model/types';
import {
  extent,
  itemFootprint,
  itemPose,
  openingFootprint,
  openingPose,
  rectPoly,
  structureFootprint,
  wallLength,
  toRoom,
  type Poly,
  type Pt,
} from './geometry';

/** Margen (cm): lo que se toca o se solapa menos de esto no cuenta como choque. */
export const TOLERANCE = 0.5;
/** Cuánto baja el estor si no se ha tocado (como en las fotos). */
export const BLIND_DEFAULT = 0.45;
/** Fondo del estor y su cajón, desde la pared (cm). */
const BLIND_DEPTH = 8;
/**
 * Lo que una silla puede meterse bajo un escritorio de frente: desde su borde delantero hasta
 * el respaldo (el respaldo está al 12 % del fondo por detrás y mide 3 cm de medio grosor).
 */
export const chairTuck = (d: number) => Math.max(0, Math.round(d * 0.88 - 3));

export interface Body {
  id: string;
  name: string;
  kind: 'item' | 'opening' | 'structure';
  poly: Poly;
  y: number;
  h: number;
  noCollide?: boolean;
  /** Tipo de catálogo (solo muebles). */
  catalogId?: string;
  /** Sillas: centro y hacia dónde mira (vector unitario), para meterla bajo la mesa. */
  center?: Pt;
  front?: Pt;
  depth?: number;
  clearanceBelow?: number;
  /** Patas y escalera, ya en coordenadas de la habitación. */
  obstacles?: Poly[];
}

/**
 * Solapamiento de dos polígonos convexos con el teorema del eje separador (SAT).
 * Devuelve cuántos cm se meten uno en otro (0 si no se tocan, o si es menos que `tol`).
 */
export function overlap(A: Poly, B: Poly, tol = TOLERANCE): number {
  let min = Infinity;
  for (const P of [A, B])
    for (let k = 0; k < P.length; k++) {
      const Q = P[(k + 1) % P.length];
      const nx = Q[1] - P[k][1];
      const nz = P[k][0] - Q[0];
      const len = Math.hypot(nx, nz);
      if (len < 1e-9) continue;
      const proj = (S: Poly) => S.map((v) => (v[0] * nx + v[1] * nz) / len);
      const a = proj(A);
      const b = proj(B);
      const o = Math.min(Math.max(...a) - Math.min(...b), Math.max(...b) - Math.min(...a));
      if (o <= tol) return 0;
      min = Math.min(min, o);
    }
  return min === Infinity ? 0 : min;
}

export const polysOverlap = (A: Poly, B: Poly, tol = TOLERANCE) => overlap(A, B, tol) > 0;

export function itemBody(item: Item, room: Room): Body {
  const pose = itemPose(item, room);
  return {
    id: item.id,
    name: item.name,
    kind: 'item',
    poly: itemFootprint(item, room),
    y: item.y,
    h: item.h,
    noCollide: CATALOG[item.catalogId]?.noCollide,
    catalogId: item.catalogId,
    ...(item.catalogId === 'silla'
      ? (() => {
          const c = toRoom(pose, 0, 0);
          const f = toRoom(pose, 0, 1);
          return { center: c, front: [f[0] - c[0], f[1] - c[1]] as Pt, depth: item.d };
        })()
      : {}),
    clearanceBelow: item.clearanceBelow,
    obstacles: item.obstacles?.map((r) => rectPoly(pose, r.x, r.z, r.w / 2, r.d / 2)),
  };
}

export const openingBody = (o: Opening, room: Room): Body => ({
  id: o.id,
  name: o.name,
  kind: 'opening',
  poly: openingFootprint(o, room),
  y: o.sill,
  h: o.height,
});

/** El estor de una ventana: cajón arriba y tela hasta donde esté bajada. */
export function blindBody(o: Opening, room: Room): Body {
  const drop = o.height * (o.blind ?? BLIND_DEFAULT);
  const top = o.sill + o.height + 8;
  const y = o.sill + o.height - drop;
  return {
    id: `${o.id}:estor`,
    name: 'Estor',
    kind: 'opening',
    poly: rectPoly(openingPose(o, room), 0, BLIND_DEPTH / 2, o.width / 2 + 3, BLIND_DEPTH / 2),
    y,
    h: top - y,
  };
}

export function bodiesOf(room: Room, openings: Opening[], items: Item[]): Body[] {
  return [
    ...room.structures.map((s): Body => ({
      id: s.id,
      name: s.name,
      kind: 'structure',
      poly: structureFootprint(s),
      y: s.y,
      h: s.h,
    })),
    ...openings.map((o) => openingBody(o, room)),
    ...openings.filter((o) => o.kind === 'window').map((o) => blindBody(o, room)),
    ...items.map((i) => itemBody(i, room)),
  ];
}

/** `q` cabe en altura en el hueco libre de debajo de `p`. */
export const fitsUnder = (p: Body, q: Body): boolean =>
  !!p.clearanceBelow && q.y >= p.y && q.y + q.h <= p.y + p.clearanceBelow;

const heightsOverlap = (a: Body, b: Body) => !(a.y + a.h <= b.y || b.y + b.h <= a.y);

export interface Clash {
  other: string;
  otherName: string;
  /** Cuántos cm se meten (en planta). */
  depth: number;
  /** El choque es con las patas o la escalera de algo bajo lo que cabe. */
  underneath: boolean;
}

/** Devuelve el choque de `a` con `b`, o null. */
export function clash(a: Body, b: Body): Clash | null {
  if (a.kind !== 'item' && b.kind !== 'item' && a.kind === b.kind) return null; // pilar-viga, puerta-ventana
  if (a.noCollide || b.noCollide) return null;
  for (const [p, q] of [
    [a, b],
    [b, a],
  ] as const) {
    if (fitsUnder(p, q)) {
      let depth = 0;
      for (const r of p.obstacles ?? []) depth = Math.max(depth, overlap(r, q.poly));
      return depth > 0 ? { other: b.id, otherName: b.name, depth, underneath: true } : null;
    }
  }
  if (!heightsOverlap(a, b)) return null;
  const depth = overlap(a.poly, b.poly);
  // una silla mirando a la mesa se mete debajo hasta que choca el respaldo
  const pair = [a.catalogId, b.catalogId].sort().join('+');
  if (pair === 'escritorio+silla') {
    const chair = a.catalogId === 'silla' ? a : b;
    const desk = chair === a ? b : a;
    const e = extent(desk.poly);
    const to: Pt = [
      (e.minX + e.maxX) / 2 - chair.center![0],
      (e.minZ + e.maxZ) / 2 - chair.center![1],
    ];
    const facing = to[0] * chair.front![0] + to[1] * chair.front![1] > 0;
    if (depth <= (facing ? chairTuck(chair.depth!) : 8)) return null;
  }
  return depth > 0 ? { other: b.id, otherName: b.name, depth, underneath: false } : null;
}

/** Todos los choques, por id. Solo incluye ids que chocan con algo. */
export function findClashes(bodies: Body[]): Map<string, Clash[]> {
  const out = new Map<string, Clash[]>();
  for (let i = 0; i < bodies.length; i++)
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i];
      const b = bodies[j];
      const c = clash(a, b);
      if (!c) continue;
      const push = (id: string, v: Clash) => {
        if (!out.has(id)) out.set(id, []);
        out.get(id)!.push(v);
      };
      push(a.id, c);
      push(b.id, { ...c, other: a.id, otherName: a.name });
    }
  return out;
}

/** Lo que hay debajo de `body` (dentro de su hueco libre). */
export function itemsUnder(body: Body, bodies: Body[]): Body[] {
  return bodies.filter(
    (q) => q !== body && q.kind === 'item' && fitsUnder(body, q) && polysOverlap(body.poly, q.poly),
  );
}

/** Mete el objeto dentro de la habitación. Devuelve una copia. */
export function clampItem(item: Item, room: Room): Item {
  const p = item.placement;
  if (p.mode === 'wall') {
    const len = wallLength(p.wall, room);
    const along = Math.round(
      Math.min(Math.max(p.along, item.w / 2), Math.max(item.w / 2, len - item.w / 2)),
    );
    const y = Math.round(Math.min(Math.max(item.y, 0), Math.max(0, room.height - item.h)));
    return { ...item, y, placement: { ...p, along } };
  }
  const e = extent(itemFootprint(item, room));
  const hx = (e.maxX - e.minX) / 2;
  const hz = (e.maxZ - e.minZ) / 2;
  const cx = (e.minX + e.maxX) / 2 - p.x;
  const cz = (e.minZ + e.maxZ) / 2 - p.z;
  const lim = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  const x = Math.round(lim(p.x, hx - cx, room.width - hx - cx));
  const z = Math.round(lim(p.z, hz - cz, room.length - hz - cz));
  return { ...item, placement: { ...p, x, z } };
}

/** Avisos para el inspector. */
export function itemNotes(item: Item, room: Room, clashes: Clash[] | undefined): string[] {
  const notes: string[] = [];
  if (clashes?.length)
    notes.push(
      'Choca con: ' +
        clashes
          .map(
            (c) =>
              `${c.otherName}${c.underneath ? ' (patas o escalera)' : ''} (${Math.round(c.depth)} cm)`,
          )
          .join(', '),
    );
  if (item.y + item.h > room.height) notes.push('Es más alto que la habitación');
  if (item.placement.mode === 'floor') {
    const e = extent(itemFootprint(item, room));
    if (e.maxX - e.minX > room.width + TOLERANCE || e.maxZ - e.minZ > room.length + TOLERANCE)
      notes.push('No cabe en la habitación');
  } else if (item.w > wallLength(item.placement.wall, room) + TOLERANCE) {
    notes.push('Es más ancho que la pared');
  }
  return notes;
}
