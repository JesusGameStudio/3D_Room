// Archivos del usuario (modelos .glb e imágenes) guardados en el navegador con IndexedDB.
// El proyecto solo guarda su id; así el diseño sigue siendo un JSON pequeño.
import { createStore, del, get, set } from 'idb-keyval';
import { useEffect, useState } from 'react';

const store = createStore('planificador-archivos', 'archivos');
const urls = new Map<string, string>();

export interface StoredAsset {
  name: string;
  type: string;
  data: Blob;
}

export async function saveAsset(file: File): Promise<string> {
  const id = `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  await set(id, { name: file.name, type: file.type, data: file } satisfies StoredAsset, store);
  return id;
}

export async function assetUrl(id: string): Promise<string | null> {
  const cached = urls.get(id);
  if (cached) return cached;
  const a = (await get(id, store)) as StoredAsset | undefined;
  if (!a) return null;
  const u = URL.createObjectURL(a.data);
  urls.set(id, u);
  return u;
}

export async function deleteAsset(id: string) {
  const u = urls.get(id);
  if (u) URL.revokeObjectURL(u);
  urls.delete(id);
  await del(id, store);
}

/** URL del archivo guardado, o null mientras carga o si ya no existe. */
export function useAssetUrl(id: string | undefined): string | null {
  const [url, setUrl] = useState<string | null>(id ? (urls.get(id) ?? null) : null);
  useEffect(() => {
    let alive = true;
    if (!id) {
      setUrl(null);
      return;
    }
    assetUrl(id).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [id]);
  return url;
}
