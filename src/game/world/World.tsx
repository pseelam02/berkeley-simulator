import { LowerSproul } from './landmarks/LowerSproul';
import { MemorialGlade } from './landmarks/MemorialGlade';
import { CampusDetails } from './landmarks/CampusDetails';
import { Buildings } from './campus/Buildings';
import { Paths } from './campus/Paths';
import { Plazas } from './campus/Plazas';
import { Campanile } from './landmarks/Campanile';
import { DoeLibrary } from './landmarks/DoeLibrary';
import { GreekTheatre } from './landmarks/GreekTheatre';
import { SouthHall } from './landmarks/SouthHall';
import { WheelerHall } from './landmarks/WheelerHall';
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
      <CampusDetails />
      <LowerSproul />
      <Plazas />
      <MemorialGlade />
      <Vegetation />
      <StreetFurniture />
      <SatherGate />
      <SproulPlaza />
      <SproulHall />
      <Campanile />
      <DoeLibrary />
      <WheelerHall />
      <SouthHall />
      <GreekTheatre />
    </group>
  );
}
