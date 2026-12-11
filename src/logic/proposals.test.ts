import { describe, expect, it } from 'vitest';
import { defaultProject } from '../model/room-defaults';
import { bodiesOf, findClashes, itemsUnder } from './collisions';
import { doorChecks } from './clearance';
import { proposeLayouts } from './proposals';

describe('propuestas de distribución', () => {
  const p = defaultProject();
  const l = p.layouts[0];
  const t0 = Date.now();
  const props = proposeLayouts(p.room, p.openings, l.placed, l.stored);
  const ms = Date.now() - t0;

  it('encuentra varias y tarda poco', () => {
    console.log(`${props.length} propuestas en ${ms} ms`);
    for (const pr of props) console.log(pr.score, pr.title, '|', pr.notes.join(' | '));
    expect(props.length).toBeGreaterThanOrEqual(3);
    expect(ms).toBeLessThan(15000);
  });

  it('cada una: cama debajo de la cama alta, dos mesas con silla, puerta libre', () => {
    for (const pr of props) {
      const bodies = bodiesOf(p.room, p.openings, pr.placed);
      const loft = pr.placed.find((i) => i.catalogId === 'litera')!;
      const under = itemsUnder(
        bodies.find((b) => b.id === loft.id)!,
        bodies,
      );
      expect(under.map((b) => b.name)).toContain('Cama');
      expect(pr.placed.filter((i) => i.catalogId === 'escritorio')).toHaveLength(2);
      expect(pr.placed.filter((i) => i.catalogId === 'silla')).toHaveLength(2);
      expect(doorChecks(p.room, p.openings, bodies).every((d) => d.angle === 90)).toBe(true);
      // ningún choque (la silla metida bajo su mesa no cuenta)
      expect([...findClashes(bodies).keys()]).toEqual([]);
      // nada se pierde: todo lo que había sigue colocado o guardado
      const ids = new Set([...pr.placed, ...pr.stored].map((i) => i.id));
      for (const i of [...l.placed, ...l.stored]) expect(ids.has(i.id), i.name).toBe(true);
    }
  });

  it('primero las que meten más muebles de suelo', () => {
    const floorCount = (pr: (typeof props)[number]) =>
      pr.placed.filter((i) => i.placement.mode === 'floor').length;
    for (let k = 1; k < props.length; k++)
      expect(floorCount(props[k - 1])).toBeGreaterThanOrEqual(floorCount(props[k]));
    // la mejor coloca las dos estanterías
    const names = props[0].placed.map((i) => i.name);
    expect(names).toContain('Estantería alta');
    expect(names).toContain('Estantería de la Play');
  });
});
