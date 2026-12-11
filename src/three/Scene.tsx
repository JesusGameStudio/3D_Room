import { Canvas } from '@react-three/fiber';
import { Suspense } from 'react';
import { ACESFilmicToneMapping, NoToneMapping, PCFSoftShadowMap } from 'three';
import { useDerived } from '../store/derived';
import { useProject } from '../store/project';
import { useSettings } from '../store/settings';
import { CameraRig } from './CameraRig';
import { registerCanvas } from './capture';
import { Dimensions } from './Dimensions';
import { Effects } from './Effects';
import { Guides, Handles } from './Handles';
import { Interaction } from './Interaction';
import { ItemMesh } from './ItemMesh';
import { RoomDims, SelectedDims } from './Labels';
import { LedStrip } from './LedStrip';
import { Lighting } from './Lighting';
import { RoomMesh } from './Room';

function Items() {
  const room = useProject((s) => s.project.room);
  const view = useProject((s) => s.view);
  const selectedId = useProject((s) => s.selectedId);
  const { placed, clashes } = useDerived();
  const selected = placed.find((i) => i.id === selectedId);
  return (
    <>
      <group name="items">
        {placed.map((i) => (
          <ItemMesh
            key={i.id}
            item={i}
            room={room}
            view={view}
            selected={i.id === selectedId}
            clashing={clashes.has(i.id)}
          />
        ))}
      </group>
      {selected && <SelectedDims item={selected} />}
      {selected && <Handles item={selected} />}
      {selected && <Dimensions item={selected} />}
    </>
  );
}

export function Scene() {
  const high = useSettings((s) => s.quality) === 'high';
  return (
    <Canvas
      key={high ? 'high' : 'low'}
      shadows={high ? { type: PCFSoftShadowMap } : false}
      dpr={high ? [1, 2] : [1, 1.25]}
      gl={{
        antialias: !high, // en alta calidad el antialiasing lo hace SMAA
        alpha: true,
        // con postprocesado el tono ACES se aplica en el último paso
        toneMapping: high ? NoToneMapping : ACESFilmicToneMapping,
        powerPreference: 'high-performance',
      }}
      onCreated={(state) => {
        registerCanvas(state);
        // para depurar desde la consola en desarrollo
        if (import.meta.env.DEV) (window as unknown as { __r3f: unknown }).__r3f = state;
      }}
    >
      <Lighting />
      <CameraRig />
      <Suspense fallback={null}>
        <RoomMesh />
        <LedStrip />
      </Suspense>
      <Items />
      <Guides />
      <RoomDims />
      <Interaction />
      <Effects />
    </Canvas>
  );
}
