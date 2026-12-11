import { useEffect } from 'react';
import { Scene } from '../three/Scene';
import { nudge, rotateItem } from '../logic/items';
import { moveFloor, solidsFor } from '../logic/blocking';
import { ContextMenu } from '../ui/ContextMenu';
import { Sidebar } from '../ui/Sidebar';
import { Toolbar } from '../ui/Toolbar';
import { LayoutTabs } from '../ui/Layouts';
import { activeLayout, useProject } from '../store/project';

function useKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return;
      if (e.key === 'Escape') return useProject.getState().closeMenu();
      const { undo, redo } = useProject.temporal.getState();
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === 'z' && !e.shiftKey) return (e.preventDefault(), undo());
      if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) return (e.preventDefault(), redo());
      const s = useProject.getState();
      const item = activeLayout(s.project).placed.find((i) => i.id === s.selectedId);
      if (!item || item.locked) return;
      if (k === 'r' && !mod) {
        const r = rotateItem(item);
        if (r) s.updateItem(item.id, r);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        s.removeItem(item.id);
      } else if (e.key.startsWith('Arrow') && !mod) {
        e.preventDefault();
        const n = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -n : e.key === 'ArrowRight' ? n : 0;
        const dz = e.key === 'ArrowUp' ? -n : e.key === 'ArrowDown' ? n : 0;
        const patch = nudge(item, s.project.room, dx, dz);
        const p = patch.placement;
        if (p?.mode === 'floor' && item.placement.mode === 'floor') {
          // sin atravesar nada, igual que al arrastrar
          const room = s.project.room;
          const solids = solidsFor(item, room, activeLayout(s.project).placed);
          const to = moveFloor(item, room, solids, p.x, p.z);
          s.updateItem(item.id, { placement: { ...p, x: to.x, z: to.z } });
        } else s.updateItem(item.id, patch);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export function App() {
  useKeys();
  return (
    <>
      <Sidebar />
      <main id="view">
        <Scene />
        <Toolbar />
        <LayoutTabs />
        <ContextMenu />
      </main>
    </>
  );
}
