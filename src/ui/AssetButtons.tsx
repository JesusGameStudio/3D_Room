import { useRef, useState } from 'react';
import type { Item } from '../model/types';
import { saveAsset } from '../store/assets';
import { useProject } from '../store/project';
import { IconButton } from './icons';

const IMAGE_ITEMS = new Set(['cuadro', 'tele']);

/** Subir una imagen (pósters, cuadros, tele) o un modelo .glb para el mueble. */
export function AssetButtons({ item }: { item: Item }) {
  const update = useProject((s) => s.updateItem);
  const glb = useRef<HTMLInputElement>(null);
  const img = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const pick = async (file: File | undefined, key: 'modelAsset' | 'imageAsset') => {
    if (!file) return;
    setError('');
    try {
      if (key === 'modelAsset' && !/\.glb$/i.test(file.name))
        throw new Error('Tiene que ser un archivo .glb');
      if (key === 'imageAsset' && !file.type.startsWith('image/'))
        throw new Error('Tiene que ser una imagen');
      if (file.size > 30 * 1024 * 1024) throw new Error('El archivo pesa más de 30 MB');
      update(item.id, { [key]: await saveAsset(file) });
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const canImage = IMAGE_ITEMS.has(item.catalogId);
  return (
    <>
      {canImage &&
        (item.imageAsset ? (
          <IconButton
            icon="image"
            label="Quitar la imagen"
            on
            onClick={() => update(item.id, { imageAsset: undefined })}
          />
        ) : (
          <IconButton
            icon="image"
            label="Poner una imagen tuya"
            onClick={() => img.current?.click()}
          />
        ))}
      {item.modelAsset ? (
        <IconButton
          icon="model"
          label="Quitar el modelo 3D (.glb)"
          on
          onClick={() => update(item.id, { modelAsset: undefined })}
        />
      ) : (
        <IconButton
          icon="model"
          label="Usar un modelo 3D (.glb)"
          onClick={() => glb.current?.click()}
        />
      )}
      {error && <p className="warn full">{error}</p>}
      <input
        ref={img}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => pick(e.target.files?.[0], 'imageAsset')}
      />
      <input
        ref={glb}
        type="file"
        accept=".glb,model/gltf-binary"
        hidden
        onChange={(e) => pick(e.target.files?.[0], 'modelAsset')}
      />
    </>
  );
}
