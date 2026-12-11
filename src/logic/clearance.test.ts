import { describe, expect, it } from 'vitest';
import { makeItem } from '../model/catalog';
import { defaultOpenings, defaultRoom } from '../model/room-defaults';
import type { Item } from '../model/types';
import { bodiesOf, itemBody, itemNotes } from './collisions';
import { doorChecks, narrowPassages, windowBlockers } from './clearance';

const room = defaultRoom();
const openings = defaultOpenings();
const at = (
  cat: string,
  x: number,
  z: number,
  extra: Partial<Item> = {},
  rotation: 0 | 90 | 180 | 270 = 0,
) => makeItem(cat, { placement: { mode: 'floor', x, z, rotation }, ...extra });
const bodies = (items: Item[]) => bodiesOf({ ...room, structures: [] }, openings, items);

describe('puerta', () => {
  it('con la habitación vacía abre del todo', () => {
    expect(doorChecks(room, openings, bodies([]))[0].angle).toBe(90);
  });
  it('una estantería pegada a la pared de la puerta no la deja abrir', () => {
    const shelf = at('estanteria', 15, 260, {}, 90); // x 0..30, z 220..300
    expect(doorChecks(room, openings, bodies([shelf]))[0].angle).toBe(0);
  });
  it('una estantería en el arco la frena y dice cuánto abre', () => {
    // a media apertura del arco (bisagra en x 0, z 316)
    const shelf = at('estanteria', 65, 255, { w: 30, d: 30 });
    const c = doorChecks(room, openings, bodies([shelf]))[0];
    expect(c.angle).toBeLessThan(90);
    expect(c.angle).toBeGreaterThan(0);
    expect(c.blocker?.name).toBe('Estantería');
  });
  it('algo bajo el arco pero más alto que la puerta no la frena', () => {
    const fan = at('ventilador', 40, 290, { y: 205 });
    expect(doorChecks(room, openings, bodies([fan]))[0].angle).toBe(90);
  });
  it('una puerta plegable no se comprueba', () => {
    const folding = openings.map((o) =>
      o.kind === 'door' ? { ...o, swing: 'folding' as const } : o,
    );
    expect(doorChecks(room, folding, bodies([]))).toHaveLength(0);
  });
});

describe('ventana', () => {
  it('un armario delante la tapa', () => {
    const wardrobe = at('armario', 72, 35);
    expect(windowBlockers(room, openings, bodies([wardrobe]))[0].items.map((b) => b.name)).toEqual([
      'Armario',
    ]);
  });
  it('un escritorio bajo la ventana no la tapa', () => {
    const desk = at('escritorio', 72, 30, { h: 75 });
    expect(windowBlockers(room, openings, bodies([desk]))).toHaveLength(0);
  });
  it('lejos de la ventana no la tapa', () => {
    const wardrobe = at('armario', 72, 200);
    expect(windowBlockers(room, openings, bodies([wardrobe]))).toHaveLength(0);
  });
});

describe('pasos libres', () => {
  it('avisa de un paso de menos de 60 cm entre dos muebles', () => {
    const a = at('comoda', 50, 100); // x 10..90
    const b = at('comoda', 50, 200); // z 177.5..222.5; entre ambos 177.5 - 122.5 = 55
    const all = bodies([a, b]);
    const p = narrowPassages(
      all.find((x) => x.id === a.id)!,
      all,
      room,
    );
    expect(p).toContainEqual({ side: 'S', gap: 55, otherName: 'Cómoda' });
    expect(p).toContainEqual({ side: 'W', gap: 10, otherName: 'la pared' });
  });
  it('pegado (0 cm) no es un paso', () => {
    const a = at('comoda', 40, 100); // x 0..80
    const all = bodies([a]);
    expect(narrowPassages(all[all.length - 1], all, room).some((p) => p.side === 'W')).toBe(false);
  });
  it('lo que está en alto no cuenta', () => {
    const a = at('comoda', 96, 100);
    const fan = at('ventilador', 96, 170, { y: 205 });
    const all = bodies([a, fan]);
    expect(
      narrowPassages(
        all.find((x) => x.id === a.id)!,
        all,
        room,
      ).some((p) => p.otherName === 'Ventilador de techo'),
    ).toBe(false);
  });
});

describe('objeto que se sale de la pared', () => {
  it('avisa si es más ancho que la pared', () => {
    const t = makeItem('tele', { placement: { mode: 'wall', wall: 'N', along: 96 }, w: 250 });
    expect(itemNotes(t, room, undefined)).toContain('Es más ancho que la pared');
  });
  it('y si choca con la ventana de su pared', () => {
    const t = makeItem('tele', { placement: { mode: 'wall', wall: 'N', along: 72 }, y: 120 });
    const all = bodies([t]);
    const w = windowBlockers(room, openings, all);
    expect(w[0]?.items[0].id).toBe(itemBody(t, room).id);
  });
});
