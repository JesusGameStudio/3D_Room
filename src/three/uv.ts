import { BoxGeometry, PlaneGeometry } from 'three';

/**
 * Caja con las UV en metros: cada cara mide en UV lo que mide de verdad.
 * Así una textura con repeat = 1 / tamaño_real se ve a escala en cualquier pared.
 */
export function meterBox(w: number, h: number, d: number): BoxGeometry {
  const g = new BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  // orden de caras de BoxGeometry: +x, -x, +y, -y, +z, -z (4 vértices cada una)
  const size: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++)
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * size[f][0], uv.getY(i) * size[f][1]);
    }
  uv.needsUpdate = true;
  return g;
}

export function meterPlane(w: number, h: number): PlaneGeometry {
  const g = new PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  uv.needsUpdate = true;
  return g;
}
