import * as THREE from 'three';
import { SeededRNG } from '../rng';
import {
  CAVERN_PLAYABLE_RADIUS,
  CAVERN_POOL_CENTER,
  CAVERN_POOL_RADIUS,
  CAVERN_RADIUS,
  CAVERN_RETURN_PORTAL_COORDS,
  CAVERN_STATIC_COLLIDERS,
  CAVERN_WATER_Y,
  cavernFloorHeightAt,
  computeCavernBouncyMushrooms,
} from '../cavernLayout';
import type { BouncyMushroomDef } from '../valleyFeatures';
import type { WorldMaterials } from '../../engine/textures';
import {
  buildBouncyMushroomsField,
  type BouncyMushroomRuntime,
} from '../../engine/valleyLandmarks';
import {
  buildCrystalPortalArch,
  type CrystalPortalRig,
} from '../builders/portalArchBuilder';
import type { BiomeCollider } from './crystalCreekBiome';

export type { CrystalPortalRig };

export interface PrismGrottoRig {
  root: THREE.Group;
  returnPortal: CrystalPortalRig;
  poolRippleRing: THREE.Mesh;
  sporePoints: THREE.Points;
  sporeBaseOffsets: Float32Array;
  sporeSpeeds: Float32Array;
  floatingPrismCrystals: THREE.Object3D[];
}

export interface PrismGrottoBiomeResult {
  group: THREE.Group;
  rig: PrismGrottoRig;
  bouncyMushrooms: BouncyMushroomRuntime[];
  bouncyMushroomDefs: BouncyMushroomDef[];
  colliders: BiomeCollider[];
  dynamicRoots: THREE.Object3D[];
}

/**
 * Builds the complete Underground Crystal Cavern ("Prism Grotto") sub-level:
 * - Enclosed amethyst-indigo vaulted dome & sculpted subterranean slate floor
 * - Central luminous Crystal Pool with 48-seg smooth mineral shore collar & stepping stones
 * - Instanced ceiling stalactites & 64 glowing amethyst/cyan/rose-quartz crystal spires
 * - 3 glowing bioluminescent bouncy cave-shrooms ascending to the Crystal Bat's summit
 * - Glowing Return Waterfall Portal & drifting bioluminescent cavern spores
 * Designed to stay under ~180 draw calls with ZERO extra PointLights for silky iPad 60fps!
 */
export function buildPrismGrottoBiome(
  seedNum: number,
  mats: WorldMaterials,
  isSoftwareGl: boolean,
): PrismGrottoBiomeResult {
  const group = new THREE.Group();
  group.name = 'Biome_PrismGrotto';
  const rng = new SeededRNG(seedNum + 8842);
  const dynamicRoots: THREE.Object3D[] = [];

  // -------------------------------------------------------------------------
  // 1. Enclosed Subterranean Amethyst Cavern Vault Dome (zero outside sky bleed!)
  // -------------------------------------------------------------------------
  const domeGeo = new THREE.SphereGeometry(CAVERN_RADIUS + 4, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const domePos = domeGeo.attributes.position as THREE.BufferAttribute;
  const domeCols = new Float32Array(domePos.count * 3);
  const cDomeTop = new THREE.Color('#130d2a');
  const cDomeMid = new THREE.Color('#211746');
  const cDomeLow = new THREE.Color('#1a1834');
  const cTmp = new THREE.Color();

  for (let i = 0; i < domePos.count; i++) {
    const vx = domePos.getX(i);
    const vy = domePos.getY(i);
    const vz = domePos.getZ(i);
    const crag =
      Math.sin(vx * 0.19 + vz * 0.14) * 1.15 + Math.cos(vy * 0.25 - vx * 0.12) * 0.85;
    domePos.setXYZ(i, vx * (1 + crag * 0.025), vy * 0.62 + crag * 0.55, vz * (1 + crag * 0.025));
    const hNorm = Math.max(0, Math.min(1, vy / (CAVERN_RADIUS * 0.8)));
    if (hNorm < 0.45) {
      cTmp.copy(cDomeLow).lerp(cDomeMid, hNorm / 0.45);
    } else {
      cTmp.copy(cDomeMid).lerp(cDomeTop, (hNorm - 0.45) / 0.55);
    }
    domeCols[i * 3] = cTmp.r;
    domeCols[i * 3 + 1] = cTmp.g;
    domeCols[i * 3 + 2] = cTmp.b;
  }
  domeGeo.setAttribute('color', new THREE.BufferAttribute(domeCols, 3));
  domeGeo.computeVertexNormals();

  const domeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.08,
    side: THREE.BackSide,
  });
  const domeMesh = new THREE.Mesh(domeGeo, domeMat);
  domeMesh.name = 'PrismGrotto_VaultDome';
  domeMesh.position.y = -2.0;
  group.add(domeMesh);

  // -------------------------------------------------------------------------
  // 2. Sculpted Subterranean Slate & Bioluminescent Moss Cavern Floor
  // -------------------------------------------------------------------------
  const segs = mats.lightweightPbr || isSoftwareGl ? 56 : 76;
  const floorGeo = new THREE.PlaneGeometry(CAVERN_RADIUS * 2, CAVERN_RADIUS * 2, segs, segs);
  floorGeo.rotateX(-Math.PI / 2);
  const fPos = floorGeo.attributes.position as THREE.BufferAttribute;
  const fCols = new Float32Array(fPos.count * 3);
  const cSlate = new THREE.Color('#272343');
  const cPoolBed = new THREE.Color('#144d63');
  const cVioletMoss = new THREE.Color('#3e2d6e');
  const cNorthVault = new THREE.Color('#472c6b');

  for (let i = 0; i < fPos.count; i++) {
    const vx = fPos.getX(i);
    const vz = fPos.getZ(i);
    const vy = cavernFloorHeightAt(vx, vz);
    fPos.setY(i, vy);

    const poolD = Math.hypot(vx - CAVERN_POOL_CENTER.x, vz - CAVERN_POOL_CENTER.z);
    const northD = Math.hypot(vx, vz + 23.5);
    const nwD = Math.hypot(vx + 17.5, vz + 10.5);

    cTmp.copy(cSlate);
    if (poolD < 11.5) {
      cTmp.lerp(cPoolBed, Math.max(0, 1 - poolD / 11.5) * 0.85);
    }
    if (nwD < 12) {
      cTmp.lerp(cVioletMoss, Math.max(0, 1 - nwD / 12) * 0.65);
    }
    if (northD < 13) {
      cTmp.lerp(cNorthVault, Math.max(0, 1 - northD / 13) * 0.72);
    }
    fCols[i * 3] = cTmp.r;
    fCols[i * 3 + 1] = cTmp.g;
    fCols[i * 3 + 2] = cTmp.b;
  }
  floorGeo.setAttribute('color', new THREE.BufferAttribute(fCols, 3));
  floorGeo.computeVertexNormals();

  const floorMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.1,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.name = 'PrismGrotto_Floor';
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // -------------------------------------------------------------------------
  // 3. Central Bioluminescent Crystal Spring Pool + Smooth 48-Seg Mineral Shore Collar
  // -------------------------------------------------------------------------
  const poolGroup = new THREE.Group();
  poolGroup.name = 'PrismGrotto_CrystalPool';
  poolGroup.position.set(CAVERN_POOL_CENTER.x, 0, CAVERN_POOL_CENTER.z);

  const cavernWaterMat = new THREE.MeshStandardMaterial({
    color: '#22d3ee',
    emissive: '#0e7490',
    emissiveIntensity: 0.55,
    roughness: 0.12,
    metalness: 0.18,
    transparent: true,
    opacity: 0.82,
  });
  const poolWater = new THREE.Mesh(new THREE.CircleGeometry(CAVERN_POOL_RADIUS + 0.08, 48), cavernWaterMat);
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.y = CAVERN_WATER_Y;
  poolWater.receiveShadow = true;
  poolGroup.add(poolWater);

  // Outer -> inner profile so LatheGeometry normals face upward (+Y) with zero clipping or floating!
  const shoreMat = new THREE.MeshStandardMaterial({
    color: '#342d59',
    emissive: '#1e1b4b',
    emissiveIntensity: 0.22,
    roughness: 0.82,
    metalness: 0.14,
  });
  const shoreProfile: THREE.Vector2[] = [
    new THREE.Vector2(CAVERN_POOL_RADIUS + 1.85, -0.68),
    new THREE.Vector2(CAVERN_POOL_RADIUS + 1.15, -0.44),
    new THREE.Vector2(CAVERN_POOL_RADIUS + 0.45, CAVERN_WATER_Y + 0.1),
    new THREE.Vector2(CAVERN_POOL_RADIUS + 0.05, CAVERN_WATER_Y + 0.04),
    new THREE.Vector2(CAVERN_POOL_RADIUS - 0.45, CAVERN_WATER_Y - 0.18),
    new THREE.Vector2(CAVERN_POOL_RADIUS - 1.0, -0.66),
  ];
  const shoreCollar = new THREE.Mesh(new THREE.LatheGeometry(shoreProfile, 48), shoreMat);
  shoreCollar.receiveShadow = true;
  poolGroup.add(shoreCollar);

  const poolRippleRing = new THREE.Mesh(
    new THREE.RingGeometry(CAVERN_POOL_RADIUS * 0.48, CAVERN_POOL_RADIUS * 0.6, 36),
    new THREE.MeshBasicMaterial({
      color: '#a5f3fc',
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  poolRippleRing.rotation.x = -Math.PI / 2;
  poolRippleRing.position.y = CAVERN_WATER_Y + 0.025;
  poolGroup.add(poolRippleRing);
  dynamicRoots.push(poolRippleRing);

  // 3 Luminous flat crystal stepping stones crossing the underground spring
  const stepMat = new THREE.MeshStandardMaterial({
    color: '#6366f1',
    emissive: '#4f46e5',
    emissiveIntensity: 0.45,
    roughness: 0.32,
    metalness: 0.25,
  });
  [
    [0, 5.2, 1.15],
    [-1.4, 1.4, 1.25],
    [1.2, -2.5, 1.15],
  ].forEach(([sx, sz, sr]) => {
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(sr, sr * 1.12, 0.55, 8), stepMat);
    stone.position.set(sx, CAVERN_WATER_Y - 0.18, sz);
    stone.receiveShadow = true;
    poolGroup.add(stone);
  });
  group.add(poolGroup);

  // -------------------------------------------------------------------------
  // 4. Instanced Ceiling Stalactites & 64 Glowing Crystal Clusters (Ultra-Fast!)
  // -------------------------------------------------------------------------
  const stalactiteGeo = new THREE.ConeGeometry(0.95, 5.5, 7);
  stalactiteGeo.rotateX(Math.PI);
  const stalactiteMat = new THREE.MeshStandardMaterial({
    color: '#251e42',
    roughness: 0.88,
    metalness: 0.1,
    flatShading: true,
  });
  const stalactiteCount = 40;
  const stalactites = new THREE.InstancedMesh(stalactiteGeo, stalactiteMat, stalactiteCount);
  stalactites.name = 'PrismGrotto_Stalactites';
  {
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    for (let i = 0; i < stalactiteCount; i++) {
      const a = (i / stalactiteCount) * Math.PI * 2 + rng.range(-0.12, 0.12);
      const rad = rng.range(7, CAVERN_RADIUS - 3);
      const domeH = Math.sqrt(Math.max(4, (CAVERN_RADIUS + 2) ** 2 - rad * rad)) * 0.58;
      e.set(rng.range(-0.08, 0.08), rng.range(0, Math.PI * 2), rng.range(-0.08, 0.08));
      q.setFromEuler(e);
      const sx = rng.range(0.55, 1.55);
      const sy = rng.range(0.65, 1.65);
      m4.compose(pos.set(Math.cos(a) * rad, domeH - 1.2, Math.sin(a) * rad), q, scl.set(sx, sy, sx));
      stalactites.setMatrixAt(i, m4);
    }
    stalactites.computeBoundingSphere();
  }
  group.add(stalactites);

  // 64 Glowing faceted crystal spires (amethyst, aqua, rose-quartz) in 1 InstancedMesh!
  const spireGeo = new THREE.OctahedronGeometry(0.62, 0);
  spireGeo.scale(0.68, 2.35, 0.68);
  const spireMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#7c3aed',
    emissiveIntensity: 0.52,
    roughness: 0.18,
    metalness: 0.28,
    flatShading: true,
  });
  const spireCount = 64;
  const crystalSpires = new THREE.InstancedMesh(spireGeo, spireMat, spireCount);
  crystalSpires.name = 'PrismGrotto_CrystalSpires';
  {
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    const col = new THREE.Color();
    const palette = [0xc084fc, 0x38bdf8, 0xf0abfc, 0x34d399, 0x818cf8];

    for (let i = 0; i < spireCount; i++) {
      let cx = 0;
      let cz = 0;
      if (i < 34) {
        // Perimeter crystal wall clusters
        const a = (i / 34) * Math.PI * 2 + rng.range(-0.08, 0.08);
        const rad = rng.range(CAVERN_PLAYABLE_RADIUS - 1.8, CAVERN_PLAYABLE_RADIUS + 2.2);
        cx = Math.cos(a) * rad;
        cz = Math.sin(a) * rad;
      } else if (i < 50) {
        // Northern Secret Vault crystal crown ring framing Amethyst Pangolin
        const a = ((i - 34) / 16) * Math.PI * 2;
        cx = Math.cos(a) * rng.range(5.2, 8.2);
        cz = -23.8 + Math.sin(a) * rng.range(4.2, 6.8);
      } else {
        // Flanking crystal clusters around the NE Glow Gecko & NW Mushroom alcoves
        const anchor = i % 2 === 0 ? { x: 20.5, z: -7.5 } : { x: -17.5, z: -10.5 };
        const a = rng.range(0, Math.PI * 2);
        const rad = rng.range(3.6, 6.8);
        cx = anchor.x + Math.cos(a) * rad;
        cz = anchor.z + Math.sin(a) * rad;
      }
      const cy = cavernFloorHeightAt(cx, cz);
      const s = rng.range(0.65, 1.75);
      e.set(rng.range(-0.34, 0.34), rng.range(0, Math.PI * 2), rng.range(-0.34, 0.34));
      q.setFromEuler(e);
      m4.compose(pos.set(cx, cy + s * 0.75, cz), q, scl.set(s, s * rng.range(0.85, 1.45), s));
      crystalSpires.setMatrixAt(i, m4);
      col.setHex(palette[i % palette.length]);
      crystalSpires.setColorAt(i, col);
    }
    crystalSpires.computeBoundingSphere();
    if (crystalSpires.instanceColor) crystalSpires.instanceColor.needsUpdate = true;
  }
  group.add(crystalSpires);

  // Flanking solid crystal stalagmite pillars & NE geode screen boulders
  const pillarGeo = new THREE.CylinderGeometry(0.65, 1.35, 9.5, 7);
  const geodeScreenGeo = new THREE.DodecahedronGeometry(1.45, 0);
  const colliders: BiomeCollider[] = [];
  CAVERN_STATIC_COLLIDERS.forEach((c, idx) => {
    const cy = cavernFloorHeightAt(c.x, c.z);
    const isGeodeScreen = idx >= 6;
    const mesh = new THREE.Mesh(isGeodeScreen ? geodeScreenGeo : pillarGeo, stalactiteMat);
    if (isGeodeScreen) {
      mesh.scale.set(1.15, 1.35, 1.05);
      mesh.position.set(c.x, cy + 1.1, c.z);
      mesh.rotation.set(0.2, idx * 1.1, 0.15);
    } else {
      mesh.position.set(c.x, cy + 4.2, c.z);
    }
    mesh.castShadow = !mats.lightweightPbr;
    mesh.receiveShadow = true;
    group.add(mesh);
    colliders.push({ x: c.x, z: c.z, r: c.r });
  });

  // -------------------------------------------------------------------------
  // 5. 3 Bioluminescent Glowing Bouncy Cave-Shrooms ascending to Crystal Bat's Summit
  // -------------------------------------------------------------------------
  const bouncyMushroomDefs = computeCavernBouncyMushrooms();
  const shroomsBuilt = buildBouncyMushroomsField(bouncyMushroomDefs, mats, isSoftwareGl);
  shroomsBuilt.root.name = 'PrismGrotto_BouncyCaveShrooms';
  group.add(shroomsBuilt.root);
  const bouncyMushrooms = shroomsBuilt.runtimes;
  for (const rt of bouncyMushrooms) {
    dynamicRoots.push(rt.group);
    colliders.push({
      x: rt.def.x,
      z: rt.def.z,
      r: Math.max(0.75, rt.def.capRadius * 0.3),
    });
  }

  // -------------------------------------------------------------------------
  // 6. Floating Orbiting Vault Prism Crystals over the Northern Legendary Altar
  // -------------------------------------------------------------------------
  const floatingPrismCrystals: THREE.Object3D[] = [];
  const vaultGemMat = new THREE.MeshStandardMaterial({
    color: '#f0abfc',
    emissive: '#d946ef',
    emissiveIntensity: 0.9,
    roughness: 0.14,
    metalness: 0.35,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), vaultGemMat);
    gem.scale.set(0.75, 1.45, 0.75);
    gem.position.set(Math.cos(a) * 3.8, 3.8, -24.0 + Math.sin(a) * 3.4);
    group.add(gem);
    floatingPrismCrystals.push(gem);
    dynamicRoots.push(gem);
  }

  // -------------------------------------------------------------------------
  // 7. Southern Return Waterfall Portal Arch (leads back to Rainbow Waterfall Cove!)
  // -------------------------------------------------------------------------
  const returnPortal = buildCrystalPortalArch('PrismGrotto_ReturnPortal', 0x38bdf8, 0xc084fc);
  returnPortal.root.position.set(
    CAVERN_RETURN_PORTAL_COORDS.x,
    cavernFloorHeightAt(CAVERN_RETURN_PORTAL_COORDS.x, CAVERN_RETURN_PORTAL_COORDS.z),
    CAVERN_RETURN_PORTAL_COORDS.z,
  );
  returnPortal.root.rotation.y = Math.PI; // Faces North (-Z) into the cavern!
  group.add(returnPortal.root);
  dynamicRoots.push(returnPortal.outerHalo);

  // -------------------------------------------------------------------------
  // 8. Drifting Bioluminescent Cavern Spores (zero-allocation Float32Array update!)
  // -------------------------------------------------------------------------
  const sporeCount = mats.lightweightPbr || isSoftwareGl ? 48 : 88;
  const sporePositions = new Float32Array(sporeCount * 3);
  const sporeBaseOffsets = new Float32Array(sporeCount * 3);
  const sporeSpeeds = new Float32Array(sporeCount);
  const sporeColors = new Float32Array(sporeCount * 3);
  const sporePalette = [0xc084fc, 0x67e8f9, 0x34d399, 0xf0abfc];
  for (let i = 0; i < sporeCount; i++) {
    const a = rng.range(0, Math.PI * 2);
    const rad = Math.sqrt(rng.next()) * (CAVERN_PLAYABLE_RADIUS - 2);
    const sx = Math.cos(a) * rad;
    const sy = rng.range(0.8, 10.5);
    const sz = Math.sin(a) * rad;
    sporeBaseOffsets[i * 3] = sx;
    sporeBaseOffsets[i * 3 + 1] = sy;
    sporeBaseOffsets[i * 3 + 2] = sz;
    sporePositions[i * 3] = sx;
    sporePositions[i * 3 + 1] = sy;
    sporePositions[i * 3 + 2] = sz;
    sporeSpeeds[i] = rng.range(0.55, 1.35);
    cTmp.setHex(sporePalette[i % sporePalette.length]);
    sporeColors[i * 3] = cTmp.r;
    sporeColors[i * 3 + 1] = cTmp.g;
    sporeColors[i * 3 + 2] = cTmp.b;
  }
  const sporeGeo = new THREE.BufferGeometry();
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePositions, 3));
  sporeGeo.setAttribute('color', new THREE.BufferAttribute(sporeColors, 3));
  const sporeMat = new THREE.PointsMaterial({
    size: 0.32,
    map: mats.particleSprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sporePoints = new THREE.Points(sporeGeo, sporeMat);
  sporePoints.name = 'PrismGrotto_BioluminescentSpores';
  group.add(sporePoints);
  dynamicRoots.push(sporePoints);

  return {
    group,
    rig: {
      root: group,
      returnPortal,
      poolRippleRing,
      sporePoints,
      sporeBaseOffsets,
      sporeSpeeds,
      floatingPrismCrystals,
    },
    bouncyMushrooms,
    bouncyMushroomDefs,
    colliders,
    dynamicRoots,
  };
}

/**
 * Zero-allocation per-frame animation for Prism Grotto (only runs while player is inside the cavern!).
 */
export function animatePrismGrottoRig(rig: PrismGrottoRig, timeSec: number): void {
  rig.returnPortal.animate(timeSec);

  const ripplePulse = 0.88 + Math.sin(timeSec * 1.7) * 0.14;
  rig.poolRippleRing.scale.setScalar(ripplePulse);
  (rig.poolRippleRing.material as THREE.MeshBasicMaterial).opacity =
    0.26 + Math.sin(timeSec * 1.7) * 0.1;

  for (let i = 0; i < rig.floatingPrismCrystals.length; i++) {
    const gem = rig.floatingPrismCrystals[i];
    const phase = timeSec * 1.45 + i * (Math.PI * 0.5);
    gem.position.y = 3.8 + Math.sin(phase) * 0.42;
    gem.rotation.y = timeSec * 1.1 + i;
  }

  const posAttr = rig.sporePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const base = rig.sporeBaseOffsets;
  const spd = rig.sporeSpeeds;
  for (let i = 0; i < spd.length; i++) {
    const i3 = i * 3;
    const s = spd[i];
    arr[i3] = base[i3] + Math.sin(timeSec * 0.55 * s + i) * 1.25;
    arr[i3 + 1] = base[i3 + 1] + Math.sin(timeSec * 0.72 * s + i * 0.7) * 0.65;
    arr[i3 + 2] = base[i3 + 2] + Math.cos(timeSec * 0.48 * s + i * 1.3) * 1.25;
  }
  posAttr.needsUpdate = true;
}
