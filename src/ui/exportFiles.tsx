// Exportar: foto PNG de la vista y plano acotado para imprimir o guardar como PDF.
import { renderToStaticMarkup } from 'react-dom/server';
import { extent, itemFootprint, openingPose } from '../logic/geometry';
import { CATALOG } from '../model/catalog';
import type { Project } from '../model/types';
import { activeLayout } from '../store/project';
import { captureFullPNG } from '../three/capture';
import { PlanPreview } from './PlanPreview';

const safe = (s: string) => s.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'habitacion';

function download(url: string, name: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
}

export async function exportPNG(project: Project): Promise<boolean> {
  const url = await captureFullPNG();
  if (!url) return false;
  download(url, `${safe(project.name)} - ${safe(activeLayout(project).name)}.png`);
  return true;
}

const PLAN_CSS = `
.pv-wall{fill:#5b5f68}.pv-floor{fill:#f1e8dc}.pv-struct{fill:#8b8f97}
.pv-door{fill:rgb(214 140 60/.2);stroke:#c07a2f;stroke-width:1.5}.pv-window{fill:#8fd0ee}
.pv-item{stroke:rgb(0 0 0/.55);stroke-width:1;fill-opacity:.55}.pv-rug{fill-opacity:.25}
.pv-loft{fill:rgb(20 20 24/.06);stroke:#1d1d1f;stroke-width:2.5;stroke-dasharray:6 4}
.pv-leg{fill:#1d1d1f}.pv-onwall{fill:#9aa3b5;opacity:.8}
body{font:13px system-ui,sans-serif;color:#222;margin:18px}
h1{font-size:18px;margin:0 0 2px}p{margin:0 0 12px;color:#555}
.plan{position:relative;width:100%;max-width:720px;margin:0 auto}
.plan svg{display:block;width:100%;height:auto}.plan svg+svg{position:absolute;inset:0}
table{border-collapse:collapse;width:100%;margin-top:16px}
th,td{border-bottom:1px solid #ddd;padding:4px 6px;text-align:left}td.n{text-align:right;font-variant-numeric:tabular-nums}
@page{margin:12mm}`;

/** Abre el plano acotado en una ventana para imprimir (o «Guardar como PDF»). */
export function printPlan(project: Project): boolean {
  const { room, openings } = project;
  const layout = activeLayout(project);
  const m = 8;
  const vb = `${-m} ${-m} ${room.width + 2 * m} ${room.length + 2 * m}`;
  const plan = renderToStaticMarkup(
    <PlanPreview room={room} openings={openings} placed={layout.placed} />,
  );
  const floor = layout.placed.filter((i) => !CATALOG[i.catalogId]?.wall);
  const fs = Math.max(6, Math.round(Math.min(room.width, room.length) / 40));
  const labels = renderToStaticMarkup(
    <svg viewBox={vb} xmlns="http://www.w3.org/2000/svg">
      <g fontFamily="system-ui,sans-serif" textAnchor="middle" fill="#111">
        <text x={room.width / 2} y={-1} fontSize={fs} fill="#fff">
          {room.width} cm
        </text>
        <text
          x={-1}
          y={room.length / 2}
          fontSize={fs}
          fill="#fff"
          transform={`rotate(-90 -1 ${room.length / 2})`}
        >
          {room.length} cm
        </text>
        {floor.map((i) => {
          const e = extent(itemFootprint(i, room));
          const cx = (e.minX + e.maxX) / 2;
          const cz = (e.minZ + e.maxZ) / 2;
          const small = Math.min(e.maxX - e.minX, e.maxZ - e.minZ) < fs * 3;
          return (
            <g key={i.id}>
              <text x={cx} y={cz - (small ? 0 : fs * 0.2)} fontSize={fs * (small ? 0.7 : 0.9)}>
                {i.name}
              </text>
              {!small && (
                <text x={cx} y={cz + fs} fontSize={fs * 0.75} fill="#444">
                  {i.w}×{i.d}
                </text>
              )}
            </g>
          );
        })}
        {openings.map((o) => {
          const p = openingPose(o, room);
          return (
            <text key={o.id} x={p.x} y={p.z + fs * 0.35} fontSize={fs * 0.7} fill="#7a4a12">
              {o.width}
            </text>
          );
        })}
      </g>
    </svg>,
  );
  const rows = layout.placed
    .map((i) => {
      const p = i.placement;
      const where =
        p.mode === 'floor' ? `suelo, x ${p.x} · z ${p.z}` : `pared ${p.wall}, a ${p.along} cm`;
      return `<tr><td>${esc(i.name)}</td><td class="n">${i.w} × ${i.d} × ${i.h}</td><td>${where}</td><td>${i.owned ? 'Ya lo tienes' : 'Comprar'}</td></tr>`;
    })
    .join('');
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(project.name)} – ${esc(layout.name)}</title><style>${PLAN_CSS}</style></head><body>
<h1>${esc(project.name)} · ${esc(layout.name)}</h1>
<p>${room.width} × ${room.length} cm, ${room.height} cm de alto. Ventana arriba. Medidas en cm.</p>
<div class="plan">${plan}${labels}</div>
<table><thead><tr><th>Mueble</th><th>Medidas (an × fo × al)</th><th>Dónde</th><th></th></tr></thead><tbody>${rows}</tbody></table>
<script>window.onload=()=>setTimeout(()=>window.print(),200)</script></body></html>`;
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  return true;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
