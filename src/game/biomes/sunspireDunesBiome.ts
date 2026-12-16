import * as THREE from 'three';
import { SeededRNG } from '../rng';
import {
  PLAYABLE_RADIUS,
  SUNSPIRE_BAZAAR_COORDS,
  SUNSPIRE_COORDS,
  SUNSPIRE_DATE_SPOTS,
  SUNSPIRE_OASIS_COORDS,
  SUNSPIRE_OASIS_RADIUS,
  SUNSPIRE_OASIS_WATER_Y,
  SUNSPIRE_RADIUS,
  SUNSPIRE_SNAKE_COORDS,
  groundHeightAt,
} from '../terrain';
import type { WorldMaterials } from '../../engine/textures';
import type { BiomeCollider, BiomeExclusion } from './crystalCreekBiome';

export interface ScorpionMerchantRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftPincer: THREE.Group;
  rightPincer: THREE.Group;
  tailPivot: THREE.Group;
  tailLantern: THREE.Group;
  celebrateTimer: number;
}

export interface SunfireDateRuntime {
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

export interface SunspireDunesRig {
  root: THREE.Group;
  bazaarGroup: THREE.Group;
  bazaarServePoint: { x: number; y: number; z: number };
  merchant: ScorpionMerchantRig;
  oasisWaterMesh: THREE.Mesh;
  oasisRippleRing: THREE.Mesh;
  palmCrowns: { crown: THREE.Group; phase: number }[];
  bazaarLanternGlows: THREE.Sprite[];
  dateRuntimes: SunfireDateRuntime[];
  dustPoints: THREE.Points;
  dustBaseOffsets: Float32Array;
  dustSpeeds: Float32Array;
  setCollectedDates: (collectedIds: readonly string[]) => void;
}

export interface SunspireDunesBiomeResult {
  group: THREE.Group;
  rig: SunspireDunesRig;
  colliders: BiomeCollider[];
  exclusions: BiomeExclusion[];
}

/**
 * Generates a vibrant crimson, saffron-gold, and turquoise striped desert silk awning texture.
 */
function createBazaarAwningTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const stripes = 8;
  const sw = canvas.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#c83e37' : '#f4c259';
    ctx.fillRect(i * sw, 0, sw, canvas.height);
    // Thin turquoise & cream border thread along seams
    ctx.fillStyle = '#2ba9a0';
    ctx.fillRect(i * sw, 0, 3, canvas.height);
    ctx.fillStyle = '#fff5d6';
    ctx.fillRect(i * sw + 3, 0, 2, canvas.height);
  }
  // Ornate gold geometric trim along bottom fringe
  ctx.fillStyle = '#7a1f1d';
  ctx.fillRect(0, canvas.height - 18, canvas.width, 18);
  ctx.fillStyle = '#ffd166';
  for (let x = 8; x < canvas.width; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, canvas.height - 15);
    ctx.lineTo(x + 6, canvas.height - 7);
    ctx.lineTo(x, canvas.height - 2);
    ctx.lineTo(x - 6, canvas.height - 7);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Generates a painted wooden desert bazaar sign for Merchant Scorch.
 */
function createBazaarSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2d1a14';
  ctx.fillRect(0, 0, 256, 144);
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 134);
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 228, 116);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText("SCORCH'S", 128, 52);
  ctx.fillStyle = '#5eead4';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('OASIS BAZAAR', 128, 84);
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('CLOAKS · HATS · TREATS', 128, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an ornate patterned desert carpet texture for the bazaar floor.
 */
function createDesertCarpetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#9f2926';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = '#f2be54';
  ctx.lineWidth = 12;
  ctx.strokeRect(12, 12, 232, 168);
  ctx.strokeStyle = '#2aa198';
  ctx.lineWidth = 5;
  ctx.strokeRect(24, 24, 208, 144);

  // Center sun diamond medallion
  ctx.fillStyle = '#1b5f63';
  ctx.beginPath();
  ctx.moveTo(128, 42);
  ctx.lineTo(192, 96);
  ctx.lineTo(128, 150);
  ctx.lineTo(64, 96);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(128, 62);
  ctx.lineTo(164, 96);
  ctx.lineTo(128, 130);
  ctx.lineTo(92, 96);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds Merchant Scorch — the charismatic, friendly Scorpion Shopkeeper QQ!
 * Glossy warm amber-terracotta carapace, merchant fez-turban with turquoise jewel,
 * waving curved pincers, and a curled golden tail suspending a glowing brass lantern.
 */
function buildMerchantScorch(
  mats: WorldMaterials,
  lanternGlowList: THREE.Sprite[],
): ScorpionMerchantRig {
  const root = new THREE.Group();
  root.name = 'Sunspire_MerchantScorch';

  const makeCarapaceMat = (hex: number, rough = 0.28) =>
    mats.lightweightPbr
      ? new THREE.MeshStandardMaterial({
          color: hex,
          roughness: rough + 0.08,
          metalness: 0.14,
        })
      : new THREE.MeshPhysicalMaterial({
          color: hex,
          roughness: rough,
          metalness: 0.1,
          clearcoat: 0.72,
          clearcoatRoughness: 0.2,
        });

  const shellPrimaryMat = makeCarapaceMat(0xd96b27, 0.26); // Rich sunset amber-terracotta
  const shellHighlightMat = makeCarapaceMat(0xf4a83b, 0.24); // Burnished honey-gold ridges
  const shellDeepMat = makeCarapaceMat(0x8c3614, 0.34); // Deep mahogany accents
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xfbe2b4, roughness: 0.52 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.12 });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x1b1210,
    roughness: 0.08,
    metalness: 0.15,
  });
  const turbanMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.62 });
  const turbanGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf6c453,
    roughness: 0.26,
    metalness: 0.78,
  });
  const gemMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x0d9488,
    emissiveIntensity: 0.55,
    roughness: 0.16,
    metalness: 0.22,
  });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.75 });

  // Plush crimson velvet merchant cushion so Scorch stands cheerfully above the counter
  const pillow = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.24, 16), pillowMat);
  pillow.scale.set(1.06, 0.85, 0.96);
  pillow.position.y = 0.12;
  const pillowTrim = new THREE.Mesh(new THREE.TorusGeometry(0.69, 0.04, 8, 20), turbanGoldMat);
  pillowTrim.rotation.x = Math.PI / 2;
  pillowTrim.position.y = 0.2;
  root.add(pillow, pillowTrim);

  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'MerchantScorch_BodyPivot';
  bodyPivot.position.y = 0.42;
  root.add(bodyPivot);

  // Rounded friendly carapace torso (cephalothorax) + golden merchant sash
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 14), shellPrimaryMat);
  torso.scale.set(1.05, 0.74, 1.18);
  torso.position.set(0, 0.12, 0.04);
  torso.castShadow = true;
  bodyPivot.add(torso);

  const chestBelly = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), bellyMat);
  chestBelly.scale.set(0.95, 0.62, 0.92);
  chestBelly.position.set(0, 0.02, 0.22);
  bodyPivot.add(chestBelly);

  // Overlapping golden-ridged abdomen plates behind torso
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Mesh(
      new THREE.SphereGeometry(0.38 - i * 0.06, 14, 10),
      i % 2 === 0 ? shellHighlightMat : shellPrimaryMat,
    );
    seg.scale.set(1.02 - i * 0.08, 0.64, 0.72);
    seg.position.set(0, 0.12 + i * 0.03, -0.32 - i * 0.2);
    seg.castShadow = true;
    bodyPivot.add(seg);
  }

  // Stylish merchant vest trim & gold sash
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 8, 18), turbanGoldMat);
  sash.rotation.x = Math.PI / 2 - 0.15;
  sash.position.set(0, 0.1, 0.12);
  bodyPivot.add(sash);

  // 8 neat articulated walking legs gripping the merchant cushion
  const legGeo = new THREE.CylinderGeometry(0.036, 0.024, 0.36, 7);
  for (const side of [-1, 1]) {
    for (let l = 0; l < 4; l++) {
      const legGrp = new THREE.Group();
      const lz = 0.2 - l * 0.18;
      legGrp.position.set(side * 0.4, 0.02, lz);
      const upper = new THREE.Mesh(legGeo, shellDeepMat);
      upper.position.set(side * 0.11, -0.02, 0);
      upper.rotation.z = side * 0.85;
      const lower = new THREE.Mesh(legGeo, shellHighlightMat);
      lower.scale.set(0.85, 0.95, 0.85);
      lower.position.set(side * 0.22, -0.18, 0);
      lower.rotation.z = side * -0.18;
      legGrp.add(upper, lower);
      bodyPivot.add(legGrp);
    }
  }

  // Head & Friendly Expressive Face + Merchant Fez-Turban
  const headGroup = new THREE.Group();
  headGroup.name = 'MerchantScorch_Head';
  headGroup.position.set(0, 0.3, 0.44);
  bodyPivot.add(headGroup);

  const headDome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), shellPrimaryMat);
  headDome.scale.set(1.12, 0.9, 0.96);
  headDome.castShadow = true;
  headGroup.add(headDome);

  // Big bright welcoming eyes with glossy pupils & white twin catchlights
  for (const side of [-1, 1]) {
    const eyeSocket = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), shellHighlightMat);
    eyeSocket.position.set(side * 0.14, 0.07, 0.22);
    const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), eyeWhiteMat);
    eyeBall.position.set(side * 0.145, 0.075, 0.255);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), pupilMat);
    pupil.position.set(side * 0.148, 0.075, 0.302);
    const glintA = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), eyeWhiteMat);
    glintA.position.set(side * 0.125, 0.105, 0.352);
    const glintB = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), eyeWhiteMat);
    glintB.position.set(side * 0.168, 0.055, 0.35);
    // Warm rosy merchant cheek blush
    const cheek = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.6 }),
    );
    cheek.scale.set(1.2, 0.72, 0.5);
    cheek.position.set(side * 0.23, -0.04, 0.22);
    headGroup.add(eyeSocket, eyeBall, pupil, glintA, glintB, cheek);
  }

  // Cheerful friendly smile & miniature mustache-style chelicerae tufts
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.085, 0.018, 6, 14, Math.PI),
    shellDeepMat,
  );
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.05, 0.285);
  headGroup.add(smile);

  for (const side of [-1, 1]) {
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), shellHighlightMat);
    tuft.scale.set(1.25, 0.65, 0.9);
    tuft.position.set(side * 0.095, -0.09, 0.28);
    tuft.rotation.z = side * -0.25;
    headGroup.add(tuft);
  }

  // Ornate Oasis Merchant Turban / Fez with turquoise jewel brooch & gold feather plume
  const turbanGroup = new THREE.Group();
  turbanGroup.name = 'MerchantScorch_Turban';
  turbanGroup.position.set(0, 0.26, -0.02);
  turbanGroup.rotation.x = -0.14;

  const turbanWrap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.095, 10, 18), turbanMat);
  turbanWrap.rotation.x = Math.PI / 2;
  const turbanCrown = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), turbanMat);
  turbanCrown.scale.set(1.06, 0.84, 1.04);
  turbanCrown.position.y = 0.09;
  const goldBand = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.03, 8, 18), turbanGoldMat);
  goldBand.rotation.x = Math.PI / 2;
  goldBand.position.y = -0.04;
  const jewelFrame = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), turbanGoldMat);
  jewelFrame.position.set(0, 0.04, 0.29);
  const jewelCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), gemMat);
  jewelCore.position.set(0, 0.04, 0.32);
  const plume = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 8), mats.glowPaper);
  plume.position.set(0, 0.22, 0.24);
  plume.rotation.x = -0.35;
  turbanGroup.add(turbanWrap, turbanCrown, goldBand, jewelFrame, jewelCore, plume);
  headGroup.add(turbanGroup);

  // Articulated Sculpted Scorpion Pincers (Left & Right)
  const buildPincerArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.name = side < 0 ? 'MerchantScorch_LeftPincer' : 'MerchantScorch_RightPincer';
    arm.position.set(side * 0.42, 0.16, 0.34);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.34, 9), shellPrimaryMat);
    upperArm.rotation.z = side * -1.05;
    upperArm.rotation.y = side * -0.38;
    upperArm.position.set(side * 0.14, 0.04, 0.12);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), shellHighlightMat);
    elbow.position.set(side * 0.28, 0.09, 0.24);

    const clawBase = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), shellPrimaryMat);
    clawBase.scale.set(0.95, 0.78, 1.32);
    clawBase.position.set(side * 0.3, 0.16, 0.42);
    clawBase.castShadow = true;

    // Gold merchant cuff bracelet
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.022, 6, 14), turbanGoldMat);
    cuff.position.set(side * 0.29, 0.12, 0.3);

    // Upper & lower curved claw jaws (friendly rounded tips)
    const jawOuter = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.25, 10), shellHighlightMat);
    jawOuter.rotation.x = Math.PI * 0.45;
    jawOuter.rotation.z = side * 0.22;
    jawOuter.position.set(side * 0.34, 0.22, 0.59);

    const jawInner = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.2, 10), shellDeepMat);
    jawInner.rotation.x = Math.PI * 0.55;
    jawInner.rotation.z = side * -0.24;
    jawInner.position.set(side * 0.25, 0.11, 0.56);

    arm.add(upperArm, elbow, cuff, clawBase, jawOuter, jawInner);

    // Left pincer holds up a gleaming oversized Sun Token coin sample!
    if (side < 0) {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.036, 16), turbanGoldMat);
      coin.rotation.x = Math.PI / 2;
      coin.position.set(-0.3, 0.19, 0.68);
      const coinGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), gemMat);
      coinGem.position.set(-0.3, 0.19, 0.705);
      arm.add(coin, coinGem);
    }

    return arm;
  };

  const leftPincer = buildPincerArm(-1);
  const rightPincer = buildPincerArm(1);
  bodyPivot.add(leftPincer, rightPincer);

  // Iconic Arched Segmented Scorpion Tail carrying a Glowing Brass Oasis Lantern!
  const tailPivot = new THREE.Group();
  tailPivot.name = 'MerchantScorch_Tail';
  tailPivot.position.set(0, 0.24, -0.74);
  bodyPivot.add(tailPivot);

  const tailCoords: [number, number, number, number][] = [
    [0, 0.14, -0.14, 0.145],
    [0, 0.38, -0.26, 0.13],
    [0, 0.66, -0.24, 0.115],
    [0, 0.92, -0.1, 0.1],
    [0, 1.08, 0.14, 0.088],
    [0, 1.12, 0.38, 0.075],
  ];
  tailCoords.forEach(([tx, ty, tz, rad], idx) => {
    const bead = new THREE.Mesh(
      new THREE.SphereGeometry(rad, 12, 10),
      idx % 2 === 0 ? shellPrimaryMat : shellHighlightMat,
    );
    bead.scale.set(0.95, 1.1, 1.2);
    bead.position.set(tx, ty, tz);
    bead.castShadow = true;
    tailPivot.add(bead);

    // Subtle decorative gold band between tail segments
    if (idx < tailCoords.length - 1) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad * 0.92, 0.018, 6, 12), turbanGoldMat);
      ring.position.set(tx, ty + 0.04, tz);
      ring.rotation.x = Math.PI / 2 - idx * 0.28;
      tailPivot.add(ring);
    }
  });

  // Curved golden tail hook at the crest
  const stingerBulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), turbanGoldMat);
  stingerBulb.position.set(0, 1.1, 0.54);
  const stingerHook = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 6, 12, Math.PI * 1.25), turbanGoldMat);
  stingerHook.rotation.y = Math.PI / 2;
  stingerHook.position.set(0, 1.02, 0.63);
  tailPivot.add(stingerBulb, stingerHook);

  // Dangling mini glowing brass bazaar lantern hooked right onto the tail!
  const tailLantern = new THREE.Group();
  tailLantern.name = 'MerchantScorch_TailLantern';
  tailLantern.position.set(0, 0.96, 0.66);

  const lCord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), turbanGoldMat);
  lCord.position.y = -0.08;
  const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.1, 8), turbanGoldMat);
  lCap.position.y = -0.18;
  const lGlass = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 1), mats.glowPaper);
  lGlass.scale.set(0.88, 1.22, 0.88);
  lGlass.position.y = -0.32;
  const lBot = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.09, 8), turbanGoldMat);
  lBot.rotation.x = Math.PI;
  lBot.position.y = -0.46;

  const lGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: mats.glowHaloMap,
      color: 0xffcf6e,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  lGlow.position.set(0, -0.32, 0);
  lGlow.scale.setScalar(1.35);
  lGlow.userData.baseScale = 1.35;
  lGlow.userData.baseOpacity = 0.62;
  lanternGlowList.push(lGlow);

  tailLantern.add(lCord, lCap, lGlass, lBot, lGlow);
  tailPivot.add(tailLantern);

  return {
    root,
    bodyPivot,
    headGroup,
    leftPincer,
    rightPincer,
    tailPivot,
    tailLantern,
    celebrateTimer: 0,
  };
}

/**
 * Builds the Sunspire Dunes & Oasis Far-East Desert Biome:
 * - Merchant Scorch's Oasis Bazaar Stall (Scorpion Shopkeeper)
 * - Shimmering Turquoise Oasis Spring & Swaying Date Palms
 * - Sunlit Carved Sandstone Arches, Desert Obelisks & Cacti
 * - 3 Collectible Golden Sunfire Date Clusters
 * - Lightweight Golden Desert Dust Motes
 */
export function buildSunspireDunesBiome(
  seedNum: number,
  mats: WorldMaterials,
): SunspireDunesBiomeResult {
  const rng = new SeededRNG(seedNum ^ 0x5d9a1e3b);
  const group = new THREE.Group();
  group.name = 'Biome_SunspireDunes';

  const colliders: BiomeCollider[] = [];
  const exclusions: BiomeExclusion[] = [
    { x: SUNSPIRE_COORDS.x, z: SUNSPIRE_COORDS.z, r: 20 },
    { x: SUNSPIRE_BAZAAR_COORDS.x, z: SUNSPIRE_BAZAAR_COORDS.z, r: 9.5 },
    { x: SUNSPIRE_OASIS_COORDS.x, z: SUNSPIRE_OASIS_COORDS.z, r: SUNSPIRE_OASIS_RADIUS + 4.5 },
    { x: SUNSPIRE_SNAKE_COORDS.x, z: SUNSPIRE_SNAKE_COORDS.z, r: 6.5 },
  ];

  // Shared desert materials (iPad-friendly, low draw-call footprint)
  const sandstoneMat = new THREE.MeshStandardMaterial({
    color: 0xdca564,
    roughness: 0.82,
    metalness: 0.04,
  });
  const redRockMat = new THREE.MeshStandardMaterial({
    color: 0xc26e43,
    roughness: 0.84,
    metalness: 0.04,
  });
  const warmTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf2cfa0,
    roughness: 0.68,
    metalness: 0.06,
  });
  const cedarMat = new THREE.MeshStandardMaterial({
    color: 0x6e4326,
    map: mats.woodBark.map,
    roughness: 0.86,
  });
  const turquoiseInlayMat = new THREE.MeshStandardMaterial({
    color: 0x26b9ae,
    emissive: 0x0d706b,
    emissiveIntensity: 0.34,
    roughness: 0.28,
    metalness: 0.18,
  });
  const palmTrunkMat = new THREE.MeshStandardMaterial({
    color: 0x8a5e39,
    map: mats.woodBark.map,
    roughness: 0.9,
  });
  const palmFrondMat = new THREE.MeshStandardMaterial({
    color: 0x2e8c54,
    roughness: 0.66,
    side: THREE.DoubleSide,
  });
  const cactusMat = new THREE.MeshStandardMaterial({
    color: 0x3b8c52,
    roughness: 0.72,
  });
  const potteryTerracottaMat = new THREE.MeshStandardMaterial({
    color: 0xb94c2c,
    roughness: 0.56,
  });
  const potteryCobaltMat = new THREE.MeshStandardMaterial({
    color: 0x226e8a,
    roughness: 0.42,
    metalness: 0.14,
  });
  const dateGoldMat = new THREE.MeshStandardMaterial({
    color: 0xffbf36,
    emissive: 0xd97706,
    emissiveIntensity: 0.65,
    roughness: 0.24,
    metalness: 0.28,
  });

  const bazaarLanternGlows: THREE.Sprite[] = [];

  // =========================================================================
  // 1. MERCHANT SCORCH'S OASIS BAZAAR STALL (SUNSPIRE_BAZAAR_COORDS)
  // =========================================================================
  const bazaarGroup = new THREE.Group();
  bazaarGroup.name = 'Sunspire_ScorpionBazaar';
  const bx = SUNSPIRE_BAZAAR_COORDS.x;
  const bz = SUNSPIRE_BAZAAR_COORDS.z;
  const by = groundHeightAt(bx, bz, seedNum);
  bazaarGroup.position.set(bx, by, bz);
  // Orient stall front facing west-southwest toward Sanctuary so approaching players see Scorch right away
  const bazaarYaw = Math.atan2(-bx, -bz);
  bazaarGroup.rotation.y = bazaarYaw;

  const stallGroup = new THREE.Group();
  stallGroup.name = 'Sunspire_BazaarStall';
  bazaarGroup.add(stallGroup);

  // Carved sandstone floor deck embedded cleanly into the bazaar terrace
  const floorDeck = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.36, 4.8), sandstoneMat);
  floorDeck.position.set(0, -0.04, 0);
  floorDeck.receiveShadow = true;
  stallGroup.add(floorDeck);

  // Patterned desert rug welcoming visitors right in front of the shop counter
  const carpetMat = new THREE.MeshStandardMaterial({
    map: createDesertCarpetTexture(),
    roughness: 0.9,
  });
  const frontCarpet = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.7), carpetMat);
  frontCarpet.rotation.x = -Math.PI / 2;
  frontCarpet.position.set(0, 0.16, 2.65);
  frontCarpet.receiveShadow = true;
  stallGroup.add(frontCarpet);

  // Carved sandstone shop counter with turquoise tile frieze & brass trim
  const counterBody = new THREE.Mesh(new THREE.BoxGeometry(4.9, 1.08, 1.05), sandstoneMat);
  counterBody.position.set(0, 0.68, 1.12);
  counterBody.castShadow = true;
  counterBody.receiveShadow = true;
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 1.24), warmTrimMat);
  counterTop.position.set(0, 1.26, 1.12);
  counterTop.castShadow = true;
  const counterFrieze = new THREE.Mesh(new THREE.BoxGeometry(4.62, 0.24, 0.08), turquoiseInlayMat);
  counterFrieze.position.set(0, 0.72, 1.64);
  stallGroup.add(counterBody, counterTop, counterFrieze);

  // Decorative brass balance scale, gem bowls, and stacked spice jars on counter flanks
  const scalePost = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.42, 8), mats.brassMetal);
  scalePost.position.set(1.75, 1.54, 1.12);
  const scaleBeam = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.03), mats.brassMetal);
  scaleBeam.position.set(1.75, 1.72, 1.12);
  for (const sx of [-0.2, 0.2]) {
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.05, 0.04, 10), mats.brassMetal);
    pan.position.set(1.75 + sx, 1.52, 1.12);
    stallGroup.add(pan);
  }
  stallGroup.add(scalePost, scaleBeam);

  // Colorful spice bowls & folded desert silk cloak display on left counter flank
  const cloakDisplay = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.44), potteryTerracottaMat);
  cloakDisplay.position.set(-1.72, 1.41, 1.12);
  const cloakTrim = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.46), mats.brassMetal);
  cloakTrim.position.set(-1.72, 1.48, 1.12);
  const spiceBowl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), potteryCobaltMat);
  spiceBowl.position.set(-1.05, 1.44, 1.15);
  const spiceMound = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.14, 10), dateGoldMat);
  spiceMound.position.set(-1.05, 1.48, 1.15);
  stallGroup.add(cloakDisplay, cloakTrim, spiceBowl, spiceMound);

  // Back display shelves & amphora jars framing Merchant Scorch
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.3, 2.9, 0.28), sandstoneMat);
  backWall.position.set(0, 1.58, -1.55);
  backWall.castShadow = true;
  const backArchTrim = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.12, 8, 22, Math.PI), turquoiseInlayMat);
  backArchTrim.position.set(0, 1.65, -1.36);
  stallGroup.add(backWall, backArchTrim);

  // Carved wooden corner pillars with brass finials supporting the desert silk awning
  const pillarSpots: [number, number][] = [
    [-2.55, 1.55],
    [2.55, 1.55],
    [-2.55, -1.55],
    [2.55, -1.55],
  ];
  for (const [px, pz] of pillarSpots) {
    const pBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.34, 8), warmTrimMat);
    pBase.position.set(px, 0.3, pz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 3.6, 8), cedarMat);
    post.position.set(px, 2.08, pz);
    post.castShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), mats.brassMetal);
    cap.position.set(px, 3.92, pz);
    stallGroup.add(pBase, post, cap);
  }

  // Draped crimson-and-gold striped silk desert bazaar canopy (pitched & scalloped)
  const awningMat = new THREE.MeshStandardMaterial({
    map: createBazaarAwningTexture(),
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const awningFront = new THREE.Mesh(new THREE.BoxGeometry(6.15, 0.12, 2.65), awningMat);
  awningFront.position.set(0, 4.18, 0.85);
  awningFront.rotation.x = 0.28;
  awningFront.castShadow = true;
  const awningBack = new THREE.Mesh(new THREE.BoxGeometry(6.15, 0.12, 2.45), awningMat);
  awningBack.position.set(0, 4.2, -1.05);
  awningBack.rotation.x = -0.26;
  awningBack.castShadow = true;
  const roofCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 6.4, 8), mats.brassMetal);
  roofCrest.rotation.z = Math.PI / 2;
  roofCrest.position.set(0, 4.54, -0.06);
  const crestCrescent = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 18, Math.PI * 1.45), mats.brassMetal);
  crestCrescent.position.set(0, 5.1, -0.06);
  crestCrescent.rotation.z = Math.PI * 0.78;
  stallGroup.add(awningFront, awningBack, roofCrest, crestCrescent);

  // Painted "SCORCH'S OASIS BAZAAR" overhead wooden signboard
  const signMat = new THREE.MeshStandardMaterial({
    map: createBazaarSignTexture(),
    roughness: 0.62,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.32, 0.14), [
    cedarMat,
    cedarMat,
    cedarMat,
    cedarMat,
    signMat,
    cedarMat,
  ]);
  signBoard.position.set(0, 3.85, 2.12);
  signBoard.rotation.x = -0.08;
  stallGroup.add(signBoard);

  // 2 warm hanging brass genie lanterns flanking the stall front
  for (const lx of [-2.35, 2.35]) {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 6), mats.brassMetal);
    chain.position.set(lx, 3.44, 1.72);
    const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 1), mats.glowPaper);
    bulb.scale.set(0.88, 1.28, 0.88);
    bulb.position.set(lx, 2.98, 1.72);
    const lTop = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.16, 8), mats.brassMetal);
    lTop.position.set(lx, 3.24, 1.72);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mats.glowHaloMap,
        color: 0xffc663,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glow.position.set(lx, 2.98, 1.75);
    glow.scale.setScalar(2.15);
    glow.userData.baseScale = 2.15;
    glow.userData.baseOpacity = 0.56;
    bazaarLanternGlows.push(glow);
    stallGroup.add(chain, bulb, lTop, glow);
  }

  // Terracotta & cobalt spice amphorae beside the stall sides
  const jarLayout: [number, number, number, boolean][] = [
    [-3.1, 0.68, 0.9, false],
    [-3.45, 0.45, 1.45, true],
    [3.15, 0.65, 0.82, true],
    [3.52, 0.44, 1.4, false],
  ];
  for (const [jx, jr, jz, isBlue] of jarLayout) {
    const mat = isBlue ? potteryCobaltMat : potteryTerracottaMat;
    const jar = new THREE.Mesh(new THREE.SphereGeometry(jr * 0.52, 12, 10), mat);
    jar.scale.set(0.95, 1.32, 0.95);
    jar.position.set(jx, jr * 0.58, jz);
    jar.castShadow = true;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(jr * 0.26, jr * 0.2, jr * 0.34, 10), mat);
    neck.position.set(jx, jr * 1.15, jz);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(jr * 0.27, 0.032, 6, 12), mats.brassMetal);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(jx, jr * 1.32, jz);
    stallGroup.add(jar, neck, rim);
  }

  // Mount Merchant Scorch behind the counter!
  const merchant = buildMerchantScorch(mats, bazaarLanternGlows);
  merchant.root.position.set(0, 1.16, 0.08);
  merchant.root.scale.setScalar(1.06);
  bazaarGroup.add(merchant.root);

  group.add(bazaarGroup);

  // Collider for the stall body (keeping the front serve carpet 100% unobstructed)
  colliders.push({ x: bx, z: bz, r: 3.1 });

  // Serve point directly in front of the Bazaar carpet
  const serveDist = 3.9;
  const bazaarServePoint = {
    x: bx + Math.sin(bazaarYaw) * serveDist,
    y: groundHeightAt(
      bx + Math.sin(bazaarYaw) * serveDist,
      bz + Math.cos(bazaarYaw) * serveDist,
      seedNum,
    ),
    z: bz + Math.cos(bazaarYaw) * serveDist,
  };

  // =========================================================================
  // 2. TURQUOISE OASIS SPRING & SWAYING DATE PALMS (SUNSPIRE_OASIS_COORDS)
  // =========================================================================
  const oasisGroup = new THREE.Group();
  oasisGroup.name = 'Sunspire_OasisPool';
  const ox = SUNSPIRE_OASIS_COORDS.x;
  const oz = SUNSPIRE_OASIS_COORDS.z;
  oasisGroup.position.set(ox, 0, oz);

  const oasisWaterMat = mats.lightweightPbr
    ? new THREE.MeshStandardMaterial({
        color: 0x22c8c2,
        emissive: 0x0b5959,
        emissiveIntensity: 0.25,
        roughness: 0.14,
        metalness: 0.15,
        transparent: true,
        opacity: 0.84,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x22c8c2,
        emissive: 0x0b5959,
        emissiveIntensity: 0.22,
        roughness: 0.08,
        metalness: 0.05,
        clearcoat: 0.85,
        transparent: true,
        opacity: 0.84,
      });

  const oasisWaterMesh = new THREE.Mesh(
    new THREE.CircleGeometry(SUNSPIRE_OASIS_RADIUS + 0.05, 48),
    oasisWaterMat,
  );
  oasisWaterMesh.name = 'Sunspire_OasisWater';
  oasisWaterMesh.rotation.x = -Math.PI / 2;
  oasisWaterMesh.position.y = SUNSPIRE_OASIS_WATER_Y;
  oasisWaterMesh.receiveShadow = true;
  oasisGroup.add(oasisWaterMesh);

  // Smooth 48-segment sculpted sandy shoreline embankment cradling the entire round oasis water perimeter
  // (guarantees a perfectly circular shoreline with ZERO coarse terrain clipping AND ZERO floating water rim!)
  const shoreCollarMat = new THREE.MeshStandardMaterial({
    color: 0xd6c192,
    roughness: 0.92,
    metalness: 0.0,
  });
  // Ordered outer -> inner so LatheGeometry normals point UPWARD (+Y) for proper sunlit shading & shadows
  const shoreProfile: THREE.Vector2[] = [
    new THREE.Vector2(8.62, 0.92),
    new THREE.Vector2(8.15, 1.08),
    new THREE.Vector2(7.52, SUNSPIRE_OASIS_WATER_Y + 0.07),
    new THREE.Vector2(7.08, SUNSPIRE_OASIS_WATER_Y + 0.11),
    new THREE.Vector2(6.72, SUNSPIRE_OASIS_WATER_Y + 0.03),
    new THREE.Vector2(6.42, 1.14),
    new THREE.Vector2(5.9, 0.94),
  ];
  const shoreCollarMesh = new THREE.Mesh(new THREE.LatheGeometry(shoreProfile, 48), shoreCollarMat);
  shoreCollarMesh.name = 'Sunspire_OasisShoreCollar';
  shoreCollarMesh.receiveShadow = true;
  oasisGroup.add(shoreCollarMesh);

  // Gentle glowing shore shimmer ring inside the oasis water
  const oasisRippleRing = new THREE.Mesh(
    new THREE.RingGeometry(SUNSPIRE_OASIS_RADIUS * 0.52, SUNSPIRE_OASIS_RADIUS * 0.64, 32),
    new THREE.MeshBasicMaterial({
      color: 0x99f6e4,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  oasisRippleRing.rotation.x = -Math.PI / 2;
  oasisRippleRing.position.y = SUNSPIRE_OASIS_WATER_Y + 0.02;
  oasisGroup.add(oasisRippleRing);

  // Floating oasis lotus lily pads & coral lotus blossoms
  const lilyPadMat = new THREE.MeshStandardMaterial({ color: 0x2e9a59, roughness: 0.65 });
  const lotusMat = new THREE.MeshStandardMaterial({
    color: 0xfda4af,
    emissive: 0xf43f5e,
    emissiveIntensity: 0.2,
    roughness: 0.4,
  });
  for (let i = 0; i < 6; i++) {
    const la = (i / 6) * Math.PI * 2 + 0.35;
    const lr = 1.8 + (i % 3) * 1.15;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 12), lilyPadMat);
    pad.position.set(Math.cos(la) * lr, SUNSPIRE_OASIS_WATER_Y + 0.02, Math.sin(la) * lr);
    oasisGroup.add(pad);
    if (i % 2 === 0) {
      const bloom = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), lotusMat);
      bloom.scale.set(1.1, 0.65, 1.1);
      bloom.position.set(Math.cos(la) * lr, SUNSPIRE_OASIS_WATER_Y + 0.14, Math.sin(la) * lr);
      oasisGroup.add(bloom);
    }
  }

  // Smooth desert boulders & lush oasis reeds ringing the shoreline
  const shoreBoulderGeo = new THREE.DodecahedronGeometry(0.72, 1);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rng.range(-0.1, 0.1);
    const dist = SUNSPIRE_OASIS_RADIUS + rng.range(0.35, 1.35);
    const rx = Math.cos(a) * dist;
    const rz = Math.sin(a) * dist;
    const ry = groundHeightAt(ox + rx, oz + rz, seedNum);
    const rock = new THREE.Mesh(shoreBoulderGeo, i % 3 === 0 ? redRockMat : sandstoneMat);
    rock.scale.set(rng.range(0.75, 1.35), rng.range(0.45, 0.78), rng.range(0.75, 1.25));
    rock.position.set(rx, ry + 0.16, rz);
    rock.rotation.set(rng.range(-0.2, 0.2), rng.range(0, Math.PI * 2), rng.range(-0.2, 0.2));
    rock.receiveShadow = true;
    oasisGroup.add(rock);
  }

  // 7 Gracefully Arched Swaying Desert Date-Palm Trees encircling the Oasis!
  const palmCrowns: { crown: THREE.Group; phase: number }[] = [];
  const frondGeo = new THREE.ConeGeometry(0.42, 3.15, 5);
  frondGeo.scale(1.0, 1.0, 0.18);
  frondGeo.translate(0, 1.55, 0);

  const buildPalmTree = (
    worldX: number,
    worldZ: number,
    height: number,
    leanYaw: number,
    leanAmt: number,
    phase: number,
  ): THREE.Group => {
    const palm = new THREE.Group();
    const py = groundHeightAt(worldX, worldZ, seedNum);
    palm.position.set(worldX, py - 0.12, worldZ);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(Math.sin(leanYaw) * leanAmt * 0.42, height * 0.45, Math.cos(leanYaw) * leanAmt * 0.42),
      new THREE.Vector3(Math.sin(leanYaw) * leanAmt, height, Math.cos(leanYaw) * leanAmt),
    ]);
    const trunkGeo = new THREE.TubeGeometry(curve, 10, 0.24, 7, false);
    // Taper trunk toward top
    const pos = trunkGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const yNorm = Math.max(0, Math.min(1, pos.getY(i) / height));
      const cPt = curve.getPoint(yNorm);
      const shrink = 1.0 - yNorm * 0.42;
      pos.setX(i, cPt.x + (pos.getX(i) - cPt.x) * shrink);
      pos.setZ(i, cPt.z + (pos.getZ(i) - cPt.z) * shrink);
    }
    trunkGeo.computeVertexNormals();
    const trunk = new THREE.Mesh(trunkGeo, palmTrunkMat);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    palm.add(trunk);

    const topPt = curve.getPoint(1);
    const crown = new THREE.Group();
    crown.position.copy(topPt);

    const heartCap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), palmTrunkMat);
    crown.add(heartCap);

    // 7 arching radiating emerald palm fronds
    const frondCount = 7;
    for (let f = 0; f < frondCount; f++) {
      const fa = (f / frondCount) * Math.PI * 2 + phase * 0.3;
      const frondHolder = new THREE.Group();
      frondHolder.rotation.y = fa;
      const frond = new THREE.Mesh(frondGeo, palmFrondMat);
      frond.rotation.x = 1.18 + (f % 2) * 0.16;
      frondHolder.add(frond);
      crown.add(frondHolder);
    }

    // Golden hanging date clusters nestled beneath the crown
    for (let d = 0; d < 3; d++) {
      const da = (d / 3) * Math.PI * 2 + 0.5;
      const bunch = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), dateGoldMat);
      bunch.scale.set(0.82, 1.35, 0.82);
      bunch.position.set(Math.cos(da) * 0.32, -0.35, Math.sin(da) * 0.32);
      crown.add(bunch);
    }

    palm.add(crown);
    palmCrowns.push({ crown, phase });
    colliders.push({ x: worldX, z: worldZ, r: 0.46 });
    return palm;
  };

  for (let p = 0; p < 7; p++) {
    const a = (p / 7) * Math.PI * 2 + 0.22;
    const dist = SUNSPIRE_OASIS_RADIUS + rng.range(1.4, 2.7);
    const px = ox + Math.cos(a) * dist;
    const pz = oz + Math.sin(a) * dist;
    // Lean slightly gracefully toward the turquoise pool
    const leanYaw = Math.atan2(ox - px, oz - pz);
    const palm = buildPalmTree(px, pz, rng.range(5.6, 7.6), leanYaw, rng.range(1.1, 1.9), p * 0.9);
    group.add(palm);
  }
  group.add(oasisGroup);

  // =========================================================================
  // 3. SUNLIT SANDSTONE ARCHES, DESERT OBELISKS & SAGUARO CACTI
  // =========================================================================
  const archesGroup = new THREE.Group();
  archesGroup.name = 'Sunspire_SandstoneArches';

  const buildSandstoneArch = (
    ax: number,
    az: number,
    yaw: number,
    spanRadius: number,
    tubeRadius: number,
  ) => {
    const archGrp = new THREE.Group();
    const ay = groundHeightAt(ax, az, seedNum);
    archGrp.position.set(ax, ay - 0.35, az);
    archGrp.rotation.y = yaw;

    const archMesh = new THREE.Mesh(
      new THREE.TorusGeometry(spanRadius, tubeRadius, 9, 20, Math.PI),
      redRockMat,
    );
    archMesh.scale.set(1.0, 1.15, 0.85);
    archMesh.castShadow = true;
    archMesh.receiveShadow = true;
    archGrp.add(archMesh);

    for (const side of [-1, 1]) {
      const foot = new THREE.Mesh(
        new THREE.CylinderGeometry(tubeRadius * 1.15, tubeRadius * 1.45, 2.4, 8),
        sandstoneMat,
      );
      foot.position.set(side * spanRadius, 0.65, 0);
      foot.castShadow = true;
      foot.receiveShadow = true;
      archGrp.add(foot);

      const wx = ax + Math.cos(yaw) * side * spanRadius;
      const wz = az - Math.sin(yaw) * side * spanRadius;
      colliders.push({ x: wx, z: wz, r: tubeRadius * 1.3 });
    }
    archesGroup.add(archGrp);
  };

  // Western entrance desert gateway arch visible from the Meadow!
  buildSandstoneArch(88.5, 1.5, Math.PI * 0.46, 5.2, 0.92);
  // Dramatic eastern canyon crest arch framing Sunspire Dunes
  buildSandstoneArch(133.5, 9.0, -0.52, 6.8, 1.18);

  // Sculpted ancient sandstone sun-obelisk flanking the Snake QQ terrace
  const obeliskSpots: [number, number][] = [
    [111.5, -14.5],
    [120.5, -13.5],
  ];
  for (const [obx, obz] of obeliskSpots) {
    const oby = groundHeightAt(obx, obz, seedNum);
    const ob = new THREE.Group();
    ob.position.set(obx, oby, obz);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 1.4), sandstoneMat);
    plinth.position.y = 0.25;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.54, 4.1, 4), sandstoneMat);
    shaft.rotation.y = Math.PI / 4;
    shaft.position.y = 2.45;
    shaft.castShadow = true;
    const ring = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 0.84), turquoiseInlayMat);
    ring.position.y = 3.5;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.72, 4), mats.brassMetal);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 4.86;
    ob.add(plinth, shaft, ring, cap);
    archesGroup.add(ob);
    colliders.push({ x: obx, z: obz, r: 0.78 });
  }

  // Cheerful desert Saguaro cacti with tiny coral blooms dotted safely around the outer dunes
  const cactusSpots: [number, number, number][] = [
    [95, -12, 0.95],
    [96, 15, 1.1],
    [126, 22, 1.05],
    [131, -12, 0.92],
    [114, 26, 1.08],
    [101, -22, 0.88],
    [122, -21, 1.0],
  ];
  const cactusBloomMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.5 });
  for (const [cx, cz, sc] of cactusSpots) {
    if (Math.hypot(cx, cz) > PLAYABLE_RADIUS - 7) continue;
    const cy = groundHeightAt(cx, cz, seedNum);
    const cGrp = new THREE.Group();
    cGrp.position.set(cx, cy, cz);
    cGrp.rotation.y = rng.range(0, Math.PI * 2);
    cGrp.scale.setScalar(sc);

    const stem = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.95, 6, 10), cactusMat);
    stem.position.y = 1.25;
    stem.castShadow = true;
    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.75, 5, 8), cactusMat);
    armL.position.set(-0.56, 1.48, 0);
    const armLJoin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 7), cactusMat);
    armLJoin.rotation.z = Math.PI / 2;
    armLJoin.position.set(-0.34, 1.18, 0);
    const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.65, 5, 8), cactusMat);
    armR.position.set(0.54, 1.72, 0);
    const armRJoin = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.4, 7), cactusMat);
    armRJoin.rotation.z = Math.PI / 2;
    armRJoin.position.set(0.32, 1.44, 0);
    const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), cactusBloomMat);
    bloom.position.set(0, 2.55, 0);
    cGrp.add(stem, armL, armLJoin, armR, armRJoin, bloom);
    archesGroup.add(cGrp);
    colliders.push({ x: cx, z: cz, r: 0.42 * sc });
  }
  group.add(archesGroup);

  // =========================================================================
  // 4. THREE COLLECTIBLE GOLDEN SUNFIRE DATE CLUSTERS (SUNSPIRE_DATE_SPOTS)
  // =========================================================================
  const datesGroup = new THREE.Group();
  datesGroup.name = 'Sunspire_SunfireDates';
  const dateRuntimes: SunfireDateRuntime[] = [];

  for (let i = 0; i < SUNSPIRE_DATE_SPOTS.length; i++) {
    const spot = SUNSPIRE_DATE_SPOTS[i];
    const dy = groundHeightAt(spot.x, spot.z, seedNum);
    const dGrp = new THREE.Group();
    dGrp.name = `SunfireDate_${spot.id}`;
    dGrp.position.set(spot.x, dy, spot.z);

    // Low warm sandstone dish pedestal so the dates sit crisply above the sand
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.72, 0.24, 10), warmTrimMat);
    dish.position.y = 0.1;
    dish.receiveShadow = true;
    dGrp.add(dish);

    // Floating bobbing cluster of 3 plump golden Sunfire Dates with emerald leaf crown
    const cluster = new THREE.Group();
    cluster.position.y = 0.88;
    const dateOffsets: [number, number, number][] = [
      [-0.18, 0.04, 0.08],
      [0.18, 0.02, 0.08],
      [0.0, 0.14, -0.14],
    ];
    for (const [oxx, oyy, ozz] of dateOffsets) {
      const berry = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), dateGoldMat);
      berry.scale.set(0.84, 1.38, 0.84);
      berry.position.set(oxx, oyy, ozz);
      berry.castShadow = true;
      cluster.add(berry);
    }
    for (let l = 0; l < 4; l++) {
      const la = (l / 4) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 5), palmFrondMat);
      leaf.position.set(Math.cos(la) * 0.16, 0.38, Math.sin(la) * 0.16);
      leaf.rotation.z = -Math.cos(la) * 0.75;
      leaf.rotation.x = Math.sin(la) * 0.75;
      cluster.add(leaf);
    }
    dGrp.add(cluster);

    // Pulsing golden discovery ring flush above ground
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.98, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.24;
    dGrp.add(ring);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mats.glowHaloMap,
        color: 0xffcf54,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.set(0, 0.92, 0);
    halo.scale.setScalar(1.85);
    dGrp.add(halo);

    datesGroup.add(dGrp);
    dateRuntimes.push({
      id: spot.id,
      x: spot.x,
      y: dy,
      z: spot.z,
      group: dGrp,
      cluster,
      ring,
      halo,
      collected: false,
    });
    exclusions.push({ x: spot.x, z: spot.z, r: 2.8 });
  }
  group.add(datesGroup);

  // =========================================================================
  // 5. LIGHTWEIGHT GOLDEN DESERT DUST & SUNBEAM MOTES
  // =========================================================================
  const dustCount = 68;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustBaseOffsets = new Float32Array(dustCount * 3);
  const dustSpeeds = new Float32Array(dustCount);

  for (let i = 0; i < dustCount; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = Math.sqrt(rng.next()) * (SUNSPIRE_RADIUS - 3);
    const px = SUNSPIRE_COORDS.x + Math.cos(a) * r;
    const pz = SUNSPIRE_COORDS.z + Math.sin(a) * r;
    const py = groundHeightAt(px, pz, seedNum) + rng.range(0.6, 8.5);
    dustBaseOffsets[i * 3] = px;
    dustBaseOffsets[i * 3 + 1] = py;
    dustBaseOffsets[i * 3 + 2] = pz;
    dustPositions[i * 3] = px;
    dustPositions[i * 3 + 1] = py;
    dustPositions[i * 3 + 2] = pz;
    dustSpeeds[i] = rng.range(0.45, 1.15);
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffe49e,
    map: mats.glowHaloMap,
    size: 0.44,
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.name = 'Sunspire_DesertDustPoints';
  group.add(dustPoints);

  const setCollectedDates = (collectedIds: readonly string[]) => {
    const set = new Set(collectedIds);
    for (const d of dateRuntimes) {
      const done = set.has(d.id);
      d.collected = done;
      d.cluster.visible = !done;
      d.ring.visible = !done;
      d.halo.visible = !done;
    }
  };

  const rig: SunspireDunesRig = {
    root: group,
    bazaarGroup,
    bazaarServePoint,
    merchant,
    oasisWaterMesh,
    oasisRippleRing,
    palmCrowns,
    bazaarLanternGlows,
    dateRuntimes,
    dustPoints,
    dustBaseOffsets,
    dustSpeeds,
    setCollectedDates,
  };

  return { group, rig, colliders, exclusions };
}

/**
 * Per-frame zero-allocation animation for Sunspire Dunes, Merchant Scorch, Oasis Palms, and Sunfire Dates.
 * Distance-culled cleanly when the Guardian is far from the eastern dunes to preserve iPad 60fps.
 */
export function animateSunspireDunesRig(
  rig: SunspireDunesRig,
  timeSec: number,
  dt: number,
  playerDistToBazaar: number,
  playerDistToCenter?: number,
  maxCullRadius = 112,
): void {
  // Distance-cull the entire Sunspire Dunes landmark outside fog horizon (0 draw calls across the rest of QQ Land!)
  const centerDist = playerDistToCenter ?? playerDistToBazaar;
  const landmarkVisible = centerDist < maxCullRadius;
  rig.root.visible = landmarkVisible;
  if (!landmarkVisible) return;

  // Distance cull fine details & animations when far from the eastern bazaar
  const merchantNear = playerDistToBazaar <= 76;
  rig.merchant.root.visible = merchantNear;
  if (playerDistToBazaar > 82) {
    rig.dustPoints.visible = false;
    rig.oasisRippleRing.visible = false;
    return;
  }
  rig.dustPoints.visible = true;
  rig.oasisRippleRing.visible = true;

  // 1. Animate Merchant Scorch (cheerful bounce, waving pincer, swaying lantern tail)
  const m = rig.merchant;
  if (m.celebrateTimer > 0) {
    m.celebrateTimer = Math.max(0, m.celebrateTimer - dt);
  }
  const nearFactor = playerDistToBazaar < 14 ? 1 : 0.35;
  const celebBoost = m.celebrateTimer > 0 ? 1.8 : 1.0;

  m.bodyPivot.position.y =
    0.42 + Math.abs(Math.sin(timeSec * 3.1 * celebBoost)) * (m.celebrateTimer > 0 ? 0.14 : 0.045);
  m.headGroup.rotation.y = Math.sin(timeSec * 1.45) * 0.22 * nearFactor;
  m.headGroup.rotation.z = Math.sin(timeSec * 2.1) * 0.06;

  // Right pincer waves warmly whenever a Guardian approaches or shops!
  m.rightPincer.rotation.x = -0.35 - Math.sin(timeSec * 5.2 * celebBoost) * 0.28 * nearFactor;
  m.rightPincer.rotation.z = Math.sin(timeSec * 4.4 * celebBoost) * 0.24 * nearFactor;
  // Left pincer gently presents the gleaming Sun Token coin
  m.leftPincer.rotation.x = -0.22 + Math.sin(timeSec * 2.2) * 0.08;
  m.leftPincer.rotation.z = -0.08 + Math.sin(timeSec * 1.9) * 0.06;

  // Curled tail sways gracefully with the dangling brass bazaar lantern
  m.tailPivot.rotation.x = Math.sin(timeSec * 1.8) * 0.08;
  m.tailPivot.rotation.z = Math.sin(timeSec * 1.35) * 0.12;
  m.tailLantern.rotation.z = -m.tailPivot.rotation.z * 0.9 + Math.sin(timeSec * 2.7) * 0.11;
  m.tailLantern.rotation.x = Math.cos(timeSec * 2.2) * 0.08;

  // 2. Bazaar lantern glow pulse
  for (let i = 0; i < rig.bazaarLanternGlows.length; i++) {
    const sp = rig.bazaarLanternGlows[i];
    const baseScale = (sp.userData.baseScale as number) || 1.6;
    const baseOp = (sp.userData.baseOpacity as number) || 0.55;
    const pulse = 0.92 + Math.sin(timeSec * 3.2 + i * 1.4) * 0.1;
    sp.scale.setScalar(baseScale * pulse);
    (sp.material as THREE.SpriteMaterial).opacity = baseOp * (0.9 + Math.sin(timeSec * 2.6 + i) * 0.12);
  }

  // 3. Oasis palm frond breeze & water shimmer ripple
  for (let i = 0; i < rig.palmCrowns.length; i++) {
    const pc = rig.palmCrowns[i];
    pc.crown.rotation.z = Math.sin(timeSec * 1.35 + pc.phase) * 0.055;
    pc.crown.rotation.x = Math.cos(timeSec * 1.05 + pc.phase * 1.3) * 0.04;
  }
  const ripplePulse = 0.88 + Math.sin(timeSec * 1.9) * 0.14;
  rig.oasisRippleRing.scale.setScalar(ripplePulse);
  (rig.oasisRippleRing.material as THREE.MeshBasicMaterial).opacity =
    0.26 + Math.sin(timeSec * 1.9) * 0.1;

  // 4. Collectible golden Sunfire Dates gentle hover & ring pulse
  for (let i = 0; i < rig.dateRuntimes.length; i++) {
    const d = rig.dateRuntimes[i];
    if (d.collected) continue;
    d.cluster.position.y = 0.88 + Math.sin(timeSec * 2.6 + i * 1.9) * 0.13;
    d.cluster.rotation.y = timeSec * 1.15 + i;
    const ringS = 0.92 + Math.sin(timeSec * 3.1 + i) * 0.14;
    d.ring.scale.setScalar(ringS);
    d.halo.scale.setScalar(1.75 + Math.sin(timeSec * 2.8 + i) * 0.25);
  }

  // 5. Golden drifting desert dust motes
  const posAttr = rig.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const base = rig.dustBaseOffsets;
  const spd = rig.dustSpeeds;
  for (let i = 0; i < spd.length; i++) {
    const i3 = i * 3;
    const s = spd[i];
    arr[i3] = base[i3] + Math.sin(timeSec * 0.55 * s + i) * 2.2;
    arr[i3 + 1] = base[i3 + 1] + Math.cos(timeSec * 0.72 * s + i * 0.7) * 0.75;
    arr[i3 + 2] = base[i3 + 2] + Math.cos(timeSec * 0.48 * s + i * 1.3) * 2.2;
  }
  posAttr.needsUpdate = true;
}
