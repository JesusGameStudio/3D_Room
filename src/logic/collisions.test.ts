import { describe, expect, it } from 'vitest';
import { makeItem } from '../model/catalog';
import { defaultOpenings, defaultPlaced, defaultRoom, defaultStored } from '../model/room-defaults';
import type { Item, Opening } from '../model/types';
import {
  bodiesOf,
  clampItem,
  clash,
  findClashes,
  itemBody,
  itemNotes,
  itemsUnder,
  openingBody,
  overlap,
} from './collisions';
import { extent, itemFootprint, openingFootprint, type Poly } from './geometry';

const room = defaultRoom();
const sq = (x: number, z: number, s: number): Poly => [
  [x, z],
  [x + s, z],
  [x + s, z + s],
  [x, z + s],
];
const floorItem = (
  cat: string,
  x: number,
  z: number,
  extra: Partial<Item> = {},
  rotation: 0 | 90 | 180 | 270 = 0,
) => makeItem(cat, { placement: { mode: 'floor', x, z, rotation }, ...extra });

describe('overlap (SAT)', () => {
  it('detecta solapes y mide la profundidad', () => {
    expect(overlap(sq(0, 0, 10), sq(5, 0, 10))).toBeCloseTo(5);
  });
  it('no cuenta lo que solo se toca', () => {
    expect(overlap(sq(0, 0, 10), sq(10, 0, 10))).toBe(0);
    expect(overlap(sq(0, 0, 10), sq(9.6, 0, 10))).toBe(0); // menos que la tolerancia
  });
  it('separa por el eje diagonal de un rombo', () => {
    const diamond: Poly = [
      [5, 0],
      [10, 5],
      [5, 10],
      [0, 5],
    ];
    expect(overlap(diamond, sq(8.5, 8.5, 5))).toBe(0);
    expect(overlap(diamond, sq(6, 6, 5))).toBeGreaterThan(0);
  });
});

describe('geometría', () => {
  it('un objeto girado 90° intercambia ancho y fondo en planta', () => {
    const e = extent(itemFootprint(floorItem('estanteria', 100, 100, {}, 90), room));
    expect(e.maxX - e.minX).toBeCloseTo(30);
    expect(e.maxZ - e.minZ).toBeCloseTo(80);
  });
  it('los objetos de pared quedan pegados a su pared', () => {
    const tele = makeItem('tele', { placement: { mode: 'wall', wall: 'E', along: 100 } });
    const e = extent(itemFootprint(tele, room));
    expect(e.maxX).toBeCloseTo(room.width);
    expect(e.maxX - e.minX).toBeCloseTo(tele.d);
  });
  it('el arco de la puerta es un sector de radio igual al ancho', () => {
    const door = defaultOpenings().find((o) => o.kind === 'door')!;
    const e = extent(openingFootprint(door, room));
    expect(e.minX).toBeCloseTo(0);
    expect(e.maxX).toBeCloseTo(80);
    expect(e.minZ).toBeCloseTo(236);
    expect(e.maxZ).toBeCloseTo(316);
  });
});

describe('choques', () => {
  it('dos muebles en el mismo sitio chocan', () => {
    const a = itemBody(floorItem('escritorio', 60, 60), room);
    const b = itemBody(floorItem('comoda', 80, 60), room);
    expect(clash(a, b)).not.toBeNull();
  });
  it('si no coinciden en altura no chocan', () => {
    const desk = itemBody(floorItem('escritorio', 60, 60), room);
    const fan = itemBody(floorItem('ventilador', 60, 60), room);
    expect(clash(desk, fan)).toBeNull();
  });
  it('la alfombra no choca con nada', () => {
    const rug = itemBody(floorItem('alfombra', 90, 90), room);
    const sofa = itemBody(floorItem('sofa', 90, 90), room);
    expect(clash(rug, sofa)).toBeNull();
  });
  it('el pilar y la viga no chocan entre sí', () => {
    const clashes = findClashes(bodiesOf(room, [], []));
    expect(clashes.size).toBe(0);
  });

  describe('cama bajo la litera', () => {
    const litera = defaultStored()[0];
    const loft = {
      ...litera,
      placement: { mode: 'floor' as const, x: 100, z: 100, rotation: 0 as const },
    };
    it('una cama que cabe debajo solo choca con las patas', () => {
      const bed = floorItem('cama', 100, 100, { w: 90, d: 80, h: 50 }, 0);
      const lb = itemBody(loft, room);
      expect(clash(lb, itemBody(bed, room))).toBeNull();
      expect(itemsUnder(lb, [lb, itemBody(bed, room)])).toHaveLength(1);
      // pegada a una pata
      const bed2 = floorItem('cama', 100 - 102 + 10, 100, { w: 30, d: 95, h: 50 });
      const c = clash(itemBody(bed2, room), lb);
      expect(c?.underneath).toBe(true);
    });
    it('algo más alto que el hueco choca con la litera entera', () => {
      const tall = floorItem('armario', 100, 100, { w: 60, d: 40, h: 150 });
      const c = clash(itemBody(loft, room), itemBody(tall, room));
      expect(c?.underneath).toBe(false);
    });
  });

  describe('puerta contra estantería', () => {
    const door = defaultOpenings().find((o) => o.kind === 'door')!;
    it('una estantería dentro del arco choca con la puerta', () => {
      const shelf = floorItem('estanteria', 40, 270, {}, 90);
      expect(clash(openingBody(door, room), itemBody(shelf, room))).not.toBeNull();
    });
    it('fuera del arco no choca', () => {
      const shelf = floorItem('estanteria', 40, 180, {}, 90);
      expect(clash(openingBody(door, room), itemBody(shelf, room))).toBeNull();
    });
    it('una puerta plegable no ocupa el arco', () => {
      const folding: Opening = { ...door, swing: 'folding' };
      const shelf = floorItem('estanteria', 40, 270, {}, 90);
      expect(clash(openingBody(folding, room), itemBody(shelf, room))).toBeNull();
    });
  });
});

describe('meter dentro de la habitación', () => {
  it('un mueble que se sale vuelve dentro', () => {
    const out = clampItem(floorItem('escritorio', -50, 400), room);
    const e = extent(itemFootprint(out, room));
    expect(e.minX).toBeGreaterThanOrEqual(0);
    expect(e.maxZ).toBeLessThanOrEqual(room.length);
  });
  it('un objeto de pared que se sale de la pared vuelve dentro', () => {
    const t = makeItem('tele', { placement: { mode: 'wall', wall: 'N', along: 180 }, y: 240 });
    const c = clampItem(t, room);
    expect(c.placement.mode === 'wall' && c.placement.along).toBe(room.width - t.w / 2);
    expect(c.y).toBe(room.height - t.h);
  });
  it('avisa si no cabe', () => {
    const huge = floorItem('armario', 100, 100, { w: 250 });
    expect(itemNotes(huge, room, undefined)).toContain('No cabe en la habitación');
  });
});

describe('tu habitación por defecto', () => {
  it('tiene las medidas del prototipo', () => {
    expect([room.width, room.length, room.height, room.wainscotHeight]).toEqual([
      193, 336, 250, 110,
    ]);
  });
  it('todos los muebles están dentro y no cambian al meterlos', () => {
    for (const i of defaultPlaced()) expect(clampItem(i, room).placement).toEqual(i.placement);
  });
  it('solo choca lo mismo que en el prototipo: el arco de la puerta', () => {
    const items = defaultPlaced();
    const clashes = findClashes(bodiesOf(room, defaultOpenings(), items));
    const names = (id: string) => [...(clashes.get(id) ?? [])].map((c) => c.otherName).sort();
    expect(names('puerta')).toEqual([
      'Baldas de figuras',
      'Escritorio blanco',
      'Estantería de la Play',
    ]);
    expect(clashes.size).toBe(4);
  });
});
