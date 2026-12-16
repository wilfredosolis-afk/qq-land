import * as THREE from 'three';
import {
  getQQAccessoryAnchor,
  getQQAccessoryPreset,
  type QQAccessoryPreset,
} from '../qqAccessories';
import type { QQArchetype } from '../types';

export interface QQAccessoryAttachableRig {
  headGroup: THREE.Group;
  accessoryGroup?: THREE.Group;
  equippedAccessoryId?: string | null;
}

// ---------------------------------------------------------------------------
// Module-level shared geometries & materials (zero per-QQ GPU allocations!)
// Registered in `ALL_SHARED_QQ_MODEL_RESOURCES` so `disposeObjectSubtree` never
// frees buffers still shared across active QQs or across New World resets.
// ---------------------------------------------------------------------------
const GEO_SPHERE_SM = new THREE.SphereGeometry(1, 10, 8);
const GEO_TORUS_THICK = new THREE.TorusGeometry(1, 0.28, 8, 18);
const GEO_TORUS_THIN = new THREE.TorusGeometry(1, 0.14, 7, 18);
const GEO_CYLINDER = new THREE.CylinderGeometry(1, 1, 1, 12);
const GEO_CONE_CROWN = new THREE.ConeGeometry(0.28, 1, 5);
const GEO_OCTA = new THREE.OctahedronGeometry(1, 0);
const GEO_BOX_TAIL = new THREE.BoxGeometry(1, 1, 1);

const GEO_WIZARD_CONE = (() => {
  const pts = [
    new THREE.Vector2(0.115, 0.0),
    new THREE.Vector2(0.098, 0.06),
    new THREE.Vector2(0.072, 0.135),
    new THREE.Vector2(0.04, 0.215),
    new THREE.Vector2(0.012, 0.285),
    new THREE.Vector2(0.0, 0.305),
  ];
  return new THREE.LatheGeometry(pts, 14);
})();

const GEO_WIZARD_BRIM = new THREE.CylinderGeometry(0.195, 0.205, 0.018, 16);

const MAT_GOLD = new THREE.MeshStandardMaterial({
  color: 0xf6c453,
  roughness: 0.26,
  metalness: 0.84,
  emissive: 0x6b4706,
  emissiveIntensity: 0.18,
});

const MAT_RIBBON_PINK = new THREE.MeshStandardMaterial({
  color: 0xf472b6,
  roughness: 0.56,
  metalness: 0.04,
});

const MAT_RIBBON_CREAM = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.52,
  metalness: 0.02,
});

const MAT_DAISY_GOLD = new THREE.MeshStandardMaterial({
  color: 0xfde047,
  roughness: 0.45,
  emissive: 0x854d0e,
  emissiveIntensity: 0.22,
});

const MAT_CROWN_GEM = new THREE.MeshStandardMaterial({
  color: 0x7dd3fc,
  emissive: 0x0ea5e9,
  emissiveIntensity: 0.9,
  roughness: 0.16,
  metalness: 0.15,
});

const MAT_WIZARD_INDIGO = new THREE.MeshStandardMaterial({
  color: 0x4c3a91,
  roughness: 0.68,
  metalness: 0.08,
});

const MAT_STAR_GLOW = new THREE.MeshStandardMaterial({
  color: 0xfef08a,
  emissive: 0xfacc15,
  emissiveIntensity: 0.95,
  roughness: 0.2,
});

const MAT_BERET_GREEN = new THREE.MeshStandardMaterial({
  color: 0x3b9b5c,
  roughness: 0.72,
  metalness: 0.02,
});

const MAT_BERET_BAND = new THREE.MeshStandardMaterial({
  color: 0x266c3e,
  roughness: 0.78,
});

const MAT_SPROUT_STEM = new THREE.MeshStandardMaterial({
  color: 0x6b4423,
  roughness: 0.85,
});

const MAT_SPROUT_LEAF = new THREE.MeshStandardMaterial({
  color: 0x86efac,
  roughness: 0.46,
  emissive: 0x166534,
  emissiveIntensity: 0.16,
});

const MAT_SCARF_RED = new THREE.MeshStandardMaterial({
  color: 0xdc2646,
  roughness: 0.76,
  metalness: 0.02,
});

const MAT_SCARF_CREAM = new THREE.MeshStandardMaterial({
  color: 0xfef3c7,
  roughness: 0.72,
  metalness: 0.02,
});

const MAT_CORD_SLATE = new THREE.MeshStandardMaterial({
  color: 0x334155,
  roughness: 0.58,
  metalness: 0.35,
});

const MAT_PRISM_CYAN = new THREE.MeshStandardMaterial({
  color: 0x67e8f9,
  emissive: 0x06b6d4,
  emissiveIntensity: 0.95,
  roughness: 0.14,
  metalness: 0.18,
});

const MAT_PRISM_AMETHYST = new THREE.MeshStandardMaterial({
  color: 0xd8b4fe,
  emissive: 0xa855f7,
  emissiveIntensity: 0.75,
  roughness: 0.18,
  metalness: 0.16,
});

const SHARED_QQ_ACCESSORY_RESOURCES: readonly unknown[] = [
  GEO_SPHERE_SM,
  GEO_TORUS_THICK,
  GEO_TORUS_THIN,
  GEO_CYLINDER,
  GEO_CONE_CROWN,
  GEO_OCTA,
  GEO_BOX_TAIL,
  GEO_WIZARD_CONE,
  GEO_WIZARD_BRIM,
  MAT_GOLD,
  MAT_RIBBON_PINK,
  MAT_RIBBON_CREAM,
  MAT_DAISY_GOLD,
  MAT_CROWN_GEM,
  MAT_WIZARD_INDIGO,
  MAT_STAR_GLOW,
  MAT_BERET_GREEN,
  MAT_BERET_BAND,
  MAT_SPROUT_STEM,
  MAT_SPROUT_LEAF,
  MAT_SCARF_RED,
  MAT_SCARF_CREAM,
  MAT_CORD_SLATE,
  MAT_PRISM_CYAN,
  MAT_PRISM_AMETHYST,
];

export function getSharedQQAccessoryResources(): readonly unknown[] {
  return SHARED_QQ_ACCESSORY_RESOURCES;
}

function buildAccessoryGroup(preset: QQAccessoryPreset): THREE.Group {
  const grp = new THREE.Group();
  grp.name = `QQ_Accessory_${preset.id}`;

  switch (preset.style) {
    case 'meadow_ribbon': {
      // Twin sculpted pink ribbon loops + knot + cute daisy perched slightly jaunty
      grp.rotation.z = -0.14;
      for (const side of [-1, 1]) {
        const loop = new THREE.Mesh(GEO_SPHERE_SM, MAT_RIBBON_PINK);
        loop.scale.set(0.085, 0.056, 0.044);
        loop.position.set(side * 0.078, 0.042, 0.0);
        loop.rotation.z = side * 0.28;
        grp.add(loop);

        const tail = new THREE.Mesh(GEO_BOX_TAIL, MAT_RIBBON_PINK);
        tail.scale.set(0.036, 0.068, 0.016);
        tail.position.set(side * 0.048, -0.008, 0.012);
        tail.rotation.z = side * -0.42;
        grp.add(tail);
      }
      const knot = new THREE.Mesh(GEO_SPHERE_SM, MAT_RIBBON_PINK);
      knot.scale.set(0.038, 0.036, 0.038);
      knot.position.set(0, 0.036, -0.008);
      grp.add(knot);

      // Tiny 5-petal white daisy on the front of the knot
      const daisyCenter = new THREE.Mesh(GEO_SPHERE_SM, MAT_DAISY_GOLD);
      daisyCenter.scale.set(0.022, 0.022, 0.016);
      daisyCenter.position.set(0, 0.042, -0.042);
      grp.add(daisyCenter);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const petal = new THREE.Mesh(GEO_SPHERE_SM, MAT_RIBBON_CREAM);
        petal.scale.set(0.018, 0.024, 0.01);
        petal.position.set(Math.cos(a) * 0.03, 0.042 + Math.sin(a) * 0.03, -0.038);
        petal.rotation.z = a - Math.PI / 2;
        grp.add(petal);
      }
      break;
    }

    case 'tiny_crown': {
      // Gleaming miniature golden sun crown with 5 prongs & sky-blue front jewel
      const baseRing = new THREE.Mesh(GEO_TORUS_THIN, MAT_GOLD);
      baseRing.rotation.x = Math.PI / 2;
      baseRing.scale.set(0.112, 0.112, 0.14);
      baseRing.position.y = 0.016;
      grp.add(baseRing);

      const band = new THREE.Mesh(GEO_CYLINDER, MAT_GOLD);
      band.scale.set(0.106, 0.056, 0.106);
      band.position.y = 0.042;
      grp.add(band);

      const prongs = 5;
      for (let i = 0; i < prongs; i++) {
        const a = (i / prongs) * Math.PI * 2 - Math.PI / 2; // prong 0 faces -Z (front)
        const isFront = i === 0;
        const prong = new THREE.Mesh(GEO_CONE_CROWN, MAT_GOLD);
        const h = isFront ? 0.095 : 0.072;
        prong.scale.set(0.12, h, 0.1);
        prong.position.set(Math.cos(a) * 0.096, 0.068 + h * 0.45, Math.sin(a) * 0.096);
        prong.rotation.y = -a;
        grp.add(prong);

        const tip = new THREE.Mesh(GEO_SPHERE_SM, isFront ? MAT_STAR_GLOW : MAT_RIBBON_CREAM);
        tip.scale.setScalar(isFront ? 0.02 : 0.014);
        tip.position.set(Math.cos(a) * 0.096, 0.068 + h, Math.sin(a) * 0.096);
        grp.add(tip);
      }

      const gem = new THREE.Mesh(GEO_OCTA, MAT_CROWN_GEM);
      gem.scale.set(0.026, 0.034, 0.018);
      gem.position.set(0, 0.052, -0.108);
      grp.add(gem);
      break;
    }

    case 'wizard_hat': {
      // Pointy indigo wizard hat with tilted brim, golden star band & glowing tip star
      grp.rotation.z = 0.08;
      grp.rotation.x = 0.09;

      const brim = new THREE.Mesh(GEO_WIZARD_BRIM, MAT_WIZARD_INDIGO);
      brim.position.y = 0.016;
      grp.add(brim);

      const brimTrim = new THREE.Mesh(GEO_TORUS_THIN, MAT_GOLD);
      brimTrim.rotation.x = Math.PI / 2;
      brimTrim.scale.set(0.195, 0.195, 0.085);
      brimTrim.position.y = 0.016;
      grp.add(brimTrim);

      const cone = new THREE.Mesh(GEO_WIZARD_CONE, MAT_WIZARD_INDIGO);
      cone.position.y = 0.02;
      cone.rotation.z = -0.12;
      cone.rotation.x = 0.1;
      grp.add(cone);

      const band = new THREE.Mesh(GEO_TORUS_THIN, MAT_GOLD);
      band.rotation.x = Math.PI / 2;
      band.scale.set(0.112, 0.112, 0.12);
      band.position.y = 0.044;
      grp.add(band);

      const buckleStar = new THREE.Mesh(GEO_OCTA, MAT_STAR_GLOW);
      buckleStar.scale.set(0.028, 0.028, 0.016);
      buckleStar.position.set(0, 0.052, -0.122);
      grp.add(buckleStar);

      const tipStar = new THREE.Mesh(GEO_OCTA, MAT_STAR_GLOW);
      tipStar.scale.setScalar(0.026);
      tipStar.position.set(0.036, 0.32, 0.03);
      grp.add(tipStar);
      break;
    }

    case 'leaf_beret': {
      // Jaunty forest-green beret topped with a bright twin-leaf sprout
      grp.rotation.z = -0.16;
      grp.rotation.x = 0.06;

      const band = new THREE.Mesh(GEO_TORUS_THIN, MAT_BERET_BAND);
      band.rotation.x = Math.PI / 2;
      band.scale.set(0.126, 0.126, 0.13);
      band.position.y = 0.014;
      grp.add(band);

      const crown = new THREE.Mesh(GEO_SPHERE_SM, MAT_BERET_GREEN);
      crown.scale.set(0.175, 0.072, 0.17);
      crown.position.set(0.015, 0.054, 0.01);
      grp.add(crown);

      const stem = new THREE.Mesh(GEO_CYLINDER, MAT_SPROUT_STEM);
      stem.scale.set(0.012, 0.068, 0.012);
      stem.position.set(0.015, 0.132, 0.01);
      stem.rotation.z = -0.18;
      grp.add(stem);

      for (const side of [-1, 1]) {
        const leaf = new THREE.Mesh(GEO_SPHERE_SM, MAT_SPROUT_LEAF);
        leaf.scale.set(0.048, 0.016, 0.026);
        leaf.position.set(0.02 + side * 0.042, 0.162, 0.008);
        leaf.rotation.z = side * 0.42;
        leaf.rotation.y = side * -0.25;
        grp.add(leaf);
      }

      const dew = new THREE.Mesh(GEO_SPHERE_SM, MAT_DAISY_GOLD);
      dew.scale.setScalar(0.014);
      dew.position.set(-0.024, 0.182, -0.004);
      grp.add(dew);
      break;
    }

    case 'winter_scarf': {
      // Snug crimson-and-cream knit collar wrap + twin front-draped fluttering tails
      const collar = new THREE.Mesh(GEO_TORUS_THICK, MAT_SCARF_RED);
      collar.rotation.x = Math.PI / 2 + 0.18;
      collar.scale.set(0.148, 0.148, 0.14);
      grp.add(collar);

      const stripe = new THREE.Mesh(GEO_TORUS_THIN, MAT_SCARF_CREAM);
      stripe.rotation.x = Math.PI / 2 + 0.18;
      stripe.scale.set(0.168, 0.168, 0.12);
      stripe.position.y = -0.008;
      grp.add(stripe);

      const knot = new THREE.Mesh(GEO_SPHERE_SM, MAT_SCARF_RED);
      knot.scale.set(0.048, 0.04, 0.044);
      knot.position.set(-0.04, -0.028, -0.155);
      grp.add(knot);

      const tailLong = new THREE.Mesh(GEO_BOX_TAIL, MAT_SCARF_RED);
      tailLong.scale.set(0.056, 0.145, 0.02);
      tailLong.position.set(-0.058, -0.105, -0.17);
      tailLong.rotation.z = -0.18;
      tailLong.rotation.x = -0.14;
      grp.add(tailLong);

      const fringeLong = new THREE.Mesh(GEO_BOX_TAIL, MAT_SCARF_CREAM);
      fringeLong.scale.set(0.058, 0.026, 0.022);
      fringeLong.position.set(-0.07, -0.168, -0.178);
      fringeLong.rotation.z = -0.18;
      fringeLong.rotation.x = -0.14;
      grp.add(fringeLong);

      const tailShort = new THREE.Mesh(GEO_BOX_TAIL, MAT_SCARF_RED);
      tailShort.scale.set(0.048, 0.1, 0.018);
      tailShort.position.set(-0.01, -0.088, -0.18);
      tailShort.rotation.z = 0.24;
      tailShort.rotation.x = -0.18;
      grp.add(tailShort);

      const fringeShort = new THREE.Mesh(GEO_BOX_TAIL, MAT_SCARF_CREAM);
      fringeShort.scale.set(0.05, 0.022, 0.02);
      fringeShort.position.set(0.0, -0.132, -0.188);
      fringeShort.rotation.z = 0.24;
      fringeShort.rotation.x = -0.18;
      grp.add(fringeShort);
      break;
    }

    case 'prism_charm': {
      // Slate-and-gold Prism Grotto collar cord with glowing cyan/amethyst crystal pendant
      const cord = new THREE.Mesh(GEO_TORUS_THIN, MAT_CORD_SLATE);
      cord.rotation.x = Math.PI / 2 + 0.18;
      cord.scale.set(0.146, 0.146, 0.12);
      grp.add(cord);

      const bezel = new THREE.Mesh(GEO_TORUS_THIN, MAT_GOLD);
      bezel.scale.set(0.046, 0.046, 0.08);
      bezel.position.set(0, -0.058, -0.158);
      bezel.rotation.x = -0.22;
      grp.add(bezel);

      const gemMain = new THREE.Mesh(GEO_OCTA, MAT_PRISM_CYAN);
      gemMain.scale.set(0.036, 0.056, 0.026);
      gemMain.position.set(0, -0.068, -0.162);
      grp.add(gemMain);

      const gemHalo = new THREE.Mesh(GEO_OCTA, MAT_PRISM_AMETHYST);
      gemHalo.scale.set(0.052, 0.024, 0.02);
      gemHalo.position.set(0, -0.062, -0.156);
      grp.add(gemHalo);

      for (const side of [-1, 1]) {
        const pearl = new THREE.Mesh(GEO_SPHERE_SM, MAT_RIBBON_CREAM);
        pearl.scale.setScalar(0.017);
        pearl.position.set(side * 0.058, -0.032, -0.144);
        grp.add(pearl);
      }
      break;
    }
  }

  return grp;
}

/**
 * Lazily attaches, swaps, or removes a 3D QQ companion accessory on a QQ rig.
 * Adds 0 scene nodes and 0 draw calls when `accessoryId` is null/undefined,
 * and is a zero-allocation no-op when the requested accessory is already equipped.
 */
export function applyQQAccessoryToRig(
  rig: QQAccessoryAttachableRig,
  archetype: QQArchetype,
  accessoryId: string | null | undefined,
): void {
  const nextId = accessoryId ?? null;
  const currentId = rig.equippedAccessoryId ?? null;
  if (currentId === nextId) return;

  if (rig.accessoryGroup && rig.accessoryGroup.parent) {
    rig.accessoryGroup.parent.remove(rig.accessoryGroup);
  }
  rig.accessoryGroup = undefined;
  rig.equippedAccessoryId = null;

  if (!nextId) return;
  const preset = getQQAccessoryPreset(nextId);
  if (!preset) return;

  const anchor = getQQAccessoryAnchor(archetype);
  const group = buildAccessoryGroup(preset);
  if (preset.slot === 'head') {
    group.position.set(anchor.headPos[0], anchor.headPos[1], anchor.headPos[2]);
    if (anchor.headRotX) group.rotation.x += anchor.headRotX;
    group.scale.setScalar(anchor.headScale);
  } else {
    group.position.set(anchor.neckPos[0], anchor.neckPos[1], anchor.neckPos[2]);
    group.scale.setScalar(anchor.neckScale);
  }

  rig.headGroup.add(group);
  rig.accessoryGroup = group;
  rig.equippedAccessoryId = preset.id;
}
