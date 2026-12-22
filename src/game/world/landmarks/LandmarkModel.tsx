import { useMemo } from 'react';
import { useTileVisibility } from '../campus/useTileVisibility';
import { StaticColliders } from '../../physics/StaticColliders';
import type { StaticGroup } from '../../physics/groups';
import type { ModelBuilder } from './ModelBuilder';

interface Props {
  /** Builds the landmark. Called once. */
  build: () => ModelBuilder;
  name: string;
  colliderGroup?: StaticGroup;
}

/** Renders a ModelBuilder's meshes and creates its collision shapes. */
export function LandmarkModel({ build, name, colliderGroup = 'world' }: Props) {
  const { meshes, colliders } = useMemo(() => {
    const builder = build();
    return { meshes: builder.meshes(), colliders: builder.colliders() };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const group = useTileVisibility();
  return (
    <group name={name} ref={group}>
      {meshes.map(({ key, geometry, material }) => (
        <mesh key={key} geometry={geometry} material={material} castShadow={key !== 'paving'} receiveShadow />
      ))}
      <StaticColliders shapes={colliders} group={colliderGroup} />
    </group>
  );
}
