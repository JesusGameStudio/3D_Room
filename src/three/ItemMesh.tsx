import { memo, useMemo } from 'react';
import { itemPose } from '../logic/geometry';
import type { Item, Room } from '../model/types';
import type { ViewMode } from '../store/project';
import { Box } from './Box';
import { HideWith } from './HideWith';
import { FINISH, pieces } from './models/pieces';
import { FanParts, GlbModel, Poster, PosterArt, TvScreen } from './models/special';
import { PieceStyleContext, planOpacity } from './style';
import { poseRotY, worldX, worldZ } from './units';

interface Props {
  item: Item;
  room: Room;
  selected: boolean;
  clashing: boolean;
  view: ViewMode;
}

export const ItemMesh = memo(function ItemMesh({ item, room, selected, clashing, view }: Props) {
  const pose = itemPose(item, room);
  const parts = useMemo(() => pieces(item), [item]);
  const style = useMemo(
    () => ({
      emissive: selected ? (clashing ? '#772222' : '#1d3f80') : clashing ? '#551111' : '#000000',
      opacity: view === 'plan' ? planOpacity(item) : 1,
      edges: view === 'plan',
    }),
    [selected, clashing, view, item],
  );
  const body = (
    <group
      position={[worldX(room, pose.x), item.y / 100, worldZ(room, pose.z)]}
      rotation-y={poseRotY(pose)}
      userData={{ itemId: item.id }}
    >
      <PieceStyleContext.Provider value={style}>
        <GlbModel
          item={item}
          fallback={parts.map((p, k) => (
            <Box
              key={k}
              size={p.s}
              position={p.p}
              rotationY={p.ry}
              color={p.c}
              {...FINISH[p.m ?? 'matte']}
            />
          ))}
        />
        {!item.modelAsset && item.catalogId === 'ventilador' && <FanParts item={item} />}
        {!item.modelAsset && item.imageAsset && <Poster item={item} />}
        {!item.modelAsset && !item.imageAsset && item.catalogId === 'cuadro' && (
          <PosterArt item={item} />
        )}
        {!item.modelAsset && !item.imageAsset && item.catalogId === 'tele' && (
          <TvScreen item={item} />
        )}
      </PieceStyleContext.Provider>
    </group>
  );
  return item.placement.mode === 'wall' ? (
    <HideWith walls={[item.placement.wall]}>{body}</HideWith>
  ) : (
    body
  );
});
