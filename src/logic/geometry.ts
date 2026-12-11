// Geometría en planta. Funciones puras, en cm. Sin React ni three.
import type { Item, Opening, Room, Rotation, Structure, WallId } from '../model/types';

export type Pt = [number, number]; // [x, z]
export type Poly = Pt[];

/** Posición y giro (grados) de un objeto en la habitación. */
export interface Pose {
  x: number;
  z: number;
  r: number;
}

export const wallLength = (wall: WallId, room: Room): number =>
  wall === 'N' || wall === 'S' ? room.width : room.length;

/** Pose de algo colgado en una pared, separado `offset` cm hacia dentro. */
export function wallPose(wall: WallId, along: number, offset: number, room: Room): Pose {
  switch (wall) {
    case 'N':
      return { x: along, z: offset, r: 0 };
    case 'S':
      return { x: along, z: room.length - offset, r: 180 };
    case 'W':
      return { x: offset, z: along, r: 270 };
    case 'E':
      return { x: room.width - offset, z: along, r: 90 };
  }
}

export function itemPose(item: Item, room: Room): Pose {
  const p = item.placement;
  if (p.mode === 'floor') return { x: p.x, z: p.z, r: p.rotation };
  return wallPose(p.wall, p.along, item.d / 2, room);
}

export const openingPose = (o: Opening, room: Room): Pose => wallPose(o.wall, o.along, 0, room);

/** De coordenadas locales del objeto (cm) a la habitación. El eje local +z mira hacia dentro. */
export function toRoom(pose: Pose, lx: number, lz: number): Pt {
  const a = (-pose.r * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [pose.x + lx * c + lz * s, pose.z - lx * s + lz * c];
}

export function rectPoly(pose: Pose, cx: number, cz: number, hw: number, hd: number): Poly {
  return (
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const
  ).map(([p, q]) => toRoom(pose, cx + p * hw, cz + q * hd));
}

export const itemFootprint = (item: Item, room: Room): Poly =>
  rectPoly(itemPose(item, room), 0, 0, item.w / 2, item.d / 2);

/** Profundidad (cm) que se da a puertas y ventanas como hueco en la pared. */
export const OPENING_DEPTH = 8;

export const doorSwings = (o: Opening): boolean =>
  o.kind === 'door' && (o.swing ?? 'inward') === 'inward';

/** Lado de la bisagra en coordenadas locales: 'start' = 1, 'end' = -1. */
export const hingeSign = (o: Opening): 1 | -1 => (o.hinge === 'end' ? -1 : 1);

/**
 * Huella de una abertura. Una puerta batiente hacia dentro ocupa el sector de su arco
 * (un cuarto de círculo con centro en la bisagra), aproximado con `segments` tramos.
 */
export function openingFootprint(o: Opening, room: Room, segments = 8): Poly {
  const pose = openingPose(o, room);
  if (!doorSwings(o)) return rectPoly(pose, 0, 0, o.width / 2, OPENING_DEPTH / 2);
  const s = hingeSign(o);
  const pts: Poly = [toRoom(pose, -s * (o.width / 2), 0)];
  for (let k = 0; k <= segments; k++) {
    const a = ((k / segments) * Math.PI) / 2;
    pts.push(toRoom(pose, s * (-o.width / 2 + Math.cos(a) * o.width), Math.sin(a) * o.width));
  }
  return pts;
}

export const structureFootprint = (s: Structure): Poly =>
  rectPoly({ x: s.x, z: s.z, r: 0 }, 0, 0, s.w / 2, s.d / 2);

export interface Extent {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function extent(poly: Poly): Extent {
  const xs = poly.map((v) => v[0]);
  const zs = poly.map((v) => v[1]);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
  };
}

export const normRotation = (r: number): Rotation =>
  ((((Math.round(r / 90) * 90) % 360) + 360) % 360) as Rotation;
