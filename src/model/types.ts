// Todas las medidas en centímetros enteros. Se pasan a metros solo al dibujar.
//
// Ejes (igual que en el prototipo):
//   x = distancia desde la pared W (puerta), hacia la pared E (cama). Va de 0 a room.width.
//   z = distancia desde la pared N (ventana), hacia la pared S (fondo). Va de 0 a room.length.

export const SCHEMA_VERSION = 3;

export type WallId = 'N' | 'S' | 'E' | 'W'; // N = pared de la ventana

/** Rectángulo en coordenadas locales de un objeto (centro + tamaño). */
export interface Rect {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface Structure {
  id: string;
  kind: 'pillar' | 'beam';
  name: string;
  /** Centro en planta. */
  x: number;
  z: number;
  /** Tamaño en x y en z (sin giro). */
  w: number;
  d: number;
  /** Altura de la base y alto. */
  y: number;
  h: number;
}

export type Corner = 'NW' | 'NE' | 'SW' | 'SE';
export type LedMode = 'white' | 'color' | 'rainbow' | 'photos';

/** Tira LED del techo. Los tramos van por la unión pared-techo (en la pared con viga, por su borde). */
export interface LedConfig {
  mode: LedMode;
  /** Color del modo 'color'. */
  color: string;
  /** Tramos encendidos por pared. */
  walls: Record<WallId, boolean>;
  /** Bajadas verticales por esquina. */
  drops: Record<Corner, boolean>;
  /** Hasta qué altura bajan (cm). */
  dropTo: number;
}

export interface Room {
  width: number; // x
  length: number; // z
  height: number;
  wallColor: string;
  wainscotColor: string;
  /** Zócalo de otro color en alguna pared (la banda roja de la pared N). */
  wainscotColors?: Partial<Record<WallId, string>>;
  wainscotHeight: number;
  /** Línea fina de remate arriba (en el borde de la viga). */
  trimColor?: string;
  trimHeight?: number;
  ceilingColor?: string;
  floorColor: string;
  structures: Structure[];
  leds?: LedConfig;
}

export interface Opening {
  id: string;
  kind: 'door' | 'window';
  name: string;
  wall: WallId;
  /** Centro de la abertura a lo largo de la pared. */
  along: number;
  width: number;
  height: number;
  sill: number;
  color: string;
  /** Ventanas: cuánto baja el estor (0 = subido, 1 = bajado del todo). */
  blind?: number;
  swing?: 'inward' | 'outward' | 'folding';
  hinge?: 'start' | 'end';
}

export type Rotation = 0 | 90 | 180 | 270;

export type Placement =
  | { mode: 'floor'; x: number; z: number; rotation: Rotation }
  // La altura de los objetos de pared es Item.y (una sola fuente de verdad).
  | { mode: 'wall'; wall: WallId; along: number };

export interface Item {
  id: string;
  catalogId: string;
  name: string;
  w: number;
  d: number;
  h: number;
  /** Altura desde el suelo. */
  y: number;
  color: string;
  placement: Placement;
  locked: boolean;
  /** Mueble real (único) o añadido del catálogo. */
  owned: boolean;
  /** Hueco libre debajo (cama alta). */
  clearanceBelow?: number;
  /** Patas y escalera, en coordenadas locales. */
  obstacles?: Rect[];
  /** Modelo .glb propio (id del archivo guardado en el navegador). */
  modelAsset?: string;
  /** Imagen propia para pósters y cuadros (id del archivo guardado). */
  imageAsset?: string;
  /** Lista de compras: precio (€) y enlace de la tienda, opcionales. */
  price?: number;
  link?: string;
  /** Detalles del modelo (p. ej. cama sin cabecero). */
  variant?: Record<string, string | number | boolean>;
}

export interface Layout {
  id: string;
  name: string;
  placed: Item[];
  stored: Item[];
}

export interface Project {
  schemaVersion: number;
  id: string;
  name: string;
  room: Room;
  openings: Opening[];
  layouts: Layout[];
  activeLayout: string;
}
