import { extent, itemFootprint } from '../logic/geometry';
import { rotateItem } from '../logic/items';
import { itemNotes, itemsUnder } from '../logic/collisions';
import { narrowPassages } from '../logic/clearance';
import { WALL_NAMES, WALL_TOWARDS } from '../model/labels';
import type { Item, WallId } from '../model/types';
import { useDerived } from '../store/derived';
import { useProject } from '../store/project';
import { AssetButtons } from './AssetButtons';
import { ColorField, NumField } from './fields';
import { IconButton } from './icons';

export function Inspector() {
  const selectedId = useProject((s) => s.selectedId);
  const room = useProject((s) => s.project.room);
  const update = useProject((s) => s.updateItem);
  const removeItem = useProject((s) => s.removeItem);
  const duplicate = useProject((s) => s.duplicateItem);
  const select = useProject((s) => s.select);
  const { placed, bodies, clashes, doors, windows } = useDerived();
  const item = placed.find((i) => i.id === selectedId);
  if (!item) return null;

  const set = (patch: Partial<Item>) => update(item.id, patch);
  const f = (v: number) => Math.max(0, Math.round(v));
  const p = item.placement;
  let dist: string;
  if (p.mode === 'wall') {
    dist = `A ${f(p.along - item.w / 2)} cm del borde de la pared`;
  } else {
    const e = extent(itemFootprint(item, room));
    dist = `Libre hasta la pared: puerta ${f(e.minX)} · cama ${f(room.width - e.maxX)} · ventana ${f(e.minZ)} · fondo ${f(room.length - e.maxZ)} cm`;
  }
  const body = bodies.find((b) => b.id === item.id);
  const under = body ? itemsUnder(body, bodies).map((b) => b.name) : [];
  if (under.length) dist += ` · Debajo: ${under.join(', ')}`;
  const notes = itemNotes(item, room, clashes.get(item.id));
  for (const d of doors)
    if (d.blocker?.id === item.id)
      notes.push(
        d.angle === 0
          ? `No deja abrir ${d.door.name.toLowerCase()}`
          : `${d.door.name} solo abre ${d.angle}°`,
      );
  for (const w of windows)
    if (w.items.some((b) => b.id === item.id)) notes.push(`Tapa ${w.window.name.toLowerCase()}`);
  const passages = body ? narrowPassages(body, bodies, room) : [];
  const rot = rotateItem(item);

  return (
    <section className="sel" aria-label="Objeto seleccionado">
      <div className="sel-head">
        <ColorField round label="Color" value={item.color} onCommit={(color) => set({ color })} />
        <input
          className="name"
          aria-label="Nombre"
          value={item.name}
          onChange={(e) => set({ name: e.target.value })}
        />
        <IconButton icon="close" label="Cerrar" onClick={() => select(null)} />
      </div>
      <div className="g4">
        <NumField label="Ancho" value={item.w} min={1} onCommit={(w) => set({ w })} />
        <NumField label="Fondo" value={item.d} min={1} onCommit={(d) => set({ d })} />
        <NumField label="Alto" value={item.h} min={1} onCommit={(h) => set({ h })} />
        <NumField label="Del suelo" value={item.y} min={0} onCommit={(y) => set({ y })} />
        {p.mode === 'wall' && (
          <label>
            Pared
            <select
              value={p.wall}
              onChange={(e) => set({ placement: { ...p, wall: e.target.value as WallId } })}
            >
              {Object.entries(WALL_NAMES).map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
        {item.clearanceBelow != null && (
          <NumField
            label="Hueco bajo"
            value={item.clearanceBelow}
            min={0}
            onCommit={(clearanceBelow) => set({ clearanceBelow })}
          />
        )}
      </div>
      <div className="dist">{dist}</div>
      {notes.length > 0 && (
        <div className="warn" role="alert">
          {notes.join('. ')}
        </div>
      )}
      {passages.length > 0 && (
        <div className="caution">
          {passages.map((ps) => (
            <div key={ps.side}>
              Paso estrecho {WALL_TOWARDS[ps.side]}: {ps.gap} cm ({ps.otherName})
            </div>
          ))}
        </div>
      )}
      <div className="actions">
        {p.mode === 'floor' && (
          <IconButton
            icon="rotate"
            label={`Girar 90° (ahora ${p.rotation}°)`}
            disabled={!rot}
            onClick={() => rot && set(rot)}
          />
        )}
        {!item.owned && (
          <IconButton icon="copy" label="Duplicar" onClick={() => duplicate(item.id)} />
        )}
        <IconButton
          icon={item.locked ? 'lock' : 'unlock'}
          label={
            item.locked ? 'Bloqueado: pulsa para poder moverlo' : 'Bloquear para que no se mueva'
          }
          on={item.locked}
          onClick={() => set({ locked: !item.locked })}
        />
        <AssetButtons item={item} />
        <span className="grow" />
        <IconButton
          icon="trash"
          danger
          label={item.owned ? 'Quitar (vuelve a Tus muebles)' : 'Quitar'}
          disabled={item.locked}
          onClick={() => removeItem(item.id)}
        />
      </div>
    </section>
  );
}
