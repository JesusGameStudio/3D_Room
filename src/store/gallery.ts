// Diseños guardados en este navegador (IndexedDB), con una foto de cada uno.
import { createStore, del, entries, set } from 'idb-keyval';
import { useCallback, useEffect, useState } from 'react';
import { importProject } from '../model/migrate';
import type { Project } from '../model/types';

const store = createStore('planificador-galeria', 'disenos');

export interface SavedDesign {
  id: string;
  name: string;
  /** Fecha en milisegundos. */
  date: number;
  /** Foto JPEG (data URL), o null si no se pudo hacer. */
  thumb: string | null;
  project: Project;
}

export async function listDesigns(): Promise<SavedDesign[]> {
  try {
    const all = (await entries(store)) as [string, SavedDesign][];
    return all
      .map(([, d]) => d)
      .map((d) => ({ ...d, project: importProject(d.project) as Project }))
      .filter((d) => !!d.project)
      .sort((a, b) => b.date - a.date);
  } catch {
    return [];
  }
}

// avisa a las galerías abiertas cuando cambia la lista
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());

export async function saveDesign(name: string, project: Project, thumb: string | null) {
  const id = `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const d: SavedDesign = { id, name, date: Date.now(), thumb, project };
  await set(id, d, store);
  changed();
  return d;
}

export const updateDesign = (d: SavedDesign) => set(d.id, d, store).then(changed);
export const deleteDesign = (id: string) => del(id, store).then(changed);

/** Lista de diseños guardados y una función para volver a leerla. */
export function useDesigns() {
  const [list, setList] = useState<SavedDesign[] | null>(null);
  const reload = useCallback(() => {
    listDesigns().then(setList);
  }, []);
  useEffect(() => {
    reload();
    listeners.add(reload);
    return () => {
      listeners.delete(reload);
    };
  }, [reload]);
  return { list, reload };
}
