// Miniaturas del catálogo: cada mueble se dibuja una vez con las mismas luces que la escena
// (tono ACES, luz cálida y relleno) y se guarda como imagen en localStorage.
import {
  ACESFilmicToneMapping,
  BoxGeometry,
  Box3,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { makeItem } from '../model/catalog';
import type { Item } from '../model/types';
import { FINISH, pieces } from './models/pieces';

const VERSION = 2; // súbelo si cambian los modelos para rehacer las miniaturas
const SIZE = 96;
const PREFIX = 'miniatura-';
/** La miniatura depende del tipo, las medidas, el color y los detalles del modelo. */
export const thumbKey = (i: Item) =>
  `${PREFIX}v${VERSION}-${i.catalogId}-${i.w}x${i.d}x${i.h}-${i.color}-${i.clearanceBelow ?? ''}-${JSON.stringify(i.variant ?? {})}`;

// borra las de versiones anteriores
try {
  for (let k = localStorage.length - 1; k >= 0; k--) {
    const name = localStorage.key(k);
    if (name?.startsWith(PREFIX) && !name.startsWith(`${PREFIX}v${VERSION}-`))
      localStorage.removeItem(name);
  }
} catch {
  // sin localStorage
}

let renderer: WebGLRenderer | null = null;

function render(item: Item): string {
  if (!renderer) {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(SIZE * 2, SIZE * 2, false);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.outputColorSpace = SRGBColorSpace;
  }
  const scene = new Scene();
  scene.add(new HemisphereLight('#fff4e2', '#5a5048', 1.6));
  const sun = new DirectionalLight('#fff1d6', 2.4);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const g = new Group();
  for (const p of pieces(item)) {
    const m = new Mesh(
      new BoxGeometry(...p.s),
      new MeshStandardMaterial({ color: p.c, ...FINISH[p.m ?? 'matte'] }),
    );
    m.position.set(...p.p);
    m.rotation.y = p.ry ?? 0;
    g.add(m);
  }
  scene.add(g);
  const box = new Box3().setFromObject(g);
  const c = box.getCenter(new Vector3());
  const r = box.getSize(new Vector3()).length() / 2;
  const cam = new PerspectiveCamera(30, 1, 0.01, 50);
  const dir = new Vector3(1, 0.8, 1.4).normalize();
  cam.position.copy(c).addScaledVector(dir, r / Math.sin((15 * Math.PI) / 180));
  cam.lookAt(c);
  renderer.render(scene, cam);
  const url = renderer.domElement.toDataURL('image/png');
  g.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      (o.material as MeshStandardMaterial).dispose();
    }
  });
  return url;
}

/** Imagen del mueble, ya guardada o null si aún no se ha dibujado. */
export function cachedThumbnail(item: Item): string | null {
  try {
    return localStorage.getItem(thumbKey(item));
  } catch {
    return null;
  }
}

/** Imagen del mueble (se dibuja la primera vez y luego sale de la caché). */
export function itemThumbnail(item: Item): string | null {
  const cached = cachedThumbnail(item);
  if (cached) return cached;
  try {
    const url = render(item);
    try {
      localStorage.setItem(thumbKey(item), url);
    } catch {
      // sin espacio: se usa sin guardar
    }
    return url;
  } catch {
    return null; // sin WebGL: se queda la muestra de color
  }
}

/** Imagen de un mueble del catálogo con sus medidas por defecto. */
export const thumbnail = (catalogId: string) =>
  itemThumbnail(makeItem(catalogId, { id: catalogId }));

/** Suelta el contexto WebGL de las miniaturas (los navegadores limitan cuántos hay abiertos). */
export function releaseThumbnails() {
  renderer?.dispose();
  renderer?.forceContextLoss();
  renderer = null;
}
