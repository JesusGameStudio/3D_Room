// Varias distribuciones de la misma habitación, en pestañas: duplicar, renombrar, borrar y comparar.
import { useState } from 'react';
import { findClashes, bodiesOf } from '../logic/collisions';
import { useProject } from '../store/project';
import { IconButton } from './icons';
import { Modal } from './Modal';
import { PlanPreview } from './PlanPreview';

export function LayoutTabs() {
  const project = useProject((s) => s.project);
  const setActive = useProject((s) => s.setActiveLayout);
  const duplicate = useProject((s) => s.duplicateLayout);
  const rename = useProject((s) => s.renameLayout);
  const remove = useProject((s) => s.deleteLayout);
  const [editing, setEditing] = useState<string | null>(null);
  const [compare, setCompare] = useState(false);
  return (
    <div className="layouts" role="tablist" aria-label="Distribuciones">
      {project.layouts.map((l) => {
        const on = l.id === project.activeLayout;
        return editing === l.id ? (
          <input
            key={l.id}
            className="layout-name"
            autoFocus
            defaultValue={l.name}
            aria-label="Nombre de la distribución"
            onBlur={(e) => {
              const v = e.currentTarget.value.trim();
              if (v) rename(l.id, v);
              setEditing(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') setEditing(null);
            }}
          />
        ) : (
          <button
            key={l.id}
            role="tab"
            aria-selected={on}
            className={`layout${on ? ' on' : ''}`}
            title={on ? 'Doble clic para cambiar el nombre' : `Ver ${l.name}`}
            onClick={() => setActive(l.id)}
            onDoubleClick={() => setEditing(l.id)}
          >
            {l.name}
            {on && project.layouts.length > 1 && (
              <span
                className="layout-x"
                role="button"
                aria-label={`Borrar ${l.name}`}
                title={`Borrar ${l.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (window.confirm(`¿Borrar la distribución "${l.name}"? Se puede deshacer.`))
                    remove(l.id);
                }}
              >
                ×
              </span>
            )}
          </button>
        );
      })}
      <IconButton icon="copy" label="Duplicar esta distribución" onClick={() => duplicate()} />
      {project.layouts.length > 1 && (
        <IconButton
          icon="layers"
          label="Comparar distribuciones"
          onClick={() => setCompare(true)}
        />
      )}
      {compare && <Compare onClose={() => setCompare(false)} />}
    </div>
  );
}

function Compare({ onClose }: { onClose: () => void }) {
  const project = useProject((s) => s.project);
  const setActive = useProject((s) => s.setActiveLayout);
  return (
    <Modal title="Comparar distribuciones" icon="layers" onClose={onClose} wide>
      <div className="compare">
        {project.layouts.map((l) => {
          const clashes = findClashes(bodiesOf(project.room, project.openings, l.placed)).size;
          return (
            <div key={l.id} className={`idea${l.id === project.activeLayout ? ' current' : ''}`}>
              <div className="idea-title">{l.name}</div>
              <PlanPreview
                className="compare-plan"
                room={project.room}
                openings={project.openings}
                placed={l.placed}
              />
              <ul className="idea-notes">
                <li>{l.placed.length} muebles puestos</li>
                <li>{l.stored.length ? `${l.stored.length} quitados` : 'Nada quitado'}</li>
                <li>{clashes ? `${clashes} chocan` : 'Todo cabe'}</li>
              </ul>
              <button
                className="primary"
                onClick={() => {
                  setActive(l.id);
                  onClose();
                }}
              >
                Ver esta
              </button>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
