import { createContext } from 'react';
import { Color } from 'three';
import type { Item } from '../model/types';

/** Estilo que un objeto pasa a todas sus piezas: resaltado, transparencia y bordes. */
export interface PieceStyle {
  emissive: string;
  opacity: number;
  /** Bordes finos (en planta ayudan a leer el dibujo). */
  edges: boolean;
}
export const PieceStyleContext = createContext<PieceStyle>({
  emissive: '#000000',
  opacity: 1,
  edges: false,
});

export const shade = (c: string, f: number): string => {
  const col = new Color(c);
  col.multiplyScalar(f);
  return '#' + col.getHexString();
};

/**
 * Tinte para que una textura con el color de la paleta salga del color que elija el usuario:
 * color elegido / color base, canal a canal (en lineal). Con el color por defecto es blanco.
 */
export function tint(user: string, base: string): Color {
  const u = new Color(user);
  const b = new Color(base);
  return new Color(u.r / Math.max(b.r, 1e-3), u.g / Math.max(b.g, 1e-3), u.b / Math.max(b.b, 1e-3));
}

/** En planta, lo que está en alto se ve en semitransparente para no tapar el suelo. */
export const planOpacity = (item: Item) => (item.y >= 200 ? 0.3 : item.clearanceBelow ? 0.45 : 1);
