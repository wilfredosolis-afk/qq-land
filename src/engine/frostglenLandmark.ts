import * as THREE from 'three';
import { SeededRNG } from '../game/rng';
import {
  FROSTGLEN_BERRY_SPOTS,
  FROSTGLEN_COORDS,
  FROSTGLEN_KIOSK_COORDS,
  FROSTGLEN_POLAR_BEAR_COORDS,
  FROSTGLEN_POND_COORDS,
  FROSTGLEN_POND_ICE_Y,
  FROSTGLEN_POND_RADIUS,
  FROSTGLEN_RADIUS,
  PLAYABLE_RADIUS,
  groundHeightAt,
} from '../game/terrain';
import type { WorldMaterials } from './textures';

export interface PenguinVendorRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  waveFlipper: THREE.Group;
  coneFlipper: THREE.Group;
  celebrateTimer: number;
}

export interface FrostberryRuntime {
  id: string;
  x: number;
  y: number;
  z: number;
  group: THREE.Group;
  cluster: THREE.Group;
  ring: THREE.Mesh;
  halo: THREE.Sprite;
  collected: boolean;
}

export interface FrostglenWinterRig {
  root: THREE.Group;
  kioskDetailGroup: THREE.Group;
  kioskPos: { x: number; y: number; z: number; yaw: number };
  kioskServePoint: { x: number; y: number; z: number };
  roofConeSign: THREE.Group;
  penguin: PenguinVendorRig;
  berryRuntimes: FrostberryRuntime[];
  setCollectedBerries: (collectedIds: readonly string[]) => void;
  snowPoints: THREE.Points;
  snowBaseOffsets: Float32Array;
  snowSpeeds: Float32Array;
  colliders: { x: number; z: number; r: number }[];
  exclusions: { x: number; z: number; r: number }[];
}

/**
 * Generates a crisp pastel mint-and-berry striped ice-cream awning canvas texture.
 */
function createStripedAwningTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const stripes = 8;
  const sw = canvas.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#7fe5d8' : '#ff99b8';
    ctx.fillRect(i * sw, 0, sw, canvas.height);
    // Subtle cream piping accent down each seam
    ctx.fillStyle = '#fff9f0';
    ctx.fillRect(i * sw, 0, 3, canvas.height);
  }
  // Scalloped snow-frost trim along bottom hem
  ctx.fillStyle = '#f8fdff';
  ctx.fillRect(0, canvas.height - 14, canvas.width, 14);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Generates a charming wooden menu chalkboard sign for Chef Pippin's Frost Scoops.
 */
function createIceCreamMenuTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  // Chalkboard slate fill + warm wood frame
  ctx.fillStyle = '#182b34';
  ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = '#9b6b43';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 306);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#7fe5d8';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText("PIPPIN'S", 128, 56);
  ctx.fillStyle = '#ffb3c9';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('FROST SCOOPS', 128, 88);

  // Decorative divider
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(34, 108);
  ctx.lineTo(222, 108);
  ctx.stroke();

  const flavors: [string, string][] = [
    ['Aurora Mint', '#7fe5d8'],
    ['Glacier Berry', '#93c5fd'],
    ['Solar Vanilla', '#fef08a'],
    ['Berry Swirl', '#f9a8d4'],
  ];
  flavors.forEach(([label, color], i) => {
    const y = 148 + i * 36;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(46, y - 6, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4f8fb';
    ctx.font = '600 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, 66, y);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('FREE FOR QQ KEEPERS!', 128, 294);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Sculpted Waffle Cone + Colorful Ice Cream Scoops builder (used both for Chef Pippin's handheld
 * treat and scaled up as the giant rotating roof beacon!).
 */
function buildSculptedIceCreamCone(
  waffleMat: THREE.Material,
  scoopMats: THREE.Material[],
  cherryMat: THREE.Material,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  // Crisp tapered waffle cone pointing downward
  const coneGeo = new THREE.ConeGeometry(0.16, 0.44, 14);
  coneGeo.rotateX(Math.PI);
  const cone = new THREE.Mesh(coneGeo, waffleMat);
  cone.position.y = 0.22;

  // Rim collar
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.022, 8, 16), waffleMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.43;
  g.add(cone, rim);

  // Stacked scoops + delicate melted-scoop frill dollops
  const scoopOffsets: [number, number, number, number][] =
    scoopMats.length >= 3
      ? [
          [-0.075, 0.51, 0.03, 0.145],
          [0.08, 0.52, -0.02, 0.142],
          [0, 0.67, 0, 0.14],
        ]
      : [
          [0, 0.5, 0, 0.155],
          [0, 0.66, 0, 0.132],
        ];
  const scoopGeo = new THREE.SphereGeometry(1, 14, 12);
  scoopOffsets.forEach(([sx, sy, sz, sr], i) => {
    const mat = scoopMats[i % scoopMats.length];
    const scoop = new THREE.Mesh(scoopGeo, mat);
    scoop.position.set(sx, sy, sz);
    scoop.scale.set(sr, sr * 0.92, sr);
    g.add(scoop);
  });

  // Glossy cherry crowning the top scoop
  const topY = scoopOffsets[scoopOffsets.length - 1][1] + 0.145;
  const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), cherryMat);
  cherry.position.set(0, topY, 0);
  g.add(cherry);

  return g;
}

/**
 * Builds "Chef Pippin" — an adorable, plump animated Emperor/Adelie Penguin ice cream vendor
 * wearing a striped bow tie & paper soda-jerk cap behind the Frostglen Kiosk counter!
 */
function buildPenguinIceCreamVendor(
  waffleMat: THREE.Material,
  scoopMats: THREE.Material[],
  cherryMat: THREE.Material,
): PenguinVendorRig {
  const root = new THREE.Group();
  root.name = 'Frostglen_ChefPippinVendor';
  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'Frostglen_ChefPippinBody';
  root.add(bodyPivot);

  const tuxBlackMat = new THREE.MeshStandardMaterial({
    color: 0x1b2530,
    roughness: 0.42,
    metalness: 0.06,
  });
  const bellyWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf7fbff,
    roughness: 0.58,
    metalness: 0.02,
  });
  const cheekGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.18,
    roughness: 0.52,
  });
  const beakMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.28,
    metalness: 0.06,
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f1318, roughness: 0.08 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bowtieMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    roughness: 0.45,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xfffdf8,
    roughness: 0.65,
  });
  const capStripeMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    roughness: 0.48,
  });

  // Plump sculpted penguin torso (LatheGeometry pear silhouette)
  const bodyPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.24, 0.06),
    new THREE.Vector2(0.32, 0.28),
    new THREE.Vector2(0.28, 0.56),
    new THREE.Vector2(0.21, 0.76),
    new THREE.Vector2(0.01, 0.84),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(bodyPts, 18), tuxBlackMat);
  torso.position.y = 0.08;
  torso.castShadow = true;

  // Glossy snow-white penguin belly front
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.255, 16, 14), bellyWhiteMat);
  belly.scale.set(0.92, 1.32, 0.64);
  belly.position.set(0, 0.46, 0.15);

  // Cute jaunty bow tie on chest
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, 0.78, 0.21);
  const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 8), bowtieMat);
  bowL.rotation.z = -Math.PI / 2;
  bowL.position.x = -0.05;
  const bowR = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 8), bowtieMat);
  bowR.rotation.z = Math.PI / 2;
  bowR.position.x = 0.05;
  const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), bowtieMat);
  bowGroup.add(bowL, bowR, bowKnot);

  // Webbed orange penguin feet
  [-1, 1].forEach((side) => {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), beakMat);
    foot.scale.set(0.95, 0.34, 1.45);
    foot.position.set(side * 0.13, 0.04, 0.08);
    bodyPivot.add(foot);
  });

  // Sculpted Penguin Head (+Z faces forward toward customers!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.96, 0.02);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.225, 18, 16), tuxBlackMat);
  head.scale.set(1.02, 0.96, 1.0);
  head.castShadow = true;

  // White face heart-mask + golden Emperor cheek patches
  [-1, 1].forEach((side) => {
    const facePatch = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), bellyWhiteMat);
    facePatch.scale.set(0.86, 1.0, 0.68);
    facePatch.position.set(side * 0.072, -0.015, 0.155);
    headGroup.add(facePatch);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), cheekGoldMat);
    cheek.scale.set(0.85, 0.92, 0.55);
    cheek.position.set(side * 0.145, -0.048, 0.115);
    headGroup.add(cheek);

    // Expressive glossy penguin eyes
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), eyeMat);
    eye.position.set(side * 0.088, 0.035, 0.195);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), glintMat);
    glint.position.set(side * 0.078, 0.048, 0.228);
    headGroup.add(eye, glint);
  });

  // Sculpted rounded penguin beak (upper + lower curve, zero sharp boxiness)
  const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.064, 0.17, 12), beakMat);
  upperBeak.rotation.x = Math.PI / 2 + 0.12;
  upperBeak.scale.set(1.12, 1.0, 0.72);
  upperBeak.position.set(0, -0.02, 0.265);
  const lowerBeak = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), beakMat);
  lowerBeak.scale.set(0.95, 0.55, 1.35);
  lowerBeak.position.set(0, -0.05, 0.23);

  // Jaunty vintage ice-cream parlor soda-jerk paper cap!
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0.215, -0.01);
  capGroup.rotation.set(-0.14, 0, -0.08);
  const capBody = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.165, 0.14, 16), capMat);
  capBody.scale.set(0.75, 1.0, 1.28);
  const capTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.17, 0.035, 16), capStripeMat);
  capTrim.scale.set(0.76, 1.0, 1.29);
  capTrim.position.y = -0.052;
  capGroup.add(capBody, capTrim);

  headGroup.add(head, upperBeak, lowerBeak, capGroup);

  // Right flipper (waving cheerfully at approaching Keepers!)
  const waveFlipper = new THREE.Group();
  waveFlipper.position.set(-0.27, 0.68, 0.04);
  const flipGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const rightWing = new THREE.Mesh(flipGeo, tuxBlackMat);
  rightWing.scale.set(0.42, 1.95, 0.72);
  rightWing.position.set(-0.04, -0.14, 0.02);
  waveFlipper.add(rightWing);
  waveFlipper.rotation.z = 2.25;

  // Left flipper holding a fresh sculpted double-scoop ice cream cone!
  const coneFlipper = new THREE.Group();
  coneFlipper.position.set(0.27, 0.66, 0.06);
  const leftWing = new THREE.Mesh(flipGeo, tuxBlackMat);
  leftWing.scale.set(0.42, 1.85, 0.72);
  leftWing.position.set(0.04, -0.1, 0.06);
  leftWing.rotation.x = -0.75;
  leftWing.rotation.z = -0.45;
  const heldCone = buildSculptedIceCreamCone(waffleMat, scoopMats.slice(0, 2), cherryMat, 0.56);
  heldCone.position.set(0.1, -0.14, 0.24);
  heldCone.rotation.x = 0.2;
  coneFlipper.add(leftWing, heldCone);

  bodyPivot.add(torso, belly, bowGroup, headGroup, waveFlipper, coneFlipper);

  return {
    root,
    bodyPivot,
    headGroup,
    waveFlipper,
    coneFlipper,
    celebrateTimer: 0,
  };
}

/**
 * Builds the complete North-West Frostglen Winter Biome landmark:
 *  - Terrain-conforming feathered sparkling Snow Blanket (1 draw call!)
 *  - Frozen Crystal Skating Pond + glacier crystal outcrops
 *  - 18 Snow-Capped Alpine Spruce Pines (4 InstancedMesh draw calls!)
 *  - Storybook Welcome Snowman & warm Nordic trail lanterns
 *  - Chef Pippin's Penguin Ice Cream Kiosk with giant rotating waffle cone roof sign & animated vendor
 *  - Local gentle falling snowfield (distance-culled for 60fps on iPad!)
 */
export function buildFrostglenWinterRig(
  seedNum: number,
  mats: WorldMaterials,
): FrostglenWinterRig {
  const root = new THREE.Group();
  root.name = 'Frostglen_WinterLandmark';
  const rng = new SeededRNG(seedNum + 613);
  const colliders: { x: number; z: number; r: number }[] = [];
  const exclusions: { x: number; z: number; r: number }[] = [];

  // Shared winter materials (compiled once, iPad-friendly!)
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf2f9ff,
    roughness: 0.72,
    metalness: 0.04,
  });
  const icePondMat = mats.lightweightPbr
    ? new THREE.MeshStandardMaterial({
        color: 0xc8f0ff,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.16,
        roughness: 0.09,
        metalness: 0.26,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0xd0f3ff,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.16,
        roughness: 0.06,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      });
  const glacierCrystalMat = new THREE.MeshStandardMaterial({
    color: 0xbaf2ff,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.42,
    roughness: 0.14,
    metalness: 0.2,
    transparent: true,
    opacity: 0.86,
  });
  const frostTimberMat = new THREE.MeshStandardMaterial({
    color: 0x865d3d,
    map: mats.woodBark.map ?? null,
    roughness: 0.8,
  });
  const creamWallMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fa,
    roughness: 0.82,
  });
  const mintTrimMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    roughness: 0.44,
    metalness: 0.06,
  });
  const waffleMat = new THREE.MeshStandardMaterial({
    color: 0xdfa255,
    roughness: 0.68,
    metalness: 0.04,
  });
  const scoopMintMat = new THREE.MeshStandardMaterial({
    color: 0x7ef2dc,
    emissive: 0x14b8a6,
    emissiveIntensity: 0.14,
    roughness: 0.42,
  });
  const scoopBerryMat = new THREE.MeshStandardMaterial({
    color: 0xffa6c4,
    emissive: 0xec4899,
    emissiveIntensity: 0.12,
    roughness: 0.42,
  });
  const scoopVanillaMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xfde047,
    emissiveIntensity: 0.1,
    roughness: 0.45,
  });
  const scoopGlacierMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    emissive: 0x3b82f6,
    emissiveIntensity: 0.16,
    roughness: 0.4,
  });
  const cherryMat = new THREE.MeshStandardMaterial({
    color: 0xef233c,
    emissive: 0x991b1b,
    emissiveIntensity: 0.22,
    roughness: 0.14,
    metalness: 0.1,
  });
  const warmBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff7cc,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.55,
    roughness: 0.2,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe0f7ff,
    roughness: 0.08,
    metalness: 0.18,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  // ---------------------------------------------------------------------------
  // 1. Sparkling Frozen Crystal Skating Pond + Glacier Spires
  // (Snow ground is blended per-pixel directly in the terrain shader — ZERO grass clipping!)
  // ---------------------------------------------------------------------------
  const pondY = FROSTGLEN_POND_ICE_Y;
  const pondMesh = new THREE.Mesh(new THREE.CircleGeometry(FROSTGLEN_POND_RADIUS + 0.35, 36), icePondMat);
  pondMesh.rotation.x = -Math.PI / 2;
  pondMesh.position.set(FROSTGLEN_POND_COORDS.x, pondY, FROSTGLEN_POND_COORDS.z);
  pondMesh.receiveShadow = true;
  root.add(pondMesh);

  // Soft snowdrift bank collar wrapping around the pond rim so the ice sheet meets surrounding slopes cleanly
  const pondRim = new THREE.Mesh(new THREE.TorusGeometry(FROSTGLEN_POND_RADIUS + 0.35, 0.52, 8, 36), snowMat);
  pondRim.rotation.x = Math.PI / 2;
  pondRim.scale.set(1, 1, 0.42);
  pondRim.position.set(FROSTGLEN_POND_COORDS.x, pondY - 0.02, FROSTGLEN_POND_COORDS.z);
  root.add(pondRim);
  exclusions.push({ x: FROSTGLEN_POND_COORDS.x, z: FROSTGLEN_POND_COORDS.z, r: 9.8 });

  // Sculpted glowing glacier crystal outcrops & snow boulders along the pond edge (2 InstancedMesh calls instead of 18!)
  const spireGeo = new THREE.ConeGeometry(0.45, 2.2, 6);
  const boulderGeo = new THREE.DodecahedronGeometry(0.95, 1);
  const spireInst = new THREE.InstancedMesh(spireGeo, glacierCrystalMat, 12);
  const boulderInst = new THREE.InstancedMesh(boulderGeo, snowMat, 6);
  {
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.45;
      const dist = 8.4 + (i % 2) * 0.9;
      const cx = FROSTGLEN_POND_COORDS.x + Math.cos(a) * dist;
      const cz = FROSTGLEN_POND_COORDS.z + Math.sin(a) * dist;
      const cy = groundHeightAt(cx, cz, seedNum);
      const hScale = 0.85 + (i % 3) * 0.34;

      e.set((i % 2 === 0 ? 1 : -1) * 0.14, a, 0.12);
      q.setFromEuler(e);
      m4.compose(pos.set(cx, cy + 0.85 * hScale, cz), q, scl.set(0.85, hScale, 0.85));
      spireInst.setMatrixAt(i * 2, m4);

      e.set(0.24, a + 1.1, -0.32);
      q.setFromEuler(e);
      m4.compose(pos.set(cx + 0.38, cy + 0.48 * hScale, cz + 0.22), q, scl.set(0.58, hScale * 0.62, 0.58));
      spireInst.setMatrixAt(i * 2 + 1, m4);

      q.identity();
      m4.compose(pos.set(cx - 0.22, cy + 0.18, cz - 0.12), q, scl.set(1.05, 0.52, 0.92));
      boulderInst.setMatrixAt(i, m4);

      colliders.push({ x: cx, z: cz, r: 0.9 });
    }
    spireInst.computeBoundingSphere();
    boulderInst.computeBoundingSphere();
  }
  root.add(spireInst, boulderInst);

  // ---------------------------------------------------------------------------
  // 3. Chef Pippin's Penguin Ice Cream Kiosk House (facing SE toward the NW trail!)
  // ---------------------------------------------------------------------------
  const kx = FROSTGLEN_KIOSK_COORDS.x;
  const kz = FROSTGLEN_KIOSK_COORDS.z;
  const ky = groundHeightAt(kx, kz, seedNum);
  const kYaw = Math.atan2(-kx, -kz); // +Z front faces cleanly toward Sanctuary & NW approach trail!

  const kioskGroup = new THREE.Group();
  kioskGroup.position.set(kx, ky, kz);
  kioskGroup.rotation.y = kYaw;

  // Elevated frosted stone & timber deck foundation
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.36, 4.4), frostTimberMat);
  deck.position.y = 0.18;
  deck.receiveShadow = true;
  deck.castShadow = true;
  kioskGroup.add(deck);

  const frontStep = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.2, 0.85), frostTimberMat);
  frontStep.position.set(0, 0.1, 2.5);
  kioskGroup.add(frontStep);

  // Cozy lower half-walls (open front serving window!) + back & side walls
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.7, 0.26), creamWallMat);
  backWall.position.set(0, 1.7, -1.65);
  backWall.castShadow = true;
  const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.7, 3.2), creamWallMat);
  sideWallL.position.set(-2.1, 1.7, -0.05);
  sideWallL.castShadow = true;
  const sideWallR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.7, 3.2), creamWallMat);
  sideWallR.position.set(2.1, 1.7, -0.05);
  sideWallR.castShadow = true;

  // Lower front serving counter wall + mint counter ledge
  const counterBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.12, 0.42), creamWallMat);
  counterBase.position.set(0, 0.92, 1.48);
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.14, 0.78), mintTrimMat);
  counterTop.position.set(0, 1.52, 1.55);

  // 4 Timber corner posts framing the open serving counter
  const postGeo = new THREE.BoxGeometry(0.24, 2.85, 0.24);
  [
    [-2.12, 1.55],
    [2.12, 1.55],
    [-2.12, -1.65],
    [2.12, -1.65],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(postGeo, frostTimberMat);
    post.position.set(px, 1.78, pz);
    kioskGroup.add(post);
  });

  // Steep snowy A-Frame alpine roof + snow cap drifts + sparkling icicles
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.22, 4.95), frostTimberMat);
  roofL.position.set(-1.35, 3.72, 0.05);
  roofL.rotation.z = 0.56;
  roofL.castShadow = true;
  const roofR = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.22, 4.95), frostTimberMat);
  roofR.position.set(1.35, 3.72, 0.05);
  roofR.rotation.z = -0.56;
  roofR.castShadow = true;

  const snowRoofL = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.24, 5.05), snowMat);
  snowRoofL.position.set(-1.32, 3.88, 0.05);
  snowRoofL.rotation.z = 0.56;
  const snowRoofR = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.24, 5.05), snowMat);
  snowRoofR.position.set(1.32, 3.88, 0.05);
  snowRoofR.rotation.z = -0.56;

  // Front & rear gable infill triangles
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.15, 0);
  gableShape.lineTo(2.15, 0);
  gableShape.lineTo(0, 1.48);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.22, bevelEnabled: false });
  const frontGable = new THREE.Mesh(gableGeo, creamWallMat);
  frontGable.position.set(0, 3.05, 1.48);
  const backGable = new THREE.Mesh(gableGeo, creamWallMat);
  backGable.position.set(0, 3.05, -1.78);

  // Striped pastel Mint & Berry-Pink Scalloped Serving Awning (+Z overhang)
  const awningMat = new THREE.MeshStandardMaterial({
    map: createStripedAwningTexture(),
    roughness: 0.62,
  });
  const awning = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.1, 1.45), awningMat);
  awning.position.set(0, 2.86, 2.22);
  awning.rotation.x = 0.36;
  awning.castShadow = true;

  // Kiosk close-up detail group (distance-culled past 78m so interior tubs, bulbs, icicles & penguin cost 0 draw calls!)
  const kioskDetailGroup = new THREE.Group();
  kioskGroup.add(kioskDetailGroup);

  // Warm fairy string-light bulbs & sparkling icicles tucked under the awning lip (2 InstancedMesh calls instead of 13!)
  const bulbGeo = new THREE.SphereGeometry(0.068, 8, 6);
  const icicleGeo = new THREE.ConeGeometry(0.042, 0.28, 6);
  icicleGeo.rotateX(Math.PI);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, warmBulbMat, 7);
  const icicleInst = new THREE.InstancedMesh(icicleGeo, glacierCrystalMat, 6);
  {
    const m4 = new THREE.Matrix4();
    for (let b = 0; b < 7; b++) {
      const bx = -1.95 + (b / 6) * 3.9;
      m4.makeTranslation(bx, 2.55, 2.84);
      bulbInst.setMatrixAt(b, m4);
      if (b < 6) {
        m4.makeTranslation(bx + 0.32, 2.48, 2.88);
        icicleInst.setMatrixAt(b, m4);
      }
    }
    bulbInst.computeBoundingSphere();
    icicleInst.computeBoundingSphere();
  }
  kioskDetailGroup.add(bulbInst, icicleInst);

  // Interior warm ceiling lantern globe (emissive — zero extra dynamic PointLights!)
  const interiorLantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), warmBulbMat);
  interiorLantern.position.set(0, 2.95, 0.25);

  // Glass-fronted Chilled Gelato Display Case + 4 colorful flavor tubs on left side of counter!
  const caseFrame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.56, 0.66), glassMat);
  caseFrame.position.set(-1.12, 1.88, 1.48);
  const gelatoMats = [scoopMintMat, scoopBerryMat, scoopVanillaMat, scoopGlacierMat];
  const tubGeo = new THREE.BoxGeometry(0.28, 0.16, 0.42);
  const moundGeo = new THREE.SphereGeometry(0.13, 10, 8);
  gelatoMats.forEach((gMat, gi) => {
    const tub = new THREE.Mesh(tubGeo, gMat);
    tub.position.set(-1.58 + gi * 0.31, 1.72, 1.48);
    kioskDetailGroup.add(tub);
    const mound = new THREE.Mesh(moundGeo, gMat);
    mound.scale.set(1.0, 0.55, 1.3);
    mound.position.set(-1.58 + gi * 0.31, 1.81, 1.48);
    kioskDetailGroup.add(mound);
  });

  // Mini stacked waffle cones on the right counter corner (1 InstancedMesh instead of 3!)
  const miniConeGeo = new THREE.ConeGeometry(0.08, 0.22, 10);
  const miniConeInst = new THREE.InstancedMesh(miniConeGeo, waffleMat, 3);
  {
    const m4 = new THREE.Matrix4();
    for (let c = 0; c < 3; c++) {
      m4.makeTranslation(1.45 + c * 0.16, 1.7, 1.56);
      miniConeInst.setMatrixAt(c, m4);
    }
    miniConeInst.computeBoundingSphere();
  }
  kioskDetailGroup.add(miniConeInst);

  // Standing wooden Menu Chalkboard sign outside right front corner
  const menuGroup = new THREE.Group();
  menuGroup.position.set(2.85, 0, 2.25);
  menuGroup.rotation.y = -0.35;
  const menuMat = new THREE.MeshStandardMaterial({
    map: createIceCreamMenuTexture(),
    roughness: 0.65,
  });
  const menuBoard = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.2, 0.09), [
    frostTimberMat,
    frostTimberMat,
    frostTimberMat,
    frostTimberMat,
    menuMat,
    frostTimberMat,
  ]);
  menuBoard.position.set(0, 0.96, 0);
  menuBoard.rotation.x = -0.14;
  const menuBackLeg = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.1, 0.08), frostTimberMat);
  menuBackLeg.position.set(0, 0.54, -0.26);
  menuBackLeg.rotation.x = 0.24;
  menuGroup.add(menuBoard, menuBackLeg);

  // Two cute snow-dusted wooden stools & mini sundae bowls in front-left seating spot
  const stoolSeatGeo = new THREE.CylinderGeometry(0.32, 0.3, 0.1, 12);
  const stoolLegGeo = new THREE.CylinderGeometry(0.09, 0.13, 0.56, 8);
  [-1.35, -0.35].forEach((sx, sIdx) => {
    const stool = new THREE.Group();
    stool.position.set(sx, 0, 2.95);
    const seat = new THREE.Mesh(stoolSeatGeo, frostTimberMat);
    seat.position.y = 0.58;
    const leg = new THREE.Mesh(stoolLegGeo, frostTimberMat);
    leg.position.y = 0.28;
    stool.add(seat, leg);
    if (sIdx === 0) {
      const miniSundae = buildSculptedIceCreamCone(waffleMat, [scoopBerryMat, scoopMintMat], cherryMat, 0.42);
      miniSundae.position.set(0, 0.62, 0);
      stool.add(miniSundae);
    }
    kioskDetailGroup.add(stool);
  });

  // Giant Rotating Triple-Scoop Waffle Cone Roof Beacon Sign!
  const roofConeSign = new THREE.Group();
  roofConeSign.position.set(0, 4.68, 0.45);
  const giantCone = buildSculptedIceCreamCone(
    waffleMat,
    [scoopBerryMat, scoopMintMat, scoopVanillaMat],
    cherryMat,
    2.15,
  );
  giantCone.rotation.z = 0.12;
  roofConeSign.add(giantCone);

  // Chef Pippin the Penguin Vendor standing on a little step-crate proudly behind the counter!
  const stepCrate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.52, 0.82), frostTimberMat);
  stepCrate.position.set(0.35, 0.62, 0.58);
  kioskDetailGroup.add(stepCrate);

  const penguin = buildPenguinIceCreamVendor(
    waffleMat,
    [scoopMintMat, scoopBerryMat, scoopVanillaMat],
    cherryMat,
  );
  penguin.root.position.set(0.35, 0.88, 0.58);
  penguin.root.scale.setScalar(1.06);

  kioskDetailGroup.add(interiorLantern, caseFrame, menuGroup, penguin.root);
  kioskGroup.add(
    backWall,
    sideWallL,
    sideWallR,
    counterBase,
    counterTop,
    roofL,
    roofR,
    snowRoofL,
    snowRoofR,
    frontGable,
    backGable,
    awning,
    roofConeSign,
  );
  root.add(kioskGroup);

  colliders.push({ x: kx, z: kz, r: 2.85 });
  exclusions.push({ x: kx, z: kz, r: 9.0 });

  // World-space counter interaction stand point (3.3m in front of kiosk along +Z local)
  const serveX = kx + Math.sin(kYaw) * 3.35;
  const serveZ = kz + Math.cos(kYaw) * 3.35;
  const serveY = groundHeightAt(serveX, serveZ, seedNum);

  // ---------------------------------------------------------------------------
  // 4. Storybook Welcome Snowman & Warm Nordic Lantern Posts
  // ---------------------------------------------------------------------------
  const smX = -43.5;
  const smZ = -79.5;
  const smY = groundHeightAt(smX, smZ, seedNum);
  const snowman = new THREE.Group();
  snowman.position.set(smX, smY, smZ);
  snowman.rotation.y = Math.atan2(-smX, -smZ);

  const smBase = new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 12), snowMat);
  smBase.position.y = 0.56;
  smBase.castShadow = true;
  const smMid = new THREE.Mesh(new THREE.SphereGeometry(0.48, 14, 12), snowMat);
  smMid.position.y = 1.46;
  smMid.castShadow = true;
  const smHead = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), snowMat);
  smHead.position.y = 2.14;

  const scarfMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.72 });
  const smScarf = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.08, 8, 16), scarfMat);
  smScarf.rotation.x = Math.PI / 2;
  smScarf.position.y = 1.84;
  const smScarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.08), scarfMat);
  smScarfTail.position.set(0.24, 1.62, 0.2);
  smScarfTail.rotation.z = 0.25;

  const carrotMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
  const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 8), carrotMat);
  carrot.rotation.x = Math.PI / 2;
  carrot.position.set(0, 2.12, 0.42);

  const coalMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.55 });
  const coalGeo = new THREE.SphereGeometry(0.042, 8, 6);
  const coalPts: [number, number, number][] = [
    [-0.12, 2.24, 0.3],
    [0.12, 2.24, 0.3],
    [0, 1.62, 0.46],
    [0, 1.38, 0.48],
    [0, 1.14, 0.44],
  ];
  const coalInst = new THREE.InstancedMesh(coalGeo, coalMat, coalPts.length);
  {
    const m4 = new THREE.Matrix4();
    coalPts.forEach(([cx, cy, cz], idx) => {
      m4.makeTranslation(cx, cy, cz);
      coalInst.setMatrixAt(idx, m4);
    });
    coalInst.computeBoundingSphere();
  }
  snowman.add(coalInst);

  // Jaunty top hat
  const hatGrp = new THREE.Group();
  hatGrp.position.set(0, 2.44, 0);
  hatGrp.rotation.z = -0.14;
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 14), coalMat);
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.38, 14), coalMat);
  hatTop.position.y = 0.21;
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.07, 14), cherryMat);
  hatBand.position.y = 0.07;
  hatGrp.add(hatBrim, hatTop, hatBand);

  snowman.add(smBase, smMid, smHead, smScarf, smScarfTail, carrot, hatGrp);
  root.add(snowman);
  colliders.push({ x: smX, z: smZ, r: 0.78 });
  exclusions.push({ x: smX, z: smZ, r: 3.0 });

  // 3 Warm Nordic Trail Lantern Posts leading into Frostglen Plaza
  const lanternCoords: [number, number][] = [
    [-46.5, -83.5],
    [-57.5, -85.5],
    [-61.5, -96.5],
  ];
  const lPostGeo = new THREE.CylinderGeometry(0.09, 0.13, 2.75, 8);
  const lArmGeo = new THREE.BoxGeometry(0.1, 0.1, 0.65);
  const lGlobeGeo = new THREE.OctahedronGeometry(0.2, 0);
  for (const [lx, lz] of lanternCoords) {
    const ly = groundHeightAt(lx, lz, seedNum);
    const lGrp = new THREE.Group();
    lGrp.position.set(lx, ly, lz);
    lGrp.rotation.y = Math.atan2(kx - lx, kz - lz);
    const post = new THREE.Mesh(lPostGeo, frostTimberMat);
    post.position.y = 1.37;
    const arm = new THREE.Mesh(lArmGeo, frostTimberMat);
    arm.position.set(0, 2.62, 0.26);
    const globe = new THREE.Mesh(lGlobeGeo, warmBulbMat);
    globe.position.set(0, 2.38, 0.52);
    const snowCap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), snowMat);
    snowCap.scale.set(1.0, 0.45, 1.0);
    snowCap.position.set(0, 2.74, 0.04);
    lGrp.add(post, arm, globe, snowCap);
    root.add(lGrp);
    colliders.push({ x: lx, z: lz, r: 0.35 });
    exclusions.push({ x: lx, z: lz, r: 2.2 });
  }

  // ---------------------------------------------------------------------------
  // 5. 18 Snow-Capped Alpine Spruce Pines encircling Frostglen (4 InstancedMesh calls!)
  // ---------------------------------------------------------------------------
  const snowPineSpots: { x: number; y: number; z: number; s: number }[] = [];
  for (let attempt = 0; attempt < 95 && snowPineSpots.length < 18; attempt++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(16.5, FROSTGLEN_RADIUS - 2.5);
    const tx = FROSTGLEN_COORDS.x + Math.cos(a) * r;
    const tz = FROSTGLEN_COORDS.z + Math.sin(a) * r;
    if (Math.hypot(tx, tz) > PLAYABLE_RADIUS - 7) continue;
    if (Math.hypot(tx - kx, tz - kz) < 10.5) continue;
    if (Math.hypot(tx - FROSTGLEN_POND_COORDS.x, tz - FROSTGLEN_POND_COORDS.z) < 10.8) continue;
    if (Math.hypot(tx - FROSTGLEN_POLAR_BEAR_COORDS.x, tz - FROSTGLEN_POLAR_BEAR_COORDS.z) < 7.2) continue;
    if (Math.hypot(tx - smX, tz - smZ) < 5.0) continue;
    if (FROSTGLEN_BERRY_SPOTS.some((b) => Math.hypot(tx - b.x, tz - b.z) < 4.5)) continue;
    if (snowPineSpots.some((p) => Math.hypot(p.x - tx, p.z - tz) < 5.6)) continue;

    const ty = groundHeightAt(tx, tz, seedNum);
    snowPineSpots.push({ x: tx, y: ty, z: tz, s: rng.range(0.92, 1.48) });
    colliders.push({ x: tx, z: tz, r: 0.72 });
    exclusions.push({ x: tx, z: tz, r: 2.4 });
  }

  if (snowPineSpots.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.45, 3.6, 8);
    trunkGeo.translate(0, 1.35, 0);
    const needleMat = new THREE.MeshStandardMaterial({
      color: 0x265463,
      roughness: 0.78,
    });
    const t1Geo = new THREE.ConeGeometry(2.15, 2.9, 9);
    t1Geo.translate(0, 3.2, 0);
    const t2Geo = new THREE.ConeGeometry(1.62, 2.5, 9);
    t2Geo.translate(0, 4.75, 0);
    // Bright white snow-laden upper bough caps resting atop each pine!
    const snowCapGeo = new THREE.ConeGeometry(1.18, 2.15, 9);
    snowCapGeo.translate(0, 6.08, 0);

    const trunkInst = new THREE.InstancedMesh(trunkGeo, frostTimberMat, snowPineSpots.length);
    const t1Inst = new THREE.InstancedMesh(t1Geo, needleMat, snowPineSpots.length);
    const t2Inst = new THREE.InstancedMesh(t2Geo, needleMat, snowPineSpots.length);
    const capInst = new THREE.InstancedMesh(snowCapGeo, snowMat, snowPineSpots.length);

    const mat4 = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);

    snowPineSpots.forEach((tp, idx) => {
      quat.setFromAxisAngle(up, rng.range(0, Math.PI * 2));
      scl.set(tp.s, tp.s * rng.range(0.95, 1.18), tp.s);
      mat4.compose(pos.set(tp.x, tp.y, tp.z), quat, scl);
      trunkInst.setMatrixAt(idx, mat4);
      t1Inst.setMatrixAt(idx, mat4);
      t2Inst.setMatrixAt(idx, mat4);
      capInst.setMatrixAt(idx, mat4);
    });
    trunkInst.computeBoundingSphere();
    t1Inst.computeBoundingSphere();
    t2Inst.computeBoundingSphere();
    capInst.computeBoundingSphere();
    root.add(trunkInst, t1Inst, t2Inst, capInst);
  }

  // ---------------------------------------------------------------------------
  // 5b. Three Collectible Glowing Frostberry Clusters for Chef Pippin's Quest!
  // ---------------------------------------------------------------------------
  const berriesGroup = new THREE.Group();
  berriesGroup.name = 'Frostglen_Frostberries';
  const berryRuntimes: FrostberryRuntime[] = [];
  const frostLeafMat = new THREE.MeshStandardMaterial({ color: 0x1d6a73, roughness: 0.65 });
  const frostBerryMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.72,
    roughness: 0.18,
    metalness: 0.15,
  });
  const frostBerryPinkMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xdb2777,
    emissiveIntensity: 0.62,
    roughness: 0.22,
    metalness: 0.12,
  });

  for (const spot of FROSTGLEN_BERRY_SPOTS) {
    const by = groundHeightAt(spot.x, spot.z, seedNum);
    const bGrp = new THREE.Group();
    bGrp.name = `Frostberry_${spot.id}`;
    bGrp.position.set(spot.x, by, spot.z);

    // Snow-frosted evergreen alpine cushion shrub
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), frostLeafMat);
    mound.scale.set(1.15, 0.56, 1.15);
    mound.position.y = 0.22;
    mound.castShadow = true;
    mound.receiveShadow = true;
    const snowCap = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), snowMat);
    snowCap.scale.set(1.08, 0.36, 1.08);
    snowCap.position.y = 0.44;
    bGrp.add(mound, snowCap);

    // Floating hovering icy berry cluster with crystalline shimmer
    const cluster = new THREE.Group();
    cluster.position.y = 0.94;
    const berryPos: [number, number, number, boolean][] = [
      [-0.17, 0.04, 0.08, false],
      [0.17, 0.02, 0.08, true],
      [0.0, 0.16, -0.14, false],
      [0.0, -0.05, 0.16, true],
    ];
    for (const [oxx, oyy, ozz, isPink] of berryPos) {
      const berry = new THREE.Mesh(
        new THREE.SphereGeometry(0.19, 12, 10),
        isPink ? frostBerryPinkMat : frostBerryMat,
      );
      berry.position.set(oxx, oyy, ozz);
      berry.castShadow = false;
      cluster.add(berry);
    }
    for (let l = 0; l < 4; l++) {
      const la = (l / 4) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 5), frostLeafMat);
      leaf.position.set(Math.cos(la) * 0.16, 0.32, Math.sin(la) * 0.16);
      leaf.rotation.z = -Math.cos(la) * 0.72;
      leaf.rotation.x = Math.sin(la) * 0.72;
      cluster.add(leaf);
    }
    bGrp.add(cluster);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.76, 0.98, 24),
      new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    bGrp.add(ring);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mats.glowHaloMap,
        color: 0x7fe5d8,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.set(0, 0.96, 0);
    halo.scale.setScalar(1.8);
    bGrp.add(halo);

    berriesGroup.add(bGrp);
    berryRuntimes.push({
      id: spot.id,
      x: spot.x,
      y: by,
      z: spot.z,
      group: bGrp,
      cluster,
      ring,
      halo,
      collected: false,
    });
    exclusions.push({ x: spot.x, z: spot.z, r: 2.8 });
  }
  root.add(berriesGroup);

  const setCollectedBerries = (collectedIds: readonly string[]) => {
    const set = new Set(collectedIds);
    for (const b of berryRuntimes) {
      const done = set.has(b.id);
      b.collected = done;
      b.cluster.visible = !done;
      b.ring.visible = !done;
      b.halo.visible = !done;
    }
  };

  // ---------------------------------------------------------------------------
  // 6. Local Falling Snowflakes (distance-culled, 130 desktop / 70 iPad!)
  // ---------------------------------------------------------------------------
  const flakeCount = mats.lightweightPbr ? 70 : 130;
  const flakePos = new Float32Array(flakeCount * 3);
  const snowBaseOffsets = new Float32Array(flakeCount * 3);
  const snowSpeeds = new Float32Array(flakeCount);

  for (let i = 0; i < flakeCount; i++) {
    const a = rng.range(0, Math.PI * 2);
    const rad = Math.sqrt(rng.next()) * (FROSTGLEN_RADIUS - 3);
    const ox = Math.cos(a) * rad;
    const oz = Math.sin(a) * rad;
    const oy = rng.range(0.5, 14.5);
    snowBaseOffsets[i * 3] = ox;
    snowBaseOffsets[i * 3 + 1] = oy;
    snowBaseOffsets[i * 3 + 2] = oz;
    snowSpeeds[i] = rng.range(1.1, 2.3);

    flakePos[i * 3] = FROSTGLEN_COORDS.x + ox;
    flakePos[i * 3 + 1] = oy;
    flakePos[i * 3 + 2] = FROSTGLEN_COORDS.z + oz;
  }

  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
  const snowFlakeMat = new THREE.PointsMaterial({
    color: 0xf4fbff,
    size: mats.lightweightPbr ? 0.36 : 0.3,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
  });
  const snowPoints = new THREE.Points(snowGeo, snowFlakeMat);
  snowPoints.frustumCulled = false;
  root.add(snowPoints);

  return {
    root,
    kioskDetailGroup,
    kioskPos: { x: kx, y: ky, z: kz, yaw: kYaw },
    kioskServePoint: { x: serveX, y: serveY, z: serveZ },
    roofConeSign,
    penguin,
    berryRuntimes,
    setCollectedBerries,
    snowPoints,
    snowBaseOffsets,
    snowSpeeds,
    colliders,
    exclusions,
  };
}

/**
 * Animates Frostglen Hollow each frame with ZERO allocations:
 *  - Distance-culls the entire landmark outside fog horizon (0 draw calls across the rest of the map!)
 *  - Distance-culls kiosk fine details & snowfall outside 78m
 *  - Giant triple-scoop waffle cone roof sign rotates gently
 *  - Chef Pippin waddles, waves eagerly when the Keeper approaches, and hops joyfully when serving
 */
export function animateFrostglenRig(
  rig: FrostglenWinterRig,
  dt: number,
  timeSec: number,
  playerX: number,
  playerZ: number,
  maxCullRadius = 112,
): void {
  const dxCenter = playerX - FROSTGLEN_COORDS.x;
  const dzCenter = playerZ - FROSTGLEN_COORDS.z;
  const distSq = dxCenter * dxCenter + dzCenter * dzCenter;

  // Cull the entire Frostglen landmark beyond fog horizon for 0 GPU draw calls across the rest of QQ Land!
  const landmarkVisible = distSq < maxCullRadius * maxCullRadius;
  rig.root.visible = landmarkVisible;
  if (!landmarkVisible) return;

  // Distance-cull snow, interior kiosk details & micro-animations outside 78m!
  const active = distSq < 78 * 78;
  rig.snowPoints.visible = active;
  rig.kioskDetailGroup.visible = active;
  if (!active) return;

  // Gentle spinning giant waffle-cone landmark sign
  rig.roofConeSign.rotation.y = timeSec * 0.85;
  rig.roofConeSign.position.y = 4.68 + Math.sin(timeSec * 1.9) * 0.08;

  // Chef Pippin Penguin Vendor cheerful idle waddle, greeting wave & serving celebration hop!
  const p = rig.penguin;
  const dKiosk = Math.hypot(playerX - rig.kioskServePoint.x, playerZ - rig.kioskServePoint.z);
  const playerClose = dKiosk < 11.5;

  if (p.celebrateTimer > 0) {
    p.celebrateTimer = Math.max(0, p.celebrateTimer - dt);
  }
  const celebrating = p.celebrateTimer > 0;
  const hopY = celebrating ? Math.abs(Math.sin(timeSec * 12)) * 0.24 : 0;
  const waddleFreq = celebrating ? 9.5 : playerClose ? 4.8 : 2.6;

  p.bodyPivot.position.y = hopY;
  p.bodyPivot.rotation.z = Math.sin(timeSec * waddleFreq) * (celebrating ? 0.14 : 0.075);
  p.headGroup.rotation.y = Math.sin(timeSec * 1.8) * (playerClose ? 0.28 : 0.14);
  p.headGroup.rotation.z = Math.cos(timeSec * 2.4) * 0.06;

  // Enthusiastic flipper wave when player approaches or receives a cone!
  const waveAmp = celebrating ? 0.52 : playerClose ? 0.36 : 0.12;
  const waveRate = celebrating ? 11.5 : playerClose ? 6.8 : 2.4;
  p.waveFlipper.rotation.z = (playerClose || celebrating ? 2.42 : 0.42) + Math.sin(timeSec * waveRate) * waveAmp;
  p.coneFlipper.rotation.x = Math.sin(timeSec * 2.8) * 0.08 + (celebrating ? -0.25 : 0);

  // Collectible glowing Frostberries hover & pulse smoothly
  for (let i = 0; i < rig.berryRuntimes.length; i++) {
    const b = rig.berryRuntimes[i];
    if (b.collected) continue;
    b.cluster.position.y = 0.94 + Math.sin(timeSec * 2.5 + i * 1.8) * 0.12;
    b.cluster.rotation.y = timeSec * 1.1 + i;
    b.ring.scale.setScalar(0.92 + Math.sin(timeSec * 3.0 + i) * 0.14);
    b.halo.scale.setScalar(1.72 + Math.sin(timeSec * 2.6 + i) * 0.24);
  }

  // Softly drifting local snowfall (in-place Float32Array update — zero allocations!)
  const posAttr = rig.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const base = rig.snowBaseOffsets;
  const speeds = rig.snowSpeeds;
  const count = speeds.length;
  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const speed = speeds[i];
    const fallSpan = 14.5;
    let y = base[i3 + 1] - ((timeSec * speed) % fallSpan);
    if (y < 0.6) y += fallSpan;
    arr[i3] = FROSTGLEN_COORDS.x + base[i3] + Math.sin(timeSec * 0.9 + i * 0.7) * 1.1;
    arr[i3 + 1] = y + 1.1;
    arr[i3 + 2] = FROSTGLEN_COORDS.z + base[i3 + 2] + Math.cos(timeSec * 0.75 + i * 0.5) * 1.1;
  }
  posAttr.needsUpdate = true;
}
