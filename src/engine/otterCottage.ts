import * as THREE from 'three';
import type { WorldMaterials } from './textures';
import { computeSmokePuffState } from '../game/visualPolish';

export interface OtterDinerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  baseBodyY: number;
  headGroup: THREE.Group;
  spoonArm: THREE.Group;
  freeArm: THREE.Group;
  tail: THREE.Object3D;
  phase: number;
  speed: number;
  baseHeadYaw: number;
  isBaby?: boolean;
}

export interface OtterCottageRig {
  root: THREE.Group;
  interiorGroup: THREE.Group;
  diners: OtterDinerRig[];
  candleFlame: THREE.Mesh;
  hearthFlame: THREE.Group;
  interiorLight: THREE.PointLight;
  chimneySmoke: THREE.Sprite[];
  feastServed: boolean;
  feastSteamSprites: THREE.Sprite[];
  setSalmonFeastServed: (served: boolean) => void;
}

interface MiniOtterSpec {
  coatHex: string;
  bellyHex: string;
  accentHex: string;
  scale: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  phase: number;
  speed: number;
  isBaby?: boolean;
  hasBooster?: boolean;
}

function buildMiniOtterDiner(spec: MiniOtterSpec, mats: WorldMaterials): OtterDinerRig {
  const root = new THREE.Group();
  root.position.set(spec.x, spec.y, spec.z);
  root.rotation.y = spec.rotY;

  const coatMat: THREE.MeshStandardMaterial = mats.lightweightPbr
    ? new THREE.MeshStandardMaterial({
        color: spec.coatHex,
        roughness: 0.78,
        metalness: 0.02,
        bumpMap: mats.furBump,
        bumpScale: 0.018,
      })
    : new THREE.MeshPhysicalMaterial({
        color: spec.coatHex,
        roughness: 0.78,
        metalness: 0.02,
        bumpMap: mats.furBump,
        bumpScale: 0.018,
        sheen: 0.42,
        sheenColor: new THREE.Color('#f7e4cb'),
        sheenRoughness: 0.72,
      });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: spec.bellyHex,
    roughness: 0.85,
  });
  const noseMat = new THREE.MeshStandardMaterial({
    color: '#1b1411',
    roughness: 0.14,
    metalness: 0.12,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: '#120d0a',
    roughness: 0.06,
    metalness: 0.16,
  });
  const specDotMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const clothMat = new THREE.MeshStandardMaterial({
    color: spec.accentHex,
    roughness: 0.82,
  });
  const whiskerMat = new THREE.MeshBasicMaterial({ color: '#f6ebd8' });

  // Wooden dining chair / stool beneath the otter (grounded cleanly on floor y = 0.27)
  const seatTopY = spec.hasBooster ? 0.68 : 0.56;
  const chairGrp = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.05, 12), mats.woodTrim);
  seat.position.y = seatTopY;
  chairGrp.add(seat);
  const legH = seatTopY - 0.02;
  [
    [-0.14, -0.14],
    [0.14, -0.14],
    [-0.14, 0.14],
    [0.14, 0.14],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, legH, 6), mats.woodBark);
    leg.position.set(lx, legH * 0.5, lz);
    chairGrp.add(leg);
  });
  // Chair wooden backrest behind the otter (-Z)
  const backPostL = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.52, 6), mats.woodBark);
  backPostL.position.set(-0.15, seatTopY + 0.25, -0.19);
  const backPostR = backPostL.clone();
  backPostR.position.x = 0.15;
  const backSlat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.035), mats.woodTrim);
  backSlat.position.set(0, seatTopY + 0.4, -0.19);
  chairGrp.add(backPostL, backPostR, backSlat);

  if (spec.hasBooster) {
    // Cozy quilted booster cushion for Baby Otter so they reach the dinner table!
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.21, 0.09, 12), clothMat);
    cushion.position.y = seatTopY + 0.065;
    chairGrp.add(cushion);
  }
  root.add(chairGrp);

  // Seated Otter body pivot (local +Z faces forward toward table & window!)
  const baseBodyY = seatTopY + (spec.hasBooster ? 0.11 : 0.03);
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, baseBodyY, 0.02);
  bodyPivot.scale.setScalar(spec.scale);
  root.add(bodyPivot);

  // Plump seated otter torso
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), coatMat);
  torso.scale.set(0.95, 1.28, 0.88);
  torso.position.set(0, 0.24, 0);
  bodyPivot.add(torso);

  // Soft cream chest & cozy vest/bib
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), bellyMat);
  belly.scale.set(0.84, 1.05, 0.65);
  belly.position.set(0, 0.24, 0.09);
  bodyPivot.add(belly);

  const bib = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.2, 0.16, 12), clothMat);
  bib.scale.set(1.02, 1, 0.82);
  bib.position.set(0, 0.34, 0.045);
  bodyPivot.add(bib);

  // Seated webbed hind feet resting cheerfully in front of chair
  [-0.1, 0.1].forEach((fx) => {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), coatMat);
    foot.scale.set(0.8, 0.55, 1.4);
    foot.position.set(fx, 0.04, 0.17);
    bodyPivot.add(foot);
  });

  // Curled river-otter tail peeking beside chair
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.06, -0.14),
    new THREE.Vector3(0.14, 0.05, -0.22),
    new THREE.Vector3(0.24, 0.08, -0.12),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 10, 0.052, 8, false), coatMat);
  bodyPivot.add(tail);

  // Expressive Otter Head with rounded whiskered cheeks, glossy nose, ears & soulful eyes (+Z front)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.55, 0.04);
  bodyPivot.add(headGroup);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), coatMat);
  skull.scale.set(1.06, 0.94, 0.98);
  headGroup.add(skull);

  // Cream otter cheek-muzzle pads
  [-0.052, 0.052].forEach((cx) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), bellyMat);
    cheek.scale.set(1.12, 0.85, 0.95);
    cheek.position.set(cx, -0.042, 0.145);
    headGroup.add(cheek);
  });
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), bellyMat);
  chin.position.set(0, -0.082, 0.135);
  headGroup.add(chin);

  // Glossy black diamond otter nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), noseMat);
  nose.scale.set(1.25, 0.82, 0.85);
  nose.position.set(0, -0.012, 0.198);
  headGroup.add(nose);

  // Little rounded otter ears & whiskers
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), coatMat);
    ear.scale.set(0.88, 1.0, 0.65);
    ear.position.set(side * 0.155, 0.085, -0.01);
    const innerEar = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), bellyMat);
    innerEar.position.set(side * 0.16, 0.082, 0.02);
    headGroup.add(ear, innerEar);

    // Soulful dark eye + crisp white catchlight dot
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.033, 10, 8), eyeMat);
    eye.position.set(side * 0.078, 0.032, 0.15);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), specDotMat);
    glint.position.set(side * 0.086, 0.044, 0.178);
    headGroup.add(eye, glint);

    // 2 delicate pale whiskers per cheek
    for (let w = 0; w < 2; w++) {
      const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.002, 0.13, 4), whiskerMat);
      whisker.rotation.z = Math.PI / 2 + side * (w === 0 ? 0.12 : -0.14);
      whisker.position.set(side * 0.135, -0.038 - w * 0.02, 0.16);
      headGroup.add(whisker);
    }
  });

  // Right arm holding a tiny wooden dinner spoon (pivots at shoulder to scoop stew!)
  const spoonArm = new THREE.Group();
  spoonArm.position.set(-0.18, 0.36, 0.08);
  const rPaw = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.13, 6, 8), coatMat);
  rPaw.rotation.x = Math.PI * 0.42;
  rPaw.position.set(0.03, -0.04, 0.1);
  spoonArm.add(rPaw);

  // Tiny wooden spoon (or little fish biscuit for Baby Otter!)
  if (spec.isBaby) {
    const biscuit = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 6),
      new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.65 }),
    );
    biscuit.scale.set(1.2, 0.6, 0.7);
    biscuit.position.set(0.05, -0.04, 0.21);
    spoonArm.add(biscuit);
  } else {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.01, 0.17, 6), mats.woodTrim);
    handle.rotation.x = Math.PI * 0.48;
    handle.rotation.z = -0.22;
    handle.position.set(0.06, -0.04, 0.22);
    const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), mats.woodTrim);
    scoop.scale.set(1.0, 0.45, 1.3);
    scoop.position.set(0.08, -0.05, 0.31);
    spoonArm.add(handle, scoop);
  }
  bodyPivot.add(spoonArm);

  // Left arm resting cheerfully near dinner bowl
  const freeArm = new THREE.Group();
  freeArm.position.set(0.18, 0.36, 0.08);
  const lPaw = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.13, 6, 8), coatMat);
  lPaw.rotation.x = Math.PI * 0.44;
  lPaw.position.set(-0.03, -0.04, 0.1);
  freeArm.add(lPaw);
  bodyPivot.add(freeArm);

  return {
    root,
    bodyPivot,
    baseBodyY,
    headGroup,
    spoonArm,
    freeArm,
    tail,
    phase: spec.phase,
    speed: spec.speed,
    baseHeadYaw: 0,
    isBaby: spec.isBaby,
  };
}

/**
 * Builds the hero Otter Family Cottage with real hollow architecture, a panoramic crystal-clear
 * front picture window + side window, a warmly lit furnished dining interior, a glowing hearth,
 * and a lively animated family of 4 miniature otters eating dinner together!
 */
export function buildOtterFamilyCottageRig(mats: WorldMaterials): OtterCottageRig {
  const root = new THREE.Group();
  root.name = 'Cottage_OtterFamily';
  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'Cottage_OtterFamily_Interior';
  root.add(interiorGroup);

  // Shared interior materials (warm cozy storybook palette)
  const interiorPlasterMat = new THREE.MeshStandardMaterial({
    color: '#f5e6cc',
    roughness: 0.9,
  });
  const wainscotMat = new THREE.MeshStandardMaterial({
    color: '#7c5333',
    roughness: 0.78,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    color: '#6b472b',
    roughness: 0.72,
  });
  const rugMainMat = new THREE.MeshStandardMaterial({
    color: '#a33b3b',
    roughness: 0.92,
  });
  const rugTrimMat = new THREE.MeshStandardMaterial({
    color: '#e6be6c',
    roughness: 0.88,
  });
  const clothCreamMat = new THREE.MeshStandardMaterial({
    color: '#f7efe0',
    roughness: 0.86,
  });
  const curtainMat = new THREE.MeshStandardMaterial({
    color: '#d98a4a',
    roughness: 0.88,
  });
  const clearGlassMat: THREE.MeshStandardMaterial = mats.lightweightPbr
    ? new THREE.MeshStandardMaterial({
        color: '#e8f7ff',
        transparent: true,
        opacity: 0.13,
        roughness: 0.08,
        metalness: 0.08,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshPhysicalMaterial({
        color: '#e8f7ff',
        transparent: true,
        opacity: 0.13,
        roughness: 0.08,
        metalness: 0.05,
        clearcoat: 1.0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

  // 1. Deep stone foundation plinth (sinks 1.26m into terrain slopes so ZERO floating edges!)
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(5.05, 1.5, 4.42), mats.stoneMasonry);
  foundation.position.set(0, -0.51, 0);
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  root.add(foundation);

  // Hardwood interior floor (top at y = 0.27) + woven oval dining rug (offset >= 0.02 on Y)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(4.52, 0.06, 3.92), floorMat);
  floor.position.set(0, 0.24, 0);
  floor.receiveShadow = true;
  root.add(floor);

  const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.38, 0.024, 24), rugMainMat);
  rug.scale.set(1.12, 1, 0.84);
  rug.position.set(0.76, 0.295, 0.24);
  rug.receiveShadow = true;
  const rugTrim = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.24, 24), rugTrimMat);
  rugTrim.rotation.x = -Math.PI / 2;
  rugTrim.scale.set(1.12, 0.84, 1);
  rugTrim.position.set(0.76, 0.312, 0.24);
  interiorGroup.add(rug, rugTrim);

  // 2. Hollow Cottage Walls with REAL Cutout Window Openings!
  const wallT = 0.18;
  const addWallSeg = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material = mats.plasterWall,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  // Back wall (z = -1.95) & Left wall (x = -2.25) — exterior plaster + warm interior lining
  addWallSeg(4.68, 2.8, wallT, 0, 1.64, -1.95, mats.plasterWall);
  addWallSeg(4.36, 0.92, 0.05, 0, 0.73, -1.84, wainscotMat);
  addWallSeg(4.36, 1.86, 0.05, 0, 2.12, -1.84, interiorPlasterMat);

  addWallSeg(wallT, 2.8, 4.08, -2.25, 1.64, 0, mats.plasterWall);
  addWallSeg(0.05, 0.92, 3.74, -2.14, 0.73, 0, wainscotMat);
  addWallSeg(0.05, 1.86, 3.74, -2.14, 2.12, 0, interiorPlasterMat);

  // Front wall (z = +1.95): Left door panel + LARGE Open Panoramic Window (x: -0.28..+1.88, y: 1.02..2.38)
  addWallSeg(2.04, 2.8, wallT, -1.3, 1.64, 1.95, mats.plasterWall); // left of window
  addWallSeg(2.16, 0.78, wallT, 0.8, 0.63, 1.95, mats.plasterWall); // below window sill
  addWallSeg(2.16, 0.66, wallT, 0.8, 2.71, 1.95, mats.plasterWall); // above window lintel
  addWallSeg(0.46, 2.8, wallT, 2.11, 1.64, 1.95, mats.plasterWall); // right corner pier

  // Right side wall (x = +2.25) with REAL open side window (z: -0.78..+0.78, y: 1.10..2.32)
  addWallSeg(wallT, 2.8, 1.24, 2.25, 1.64, -1.4, mats.plasterWall); // back pier
  addWallSeg(wallT, 2.8, 1.24, 2.25, 1.64, 1.4, mats.plasterWall); // front pier
  addWallSeg(wallT, 0.86, 1.56, 2.25, 0.67, 0, mats.plasterWall); // sill below side window
  addWallSeg(wallT, 0.72, 1.56, 2.25, 2.68, 0, mats.plasterWall); // lintel above side window

  // Timber corner posts & eave beams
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

  // Interior wooden ceiling & exposed dark rafters (closes off underside of roof cleanly!)
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(4.44, 0.08, 3.84), wainscotMat);
  ceiling.position.set(0, 3.0, 0);
  root.add(ceiling);
  [-1.2, 0, 1.2].forEach((bx) => {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 3.82), mats.woodBark);
    rafter.position.set(bx, 2.89, 0);
    root.add(rafter);
  });

  // 3. Front Picture Window Frame, Clear Glass, Curtains & Blossom Window Box!
  const fWinFrameTop = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.12, 0.26), mats.woodBark);
  fWinFrameTop.position.set(0.8, 2.41, 1.98);
  const fWinSill = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.13, 0.36), mats.woodBark);
  fWinSill.position.set(0.8, 1.0, 2.02);
  const fWinPostL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.46, 0.24), mats.woodBark);
  fWinPostL.position.set(-0.28, 1.7, 1.98);
  const fWinPostR = fWinPostL.clone();
  fWinPostR.position.x = 1.88;
  // High top transom bar only — keeps the entire panoramic width crystal-clear for all 4 otters!
  const muntinTop = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.045, 0.05), mats.woodBark);
  muntinTop.position.set(0.8, 2.24, 1.97);
  root.add(fWinFrameTop, fWinSill, fWinPostL, fWinPostR, muntinTop);

  // Crystal-clear front window glass
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 1.34), clearGlassMat);
  frontGlass.position.set(0.8, 1.7, 1.97);
  frontGlass.renderOrder = 3;
  root.add(frontGlass);

  // Gathered cozy amber curtains tucked tightly against the outer window jambs
  [-0.2, 1.8].forEach((cx) => {
    const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.115, 1.32, 8), curtainMat);
    drape.scale.set(0.85, 1, 0.5);
    drape.position.set(cx, 1.7, 1.8);
    root.add(drape);
  });

  // Charming wooden flower planter box beneath the front window sill
  const planter = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.24, 0.3), mats.woodTrim);
  planter.position.set(0.8, 0.84, 2.18);
  planter.castShadow = true;
  root.add(planter);
  const blossomColors = ['#f472b6', '#fde047', '#fb923c', '#f8fafc', '#c084fc'];
  for (let i = 0; i < 9; i++) {
    const bx = 0.02 + i * 0.195;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.095, 7, 6), mats.foliageCanopy);
    leaf.position.set(bx, 0.98, 2.2);
    const bloom = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 7, 6),
      new THREE.MeshStandardMaterial({ color: blossomColors[i % blossomColors.length], roughness: 0.7 }),
    );
    bloom.position.set(bx + ((i % 2) - 0.5) * 0.04, 1.05, 2.23);
    root.add(leaf, bloom);
  }

  // Right side window frame & clear glass pane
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

  // 4. Exterior Cottage Door with Timber Frame, Plank Battens, Brass Handle, Porch Lantern & Roof
  const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.12, 0.2), mats.woodBark);
  doorFrameTop.position.set(-1.32, 2.11, 2.04);
  const doorFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.86, 0.2), mats.woodBark);
  doorFrameL.position.set(-1.84, 1.2, 2.04);
  const doorFrameR = doorFrameL.clone();
  doorFrameR.position.x = -0.8;
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.78, 0.14), mats.woodTrim);
  door.position.set(-1.32, 1.18, 2.04);
  door.castShadow = true;
  // Rustic horizontal cross-battens & carved brass otter-crest medallion on door
  const battenTop = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.09, 0.05), mats.woodBark);
  battenTop.position.set(-1.32, 1.66, 2.11);
  const battenBot = battenTop.clone();
  battenBot.position.y = 0.72;
  const doorCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 12), mats.brassMetal);
  doorCrest.rotation.x = Math.PI / 2;
  doorCrest.position.set(-1.32, 1.38, 2.12);
  const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), mats.brassMetal);
  doorKnob.position.set(-0.98, 1.15, 2.14);
  const doorStep = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.36, 0.86), mats.stoneTrim);
  doorStep.position.set(-1.32, 0.14, 2.38);
  doorStep.receiveShadow = true;
  // Little porch lantern hanging beside door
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
    battenTop,
    battenBot,
    doorCrest,
    doorKnob,
    doorStep,
    bracket,
    porchLantern,
    porchCap,
  );

  // Steep pitched gable thatch roof (cleanly above y = 3.04 ceiling!)
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(5.68, 0.28, 3.24), mats.thatchRoof);
  roofL.position.set(0, 4.02, 1.24);
  roofL.rotation.x = 0.64;
  roofL.castShadow = true;
  roofL.receiveShadow = true;

  const roofR = new THREE.Mesh(new THREE.BoxGeometry(5.68, 0.28, 3.24), mats.thatchRoof);
  roofR.position.set(0, 4.02, -1.24);
  roofR.rotation.x = -0.64;
  roofR.castShadow = true;
  roofR.receiveShadow = true;

  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 5.76, 8), mats.woodTrim);
  ridge.rotation.z = Math.PI / 2;
  ridge.position.set(0, 5.04, 0);

  // Clean triangular gable end-walls above ceiling (ExtrudeGeometry triangle so nothing enters the room!)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.06, 0);
  gableShape.lineTo(2.06, 0);
  gableShape.lineTo(0, 1.98);
  gableShape.closePath();
  const gableEndGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.22, bevelEnabled: false });
  gableEndGeo.rotateY(Math.PI / 2);
  const gableLeft = new THREE.Mesh(gableEndGeo, mats.plasterWall);
  gableLeft.position.set(-2.34, 3.02, 0);
  const gableRight = new THREE.Mesh(gableEndGeo, mats.plasterWall);
  gableRight.position.set(2.12, 3.02, 0);
  root.add(roofL, roofR, ridge, gableLeft, gableRight);

  // Exterior stone chimney + gentle curling white smoke puffs
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.7, 0.76), mats.stoneMasonry);
  chimney.position.set(0.76, 4.55, -1.35);
  chimney.castShadow = true;
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.18, 0.94), mats.stoneTrim);
  chimneyCap.position.set(0.76, 5.92, -1.35);
  root.add(chimney, chimneyCap);

  // Soft radial-faded translucent chimney smoke wisps matching the Sanctuary Campfire
  const chimneySmoke = createCottageChimneySmoke(mats, mats.lightweightPbr ? 4 : 5, 0.76, 6.08, -1.35);
  chimneySmoke.forEach((puff) => root.add(puff));

  // 5. Cozy Furnished Interior: Stone Hearth, Mantel, Framed River Art, Cupboard & Pendant Lamp!
  const hearthBase = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.62), mats.stoneTrim);
  hearthBase.position.set(0.76, 0.34, -1.56);
  const hearthBack = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.38, 0.38), mats.stoneMasonry);
  hearthBack.position.set(0.76, 0.98, -1.68);
  const hearthMantel = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 0.48), mats.woodBark);
  hearthMantel.position.set(0.76, 1.66, -1.62);
  const fireboxDark = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.56, 0.16),
    new THREE.MeshStandardMaterial({ color: '#1c120d', roughness: 0.95 }),
  );
  fireboxDark.position.set(0.76, 0.68, -1.48);
  // Little kettle & ceramic jar on the mantelpiece
  const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mats.brassMetal);
  teapot.position.set(0.42, 1.81, -1.58);
  const pitcher = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.08, 0.2, 10),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.35 }),
  );
  pitcher.position.set(1.08, 1.82, -1.58);
  // Framed miniature landscape painting above the hearth!
  const artFrame = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.54, 0.06), mats.woodBark);
  artFrame.position.set(0.76, 2.22, -1.79);
  const artCanvas = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.4, 0.07),
    new THREE.MeshStandardMaterial({ color: '#7dd3fc', roughness: 0.8 }),
  );
  artCanvas.position.set(0.76, 2.22, -1.785);
  const artHill = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.16, 0.074),
    new THREE.MeshStandardMaterial({ color: '#4d9c58', roughness: 0.85 }),
  );
  artHill.position.set(0.76, 2.1, -1.783);
  interiorGroup.add(hearthBase, hearthBack, hearthMantel, fireboxDark, teapot, pitcher, artFrame, artCanvas, artHill);

  // Flickering miniature hearth fire logs & flames
  const hearthFlame = new THREE.Group();
  hearthFlame.position.set(0.76, 0.52, -1.44);
  const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.44, 6), mats.woodBark);
  log1.rotation.z = Math.PI / 2;
  log1.rotation.y = 0.25;
  const fOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.38, 7),
    new THREE.MeshBasicMaterial({ color: '#f97316' }),
  );
  fOuter.position.y = 0.19;
  const fInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.1, 0.26, 7),
    new THREE.MeshBasicMaterial({ color: '#fef08a' }),
  );
  fInner.position.y = 0.16;
  hearthFlame.add(log1, fOuter, fInner);
  interiorGroup.add(hearthFlame);

  // Back-left wooden cupboard with tiny stacked ceramic bowls
  const cupboard = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.38, 0.46), mats.woodTrim);
  cupboard.position.set(-1.18, 0.96, -1.56);
  const cupboardTop = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.08, 0.52), mats.woodBark);
  cupboardTop.position.set(-1.18, 1.66, -1.56);
  interiorGroup.add(cupboard, cupboardTop);
  for (let p = 0; p < 3; p++) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.035, 10), clothCreamMat);
    plate.position.set(-1.32, 1.72 + p * 0.038, -1.54);
    interiorGroup.add(plate);
  }

  // Hanging warm brass pendant lamp directly above the dinner table
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.52, 6), mats.brassMetal);
  chain.position.set(0.76, 2.72, 0.22);
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.18, 12), mats.brassMetal);
  lampShade.position.set(0.76, 2.48, 0.22);
  const lampGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mats.glowPaper);
  lampGlobe.position.set(0.76, 2.38, 0.22);
  interiorGroup.add(chain, lampShade, lampGlobe);

  // Warm golden interior PointLight (unshadowed, compact range) illuminating the dinner table & otters!
  const interiorLight = new THREE.PointLight('#ffb85c', 4.6, 8.8, 1.65);
  interiorLight.position.set(0.76, 2.15, 0.45);
  interiorGroup.add(interiorLight);

  // 6. Rustic Oval Oak Dining Table & Hearty Otter Family Dinner Feast!
  const tableX = 0.76;
  const tableZ = 0.26;
  const tableTopY = 0.96;

  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.76, 0.08, 22), mats.woodTrim);
  tableTop.scale.set(1.12, 1, 0.74);
  tableTop.position.set(tableX, tableTopY, tableZ);
  tableTop.receiveShadow = true;
  const tableRunner = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.016, 0.34), clothCreamMat);
  tableRunner.position.set(tableX, tableTopY + 0.048, tableZ);
  interiorGroup.add(tableTop, tableRunner);

  // 4 Sturdy oak table legs
  [
    [-0.58, -0.34],
    [0.58, -0.34],
    [-0.58, 0.34],
    [0.58, 0.34],
  ].forEach(([lx, lz]) => {
    const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.68, 8), mats.woodBark);
    tLeg.position.set(tableX + lx, 0.27 + 0.34, tableZ + lz);
    interiorGroup.add(tLeg);
  });

  // Central Everyday River-Trout Platter (swapped for the grand Steaming Silver Salmon Feast when delivered!)
  const defaultPlatterGroup = new THREE.Group();
  defaultPlatterGroup.userData.noBatch = true;
  const platter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.24, 0.032, 16),
    new THREE.MeshStandardMaterial({ color: '#e5dcc8', roughness: 0.45 }),
  );
  platter.scale.set(1.28, 1, 0.76);
  platter.position.set(tableX, tableTopY + 0.068, tableZ);
  const troutBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 12, 10),
    new THREE.MeshStandardMaterial({ color: '#c08446', roughness: 0.26, metalness: 0.14 }),
  );
  troutBody.scale.set(1.85, 0.58, 0.72);
  troutBody.position.set(tableX - 0.02, tableTopY + 0.13, tableZ);
  const troutTail = new THREE.Mesh(
    new THREE.ConeGeometry(0.075, 0.14, 6),
    new THREE.MeshStandardMaterial({ color: '#9a6330', roughness: 0.45 }),
  );
  troutTail.rotation.z = -Math.PI / 2;
  troutTail.position.set(tableX + 0.22, tableTopY + 0.13, tableZ);
  defaultPlatterGroup.add(platter, troutBody, troutTail);

  // Herb garnish & golden dinner rolls beside the trout
  [-0.12, 0.05, 0.14].forEach((gx, idx) => {
    const garnish = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 7, 6),
      new THREE.MeshStandardMaterial({ color: idx === 1 ? '#fde047' : '#4ade80', roughness: 0.7 }),
    );
    garnish.position.set(tableX + gx, tableTopY + 0.11, tableZ + (idx === 1 ? 0.11 : -0.1));
    defaultPlatterGroup.add(garnish);
  });
  interiorGroup.add(defaultPlatterGroup);

  // GRAND GARNISHED SILVER KING SALMON FEAST PLATTER + RISING STEAM (revealed when player offers Salmon!)
  const salmonFeastGroup = new THREE.Group();
  salmonFeastGroup.userData.noBatch = true;
  salmonFeastGroup.position.set(tableX, tableTopY + 0.068, tableZ);
  salmonFeastGroup.visible = false;

  const feastPlatter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.3, 0.036, 20),
    new THREE.MeshStandardMaterial({ color: '#fbf4e4', roughness: 0.34 }),
  );
  feastPlatter.scale.set(1.36, 1, 0.8);
  const platterRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.015, 8, 24),
    mats.brassMetal,
  );
  platterRim.rotation.x = Math.PI / 2;
  platterRim.scale.set(1.36, 0.8, 1);
  platterRim.position.y = 0.016;

  // Sculpted glazed whole Roasted Silver King Salmon with rosy-coral fillet, sear bars & fanned tail
  const salmonGlazeMat = new THREE.MeshStandardMaterial({
    color: '#fa7864',
    emissive: '#99341d',
    emissiveIntensity: 0.18,
    roughness: 0.22,
    metalness: 0.12,
  });
  const salmonSkinMat = new THREE.MeshStandardMaterial({
    color: '#8cc5e4',
    roughness: 0.25,
    metalness: 0.28,
  });
  const searMat = new THREE.MeshStandardMaterial({ color: '#7a351c', roughness: 0.55 });
  const lemonMat = new THREE.MeshStandardMaterial({
    color: '#fde047',
    emissive: '#ca8a04',
    emissiveIntensity: 0.16,
    roughness: 0.38,
  });
  const herbMat = new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.65 });
  const herbLightMat = new THREE.MeshStandardMaterial({ color: '#86efac', roughness: 0.65 });

  const roastBody = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), salmonGlazeMat);
  roastBody.scale.set(2.12, 0.62, 0.88);
  roastBody.position.set(-0.04, 0.088, 0);

  const silverSkirt = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 10), salmonSkinMat);
  silverSkirt.scale.set(2.02, 0.34, 0.92);
  silverSkirt.position.set(-0.04, 0.055, 0.015);

  const roastTail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.17, 6), salmonSkinMat);
  roastTail.rotation.z = -Math.PI / 2;
  roastTail.scale.set(1.0, 1.0, 0.52);
  roastTail.position.set(0.31, 0.088, 0);

  // Golden-brown culinary sear marks across the roasted salmon back
  for (let s = -2; s <= 1; s++) {
    const sear = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.016, 0.17), searMat);
    sear.position.set(s * 0.095, 0.162, 0);
    sear.rotation.y = 0.22;
    salmonFeastGroup.add(sear);
  }

  // Fresh bright lemon wheel slices tucked along the salmon
  [
    [-0.14, 0.162, 0.04, 0.25],
    [0.02, 0.166, -0.02, -0.18],
    [0.16, 0.15, 0.04, 0.2],
  ].forEach(([lx, ly, lz, tilt]) => {
    const slice = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.014, 12), lemonMat);
    slice.position.set(lx, ly, lz);
    slice.rotation.set(tilt, 0, -tilt * 0.8);
    salmonFeastGroup.add(slice);
  });

  // Crisp green herb sprigs & dill tufts encircling the platter
  [
    [-0.24, 0.055, 0.14],
    [-0.08, 0.055, 0.18],
    [0.1, 0.055, 0.17],
    [0.24, 0.055, 0.12],
    [-0.22, 0.055, -0.15],
    [0.0, 0.055, -0.18],
    [0.2, 0.055, -0.14],
  ].forEach(([hx, hy, hz], idx) => {
    const sprig = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.046, 0),
      idx % 2 === 0 ? herbMat : herbLightMat,
    );
    sprig.scale.set(1.3, 0.58, 0.95);
    sprig.position.set(hx, hy, hz);
    sprig.rotation.y = idx * 0.9;
    salmonFeastGroup.add(sprig);
  });

  // 5 gentle rising warm steam wisps using shared softSmokeMap (zero PointLights!)
  const feastSteamSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 5; i++) {
    const smMat = new THREE.SpriteMaterial({
      map: mats.softSmokeMap,
      color: '#fff8ec',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(smMat);
    sp.position.set((i - 2) * 0.11, 0.25 + i * 0.08, (i % 2 - 0.5) * 0.08);
    sp.scale.setScalar(0.32);
    salmonFeastGroup.add(sp);
    feastSteamSprites.push(sp);
  }

  salmonFeastGroup.add(feastPlatter, platterRim, silverSkirt, roastBody, roastTail);
  interiorGroup.add(salmonFeastGroup);

  // Warm Beeswax Candle in Brass Holder
  const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.04, 10), mats.brassMetal);
  holder.position.set(tableX - 0.34, tableTopY + 0.075, tableZ - 0.14);
  const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.18, 8), clothCreamMat);
  wax.position.set(tableX - 0.34, tableTopY + 0.18, tableZ - 0.14);
  const candleFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.024, 0.075, 7),
    new THREE.MeshBasicMaterial({ color: '#fef08a' }),
  );
  candleFlame.position.set(tableX - 0.34, tableTopY + 0.305, tableZ - 0.14);
  interiorGroup.add(holder, wax, candleFlame);

  // Little Berry Basket on the right side of the runner
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.08, 10), mats.woodTrim);
  basket.position.set(tableX + 0.36, tableTopY + 0.095, tableZ - 0.12);
  interiorGroup.add(basket);
  for (let b = 0; b < 5; b++) {
    const ba = (b / 5) * Math.PI * 2;
    const berry = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 7, 6),
      new THREE.MeshStandardMaterial({ color: b % 2 === 0 ? '#e11d48' : '#f59e0b', roughness: 0.35 }),
    );
    berry.position.set(
      tableX + 0.36 + Math.cos(ba) * 0.04,
      tableTopY + 0.14,
      tableZ - 0.12 + Math.sin(ba) * 0.04,
    );
    interiorGroup.add(berry);
  }

  // 4 Cozy Wooden Stew Bowls + Ceramic Mugs placed directly in front of each otter!
  const bowlMat = new THREE.MeshStandardMaterial({ color: '#9c6644', roughness: 0.6 });
  const stewMat = new THREE.MeshStandardMaterial({
    color: '#e07a22',
    emissive: '#7c2d12',
    emissiveIntensity: 0.22,
    roughness: 0.35,
  });
  const mugMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.35 });
  const bowlSpots: [number, number][] = [
    [tableX - 0.56, tableZ + 0.04], // Papa Otter (left)
    [tableX - 0.2, tableZ - 0.34], // Mama Otter (back-left)
    [tableX + 0.32, tableZ - 0.32], // Baby Otter (back-right)
    [tableX + 0.58, tableZ + 0.04], // Big Pup Otter (right)
  ];
  bowlSpots.forEach(([bx, bz], idx) => {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.075, 0.075, 12), bowlMat);
    bowl.position.set(bx, tableTopY + 0.085, bz);
    const stew = new THREE.Mesh(new THREE.CircleGeometry(0.096, 12), stewMat);
    stew.rotation.x = -Math.PI / 2;
    stew.position.set(bx, tableTopY + 0.125, bz);
    interiorGroup.add(bowl, stew);

    if (idx < 2) {
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.09, 8), mugMat);
      mug.position.set(bx + (idx === 0 ? 0.13 : -0.14), tableTopY + 0.095, bz + 0.1);
      interiorGroup.add(mug);
    }
  });

  // 7. The 4 Little Otters Seated Around the Table Eating Dinner (all 4 faces visible through window!)
  const familySpecs: MiniOtterSpec[] = [
    // Papa Otter (left-front arc, warm espresso coat, forest-green vest)
    {
      coatHex: '#5c3a21',
      bellyHex: '#f1dfc2',
      accentHex: '#2f7a53',
      scale: 0.92,
      x: tableX - 0.76,
      y: 0.27,
      z: tableZ - 0.08,
      rotY: 0.95,
      phase: 0.4,
      speed: 2.35,
    },
    // Mama Otter (back-left, warm cinnamon coat, berry-red apron)
    {
      coatHex: '#8a5531',
      bellyHex: '#f7ead3',
      accentHex: '#c84b59',
      scale: 0.88,
      x: tableX - 0.24,
      y: 0.27,
      z: tableZ - 0.64,
      rotY: 0.14,
      phase: 1.9,
      speed: 2.15,
    },
    // Baby Otter (back-right on cozy yellow booster cushion right next to Mama!)
    {
      coatHex: '#b37b4b',
      bellyHex: '#fbf0dc',
      accentHex: '#eab308',
      scale: 0.66,
      x: tableX + 0.34,
      y: 0.27,
      z: tableZ - 0.6,
      rotY: -0.2,
      phase: 3.1,
      speed: 3.15,
      isBaby: true,
      hasBooster: true,
    },
    // Big Pup Otter (right-front arc, honey-brown coat, sky-teal bib)
    {
      coatHex: '#9d683b',
      bellyHex: '#f8ebd4',
      accentHex: '#2b9eb3',
      scale: 0.78,
      x: tableX + 0.78,
      y: 0.27,
      z: tableZ - 0.04,
      rotY: -0.95,
      phase: 4.5,
      speed: 2.75,
    },
  ];

  const diners = familySpecs.map((spec) => {
    const rig = buildMiniOtterDiner(spec, mats);
    interiorGroup.add(rig.root);
    return rig;
  });

  const rig: OtterCottageRig = {
    root,
    interiorGroup,
    diners,
    candleFlame,
    hearthFlame,
    interiorLight,
    chimneySmoke,
    feastServed: false,
    feastSteamSprites,
    setSalmonFeastServed: (served: boolean) => {
      rig.feastServed = served;
      defaultPlatterGroup.visible = !served;
      salmonFeastGroup.visible = served;
    },
  };
  return rig;
}

/**
 * Creates soft radial-faded translucent chimney smoke sprites reusing `mats.softSmokeMap`
 * so cottage chimneys match the Sanctuary Campfire's cozy wispy smoke instead of white spheres.
 */
export function createCottageChimneySmoke(
  mats: WorldMaterials,
  count: number,
  flueX: number,
  flueY: number,
  flueZ: number,
): THREE.Sprite[] {
  const puffs: THREE.Sprite[] = [];
  for (let i = 0; i < count; i++) {
    const puffMat = new THREE.SpriteMaterial({
      map: mats.softSmokeMap,
      color: 0xf4ede2,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const puff = new THREE.Sprite(puffMat);
    puff.position.set(flueX, flueY + i * 0.55, flueZ);
    puff.scale.setScalar(0.85);
    puffs.push(puff);
  }
  animateCottageChimneySmoke(puffs, 0, 0, flueX, flueY, flueZ);
  return puffs;
}

/**
 * Animates cottage chimney smoke sprites with the exact same `computeSmokePuffState`
 * fade-in/expand/drift/fade-out curve used by the Sanctuary Campfire chimney.
 */
export function animateCottageChimneySmoke(
  smoke: THREE.Sprite[],
  timeSec: number,
  phaseOffset = 0,
  flueX = 0.76,
  flueY = 6.08,
  flueZ = -1.35,
): void {
  const n = smoke.length;
  for (let idx = 0; idx < n; idx++) {
    const puff = smoke[idx];
    puff.visible = true;
    const cycle = (timeSec * 0.24 + phaseOffset + idx / n) % 1;
    const st = computeSmokePuffState(cycle, idx, timeSec, 0.85);
    puff.position.set(
      flueX + st.x * 0.62,
      flueY + (st.y - 5.45) * 0.68,
      flueZ + st.z * 0.62,
    );
    puff.scale.setScalar(st.scale * 0.68);
    (puff.material as THREE.SpriteMaterial).opacity = st.opacity * 0.82;
  }
}

/**
 * Animates the little otter family happily eating dinner inside their cottage,
 * flickering the table candle & hearth fire, drifting soft smoke above the chimney
 * and warm steam off the Garnished Silver Salmon Platter, and triggering an excited
 * clapping & bouncing celebration across all four otters when the Salmon Feast is served!
 */
export function animateOtterFamilyCottage(
  rig: OtterCottageRig,
  dt: number,
  timeSec: number,
  celebrateTimer = 0,
): void {
  // Warm subtle flicker on candle, hearth flame & golden chandelier light
  const flicker = Math.sin(timeSec * 12.4) * 0.1 + Math.cos(timeSec * 19.1) * 0.06;
  rig.candleFlame.scale.set(1 + flicker * 0.35, 1 + flicker * 0.85, 1 + flicker * 0.35);
  rig.hearthFlame.scale.set(1 + flicker * 0.25, 1 + flicker * 0.75, 1 + flicker * 0.25);
  rig.interiorLight.intensity = (rig.feastServed ? 4.95 : 4.45) + flicker * 0.55;

  // Drift soft wispy chimney smoke gently skyward (matching Sanctuary Campfire)
  animateCottageChimneySmoke(rig.chimneySmoke, timeSec, 0.0);

  // Gentle rising warm steam wisps drifting off the Garnished Silver Salmon Platter!
  if (rig.feastServed) {
    for (let i = 0; i < rig.feastSteamSprites.length; i++) {
      const sp = rig.feastSteamSprites[i];
      const cycle = ((timeSec * 0.36 + i / rig.feastSteamSprites.length) % 1 + 1) % 1;
      const env = Math.pow(Math.sin(cycle * Math.PI), 1.45);
      sp.position.set(
        (i - 2) * 0.095 + Math.sin(timeSec * 1.5 + i * 1.7) * (0.03 + cycle * 0.05),
        0.18 + cycle * 0.58,
        Math.cos(timeSec * 1.2 + i * 2.1) * 0.045,
      );
      sp.scale.setScalar(0.24 + cycle * 0.34);
      (sp.material as THREE.SpriteMaterial).opacity = env * 0.42;
    }
  }

  // Lively synchronized eating or excited clapping & bouncing feast celebration for all 4 otters!
  const celebrating = celebrateTimer > 0;
  for (const d of rig.diners) {
    const t = timeSec * d.speed + d.phase;
    const cycle = (t % (Math.PI * 2)) / (Math.PI * 2); // 0..1 eating cycle

    if (celebrating) {
      // ALL FOUR OTTERS clap both paws together excitedly & bounce happily around the Salmon Platter!
      const bounceBeat = timeSec * (d.isBaby ? 9.2 : 7.6) + d.phase;
      const hop = Math.abs(Math.sin(bounceBeat)) * (d.isBaby ? 0.11 : 0.085);
      const clap = 0.5 + 0.5 * Math.sin(bounceBeat * 2.0);
      d.bodyPivot.position.y = d.baseBodyY + hop;
      d.bodyPivot.rotation.z = Math.sin(bounceBeat * 0.5) * 0.1;
      d.bodyPivot.rotation.x = -0.05 + hop * 0.6;
      // Lift both paws in front of chest & clap together joyfully!
      d.spoonArm.rotation.x = -0.68 - clap * 0.18;
      d.spoonArm.rotation.z = 0.25 + clap * 0.42;
      d.freeArm.rotation.x = -0.68 - clap * 0.18;
      d.freeArm.rotation.z = -0.25 - clap * 0.42;
      d.headGroup.rotation.x = -0.08 + Math.sin(bounceBeat) * 0.14;
      d.headGroup.rotation.y = Math.sin(timeSec * 3.0 + d.phase) * 0.22;
      d.headGroup.rotation.z = Math.sin(bounceBeat * 0.5) * 0.12;
      d.tail.rotation.y = Math.sin(timeSec * 9.5 + d.phase) * 0.42;
      continue;
    }

    // Reset arm clap angle & seat height smoothly during normal dinner (with extra cheerful bounce once feast served!)
    const feastJoyHop = rig.feastServed ? Math.abs(Math.sin(t * 1.4)) * 0.025 : 0;
    d.bodyPivot.position.y = d.baseBodyY + feastJoyHop;
    d.spoonArm.rotation.z = 0;
    d.freeArm.rotation.z = 0;

    if (d.isBaby) {
      // Baby otter excitedly bobs, munches their fish biscuit & looks around at Mama and the window!
      const munch = Math.abs(Math.sin(t * 2.2));
      d.spoonArm.rotation.x = -0.35 - munch * 0.52;
      d.freeArm.rotation.x = -0.15 - Math.sin(t * 1.8) * 0.22;
      d.headGroup.rotation.x = 0.06 + Math.sin(t * 2.2) * 0.14;
      d.headGroup.rotation.y = Math.sin(t * 0.45) * 0.34;
      d.headGroup.rotation.z = Math.sin(t * 1.2) * 0.1;
      d.bodyPivot.position.y += Math.sin(t * 2.4) * dt * 0.0;
      d.bodyPivot.rotation.z = Math.sin(t * 1.1) * 0.06;
    } else {
      // Scoop from bowl (cycle 0..0.38) -> lift spoon to mouth (0.38..0.68) -> happy chew & chat (0.68..1)
      let armLift = 0;
      let headDip = 0;
      let chatLook = 0;
      if (cycle < 0.38) {
        const u = Math.sin((cycle / 0.38) * Math.PI);
        armLift = 0.24 * u; // dip spoon into bowl
        headDip = 0.2 * u;
      } else if (cycle < 0.7) {
        const u = Math.sin(((cycle - 0.38) / 0.32) * Math.PI);
        armLift = -0.78 * u; // lift spoon cheerfully up to mouth!
        headDip = 0.1 * u;
      } else {
        // Content chewing bob & warm glance toward family across the table
        const u = (cycle - 0.7) / 0.3;
        headDip = Math.sin(u * Math.PI * 4) * 0.07;
        chatLook = Math.sin(u * Math.PI) * 0.28 * (d.phase > 2 ? -1 : 1);
      }

      d.spoonArm.rotation.x = armLift;
      d.freeArm.rotation.x = Math.sin(t * 0.9) * 0.12;
      d.headGroup.rotation.x = headDip;
      d.headGroup.rotation.y = d.baseHeadYaw + chatLook;
      d.headGroup.rotation.z = Math.sin(t * 0.7) * 0.06;
      d.bodyPivot.rotation.x = headDip * 0.28;
    }

    d.tail.rotation.y = Math.sin(timeSec * 3.1 + d.phase) * 0.18;
  }
}
