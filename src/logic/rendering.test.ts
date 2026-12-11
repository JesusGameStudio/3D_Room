import { describe, expect, it } from 'vitest';
import { defaultLeds, defaultOpenings, defaultRoom } from '../model/room-defaults';
import { ledPoints, ledRuns } from './leds';
import { beamAlong, clipY, roomWallPieces, wallPieces } from './walls';

const room = defaultRoom();
const area = (rs: { a0: number; a1: number; y0: number; y1: number }[]) =>
  rs.reduce((s, r) => s + (r.a1 - r.a0) * (r.y1 - r.y0), 0);

describe('paredes con huecos', () => {
  it('una pared sin huecos es un solo trozo', () => {
    expect(wallPieces(193, 250, [])).toEqual([{ a0: 0, a1: 193, y0: 0, y1: 250 }]);
  });
  it('la ventana deja trozo a los lados, debajo y encima', () => {
    const p = wallPieces(193, 250, [{ a0: 32, a1: 112, y0: 103, y1: 200 }]);
    expect(p).toHaveLength(4);
    expect(area(p)).toBeCloseTo(193 * 250 - 80 * 97);
  });
  it('la puerta llega al suelo: no hay trozo debajo', () => {
    const p = roomWallPieces(room, defaultOpenings()).W;
    expect(area(p)).toBeCloseTo(336 * 250 - 80 * 203);
    expect(p.some((r) => r.y0 === 0 && r.a0 >= 236 && r.a1 <= 316)).toBe(false);
  });
  it('recorta por alturas para el zócalo', () => {
    const p = wallPieces(193, 250, [{ a0: 32, a1: 112, y0: 103, y1: 200 }]);
    expect(area(clipY(p, 0, 110))).toBeCloseTo(193 * 110 - 80 * 7);
  });
});

describe('LED', () => {
  const runs = ledRuns(room, defaultLeds());
  it('detecta la viga de la pared de la cama', () => {
    expect(beamAlong(room, 'E')?.id).toBe('viga');
    expect(beamAlong(room, 'W')).toBeUndefined();
  });
  it('en la pared de la cama va por el borde inferior de la viga', () => {
    const e = runs.find((r) => r.wall === 'E')!;
    expect(e.from[0]).toBe(172);
    expect(e.from[1]).toBe(224);
  });
  it('en las demás, a 1 cm del techo y de la pared', () => {
    const n = runs.find((r) => r.wall === 'N')!;
    expect(n.from).toEqual([1, 249, 1]);
    expect(n.to).toEqual([172, 249, 1]);
  });
  it('une los tramos a distinta altura y baja por las esquinas', () => {
    expect(runs.filter((r) => r.kind === 'join')).toHaveLength(2); // NE y SE
    const drops = runs.filter((r) => r.kind === 'drop');
    expect(drops).toHaveLength(4);
    expect(drops.every((d) => d.to[1] === 80)).toBe(true);
  });
  it('apagar una pared quita su tramo y sus uniones', () => {
    const r = ledRuns(room, { ...defaultLeds(), walls: { N: true, S: true, W: true, E: false } });
    expect(r.some((x) => x.wall === 'E' || x.kind === 'join')).toBe(false);
  });
  it('60 LED por metro', () => {
    const n = runs.find((r) => r.wall === 'N')!;
    const pts = ledPoints([n]);
    expect(pts).toHaveLength(Math.round(1.71 * 60));
  });
});
