import { useFrame } from '@react-three/fiber';
import { useRef, type ReactNode } from 'react';
import type { Group } from 'three';
import type { WallId } from '../model/types';
import { useProject } from '../store/project';
import { wallFacesCamera } from './units';

/**
 * Oculta su contenido cuando alguna de las paredes indicadas tapa la vista
 * (la cámara está al otro lado). En planta siempre se ve.
 */
export function HideWith({ walls, children }: { walls: WallId[]; children: ReactNode }) {
  const ref = useRef<Group>(null);
  useFrame(({ camera }) => {
    const g = ref.current;
    if (!g) return;
    const { view, project } = useProject.getState();
    g.visible =
      view === 'plan' ||
      walls.every((w) => !wallFacesCamera(w, project.room, camera.position.x, camera.position.z));
  });
  return <group ref={ref}>{children}</group>;
}
