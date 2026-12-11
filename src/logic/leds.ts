// Recorrido de la tira LED del techo. Funciones puras, en cm.
import type { Corner, LedConfig, Room, WallId } from '../model/types';
import { beamAlong } from './walls';

export type P3 = [number, number, number]; // x, y, z en cm

export interface LedRun {
  from: P3;
  to: P3;
  kind: 'wall' | 'join' | 'drop';
  wall?: WallId;
  corner?: Corner;
}

/** Separación de la tira respecto a la pared y al techo (cm). */
export const LED_INSET = 1;
/** LEDs por metro. */
export const LEDS_PER_M = 60;

/**
 * Tramos de la tira: uno por pared encendida, por la unión pared-techo a 1 cm, o por el
 * borde inferior de la viga si la pared tiene una. Si dos tramos se juntan a distinta
 * altura, se unen con un tramo vertical. Las bajadas van por las esquinas.
 */
export function ledRuns(room: Room, leds: LedConfig): LedRun[] {
  const H = room.height - LED_INSET;
  // línea de cada pared: posición fija (x o z) y altura
  const beams = {
    N: beamAlong(room, 'N'),
    S: beamAlong(room, 'S'),
    W: beamAlong(room, 'W'),
    E: beamAlong(room, 'E'),
  };
  const line: Record<WallId, { at: number; y: number }> = {
    N: beams.N
      ? { at: beams.N.z + beams.N.d / 2 + LED_INSET, y: beams.N.y - LED_INSET }
      : { at: LED_INSET, y: H },
    S: beams.S
      ? { at: beams.S.z - beams.S.d / 2 - LED_INSET, y: beams.S.y - LED_INSET }
      : { at: room.length - LED_INSET, y: H },
    W: beams.W
      ? { at: beams.W.x + beams.W.w / 2 + LED_INSET, y: beams.W.y - LED_INSET }
      : { at: LED_INSET, y: H },
    E: beams.E
      ? { at: beams.E.x - beams.E.w / 2 - LED_INSET, y: beams.E.y - LED_INSET }
      : { at: room.width - LED_INSET, y: H },
  };
  // esquinas: cruce de las líneas de las dos paredes
  const corner = (c: Corner): { x: number; z: number } => ({
    x: line[c[1] === 'W' ? 'W' : 'E'].at,
    z: line[c[0] === 'N' ? 'N' : 'S'].at,
  });
  const runs: LedRun[] = [];
  const wallEnds: Record<WallId, [Corner, Corner]> = {
    N: ['NW', 'NE'],
    S: ['SW', 'SE'],
    W: ['NW', 'SW'],
    E: ['NE', 'SE'],
  };
  for (const w of ['N', 'E', 'S', 'W'] as WallId[]) {
    if (!leds.walls[w]) continue;
    const [c0, c1] = wallEnds[w].map(corner);
    const y = line[w].y;
    runs.push({ from: [c0.x, y, c0.z], to: [c1.x, y, c1.z], kind: 'wall', wall: w });
  }
  // uniones verticales donde dos tramos encendidos llegan a distinta altura
  const at = (c: Corner): WallId[] =>
    (['N', 'S', 'W', 'E'] as WallId[]).filter((w) => wallEnds[w].includes(c));
  for (const c of ['NW', 'NE', 'SW', 'SE'] as Corner[]) {
    const [a, b] = at(c);
    if (!leds.walls[a] || !leds.walls[b] || Math.abs(line[a].y - line[b].y) < 0.5) continue;
    const p = corner(c);
    runs.push({
      from: [p.x, Math.max(line[a].y, line[b].y), p.z],
      to: [p.x, Math.min(line[a].y, line[b].y), p.z],
      kind: 'join',
      corner: c,
    });
  }
  // donde una pared sin viga llega a la viga de la otra, la tira dobla la viga: baja por su
  // cara (la unión de arriba) y sigue por debajo de la viga hasta la esquina de verdad
  // (salvo que ahí haya un pilar). La bajada de esa esquina sale de ahí.
  const realCorner: Partial<Record<Corner, { x: number; z: number }>> = {};
  for (const c of ['NW', 'NE', 'SW', 'SE'] as Corner[]) {
    const [a, b] = at(c); // a = N/S, b = W/E
    const p = corner(c);
    const real = {
      x: b === 'W' ? LED_INSET : room.width - LED_INSET,
      z: a === 'N' ? LED_INSET : room.length - LED_INSET,
    };
    const blocked = room.structures.some(
      (st) =>
        st.y < line[b].y &&
        Math.abs(st.x - real.x) < st.w / 2 + LED_INSET &&
        Math.abs(st.z - real.z) < st.d / 2 + LED_INSET,
    );
    if (blocked) continue;
    if (beams[b] && !beams[a] && leds.walls[a]) {
      const y = line[b].y;
      runs.push({ from: [p.x, y, p.z], to: [real.x, y, p.z], kind: 'wall', wall: a });
      realCorner[c] = { x: real.x, z: p.z };
    } else if (beams[a] && !beams[b] && leds.walls[b]) {
      const y = line[a].y;
      runs.push({ from: [p.x, y, p.z], to: [p.x, y, real.z], kind: 'wall', wall: b });
      realCorner[c] = { x: p.x, z: real.z };
    }
  }
  for (const c of ['NW', 'NE', 'SW', 'SE'] as Corner[]) {
    if (!leds.drops[c]) continue;
    const p = realCorner[c] ?? corner(c);
    const [a, b] = at(c);
    const top = Math.min(line[a].y, line[b].y);
    if (top > leds.dropTo)
      runs.push({ from: [p.x, top, p.z], to: [p.x, leds.dropTo, p.z], kind: 'drop', corner: c });
  }
  return runs;
}

export const runLength = (r: LedRun) =>
  Math.hypot(r.to[0] - r.from[0], r.to[1] - r.from[1], r.to[2] - r.from[2]);

/** Posiciones de cada LED a lo largo de los tramos (cm), con el tramo al que pertenecen. */
export function ledPoints(runs: LedRun[], perM = LEDS_PER_M): { p: P3; run: number; t: number }[] {
  const out: { p: P3; run: number; t: number }[] = [];
  runs.forEach((r, k) => {
    const n = Math.max(1, Math.round((runLength(r) / 100) * perM));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      out.push({ p: [0, 1, 2].map((j) => r.from[j] + (r.to[j] - r.from[j]) * t) as P3, run: k, t });
    }
  });
  return out;
}
