import { useEffect, useRef, useState } from 'react';
import { beginGesture, endGesture } from '../store/project';

/** Número entero que se aplica al salir del campo o con Intro. Si no es válido, vuelve al valor. */
export function NumField({
  label,
  value,
  min,
  max,
  onCommit,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onCommit: (v: number) => void;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const v = Math.round(Number(text));
    if (
      text.trim() === '' ||
      !Number.isFinite(v) ||
      (min != null && v < min) ||
      (max != null && v > max)
    ) {
      setText(String(value));
      return;
    }
    if (v !== value) onCommit(v);
    else setText(String(value));
  };
  return (
    <label>
      {label}
      <input
        type="number"
        value={text}
        min={min}
        max={max}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
    </label>
  );
}

/**
 * Color: se ve en la escena mientras lo eliges. Todo lo que cambias hasta cerrar el selector
 * cuenta como un solo paso de deshacer.
 */
export function ColorField({
  label,
  value,
  onCommit,
  round,
}: {
  label: string;
  value: string;
  onCommit: (v: string) => void;
  /** Muestra solo una bolita de color con el nombre debajo. */
  round?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const cb = useRef(onCommit);
  cb.current = onCommit;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (document.activeElement !== el) el.value = value;
  }, [value]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onInput = () => {
      beginGesture();
      cb.current(el.value);
    };
    const onChange = () => {
      cb.current(el.value);
      endGesture();
    };
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('blur', endGesture);
    return () => {
      el.removeEventListener('input', onInput);
      el.removeEventListener('change', onChange);
      el.removeEventListener('blur', endGesture);
    };
  }, []);
  return (
    <label className={round ? 'swatchfield' : undefined} title={label}>
      {!round && label}
      <input ref={ref} type="color" defaultValue={value} aria-label={label} />
      {round && <span>{label}</span>}
    </label>
  );
}
