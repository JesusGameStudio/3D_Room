import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { Plane, Raycaster, Vector2, Vector3, type Object3D } from 'three';
import { CATALOG } from '../model/catalog';
import type { Item, WallId } from '../model/types';
import {
  extent,
  itemFootprint,
  structureFootprint,
  wallLength,
  type Extent,
} from '../logic/geometry';
import {
  nearestWall,
  resizeFloor,
  resizeWall,
  rotateItem,
  type FloorHandle,
  type Handle,
  type WallHandle,
} from '../logic/items';
import { snapFloor, snapStep, snapWallAlong } from '../logic/snapping';
import { moveFloor, moveWall, solidsFor } from '../logic/blocking';
import type { Body } from '../logic/collisions';
import { activeLayout, beginGesture, endGesture, useProject } from '../store/project';
import { planOpacity } from './style';
import { wallFacesCamera } from './units';

type Drag =
  | { kind: 'empty'; sx: number; sy: number; moved: boolean }
  | {
      kind: 'move';
      id: string;
      sx: number;
      sy: number;
      moved: boolean;
      /** Desfase entre el punto agarrado y el centro (suelo) o la posición en la pared. */
      off: [number, number];
      others: Extent[];
      /** Lo sólido que no se puede atravesar al arrastrar. */
      solids: Body[];
    }
  | { kind: 'handle'; id: string; handle: Handle; sx: number; sy: number; moved: boolean };

const WALLS: WallId[] = ['N', 'S', 'W', 'E'];
const LONG_PRESS_MS = 550;

const shown = (o: Object3D | null) => {
  for (let n = o; n; n = n.parent) if (!n.visible) return false;
  return true;
};
const findUp = (o: Object3D | null, key: string): string | undefined => {
  for (let n = o; n; n = n.parent) if (n.userData[key]) return n.userData[key] as string;
  return undefined;
};

/**
 * Ratón y táctil sobre la escena: seleccionar, arrastrar, estirar, girar con la rueda,
 * quitar con doble clic y menú contextual (clic derecho o toque largo).
 * Se engancha antes que OrbitControls y lo apaga mientras se arrastra un objeto.
 */
export function Interaction() {
  const get = useThree((s) => s.get);

  useEffect(() => {
    const el = get().gl.domElement;
    const ray = new Raycaster();
    const pointers = new Set<number>();
    let drag: Drag | null = null;
    let longTimer: number | undefined;
    let longStart: [number, number] | null = null;
    let rightDown: [number, number] = [0, 0];
    let lastWheel = 0;

    const store = () => useProject.getState();
    const placed = () => activeLayout(store().project).placed;
    const room = () => store().project.room;
    const plan = () => store().view === 'plan';
    const controls = (on: boolean) => {
      const c = get().controls as { enabled: boolean } | null;
      if (c) c.enabled = on;
    };

    const aim = (e: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect();
      ray.setFromCamera(
        new Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          -((e.clientY - r.top) / r.height) * 2 + 1,
        ),
        get().camera,
      );
    };
    const hits = (name: string) => {
      const g = get().scene.getObjectByName(name);
      return g
        ? ray
            .intersectObject(g, true)
            .filter((h) => (h.object as { isMesh?: boolean }).isMesh && shown(h.object))
        : [];
    };
    const pickItem = (): Item | undefined => {
      const byId = new Map(placed().map((i) => [i.id, i]));
      const items = hits('items')
        .map((h) => byId.get(findUp(h.object, 'itemId') ?? ''))
        .filter((i): i is Item => !!i);
      // en planta se salta lo que está en alto si hay algo debajo
      return plan() ? (items.find((i) => planOpacity(i) === 1) ?? items[0]) : items[0];
    };
    const pickHandle = (): Handle | undefined =>
      findUp(hits('handles')[0]?.object ?? null, 'handle') as Handle | undefined;

    /** Punto del plano horizontal a `y` metros, en cm de la habitación. */
    const floorPoint = (y = 0): [number, number] | null => {
      const v = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -y), new Vector3());
      const r = room();
      return v && [v.x * 100 + r.width / 2, v.z * 100 + r.length / 2];
    };

    /**
     * Punto de una pared bajo el puntero. Con `allowSwitch`, la pared visible que se toca
     * (así un objeto pasa a otra pared al arrastrarlo por la esquina).
     */
    const wallHit = (
      current: WallId,
      allowSwitch: boolean,
    ): { wall: WallId; along: number; y: number | null } | null => {
      const r = room();
      if (plan()) {
        const f = floorPoint(0);
        if (!f) return null;
        if (allowSwitch) return { ...nearestWall(r, f[0], f[1]), y: null };
        return { wall: current, along: current === 'N' || current === 'S' ? f[0] : f[1], y: null };
      }
      const cam = get().camera.position;
      const W = r.width / 200;
      const L = r.length / 200;
      const planes: Record<WallId, Plane> = {
        N: new Plane(new Vector3(0, 0, 1), L),
        S: new Plane(new Vector3(0, 0, 1), -L),
        W: new Plane(new Vector3(1, 0, 0), W),
        E: new Plane(new Vector3(1, 0, 0), -W),
      };
      const at = (w: WallId) => {
        const v = ray.ray.intersectPlane(planes[w], new Vector3());
        if (!v) return null;
        const along = w === 'N' || w === 'S' ? v.x * 100 + r.width / 2 : v.z * 100 + r.length / 2;
        return { wall: w, along, y: v.y * 100, dist: v.distanceTo(ray.ray.origin) };
      };
      if (allowSwitch) {
        const found = WALLS.filter((w) => !wallFacesCamera(w, r, cam.x, cam.z))
          .map(at)
          .filter(
            (h): h is NonNullable<typeof h> =>
              !!h &&
              h.along > -40 &&
              h.along < wallLength(h.wall, r) + 40 &&
              h.y > -20 &&
              h.y < r.height + 40,
          )
          .sort((a, b) => a.dist - b.dist)[0];
        if (found) return found;
      }
      return at(current);
    };

    const otherExtents = (item: Item): Extent[] => {
      const r = room();
      return [
        ...placed()
          .filter(
            (o) =>
              o.id !== item.id && o.placement.mode === 'floor' && !CATALOG[o.catalogId]?.noCollide,
          )
          .map((o) => extent(itemFootprint(o, r))),
        ...r.structures.filter((s) => s.y < 200).map((s) => extent(structureFootprint(s))),
      ];
    };

    const clearLong = () => {
      window.clearTimeout(longTimer);
      longStart = null;
    };
    const finish = () => {
      clearLong();
      if (drag && drag.kind !== 'empty' && drag.moved) endGesture();
      store().setGuides([]);
      controls(true);
      drag = null;
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button === 2) {
        rightDown = [e.clientX, e.clientY];
        return;
      }
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pointers.add(e.pointerId);
      store().closeMenu();
      if (pointers.size > 1) {
        // segundo dedo: la cámara manda
        finish();
        return;
      }
      aim(e);
      const s = store();
      const sel = placed().find((i) => i.id === s.selectedId);
      const base = { sx: e.clientX, sy: e.clientY, moved: false };
      const grab = () => {
        controls(false);
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          // puntero ya liberado: se sigue sin captura
        }
      };
      const handle = sel && !sel.locked ? pickHandle() : undefined;
      if (sel && handle) {
        drag = { kind: 'handle', id: sel.id, handle, ...base };
        grab();
        return;
      }
      const item = pickItem();
      if (!item) {
        drag = { kind: 'empty', ...base };
        return;
      }
      s.select(item.id);
      if (!item.locked) {
        let off: [number, number] = [0, 0];
        const p = item.placement;
        if (p.mode === 'floor') {
          const f = floorPoint(0);
          if (f) off = [p.x - f[0], p.z - f[1]];
        } else {
          const h = wallHit(p.wall, false);
          if (h) off = [p.along - h.along, h.y == null ? 0 : item.y - h.y];
        }
        drag = {
          kind: 'move',
          id: item.id,
          off,
          others: otherExtents(item),
          solids: solidsFor(item, room(), placed()),
          ...base,
        };
        grab();
      } else drag = { kind: 'empty', ...base, moved: true }; // bloqueado: se gira la cámara
      if (e.pointerType === 'touch') {
        const x = e.clientX - el.getBoundingClientRect().left;
        const y = e.clientY - el.getBoundingClientRect().top;
        longStart = [e.clientX, e.clientY];
        longTimer = window.setTimeout(() => {
          finish();
          store().openMenu({ id: item.id, x, y });
        }, LONG_PRESS_MS);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (!drag || !pointers.has(e.pointerId)) return;
      if (longStart && Math.abs(e.clientX - longStart[0]) + Math.abs(e.clientY - longStart[1]) > 8)
        clearLong();
      if (!drag.moved) {
        const min = e.pointerType === 'touch' ? 8 : 4;
        if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) < min) return;
        drag.moved = true;
        clearLong();
        if (drag.kind !== 'empty') beginGesture();
      }
      if (drag.kind === 'empty') return;
      const s = store();
      const item = placed().find((i) => i.id === (drag as { id: string }).id);
      if (!item) return;
      aim(e);
      const step = e.shiftKey ? 1 : 5;
      const r = room();
      const p = item.placement;

      if (drag.kind === 'handle') {
        if (p.mode === 'floor') {
          const f = floorPoint((item.y + item.h) / 100);
          if (f)
            s.updateItem(item.id, resizeFloor(item, drag.handle as FloorHandle, f[0], f[1], step));
        } else {
          const h = wallHit(p.wall, false);
          if (h)
            s.updateItem(item.id, resizeWall(item, drag.handle as WallHandle, h.along, h.y, step));
        }
        return;
      }

      if (p.mode === 'floor') {
        const f = floorPoint(0);
        if (!f) return;
        const res = snapFloor(item, r, drag.others, f[0] + drag.off[0], f[1] + drag.off[1], step);
        // sin atravesar paredes, estructuras ni otros muebles
        const to = moveFloor(item, r, drag.solids, res.x, res.z);
        s.updateItem(item.id, { placement: { ...p, x: to.x, z: to.z } });
        s.setGuides(res.guides);
        return;
      }
      const h = wallHit(p.wall, true);
      if (!h) return;
      if (h.wall !== p.wall) drag.off[0] = 0; // al cambiar de pared, se agarra por el centro
      const moved: Item = { ...item, placement: { mode: 'wall', wall: h.wall, along: h.along } };
      const along = snapWallAlong(
        moved,
        placed(),
        wallLength(h.wall, r),
        h.along + drag.off[0],
        step,
      );
      const y = h.y == null ? item.y : snapStep(h.y + drag.off[1], step);
      const to = moveWall(item, r, drag.solids, h.wall, along, y);
      s.updateItem(item.id, {
        y: to.y,
        placement: { mode: 'wall', wall: to.wall, along: to.along },
      });
    };

    const onUp = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId)) return;
      if (drag?.kind === 'empty' && !drag.moved && e.type === 'pointerup') store().select(null);
      finish();
    };

    const onDbl = (e: MouseEvent) => {
      aim(e);
      const item = pickItem();
      if (item && !item.locked) store().removeItem(item.id);
    };

    const onContext = (e: MouseEvent) => {
      e.preventDefault();
      if (Math.abs(e.clientX - rightDown[0]) + Math.abs(e.clientY - rightDown[1]) > 4) return; // fue un arrastre
      aim(e);
      const item = pickItem();
      const r = el.getBoundingClientRect();
      if (item) store().openMenu({ id: item.id, x: e.clientX - r.left, y: e.clientY - r.top });
      else store().closeMenu();
    };

    // rueda sobre el objeto seleccionado: girarlo. Fuera de él, OrbitControls hace zoom.
    const onWheel = (e: WheelEvent) => {
      const s = store();
      const sel = placed().find((i) => i.id === s.selectedId);
      if (!sel || sel.locked || sel.placement.mode !== 'floor') return;
      aim(e);
      const over = (drag?.kind === 'move' && drag.id === sel.id) || pickItem()?.id === sel.id;
      if (!over) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const now = performance.now();
      if (now - lastWheel < 220) return;
      lastWheel = now;
      const r = rotateItem(sel, e.deltaY > 0 ? 1 : -1);
      if (r) s.updateItem(sel.id, r);
    };

    // en fase de captura: así llegan antes que OrbitControls
    const opt = { capture: true };
    el.addEventListener('pointerdown', onDown, opt);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('dblclick', onDbl);
    el.addEventListener('contextmenu', onContext);
    el.addEventListener('wheel', onWheel, { capture: true, passive: false });
    return () => {
      finish();
      el.removeEventListener('pointerdown', onDown, opt);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('dblclick', onDbl);
      el.removeEventListener('contextmenu', onContext);
      el.removeEventListener('wheel', onWheel, opt);
    };
  }, [get]);

  return null;
}
