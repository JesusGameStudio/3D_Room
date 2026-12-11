// Habitación nueva a partir de lo que se rellena en el asistente. Funciones puras, en cm.
import { newId } from './catalog';
import { defaultLeds } from './room-defaults';
import type { Corner, Opening, Project, Structure, WallId } from './types';
import { SCHEMA_VERSION } from './types';

export interface DoorSpec {
  wall: WallId;
  /** Distancia desde el principio de la pared (esquina N o W) hasta el borde de la puerta. */
  from: number;
  width: number;
  height: number;
  hinge: 'start' | 'end';
  swing: 'inward' | 'outward' | 'folding';
}

export interface WindowSpec {
  wall: WallId;
  from: number;
  width: number;
  height: number;
  sill: number;
}

export type StructureSpec =
  | { kind: 'pillar'; corner: Corner; w: number; d: number }
  | { kind: 'beam'; wall: WallId; depth: number; thickness: number };

export interface RoomSpec {
  name: string;
  width: number;
  length: number;
  height: number;
  wainscotHeight: number;
  doors: DoorSpec[];
  windows: WindowSpec[];
  structures: StructureSpec[];
}

export const emptySpec = (): RoomSpec => ({
  name: 'Habitación nueva',
  width: 300,
  length: 350,
  height: 250,
  wainscotHeight: 0,
  doors: [{ wall: 'S', from: 20, width: 80, height: 203, hinge: 'start', swing: 'inward' }],
  windows: [{ wall: 'N', from: 100, width: 100, height: 110, sill: 100 }],
  structures: [],
});

const wallLen = (s: RoomSpec, w: WallId) => (w === 'N' || w === 'S' ? s.width : s.length);
const clampInt = (v: number, lo: number, hi: number) =>
  Math.round(Math.min(Math.max(v, lo), Math.max(lo, hi)));

/** Avisos de lo que no cuadra (una puerta más ancha que su pared, etc.). Vacío = todo bien. */
export function specProblems(s: RoomSpec): string[] {
  const out: string[] = [];
  if (s.width < 100 || s.length < 100) out.push('La habitación tiene que medir al menos 100 cm.');
  if (s.height < 180) out.push('El alto tiene que ser de al menos 180 cm.');
  for (const [k, o] of [
    ...s.doors.map((d) => ['Puerta', d] as const),
    ...s.windows.map((w) => ['Ventana', w] as const),
  ]) {
    const len = wallLen(s, o.wall);
    if (o.from < 0 || o.from + o.width > len)
      out.push(`${k}: no cabe en esa pared (mide ${len} cm).`);
    if ('sill' in o && o.sill + o.height > s.height)
      out.push(`${k}: llega más arriba que el techo.`);
    if (!('sill' in o) && o.height > s.height) out.push(`${k}: es más alta que la habitación.`);
  }
  return out;
}

function structureOf(st: StructureSpec, s: RoomSpec, k: number): Structure {
  if (st.kind === 'pillar') {
    const x = st.corner[1] === 'W' ? st.w / 2 : s.width - st.w / 2;
    const z = st.corner[0] === 'N' ? st.d / 2 : s.length - st.d / 2;
    return {
      id: `pilar-${k}`,
      kind: 'pillar',
      name: 'Pilar',
      x,
      z,
      w: st.w,
      d: st.d,
      y: 0,
      h: s.height,
    };
  }
  const along = st.wall === 'N' || st.wall === 'S';
  const y = s.height - st.thickness;
  const base = { id: `viga-${k}`, kind: 'beam' as const, name: 'Viga', y, h: st.thickness };
  if (along)
    return {
      ...base,
      x: s.width / 2,
      z: st.wall === 'N' ? st.depth / 2 : s.length - st.depth / 2,
      w: s.width,
      d: st.depth,
    };
  return {
    ...base,
    x: st.wall === 'W' ? st.depth / 2 : s.width - st.depth / 2,
    z: s.length / 2,
    w: st.depth,
    d: s.length,
  };
}

/** Proyecto nuevo, sin muebles, con la habitación del asistente. */
export function projectFromSpec(s: RoomSpec): Project {
  const openings: Opening[] = [
    ...s.doors.map((d, k): Opening => {
      const len = wallLen(s, d.wall);
      const width = clampInt(d.width, 30, len);
      return {
        id: `puerta-${k}`,
        kind: 'door',
        name: s.doors.length > 1 ? `Puerta ${k + 1}` : 'Puerta',
        wall: d.wall,
        along: clampInt(d.from + width / 2, width / 2, len - width / 2),
        width,
        height: clampInt(d.height, 50, s.height),
        sill: 0,
        color: '#8a5f3c',
        swing: d.swing,
        hinge: d.hinge,
      };
    }),
    ...s.windows.map((w, k): Opening => {
      const len = wallLen(s, w.wall);
      const width = clampInt(w.width, 20, len);
      return {
        id: `ventana-${k}`,
        kind: 'window',
        name: s.windows.length > 1 ? `Ventana ${k + 1}` : 'Ventana',
        wall: w.wall,
        along: clampInt(w.from + width / 2, width / 2, len - width / 2),
        width,
        height: clampInt(w.height, 20, s.height),
        sill: clampInt(w.sill, 0, s.height - 20),
        color: '#8fd0ee',
      };
    }),
  ];
  const layoutId = newId('l');
  return {
    schemaVersion: SCHEMA_VERSION,
    id: newId('p'),
    name: s.name.trim() || 'Habitación nueva',
    room: {
      width: Math.round(s.width),
      length: Math.round(s.length),
      height: Math.round(s.height),
      wallColor: '#e8e4dc',
      wainscotColor: '#cfc8bb',
      wainscotHeight: Math.round(s.wainscotHeight),
      floorColor: '#cba683',
      ceilingColor: '#f1f0ec',
      structures: s.structures.map((st, k) => structureOf(st, s, k)),
      leds: {
        ...defaultLeds(),
        walls: { N: false, S: false, E: false, W: false },
        drops: { NW: false, NE: false, SW: false, SE: false },
      },
    },
    openings,
    layouts: [{ id: layoutId, name: 'Actual', placed: [], stored: [] }],
    activeLayout: layoutId,
  };
}
