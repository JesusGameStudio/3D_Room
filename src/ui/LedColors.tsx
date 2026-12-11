import { defaultLeds } from '../model/room-defaults';
import type { LedConfig } from '../model/types';
import { useProject } from '../store/project';
import { useSettings } from '../store/settings';
import { ColorField } from './fields';

/** Colores rápidos para la tira LED. */
const LED_COLORS = [
  '#7f5fff',
  '#2f6dff',
  '#00c8ff',
  '#19d27a',
  '#ff3df2',
  '#ff3355',
  '#ff8a1f',
  '#ffd23f',
];

/** Elegir el color de los LED: como en las fotos, blanco, arcoíris o un color. */
export function LedColors() {
  const leds = useProject((s) => s.project.room.leds) ?? defaultLeds();
  const setRoom = useProject((s) => s.setRoom);
  const ledsOn = useSettings((s) => s.ledsOn);
  const setS = useSettings((s) => s.set);
  const set = (patch: Partial<LedConfig>) => {
    setRoom({ leds: { ...leds, ...patch } });
    if (!ledsOn) setS({ ledsOn: true });
  };
  const chip = (key: string, label: string, active: boolean, style: string, f: () => void) => (
    <button
      key={key}
      className={`chip${active ? ' on' : ''}`}
      style={{ background: style }}
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={f}
    />
  );
  return (
    <div className="chips">
      {chip(
        'photos',
        'Como en las fotos',
        leds.mode === 'photos',
        'radial-gradient(circle at 30% 30%, #ff5ad9 0 12%, transparent 13%), radial-gradient(circle at 70% 65%, #5a8cff 0 12%, transparent 13%), #f4f6ff',
        () => set({ mode: 'photos' }),
      )}
      {chip('white', 'Blanco frío', leds.mode === 'white', '#eef4ff', () => set({ mode: 'white' }))}
      {chip(
        'rainbow',
        'Arcoíris',
        leds.mode === 'rainbow',
        'conic-gradient(#f33, #fd3, #3f6, #3cf, #63f, #f3c, #f33)',
        () => set({ mode: 'rainbow' }),
      )}
      {LED_COLORS.map((c) =>
        chip(c, `Color ${c}`, leds.mode === 'color' && leds.color === c, c, () =>
          set({ mode: 'color', color: c }),
        ),
      )}
      <ColorField
        round
        label="Otro"
        value={leds.color}
        onCommit={(color) => set({ mode: 'color', color })}
      />
    </div>
  );
}
