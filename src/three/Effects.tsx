import { Bloom, EffectComposer, SMAA, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useSettings } from '../store/settings';

/** Bloom solo para lo que brilla por encima de 1 (los LED), tono ACES y antialiasing SMAA. */
export function Effects() {
  const high = useSettings((s) => s.quality) === 'high';
  const light = useSettings((s) => s.light);
  if (!high) return null;
  return (
    <EffectComposer multisampling={0}>
      <Bloom
        mipmapBlur
        luminanceThreshold={1}
        luminanceSmoothing={0.2}
        intensity={light === 'day' ? 0.35 : 0.9}
        radius={0.6}
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
    </EffectComposer>
  );
}
