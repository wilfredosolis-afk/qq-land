import * as THREE from 'three';
import type { WorldMaterials } from '../../engine/textures';
import {
  applyVerticalColorGradient,
  createMushroomGillUndersideGeometry,
  createSculptedMushroomStemGeometry,
} from '../builders/meshHelpers';
import type { SeededRNG } from '../rng';
import {
  BANDIT_JAIL_COORDS,
  CREEK_BRIDGE,
  FROSTGLEN_KIOSK_COORDS,
  FROSTGLEN_POND_COORDS,
  FROSTGLEN_POND_RADIUS,
  PLAYABLE_RADIUS,
  SUNSPIRE_BAZAAR_COORDS,
  SUNSPIRE_OASIS_COORDS,
  SUNSPIRE_OASIS_RADIUS,
  WATER_LEVEL,
  WORLD_RADIUS,
  banditHideoutDirtWeightAt,
  distanceToTrail,
  frostglenSnowWeightAt,
  getZoneAt,
  groundHeightAt,
  sunspireSandWeightAt,
  terrainNormalAt,
  worldToBridgeLocal,
} from '../terrain';
import { computeSanctuaryRimDecorPositions } from '../visualPolish';
import type { BiomeCollider } from './crystalCreekBiome';

/**
 * Builds the Sanctuary stone rim botanical softening (grass blades, clover tufts, mossy pebbles)
 * and deep-skirted Meadow + Frostglen stepping stone trails flush to the rendered terrain triangles.
 */
export function buildSanctuaryRimAndTrails(params: {
  seedNum: number;
  rng: SeededRNG;
  mats: WorldMaterials;
  terrainPosAttr: THREE.BufferAttribute;
  terrainSegs: number;
}): {
  group: THREE.Group;
  disposables: Array<THREE.BufferGeometry | THREE.Material>;
} {
  const { seedNum, rng, mats, terrainPosAttr, terrainSegs } = params;
  const group = new THREE.Group();
  group.name = 'Valley_SanctuaryRimAndTrails';
  const disposables: Array<THREE.BufferGeometry | THREE.Material> = [];

  const _v2 = new THREE.Vector3();
  const _v3 = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _euler = new THREE.Euler();
  const _scale = new THREE.Vector3();
  const _mat4 = new THREE.Matrix4();
  const _color = new THREE.Color();
  const upVec = new THREE.Vector3(0, 1, 0);
  const tiltQuat = new THREE.Quaternion();

  // 1. Sanctuary Stone Rim overlapping instanced grass blades, clover tufts & mossy pebbles
  const rimPlacements = computeSanctuaryRimDecorPositions(192, 9.45, 11.45, seedNum + 4207);
  const rimGrassSpots = rimPlacements.filter((p) => p.kind === 'grass');
  const rimCloverSpots = rimPlacements.filter((p) => p.kind === 'clover');
  const rimPebbleSpots = rimPlacements.filter((p) => p.kind === 'pebble');

  if (rimGrassSpots.length > 0) {
    const rBladeVerts: number[] = [];
    const rBladeIdx: number[] = [];
    for (let b = 0; b < 5; b++) {
      const ang = (b / 5) * Math.PI * 2 + 0.35;
      const cosB = Math.cos(ang);
      const sinB = Math.sin(ang);
      const px = -sinB * 0.085;
      const pz = cosB * 0.085;
      const bx = cosB * 0.12;
      const bz = sinB * 0.12;
      const lean = 0.24;
      const h = 0.44 + (b % 3) * 0.11;
      const base = b * 3;
      rBladeVerts.push(
        bx - px, 0, bz - pz,
        bx + px, 0, bz + pz,
        bx + cosB * lean, h, bz + sinB * lean,
      );
      rBladeIdx.push(base, base + 1, base + 2);
    }
    const rimGrassGeo = new THREE.BufferGeometry();
    rimGrassGeo.setAttribute('position', new THREE.Float32BufferAttribute(rBladeVerts, 3));
    rimGrassGeo.setIndex(rBladeIdx);
    rimGrassGeo.computeVertexNormals();
    applyVerticalColorGradient(rimGrassGeo, 0xd8f09c, 0x3b7644);

    const rimGrassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      side: THREE.DoubleSide,
      vertexColors: true,
    });
    disposables.push(rimGrassGeo, rimGrassMat);
    const rimGrassInst = new THREE.InstancedMesh(rimGrassGeo, rimGrassMat, rimGrassSpots.length);
    rimGrassInst.receiveShadow = true;
    rimGrassSpots.forEach((p, idx) => {
      const gy = groundHeightAt(p.x, p.z, seedNum);
      _euler.set(p.tilt, p.rotY, -p.tilt * 0.7);
      _quat.setFromEuler(_euler);
      _scale.set(p.scale, p.scale * 1.05, p.scale);
      _mat4.compose(_v2.set(p.x, gy + 0.02, p.z), _quat, _scale);
      rimGrassInst.setMatrixAt(idx, _mat4);
      rimGrassInst.setColorAt(
        idx,
        _color.setHex(rng.pick([0x68ab58, 0x579c52, 0x7ab85c, 0x4b8f54])),
      );
    });
    rimGrassInst.computeBoundingSphere();
    group.add(rimGrassInst);
  }

  if (rimCloverSpots.length > 0) {
    const cloverGeo = applyVerticalColorGradient(
      new THREE.DodecahedronGeometry(0.24, 0),
      0x9ed672,
      0x366f46,
    );
    cloverGeo.scale(1.35, 0.48, 1.25);
    cloverGeo.translate(0, 0.11, 0);
    disposables.push(cloverGeo);
    const rimCloverInst = new THREE.InstancedMesh(
      cloverGeo,
      mats.foliageShaded,
      rimCloverSpots.length,
    );
    rimCloverInst.receiveShadow = true;
    rimCloverSpots.forEach((p, idx) => {
      const gy = groundHeightAt(p.x, p.z, seedNum);
      _quat.setFromAxisAngle(upVec, p.rotY);
      _scale.set(p.scale, p.scale, p.scale);
      _mat4.compose(_v2.set(p.x, gy + 0.03, p.z), _quat, _scale);
      rimCloverInst.setMatrixAt(idx, _mat4);
      rimCloverInst.setColorAt(idx, _color.setHex(rng.pick([0x7bc260, 0x62ab56, 0x89c96b])));
    });
    rimCloverInst.computeBoundingSphere();
    group.add(rimCloverInst);
  }

  if (rimPebbleSpots.length > 0) {
    const pebbleGeo = new THREE.DodecahedronGeometry(0.19, 0);
    pebbleGeo.scale(1.28, 0.56, 1.05);
    disposables.push(pebbleGeo);
    const rimPebbleInst = new THREE.InstancedMesh(
      pebbleGeo,
      mats.mossyBoulderInstanced,
      rimPebbleSpots.length,
    );
    rimPebbleInst.receiveShadow = true;
    rimPebbleSpots.forEach((p, idx) => {
      const gy = groundHeightAt(p.x, p.z, seedNum);
      _euler.set(p.tilt, p.rotY, p.tilt * 0.5);
      _quat.setFromEuler(_euler);
      _scale.set(p.scale, p.scale * 0.85, p.scale);
      _mat4.compose(_v2.set(p.x, gy + 0.08, p.z), _quat, _scale);
      rimPebbleInst.setMatrixAt(idx, _mat4);
      rimPebbleInst.setColorAt(
        idx,
        _color.setHex(rng.pick([0xa89f90, 0x90887c, 0x827b71, 0xb2a695])),
      );
    });
    rimPebbleInst.computeBoundingSphere();
    group.add(rimPebbleInst);
  }

  // 2. Deep-skirted stepping stones aligned to the exact rendered terrain triangles
  const gridCellSize = (WORLD_RADIUS * 2) / terrainSegs;
  const sampleRenderedTerrainTri = (wx: number, wz: number) => {
    const fx = Math.max(0, Math.min(terrainSegs - 1e-4, (wx + WORLD_RADIUS) / gridCellSize));
    const fz = Math.max(0, Math.min(terrainSegs - 1e-4, (wz + WORLD_RADIUS) / gridCellSize));
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const u = fx - ix;
    const v = fz - iz;
    const stride = terrainSegs + 1;
    const ya = terrainPosAttr.getY(iz * stride + ix);
    const yb = terrainPosAttr.getY((iz + 1) * stride + ix);
    const yc = terrainPosAttr.getY((iz + 1) * stride + (ix + 1));
    const yd = terrainPosAttr.getY(iz * stride + (ix + 1));

    let y: number;
    let nx: number;
    let ny: number;
    let nz: number;
    if (u + v <= 1) {
      y = ya * (1 - u - v) + yd * u + yb * v;
      nx = gridCellSize * (ya - yd);
      ny = gridCellSize * gridCellSize;
      nz = gridCellSize * (ya - yb);
    } else {
      y = yc * (u + v - 1) + yb * (1 - u) + yd * (1 - v);
      nx = gridCellSize * (yb - yc);
      ny = gridCellSize * gridCellSize;
      nz = gridCellSize * (yd - yc);
    }
    const len = Math.hypot(nx, ny, nz) || 1;
    return { y, nx: nx / len, ny: ny / len, nz: nz / len };
  };

  const stoneRadius = 0.96;
  const stoneStepGeo = new THREE.CylinderGeometry(stoneRadius, 1.14, 0.62, 12);
  stoneStepGeo.translate(0, -0.31, 0);
  disposables.push(stoneStepGeo);
  const trailAngles = [-2.25, -0.75, Math.PI * 0.5];
  type StepCoord = {
    x: number;
    y: number;
    z: number;
    rot: number;
    nx: number;
    ny: number;
    nz: number;
  };
  const meadowStepCoords: StepCoord[] = [];
  const frostStepCoords: StepCoord[] = [];

  for (const baseA of trailAngles) {
    for (let dist = 11.4; dist <= 132; dist += 3.8) {
      const a = baseA + Math.sin(dist * 0.055) * 0.16;
      const sx = Math.cos(a) * dist;
      const sz = Math.sin(a) * dist;
      const bLocal = worldToBridgeLocal(sx, sz);
      if (
        Math.abs(bLocal.localZ) < CREEK_BRIDGE.halfLength + 1.8 &&
        Math.abs(bLocal.localX) < CREEK_BRIDGE.halfWidth + 1.4
      ) {
        continue;
      }
      if (
        Math.hypot(sx - FROSTGLEN_POND_COORDS.x, sz - FROSTGLEN_POND_COORDS.z) <
          FROSTGLEN_POND_RADIUS + 1.5 ||
        Math.hypot(sx - FROSTGLEN_KIOSK_COORDS.x, sz - FROSTGLEN_KIOSK_COORDS.z) < 5.2 ||
        Math.hypot(sx - SUNSPIRE_OASIS_COORDS.x, sz - SUNSPIRE_OASIS_COORDS.z) <
          SUNSPIRE_OASIS_RADIUS + 1.8 ||
        Math.hypot(sx - SUNSPIRE_BAZAAR_COORDS.x, sz - SUNSPIRE_BAZAAR_COORDS.z) < 5.6 ||
        banditHideoutDirtWeightAt(sx, sz) > 0.12
      ) {
        continue;
      }
      const sy = groundHeightAt(sx, sz, seedNum);
      if (sy < WATER_LEVEL + 0.08) continue;

      const centerTri = sampleRenderedTerrainTri(sx, sz);
      let maxCreaseDeficit = 0;
      for (let k = 0; k < 8; k++) {
        const ra = (k / 8) * Math.PI * 2;
        const rx = sx + Math.cos(ra) * (stoneRadius + 0.06);
        const rz = sz + Math.sin(ra) * (stoneRadius + 0.06);
        const rimY = sampleRenderedTerrainTri(rx, rz).y;
        const planeY =
          centerTri.y + (-(rx - sx) * centerTri.nx - (rz - sz) * centerTri.nz) / centerTri.ny;
        if (rimY - planeY > maxCreaseDeficit) {
          maxCreaseDeficit = rimY - planeY;
        }
      }

      const entry: StepCoord = {
        x: sx,
        y: centerTri.y + maxCreaseDeficit + 0.045,
        z: sz,
        rot: rng.range(0, Math.PI),
        nx: centerTri.nx,
        ny: centerTri.ny,
        nz: centerTri.nz,
      };
      if (frostglenSnowWeightAt(sx, sz) > 0.28) {
        frostStepCoords.push(entry);
      } else {
        meadowStepCoords.push(entry);
      }
    }
  }

  const buildStepInstanced = (coords: StepCoord[], mat: THREE.Material, name: string) => {
    if (coords.length === 0) return;
    const inst = new THREE.InstancedMesh(stoneStepGeo, mat, coords.length);
    inst.name = name;
    inst.receiveShadow = true;
    coords.forEach((sc, idx) => {
      _v3.set(sc.nx, sc.ny, sc.nz).normalize();
      tiltQuat.setFromUnitVectors(upVec, _v3);
      _quat.setFromAxisAngle(upVec, sc.rot);
      tiltQuat.multiply(_quat);
      _scale.set(1, 1, 1);
      _mat4.compose(_v2.set(sc.x, sc.y, sc.z), tiltQuat, _scale);
      inst.setMatrixAt(idx, _mat4);
    });
    inst.computeBoundingSphere();
    group.add(inst);
  };

  buildStepInstanced(meadowStepCoords, mats.stoneMasonry, 'Valley_MeadowSteppingStones');
  if (frostStepCoords.length > 0) {
    const frostFlagstoneMat = new THREE.MeshStandardMaterial({
      color: 0xc2d4e3,
      normalMap: mats.stoneTrim.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.74,
      metalness: 0.06,
    });
    disposables.push(frostFlagstoneMat);
    buildStepInstanced(frostStepCoords, frostFlagstoneMat, 'Valley_FrostglenSteppingStones');
  }

  return { group, disposables };
}

/**
 * Builds the 4-species instanced woodland forest (Pine, Oak/Maple, Silver Birch, Giant Toadstools),
 * shrubs, boulders, single-draw-call blob contact shadows, wildflowers, grass tufts, and horizon boulders.
 */
export function buildValleyFoliageBiome(params: {
  seedNum: number;
  rng: SeededRNG;
  mats: WorldMaterials;
  isSoftwareGl: boolean;
  isSpotClear: (x: number, z: number, pad: number, trailPad?: number) => boolean;
  onReserveTree: (x: number, z: number, r: number) => void;
}): {
  group: THREE.Group;
  colliders: BiomeCollider[];
  disposables: Array<THREE.BufferGeometry | THREE.Material>;
} {
  const { seedNum, rng, mats, isSoftwareGl, isSpotClear, onReserveTree } = params;
  const group = new THREE.Group();
  group.name = 'Biome_ValleyFoliage';

  const colliders: BiomeCollider[] = [];
  const disposables: Array<THREE.BufferGeometry | THREE.Material> = [];

  const _v2 = new THREE.Vector3();
  const _v3 = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _euler = new THREE.Euler();
  const _scale = new THREE.Vector3();
  const _mat4 = new THREE.Matrix4();
  const _color = new THREE.Color();
  const upVec = new THREE.Vector3(0, 1, 0);
  const tiltQuat = new THREE.Quaternion();

  interface TreeSpot {
    x: number;
    y: number;
    z: number;
    s: number;
    zone: string;
  }
  const pineSpots: TreeSpot[] = [];
  const oakSpots: TreeSpot[] = [];
  const birchSpots: TreeSpot[] = [];
  const giantMushSpots: TreeSpot[] = [];

  for (let i = 0; i < 340; i++) {
    const isPerimeter = i >= 225;
    const r = isPerimeter
      ? rng.range(PLAYABLE_RADIUS - 3, PLAYABLE_RADIUS + 34)
      : rng.range(18.5, PLAYABLE_RADIUS - 6);
    const a = rng.range(0, Math.PI * 2);
    const tx = Math.cos(a) * r;
    const tz = Math.sin(a) * r;
    if (!isPerimeter) {
      if (!isSpotClear(tx, tz, 1.4, 4.4)) continue;
      if (Math.abs(tx) < 7.5 && tz > -16 && tz < 15) continue;
    }
    const ty = groundHeightAt(tx, tz, seedNum);
    if (ty < WATER_LEVEL + 0.25) continue;
    if (
      frostglenSnowWeightAt(tx, tz) > 0.22 ||
      sunspireSandWeightAt(tx, tz) > 0.2 ||
      banditHideoutDirtWeightAt(tx, tz) > 0.14 ||
      Math.hypot(tx - BANDIT_JAIL_COORDS.x, tz - BANDIT_JAIL_COORDS.z) < 20.5
    )
      continue;

    const zone = getZoneAt(tx, tz);
    const spot: TreeSpot = { x: tx, y: ty, z: tz, s: rng.range(0.88, 1.52), zone };

    const roll = rng.next();
    if (!isPerimeter && zone === 'mushroom_grove' && roll < 0.42) {
      giantMushSpots.push(spot);
    } else if (!isPerimeter && zone === 'crystal_creek' && roll < 0.46) {
      birchSpots.push(spot);
    } else if (roll < 0.48) {
      pineSpots.push(spot);
    } else if (roll < 0.86) {
      oakSpots.push(spot);
    } else {
      birchSpots.push(spot);
    }

    if (!isPerimeter) {
      onReserveTree(tx, tz, 1.5);
      colliders.push({ x: tx, z: tz, r: 0.72 });
    }
  }

  // Species A: Multi-tier Evergreen Pine / Cedar
  if (pineSpots.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.46, 3.8, 8);
    trunkGeo.translate(0, 1.35, 0);
    const tier1Geo = applyVerticalColorGradient(
      new THREE.ConeGeometry(2.15, 3.0, 9),
      0xf0f6cf,
      0x74969c,
    );
    tier1Geo.translate(0, 3.3, 0);
    const tier2Geo = applyVerticalColorGradient(
      new THREE.ConeGeometry(1.62, 2.6, 9),
      0xf6f9d8,
      0x7a9ba0,
    );
    tier2Geo.translate(0, 4.85, 0);
    const tier3Geo = applyVerticalColorGradient(
      new THREE.ConeGeometry(1.02, 2.0, 9),
      0xfffce0,
      0x86a6a8,
    );
    tier3Geo.translate(0, 6.2, 0);
    disposables.push(trunkGeo, tier1Geo, tier2Geo, tier3Geo);

    const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.woodBark, pineSpots.length);
    const t1Inst = new THREE.InstancedMesh(tier1Geo, mats.foliageShaded, pineSpots.length);
    const t2Inst = new THREE.InstancedMesh(tier2Geo, mats.foliageShaded, pineSpots.length);
    const t3Inst = new THREE.InstancedMesh(tier3Geo, mats.foliageShaded, pineSpots.length);
    trunkInst.castShadow = !isSoftwareGl;
    t1Inst.castShadow = !isSoftwareGl;

    pineSpots.forEach((tp, idx) => {
      _quat.setFromAxisAngle(upVec, rng.range(0, Math.PI * 2));
      _scale.set(tp.s, tp.s * rng.range(0.92, 1.2), tp.s);
      _mat4.compose(_v2.set(tp.x, tp.y, tp.z), _quat, _scale);
      trunkInst.setMatrixAt(idx, _mat4);
      t1Inst.setMatrixAt(idx, _mat4);
      t2Inst.setMatrixAt(idx, _mat4);
      t3Inst.setMatrixAt(idx, _mat4);

      if (tp.zone === 'mushroom_grove') _color.setHex(0x347f6e);
      else if (tp.zone === 'crystal_creek') _color.setHex(0x3f8c82);
      else _color.setHex(0x3d844e);
      _color.offsetHSL(rng.range(-0.025, 0.025), rng.range(-0.04, 0.04), rng.range(-0.05, 0.05));
      t1Inst.setColorAt(idx, _color);
      _color.offsetHSL(0.01, 0.02, 0.05);
      t2Inst.setColorAt(idx, _color);
      _color.offsetHSL(0.01, 0.02, 0.05);
      t3Inst.setColorAt(idx, _color);
    });
    trunkInst.computeBoundingSphere();
    t1Inst.computeBoundingSphere();
    t2Inst.computeBoundingSphere();
    t3Inst.computeBoundingSphere();
    group.add(trunkInst, t1Inst, t2Inst, t3Inst);
  }

  // Species B: Broad-Canopy Woodland Oak & Golden Autumn Maple Trees
  if (oakSpots.length > 0) {
    const oakTrunkGeo = new THREE.CylinderGeometry(0.32, 0.56, 4.1, 9);
    oakTrunkGeo.translate(0, 1.45, 0);
    const oakCrownA = applyVerticalColorGradient(
      new THREE.DodecahedronGeometry(2.1, 1),
      0xfff8d6,
      0x73909e,
    );
    oakCrownA.scale(1.18, 0.85, 1.12);
    oakCrownA.translate(0, 4.55, 0);
    const oakCrownB = applyVerticalColorGradient(
      new THREE.DodecahedronGeometry(1.55, 1),
      0xfff8d6,
      0x7794a0,
    );
    oakCrownB.translate(1.25, 3.85, 0.72);
    const oakCrownC = applyVerticalColorGradient(
      new THREE.DodecahedronGeometry(1.45, 1),
      0xfff5d0,
      0x6f8b99,
    );
    oakCrownC.translate(-1.18, 4.05, -0.65);
    disposables.push(oakTrunkGeo, oakCrownA, oakCrownB, oakCrownC);

    const oTrunk = new THREE.InstancedMesh(oakTrunkGeo, mats.woodBark, oakSpots.length);
    const oA = new THREE.InstancedMesh(oakCrownA, mats.foliageShaded, oakSpots.length);
    const oB = new THREE.InstancedMesh(oakCrownB, mats.foliageShaded, oakSpots.length);
    const oC = new THREE.InstancedMesh(oakCrownC, mats.foliageShaded, oakSpots.length);
    oTrunk.castShadow = !isSoftwareGl;
    oA.castShadow = !isSoftwareGl;

    const oakPalette = [0x5ea350, 0x75b04b, 0xd99f3f, 0xcc723c, 0x82b857, 0xe5b850];
    oakSpots.forEach((tp, idx) => {
      _quat.setFromAxisAngle(upVec, rng.range(0, Math.PI * 2));
      _scale.set(tp.s, tp.s * rng.range(0.88, 1.12), tp.s);
      _mat4.compose(_v2.set(tp.x, tp.y, tp.z), _quat, _scale);
      oTrunk.setMatrixAt(idx, _mat4);
      oA.setMatrixAt(idx, _mat4);
      oB.setMatrixAt(idx, _mat4);
      oC.setMatrixAt(idx, _mat4);

      const baseHex =
        tp.zone === 'sunken_ruins'
          ? rng.pick([0xd99f3f, 0xcc723c, 0x94b54d, 0xe5b850])
          : rng.pick(oakPalette);
      _color
        .setHex(baseHex)
        .offsetHSL(rng.range(-0.02, 0.02), rng.range(-0.04, 0.04), rng.range(-0.05, 0.05));
      oA.setColorAt(idx, _color);
      _color.offsetHSL(0.01, 0.02, 0.04);
      oB.setColorAt(idx, _color);
      _color.offsetHSL(-0.01, 0.0, -0.04);
      oC.setColorAt(idx, _color);
    });
    oTrunk.computeBoundingSphere();
    oA.computeBoundingSphere();
    oB.computeBoundingSphere();
    oC.computeBoundingSphere();
    group.add(oTrunk, oA, oB, oC);
  }

  // Species C: Pale Creekside Silver Birch & Weeping Willow Trees
  if (birchSpots.length > 0) {
    const bTrunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 5.2, 8);
    bTrunkGeo.translate(0, 2.0, 0);
    const bCanopy1 = applyVerticalColorGradient(
      new THREE.SphereGeometry(1.75, 10, 8),
      0xfffce0,
      0x7da19c,
    );
    bCanopy1.scale(1.1, 1.35, 1.1);
    bCanopy1.translate(0, 5.15, 0);
    const bCanopy2 = applyVerticalColorGradient(
      new THREE.SphereGeometry(1.3, 10, 8),
      0xfffce0,
      0x7b9e99,
    );
    bCanopy2.scale(1.0, 1.45, 1.0);
    bCanopy2.translate(0.95, 4.2, -0.5);
    disposables.push(bTrunkGeo, bCanopy1, bCanopy2);

    const bTrunk = new THREE.InstancedMesh(bTrunkGeo, mats.birchBark, birchSpots.length);
    const bC1 = new THREE.InstancedMesh(bCanopy1, mats.foliageShaded, birchSpots.length);
    const bC2 = new THREE.InstancedMesh(bCanopy2, mats.foliageShaded, birchSpots.length);
    bTrunk.castShadow = !isSoftwareGl;
    bC1.castShadow = !isSoftwareGl;

    birchSpots.forEach((tp, idx) => {
      _quat.setFromAxisAngle(upVec, rng.range(0, Math.PI * 2));
      _scale.set(tp.s * 0.92, tp.s * rng.range(0.95, 1.18), tp.s * 0.92);
      _mat4.compose(_v2.set(tp.x, tp.y, tp.z), _quat, _scale);
      bTrunk.setMatrixAt(idx, _mat4);
      bC1.setMatrixAt(idx, _mat4);
      bC2.setMatrixAt(idx, _mat4);

      _color.setHex(rng.pick([0x82c976, 0x94d687, 0x70bd9f, 0xbed466]));
      bC1.setColorAt(idx, _color);
      _color.offsetHSL(0.01, 0.02, 0.05);
      bC2.setColorAt(idx, _color);
    });
    bTrunk.computeBoundingSphere();
    bC1.computeBoundingSphere();
    bC2.computeBoundingSphere();
    group.add(bTrunk, bC1, bC2);
  }

  // Species D: Giant Glowing Umbrella Toadstool Trees in Whispering Mushroom Grove
  if (giantMushSpots.length > 0) {
    const mStemGeo = createSculptedMushroomStemGeometry(3.42, 0.58, 0.33, 0.76, 16, -0.48);
    const mGillGeo = createMushroomGillUndersideGeometry(2.135, 0.28, 3.095, 0.44, 64, 5);
    const mCapGeo = applyVerticalColorGradient(
      new THREE.SphereGeometry(2.15, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      0xfff2dc,
      0x795572,
    );
    mCapGeo.scale(1.0, 0.65, 1.0);
    mCapGeo.translate(0, 3.25, 0);
    disposables.push(mStemGeo, mGillGeo, mCapGeo);

    const mStem = new THREE.InstancedMesh(mStemGeo, mats.mushroomStem, giantMushSpots.length);
    const mGills = new THREE.InstancedMesh(mGillGeo, mats.mushroomGills, giantMushSpots.length);
    const mCap = new THREE.InstancedMesh(mCapGeo, mats.mushroomCapShaded, giantMushSpots.length);
    mStem.castShadow = !isSoftwareGl;
    mStem.receiveShadow = true;
    mGills.receiveShadow = true;
    mCap.castShadow = !isSoftwareGl;

    const mushPalette = [0xd45878, 0x9b66c7, 0xde7758, 0x55b0a3];
    const gillTint = new THREE.Color();
    const warmIvory = new THREE.Color(0xfff6e5);
    giantMushSpots.forEach((tp, idx) => {
      _quat.setFromAxisAngle(upVec, rng.range(0, Math.PI * 2));
      _scale.set(tp.s * 0.9, tp.s * rng.range(0.85, 1.25), tp.s * 0.9);
      _mat4.compose(_v2.set(tp.x, tp.y, tp.z), _quat, _scale);
      mStem.setMatrixAt(idx, _mat4);
      mGills.setMatrixAt(idx, _mat4);
      mCap.setMatrixAt(idx, _mat4);
      const capHex = rng.pick(mushPalette);
      _color.setHex(capHex);
      mCap.setColorAt(idx, _color);
      gillTint.copy(warmIvory).lerp(_color, 0.18);
      mGills.setColorAt(idx, gillTint);
    });
    mStem.computeBoundingSphere();
    mGills.computeBoundingSphere();
    mCap.computeBoundingSphere();
    group.add(mStem, mGills, mCap);
  }

  // Woodland Shrubs & Low-Poly Mossy Slate Boulders
  const bushSpots: { x: number; y: number; z: number; s: number }[] = [];
  const boulderSpots: { x: number; y: number; z: number; s: number }[] = [];
  for (let i = 0; i < 160 && bushSpots.length + boulderSpots.length < 115; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(16, PLAYABLE_RADIUS - 7);
    const hx = Math.cos(a) * r;
    const hz = Math.sin(a) * r;
    if (!isSpotClear(hx, hz, 0.9, 3.8)) continue;
    const hy = groundHeightAt(hx, hz, seedNum);
    if (
      hy < WATER_LEVEL + 0.3 ||
      frostglenSnowWeightAt(hx, hz) > 0.14 ||
      sunspireSandWeightAt(hx, hz) > 0.14 ||
      banditHideoutDirtWeightAt(hx, hz) > 0.14
    )
      continue;
    const spot = { x: hx, y: hy, z: hz, s: rng.range(0.92, 1.58) };
    if (i % 3 === 0) boulderSpots.push(spot);
    else bushSpots.push(spot);
  }

  if (bushSpots.length > 0) {
    const hMainGeo = applyVerticalColorGradient(
      new THREE.IcosahedronGeometry(0.92, 1),
      0xf6f8d4,
      0x648682,
    );
    hMainGeo.scale(1.16, 0.84, 1.06);
    hMainGeo.translate(0, 0.52, 0);
    const hSideAGeo = applyVerticalColorGradient(
      new THREE.IcosahedronGeometry(0.72, 1),
      0xf6f8d4,
      0x678884,
    );
    hSideAGeo.scale(1.05, 0.82, 1.0);
    hSideAGeo.translate(0.72, 0.4, 0.3);
    const hSideBGeo = applyVerticalColorGradient(
      new THREE.IcosahedronGeometry(0.65, 1),
      0xf2f4ce,
      0x607f7d,
    );
    hSideBGeo.scale(1.0, 0.9, 1.08);
    hSideBGeo.translate(-0.66, 0.44, -0.26);
    disposables.push(hMainGeo, hSideAGeo, hSideBGeo);

    const hMainInst = new THREE.InstancedMesh(hMainGeo, mats.foliageShaded, bushSpots.length);
    const hSideAInst = new THREE.InstancedMesh(hSideAGeo, mats.foliageShaded, bushSpots.length);
    const hSideBInst = new THREE.InstancedMesh(hSideBGeo, mats.foliageShaded, bushSpots.length);
    hMainInst.receiveShadow = true;
    hMainInst.castShadow = !isSoftwareGl;
    hSideAInst.receiveShadow = true;
    hSideBInst.receiveShadow = true;

    bushSpots.forEach((hs, idx) => {
      _quat.setFromAxisAngle(upVec, rng.range(0, Math.PI * 2));
      _scale.set(hs.s, hs.s * rng.range(0.85, 1.15), hs.s);
      _mat4.compose(_v2.set(hs.x, hs.y - 0.14, hs.z), _quat, _scale);
      hMainInst.setMatrixAt(idx, _mat4);
      hSideAInst.setMatrixAt(idx, _mat4);
      hSideBInst.setMatrixAt(idx, _mat4);

      _color.setHex(rng.pick([0x468d54, 0x569d5a, 0x3e7e5e, 0x66a354]));
      hMainInst.setColorAt(idx, _color);
      _color.offsetHSL(0.015, 0.03, 0.05);
      hSideAInst.setColorAt(idx, _color);
      _color.offsetHSL(-0.015, 0.0, -0.05);
      hSideBInst.setColorAt(idx, _color);
    });
    hMainInst.computeBoundingSphere();
    hSideAInst.computeBoundingSphere();
    hSideBInst.computeBoundingSphere();
    group.add(hMainInst, hSideAInst, hSideBInst);
  }

  if (boulderSpots.length > 0) {
    const bMainGeo = new THREE.DodecahedronGeometry(0.92, 0);
    bMainGeo.scale(1.18, 0.78, 1.04);
    bMainGeo.translate(0, 0.44, 0);
    const bSideGeo = new THREE.DodecahedronGeometry(0.62, 0);
    bSideGeo.scale(1.06, 0.74, 0.96);
    bSideGeo.translate(0.76, 0.3, 0.28);
    disposables.push(bMainGeo, bSideGeo);

    const bMainInst = new THREE.InstancedMesh(
      bMainGeo,
      mats.mossyBoulderInstanced,
      boulderSpots.length,
    );
    const bSideInst = new THREE.InstancedMesh(
      bSideGeo,
      mats.mossyBoulderInstanced,
      boulderSpots.length,
    );
    bMainInst.receiveShadow = true;
    bMainInst.castShadow = !isSoftwareGl;
    bSideInst.receiveShadow = true;

    const fieldBoulderPalette = [0xb2a89a, 0x9c9488, 0x8d867c, 0xbaa996, 0x948c80];
    boulderSpots.forEach((bs, idx) => {
      _quat.setFromAxisAngle(upVec, rng.range(0, Math.PI * 2));
      _scale.set(bs.s, bs.s * rng.range(0.82, 1.12), bs.s);
      _mat4.compose(_v2.set(bs.x, bs.y - 0.12, bs.z), _quat, _scale);
      bMainInst.setMatrixAt(idx, _mat4);
      bSideInst.setMatrixAt(idx, _mat4);
      _color.setHex(rng.pick(fieldBoulderPalette));
      bMainInst.setColorAt(idx, _color);
      _color.offsetHSL(0, -0.02, -0.04);
      bSideInst.setColorAt(idx, _color);
    });
    bMainInst.computeBoundingSphere();
    bSideInst.computeBoundingSphere();
    group.add(bMainInst, bSideInst);
  }

  // Single Shared Instanced Blob Contact Shadows grounding all trees, mushrooms, shrubs & boulders (1 draw call!)
  const propShadowEntries: { x: number; y: number; z: number; r: number }[] = [];
  pineSpots.forEach((tp) => propShadowEntries.push({ x: tp.x, y: tp.y, z: tp.z, r: 1.85 * tp.s }));
  oakSpots.forEach((tp) => propShadowEntries.push({ x: tp.x, y: tp.y, z: tp.z, r: 2.35 * tp.s }));
  birchSpots.forEach((tp) => propShadowEntries.push({ x: tp.x, y: tp.y, z: tp.z, r: 1.7 * tp.s }));
  giantMushSpots.forEach((tp) =>
    propShadowEntries.push({ x: tp.x, y: tp.y, z: tp.z, r: 1.75 * tp.s }),
  );
  bushSpots.forEach((hs) => propShadowEntries.push({ x: hs.x, y: hs.y, z: hs.z, r: 1.42 * hs.s }));
  boulderSpots.forEach((bs) =>
    propShadowEntries.push({ x: bs.x, y: bs.y, z: bs.z, r: 1.38 * bs.s }),
  );
  if (propShadowEntries.length > 0) {
    const shadowPlaneGeo = new THREE.PlaneGeometry(2, 2);
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    disposables.push(shadowPlaneGeo);
    const treeShadowInst = new THREE.InstancedMesh(
      shadowPlaneGeo,
      mats.contactShadow,
      propShadowEntries.length,
    );
    propShadowEntries.forEach((se, idx) => {
      const n = terrainNormalAt(se.x, se.z, seedNum);
      _v3.set(n.x, n.y, n.z).normalize();
      tiltQuat.setFromUnitVectors(upVec, _v3);
      _scale.set(se.r, 1, se.r);
      _mat4.compose(_v2.set(se.x, se.y + 0.04, se.z), tiltQuat, _scale);
      treeShadowInst.setMatrixAt(idx, _mat4);
    });
    treeShadowInst.computeBoundingSphere();
    group.add(treeShadowInst);
  }

  // Multi-Part Wildflowers & Botanical Fern Tufts
  const flowerCount = 420;
  const stemGeo = new THREE.CylinderGeometry(0.025, 0.035, 0.44, 5);
  stemGeo.translate(0, 0.18, 0);
  const blossomGeo = new THREE.DodecahedronGeometry(0.19, 0);
  blossomGeo.scale(1.15, 0.62, 1.15);
  blossomGeo.translate(0, 0.42, 0);
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f8245, roughness: 0.82 });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  disposables.push(stemGeo, blossomGeo, stemMat, flowerMat);

  const stemInst = new THREE.InstancedMesh(stemGeo, stemMat, flowerCount);
  const flowerInst = new THREE.InstancedMesh(blossomGeo, flowerMat, flowerCount);
  const flowerPalette = [0xffde59, 0xff8fab, 0x8ce2ff, 0xfff3c4, 0xd4a5ff, 0xff9f43, 0xff6b8b];
  for (let i = 0; i < flowerCount; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(11.0, PLAYABLE_RADIUS - 5);
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r;
    const fy = groundHeightAt(fx, fz, seedNum);
    if (
      fy < WATER_LEVEL + 0.25 ||
      distanceToTrail(fx, fz) < 2.1 ||
      frostglenSnowWeightAt(fx, fz) > 0.14 ||
      sunspireSandWeightAt(fx, fz) > 0.14 ||
      banditHideoutDirtWeightAt(fx, fz) > 0.12
    ) {
      _mat4.makeScale(0, 0, 0);
    } else {
      const s = rng.range(0.75, 1.48);
      _quat.setFromAxisAngle(upVec, rng.range(0, Math.PI * 2));
      _scale.set(s, s, s);
      _mat4.compose(_v2.set(fx, fy - 0.04, fz), _quat, _scale);
    }
    stemInst.setMatrixAt(i, _mat4);
    flowerInst.setMatrixAt(i, _mat4);
    flowerInst.setColorAt(i, _color.setHex(rng.pick(flowerPalette)));
  }
  stemInst.computeBoundingSphere();
  flowerInst.computeBoundingSphere();
  group.add(stemInst, flowerInst);

  // Splayed grass tufts
  const grassCount = 340;
  const bladeVerts: number[] = [];
  const bladeNormals: number[] = [];
  const bladeCount = 5;
  for (let b = 0; b < bladeCount; b++) {
    const ba = (b / bladeCount) * Math.PI * 2 + 0.2;
    const cosB = Math.cos(ba);
    const sinB = Math.sin(ba);
    const px = -sinB * 0.09;
    const pz = cosB * 0.09;
    const tipX = cosB * 0.42;
    const tipZ = sinB * 0.42;
    const tipY = 0.56 + (b % 2) * 0.14;
    bladeVerts.push(px, 0, pz, -px, 0, -pz, tipX, tipY, tipZ);
    bladeNormals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    bladeVerts.push(-px, 0, -pz, px, 0, pz, tipX, tipY, tipZ);
    bladeNormals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  const grassGeo = new THREE.BufferGeometry();
  grassGeo.setAttribute('position', new THREE.Float32BufferAttribute(bladeVerts, 3));
  grassGeo.setAttribute('normal', new THREE.Float32BufferAttribute(bladeNormals, 3));
  disposables.push(grassGeo);
  const grassInst = new THREE.InstancedMesh(grassGeo, mats.foliageInstanced, grassCount);
  for (let i = 0; i < grassCount; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(11.5, PLAYABLE_RADIUS - 5);
    const gx = Math.cos(a) * r;
    const gz = Math.sin(a) * r;
    const gy = groundHeightAt(gx, gz, seedNum);
    if (
      gy < WATER_LEVEL + 0.18 ||
      distanceToTrail(gx, gz) < 2.2 ||
      frostglenSnowWeightAt(gx, gz) > 0.14 ||
      sunspireSandWeightAt(gx, gz) > 0.14 ||
      banditHideoutDirtWeightAt(gx, gz) > 0.12
    ) {
      _mat4.makeScale(0, 0, 0);
    } else {
      const s = rng.range(0.75, 1.38);
      _quat.setFromAxisAngle(upVec, rng.range(0, Math.PI * 2));
      _scale.set(s, s, s);
      _mat4.compose(_v2.set(gx, gy - 0.03, gz), _quat, _scale);
    }
    grassInst.setMatrixAt(i, _mat4);
    grassInst.setColorAt(i, _color.setHex(rng.pick([0x4c9452, 0x5ea856, 0x3f8258, 0x70ad58])));
  }
  grassInst.computeBoundingSphere();
  group.add(grassInst);

  // Horizon perimeter boulders
  const rockCount = 72;
  const rockGeo = new THREE.DodecahedronGeometry(3.4, 0);
  disposables.push(rockGeo);
  const rockInst = new THREE.InstancedMesh(rockGeo, mats.mossyBoulderInstanced, rockCount);
  rockInst.receiveShadow = true;
  const boulderPalette = [0xb0a698, 0x9b9387, 0x8b847a, 0xb8ab97, 0x928b80];
  for (let i = 0; i < rockCount; i++) {
    const a = (i / rockCount) * Math.PI * 2 + rng.range(-0.04, 0.04);
    const r = PLAYABLE_RADIUS + rng.range(2.5, 16.5);
    const rx = Math.cos(a) * r;
    const rz = Math.sin(a) * r;
    const ry = groundHeightAt(rx, rz, seedNum);
    _euler.set(rng.range(0, 2), rng.range(0, 6), rng.range(0, 2));
    _quat.setFromEuler(_euler);
    _scale.set(rng.range(0.9, 1.8), rng.range(0.7, 1.5), rng.range(0.9, 1.7));
    // Sink horizon boulders firmly into the steep perimeter cliff slopes so downhill edges never hover
    _mat4.compose(_v2.set(rx, ry - 1.55, rz), _quat, _scale);
    rockInst.setMatrixAt(i, _mat4);
    rockInst.setColorAt(i, _color.setHex(rng.pick(boulderPalette)));
  }
  rockInst.computeBoundingSphere();
  group.add(rockInst);

  return { group, colliders, disposables };
}
