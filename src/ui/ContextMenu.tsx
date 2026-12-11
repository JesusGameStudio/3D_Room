import { useEffect, useRef } from 'react';
import { rotateItem } from '../logic/items';
import { activeLayout, useProject } from '../store/project';

/** Menú de un objeto: clic derecho o toque largo. */
export function ContextMenu() {
  const menu = useProject((s) => s.menu);
  const item = useProject((s) =>
    s.menu ? activeLayout(s.project).placed.find((i) => i.id === s.menu!.id) : undefined,
  );
  const s = useProject.getState();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.querySelector('button')?.focus();
  }, [menu]);

  if (!menu || !item) return null;
  const rot = rotateItem(item);
  const act = (fn: () => void) => () => {
    fn();
    s.closeMenu();
  };
  // que no se salga de la vista
  const left = Math.max(
    4,
    Math.min(menu.x, (ref.current?.parentElement?.clientWidth ?? 9999) - 180),
  );
  const top = Math.max(
    4,
    Math.min(menu.y, (ref.current?.parentElement?.clientHeight ?? 9999) - 190),
  );

  return (
    <div
      ref={ref}
      className="ctx"
      role="menu"
      aria-label={item.name}
      style={{ left, top }}
      onKeyDown={(e) => e.key === 'Escape' && s.closeMenu()}
    >
      <div className="ctx-title">{item.name}</div>
      {item.placement.mode === 'floor' && (
        <button
          role="menuitem"
          disabled={!rot}
          onClick={act(() => rot && s.updateItem(item.id, rot))}
        >
          Girar 90°
        </button>
      )}
      {!item.owned && (
        <button role="menuitem" onClick={act(() => s.duplicateItem(item.id))}>
          Duplicar
        </button>
      )}
      <button role="menuitem" onClick={act(() => s.updateItem(item.id, { locked: !item.locked }))}>
        {item.locked ? 'Desbloquear' : 'Bloquear'}
      </button>
      <button role="menuitem" disabled={item.locked} onClick={act(() => s.removeItem(item.id))}>
        {item.owned ? 'Quitar (vuelve a Tus muebles)' : 'Borrar'}
      </button>
    </div>
  );
}
