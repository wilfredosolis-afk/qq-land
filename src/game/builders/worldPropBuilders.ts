import * as THREE from 'three';
import type { HazardDef, QQCreature } from '../types';
import type { WorldMaterials } from '../../engine/textures';
import { batchStaticMeshesByMaterial } from '../../engine/scenePerfUtils';
import {
  applyVerticalColorGradient,
  createMushroomGillUndersideGeometry,
  createSculptedMushroomStemGeometry,
} from './meshHelpers';

export interface PropVisualRig {
  root: THREE.Group;
  interactivePart: THREE.Object3D;
  baseY: number;
  baseRotX: number;
  baseRotZ: number;
  rustlePhase: number;
}

export interface HazardVisualRig {
  root: THREE.Group;
  telegraphRing: THREE.Mesh;
  activeMesh: THREE.Mesh;
  coreMesh: THREE.Mesh;
}

/**
 * Builds composite 3–10 part interactive Hiding Props (Underneath, Behind, On Top Of)
 * inside clean named `THREE.Group` hierarchies using shared materials for `.glb` export readiness.
 */
export function buildHidingProp(qq: QQCreature, mats: WorldMaterials): PropVisualRig {
  const root = new THREE.Group();
  root.name = `Prop_Hiding_${qq.propKind}`;
  const interactivePart = new THREE.Group();
  interactivePart.name = `Prop_HidingPart_${qq.propKind}`;
  root.add(interactivePart);

  const kind = qq.propKind;
  if (kind === 'hollow_log') {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.64, 2.3, 12), mats.woodBark);
    log.rotation.z = Math.PI / 2;
    log.position.y = 0.56;
    log.castShadow = true;
    log.receiveShadow = true;
    const mossTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c9f58, roughness: 0.9 }),
    );
    mossTop.scale.set(1.6, 0.35, 0.72);
    mossTop.position.set(0, 1.04, 0);
    const fungi = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.06, 0.08, 8), mats.mushroomCap);
    fungi.position.set(0.65, 0.85, 0.45);
    interactivePart.add(log, mossTop, fungi);
  } else if (kind === 'moss_slab') {
    const isPangolinSlab = qq.dna.archetype === 'qq_amethyst_pangolin';
    const slabW = isPangolinSlab ? 2.25 : 1.75;
    const slabD = isPangolinSlab ? 1.55 : 1.35;
    const baseOffsetX = isPangolinSlab ? 0.96 : 0.62;
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(slabW, 0.34, slabD),
      isPangolinSlab ? mats.spookyStone : mats.stoneMasonry,
    );
    slab.position.y = 0.58;
    slab.castShadow = true;
    slab.receiveShadow = true;
    const leftBase = new THREE.Mesh(
      new THREE.BoxGeometry(isPangolinSlab ? 0.26 : 0.32, 0.42, isPangolinSlab ? 1.05 : 1.1),
      mats.stoneTrim,
    );
    leftBase.position.set(-baseOffsetX, 0.21, 0);
    const rightBase = leftBase.clone();
    rightBase.position.x = baseOffsetX;
    const rune = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.32, 6), mats.glowPaper);
    rune.rotation.x = -Math.PI / 2;
    rune.position.y = 0.76;
    root.add(leftBase, rightBase);
    interactivePart.add(slab, rune);
  } else if (kind === 'giant_mushroom') {
    const stem = new THREE.Mesh(
      createSculptedMushroomStemGeometry(1.04, 0.46, 0.32, 0.68, 14, -0.08),
      mats.mushroomStem,
    );
    stem.castShadow = true;
    const capGeo = applyVerticalColorGradient(
      new THREE.SphereGeometry(1.18, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      0xeb787a,
      0x7c2c46,
    );
    const cap = new THREE.Mesh(capGeo, mats.mushroomCapShaded);
    cap.position.y = 0.95;
    cap.castShadow = true;
    const gills = new THREE.Mesh(
      createMushroomGillUndersideGeometry(1.175, 0.24, -0.055, 0.24, 48, 4),
      mats.mushroomGills,
    );
    cap.add(gills);
    const spotMat = new THREE.MeshStandardMaterial({ color: 0xfff3d8, roughness: 0.5 });
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      const spot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), spotMat);
      spot.scale.set(1.0, 0.45, 1.0);
      spot.position.set(Math.cos(a) * 0.76, 0.89, Math.sin(a) * 0.76);
      cap.add(spot);
    }
    root.add(stem);
    interactivePart.add(cap);
  } else if (kind === 'sanctuary_crate') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.96, 1.15), mats.woodTrim);
    box.position.y = 0.48;
    box.castShadow = true;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.14, 1.25), mats.woodBark);
    lid.position.y = 1.02;
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 1.2), mats.brassMetal);
    band.position.y = 0.52;
    interactivePart.add(box, lid, band);
  } else if (kind === 'berry_bush') {
    const berryMat = new THREE.MeshStandardMaterial({
      color: 0xff8a7a,
      emissive: 0x702622,
      emissiveIntensity: 0.4,
      roughness: 0.32,
    });
    const spheres: [number, number, number, number][] = [
      [0, 0.68, 0, 0.78],
      [-0.55, 0.52, 0.18, 0.56],
      [0.54, 0.54, -0.12, 0.58],
      [0.05, 1.02, 0.12, 0.52],
    ];
    spheres.forEach(([x, y, z, r]) => {
      const lobeGeo = applyVerticalColorGradient(
        new THREE.SphereGeometry(r, 12, 10),
        0x79ba60,
        0x27573c,
      );
      const m = new THREE.Mesh(lobeGeo, mats.foliageShaded);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      interactivePart.add(m);
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), berryMat);
      b.position.set(Math.cos(a) * 0.62, 0.72 + (i % 2) * 0.24, Math.sin(a) * 0.62);
      interactivePart.add(b);
    }
  } else if (kind === 'ruin_pillar') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 1.3), mats.stoneTrim);
    base.position.y = 0.2;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 2.4, 10), mats.stoneMasonry);
    shaft.position.y = 1.4;
    shaft.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 1.18), mats.stoneTrim);
    cap.position.y = 2.66;
    const vine = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.06, 6, 14), mats.foliageCanopy);
    vine.rotation.x = Math.PI / 2 + 0.25;
    vine.position.y = 1.45;
    interactivePart.add(base, shaft, cap, vine);
  } else if (kind === 'spirit_totem') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 2.3, 10), mats.woodBark);
    pole.position.y = 1.15;
    pole.castShadow = true;
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.22), mats.woodTrim);
    mask.position.set(0, 1.42, 0.28);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mats.glowPaper);
    lantern.position.set(0, 2.38, 0);
    interactivePart.add(pole, mask, lantern);
  } else if (kind === 'stone_arch') {
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.15, 0.68), mats.stoneMasonry);
    pL.position.set(-1.05, 1.07, 0);
    pL.castShadow = true;
    const pR = pL.clone();
    pR.position.x = 1.05;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.42, 0.88), mats.stoneTrim);
    lintel.position.set(0, 2.14, 0);
    lintel.castShadow = true;
    const stepStone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.78, 0.92, 10),
      mats.stoneMasonry,
    );
    stepStone.position.set(-1.95, 0.46, 0.55);
    stepStone.castShadow = true;
    interactivePart.add(pL, pR, lintel, stepStone);
  } else if (kind === 'lantern_post') {
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.66, 0.85, 0.85, 10),
      mats.stoneMasonry,
    );
    pedestal.position.y = 0.42;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.75, 10), mats.woodBark);
    post.position.y = 1.25;
    post.castShadow = true;
    const perch = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.42, 0.2, 10), mats.woodTrim);
    perch.position.y = 2.04;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), mats.glowPaper);
    lamp.position.set(0.55, 1.72, 0);
    interactivePart.add(pedestal, post, perch, lamp);
  } else {
    const isDivine = qq.rarity === 'divine';
    const baseRock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(isDivine ? 1.65 : 1.15, 0),
      mats.mossyBoulder,
    );
    baseRock.scale.set(1.2, 0.72, 1.2);
    baseRock.position.y = 0.65;
    baseRock.castShadow = true;
    baseRock.receiveShadow = true;
    const upperPlatform = new THREE.Mesh(
      new THREE.CylinderGeometry(isDivine ? 1.35 : 0.86, isDivine ? 1.55 : 1.02, 0.85, 8),
      mats.stoneTrim,
    );
    upperPlatform.position.y = 1.38;
    upperPlatform.castShadow = true;
    const step1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.72, 0.62, 8),
      mats.mossyBoulder,
    );
    step1.position.set(0, 0.31, -1.75);

    interactivePart.add(baseRock, upperPlatform, step1);

    const shardCount = isDivine ? 6 : 3;
    for (let i = 0; i < shardCount; i++) {
      const a = (i / shardCount) * Math.PI * 2;
      const shard = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, isDivine ? 1.5 : 0.95, 5),
        mats.crystalShard,
      );
      const rad = isDivine ? 1.75 : 1.05;
      shard.position.set(Math.cos(a) * rad, 0.75, Math.sin(a) * rad);
      shard.rotation.z = -Math.cos(a) * 0.26;
      shard.rotation.x = Math.sin(a) * 0.26;
      interactivePart.add(shard);
    }
  }

  // Lightweight shared blob contact shadow grounding every hiding prop & berry bush
  const propShadowRadius =
    kind === 'hollow_log' || kind === 'stone_arch'
      ? 1.55
      : kind === 'berry_bush' || kind === 'giant_mushroom' || kind === 'crystal_boulder'
        ? 1.35
        : 1.05;
  const propShadow = new THREE.Mesh(
    new THREE.CircleGeometry(propShadowRadius, 16),
    mats.contactShadow,
  );
  propShadow.rotation.x = -Math.PI / 2;
  propShadow.position.y = 0.032;
  root.add(propShadow);

  return {
    root,
    interactivePart,
    baseY: interactivePart.position.y,
    baseRotX: interactivePart.rotation.x,
    baseRotZ: interactivePart.rotation.z,
    rustlePhase: 0,
  };
}

/**
 * Builds one of the 3 distinct interactive hazards with clear visual telegraph rings.
 */
export function buildHazardRig(def: HazardDef, mats: WorldMaterials): HazardVisualRig {
  const root = new THREE.Group();
  root.name = `Hazard_${def.kind}`;

  let coreColor = 0xf97316;
  let activeColor = 0xfef3c7;

  if (def.kind === 'steam_geyser') {
    coreColor = 0xf59e0b;
    activeColor = 0xe2f4ff;
    const vent = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 1.18, 0.55, 10),
      mats.stoneMasonry,
    );
    vent.position.y = 0.27;
    vent.castShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.14, 8, 16), mats.stoneTrim);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.54;
    root.add(vent, rim);
  } else if (def.kind === 'spore_bloom') {
    coreColor = 0xc084fc;
    activeColor = 0xa855f7;
    const stalk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.48, 0.65, 10),
      mats.mushroomStem,
    );
    stalk.position.y = 0.32;
    root.add(stalk);
  } else {
    coreColor = 0x38bdf8;
    activeColor = 0x7dd3fc;
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.95, 0.45, 8),
      mats.stoneTrim,
    );
    plinth.position.y = 0.22;
    root.add(plinth);
  }

  const coreMesh = new THREE.Mesh(
    def.kind === 'arc_crystal'
      ? new THREE.OctahedronGeometry(0.62, 0)
      : new THREE.SphereGeometry(0.55, 12, 10),
    new THREE.MeshStandardMaterial({
      color: coreColor,
      emissive: coreColor,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    }),
  );
  coreMesh.position.y =
    def.kind === 'arc_crystal' ? 1.35 : def.kind === 'spore_bloom' ? 0.85 : 0.35;
  coreMesh.castShadow = true;
  root.add(coreMesh);

  const telegraphRing = new THREE.Mesh(
    new THREE.RingGeometry(def.radius * 0.72, def.radius * 0.92, 28),
    new THREE.MeshBasicMaterial({
      color: coreColor,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.06;
  root.add(telegraphRing);

  const activeGeo =
    def.kind === 'steam_geyser'
      ? new THREE.CylinderGeometry(0.9, 0.52, 4.4, 14, 1, true)
      : def.kind === 'spore_bloom'
        ? new THREE.SphereGeometry(def.radius * 0.82, 16, 12)
        : new THREE.TorusGeometry(def.radius * 0.82, 0.16, 8, 28);

  const activeMesh = new THREE.Mesh(
    activeGeo,
    new THREE.MeshBasicMaterial({
      color: activeColor,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  if (def.kind === 'steam_geyser') {
    activeMesh.position.y = 2.4;
  } else if (def.kind === 'spore_bloom') {
    activeMesh.position.y = 1.1;
  } else {
    activeMesh.rotation.x = Math.PI / 2;
    activeMesh.position.y = 0.55;
  }
  activeMesh.visible = false;
  root.add(activeMesh);

  return { root, telegraphRing, activeMesh, coreMesh };
}

/**
 * Builds an Ancient Narrative Waystone monolith with orbiting glyph crystal.
 */
export function buildWaystoneRig(mats: WorldMaterials): { root: THREE.Group; glyph: THREE.Mesh } {
  const root = new THREE.Group();
  root.name = 'Landmark_Waystone';
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.18, 0.42, 8), mats.stoneTrim);
  base.position.y = 0.21;
  const monolith = new THREE.Mesh(new THREE.BoxGeometry(0.88, 2.55, 0.42), mats.stoneMasonry);
  monolith.position.y = 1.55;
  monolith.castShadow = true;
  const glyph = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mats.glowPaper);
  glyph.position.y = 3.25;
  root.add(base, monolith, glyph);
  return { root, glyph };
}

const SHARED_RES_DIRT_MAT = new THREE.MeshStandardMaterial({
  color: 0x4c3522,
  roughness: 0.96,
  metalness: 0.02,
});
const SHARED_RES_CLOD_MAT = new THREE.MeshStandardMaterial({
  color: 0x3b2718,
  roughness: 0.98,
  metalness: 0.01,
});
const SHARED_RES_LOG_GEO = new THREE.CylinderGeometry(0.16, 0.18, 1.25, 9);
const SHARED_RES_BAND_GEO = new THREE.TorusGeometry(0.36, 0.032, 6, 14);
const SHARED_RES_STONE_A_GEO = new THREE.DodecahedronGeometry(0.56, 0);
const SHARED_RES_STONE_B_GEO = new THREE.DodecahedronGeometry(0.38, 0);
const SHARED_RES_STONE_C_GEO = new THREE.DodecahedronGeometry(0.32, 0);
const SHARED_RES_GLINT_GEO = new THREE.OctahedronGeometry(0.16, 0);
const SHARED_RES_MOUND_GEO = new THREE.SphereGeometry(0.76, 12, 8);
const SHARED_RES_CLOD_SM_GEO = new THREE.DodecahedronGeometry(0.14, 0);
const SHARED_RES_CLOD_LG_GEO = new THREE.DodecahedronGeometry(0.19, 0);
const SHARED_RES_WOOD_TIP_GEO = new THREE.CylinderGeometry(0.055, 0.075, 0.38, 7);
const SHARED_RES_STONE_TIP_GEO = new THREE.OctahedronGeometry(0.14, 0);
const SHARED_RES_GLOW_RING_GEO = new THREE.RingGeometry(0.72, 0.88, 22);

const ALL_SHARED_WORLD_PROP_RESOURCES: readonly unknown[] = [
  SHARED_RES_DIRT_MAT,
  SHARED_RES_CLOD_MAT,
  SHARED_RES_LOG_GEO,
  SHARED_RES_BAND_GEO,
  SHARED_RES_STONE_A_GEO,
  SHARED_RES_STONE_B_GEO,
  SHARED_RES_STONE_C_GEO,
  SHARED_RES_GLINT_GEO,
  SHARED_RES_MOUND_GEO,
  SHARED_RES_CLOD_SM_GEO,
  SHARED_RES_CLOD_LG_GEO,
  SHARED_RES_WOOD_TIP_GEO,
  SHARED_RES_STONE_TIP_GEO,
  SHARED_RES_GLOW_RING_GEO,
];
const SHARED_WORLD_PROP_SET: ReadonlySet<unknown> = new Set(ALL_SHARED_WORLD_PROP_RESOURCES);

export function getSharedWorldPropResources(): readonly unknown[] {
  return ALL_SHARED_WORLD_PROP_RESOURCES;
}

/**
 * Builds a collectible Wood bundle (for Campfire fuel) or Stone cluster (for expanding Sanctuary capacity),
 * including a sculpted fresh dirt mound shown when the Bandit buries the resource.
 */
export function buildResourceNodeRig(
  kind: 'wood' | 'stone',
  mats: WorldMaterials,
): {
  root: THREE.Group;
  glowRing: THREE.Mesh;
  intactGroup: THREE.Group;
  buriedMound: THREE.Group;
} {
  const root = new THREE.Group();
  root.name = `Resource_${kind}`;
  const intactGroup = new THREE.Group();
  intactGroup.name = `ResourceIntact_${kind}`;
  root.add(intactGroup);

  if (kind === 'wood') {
    const logOffsets: [number, number, number, number][] = [
      [-0.22, 0.16, 0, 0.08],
      [0.22, 0.16, 0.04, -0.06],
      [0, 0.38, -0.02, 0.03],
    ];
    logOffsets.forEach(([x, y, z, rz]) => {
      const log = new THREE.Mesh(SHARED_RES_LOG_GEO, mats.woodBark);
      log.rotation.x = Math.PI / 2;
      log.rotation.z = rz;
      log.position.set(x, y, z);
      log.castShadow = !mats.lightweightPbr;
      intactGroup.add(log);
    });
    const band = new THREE.Mesh(SHARED_RES_BAND_GEO, mats.brassMetal);
    band.position.set(0, 0.24, 0);
    intactGroup.add(band);
  } else {
    const stoneA = new THREE.Mesh(SHARED_RES_STONE_A_GEO, mats.mossyBoulder);
    stoneA.scale.set(1.15, 0.85, 1.0);
    stoneA.position.set(0, 0.38, 0);
    stoneA.castShadow = !mats.lightweightPbr;
    stoneA.receiveShadow = true;
    const stoneB = new THREE.Mesh(SHARED_RES_STONE_B_GEO, mats.stoneTrim);
    stoneB.position.set(0.46, 0.25, 0.24);
    stoneB.rotation.set(0.4, 0.9, 0.2);
    const stoneC = new THREE.Mesh(SHARED_RES_STONE_C_GEO, mats.mossyBoulder);
    stoneC.position.set(-0.42, 0.22, -0.18);
    stoneC.rotation.set(0.2, -0.6, 0.5);
    stoneC.castShadow = !mats.lightweightPbr;
    stoneC.receiveShadow = true;
    const glint = new THREE.Mesh(SHARED_RES_GLINT_GEO, mats.crystalShard);
    glint.position.set(0.1, 0.78, 0.05);
    intactGroup.add(stoneA, stoneB, stoneC, glint);
  }

  const buriedMound = new THREE.Group();
  buriedMound.name = `ResourceBuried_${kind}`;
  buriedMound.visible = false;
  const moundDome = new THREE.Mesh(SHARED_RES_MOUND_GEO, SHARED_RES_DIRT_MAT);
  moundDome.scale.set(1.18, 0.46, 1.1);
  moundDome.position.y = 0.08;
  moundDome.castShadow = !mats.lightweightPbr;
  moundDome.receiveShadow = true;
  buriedMound.add(moundDome);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const clod = new THREE.Mesh(i % 2 === 0 ? SHARED_RES_CLOD_SM_GEO : SHARED_RES_CLOD_LG_GEO, SHARED_RES_CLOD_MAT);
    clod.position.set(Math.cos(a) * 0.74, 0.07, Math.sin(a) * 0.7);
    clod.rotation.set(i * 0.6, i * 0.9, 0.3);
    buriedMound.add(clod);
  }

  if (kind === 'wood') {
    const tip = new THREE.Mesh(SHARED_RES_WOOD_TIP_GEO, mats.woodBark);
    tip.position.set(0.16, 0.34, 0.08);
    tip.rotation.set(0.45, 0.2, -0.35);
    buriedMound.add(tip);
  } else {
    const tip = new THREE.Mesh(SHARED_RES_STONE_TIP_GEO, mats.crystalShard);
    tip.position.set(-0.12, 0.36, 0.06);
    tip.rotation.set(0.25, 0.5, 0.3);
    buriedMound.add(tip);
  }
  root.add(buriedMound);

  batchStaticMeshesByMaterial(intactGroup, {
    protectedResources: SHARED_WORLD_PROP_SET,
    includeHiddenRoot: true,
    namePrefix: `ResIntact_${kind}`,
  });
  batchStaticMeshesByMaterial(buriedMound, {
    protectedResources: SHARED_WORLD_PROP_SET,
    includeHiddenRoot: true,
    namePrefix: `ResBuried_${kind}`,
  });

  const glowRing = new THREE.Mesh(
    SHARED_RES_GLOW_RING_GEO,
    new THREE.MeshBasicMaterial({
      color: kind === 'wood' ? 0xf59e0b : 0x93c5fd,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  glowRing.rotation.x = -Math.PI / 2;
  glowRing.position.y = 0.04;
  root.add(glowRing);

  return { root, glowRing, intactGroup, buriedMound };
}

/**
 * Miniature glowing Wood bundle or Stone crystal carried by an autonomous foraging Divine QQ.
 */
export function buildCarriedResourceVisual(
  kind: 'wood' | 'stone',
  mats: WorldMaterials,
): THREE.Group {
  const g = new THREE.Group();
  g.name = `CarriedResource_${kind}`;
  if (kind === 'wood') {
    const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.52, 8), mats.woodBark);
    log1.rotation.z = Math.PI / 2;
    const log2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.085, 0.48, 8), mats.woodBark);
    log2.rotation.z = Math.PI / 2;
    log2.position.set(0, 0.1, 0.07);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 6, 12), mats.brassMetal);
    strap.rotation.y = Math.PI / 2;
    strap.position.set(0, 0.04, 0.03);
    g.add(log1, log2, strap);
  } else {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), mats.stoneTrim);
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), mats.crystalShard);
    shard.position.set(0.12, 0.16, 0.04);
    g.add(rock, shard);
  }
  return g;
}
