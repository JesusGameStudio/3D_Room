import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { Object3D } from 'three';
import { itemPose, openingPose } from '../logic/geometry';
import { useDerived } from '../store/derived';
import { useProject } from '../store/project';
import { useSettings } from '../store/settings';
import { worldX, worldZ } from './units';

/** Luces de la escena: sol por la ventana de día, luz del plafón y relleno según lo encendido. */
export function Lighting() {
  const room = useProject((s) => s.project.room);
  const openings = useProject((s) => s.project.openings);
  const view = useProject((s) => s.view);
  const light = useSettings((s) => s.light);
  const lamp0 = useSettings((s) => s.lampOn);
  const ledsOn = useSettings((s) => s.ledsOn);
  const high = useSettings((s) => s.quality) === 'high';
  const { placed } = useDerived();
  const scene = useThree((s) => s.scene);
  const H = room.height / 100;

  // el sol entra por la primera ventana, desde fuera y en diagonal
  const win = openings.find((o) => o.kind === 'window');
  const sun = useMemo(() => {
    const target = new Object3D();
    if (!win) {
      target.position.set(0, 0, 0);
      return { pos: [3, 6, 4] as [number, number, number], target };
    }
    const p = openingPose(win, room);
    const wx = worldX(room, p.x);
    const wz = worldZ(room, p.z);
    // vector hacia fuera de la pared
    const out = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] }[win.wall];
    target.position.set(wx - out[0] * 1.4 + 0.4, 0, wz - out[1] * 1.4);
    return {
      pos: [wx + out[0] * 4 - 1.2, 4.2, wz + out[1] * 4] as [number, number, number],
      target,
    };
  }, [win, room]);
  useEffect(() => {
    scene.add(sun.target);
    return () => {
      scene.remove(sun.target);
    };
  }, [scene, sun]);

  // la lámpara de la noche va en el plafón del ventilador, o en el centro
  const fan = placed.find((i) => i.catalogId === 'ventilador');
  const lamp = useMemo((): [number, number, number] => {
    if (!fan) return [0, H - 0.25, 0];
    const p = itemPose(fan, room);
    return [worldX(room, p.x), fan.y / 100 + 0.1, worldZ(room, p.z)];
  }, [fan, room, H]);

  const plan = view === 'plan';
  const day = light === 'day';
  const lampOn = lamp0;
  const W = room.width / 100;
  const L = room.length / 100;
  return (
    <>
      {/* relleno: en planta, luz pareja para leer bien el dibujo */}
      <hemisphereLight
        args={
          plan
            ? ['#ffffff', '#8a8580', 2.4]
            : day
              ? ['#fff4e2', '#8a7a66', 1.3]
              : lampOn
                ? ['#ffe9cf', '#3a332c', 0.55]
                : ledsOn
                  ? ['#8a90ff', '#3a332c', 0.08]
                  : ['#7a86a8', '#22242a', 0.06]
        }
      />
      {day && (
        <directionalLight
          position={sun.pos}
          target={sun.target}
          intensity={plan ? 1.2 : 5.5}
          color="#fff1d6"
          castShadow={high}
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.02}
          shadow-radius={4}
          shadow-camera-left={-4}
          shadow-camera-right={4}
          shadow-camera-top={4}
          shadow-camera-bottom={-4}
          shadow-camera-near={0.5}
          shadow-camera-far={14}
        />
      )}
      {lampOn && (
        <pointLight
          position={lamp}
          intensity={plan ? 3 : day ? 3.5 : 7}
          color="#ffe2b8"
          distance={0}
          decay={2}
          castShadow={high && !plan && !day}
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.002}
          shadow-radius={6}
        />
      )}
      {high && !plan && (
        <ContactShadows
          position={[0, 0.002, 0]}
          scale={[W, L]}
          resolution={512}
          far={1.2}
          blur={2.2}
          opacity={0.55}
          frames={Infinity}
        />
      )}
      {/* entorno local para los reflejos (aluminio, cristal): sin descargas */}
      <Environment
        resolution={64}
        frames={1}
        environmentIntensity={day ? 0.45 : lampOn ? 0.25 : 0.08}
      >
        <Lightformer
          form="rect"
          intensity={day ? 3 : 1}
          color={day ? '#cfe6ff' : '#ffe2b8'}
          position={[0, 2, -5]}
          scale={[4, 2, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.6}
          color="#ffffff"
          position={[0, 5, 0]}
          rotation-x={Math.PI / 2}
          scale={[4, 4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.3}
          color="#ffd9b0"
          position={[4, 1, 2]}
          rotation-y={-Math.PI / 2}
          scale={[4, 2, 1]}
        />
      </Environment>
    </>
  );
}
