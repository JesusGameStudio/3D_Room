import { CATALOG } from '../model/catalog';
import type { Item, Opening, Room } from '../model/types';
import {
  itemFootprint,
  itemPose,
  openingFootprint,
  openingPose,
  rectPoly,
  type Poly,
} from '../logic/geometry';

const pts = (p: Poly) => p.map((v) => `${v[0].toFixed(1)},${v[1].toFixed(1)}`).join(' ');

/** Plano pequeño (en SVG) de una distribución: N (ventana) arriba, como en la vista en planta. */
export function PlanPreview({
  room,
  openings,
  placed,
  className,
}: {
  room: Room;
  openings: Opening[];
  placed: Item[];
  className?: string;
}) {
  const m = 8;
  const floor = placed
    .filter((i) => !CATALOG[i.catalogId]?.wall && i.catalogId !== 'litera')
    .sort((a, b) => a.y - b.y);
  const lofts = placed.filter((i) => i.catalogId === 'litera');
  const onWall = placed.filter((i) => CATALOG[i.catalogId]?.wall);
  return (
    <svg
      className={className}
      viewBox={`${-m} ${-m} ${room.width + 2 * m} ${room.length + 2 * m}`}
      role="img"
      aria-label="Plano de la distribución"
    >
      <rect
        x={-4}
        y={-4}
        width={room.width + 8}
        height={room.length + 8}
        rx={3}
        className="pv-wall"
      />
      <rect x={0} y={0} width={room.width} height={room.length} className="pv-floor" />
      {room.structures
        .filter((s) => s.y < 100)
        .map((s) => (
          <rect
            key={s.id}
            x={s.x - s.w / 2}
            y={s.z - s.d / 2}
            width={s.w}
            height={s.d}
            className="pv-struct"
          />
        ))}
      {openings.map((o) =>
        o.kind === 'door' ? (
          <polygon key={o.id} points={pts(openingFootprint(o, room, 12))} className="pv-door" />
        ) : (
          <polygon
            key={o.id}
            points={pts(rectPoly(openingPose(o, room), 0, 0, o.width / 2, 4))}
            className="pv-window"
          />
        ),
      )}
      {floor.map((i) =>
        i.catalogId === 'silla' ? (
          <circle
            key={i.id}
            cx={itemPose(i, room).x}
            cy={itemPose(i, room).z}
            r={Math.min(i.w, i.d) / 2 - 4}
            fill={i.color}
            className="pv-item"
          >
            <title>{i.name}</title>
          </circle>
        ) : (
          <polygon
            key={i.id}
            points={pts(itemFootprint(i, room))}
            fill={i.color}
            className={CATALOG[i.catalogId]?.noCollide ? 'pv-rug' : 'pv-item'}
          >
            <title>{i.name}</title>
          </polygon>
        ),
      )}
      {lofts.map((i) => {
        const pose = itemPose(i, room);
        return (
          <g key={i.id}>
            <polygon points={pts(itemFootprint(i, room))} className="pv-loft">
              <title>{i.name}</title>
            </polygon>
            {(i.obstacles ?? []).map((r, k) => (
              <polygon
                key={k}
                points={pts(rectPoly(pose, r.x, r.z, r.w / 2 + 1, r.d / 2 + 1))}
                className="pv-leg"
              />
            ))}
          </g>
        );
      })}
      {onWall.map((i) => (
        <polygon key={i.id} points={pts(itemFootprint(i, room))} className="pv-onwall">
          <title>{i.name}</title>
        </polygon>
      ))}
    </svg>
  );
}
