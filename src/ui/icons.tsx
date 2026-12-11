// Iconos de línea propios (24 × 24, trazo del color del texto). Sin dependencias.
import type { ReactNode } from 'react';

const P: Record<string, ReactNode> = {
  cube: (
    <>
      <path d="M12 3 4 7.5v9L12 21l8-4.5v-9z" />
      <path d="M4 7.5 12 12l8-4.5M12 12v9" />
    </>
  ),
  plan: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="1.5" />
      <path d="M3.5 12h7v8.5M14 3.5V9h6.5" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
    </>
  ),
  moon: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />,
  bulb: (
    <>
      <path d="M9 17.5h6M10 21h4" />
      <path d="M12 3a6 6 0 0 0-3.6 10.8c.4.4.6.9.6 1.5v.7h6v-.7c0-.6.2-1.1.6-1.5A6 6 0 0 0 12 3z" />
    </>
  ),
  leds: (
    <>
      <path d="M3 8h18" />
      <circle cx="6" cy="8" r="1.2" />
      <circle cx="12" cy="8" r="1.2" />
      <circle cx="18" cy="8" r="1.2" />
      <path d="M6 12v3M12 12v5M18 12v3M9 13l-1 2M15 13l1 2" />
    </>
  ),
  fan: (
    <>
      <circle cx="12" cy="12" r="1.8" />
      <path d="M12 10.2C11 6 12.5 3 15.5 3.5c2 .4 1.5 3.5-1.7 6.7M13.8 12c4.2-1 7.2.5 6.7 3.5-.4 2-3.5 1.5-6.7-1.7M12 13.8c1 4.2-.5 7.2-3.5 6.7-2-.4-1.5-3.5 1.7-6.7M10.2 12C6 13 3 11.5 3.5 8.5c.4-2 3.5-1.5 6.7 1.7" />
    </>
  ),
  door: (
    <>
      <path d="M4 21h16M6 21V3.5h9V21" />
      <path d="M15 4.5 19 6v15" />
      <circle cx="12.5" cy="12.5" r=".8" />
    </>
  ),
  ceiling: (
    <>
      <path d="M3 10 12 4l9 6" />
      <path d="M5 9v11h14V9" />
      <path d="M9 20v-6h6v6" />
    </>
  ),
  hd: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="M7 9.5v5M7 12h3M10 9.5v5M13.5 9.5v5h1.5a2.5 2.5 0 0 0 0-5z" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4v.6" />
      <circle cx="12" cy="17" r=".6" />
    </>
  ),
  undo: <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />,
  redo: <path d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" />,
  rotate: (
    <>
      <path d="M20 12a8 8 0 1 1-2.3-5.7" />
      <path d="M20 4v5h-5" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="12" height="12" rx="2" />
      <path d="M15.5 8.5V5.5a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </>
  ),
  unlock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 7.7-1.5" />
    </>
  ),
  trash: (
    <>
      <path d="M4 6.5h16M9.5 6.5V4h5v2.5M6.5 6.5l1 14h9l1-14" />
      <path d="M10 10.5v6M14 10.5v6" />
    </>
  ),
  image: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m4 18 5-5 3.5 3.5L15 14l5 4.5" />
    </>
  ),
  model: (
    <>
      <path d="M12 3 4 7.5v9L12 21l8-4.5v-9z" />
      <path d="M12 12 4 7.5M12 12l8-4.5M12 12v9" strokeDasharray="2 2" />
    </>
  ),
  save: (
    <>
      <path d="M5 3.5h11l3.5 3.5v13.5H5z" />
      <path d="M8 3.5v5h7v-5M8 20.5v-6h8v6" />
    </>
  ),
  upload: <path d="M12 16V4M7 9l5-5 5 5M4.5 15v5h15v-5" />,
  download: <path d="M12 4v12M7 11l5 5 5-5M4.5 15v5h15v-5" />,
  wand: (
    <>
      <path d="m4 20 11-11M13.5 7.5l3 3" />
      <path d="M18 2.5v3M16.5 4h3M20 8.5v2M19 9.5h2M10 3v2M9 4h2" />
    </>
  ),
  room: (
    <>
      <path d="M3.5 6.5h17v13h-17z" />
      <path d="M3.5 10h3M17.5 6.5v3M7 19.5v-3" />
    </>
  ),
  sofa: (
    <>
      <path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3" />
      <path d="M3 11.5a1.5 1.5 0 0 1 3 0V14h12v-2.5a1.5 1.5 0 0 1 3 0V18H3zM5 18v2M19 18v2" />
    </>
  ),
  grid: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  alert: (
    <>
      <path d="M12 3.5 2.5 20h19z" />
      <path d="M12 10v4.5" />
      <circle cx="12" cy="17.2" r=".6" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  reset: (
    <>
      <path d="M4 12a8 8 0 1 0 2.3-5.7" />
      <path d="M4 4v5h5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  blindDown: (
    <>
      <rect x="3.5" y="3" width="17" height="3" rx="1" />
      <path d="M5 6v11h14V6M5 10h14M5 13.5h14M12 17v2.5" />
    </>
  ),
  blindUp: (
    <>
      <rect x="3.5" y="3" width="17" height="3" rx="1" />
      <path d="M5 6v3h14V6M12 9v2" />
      <path d="M5 21V12h14v9" strokeDasharray="1.5 2" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 9 5-9 5-9-5z" />
      <path d="m3 13 9 5 9-5" />
    </>
  ),
  cart: (
    <>
      <path d="M3 4h2.5l2.2 11h10.6L20.5 7H7" />
      <circle cx="9.5" cy="19" r="1.4" />
      <circle cx="17" cy="19" r="1.4" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h3.5l1.5-2.5h6L16.5 8H20v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  file: (
    <>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4M9 12h6M9 15.5h6" />
    </>
  ),
  home: (
    <>
      <path d="M3.5 11 12 4l8.5 7" />
      <path d="M6 9.5V20h12V9.5" />
    </>
  ),
};

export type IconName = keyof typeof P;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="ico"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {P[name]}
    </svg>
  );
}

/** Botón de solo icono con su nombre como texto de ayuda y para lectores de pantalla. */
export function IconButton({
  icon,
  label,
  on,
  onClick,
  disabled,
  danger,
}: {
  icon: IconName;
  label: string;
  on?: boolean;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      className={`ib${on ? ' on' : ''}${danger ? ' danger' : ''}`}
      title={label}
      aria-label={label}
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name={icon} />
    </button>
  );
}

/** Interruptor de día y noche: se ven los dos y se marca el que está puesto. */
export function DayNight({ day, onChange }: { day: boolean; onChange: (day: boolean) => void }) {
  return (
    <button
      className={`daynight${day ? ' is-day' : ' is-night'}`}
      role="switch"
      aria-checked={day}
      aria-label={day ? 'Es de día (pulsa para noche)' : 'Es de noche (pulsa para día)'}
      title={day ? 'Día (pulsa para noche)' : 'Noche (pulsa para día)'}
      onClick={() => onChange(!day)}
    >
      <span className="dn-knob" />
      <span className="dn-ico sun">
        <Icon name="sun" size={18} />
      </span>
      <span className="dn-ico moon">
        <Icon name="moon" size={18} />
      </span>
    </button>
  );
}
