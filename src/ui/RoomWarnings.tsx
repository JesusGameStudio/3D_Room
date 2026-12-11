import { useEffect, useRef, useState } from 'react';
import { useDerived } from '../store/derived';
import { useProject } from '../store/project';
import { Icon } from './icons';

/** Problemas de la distribución. Cada aviso apunta a lo que lo causa. */
function useWarnings(): { text: string; id?: string }[] {
  const { doors, windows, clashes, placed } = useDerived();
  const items: { text: string; id?: string }[] = [];
  for (const d of doors)
    if (d.angle < 90)
      items.push({
        text:
          d.angle === 0
            ? `${d.door.name}: no abre (${d.blocker?.name})`
            : `${d.door.name}: solo abre ${d.angle}° (${d.blocker?.name})`,
        id: d.blocker?.id,
      });
  for (const w of windows)
    items.push({
      text: `${w.window.name} tapada: ${w.items.map((b) => b.name).join(', ')}`,
      id: w.items[0]?.id,
    });
  const clashing = placed.filter((i) => clashes.has(i.id));
  if (clashing.length)
    items.push({
      text: `Chocan: ${clashing.map((i) => i.name).join(', ')}`,
      id: clashing[0].id,
    });
  return items;
}

/** Insignia con el número de avisos; al pulsarla se ven y cada uno selecciona su mueble. */
export function RoomWarnings() {
  const items = useWarnings();
  const select = useProject((s) => s.select);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);
  if (!items.length)
    return (
      <span
        className="badge ok"
        title="Todo cabe: sin choques, la puerta abre y la ventana está libre"
      >
        <Icon name="check" size={16} /> Todo cabe
      </span>
    );
  return (
    <div className="pop-anchor" ref={box}>
      <button
        className="badge bad"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        title="Ver avisos"
      >
        <Icon name="alert" size={16} /> {items.length} {items.length === 1 ? 'aviso' : 'avisos'}
      </button>
      {open && (
        <ul className="pop right warnings">
          {items.map((w) => (
            <li key={w.text}>
              <button
                className="link"
                onClick={() => {
                  if (w.id) select(w.id);
                  setOpen(false);
                }}
              >
                {w.text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
