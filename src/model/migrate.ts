// Importa proyectos: los .json propios y los diseños copiados del prototipo.
import { CATALOG, makeItem, newId } from './catalog';
import { defaultLeds } from './room-defaults';
import type { Item, Opening, Project, Room, Structure, WallId } from './types';
import { SCHEMA_VERSION } from './types';

interface ProtoItem {
  id?: number;
  type: string;
  n?: string;
  w: number;
  d: number;
  h: number;
  y?: number;
  c?: string;
  x?: number;
  z?: number;
  r?: number;
  wall?: string;
  mount?: boolean;
  own?: boolean;
  lock?: boolean;
  under?: number;
  open?: string;
  hinge?: string;
  cabecero?: boolean;
}

interface ProtoState {
  W: number;
  L: number;
  H: number;
  cWall?: string;
  cWall2?: string;
  zH?: number;
  cFloor?: string;
  items: ProtoItem[];
  store?: ProtoItem[];
}

const WALLS: Record<string, WallId> = { N: 'N', S: 'S', E: 'E', O: 'W', W: 'W' };
const rnd = (v: number | undefined, def = 0) => Math.round(v ?? def);
const rot = (r: number | undefined) =>
  ((((Math.round((r ?? 0) / 90) * 90) % 360) + 360) % 360) as 0 | 90 | 180 | 270;

export function isPrototypeState(v: unknown): v is ProtoState {
  const s = v as ProtoState;
  return !!s && typeof s === 'object' && s.W > 0 && s.L > 0 && s.H > 0 && Array.isArray(s.items);
}

function convertItem(i: ProtoItem): Item | null {
  const type = i.type === 'tv' ? 'monitor' : i.type;
  const cat = CATALOG[type];
  if (!cat || !(i.w > 0 && i.d > 0 && i.h > 0)) return null;
  const onWall = !!i.mount;
  const w = rnd(i.w);
  const d = rnd(i.d);
  return makeItem(type, {
    name: i.n ?? cat.name,
    w,
    d,
    h: rnd(i.h),
    y: rnd(i.y, cat.y),
    color: i.c ?? cat.color,
    owned: !!i.own,
    locked: !!i.lock,
    placement: onWall
      ? { mode: 'wall', wall: WALLS[i.wall ?? 'N'] ?? 'N', along: rnd(i.x) }
      : { mode: 'floor', x: rnd(i.x), z: rnd(i.z), rotation: rot(i.r) },
    clearanceBelow: i.under != null ? rnd(i.under) : undefined,
    obstacles: cat.obstacles?.(w, d),
    variant: i.cabecero === false ? { headboard: false } : undefined,
  });
}

/** Convierte un diseño del prototipo (`Copiar diseño`) en un proyecto. */
export function migrateFromPrototype(s: ProtoState): Project {
  const structures: Structure[] = [];
  const openings: Opening[] = [];
  const placed: Item[] = [];
  for (const i of s.items) {
    if (i.type === 'pilar' || i.type === 'viga') {
      const side = rot(i.r) % 180 !== 0;
      structures.push({
        id: newId('s'),
        kind: i.type === 'pilar' ? 'pillar' : 'beam',
        name: i.n ?? CATALOG[i.type]?.name ?? (i.type === 'pilar' ? 'Pilar' : 'Viga'),
        x: rnd(i.x),
        z: rnd(i.z),
        w: rnd(side ? i.d : i.w),
        d: rnd(side ? i.w : i.d),
        y: rnd(i.y),
        h: rnd(i.h),
      });
    } else if (i.type === 'puerta' || i.type === 'ventana') {
      const door = i.type === 'puerta';
      openings.push({
        id: newId('o'),
        kind: door ? 'door' : 'window',
        name: i.n ?? (door ? 'Puerta' : 'Ventana'),
        wall: WALLS[i.wall ?? 'N'] ?? 'N',
        along: rnd(i.x),
        width: rnd(i.w),
        height: rnd(i.h),
        sill: rnd(i.y),
        color: i.c ?? (door ? '#8a5f3c' : '#8fd0ee'),
        ...(door
          ? {
              swing: i.open === 'plegable' ? ('folding' as const) : ('inward' as const),
              hinge: i.hinge === 'b' ? ('end' as const) : ('start' as const),
            }
          : {}),
      });
    } else {
      const it = convertItem(i);
      if (it) placed.push(it);
    }
  }
  const stored = (s.store ?? []).map(convertItem).filter((x): x is Item => !!x);
  const room: Room = {
    width: rnd(s.W),
    length: rnd(s.L),
    height: rnd(s.H),
    wallColor: s.cWall ?? '#c9cbd0',
    wainscotColor: s.cWall2 ?? '#2f5a9e',
    wainscotHeight: rnd(s.zH, 0),
    floorColor: s.cFloor ?? '#c9a77c',
    structures,
    leds: defaultLeds(),
  };
  const layoutId = newId('l');
  return {
    schemaVersion: SCHEMA_VERSION,
    id: newId('p'),
    name: 'Importado del prototipo',
    room,
    openings,
    layouts: [{ id: layoutId, name: 'Actual', placed, stored }],
    activeLayout: layoutId,
  };
}

/** Pasa un proyecto de un esquema anterior al actual. */
export function upgrade(p: Project): Project {
  let out = p;
  if (out.schemaVersion < 2) {
    // v2: LED, zócalo por pared y línea de remate
    const leds = defaultLeds();
    out = {
      ...out,
      schemaVersion: 2,
      room: {
        ...out.room,
        leds: out.room.leds ?? leds,
        // detalles de la habitación real que no existían en v1
        wainscotColors: out.room.wainscotColors ?? { N: '#bf3038' },
        trimColor: out.room.trimColor ?? '#2f6db5',
        trimHeight: out.room.trimHeight ?? 225,
        ceilingColor: out.room.ceilingColor ?? '#c9cbd0',
      },
    };
  }
  if (out.schemaVersion < 3) {
    // v3: tu cama pasa a medir lo justo para caber debajo de la cama alta
    const fit = (i: Item): Item =>
      i.catalogId === 'cama' && i.owned && i.w === 96 && i.d === 196 ? { ...i, w: 84, d: 192 } : i;
    out = {
      ...out,
      schemaVersion: 3,
      layouts: out.layouts.map((l) => ({
        ...l,
        placed: l.placed.map(fit),
        stored: l.stored.map(fit),
      })),
    };
  }
  return out;
}

export function isProject(v: unknown): v is Project {
  const p = v as Project;
  return (
    !!p &&
    typeof p === 'object' &&
    typeof p.schemaVersion === 'number' &&
    !!p.room &&
    p.room.width > 0 &&
    p.room.length > 0 &&
    p.room.height > 0 &&
    Array.isArray(p.openings) &&
    Array.isArray(p.layouts) &&
    p.layouts.length > 0
  );
}

/** Lee cualquier formato conocido. Devuelve null si no es válido. */
export function importProject(data: unknown): Project | null {
  if (isProject(data)) {
    if (data.schemaVersion > SCHEMA_VERSION) return null;
    const p = upgrade(data);
    if (!p.layouts.some((l) => l.id === p.activeLayout))
      return { ...p, activeLayout: p.layouts[0].id };
    return p;
  }
  if (isPrototypeState(data)) return migrateFromPrototype(data);
  return null;
}
