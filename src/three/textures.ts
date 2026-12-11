import { useTexture } from '@react-three/drei';
import { useMemo } from 'react';
import { RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import { useSettings } from '../store/settings';

/** Cuántos cm cubre cada textura (sale de tools/texturas/generar_texturas.py). */
export const TEXTURE_CM: Record<string, [number, number]> = {
  gotele: [50, 50],
  techo: [50, 50],
  pintura_azul: [50, 50],
  pintura_roja: [50, 50],
  laminado: [114, 240],
  caoba: [40, 40],
  tela: [10, 10],
};

export interface PbrSet {
  map: Texture;
  normalMap?: Texture;
  roughnessMap?: Texture;
}

type Name = 'gotele' | 'techo' | 'pintura_azul' | 'pintura_roja' | 'laminado' | 'caoba' | 'tela';
// el techo y la pintura roja comparten relieve con el gotelé y el azul
const RELIEF: Record<Name, string> = {
  gotele: 'gotele',
  techo: 'gotele',
  pintura_azul: 'pintura_azul',
  pintura_roja: 'pintura_azul',
  laminado: 'laminado',
  caoba: 'caoba',
  tela: 'tela',
};
const NAMES = Object.keys(RELIEF) as Name[];

const url = (file: string, low: boolean) =>
  `${import.meta.env.BASE_URL}textures/${file}${low ? '_512' : ''}.jpg`;

/**
 * Texturas de la habitación. Las UV de las mallas van en metros, así que cada textura se repite
 * según su tamaño real y el gotelé no se estira. En calidad baja se usan las de 512 px.
 */
export function useRoomTextures(): Record<Name, PbrSet> {
  const low = useSettings((s) => s.quality) === 'low';
  const urls = useMemo(() => {
    const u: Record<string, string> = {};
    for (const n of NAMES) {
      u[`${n}_color`] = url(`${n}_color`, low);
      u[`${RELIEF[n]}_normal`] = url(`${RELIEF[n]}_normal`, low);
      u[`${RELIEF[n]}_rough`] = url(`${RELIEF[n]}_rough`, low);
    }
    return u;
  }, [low]);
  const tex = useTexture(urls) as Record<string, Texture>;
  return useMemo(() => {
    const out = {} as Record<Name, PbrSet>;
    for (const n of NAMES) {
      const [w, h] = TEXTURE_CM[n];
      const prep = (t: Texture, color: boolean) => {
        const c = t.clone();
        c.wrapS = c.wrapT = RepeatWrapping;
        c.repeat.set(100 / w, 100 / h);
        c.anisotropy = low ? 2 : 8;
        if (color) c.colorSpace = SRGBColorSpace;
        c.needsUpdate = true;
        return c;
      };
      out[n] = {
        map: prep(tex[`${n}_color`], true),
        normalMap: prep(tex[`${RELIEF[n]}_normal`], false),
        roughnessMap: prep(tex[`${RELIEF[n]}_rough`], false),
      };
    }
    return out;
  }, [tex, low]);
}
