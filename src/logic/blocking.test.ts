import { describe, expect, it } from 'vitest';
import { makeItem } from '../model/catalog';
import { defaultLeds, defaultRoom } from '../model/room-defaults';
import type { Item, Rotation } from '../model/types';
import { moveFloor, solidsFor } from './blocking';
import { bodiesOf, findClashes } from './collisions';
import { ledRuns } from './leds';

const room = defaultRoom();
const at = (cat: string, x: number, z: number, rotation: Rotation = 0, extra: Partial<Item> = {}) =>
  makeItem(cat, { placement: { mode: 'floor', x, z, rotation }, ...extra });

describe('arrastrar sin atravesar', () => {
  it('se para al tocar otro mueble aunque el puntero salte al otro lado', () => {
    const a = at('comoda', 50, 100); // 80 × 45
    const b = at('comoda', 50, 200);
    const to = moveFloor(a, room, solidsFor(a, room, [a, b]), 50, 300);
    // b ocupa z 177.5..222.5; a (45 de fondo) se queda pegado antes
    expect(to.z).toBeLessThanOrEqual(155);
    expect(to.z).toBeGreaterThan(140);
  });
  it('resbala a lo largo de lo que toca', () => {
    const a = at('comoda', 50, 100);
    const b = at('comoda', 50, 160);
    const to = moveFloor(a, room, solidsFor(a, room, [a, b]), 140, 150);
    expect(to.x).toBeGreaterThan(130);
  });
  it('no atraviesa el pilar ni sale de la habitación', () => {
    const a = at('mesilla', 150, 250);
    const to = moveFloor(a, room, solidsFor(a, room, [a]), 190, 340);
    const moved = { ...a, placement: { ...a.placement, ...to } } as Item;
    expect(findClashes(bodiesOf(room, [], [moved])).size).toBe(0);
    expect(to.x).toBeLessThanOrEqual(room.width - 22);
  });
  it('si ya estaba metido en algo, puede salir', () => {
    const a = at('comoda', 50, 100);
    const b = at('comoda', 50, 120);
    const to = moveFloor(a, room, solidsFor(a, room, [a, b]), 50, 20);
    expect(to.z).toBeLessThan(80);
  });
});

describe('silla bajo la mesa', () => {
  const desk = at('escritorio', 96, 30); // 120 × 60, frente hacia z+ (z 0..60)
  const chair = (z: number, rotation: Rotation) => at('silla', 96, z, rotation);
  const clashes = (c: Item) => findClashes(bodiesOf(room, [], [desk, c])).size > 0;
  it('de frente entra hasta el respaldo', () => {
    // silla mirando a la mesa (gira 180): su frente da a z−
    expect(clashes(chair(60 + 31 - 40, 180))).toBe(false);
    expect(clashes(chair(60 + 31 - 56, 180))).toBe(true);
  });
  it('de espaldas no entra', () => {
    expect(clashes(chair(60 + 31 - 20, 0))).toBe(true);
  });
});

describe('LED al doblar la viga', () => {
  it('la pared de la ventana sigue bajo la viga hasta la esquina y baja desde ahí', () => {
    const runs = ledRuns(room, defaultLeds());
    const ext = runs.find((r) => r.wall === 'N' && r.from[1] === 224);
    expect(ext?.from[0]).toBe(172);
    expect(ext?.to[0]).toBe(room.width - 1);
    const drop = runs.find((r) => r.kind === 'drop' && r.corner === 'NE');
    expect(drop?.from[0]).toBe(room.width - 1);
    // en la esquina del pilar no
    expect(runs.some((r) => r.wall === 'S' && r.from[1] === 224)).toBe(false);
  });
});
