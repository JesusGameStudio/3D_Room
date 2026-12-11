// Asistente para empezar una habitación desde cero, paso a paso.
import { useMemo, useState } from 'react';
import {
  emptySpec,
  projectFromSpec,
  specProblems,
  type DoorSpec,
  type RoomSpec,
  type StructureSpec,
  type WindowSpec,
} from '../model/newRoom';
import type { Corner, WallId } from '../model/types';
import { saveDesign } from '../store/gallery';
import { useProject } from '../store/project';
import { captureView } from '../three/capture';
import { IconButton } from './icons';
import { Modal } from './Modal';
import { PlanPreview } from './PlanPreview';

const STEPS = ['Medidas', 'Puertas', 'Ventanas', 'Pilares y vigas', 'Revisar'];
const WALL_NAMES: Record<WallId, string> = {
  N: 'Arriba (N)',
  E: 'Derecha (E)',
  S: 'Abajo (S)',
  W: 'Izquierda (W)',
};
const CORNER_NAMES: Record<Corner, string> = {
  NW: 'Arriba izquierda',
  NE: 'Arriba derecha',
  SW: 'Abajo izquierda',
  SE: 'Abajo derecha',
};

function Num({
  label,
  value,
  onChange,
  min = 0,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        min={min}
        step={1}
        value={value}
        onChange={(e) => onChange(Math.max(min, Math.round(Number(e.currentTarget.value) || 0)))}
      />
    </label>
  );
}

function WallSelect({ value, onChange }: { value: WallId; onChange: (w: WallId) => void }) {
  return (
    <label className="field">
      <span>Pared</span>
      <select value={value} onChange={(e) => onChange(e.currentTarget.value as WallId)}>
        {(Object.keys(WALL_NAMES) as WallId[]).map((w) => (
          <option key={w} value={w}>
            {WALL_NAMES[w]}
          </option>
        ))}
      </select>
    </label>
  );
}

export function NewRoomWizard({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [s, setS] = useState<RoomSpec>(emptySpec);
  const [busy, setBusy] = useState(false);
  const current = useProject((st) => st.project);
  const loadProject = useProject((st) => st.loadProject);
  const preview = useMemo(() => projectFromSpec(s), [s]);
  const problems = specProblems(s);
  const patch = (p: Partial<RoomSpec>) => setS((o) => ({ ...o, ...p }));
  const setDoor = (k: number, p: Partial<DoorSpec>) =>
    patch({ doors: s.doors.map((d, j) => (j === k ? { ...d, ...p } : d)) });
  const setWin = (k: number, p: Partial<WindowSpec>) =>
    patch({ windows: s.windows.map((d, j) => (j === k ? { ...d, ...p } : d)) });
  const setSt = (k: number, p: Partial<StructureSpec>) =>
    patch({
      structures: s.structures.map((d, j) => (j === k ? ({ ...d, ...p } as StructureSpec) : d)),
    });

  const create = async () => {
    setBusy(true);
    // la habitación de ahora se guarda en la galería para no perderla
    try {
      await saveDesign(`${current.name} (antes de la nueva)`, current, await captureView());
    } catch {
      /* si no se puede guardar, se sigue igual: se puede deshacer */
    }
    loadProject(projectFromSpec(s));
    onClose();
  };

  return (
    <Modal title="Habitación nueva" icon="home" onClose={onClose}>
      <ol className="steps">
        {STEPS.map((t, k) => (
          <li key={t} className={k === step ? 'on' : k < step ? 'done' : ''}>
            <button onClick={() => setStep(k)}>{t}</button>
          </li>
        ))}
      </ol>
      <div className="wizard">
        <div className="wizard-form">
          {step === 0 && (
            <>
              <label className="field wide">
                <span>Nombre</span>
                <input value={s.name} onChange={(e) => patch({ name: e.currentTarget.value })} />
              </label>
              <div className="g2">
                <Num
                  label="Ancho (cm, de izquierda a derecha)"
                  value={s.width}
                  min={100}
                  onChange={(v) => patch({ width: v })}
                />
                <Num
                  label="Largo (cm, de arriba abajo)"
                  value={s.length}
                  min={100}
                  onChange={(v) => patch({ length: v })}
                />
                <Num
                  label="Alto (cm)"
                  value={s.height}
                  min={180}
                  onChange={(v) => patch({ height: v })}
                />
                <Num
                  label="Zócalo o friso (cm, 0 si no hay)"
                  value={s.wainscotHeight}
                  onChange={(v) => patch({ wainscotHeight: v })}
                />
              </div>
              <p className="note">Arriba en el plano es donde está la ventana (si hay).</p>
            </>
          )}
          {step === 1 && (
            <>
              {s.doors.map((d, k) => (
                <fieldset key={k} className="g2">
                  <legend>
                    Puerta {s.doors.length > 1 ? k + 1 : ''}
                    <IconButton
                      icon="trash"
                      label="Quitar esta puerta"
                      onClick={() => patch({ doors: s.doors.filter((_, j) => j !== k) })}
                    />
                  </legend>
                  <WallSelect value={d.wall} onChange={(wall) => setDoor(k, { wall })} />
                  <Num
                    label="Desde la esquina (cm)"
                    value={d.from}
                    onChange={(from) => setDoor(k, { from })}
                  />
                  <Num
                    label="Ancho (cm)"
                    value={d.width}
                    min={30}
                    onChange={(width) => setDoor(k, { width })}
                  />
                  <Num
                    label="Alto (cm)"
                    value={d.height}
                    min={50}
                    onChange={(height) => setDoor(k, { height })}
                  />
                  <label className="field">
                    <span>Abre</span>
                    <select
                      value={d.swing}
                      onChange={(e) =>
                        setDoor(k, { swing: e.currentTarget.value as DoorSpec['swing'] })
                      }
                    >
                      <option value="inward">Hacia dentro</option>
                      <option value="outward">Hacia fuera</option>
                      <option value="folding">Plegable</option>
                    </select>
                  </label>
                  <label className="field">
                    <span>Bisagra</span>
                    <select
                      value={d.hinge}
                      onChange={(e) =>
                        setDoor(k, { hinge: e.currentTarget.value as DoorSpec['hinge'] })
                      }
                    >
                      <option value="start">Lado de la esquina</option>
                      <option value="end">Lado contrario</option>
                    </select>
                  </label>
                </fieldset>
              ))}
              <button onClick={() => patch({ doors: [...s.doors, { ...emptySpec().doors[0] }] })}>
                + Otra puerta
              </button>
              <p className="note">
                «Desde la esquina» se mide desde la izquierda (paredes de arriba y abajo) o desde
                arriba (paredes de los lados).
              </p>
            </>
          )}
          {step === 2 && (
            <>
              {s.windows.map((w, k) => (
                <fieldset key={k} className="g2">
                  <legend>
                    Ventana {s.windows.length > 1 ? k + 1 : ''}
                    <IconButton
                      icon="trash"
                      label="Quitar esta ventana"
                      onClick={() => patch({ windows: s.windows.filter((_, j) => j !== k) })}
                    />
                  </legend>
                  <WallSelect value={w.wall} onChange={(wall) => setWin(k, { wall })} />
                  <Num
                    label="Desde la esquina (cm)"
                    value={w.from}
                    onChange={(from) => setWin(k, { from })}
                  />
                  <Num
                    label="Ancho (cm)"
                    value={w.width}
                    min={20}
                    onChange={(width) => setWin(k, { width })}
                  />
                  <Num
                    label="Alto (cm)"
                    value={w.height}
                    min={20}
                    onChange={(height) => setWin(k, { height })}
                  />
                  <Num
                    label="Altura desde el suelo (cm)"
                    value={w.sill}
                    onChange={(sill) => setWin(k, { sill })}
                  />
                </fieldset>
              ))}
              <button
                onClick={() => patch({ windows: [...s.windows, { ...emptySpec().windows[0] }] })}
              >
                + Otra ventana
              </button>
            </>
          )}
          {step === 3 && (
            <>
              {s.structures.map((st, k) => (
                <fieldset key={k} className="g2">
                  <legend>
                    {st.kind === 'pillar' ? 'Pilar en esquina' : 'Viga junto al techo'}
                    <IconButton
                      icon="trash"
                      label="Quitar"
                      onClick={() => patch({ structures: s.structures.filter((_, j) => j !== k) })}
                    />
                  </legend>
                  {st.kind === 'pillar' ? (
                    <>
                      <label className="field">
                        <span>Esquina</span>
                        <select
                          value={st.corner}
                          onChange={(e) => setSt(k, { corner: e.currentTarget.value as Corner })}
                        >
                          {(Object.keys(CORNER_NAMES) as Corner[]).map((c) => (
                            <option key={c} value={c}>
                              {CORNER_NAMES[c]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <Num
                        label="Ancho (cm, de izquierda a derecha)"
                        value={st.w}
                        min={5}
                        onChange={(w) => setSt(k, { w })}
                      />
                      <Num
                        label="Fondo (cm, de arriba abajo)"
                        value={st.d}
                        min={5}
                        onChange={(d) => setSt(k, { d })}
                      />
                    </>
                  ) : (
                    <>
                      <WallSelect value={st.wall} onChange={(wall) => setSt(k, { wall })} />
                      <Num
                        label="Cuánto sale de la pared (cm)"
                        value={st.depth}
                        min={5}
                        onChange={(depth) => setSt(k, { depth })}
                      />
                      <Num
                        label="Cuánto baja del techo (cm)"
                        value={st.thickness}
                        min={5}
                        onChange={(thickness) => setSt(k, { thickness })}
                      />
                    </>
                  )}
                </fieldset>
              ))}
              <div className="row">
                <button
                  onClick={() =>
                    patch({
                      structures: [...s.structures, { kind: 'pillar', corner: 'SE', w: 25, d: 25 }],
                    })
                  }
                >
                  + Pilar
                </button>
                <button
                  onClick={() =>
                    patch({
                      structures: [
                        ...s.structures,
                        { kind: 'beam', wall: 'N', depth: 25, thickness: 30 },
                      ],
                    })
                  }
                >
                  + Viga
                </button>
              </div>
              {!s.structures.length && (
                <p className="note">Si no hay pilares ni vigas, sigue adelante.</p>
              )}
            </>
          )}
          {step === 4 && (
            <>
              <p>
                <b>{s.name || 'Habitación nueva'}</b>: {s.width} × {s.length} cm, {s.height} cm de
                alto. {s.doors.length} puerta{s.doors.length === 1 ? '' : 's'}, {s.windows.length}{' '}
                ventana{s.windows.length === 1 ? '' : 's'}, {s.structures.length} pilares o vigas.
              </p>
              <p className="note">
                Empieza vacía; los muebles se añaden desde la pestaña Muebles. Tu habitación de
                ahora se guarda antes en la galería de diseños.
              </p>
            </>
          )}
          {problems.length > 0 && step > 0 && (
            <ul className="warn full">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
        </div>
        <PlanPreview
          className="wizard-plan"
          room={preview.room}
          openings={preview.openings}
          placed={[]}
        />
      </div>
      <div className="wizard-nav">
        <button disabled={step === 0} onClick={() => setStep(step - 1)}>
          Atrás
        </button>
        {step < STEPS.length - 1 ? (
          <button className="primary" onClick={() => setStep(step + 1)}>
            Siguiente
          </button>
        ) : (
          <button className="primary" disabled={busy || problems.length > 0} onClick={create}>
            Crear habitación
          </button>
        )}
      </div>
    </Modal>
  );
}
