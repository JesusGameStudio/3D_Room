import { describe, expect, it } from 'vitest';
import { makeItem } from '../model/catalog';
import { defaultRoom } from '../model/room-defaults';
import type { Item } from '../model/types';
import { extent, itemFootprint } from './geometry';
import {
  applyPatch,
  duplicateOf,
  nearestWall,
  nudge,
  resizeFloor,
  resizeWall,
  rotateItem,
} from './items';
import { snapFloor, snapStep, snapWallAlong } from './snapping';

const room = defaultRoom();
const floorItem = (
  x: number,
  z: number,
  extra: Partial<Item> = {},
  rotation: 0 | 90 | 180 | 270 = 0,
) => makeItem('comoda', { placement: { mode: 'floor', x, z, rotation }, ...extra }); // 80 × 45
const ext = (i: Item) => extent(itemFootprint(i, room));

describe('imán de rejilla', () => {
  it('redondea a 5 cm, o a 1 cm con Shift', () => {
    expect(snapStep(103, 5)).toBe(105);
    expect(snapStep(102, 5)).toBe(100);
    expect(snapStep(102.4, 1)).toBe(102);
  });
  it('sin nada cerca, usa la rejilla', () => {
    const r = snapFloor(floorItem(0, 0), room, [], 98, 152, 5);
    expect([r.x, r.z, r.guides.length]).toEqual([100, 150, 0]);
  });
});

describe('encaje de bordes', () => {
  it('se pega a la pared con su guía', () => {
    // borde izquierdo en 42 - 40 = 2 cm de la pared W
    const r = snapFloor(floorItem(0, 0), room, [], 42, 152, 5);
    expect(r.x).toBe(40);
    expect(r.guides).toEqual([{ axis: 'x', at: 0, from: 0, to: room.length }]);
  });
  it('alinea el borde con el de otro mueble', () => {
    const other = ext(floorItem(100, 50)); // x 60..140, z 27.5..72.5
    const r = snapFloor(floorItem(0, 0), room, [other], 102, 200, 5);
    expect(r.x).toBe(100); // bordes alineados con el otro
    expect(r.guides[0]).toMatchObject({ axis: 'x', at: 60 });
    expect(r.guides[0].from).toBeCloseTo(27.5);
  });
  it('se pone pegado al lado de otro mueble', () => {
    const other = ext(floorItem(100, 100)); // x 60..140
    const r = snapFloor(floorItem(0, 0), room, [other], 182, 250, 5);
    expect(r.x).toBe(180); // su borde izquierdo (140) toca el derecho del otro
  });
  it('en la pared encaja con las esquinas y con los vecinos', () => {
    const a = makeItem('cuadro', { placement: { mode: 'wall', wall: 'E', along: 100 } }); // 50 de ancho
    const b = makeItem('cuadro', { placement: { mode: 'wall', wall: 'E', along: 0 } });
    expect(snapWallAlong(b, [a], 336, 27, 5)).toBe(25); // esquina
    expect(snapWallAlong(b, [a], 336, 148, 5)).toBe(150); // al lado de a (125)
    expect(snapWallAlong(b, [a], 336, 200, 5)).toBe(200); // rejilla
  });
});

describe('estirar', () => {
  it('estira por +x sin mover el lado opuesto', () => {
    const i = floorItem(100, 100);
    const n = applyPatch(i, resizeFloor(i, '+x', 160, 100, 5));
    expect(n.w).toBe(100);
    expect(ext(n).minX).toBeCloseTo(60);
    expect(ext(n).maxX).toBeCloseTo(160);
  });
  it('estira por +z en un mueble girado', () => {
    const i = floorItem(100, 100, {}, 90); // en planta: 45 en x, 80 en z
    const before = ext(i);
    // girado 90°, su frente (+z local) mira hacia -x
    const n = applyPatch(i, resizeFloor(i, '+z', 27, 100, 5));
    expect(n.d).toBe(95);
    expect(ext(n).maxX).toBeCloseTo(before.maxX);
    expect(ext(n).minX).toBeCloseTo(27.5);
  });
  it('no baja de 5 cm', () => {
    const i = floorItem(100, 100);
    expect(resizeFloor(i, '+x', -500, 100, 5).w).toBe(5);
  });
  it('estira objetos de pared a lo largo y en altura', () => {
    const t = makeItem('tele', { placement: { mode: 'wall', wall: 'W', along: 100 }, y: 110 }); // 100 × 58
    expect(resizeWall(t, 'aR', 170, null, 5)).toMatchObject({ w: 120, placement: { along: 110 } });
    expect(resizeWall(t, 'aL', 30, null, 5)).toMatchObject({ w: 120, placement: { along: 90 } });
    expect(resizeWall(t, 'yT', 0, 200, 5)).toEqual({ h: 90 });
    expect(resizeWall(t, 'yB', 0, 100, 5)).toEqual({ y: 100, h: 68 });
    expect(resizeWall(t, 'yT', 0, null, 5)).toEqual({}); // en planta no hay altura
  });
  it('al estirar la litera se recolocan sus patas', () => {
    const l = makeItem('litera', { placement: { mode: 'floor', x: 100, z: 100, rotation: 0 } });
    const n = applyPatch(l, resizeFloor(l, '+x', 220, 100, 5));
    expect(n.w).toBe(220);
    expect(Math.max(...n.obstacles!.map((o) => o.x))).toBeCloseTo(220 / 2 - 2.5);
  });
});

describe('otras acciones', () => {
  it('gira 90° y no gira lo bloqueado ni lo de pared', () => {
    expect(rotateItem(floorItem(100, 100, {}, 270))).toMatchObject({ placement: { rotation: 0 } });
    expect(rotateItem(floorItem(100, 100, { locked: true }))).toBeNull();
    expect(rotateItem(makeItem('tele'))).toBeNull();
  });
  it('la pared más cercana a un punto', () => {
    expect(nearestWall(room, 10, 150)).toEqual({ wall: 'W', along: 150 });
    expect(nearestWall(room, 100, 330)).toEqual({ wall: 'S', along: 100 });
  });
  it('las flechas mueven en planta y en la pared', () => {
    expect(nudge(floorItem(100, 100), room, 10, -1)).toMatchObject({
      placement: { x: 110, z: 99 },
    });
    const t = makeItem('tele', { placement: { mode: 'wall', wall: 'N', along: 100 }, y: 110 });
    expect(nudge(t, room, 1, -10)).toMatchObject({ y: 120, placement: { along: 101 } });
  });
  it('duplica lo del catálogo pero no tus muebles', () => {
    const i = floorItem(100, 100);
    expect(duplicateOf(i, 'x')).toMatchObject({ id: 'x', placement: { x: 120, z: 120 } });
    expect(duplicateOf({ ...i, owned: true }, 'x')).toBeNull();
  });
});
