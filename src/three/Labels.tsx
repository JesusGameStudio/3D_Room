import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import { itemPose } from '../logic/geometry';
import type { Item } from '../model/types';
import { useProject } from '../store/project';
import { worldX, worldZ } from './units';

/** Cotas de la habitación, en el lado que mira a la cámara. */
export function RoomDims() {
  const room = useProject((s) => s.project.room);
  const wRef = useRef<Group>(null);
  const lRef = useRef<Group>(null);
  useFrame(({ camera }) => {
    const plan = useProject.getState().view === 'plan';
    const sz = plan || camera.position.z > 0 ? 1 : -1;
    const sx = plan || camera.position.x < 0 ? -1 : 1;
    wRef.current?.position.set(0, 0, sz * (room.length / 200 + 0.3));
    lRef.current?.position.set(sx * (room.width / 200 + 0.35), 0, 0);
  });
  return (
    <>
      <group ref={wRef}>
        <Html center className="dim" zIndexRange={[10, 0]}>
          {room.width} cm
        </Html>
      </group>
      <group ref={lRef}>
        <Html center className="dim" zIndexRange={[10, 0]}>
          {room.length} cm
        </Html>
      </group>
    </>
  );
}

export function SelectedDims({ item }: { item: Item }) {
  const room = useProject((s) => s.project.room);
  const p = itemPose(item, room);
  const text =
    item.placement.mode === 'wall'
      ? `${Math.round(item.w)} × ${Math.round(item.h)} cm`
      : `${Math.round(item.w)} × ${Math.round(item.d)} cm`;
  return (
    <group position={[worldX(room, p.x), (item.y + item.h) / 100 + 0.18, worldZ(room, p.z)]}>
      <Html center className="dim sel" zIndexRange={[10, 0]}>
        {text}
      </Html>
    </group>
  );
}
