import * as THREE from 'three';
import type { WorldMaterials } from '../../engine/textures';
import {
  buildCreekFishSchoolRig,
  buildRainbowWaterfallCoveRig,
  buildSilverSalmonRig,
  type CreekFishSchoolRig,
  type RainbowWaterfallCoveRig,
  type SilverSalmonRig,
} from '../../engine/valleyLandmarks';
import {
  buildCatConservatoryCottageRig,
  buildCrocWorkshopCottageRig,
  buildPufferApothecaryCottageRig,
  buildSpecialtyWildflowerRig,
  type VisibleInteriorCottageRig,
  type SpecialtyWildflowerRig,
} from '../../engine/riversideCottages';
import { buildCreekFootbridgeRig } from '../builders/shrineAndRuinBuilders';
import {
  CREEK_ARC_MAX,
  CREEK_ARC_MIN,
  CREEK_BRIDGE,
  MOONLIT_SHRINE_COORDS,
  RAINBOW_WATERFALL_COVE_COORDS,
  WATER_LEVEL,
  creekCenterRadius,
} from '../terrain';
import { sampleSilverSalmonPose } from '../creekFish';
import {
  computeRiversideCottageSpots,
  computeSpecialtyWildflowerSpots,
  getCottageQuest,
  type CottageId,
  type WildflowerKind,
} from '../cottageQuests';
import {
  computeWindowViewGeometry,
  type CottageTransform,
  type WindowPeekGeometry,
} from '../cottageView';

export interface BiomeCullEntry {
  obj: THREE.Object3D;
  x: number;
  z: number;
  radiusSq: number;
}

export interface BiomeExclusion {
  x: number;
  z: number;
  r: number;
}

export interface BiomeCollider {
  x: number;
  z: number;
  r: number;
  maxY?: number;
}

export interface CrystalCreekCottageMount {
  id: CottageId;
  name: string;
  residentName: string;
  residentSubtitle: string;
  transform: CottageTransform;
  windowGeom: WindowPeekGeometry;
  interiorGroup: THREE.Group;
  interiorLight: THREE.PointLight;
  celebrateTimer: number;
  riversideRig: VisibleInteriorCottageRig;
}

export interface CrystalCreekWildflowerMount {
  id: string;
  kind: WildflowerKind;
  x: number;
  y: number;
  z: number;
  rig: SpecialtyWildflowerRig;
  collected: boolean;
}

export interface CrystalCreekBiomeResult {
  group: THREE.Group;
  creekWaterMesh: THREE.Mesh;
  rainbowWaterfallCoveRig: RainbowWaterfallCoveRig;
  creekFishRig: CreekFishSchoolRig;
  silverSalmonRig: SilverSalmonRig;
  cottages: CrystalCreekCottageMount[];
  wildflowerRuntimes: CrystalCreekWildflowerMount[];
  exclusions: BiomeExclusion[];
  colliders: BiomeCollider[];
  cullEntries: BiomeCullEntry[];
  disposables: Array<THREE.BufferGeometry | THREE.Material>;
}

/**
 * Builds the Crystal Creek water ribbon, arched timber footbridge, Rainbow Waterfall Cove,
 * instanced creek fish school, Silver King Salmon, 3 Riverside Request Cottages, and 2 Specialty Wildflowers
 * inside a clean named `THREE.Group` hierarchy ready for `.glb` export.
 */
export function buildCrystalCreekBiome(params: {
  seedNum: number;
  mats: WorldMaterials;
  isTabletOrMobile: boolean;
  propCullRadius: number;
}): CrystalCreekBiomeResult {
  const { seedNum, mats, isTabletOrMobile, propCullRadius } = params;
  const group = new THREE.Group();
  group.name = 'Biome_CrystalCreek';

  const disposables: Array<THREE.BufferGeometry | THREE.Material> = [];
  const exclusions: BiomeExclusion[] = [
    { x: MOONLIT_SHRINE_COORDS.x, z: MOONLIT_SHRINE_COORDS.z, r: 13.5 },
    { x: RAINBOW_WATERFALL_COVE_COORDS.x, z: RAINBOW_WATERFALL_COVE_COORDS.z, r: 21.5 },
    { x: CREEK_BRIDGE.x, z: CREEK_BRIDGE.z, r: 12.2 },
  ];
  const colliders: BiomeCollider[] = [];
  const cullEntries: BiomeCullEntry[] = [];

  // 1. Sculpted Curved Crystal Creek Water Ribbon tucked strictly beneath carved riverbanks
  const arcSegs = 48;
  const widthSegs = 4;
  const halfSpan = 10.6;
  const waterVerts: number[] = [];
  const waterUvs: number[] = [];
  const waterIndices: number[] = [];
  for (let i = 0; i <= arcSegs; i++) {
    const u = i / arcSegs;
    const a = CREEK_ARC_MIN + u * (CREEK_ARC_MAX - CREEK_ARC_MIN);
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const centerR = creekCenterRadius(a);
    const endTaper = Math.min(1, Math.min(u / 0.1, (1 - u) / 0.1));
    const localHalfSpan = 6.2 + (halfSpan - 6.2) * endTaper;
    for (let j = 0; j <= widthSegs; j++) {
      const v = j / widthSegs;
      const rOffset = (v - 0.5) * 2 * localHalfSpan;
      const r = centerR + rOffset;
      const wx = cosA * r;
      const wz = sinA * r;
      waterVerts.push(wx, WATER_LEVEL, wz);
      waterUvs.push(u * 4.5, v);
    }
  }
  const stride = widthSegs + 1;
  for (let i = 0; i < arcSegs; i++) {
    for (let j = 0; j < widthSegs; j++) {
      const a = i * stride + j;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      waterIndices.push(a, b, d, b, c, d);
    }
  }
  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(waterVerts, 3));
  waterGeo.setAttribute('uv', new THREE.Float32BufferAttribute(waterUvs, 2));
  waterGeo.setIndex(waterIndices);
  waterGeo.computeVertexNormals();
  disposables.push(waterGeo);

  const creekWaterMesh = new THREE.Mesh(waterGeo, mats.crystalWater);
  creekWaterMesh.name = 'CrystalCreek_WaterRibbon';
  group.add(creekWaterMesh);

  // 2. Grounded Arched Timber & Stone Footbridge spanning Crystal Creek
  const creekBridge = buildCreekFootbridgeRig(mats);
  creekBridge.position.set(CREEK_BRIDGE.x, 0, CREEK_BRIDGE.z);
  creekBridge.rotation.y = CREEK_BRIDGE.yaw;
  group.add(creekBridge);
  const bridgeCull = propCullRadius + 30;
  cullEntries.push({
    obj: creekBridge,
    x: CREEK_BRIDGE.x,
    z: CREEK_BRIDGE.z,
    radiusSq: bridgeCull * bridgeCull,
  });

  // 3. Rainbow Waterfall Cove + Creek Fish School + Hero Silver King Salmon
  const rainbowWaterfallCoveRig = buildRainbowWaterfallCoveRig(mats, seedNum);
  rainbowWaterfallCoveRig.root.name = 'CrystalCreek_RainbowWaterfallCove';
  group.add(rainbowWaterfallCoveRig.root);

  const creekFishCount = isTabletOrMobile ? 20 : 32;
  const creekFishRig = buildCreekFishSchoolRig(seedNum, creekFishCount);
  creekFishRig.mesh.name = 'CrystalCreek_FishSchool';
  group.add(creekFishRig.mesh);

  const silverSalmonRig = buildSilverSalmonRig(mats);
  silverSalmonRig.root.name = 'CrystalCreek_SilverSalmon';
  silverSalmonRig.animate(0, sampleSilverSalmonPose(seedNum, 0), 0);
  group.add(silverSalmonRig.root);

  // 4. 3 Riverside Visible-Interior Request Cottages along Crystal Creek banks
  const cottagesGroup = new THREE.Group();
  cottagesGroup.name = 'CrystalCreek_RiversideCottages';
  const cottages: CrystalCreekCottageMount[] = [];
  const riversideSpots = computeRiversideCottageSpots(seedNum);
  const cotCull = propCullRadius + 32;
  for (const spot of riversideSpots) {
    const quest = getCottageQuest(spot.cottageId);
    const rig =
      spot.cottageId === 'puffer_apothecary'
        ? buildPufferApothecaryCottageRig(mats)
        : spot.cottageId === 'croc_workshop'
          ? buildCrocWorkshopCottageRig(mats)
          : buildCatConservatoryCottageRig(mats);
    rig.root.name = `Cottage_${spot.cottageId}`;
    rig.root.position.set(spot.x, spot.y, spot.z);
    rig.root.rotation.y = spot.yaw;
    cottagesGroup.add(rig.root);
    cullEntries.push({ obj: rig.root, x: spot.x, z: spot.z, radiusSq: cotCull * cotCull });

    const transform: CottageTransform = { x: spot.x, y: spot.y, z: spot.z, yaw: spot.yaw };
    const windowGeom = computeWindowViewGeometry(transform);
    cottages.push({
      id: spot.cottageId,
      name: quest?.cottageName ?? 'Riverside Cottage',
      residentName: quest?.residentName ?? 'Riverside Neighbor',
      residentSubtitle: quest?.residentSubtitle ?? 'Cozy riverside interior',
      transform,
      windowGeom,
      interiorGroup: rig.interiorGroup,
      interiorLight: rig.interiorLight,
      celebrateTimer: 0,
      riversideRig: rig,
    });
    exclusions.push({ x: spot.x, z: spot.z, r: 8.2 });
    colliders.push({ x: spot.x, z: spot.z, r: 2.85 });
  }
  group.add(cottagesGroup);

  // 5. 2 Collectible Specialty Wildflowers (Moonpetal Lily & Sunbell Blossom)
  const flowersGroup = new THREE.Group();
  flowersGroup.name = 'CrystalCreek_SpecialtyWildflowers';
  const wildflowerRuntimes: CrystalCreekWildflowerMount[] = [];
  const wildflowerSpots = computeSpecialtyWildflowerSpots(seedNum);
  for (const wf of wildflowerSpots) {
    const wfRig = buildSpecialtyWildflowerRig(wf.kind, mats);
    wfRig.root.position.set(wf.x, wf.y, wf.z);
    flowersGroup.add(wfRig.root);
    wildflowerRuntimes.push({
      id: wf.id,
      kind: wf.kind,
      x: wf.x,
      y: wf.y,
      z: wf.z,
      rig: wfRig,
      collected: false,
    });
    exclusions.push({ x: wf.x, z: wf.z, r: 2.8 });
  }
  group.add(flowersGroup);

  return {
    group,
    creekWaterMesh,
    rainbowWaterfallCoveRig,
    creekFishRig,
    silverSalmonRig,
    cottages,
    wildflowerRuntimes,
    exclusions,
    colliders,
    cullEntries,
    disposables,
  };
}
