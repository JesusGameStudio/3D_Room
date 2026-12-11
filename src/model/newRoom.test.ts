import { describe, expect, it } from 'vitest';
import { importProject } from './migrate';
import { emptySpec, projectFromSpec, specProblems } from './newRoom';

describe('asistente de habitación nueva', () => {
  it('crea un proyecto válido desde cero', () => {
    const s = emptySpec();
    s.structures = [
      { kind: 'pillar', corner: 'SE', w: 20, d: 30 },
      { kind: 'beam', wall: 'E', depth: 25, thickness: 30 },
    ];
    const p = projectFromSpec(s);
    expect(importProject(JSON.parse(JSON.stringify(p)))).not.toBeNull();
    expect(p.openings.find((o) => o.kind === 'door')?.along).toBe(60);
    const pillar = p.room.structures[0];
    expect([pillar.x, pillar.z]).toEqual([290, 335]);
    const beam = p.room.structures[1];
    expect([beam.x, beam.y, beam.d]).toEqual([287.5, 220, 350]);
    expect(p.layouts[0].placed).toEqual([]);
  });
  it('avisa si una puerta no cabe en su pared', () => {
    const s = emptySpec();
    s.doors[0] = { ...s.doors[0], from: 260 };
    expect(specProblems(s)[0]).toMatch(/no cabe/);
  });
});
