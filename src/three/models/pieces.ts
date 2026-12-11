// Modelos procedurales hechos con cajas. Cada pieza lleva un acabado (madera, metal, tela…).
import type { Item } from '../../model/types';
import { shade } from '../style';

export interface Piece {
  /** Tamaño y posición en metros, en coordenadas locales (y = 0 en la base del objeto). */
  s: [number, number, number];
  p: [number, number, number];
  c: string;
  ry?: number;
  /** Acabado: cambia rugosidad y metal. */
  m?: Finish;
}

export type Finish = 'matte' | 'wood' | 'metal' | 'fabric' | 'gloss' | 'screen';

export const FINISH: Record<Finish, { roughness: number; metalness: number }> = {
  matte: { roughness: 0.75, metalness: 0 },
  wood: { roughness: 0.6, metalness: 0 },
  metal: { roughness: 0.35, metalness: 0.85 },
  fabric: { roughness: 0.95, metalness: 0 },
  gloss: { roughness: 0.25, metalness: 0 },
  screen: { roughness: 0.15, metalness: 0.2 },
};

export function pieces(i: Item): Piece[] {
  const out: Piece[] = [];
  const box = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    c: string,
    ry = 0,
    m: Finish = 'matte',
  ) => out.push({ s: [w, h, d], p: [x, y, z], c, ry, m });
  const w = i.w / 100;
  const d = i.d / 100;
  const h = i.h / 100;
  const c = i.color;

  switch (i.catalogId) {
    case 'cama': {
      box(w, h * 0.55, d, 0, h * 0.275, 0, shade(c, 0.55));
      box(w * 0.97, h * 0.45, d * 0.97, 0, h * 0.775, 0, c);
      box(
        w * 0.7,
        0.1,
        Math.min(0.35, d * 0.2),
        0,
        h + 0.05,
        -d / 2 + Math.min(0.28, d * 0.18),
        '#f5f3ee',
      );
      if (i.variant?.headboard !== false)
        box(w, h * 1.8, 0.05, 0, h * 0.9, -d / 2 + 0.025, shade(c, 0.45));
      break;
    }
    case 'litera': {
      const t = 0.05;
      const U = (i.clearanceBelow ?? 140) / 100;
      for (const a of [-1, 1])
        for (const b of [-1, 1]) box(t, h, t, a * (w / 2 - t / 2), h / 2, b * (d / 2 - t / 2), c);
      for (const b of [-1, 1]) {
        const z = b * (d / 2 - 0.015);
        box(w, 0.06, 0.03, 0, U + 0.03, z, c);
        box(w, 0.03, 0.03, 0, h - 0.015, z, c);
        box(w, 0.03, 0.03, 0, U + 0.22, z, c);
      }
      for (const a of [-1, 1]) {
        const x = a * (w / 2 - 0.015);
        box(0.03, 0.06, d, x, U + 0.03, 0, c);
        box(0.03, 0.03, d, x, h - 0.015, 0, c);
        box(0.03, 0.03, d, x, U + 0.22, 0, c);
      }
      box(w - 0.06, 0.02, d - 0.06, 0, U + 0.05, 0, shade(c, 1.6));
      box(w - 0.14, 0.1, d - 0.12, 0, U + 0.11, 0, '#f2f0ea');
      const x1 = w / 2 - 0.45;
      const x2 = w / 2 - 0.08;
      const lz = d / 2 + 0.02;
      for (const x of [x1, x2]) box(0.03, U + 0.25, 0.03, x, (U + 0.25) / 2, lz, c);
      for (let y = 0.3; y < U; y += 0.3) box(x2 - x1, 0.025, 0.035, (x1 + x2) / 2, y, lz, c);
      for (const y of [0.95, 1.2])
        box(0.4, 0.02, 0.2, -w / 2 + 0.27, y, -d / 2 + 0.12, shade(c, 1.5));
      break;
    }
    case 'escritorio':
      box(w, 0.03, d, 0, h - 0.015, 0, c, 0, 'wood');
      for (const a of [-1, 1]) {
        box(
          0.05,
          h - 0.03,
          0.05,
          a * (w / 2 - 0.05),
          (h - 0.03) / 2,
          d / 2 - 0.06,
          '#d8d8d8',
          0,
          'metal',
        );
        box(
          0.05,
          h - 0.03,
          0.05,
          a * (w / 2 - 0.05),
          (h - 0.03) / 2,
          -d / 2 + 0.06,
          '#d8d8d8',
          0,
          'metal',
        );
      }
      box(w - 0.1, 0.08, 0.02, 0, h - 0.07, -d / 2 + 0.04, '#d8d8d8', 0, 'metal');
      break;
    case 'silla': {
      const k = '#1b1c1f';
      const sh = h * 0.45;
      const r = Math.min(w, d) / 2 - 0.03;
      for (let n = 0; n < 5; n++) {
        const a = (n * 2 * Math.PI) / 5;
        box(r, 0.03, 0.04, (Math.cos(a) * r) / 2, 0.07, (Math.sin(a) * r) / 2, k, -a);
        box(0.05, 0.05, 0.05, Math.cos(a) * r, 0.025, Math.sin(a) * r, k);
      }
      box(0.05, sh - 0.1, 0.05, 0, 0.08 + (sh - 0.1) / 2, 0, '#8a8d93', 0, 'metal');
      box(w * 0.85, 0.08, d * 0.8, 0, sh, 0, c, 0, 'fabric');
      box(
        w * 0.8,
        h - sh - 0.25,
        0.06,
        0,
        sh + 0.2 + (h - sh - 0.25) / 2,
        -d * 0.38,
        c,
        0,
        'fabric',
      );
      box(0.06, 0.22, 0.04, 0, sh + 0.12, -d * 0.36, k);
      box(w * 0.5, 0.1, 0.05, 0, h - 0.06, -d * 0.4, shade(c, 0.8), 0, 'fabric');
      for (const a of [-1, 1]) {
        box(0.04, 0.18, 0.04, a * w * 0.4, sh + 0.1, 0, k);
        box(0.06, 0.03, d * 0.45, a * w * 0.4, sh + 0.2, 0, k);
      }
      break;
    }
    case 'sofa':
      box(w, h * 0.5, d, 0, h * 0.25, 0, c);
      box(w, h * 0.5, d * 0.25, 0, h * 0.75, -d * 0.375, shade(c, 0.85));
      for (const a of [-1, 1])
        box(w * 0.1, h * 0.3, d * 0.75, a * w * 0.45, h * 0.65, d * 0.125, shade(c, 0.85));
      break;
    case 'estanteria': {
      for (const a of [-1, 1]) box(0.03, h, d, a * (w / 2 - 0.015), h / 2, 0, c);
      const n = Math.max(2, Math.round(h / 0.35));
      for (let k = 0; k <= n; k++) box(w - 0.06, 0.025, d, 0, 0.0125 + (k * (h - 0.025)) / n, 0, c);
      box(w, h, 0.01, 0, h / 2, -d / 2 + 0.005, shade(c, 0.7));
      break;
    }
    case 'cubos': {
      const cols = Math.max(1, Math.round(w / 0.33));
      const rows = Math.max(1, Math.round(h / 0.32));
      const t = 0.02;
      for (const a of [-1, 1]) box(t, h, d, a * (w / 2 - t / 2), h / 2, 0, c);
      for (let k = 0; k <= rows; k++) box(w - 2 * t, t, d, 0, t / 2 + (k * (h - t)) / rows, 0, c);
      for (let k = 1; k < cols; k++) box(t, h - 2 * t, d, -w / 2 + (k * w) / cols, h / 2, 0, c);
      box(w, h, 0.01, 0, h / 2, -d / 2 + 0.005, shade(c, 0.75));
      // cajas de tela en algunos huecos (alternas, como suele estar)
      const cw = (w - t) / cols - t;
      const ch = (h - t) / rows - t;
      const fabrics = ['#6f7f8f', '#b9ab95', '#4f5a66'];
      for (let r = 0; r < rows; r++)
        for (let q = 0; q < cols; q++) {
          if ((r + q) % 2) continue;
          const x = -w / 2 + t + (q + 0.5) * (cw + t) - t / 2;
          const y = t + (r + 0.5) * (ch + t) - t / 2;
          box(cw * 0.94, ch * 0.92, d * 0.9, x, y, 0.01, fabrics[(r * cols + q) % 3], 0, 'fabric');
          box(
            cw * 0.3,
            0.02,
            0.01,
            x,
            y + ch * 0.3,
            d * 0.46,
            shade(fabrics[(r * cols + q) % 3], 0.6),
            0,
            'fabric',
          );
        }
      break;
    }
    case 'baldas': {
      const n = Math.max(2, Math.round(h / 0.3) + 1);
      for (let k = 0; k < n; k++) box(w, 0.02, d, 0, 0.01 + (k * (h - 0.02)) / (n - 1), 0, c);
      for (const a of [-1, 1]) box(0.02, h, 0.02, a * w * 0.4, h / 2, -d / 2 + 0.01, shade(c, 0.5));
      break;
    }
    case 'cuadro':
      box(w, h, d, 0, h / 2, 0, shade(c, 0.5));
      box(w * 0.92, h * 0.92, d, 0, h / 2, 0.002, c);
      break;
    case 'tele':
      box(w, h, d, 0, h / 2, 0, c);
      box(w * 0.95, h * 0.9, 0.005, 0, h / 2, d / 2, '#151a20', 0, 'screen');
      break;
    case 'monitor':
      box(w * 0.35, 0.015, d, 0, 0.008, 0, c);
      box(0.04, h * 0.4, 0.03, 0, h * 0.2, -d * 0.2, c);
      box(w, h * 0.7, 0.03, 0, h * 0.65, 0, c);
      box(w * 0.95, h * 0.64, 0.005, 0, h * 0.65, 0.016, '#151a20', 0, 'screen');
      break;
    case 'lampara':
      box(w * 0.8, 0.03, d * 0.8, 0, 0.015, 0, shade(c, 0.4));
      box(0.025, h * 0.8, 0.025, 0, h * 0.4, 0, shade(c, 0.4));
      box(w, h * 0.22, d, 0, h * 0.89, 0, c);
      break;
    case 'planta':
      box(w * 0.7, h * 0.35, d * 0.7, 0, h * 0.175, 0, '#8a5f3c');
      box(w, h * 0.65, d, 0, h * 0.675, 0, c);
      break;
    case 'armario':
      box(w, h, d, 0, h / 2, 0, c);
      box(0.008, h * 0.94, 0.01, 0, h / 2, d / 2, shade(c, 0.4));
      for (const a of [-1, 1]) box(0.02, 0.18, 0.03, a * 0.05, h * 0.5, d / 2 + 0.01, '#555555');
      break;
    case 'comoda':
    case 'mesilla': {
      box(w, h, d, 0, h / 2, 0, c);
      const n = i.catalogId === 'comoda' ? 3 : 2;
      for (let k = 0; k < n; k++) {
        const y = (h * (k + 0.5)) / n;
        box(w * 0.92, (h / n) * 0.82, 0.01, 0, y, d / 2, shade(c, 0.9));
        box(0.12, 0.018, 0.025, 0, y, d / 2 + 0.015, '#555555');
      }
      break;
    }
    case 'ventilador':
      // la barra y el motor; las aspas y el plafón están en FanParts
      box(0.03, h * 0.55, 0.03, 0, h * 0.72, 0, '#9a9a9a', 0, 'metal');
      box(0.1, 0.03, 0.1, 0, h - 0.015, 0, c);
      box(0.2, 0.08, 0.2, 0, h * 0.42, 0, c, 0, 'gloss');
      break;
    default:
      box(w, h, d, 0, h / 2, 0, c);
  }
  return out;
}
