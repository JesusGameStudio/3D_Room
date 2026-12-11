import { useGLTF, useTexture } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Box3, CanvasTexture, Color, SRGBColorSpace, Vector3, type Group, type Mesh } from 'three';
import type { Item } from '../../model/types';
import { useAssetUrl } from '../../store/assets';
import { useSettings } from '../../store/settings';
import { Mat } from '../Box';
import { shade } from '../style';

/** Aspas del ventilador y plafón. Giran despacio en el modo ventilador. */
export function FanParts({ item }: { item: Item }) {
  const on = useSettings((s) => s.fanOn);
  const night = useSettings((s) => s.lampOn);
  const ref = useRef<Group>(null);
  const speed = useRef(0);
  useFrame((_, dt) => {
    speed.current += ((on ? 3.2 : 0) - speed.current) * Math.min(1, dt * 0.8);
    if (ref.current) ref.current.rotation.y += speed.current * dt;
  });
  const w = item.w / 100;
  const h = item.h / 100;
  const blade = shade('#3a2a22', 1);
  return (
    <group>
      <group ref={ref} position={[0, h * 0.38, 0]}>
        {[0, 1, 2, 3].map((k) => {
          const a = (k * Math.PI) / 2;
          const r = w / 4 + 0.03;
          return (
            <group key={k} rotation-y={-a}>
              <mesh position={[r, 0, 0]} rotation-x={0.12} castShadow>
                <boxGeometry args={[w / 2 - 0.08, 0.008, 0.12]} />
                <Mat color={blade} roughness={0.55} />
              </mesh>
              <mesh position={[0.1, 0.005, 0]}>
                <boxGeometry args={[0.1, 0.012, 0.025]} />
                <Mat color="#2b2b2d" metalness={0.6} roughness={0.4} />
              </mesh>
            </group>
          );
        })}
      </group>
      {/* plafón blanco: a la noche es la luz del techo */}
      <mesh position={[0, h * 0.24, 0]}>
        <sphereGeometry args={[0.12, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        <meshStandardMaterial
          color="#f4f2ee"
          emissive="#ffe6c2"
          emissiveIntensity={night ? 2.2 : 0}
          roughness={0.4}
          side={2}
        />
      </mesh>
    </group>
  );
}

/** Póster o cuadro con la imagen que suba el usuario. */
function PosterImage({ url, item }: { url: string; item: Item }) {
  const tex = useTexture(url);
  tex.colorSpace = SRGBColorSpace;
  const w = item.w / 100;
  const h = item.h / 100;
  const d = item.d / 100;
  return (
    <mesh position={[0, h / 2, d / 2 + 0.002]}>
      <planeGeometry args={[w * 0.92, h * 0.92]} />
      <meshStandardMaterial map={tex} roughness={0.6} />
    </mesh>
  );
}

export function Poster({ item }: { item: Item }) {
  const url = useAssetUrl(item.imageAsset);
  return url ? (
    <Suspense fallback={null}>
      <Guard>
        <PosterImage url={url} item={item} />
      </Guard>
    </Suspense>
  ) : null;
}

/** Modelo .glb del usuario, escalado para ocupar la caja del objeto (ancho × alto × fondo). */
function GlbInner({ url, item }: { url: string; item: Item }) {
  const { scene } = useGLTF(url);
  const obj = useMemo(() => {
    const c = scene.clone(true);
    const box = new Box3().setFromObject(c);
    const size = box.getSize(new Vector3());
    const center = box.getCenter(new Vector3());
    const sx = item.w / 100 / (size.x || 1);
    const sy = item.h / 100 / (size.y || 1);
    const sz = item.d / 100 / (size.z || 1);
    c.scale.set(sx, sy, sz);
    c.position.set(-center.x * sx, -box.min.y * sy, -center.z * sz);
    c.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    return c;
  }, [scene, item.w, item.h, item.d]);
  return <primitive object={obj} />;
}

export function GlbModel({ item, fallback }: { item: Item; fallback: ReactNode }) {
  const url = useAssetUrl(item.modelAsset);
  if (!url) return <>{fallback}</>;
  return (
    <Suspense fallback={fallback}>
      <Guard fallback={fallback}>
        <GlbInner url={url} item={item} />
      </Guard>
    </Suspense>
  );
}

/** Si un archivo no se puede leer, se queda el modelo de cajas en vez de romper la escena. */
class Guard extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}

// ---------- pósters y tele: un dibujo propio para distinguirlos de un vistazo ----------

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** Generador pseudoaleatorio con semilla (siempre el mismo dibujo para el mismo póster). */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Lámina abstracta con el color del póster: franjas, círculos o viñetas según el nombre. */
function artTexture(item: Item): CanvasTexture {
  const W = 256;
  const H = Math.max(64, Math.round((W * item.h) / Math.max(item.w, 1)));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = Math.min(H, 768);
  const g = c.getContext('2d')!;
  const rnd = seeded(hash(item.id + item.name));
  const base = new Color(item.color);
  const tone = (l: number, hs = 0) => {
    const k = base.clone();
    k.offsetHSL(hs, 0, l);
    return `#${k.getHexString()}`;
  };
  const style = hash(item.name) % 3;
  g.fillStyle = tone(0.18);
  g.fillRect(0, 0, c.width, c.height);
  if (style === 0) {
    // franjas diagonales y un sol
    for (let k = 0; k < 7; k++) {
      g.fillStyle = tone(-0.25 + rnd() * 0.4, (rnd() - 0.5) * 0.15);
      g.beginPath();
      const y = rnd() * c.height;
      g.moveTo(0, y);
      g.lineTo(c.width, y - c.width * (0.3 + rnd() * 0.5));
      g.lineTo(c.width, y - c.width * 0.3 + 40 + rnd() * 60);
      g.lineTo(0, y + 30 + rnd() * 50);
      g.fill();
    }
    g.fillStyle = tone(0.35, 0.08);
    g.beginPath();
    g.arc(c.width * (0.3 + rnd() * 0.4), c.height * 0.3, c.width * 0.16, 0, Math.PI * 2);
    g.fill();
  } else if (style === 1) {
    // círculos superpuestos
    for (let k = 0; k < 9; k++) {
      g.globalAlpha = 0.55 + rnd() * 0.4;
      g.fillStyle = tone(-0.3 + rnd() * 0.5, (rnd() - 0.5) * 0.3);
      g.beginPath();
      g.arc(rnd() * c.width, rnd() * c.height, 15 + rnd() * c.width * 0.35, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  } else {
    // viñetas, como una página de cómic
    const cols = 2;
    const rows = Math.max(2, Math.round(c.height / 110));
    const m = 8;
    for (let r = 0; r < rows; r++)
      for (let q = 0; q < cols; q++) {
        const w = (c.width - m * 3) / cols;
        const h = (c.height - m * (rows + 1)) / rows;
        g.fillStyle = tone(-0.25 + rnd() * 0.45, (rnd() - 0.5) * 0.2);
        g.fillRect(m + q * (w + m), m + r * (h + m), w, h);
        g.strokeStyle = '#111';
        g.lineWidth = 3;
        g.strokeRect(m + q * (w + m), m + r * (h + m), w, h);
      }
  }
  // título abajo
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(0, c.height - 26, c.width, 26);
  g.fillStyle = '#fff';
  g.font = 'bold 15px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(item.name.slice(0, 26), c.width / 2, c.height - 8);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Dibujo del póster cuando no tiene imagen propia. */
export function PosterArt({ item }: { item: Item }) {
  const tex = useMemo(() => artTexture(item), [item]);
  useEffect(() => () => tex.dispose(), [tex]);
  const w = item.w / 100;
  const h = item.h / 100;
  const d = item.d / 100;
  return (
    <mesh position={[0, h / 2, d / 2 + 0.002]}>
      <planeGeometry args={[w * 0.92, h * 0.92]} />
      <meshStandardMaterial map={tex} roughness={0.55} />
    </mesh>
  );
}

function screenTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 144;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, c.height);
  bg.addColorStop(0, '#1b2230');
  bg.addColorStop(1, '#07090d');
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  // reflejo en diagonal
  const r = g.createLinearGradient(0, 0, c.width, c.height);
  r.addColorStop(0.25, 'rgba(255,255,255,0)');
  r.addColorStop(0.42, 'rgba(255,255,255,0.13)');
  r.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, c.width, c.height);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
let screenTex: CanvasTexture | null = null;

/** Pantalla de la tele: negra con reflejo, logo y piloto rojo. */
export function TvScreen({ item }: { item: Item }) {
  if (!screenTex) screenTex = screenTexture();
  const w = item.w / 100;
  const h = item.h / 100;
  const d = item.d / 100;
  return (
    <group>
      <mesh position={[0, h / 2 + h * 0.02, d / 2 + 0.004]}>
        <planeGeometry args={[w * 0.95, h * 0.86]} />
        <meshStandardMaterial map={screenTex} roughness={0.15} metalness={0.2} />
      </mesh>
      {/* logo en el marco de abajo y piloto */}
      <mesh position={[0, h * 0.045, d / 2 + 0.004]}>
        <planeGeometry args={[Math.min(0.08, w * 0.1), 0.008]} />
        <meshBasicMaterial color="#9aa0aa" />
      </mesh>
      <mesh position={[w * 0.42, h * 0.045, d / 2 + 0.004]}>
        <circleGeometry args={[0.004, 10]} />
        <meshBasicMaterial color="#ff2a2a" toneMapped={false} />
      </mesh>
    </group>
  );
}
