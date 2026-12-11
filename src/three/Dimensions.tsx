import { Html, Line } from '@react-three/drei';
import { extent, itemFootprint, wallPose } from '../logic/geometry';
import type { Item, Room } from '../model/types';
import { useProject } from '../store/project';
import { worldX, worldZ } from './units';

type P = [number, number]; // cm

function Cota({ room, a, b, label }: { room: Room; a: P; b: P; label: number }) {
  if (label < 1) return null;
  const y = 0.03;
  const pts: [number, number, number][] = [
    [worldX(room, a[0]), y, worldZ(room, a[1])],
    [worldX(room, b[0]), y, worldZ(room, b[1])],
  ];
  const mid: [number, number, number] = [
    (pts[0][0] + pts[1][0]) / 2,
    y,
    (pts[0][2] + pts[1][2]) / 2,
  ];
  // marcas en los extremos, perpendiculares a la cota
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len = Math.hypot(dx, dz) || 1;
  const t: P = [(-dz / len) * 5, (dx / len) * 5];
  const tick = (p: P): [number, number, number][] => [
    [worldX(room, p[0] - t[0]), y, worldZ(room, p[1] - t[1])],
    [worldX(room, p[0] + t[0]), y, worldZ(room, p[1] + t[1])],
  ];
  return (
    <>
      <Line points={pts} color="#2f6fed" lineWidth={1.5} depthTest={false} renderOrder={17} />
      <Line points={tick(a)} color="#2f6fed" lineWidth={1.5} depthTest={false} renderOrder={17} />
      <Line points={tick(b)} color="#2f6fed" lineWidth={1.5} depthTest={false} renderOrder={17} />
      <group position={mid}>
        <Html center className="dim cota" zIndexRange={[9, 0]}>
          {Math.round(label)}
        </Html>
      </group>
    </>
  );
}

/** Cotas del objeto seleccionado a las paredes, en planta. */
export function Dimensions({ item }: { item: Item }) {
  const room = useProject((s) => s.project.room);
  const plan = useProject((s) => s.view) === 'plan';
  if (!plan) return null;
  const p = item.placement;
  if (p.mode === 'wall') {
    // a lo largo de la pared, un poco hacia dentro
    const len = p.wall === 'N' || p.wall === 'S' ? room.width : room.length;
    const off = item.d + 12;
    const pt = (along: number): P => {
      const q = wallPose(p.wall, along, off, room);
      return [q.x, q.z];
    };
    const l = p.along - item.w / 2;
    const r = p.along + item.w / 2;
    return (
      <>
        <Cota room={room} a={pt(0)} b={pt(l)} label={l} />
        <Cota room={room} a={pt(r)} b={pt(len)} label={len - r} />
      </>
    );
  }
  const e = extent(itemFootprint(item, room));
  const cx = (e.minX + e.maxX) / 2;
  const cz = (e.minZ + e.maxZ) / 2;
  return (
    <>
      <Cota room={room} a={[0, cz]} b={[e.minX, cz]} label={e.minX} />
      <Cota room={room} a={[e.maxX, cz]} b={[room.width, cz]} label={room.width - e.maxX} />
      <Cota room={room} a={[cx, 0]} b={[cx, e.minZ]} label={e.minZ} />
      <Cota room={room} a={[cx, e.maxZ]} b={[cx, room.length]} label={room.length - e.maxZ} />
    </>
  );
}
