import type { Item, Placement, Rect } from './types';

export interface CatalogEntry {
  id: string;
  name: string;
  w: number;
  d: number;
  h: number;
  /** Altura desde el suelo por defecto. */
  y: number;
  color: string;
  /** Va colgado de una pared. */
  wall?: boolean;
  /** Aparece en "Añadir cosas". */
  addable?: boolean;
  /** Las alfombras no chocan con nada. */
  noCollide?: boolean;
  /** Obstáculos propios (patas, escalera) en coordenadas locales. */
  obstacles?: (w: number, d: number) => Rect[];
}

const literaObstacles = (w: number, d: number): Rect[] => {
  const r: Rect[] = [];
  for (const a of [-1, 1])
    for (const b of [-1, 1]) r.push({ x: a * (w / 2 - 2.5), z: b * (d / 2 - 2.5), w: 5, d: 5 });
  // los dos largueros de la escalera, por fuera del lado +z
  for (const x of [w / 2 - 45, w / 2 - 8]) r.push({ x, z: d / 2 + 2, w: 3, d: 4 });
  return r;
};

const list: CatalogEntry[] = [
  {
    id: 'escritorio',
    name: 'Escritorio',
    w: 120,
    d: 60,
    h: 75,
    y: 0,
    color: '#d9c3a0',
    addable: true,
  },
  {
    id: 'silla',
    name: 'Silla de oficina',
    w: 62,
    d: 62,
    h: 110,
    y: 0,
    color: '#2c2f36',
    addable: true,
  },
  {
    id: 'estanteria',
    name: 'Estantería',
    w: 80,
    d: 30,
    h: 180,
    y: 0,
    color: '#eeeeee',
    addable: true,
  },
  {
    id: 'cubos',
    name: 'Estantería de cubos',
    w: 77,
    d: 39,
    h: 147,
    y: 0,
    color: '#eeeeee',
    addable: true,
  },
  {
    id: 'baldas',
    name: 'Baldas de pared',
    w: 100,
    d: 25,
    h: 60,
    y: 140,
    color: '#e6e2d6',
    wall: true,
    addable: true,
  },
  {
    id: 'cuadro',
    name: 'Cuadro / póster',
    w: 50,
    d: 3,
    h: 70,
    y: 110,
    color: '#5a78b0',
    wall: true,
    addable: true,
  },
  {
    id: 'tele',
    name: 'Tele en pared',
    w: 100,
    d: 6,
    h: 58,
    y: 110,
    color: '#17181b',
    wall: true,
    addable: true,
  },
  { id: 'monitor', name: 'Monitor', w: 60, d: 15, h: 40, y: 80, color: '#17181b', addable: true },
  { id: 'armario', name: 'Armario', w: 100, d: 60, h: 200, y: 0, color: '#d8d2c4', addable: true },
  { id: 'comoda', name: 'Cómoda', w: 80, d: 45, h: 80, y: 0, color: '#cfc6b2', addable: true },
  { id: 'mesilla', name: 'Mesilla', w: 45, d: 40, h: 50, y: 0, color: '#b98a5a', addable: true },
  { id: 'sofa', name: 'Sofá', w: 180, d: 85, h: 80, y: 0, color: '#7d8f6b', addable: true },
  { id: 'puf', name: 'Puf', w: 50, d: 50, h: 40, y: 0, color: '#b5655a', addable: true },
  {
    id: 'alfombra',
    name: 'Alfombra',
    w: 160,
    d: 120,
    h: 2,
    y: 0,
    color: '#b5655a',
    addable: true,
    noCollide: true,
  },
  {
    id: 'lampara',
    name: 'Lámpara de pie',
    w: 35,
    d: 35,
    h: 160,
    y: 0,
    color: '#e8e2d0',
    addable: true,
  },
  { id: 'planta', name: 'Planta', w: 40, d: 40, h: 90, y: 0, color: '#4f8a4b', addable: true },
  {
    id: 'caja',
    name: 'Mueble a medida',
    w: 80,
    d: 50,
    h: 80,
    y: 0,
    color: '#9a8fb8',
    addable: true,
  },
  // cabe justo entre las patas de la cama alta (204 × 95 por fuera, 194 × 85 por dentro)
  { id: 'cama', name: 'Cama', w: 84, d: 192, h: 50, y: 0, color: '#24468a' },
  {
    id: 'litera',
    name: 'Cama alta con escritorio',
    w: 204,
    d: 95,
    h: 180,
    y: 0,
    color: '#1d1d1f',
    obstacles: literaObstacles,
  },
  {
    id: 'ventilador',
    name: 'Ventilador de techo',
    w: 105,
    d: 105,
    h: 45,
    y: 205,
    color: '#e9e9e9',
  },
];

export const CATALOG: Record<string, CatalogEntry> = Object.fromEntries(list.map((e) => [e.id, e]));
export const ADDABLE = list.filter((e) => e.addable);

let counter = 0;
export const newId = (prefix = 'i'): string =>
  `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/** Crea un objeto a partir del catálogo. `extra` sobrescribe los valores por defecto. */
export function makeItem(catalogId: string, extra: Partial<Item> = {}): Item {
  const e = CATALOG[catalogId];
  if (!e) throw new Error(`Tipo de catálogo desconocido: ${catalogId}`);
  const w = extra.w ?? e.w;
  const d = extra.d ?? e.d;
  const placement: Placement = e.wall
    ? { mode: 'wall', wall: 'N', along: 0 }
    : { mode: 'floor', x: 0, z: 0, rotation: 0 };
  return {
    id: newId(),
    catalogId,
    name: e.name,
    w,
    d,
    h: e.h,
    y: e.y,
    color: e.color,
    placement,
    locked: false,
    owned: false,
    obstacles: e.obstacles?.(w, d),
    ...extra,
  };
}
