import { Edges } from '@react-three/drei';
import { useContext } from 'react';
import type { Texture } from 'three';
import { PieceStyleContext } from './style';

export interface MatProps {
  color: string;
  roughness?: number;
  metalness?: number;
  map?: Texture;
  normalMap?: Texture;
  roughnessMap?: Texture;
}

/** Material estándar que respeta el resaltado y la transparencia del objeto. */
export function Mat({
  color,
  roughness = 0.7,
  metalness = 0,
  map,
  normalMap,
  roughnessMap,
}: MatProps) {
  const { emissive, opacity } = useContext(PieceStyleContext);
  const transparent = opacity < 1;
  return (
    <meshStandardMaterial
      color={color}
      roughness={roughness}
      metalness={metalness}
      map={map}
      normalMap={normalMap}
      roughnessMap={roughnessMap}
      emissive={emissive}
      transparent={transparent}
      opacity={opacity}
      depthWrite={!transparent}
    />
  );
}

export function StyleEdges() {
  const { edges, opacity } = useContext(PieceStyleContext);
  return edges ? <Edges color="#000000" transparent opacity={0.22 * opacity} /> : null;
}

interface BoxProps extends Omit<MatProps, 'color'> {
  /** Tamaño en metros. */
  size: [number, number, number];
  position?: [number, number, number];
  rotationY?: number;
  color: string;
  edges?: boolean;
}

/** Caja, la pieza básica de los modelos. */
export function Box({ size, position = [0, 0, 0], rotationY = 0, edges = true, ...mat }: BoxProps) {
  return (
    <mesh position={position} rotation-y={rotationY} castShadow receiveShadow>
      <boxGeometry args={size} />
      <Mat {...mat} />
      {edges && <StyleEdges />}
    </mesh>
  );
}
