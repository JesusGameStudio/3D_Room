import type { WallId } from './types';

/** Nombre de cada pared, por lo que tiene (como en el prototipo). */
export const WALL_NAMES: Record<WallId, string> = {
  N: 'Ventana',
  S: 'Fondo',
  W: 'Puerta',
  E: 'Cama',
};
export const WALL_TOWARDS: Record<WallId, string> = {
  N: 'hacia la ventana',
  S: 'hacia el fondo',
  W: 'hacia la puerta',
  E: 'hacia la cama',
};
