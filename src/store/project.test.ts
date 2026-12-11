import { beforeEach, describe, expect, it } from 'vitest';
import { activeLayout, beginGesture, endGesture, useProject } from './project';

const placed = () => activeLayout(useProject.getState().project).placed;
const t = () => useProject.temporal.getState();

describe('gestos y deshacer', () => {
  beforeEach(() => {
    useProject.getState().reset();
    t().clear();
  });
  it('un arrastre con muchos pasos se deshace de una vez', () => {
    const id = placed().find(
      (i) => i.placement.mode === 'floor' && i.name === 'Silla de oficina',
    )!.id;
    const pos = () => placed().find((i) => i.id === id)!.placement;
    const start = pos();
    beginGesture();
    for (let x = 50; x <= 90; x += 10)
      useProject
        .getState()
        .updateItem(id, { placement: { mode: 'floor', x, z: 150, rotation: 0 } });
    endGesture();
    expect(pos()).toMatchObject({ x: 90, z: 150 });
    expect(t().pastStates).toHaveLength(1);
    t().undo();
    expect(pos()).toEqual(start);
    t().redo();
    expect(pos()).toMatchObject({ x: 90 });
  });
  it('un gesto sin cambios no deja paso en el historial', () => {
    beginGesture();
    endGesture();
    expect(t().pastStates).toHaveLength(0);
  });
  it('las guías y el menú no entran en el historial', () => {
    useProject.getState().setGuides([{ axis: 'x', at: 0, from: 0, to: 10 }]);
    useProject.getState().openMenu({ id: placed()[0].id, x: 0, y: 0 });
    expect(t().pastStates).toHaveLength(0);
  });
  it('duplicar solo copia lo añadido del catálogo', () => {
    const n = placed().length;
    useProject.getState().duplicateItem(placed()[0].id); // la cama es tuya
    expect(placed()).toHaveLength(n);
    useProject.getState().addFromCatalog('puf');
    useProject.getState().duplicateItem(useProject.getState().selectedId!);
    expect(placed()).toHaveLength(n + 2);
  });
});
