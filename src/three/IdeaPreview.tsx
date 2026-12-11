// Vistas 3D pequeñas de las ideas de distribución: la habitación sin techo, girando en 360°.
// Todas comparten un solo lienzo WebGL (drei View), así no se gastan contextos.
import { PerspectiveCamera, View } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { memo, useMemo, useRef, type MutableRefObject } from 'react';
import { ACESFilmicToneMapping, type Group, type PerspectiveCamera as PC } from 'three';
import { itemPose, openingPose } from '../logic/geometry';
import { CATALOG } from '../model/catalog';
import type { Item, Opening, Room, WallId } from '../model/types';
import { FINISH, pieces } from './models/pieces';
import { poseRotY, wallFacesCamera, worldX, worldZ } from './units';

const T = 0.06; // grosor de pared (m)

function ItemBoxes({ item, room }: { item: Item; room: Room }) {
  const pose = itemPose(item, room);
  const parts = useMemo(() => pieces(item), [item]);
  return (
    <group
      position={[worldX(room, pose.x), item.y / 100, worldZ(room, pose.z)]}
      rotation-y={poseRotY(pose)}
    >
      {parts.map((p, k) => (
        <mesh key={k} position={p.p} rotation-y={p.ry ?? 0}>
          <boxGeometry args={p.s} />
          <meshStandardMaterial color={p.c} {...FINISH[p.m ?? 'matte']} />
        </mesh>
      ))}
    </group>
  );
}

function Scene({
  room,
  openings,
  placed,
  phase,
}: {
  room: Room;
  openings: Opening[];
  placed: Item[];
  phase: number;
}) {
  const cam = useRef<PC>(null);
  const walls = useRef<Partial<Record<WallId, Group | null>>>({});
  const W = room.width / 100;
  const L = room.length / 100;
  const H = room.height / 100;
  const zh = room.wainscotHeight / 100;
  useFrame(({ clock }) => {
    const c = cam.current;
    if (!c) return;
    const t = phase + clock.elapsedTime * 0.35;
    const R = Math.max(W, L) * 1.55 + 1.2;
    c.position.set(Math.cos(t) * R, H * 1.55, Math.sin(t) * R);
    c.lookAt(0, H * 0.32, 0);
    for (const w of ['N', 'S', 'E', 'W'] as WallId[]) {
      const g = walls.current[w];
      if (g) g.visible = !wallFacesCamera(w, room, c.position.x, c.position.z);
    }
  });
  const wallGeo: Record<WallId, { pos: [number, number]; size: [number, number]; ry: number }> = {
    N: { pos: [0, -L / 2 - T / 2], size: [W + 2 * T, T], ry: 0 },
    S: { pos: [0, L / 2 + T / 2], size: [W + 2 * T, T], ry: 0 },
    W: { pos: [-W / 2 - T / 2, 0], size: [T, L], ry: 0 },
    E: { pos: [W / 2 + T / 2, 0], size: [T, L], ry: 0 },
  };
  const floorItems = placed.filter((i) => !CATALOG[i.catalogId]?.wall);
  const onWall = (w: WallId) =>
    placed.filter((i) => i.placement.mode === 'wall' && i.placement.wall === w);
  return (
    <>
      <PerspectiveCamera ref={cam} makeDefault fov={32} near={0.05} far={50} />
      <hemisphereLight args={['#fff4e2', '#6b625a', 1.5]} />
      <directionalLight position={[2, 5, 3]} intensity={2.2} color="#fff1d6" />
      <mesh position={[0, -0.02, 0]}>
        <boxGeometry args={[W + 2 * T, 0.04, L + 2 * T]} />
        <meshStandardMaterial color={room.floorColor} roughness={0.7} />
      </mesh>
      {(['N', 'S', 'E', 'W'] as WallId[]).map((w) => {
        const g = wallGeo[w];
        return (
          <group
            key={w}
            ref={(r) => {
              walls.current[w] = r;
            }}
          >
            <mesh position={[g.pos[0], zh / 2, g.pos[1]]}>
              <boxGeometry args={[g.size[0], zh, g.size[1]]} />
              <meshStandardMaterial
                color={room.wainscotColors?.[w] ?? room.wainscotColor}
                roughness={0.8}
              />
            </mesh>
            <mesh position={[g.pos[0], (zh + H) / 2, g.pos[1]]}>
              <boxGeometry args={[g.size[0], H - zh, g.size[1]]} />
              <meshStandardMaterial color={room.wallColor} roughness={0.9} />
            </mesh>
            {openings
              .filter((o) => o.wall === w)
              .map((o) => {
                const p = openingPose(o, room);
                return (
                  <mesh
                    key={o.id}
                    position={[worldX(room, p.x), (o.sill + o.height / 2) / 100, worldZ(room, p.z)]}
                    rotation-y={poseRotY(p)}
                  >
                    <boxGeometry args={[o.width / 100, o.height / 100, T + 0.02]} />
                    <meshStandardMaterial
                      color={o.kind === 'window' ? '#9fd6f2' : '#6e4325'}
                      roughness={0.4}
                    />
                  </mesh>
                );
              })}
            {onWall(w).map((i) => (
              <ItemBoxes key={i.id} item={i} room={room} />
            ))}
          </group>
        );
      })}
      {room.structures.map((s) => (
        <mesh key={s.id} position={[worldX(room, s.x), (s.y + s.h / 2) / 100, worldZ(room, s.z)]}>
          <boxGeometry args={[s.w / 100, s.h / 100, s.d / 100]} />
          <meshStandardMaterial color={room.wallColor} roughness={0.9} />
        </mesh>
      ))}
      {floorItems.map((i) => (
        <ItemBoxes key={i.id} item={i} room={room} />
      ))}
    </>
  );
}

/** Una vista 3D girando, dentro de un elemento de la página. */
export const IdeaView = memo(function IdeaView({
  room,
  openings,
  placed,
  index,
  className,
}: {
  room: Room;
  openings: Opening[];
  placed: Item[];
  index: number;
  className?: string;
}) {
  return (
    <View className={className} index={index + 1}>
      <Scene room={room} openings={openings} placed={placed} phase={index * 1.1} />
    </View>
  );
});

/** El lienzo que pinta todas las vistas. Va encima de ellas, sin tapar los clics. */
export function IdeasCanvas({ source }: { source: MutableRefObject<HTMLElement> }) {
  return (
    <Canvas
      className="ideas-canvas"
      eventSource={source}
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true, toneMapping: ACESFilmicToneMapping }}
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none' }}
    >
      <View.Port />
    </Canvas>
  );
}
