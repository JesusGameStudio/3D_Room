import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, Object3D, type InstancedMesh, type PointLight } from 'three';
import { ledPoints, ledRuns, runLength } from '../logic/leds';
import type { LedConfig, Room } from '../model/types';
import type { WallId } from '../model/types';
import { useProject } from '../store/project';
import { HideWith } from './HideWith';
import { wallFacesCamera } from './units';
import { useSettings } from '../store/settings';

const WHITE = new Color('#dfe8ff'); // blanco frío
const DOT_COLORS = ['#ff3b3b', '#3b7bff', '#3bff6a', '#ff3bd8', '#ffd23b', '#3bf2ff'].map(
  (c) => new Color(c),
);
/** Brillo de los LED: por encima de 1 para que solo ellos pasen el umbral del bloom. */
const GLOW = 6;

/** Número pseudoaleatorio estable por índice, para que los puntos de color no salten. */
const hash = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function colorAt(leds: LedConfig, i: number, u: number, t: number, out: Color): Color {
  switch (leds.mode) {
    case 'white':
      return out.copy(WHITE);
    case 'color':
      return out.set(leds.color);
    case 'rainbow':
      return out.setHSL((((u * 3 - t * 0.12) % 1) + 1) % 1, 1, 0.5);
    case 'photos':
      // casi todo blanco con algún punto de color suelto, como en las fotos
      return hash(i) < 0.09
        ? out.copy(DOT_COLORS[Math.floor(hash(i + 7) * DOT_COLORS.length)])
        : out.copy(WHITE);
  }
}

/** Tira LED del techo: un tubito fino por tramo, cada LED como instancia y unas pocas luces. */
export function LedStrip() {
  const room = useProject((s) => s.project.room) as Room;
  const leds = room.leds;
  const light = useSettings((s) => s.light);
  const lampOn = useSettings((s) => s.lampOn);
  const on = useSettings((s) => s.ledsOn);
  const low = useSettings((s) => s.quality) === 'low';
  const runs = useMemo(() => (leds ? ledRuns(room, leds) : []), [room, leds]);
  const pts = useMemo(() => ledPoints(runs, low ? 30 : 60), [runs, low]);
  // paredes con las que se oculta cada tramo (las bajadas y uniones, con las dos de su esquina)
  const wallsOf = (k: number): WallId[] => {
    const r = runs[k];
    return r.wall ? [r.wall] : r.corner ? [r.corner[0] as WallId, r.corner[1] as WallId] : [];
  };

  const total = useMemo(() => runs.reduce((s, r) => s + runLength(r), 0), [runs]);
  // distancia acumulada de cada LED a lo largo de toda la tira (para el arcoíris)
  const along = useMemo(() => {
    const starts: number[] = [];
    let acc = 0;
    for (const r of runs) {
      starts.push(acc);
      acc += runLength(r);
    }
    return pts.map((p) => (starts[p.run] + p.t * runLength(runs[p.run])) / Math.max(total, 1));
  }, [pts, runs, total]);
  const mesh = useRef<InstancedMesh>(null);
  const lights = useRef<(PointLight | null)[]>([]);
  const W = room.width / 200;
  const L = room.length / 200;
  const toWorld = (p: [number, number, number]): [number, number, number] => [
    p[0] / 100 - W,
    p[1] / 100,
    p[2] / 100 - L,
  ];

  // luces: una cada ~1,2 m en los tramos de pared, apartadas un poco hacia dentro
  const lightSpots = useMemo(() => {
    const out: { pos: [number, number, number]; u: number }[] = [];
    let acc = 0;
    for (const r of runs) {
      const len = runLength(r);
      if (r.kind === 'wall') {
        const n = low ? 1 : Math.max(1, Math.round(len / 120));
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n;
          const p = [0, 1, 2].map((j) => r.from[j] + (r.to[j] - r.from[j]) * t) as [
            number,
            number,
            number,
          ];
          const w = toWorld(p);
          // 20 cm hacia el centro y 5 cm abajo para que ilumine pared y techo
          const dx = -Math.sign(w[0]) * (Math.abs(w[0]) > W - 0.3 ? 0.2 : 0);
          const dz = -Math.sign(w[2]) * (Math.abs(w[2]) > L - 0.3 ? 0.2 : 0);
          out.push({
            pos: [w[0] + dx, w[1] - 0.05, w[2] + dz],
            u: (acc + t * len) / Math.max(total, 1),
          });
        }
      }
      acc += len;
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runs, total, W, L, low]);

  // posiciones de los LED; los de una pared que tapa la vista se encogen a 0
  const place = (hidden: Set<WallId>) => {
    const m = mesh.current;
    if (!m) return;
    const o = new Object3D();
    pts.forEach((p, i) => {
      o.position.set(...toWorld(p.p));
      o.scale.setScalar(wallsOf(p.run).some((w) => hidden.has(w)) ? 0 : 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  };
  const hiddenKey = useRef('');
  useLayoutEffect(() => {
    hiddenKey.current = '';
    place(new Set());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pts, W, L]);

  const tmp = useMemo(() => new Color(), []);
  const avg = useMemo(() => new Color(), []);
  useFrame(({ clock, camera }) => {
    const m = mesh.current;
    if (!m || !leds) return;
    const plan = useProject.getState().view === 'plan';
    const hidden = new Set<WallId>(
      plan
        ? []
        : (['N', 'S', 'W', 'E'] as WallId[]).filter((w) =>
            wallFacesCamera(w, room, camera.position.x, camera.position.z),
          ),
    );
    const key = [...hidden].join('');
    if (key !== hiddenKey.current) {
      hiddenKey.current = key;
      place(hidden);
    }
    const t = clock.elapsedTime;
    const animated = on && leds.mode === 'rainbow';
    if (
      animated ||
      !m.userData.painted ||
      m.userData.mode !== leds.mode + leds.color + pts.length + on
    ) {
      for (let i = 0; i < pts.length; i++) {
        if (on) colorAt(leds, i, along[i], t, tmp).multiplyScalar(GLOW);
        else tmp.set('#3a3a3c');
        m.setColorAt(i, tmp);
      }
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.userData.painted = true;
      m.userData.mode = leds.mode + leds.color + pts.length + on;
    }
    // luces: en el modo de las fotos dominan el blanco; en arcoíris, el color del trozo
    const k = (light === 'day' ? 0.1 : lampOn ? 0.3 : 0.75) * (low ? 2 : 1) * (on ? 1 : 0);
    lightSpots.forEach((s, j) => {
      const l = lights.current[j];
      if (!l) return;
      if (leds.mode === 'photos') avg.copy(WHITE);
      else colorAt(leds, j, s.u, t, avg);
      l.color.copy(avg);
      l.intensity = 1.6 * k;
    });
  });

  if (!leds || !pts.length) return null;
  return (
    <group>
      {/* el tubito de la tira */}
      {runs.map((r, k) => {
        const a = toWorld(r.from);
        const b = toWorld(r.to);
        const len = runLength(r) / 100;
        const mid: [number, number, number] = [
          (a[0] + b[0]) / 2,
          (a[1] + b[1]) / 2,
          (a[2] + b[2]) / 2,
        ];
        const vertical = r.kind !== 'wall';
        const alongX = !vertical && Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]);
        return (
          <HideWith key={k} walls={wallsOf(k)}>
            <mesh
              position={mid}
              rotation={vertical ? [0, 0, 0] : alongX ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0]}
            >
              <cylinderGeometry args={[0.004, 0.004, len, 6, 1, true]} />
              <meshStandardMaterial color="#f4f4f4" roughness={0.5} />
            </mesh>
          </HideWith>
        );
      })}
      <instancedMesh ref={mesh} args={[undefined, undefined, pts.length]} key={pts.length}>
        <sphereGeometry args={[0.005, 6, 4]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {lightSpots.map((s, j) => (
        <pointLight
          key={j}
          ref={(l) => {
            lights.current[j] = l;
          }}
          position={s.pos}
          distance={3}
          decay={2}
        />
      ))}
    </group>
  );
}
