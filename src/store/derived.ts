import { useMemo } from 'react';
import { bodiesOf, findClashes, type Body, type Clash } from '../logic/collisions';
import { doorChecks, windowBlockers, type DoorCheck } from '../logic/clearance';
import type { Item, Opening } from '../model/types';
import { activeLayout, useProject } from './project';

export interface Derived {
  placed: Item[];
  stored: Item[];
  bodies: Body[];
  clashes: Map<string, Clash[]>;
  doors: DoorCheck[];
  windows: { window: Opening; items: Body[] }[];
}

/** Datos calculados de la distribución activa (choques, puerta, ventana). */
export function useDerived(): Derived {
  const project = useProject((s) => s.project);
  return useMemo(() => {
    const l = activeLayout(project);
    const bodies = bodiesOf(project.room, project.openings, l.placed);
    return {
      placed: l.placed,
      stored: l.stored,
      bodies,
      clashes: findClashes(bodies),
      doors: doorChecks(project.room, project.openings, bodies),
      windows: windowBlockers(project.room, project.openings, bodies),
    };
  }, [project]);
}
