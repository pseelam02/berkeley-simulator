import { Buildings } from './campus/Buildings';
import { Paths } from './campus/Paths';
import { Plazas } from './campus/Plazas';
import { Campanile } from './landmarks/Campanile';
import { DoeLibrary } from './landmarks/DoeLibrary';
import { SatherGate } from './landmarks/SatherGate';
import { SproulHall } from './landmarks/SproulHall';
import { SproulPlaza } from './landmarks/SproulPlaza';
import { StreetFurniture } from './props/StreetFurniture';
import { Vegetation } from './props/Vegetation';
import { Terrain } from './terrain/Terrain';

/**
 * Everything static in the world. Each child owns its own visuals and its own
 * collision shapes, so features can be added or removed independently.
 */
export function World() {
  return (
    <group name="world">
      <Terrain />
      <Buildings />
      <Paths />
      <Plazas />
      <Vegetation />
      <StreetFurniture />
      <SatherGate />
      <SproulPlaza />
      <SproulHall />
      <Campanile />
      <DoeLibrary />
    </group>
  );
}
