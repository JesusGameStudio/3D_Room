import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { useStore } from 'zustand';
import type { Proposal } from '../logic/proposals';
import { importProject } from '../model/migrate';
import {
  deleteDesign,
  saveDesign,
  updateDesign,
  useDesigns,
  type SavedDesign,
} from '../store/gallery';
import { downloadProject } from '../store/persistence';
import { activeLayout, useProject } from '../store/project';
import { captureView } from '../three/capture';
import { ExportTools } from './ExportTools';
import { IdeaView, IdeasCanvas } from '../three/IdeaPreview';
import { Icon, IconButton } from './icons';
import { PlanPreview } from './PlanPreview';

const fmtDate = (ms: number) =>
  new Date(ms).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

/** Guardar el diseño actual con una foto, y la galería de los guardados. */
function SavedGallery() {
  const project = useProject((s) => s.project);
  const loadProject = useProject((s) => s.loadProject);
  const { list, reload } = useDesigns();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    const thumb = await captureView().catch(() => null);
    const n = name.trim() || `Diseño ${(list?.length ?? 0) + 1}`;
    const d = await saveDesign(n, project, thumb);
    setCurrent(d.id);
    setName('');
    setBusy(false);
    reload();
  };
  const overwrite = async (d: SavedDesign) => {
    const thumb = await captureView().catch(() => null);
    await updateDesign({ ...d, project, thumb: thumb ?? d.thumb, date: Date.now() });
    reload();
  };
  const remove = async (d: SavedDesign) => {
    if (!window.confirm(`¿Borrar «${d.name}»? No se puede recuperar.`)) return;
    await deleteDesign(d.id);
    if (current === d.id) setCurrent(null);
    reload();
  };

  return (
    <>
      <form
        className="save-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) save();
        }}
      >
        <input
          placeholder={`Diseño ${(list?.length ?? 0) + 1}`}
          aria-label="Nombre del diseño"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="primary" type="submit" disabled={busy}>
          <Icon name="save" size={18} /> Guardar
        </button>
      </form>
      {list && !list.length && <p className="note">Aún no has guardado ninguno.</p>}
      <div className="cards">
        {list?.map((d) => (
          <div key={d.id} className={`card${current === d.id ? ' current' : ''}`}>
            <button
              className="card-main"
              title="Abrir este diseño"
              onClick={() => {
                loadProject(d.project);
                setCurrent(d.id);
              }}
            >
              {d.thumb ? (
                <img src={d.thumb} alt="" />
              ) : (
                <PlanPreview
                  className="card-plan"
                  room={d.project.room}
                  openings={d.project.openings}
                  placed={activeLayout(d.project).placed}
                />
              )}
              <span className="card-name">{d.name}</span>
              <span className="card-date">{fmtDate(d.date)}</span>
            </button>
            <div className="card-tools">
              {current === d.id && (
                <IconButton
                  icon="save"
                  label="Guardar los cambios en este diseño"
                  onClick={() => overwrite(d)}
                />
              )}
              <IconButton icon="trash" danger label="Borrar" onClick={() => remove(d)} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

type IdeasState =
  | { status: 'idle' }
  | { status: 'busy' }
  | { status: 'done'; proposals: Proposal[] }
  | { status: 'error'; error: string };

/** Galería de distribuciones propuestas para dos personas. Se calcula en un worker. */
function IdeasGallery({ onClose }: { onClose: () => void }) {
  const project = useProject((s) => s.project);
  const applyLayout = useProject((s) => s.applyLayout);
  const [state, setState] = useState<IdeasState>({ status: 'idle' });
  const [picked, setPicked] = useState<string | null>(null);
  const box = useRef<HTMLElement>(null) as MutableRefObject<HTMLElement>;

  useEffect(() => {
    const l = activeLayout(project);
    const w = new Worker(new URL('../workers/proposals.worker.ts', import.meta.url), {
      type: 'module',
    });
    setState({ status: 'busy' });
    w.onmessage = (e) => {
      const r = e.data as { ok: boolean; proposals?: Proposal[]; error?: string };
      setState(
        r.ok ? { status: 'done', proposals: r.proposals! } : { status: 'error', error: r.error! },
      );
      w.terminate();
    };
    w.onerror = (e) => {
      setState({ status: 'error', error: e.message });
      w.terminate();
    };
    w.postMessage({
      room: project.room,
      openings: project.openings,
      placed: l.placed,
      stored: l.stored,
    });
    return () => w.terminate();
    // se calcula una vez al abrir, con el diseño de ese momento
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  return (
    <div
      className="modal"
      role="dialog"
      aria-modal="true"
      aria-label="Ideas para dos"
      onClick={onClose}
    >
      <div
        className="modal-box"
        ref={box as MutableRefObject<HTMLDivElement>}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2>
            <Icon name="wand" /> Ideas para dos
          </h2>
          <IconButton icon="close" label="Cerrar" onClick={onClose} />
        </div>
        <p className="note">
          Cama alta con la otra cama debajo, dos escritorios con su silla, la puerta abriendo del
          todo y parte de la ventana libre. Con tus muebles y medidas. Al usar una se puede
          deshacer.
        </p>
        {state.status === 'busy' && (
          <div className="spinner-row">
            <span className="spinner" /> Probando miles de combinaciones…
          </div>
        )}
        {state.status === 'error' && <p className="warn">No se pudo calcular: {state.error}</p>}
        {state.status === 'done' && !state.proposals.length && (
          <p className="warn">No he encontrado ninguna que cumpla todo con estas medidas.</p>
        )}
        {state.status === 'done' && (
          <div className="ideas">
            {state.proposals.map((p, n) => (
              <div key={p.id} className={`idea${picked === p.id ? ' current' : ''}`}>
                <IdeaView
                  className="idea-view"
                  index={n}
                  room={project.room}
                  openings={project.openings}
                  placed={p.placed}
                />
                <div className="idea-body">
                  <div className="idea-title">
                    <span className="num">{n + 1}</span> {p.title}
                  </div>
                  <ul>
                    {p.notes.map((t) => (
                      <li key={t} className={/no cabe/.test(t) ? 'muted' : ''}>
                        {t}
                      </li>
                    ))}
                  </ul>
                  <button
                    className="primary"
                    onClick={() => {
                      applyLayout(p.placed, p.stored);
                      setPicked(p.id);
                      onClose();
                    }}
                  >
                    Usar esta
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        {state.status === 'done' && state.proposals.length > 0 && <IdeasCanvas source={box} />}
      </div>
    </div>
  );
}

/** Abrir y guardar en un archivo, deshacer y volver al original. */
function FileTools() {
  const project = useProject((s) => s.project);
  const loadProject = useProject((s) => s.loadProject);
  const reset = useProject((s) => s.reset);
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    let p = null;
    try {
      p = importProject(JSON.parse(await f.text()));
    } catch {
      p = null;
    }
    if (p) {
      loadProject(p);
      setMsg('');
    } else setMsg('Ese archivo no es un diseño válido.');
    if (file.current) file.current.value = '';
  };
  return (
    <>
      <div className="row">
        <button
          onClick={() => downloadProject(project)}
          title="Descargar el diseño en un archivo .json"
        >
          <Icon name="download" size={18} /> Archivo
        </button>
        <button onClick={() => file.current?.click()} title="Abrir un archivo .json de diseño">
          <Icon name="upload" size={18} /> Abrir
        </button>
        <button
          onClick={() =>
            window.confirm('¿Volver a tu habitación tal como es ahora? Se puede deshacer.') &&
            reset()
          }
          title="Volver a tu habitación original"
        >
          <Icon name="reset" size={18} /> Original
        </button>
      </div>
      {msg && <p className="warn">{msg}</p>}
      <input
        ref={file}
        type="file"
        accept=".json,application/json,text/plain"
        hidden
        onChange={(e) => onFile(e.target.files?.[0])}
      />
    </>
  );
}

export function DesignsPanel() {
  const [ideas, setIdeas] = useState(false);
  return (
    <>
      <button className="big" onClick={() => setIdeas(true)}>
        <Icon name="wand" size={22} />
        <span>
          <b>Ideas para dos</b>
          <small>Distribuciones que caben con tus muebles</small>
        </span>
      </button>
      <h3>Guardados</h3>
      <SavedGallery />
      <h3>Archivo</h3>
      <FileTools />
      <h3>Exportar</h3>
      <ExportTools />
      {ideas && <IdeasGallery onClose={() => setIdeas(false)} />}
    </>
  );
}

/** Deshacer y rehacer. */
export function UndoRedo() {
  const { undo, redo, pastStates, futureStates } = useStore(useProject.temporal);
  return (
    <>
      <IconButton
        icon="undo"
        label="Deshacer (Ctrl+Z)"
        disabled={!pastStates.length}
        onClick={() => undo()}
      />
      <IconButton
        icon="redo"
        label="Rehacer (Ctrl+Y)"
        disabled={!futureStates.length}
        onClick={() => redo()}
      />
    </>
  );
}
