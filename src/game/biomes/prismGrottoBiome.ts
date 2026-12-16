import * as THREE from 'three';
import { SeededRNG } from '../rng';
import {
  CAVERN_CHAMBER_ARCHWAYS,
  CAVERN_DRIP_EMITTERS,
  CAVERN_LANTERN_POSTS,
  CAVERN_PLAYABLE_RADIUS,
  CAVERN_POOL_CENTER,
  CAVERN_POOL_RADIUS,
  CAVERN_RADIUS,
  CAVERN_RETURN_PORTAL_COORDS,
  CAVERN_SKYLIGHT_COORDS,
  CAVERN_SPAWN_POINT,
  CAVERN_STATIC_COLLIDERS,
  CAVERN_VAULT_STAIRS,
  CAVERN_WATER_Y,
  cavernFloorHeightAt,
  computeCavernBouncyMushrooms,
  getCavernCeilingHeightAt,
  getCavernSecretQQSpecs,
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

interface CavernDripRuntime {
  x: number;
  z: number;
  tipY: number;
  phase: number;
  period: number;
}

interface CavernLanternAnchor {
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  baseHex: number;
}

export interface PrismGrottoRig {
  root: THREE.Group;
  returnPortal: CrystalPortalRig;
  poolWaterMat: THREE.ShaderMaterial;
  poolRippleRing: THREE.Mesh;
  skylightShaftMat: THREE.ShaderMaterial;
  entryWaterfallMat: THREE.ShaderMaterial;
  waterDripsInst: THREE.InstancedMesh;
  dripRipplesInst: THREE.InstancedMesh;
  dripEmitters: CavernDripRuntime[];
  lanternCagesInst: THREE.InstancedMesh;
  lanternCoresInst: THREE.InstancedMesh;
  lanternHaloPoints: THREE.Points;
  lanternAnchors: CavernLanternAnchor[];
  veinMaterials: THREE.MeshStandardMaterial[];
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

// Reusable module-level scratch math objects for zero-allocation per-frame cavern animations
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scl = new THREE.Vector3();
const _col = new THREE.Color();

function scaleGeometryUvs(geo: THREE.BufferGeometry, repX: number, repY: number): void {
  const uv = geo.attributes.uv as THREE.BufferAttribute | undefined;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * repX, uv.getY(i) * repY);
  }
  uv.needsUpdate = true;
}

/**
 * Builds an organically displaced multi-segment natural stone rock arch tube spanning between
 * `pierA` and `pierB`, tapering slightly toward the crown and flaring massively into the floor.
 */
function createOrganicRockArchGeometry(
  pierA: { x: number; y: number; z: number },
  pierB: { x: number; y: number; z: number },
  crownY: number,
  thickness: number,
  seed: number,
  tubularSegs = 28,
  radialSegs = 10,
): { geo: THREE.TubeGeometry; curve: THREE.CatmullRomCurve3 } {
  const pts: THREE.Vector3[] = [];
  const ctrlCount = 9;
  const dx = pierB.x - pierA.x;
  const dz = pierB.z - pierA.z;
  const span = Math.hypot(dx, dz) || 1;
  const perpX = -dz / span;
  const perpZ = dx / span;

  for (let i = 0; i < ctrlCount; i++) {
    const t = i / (ctrlCount - 1);
    const archCurve = Math.sin(t * Math.PI);
    const baseY = pierA.y * (1 - t) + pierB.y * t - 1.6 * (1 - archCurve);
    const cragY = Math.sin(t * 9.5 + seed) * 0.45 * archCurve;
    const wobble = Math.cos(t * 7.2 + seed * 1.7) * 0.52 * archCurve;
    pts.push(
      new THREE.Vector3(
        pierA.x + dx * t + perpX * wobble,
        baseY + Math.pow(archCurve, 0.78) * (crownY - baseY) + cragY,
        pierA.z + dz * t + perpZ * wobble,
      ),
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, tubularSegs, thickness, radialSegs, false);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const normAttr = geo.attributes.normal as THREE.BufferAttribute;
  const uvAttr = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const u = uvAttr.getX(i); // 0..1 along arch
    const v = uvAttr.getY(i); // 0..1 around circumference
    const endFlare = 1 + Math.pow(Math.abs(u * 2 - 1), 2.4) * 0.62;
    const crownTaper = 1 - Math.sin(u * Math.PI) * 0.14;
    const angle = v * Math.PI * 2;
    const crag =
      Math.sin(u * 24 + angle * 3 + seed) * 0.24 +
      Math.cos(u * 13 - angle * 2 + seed * 0.6) * 0.18 +
      Math.sin(u * 38 + angle * 5) * 0.08;
    const disp = thickness * (endFlare * crownTaper - 1 + crag);
    posAttr.setXYZ(
      i,
      posAttr.getX(i) + normAttr.getX(i) * disp,
      posAttr.getY(i) + normAttr.getY(i) * disp,
      posAttr.getZ(i) + normAttr.getZ(i) * disp,
    );
  }
  posAttr.needsUpdate = true;
  scaleGeometryUvs(geo, Math.max(6, Math.round(span * 0.42)), 2);
  geo.computeVertexNormals();
  return { geo, curve };
}

/**
 * Builds the overhauled Multi-Chamber Underground Crystal Cavern ("Prism Grotto") sub-level:
 *  1. Entry Waterfall Grotto (ceiling sinkhole skylight shaft, twin trickling cascades, damp mossy rocks)
 *  2. Central Echo Pool & Mushroom Chasm (GLSL caustic pool, dual stepped travertine collars,
 *     pooled ceiling water drips with expanding ripple rings, 3 bouncy cave-shrooms, NE geode alcove)
 *  3. Deep Amethyst Vault (10-step carved ancient stone stairway, runic balustrades, circular tiered
 *     prism altar dais, soaring mineral-veined vault archway, orbiting prism crystals)
 *
 * Organized into clean GLB-ready named `THREE.Group` hierarchies using instanced formations,
 * procedural strata PBR maps (zero shared-texture cloning), frozen static matrices, and
 * ZERO extra PointLights so Prism Grotto stays comfortably under ~220 draw calls at 60 FPS on iPad!
 */
export function buildPrismGrottoBiome(
  seedNum: number,
  mats: WorldMaterials,
  isSoftwareGl: boolean,
): PrismGrottoBiomeResult {
  const group = new THREE.Group();
  group.name = 'Biome_PrismGrotto';
  const rng = new SeededRNG(seedNum + 8842);
  const lowTier = mats.lightweightPbr || isSoftwareGl;
  const dynamicRoots: THREE.Object3D[] = [];
  const colliders: BiomeCollider[] = [];
  const secretSpecs = getCavernSecretQQSpecs();
  const bouncyMushroomDefs = computeCavernBouncyMushrooms();

  const isClearForDecoration = (x: number, z: number, pad = 2.4): boolean => {
    if (Math.hypot(x - CAVERN_SPAWN_POINT.x, z - CAVERN_SPAWN_POINT.z) < 4.5 + pad) return false;
    if (Math.hypot(x - CAVERN_RETURN_PORTAL_COORDS.x, z - CAVERN_RETURN_PORTAL_COORDS.z) < 4.8 + pad) {
      return false;
    }
    if (Math.hypot(x - CAVERN_POOL_CENTER.x, z - CAVERN_POOL_CENTER.z) < CAVERN_POOL_RADIUS + 2.8 + pad) {
      return false;
    }
    // Keep the central Entry-to-Pool walkway and Vault Stairway lane completely unobstructed
    if (Math.abs(x) < 4.4 + pad * 0.5 && z >= -20.0 && z <= 25.0) return false;
    if (Math.hypot(x, z + 24.0) < 5.6 + pad * 0.6) return false;
    for (const s of secretSpecs) {
      if (Math.hypot(x - s.x, z - s.z) < 3.4 + pad) return false;
    }
    for (const m of bouncyMushroomDefs) {
      if (Math.hypot(x - m.x, z - m.z) < m.capRadius + 1.4 + pad) return false;
    }
    for (const lp of CAVERN_LANTERN_POSTS) {
      if (Math.hypot(x - lp.x, z - lp.z) < 1.5 + pad * 0.4) return false;
    }
    return true;
  };

  // Shared per-biome cave rock materials (reference protected `mats.*` textures without cloning!)
  const rockMat = new THREE.MeshStandardMaterial({
    color: '#6b7299',
    map: mats.caveRockMap,
    normalMap: mats.caveRockNormal,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: mats.caveRockRoughnessMap,
    roughness: 0.92,
    metalness: 0.14,
  });

  const makeVeinRockMat = (emissiveHex: number, tintHex: string, intensity: number): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({
      color: tintHex,
      map: mats.caveRockMap,
      normalMap: mats.caveRockNormal,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: mats.caveRockRoughnessMap,
      roughness: 0.9,
      metalness: 0.18,
      emissive: emissiveHex,
      emissiveMap: mats.caveVeinEmissiveMap,
      emissiveIntensity: intensity,
    });

  const veinCyanMat = makeVeinRockMat(0x38bdf8, '#5f6f96', 0.85);
  const veinIndigoMat = makeVeinRockMat(0x818cf8, '#626391', 0.72);
  const veinAmethystMat = makeVeinRockMat(0xc084fc, '#6c5c94', 0.95);
  const veinEmeraldMat = makeVeinRockMat(0x34d399, '#527385', 0.85);
  const veinMaterials = [veinCyanMat, veinIndigoMat, veinAmethystMat, veinEmeraldMat];

  const formationRockMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: mats.caveRockMap,
    normalMap: mats.caveRockNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: mats.caveRockRoughnessMap,
    roughness: 0.88,
    metalness: 0.12,
  });

  const cTmp = new THREE.Color();
  const cTmpB = new THREE.Color();

  // =========================================================================
  // 1. Sculpted 3-Chamber Vault Dome (exact match to getCavernCeilingHeightAt)
  // =========================================================================
  const domeGeo = new THREE.SphereGeometry(
    CAVERN_RADIUS + 4,
    lowTier ? 30 : 44,
    lowTier ? 18 : 26,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.62,
  );
  const domePos = domeGeo.attributes.position as THREE.BufferAttribute;
  const domeCols = new Float32Array(domePos.count * 3);
  const cDomeTop = new THREE.Color('#20193d');
  const cDomeEntry = new THREE.Color('#304766');
  const cDomePool = new THREE.Color('#2f305e');
  const cDomeVault = new THREE.Color('#3b2259');
  const cDomeLow = new THREE.Color('#1c1e36');

  for (let i = 0; i < domePos.count; i++) {
    const vx = domePos.getX(i);
    const vy = domePos.getY(i);
    const vz = domePos.getZ(i);
    const radialCrag =
      1 + (Math.sin(vx * 0.16 + vz * 0.13) * 0.028 + Math.cos(vy * 0.22 - vx * 0.11) * 0.018);
    const sx = vx * radialCrag;
    const sz = vz * radialCrag;
    const finalY = vy >= 0 ? getCavernCeilingHeightAt(sx, sz) : vy * 0.65 - 2.0;
    domePos.setXYZ(i, sx, finalY, sz);

    const hNorm = Math.max(0, Math.min(1, (finalY + 1.0) / 22.0));
    cTmp.copy(cDomePool);
    if (sz > 10) {
      cTmp.lerp(cDomeEntry, Math.min(1, (sz - 10) / 14) * 0.72);
    } else if (sz < -10) {
      cTmp.lerp(cDomeVault, Math.min(1, (-10 - sz) / 15) * 0.76);
    }
    if (hNorm < 0.28) {
      cTmpB.copy(cDomeLow).lerp(cTmp, hNorm / 0.28);
      cTmp.copy(cTmpB);
    } else if (hNorm > 0.62) {
      cTmp.lerp(cDomeTop, ((hNorm - 0.62) / 0.38) * 0.72);
    }
    // Brighten subtle twilight skylight rim around the Entry sinkhole
    const skyD = Math.hypot(sx - CAVERN_SKYLIGHT_COORDS.x, sz - CAVERN_SKYLIGHT_COORDS.z);
    if (vy > 4 && skyD < CAVERN_SKYLIGHT_COORDS.radius + 4.5) {
      const glow = 1 - Math.max(0, (skyD - CAVERN_SKYLIGHT_COORDS.radius) / 4.5);
      cTmpB.set('#5689b8');
      cTmp.lerp(cTmpB, glow * 0.55);
    }
    domeCols[i * 3] = cTmp.r;
    domeCols[i * 3 + 1] = cTmp.g;
    domeCols[i * 3 + 2] = cTmp.b;
  }
  domeGeo.setAttribute('color', new THREE.BufferAttribute(domeCols, 3));
  scaleGeometryUvs(domeGeo, 14, 7);
  domeGeo.computeVertexNormals();

  const domeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: mats.caveRockMap,
    normalMap: mats.caveRockNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: mats.caveRockRoughnessMap,
    roughness: 0.94,
    metalness: 0.1,
    emissive: '#38bdf8',
    emissiveMap: mats.caveVeinEmissiveMap,
    emissiveIntensity: 0.24,
    side: THREE.BackSide,
  });
  const domeMesh = new THREE.Mesh(domeGeo, domeMat);
  domeMesh.name = 'PrismGrotto_VaultDome';
  group.add(domeMesh);

  // =========================================================================
  // 2. Sculpted Wet Slate & Travertine Limestone Floor (Chamber Vertex Tints)
  // =========================================================================
  const segs = lowTier ? 56 : 84;
  const floorGeo = new THREE.PlaneGeometry(CAVERN_RADIUS * 2, CAVERN_RADIUS * 2, segs, segs);
  floorGeo.rotateX(-Math.PI / 2);
  const fPos = floorGeo.attributes.position as THREE.BufferAttribute;
  const fCols = new Float32Array(fPos.count * 3);
  const cSlate = new THREE.Color('#4a4a6e');
  const cEntryMoss = new THREE.Color('#3b5d66');
  const cPoolBed = new THREE.Color('#165a72');
  const cTravertine = new THREE.Color('#5c6380');
  const cVioletMoss = new THREE.Color('#5a448a');
  const cGeodeTeal = new THREE.Color('#3b5e73');
  const cNorthVault = new THREE.Color('#5b3d7a');
  const cRimDark = new THREE.Color('#26243d');

  for (let i = 0; i < fPos.count; i++) {
    const vx = fPos.getX(i);
    const vz = fPos.getZ(i);
    const vy = cavernFloorHeightAt(vx, vz);
    fPos.setY(i, vy);

    const poolD = Math.hypot(vx - CAVERN_POOL_CENTER.x, vz - CAVERN_POOL_CENTER.z);
    const entryD = Math.hypot(vx, vz - 21.5);
    const northD = Math.hypot(vx, vz + 23.5);
    const nwD = Math.hypot(vx + 17.5, vz + 10.5);
    const neD = Math.hypot(vx - 20.0, vz + 7.5);
    const radial = Math.hypot(vx, vz);

    cTmp.copy(cSlate);
    if (entryD < 12.5) {
      cTmp.lerp(cEntryMoss, Math.max(0, 1 - entryD / 12.5) * 0.65);
    }
    if (poolD < 13.8 && poolD >= 8.2) {
      const shelfT = 1 - Math.abs(poolD - 10.6) / 3.2;
      cTmp.lerp(cTravertine, Math.max(0, shelfT) * 0.55);
    }
    if (poolD < 11.2) {
      cTmp.lerp(cPoolBed, Math.max(0, 1 - poolD / 11.2) * 0.88);
    }
    if (nwD < 12.5) {
      cTmp.lerp(cVioletMoss, Math.max(0, 1 - nwD / 12.5) * 0.62);
    }
    if (neD < 10.5) {
      cTmp.lerp(cGeodeTeal, Math.max(0, 1 - neD / 10.5) * 0.52);
    }
    if (northD < 13.5) {
      cTmp.lerp(cNorthVault, Math.max(0, 1 - northD / 13.5) * 0.72);
    }
    if (radial > CAVERN_PLAYABLE_RADIUS - 3.5) {
      const rimT = Math.min(1, (radial - (CAVERN_PLAYABLE_RADIUS - 3.5)) / 7.0);
      cTmp.lerp(cRimDark, rimT * 0.78);
    }
    fCols[i * 3] = cTmp.r;
    fCols[i * 3 + 1] = cTmp.g;
    fCols[i * 3 + 2] = cTmp.b;
  }
  floorGeo.setAttribute('color', new THREE.BufferAttribute(fCols, 3));
  scaleGeometryUvs(floorGeo, 9, 9);
  floorGeo.computeVertexNormals();

  const floorMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: mats.caveRockMap,
    normalMap: mats.caveRockNormal,
    normalScale: new THREE.Vector2(0.58, 0.58),
    roughnessMap: mats.caveRockRoughnessMap,
    roughness: 0.96,
    metalness: 0.08,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.name = 'PrismGrotto_Floor';
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // =========================================================================
  // 3. Natural Stone Chamber Archways, Buttress Ribs & Glowing Mineral Veins
  // =========================================================================
  const archesGroup = new THREE.Group();
  archesGroup.name = 'PrismGrotto_ChamberArches';

  const archMatByAccent = new Map<number, THREE.MeshStandardMaterial>([
    [0x38bdf8, veinCyanMat],
    [0x818cf8, veinIndigoMat],
    [0xc084fc, veinAmethystMat],
    [0x34d399, veinEmeraldMat],
  ]);

  // Collect extra structural strata boulders (spandrels, piers, partition spurs, outer rim) for 1 InstancedMesh!
  interface BoulderSpec {
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    rx: number;
    ry: number;
    rz: number;
    hex: number;
  }
  const boulderSpecs: BoulderSpec[] = [];
  const veinShardSpecs: Array<{
    x: number;
    y: number;
    z: number;
    rx: number;
    ry: number;
    rz: number;
    sx: number;
    sy: number;
    hex: number;
  }> = [];

  CAVERN_CHAMBER_ARCHWAYS.forEach((arch, idx) => {
    const yA = cavernFloorHeightAt(arch.pierA.x, arch.pierA.z);
    const yB = cavernFloorHeightAt(arch.pierB.x, arch.pierB.z);
    const { geo, curve } = createOrganicRockArchGeometry(
      { x: arch.pierA.x, y: yA, z: arch.pierA.z },
      { x: arch.pierB.x, y: yB, z: arch.pierB.z },
      arch.crownY,
      arch.thickness,
      idx * 2.17 + 0.5,
      lowTier ? 20 : 28,
      lowTier ? 8 : 10,
    );
    const mat = archMatByAccent.get(arch.accentHex) ?? veinCyanMat;
    const archMesh = new THREE.Mesh(geo, mat);
    archMesh.name = `PrismGrotto_Arch_${arch.id}`;
    archMesh.castShadow = false;
    archMesh.receiveShadow = true;
    archesGroup.add(archMesh);

    // Luminous mineral-vein crystal ribbon threading gracefully along the lower arch soffit
    const ribPts: THREE.Vector3[] = [];
    for (let s = 0; s <= 12; s++) {
      const t = 0.08 + (s / 12) * 0.84;
      const p = curve.getPoint(t);
      ribPts.push(
        new THREE.Vector3(
          p.x + Math.sin(t * 14 + idx) * 0.18,
          p.y - arch.thickness * 0.72 + Math.cos(t * 19) * 0.12,
          p.z + Math.cos(t * 11 + idx) * 0.18,
        ),
      );
    }
    const ribGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), lowTier ? 16 : 24, 0.1, 5, false);
    const ribMat = new THREE.MeshBasicMaterial({
      color: arch.accentHex,
      transparent: true,
      opacity: 0.72,
    });
    const ribMesh = new THREE.Mesh(ribGeo, ribMat);
    ribMesh.name = `PrismGrotto_ArchVein_${arch.id}`;
    archesGroup.add(ribMesh);

    // Embed glowing crystal-vein shards along the arch shoulders and haunches
    for (let s = 0; s < 8; s++) {
      const t = 0.08 + (s / 7) * 0.84;
      const p = curve.getPoint(t);
      veinShardSpecs.push({
        x: p.x + Math.sin(s * 3.1 + idx) * arch.thickness * 0.65,
        y: p.y + (s % 2 === 0 ? -0.45 : 0.35) * arch.thickness,
        z: p.z + Math.cos(s * 2.7 + idx) * arch.thickness * 0.65,
        rx: rng.range(-0.9, 0.9),
        ry: rng.range(0, Math.PI * 2),
        rz: rng.range(-0.9, 0.9),
        sx: rng.range(0.16, 0.3),
        sy: rng.range(0.85, 1.95),
        hex: arch.accentHex,
      });
    }

    // Upper spandrel rock clusters anchoring the 2 primary chamber-dividing arches up into the vault ceiling
    if (arch.hasSpandrel) {
      const tint = idx === 0 ? 0x455370 : 0x523f6e;
      for (let s = 0; s < 9; s++) {
        const t = 0.06 + (s / 8) * 0.88;
        const p = curve.getPoint(t);
        const ceilY = getCavernCeilingHeightAt(p.x, p.z);
        const midY = (p.y + arch.thickness * 0.5 + ceilY) * 0.5;
        const gapH = Math.max(2.6, (ceilY - p.y) * 0.62);
        boulderSpecs.push({
          x: p.x,
          y: midY,
          z: p.z + (idx === 0 ? 0.35 : -0.35),
          sx: 2.3 + (1 - Math.sin(t * Math.PI)) * 1.4,
          sy: gapH,
          sz: 2.25,
          rx: rng.range(-0.22, 0.22),
          ry: rng.range(0, Math.PI * 2),
          rz: rng.range(-0.22, 0.22),
          hex: tint,
        });
      }
    }
  });

  // 8 soaring perimeter cave-wall buttress ribs curving up from the outer floor into the dome ceiling
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.32;
    const rx0 = Math.cos(a) * (CAVERN_RADIUS - 2.2);
    const rz0 = Math.sin(a) * (CAVERN_RADIUS - 2.2);
    const rx1 = Math.cos(a) * (CAVERN_RADIUS - 6.8);
    const rz1 = Math.sin(a) * (CAVERN_RADIUS - 6.8);
    const rx2 = Math.cos(a) * (CAVERN_RADIUS - 14.5);
    const rz2 = Math.sin(a) * (CAVERN_RADIUS - 14.5);
    // Keep clear of the Entry skylight sinkhole
    if (Math.hypot(rx2 - CAVERN_SKYLIGHT_COORDS.x, rz2 - CAVERN_SKYLIGHT_COORDS.z) < 7.0) continue;
    const ribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(rx0, cavernFloorHeightAt(rx0, rz0) - 1.5, rz0),
      new THREE.Vector3(rx1, 8.2 + (i % 2) * 1.2, rz1),
      new THREE.Vector3(rx2, getCavernCeilingHeightAt(rx2, rz2) + 0.6, rz2),
    ]);
    const ribTube = new THREE.TubeGeometry(ribCurve, lowTier ? 10 : 14, 1.55, 7, false);
    scaleGeometryUvs(ribTube, 6, 2);
    const isNorth = rz0 < -4;
    const ribMesh = new THREE.Mesh(ribTube, isNorth ? veinAmethystMat : veinCyanMat);
    ribMesh.name = `PrismGrotto_WallRib_${i}`;
    archesGroup.add(ribMesh);

    const mid = ribCurve.getPoint(0.42);
    veinShardSpecs.push({
      x: mid.x * 0.94,
      y: mid.y,
      z: mid.z * 0.94,
      rx: rng.range(-0.6, 0.6),
      ry: a,
      rz: rng.range(-0.6, 0.6),
      sx: 0.24,
      sy: 1.8,
      hex: isNorth ? 0xc084fc : 0x38bdf8,
    });
  }

  // Register exact static colliders + build matching rock pier bases, NE geode screens & chamber partition spurs
  CAVERN_STATIC_COLLIDERS.forEach((c, idx) => {
    const cy = cavernFloorHeightAt(c.x, c.z);
    const ceilY = getCavernCeilingHeightAt(c.x, c.z);
    colliders.push({ x: c.x, z: c.z, r: c.r });

    if (idx < 6) {
      // Heavy flared limestone plinth boulders around the 6 primary archway piers
      boulderSpecs.push({
        x: c.x,
        y: cy + 0.95,
        z: c.z,
        sx: c.r * 1.25,
        sy: 1.55,
        sz: c.r * 1.25,
        rx: 0.08,
        ry: idx * 0.9,
        rz: -0.06,
        hex: idx >= 4 ? 0x5c4b7a : 0x4d5a78,
      });
    } else if (idx < 8) {
      // NE Amethyst/Emerald Geode screen boulders camouflaging the Glow Gecko alcove
      boulderSpecs.push({
        x: c.x,
        y: cy + 1.05,
        z: c.z,
        sx: c.r * 1.12,
        sy: 1.65,
        sz: c.r * 1.08,
        rx: 0.18,
        ry: idx * 1.1,
        rz: 0.14,
        hex: 0x3d5c6e,
      });
      veinShardSpecs.push({
        x: c.x - 0.6,
        y: cy + 1.85,
        z: c.z + 0.35,
        rx: -0.32,
        ry: idx * 1.4,
        rz: 0.28,
        sx: 0.22,
        sy: 1.15,
        hex: 0x34d399,
      });
    } else {
      // Towering floor-to-ceiling rocky chamber partition buttress spurs (distinct Entry & Vault rooms!)
      const isNorth = c.z < 0;
      const tint = isNorth ? 0x4e3c68 : 0x43506b;
      boulderSpecs.push(
        {
          x: c.x,
          y: cy + 2.4,
          z: c.z,
          sx: c.r * 1.18,
          sy: 3.4,
          sz: c.r * 1.12,
          rx: 0.1,
          ry: idx * 0.7,
          rz: -0.1,
          hex: tint,
        },
        {
          x: c.x * 1.02,
          y: Math.min(ceilY - 1.5, cy + 7.4),
          z: c.z,
          sx: c.r * 1.38,
          sy: 4.8,
          sz: c.r * 1.25,
          rx: -0.14,
          ry: idx * 1.3,
          rz: 0.12,
          hex: tint,
        },
      );
      if (ceilY > cy + 11.0) {
        boulderSpecs.push({
          x: c.x * 1.04,
          y: ceilY - 1.2,
          z: c.z,
          sx: c.r * 1.55,
          sy: 4.2,
          sz: c.r * 1.35,
          rx: 0.12,
          ry: idx * 0.5,
          rz: 0.16,
          hex: tint,
        });
      }
    }
  });

  // Extra perimeter wall strata boulders burying the outer floor-to-dome junction organically
  const rimCount = lowTier ? 20 : 28;
  for (let i = 0; i < rimCount; i++) {
    const a = (i / rimCount) * Math.PI * 2 + rng.range(-0.08, 0.08);
    const rad = rng.range(CAVERN_PLAYABLE_RADIUS + 0.8, CAVERN_RADIUS - 0.5);
    const bx = Math.cos(a) * rad;
    const bz = Math.sin(a) * rad;
    // Leave subtle space right behind the Return Portal cascades
    if (bz > 25.5 && Math.abs(bx) < 2.2) continue;
    const by = cavernFloorHeightAt(bx, bz);
    const s = rng.range(1.6, 3.1);
    boulderSpecs.push({
      x: bx,
      y: by + s * 0.35,
      z: bz,
      sx: s * rng.range(1.0, 1.45),
      sy: s * rng.range(0.75, 1.25),
      sz: s * rng.range(0.95, 1.35),
      rx: rng.range(-0.3, 0.3),
      ry: rng.range(0, Math.PI * 2),
      rz: rng.range(-0.3, 0.3),
      hex: bz < -8 ? 0x4c3b66 : bz > 10 ? 0x405166 : 0x454969,
    });
  }

  // Damp mossy boulders framing the Entry Waterfall Grotto & twin cliff cascades (kept clear of lantern posts!)
  [
    [-4.9, 28.0, 1.15],
    [4.9, 28.0, 1.15],
    [-8.2, 24.4, 1.35],
    [8.2, 24.4, 1.35],
    [-7.8, 17.8, 0.95],
    [7.8, 17.8, 0.95],
  ].forEach(([bx, bz, s], i) => {
    boulderSpecs.push({
      x: bx,
      y: cavernFloorHeightAt(bx, bz) + s * 0.22,
      z: bz,
      sx: s * 1.25,
      sy: s * 0.72,
      sz: s * 1.1,
      rx: 0.12,
      ry: i * 1.2,
      rz: -0.08,
      hex: 0x3b5861,
    });
  });

  const boulderGeo = new THREE.DodecahedronGeometry(1.18, 1);
  {
    const bp = boulderGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bp.count; i++) {
      const vx = bp.getX(i);
      const vy = bp.getY(i);
      const vz = bp.getZ(i);
      const n = 1 + Math.sin(vx * 3.1 + vy * 2.4) * 0.14 + Math.cos(vz * 2.9 - vx * 1.8) * 0.11;
      bp.setXYZ(i, vx * n, vy * n, vz * n);
    }
    boulderGeo.computeVertexNormals();
  }
  const strataBoulders = new THREE.InstancedMesh(boulderGeo, formationRockMat, boulderSpecs.length);
  strataBoulders.name = 'PrismGrotto_StrataBoulders_Inst';
  strataBoulders.receiveShadow = true;
  strataBoulders.castShadow = false;
  boulderSpecs.forEach((b, i) => {
    _e.set(b.rx, b.ry, b.rz);
    _q.setFromEuler(_e);
    _m4.compose(_pos.set(b.x, b.y, b.z), _q, _scl.set(b.sx, b.sy, b.sz));
    strataBoulders.setMatrixAt(i, _m4);
    strataBoulders.setColorAt(i, _col.setHex(b.hex));
  });
  strataBoulders.computeBoundingSphere();
  if (strataBoulders.instanceColor) strataBoulders.instanceColor.needsUpdate = true;
  archesGroup.add(strataBoulders);
  group.add(archesGroup);

  // =========================================================================
  // 4. Entry Waterfall Grotto (Ceiling Sinkhole Skylight & Twin Cascades)
  // =========================================================================
  const entryGroup = new THREE.Group();
  entryGroup.name = 'PrismGrotto_EntryWaterfallGrotto';

  const skyCeilY = getCavernCeilingHeightAt(CAVERN_SKYLIGHT_COORDS.x, CAVERN_SKYLIGHT_COORDS.z);
  const skyDiscMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {},
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        float r = length((vUv - 0.5) * 2.0);
        float core = 1.0 - smoothstep(0.0, 0.98, r);
        vec3 col = mix(vec3(0.28, 0.56, 0.92), vec3(0.84, 0.95, 1.0), pow(core, 1.35));
        gl_FragColor = vec4(col * core * 0.95, core * 0.92);
      }
    `,
  });
  const skyDisc = new THREE.Mesh(
    new THREE.CircleGeometry(CAVERN_SKYLIGHT_COORDS.radius + 0.4, 28),
    skyDiscMat,
  );
  skyDisc.name = 'PrismGrotto_SkylightAperture';
  skyDisc.rotation.x = Math.PI / 2;
  skyDisc.position.set(CAVERN_SKYLIGHT_COORDS.x, skyCeilY - 0.25, CAVERN_SKYLIGHT_COORDS.z);
  entryGroup.add(skyDisc);

  // Rugged rock collar rimming the ceiling sinkhole
  const skyRimGeo = new THREE.TorusGeometry(CAVERN_SKYLIGHT_COORDS.radius + 0.3, 0.85, 7, 22);
  {
    const sp = skyRimGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sp.count; i++) {
      const vx = sp.getX(i);
      const vy = sp.getY(i);
      const vz = sp.getZ(i);
      const j = 1 + Math.sin(vx * 1.4 + vy * 1.9) * 0.18;
      sp.setXYZ(i, vx * j, vy * j, vz * (1 + Math.cos(vx * 2.1) * 0.25));
    }
    skyRimGeo.computeVertexNormals();
  }
  const skyRim = new THREE.Mesh(skyRimGeo, rockMat);
  skyRim.rotation.x = Math.PI / 2;
  skyRim.position.set(CAVERN_SKYLIGHT_COORDS.x, skyCeilY - 0.35, CAVERN_SKYLIGHT_COORDS.z);
  entryGroup.add(skyRim);

  // Dual translucent volumetric twilight light-shaft cones streaming down from the sinkhole
  const shaftHeight = skyCeilY - 0.2;
  const skylightShaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalW = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewPos;
      void main() {
        float ndv = abs(dot(normalize(vNormalW), normalize(vViewPos)));
        float edge = pow(ndv, 1.65);
        float vFade = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float angle = vUv.x * 6.2831853;
        float rays = 0.58 + 0.42 * sin(angle * 7.0 + uTime * 0.28) * cos(angle * 3.0 - uTime * 0.18);
        vec3 col = mix(vec3(0.45, 0.82, 1.0), vec3(0.84, 0.92, 1.0), vUv.y);
        float alpha = edge * vFade * rays * 0.24;
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
  });
  const outerShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(CAVERN_SKYLIGHT_COORDS.radius - 0.35, 6.4, shaftHeight + 1.2, 24, 1, true),
    skylightShaftMat,
  );
  outerShaft.name = 'PrismGrotto_SkylightShaft_Outer';
  outerShaft.position.set(0, shaftHeight * 0.5 + 0.1, CAVERN_SKYLIGHT_COORDS.z - 2.1);
  outerShaft.rotation.x = 0.24;
  entryGroup.add(outerShaft);

  const innerShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(CAVERN_SKYLIGHT_COORDS.radius * 0.52, 3.2, shaftHeight + 1.2, 18, 1, true),
    skylightShaftMat,
  );
  innerShaft.name = 'PrismGrotto_SkylightShaft_Inner';
  innerShaft.position.set(0, shaftHeight * 0.5 + 0.1, CAVERN_SKYLIGHT_COORDS.z - 2.1);
  innerShaft.rotation.x = 0.24;
  entryGroup.add(innerShaft);

  // Soft twilight bounce glow pool on the damp Entry Grotto floor beneath the angled skylight
  const skyPoolDisc = new THREE.Mesh(
    new THREE.CircleGeometry(6.2, 28),
    new THREE.MeshBasicMaterial({
      map: mats.glowHaloMap,
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  skyPoolDisc.rotation.x = -Math.PI / 2;
  skyPoolDisc.position.set(0, cavernFloorHeightAt(0, 15.6) + 0.045, 15.6);
  entryGroup.add(skyPoolDisc);

  // Hanging fern/root tendrils draping around the ceiling sinkhole opening (1 InstancedMesh!)
  const rootGeo = new THREE.CylinderGeometry(0.055, 0.015, 2.8, 5);
  const rootMat = new THREE.MeshStandardMaterial({
    color: '#2d4f4a',
    emissive: '#115e59',
    emissiveIntensity: 0.25,
    roughness: 0.88,
  });
  const rootCount = lowTier ? 12 : 20;
  const hangingRoots = new THREE.InstancedMesh(rootGeo, rootMat, rootCount);
  hangingRoots.name = 'PrismGrotto_HangingRoots_Inst';
  for (let i = 0; i < rootCount; i++) {
    const a = (i / rootCount) * Math.PI * 2 + rng.range(-0.1, 0.1);
    const rad = CAVERN_SKYLIGHT_COORDS.radius - 0.1 + rng.range(-0.25, 0.55);
    const lenScale = rng.range(0.55, 1.55);
    _e.set(rng.range(-0.08, 0.08), a, rng.range(-0.08, 0.08));
    _q.setFromEuler(_e);
    _m4.compose(
      _pos.set(
        CAVERN_SKYLIGHT_COORDS.x + Math.cos(a) * rad,
        skyCeilY - 0.35 - lenScale * 1.25,
        CAVERN_SKYLIGHT_COORDS.z + Math.sin(a) * rad,
      ),
      _q,
      _scl.set(1, lenScale, 1),
    );
    hangingRoots.setMatrixAt(i, _m4);
  }
  hangingRoots.computeBoundingSphere();
  entryGroup.add(hangingRoots);

  // Twin trickling subterranean cliff cascades flanking the Return Waterfall Portal
  const entryWaterfallMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float xFade = 1.0 - pow(abs(vUv.x * 2.0 - 1.0), 1.8);
        float yFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
        float s1 = 0.5 + 0.5 * sin(vUv.x * 22.0 + sin(vUv.y * 12.0 + uTime * 3.8) * 1.4);
        float s2 = 0.5 + 0.5 * sin(vUv.y * 28.0 + uTime * 6.4 + vUv.x * 9.0);
        float streak = s1 * 0.55 + s2 * 0.45;
        vec3 col = mix(vec3(0.22, 0.72, 0.96), vec3(0.86, 0.97, 1.0), streak);
        float alpha = xFade * yFade * (0.34 + streak * 0.46);
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
  });
  const splashFoamMat = new THREE.MeshBasicMaterial({
    map: mats.glowHaloMap,
    color: '#bae6fd',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  [-1, 1].forEach((side) => {
    const wx = side * 3.45;
    const wz = 28.6;
    const fy = cavernFloorHeightAt(wx, wz);
    const fallH = 9.0;
    const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(1.45, fallH), entryWaterfallMat);
    ribbon.name = `PrismGrotto_EntryCascade_${side < 0 ? 'W' : 'E'}`;
    ribbon.position.set(wx, fy + fallH * 0.5 - 0.1, wz);
    ribbon.rotation.y = Math.PI + side * 0.24;
    ribbon.rotation.x = 0.08;
    entryGroup.add(ribbon);

    const foam = new THREE.Mesh(new THREE.CircleGeometry(1.75, 18), splashFoamMat);
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(wx - side * 0.25, fy + 0.06, wz - 0.55);
    entryGroup.add(foam);
  });

  // Low-profile damp flagstone walkway slabs embedded smoothly into the Entry Grotto slate floor
  const flagMat = new THREE.MeshStandardMaterial({
    color: '#3f4966',
    map: mats.caveRockMap,
    normalMap: mats.stoneNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.72,
    metalness: 0.1,
  });
  const entryStoneCoords: Array<[number, number, number]> = [
    [0.0, 24.4, 1.05],
    [-0.45, 21.8, 0.92],
    [0.42, 19.2, 0.98],
    [-0.32, 16.4, 0.95],
    [0.28, 13.6, 1.02],
  ];
  const flagGeo = new THREE.CylinderGeometry(1, 1.12, 0.09, 9);
  const flagInst = new THREE.InstancedMesh(flagGeo, flagMat, entryStoneCoords.length);
  flagInst.name = 'PrismGrotto_EntryFlagstones_Inst';
  flagInst.receiveShadow = true;
  entryStoneCoords.forEach(([fx, fz, fr], i) => {
    _e.set(0, i * 0.95, 0);
    _q.setFromEuler(_e);
    _m4.compose(_pos.set(fx, cavernFloorHeightAt(fx, fz) - 0.025, fz), _q, _scl.set(fr, 1, fr * 0.88));
    flagInst.setMatrixAt(i, _m4);
  });
  flagInst.computeBoundingSphere();
  entryGroup.add(flagInst);
  group.add(entryGroup);

  // =========================================================================
  // 5. Central Bioluminescent Crystal Pool (GLSL Caustics + Dual Collars + Drips)
  // =========================================================================
  const poolGroup = new THREE.Group();
  poolGroup.name = 'PrismGrotto_CrystalPool';
  poolGroup.position.set(CAVERN_POOL_CENTER.x, 0, CAVERN_POOL_CENTER.z);

  const poolWaterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        // Overlapping shimmering subterranean caustic web
        vec2 wp = p * 5.2;
        float c1 = sin(wp.x + sin(wp.y * 1.3 + uTime * 1.15) * 1.2 + uTime * 0.8);
        float c2 = cos(wp.y * 1.2 - cos(wp.x * 1.4 - uTime * 0.95) * 1.1 - uTime * 0.65);
        float caustic = pow(clamp(1.0 - abs(c1 + c2) * 0.55, 0.0, 1.0), 3.2);

        vec3 deepCol = vec3(0.04, 0.28, 0.44);
        vec3 midCol = vec3(0.08, 0.62, 0.78);
        vec3 rimCol = vec3(0.32, 0.88, 0.96);
        vec3 base = mix(deepCol, midCol, smoothstep(0.0, 0.72, r));
        base = mix(base, rimCol, smoothstep(0.68, 0.98, r));

        // Subtle reflected amethyst crystal tint & glowing caustic lace
        float amTint = 0.5 + 0.5 * sin(p.x * 2.4 - p.y * 2.1 + uTime * 0.55);
        base += vec3(0.24, 0.1, 0.36) * amTint * (1.0 - r * 0.6) * 0.35;
        base += vec3(0.55, 0.96, 1.0) * caustic * 0.48;

        // Soft lacy mineral shoreline foam halo
        float foamWave = 0.025 * sin(atan(p.y, p.x) * 14.0 + uTime * 2.1);
        float foam = smoothstep(0.89 + foamWave, 0.97 + foamWave, r);
        base = mix(base, vec3(0.85, 0.98, 1.0), foam * 0.78);

        float alpha = mix(0.86, 0.92, r) * (1.0 - smoothstep(0.97, 1.0, r) * 0.25);
        gl_FragColor = vec4(base, alpha);
      }
    `,
  });
  const poolWater = new THREE.Mesh(
    new THREE.CircleGeometry(CAVERN_POOL_RADIUS + 0.2, lowTier ? 40 : 56),
    poolWaterMat,
  );
  poolWater.name = 'PrismGrotto_PoolWater';
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.y = CAVERN_WATER_Y;
  poolGroup.add(poolWater);

  // Dual stepped travertine limestone terrace collars (outer -> inner profile for upward +Y normals!)
  const innerShoreMat = new THREE.MeshStandardMaterial({
    color: '#414d6e',
    map: mats.caveRockMap,
    normalMap: mats.caveRockNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: mats.caveRockRoughnessMap,
    roughness: 0.65,
    metalness: 0.16,
    emissive: '#0e7490',
    emissiveIntensity: 0.18,
  });
  const shoreProfile: THREE.Vector2[] = [
    new THREE.Vector2(CAVERN_POOL_RADIUS + 2.0, -0.72),
    new THREE.Vector2(CAVERN_POOL_RADIUS + 1.25, -0.4),
    new THREE.Vector2(CAVERN_POOL_RADIUS + 0.55, CAVERN_WATER_Y + 0.12),
    new THREE.Vector2(CAVERN_POOL_RADIUS + 0.05, CAVERN_WATER_Y + 0.05),
    new THREE.Vector2(CAVERN_POOL_RADIUS - 0.45, CAVERN_WATER_Y - 0.18),
    new THREE.Vector2(CAVERN_POOL_RADIUS - 1.05, -0.68),
  ];
  const shoreGeo = new THREE.LatheGeometry(shoreProfile, lowTier ? 36 : 52);
  scaleGeometryUvs(shoreGeo, 10, 1.5);
  const shoreCollar = new THREE.Mesh(shoreGeo, innerShoreMat);
  shoreCollar.name = 'PrismGrotto_PoolShoreCollar';
  shoreCollar.receiveShadow = true;
  poolGroup.add(shoreCollar);

  // Outer stepped travertine mineral shelf encircling the spring rim
  const outerShelfMat = new THREE.MeshStandardMaterial({
    color: '#525978',
    map: mats.caveRockMap,
    normalMap: mats.caveRockNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: mats.caveRockRoughnessMap,
    roughness: 0.82,
    metalness: 0.12,
  });
  const shelfProfile: THREE.Vector2[] = [
    new THREE.Vector2(CAVERN_POOL_RADIUS + 4.15, -0.58),
    new THREE.Vector2(CAVERN_POOL_RADIUS + 3.25, CAVERN_WATER_Y + 0.14),
    new THREE.Vector2(CAVERN_POOL_RADIUS + 2.25, CAVERN_WATER_Y + 0.22),
    new THREE.Vector2(CAVERN_POOL_RADIUS + 1.65, CAVERN_WATER_Y + 0.06),
    new THREE.Vector2(CAVERN_POOL_RADIUS + 1.15, -0.64),
  ];
  const shelfGeo = new THREE.LatheGeometry(shelfProfile, lowTier ? 36 : 48);
  scaleGeometryUvs(shelfGeo, 14, 1.5);
  const outerShelf = new THREE.Mesh(shelfGeo, outerShelfMat);
  outerShelf.name = 'PrismGrotto_PoolTravertineShelf';
  outerShelf.receiveShadow = true;
  poolGroup.add(outerShelf);

  const poolRippleRing = new THREE.Mesh(
    new THREE.RingGeometry(CAVERN_POOL_RADIUS * 0.48, CAVERN_POOL_RADIUS * 0.56, 36),
    new THREE.MeshBasicMaterial({
      color: '#a5f3fc',
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  poolRippleRing.rotation.x = -Math.PI / 2;
  poolRippleRing.position.y = CAVERN_WATER_Y + 0.025;
  poolGroup.add(poolRippleRing);
  dynamicRoots.push(poolRippleRing);

  // 3 Luminous beveled mineral stepping stones crossing the underground spring
  const stepMat = new THREE.MeshStandardMaterial({
    color: '#6d78d8',
    map: mats.caveRockMap,
    normalMap: mats.stoneNormal,
    emissive: '#38bdf8',
    emissiveIntensity: 0.36,
    roughness: 0.28,
    metalness: 0.24,
  });
  const stepRuneMat = new THREE.MeshBasicMaterial({
    color: '#a5f3fc',
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  [
    [0, 5.2, 1.18],
    [-1.4, 1.4, 1.28],
    [1.2, -2.5, 1.18],
  ].forEach(([sx, sz, sr]) => {
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(sr, sr * 1.14, 0.55, 8), stepMat);
    stone.position.set(sx, CAVERN_WATER_Y - 0.17, sz);
    stone.receiveShadow = true;
    const ring = new THREE.Mesh(new THREE.RingGeometry(sr * 0.52, sr * 0.66, 16), stepRuneMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.285;
    stone.add(ring);
    poolGroup.add(stone);
  });
  group.add(poolGroup);

  // Pooled ceiling water drips & expanding splash ripple rings (2 InstancedMeshes total!)
  const dripCount = lowTier ? 6 : CAVERN_DRIP_EMITTERS.length;
  const dripEmitters: CavernDripRuntime[] = [];
  const dripGeo = new THREE.SphereGeometry(0.085, 6, 6);
  const dripMat = new THREE.MeshBasicMaterial({
    color: '#cffafe',
    transparent: true,
    opacity: 0.92,
  });
  const waterDripsInst = new THREE.InstancedMesh(dripGeo, dripMat, dripCount);
  waterDripsInst.name = 'PrismGrotto_WaterDrips_Inst';
  waterDripsInst.frustumCulled = false;
  group.add(waterDripsInst);
  dynamicRoots.push(waterDripsInst);

  const dripRippleGeo = new THREE.RingGeometry(0.76, 0.98, 20);
  dripRippleGeo.rotateX(-Math.PI / 2);
  const dripRippleMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dripRipplesInst = new THREE.InstancedMesh(dripRippleGeo, dripRippleMat, dripCount);
  dripRipplesInst.name = 'PrismGrotto_DripRipples_Inst';
  dripRipplesInst.frustumCulled = false;
  for (let i = 0; i < dripCount; i++) {
    dripRipplesInst.setColorAt(i, _col.setHex(0x000000));
  }
  if (dripRipplesInst.instanceColor) dripRipplesInst.instanceColor.needsUpdate = true;
  group.add(dripRipplesInst);
  dynamicRoots.push(dripRipplesInst);

  // =========================================================================
  // 6. Deep Amethyst Vault (Carved Stone Stairway, Balustrades & Prism Altar)
  // =========================================================================
  const vaultGroup = new THREE.Group();
  vaultGroup.name = 'PrismGrotto_AncientVault';

  const carvedStoneMat = new THREE.MeshStandardMaterial({
    color: '#5c5285',
    map: mats.caveRockMap,
    normalMap: mats.stoneNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.62,
    metalness: 0.18,
  });
  const vaultRuneMat = new THREE.MeshBasicMaterial({
    color: '#e879f9',
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // 10 carved weathered stone steps aligned mathematically with cavernFloorHeightAt
  const { startZ, endZ, stepCount, width: stairW, startY, endY } = CAVERN_VAULT_STAIRS;
  const runTotal = startZ - endZ; // +7.2m (northward)
  const riseTotal = endY - startY; // +1.07m
  const stepDepth = runTotal / stepCount;
  const stepRise = riseTotal / stepCount;
  const stepGeo = new THREE.BoxGeometry(1, 0.36, stepDepth + 0.08);
  const stairsInst = new THREE.InstancedMesh(stepGeo, carvedStoneMat, stepCount);
  stairsInst.name = 'PrismGrotto_VaultStairs_Inst';
  stairsInst.receiveShadow = true;
  for (let i = 0; i < stepCount; i++) {
    const t = i / (stepCount - 1);
    const sz = startZ - (i + 0.5) * stepDepth;
    const topY = startY + (i + 0.5) * stepRise + 0.01;
    const sw = stairW + (1 - t) * 0.75; // Gently grander flare at the base
    _q.identity();
    _m4.compose(_pos.set(0, topY - 0.18, sz), _q, _scl.set(sw, 1, 1));
    stairsInst.setMatrixAt(i, _m4);
  }
  stairsInst.computeBoundingSphere();
  vaultGroup.add(stairsInst);

  // Flanking sloped carved stone balustrades with glowing amethyst inlay strips & 4 runic finials
  const slopeAngle = Math.atan2(riseTotal, runTotal);
  const railLen = Math.hypot(runTotal, riseTotal) + 0.4;
  const vaultGemMat = new THREE.MeshStandardMaterial({
    color: '#f0abfc',
    emissive: '#d946ef',
    emissiveIntensity: 0.92,
    roughness: 0.14,
    metalness: 0.35,
  });
  [-1, 1].forEach((side) => {
    const rx = side * (stairW * 0.5 + 0.42);
    const midZ = (startZ + endZ) * 0.5;
    const midY = (startY + endY) * 0.5 + 0.36;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.92, railLen), carvedStoneMat);
    rail.position.set(rx, midY, midZ);
    rail.rotation.x = slopeAngle;
    rail.receiveShadow = true;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, railLen - 0.5), vaultRuneMat);
    strip.position.y = 0.475;
    rail.add(strip);
    vaultGroup.add(rail);

    // Bottom & top carved obelisk finials flanking the stairway
    [
      { z: startZ + 0.25, y: startY, h: 1.55, r: 0.42 },
      { z: endZ - 0.25, y: endY, h: 1.85, r: 0.46 },
    ].forEach((f, fi) => {
      const fx = side * (stairW * 0.5 + (fi === 0 ? 0.68 : 0.44));
      const post = new THREE.Mesh(new THREE.CylinderGeometry(f.r * 0.68, f.r, f.h, 6), carvedStoneMat);
      post.position.set(fx, f.y + f.h * 0.5 - 0.1, f.z);
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), vaultGemMat);
      cap.scale.set(0.82, 1.55, 0.82);
      cap.position.y = f.h * 0.5 + 0.28;
      post.add(cap);
      vaultGroup.add(post);
    });
  });

  // Circular tiered Prism Altar dais (flush with y = 1.55 so the Amethyst Pangolin sits cleanly on top!)
  const altarZ = -24.2;
  const altarBaseY = cavernFloorHeightAt(0, altarZ);
  const altarOuter = new THREE.Mesh(new THREE.CylinderGeometry(4.45, 5.05, 0.38, 12), carvedStoneMat);
  altarOuter.position.set(0, altarBaseY - 0.2, altarZ);
  altarOuter.receiveShadow = true;
  vaultGroup.add(altarOuter);

  const altarInner = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.55, 0.24, 16), carvedStoneMat);
  altarInner.position.set(0, altarBaseY - 0.105, altarZ);
  altarInner.receiveShadow = true;
  vaultGroup.add(altarInner);

  const altarOuterRune = new THREE.Mesh(new THREE.RingGeometry(2.42, 2.66, 32), vaultRuneMat);
  altarOuterRune.rotation.x = -Math.PI / 2;
  altarOuterRune.position.set(0, altarBaseY + 0.028, altarZ);
  vaultGroup.add(altarOuterRune);

  const altarInnerRune = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.32, 24), vaultRuneMat);
  altarInnerRune.rotation.x = -Math.PI / 2;
  altarInnerRune.position.set(0, altarBaseY + 0.028, altarZ);
  vaultGroup.add(altarInnerRune);

  // Floating orbiting Vault prism crystals above the Legendary Altar
  const floatingPrismCrystals: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), vaultGemMat);
    gem.scale.set(0.75, 1.45, 0.75);
    gem.position.set(Math.cos(a) * 3.85, 3.9, altarZ + Math.sin(a) * 3.35);
    vaultGroup.add(gem);
    floatingPrismCrystals.push(gem);
    dynamicRoots.push(gem);
  }
  group.add(vaultGroup);

  // =========================================================================
  // 7. Instanced Speleothems (Stalactites, Stalagmites), Crystals, Moss & Veins
  // =========================================================================
  const formationsGroup = new THREE.Group();
  formationsGroup.name = 'PrismGrotto_Formations';

  // Organic multi-ridged tapered limestone stalagmite/stalactite LatheGeometry (non-zero tip avoids NaN normals)
  const speleoProfile = [
    new THREE.Vector2(0.02, 0.0),
    new THREE.Vector2(0.14, 0.55),
    new THREE.Vector2(0.24, 1.3),
    new THREE.Vector2(0.38, 2.2),
    new THREE.Vector2(0.49, 3.1),
    new THREE.Vector2(0.68, 4.15),
    new THREE.Vector2(0.96, 5.2),
    new THREE.Vector2(1.08, 5.6),
  ];
  const stalactiteGeo = new THREE.LatheGeometry(speleoProfile, 7);
  stalactiteGeo.translate(0, -5.6, 0); // Origin at the ceiling attachment base, tip at y = -5.6
  const ambientStalCount = lowTier ? 38 : 58;
  const totalStalCount = dripCount + ambientStalCount;
  const stalactites = new THREE.InstancedMesh(stalactiteGeo, formationRockMat, totalStalCount);
  stalactites.name = 'PrismGrotto_Stalactites_Inst';

  // First `dripCount` stalactites anchor directly above every Central Echo Pool water-drip emitter!
  for (let i = 0; i < dripCount; i++) {
    const em = CAVERN_DRIP_EMITTERS[i];
    const sx = rng.range(0.55, 0.92);
    const sy = rng.range(0.75, 1.25);
    const attachY = em.ceilingY + 0.55;
    _e.set(0, rng.range(0, Math.PI * 2), 0);
    _q.setFromEuler(_e);
    _m4.compose(_pos.set(em.x, attachY, em.z), _q, _scl.set(sx, sy, sx));
    stalactites.setMatrixAt(i, _m4);
    stalactites.setColorAt(i, _col.setHex(0x425273));
    dripEmitters.push({
      x: em.x,
      z: em.z,
      tipY: attachY - 5.6 * sy,
      phase: em.phase,
      period: em.period,
    });
  }

  let stIdx = dripCount;
  for (let attempt = 0; attempt < 220 && stIdx < totalStalCount; attempt++) {
    const a = rng.range(0, Math.PI * 2);
    const rad = rng.range(5.5, CAVERN_RADIUS - 3.0);
    const sx = Math.cos(a) * rad;
    const sz = Math.sin(a) * rad;
    // Keep ceiling sinkhole aperture strictly clear of stalactites
    if (Math.hypot(sx - CAVERN_SKYLIGHT_COORDS.x, sz - CAVERN_SKYLIGHT_COORDS.z) < CAVERN_SKYLIGHT_COORDS.radius + 1.8) {
      continue;
    }
    const ceilY = getCavernCeilingHeightAt(sx, sz);
    const scaleX = rng.range(0.48, 1.35);
    const scaleY = rng.range(0.5, 1.35);
    _e.set(rng.range(-0.07, 0.07), rng.range(0, Math.PI * 2), rng.range(-0.07, 0.07));
    _q.setFromEuler(_e);
    _m4.compose(_pos.set(sx, ceilY + 0.65, sz), _q, _scl.set(scaleX, scaleY, scaleX));
    stalactites.setMatrixAt(stIdx, _m4);
    stalactites.setColorAt(stIdx, _col.setHex(sz < -10 ? 0x4f3d6e : sz > 12 ? 0x3f536e : 0x45496d));
    stIdx++;
  }
  stalactites.count = stIdx;
  stalactites.computeBoundingSphere();
  if (stalactites.instanceColor) stalactites.instanceColor.needsUpdate = true;
  formationsGroup.add(stalactites);

  // Upward-tapered layered limestone stalagmites along outer walls & quiet alcoves (1 InstancedMesh!)
  const stalagmiteGeo = stalactiteGeo.clone();
  stalagmiteGeo.rotateX(Math.PI); // Origin at floor base, tip points +Y
  const stalagmiteMax = lowTier ? 28 : 42;
  const stalagmites = new THREE.InstancedMesh(stalagmiteGeo, formationRockMat, stalagmiteMax);
  stalagmites.name = 'PrismGrotto_Stalagmites_Inst';
  stalagmites.receiveShadow = true;
  let smIdx = 0;
  for (let attempt = 0; attempt < 260 && smIdx < stalagmiteMax; attempt++) {
    const a = rng.range(0, Math.PI * 2);
    const rad = rng.range(13.5, CAVERN_PLAYABLE_RADIUS - 0.6);
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad;
    if (!isClearForDecoration(x, z, 2.2)) continue;
    const y = cavernFloorHeightAt(x, z);
    const scaleX = rng.range(0.42, 1.05);
    const scaleY = rng.range(0.32, 0.92);
    _e.set(rng.range(-0.1, 0.1), rng.range(0, Math.PI * 2), rng.range(-0.1, 0.1));
    _q.setFromEuler(_e);
    _m4.compose(_pos.set(x, y - 0.35, z), _q, _scl.set(scaleX, scaleY, scaleX));
    stalagmites.setMatrixAt(smIdx, _m4);
    stalagmites.setColorAt(smIdx, _col.setHex(z < -10 ? 0x564375 : z > 10 ? 0x41566e : 0x4b4e73));
    smIdx++;
  }
  stalagmites.count = smIdx;
  stalagmites.computeBoundingSphere();
  if (stalagmites.instanceColor) stalagmites.instanceColor.needsUpdate = true;
  formationsGroup.add(stalagmites);

  // Faceted bioluminescent crystal spires (96 desktop / 64 lightweight, 1 InstancedMesh!)
  const spireGeo = new THREE.OctahedronGeometry(0.62, 0);
  spireGeo.scale(0.66, 2.35, 0.66);
  const spireMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#3b0764',
    emissiveIntensity: 0.34,
    roughness: 0.2,
    metalness: 0.32,
    flatShading: true,
  });
  const spireCount = lowTier ? 64 : 96;
  const crystalSpires = new THREE.InstancedMesh(spireGeo, spireMat, spireCount);
  crystalSpires.name = 'PrismGrotto_CrystalSpires_Inst';
  const spirePalette = [0x9333ea, 0x0284c7, 0xc026d3, 0x059669, 0x4f46e5];
  for (let i = 0; i < spireCount; i++) {
    let cx = 0;
    let cz = 0;
    let hex = spirePalette[i % spirePalette.length];
    if (i < Math.floor(spireCount * 0.44)) {
      const a = (i / Math.floor(spireCount * 0.44)) * Math.PI * 2 + rng.range(-0.08, 0.08);
      const rad = rng.range(CAVERN_PLAYABLE_RADIUS - 1.4, CAVERN_PLAYABLE_RADIUS + 2.2);
      cx = Math.cos(a) * rad;
      cz = Math.sin(a) * rad;
      if (cz > 12) hex = i % 2 === 0 ? 0x38bdf8 : 0x34d399;
      else if (cz < -12) hex = i % 2 === 0 ? 0xc084fc : 0xf0abfc;
    } else if (i < Math.floor(spireCount * 0.7)) {
      // Rear semi-arc cathedral crown behind the Northern Amethyst Vault altar (keeps stairway wide open!)
      const localN = Math.floor(spireCount * 0.26);
      const localI = i - Math.floor(spireCount * 0.44);
      const a = Math.PI + (localI / Math.max(1, localN - 1)) * Math.PI + rng.range(-0.06, 0.06);
      cx = Math.cos(a) * rng.range(5.4, 8.8);
      cz = altarZ + Math.sin(a) * rng.range(4.2, 6.2);
      hex = i % 3 === 0 ? 0xf0abfc : i % 3 === 1 ? 0xc084fc : 0x818cf8;
    } else {
      // Flanking crystal clusters around the NE Glow Gecko & NW Mushroom alcoves + arch pier bases
      const mode = i % 3;
      if (mode === 0) {
        const a = rng.range(-0.9, 1.4);
        const rad = rng.range(4.2, 6.8);
        cx = 20.5 + Math.cos(a) * rad;
        cz = -7.5 + Math.sin(a) * rad;
        hex = i % 2 === 0 ? 0x34d399 : 0x38bdf8;
      } else if (mode === 1) {
        const a = rng.range(0, Math.PI * 2);
        const rad = rng.range(4.6, 7.6);
        cx = -17.5 + Math.cos(a) * rad;
        cz = -10.5 + Math.sin(a) * rad;
      } else {
        const pier = CAVERN_STATIC_COLLIDERS[i % 6];
        const a = rng.range(0, Math.PI * 2);
        cx = pier.x + Math.cos(a) * (pier.r + 0.55);
        cz = pier.z + Math.sin(a) * (pier.r + 0.55);
      }
    }
    const cy = cavernFloorHeightAt(cx, cz);
    const s = rng.range(0.58, 1.65);
    _e.set(rng.range(-0.34, 0.34), rng.range(0, Math.PI * 2), rng.range(-0.34, 0.34));
    _q.setFromEuler(_e);
    _m4.compose(_pos.set(cx, cy + s * 0.68, cz), _q, _scl.set(s, s * rng.range(0.85, 1.5), s));
    crystalSpires.setMatrixAt(i, _m4);
    crystalSpires.setColorAt(i, _col.setHex(hex));
  }
  crystalSpires.computeBoundingSphere();
  if (crystalSpires.instanceColor) crystalSpires.instanceColor.needsUpdate = true;
  formationsGroup.add(crystalSpires);

  // Embedded glowing crystal-vein shards along arch ribs, wall ribs & geode boulders (1 InstancedMesh!)
  const veinShardGeo = new THREE.OctahedronGeometry(0.55, 0);
  const veinShardMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.88,
  });
  const crystalVeinsInst = new THREE.InstancedMesh(veinShardGeo, veinShardMat, veinShardSpecs.length);
  crystalVeinsInst.name = 'PrismGrotto_CrystalVeins_Inst';
  veinShardSpecs.forEach((v, i) => {
    _e.set(v.rx, v.ry, v.rz);
    _q.setFromEuler(_e);
    _m4.compose(_pos.set(v.x, v.y, v.z), _q, _scl.set(v.sx, v.sy, v.sx));
    crystalVeinsInst.setMatrixAt(i, _m4);
    crystalVeinsInst.setColorAt(i, _col.setHex(v.hex));
  });
  crystalVeinsInst.computeBoundingSphere();
  if (crystalVeinsInst.instanceColor) crystalVeinsInst.instanceColor.needsUpdate = true;
  formationsGroup.add(crystalVeinsInst);

  // Velvety glowing bioluminescent wall moss & lichen cushion clusters (1 InstancedMesh!)
  // Uses low emissive + rich saturated emerald/teal/violet tints so ACES tone mapping preserves 3D depth.
  const mossGeo = new THREE.DodecahedronGeometry(0.4, 1);
  {
    const mp = mossGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < mp.count; i++) {
      const vx = mp.getX(i);
      const vy = mp.getY(i);
      const vz = mp.getZ(i);
      const lump = 1 + Math.sin(vx * 7.2 + vz * 5.8) * 0.18 + Math.cos(vz * 6.4 - vx * 4.5) * 0.14;
      mp.setXYZ(i, vx * 1.25 * lump, vy * 0.52 * lump, vz * 1.1 * lump);
    }
    mossGeo.computeVertexNormals();
  }
  const mossMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    normalMap: mats.organicNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    emissive: '#064e3b',
    emissiveIntensity: 0.24,
    roughness: 0.92,
    metalness: 0.04,
  });
  const mossMax = lowTier ? 40 : 62;
  const wallMossInst = new THREE.InstancedMesh(mossGeo, mossMat, mossMax);
  wallMossInst.name = 'PrismGrotto_WallMoss_Inst';
  const mossPalette = [0x0f766e, 0x059669, 0x115e59, 0x0d9488, 0x5b21b6];
  let mIdx = 0;
  for (let i = 0; i < mossMax; i++) {
    let mx = 0;
    let mz = 0;
    let my = 0;
    let tiltX = 0;
    let tiltZ = 0;
    if (i < Math.floor(mossMax * 0.34)) {
      // Damp velvety moss hugging the Entry Waterfall Grotto walls, boulders & portal flanks (clear of walkway!)
      const side = i % 2 === 0 ? -1 : 1;
      mx = side * rng.range(5.4, 10.6);
      mz = rng.range(13.8, 27.6);
      my = cavernFloorHeightAt(mx, mz) - 0.02;
    } else if (i < Math.floor(mossMax * 0.62)) {
      // Organic lichen nestled tightly right along the outer travertine Crystal Pool collar seam
      const a = rng.range(0, Math.PI * 2);
      const rad = CAVERN_POOL_RADIUS + rng.range(1.9, 3.3);
      mx = CAVERN_POOL_CENTER.x + Math.cos(a) * rad;
      mz = CAVERN_POOL_CENTER.z + Math.sin(a) * rad;
      const shelfY = rad < CAVERN_POOL_RADIUS + 2.8 ? CAVERN_WATER_Y + 0.12 : CAVERN_WATER_Y + 0.02;
      my = Math.max(shelfY, cavernFloorHeightAt(mx, mz)) - 0.04;
    } else if (i < Math.floor(mossMax * 0.84)) {
      // Arch pier bases & flanking partition spurs
      const col = CAVERN_STATIC_COLLIDERS[i % CAVERN_STATIC_COLLIDERS.length];
      const a = rng.range(0, Math.PI * 2);
      mx = col.x + Math.cos(a) * (col.r * 0.95);
      mz = col.z + Math.sin(a) * (col.r * 0.95);
      my = cavernFloorHeightAt(mx, mz) + rng.range(0.1, 1.35);
      tiltX = Math.sin(a) * 0.65;
      tiltZ = -Math.cos(a) * 0.65;
    } else {
      // NW Mushroom Chasm glow moss
      const a = rng.range(0, Math.PI * 2);
      const rad = rng.range(2.8, 9.2);
      mx = -16.5 + Math.cos(a) * rad;
      mz = -9.5 + Math.sin(a) * rad;
      my = cavernFloorHeightAt(mx, mz) - 0.02;
    }
    const s = rng.range(0.55, 1.28);
    _e.set(tiltX, rng.range(0, Math.PI * 2), tiltZ);
    _q.setFromEuler(_e);
    _m4.compose(_pos.set(mx, my, mz), _q, _scl.set(s, s * rng.range(0.75, 1.3), s));
    wallMossInst.setMatrixAt(mIdx, _m4);
    wallMossInst.setColorAt(mIdx, _col.setHex(mz < -8 ? 0x5b21b6 : mossPalette[i % 4]));
    mIdx++;
  }
  wallMossInst.count = mIdx;
  wallMossInst.computeBoundingSphere();
  if (wallMossInst.instanceColor) wallMossInst.instanceColor.needsUpdate = true;
  formationsGroup.add(wallMossInst);

  // Tiny ambient glowing fairy cave-mushrooms clustered around moss patches (2 InstancedMeshes!)
  const miniStemGeo = new THREE.CylinderGeometry(0.032, 0.052, 0.28, 5);
  const miniStemMat = new THREE.MeshStandardMaterial({ color: '#c7d2fe', roughness: 0.72 });
  const miniCapGeo = new THREE.SphereGeometry(0.135, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const miniCapMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#0c4a6e',
    emissiveIntensity: 0.34,
    roughness: 0.38,
  });
  const miniCount = lowTier ? 28 : 46;
  const miniStems = new THREE.InstancedMesh(miniStemGeo, miniStemMat, miniCount);
  const miniCaps = new THREE.InstancedMesh(miniCapGeo, miniCapMat, miniCount);
  miniStems.name = 'PrismGrotto_MiniShroomStems_Inst';
  miniCaps.name = 'PrismGrotto_MiniShroomCaps_Inst';
  const miniPalette = [0x06b6d4, 0xd946ef, 0x10b981, 0x8b5cf6];
  let msIdx = 0;
  for (let i = 0; i < miniCount; i++) {
    const cluster = i % 3;
    let x = 0;
    let z = 0;
    if (cluster === 0) {
      const a = rng.range(0, Math.PI * 2);
      const rad = rng.range(1.8, 8.8);
      x = -15.5 + Math.cos(a) * rad;
      z = -8.5 + Math.sin(a) * rad;
    } else if (cluster === 1) {
      const a = rng.range(0, Math.PI * 2);
      const rad = CAVERN_POOL_RADIUS + rng.range(2.2, 4.4);
      x = CAVERN_POOL_CENTER.x + Math.cos(a) * rad;
      z = CAVERN_POOL_CENTER.z + Math.sin(a) * rad;
    } else {
      x = (i % 2 === 0 ? -1 : 1) * rng.range(3.8, 8.8);
      z = rng.range(15.5, 25.5);
    }
    if (Math.hypot(x, z) > CAVERN_PLAYABLE_RADIUS - 1.5) continue;
    const y = cavernFloorHeightAt(x, z);
    const s = rng.range(0.65, 1.55);
    const leanX = rng.range(-0.18, 0.18);
    const leanZ = rng.range(-0.18, 0.18);
    _e.set(leanX, rng.range(0, Math.PI * 2), leanZ);
    _q.setFromEuler(_e);
    _m4.compose(_pos.set(x, y + 0.13 * s, z), _q, _scl.setScalar(s));
    miniStems.setMatrixAt(msIdx, _m4);
    _m4.compose(_pos.set(x + leanZ * 0.16, y + 0.25 * s, z - leanX * 0.16), _q, _scl.setScalar(s));
    miniCaps.setMatrixAt(msIdx, _m4);
    miniCaps.setColorAt(msIdx, _col.setHex(miniPalette[i % miniPalette.length]));
    msIdx++;
  }
  miniStems.count = msIdx;
  miniCaps.count = msIdx;
  miniStems.computeBoundingSphere();
  miniCaps.computeBoundingSphere();
  if (miniCaps.instanceColor) miniCaps.instanceColor.needsUpdate = true;
  formationsGroup.add(miniStems, miniCaps);
  group.add(formationsGroup);

  // =========================================================================
  // 8. Explorer Hanging Rope-Lantern Posts (Warm Sightline Contrast, 7 Draws!)
  // =========================================================================
  const lanternsGroup = new THREE.Group();
  lanternsGroup.name = 'PrismGrotto_ExplorerLanterns';
  const lCount = CAVERN_LANTERN_POSTS.length;

  const postMat = new THREE.MeshStandardMaterial({
    color: '#4e3828',
    roughness: 0.88,
    metalness: 0.08,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#232634',
    roughness: 0.45,
    metalness: 0.72,
  });
  const lanternCoreMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const lanternBounceMat = new THREE.MeshBasicMaterial({
    map: mats.glowHaloMap,
    color: '#ffffff',
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const postInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.1, 1, 6), postMat, lCount);
  postInst.name = 'PrismGrotto_LanternPosts_Inst';
  const armInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.036, 0.045, 0.82, 5), postMat, lCount);
  armInst.name = 'PrismGrotto_LanternArms_Inst';
  const cairnInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.34, 0.26, 6), rockMat, lCount);
  cairnInst.name = 'PrismGrotto_LanternCairns_Inst';
  const bounceInst = new THREE.InstancedMesh(
    new THREE.CircleGeometry(2.85, 16).rotateX(-Math.PI / 2),
    lanternBounceMat,
    lCount,
  );
  bounceInst.name = 'PrismGrotto_LanternFloorPools_Inst';

  // Flared iron lantern hood + hanging rope stem (leaves glowing amber crystal bulb fully visible below!)
  const hoodGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.04, 0.09),
      new THREE.Vector2(0.18, 0.09),
      new THREE.Vector2(0.23, 0.13),
      new THREE.Vector2(0.08, 0.21),
      new THREE.Vector2(0.022, 0.22),
      new THREE.Vector2(0.018, 0.36),
    ],
    6,
  );
  const lanternCagesInst = new THREE.InstancedMesh(hoodGeo, ironMat, lCount);
  lanternCagesInst.name = 'PrismGrotto_LanternHoods_Inst';
  lanternCagesInst.frustumCulled = false;

  const lanternCoresInst = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.155, 0),
    lanternCoreMat,
    lCount,
  );
  lanternCoresInst.name = 'PrismGrotto_LanternCores_Inst';
  lanternCoresInst.frustumCulled = false;

  const haloPosArr = new Float32Array(lCount * 3);
  const haloColArr = new Float32Array(lCount * 3);
  const lanternAnchors: CavernLanternAnchor[] = [];

  CAVERN_LANTERN_POSTS.forEach((lp, i) => {
    const fy = cavernFloorHeightAt(lp.x, lp.z);
    const armDirX = Math.cos(lp.yaw);
    const armDirZ = Math.sin(lp.yaw);

    // Slight rustic explorer lean
    _e.set(0, -lp.yaw, 0.05);
    _q.setFromEuler(_e);
    _m4.compose(_pos.set(lp.x, fy + lp.height * 0.5 - 0.08, lp.z), _q, _scl.set(1, lp.height, 1));
    postInst.setMatrixAt(i, _m4);

    // Cross-arm extending inward toward the sightline path
    _e.set(0, -lp.yaw, Math.PI / 2 - 0.12);
    _q.setFromEuler(_e);
    _m4.compose(
      _pos.set(lp.x + armDirX * 0.34, fy + lp.height - 0.16, lp.z + armDirZ * 0.34),
      _q,
      _scl.set(1, 1, 1),
    );
    armInst.setMatrixAt(i, _m4);

    // Small rock cairn anchoring the post into wet cave slate
    _q.identity();
    _m4.compose(_pos.set(lp.x, fy + 0.05, lp.z), _q, _scl.set(1, 1, 1));
    cairnInst.setMatrixAt(i, _m4);

    // Warm additive bounce pool on the damp floor beneath the hanging lantern
    const ax = lp.x + armDirX * 0.68;
    const az = lp.z + armDirZ * 0.68;
    const ay = fy + lp.height - 0.22;
    _m4.compose(_pos.set(ax, cavernFloorHeightAt(ax, az) + 0.055, az), _q, _scl.set(1, 1, 1));
    bounceInst.setMatrixAt(i, _m4);
    bounceInst.setColorAt(i, _col.setHex(lp.glowHex));

    lanternCoresInst.setColorAt(i, _col.setHex(lp.glowHex));
    haloPosArr[i * 3] = ax;
    haloPosArr[i * 3 + 1] = ay - 0.32;
    haloPosArr[i * 3 + 2] = az;
    haloColArr[i * 3] = _col.r;
    haloColArr[i * 3 + 1] = _col.g;
    haloColArr[i * 3 + 2] = _col.b;

    lanternAnchors.push({ x: ax, y: ay, z: az, yaw: lp.yaw, phase: i * 1.13, baseHex: lp.glowHex });
  });

  postInst.computeBoundingSphere();
  armInst.computeBoundingSphere();
  cairnInst.computeBoundingSphere();
  bounceInst.computeBoundingSphere();
  if (bounceInst.instanceColor) bounceInst.instanceColor.needsUpdate = true;
  if (lanternCoresInst.instanceColor) lanternCoresInst.instanceColor.needsUpdate = true;

  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPosArr, 3));
  haloGeo.setAttribute('color', new THREE.BufferAttribute(haloColArr, 3));
  const haloMat = new THREE.PointsMaterial({
    size: 3.1,
    map: mats.glowHaloMap,
    vertexColors: true,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const lanternHaloPoints = new THREE.Points(haloGeo, haloMat);
  lanternHaloPoints.name = 'PrismGrotto_LanternHalos_Pts';
  lanternHaloPoints.frustumCulled = false;

  lanternsGroup.add(
    postInst,
    armInst,
    cairnInst,
    bounceInst,
    lanternCagesInst,
    lanternCoresInst,
    lanternHaloPoints,
  );
  group.add(lanternsGroup);
  dynamicRoots.push(lanternCagesInst, lanternCoresInst, lanternHaloPoints);

  // =========================================================================
  // 9. 3 Bioluminescent Bouncy Cave-Shrooms ascending to Crystal Bat's Summit
  // =========================================================================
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

  // =========================================================================
  // 10. Southern Return Waterfall Portal Arch (leads back to Rainbow Cove!)
  // =========================================================================
  const returnPortal = buildCrystalPortalArch('PrismGrotto_ReturnPortal', 0x38bdf8, 0xc084fc);
  returnPortal.root.position.set(
    CAVERN_RETURN_PORTAL_COORDS.x,
    cavernFloorHeightAt(CAVERN_RETURN_PORTAL_COORDS.x, CAVERN_RETURN_PORTAL_COORDS.z),
    CAVERN_RETURN_PORTAL_COORDS.z,
  );
  returnPortal.root.rotation.y = Math.PI; // Faces North (-Z) into the cavern!
  group.add(returnPortal.root);
  dynamicRoots.push(returnPortal.outerHalo);

  // =========================================================================
  // 11. Drifting Bioluminescent Cavern Spores + Entry Skylight Dust Motes
  // =========================================================================
  const sporeCount = lowTier ? 54 : 96;
  const skylightMoteCount = lowTier ? 14 : 24;
  const sporePositions = new Float32Array(sporeCount * 3);
  const sporeBaseOffsets = new Float32Array(sporeCount * 3);
  const sporeSpeeds = new Float32Array(sporeCount);
  const sporeColors = new Float32Array(sporeCount * 3);
  const sporePalette = [0xc084fc, 0x67e8f9, 0x34d399, 0xf0abfc];
  for (let i = 0; i < sporeCount; i++) {
    let sx = 0;
    let sy = 0;
    let sz = 0;
    if (i < skylightMoteCount) {
      // Bright sunlit/twilight motes lazily drifting inside the Entry skylight shaft
      const a = rng.range(0, Math.PI * 2);
      const rad = Math.sqrt(rng.next()) * 3.8;
      sx = CAVERN_SKYLIGHT_COORDS.x + Math.cos(a) * rad;
      sy = rng.range(1.4, skyCeilY - 1.5);
      sz = CAVERN_SKYLIGHT_COORDS.z - 0.6 + Math.sin(a) * rad;
      cTmp.setHex(i % 2 === 0 ? 0xe0f2fe : 0xbae6fd);
    } else {
      const a = rng.range(0, Math.PI * 2);
      const rad = Math.sqrt(rng.next()) * (CAVERN_PLAYABLE_RADIUS - 2);
      sx = Math.cos(a) * rad;
      sy = rng.range(0.9, 10.8);
      sz = Math.sin(a) * rad;
      cTmp.setHex(sporePalette[i % sporePalette.length]);
    }
    sporeBaseOffsets[i * 3] = sx;
    sporeBaseOffsets[i * 3 + 1] = sy;
    sporeBaseOffsets[i * 3 + 2] = sz;
    sporePositions[i * 3] = sx;
    sporePositions[i * 3 + 1] = sy;
    sporePositions[i * 3 + 2] = sz;
    sporeSpeeds[i] = rng.range(0.55, 1.35);
    sporeColors[i * 3] = cTmp.r;
    sporeColors[i * 3 + 1] = cTmp.g;
    sporeColors[i * 3 + 2] = cTmp.b;
  }
  const sporeGeo = new THREE.BufferGeometry();
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePositions, 3));
  sporeGeo.setAttribute('color', new THREE.BufferAttribute(sporeColors, 3));
  const sporeMat = new THREE.PointsMaterial({
    size: 0.34,
    map: mats.particleSprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sporePoints = new THREE.Points(sporeGeo, sporeMat);
  sporePoints.name = 'PrismGrotto_BioluminescentSpores';
  sporePoints.frustumCulled = false;
  group.add(sporePoints);
  dynamicRoots.push(sporePoints);

  const rig: PrismGrottoRig = {
    root: group,
    returnPortal,
    poolWaterMat,
    poolRippleRing,
    skylightShaftMat,
    entryWaterfallMat,
    waterDripsInst,
    dripRipplesInst,
    dripEmitters,
    lanternCagesInst,
    lanternCoresInst,
    lanternHaloPoints,
    lanternAnchors,
    veinMaterials,
    sporePoints,
    sporeBaseOffsets,
    sporeSpeeds,
    floatingPrismCrystals,
  };

  // Seed initial animated instance matrices at t = 0 before first frame
  animatePrismGrottoRig(rig, 0);

  return {
    group,
    rig,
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
  rig.poolWaterMat.uniforms.uTime.value = timeSec;
  rig.skylightShaftMat.uniforms.uTime.value = timeSec;
  rig.entryWaterfallMat.uniforms.uTime.value = timeSec;

  // Ambient central pool breathing halo
  const ripplePulse = 0.88 + Math.sin(timeSec * 1.65) * 0.14;
  rig.poolRippleRing.scale.setScalar(ripplePulse);
  (rig.poolRippleRing.material as THREE.MeshBasicMaterial).opacity =
    0.22 + Math.sin(timeSec * 1.65) * 0.08;

  // Subtle living mineral-vein crystal pulse along arch ribs
  for (let i = 0; i < rig.veinMaterials.length; i++) {
    const base = i === 2 ? 0.92 : i === 1 ? 0.72 : 0.84;
    rig.veinMaterials[i].emissiveIntensity = base + Math.sin(timeSec * 1.35 + i * 1.4) * 0.16;
  }

  // Pooled ceiling water drips detaching from stalactite tips & spawning expanding ripple rings
  const drips = rig.dripEmitters;
  for (let i = 0; i < drips.length; i++) {
    const em = drips[i];
    const u = ((timeSec / em.period + em.phase) % 1 + 1) % 1;

    if (u < 0.12) {
      // Droplet swelling at the stalactite tip
      const grow = u / 0.12;
      _q.identity();
      _m4.compose(
        _pos.set(em.x, em.tipY - grow * 0.12, em.z),
        _q,
        _scl.set(0.6 + grow * 0.55, 0.8 + grow * 0.9, 0.6 + grow * 0.55),
      );
      rig.waterDripsInst.setMatrixAt(i, _m4);
      _m4.compose(_pos.set(em.x, CAVERN_WATER_Y + 0.032, em.z), _q, _scl.setScalar(0.001));
      rig.dripRipplesInst.setMatrixAt(i, _m4);
      rig.dripRipplesInst.setColorAt(i, _col.setRGB(0, 0, 0));
    } else if (u < 0.48) {
      // Gravity-accelerated glistening teardrop streak falling straight to CAVERN_WATER_Y
      const ft = (u - 0.12) / 0.36;
      const y = em.tipY - (em.tipY - CAVERN_WATER_Y) * (ft * ft);
      _q.identity();
      _m4.compose(
        _pos.set(em.x, y, em.z),
        _q,
        _scl.set(0.95 - ft * 0.25, 1.55 + ft * 2.4, 0.95 - ft * 0.25),
      );
      rig.waterDripsInst.setMatrixAt(i, _m4);
      _m4.compose(_pos.set(em.x, CAVERN_WATER_Y + 0.032, em.z), _q, _scl.setScalar(0.001));
      rig.dripRipplesInst.setMatrixAt(i, _m4);
      rig.dripRipplesInst.setColorAt(i, _col.setRGB(0, 0, 0));
    } else {
      // Expanding additive water ripple ring fading smoothly across the Crystal Pool
      const rt = (u - 0.48) / 0.52;
      _q.identity();
      if (rt < 0.18) {
        // Tiny upward splash crown bead on impact
        const bt = rt / 0.18;
        const by = CAVERN_WATER_Y + Math.sin(bt * Math.PI) * 0.38;
        const bs = 1.0 - bt * 0.45;
        _m4.compose(_pos.set(em.x, by, em.z), _q, _scl.set(bs, bs * 1.3, bs));
      } else {
        _m4.compose(_pos.set(em.x, CAVERN_WATER_Y - 1.0, em.z), _q, _scl.setScalar(0.001));
      }
      rig.waterDripsInst.setMatrixAt(i, _m4);

      const radius = 0.22 + (1 - Math.pow(1 - rt, 1.85)) * 2.05;
      const fade = Math.pow(1 - rt, 1.45);
      _m4.compose(_pos.set(em.x, CAVERN_WATER_Y + 0.035, em.z), _q, _scl.set(radius, 1, radius));
      rig.dripRipplesInst.setMatrixAt(i, _m4);
      rig.dripRipplesInst.setColorAt(i, _col.setRGB(0.68 * fade, 0.96 * fade, 1.0 * fade));
    }
  }
  rig.waterDripsInst.instanceMatrix.needsUpdate = true;
  rig.dripRipplesInst.instanceMatrix.needsUpdate = true;
  if (rig.dripRipplesInst.instanceColor) rig.dripRipplesInst.instanceColor.needsUpdate = true;

  // Gentle draft sway & warm flicker on the 10 explorer hanging rope-lanterns
  const haloPos = rig.lanternHaloPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
  const hArr = haloPos.array as Float32Array;
  const anchors = rig.lanternAnchors;
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    const sway = Math.sin(timeSec * 1.45 + a.phase) * 0.11;
    const swayZ = Math.cos(timeSec * 1.12 + a.phase * 1.3) * 0.07;
    const drop = 0.34;
    const lx = a.x + Math.sin(sway) * drop;
    const ly = a.y - Math.cos(sway) * drop;
    const lz = a.z + Math.sin(swayZ) * drop;
    const flicker = 0.92 + Math.sin(timeSec * 6.2 + a.phase * 2.7) * 0.08;

    _e.set(swayZ, -a.yaw, sway);
    _q.setFromEuler(_e);
    _m4.compose(_pos.set(lx, ly + 0.04, lz), _q, _scl.set(1, 1, 1));
    rig.lanternCagesInst.setMatrixAt(i, _m4);

    _m4.compose(_pos.set(lx, ly, lz), _q, _scl.set(flicker * 0.94, flicker * 1.28, flicker * 0.94));
    rig.lanternCoresInst.setMatrixAt(i, _m4);

    hArr[i * 3] = lx;
    hArr[i * 3 + 1] = ly;
    hArr[i * 3 + 2] = lz;
  }
  rig.lanternCagesInst.instanceMatrix.needsUpdate = true;
  rig.lanternCoresInst.instanceMatrix.needsUpdate = true;
  haloPos.needsUpdate = true;

  // Orbiting amethyst prism crystals over the Northern Legendary Altar
  for (let i = 0; i < rig.floatingPrismCrystals.length; i++) {
    const gem = rig.floatingPrismCrystals[i];
    const phase = timeSec * 1.45 + i * (Math.PI * 0.5);
    gem.position.y = 3.9 + Math.sin(phase) * 0.42;
    gem.rotation.y = timeSec * 1.1 + i;
  }

  // Drifting bioluminescent cavern spores & Entry skylight dust motes
  const posAttr = rig.sporePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const base = rig.sporeBaseOffsets;
  const spd = rig.sporeSpeeds;
  for (let i = 0; i < spd.length; i++) {
    const i3 = i * 3;
    const s = spd[i];
    arr[i3] = base[i3] + Math.sin(timeSec * 0.55 * s + i) * 1.15;
    arr[i3 + 1] = base[i3 + 1] + Math.sin(timeSec * 0.72 * s + i * 0.7) * 0.62;
    arr[i3 + 2] = base[i3 + 2] + Math.cos(timeSec * 0.48 * s + i * 1.3) * 1.15;
  }
  posAttr.needsUpdate = true;
}
