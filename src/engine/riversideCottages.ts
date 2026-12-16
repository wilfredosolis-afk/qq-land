import * as THREE from 'three';
import type { WorldMaterials } from './textures';
import { createTaperedTubeGeometry } from './qqModels';
import { applyQQRealismShader } from './qqShaders';
import type { CottageId, WildflowerKind } from '../game/cottageQuests';
import { animateCottageChimneySmoke, createCottageChimneySmoke } from './otterCottage';
import { batchStaticMeshesByMaterial } from './scenePerfUtils';

export interface VisibleInteriorCottageRig {
  id: Exclude<CottageId, 'otter_family'>;
  root: THREE.Group;
  interiorGroup: THREE.Group;
  interiorLight: THREE.PointLight;
  chimneySmoke: THREE.Sprite[];
  animate: (dt: number, timeSec: number, celebrateAlpha: number) => void;
}

interface CottageShellTheme {
  exteriorWallHex: string;
  interiorPlasterHex: string;
  wainscotHex: string;
  floorHex: string;
  rugMainHex: string;
  rugTrimHex: string;
  curtainHex: string;
  roofMat: THREE.Material;
  doorHex: string;
  blossomColors: string[];
  lightHex: string;
  lightIntensity: number;
}

interface CottageShellParts {
  root: THREE.Group;
  interiorGroup: THREE.Group;
  interiorLight: THREE.PointLight;
  chimneySmoke: THREE.Sprite[];
}

/**
 * Builds the shared hollow storybook cottage shell matching OTTER_COTTAGE_LOCAL exactly
 * (front wall at local +Z = 1.95, panoramic crystal-clear picture window centered at x = 0.76, y = 1.70,
 * deep stone foundation reaching -1.26m below local origin so riverbank slopes never float).
 */
function buildHollowCottageShell(theme: CottageShellTheme, mats: WorldMaterials): CottageShellParts {
  const root = new THREE.Group();
  root.name = 'Cottage_HollowShell';
  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'Cottage_Interior';
  root.add(interiorGroup);

  const exteriorWallMat = new THREE.MeshStandardMaterial({
    color: theme.exteriorWallHex,
    roughness: 0.88,
  });
  const interiorPlasterMat = new THREE.MeshStandardMaterial({
    color: theme.interiorPlasterHex,
    roughness: 0.9,
  });
  const wainscotMat = new THREE.MeshStandardMaterial({
    color: theme.wainscotHex,
    roughness: 0.78,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    color: theme.floorHex,
    roughness: 0.74,
  });
  const rugMainMat = new THREE.MeshStandardMaterial({
    color: theme.rugMainHex,
    roughness: 0.92,
  });
  const rugTrimMat = new THREE.MeshStandardMaterial({
    color: theme.rugTrimHex,
    roughness: 0.86,
  });
  const curtainMat = new THREE.MeshStandardMaterial({
    color: theme.curtainHex,
    roughness: 0.88,
  });
  const doorMat = new THREE.MeshStandardMaterial({
    color: theme.doorHex,
    roughness: 0.76,
  });

  const clearGlassMat: THREE.MeshStandardMaterial = mats.lightweightPbr
    ? new THREE.MeshStandardMaterial({
        color: '#e8f7ff',
        transparent: true,
        opacity: 0.12,
        roughness: 0.08,
        metalness: 0.08,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshPhysicalMaterial({
        color: '#e8f7ff',
        transparent: true,
        opacity: 0.12,
        roughness: 0.08,
        metalness: 0.05,
        clearcoat: 1.0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

  // 1. Deep riverstone foundation plinth (1.7m tall sinking well below bank slopes)
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(5.1, 1.7, 4.46), mats.stoneMasonry);
  foundation.position.set(0, -0.61, 0);
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  root.add(foundation);

  // Interior hardwood floor (top y = 0.27) + woven oval rug
  const floor = new THREE.Mesh(new THREE.BoxGeometry(4.52, 0.06, 3.92), floorMat);
  floor.position.set(0, 0.24, 0);
  floor.receiveShadow = true;
  root.add(floor);

  const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.34, 1.36, 0.024, 20), rugMainMat);
  rug.scale.set(1.12, 1, 0.84);
  rug.position.set(0.76, 0.295, 0.24);
  const rugTrim = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.22, 20), rugTrimMat);
  rugTrim.rotation.x = -Math.PI / 2;
  rugTrim.scale.set(1.12, 0.84, 1);
  rugTrim.position.set(0.76, 0.312, 0.24);
  interiorGroup.add(rug, rugTrim);

  // 2. Hollow walls with real cutout picture window openings
  const wallT = 0.18;
  const addWallSeg = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material = exteriorWallMat,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  // Back wall (z = -1.95) & Left wall (x = -2.25)
  addWallSeg(4.68, 2.8, wallT, 0, 1.64, -1.95);
  addWallSeg(4.36, 0.92, 0.05, 0, 0.73, -1.84, wainscotMat);
  addWallSeg(4.36, 1.86, 0.05, 0, 2.12, -1.84, interiorPlasterMat);

  addWallSeg(wallT, 2.8, 4.08, -2.25, 1.64, 0);
  addWallSeg(0.05, 0.92, 3.74, -2.14, 0.73, 0, wainscotMat);
  addWallSeg(0.05, 1.86, 3.74, -2.14, 2.12, 0, interiorPlasterMat);

  // Front wall (z = +1.95) with large panoramic opening (x: -0.28..+1.88, y: 1.02..2.38)
  addWallSeg(2.04, 2.8, wallT, -1.3, 1.64, 1.95);
  addWallSeg(2.16, 0.78, wallT, 0.8, 0.63, 1.95);
  addWallSeg(2.16, 0.66, wallT, 0.8, 2.71, 1.95);
  addWallSeg(0.46, 2.8, wallT, 2.11, 1.64, 1.95);

  // Right side wall (x = +2.25) with open side window
  addWallSeg(wallT, 2.8, 1.24, 2.25, 1.64, -1.4);
  addWallSeg(wallT, 2.8, 1.24, 2.25, 1.64, 1.4);
  addWallSeg(wallT, 0.86, 1.56, 2.25, 0.67, 0);
  addWallSeg(wallT, 0.72, 1.56, 2.25, 2.68, 0);

  // Corner timber posts & eaves
  [
    [-2.28, -1.98],
    [2.28, -1.98],
    [-2.28, 1.98],
    [2.28, 1.98],
  ].forEach(([tx, tz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.9, 0.24), mats.woodBark);
    post.position.set(tx, 1.66, tz);
    post.castShadow = true;
    root.add(post);
  });
  const eaveF = new THREE.Mesh(new THREE.BoxGeometry(4.84, 0.22, 0.26), mats.woodBark);
  eaveF.position.set(0, 3.06, 1.98);
  const eaveB = eaveF.clone();
  eaveB.position.z = -1.98;
  root.add(eaveF, eaveB);

  // Interior wooden ceiling & exposed rafters
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(4.44, 0.08, 3.84), wainscotMat);
  ceiling.position.set(0, 3.0, 0);
  root.add(ceiling);
  [-1.2, 0, 1.2].forEach((bx) => {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 3.82), mats.woodBark);
    rafter.position.set(bx, 2.89, 0);
    root.add(rafter);
  });

  // 3. Panoramic front window frame, clear glass, curtains & planter box
  const fWinFrameTop = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.12, 0.26), mats.woodBark);
  fWinFrameTop.position.set(0.8, 2.41, 1.98);
  const fWinSill = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.13, 0.36), mats.woodBark);
  fWinSill.position.set(0.8, 1.0, 2.02);
  const fWinPostL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.46, 0.24), mats.woodBark);
  fWinPostL.position.set(-0.28, 1.7, 1.98);
  const fWinPostR = fWinPostL.clone();
  fWinPostR.position.x = 1.88;
  const muntinTop = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.045, 0.05), mats.woodBark);
  muntinTop.position.set(0.8, 2.24, 1.97);
  root.add(fWinFrameTop, fWinSill, fWinPostL, fWinPostR, muntinTop);

  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 1.34), clearGlassMat);
  frontGlass.position.set(0.8, 1.7, 1.97);
  frontGlass.renderOrder = 3;
  root.add(frontGlass);

  [-0.2, 1.8].forEach((cx) => {
    const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.115, 1.32, 8), curtainMat);
    drape.scale.set(0.85, 1, 0.5);
    drape.position.set(cx, 1.7, 1.8);
    root.add(drape);
  });

  // Flower/herb planter beneath front window sill
  const planter = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.24, 0.3), mats.woodTrim);
  planter.position.set(0.8, 0.84, 2.18);
  root.add(planter);
  for (let i = 0; i < 8; i++) {
    const bx = 0.06 + i * 0.21;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), mats.foliageCanopy);
    leaf.position.set(bx, 0.98, 2.2);
    const bloom = new THREE.Mesh(
      new THREE.SphereGeometry(0.056, 6, 6),
      new THREE.MeshStandardMaterial({
        color: theme.blossomColors[i % theme.blossomColors.length],
        roughness: 0.65,
      }),
    );
    bloom.position.set(bx + ((i % 2) - 0.5) * 0.04, 1.05, 2.23);
    root.add(leaf, bloom);
  }

  // Side window frame & clear pane
  const sWinTop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 1.72), mats.woodBark);
  sWinTop.position.set(2.26, 2.34, 0);
  const sWinBot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.11, 1.76), mats.woodBark);
  sWinBot.position.set(2.28, 1.08, 0);
  const sWinL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.32, 0.11), mats.woodBark);
  sWinL.position.set(2.26, 1.71, -0.8);
  const sWinR = sWinL.clone();
  sWinR.position.z = 0.8;
  const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.54, 1.22), clearGlassMat);
  sideGlass.rotation.y = Math.PI / 2;
  sideGlass.position.set(2.26, 1.71, 0);
  sideGlass.renderOrder = 3;
  root.add(sWinTop, sWinBot, sWinL, sWinR, sideGlass);

  // 4. Exterior door, stone step & porch lantern
  const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.12, 0.2), mats.woodBark);
  doorFrameTop.position.set(-1.32, 2.11, 2.04);
  const doorFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.86, 0.2), mats.woodBark);
  doorFrameL.position.set(-1.84, 1.2, 2.04);
  const doorFrameR = doorFrameL.clone();
  doorFrameR.position.x = -0.8;
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.78, 0.14), doorMat);
  door.position.set(-1.32, 1.18, 2.04);
  const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), mats.brassMetal);
  doorKnob.position.set(-0.98, 1.15, 2.14);
  const doorStep = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.44, 0.86), mats.stoneTrim);
  doorStep.position.set(-1.32, 0.1, 2.38);
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.36), mats.woodBark);
  bracket.position.set(-0.62, 2.34, 2.18);
  const porchLantern = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mats.glowPaper);
  porchLantern.scale.set(0.88, 1.15, 0.88);
  porchLantern.position.set(-0.62, 2.18, 2.32);
  const porchCap = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.14, 8), mats.brassMetal);
  porchCap.position.set(-0.62, 2.34, 2.32);
  root.add(
    doorFrameTop,
    doorFrameL,
    doorFrameR,
    door,
    doorKnob,
    doorStep,
    bracket,
    porchLantern,
    porchCap,
  );

  // 5. Pitched gable roof + gable end walls + stone chimney
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(5.68, 0.28, 3.24), theme.roofMat);
  roofL.position.set(0, 4.02, 1.24);
  roofL.rotation.x = 0.64;
  roofL.castShadow = true;
  roofL.receiveShadow = true;
  const roofR = new THREE.Mesh(new THREE.BoxGeometry(5.68, 0.28, 3.24), theme.roofMat);
  roofR.position.set(0, 4.02, -1.24);
  roofR.rotation.x = -0.64;
  roofR.castShadow = true;
  roofR.receiveShadow = true;
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 5.76, 8), mats.woodTrim);
  ridge.rotation.z = Math.PI / 2;
  ridge.position.set(0, 5.04, 0);

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.06, 0);
  gableShape.lineTo(2.06, 0);
  gableShape.lineTo(0, 1.98);
  gableShape.closePath();
  const gableEndGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.22, bevelEnabled: false });
  gableEndGeo.rotateY(Math.PI / 2);
  const gableLeft = new THREE.Mesh(gableEndGeo, exteriorWallMat);
  gableLeft.position.set(-2.34, 3.02, 0);
  const gableRight = new THREE.Mesh(gableEndGeo, exteriorWallMat);
  gableRight.position.set(2.12, 3.02, 0);
  root.add(roofL, roofR, ridge, gableLeft, gableRight);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.74, 2.65, 0.74), mats.stoneMasonry);
  chimney.position.set(0.76, 4.55, -1.35);
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.92), mats.stoneTrim);
  chimneyCap.position.set(0.76, 5.9, -1.35);
  root.add(chimney, chimneyCap);

  // Soft radial-faded translucent chimney smoke wisps matching the Sanctuary Campfire
  const chimneySmoke = createCottageChimneySmoke(mats, mats.lightweightPbr ? 3 : 4, 0.76, 6.06, -1.35);
  chimneySmoke.forEach((puff) => root.add(puff));

  // Hanging brass pendant lamp inside
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 6), mats.brassMetal);
  chain.position.set(0.76, 2.74, 0.22);
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.18, 12), mats.brassMetal);
  lampShade.position.set(0.76, 2.5, 0.22);
  const lampGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mats.glowPaper);
  lampGlobe.position.set(0.76, 2.4, 0.22);
  interiorGroup.add(chain, lampShade, lampGlobe);

  // Single interior PointLight starts DISABLED — engine activates ONLY the single nearest cottage to keep PointLights <= 3!
  const interiorLight = new THREE.PointLight(theme.lightHex, theme.lightIntensity, 8.8, 1.6);
  interiorLight.position.set(0.76, 2.15, 0.45);
  interiorLight.visible = false;
  interiorGroup.add(interiorLight);

  return { root, interiorGroup, interiorLight, chimneySmoke };
}

function animateChimneySmoke(smoke: THREE.Sprite[], timeSec: number, phaseOffset: number): void {
  animateCottageChimneySmoke(smoke, timeSec, phaseOffset, 0.76, 6.06, -1.35);
}

/**
 * 1. PUFFERFISH APOTHECARY (West Creek Bank)
 * Cozy seafoam-and-driftwood potion shop with glowing bottles, bubbling emerald cauldron,
 * brass scales, hanging dried herbs, and bespectacled Dr. Pip the Pufferfish stirring tonics!
 */
export function buildPufferApothecaryCottageRig(mats: WorldMaterials): VisibleInteriorCottageRig {
  const tealRoofMat = new THREE.MeshStandardMaterial({
    color: '#2c5e63',
    roughness: 0.78,
  });

  const shell = buildHollowCottageShell(
    {
      exteriorWallHex: '#d8ece6',
      interiorPlasterHex: '#e6f2ec',
      wainscotHex: '#3f5f5c',
      floorHex: '#594230',
      rugMainHex: '#256b6e',
      rugTrimHex: '#e9c46a',
      curtainHex: '#3b9a8e',
      roofMat: tealRoofMat,
      doorHex: '#2e6b66',
      blossomColors: ['#a5f3fc', '#c084fc', '#6ee7b7', '#fde047'],
      lightHex: '#7ef2c8',
      lightIntensity: 4.5,
    },
    mats,
  );

  const { root, interiorGroup, interiorLight, chimneySmoke } = shell;

  // Exterior hanging apothecary potion sign beside front door
  const signPost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.42), mats.woodBark);
  signPost.position.set(-1.95, 2.35, 2.15);
  const signFlask = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 10, 8),
    new THREE.MeshStandardMaterial({
      color: '#34d399',
      emissive: '#10b981',
      emissiveIntensity: 0.55,
      roughness: 0.2,
    }),
  );
  signFlask.position.set(-1.95, 2.08, 2.28);
  const signNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.14, 8), mats.brassMetal);
  signNeck.position.set(-1.95, 2.24, 2.28);
  root.add(signPost, signFlask, signNeck);

  // Back wall tall oak apothecary shelving stocked with glowing glass potion bottles
  const shelfCabinet = new THREE.Mesh(new THREE.BoxGeometry(2.65, 2.15, 0.36), mats.woodTrim);
  shelfCabinet.position.set(0.65, 1.34, -1.62);
  interiorGroup.add(shelfCabinet);

  const bottleColors = ['#34d399', '#38bdf8', '#c084fc', '#fbbf24', '#fb7185', '#67e8f9'];
  for (let row = 0; row < 3; row++) {
    const shelfY = 0.92 + row * 0.52;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.06, 0.44), mats.woodBark);
    plank.position.set(0.65, shelfY, -1.56);
    interiorGroup.add(plank);

    for (let col = 0; col < 7; col++) {
      const bx = -0.42 + col * 0.35;
      const bColor = bottleColors[(row * 3 + col) % bottleColors.length];
      const bottleMat = new THREE.MeshStandardMaterial({
        color: bColor,
        emissive: bColor,
        emissiveIntensity: 0.45,
        roughness: 0.18,
      });
      const isRound = (row + col) % 2 === 0;
      const flask = new THREE.Mesh(
        isRound ? new THREE.SphereGeometry(0.085, 9, 8) : new THREE.CylinderGeometry(0.055, 0.075, 0.22, 8),
        bottleMat,
      );
      flask.position.set(bx, shelfY + (isRound ? 0.11 : 0.14), -1.5);
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.05, 6), mats.woodTrim);
      cork.position.set(bx, shelfY + (isRound ? 0.21 : 0.26), -1.5);
      interiorGroup.add(flask, cork);
    }
  }

  // Hanging dried lavender & sage herb bundles from ceiling rafters
  [-0.25, 0.35, 1.25].forEach((hx, idx) => {
    const herb = new THREE.Mesh(
      new THREE.ConeGeometry(0.09, 0.34, 7),
      new THREE.MeshStandardMaterial({ color: idx === 1 ? '#a855f7' : '#4d9c58', roughness: 0.85 }),
    );
    herb.position.set(hx, 2.55, -0.65);
    interiorGroup.add(herb);
  });

  // Oak apothecary counter & bubbling copper cauldron right behind the window!
  const counterX = 0.76;
  const counterZ = 0.28;
  const counterTopY = 0.96;
  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.68, 0.82), mats.woodTrim);
  counter.position.set(counterX, 0.61, counterZ);
  const counterSlab = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.08, 0.92), mats.woodBark);
  counterSlab.position.set(counterX, counterTopY, counterZ);
  interiorGroup.add(counter, counterSlab);

  // Copper Cauldron with glowing bubbling emerald potion
  const cauldronX = counterX + 0.04;
  const cauldronZ = counterZ + 0.02;
  const cauldronMat = new THREE.MeshStandardMaterial({ color: '#3b2f2f', roughness: 0.45, metalness: 0.6 });
  const cauldron = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 10, 0, Math.PI * 2, 0.35, Math.PI * 0.7), cauldronMat);
  cauldron.position.set(cauldronX, counterTopY + 0.24, cauldronZ);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 8, 16), mats.brassMetal);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(cauldronX, counterTopY + 0.39, cauldronZ);
  const brewMat = new THREE.MeshStandardMaterial({
    color: '#34d399',
    emissive: '#10b981',
    emissiveIntensity: 0.85,
    roughness: 0.15,
  });
  const brewSurface = new THREE.Mesh(new THREE.CircleGeometry(0.22, 14), brewMat);
  brewSurface.rotation.x = -Math.PI / 2;
  brewSurface.position.set(cauldronX, counterTopY + 0.37, cauldronZ);
  interiorGroup.add(cauldron, rim, brewSurface);

  // Rising glowing emerald potion bubbles
  const bubbles: THREE.Mesh[] = [];
  const bubbleMat = new THREE.MeshBasicMaterial({
    color: '#a7f3d0',
    transparent: true,
    opacity: 0.72,
  });
  for (let b = 0; b < 5; b++) {
    const bub = new THREE.Mesh(new THREE.SphereGeometry(0.036, 7, 6), bubbleMat.clone());
    bub.position.set(cauldronX, counterTopY + 0.42, cauldronZ);
    interiorGroup.add(bub);
    bubbles.push(bub);
  }

  // Brass balance scale on left of counter + glowing blue tonic flask on right
  const scaleStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.045, 0.36, 8), mats.brassMetal);
  scaleStem.position.set(counterX - 0.58, counterTopY + 0.22, counterZ + 0.05);
  const scaleBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.024, 0.024), mats.brassMetal);
  scaleBar.position.set(counterX - 0.58, counterTopY + 0.39, counterZ + 0.05);
  const panL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.025, 10), mats.brassMetal);
  panL.position.set(counterX - 0.72, counterTopY + 0.25, counterZ + 0.05);
  const panR = panL.clone();
  panR.position.x = counterX - 0.44;
  interiorGroup.add(scaleStem, scaleBar, panL, panR);

  const tonicOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 8),
    new THREE.MeshStandardMaterial({
      color: '#67e8f9',
      emissive: '#06b6d4',
      emissiveIntensity: 0.6,
      roughness: 0.16,
    }),
  );
  tonicOrb.position.set(counterX + 0.62, counterTopY + 0.14, counterZ + 0.08);
  interiorGroup.add(tonicOrb);

  // Dr. Pip the Pufferfish Apothecary (floating/bobbing cheerfully behind the cauldron facing +Z window!)
  const pufferRoot = new THREE.Group();
  pufferRoot.position.set(counterX, counterTopY + 0.64, counterZ - 0.56);
  interiorGroup.add(pufferRoot);

  const pufferGoldMat = new THREE.MeshStandardMaterial({ color: '#f3be5c', roughness: 0.58 });
  const pufferBellyMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.78 });
  const vestMat = new THREE.MeshStandardMaterial({ color: '#1b6b63', roughness: 0.8 });
  const darkEyeMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.08 });
  const glintMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });

  const bodySphere = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 14), pufferGoldMat);
  bodySphere.scale.set(1.06, 0.96, 1.0);
  pufferRoot.add(bodySphere);

  const bellyPatch = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), pufferBellyMat);
  bellyPatch.scale.set(0.95, 0.82, 0.68);
  bellyPatch.position.set(0, -0.07, 0.14);
  pufferRoot.add(bellyPatch);

  // Little apothecary collar/bow-tie vest
  const bowTie = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.06), vestMat);
  bowTie.position.set(0, -0.22, 0.29);
  pufferRoot.add(bowTie);

  // Cute round puffer spikes around crown & sides
  const spikeGeo = new THREE.ConeGeometry(0.036, 0.09, 6);
  const spikePositions: [number, number, number, number, number][] = [
    [0, 0.35, 0.02, 0, 0],
    [-0.24, 0.25, 0.06, 0, 0.65],
    [0.24, 0.25, 0.06, 0, -0.65],
    [-0.33, 0.04, -0.04, 0, 1.35],
    [0.33, 0.04, -0.04, 0, -1.35],
    [0, 0.26, -0.25, -0.7, 0],
  ];
  for (const [sx, sy, sz, rx, rz] of spikePositions) {
    const sp = new THREE.Mesh(spikeGeo, pufferGoldMat);
    sp.position.set(sx, sy, sz);
    sp.rotation.set(rx, 0, rz);
    pufferRoot.add(sp);
  }

  // Big expressive eyes + golden round spectacles!
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), darkEyeMat);
    eye.position.set(side * 0.135, 0.07, 0.29);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), glintMat);
    glint.position.set(side * 0.15, 0.09, 0.34);
    const specRing = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.012, 8, 16), mats.brassMetal);
    specRing.position.set(side * 0.135, 0.07, 0.345);
    pufferRoot.add(eye, glint, specRing);
  });
  const specBridge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.016), mats.brassMetal);
  specBridge.position.set(0, 0.07, 0.35);
  const poutMouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.042, 0.015, 6, 12),
    new THREE.MeshStandardMaterial({ color: '#f472b6', roughness: 0.45 }),
  );
  poutMouth.position.set(0, -0.055, 0.33);
  pufferRoot.add(specBridge, poutMouth);

  // Cute fluttering side fins & stirring ladle pivot
  const finL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), pufferBellyMat);
  finL.scale.set(1.2, 0.35, 0.75);
  finL.position.set(-0.37, -0.04, 0.08);
  const finR = finL.clone();
  finR.position.x = 0.37;
  pufferRoot.add(finL, finR);

  const ladlePivot = new THREE.Group();
  ladlePivot.position.set(cauldronX, counterTopY + 0.36, cauldronZ);
  const ladleStick = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 6), mats.woodTrim);
  ladleStick.position.set(0.12, 0.12, 0.04);
  ladleStick.rotation.z = -0.45;
  ladleStick.rotation.x = 0.18;
  ladlePivot.add(ladleStick);
  interiorGroup.add(ladlePivot);

  // Tiny wizard-apothecary cap perched on Dr. Pip's head
  const capBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.035, 14), vestMat);
  capBrim.position.set(0, 0.32, 0);
  const capCone = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.28, 10), vestMat);
  capCone.position.set(0, 0.46, -0.02);
  capCone.rotation.x = -0.15;
  pufferRoot.add(capBrim, capCone);

  batchStaticMeshesByMaterial(interiorGroup, {
    excludeRoots: new Set<THREE.Object3D>([pufferRoot, finL, finR, ladlePivot, ...bubbles, interiorLight]),
    includeHiddenRoot: true,
    namePrefix: 'PufferCottageInt',
  });

  return {
    id: 'puffer_apothecary',
    root,
    interiorGroup,
    interiorLight,
    chimneySmoke,
    animate: (_dt, timeSec, celebrateAlpha) => {
      animateChimneySmoke(chimneySmoke, timeSec, 0.15);

      const pulse = Math.sin(timeSec * 4.5) * 0.18;
      interiorLight.intensity = 4.4 + pulse + celebrateAlpha * 1.4;

      // Dr. Pip gently bobs, flutters fins, and puffs cheerfully during celebration!
      const puffScale = 1 + celebrateAlpha * 0.2 * (0.5 + 0.5 * Math.sin(timeSec * 10));
      pufferRoot.scale.setScalar(puffScale);
      pufferRoot.position.y =
        counterTopY + 0.64 + Math.sin(timeSec * 2.4) * 0.065 + celebrateAlpha * Math.abs(Math.sin(timeSec * 7)) * 0.14;
      pufferRoot.rotation.y = Math.sin(timeSec * 0.95) * 0.22;
      pufferRoot.rotation.z = Math.sin(timeSec * 1.6) * 0.06;
      finL.rotation.z = Math.sin(timeSec * 9.5) * 0.38;
      finR.rotation.z = -Math.sin(timeSec * 9.5) * 0.38;

      // Ladle stirs the emerald cauldron continuously
      ladlePivot.rotation.y = timeSec * (1.8 + celebrateAlpha * 2.5);

      // Rising emerald cauldron bubbles
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        const cyc = (timeSec * 0.62 + i * 0.2) % 1;
        const ang = i * 1.3 + timeSec * 1.2;
        b.position.set(
          cauldronX + Math.cos(ang) * (0.04 + cyc * 0.1),
          counterTopY + 0.38 + cyc * 0.68,
          cauldronZ + Math.sin(ang) * (0.04 + cyc * 0.1),
        );
        b.scale.setScalar(0.55 + Math.sin(cyc * Math.PI) * 0.85);
        (b.material as THREE.MeshBasicMaterial).opacity = Math.sin(cyc * Math.PI) * 0.72;
      }
    },
  };
}

/**
 * 2. CROCODILE RIVERSIDE WORKSHOP (East Creek Bank)
 * Warm cedar-and-riverstone artisan studio with oak workbench, golden Art Deco prototype statuette,
 * brass drafting blueprints, display shelves, and Master Crag the Crocodile chiseling away!
 */
export function buildCrocWorkshopCottageRig(mats: WorldMaterials): VisibleInteriorCottageRig {
  const shell = buildHollowCottageShell(
    {
      exteriorWallHex: '#e8dcc8',
      interiorPlasterHex: '#f2e5ce',
      wainscotHex: '#69492f',
      floorHex: '#593d27',
      rugMainHex: '#92400e',
      rugTrimHex: '#fbbf24',
      curtainHex: '#b45309',
      roofMat: mats.shingleRoof,
      doorHex: '#6e4526',
      blossomColors: ['#fbbf24', '#f97316', '#facc15', '#fef08a'],
      lightHex: '#ffc266',
      lightIntensity: 4.8,
    },
    mats,
  );

  const { root, interiorGroup, interiorLight, chimneySmoke } = shell;

  // Exterior brass sunburst artisan medallion hanging beside door
  const signCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), mats.brassMetal);
  signCrest.scale.set(1, 1, 0.35);
  signCrest.position.set(-1.32, 1.5, 2.13);
  root.add(signCrest);

  // Back wall blueprint parchment + Art Deco display shelf with miniature gilded carvings
  const blueprintFrame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.74, 0.05), mats.woodBark);
  blueprintFrame.position.set(0.76, 2.08, -1.78);
  const blueprintPaper = new THREE.Mesh(
    new THREE.BoxGeometry(1.02, 0.62, 0.06),
    new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.7 }),
  );
  blueprintPaper.position.set(0.76, 2.08, -1.775);
  const blueprintSun = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 6, 16), mats.brassMetal);
  blueprintSun.position.set(0.76, 2.08, -1.735);
  interiorGroup.add(blueprintFrame, blueprintPaper, blueprintSun);

  const displayShelf = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 0.42), mats.woodTrim);
  displayShelf.position.set(0.76, 1.38, -1.56);
  interiorGroup.add(displayShelf);

  // Miniature Art Deco carved gold & obsidian figurines on the display shelf
  [-0.65, 0.0, 0.65].forEach((fx, idx) => {
    const pedestal = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.14, 0.22),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.3, metalness: 0.4 }),
    );
    pedestal.position.set(0.76 + fx, 1.49, -1.54);
    const figurine = new THREE.Mesh(
      idx === 1 ? new THREE.OctahedronGeometry(0.14, 0) : new THREE.ConeGeometry(0.11, 0.28, 6),
      mats.brassMetal,
    );
    figurine.position.set(0.76 + fx, 1.68, -1.54);
    interiorGroup.add(pedestal, figurine);
  });

  // Heavy butcher-block workbench right behind the panoramic window!
  const benchX = 0.76;
  const benchZ = 0.3;
  const benchTopY = 0.96;
  const benchSlab = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.1, 0.86), mats.woodTrim);
  benchSlab.position.set(benchX, benchTopY, benchZ);
  interiorGroup.add(benchSlab);
  [
    [-0.8, -0.34],
    [0.8, -0.34],
    [-0.8, 0.34],
    [0.8, 0.34],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 0.1), mats.woodBark);
    leg.position.set(benchX + lx, 0.61, benchZ + lz);
    interiorGroup.add(leg);
  });

  // Miniature Gilded Art Deco Sunburst Sculpture being carved on the workbench!
  const sculptureGroup = new THREE.Group();
  sculptureGroup.position.set(benchX + 0.08, benchTopY + 0.05, benchZ + 0.05);
  const sBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.12, 0.24),
    new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.25, metalness: 0.4 }),
  );
  sBase.position.y = 0.06;
  const sMid = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.18), mats.brassMetal);
  sMid.position.y = 0.19;
  const sRay = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mats.brassMetal);
  sRay.scale.set(1.25, 1.1, 0.4);
  sRay.position.y = 0.36;
  sculptureGroup.add(sBase, sMid, sRay);
  interiorGroup.add(sculptureGroup);

  // Brass calipers & wood shavings on bench
  const caliper = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 6, 12, Math.PI * 1.3), mats.brassMetal);
  caliper.rotation.x = -Math.PI / 2;
  caliper.position.set(benchX - 0.58, benchTopY + 0.07, benchZ + 0.12);
  const deskLamp = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 10), mats.brassMetal);
  deskLamp.position.set(benchX + 0.68, benchTopY + 0.45, benchZ - 0.14);
  deskLamp.rotation.z = 0.42;
  const deskLampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), mats.glowPaper);
  deskLampBulb.position.set(benchX + 0.63, benchTopY + 0.39, benchZ - 0.14);
  const deskLampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.42, 6), mats.brassMetal);
  deskLampArm.position.set(benchX + 0.74, benchTopY + 0.24, benchZ - 0.18);
  interiorGroup.add(caliper, deskLamp, deskLampBulb, deskLampArm);

  // Master Crag the Crocodile Artisan standing cheerfully behind the workbench (+Z facing window!)
  const crocRoot = new THREE.Group();
  crocRoot.position.set(benchX - 0.08, 0.27, benchZ - 0.62);
  interiorGroup.add(crocRoot);

  const crocRealism = {
    rimStrength: 0.56,
    rimPower: 3.0,
    sssStrength: 0.24,
    sssColorHex: 0x99d959,
    verticalShadeStrength: 0.24,
    pearlGlowStrength: 0,
  };
  const crocScaleMat = applyQQRealismShader(
    mats.lightweightPbr
      ? new THREE.MeshStandardMaterial({
          color: '#ffffff',
          map: mats.qqCrocScaleMap,
          roughnessMap: mats.qqCrocScaleRoughnessMap,
          normalMap: mats.scaleNormal,
          normalScale: new THREE.Vector2(0.88, 0.88),
          roughness: 0.34,
          metalness: 0.24,
        })
      : new THREE.MeshPhysicalMaterial({
          color: '#ffffff',
          map: mats.qqCrocScaleMap,
          roughnessMap: mats.qqCrocScaleRoughnessMap,
          normalMap: mats.scaleNormal,
          normalScale: new THREE.Vector2(0.88, 0.88),
          roughness: 0.32,
          metalness: 0.24,
          clearcoat: 0.62,
          clearcoatRoughness: 0.2,
          iridescence: 0.35,
        }),
    crocRealism,
  );
  const crocBellyMat = applyQQRealismShader(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: mats.qqCrocBellyMap,
      normalMap: mats.bellyRibNormal,
      normalScale: new THREE.Vector2(0.74, 0.74),
      roughness: 0.64,
      metalness: 0.04,
    }),
    { ...crocRealism, rimStrength: 0.42 },
  );
  const scuteGoldMat = new THREE.MeshStandardMaterial({
    color: '#c89d3c',
    normalMap: mats.scaleNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 0.28,
    metalness: 0.48,
  });
  const apronMat = new THREE.MeshStandardMaterial({
    color: '#854d27',
    normalMap: mats.fabricNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const crocCorneaMat = mats.lightweightPbr
    ? new THREE.MeshStandardMaterial({ color: '#0f2418', roughness: 0.05, metalness: 0.1 })
    : new THREE.MeshPhysicalMaterial({
        color: '#0f2418',
        roughness: 0.04,
        metalness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
      });
  const crocIrisMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    map: mats.qqIrisSlitMap,
    emissive: '#fbbf24',
    emissiveMap: mats.qqIrisSlitMap,
    emissiveIntensity: 0.46,
    roughness: 0.06,
  });
  const ivoryToothMat = new THREE.MeshStandardMaterial({ color: '#f7efd8', roughness: 0.28, metalness: 0.08 });
  const grinSeamMat = new THREE.MeshStandardMaterial({ color: '#14261a', roughness: 0.42 });
  const glintMat = new THREE.MeshBasicMaterial({ color: '#fffef8' });

  // Sculpted Torso + Ribbed Cream Chest + Contoured Leather Artisan Apron (zero boxy planks!)
  const torsoPts = [
    new THREE.Vector2(0.01, 0.26),
    new THREE.Vector2(0.31, 0.34),
    new THREE.Vector2(0.32, 0.58),
    new THREE.Vector2(0.28, 0.84),
    new THREE.Vector2(0.22, 1.04),
    new THREE.Vector2(0.01, 1.12),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 18), crocScaleMat);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), crocBellyMat);
  belly.scale.set(0.95, 1.48, 0.52);
  belly.position.set(0, 0.78, 0.17);
  const apron = new THREE.Mesh(
    new THREE.CylinderGeometry(0.275, 0.335, 0.62, 16, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
    apronMat,
  );
  apron.position.set(0, 0.64, 0.02);
  const apronBib = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.04), apronMat);
  apronBib.position.set(0, 0.99, 0.255);
  const apronStrap = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.018, 6, 14, Math.PI * 1.1), apronMat);
  apronStrap.rotation.x = Math.PI / 2 + 0.35;
  apronStrap.position.set(0, 1.06, 0.07);
  const apronBuckle = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), mats.brassMetal);
  apronBuckle.position.set(0, 0.96, 0.28);
  crocRoot.add(torso, belly, apron, apronBib, apronStrap, apronBuckle);

  // Sculpted Organic Crocodile Head: smooth rounded tapered snout, ribbed cream jaw, cute grin & slit eyes!
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.24, 0.08);
  crocRoot.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.225, 18, 14), crocScaleMat);
  cranium.scale.set(1.12, 0.84, 1.08);

  // Smooth rounded sculpted upper snout (replaces sharp-edged BoxGeometry!)
  const upperSnout = new THREE.Mesh(new THREE.CapsuleGeometry(0.118, 0.25, 10, 18), crocScaleMat);
  upperSnout.rotation.x = Math.PI / 2;
  upperSnout.scale.set(1.22, 1.0, 0.64);
  upperSnout.position.set(0, -0.015, 0.255);

  // Softly rounded snout-bridge cushion blending cranium seamlessly into upper snout
  const snoutBridge = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), crocScaleMat);
  snoutBridge.scale.set(1.15, 0.68, 1.15);
  snoutBridge.position.set(0, 0.02, 0.16);

  // Smooth rounded ribbed-cream lower jaw tucked snugly underneath
  const lowerJaw = new THREE.Mesh(new THREE.CapsuleGeometry(0.102, 0.22, 8, 16), crocBellyMat);
  lowerJaw.rotation.x = Math.PI / 2 - 0.05;
  lowerJaw.scale.set(1.16, 1.0, 0.5);
  lowerJaw.position.set(0, -0.095, 0.235);

  // Sculpted friendly crocodile grin seam wrapping smoothly around the rounded snout
  const cragGrinCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.135, -0.058, 0.11),
    new THREE.Vector3(-0.128, -0.072, 0.28),
    new THREE.Vector3(0.0, -0.062, 0.435),
    new THREE.Vector3(0.128, -0.072, 0.28),
    new THREE.Vector3(0.135, -0.058, 0.11),
  ]);
  const cragGrin = new THREE.Mesh(new THREE.TubeGeometry(cragGrinCurve, 18, 0.0075, 6, false), grinSeamMat);
  headGroup.add(cranium, upperSnout, snoutBridge, lowerJaw, cragGrin);

  // Raised sculpted twin nostril domes near the rounded snout tip
  [-0.048, 0.048].forEach((nx) => {
    const nostrilDome = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), crocScaleMat);
    nostrilDome.position.set(nx, 0.045, 0.39);
    const nostrilHole = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), grinSeamMat);
    nostrilHole.position.set(nx, 0.062, 0.405);
    headGroup.add(nostrilDome, nostrilHole);
  });

  // 6 Cute rounded ivory fangs peeking cheerfully along both sides of Master Crag's grin
  [-1, 1].forEach((side) => {
    [0.18, 0.27, 0.36].forEach((fz, idx) => {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.018, idx === 1 ? 0.052 : 0.042, 8), ivoryToothMat);
      tooth.rotation.x = idx === 1 ? 0 : Math.PI;
      tooth.position.set(side * (0.128 - idx * 0.012), idx === 1 ? -0.064 : -0.074, fz);
      headGroup.add(tooth);
    });
  });

  // Planar-UV vertical-slit amber iris cap facing +Z toward the workshop window
  const crocIrisCapGeo = (() => {
    const thetaMax = Math.PI * 0.38;
    const rad = 0.052;
    const geo = new THREE.SphereGeometry(rad, 16, 10, 0, Math.PI * 2, 0, thetaMax);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const maxR = rad * Math.sin(thetaMax);
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(
        i,
        Math.max(0.01, Math.min(0.99, 0.5 + pos.getX(i) / (2 * maxR))),
        Math.max(0.01, Math.min(0.99, 0.5 - pos.getZ(i) / (2 * maxR))),
      );
    }
    uv.needsUpdate = true;
    return geo;
  })();

  [-1, 1].forEach((side) => {
    const eyeBump = new THREE.Mesh(new THREE.SphereGeometry(0.074, 14, 12), crocScaleMat);
    eyeBump.scale.set(0.96, 1.04, 1.12);
    eyeBump.position.set(side * 0.118, 0.125, 0.095);
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * 0.118, 0.125, 0.145);
    eyePivot.rotation.y = side * 0.15;
    const cornea = new THREE.Mesh(new THREE.SphereGeometry(0.051, 14, 12), crocCorneaMat);
    const iris = new THREE.Mesh(crocIrisCapGeo, crocIrisMat);
    iris.rotation.x = Math.PI / 2;
    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.0055, 6, 14, Math.PI * 0.86), grinSeamMat);
    lash.position.set(0, 0.006, 0.018);
    lash.rotation.z = 0.07 * Math.PI + side * 0.05;
    const glint1 = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), glintMat);
    glint1.position.set(-0.013, 0.017, 0.049);
    const glint2 = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 6, 5), glintMat);
    glint2.position.set(0.013, -0.011, 0.05);
    eyePivot.add(cornea, iris, lash, glint1, glint2);
    headGroup.add(eyeBump, eyePivot);
  });

  // Brass jeweler's magnifying lens perched cleanly on brow above both eyes
  const visorBand = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.018, 6, 16), mats.brassMetal);
  visorBand.rotation.x = Math.PI / 2 - 0.18;
  visorBand.position.set(0, 0.175, 0.02);
  const loupe = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.065, 10), mats.brassMetal);
  loupe.rotation.x = Math.PI / 2;
  loupe.position.set(0.12, 0.215, 0.18);
  headGroup.add(visorBand, loupe);

  // Right arm holding wooden artisan mallet tapping the Art Deco sculpture!
  const malletArm = new THREE.Group();
  malletArm.position.set(-0.28, 0.96, 0.14);
  const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.24, 6, 10), crocScaleMat);
  armMesh.rotation.x = Math.PI * 0.45;
  armMesh.position.set(0.05, -0.04, 0.16);
  const malletHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.26, 6), mats.woodTrim);
  malletHandle.position.set(0.09, 0.04, 0.34);
  const malletHead = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 8), mats.woodBark);
  malletHead.rotation.z = Math.PI / 2;
  malletHead.position.set(0.09, 0.17, 0.34);
  malletArm.add(armMesh, malletHandle, malletHead);
  crocRoot.add(malletArm);

  // Left arm steadying a brass chisel
  const chiselArm = new THREE.Group();
  chiselArm.position.set(0.28, 0.94, 0.14);
  const lArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.22, 6, 10), crocScaleMat);
  lArmMesh.rotation.x = Math.PI * 0.48;
  lArmMesh.position.set(-0.04, -0.05, 0.16);
  chiselArm.add(lArmMesh);
  crocRoot.add(chiselArm);

  // Expressive sculpted tapering crocodile tail with golden dorsal scutes peeking out behind!
  const crocTailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.36, -0.22),
    new THREE.Vector3(0.08, 0.31, -0.46),
    new THREE.Vector3(0.22, 0.33, -0.72),
    new THREE.Vector3(0.28, 0.37, -0.92),
  ]);
  const crocTail = new THREE.Group();
  const crocTailMesh = new THREE.Mesh(
    createTaperedTubeGeometry(crocTailCurve, 18, 0.135, 0.016, 10, 0.9, 0),
    crocScaleMat,
  );
  crocTail.add(crocTailMesh);
  for (let k = 1; k <= 4; k++) {
    const t = k / 5;
    const pt = crocTailCurve.getPoint(t);
    const r = 0.135 * Math.pow(1 - t, 0.9) + 0.016 * t;
    const scute = new THREE.Mesh(new THREE.SphereGeometry(r * 0.4, 8, 6), scuteGoldMat);
    scute.scale.set(0.6, 1.15, 1.35);
    scute.position.set(pt.x, pt.y + r * 0.82, pt.z);
    crocTail.add(scute);
  }
  crocRoot.add(crocTail);

  batchStaticMeshesByMaterial(interiorGroup, {
    excludeRoots: new Set<THREE.Object3D>([malletArm, headGroup, sculptureGroup, crocTail, interiorLight]),
    includeHiddenRoot: true,
    namePrefix: 'CrocCottageInt',
  });

  return {
    id: 'croc_workshop',
    root,
    interiorGroup,
    interiorLight,
    chimneySmoke,
    animate: (_dt, timeSec, celebrateAlpha) => {
      animateChimneySmoke(chimneySmoke, timeSec, 0.48);

      interiorLight.intensity = 4.65 + Math.sin(timeSec * 8.2) * 0.16 + celebrateAlpha * 1.2;

      // Rhythmic chiseling & inspecting rhythm (raises mallet triumphantly when celebrating!)
      if (celebrateAlpha > 0.05) {
        malletArm.rotation.x = -0.75 - Math.abs(Math.sin(timeSec * 8)) * 0.35;
        headGroup.rotation.y = Math.sin(timeSec * 4) * 0.26;
        headGroup.rotation.x = -0.12;
      } else {
        const tapCycle = (timeSec * 1.45) % 1;
        const tap = tapCycle < 0.65 ? Math.abs(Math.sin(tapCycle * Math.PI * 4)) * 0.45 : 0;
        malletArm.rotation.x = -0.25 + tap;
        headGroup.rotation.x = 0.14 + tap * 0.12;
        headGroup.rotation.y = Math.sin(timeSec * 0.72) * 0.24;
      }
      sculptureGroup.rotation.y = Math.sin(timeSec * 0.5) * 0.28 + celebrateAlpha * timeSec * 1.8;
      crocTail.rotation.y = Math.sin(timeSec * 2.6) * 0.22;
    },
  };
}

/**
 * 3. CAT TEA CONSERVATORY (South Creek Bank across the Footbridge)
 * Warm cream-and-terracotta tea cottage with hanging glowing star lanterns, potted ferns,
 * steaming celadon teapot & honey-cakes, and Mochi the Calico Cat pouring fragrant tea!
 */
export function buildCatConservatoryCottageRig(mats: WorldMaterials): VisibleInteriorCottageRig {
  const terracottaRoofMat = new THREE.MeshStandardMaterial({
    color: '#a84c3a',
    roughness: 0.78,
  });

  const shell = buildHollowCottageShell(
    {
      exteriorWallHex: '#f6eadb',
      interiorPlasterHex: '#fbf2e4',
      wainscotHex: '#8a5b44',
      floorHex: '#6c4932',
      rugMainHex: '#7c3a5c',
      rugTrimHex: '#f6d38b',
      curtainHex: '#d97777',
      roofMat: terracottaRoofMat,
      doorHex: '#8c414d',
      blossomColors: ['#fde047', '#fb7185', '#f9a8d4', '#fef3c7'],
      lightHex: '#ffd185',
      lightIntensity: 4.7,
    },
    mats,
  );

  const { root, interiorGroup, interiorLight, chimneySmoke } = shell;

  // Exterior rose-vine garland above the conservatory door
  for (let i = 0; i < 6; i++) {
    const lx = -1.78 + i * 0.19;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), mats.foliageCanopy);
    leaf.position.set(lx, 2.22 + Math.sin(i * 0.7) * 0.05, 2.13);
    const rose = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 6, 6),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? '#fb7185' : '#fde047', roughness: 0.6 }),
    );
    rose.position.set(lx, 2.26 + Math.sin(i * 0.7) * 0.05, 2.18);
    root.add(leaf, rose);
  }

  // Hanging glowing paper star-lanterns inside the conservatory
  const starLanterns: THREE.Mesh[] = [];
  [
    [-0.1, 2.38, -0.38],
    [1.56, 2.32, -0.25],
    [0.76, 2.48, -1.05],
  ].forEach(([lx, ly, lz]) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.56, 5), mats.brassMetal);
    cord.position.set(lx, ly + 0.28, lz);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), mats.glowPaper);
    star.position.set(lx, ly, lz);
    interiorGroup.add(cord, star);
    starLanterns.push(star);
  });

  // Back-wall botanical tea sideboard with painted tea caddies & lush potted ferns
  const sideboard = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.92, 0.44), mats.woodTrim);
  sideboard.position.set(0.76, 0.73, -1.58);
  interiorGroup.add(sideboard);

  const caddyColors = ['#fb7185', '#34d399', '#fbbf24', '#a78bfa'];
  caddyColors.forEach((hex, idx) => {
    const caddy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.35 }),
    );
    caddy.position.set(0.12 + idx * 0.42, 1.3, -1.56);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mats.brassMetal);
    lid.position.set(0.12 + idx * 0.42, 1.43, -1.56);
    interiorGroup.add(caddy, lid);
  });

  // Corner terracotta potted ferns inside the conservatory
  [-0.68, 1.82].forEach((px) => {
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.13, 0.32, 10),
      new THREE.MeshStandardMaterial({ color: '#b4533c', roughness: 0.8 }),
    );
    pot.position.set(px, 0.43, -1.35);
    const fern = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), mats.foliageCanopy);
    fern.position.set(px, 0.76, -1.35);
    interiorGroup.add(pot, fern);
  });

  // Low carved rosewood tea table directly behind the window!
  const tableX = 0.76;
  const tableZ = 0.28;
  const tableTopY = 0.86;
  const teaTable = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.66, 0.075, 18), mats.woodTrim);
  teaTable.scale.set(1.18, 1, 0.82);
  teaTable.position.set(tableX, tableTopY, tableZ);
  const teaPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 0.56, 10), mats.woodBark);
  teaPedestal.position.set(tableX, 0.55, tableZ);
  interiorGroup.add(teaTable, teaPedestal);

  // Steaming celadon ceramic teapot, porcelain teacups & honey-cake plate
  const celadonMat = new THREE.MeshStandardMaterial({ color: '#6ee7b7', roughness: 0.22 });
  const porcelainMat = new THREE.MeshStandardMaterial({ color: '#fdf8ee', roughness: 0.25 });
  const teapotBody = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), celadonMat);
  teapotBody.scale.set(1.1, 0.85, 1.1);
  teapotBody.position.set(tableX - 0.16, tableTopY + 0.15, tableZ + 0.02);
  const teapotLid = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), mats.brassMetal);
  teapotLid.position.set(tableX - 0.16, tableTopY + 0.27, tableZ + 0.02);
  interiorGroup.add(teapotBody, teapotLid);

  [
    [tableX + 0.2, tableZ + 0.12],
    [tableX + 0.44, tableZ - 0.08],
  ].forEach(([cx, cz]) => {
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.018, 10), porcelainMat);
    saucer.position.set(cx, tableTopY + 0.05, cz);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.048, 0.085, 10), porcelainMat);
    cup.position.set(cx, tableTopY + 0.095, cz);
    interiorGroup.add(saucer, cup);
  });

  // Mini honey-cake plate on the left side of the tea table
  const cakePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.02, 12), porcelainMat);
  cakePlate.position.set(tableX - 0.5, tableTopY + 0.05, tableZ + 0.12);
  const honeyCake = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.085, 0.07, 10),
    new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.55 }),
  );
  honeyCake.position.set(tableX - 0.5, tableTopY + 0.095, tableZ + 0.12);
  interiorGroup.add(cakePlate, honeyCake);

  // Rising delicate steam wisps from teapot
  const steamWisps: THREE.Mesh[] = [];
  const steamMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45 });
  for (let s = 0; s < 3; s++) {
    const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), steamMat.clone());
    wisp.position.set(tableX - 0.16, tableTopY + 0.34, tableZ + 0.02);
    interiorGroup.add(wisp);
    steamWisps.push(wisp);
  }

  // Mochi the Calico Cat Tea-Keeper seated on a velvet floor cushion behind the tea table (+Z facing window!)
  const catRoot = new THREE.Group();
  catRoot.position.set(tableX + 0.02, 0.3, tableZ - 0.58);
  interiorGroup.add(catRoot);

  const mochiRealism = {
    rimStrength: 0.62,
    rimPower: 2.35,
    sssStrength: 0.28,
    sssColorHex: 0xffe4c4,
    verticalShadeStrength: 0.2,
    pearlGlowStrength: 0,
  };
  const makeCatFurMat = (hex: string, map: THREE.Texture | null = mats.qqVelvetFurMap) =>
    applyQQRealismShader(
      mats.lightweightPbr
        ? new THREE.MeshStandardMaterial({
            color: hex,
            map,
            normalMap: mats.furNormal,
            normalScale: new THREE.Vector2(0.52, 0.52),
            roughness: 0.78,
            metalness: 0.02,
          })
        : new THREE.MeshPhysicalMaterial({
            color: hex,
            map,
            normalMap: mats.furNormal,
            normalScale: new THREE.Vector2(0.52, 0.52),
            roughness: 0.78,
            metalness: 0.02,
            sheen: 0.85,
            sheenRoughness: 0.56,
            sheenColor: new THREE.Color('#fff5e6'),
          }),
      mochiRealism,
    );

  const catCalicoHeadMat = makeCatFurMat('#ffffff', mats.qqCalicoCatMap);
  const catCreamMat = makeCatFurMat('#faf0e1');
  const catGingerMat = makeCatFurMat('#e0823d');
  const catDarkMat = makeCatFurMat('#3b2b22');
  const catInnerEarMat = new THREE.MeshStandardMaterial({ color: '#f7c1bb', roughness: 0.72 });
  const sashMat = new THREE.MeshStandardMaterial({
    color: '#9d174d',
    normalMap: mats.fabricNormal,
    normalScale: new THREE.Vector2(0.36, 0.36),
    roughness: 0.72,
  });
  const corneaMat = mats.lightweightPbr
    ? new THREE.MeshStandardMaterial({ color: '#140c18', roughness: 0.05, metalness: 0.1 })
    : new THREE.MeshPhysicalMaterial({
        color: '#140c18',
        roughness: 0.04,
        metalness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
      });
  const irisMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    map: mats.qqIrisRoundMap,
    emissive: '#f59e0b',
    emissiveMap: mats.qqIrisRoundMap,
    emissiveIntensity: 0.45,
    roughness: 0.06,
  });
  const lashMat = new THREE.MeshStandardMaterial({ color: '#241820', roughness: 0.4 });
  const blushMat = new THREE.MeshBasicMaterial({ color: '#ff8fa3', transparent: true, opacity: 0.34 });
  const glintMat = new THREE.MeshBasicMaterial({ color: '#fffef8' });

  // Velvet floor cushion
  const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.12, 16), sashMat);
  cushion.position.y = 0.06;
  catRoot.add(cushion);

  const catBodyPivot = new THREE.Group();
  catBodyPivot.position.y = 0.14;
  catRoot.add(catBodyPivot);

  const catTorso = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 14), catCreamMat);
  catTorso.scale.set(0.96, 1.24, 0.88);
  catTorso.position.y = 0.32;
  const kimono = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.285, 0.38, 16), sashMat);
  kimono.position.set(0, 0.3, 0.01);
  const obiBelt = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.028, 8, 20), mats.brassMetal);
  obiBelt.rotation.x = Math.PI / 2;
  obiBelt.position.set(0, 0.28, 0.01);
  catBodyPivot.add(catTorso, kimono, obiBelt);

  // Expressive, Smooth Sculpted Calico Cat Head (seamless painted calico coat — ZERO deformed forehead lumps!)
  const catHead = new THREE.Group();
  catHead.position.set(0, 0.78, 0.04);
  catBodyPivot.add(catHead);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 18), catCalicoHeadMat);
  skull.scale.set(1.08, 0.94, 0.96);
  catHead.add(skull);

  // Planar-UV-mapped iris cap oriented cleanly toward +Z (front of Mochi's face)
  const irisCapGeo = (() => {
    const thetaMax = Math.PI * 0.38;
    const rad = 0.049;
    const geo = new THREE.SphereGeometry(rad, 16, 10, 0, Math.PI * 2, 0, thetaMax);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const maxR = rad * Math.sin(thetaMax);
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(
        i,
        Math.max(0.01, Math.min(0.99, 0.5 + pos.getX(i) / (2 * maxR))),
        Math.max(0.01, Math.min(0.99, 0.5 - pos.getZ(i) / (2 * maxR))),
      );
    }
    uv.needsUpdate = true;
    return geo;
  })();

  // Smooth tapered triangular cat-ear silhouette (LatheGeometry with softly rounded feline tip — never bunny-shaped!)
  const catEarPts = [
    new THREE.Vector2(0.088, 0.0),
    new THREE.Vector2(0.086, 0.035),
    new THREE.Vector2(0.072, 0.095),
    new THREE.Vector2(0.048, 0.155),
    new THREE.Vector2(0.022, 0.198),
    new THREE.Vector2(0.0, 0.212),
  ];
  const catEarOuterGeo = new THREE.LatheGeometry(catEarPts, 16);
  const catEarInnerGeo = new THREE.LatheGeometry(
    catEarPts.map((p) => new THREE.Vector2(p.x * 0.68, p.y * 0.78)),
    14,
  );

  [-1, 1].forEach((side) => {
    // True sculpted pointed feline ear with plush pink inner ear cup tucked seamlessly at skull base
    const earGrp = new THREE.Group();
    earGrp.position.set(side * 0.138, 0.135, 0.01);
    earGrp.rotation.set(0.08, side * 0.18, -side * 0.34);
    const earOuter = new THREE.Mesh(catEarOuterGeo, side < 0 ? catGingerMat : catDarkMat);
    earOuter.scale.set(1.0, 1.0, 0.56);
    const earInner = new THREE.Mesh(catEarInnerGeo, catInnerEarMat);
    earInner.scale.set(1.0, 1.0, 0.32);
    earInner.position.set(0, 0.015, 0.028);
    earGrp.add(earOuter, earInner);
    catHead.add(earGrp);

    // Subtle integrated cheek fur contour & twin cream whisker pads
    const cheekFluff = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), catCreamMat);
    cheekFluff.scale.set(1.04, 0.72, 0.78);
    cheekFluff.position.set(side * 0.155, -0.058, 0.065);
    const muzzlePad = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), catCreamMat);
    muzzlePad.scale.set(1.16, 0.86, 0.82);
    muzzlePad.position.set(side * 0.052, -0.052, 0.195);
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), blushMat);
    blush.scale.set(1.2, 0.65, 0.35);
    blush.position.set(side * 0.142, -0.035, 0.185);
    catHead.add(cheekFluff, muzzlePad, blush);

    // Soulful golden-amber fibrous eye + glossy cornea + dark upper lash rim + dual catchlights
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * 0.102, 0.022, 0.198);
    eyePivot.rotation.y = side * 0.18;
    const cornea = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 12), corneaMat);
    const iris = new THREE.Mesh(irisCapGeo, irisMat);
    iris.rotation.x = Math.PI / 2; // rotates +Y pole cleanly to +Z (front of eye!)
    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.0055, 6, 14, Math.PI * 0.86), lashMat);
    lash.position.set(0, 0.005, 0.018);
    lash.rotation.z = 0.07 * Math.PI + side * 0.05;
    const glint1 = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), glintMat);
    glint1.position.set(-0.013, 0.016, 0.046);
    const glint2 = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 6, 5), glintMat);
    glint2.position.set(0.012, -0.011, 0.047);
    eyePivot.add(cornea, iris, lash, glint1, glint2);
    catHead.add(eyePivot);

    // 3 crisp whiskers per cheek
    [-0.018, 0, 0.018].forEach((wy, idx) => {
      const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.002, 0.17, 5), catCreamMat);
      whisker.rotation.z = Math.PI / 2 - side * (idx - 1) * 0.14;
      whisker.position.set(side * 0.165, -0.05 + wy, 0.18);
      catHead.add(whisker);
    });
  });

  // Glossy wet pink triangle cat nose & adorable sculpted ":3" smile facing +Z
  const pinkNose = new THREE.Mesh(
    new THREE.SphereGeometry(0.026, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#f48da0', roughness: 0.18, metalness: 0.06 }),
  );
  pinkNose.scale.set(1.25, 0.82, 0.78);
  pinkNose.position.set(0, -0.032, 0.238);
  const mochiSmileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.052, -0.072, 0.224),
    new THREE.Vector3(-0.024, -0.092, 0.234),
    new THREE.Vector3(0.0, -0.072, 0.238),
    new THREE.Vector3(0.024, -0.092, 0.234),
    new THREE.Vector3(0.052, -0.072, 0.224),
  ]);
  const mochiSmile = new THREE.Mesh(new THREE.TubeGeometry(mochiSmileCurve, 14, 0.0068, 6, false), lashMat);
  catHead.add(pinkNose, mochiSmile);

  // Cat paws (right paw gently lifts & offers a warm teacup!)
  const pawR = new THREE.Group();
  pawR.position.set(-0.22, 0.48, 0.12);
  const pawRMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 6, 8), catCreamMat);
  pawRMesh.rotation.x = Math.PI * 0.44;
  pawRMesh.position.set(0.04, -0.03, 0.12);
  const heldCup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.07, 8), porcelainMat);
  heldCup.position.set(0.06, 0.01, 0.24);
  pawR.add(pawRMesh, heldCup);

  const pawL = new THREE.Group();
  pawL.position.set(0.22, 0.48, 0.12);
  const pawLMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 6, 8), catGingerMat);
  pawLMesh.rotation.x = Math.PI * 0.44;
  pawLMesh.position.set(-0.04, -0.03, 0.12);
  pawL.add(pawLMesh);
  catBodyPivot.add(pawR, pawL);

  // Smoothly tapered curled calico tail with rounded cream tip (never cut off!)
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.14, -0.18),
    new THREE.Vector3(0.22, 0.28, -0.26),
    new THREE.Vector3(0.35, 0.56, -0.14),
    new THREE.Vector3(0.31, 0.67, -0.08),
  ]);
  const catTail = new THREE.Group();
  const catTailMesh = new THREE.Mesh(
    createTaperedTubeGeometry(tailCurve, 16, 0.054, 0.022, 10, 0.74, 0.016),
    catGingerMat,
  );
  const catTailTip = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), catCreamMat);
  catTailTip.position.set(0.31, 0.67, -0.08);
  catTail.add(catTailMesh, catTailTip);
  catBodyPivot.add(catTail);

  batchStaticMeshesByMaterial(interiorGroup, {
    excludeRoots: new Set<THREE.Object3D>([
      ...starLanterns,
      catBodyPivot,
      catHead,
      pawL,
      pawR,
      catTail,
      ...steamWisps,
      interiorLight,
    ]),
    includeHiddenRoot: true,
    namePrefix: 'CatCottageInt',
  });

  return {
    id: 'cat_conservatory',
    root,
    interiorGroup,
    interiorLight,
    chimneySmoke,
    animate: (_dt, timeSec, celebrateAlpha) => {
      animateChimneySmoke(chimneySmoke, timeSec, 0.77);

      interiorLight.intensity = 4.6 + Math.sin(timeSec * 6.4) * 0.15 + celebrateAlpha * 1.2;

      // Star lanterns gently spin & shimmer
      for (let i = 0; i < starLanterns.length; i++) {
        starLanterns[i].rotation.y = timeSec * (0.65 + i * 0.18);
      }

      // Mochi sips tea & swishes tail gracefully (bounces delightedly when celebrating!)
      const sip = Math.sin(timeSec * 1.65);
      pawR.rotation.x = -0.28 - Math.max(0, sip) * 0.48 - celebrateAlpha * Math.abs(Math.sin(timeSec * 8)) * 0.35;
      pawL.rotation.x = -0.15 - celebrateAlpha * Math.abs(Math.sin(timeSec * 8 + 1)) * 0.35;
      catHead.rotation.y = Math.sin(timeSec * 0.8) * 0.24;
      catHead.rotation.x = Math.max(0, sip) * 0.14;
      catHead.rotation.z = Math.sin(timeSec * 1.1) * 0.08;
      catBodyPivot.position.y = 0.14 + celebrateAlpha * Math.abs(Math.sin(timeSec * 7.5)) * 0.14;
      catTail.rotation.y = Math.sin(timeSec * 2.8) * 0.26;

      // Delicate rising tea steam wisps
      for (let i = 0; i < steamWisps.length; i++) {
        const w = steamWisps[i];
        const cyc = (timeSec * 0.48 + i / steamWisps.length) % 1;
        w.position.set(
          tableX - 0.16 + Math.sin(timeSec * 1.6 + i * 2) * 0.05,
          tableTopY + 0.3 + cyc * 0.56,
          tableZ + 0.02 + Math.cos(timeSec * 1.4 + i) * 0.04,
        );
        w.scale.setScalar(0.5 + cyc * 1.15);
        (w.material as THREE.MeshBasicMaterial).opacity = Math.sin(cyc * Math.PI) * 0.44;
      }
    },
  };
}

export interface SpecialtyWildflowerRig {
  root: THREE.Group;
  blossomGroup: THREE.Group;
  haloRing: THREE.Mesh;
}

/**
 * Builds a luminous, unmistakable collectible specialty wildflower cluster
 * (Moonpetal Lily or Sunbell Blossom) with ground glow ring for riverside cottage requests!
 */
export function buildSpecialtyWildflowerRig(
  kind: WildflowerKind,
  mats: WorldMaterials,
): SpecialtyWildflowerRig {
  const root = new THREE.Group();
  root.name = `Prop_Wildflower_${kind}`;
  const blossomGroup = new THREE.Group();
  blossomGroup.name = `Prop_WildflowerBlossom_${kind}`;
  root.add(blossomGroup);

  const isMoonpetal = kind === 'moonpetal_lily';
  const petalHex = isMoonpetal ? '#a5f3fc' : '#fde047';
  const emissiveHex = isMoonpetal ? '#38bdf8' : '#f59e0b';
  const coreHex = isMoonpetal ? '#c084fc' : '#fb7185';

  // Soft pulsing ground discovery ring
  const haloRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.92, 24),
    new THREE.MeshBasicMaterial({
      color: petalHex,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  haloRing.rotation.x = -Math.PI / 2;
  haloRing.position.y = 0.06;
  root.add(haloRing);

  // Broad lush basal leaves
  for (let l = 0; l < 5; l++) {
    const a = (l / 5) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), mats.foliageCanopy);
    leaf.scale.set(1.6, 0.24, 0.65);
    leaf.rotation.y = -a;
    leaf.rotation.z = 0.22;
    leaf.position.set(Math.cos(a) * 0.28, 0.14, Math.sin(a) * 0.28);
    blossomGroup.add(leaf);
  }

  const petalMat = new THREE.MeshStandardMaterial({
    color: petalHex,
    emissive: emissiveHex,
    emissiveIntensity: 0.65,
    roughness: 0.28,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: coreHex,
    emissive: coreHex,
    emissiveIntensity: 0.78,
    roughness: 0.22,
  });
  const stemMat = new THREE.MeshStandardMaterial({ color: '#2f7a44', roughness: 0.8 });

  // 3 graceful arched stems crowned with glowing blossoms
  const stalkSpecs: [number, number, number, number][] = [
    [0, 1.15, 0, 1.0],
    [-0.3, 0.88, 0.22, 0.82],
    [0.28, 0.92, -0.18, 0.86],
  ];

  for (const [sx, sh, sz, sc] of stalkSpecs) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.042, sh, 6), stemMat);
    stem.position.set(sx * 0.5, sh * 0.5, sz * 0.5);
    stem.rotation.z = -sx * 0.45;
    stem.rotation.x = sz * 0.45;
    blossomGroup.add(stem);

    const flowerHead = new THREE.Group();
    flowerHead.position.set(sx, sh, sz);
    flowerHead.scale.setScalar(sc);

    if (isMoonpetal) {
      // Starry 5-petal curved Moonpetal Lily bloom + glowing violet moon-pearl core
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const petal = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), petalMat);
        petal.scale.set(0.55, 0.22, 1.75);
        petal.position.set(Math.sin(pa) * 0.22, 0.04, Math.cos(pa) * 0.22);
        petal.rotation.y = pa;
        petal.rotation.x = -0.32;
        flowerHead.add(petal);
      }
      const pearl = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), coreMat);
      pearl.position.y = 0.08;
      flowerHead.add(pearl);
    } else {
      // Radiant golden Sunbell Blossom trumpet bell + glowing coral stamen drop
      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.36, 10, 1, true), petalMat);
      bell.rotation.x = Math.PI * 0.16;
      bell.position.y = 0.06;
      const bellInner = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), coreMat);
      bellInner.position.set(0, -0.02, 0.04);
      flowerHead.add(bell, bellInner);
    }

    blossomGroup.add(flowerHead);
  }

  return { root, blossomGroup, haloRing };
}
