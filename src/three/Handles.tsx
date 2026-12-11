import { Line } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import { itemPose, toRoom } from '../logic/geometry';
import type { Handle } from '../logic/items';
import type { Item, Room } from '../model/types';
import { useProject } from '../store/project';
import { worldX, worldZ } from './units';

interface HandleSpec {
  k: Handle;
  /** Posición en metros, en la escena. */
  p: [number, number, number];
}

/** Dónde van los tiradores del objeto seleccionado. */
function handleSpecs(item: Item, room: Room, plan: boolean): HandleSpec[] {
  if (item.locked) return [];
  const p = item.placement;
  const pose = itemPose(item, room);
  const at = (lx: number, lz: number, y: number): [number, number, number] => {
    const [x, z] = toRoom(pose, lx, lz);
    return [worldX(room, x), y / 100, worldZ(room, z)];
  };
  if (p.mode === 'wall') {
    const front = item.d / 2;
    const my = item.y + item.h / 2;
    const r: HandleSpec[] = [
      { k: 'aL', p: at(-item.w / 2, front, my) },
      { k: 'aR', p: at(item.w / 2, front, my) },
    ];
    if (!plan)
      r.push({ k: 'yB', p: at(0, front, item.y) }, { k: 'yT', p: at(0, front, item.y + item.h) });
    return r;
  }
  const top = item.y + item.h;
  return [
    { k: '+x', p: at(item.w / 2, 0, top) },
    { k: '-x', p: at(-item.w / 2, 0, top) },
    { k: '+z', p: at(0, item.d / 2, top) },
    { k: '-z', p: at(0, -item.d / 2, top) },
  ];
}

/** Radio en píxeles de pantalla. */
const PX = 7;

/** Puntos azules para estirar. Siempre se ven por encima de todo y tienen el mismo tamaño en pantalla. */
export function Handles({ item }: { item: Item }) {
  const room = useProject((s) => s.project.room);
  const plan = useProject((s) => s.view) === 'plan';
  const group = useRef<Group>(null);
  useFrame(({ camera, size }) => {
    const g = group.current;
    if (!g) return;
    for (const h of g.children) {
      let r: number;
      if ('isOrthographicCamera' in camera) r = PX / camera.zoom;
      else {
        const fov = ((camera as { fov?: number }).fov ?? 40) * (Math.PI / 180);
        r = (camera.position.distanceTo(h.position) * 2 * Math.tan(fov / 2) * PX) / size.height;
      }
      h.scale.setScalar(r);
    }
  });
  return (
    <group ref={group} name="handles">
      {handleSpecs(item, room, plan).map((h) => (
        <mesh key={h.k} position={h.p} renderOrder={20} userData={{ handle: h.k }}>
          <sphereGeometry args={[1, 16, 12]} />
          <meshBasicMaterial color="#2f6fed" depthTest={false} transparent />
          <mesh renderOrder={19} scale={1.4}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshBasicMaterial color="#ffffff" depthTest={false} transparent />
          </mesh>
        </mesh>
      ))}
    </group>
  );
}

/** Líneas de encaje mientras se arrastra. */
export function Guides() {
  const room = useProject((s) => s.project.room);
  const guides = useProject((s) => s.guides);
  return (
    <>
      {guides.map((g, k) => {
        const pts: [number, number, number][] =
          g.axis === 'x'
            ? [
                [worldX(room, g.at), 0.01, worldZ(room, g.from - 15)],
                [worldX(room, g.at), 0.01, worldZ(room, g.to + 15)],
              ]
            : [
                [worldX(room, g.from - 15), 0.01, worldZ(room, g.at)],
                [worldX(room, g.to + 15), 0.01, worldZ(room, g.at)],
              ];
        return (
          <Line
            key={k}
            points={pts}
            color="#2f6fed"
            lineWidth={2}
            dashed
            dashSize={0.06}
            gapSize={0.04}
            depthTest={false}
            renderOrder={18}
          />
        );
      })}
    </>
  );
}
