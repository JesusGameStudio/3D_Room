import type { Room, WallId } from '../model/types';
import type { Pose } from '../logic/geometry';

/** De cm de la habitación (esquina N-W) a metros de la escena (centro de la habitación). */
export const worldX = (room: Room, x: number) => (x - room.width / 2) / 100;
export const worldZ = (room: Room, z: number) => (z - room.length / 2) / 100;
export const poseRotY = (pose: Pose) => (-pose.r * Math.PI) / 180;

/** La pared está entre la cámara y la habitación (hay que ocultarla). Cámara en metros. */
export function wallFacesCamera(wall: WallId, room: Room, cx: number, cz: number): boolean {
  switch (wall) {
    case 'N':
      return cz < -room.length / 200;
    case 'S':
      return cz > room.length / 200;
    case 'W':
      return cx < -room.width / 200;
    case 'E':
      return cx > room.width / 200;
  }
}
