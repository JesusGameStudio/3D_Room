// Busca distribuciones buenas para dos personas: cama alta con la otra cama debajo, dos
// escritorios con su silla, la puerta abriendo del todo y parte de la ventana libre para tender.
// Funciones puras, en cm. Pensado para ejecutarse en un worker (tarda del orden de un segundo).
import { CATALOG, makeItem } from '../model/catalog';
import { WALL_NAMES, WALL_TOWARDS } from '../model/labels';
import type { Item, Opening, Room, Rotation, WallId } from '../model/types';
import { doorChecks, walkObstacle, windowBlockers } from './clearance';
import { bodiesOf, clash, findClashes, itemBody, type Body } from './collisions';
import {
  extent,
  itemPose,
  openingPose,
  toRoom,
  wallLength,
  wallPose,
  type Poly,
  type Pt,
} from './geometry';

export interface Proposal {
  id: string;
  title: string;
  /** Datos clave, en frases cortas. */
  notes: string[];
  score: number;
  placed: Item[];
  stored: Item[];
}

const WALLS: WallId[] = ['N', 'E', 'S', 'W'];
/** Cuánto se mete la silla bajo su mesa (cm). */
const CHAIR_TUCK = 13;
/** Hueco libre delante de la ventana que se mira para tender (cm). */
const WINDOW_DEPTH = 60;
/** La ventana necesita al menos esto libre para que valga (cm). */
const MIN_WINDOW_FREE = 40;
/** Pasos que se prueban, de más cómodo a más justo: radio de una persona (cm). */
const RADII = [30, 25, 20];
const CELL = 5;

// ---------- colocar contra una pared ----------

/** El objeto con la espalda contra la pared `wall`, centrado en `along`. */
function againstWall(item: Item, wall: WallId, along: number, room: Room): Item {
  const pose = wallPose(wall, along, Math.ceil(item.d / 2), room);
  return {
    ...item,
    placement: {
      mode: 'floor',
      x: Math.round(pose.x),
      z: Math.round(pose.z),
      rotation: pose.r as Rotation,
    },
  };
}

/** Posiciones a lo largo de una pared: pegado a las esquinas, a lo que ya hay y cada `step` cm. */
function alongs(len: number, w: number, step: number, anchors: number[] = []): number[] {
  const lo = Math.ceil(w / 2);
  const hi = Math.floor(len - w / 2);
  if (hi < lo) return [];
  const set = new Set<number>([lo, hi]);
  for (let a = lo; a <= hi; a += step) set.add(a);
  for (const a of anchors) {
    for (const v of [Math.ceil(a + w / 2), Math.floor(a - w / 2)])
      if (v >= lo && v <= hi) set.add(v);
  }
  return [...set].sort((p, q) => p - q);
}

/** Bordes (a lo largo de la pared) de lo que toca esa pared: estructuras y aberturas. */
function wallAnchors(wall: WallId, room: Room, openings: Opening[]): number[] {
  const out: number[] = [];
  const horiz = wall === 'N' || wall === 'S';
  for (const s of room.structures) {
    if (s.y > 100) continue;
    const e = {
      minX: s.x - s.w / 2,
      maxX: s.x + s.w / 2,
      minZ: s.z - s.d / 2,
      maxZ: s.z + s.d / 2,
    };
    const touches =
      (wall === 'N' && e.minZ < 1) ||
      (wall === 'S' && e.maxZ > room.length - 1) ||
      (wall === 'W' && e.minX < 1) ||
      (wall === 'E' && e.maxX > room.width - 1);
    if (touches) out.push(...(horiz ? [e.minX, e.maxX] : [e.minZ, e.maxZ]));
  }
  for (const o of openings) {
    if (o.wall === wall) out.push(o.along - o.width / 2, o.along + o.width / 2);
    // el arco de una puerta en la pared de al lado también ocupa el principio de esta
    if (o.kind === 'door' && o.wall !== wall) {
      const e = extent(bodiesOf(room, [o], [])[0].poly);
      out.push(...(horiz ? [e.minX, e.maxX] : [e.minZ, e.maxZ]));
    }
  }
  return out;
}

// ---------- comprobaciones ----------

const insideRoom = (b: Body, room: Room) => {
  for (const poly of [b.poly, ...(b.obstacles ?? [])]) {
    const e = extent(poly);
    if (e.minX < -0.6 || e.minZ < -0.6 || e.maxX > room.width + 0.6 || e.maxZ > room.length + 0.6)
      return false;
  }
  return true;
};

/** Choques que cuentan (la silla metida bajo su propia mesa no cuenta). */
function hasClash(bodies: Body[], allowed: Set<string>): boolean {
  const c = findClashes(bodies);
  for (const [id, list] of c)
    for (const k of list) if (!allowed.has(`${id}|${k.other}`)) return true;
  return false;
}

function pointInPoly(p: Pt, poly: Poly): boolean {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const cr = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    if (Math.abs(cr) < 1e-9) continue;
    const s = cr > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

/** Rejilla de la habitación con la distancia de cada celda al obstáculo o pared más cercano. */
interface Grid {
  nx: number;
  nz: number;
  blocked: Uint8Array;
  dist: Float32Array;
}

function makeGrid(room: Room, obstacles: Poly[]): Grid {
  const nx = Math.ceil(room.width / CELL);
  const nz = Math.ceil(room.length / CELL);
  const blocked = new Uint8Array(nx * nz);
  for (const poly of obstacles) {
    const e = extent(poly);
    const i0 = Math.max(0, Math.floor(e.minX / CELL));
    const i1 = Math.min(nx - 1, Math.floor(e.maxX / CELL));
    const k0 = Math.max(0, Math.floor(e.minZ / CELL));
    const k1 = Math.min(nz - 1, Math.floor(e.maxZ / CELL));
    for (let k = k0; k <= k1; k++)
      for (let i = i0; i <= i1; i++)
        if (pointInPoly([(i + 0.5) * CELL, (k + 0.5) * CELL], poly)) blocked[k * nx + i] = 1;
  }
  // distancia (aproximada, chaflán 5/7) a lo bloqueado o a la pared
  const dist = new Float32Array(nx * nz);
  for (let k = 0; k < nz; k++)
    for (let i = 0; i < nx; i++) {
      const c = k * nx + i;
      const cx = (i + 0.5) * CELL;
      const cz = (k + 0.5) * CELL;
      dist[c] = blocked[c] ? 0 : Math.min(cx, room.width - cx, cz, room.length - cz);
    }
  const D = CELL * Math.SQRT2;
  for (let k = 0; k < nz; k++)
    for (let i = 0; i < nx; i++) {
      const c = k * nx + i;
      let v = dist[c];
      if (i > 0) v = Math.min(v, dist[c - 1] + CELL);
      if (k > 0) {
        v = Math.min(v, dist[c - nx] + CELL);
        if (i > 0) v = Math.min(v, dist[c - nx - 1] + D);
        if (i < nx - 1) v = Math.min(v, dist[c - nx + 1] + D);
      }
      dist[c] = v;
    }
  for (let k = nz - 1; k >= 0; k--)
    for (let i = nx - 1; i >= 0; i--) {
      const c = k * nx + i;
      let v = dist[c];
      if (i < nx - 1) v = Math.min(v, dist[c + 1] + CELL);
      if (k < nz - 1) {
        v = Math.min(v, dist[c + nx] + CELL);
        if (i < nx - 1) v = Math.min(v, dist[c + nx + 1] + D);
        if (i > 0) v = Math.min(v, dist[c + nx - 1] + D);
      }
      dist[c] = v;
    }
  return { nx, nz, blocked, dist };
}

const cellOf = (g: Grid, p: Pt) => {
  const i = Math.min(g.nx - 1, Math.max(0, Math.floor(p[0] / CELL)));
  const k = Math.min(g.nz - 1, Math.max(0, Math.floor(p[1] / CELL)));
  return k * g.nx + i;
};

/** Celdas a las que se llega andando desde `start` con una persona de radio `r`. */
function reach(g: Grid, start: Pt, r: number): Uint8Array | null {
  const seen = new Uint8Array(g.nx * g.nz);
  // la entrada: la celda libre más cercana a `start`, a menos de 20 cm
  let s = -1;
  let best = Infinity;
  for (let k = 0; k < g.nz; k++)
    for (let i = 0; i < g.nx; i++) {
      const c = k * g.nx + i;
      if (g.dist[c] < r) continue;
      const d = Math.hypot((i + 0.5) * CELL - start[0], (k + 0.5) * CELL - start[1]);
      if (d < best) {
        best = d;
        s = c;
      }
    }
  if (s < 0 || best > 20) return null;
  const queue = [s];
  seen[s] = 1;
  while (queue.length) {
    const c = queue.pop()!;
    const i = c % g.nx;
    const k = (c - i) / g.nx;
    const next = [
      i > 0 ? c - 1 : -1,
      i < g.nx - 1 ? c + 1 : -1,
      k > 0 ? c - g.nx : -1,
      k < g.nz - 1 ? c + g.nx : -1,
    ];
    for (const n of next)
      if (n >= 0 && !seen[n] && g.dist[n] >= r) {
        seen[n] = 1;
        queue.push(n);
      }
  }
  return seen;
}

/** Se llega a menos de `near` cm de `p`. */
function reaches(g: Grid, seen: Uint8Array, p: Pt, near = 35): boolean {
  const i0 = Math.max(0, Math.floor((p[0] - near) / CELL));
  const i1 = Math.min(g.nx - 1, Math.floor((p[0] + near) / CELL));
  const k0 = Math.max(0, Math.floor((p[1] - near) / CELL));
  const k1 = Math.min(g.nz - 1, Math.floor((p[1] + near) / CELL));
  for (let k = k0; k <= k1; k++)
    for (let i = i0; i <= i1; i++)
      if (
        seen[k * g.nx + i] &&
        Math.hypot((i + 0.5) * CELL - p[0], (k + 0.5) * CELL - p[1]) <= near
      )
        return true;
  return false;
}

/** Ancho libre seguido delante de la ventana (suelo despejado `WINDOW_DEPTH` cm hacia dentro). */
function windowFree(g: Grid, w: Opening, room: Room): number {
  const pose = openingPose(w, room);
  let best = 0;
  let run = 0;
  for (let a = -w.width / 2 + CELL / 2; a < w.width / 2; a += CELL) {
    let free = true;
    for (let z = CELL / 2; z < WINDOW_DEPTH && free; z += CELL)
      if (g.blocked[cellOf(g, toRoom(pose, a, z))]) free = false;
    run = free ? run + CELL : 0;
    best = Math.max(best, run);
  }
  return best;
}

// ---------- una distribución completa ----------

interface Core {
  loft: Item;
  bed: Item;
  desks: Item[];
  chairs: Item[];
  /** Pares silla|mesa que pueden solaparse. */
  allowed: Set<string>;
}

interface Eval {
  ok: boolean;
  score: number;
  radius: number;
  windowFree: number;
  area: number;
}

function evaluate(room: Room, openings: Opening[], core: Core, items: Item[], full: boolean): Eval {
  const bad: Eval = { ok: false, score: -Infinity, radius: 0, windowFree: 0, area: 0 };
  const bodies = bodiesOf(room, openings, items);
  const itemBodies = bodies.filter((b) => b.kind === 'item');
  if (!itemBodies.every((b) => insideRoom(b, room))) return bad;
  if (hasClash(bodies, core.allowed)) return bad;
  if (doorChecks(room, openings, bodies, 6).some((d) => d.angle < 90)) return bad;

  const chairIds = new Set(core.chairs.map((c) => c.id));
  const obstacles = bodies.filter((b) => walkObstacle(b) && !chairIds.has(b.id)).map((b) => b.poly);
  const g = makeGrid(room, obstacles);
  const windows = openings.filter((o) => o.kind === 'window');
  const wFree = windows.length ? Math.min(...windows.map((w) => windowFree(g, w, room))) : 100;
  if (wFree < MIN_WINDOW_FREE) return bad;

  // un poco de luz natural en los escritorios
  let light = 0;
  for (const d of core.desks) {
    const p = itemPose(d, room);
    for (const w of windows) {
      const q = openingPose(w, room);
      light += Math.max(0, 150 - Math.hypot(p.x - q.x, p.z - q.z)) / 30;
    }
  }
  const glass = windowBlockers(room, openings, bodies).length ? -6 : 0;
  const coarse = Math.min(wFree, 100) / 5 + light + glass;
  if (!full) return { ok: true, score: coarse, radius: 0, windowFree: wFree, area: 0 };

  // se llega andando desde la puerta a las sillas, a la escalera, a la cama de abajo y a la ventana
  const door = openings.find((o) => o.kind === 'door');
  const start: Pt = door
    ? toRoom(openingPose(door, room), 0, 25)
    : [room.width / 2, room.length / 2];
  const lp = itemPose(core.loft, room);
  const targets: Pt[] = [
    ...core.chairs.map((c) => {
      const p = itemPose(c, room);
      return [p.x, p.z] as Pt;
    }),
    toRoom(lp, core.loft.w / 2 - 26, core.loft.d / 2 + 25),
    toRoom(lp, 0, core.loft.d / 2 + 20),
    ...windows.map((w) => toRoom(openingPose(w, room), 0, 30)),
  ];
  for (const r of RADII) {
    const seen = reach(g, start, r);
    if (!seen || !targets.every((t) => reaches(g, seen, t))) continue;
    // suelo que queda a la vista (sin muebles), en m²
    let cells = 0;
    for (const v of g.blocked) cells += v ? 0 : 1;
    const area = (cells * CELL * CELL) / 10000;
    const comfort = r === 30 ? 30 : r === 25 ? 14 : 0;
    return { ok: true, score: coarse + comfort + area * 8, radius: r, windowFree: wFree, area };
  }
  return bad;
}

// ---------- búsqueda ----------

const isFloor = (i: Item) => !CATALOG[i.catalogId]?.wall;

/** Pone el monitor encima de la mesa, al fondo. */
function onDesk(monitor: Item, desk: Item, room: Room): Item {
  const p = itemPose(desk, room);
  const [x, z] = toRoom(p, 0, -desk.d / 2 + Math.ceil(monitor.d / 2) + 2);
  return {
    ...monitor,
    y: desk.h,
    placement: { mode: 'floor', x: Math.round(x), z: Math.round(z), rotation: p.r as Rotation },
  };
}

function chairFor(chair: Item, desk: Item, room: Room): Item {
  const p = itemPose(desk, room);
  const [x, z] = toRoom(p, 0, desk.d / 2 + chair.d / 2 - CHAIR_TUCK);
  return {
    ...chair,
    placement: {
      mode: 'floor',
      x: Math.round(x),
      z: Math.round(z),
      rotation: ((p.r + 180) % 360) as Rotation,
    },
  };
}

const PARED: Record<WallId, string> = {
  N: 'la pared de la ventana',
  S: 'la pared del fondo',
  W: 'la pared de la puerta',
  E: 'la pared de la cama',
};

function wallsByName(walls: WallId[]): string {
  const names = [...new Set(walls)].map((w) => WALL_NAMES[w].toLowerCase());
  return names.length === 1 ? `Mesas en ${PARED[walls[0]]}` : `Mesas: ${names.join(' + ')}`;
}

/**
 * Propuestas de distribución con los muebles de `items` (colocados y guardados).
 * Devuelve las mejores, distintas entre sí, de mejor a peor.
 */
export function proposeLayouts(
  room: Room,
  openings: Opening[],
  placed: Item[],
  storedIn: Item[],
  max = 6,
): Proposal[] {
  const items = [...placed, ...storedIn];
  const wasPlaced = new Set(placed.map((i) => i.id));
  const all = items.map((i) => ({ ...i }));
  const take = (cat: string) => all.filter((i) => i.catalogId === cat);
  let loft = take('litera')[0];
  if (!loft) loft = makeItem('litera', { clearanceBelow: 140 });
  const bed = take('cama')[0] ?? makeItem('cama', { variant: { headboard: false } });
  const deskPool = take('escritorio');
  while (deskPool.length < 2) deskPool.push(makeItem('escritorio', { name: 'Escritorio nuevo' }));
  const chairs = take('silla');
  while (chairs.length < 2) chairs.push(makeItem('silla', { name: 'Silla nueva' }));
  const monitors = take('monitor');
  const used = new Set([loft.id, bed.id, ...deskPool.map((d) => d.id), ...chairs.map((c) => c.id)]);
  for (const m of monitors) used.add(m.id);

  // lo que no se toca: ventilador, alfombras, lo bloqueado
  const fixed = all.filter(
    (i) =>
      !used.has(i.id) &&
      isFloor(i) &&
      wasPlaced.has(i.id) &&
      (i.catalogId === 'ventilador' || CATALOG[i.catalogId]?.noCollide || i.locked),
  );
  const fixedIds = new Set(fixed.map((i) => i.id));
  // muebles de suelo que se intentan colocar al final (estanterías, etc.)
  const extras = all
    .filter((i) => !used.has(i.id) && !fixedIds.has(i.id) && isFloor(i) && wasPlaced.has(i.id))
    .sort((a, b) => b.w * b.d - a.w * a.d);
  const wallItems = all.filter((i) => !used.has(i.id) && !isFloor(i) && wasPlaced.has(i.id));
  // lo que ya estaba guardado y no se usa sigue guardado
  const keepStored = all.filter((i) => !used.has(i.id) && !wasPlaced.has(i.id));

  const fixedPlaced = fixed.filter((f) => f.placement.mode === 'floor');

  // 1. cama alta (con la otra cama debajo) contra cada pared que la quepa
  const lofts: Item[][] = [];
  for (const wall of WALLS) {
    const len = wallLength(wall, room);
    for (const a of alongs(len, loft.w, 20, wallAnchors(wall, room, openings))) {
      const L = againstWall(loft, wall, a, room);
      const lp = L.placement as { x: number; z: number; rotation: Rotation };
      const B: Item = {
        ...bed,
        variant: { ...bed.variant, headboard: false },
        placement: {
          mode: 'floor',
          x: lp.x,
          z: lp.z,
          rotation: ((lp.rotation + 270) % 360) as Rotation,
        },
      };
      const core: Core = { loft: L, bed: B, desks: [], chairs: [], allowed: new Set() };
      if (evaluate(room, openings, core, [...fixedPlaced, L, B], false).ok) lofts.push([L, B]);
    }
  }

  // 2. parejas de escritorios, cada uno con su silla, contra las paredes
  const pairs: [Item, Item][] = [];
  for (let i = 0; i < deskPool.length; i++)
    for (let j = i + 1; j < deskPool.length; j++) pairs.push([deskPool[i], deskPool[j]]);

  interface Cand {
    core: Core;
    items: Item[];
    score: number;
    sig: string;
  }
  const cands: Cand[] = [];
  for (const [L, B] of lofts) {
    const lw = (L.placement as { rotation: Rotation }).rotation;
    const base = [...fixedPlaced, L, B];
    const baseBodies = bodiesOf(room, openings, base);
    // posiciones válidas de cada escritorio (con su silla) frente a la cama alta
    const spots = new Map<string, { desk: Item; chair: Item; wall: WallId }[]>();
    const chairSpot = (desk: Item, chairIdx: number) => chairFor(chairs[chairIdx], desk, room);
    for (const d of deskPool) {
      const list: { desk: Item; chair: Item; wall: WallId }[] = [];
      for (const wall of WALLS) {
        const anchors = [
          ...wallAnchors(wall, room, openings),
          ...baseBodies
            .filter((b) => b.kind === 'item')
            .flatMap((b) => {
              const e = extent(b.poly);
              return wall === 'N' || wall === 'S' ? [e.minX, e.maxX] : [e.minZ, e.maxZ];
            }),
        ];
        for (const a of alongs(wallLength(wall, room), d.w, 15, anchors)) {
          const desk = againstWall(d, wall, a, room);
          const chair = chairSpot(desk, 0);
          const core: Core = {
            loft: L,
            bed: B,
            desks: [desk],
            chairs: [chair],
            allowed: new Set([`${chair.id}|${desk.id}`, `${desk.id}|${chair.id}`]),
          };
          if (evaluate(room, openings, core, [...base, desk, chair], false).ok)
            list.push({ desk, chair, wall });
        }
      }
      spots.set(d.id, list);
    }
    for (const [da, db] of pairs) {
      for (const sa of spots.get(da.id) ?? [])
        for (const sb of spots.get(db.id) ?? []) {
          const desks = [sa.desk, sb.desk];
          const c0 = chairSpot(sa.desk, 0);
          const c1 = chairSpot(sb.desk, 1);
          const allowed = new Set([
            `${c0.id}|${sa.desk.id}`,
            `${sa.desk.id}|${c0.id}`,
            `${c1.id}|${sb.desk.id}`,
            `${sb.desk.id}|${c1.id}`,
          ]);
          const core: Core = { loft: L, bed: B, desks, chairs: [c0, c1], allowed };
          const list = [...base, sa.desk, c0, sb.desk, c1];
          const ev = evaluate(room, openings, core, list, false);
          if (!ev.ok) continue;
          const lwall = WALLS.find((w) => wallPose(w, 0, 0, room).r === lw) ?? 'E';
          const lp = itemPose(L, room);
          const half =
            lwall === 'N' || lwall === 'S'
              ? lp.x < room.width / 2
                ? 'a'
                : 'b'
              : lp.z < room.length / 2
                ? 'a'
                : 'b';
          const sig = `${lwall}${half}|${[sa.wall + da.id, sb.wall + db.id].sort().join(',')}`;
          cands.push({ core, items: list, score: ev.score, sig });
        }
    }
  }

  // 3. las mejores por la puntuación rápida pasan a la prueba de andar
  cands.sort((a, b) => b.score - a.score);
  const bySig = new Map<string, Cand[]>();
  for (const c of cands) {
    const l = bySig.get(c.sig) ?? [];
    if (l.length < 12) l.push(c);
    bySig.set(c.sig, l);
  }
  interface Done extends Cand {
    ev: Eval;
  }
  // de cada tipo de distribución, las 2 mejores pasan a completarse con el resto de muebles
  const finals: Done[] = [];
  for (const list of bySig.values()) {
    const ok: Done[] = [];
    for (const c of list) {
      const ev = evaluate(room, openings, c.core, c.items, true);
      if (ev.ok) ok.push({ ...c, ev, score: ev.score });
    }
    ok.sort((p, q) => q.score - p.score);
    finals.push(...ok.slice(0, 2));
  }

  // 4. completar y ordenar: lo primero, que quepan cuantos más muebles de suelo mejor;
  // después, los de pared; y entre iguales, la más cómoda
  const done = finals.map((c) => complete(c));
  const best = new Map<string, (typeof done)[number]>();
  const rank = (d: (typeof done)[number]) => d.floor * 1e6 + d.wall * 1e4 + d.proposal.score;
  for (const d of done) {
    const cur = best.get(d.sig);
    if (!cur || rank(d) > rank(cur)) best.set(d.sig, d);
  }
  return [...best.values()]
    .sort((p, q) => rank(q) - rank(p))
    .slice(0, max)
    .map((d, n) => ({ ...d.proposal, id: `prop-${n}` }));

  function complete(c: Done): { sig: string; floor: number; wall: number; proposal: Proposal } {
    let list = [...c.items];
    const notes: string[] = [];
    const stored: Item[] = [...keepStored];
    // cada monitor en una mesa donde no choque (debajo de la ventana no cabe)
    const freeDesks = [...c.core.desks];
    for (const m of monitors) {
      const k = freeDesks.findIndex((d) => {
        const on = onDesk(m, d, room);
        return !findClashes(bodiesOf(room, openings, [...list, on])).has(on.id);
      });
      if (k >= 0) {
        list.push(onDesk(m, freeDesks[k], room));
        freeDesks.splice(k, 1);
      }
    }
    // muebles de suelo sueltos: se prueban dos órdenes (grandes primero y pequeños primero)
    // y se queda el que mete más
    const placeExtras = (order: Item[]) => {
      const l = [...list];
      let e = evaluate(room, openings, c.core, l, true);
      const left: Item[] = [];
      for (const ex of order) {
        // primero la prueba rápida en todos los sitios; la de andar, solo en los 6 mejores
        const quick: { it: Item; score: number }[] = [];
        for (const wall of WALLS)
          for (const a of alongs(
            wallLength(wall, room),
            ex.w,
            15,
            wallAnchors(wall, room, openings),
          )) {
            const it = againstWall(ex, wall, a, room);
            const q = evaluate(room, openings, c.core, [...l, it], false);
            if (q.ok) quick.push({ it, score: q.score });
          }
        quick.sort((p, q) => q.score - p.score);
        let pick: { item: Item; ev: Eval } | null = null;
        for (const { it } of quick.slice(0, 6)) {
          const full = evaluate(room, openings, c.core, [...l, it], true);
          if (full.ok && (!pick || full.score > pick.ev.score)) pick = { item: it, ev: full };
        }
        if (pick) {
          l.push(pick.item);
          e = pick.ev;
        } else left.push(ex);
      }
      return { l, e, left };
    };
    const tries = [placeExtras(extras), placeExtras([...extras].reverse())];
    const got = tries.sort((p, q) => p.left.length - q.left.length || q.e.score - p.e.score)[0];
    list = got.l;
    const ev = got.e;
    for (const ex of got.left) {
      stored.push(ex);
      notes.push(`${ex.name}: no cabe, queda guardada`);
    }
    // cosas de pared: se quedan donde están si no chocan; si no, al sitio libre más cercano
    for (const wi of wallItems) {
      // solo el objeto nuevo contra lo que ya hay (mucho más rápido que todos contra todos)
      const others = bodiesOf(room, openings, list);
      const fits = (it: Item) => {
        const b = itemBody(it, room);
        return insideRoom(b, room) && others.every((o) => !clash(b, o));
      };
      if (fits(wi)) {
        list.push(wi);
        continue;
      }
      const p0 = wi.placement as { wall: WallId; along: number };
      let best: { item: Item; cost: number } | null = null;
      for (const wall of WALLS)
        for (const a of alongs(wallLength(wall, room), wi.w, 5)) {
          const it: Item = { ...wi, placement: { mode: 'wall', wall, along: a } };
          const cost = (wall === p0.wall ? 0 : 400) + Math.abs(a - p0.along);
          if ((!best || cost < best.cost) && fits(it)) best = { item: it, cost };
        }
      if (best) list.push(best.item);
      else {
        stored.push(wi);
        notes.push(`${wi.name}: no cabe, queda guardado`);
      }
    }
    // lo que no se usa (otras mesas) se guarda
    const inList = (id: string) => list.some((i) => i.id === id);
    for (const d of deskPool) if (!inList(d.id) && items.some((i) => i.id === d.id)) stored.push(d);
    for (const m of monitors) if (!inList(m.id)) stored.push(m);
    for (const ch of chairs)
      if (!inList(ch.id) && items.some((i) => i.id === ch.id)) stored.push(ch);
    list = list.map((i) => ({ ...i }));
    const storedOut = stored.filter((s) => !inList(s.id));

    const lwall = (['N', 'E', 'S', 'W'] as WallId[]).find(
      (w) => wallPose(w, 0, 0, room).r === itemPose(c.core.loft, room).r,
    )!;
    const deskWalls = c.core.desks.map((d) =>
      (['N', 'E', 'S', 'W'] as WallId[]).find(
        (w) => wallPose(w, 0, 0, room).r === itemPose(d, room).r,
      )!,
    );
    const pass =
      ev.radius === 30 ? 'cómodo (60 cm)' : ev.radius === 25 ? 'bien (50 cm)' : 'justo (40 cm)';
    const le = extent(bodiesOf(room, [], [c.core.loft])[0].poly);
    const horiz = lwall === 'N' || lwall === 'S';
    const [lo, hi, len] = horiz ? [le.minX, le.maxX, room.width] : [le.minZ, le.maxZ, room.length];
    const endName = (end: WallId) => WALL_TOWARDS[end];
    const where =
      lo < 15
        ? endName(horiz ? 'W' : 'N')
        : len - hi < 40
          ? endName(horiz ? 'E' : 'S')
          : 'en medio';
    const proposal: Proposal = {
      id: c.sig,
      title: wallsByName(deskWalls),
      notes: [
        `Cama alta en ${PARED[lwall]}, ${where}`,
        `${c.core.desks.map((d) => d.name).join(' y ')}`,
        `Paso ${pass}`,
        `Ventana: ${Math.round(ev.windowFree)} cm libres para tender`,
        `${ev.area.toFixed(1).replace('.', ',')} m² de suelo libre`,
        ...notes,
      ],
      score: Math.round(ev.score),
      placed: list,
      stored: storedOut.map((s) => ({ ...s })),
    };
    const isPlaced = (i: Item) => inList(i.id);
    return {
      sig: c.sig,
      floor: extras.filter(isPlaced).length,
      wall: wallItems.filter(isPlaced).length,
      proposal,
    };
  }
}

export const _test = { makeGrid, reach, windowFree, alongs };
