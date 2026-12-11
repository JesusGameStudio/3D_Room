import { OrbitControls, OrthographicCamera, PerspectiveCamera } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useMemo } from 'react';
import { MOUSE, TOUCH } from 'three';
import { useProject } from '../store/project';

/** Vista 3D con órbita, o planta con cámara ortográfica de verdad (mirando hacia abajo, N arriba). */
export function CameraRig() {
  const view = useProject((s) => s.view);
  const room = useProject((s) => s.project.room);
  const size = useThree((s) => s.size);
  const W = room.width / 100;
  const L = room.length / 100;
  const H = room.height / 100;
  const aspect = size.width / Math.max(1, size.height);

  const pos3d = useMemo((): [number, number, number] => {
    const th = 0.55;
    const ph = 0.85;
    const d = Math.max(W, L, H) * 2.1 * Math.max(1, 1.1 / aspect);
    return [
      d * Math.sin(ph) * Math.sin(th),
      H * 0.3 + d * Math.cos(ph),
      d * Math.sin(ph) * Math.cos(th),
    ];
    // la posición inicial solo depende de la habitación, no de cada cambio de tamaño
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, L, H]);

  if (view === 'plan') {
    // píxeles por metro para que quepa la habitación con un margen para las cotas
    const zoom = Math.min(size.width / (W + 1.4), size.height / (L + 1.0));
    return (
      <>
        <OrthographicCamera
          key="plan"
          makeDefault
          position={[0, 20, 0]}
          up={[0, 0, -1]}
          zoom={zoom}
          near={0.1}
          far={100}
        />
        <OrbitControls
          key="plan-c"
          makeDefault
          target={[0, 0, 0]}
          enableRotate={false}
          mouseButtons={{ LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }}
          touches={{ ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN }}
          screenSpacePanning
          minZoom={20}
          maxZoom={2000}
        />
      </>
    );
  }
  return (
    <>
      <PerspectiveCamera key="3d" makeDefault fov={40} position={pos3d} near={0.1} far={200} />
      <OrbitControls
        key="3d-c"
        makeDefault
        target={[0, H * 0.3, 0]}
        maxPolarAngle={1.45}
        minDistance={1}
        maxDistance={40}
        enableDamping={false}
        touches={{ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_ROTATE }}
      />
    </>
  );
}
