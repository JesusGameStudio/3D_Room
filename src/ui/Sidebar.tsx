import { useMemo } from 'react';
import { ADDABLE, makeItem } from '../model/catalog';
import { WALL_NAMES } from '../model/labels';
import { defaultLeds } from '../model/room-defaults';
import type { Corner, Item, LedConfig, WallId } from '../model/types';
import { useDerived } from '../store/derived';
import { useProject } from '../store/project';
import { useSettings, type SideTab } from '../store/settings';
import { thumbKey } from '../three/thumbnails';
import { DesignsPanel, UndoRedo } from './Designs';
import { ColorField, NumField } from './fields';
import { DayNight, Icon, type IconName } from './icons';
import { Inspector } from './Inspector';
import { RoomWarnings } from './RoomWarnings';
import { LedColors } from './LedColors';
import { useThumbs } from './useThumbs';

function RoomPanel() {
  const room = useProject((s) => s.project.room);
  const setRoom = useProject((s) => s.setRoom);
  return (
    <>
      <h3>Medidas (cm)</h3>
      <div className="g4">
        <NumField
          label="Ancho"
          value={room.width}
          min={100}
          max={2000}
          onCommit={(width) => setRoom({ width })}
        />
        <NumField
          label="Largo"
          value={room.length}
          min={100}
          max={2000}
          onCommit={(length) => setRoom({ length })}
        />
        <NumField
          label="Alto"
          value={room.height}
          min={180}
          max={500}
          onCommit={(height) => setRoom({ height })}
        />
        <NumField
          label="Zócalo"
          value={room.wainscotHeight}
          min={0}
          max={500}
          onCommit={(wainscotHeight) => setRoom({ wainscotHeight })}
        />
      </div>
      <h3>Colores</h3>
      <div className="swatches">
        <ColorField
          round
          label="Pared"
          value={room.wallColor}
          onCommit={(wallColor) => setRoom({ wallColor })}
        />
        <ColorField
          round
          label="Zócalo"
          value={room.wainscotColor}
          onCommit={(wainscotColor) => setRoom({ wainscotColor })}
        />
        <ColorField
          round
          label="Zócalo ventana"
          value={room.wainscotColors?.N ?? room.wainscotColor}
          onCommit={(c) => setRoom({ wainscotColors: { ...room.wainscotColors, N: c } })}
        />
        <ColorField
          round
          label="Línea"
          value={room.trimColor ?? '#2f6db5'}
          onCommit={(trimColor) => setRoom({ trimColor })}
        />
        <ColorField
          round
          label="Suelo"
          value={room.floorColor}
          onCommit={(floorColor) => setRoom({ floorColor })}
        />
        <ColorField
          round
          label="Techo"
          value={room.ceilingColor ?? '#c9cbd0'}
          onCommit={(ceilingColor) => setRoom({ ceilingColor })}
        />
      </div>
    </>
  );
}

function Tile({
  item,
  url,
  onClick,
  title,
  dim,
  active,
  badge,
}: {
  item: Item;
  url?: string;
  onClick: () => void;
  title: string;
  dim?: boolean;
  active?: boolean;
  badge?: IconName;
}) {
  return (
    <button
      className={`tile${dim ? ' dim' : ''}${active ? ' on' : ''}`}
      onClick={onClick}
      title={title}
    >
      {url ? (
        <img src={url} alt="" width={64} height={64} />
      ) : (
        <span className="swatch big" style={{ background: item.color }} />
      )}
      <span className="tile-name">{item.name}</span>
      {badge && (
        <span className="tile-badge">
          <Icon name={badge} size={14} />
        </span>
      )}
    </button>
  );
}

function ItemsPanel() {
  const { stored } = useDerived();
  const putBack = useProject((s) => s.putBack);
  const add = useProject((s) => s.addFromCatalog);
  const catalog = useMemo(() => ADDABLE.map((e) => makeItem(e.id, { id: e.id })), []);
  const thumbs = useThumbs(useMemo(() => [...stored, ...catalog], [stored, catalog]));
  return (
    <>
      <h3>Tus muebles quitados</h3>
      {stored.length ? (
        <div className="tiles">
          {stored.map((i) => (
            <Tile
              key={i.id}
              item={i}
              url={thumbs[thumbKey(i)]}
              badge="plus"
              title={`Volver a poner ${i.name}`}
              onClick={() => putBack(i.id)}
            />
          ))}
        </div>
      ) : (
        <p className="note">Todos están puestos. Lo que quites aparecerá aquí.</p>
      )}
      <h3>Añadir</h3>
      <div className="tiles">
        {catalog.map((i) => (
          <Tile
            key={i.id}
            item={i}
            url={thumbs[thumbKey(i)]}
            title={`Añadir ${i.name}`}
            onClick={() => add(i.catalogId)}
          />
        ))}
      </div>
    </>
  );
}

const CORNERS: Corner[] = ['NW', 'NE', 'SW', 'SE'];

function Switch({
  on,
  onClick,
  icon,
  label,
}: {
  on: boolean;
  onClick: () => void;
  icon: IconName;
  label: string;
}) {
  return (
    <button
      className={`switch-row${on ? ' on' : ''}`}
      role="switch"
      aria-checked={on}
      onClick={onClick}
    >
      <Icon name={icon} />
      <span>{label}</span>
      <span className="knob" />
    </button>
  );
}

function LightsPanel() {
  const s = useSettings();
  const leds = useProject((st) => st.project.room.leds) ?? defaultLeds();
  const setRoom = useProject((st) => st.setRoom);
  const set = (patch: Partial<LedConfig>) => setRoom({ leds: { ...leds, ...patch } });
  return (
    <>
      <div className="switches">
        <div className="switch-row static">
          <span>Hora del día</span>
          <DayNight
            day={s.light === 'day'}
            onChange={(day) => s.set({ light: day ? 'day' : 'night' })}
          />
        </div>
        <Switch
          icon="bulb"
          label="Luz del ventilador"
          on={s.lampOn}
          onClick={() => s.set({ lampOn: !s.lampOn })}
        />
        <Switch
          icon="leds"
          label="Tira LED"
          on={s.ledsOn}
          onClick={() => s.set({ ledsOn: !s.ledsOn })}
        />
        <Switch
          icon="fan"
          label="Ventilador"
          on={s.fanOn}
          onClick={() => s.set({ fanOn: !s.fanOn })}
        />
      </div>
      <h3>Color de los LED</h3>
      <LedColors />
      <h3>Por dónde va la tira</h3>
      <div className="toggles">
        {(['N', 'E', 'S', 'W'] as WallId[]).map((w) => (
          <button
            key={w}
            className={leds.walls[w] ? 'on' : ''}
            aria-pressed={leds.walls[w]}
            onClick={() => set({ walls: { ...leds.walls, [w]: !leds.walls[w] } })}
          >
            {WALL_NAMES[w]}
          </button>
        ))}
      </div>
      <h3>Bajadas en las esquinas</h3>
      <div className="toggles">
        {CORNERS.map((c) => (
          <button
            key={c}
            className={leds.drops[c] ? 'on' : ''}
            aria-pressed={leds.drops[c]}
            onClick={() => set({ drops: { ...leds.drops, [c]: !leds.drops[c] } })}
          >
            {WALL_NAMES[c[0] as WallId]}–{WALL_NAMES[c[1] as WallId]}
          </button>
        ))}
      </div>
      <div className="g4" style={{ marginTop: 8 }}>
        <NumField
          label="Bajan hasta"
          value={leds.dropTo}
          min={0}
          max={250}
          onCommit={(dropTo) => set({ dropTo })}
        />
      </div>
    </>
  );
}

const TABS: [SideTab, IconName, string][] = [
  ['room', 'room', 'Habitación'],
  ['items', 'sofa', 'Muebles'],
  ['lights', 'bulb', 'Luces'],
  ['designs', 'grid', 'Diseños'],
];

export function Sidebar() {
  const tab = useSettings((s) => s.tab);
  const setS = useSettings((s) => s.set);
  return (
    <aside>
      <header className="side-head">
        <h1>Mi habitación</h1>
        <RoomWarnings />
        <span className="grow" />
        <UndoRedo />
      </header>
      <Inspector />
      <nav className="tabs" role="tablist">
        {TABS.map(([id, icon, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'on' : ''}
            onClick={() => setS({ tab: id })}
          >
            <Icon name={icon} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <div className="tab-body" role="tabpanel">
        {tab === 'room' && <RoomPanel />}
        {tab === 'items' && <ItemsPanel />}
        {tab === 'lights' && <LightsPanel />}
        {tab === 'designs' && <DesignsPanel />}
      </div>
    </aside>
  );
}
