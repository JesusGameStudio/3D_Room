import { useEffect, useRef, useState } from 'react';
import { defaultLeds } from '../model/room-defaults';
import { useProject } from '../store/project';
import { useSettings } from '../store/settings';
import { LedColors } from './LedColors';
import { DayNight, Icon, IconButton } from './icons';

function LedButton() {
  const ledsOn = useSettings((s) => s.ledsOn);
  const setS = useSettings((s) => s.set);
  const leds = useProject((s) => s.project.room.leds) ?? defaultLeds();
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
  const dot =
    leds.mode === 'color'
      ? leds.color
      : leds.mode === 'rainbow'
        ? 'conic-gradient(#f33, #fd3, #3f6, #3cf, #63f, #f3c, #f33)'
        : '#eef4ff';
  return (
    <div className="pop-anchor" ref={box}>
      <button
        className={`ib${ledsOn ? ' on' : ''}`}
        title="Tira LED: color"
        aria-label="Tira LED: color"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name="leds" />
        <span className="led-dot" style={{ background: ledsOn ? dot : 'transparent' }} />
      </button>
      {open && (
        <div className="pop" role="dialog" aria-label="Color de los LED">
          <div className="pop-head">
            <span>Tira LED</span>
            <button
              className={`switch${ledsOn ? ' on' : ''}`}
              role="switch"
              aria-checked={ledsOn}
              onClick={() => setS({ ledsOn: !ledsOn })}
            >
              {ledsOn ? 'Encendida' : 'Apagada'}
            </button>
          </div>
          <LedColors />
        </div>
      )}
    </div>
  );
}

/** Subir o bajar el estor de la ventana (cambia también su hueco para los choques). */
function BlindButton() {
  const openings = useProject((s) => s.project.openings);
  const setOpenings = useProject((s) => s.setOpenings);
  const win = openings.find((o) => o.kind === 'window');
  if (!win) return null;
  const down = (win.blind ?? 0.45) > 0.5;
  return (
    <IconButton
      icon={down ? 'blindDown' : 'blindUp'}
      label={down ? 'Subir el estor' : 'Bajar el estor'}
      on={down}
      onClick={() =>
        setOpenings(openings.map((o) => (o.kind === 'window' ? { ...o, blind: down ? 0 : 1 } : o)))
      }
    />
  );
}

export function Toolbar() {
  const view = useProject((s) => s.view);
  const setView = useProject((s) => s.setView);
  const s = useSettings();
  const [help, setHelp] = useState(false);
  return (
    <>
      <div id="top">
        <div className="seg" role="toolbar" aria-label="Vista">
          <IconButton
            icon="cube"
            label="Vista 3D"
            on={view === '3d'}
            onClick={() => setView('3d')}
          />
          <IconButton
            icon="plan"
            label="Planta"
            on={view === 'plan'}
            onClick={() => setView('plan')}
          />
        </div>
        <div className="seg" role="toolbar" aria-label="Luces">
          <DayNight
            day={s.light === 'day'}
            onChange={(day) => s.set({ light: day ? 'day' : 'night' })}
          />
          <IconButton
            icon="bulb"
            label={s.lampOn ? 'Apagar la luz del ventilador' : 'Encender la luz del ventilador'}
            on={s.lampOn}
            onClick={() => s.set({ lampOn: !s.lampOn })}
          />
          <LedButton />
        </div>
        <div className="seg" role="toolbar" aria-label="Habitación">
          <BlindButton />
          <IconButton
            icon="fan"
            label={s.fanOn ? 'Parar el ventilador' : 'Encender el ventilador'}
            on={s.fanOn}
            onClick={() => s.set({ fanOn: !s.fanOn })}
          />
          <IconButton
            icon="door"
            label={s.doorOpen ? 'Cerrar la puerta' : 'Abrir la puerta'}
            on={s.doorOpen}
            onClick={() => s.set({ doorOpen: !s.doorOpen })}
          />
          <IconButton
            icon="ceiling"
            label={s.showCeiling ? 'Quitar el techo' : 'Poner el techo'}
            on={s.showCeiling}
            onClick={() => s.set({ showCeiling: !s.showCeiling })}
          />
        </div>
        <div className="seg end" role="toolbar" aria-label="Ajustes">
          <IconButton
            icon="hd"
            label={
              s.quality === 'high'
                ? 'Calidad alta (pulsa para baja, va más fluido)'
                : 'Calidad baja (pulsa para alta)'
            }
            on={s.quality === 'high'}
            onClick={() => s.set({ quality: s.quality === 'high' ? 'low' : 'high' })}
          />
          <IconButton icon="help" label="Cómo se usa" on={help} onClick={() => setHelp(!help)} />
        </div>
      </div>
      {help && (
        <div id="help" role="note">
          <button className="ib close" aria-label="Cerrar" onClick={() => setHelp(false)}>
            <Icon name="close" size={16} />
          </button>
          <ul>
            <li>
              <b>Mover:</b> arrastra un mueble (con Shift, de 1 en 1 cm).
            </li>
            <li>
              <b>Estirar:</b> los puntos azules.
            </li>
            <li>
              <b>Girar:</b> rueda del ratón sobre el mueble, o la tecla R.
            </li>
            <li>
              <b>Menú:</b> clic derecho o toque largo. Doble clic lo quita.
            </li>
            <li>
              <b>Cámara:</b> arrastra el fondo para girar; rueda para acercar.
            </li>
          </ul>
        </div>
      )}
    </>
  );
}
