import { useEffect, useState } from 'react';
import type { Item } from '../model/types';
import { cachedThumbnail, itemThumbnail, releaseThumbnails, thumbKey } from '../three/thumbnails';

/** Miniaturas de una lista de muebles. Las que faltan se dibujan después de pintar la escena. */
export function useThumbs(items: Item[]): Record<string, string> {
  const keys = items.map(thumbKey).join('|');
  const [urls, setUrls] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const i of items) {
      const u = cachedThumbnail(i);
      if (u) out[thumbKey(i)] = u;
    }
    return out;
  });
  useEffect(() => {
    const missing = items.filter((i) => !urls[thumbKey(i)]);
    if (!missing.length) return;
    const t = setTimeout(() => {
      const out: Record<string, string> = {};
      for (const i of missing) {
        const u = itemThumbnail(i);
        if (u) out[thumbKey(i)] = u;
      }
      releaseThumbnails();
      setUrls((prev) => ({ ...prev, ...out }));
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys]);
  return urls;
}
