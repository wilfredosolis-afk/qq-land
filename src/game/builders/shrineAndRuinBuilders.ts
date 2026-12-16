import * as THREE from 'three';
import type { FieldShrineKind } from '../types';
import {
  BANDIT_HIDEOUT_PALISADE_RADIUS,
  CREEK_BRIDGE,
  WATER_LEVEL,
  bridgeDeckProfileY,
} from '../terrain';
import { BANDIT_HIDEOUT_GATE_HALF_ANGLE } from '../banditAI';
import { SeededRNG } from '../rng';
import type { WorldMaterials } from '../../engine/textures';
import { batchStaticMeshesByMaterial } from '../../engine/scenePerfUtils';
import { applyVerticalColorGradient } from './meshHelpers';

export interface BanditJailRig {
  root: THREE.Group;
  gatePivot: THREE.Group;
  lockMesh: THREE.Mesh;
  beaconLight: THREE.Mesh;
  beaconHalo: THREE.Mesh;
  eerieLanterns: THREE.Group[];
  banners: THREE.Object3D[];
  brazierFlames: THREE.Object3D[];
  hangingChains: THREE.Object3D[];
  emberSparks: THREE.Sprite[];
  smokePuffs: THREE.Sprite[];
  mistRing: THREE.Mesh;
  dynamicRoots: THREE.Object3D[];
}

export interface FieldShrineRig {
  root: THREE.Group;
  kind: FieldShrineKind;
  setCharged: (charged: boolean) => void;
  animate: (timeSec: number, ringBoost: number) => void;
}

function createBanditWantedSignTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  // Weathered dark-parchment & splintered plank backing
  const grad = ctx.createLinearGradient(0, 0, 0, 192);
  grad.addColorStop(0, '#c8b08a');
  grad.addColorStop(1, '#9c835e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 192);

  // Subtle wood-grain horizontal plank cracks & charred edges
  ctx.strokeStyle = 'rgba(42, 26, 18, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(256, 62);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 131);
  ctx.stroke();

  ctx.strokeStyle = '#3b1d26';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 176);

  // Iconic painted Bandit raccoon-mask silhouette
  ctx.fillStyle = '#24142b';
  ctx.beginPath();
  ctx.moveTo(58, 76);
  ctx.quadraticCurveTo(86, 48, 128, 66);
  ctx.quadraticCurveTo(170, 48, 198, 76);
  ctx.quadraticCurveTo(178, 114, 128, 92);
  ctx.quadraticCurveTo(78, 114, 58, 76);
  ctx.fill();

  // Sharp glowing amber bandit eyes inside the mask
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.ellipse(98, 78, 11, 6, 0.22, 0, Math.PI * 2);
  ctx.ellipse(158, 78, 11, 6, -0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b0910';
  ctx.beginPath();
  ctx.arc(98, 78, 3, 0, Math.PI * 2);
  ctx.arc(158, 78, 3, 0, Math.PI * 2);
  ctx.fill();

  // Hand-painted crimson warning text
  ctx.fillStyle = '#5b1024';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KEEP OUT!', 128, 144);

  // Corner nail heads
  ctx.fillStyle = '#1e1b22';
  for (const [nx, ny] of [
    [22, 22],
    [234, 22],
    [22, 170],
    [234, 170],
  ]) {
    ctx.beginPath();
    ctx.arc(nx, ny, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftBanditMistTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, 256, 256);
  const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 126);
  grad.addColorStop(0.0, 'rgba(109, 40, 217, 0.0)');
  grad.addColorStop(0.32, 'rgba(109, 40, 217, 0.28)');
  grad.addColorStop(0.58, 'rgba(139, 92, 246, 0.22)');
  grad.addColorStop(0.82, 'rgba(76, 29, 149, 0.08)');
  grad.addColorStop(1.0, 'rgba(76, 29, 149, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Soft wispy mist lobes so slow rotation reads organically
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lx = 128 + Math.cos(a) * 58;
    const ly = 128 + Math.sin(a) * 58;
    const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, 42);
    lg.addColorStop(0, i % 2 === 0 ? 'rgba(167, 139, 250, 0.16)' : 'rgba(52, 211, 153, 0.09)');
    lg.addColorStop(1, 'rgba(76, 29, 149, 0.0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, ly, 42, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTatteredPennantGeometry(width: number, height: number): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, height * 0.5);
  s.lineTo(width, height * 0.34);
  s.lineTo(width * 0.78, height * 0.08);
  s.lineTo(width * 0.96, -height * 0.14);
  s.lineTo(width * 0.72, -height * 0.28);
  s.lineTo(width * 0.86, -height * 0.48);
  s.lineTo(0, -height * 0.5);
  s.closePath();
  return new THREE.ShapeGeometry(s);
}

function createTatteredVerticalBannerGeometry(width: number, height: number): THREE.ShapeGeometry {
  const hw = width * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.lineTo(hw, 0);
  s.lineTo(hw * 0.94, -height * 0.86);
  s.lineTo(hw * 0.42, -height * 0.68);
  s.lineTo(0, -height);
  s.lineTo(-hw * 0.44, -height * 0.72);
  s.lineTo(-hw * 0.92, -height * 0.9);
  s.closePath();
  return new THREE.ShapeGeometry(s);
}

/**
 * Builds the upgraded Bandit Hideout & Dungeon Jail compound tucked deep in the NE frontier:
 * - Stepped dark-stone iron dungeon cage with instanced bars/spikes/chains, pitched roof, & swinging gate
 * - Weathered charred-timber palisade semicircle (`InstancedMesh`) with wide open South gateway arch
 * - Crooked wooden lookout watchtower with X-braces, ladder, tattered tarp, pennant & horizon lantern
 * - Contraband smuggler lean-to tent with banded crates, lathed oak barrels, tied burlap sacks & loot
 * - Crooked painted "KEEP OUT!" bandit-mask signpost, perimeter boulders & gnarled twisted dead trees
 * - 3 smoldering wrought-iron tripod braziers with flickering flames, rising embers, smoke & soft mist
 * Organized inside named `THREE.Group` hierarchies using instancing & 0 extra PointLights for iPad 60fps.
 */
export function buildBanditJailRig(mats: WorldMaterials): BanditJailRig {
  const rng = new SeededRNG(4109);
  const root = new THREE.Group();
  root.name = 'Landmark_BanditHideout';

  const ironMat = mats.darkIron;
  const stoneMat = mats.spookyStone;
  const brassMat = mats.brassMetal;
  const charredTimberMat = new THREE.MeshStandardMaterial({
    color: 0x3a2e2c,
    normalMap: mats.barkNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.92,
    metalness: 0.04,
  });
  const plankWoodMat = new THREE.MeshStandardMaterial({
    color: 0x5c4330,
    normalMap: mats.barkNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.88,
    metalness: 0.04,
  });
  const deadWoodMat = new THREE.MeshStandardMaterial({
    color: 0x262129,
    normalMap: mats.barkNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.95,
    metalness: 0.03,
  });
  const burlapMat = new THREE.MeshStandardMaterial({
    color: 0x9b825d,
    normalMap: mats.fabricNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.92,
    metalness: 0.02,
  });
  const flagMat = new THREE.MeshStandardMaterial({
    color: 0x6b142c,
    normalMap: mats.fabricNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    emissive: 0x2d0715,
    emissiveIntensity: 0.42,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  const eerieGlowMat = new THREE.MeshStandardMaterial({
    color: 0x86efac,
    emissive: 0x22c55e,
    emissiveIntensity: 1.55,
    roughness: 0.24,
  });
  const violetGlowMat = new THREE.MeshStandardMaterial({
    color: 0xd8b4fe,
    emissive: 0x7c3aed,
    emissiveIntensity: 1.7,
    roughness: 0.24,
  });
  const emberCoalMat = new THREE.MeshStandardMaterial({
    color: 0x2d161b,
    emissive: 0xc2410c,
    emissiveIntensity: 1.45,
    roughness: 0.88,
  });
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const darkRockMat = new THREE.MeshStandardMaterial({
    color: 0x3b3842,
    normalMap: mats.stoneNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.92,
    metalness: 0.04,
  });

  const eerieLanterns: THREE.Group[] = [];
  const banners: THREE.Object3D[] = [];
  const brazierFlames: THREE.Object3D[] = [];
  const hangingChains: THREE.Object3D[] = [];
  const emberSparks: THREE.Sprite[] = [];
  const smokePuffs: THREE.Sprite[] = [];
  const dynamicRoots: THREE.Object3D[] = [];

  const dummy = new THREE.Object3D();

  // Reusable hanging iron cage lantern helper
  const createCageLantern = (glowMat: THREE.Material, haloHex: number, cordLen = 0.46): THREE.Group => {
    const pivot = new THREE.Group();
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, cordLen, 5), ironMat);
    cord.position.y = -cordLen * 0.5;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.22, 6), ironMat);
    cap.position.y = -cordLen - 0.06;
    const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.42, 6, 1, true), ironMat);
    cage.position.y = -cordLen - 0.3;
    const baseRim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.08, 6), ironMat);
    baseRim.position.y = -cordLen - 0.52;
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.135, 1), glowMat);
    flame.position.y = -cordLen - 0.3;
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mats.glowHaloMap,
        color: haloHex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    halo.position.y = -cordLen - 0.3;
    halo.scale.setScalar(1.35);
    pivot.add(cord, cap, cage, baseRim, flame, halo);
    eerieLanterns.push(pivot);
    dynamicRoots.push(pivot);
    return pivot;
  };

  // =========================================================================
  // A. Central Upgraded Iron Dungeon Cage (`BanditJail_Cage`)
  // =========================================================================
  const cageGroup = new THREE.Group();
  cageGroup.name = 'BanditJail_Cage';

  // Stepped dark stone plinth + outer foundation apron + 2 front entry steps
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.45, 6.0), stoneMat);
  plinth.position.y = -0.36;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  const plinthApron = new THREE.Mesh(new THREE.BoxGeometry(6.65, 0.34, 6.65), darkRockMat);
  plinthApron.position.y = -0.02;
  plinthApron.receiveShadow = true;
  const stepUpper = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.24, 0.62), stoneMat);
  stepUpper.position.set(0, 0.16, 3.24);
  stepUpper.receiveShadow = true;
  const stepLower = new THREE.Mesh(new THREE.BoxGeometry(4.25, 0.18, 0.58), darkRockMat);
  stepLower.position.set(0, 0.04, 3.74);
  stepLower.receiveShadow = true;
  cageGroup.add(plinth, plinthApron, stepUpper, stepLower);

  // Subtle decorative iron floor grate inside the cage
  const floorGrate = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.04, 3.6), ironMat);
  floorGrate.position.y = 0.37;
  cageGroup.add(floorGrate);

  const half = 2.38;
  const h = 3.28;
  [
    [-half, -half],
    [half, -half],
    [-half, half],
    [half, half],
  ].forEach(([px, pz], idx) => {
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.31, h + 0.24, 8),
      stoneMat,
    );
    pillar.position.set(px, h / 2 + 0.24, pz);
    pillar.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.032;
    pillar.castShadow = true;

    const plinthBlock = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.42, 0.72), darkRockMat);
    plinthBlock.position.set(px, 0.48, pz);

    const collarLow = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 8), ironMat);
    collarLow.position.set(px, 1.35, pz);
    const collarHigh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 8), ironMat);
    collarHigh.position.set(px, h - 0.15, pz);

    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.72, 6), ironMat);
    spike.position.set(px, h + 0.68, pz);
    cageGroup.add(pillar, plinthBlock, collarLow, collarHigh, spike);

    // Hanging swinging forged-iron shackle chains from each outer eave corner
    const chainPivot = new THREE.Group();
    chainPivot.position.set(px * 1.09, h + 0.12, pz * 1.09);
    const linkGeo = new THREE.TorusGeometry(0.068, 0.018, 5, 8);
    for (let k = 0; k < 5; k++) {
      const link = new THREE.Mesh(linkGeo, ironMat);
      link.position.y = -0.1 - k * 0.115;
      link.rotation.y = (k % 2) * (Math.PI / 2);
      chainPivot.add(link);
    }
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 6, 10), ironMat);
    cuff.position.y = -0.7;
    cuff.rotation.x = Math.PI * 0.5;
    chainPivot.add(cuff);
    cageGroup.add(chainPivot);
    hangingChains.push(chainPivot);
    dynamicRoots.push(chainPivot);
  });

  // Heavy riveted top perimeter iron beams + mid rail
  const topBeamN = new THREE.Mesh(new THREE.BoxGeometry(5.38, 0.3, 0.36), ironMat);
  topBeamN.position.set(0, h + 0.26, -half);
  const topBeamS = topBeamN.clone();
  topBeamS.position.z = half;
  const topBeamW = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.3, 5.38), ironMat);
  topBeamW.position.set(-half, h + 0.26, 0);
  const topBeamE = topBeamW.clone();
  topBeamE.position.x = half;
  const midRailN = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.12, 0.14), ironMat);
  midRailN.position.set(0, h * 0.52, -half);
  const midRailW = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 4.85), ironMat);
  midRailW.position.set(-half, h * 0.52, 0);
  const midRailE = midRailW.clone();
  midRailE.position.x = half;
  cageGroup.add(topBeamN, topBeamS, topBeamW, topBeamE, midRailN, midRailW, midRailE);

  // Projecting timber eaves rim + tiered pitched dark-slate roof + spiked iron finial spire
  const eaveTimber = new THREE.Mesh(new THREE.BoxGeometry(6.15, 0.24, 6.15), charredTimberMat);
  eaveTimber.position.y = h + 0.44;
  eaveTimber.castShadow = true;
  const roofLower = new THREE.Mesh(new THREE.ConeGeometry(4.55, 2.35, 4), stoneMat);
  roofLower.rotation.y = Math.PI / 4;
  roofLower.position.y = h + 1.62;
  roofLower.castShadow = true;
  const roofCollar = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.22, 2.35), ironMat);
  roofCollar.position.y = h + 2.48;
  const roofSpire = new THREE.Mesh(new THREE.ConeGeometry(1.52, 2.05, 4), ironMat);
  roofSpire.rotation.y = Math.PI / 4;
  roofSpire.position.y = h + 3.45;
  roofSpire.castShadow = true;
  cageGroup.add(eaveTimber, roofLower, roofCollar, roofSpire);

  // Instanced wrought-iron cage bars (21 bars -> 1 draw call!)
  const barGeo = new THREE.CylinderGeometry(0.048, 0.052, h - 0.04, 7);
  const barInst = new THREE.InstancedMesh(barGeo, ironMat, 21);
  barInst.name = 'BanditJail_IronBars_Inst';
  barInst.castShadow = true;
  let bi = 0;
  for (let i = -3; i <= 3; i++) {
    const off = i * 0.6;
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.position.set(off, h / 2 + 0.24, -half);
    dummy.updateMatrix();
    barInst.setMatrixAt(bi++, dummy.matrix);
    dummy.position.set(-half, h / 2 + 0.24, off);
    dummy.updateMatrix();
    barInst.setMatrixAt(bi++, dummy.matrix);
    dummy.position.set(half, h / 2 + 0.24, off);
    dummy.updateMatrix();
    barInst.setMatrixAt(bi++, dummy.matrix);
  }
  barInst.computeBoundingSphere();
  cageGroup.add(barInst);

  // Instanced perimeter iron spikes along eaves (28 spikes -> 1 draw call!)
  const spikeGeo = new THREE.ConeGeometry(0.06, 0.4, 5);
  const spikeInst = new THREE.InstancedMesh(spikeGeo, ironMat, 28);
  spikeInst.name = 'BanditJail_EaveSpikes_Inst';
  let si = 0;
  for (let i = -3; i <= 3; i++) {
    const off = i * 0.68;
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0.22, 0, 0);
    dummy.position.set(off, h + 0.64, half + 0.26);
    dummy.updateMatrix();
    spikeInst.setMatrixAt(si++, dummy.matrix);
    dummy.rotation.set(-0.22, 0, 0);
    dummy.position.set(off, h + 0.64, -half - 0.26);
    dummy.updateMatrix();
    spikeInst.setMatrixAt(si++, dummy.matrix);
    dummy.rotation.set(0, 0, -0.22);
    dummy.position.set(half + 0.26, h + 0.64, off);
    dummy.updateMatrix();
    spikeInst.setMatrixAt(si++, dummy.matrix);
    dummy.rotation.set(0, 0, 0.22);
    dummy.position.set(-half - 0.26, h + 0.64, off);
    dummy.updateMatrix();
    spikeInst.setMatrixAt(si++, dummy.matrix);
  }
  spikeInst.computeBoundingSphere();
  cageGroup.add(spikeInst);

  // Instanced tightly interlocked draped catenary front chain across the cell lintel (27 links -> 1 draw call!)
  const catLinkGeo = new THREE.TorusGeometry(0.115, 0.03, 6, 10);
  const catCount = 27;
  const catInst = new THREE.InstancedMesh(catLinkGeo, ironMat, catCount);
  catInst.name = 'BanditJail_FrontChain_Inst';
  for (let c = 0; c < catCount; c++) {
    const t = (c / (catCount - 1)) * 2 - 1;
    dummy.position.set(t * 2.22, h + 0.06 - Math.cos(t * Math.PI * 0.5) * 0.36, half + 0.22);
    dummy.rotation.set(0, (c % 2) * (Math.PI / 2), t * 0.24);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    catInst.setMatrixAt(c, dummy.matrix);
  }
  catInst.computeBoundingSphere();
  cageGroup.add(catInst);

  // Hinged heavy iron front gate with diagonal brace & oversized brass padlock
  const gatePivot = new THREE.Group();
  gatePivot.name = 'BanditJail_GatePivot';
  gatePivot.position.set(-half + 0.28, 0.38, half);
  const gateWidth = half * 2 - 0.56;
  const gateTop = new THREE.Mesh(new THREE.BoxGeometry(gateWidth, 0.15, 0.13), ironMat);
  gateTop.position.set(gateWidth / 2, h - 0.34, 0);
  const gateMid = new THREE.Mesh(new THREE.BoxGeometry(gateWidth, 0.12, 0.11), ironMat);
  gateMid.position.set(gateWidth / 2, h * 0.46, 0);
  const gateBot = new THREE.Mesh(new THREE.BoxGeometry(gateWidth, 0.15, 0.13), ironMat);
  gateBot.position.set(gateWidth / 2, 0.16, 0);
  const diagLen = Math.hypot(gateWidth * 0.88, h - 0.72);
  const gateDiag = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.085, 0.08), ironMat);
  gateDiag.position.set(gateWidth / 2, h * 0.46, 0);
  gateDiag.rotation.z = Math.atan2(h - 0.72, gateWidth * 0.88);
  gatePivot.add(gateTop, gateMid, gateBot, gateDiag);

  for (let b = 0; b < 7; b++) {
    const bx = 0.24 + b * ((gateWidth - 0.48) / 6);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, h - 0.44, 7), ironMat);
    bar.position.set(bx, (h - 0.44) / 2 + 0.12, 0);
    gatePivot.add(bar);
  }

  const lockMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.22), brassMat);
  lockMesh.position.set(gateWidth - 0.3, 1.5, 0.14);
  const lockKeyhole = new THREE.Mesh(new THREE.CircleGeometry(0.065, 8), violetGlowMat);
  lockKeyhole.position.set(0, -0.02, 0.118);
  const lockShackle = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.036, 6, 12, Math.PI),
    ironMat,
  );
  lockShackle.position.set(0, 0.22, 0);
  lockMesh.add(lockKeyhole, lockShackle);
  gatePivot.add(lockMesh);
  cageGroup.add(gatePivot);
  dynamicRoots.push(gatePivot, lockMesh);

  // Rooftop flagpole, tattered rooftop pennant, pulsing violet beacon & rotating iron rune halo
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.068, 2.35, 7), ironMat);
  pole.position.set(0, h + 4.95, 0);
  const roofBanner = new THREE.Mesh(createTatteredPennantGeometry(2.05, 0.92), flagMat);
  roofBanner.position.set(0.04, h + 5.65, 0);
  banners.push(roofBanner);
  dynamicRoots.push(roofBanner);

  const beaconLight = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 1), violetGlowMat);
  beaconLight.position.set(0, h + 6.22, 0);
  const beaconHalo = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.042, 6, 16), ironMat);
  beaconHalo.position.set(0, h + 6.22, 0);
  const beaconGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: mats.glowHaloMap,
      color: 0xa855f7,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  beaconGlow.scale.setScalar(2.6);
  beaconLight.add(beaconGlow);
  cageGroup.add(pole, roofBanner, beaconLight, beaconHalo);
  dynamicRoots.push(beaconLight, beaconHalo);
  root.add(cageGroup);

  // =========================================================================
  // B. Weathered Timber Palisade Semicircle & Perimeter Rubble (`BanditHideout_Palisade`)
  // =========================================================================
  const palisadeGroup = new THREE.Group();
  palisadeGroup.name = 'BanditHideout_Palisade';

  // Single lathed sharpened log stake (1 draw call for all ~52 stakes!)
  const stakeProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.21, 0.8),
    new THREE.Vector2(0.18, 0.84),
    new THREE.Vector2(0.0, 1.0),
  ];
  const stakeGeo = new THREE.LatheGeometry(stakeProfile, 7);
  stakeGeo.computeVertexNormals();

  const stakeTransforms: Array<{ x: number; z: number; h: number; r: number; rx: number; rz: number; ry: number }> = [];
  const gateCenter = Math.PI / 2;
  const startA = gateCenter + BANDIT_HIDEOUT_GATE_HALF_ANGLE;
  const endA = gateCenter + Math.PI * 2 - BANDIT_HIDEOUT_GATE_HALF_ANGLE;
  const arcStakes = 42;
  for (let i = 0; i < arcStakes; i++) {
    const t = i / (arcStakes - 1);
    const a = startA + t * (endA - startA);
    const rad = BANDIT_HIDEOUT_PALISADE_RADIUS + rng.range(-0.14, 0.14);
    stakeTransforms.push({
      x: Math.cos(a) * rad,
      z: Math.sin(a) * rad,
      h: rng.range(2.65, 3.85),
      r: rng.range(0.88, 1.18),
      rx: rng.range(-0.075, 0.075),
      rz: rng.range(-0.075, 0.075),
      ry: rng.range(0, Math.PI * 2),
    });
  }
  // Angled wing-wall stakes tying the spiked gateway archposts (±3.9, 6.6) to the palisade lips
  for (const side of [-1, 1] as const) {
    const lipA = side < 0 ? startA : endA;
    const lx = Math.cos(lipA) * BANDIT_HIDEOUT_PALISADE_RADIUS;
    const lz = Math.sin(lipA) * BANDIT_HIDEOUT_PALISADE_RADIUS;
    const gx = side * 3.9;
    const gz = 6.6;
    for (let k = 1; k <= 5; k++) {
      const u = k / 6;
      stakeTransforms.push({
        x: lx + (gx - lx) * u,
        z: lz + (gz - lz) * u,
        h: rng.range(2.6, 3.35),
        r: rng.range(0.88, 1.12),
        rx: rng.range(-0.06, 0.06),
        rz: rng.range(-0.06, 0.06),
        ry: rng.range(0, Math.PI * 2),
      });
    }
  }

  const stakeInst = new THREE.InstancedMesh(stakeGeo, charredTimberMat, stakeTransforms.length);
  stakeInst.name = 'BanditHideout_PalisadeStakes_Inst';
  stakeInst.castShadow = true;
  stakeInst.receiveShadow = true;
  stakeTransforms.forEach((st, idx) => {
    dummy.position.set(st.x, -0.35, st.z);
    dummy.rotation.set(st.rx, st.ry, st.rz);
    dummy.scale.set(st.r, st.h + 0.35, st.r);
    dummy.updateMatrix();
    stakeInst.setMatrixAt(idx, dummy.matrix);
  });
  stakeInst.computeBoundingSphere();
  palisadeGroup.add(stakeInst);

  // Horizontal lashed cross-rail beams binding the palisade (InstancedMesh)
  const railGeo = new THREE.CylinderGeometry(0.085, 0.095, 1.0, 6);
  railGeo.rotateZ(Math.PI / 2);
  const railSegs = 14;
  const railInst = new THREE.InstancedMesh(railGeo, plankWoodMat, railSegs * 2);
  railInst.name = 'BanditHideout_PalisadeRails_Inst';
  let ri = 0;
  for (let i = 0; i < railSegs; i++) {
    const a0 = startA + (i / railSegs) * (endA - startA);
    const a1 = startA + ((i + 1) / railSegs) * (endA - startA);
    const x0 = Math.cos(a0) * (BANDIT_HIDEOUT_PALISADE_RADIUS - 0.18);
    const z0 = Math.sin(a0) * (BANDIT_HIDEOUT_PALISADE_RADIUS - 0.18);
    const x1 = Math.cos(a1) * (BANDIT_HIDEOUT_PALISADE_RADIUS - 0.18);
    const z1 = Math.sin(a1) * (BANDIT_HIDEOUT_PALISADE_RADIUS - 0.18);
    const len = Math.hypot(x1 - x0, z1 - z0) + 0.25;
    const yaw = -Math.atan2(z1 - z0, x1 - x0);
    for (const ry of [1.05, 2.05]) {
      dummy.position.set((x0 + x1) * 0.5, ry + rng.range(-0.06, 0.06), (z0 + z1) * 0.5);
      dummy.rotation.set(0, yaw, rng.range(-0.04, 0.04));
      dummy.scale.set(len, 1, 1);
      dummy.updateMatrix();
      railInst.setMatrixAt(ri++, dummy.matrix);
    }
  }
  railInst.computeBoundingSphere();
  palisadeGroup.add(railInst);

  // Perimeter rubble & dark boulders anchoring the palisade foot into the dirt (1 draw call!)
  const rockGeo = new THREE.DodecahedronGeometry(0.55, 0);
  const rockCount = 28;
  const rockInst = new THREE.InstancedMesh(rockGeo, darkRockMat, rockCount);
  rockInst.name = 'BanditHideout_PerimeterRocks_Inst';
  rockInst.receiveShadow = true;
  for (let i = 0; i < rockCount; i++) {
    const t = i / (rockCount - 1);
    const a = startA - 0.15 + t * (endA - startA + 0.3);
    const rad = BANDIT_HIDEOUT_PALISADE_RADIUS + rng.range(-0.65, 1.05);
    const sx = rng.range(0.65, 1.55);
    const sy = rng.range(0.42, 0.95);
    const sz = rng.range(0.65, 1.45);
    dummy.position.set(Math.cos(a) * rad, sy * 0.22 - 0.08, Math.sin(a) * rad);
    dummy.rotation.set(rng.range(0, 0.6), rng.range(0, Math.PI * 2), rng.range(0, 0.6));
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  }
  rockInst.computeBoundingSphere();
  palisadeGroup.add(rockInst);
  root.add(palisadeGroup);

  // =========================================================================
  // C. Spiked Outlaw Entrance Gateway Arch & Approach Stakes (`BanditHideout_GateArch`)
  // =========================================================================
  const archGroup = new THREE.Group();
  archGroup.name = 'BanditHideout_GateArch';

  for (const side of [-1, 1] as const) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 5.2, 8), charredTimberMat);
    post.position.set(side * 3.9, 2.25, 6.6);
    post.rotation.z = side * -0.055;
    post.castShadow = true;
    const capSpike = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.9, 7), charredTimberMat);
    capSpike.position.set(side * 4.04, 5.25, 6.6);
    capSpike.rotation.z = side * -0.055;
    const ironBand = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 8), ironMat);
    ironBand.position.set(side * 3.95, 3.85, 6.6);
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.85, 6), plankWoodMat);
    brace.position.set(side * 3.25, 3.55, 6.6);
    brace.rotation.z = side * 0.78;
    const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.42, 7), darkRockMat);
    footing.position.set(side * 3.88, 0.12, 6.6);

    // Outward iron bracket + swaying glowing cage lantern flanking the front gateway!
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.15, 6), ironMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(side * 3.9, 3.92, 7.12);
    const gateLantern = createCageLantern(
      side < 0 ? eerieGlowMat : violetGlowMat,
      side < 0 ? 0x22c55e : 0x8b5cf6,
      0.48,
    );
    gateLantern.position.set(side * 3.9, 3.9, 7.56);
    archGroup.add(post, capSpike, ironBand, brace, footing, arm, gateLantern);

    // Low outer warning lantern stakes flanking the southern approach dirt trail
    const warnPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.15, 6), charredTimberMat);
    warnPost.position.set(side * 4.45, 0.88, 10.6);
    warnPost.rotation.z = side * 0.08;
    const warnOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 1), violetGlowMat);
    warnOrb.position.set(side * 4.35, 2.02, 10.6);
    const warnHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mats.glowHaloMap,
        color: 0x9333ea,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    warnHalo.position.set(side * 4.35, 2.02, 10.6);
    warnHalo.scale.setScalar(1.2);
    archGroup.add(warnPost, warnOrb, warnHalo);
  }

  const lintel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 9.1, 8), charredTimberMat);
  lintel.rotation.z = Math.PI / 2 + 0.018;
  lintel.position.set(0, 4.32, 6.6);
  lintel.castShadow = true;
  archGroup.add(lintel);

  for (let i = -3; i <= 3; i++) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.56 + (Math.abs(i) === 0 ? 0.25 : 0), 5), ironMat);
    sp.position.set(i * 0.96, 4.72 + (Math.abs(i) === 0 ? 0.1 : 0), 6.6);
    archGroup.add(sp);
  }

  // Draped crimson-plum vertical Bandit banner suspended from the center archway lintel
  const archBanner = new THREE.Mesh(createTatteredVerticalBannerGeometry(1.18, 1.35), flagMat);
  archBanner.position.set(0, 4.18, 6.84);
  const archCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), brassMat);
  archCrest.scale.set(1.25, 0.72, 0.35);
  archCrest.position.set(0, -0.42, 0.04);
  archBanner.add(archCrest);
  archGroup.add(archBanner);
  banners.push(archBanner);
  dynamicRoots.push(archBanner);
  root.add(archGroup);

  // =========================================================================
  // D. Crooked Wooden Lookout Watchtower (`BanditHideout_Watchtower`)
  // =========================================================================
  const towerGroup = new THREE.Group();
  towerGroup.name = 'BanditHideout_Watchtower';
  towerGroup.position.set(-5.3, 0, -4.0);
  towerGroup.rotation.y = 0.42; // Angle warmly toward the approaching South/SW valley!

  const tH = 5.2;
  const tHalf = 1.05;
  [
    [-tHalf, -tHalf],
    [tHalf, -tHalf],
    [-tHalf, tHalf],
    [tHalf, tHalf],
  ].forEach(([lx, lz]) => {
    const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, tH + 0.45, 7), charredTimberMat);
    stilt.position.set(lx * 1.12, tH * 0.5, lz * 1.12);
    stilt.rotation.z = Math.sign(lx) * 0.055;
    stilt.rotation.x = -Math.sign(lz) * 0.055;
    stilt.castShadow = true;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.3, 6), darkRockMat);
    pad.position.set(lx * 1.24, 0.08, lz * 1.24);
    const upperPost = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.55, 6), charredTimberMat);
    upperPost.position.set(lx, tH + 1.25, lz);
    towerGroup.add(stilt, pad, upperPost);
  });

  // Diagonal X-bracing beams on all 4 lower faces
  for (let sideIdx = 0; sideIdx < 4; sideIdx++) {
    const a = (sideIdx / 4) * Math.PI * 2;
    const bx = Math.sin(a) * (tHalf * 1.12);
    const bz = Math.cos(a) * (tHalf * 1.12);
    for (const dir of [-1, 1] as const) {
      const xb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 4.9, 0.09), plankWoodMat);
      xb.position.set(bx, tH * 0.48, bz);
      xb.rotation.y = a;
      xb.rotation.z = dir * 0.42;
      towerGroup.add(xb);
    }
  }

  // Planked lookout deck & crooked perimeter railings (gap on +Z face for ladder)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.22, 2.65), plankWoodMat);
  deck.position.y = tH;
  deck.castShadow = true;
  deck.receiveShadow = true;
  towerGroup.add(deck);

  const railN = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.14, 0.12), plankWoodMat);
  railN.position.set(0, tH + 0.92, -tHalf - 0.12);
  const railW = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 2.45), plankWoodMat);
  railW.position.set(-tHalf - 0.12, tH + 0.92, 0);
  const railE = railW.clone();
  railE.position.x = tHalf + 0.12;
  const railSL = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 0.12), plankWoodMat);
  railSL.position.set(-0.78, tH + 0.92, tHalf + 0.12);
  const railSR = railSL.clone();
  railSR.position.x = 0.78;
  towerGroup.add(railN, railW, railE, railSL, railSR);

  // Slanted tattered crimson-plum canopy tarp roof
  const tarp = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.09, 3.05), flagMat);
  tarp.position.set(0, tH + 2.52, 0);
  tarp.rotation.x = 0.16;
  tarp.rotation.z = -0.05;
  tarp.castShadow = true;
  towerGroup.add(tarp);

  // Leaning wooden rung ladder on +Z side facing courtyard
  const ladderGrp = new THREE.Group();
  ladderGrp.position.set(0, 0, tHalf + 0.82);
  ladderGrp.rotation.x = -0.17;
  const ladLen = tH + 0.45;
  for (const sx of [-0.28, 0.28] as const) {
    const lRail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, ladLen, 6), plankWoodMat);
    lRail.position.set(sx, ladLen * 0.5, 0);
    ladderGrp.add(lRail);
  }
  for (let r = 0; r < 10; r++) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.62, 5), charredTimberMat);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(0, 0.45 + r * 0.5, 0);
    ladderGrp.add(rung);
  }
  towerGroup.add(ladderGrp);

  // Tall rooftop lookout flagpole + fluttering swallowtail Bandit pennant + hanging lookout lantern
  const towerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.055, 2.55, 6), ironMat);
  towerPole.position.set(-0.85, tH + 3.7, -0.75);
  const towerPennant = new THREE.Mesh(createTatteredPennantGeometry(2.15, 0.88), flagMat);
  towerPennant.position.set(-0.82, tH + 4.48, -0.75);
  banners.push(towerPennant);
  dynamicRoots.push(towerPennant);

  const towerArm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, 1.05, 5), ironMat);
  towerArm.rotation.x = Math.PI / 2;
  towerArm.position.set(1.02, tH + 2.05, 1.48);
  const towerLantern = createCageLantern(eerieGlowMat, 0x22c55e, 0.42);
  towerLantern.position.set(1.02, tH + 2.02, 1.9);
  towerGroup.add(towerPole, towerPennant, towerArm, towerLantern);
  root.add(towerGroup);

  // =========================================================================
  // E. Contraband Smuggler Lean-To Tent, Loot Pile & "KEEP OUT!" Signpost (`BanditHideout_Stash`)
  // =========================================================================
  const stashGroup = new THREE.Group();
  stashGroup.name = 'BanditHideout_Stash';

  const tentGrp = new THREE.Group();
  tentGrp.position.set(5.1, 0, -2.3);
  tentGrp.rotation.y = -0.78; // Open front faces SW toward the courtyard!
  for (const [px, pz, ph] of [
    [-1.45, 0.95, 2.65],
    [1.45, 0.95, 2.55],
    [-1.45, -0.95, 1.65],
    [1.45, -0.95, 1.6],
  ]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, ph + 0.3, 6), charredTimberMat);
    p.position.set(px, ph * 0.5 - 0.1, pz);
    tentGrp.add(p);
  }
  const tentRoof = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.08, 2.45), flagMat);
  tentRoof.position.set(0, 2.15, 0);
  tentRoof.rotation.x = -0.46;
  tentRoof.castShadow = true;
  tentGrp.add(tentRoof);

  // Iron-banded wooden loot crates
  const makeCrate = (size: number): THREE.Group => {
    const cg = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), plankWoodMat);
    box.castShadow = true;
    box.receiveShadow = true;
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(size + 0.04, size * 0.14, size + 0.04),
      ironMat,
    );
    const bandTop = band.clone();
    bandTop.position.y = size * 0.34;
    const bandBot = band.clone();
    bandBot.position.y = -size * 0.34;
    const diag = new THREE.Mesh(
      new THREE.BoxGeometry(size * 1.18, size * 0.12, size + 0.05),
      charredTimberMat,
    );
    diag.rotation.z = 0.78;
    cg.add(box, bandTop, bandBot, diag);
    return cg;
  };
  const c1 = makeCrate(0.86);
  c1.position.set(-0.62, 0.43, -0.15);
  c1.rotation.y = 0.18;
  const c2 = makeCrate(0.74);
  c2.position.set(-0.55, 1.22, -0.2);
  c2.rotation.y = -0.32;
  const c3 = makeCrate(0.78);
  c3.position.set(0.32, 0.39, -0.28);
  c3.rotation.y = 0.52;
  tentGrp.add(c1, c2, c3);

  // Bulging lathed oak barrel helper
  const barrelProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.28, 0),
    new THREE.Vector2(0.35, 0.25),
    new THREE.Vector2(0.36, 0.52),
    new THREE.Vector2(0.28, 0.8),
    new THREE.Vector2(0, 0.8),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelProfile, 10);
  const makeBarrel = (): THREE.Group => {
    const bg = new THREE.Group();
    const body = new THREE.Mesh(barrelGeo, plankWoodMat);
    body.castShadow = true;
    bg.add(body);
    for (const [hy, hr] of [
      [0.14, 0.33],
      [0.4, 0.365],
      [0.66, 0.33],
    ]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(hr, 0.018, 5, 12), ironMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = hy;
      bg.add(hoop);
    }
    return bg;
  };
  const b1 = makeBarrel();
  b1.position.set(1.02, 0, 0.15);
  const b2 = makeBarrel();
  b2.position.set(0.55, 0, 0.62);
  b2.rotation.z = 0.14;
  tentGrp.add(b1, b2);

  // Rope-tied bulging burlap loot sacks + spilled brass coins & glowing prism shards
  const sackProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.28, 0.02),
    new THREE.Vector2(0.34, 0.24),
    new THREE.Vector2(0.22, 0.48),
    new THREE.Vector2(0.09, 0.56),
    new THREE.Vector2(0.18, 0.68),
    new THREE.Vector2(0.06, 0.68),
  ];
  const sackGeo = new THREE.LatheGeometry(sackProfile, 10);
  const makeSack = (s = 1): THREE.Group => {
    const sg = new THREE.Group();
    const body = new THREE.Mesh(sackGeo, burlapMat);
    body.castShadow = true;
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 5, 8), charredTimberMat);
    tie.rotation.x = Math.PI / 2;
    tie.position.y = 0.55;
    sg.add(body, tie);
    sg.scale.setScalar(s);
    return sg;
  };
  const s1 = makeSack(1.05);
  s1.position.set(-0.08, 0, 0.55);
  s1.rotation.z = 0.12;
  const s2 = makeSack(0.88);
  s2.position.set(-0.62, 0, 0.72);
  s2.rotation.x = -0.14;
  const s3 = makeSack(0.78);
  s3.position.set(0.32, 0.78, -0.26);
  tentGrp.add(s1, s2, s3);

  // Spilled gold coin mound & stolen glowing prism shards
  const coinPile = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.18, 8), brassMat);
  coinPile.position.set(0.08, 0.08, 0.95);
  tentGrp.add(coinPile);
  for (let i = 0; i < 3; i++) {
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.095, 0),
      i === 1 ? eerieGlowMat : violetGlowMat,
    );
    gem.scale.set(0.72, 1.45, 0.72);
    gem.position.set(-0.18 + i * 0.24, 0.14, 1.02 + (i % 2) * 0.12);
    gem.rotation.set(0.25, i * 0.9, -0.2);
    tentGrp.add(gem);
  }

  // Chopping stump with planted iron prybar/crowbar
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.52, 8), charredTimberMat);
  stump.position.set(-1.35, 0.24, 0.55);
  const prybar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.72, 5), ironMat);
  prybar.position.set(-1.35, 0.68, 0.55);
  prybar.rotation.z = 0.34;
  tentGrp.add(stump, prybar);
  stashGroup.add(tentGrp);

  // Crooked painted "KEEP OUT!" bandit-mask signpost on the front-left courtyard edge
  const signGrp = new THREE.Group();
  signGrp.position.set(-4.55, 0, 3.85);
  signGrp.rotation.y = 0.46;
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 2.25, 6), charredTimberMat);
  signPost.position.y = 0.98;
  signPost.rotation.z = -0.07;
  const signTex = createBanditWantedSignTexture();
  const signBoardMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: signTex,
    roughness: 0.85,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.02, 0.09), [
    plankWoodMat,
    plankWoodMat,
    plankWoodMat,
    plankWoodMat,
    signBoardMat,
    plankWoodMat,
  ]);
  signBoard.position.set(0.06, 1.65, 0.08);
  signBoard.rotation.z = 0.09;
  signBoard.castShadow = true;
  signGrp.add(signPost, signBoard);

  const spareBarrel = makeBarrel();
  spareBarrel.position.set(-0.62, 0, -0.25);
  spareBarrel.scale.setScalar(0.86);
  const spareSack = makeSack(0.75);
  spareSack.position.set(0.56, 0, -0.12);
  signGrp.add(spareBarrel, spareSack);
  stashGroup.add(signGrp);
  root.add(stashGroup);

  // =========================================================================
  // F. Smoldering Wrought-Iron Tripod Braziers, Embers, Smoke & Soft Mist (`BanditHideout_Braziers`)
  // =========================================================================
  const brazierGroup = new THREE.Group();
  brazierGroup.name = 'BanditHideout_Braziers';
  const brazierCoords: Array<[number, number]> = [
    [-3.5, 2.7],
    [3.5, 2.7],
    [-3.1, -1.2],
  ];
  const bowlProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.18, 0.02),
    new THREE.Vector2(0.42, 0.16),
    new THREE.Vector2(0.5, 0.34),
    new THREE.Vector2(0.42, 0.34),
    new THREE.Vector2(0.32, 0.14),
    new THREE.Vector2(0, 0.08),
  ];
  const bowlGeo = new THREE.LatheGeometry(bowlProfile, 10);

  brazierCoords.forEach(([bx, bz]) => {
    const bg = new THREE.Group();
    bg.position.set(bx, 0, bz);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 1.05, 5), ironMat);
      leg.position.set(Math.cos(a) * 0.24, 0.48, Math.sin(a) * 0.24);
      leg.rotation.z = Math.cos(a) * 0.22;
      leg.rotation.x = -Math.sin(a) * 0.22;
      bg.add(leg);
    }
    const bowl = new THREE.Mesh(bowlGeo, ironMat);
    bowl.position.y = 0.88;
    bowl.castShadow = true;
    const coals = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), emberCoalMat);
    coals.scale.set(1, 0.42, 1);
    coals.position.y = 1.08;

    const flamePivot = new THREE.Group();
    flamePivot.position.set(0, 1.15, 0);
    const outerF = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.68, 7), flameOuterMat);
    outerF.position.y = 0.28;
    const innerF = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.44, 6), flameInnerMat);
    innerF.position.y = 0.19;
    const glowSp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mats.glowHaloMap,
        color: 0xc084fc,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    glowSp.position.y = 0.34;
    glowSp.scale.setScalar(1.9);
    flamePivot.add(outerF, innerF, glowSp);

    bg.add(bowl, coals, flamePivot);
    brazierGroup.add(bg);
    brazierFlames.push(flamePivot);
    dynamicRoots.push(flamePivot);
  });

  // Pooled rising ember sparks & drifting ash/violet smoke puffs above the braziers
  const emberCount = mats.lightweightPbr ? 6 : 9;
  for (let i = 0; i < emberCount; i++) {
    const [bx, bz] = brazierCoords[i % brazierCoords.length];
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mats.particleSprite,
        color: i % 2 === 0 ? 0xfb923c : 0xc084fc,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    sp.userData.originX = bx;
    sp.userData.originZ = bz;
    sp.userData.baseY = 1.38;
    brazierGroup.add(sp);
    emberSparks.push(sp);
    dynamicRoots.push(sp);
  }
  const smokeCount = mats.lightweightPbr ? 3 : 6;
  for (let i = 0; i < smokeCount; i++) {
    const [bx, bz] = brazierCoords[i % brazierCoords.length];
    const sm = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mats.softSmokeMap,
        color: 0x2e233b,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    sm.userData.originX = bx;
    sm.userData.originZ = bz;
    sm.userData.baseY = 1.65;
    brazierGroup.add(sm);
    smokePuffs.push(sm);
    dynamicRoots.push(sm);
  }

  // Soft radial procedural ground-mist fog disc encircling the central dungeon cage
  const mistTex = createSoftBanditMistTexture();
  const mistRing = new THREE.Mesh(
    new THREE.PlaneGeometry(14.8, 14.8),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: mistTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  mistRing.rotation.x = -Math.PI / 2;
  mistRing.position.y = 0.08;
  brazierGroup.add(mistRing);
  dynamicRoots.push(mistRing);
  root.add(brazierGroup);

  // =========================================================================
  // G. Gnarled Twisted Dead Trees Framing the Outpost Skyline (`BanditHideout_DeadTrees`)
  // =========================================================================
  const treeGroup = new THREE.Group();
  treeGroup.name = 'BanditHideout_DeadTrees';
  [
    { x: -9.5, z: -5.0, side: -1 },
    { x: 9.2, z: -5.6, side: 1 },
  ].forEach(({ x: tx, z: tz, side }) => {
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx, -0.45, tz),
      new THREE.Vector3(tx + side * 0.38, 1.75, tz + 0.32),
      new THREE.Vector3(tx - side * 0.22, 3.8, tz - 0.18),
      new THREE.Vector3(tx + side * 0.62, 5.65, tz + 0.28),
    ]);
    const deadTrunk = new THREE.Mesh(
      new THREE.TubeGeometry(trunkCurve, 12, 0.28, 7, false),
      deadWoodMat,
    );
    deadTrunk.castShadow = true;
    treeGroup.add(deadTrunk);

    for (let b = 0; b < 4; b++) {
      const startPt = trunkCurve.getPoint(0.4 + b * 0.16);
      const bAngle = side * (0.35 + b * 0.85);
      const bCurve = new THREE.CatmullRomCurve3([
        startPt,
        startPt
          .clone()
          .add(new THREE.Vector3(Math.cos(bAngle) * 1.15, 0.88, Math.sin(bAngle) * 1.15)),
        startPt
          .clone()
          .add(new THREE.Vector3(Math.cos(bAngle) * 2.05, 1.65, Math.sin(bAngle) * 1.6)),
      ]);
      const branch = new THREE.Mesh(
        new THREE.TubeGeometry(bCurve, 8, 0.095 - b * 0.015, 6, false),
        deadWoodMat,
      );
      treeGroup.add(branch);
    }
  });
  root.add(treeGroup);

  return {
    root,
    gatePivot,
    lockMesh,
    beaconLight,
    beaconHalo,
    eerieLanterns,
    banners,
    brazierFlames,
    hangingChains,
    emberSparks,
    smokePuffs,
    mistRing,
    dynamicRoots,
  };
}

/**
 * Zero-allocation per-frame animation for the Bandit Hideout & Dungeon Jail compound:
 * swings the heavy gate, pulses the violet soul beacon & rune halo, sways lanterns & tattered
 * banners, flickers tripod brazier flames, rattles hanging chains faster when QQs are jailed,
 * and drives pooled rising ember sparks, smoke puffs & drifting ground mist.
 */
export function animateBanditHideoutRig(
  rig: BanditJailRig,
  timeSec: number,
  dt: number,
  hasPrisoners: boolean,
  thiefCarrying: boolean,
  gateOpen: boolean,
): void {
  const targetGateYaw = gateOpen ? -Math.PI * 0.65 : 0;
  rig.gatePivot.rotation.y = THREE.MathUtils.lerp(
    rig.gatePivot.rotation.y,
    targetGateYaw,
    1 - Math.exp(-6.5 * dt),
  );
  rig.lockMesh.visible = hasPrisoners && !gateOpen;

  const pulseSpeed = hasPrisoners || thiefCarrying ? 5.6 : 2.1;
  rig.beaconLight.scale.setScalar(1 + Math.sin(timeSec * pulseSpeed) * 0.18);
  rig.beaconLight.rotation.y += dt * (hasPrisoners ? 2.4 : 1.35);
  rig.beaconHalo.rotation.y -= dt * 1.1;
  rig.beaconHalo.rotation.x = 0.55 + Math.sin(timeSec * 1.6) * 0.18;

  for (let i = 0; i < rig.eerieLanterns.length; i++) {
    const lan = rig.eerieLanterns[i];
    lan.rotation.z = Math.sin(timeSec * 1.85 + i * 1.7) * 0.15;
    lan.rotation.x = Math.cos(timeSec * 1.35 + i * 1.1) * 0.08;
  }

  for (let i = 0; i < rig.banners.length; i++) {
    const b = rig.banners[i];
    b.rotation.y = Math.sin(timeSec * 2.6 + i * 1.4) * 0.22;
    b.rotation.x = Math.cos(timeSec * 3.1 + i * 0.9) * 0.09;
  }

  const chainFreq = hasPrisoners ? 6.2 : 1.9;
  const chainAmp = hasPrisoners ? 0.16 : 0.055;
  for (let i = 0; i < rig.hangingChains.length; i++) {
    const ch = rig.hangingChains[i];
    ch.rotation.z = Math.sin(timeSec * chainFreq + i * 1.9) * chainAmp;
    ch.rotation.x = Math.cos(timeSec * (chainFreq * 0.78) + i * 1.3) * (chainAmp * 0.65);
  }

  for (let i = 0; i < rig.brazierFlames.length; i++) {
    const fl = rig.brazierFlames[i];
    const flick = 0.88 + Math.sin(timeSec * 11.4 + i * 2.3) * 0.14 + Math.cos(timeSec * 17.2 + i) * 0.06;
    fl.scale.set(0.95 + Math.sin(timeSec * 8.2 + i) * 0.08, flick, 0.95);
    fl.rotation.y += dt * (2.2 + i * 0.4);
  }

  for (let i = 0; i < rig.emberSparks.length; i++) {
    const sp = rig.emberSparks[i];
    const c = (((timeSec * 0.48 + i / rig.emberSparks.length) % 1) + 1) % 1;
    const fadeIn = Math.min(1, c / 0.14);
    const fadeOut = (1 - c) * (1 - c);
    const ox = (sp.userData.originX as number) ?? 0;
    const oz = (sp.userData.originZ as number) ?? 0;
    const by = (sp.userData.baseY as number) ?? 1.38;
    const swirl = timeSec * 2.4 + i * 1.9;
    const rad = 0.08 + c * 0.28;
    sp.position.set(ox + Math.cos(swirl) * rad, by + c * 2.25, oz + Math.sin(swirl) * rad);
    sp.scale.setScalar((0.16 + (1 - c) * 0.12) * (0.85 + (i % 3) * 0.12));
    (sp.material as THREE.SpriteMaterial).opacity = fadeIn * fadeOut * (hasPrisoners ? 0.95 : 0.78);
  }

  for (let i = 0; i < rig.smokePuffs.length; i++) {
    const sm = rig.smokePuffs[i];
    const c = (((timeSec * 0.24 + i / rig.smokePuffs.length) % 1) + 1) % 1;
    const fadeIn = Math.min(1, c / 0.2);
    const fadeOut = Math.pow(1 - c, 1.35);
    const ox = (sm.userData.originX as number) ?? 0;
    const oz = (sm.userData.originZ as number) ?? 0;
    const by = (sm.userData.baseY as number) ?? 1.65;
    sm.position.set(
      ox + Math.sin(timeSec * 0.7 + i * 1.6) * (0.14 + c * 0.55) + c * 0.35,
      by + c * 2.65,
      oz + Math.cos(timeSec * 0.6 + i * 1.2) * (0.1 + c * 0.35),
    );
    sm.scale.setScalar(0.58 + c * 1.55);
    (sm.material as THREE.SpriteMaterial).opacity = fadeIn * fadeOut * 0.34;
  }

  rig.mistRing.rotation.z += dt * 0.14;
  const mistMat = rig.mistRing.material as THREE.MeshBasicMaterial;
  const baseMist = hasPrisoners ? 0.68 : 0.46;
  mistMat.opacity = baseMist + Math.sin(timeSec * 1.6) * 0.12;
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

  batchStaticMeshesByMaterial(root, { namePrefix: `WoodlandHut_${variant}` });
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

  const shrineExcludes = new Set<THREE.Object3D>(floatingCrystals);
  if (bellPivot) shrineExcludes.add(bellPivot);
  if (haloSprite) shrineExcludes.add(haloSprite);
  batchStaticMeshesByMaterial(root, {
    excludeRoots: shrineExcludes,
    namePrefix: `FieldShrine_${kind}`,
  });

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

  batchStaticMeshesByMaterial(root, { namePrefix: 'CreekFootbridge' });
  return root;
}
