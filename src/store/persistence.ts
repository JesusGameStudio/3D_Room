import { get, set } from 'idb-keyval';
import { importProject } from '../model/migrate';
import type { Project } from '../model/types';
import { useProject } from './project';

const KEY = 'proyecto-actual';

/** Carga el último proyecto guardado y guarda los cambios (con un pequeño retardo). */
export async function startPersistence(): Promise<void> {
  try {
    const saved = importProject(await get(KEY));
    if (saved) {
      useProject.getState().loadProject(saved);
      useProject.temporal.getState().clear();
    }
  } catch {
    // sin IndexedDB (modo privado, etc.): se trabaja solo en memoria
  }
  let timer: number | undefined;
  useProject.subscribe((s, prev) => {
    if (s.project === prev.project) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => set(KEY, s.project).catch(() => {}), 300);
  });
}

export function downloadProject(p: Project): void {
  const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${p.name.replace(/[^\w\- áéíóúñ]/gi, '') || 'proyecto'}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
