// Foto de la vista 3D actual para la galería de diseños guardados.
import type { RootState } from '@react-three/fiber';
import { ACESFilmicToneMapping } from 'three';

let state: RootState | null = null;

/** La escena la registra al crearse. */
export const registerCanvas = (s: RootState) => {
  state = s;
};

const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

/** Imagen JPEG de la vista (ancho `w`, recortada a 16:10). Null si no hay escena. */
export async function captureView(w = 480): Promise<string | null> {
  if (!state) return null;
  await frame();
  await frame();
  const { gl, scene, camera } = state;
  const tm = gl.toneMapping;
  // con postprocesado el renderer va sin tono; para la foto se aplica directamente
  gl.toneMapping = ACESFilmicToneMapping;
  gl.render(scene, camera);
  const src = gl.domElement;
  const h = Math.round((w * 10) / 16);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return null;
  const ratio = w / h;
  let sw = src.width;
  let sh = src.width / ratio;
  if (sh > src.height) {
    sh = src.height;
    sw = sh * ratio;
  }
  g.fillStyle = '#e9e6df';
  g.fillRect(0, 0, w, h);
  g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, w, h);
  gl.toneMapping = tm;
  return c.toDataURL('image/jpeg', 0.82);
}

/** PNG de la vista tal como se ve, al tamaño del lienzo. */
export async function captureFullPNG(): Promise<string | null> {
  if (!state) return null;
  await frame();
  const { gl, scene, camera } = state;
  const tm = gl.toneMapping;
  gl.toneMapping = ACESFilmicToneMapping;
  gl.render(scene, camera);
  const url = gl.domElement.toDataURL('image/png');
  gl.toneMapping = tm;
  return url;
}
