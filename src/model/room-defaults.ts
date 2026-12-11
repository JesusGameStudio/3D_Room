import { makeItem, newId } from './catalog';
import type { Item, LedConfig, Opening, Project, Room, WallId } from './types';
import { SCHEMA_VERSION } from './types';

// Tu habitación, con las mismas medidas que el prototipo.
// x = desde la pared W (puerta) · z = desde la pared N (ventana).

const own = { owned: true };
const floor = (x: number, z: number, rotation: 0 | 90 | 180 | 270 = 0) => ({
  placement: { mode: 'floor' as const, x, z, rotation },
});
const onWall = (wall: WallId, along: number) => ({
  placement: { mode: 'wall' as const, wall, along },
});

export function defaultLeds(): LedConfig {
  return {
    mode: 'photos',
    color: '#7f5fff',
    walls: { N: true, S: true, E: true, W: true },
    drops: { NW: true, NE: true, SW: true, SE: true },
    dropTo: 80,
  };
}

export function defaultRoom(): Room {
  return {
    width: 193,
    length: 336,
    height: 250,
    wallColor: '#d0cac7',
    wainscotColor: '#2d5b99',
    wainscotHeight: 110,
    floorColor: '#cba683',
    wainscotColors: { N: '#bf3038' },
    trimColor: '#2f6db5',
    trimHeight: 225,
    ceilingColor: '#c9cbd0',
    leds: defaultLeds(),
    structures: [
      // Pilar en la esquina pared de la cama (E) / pared del fondo (S)
      { id: 'pilar', kind: 'pillar', name: 'Pilar', x: 183, z: 323, w: 20, d: 26, y: 0, h: 250 },
      // Viga a lo largo de la pared de la cama, de 225 a 250 cm y 20 cm de fondo
      {
        id: 'viga',
        kind: 'beam',
        name: 'Viga del techo',
        x: 183,
        z: 168,
        w: 20,
        d: 336,
        y: 225,
        h: 25,
      },
    ],
  };
}

export function defaultOpenings(): Opening[] {
  return [
    // Ventana fija: pared N, a 32 cm de la esquina, 80 × 97, desde 103 cm
    {
      id: 'ventana',
      kind: 'window',
      name: 'Ventana',
      wall: 'N',
      along: 72,
      width: 80,
      height: 97,
      sill: 103,
      color: '#8fd0ee',
    },
    // Puerta: pared W, 80 cm, a 20 cm de la esquina del fondo, abre hacia dentro
    {
      id: 'puerta',
      kind: 'door',
      name: 'Puerta',
      wall: 'W',
      along: 276,
      width: 80,
      height: 203,
      sill: 0,
      color: '#8a5f3c',
      swing: 'inward',
      hinge: 'start',
    },
  ];
}

export function defaultPlaced(): Item[] {
  return [
    makeItem('cama', { ...own, ...floor(145, 98), variant: { headboard: false } }),
    makeItem('estanteria', { ...own, name: 'Estantería alta', ...floor(178, 236, 90) }),
    makeItem('estanteria', {
      ...own,
      name: 'Estante de figuras',
      ...onWall('E', 167),
      y: 140,
      w: 55,
      d: 20,
      h: 75,
    }),
    makeItem('cuadro', {
      ...own,
      name: 'Cuadro tríptico',
      ...onWall('E', 85),
      y: 140,
      w: 90,
      h: 55,
      color: '#4f5f9e',
    }),
    makeItem('escritorio', {
      ...own,
      name: 'Escritorio blanco',
      ...floor(115, 306, 180),
      w: 110,
      d: 60,
    }),
    makeItem('monitor', { ...own, ...floor(110, 325, 180), w: 60, d: 12, h: 38, y: 82 }),
    makeItem('baldas', { ...own, name: 'Baldas de figuras', ...onWall('S', 115) }),
    // En el prototipo z = 319.5; se redondea a 319 para guardar cm enteros
    makeItem('cubos', {
      ...own,
      name: 'Estantería de la Play',
      ...floor(30, 319, 180),
      w: 60,
      d: 33,
      h: 130,
    }),
    makeItem('caja', {
      ...own,
      name: 'Aire acondicionado',
      ...onWall('S', 35),
      y: 190,
      w: 55,
      d: 20,
      h: 22,
      color: '#f2f2f2',
    }),
    makeItem('escritorio', {
      ...own,
      name: 'Escritorio pequeño',
      ...floor(45, 25),
      w: 90,
      d: 50,
      h: 72,
      color: '#c8553d',
    }),
    makeItem('silla', { ...own, ...floor(45, 85, 180) }),
    makeItem('tele', { ...own, name: 'Tele', ...onWall('W', 105) }),
    makeItem('cuadro', {
      ...own,
      name: 'Póster mariposas',
      ...onWall('W', 172),
      w: 30,
      h: 50,
      y: 100,
      color: '#efe7d2',
    }),
    makeItem('cuadro', {
      ...own,
      name: 'Póster Goku',
      ...onWall('W', 206),
      w: 30,
      h: 105,
      y: 95,
      color: '#7cc4e8',
    }),
    makeItem('cuadro', {
      ...own,
      name: 'Póster',
      ...onWall('N', 140),
      w: 40,
      h: 55,
      y: 110,
      color: '#c9a443',
    }),
    // En el prototipo x = 96.5 (el centro); se redondea a 97
    makeItem('ventilador', { ...own, ...floor(97, 168) }),
  ];
}

export function defaultStored(): Item[] {
  return [
    makeItem('litera', { ...own, name: 'Cama alta (litera)', clearanceBelow: 140 }),
    makeItem('escritorio', {
      ...own,
      name: 'Mesa de la litera',
      w: 194,
      d: 40,
      h: 75,
      color: '#2b2b2e',
    }),
  ];
}

export function defaultProject(): Project {
  const layoutId = newId('l');
  return {
    schemaVersion: SCHEMA_VERSION,
    id: newId('p'),
    name: 'Mi habitación',
    room: defaultRoom(),
    openings: defaultOpenings(),
    layouts: [{ id: layoutId, name: 'Actual', placed: defaultPlaced(), stored: defaultStored() }],
    activeLayout: layoutId,
  };
}
