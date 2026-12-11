import { describe, expect, it } from 'vitest';
import { importProject, migrateFromPrototype } from './migrate';
import { defaultProject } from './room-defaults';

// Resumen del estado inicial del prototipo (myRoom), tal como lo copia "Copiar diseño".
const proto = {
  W: 193,
  L: 336,
  H: 250,
  cWall: '#c9cbd0',
  cWall2: '#2f5a9e',
  zH: 110,
  cFloor: '#c9a77c',
  items: [
    {
      id: 1,
      type: 'ventana',
      n: 'Ventana',
      w: 80,
      d: 8,
      h: 97,
      y: 103,
      c: '#8fd0ee',
      x: 72,
      z: 0,
      r: 0,
      wall: 'N',
      mount: false,
      own: true,
      lock: true,
    },
    {
      id: 2,
      type: 'puerta',
      n: 'Puerta',
      w: 80,
      d: 8,
      h: 203,
      y: 0,
      c: '#8a5f3c',
      x: 276,
      z: 0,
      r: 0,
      wall: 'O',
      mount: false,
      open: 'batiente',
      hinge: 'a',
      own: true,
      lock: true,
    },
    {
      id: 3,
      type: 'pilar',
      n: 'Pilar',
      w: 20,
      d: 26,
      h: 250,
      y: 0,
      x: 183,
      z: 323,
      r: 0,
      own: true,
      lock: true,
    },
    {
      id: 4,
      type: 'viga',
      n: 'Viga del techo',
      w: 336,
      d: 20,
      h: 25,
      y: 225,
      x: 183,
      z: 168,
      r: 90,
      own: true,
      lock: true,
    },
    {
      id: 5,
      type: 'cama',
      n: 'Cama',
      w: 96,
      d: 196,
      h: 50,
      y: 0,
      c: '#24468a',
      x: 145,
      z: 98,
      r: 0,
      cabecero: false,
      own: true,
    },
    {
      id: 16,
      type: 'tele',
      n: 'Tele',
      w: 100,
      d: 6,
      h: 58,
      y: 110,
      x: 105,
      wall: 'O',
      mount: true,
      own: true,
    },
    { id: 17, type: 'tv', n: 'Tele vieja', w: 60, d: 10, h: 40, y: 0, x: 20, z: 20, r: 450 },
  ],
  store: [
    {
      id: 21,
      type: 'litera',
      n: 'Cama alta (litera)',
      w: 204,
      d: 95,
      h: 180,
      y: 0,
      under: 140,
      own: true,
    },
  ],
};

describe('migrateFromPrototype', () => {
  const p = migrateFromPrototype(proto);
  const def = defaultProject();

  it('pasa la habitación con las mismas medidas', () => {
    expect(p.room.width).toBe(193);
    expect(p.room.length).toBe(336);
    expect(p.room.wainscotHeight).toBe(110);
  });
  it('separa pilar y viga como estructuras y gira la viga', () => {
    const beam = p.room.structures.find((s) => s.kind === 'beam')!;
    const defBeam = def.room.structures.find((s) => s.kind === 'beam')!;
    expect({ ...beam, id: '' }).toEqual({ ...defBeam, id: '' });
  });
  it('pasa puerta y ventana a aberturas, con la pared O como W', () => {
    const door = p.openings.find((o) => o.kind === 'door')!;
    expect(door.wall).toBe('W');
    expect(door.hinge).toBe('start');
    expect(door.swing).toBe('inward');
    const { id: _a, ...d1 } = door;
    const { id: _b, ...d2 } = def.openings.find((o) => o.kind === 'door')!;
    expect(d1).toEqual(d2);
  });
  it('convierte objetos de pared, tv antigua y giros raros', () => {
    const items = p.layouts[0].placed;
    expect(items.find((i) => i.name === 'Tele')!.placement).toEqual({
      mode: 'wall',
      wall: 'W',
      along: 105,
    });
    const old = items.find((i) => i.name === 'Tele vieja')!;
    expect(old.catalogId).toBe('monitor');
    expect(old.placement).toMatchObject({ rotation: 90 });
    expect(items.find((i) => i.name === 'Cama')!.variant).toEqual({ headboard: false });
  });
  it('lleva la litera guardada con su hueco y sus patas', () => {
    const l = p.layouts[0].stored[0];
    expect(l.clearanceBelow).toBe(140);
    expect(l.obstacles).toHaveLength(6);
  });
});

describe('importProject', () => {
  it('acepta un proyecto propio', () => {
    const d = defaultProject();
    expect(importProject(JSON.parse(JSON.stringify(d)))).toEqual(d);
  });
  it('acepta el prototipo', () => {
    expect(importProject(proto)?.room.width).toBe(193);
  });
  it('rechaza basura', () => {
    expect(importProject({ foo: 1 })).toBeNull();
    expect(importProject(null)).toBeNull();
  });
});

describe('esquema v2', () => {
  it('un proyecto v1 gana LED, banda roja y línea de remate', () => {
    const v1 = defaultProject();
    const old = {
      ...v1,
      schemaVersion: 1,
      room: { ...v1.room, leds: undefined, wainscotColors: undefined, trimColor: undefined },
    };
    const p = importProject(JSON.parse(JSON.stringify(old)))!;
    expect(p.schemaVersion).toBe(3);
    expect(p.room.leds?.mode).toBe('photos');
    expect(p.room.wainscotColors?.N).toBe('#bf3038');
    expect(p.room.trimColor).toBe('#2f6db5');
  });
});
