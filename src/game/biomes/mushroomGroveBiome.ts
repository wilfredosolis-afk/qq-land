import * as THREE from 'three';
import type { WorldMaterials } from '../../engine/textures';
import {
  buildBouncyMushroomsField,
  type BouncyMushroomRuntime,
} from '../../engine/valleyLandmarks';
import { GIANT_MUSHROOM_GROVE_COORDS } from '../terrain';
import { computeBouncyMushrooms, type BouncyMushroomDef } from '../valleyFeatures';
import type { BiomeCollider, BiomeCullEntry, BiomeExclusion } from './crystalCreekBiome';

export interface MushroomGroveBiomeResult {
  group: THREE.Group;
  runtimes: BouncyMushroomRuntime[];
  defs: BouncyMushroomDef[];
  colliders: BiomeCollider[];
  exclusions: BiomeExclusion[];
  cullEntries: BiomeCullEntry[];
}

/**
 * Builds the Whispering Mushroom Grove bouncy trampoline course & Red Panda Summit
 * inside a clean named `THREE.Group` using shared materials.
 */
export function buildMushroomGroveBiome(params: {
  seedNum: number;
  mats: WorldMaterials;
  isSoftwareGl: boolean;
  propCullRadius: number;
}): MushroomGroveBiomeResult {
  const { seedNum, mats, isSoftwareGl, propCullRadius } = params;
  const group = new THREE.Group();
  group.name = 'Biome_MushroomGrove';

  const defs = computeBouncyMushrooms(seedNum);
  const field = buildBouncyMushroomsField(defs, mats, isSoftwareGl);
  field.root.name = 'MushroomGrove_BouncyField';
  group.add(field.root);

  const cullR = propCullRadius + 28;
  const cullRSq = cullR * cullR;
  const cullEntries: BiomeCullEntry[] = field.runtimes.map((bm) => ({
    obj: bm.group,
    x: bm.def.x,
    z: bm.def.z,
    radiusSq: cullRSq,
  }));

  const exclusions: BiomeExclusion[] = [
    { x: GIANT_MUSHROOM_GROVE_COORDS.x, z: GIANT_MUSHROOM_GROVE_COORDS.z, r: 18.5 },
  ];
  const colliders: BiomeCollider[] = [];
  for (const bm of defs) {
    exclusions.push({ x: bm.x, z: bm.z, r: bm.capRadius + 1.8 });
    // Stem is solid beneath the gills, while the elevated cap dome above `maxY` stays open to bounce/walk across
    colliders.push({
      x: bm.x,
      z: bm.z,
      r: 0.56 * bm.scale,
      maxY: bm.y + 1.82 * bm.scale,
    });
  }

  return {
    group,
    runtimes: field.runtimes,
    defs,
    colliders,
    exclusions,
    cullEntries,
  };
}
