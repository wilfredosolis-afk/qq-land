import * as THREE from 'three';
import type { WorldMaterials } from '../../engine/textures';
import {
  buildFrostglenWinterRig,
  type FrostglenWinterRig,
} from '../../engine/frostglenLandmark';
import { FROSTGLEN_COORDS } from '../terrain';
import type { BiomeCollider, BiomeExclusion } from './crystalCreekBiome';

export interface FrostglenBiomeResult {
  group: THREE.Group;
  rig: FrostglenWinterRig;
  colliders: BiomeCollider[];
  exclusions: BiomeExclusion[];
}

/**
 * Builds the NW Frostglen Snowfields winter biome (Frozen Skating Pond, Chef Pippin's
 * Penguin Ice Cream Kiosk, frosted pines, snowmen, and ice arches) inside a clean
 * named `THREE.Group` ready for `.glb` export.
 */
export function buildFrostglenBiome(
  seedNum: number,
  mats: WorldMaterials,
): FrostglenBiomeResult {
  const group = new THREE.Group();
  group.name = 'Biome_FrostglenSnowfields';

  const rig = buildFrostglenWinterRig(seedNum, mats);
  group.add(rig.root);

  const exclusions: BiomeExclusion[] = [
    { x: FROSTGLEN_COORDS.x, z: FROSTGLEN_COORDS.z, r: 22.0 },
    ...rig.exclusions,
  ];
  const colliders: BiomeCollider[] = [...rig.colliders];

  return { group, rig, colliders, exclusions };
}
