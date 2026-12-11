import { create } from 'zustand';
import { temporal } from 'zundo';
import { makeItem, newId } from '../model/catalog';
import { defaultProject } from '../model/room-defaults';
import type { Item, Layout, Opening, Project, Room } from '../model/types';
import { clampItem } from '../logic/collisions';
import { toRoom } from '../logic/geometry';
import { applyPatch, duplicateOf } from '../logic/items';
import type { Guide } from '../logic/snapping';

export type ViewMode = '3d' | 'plan';

export interface MenuState {
  id: string;
  /** Posición en píxeles dentro de la vista. */
  x: number;
  y: number;
}

interface State {
  project: Project;
  selectedId: string | null;
  view: ViewMode;
  /** Guías de encaje mientras se arrastra (no se guardan). */
  guides: Guide[];
  /** Menú contextual abierto. */
  menu: MenuState | null;
  setGuides: (g: Guide[]) => void;
  openMenu: (m: MenuState) => void;
  closeMenu: () => void;
  duplicateItem: (id: string) => void;
  select: (id: string | null) => void;
  setView: (v: ViewMode) => void;
  setRoom: (patch: Partial<Room>) => void;
  setOpenings: (openings: Opening[]) => void;
  addFromCatalog: (catalogId: string) => void;
  putBack: (id: string) => void;
  removeItem: (id: string) => void;
  updateItem: (id: string, patch: Partial<Item>) => void;
  loadProject: (p: Project) => void;
  /** Distribuciones: cambiar, duplicar la activa, renombrar y borrar. */
  setActiveLayout: (id: string) => void;
  duplicateLayout: (name?: string) => void;
  renameLayout: (id: string, name: string) => void;
  deleteLayout: (id: string) => void;
  /** Cambia lo colocado y lo guardado de la distribución activa (una propuesta). */
  applyLayout: (placed: Item[], stored: Item[]) => void;
  reset: () => void;
}

/** "Opción B", "Opción C"… la primera letra libre. */
export function nextLayoutName(names: string[]): string {
  for (let k = 1; k < 26; k++) {
    const n = `Opción ${String.fromCharCode(65 + k)}`;
    if (!names.includes(n)) return n;
  }
  return `Opción ${names.length + 1}`;
}

export const activeLayout = (p: Project): Layout =>
  p.layouts.find((l) => l.id === p.activeLayout) ?? p.layouts[0];

/** Cambia la distribución activa y vuelve a meter todo dentro de la habitación. */
function withLayout(p: Project, fn: (l: Layout) => Layout): Project {
  const cur = activeLayout(p);
  const next = fn(cur);
  const placed = next.placed.map((i) => clampItem(i, p.room));
  return { ...p, layouts: p.layouts.map((l) => (l.id === cur.id ? { ...next, placed } : l)) };
}

function centerSpot(item: Item, room: Room): Item {
  return item.placement.mode === 'wall'
    ? { ...item, placement: { ...item.placement, wall: 'N', along: Math.round(room.width / 2) } }
    : {
        ...item,
        placement: {
          ...item.placement,
          x: Math.round(room.width / 2),
          z: Math.round(room.length / 2),
        },
      };
}

export const useProject = create<State>()(
  temporal(
    (set, get) => ({
      project: defaultProject(),
      selectedId: null,
      view: '3d',
      guides: [],
      menu: null,
      setGuides: (guides) => {
        if (guides.length || get().guides.length) set({ guides });
      },
      openMenu: (menu) => set({ menu, selectedId: menu.id }),
      closeMenu: () => {
        if (get().menu) set({ menu: null });
      },
      duplicateItem: (id) => {
        const { project } = get();
        const item = activeLayout(project).placed.find((i) => i.id === id);
        const copy = item && duplicateOf(item, newId());
        if (!copy) return;
        set({
          project: withLayout(project, (l) => ({ ...l, placed: [...l.placed, copy] })),
          selectedId: copy.id,
        });
      },
      select: (id) => set({ selectedId: id }),
      setView: (view) => set({ view }),
      setRoom: (patch) =>
        set(({ project }) => {
          const room = { ...project.room, ...patch };
          return { project: withLayout({ ...project, room }, (l) => l) };
        }),
      setOpenings: (openings) =>
        set(({ project }) => ({ project: withLayout({ ...project, openings }, (l) => l) })),
      addFromCatalog: (catalogId) => {
        const { project } = get();
        const item = centerSpot(makeItem(catalogId), project.room);
        set({
          project: withLayout(project, (l) => ({ ...l, placed: [...l.placed, item] })),
          selectedId: item.id,
        });
      },
      putBack: (id) => {
        const { project } = get();
        const l = activeLayout(project);
        const item = l.stored.find((i) => i.id === id);
        if (!item) return;
        let placed = [centerSpot(item, project.room)];
        if (item.catalogId === 'litera' && placed[0].placement.mode === 'floor') {
          placed[0] = { ...placed[0], placement: { ...placed[0].placement, rotation: 90 } };
        }
        let stored = l.stored.filter((i) => i !== item);
        // la mesa de la litera va con ella
        const desk =
          item.catalogId === 'litera'
            ? stored.find((i) => i.name === 'Mesa de la litera')
            : undefined;
        if (desk && placed[0].placement.mode === 'floor') {
          const p0 = placed[0].placement;
          const [x, z] = toRoom({ x: p0.x, z: p0.z, r: p0.rotation }, 0, -(item.d / 2 - 25));
          placed = [
            ...placed,
            {
              ...desk,
              placement: {
                mode: 'floor',
                x: Math.round(x),
                z: Math.round(z),
                rotation: p0.rotation,
              },
            },
          ];
          stored = stored.filter((i) => i !== desk);
        }
        set({
          project: withLayout(project, (lay) => ({
            ...lay,
            placed: [...lay.placed, ...placed],
            stored,
          })),
          selectedId: item.id,
        });
      },
      removeItem: (id) => {
        const { project, selectedId } = get();
        const item = activeLayout(project).placed.find((i) => i.id === id);
        if (!item || item.locked) return;
        set({
          project: withLayout(project, (l) => ({
            ...l,
            placed: l.placed.filter((i) => i.id !== id),
            stored: item.owned ? [...l.stored, item] : l.stored,
          })),
          selectedId: selectedId === id ? null : selectedId,
        });
      },
      updateItem: (id, patch) =>
        set(({ project }) => ({
          project: withLayout(project, (l) => ({
            ...l,
            placed: l.placed.map((i) => (i.id === id ? applyPatch(i, patch) : i)),
          })),
        })),
      loadProject: (p) => set({ project: withLayout(p, (l) => l), selectedId: null, menu: null }),
      setActiveLayout: (id) =>
        set(({ project }) =>
          project.layouts.some((l) => l.id === id)
            ? { project: { ...project, activeLayout: id }, selectedId: null, menu: null }
            : {},
        ),
      duplicateLayout: (name) =>
        set(({ project }) => {
          const cur = activeLayout(project);
          const copy: Layout = {
            id: newId('l'),
            name: name ?? nextLayoutName(project.layouts.map((l) => l.name)),
            placed: cur.placed.map((i) => ({ ...i })),
            stored: cur.stored.map((i) => ({ ...i })),
          };
          return {
            project: { ...project, layouts: [...project.layouts, copy], activeLayout: copy.id },
            selectedId: null,
            menu: null,
          };
        }),
      renameLayout: (id, name) =>
        set(({ project }) => ({
          project: {
            ...project,
            layouts: project.layouts.map((l) => (l.id === id ? { ...l, name } : l)),
          },
        })),
      deleteLayout: (id) =>
        set(({ project }) => {
          if (project.layouts.length < 2) return {};
          const layouts = project.layouts.filter((l) => l.id !== id);
          const activeLayout = project.activeLayout === id ? layouts[0].id : project.activeLayout;
          return { project: { ...project, layouts, activeLayout }, selectedId: null, menu: null };
        }),
      applyLayout: (placed, stored) =>
        set(({ project }) => ({
          project: withLayout(project, (l) => ({ ...l, placed, stored })),
          selectedId: null,
          menu: null,
        })),
      reset: () => set({ project: defaultProject(), selectedId: null, menu: null }),
    }),
    {
      // deshacer solo cambia el proyecto, no la selección ni la vista
      partialize: (s) => ({ project: s.project }),
      equality: (a, b) => a.project === b.project,
      limit: 100,
    },
  ),
);

let gestureStart: Project | null = null;

/** Empieza un gesto (arrastrar, estirar): sus pasos intermedios no van al historial. */
export function beginGesture(): void {
  if (gestureStart) return;
  gestureStart = useProject.getState().project;
  useProject.temporal.getState().pause();
}

/** Termina el gesto: todo lo que cambió queda como un solo paso de deshacer. */
export function endGesture(): void {
  if (!gestureStart) return;
  const before = gestureStart;
  gestureStart = null;
  const after = useProject.getState().project;
  const t = useProject.temporal.getState();
  if (after !== before) {
    useProject.setState({ project: before });
    t.resume();
    useProject.setState({ project: after });
  } else t.resume();
}
