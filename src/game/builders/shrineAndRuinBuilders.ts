import * as THREE from 'three';
import type { FieldShrineKind } from '../types';
import { CREEK_BRIDGE, WATER_LEVEL, bridgeDeckProfileY } from '../terrain';
import type { WorldMaterials } from '../../engine/textures';
import { applyVerticalColorGradient } from './meshHelpers';

export interface BanditJailRig {
  root: THREE.Group;
  gatePivot: THREE.Group;
  lockMesh: THREE.Mesh;
  beaconLight: THREE.Mesh;
  eerieLanterns: THREE.Group[];
  mistRing: THREE.Mesh;
}

export interface FieldShrineRig {
  root: THREE.Group;
  kind: FieldShrineKind;
  setCharged: (charged: boolean) => void;
  animate: (timeSec: number, ringBoost: number) => void;
}

/**
 * Builds the Spooky Bandit Dungeon Jail tucked deep in the dark northeast frontier.
 * Organized inside a named `THREE.Group` hierarchy using shared materials for `.glb` export.
 */
export function buildBanditJailRig(mats: WorldMaterials): BanditJailRig {
  const root = new THREE.Group();
  root.name = 'Landmark_BanditJail';

  const ironMat = mats.darkIron;
  const deadWoodMat = new THREE.MeshStandardMaterial({
    color: 0x262129,
    roughness: 0.94,
    metalness: 0.04,
  });
  const eerieGlowMat = new THREE.MeshStandardMaterial({
    color: 0x86efac,
    emissive: 0x22c55e,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  const violetGlowMat = new THREE.MeshStandardMaterial({
    color: 0xd8b4fe,
    emissive: 0x7c3aed,
    emissiveIntensity: 1.65,
    roughness: 0.25,
  });
  const flagMat = new THREE.MeshStandardMaterial({
    color: 0x5b1024,
    emissive: 0x2a0714,
    emissiveIntensity: 0.45,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.45, 6.2), mats.spookyStone);
  plinth.position.y = -0.36;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  root.add(plinth);

  const half = 2.38;
  const h = 3.25;
  [
    [-half, -half],
    [half, -half],
    [-half, half],
    [half, half],
  ].forEach(([px, pz], idx) => {
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.28, h + 0.2, 7),
      mats.spookyStone,
    );
    pillar.position.set(px, h / 2 + 0.24, pz);
    pillar.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.035;
    pillar.castShadow = true;

    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.65, 6), ironMat);
    spike.position.set(px, h + 0.62, pz);
    root.add(pillar, spike);
  });

  const topBeamN = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.28, 0.34), ironMat);
  topBeamN.position.set(0, h + 0.26, -half);
  const topBeamS = topBeamN.clone();
  topBeamS.position.z = half;
  const topBeamW = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 5.3), ironMat);
  topBeamW.position.set(-half, h + 0.26, 0);
  const topBeamE = topBeamW.clone();
  topBeamE.position.x = half;
  root.add(topBeamN, topBeamS, topBeamW, topBeamE);

  const roofLower = new THREE.Mesh(new THREE.ConeGeometry(4.25, 2.25, 4), mats.spookyStone);
  roofLower.rotation.y = Math.PI / 4;
  roofLower.position.y = h + 1.42;
  roofLower.castShadow = true;

  const roofSpire = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.9, 4), ironMat);
  roofSpire.rotation.y = Math.PI / 4;
  roofSpire.position.y = h + 3.0;
  roofSpire.castShadow = true;
  root.add(roofLower, roofSpire);

  for (let i = -3; i <= 3; i++) {
    const offset = i * 0.62;
    const barBack = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, h - 0.05, 6), ironMat);
    barBack.position.set(offset, h / 2 + 0.24, -half);
    const barWest = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, h - 0.05, 6), ironMat);
    barWest.position.set(-half, h / 2 + 0.24, offset);
    const barEast = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, h - 0.05, 6), ironMat);
    barEast.position.set(half, h / 2 + 0.24, offset);
    root.add(barBack, barWest, barEast);

    const spkS = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.34, 5), ironMat);
    spkS.position.set(offset, h + 0.52, half);
    const spkN = spkS.clone();
    spkN.position.z = -half;
    root.add(spkS, spkN);
  }

  for (let c = -4; c <= 4; c++) {
    const cx = c * 0.45;
    const sag = Math.cos((c / 4) * Math.PI * 0.5) * 0.35;
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 6, 10), ironMat);
    link.position.set(cx, h + 0.05 - sag, half + 0.18);
    link.rotation.y = (c % 2) * (Math.PI / 2);
    root.add(link);
  }

  const gatePivot = new THREE.Group();
  gatePivot.name = 'BanditJail_GatePivot';
  gatePivot.position.set(-half + 0.28, 0.36, half);
  const gateWidth = half * 2 - 0.56;
  const gateTop = new THREE.Mesh(new THREE.BoxGeometry(gateWidth, 0.14, 0.12), ironMat);
  gateTop.position.set(gateWidth / 2, h - 0.34, 0);
  const gateMid = new THREE.Mesh(new THREE.BoxGeometry(gateWidth, 0.11, 0.1), ironMat);
  gateMid.position.set(gateWidth / 2, h * 0.46, 0);
  const gateBot = new THREE.Mesh(new THREE.BoxGeometry(gateWidth, 0.14, 0.12), ironMat);
  gateBot.position.set(gateWidth / 2, 0.16, 0);
  gatePivot.add(gateTop, gateMid, gateBot);

  for (let b = 0; b < 6; b++) {
    const bx = 0.28 + b * ((gateWidth - 0.56) / 5);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, h - 0.44, 6), ironMat);
    bar.position.set(bx, (h - 0.44) / 2 + 0.12, 0);
    gatePivot.add(bar);
  }

  const lockMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.2), mats.brassMetal);
  lockMesh.position.set(gateWidth - 0.28, 1.48, 0.12);
  const lockShackle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.032, 6, 12, Math.PI), ironMat);
  lockShackle.position.set(gateWidth - 0.28, 1.66, 0.12);
  gatePivot.add(lockMesh, lockShackle);
  root.add(gatePivot);

  const eerieLanterns: THREE.Group[] = [];
  [-1, 1].forEach((side) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.4, 7), ironMat);
    post.position.set(side * 3.35, 1.5, half + 0.65);
    post.rotation.z = side * -0.09;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.1, 6), ironMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(side * 2.95, 3.12, half + 0.65);
    root.add(post, arm);

    const lanternPivot = new THREE.Group();
    lanternPivot.position.set(side * 2.52, 3.08, half + 0.65);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.45, 5), ironMat);
    cord.position.y = -0.22;
    const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.42, 6, 1, true), ironMat);
    cage.position.y = -0.58;
    const soulFlame = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 1),
      side < 0 ? eerieGlowMat : violetGlowMat,
    );
    soulFlame.position.y = -0.58;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.22, 6), ironMat);
    cap.position.y = -0.34;
    lanternPivot.add(cord, cage, soulFlame, cap);
    root.add(lanternPivot);
    eerieLanterns.push(lanternPivot);
  });

  [-1, 1].forEach((side) => {
    const tx = side * 4.9;
    const tz = -1.2;
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx, -0.4, tz),
      new THREE.Vector3(tx + side * 0.35, 1.6, tz + 0.3),
      new THREE.Vector3(tx - side * 0.2, 3.5, tz - 0.15),
      new THREE.Vector3(tx + side * 0.55, 5.1, tz + 0.25),
    ]);
    const deadTrunk = new THREE.Mesh(
      new THREE.TubeGeometry(trunkCurve, 12, 0.26, 7, false),
      deadWoodMat,
    );
    deadTrunk.castShadow = true;
    root.add(deadTrunk);

    for (let b = 0; b < 3; b++) {
      const startPt = trunkCurve.getPoint(0.45 + b * 0.2);
      const bAngle = side * (0.4 + b * 0.9);
      const bCurve = new THREE.CatmullRomCurve3([
        startPt,
        startPt
          .clone()
          .add(new THREE.Vector3(Math.cos(bAngle) * 1.1, 0.85, Math.sin(bAngle) * 1.1)),
        startPt
          .clone()
          .add(new THREE.Vector3(Math.cos(bAngle) * 1.9, 1.55, Math.sin(bAngle) * 1.5)),
      ]);
      const branch = new THREE.Mesh(
        new THREE.TubeGeometry(bCurve, 8, 0.085 - b * 0.015, 6, false),
        deadWoodMat,
      );
      root.add(branch);
    }
  });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.3, 6), ironMat);
  pole.position.set(0, h + 4.45, 0);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.82), flagMat);
  flag.position.set(0.88, h + 5.1, 0);
  const beaconLight = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 1), violetGlowMat);
  beaconLight.position.set(0, h + 5.72, 0);

  root.add(pole, flag, beaconLight);

  const mistRing = new THREE.Mesh(
    new THREE.RingGeometry(3.4, 6.2, 28),
    new THREE.MeshBasicMaterial({
      color: 0x6d28d9,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  mistRing.rotation.x = -Math.PI / 2;
  mistRing.position.y = 0.09;
  root.add(mistRing);

  return { root, gatePivot, lockMesh, beaconLight, eerieLanterns, mistRing };
}

/**
 * Builds a cozy grounded Woodland Keeper Hut / Forager Cottage with deep stone
 * foundation (zero floating edges on hills) inside a named `THREE.Group`.
 */
export function buildWoodlandHutRig(mats: WorldMaterials, variant: number): THREE.Group {
  const root = new THREE.Group();
  root.name = `Cottage_WoodlandHut_${variant}`;
  const isThatch = variant % 2 === 0;
  const roofMat = isThatch ? mats.thatchRoof : mats.shingleRoof;

  const foundation = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.75, 3.9), mats.stoneMasonry);
  foundation.position.y = -0.32;
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  root.add(foundation);

  const walls = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.55, 3.5), mats.plasterWall);
  walls.position.y = 1.78;
  walls.castShadow = true;
  walls.receiveShadow = true;
  root.add(walls);

  [
    [-2.02, -1.76],
    [2.02, -1.76],
    [-2.02, 1.76],
    [2.02, 1.76],
  ].forEach(([tx, tz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.65, 0.24), mats.woodBark);
    post.position.set(tx, 1.8, tz);
    post.castShadow = true;
    root.add(post);
  });
  const eaveBeamF = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.22, 0.24), mats.woodBark);
  eaveBeamF.position.set(0, 3.04, 1.76);
  const eaveBeamB = eaveBeamF.clone();
  eaveBeamB.position.z = -1.76;
  root.add(eaveBeamF, eaveBeamB);

  const slopeL = new THREE.Mesh(new THREE.BoxGeometry(5.15, 0.26, 2.95), roofMat);
  slopeL.position.set(0, 3.92, 1.12);
  slopeL.rotation.x = 0.68;
  slopeL.castShadow = true;
  slopeL.receiveShadow = true;

  const slopeR = new THREE.Mesh(new THREE.BoxGeometry(5.15, 0.26, 2.95), roofMat);
  slopeR.position.set(0, 3.92, -1.12);
  slopeR.rotation.x = -0.68;
  slopeR.castShadow = true;
  slopeR.receiveShadow = true;

  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 5.25, 8), mats.woodTrim);
  ridge.rotation.z = Math.PI / 2;
  ridge.position.set(0, 4.88, 0);

  const gableGeo = new THREE.ConeGeometry(2.45, 1.85, 4);
  const gable = new THREE.Mesh(gableGeo, mats.plasterWall);
  gable.rotation.y = Math.PI / 4;
  gable.scale.set(1.12, 1.0, 0.98);
  gable.position.set(0, 3.92, 0);
  root.add(slopeL, slopeR, ridge, gable);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.74, 2.65, 0.74), mats.stoneMasonry);
  chimney.position.set(1.32, 4.42, -0.58);
  chimney.castShadow = true;
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.92), mats.stoneTrim);
  chimneyCap.position.set(1.32, 5.76, -0.58);
  root.add(chimney, chimneyCap);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.72, 0.14), mats.woodTrim);
  door.position.set(0, 1.4, 1.76);
  const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), mats.brassMetal);
  doorKnob.position.set(0.32, 1.38, 1.86);
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.42, 0.78), mats.stoneTrim);
  step.position.set(0, 0.34, 2.08);
  root.add(door, doorKnob, step);

  const windowSpecs: [number, number, number, number][] = [
    [-1.25, 1.92, 1.77, 0],
    [1.25, 1.92, 1.77, 0],
    [-2.02, 1.92, 0, Math.PI / 2],
    [2.02, 1.92, 0, Math.PI / 2],
  ];
  windowSpecs.forEach(([wx, wy, wz, ry]) => {
    const winGrp = new THREE.Group();
    winGrp.position.set(wx, wy, wz);
    winGrp.rotation.y = ry;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.78, 0.12), mats.woodBark);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.6, 0.14), mats.glowPaper);
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.62, 0.16), mats.woodBark);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.07, 0.16), mats.woodBark);
    winGrp.add(frame, pane, barV, barH);
    root.add(winGrp);
  });

  return root;
}

function createCairnCragGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const strata = Math.sin(y * 5.2 + x * 1.4) * 0.1 + Math.cos(z * 4.1 - x * 2.6) * 0.08;
    const scale = 0.94 + strata;
    x *= scale * 1.1;
    z *= scale * 1.04;
    y = y < -0.35 ? -0.45 + (y + 0.35) * 0.25 : y * (0.96 + Math.sin(x * 3.0) * 0.08);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds one of three handcrafted, interactive Woodland Field Shrines:
 * - Variant 0 (`supply_hearth`): Keeper's Lantern Supply Shrine
 * - Variant 1 (`chime_arch`): Whispering Chime Archway
 * - Variant 2 (`healing_spring`): Mossy Healing Spring Cairn
 */
export function buildFieldShrineRig(mats: WorldMaterials, variant: number): FieldShrineRig {
  const kindIdx = ((variant % 3) + 3) % 3;
  const kind: FieldShrineKind =
    kindIdx === 0 ? 'supply_hearth' : kindIdx === 1 ? 'chime_arch' : 'healing_spring';
  const root = new THREE.Group();
  root.name = `Prop_FieldShrine_${kind}_${variant}`;

  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(2.15, 20), mats.contactShadow);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.032;
  root.add(shadowDisc);

  let bellPivot: THREE.Group | null = null;
  const floatingCrystals: THREE.Mesh[] = [];
  let chargeMat: THREE.MeshStandardMaterial | null = null;
  let haloSprite: THREE.Sprite | null = null;
  let baseHaloScale = 1.75;
  let charged = true;

  if (kind === 'supply_hearth') {
    const basePlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.86, 2.08, 0.88, 8),
      mats.stoneMasonry,
    );
    basePlinth.position.y = -0.22;
    basePlinth.receiveShadow = true;
    basePlinth.castShadow = true;

    const topTerrace = new THREE.Mesh(
      new THREE.CylinderGeometry(1.66, 1.8, 0.24, 8),
      mats.stoneTrim,
    );
    topTerrace.position.y = 0.32;
    topTerrace.receiveShadow = true;
    topTerrace.castShadow = true;

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.34, 1.86, 0.42), mats.stoneMasonry);
    backWall.position.set(0, 1.35, -0.58);
    backWall.castShadow = true;
    backWall.receiveShadow = true;

    const copingLedge = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.16, 0.56), mats.stoneTrim);
    copingLedge.position.set(0, 2.32, -0.58);
    copingLedge.castShadow = true;
    copingLedge.receiveShadow = true;

    const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 2.12, 7);
    [
      [-1.16, 0.52],
      [1.16, 0.52],
      [-1.16, -0.52],
      [1.16, -0.52],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(postGeo, mats.woodBark);
      post.position.set(px, 1.48, pz);
      post.castShadow = true;
      root.add(post);
    });

    const eavesFrame = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.14, 1.34), mats.woodTrim);
    eavesFrame.position.set(0, 2.52, 0);
    eavesFrame.castShadow = true;

    const roofSlopeGeo = new THREE.BoxGeometry(2.96, 0.14, 1.32);
    const roofFront = new THREE.Mesh(roofSlopeGeo, mats.shingleRoof);
    roofFront.position.set(0, 2.82, 0.54);
    roofFront.rotation.x = 0.45;
    roofFront.castShadow = true;
    roofFront.receiveShadow = true;

    const roofBack = new THREE.Mesh(roofSlopeGeo, mats.shingleRoof);
    roofBack.position.set(0, 2.82, -0.54);
    roofBack.rotation.x = -0.45;
    roofBack.castShadow = true;
    roofBack.receiveShadow = true;

    const ridgeBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 3.04, 8),
      mats.woodBark,
    );
    ridgeBeam.rotation.z = Math.PI / 2;
    ridgeBeam.position.set(0, 3.1, 0);

    [-1.54, 1.54].forEach((fx) => {
      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mats.brassMetal);
      finial.position.set(fx, 3.12, 0);
      root.add(finial);
    });

    const logGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.84, 7);
    [
      [-0.64, 0.55, 0.08],
      [-0.44, 0.55, 0.16],
      [-0.54, 0.72, 0.12],
    ].forEach(([lx, ly, lz]) => {
      const log = new THREE.Mesh(logGeo, mats.woodBark);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = 0.18;
      log.position.set(lx, ly, lz);
      root.add(log);
    });

    const stoneSlabA = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.2, 0.46), mats.stoneTrim);
    stoneSlabA.position.set(0.58, 0.54, 0.1);
    stoneSlabA.rotation.y = -0.22;
    const stoneSlabB = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.34), mats.stoneTrim);
    stoneSlabB.position.set(0.56, 0.72, 0.08);
    stoneSlabB.rotation.y = 0.12;
    const offerCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mats.crystalShard);
    offerCrystal.scale.set(0.75, 1.45, 0.75);
    offerCrystal.position.set(0.56, 0.94, 0.08);
    floatingCrystals.push(offerCrystal);

    bellPivot = new THREE.Group();
    bellPivot.position.set(0, 2.54, 0.18);
    const lanternRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.44, 6),
      mats.brassMetal,
    );
    lanternRod.position.y = -0.22;
    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 8), mats.brassMetal);
    lanternCap.position.y = -0.42;
    const lanternBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.19, 0.08, 8),
      mats.brassMetal,
    );
    lanternBase.position.y = -0.84;

    chargeMat = new THREE.MeshStandardMaterial({
      color: 0xfff5d4,
      emissive: 0xffb347,
      emissiveIntensity: 1.25,
      roughness: 0.25,
    });
    const lanternCore = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), chargeMat);
    lanternCore.scale.set(0.92, 1.15, 0.92);
    lanternCore.position.y = -0.64;
    bellPivot.add(lanternRod, lanternCap, lanternCore, lanternBase);

    const haloMat = new THREE.SpriteMaterial({
      map: mats.glowHaloMap,
      color: '#ffcf70',
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    haloSprite = new THREE.Sprite(haloMat);
    baseHaloScale = 1.68;
    haloSprite.scale.setScalar(baseHaloScale);
    haloSprite.position.set(0, 1.9, 0.18);

    root.add(
      basePlinth,
      topTerrace,
      backWall,
      copingLedge,
      eavesFrame,
      roofFront,
      roofBack,
      ridgeBeam,
      stoneSlabA,
      stoneSlabB,
      offerCrystal,
      bellPivot,
      haloSprite,
    );
  } else if (kind === 'chime_arch') {
    const pedGeo = new THREE.CylinderGeometry(0.42, 0.56, 1.05, 8);
    const colGeo = new THREE.CylinderGeometry(0.19, 0.26, 3.35, 10);
    const collarGeo = new THREE.TorusGeometry(0.24, 0.042, 6, 14);

    [-1, 1].forEach((side) => {
      const ped = new THREE.Mesh(pedGeo, mats.stoneTrim);
      ped.position.set(side * 1.48, 0.04, 0);
      ped.castShadow = true;
      ped.receiveShadow = true;

      const col = new THREE.Mesh(colGeo, mats.woodBark);
      col.position.set(side * 1.44, 2.18, 0);
      col.rotation.z = side * 0.035;
      col.castShadow = true;
      col.receiveShadow = true;

      const collar = new THREE.Mesh(collarGeo, mats.brassMetal);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(side * 1.46, 0.62, 0);

      root.add(ped, col, collar);
    });

    const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(3.82, 0.22, 0.26), mats.woodTrim);
    tieBeam.position.set(0, 3.12, 0);
    tieBeam.castShadow = true;

    const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(4.26, 0.3, 0.44), mats.woodBark);
    upperBeam.position.set(0, 3.84, 0);
    upperBeam.castShadow = true;

    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.46), mats.woodTrim);
      wing.position.set(side * 2.26, 3.96, 0);
      wing.rotation.z = side * 0.28;
      wing.castShadow = true;
      root.add(wing);
    });

    const gateRoofGeo = new THREE.BoxGeometry(4.48, 0.14, 0.88);
    const gateRoofF = new THREE.Mesh(gateRoofGeo, mats.shingleRoof);
    gateRoofF.position.set(0, 4.16, 0.34);
    gateRoofF.rotation.x = 0.4;
    gateRoofF.castShadow = true;
    const gateRoofB = new THREE.Mesh(gateRoofGeo, mats.shingleRoof);
    gateRoofB.position.set(0, 4.16, -0.34);
    gateRoofB.rotation.x = -0.4;
    gateRoofB.castShadow = true;

    const crestFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), mats.brassMetal);
    crestFinial.scale.set(0.85, 1.45, 0.85);
    crestFinial.position.set(0, 4.48, 0);

    bellPivot = new THREE.Group();
    bellPivot.position.set(0, 3.08, 0);

    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.46, 6),
      mats.brassMetal,
    );
    cord.position.y = -0.23;

    const bellPts = [
      new THREE.Vector2(0.04, 0.0),
      new THREE.Vector2(0.14, -0.05),
      new THREE.Vector2(0.2, -0.22),
      new THREE.Vector2(0.25, -0.44),
      new THREE.Vector2(0.36, -0.58),
      new THREE.Vector2(0.32, -0.62),
      new THREE.Vector2(0.18, -0.44),
    ];
    const bellBody = new THREE.Mesh(new THREE.LatheGeometry(bellPts, 16), mats.brassMetal);
    bellBody.position.y = -0.44;
    bellBody.castShadow = true;

    chargeMat = new THREE.MeshStandardMaterial({
      color: 0xfff8cc,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    const clapper = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), chargeMat);
    clapper.position.y = -1.04;

    const streamer = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.44, 0.025),
      new THREE.MeshStandardMaterial({ color: 0xe66a5c, roughness: 0.65 }),
    );
    streamer.position.y = -1.36;

    bellPivot.add(cord, bellBody, clapper, streamer);

    const haloMat = new THREE.SpriteMaterial({
      map: mats.glowHaloMap,
      color: '#fde047',
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    haloSprite = new THREE.Sprite(haloMat);
    baseHaloScale = 1.9;
    haloSprite.scale.setScalar(baseHaloScale);
    haloSprite.position.set(0, 2.25, 0);

    root.add(tieBeam, upperBeam, gateRoofF, gateRoofB, crestFinial, bellPivot, haloSprite);
  } else {
    const cragGeo = createCairnCragGeometry();

    const basinBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 1.98, 0.96, 10),
      mats.stoneTrim,
    );
    basinBase.position.y = -0.12;
    basinBase.receiveShadow = true;
    basinBase.castShadow = true;

    const basinRim = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.22, 8, 16), mats.stoneTrim);
    basinRim.rotation.x = Math.PI / 2;
    basinRim.position.y = 0.44;
    basinRim.receiveShadow = true;
    basinRim.castShadow = true;

    const springWater = new THREE.Mesh(new THREE.CircleGeometry(1.32, 20), mats.crystalWater);
    springWater.rotation.x = -Math.PI / 2;
    springWater.position.y = 0.48;

    const cairnSpecs: Array<[number, number, number, number, number, number, number]> = [
      [0.0, 1.38, -0.96, 1.15, 1.38, 0.85, 0.2],
      [-1.08, 0.96, -0.68, 0.88, 1.02, 0.78, 1.1],
      [1.08, 0.92, -0.66, 0.86, 0.96, 0.76, -0.9],
      [-0.55, 2.24, -0.92, 0.68, 0.56, 0.64, 0.7],
      [0.52, 2.15, -0.88, 0.64, 0.52, 0.6, -0.6],
    ];
    for (const [rx, ry, rz, sx, sy, sz, rotY] of cairnSpecs) {
      const rock = new THREE.Mesh(cragGeo, mats.mossyBoulder);
      rock.position.set(rx, ry, rz);
      rock.scale.set(sx, sy, sz);
      rock.rotation.y = rotY;
      rock.castShadow = true;
      rock.receiveShadow = true;
      root.add(rock);
    }

    const mossGeo = applyVerticalColorGradient(
      new THREE.IcosahedronGeometry(0.55, 1),
      0x86c868,
      0x346444,
    );
    [
      [-1.12, 1.72, -0.66, 1.05, 0.48, 0.95],
      [1.08, 1.66, -0.64, 0.98, 0.45, 0.92],
    ].forEach(([mx, my, mz, sx, sy, sz]) => {
      const tuft = new THREE.Mesh(mossGeo, mats.foliageShaded);
      tuft.position.set(mx, my, mz);
      tuft.scale.set(sx, sy, sz);
      root.add(tuft);
    });

    chargeMat = new THREE.MeshStandardMaterial({
      color: 0xa5f3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.1,
      roughness: 0.16,
      metalness: 0.1,
      transparent: true,
      opacity: 0.9,
    });
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.02, 8), chargeMat);
    stream.position.set(0, 0.96, -0.34);
    stream.rotation.x = 0.24;

    const crystalGeo = new THREE.OctahedronGeometry(0.24, 0);
    [
      [0.0, 2.86, -0.84, 0.72, 1.9, 0.72, 0.0, 0.0],
      [-0.56, 2.52, -0.74, 0.56, 1.45, 0.56, 0.14, 0.26],
      [0.58, 2.48, -0.72, 0.56, 1.4, 0.56, -0.12, -0.24],
    ].forEach(([cx, cy, cz, sx, sy, sz, rx, rz]) => {
      const crys = new THREE.Mesh(crystalGeo, chargeMat!);
      crys.position.set(cx, cy, cz);
      crys.scale.set(sx, sy, sz);
      crys.rotation.set(rx, cx * 2, rz);
      crys.userData.baseY = cy;
      root.add(crys);
      floatingCrystals.push(crys);
    });

    const haloMat = new THREE.SpriteMaterial({
      map: mats.glowHaloMap,
      color: '#67e8f9',
      transparent: true,
      opacity: 0.64,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    haloSprite = new THREE.Sprite(haloMat);
    baseHaloScale = 2.05;
    haloSprite.scale.setScalar(baseHaloScale);
    haloSprite.position.set(0, 1.35, -0.15);

    root.add(basinBase, basinRim, springWater, stream, haloSprite);
  }

  const setCharged = (nextCharged: boolean) => {
    charged = nextCharged;
    if (chargeMat) {
      chargeMat.emissiveIntensity = charged ? (kind === 'chime_arch' ? 1.35 : 1.18) : 0.16;
    }
    if (haloSprite) {
      (haloSprite.material as THREE.SpriteMaterial).opacity = charged ? 0.64 : 0.12;
    }
  };

  const animate = (timeSec: number, ringBoost: number) => {
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * 2.4 + variant * 1.3);
    if (bellPivot) {
      const windSway = Math.sin(timeSec * 1.85 + variant) * 0.075;
      const ringSwing = ringBoost > 0 ? Math.sin(timeSec * 11.5) * 0.42 * ringBoost : 0;
      bellPivot.rotation.z = windSway + ringSwing;
      bellPivot.rotation.x = Math.cos(timeSec * 1.4 + variant) * 0.04;
    }
    if (floatingCrystals.length > 0 && kind === 'healing_spring') {
      for (let i = 0; i < floatingCrystals.length; i++) {
        const c = floatingCrystals[i];
        const baseY = (c.userData.baseY as number) ?? c.position.y;
        c.position.y =
          baseY + Math.sin(timeSec * 2.2 + i * 1.4 + variant) * (charged ? 0.065 : 0.015);
        c.rotation.y = timeSec * (charged ? 0.65 : 0.15) + i;
      }
    }
    if (haloSprite) {
      const s = baseHaloScale * (charged ? 0.94 + pulse * 0.14 + ringBoost * 0.35 : 0.68);
      haloSprite.scale.setScalar(s);
    }
  };

  return { root, kind, setCharged, animate };
}

/**
 * Legacy alias retained for compatibility — delegates directly to `buildFieldShrineRig`.
 */
export function buildRuinObstacleRig(mats: WorldMaterials, variant: number): THREE.Group {
  return buildFieldShrineRig(mats, variant).root;
}

/**
 * Builds a grounded arched timber-and-stone footbridge spanning Crystal Creek on the southern trail.
 */
export function buildCreekFootbridgeRig(mats: WorldMaterials): THREE.Group {
  const root = new THREE.Group();
  root.name = 'Landmark_CreekFootbridge';
  const { halfLength, halfWidth, baseDeckY, plankThickness } = CREEK_BRIDGE;

  const deckSlopeAt = (z: number): number => {
    const eps = 0.22;
    return (bridgeDeckProfileY(z + eps) - bridgeDeckProfileY(z - eps)) / (eps * 2);
  };

  const abutmentBottom = WATER_LEVEL - 1.35;
  const abutmentHeight = baseDeckY - abutmentBottom;
  [-1, 1].forEach((endSign) => {
    const abutZ = endSign * (halfLength + 0.48);
    const abutment = new THREE.Mesh(
      new THREE.BoxGeometry(halfWidth * 2.28, abutmentHeight, 1.55),
      mats.stoneMasonry,
    );
    abutment.position.set(0, abutmentBottom + abutmentHeight * 0.5 - 0.02, abutZ);
    abutment.receiveShadow = true;
    abutment.castShadow = true;
    root.add(abutment);

    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(halfWidth * 2.1, 0.28, 0.9),
      mats.stoneTrim,
    );
    apron.position.set(0, baseDeckY - 0.16, endSign * (halfLength + 1.05));
    apron.rotation.x = endSign * 0.14;
    apron.receiveShadow = true;
    root.add(apron);

    [-1, 1].forEach((sideSign) => {
      const bollard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.64), mats.stoneTrim);
      bollard.position.set(
        sideSign * (halfWidth + 0.18),
        baseDeckY + 0.26,
        endSign * (halfLength + 0.62),
      );
      bollard.castShadow = true;
      bollard.receiveShadow = true;
      root.add(bollard);
    });
  });

  const plankCount = 19;
  const plankGeo = new THREE.BoxGeometry(halfWidth * 2.04, plankThickness, 0.96);
  for (let i = 0; i < plankCount; i++) {
    const u = i / (plankCount - 1);
    const pz = -halfLength + u * (halfLength * 2);
    const topY = bridgeDeckProfileY(pz);
    const slope = deckSlopeAt(pz);

    const plank = new THREE.Mesh(plankGeo, i % 2 === 0 ? mats.woodTrim : mats.woodBark);
    plank.position.set(0, topY - plankThickness * 0.5, pz);
    plank.rotation.x = -Math.atan(slope);
    plank.receiveShadow = true;
    root.add(plank);
  }

  const postZs = [-9.0, -6.0, -3.0, 0, 3.0, 6.0, 9.0];
  const pierZs = [-6.0, -3.0, 3.0, 6.0];
  const pierBottom = WATER_LEVEL - 1.55;

  [-1, 1].forEach((sideSign) => {
    const stringerX = sideSign * (halfWidth - 0.42);
    for (let i = 0; i < postZs.length - 1; i++) {
      const z0 = postZs[i];
      const z1 = postZs[i + 1];
      const y0 = bridgeDeckProfileY(z0) - plankThickness - 0.12;
      const y1 = bridgeDeckProfileY(z1) - plankThickness - 0.12;
      const dz = z1 - z0;
      const dy = y1 - y0;
      const segLen = Math.hypot(dz, dy) + 0.14;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, segLen), mats.woodBark);
      beam.position.set(stringerX, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
      beam.rotation.x = -Math.atan2(dy, dz);
      beam.castShadow = true;
      root.add(beam);
    }

    for (const pz of pierZs) {
      const topY = bridgeDeckProfileY(pz) - plankThickness - 0.08;
      const h = Math.max(0.6, topY - pierBottom);
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, h, 8), mats.woodBark);
      pier.position.set(stringerX, pierBottom + h * 0.5, pz);
      pier.castShadow = true;
      root.add(pier);
    }

    const railX = sideSign * (halfWidth + 0.06);
    for (let i = 0; i < postZs.length - 1; i++) {
      const z0 = postZs[i];
      const z1 = postZs[i + 1];
      const dz = z1 - z0;
      const dy = bridgeDeckProfileY(z1) - bridgeDeckProfileY(z0);
      const segLen = Math.hypot(dz, dy) + 0.08;
      const segPitch = -Math.atan2(dy, dz);
      const midY = (bridgeDeckProfileY(z0) + bridgeDeckProfileY(z1)) * 0.5;
      const midZ = (z0 + z1) * 0.5;

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, segLen), mats.woodBark);
      topRail.position.set(railX, midY + 1.06, midZ);
      topRail.rotation.x = segPitch;

      const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, segLen), mats.woodTrim);
      midRail.position.set(railX, midY + 0.56, midZ);
      midRail.rotation.x = segPitch;
      root.add(topRail, midRail);
    }

    postZs.forEach((pz, idx) => {
      const deckY = bridgeDeckProfileY(pz);
      const postHeight = 1.62;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.15, postHeight, 8),
        mats.woodBark,
      );
      post.position.set(railX, deckY + 0.36, pz);
      root.add(post);

      if (idx === 0 || idx === 3 || idx === 6) {
        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), mats.glowPaper);
        lantern.scale.set(0.9, 1.15, 0.9);
        lantern.position.set(railX, deckY + 1.38, pz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.19, 8), mats.brassMetal);
        cap.position.set(railX, deckY + 1.63, pz);
        root.add(lantern, cap);
      }
    });
  });

  return root;
}
