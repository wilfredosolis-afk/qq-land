import * as THREE from 'three';
import type { WorldMaterials } from '../../engine/textures';
import {
  animateBanditHideoutRig,
  buildBanditJailRig,
  buildFieldShrineRig,
  type BanditJailRig,
  type FieldShrineRig,
} from '../builders/shrineAndRuinBuilders';
import { computeBanditHideoutColliders } from '../banditAI';

export { animateBanditHideoutRig, type BanditJailRig };
import { buildWaystoneRig } from '../builders/worldPropBuilders';
import type { FieldShrineKind, WaystoneDef } from '../types';
import type { SeededRNG } from '../rng';
import { PLAYABLE_RADIUS, WATER_LEVEL, groundHeightAt } from '../terrain';
import type { BiomeCollider, BiomeCullEntry, BiomeExclusion } from './crystalCreekBiome';

export interface FieldShrineMount {
  id: string;
  index: number;
  kind: FieldShrineKind;
  x: number;
  y: number;
  z: number;
  rig: FieldShrineRig;
  cooldownRemaining: number;
  ringBoost: number;
}

export interface WaystoneMount {
  def: WaystoneDef;
  glyph: THREE.Mesh;
  visited: boolean;
}

export interface SunkenRuinsFieldShrinesResult {
  group: THREE.Group;
  shrines: FieldShrineMount[];
  cullEntries: BiomeCullEntry[];
  exclusions: BiomeExclusion[];
  colliders: BiomeCollider[];
}

/**
 * Places the 14 interactive Woodland Field Shrines across Sunken Ruin Steps and the outer valley
 * using the exact deterministic RNG draw sequence so every world seed remains identical.
 */
export function buildFieldShrinesGroup(params: {
  seedNum: number;
  rng: SeededRNG;
  mats: WorldMaterials;
  propCullRadius: number;
  isSpotClear: (x: number, z: number, pad: number, trailPad?: number) => boolean;
  onReserveSpot: (x: number, z: number, r: number) => void;
}): SunkenRuinsFieldShrinesResult {
  const { seedNum, rng, mats, propCullRadius, isSpotClear, onReserveSpot } = params;
  const group = new THREE.Group();
  group.name = 'SunkenRuins_FieldShrines';

  const shrines: FieldShrineMount[] = [];
  const cullEntries: BiomeCullEntry[] = [];
  const exclusions: BiomeExclusion[] = [];
  const colliders: BiomeCollider[] = [];
  const ruinCull = propCullRadius + 16;

  let ruinsPlaced = 0;
  for (let attempt = 0; attempt < 110 && ruinsPlaced < 14; attempt++) {
    const r = rng.range(22, PLAYABLE_RADIUS - 12);
    const a = rng.range(0, Math.PI * 2);
    const rx = Math.cos(a) * r;
    const rz = Math.sin(a) * r;
    const ry = groundHeightAt(rx, rz, seedNum);
    if (ry < WATER_LEVEL + 0.45) continue;
    if (!isSpotClear(rx, rz, 3.2, 5.2)) continue;
    const shrineRig = buildFieldShrineRig(mats, ruinsPlaced);
    shrineRig.root.position.set(rx, ry, rz);
    const yawJitter = rng.range(-0.38, 0.38);
    shrineRig.root.rotation.y = Math.atan2(-rx, -rz) + yawJitter;
    group.add(shrineRig.root);
    cullEntries.push({ obj: shrineRig.root, x: rx, z: rz, radiusSq: ruinCull * ruinCull });
    shrines.push({
      id: `field-shrine-${ruinsPlaced}`,
      index: ruinsPlaced,
      kind: shrineRig.kind,
      x: rx,
      y: ry,
      z: rz,
      rig: shrineRig,
      cooldownRemaining: 0,
      ringBoost: 0,
    });
    onReserveSpot(rx, rz, 4.2);
    exclusions.push({ x: rx, z: rz, r: 4.2 });
    colliders.push({ x: rx, z: rz, r: 1.95 });
    ruinsPlaced++;
  }

  return { group, shrines, cullEntries, exclusions, colliders };
}

/**
 * Builds the Ancient Narrative Waystones and NE Spooky Bandit Dungeon Jail inside
 * a named `THREE.Group` hierarchy (`Biome_SunkenRuins`).
 */
export function buildSunkenRuinsLandmarks(params: {
  waystones: WaystoneDef[];
  banditJail: { x: number; y: number; z: number };
  mats: WorldMaterials;
  propCullRadius: number;
}): {
  group: THREE.Group;
  waystoneMounts: WaystoneMount[];
  banditJailRig: BanditJailRig;
  cullEntries: BiomeCullEntry[];
  colliders: BiomeCollider[];
} {
  const { waystones, banditJail, mats, propCullRadius } = params;
  const group = new THREE.Group();
  group.name = 'Biome_SunkenRuins';

  const waystonesGroup = new THREE.Group();
  waystonesGroup.name = 'SunkenRuins_Waystones';
  const waystoneMounts: WaystoneMount[] = [];
  const colliders: BiomeCollider[] = [];
  for (const ws of waystones) {
    const { root, glyph } = buildWaystoneRig(mats);
    root.name = `Landmark_Waystone_${ws.id}`;
    root.position.set(ws.x, ws.y, ws.z);
    waystonesGroup.add(root);
    waystoneMounts.push({ def: ws, glyph, visited: false });
    colliders.push({ x: ws.x, z: ws.z, r: 0.85 });
  }
  group.add(waystonesGroup);

  const banditJailRig = buildBanditJailRig(mats);
  banditJailRig.root.position.set(banditJail.x, banditJail.y, banditJail.z);
  group.add(banditJailRig.root);

  const jailCull = propCullRadius + 38;
  const cullEntries: BiomeCullEntry[] = [
    {
      obj: banditJailRig.root,
      x: banditJail.x,
      z: banditJail.z,
      radiusSq: jailCull * jailCull,
    },
  ];
  colliders.push(...computeBanditHideoutColliders(banditJail.x, banditJail.z));

  return {
    group,
    waystoneMounts,
    banditJailRig,
    cullEntries,
    colliders,
  };
}
