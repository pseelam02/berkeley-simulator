import { SPAWN } from '../../../shared/constants';
import { campus } from '../world/data/campus';
import { LUDWIGS_FOUNTAIN } from '../world/sites';
import { heightAt } from '../world/terrain/heightfield';

export interface SpawnPoint {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** A free spot on Sproul Plaza near the default spawn, clear of trees and the fountain. */
export function pickSpawn(): SpawnPoint {
  let x: number = SPAWN.x;
  let z: number = SPAWN.z;
  for (let attempt = 0; attempt < 24; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.sqrt(Math.random()) * SPAWN.radius;
    const cx = SPAWN.x + Math.cos(angle) * radius * 0.5; // the plaza is long and narrow
    const cz = SPAWN.z + Math.sin(angle) * radius;
    const blocked =
      campus.trees.some(([tx, tz]) => Math.hypot(tx - cx, tz - cz) < 2.2) ||
      Math.hypot(LUDWIGS_FOUNTAIN.x - cx, LUDWIGS_FOUNTAIN.z - cz) < LUDWIGS_FOUNTAIN.radius + 1.5;
    if (!blocked) {
      x = cx;
      z = cz;
      break;
    }
  }
  return { x, y: heightAt(x, z), z, yaw: SPAWN.yaw };
}
