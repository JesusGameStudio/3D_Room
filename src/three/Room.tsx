import { Line } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  CanvasTexture,
  DoubleSide,
  MeshStandardMaterial,
  SRGBColorSpace,
  Vector2,
  type BufferGeometry,
  type Group,
  type Mesh,
  type MeshStandardMaterialParameters,
} from 'three';
import { doorSwings, extent, hingeSign, openingPose, structureFootprint } from '../logic/geometry';
import { clipY, roomWallPieces, type WallRect } from '../logic/walls';
import type { Opening, Room as RoomT, Structure as StructureT, WallId } from '../model/types';
import { BLIND_DEFAULT } from '../logic/collisions';
import { useDerived } from '../store/derived';
import { useProject } from '../store/project';
import { useSettings } from '../store/settings';
import { HideWith } from './HideWith';
import { tint } from './style';
import { useRoomTextures, type PbrSet } from './textures';
import { poseRotY, worldX, worldZ } from './units';
import { meterBox, meterPlane } from './uv';

export const WALL_T = 0.08; // grosor de pared (m), por fuera
const TRIM_H = 3; // alto de la línea de remate (cm)

// colores con los que se generaron las texturas (muestras/paleta.json)
const BASE = {
  gotele: '#d0cac7',
  techo: '#c9cbd0',
  azul: '#2d5b99',
  roja: '#bf3038',
  laminado: '#cba683',
};

function material(
  set: PbrSet,
  color: string,
  base: string,
  normal = 1,
  extra: MeshStandardMaterialParameters = {},
) {
  const m = new MeshStandardMaterial({
    map: set.map,
    normalMap: set.normalMap,
    roughnessMap: set.roughnessMap,
    roughness: 1,
    ...extra,
  });
  // sin relieve (normal = 0): la textura solo da el color, como un papel pintado
  if (normal === 0) m.normalMap = null;
  m.color.copy(tint(color, base));
  m.normalScale = new Vector2(normal, normal);
  return m;
}

/** Caja de pared en metros a partir de un rectángulo de la pared (cm). `out` = cuánto sale hacia fuera. */
function wallBox(room: RoomT, w: WallId, r: WallRect, depth: number, out: number) {
  const len = (r.a1 - r.a0) / 100;
  const h = (r.y1 - r.y0) / 100;
  const ac = (r.a0 + r.a1) / 2;
  const yc = (r.y0 + r.y1) / 200;
  const W = room.width / 200;
  const L = room.length / 200;
  switch (w) {
    case 'N':
      return { pos: [worldX(room, ac), yc, -L - out] as const, size: [len, h, depth] as const };
    case 'S':
      return { pos: [worldX(room, ac), yc, L + out] as const, size: [len, h, depth] as const };
    case 'W':
      return { pos: [-W - out, yc, worldZ(room, ac)] as const, size: [depth, h, len] as const };
    case 'E':
      return { pos: [W + out, yc, worldZ(room, ac)] as const, size: [depth, h, len] as const };
  }
}

function Floor({ room, tex }: { room: RoomT; tex: PbrSet }) {
  const W = room.width / 100;
  const L = room.length / 100;
  const geo = useMemo(() => meterBox(W, 0.06, L), [W, L]);
  const mat = useMemo(
    () => material(tex, room.floorColor, BASE.laminado, 0.6, { envMapIntensity: 0.6 }),
    [tex, room.floorColor],
  );
  return <mesh geometry={geo} material={mat} position={[0, -0.03, 0]} receiveShadow />;
}

function Walls({ room, openings }: { room: RoomT; openings: Opening[] }) {
  const tex = useRoomTextures();
  const zh = Math.min(Math.max(room.wainscotHeight, 0), room.height);
  const trimTop = room.trimHeight ?? 0;
  const pieces = useMemo(() => roomWallPieces(room, openings), [room, openings]);
  const mats = useMemo(() => {
    // papel pintado: el moteado es del dibujo del papel, no relieve
    const upper = material(tex.gotele, room.wallColor, BASE.gotele, 0);
    const lower = material(tex.pintura_azul, room.wainscotColor, BASE.azul, 0.6);
    const byWall: Partial<Record<WallId, MeshStandardMaterial>> = {};
    for (const [w, c] of Object.entries(room.wainscotColors ?? {}))
      byWall[w as WallId] = material(tex.pintura_roja, c, BASE.roja, 0.6);
    const trim = new MeshStandardMaterial({ color: room.trimColor ?? '#2f6db5', roughness: 0.6 });
    return { upper, lower, byWall, trim };
  }, [tex, room.wallColor, room.wainscotColor, room.wainscotColors, room.trimColor]);

  const W = room.width / 200;
  const L = room.length / 200;
  // geometrías de cada trozo, calculadas una vez por cambio de habitación
  const meshes = useMemo(() => {
    const out: Record<
      WallId,
      { geo: BufferGeometry; m: MeshStandardMaterial; pos: [number, number, number] }[]
    > = {
      N: [],
      S: [],
      W: [],
      E: [],
    };
    for (const w of ['N', 'S', 'W', 'E'] as WallId[]) {
      const p = pieces[w];
      const parts = [
        ...clipY(p, 0, zh).map((r) => ({
          r,
          m: mats.byWall[w] ?? mats.lower,
          depth: WALL_T,
          out: WALL_T / 2,
        })),
        ...clipY(p, zh, room.height).map((r) => ({
          r,
          m: mats.upper,
          depth: WALL_T,
          out: WALL_T / 2,
        })),
        ...(trimTop > TRIM_H ? clipY(p, trimTop - TRIM_H, trimTop) : []).map((r) => ({
          r,
          m: mats.trim,
          depth: 0.004,
          out: -0.002,
        })),
      ];
      for (const { r, m, depth, out: o } of parts) {
        const b = wallBox(room, w, r, depth, o);
        out[w].push({ geo: meterBox(...b.size), m, pos: [...b.pos] });
      }
    }
    return out;
  }, [pieces, mats, zh, trimTop, room]);
  return (
    <>
      {(['N', 'S', 'W', 'E'] as WallId[]).map((w) => (
        <HideWith key={w} walls={[w]}>
          {meshes[w].map(({ geo, m, pos }, k) => (
            <mesh key={k} geometry={geo} material={m} position={pos} receiveShadow />
          ))}
        </HideWith>
      ))}
      {/* esquinas por fuera */}
      {(
        [
          ['N', 'W', -1, -1],
          ['N', 'E', 1, -1],
          ['S', 'W', -1, 1],
          ['S', 'E', 1, 1],
        ] as const
      ).map(([a, b, sx, sz]) => (
        <HideWith key={a + b} walls={[a, b]}>
          <mesh
            position={[sx * (W + WALL_T / 2), room.height / 200, sz * (L + WALL_T / 2)]}
            material={mats.upper}
          >
            <boxGeometry args={[WALL_T, room.height / 100, WALL_T]} />
          </mesh>
        </HideWith>
      ))}
    </>
  );
}

/** Copia invisible de paredes y techo que solo sirve para que el sol entre únicamente por la ventana. */
function ShadowCasters({ room, openings }: { room: RoomT; openings: Opening[] }) {
  const pieces = useMemo(() => roomWallPieces(room, openings), [room, openings]);
  const W = room.width / 100;
  const L = room.length / 100;
  return (
    <group>
      {(['N', 'S', 'W', 'E'] as WallId[]).flatMap((w) =>
        pieces[w].map((r, k) => {
          const b = wallBox(room, w, r, WALL_T, WALL_T / 2);
          return (
            <mesh key={w + k} position={b.pos as unknown as [number, number, number]} castShadow>
              <boxGeometry args={b.size as unknown as [number, number, number]} />
              <meshBasicMaterial colorWrite={false} depthWrite={false} />
            </mesh>
          );
        }),
      )}
      <mesh position={[0, room.height / 100 + 0.05, 0]} castShadow>
        <boxGeometry args={[W + 0.3, 0.1, L + 0.3]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Ceiling({ room }: { room: RoomT }) {
  const tex = useRoomTextures();
  const show = useSettings((s) => s.showCeiling);
  const ref = useRef<Group>(null);
  const W = room.width / 100;
  const L = room.length / 100;
  const H = room.height / 100;
  const geo = useMemo(() => meterPlane(W, L), [W, L]);
  const mat = useMemo(
    () =>
      material(tex.techo, room.ceilingColor ?? BASE.techo, BASE.techo, 0.8, { side: DoubleSide }),
    [tex, room.ceilingColor],
  );
  useFrame(({ camera }) => {
    if (!ref.current) return;
    const p = camera.position;
    // solo se ve desde dentro: se oculta si la cámara está por encima o fuera
    const inside = p.y < H && Math.abs(p.x) < W / 2 && Math.abs(p.z) < L / 2;
    ref.current.visible = show && inside && useProject.getState().view !== 'plan';
  });
  return (
    <group ref={ref}>
      <mesh
        geometry={geo}
        material={mat}
        position={[0, H, 0]}
        rotation-x={Math.PI / 2}
        receiveShadow
      />
    </group>
  );
}

/**
 * Con qué pared se oculta una estructura: la viga, solo con la pared a lo largo de la que va;
 * un pilar de esquina, solo con la más corta de sus dos paredes.
 */
function hideWalls(s: StructureT, touching: WallId[], room: RoomT): WallId[] {
  if (touching.length < 2) return touching;
  const alongZ = s.d >= s.w;
  if (s.kind === 'beam') {
    const side = touching.filter((w) => (alongZ ? w === 'E' || w === 'W' : w === 'N' || w === 'S'));
    return side.length ? side : touching;
  }
  const len = (w: WallId) => (w === 'N' || w === 'S' ? room.width : room.length);
  return [touching.reduce((a, b) => (len(b) < len(a) ? b : a))];
}

function Structures({ room }: { room: RoomT }) {
  const tex = useRoomTextures();
  const view = useProject((s) => s.view);
  const zh = room.wainscotHeight;
  const mats = useMemo(
    () => ({
      upper: material(tex.gotele, room.wallColor, BASE.gotele, 0),
      lower: material(tex.pintura_azul, room.wainscotColor, BASE.azul, 0.6),
      trim: new MeshStandardMaterial({ color: room.trimColor ?? '#2f6db5', roughness: 0.6 }),
    }),
    [tex, room.wallColor, room.wainscotColor, room.trimColor],
  );
  return (
    <>
      {room.structures.map((s) => {
        const e = extent(structureFootprint(s));
        const touching: WallId[] = [];
        if (e.minX < 1) touching.push('W');
        if (e.maxX > room.width - 1) touching.push('E');
        if (e.minZ < 1) touching.push('N');
        if (e.maxZ > room.length - 1) touching.push('S');
        const walls = hideWalls(s, touching, room);
        const x = worldX(room, s.x);
        const z = worldZ(room, s.z);
        const w = s.w / 100;
        const d = s.d / 100;
        // en planta, lo alto (la viga) se ve semitransparente
        const ghost = view === 'plan' && s.y >= 200;
        const lowTop = Math.min(s.y + s.h, zh);
        const parts: { y0: number; y1: number; m: MeshStandardMaterial }[] = [];
        if (s.y < zh) parts.push({ y0: s.y, y1: lowTop, m: mats.lower });
        if (s.y + s.h > zh) parts.push({ y0: Math.max(s.y, zh), y1: s.y + s.h, m: mats.upper });
        // lado de la viga que mira a la habitación, para la línea de remate
        const inward = touching.includes('E') ? -1 : touching.includes('W') ? 1 : 0;
        return (
          <HideWith key={s.id} walls={walls}>
            {parts.map((p, k) => (
              <mesh
                key={k}
                geometry={meterBox(w, (p.y1 - p.y0) / 100, d)}
                position={[x, (p.y0 + p.y1) / 200, z]}
                receiveShadow
                castShadow
              >
                <primitive object={ghost ? ghostOf(p.m) : p.m} attach="material" />
              </mesh>
            ))}
            {s.kind === 'beam' && inward !== 0 && room.trimColor && (
              <mesh
                position={[x + (inward * w) / 2 + inward * 0.002, (s.y + TRIM_H / 2) / 100, z]}
                material={mats.trim}
              >
                <boxGeometry args={[0.004, TRIM_H / 100, d]} />
              </mesh>
            )}
          </HideWith>
        );
      })}
    </>
  );
}

const ghosts = new WeakMap<MeshStandardMaterial, MeshStandardMaterial>();
function ghostOf(m: MeshStandardMaterial) {
  let g = ghosts.get(m);
  if (!g) {
    g = m.clone();
    g.transparent = true;
    g.opacity = 0.3;
    g.depthWrite = false;
    ghosts.set(m, g);
  }
  return g;
}

function skyTexture(day: boolean) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 128);
  if (day) {
    grad.addColorStop(0, '#7fb2ec');
    grad.addColorStop(0.7, '#cfe3f7');
    grad.addColorStop(1, '#e9e4d8');
  } else {
    grad.addColorStop(0, '#05070f');
    grad.addColorStop(0.8, '#141c33');
    grad.addColorStop(1, '#2a2a3a');
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Ventana corredera de aluminio de dos hojas, con estor enrollable y cielo detrás. */
function WindowMesh({ o, room }: { o: Opening; room: RoomT }) {
  const day = useSettings((s) => s.light) === 'day';
  const sky = useMemo(() => skyTexture(day), [day]);
  const pose = openingPose(o, room);
  const w = o.width / 100;
  const h = o.height / 100;
  const f = 0.04; // marco
  const alu = { color: '#bbbbbe', roughness: 0.35, metalness: 0.8 };
  const sash = (x: number, z: number) => (
    <group position={[x, 0, z]}>
      {[
        [w / 2 + 0.02, 0.03, 0.025, 0, h / 2 - 0.015 - f],
        [w / 2 + 0.02, 0.03, 0.025, 0, -h / 2 + 0.015 + f],
        [0.03, h - 2 * f, 0.025, -w / 4 - 0.01 + 0.015, 0],
        [0.03, h - 2 * f, 0.025, w / 4 + 0.01 - 0.015, 0],
      ].map(([sx, sy, sz, px, py], k) => (
        <mesh key={k} position={[px, py, 0]} castShadow>
          <boxGeometry args={[sx, sy, sz]} />
          <meshStandardMaterial {...alu} />
        </mesh>
      ))}
      <mesh>
        <planeGeometry args={[w / 2 - 0.04, h - 2 * f - 0.05]} />
        <meshStandardMaterial
          color="#d8ecff"
          transparent
          opacity={0.16}
          roughness={0.05}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
  // cuánto baja el estor (fracción); se anima al subirlo o bajarlo
  const target = o.blind ?? BLIND_DEFAULT;
  const cloth = useRef<Mesh>(null);
  const cur = useRef(target);
  useFrame((_, dt) => {
    cur.current += (target - cur.current) * Math.min(1, dt * 4);
    const m = cloth.current;
    if (!m) return;
    const b = Math.max(0.02, cur.current);
    m.scale.y = b;
    m.position.y = h / 2 - (h * b) / 2;
  });
  return (
    <HideWith walls={[o.wall]}>
      <group
        position={[worldX(room, pose.x), o.sill / 100, worldZ(room, pose.z)]}
        rotation-y={poseRotY(pose)}
      >
        <group position={[0, h / 2, 0]}>
          {/* cielo, en la cara de fuera del hueco */}
          <mesh position={[0, 0, -WALL_T - 0.002]}>
            <planeGeometry args={[w, h]} />
            <meshBasicMaterial map={sky} toneMapped={false} />
          </mesh>
          {/* marco */}
          {[
            [w, f, 0.06, 0, h / 2 - f / 2],
            [w, f, 0.06, 0, -h / 2 + f / 2],
            [f, h, 0.06, -w / 2 + f / 2, 0],
            [f, h, 0.06, w / 2 - f / 2, 0],
          ].map(([sx, sy, sz, px, py], k) => (
            <mesh key={k} position={[px, py, -0.04]} castShadow receiveShadow>
              <boxGeometry args={[sx, sy, sz]} />
              <meshStandardMaterial {...alu} />
            </mesh>
          ))}
          {sash(-w / 4 + 0.01, -0.05)}
          {sash(w / 4 - 0.01, -0.025)}
          {/* estor: cajón y tela */}
          <mesh position={[0, h / 2 + 0.04, 0.04]} castShadow>
            <boxGeometry args={[w + 0.06, 0.08, 0.08]} />
            <meshStandardMaterial color="#efefec" roughness={0.6} />
          </mesh>
          <mesh ref={cloth} position={[0, h / 4, 0.035]} castShadow>
            <planeGeometry args={[w + 0.02, h]} />
            <meshStandardMaterial
              color="#ece8de"
              roughness={0.95}
              side={DoubleSide}
              transparent
              opacity={0.93}
            />
          </mesh>
        </group>
      </group>
    </HideWith>
  );
}

/** Puerta: marco de caoba con moldura y hoja (abierta hasta donde dejen los muebles). */
function DoorMesh({ o, room }: { o: Opening; room: RoomT }) {
  const tex = useRoomTextures();
  const open = useSettings((s) => s.doorOpen);
  const plan = useProject((s) => s.view) === 'plan';
  const { doors } = useDerived();
  const maxAngle = doors.find((d) => d.door.id === o.id)?.angle ?? 90;
  const pose = openingPose(o, room);
  const w = o.width / 100;
  const h = o.height / 100;
  const s = hingeSign(o);
  const wood = useMemo(
    () =>
      new MeshStandardMaterial({
        map: tex.caoba.map,
        normalMap: tex.caoba.normalMap,
        roughnessMap: tex.caoba.roughnessMap,
        roughness: 1,
        color: tint(o.color === '#8a5f3c' ? '#5f2620' : o.color, '#5f2620'),
      }),
    [tex, o.color],
  );
  const leafRef = useRef<Group>(null);
  const target = open && doorSwings(o) ? (Math.min(90, maxAngle) * Math.PI) / 180 : 0;
  useFrame((_, dt) => {
    const g = leafRef.current;
    if (!g) return;
    const want = -s * target;
    g.rotation.y += (want - g.rotation.y) * Math.min(1, dt * 6);
  });
  const arc = useMemo(() => {
    if (!doorSwings(o)) return null;
    const pts: [number, number, number][] = [];
    for (let k = 0; k <= 20; k++) {
      const a = ((k / 20) * Math.PI) / 2;
      pts.push([s * (-w / 2 + Math.cos(a) * w), 0.008 - o.sill / 100, Math.sin(a) * w]);
    }
    pts.push([-s * (w / 2), 0.008 - o.sill / 100, 0]);
    return pts;
  }, [o, w, s]);
  const casing = 0.07;
  return (
    <HideWith walls={[o.wall]}>
      <group
        position={[worldX(room, pose.x), o.sill / 100, worldZ(room, pose.z)]}
        rotation-y={poseRotY(pose)}
      >
        {/* moldura por dentro */}
        {[
          [casing, h + casing, -w / 2 - casing / 2, (h + casing) / 2],
          [casing, h + casing, w / 2 + casing / 2, (h + casing) / 2],
          [w + 2 * casing, casing, 0, h + casing / 2],
        ].map(([sx, sy, px, py], k) => (
          <mesh key={k} position={[px, py, 0.008]} material={wood} castShadow>
            <boxGeometry args={[sx, sy, 0.016]} />
          </mesh>
        ))}
        {/* forro del hueco */}
        {[
          [0.02, h, -w / 2 + 0.01, h / 2],
          [0.02, h, w / 2 - 0.01, h / 2],
          [w, 0.02, 0, h - 0.01],
        ].map(([sx, sy, px, py], k) => (
          <mesh key={'f' + k} position={[px, py, -WALL_T / 2]} material={wood}>
            <boxGeometry args={[sx, sy, WALL_T]} />
          </mesh>
        ))}
        {/* pasillo oscuro detrás */}
        <mesh position={[0, h / 2, -WALL_T - 0.005]}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial color="#141210" />
        </mesh>
        {/* hoja, girando por la bisagra */}
        <group ref={leafRef} position={[-s * (w / 2 - 0.02), 0, -0.025]}>
          <mesh
            position={[s * (w / 2 - 0.025), h / 2 - 0.005, 0]}
            material={wood}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[w - 0.05, h - 0.03, 0.04]} />
          </mesh>
          <mesh position={[s * (w - 0.12), 1, 0.04]} castShadow>
            <boxGeometry args={[0.12, 0.02, 0.02]} />
            <meshStandardMaterial color="#c9c9c9" metalness={0.9} roughness={0.25} />
          </mesh>
        </group>
        {arc && plan && <Line points={arc} color="#333333" lineWidth={1} />}
      </group>
    </HideWith>
  );
}

export function RoomMesh() {
  const room = useProject((s) => s.project.room);
  const openings = useProject((s) => s.project.openings);
  const tex = useRoomTextures();
  const shadows = useSettings((s) => s.quality) === 'high';
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
  }, [gl, room, openings]);
  return (
    <group>
      <Floor room={room} tex={tex.laminado} />
      <Walls room={room} openings={openings} />
      <Ceiling room={room} />
      <Structures room={room} />
      {shadows && <ShadowCasters room={room} openings={openings} />}
      {openings.map((o) =>
        o.kind === 'window' ? (
          <WindowMesh key={o.id} o={o} room={room} />
        ) : (
          <DoorMesh key={o.id} o={o} room={room} />
        ),
      )}
    </group>
  );
}
