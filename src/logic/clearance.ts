// Reglas de uso de la habitación: puerta, ventana y pasos libres. Funciones puras, en cm.
import type { Opening, Room, WallId } from '../model/types';
import { overlap, TOLERANCE, type Body } from './collisions';
import {
  extent,
  hingeSign,
  openingPose,
  rectPoly,
  toRoom,
  type Extent,
  type Poly,
} from './geometry';

/** Paso libre mínimo para andar cómodo (cm). */
export const MIN_PASSAGE = 60;
/** Fondo de la zona delante de una ventana que se considera "tapada" (cm). */
export const WINDOW_ZONE = 40;
/** Lo que empieza por encima de esto no estorba al andar (cm). */
export const WALK_HEIGHT = 100;

const heightsOverlap = (y1: number, h1: number, y2: number, h2: number) =>
  !(y1 + h1 <= y2 || y2 + h2 <= y1);

/** Hoja de la puerta abierta `deg` grados (0 = cerrada), como polígono en planta. */
export function doorLeaf(o: Opening, room: Room, deg: number, thickness = 4): Poly {
  const pose = openingPose(o, room);
  const s = hingeSign(o);
  const a = (deg * Math.PI) / 180;
  const hx = -s * (o.width / 2);
  const dx = s * Math.cos(a);
  const dz = Math.sin(a);
  const nx = -dz * (thickness / 2);
  const nz = dx * (thickness / 2);
  // empieza un poco separada de la bisagra para no chocar con la pared misma
  const p0: [number, number] = [hx + dx * 2, dz * 2];
  const p1: [number, number] = [hx + dx * o.width, dz * o.width];
  return [
    toRoom(pose, p0[0] - nx, p0[1] - nz),
    toRoom(pose, p1[0] - nx, p1[1] - nz),
    toRoom(pose, p1[0] + nx, p1[1] + nz),
    toRoom(pose, p0[0] + nx, p0[1] + nz),
  ];
}

export interface DoorCheck {
  door: Opening;
  /** Hasta cuántos grados abre (90 = del todo). */
  angle: number;
  /** Lo que la frena, si no abre del todo. */
  blocker?: Body;
}

/** Hasta dónde abre cada puerta batiente hacia dentro, con lo que hay en la habitación. */
export function doorChecks(room: Room, openings: Opening[], bodies: Body[], step = 2): DoorCheck[] {
  const solid = bodies.filter((b) => b.kind !== 'opening' && !b.noCollide);
  return openings
    .filter((o) => o.kind === 'door' && (o.swing ?? 'inward') === 'inward')
    .map((door) => {
      const near = solid.filter((b) => heightsOverlap(b.y, b.h, door.sill, door.height));
      for (let a = step; a <= 90; a += step) {
        const leaf = doorLeaf(door, room, a);
        const blocker = near.find((b) => overlap(leaf, b.poly) > 0);
        if (blocker) return { door, angle: a - step, blocker };
      }
      return { door, angle: 90 };
    });
}

/** Zona delante de una ventana (de la altura de su cristal). */
export function windowZone(o: Opening, room: Room, depth = WINDOW_ZONE): Poly {
  return rectPoly(openingPose(o, room), 0, depth / 2, o.width / 2, depth / 2);
}

/** Lo que tapa cada ventana: está delante y a la altura del cristal. */
export function windowBlockers(
  room: Room,
  openings: Opening[],
  bodies: Body[],
): { window: Opening; items: Body[] }[] {
  return openings
    .filter((o) => o.kind === 'window')
    .map((w) => {
      const zone = windowZone(w, room);
      const items = bodies.filter(
        (b) =>
          b.kind === 'item' &&
          !b.noCollide &&
          heightsOverlap(b.y, b.h, w.sill, w.height) &&
          overlap(zone, b.poly, TOLERANCE) > 0,
      );
      return { window: w, items };
    })
    .filter((r) => r.items.length > 0);
}

export interface Passage {
  /** Hacia qué pared queda el paso. */
  side: WallId;
  gap: number;
  /** Con qué queda el paso: otro mueble o la pared. */
  otherName: string;
}

/** Cosas que estorban al andar: están en el suelo (o bajan cerca de él). */
export const walkObstacle = (b: Body) => b.kind !== 'opening' && !b.noCollide && b.y < WALK_HEIGHT;

/**
 * Pasos estrechos alrededor de `body`: huecos de más de 0 y menos de `min` cm entre él y
 * la pared o el mueble más cercano en cada dirección (en los ejes de la habitación).
 */
export function narrowPassages(
  body: Body,
  bodies: Body[],
  room: Room,
  min = MIN_PASSAGE,
): Passage[] {
  if (!walkObstacle(body)) return [];
  const e = extent(body.poly);
  const others = bodies
    .filter((b) => b !== body && walkObstacle(b))
    .map((b) => ({ b, e: extent(b.poly) }));
  const overlapsZ = (o: Extent) => Math.min(o.maxZ, e.maxZ) - Math.max(o.minZ, e.minZ) > 1;
  const overlapsX = (o: Extent) => Math.min(o.maxX, e.maxX) - Math.max(o.minX, e.minX) > 1;
  const res: Passage[] = [];
  const check = (
    side: Passage['side'],
    wallGap: number,
    cands: { gap: number; name: string }[],
  ) => {
    let best = { gap: wallGap, name: 'la pared' };
    for (const c of cands) if (c.gap > -TOLERANCE && c.gap < best.gap) best = c;
    if (best.gap > TOLERANCE + 0.5 && best.gap < min)
      res.push({ side, gap: Math.round(best.gap), otherName: best.name });
  };
  const zs = others.filter((o) => overlapsZ(o.e));
  const xs = others.filter((o) => overlapsX(o.e));
  check(
    'W',
    e.minX,
    zs
      .filter((o) => o.e.maxX <= e.minX + TOLERANCE)
      .map((o) => ({ gap: e.minX - o.e.maxX, name: o.b.name })),
  );
  check(
    'E',
    room.width - e.maxX,
    zs
      .filter((o) => o.e.minX >= e.maxX - TOLERANCE)
      .map((o) => ({ gap: o.e.minX - e.maxX, name: o.b.name })),
  );
  check(
    'N',
    e.minZ,
    xs
      .filter((o) => o.e.maxZ <= e.minZ + TOLERANCE)
      .map((o) => ({ gap: e.minZ - o.e.maxZ, name: o.b.name })),
  );
  check(
    'S',
    room.length - e.maxZ,
    xs
      .filter((o) => o.e.minZ >= e.maxZ - TOLERANCE)
      .map((o) => ({ gap: o.e.minZ - e.maxZ, name: o.b.name })),
  );
  return res;
}
