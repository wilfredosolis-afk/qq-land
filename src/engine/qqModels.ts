import * as THREE from 'three';
import type { DivineFinish, QQCreature } from '../game/types';
import {
  computeQQVisualScale,
  getQQMaterialRealismProfile,
  type QQMaterialRealismProfile,
} from '../game/qqRealism';
import { applyQQRealismShader } from './qqShaders';
import type { WorldMaterials } from './textures';
import { getSharedQQAccessoryResources } from '../game/builders/qqAccessoryBuilder';
import { batchStaticMeshesByMaterial } from './scenePerfUtils';

export interface QQEyeRig {
  leftOpenGroup: THREE.Group;
  rightOpenGroup: THREE.Group;
  leftPupilGroup: THREE.Group;
  rightPupilGroup: THREE.Group;
  leftHappyArc: THREE.Mesh;
  rightHappyArc: THREE.Mesh;
  leftLid: THREE.Mesh;
  rightLid: THREE.Mesh;
}

export interface QQVisualRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  auraRing: THREE.Mesh;
  beaconBeam: THREE.Mesh;
  haloMesh: THREE.Object3D | null;
  wings: THREE.Object3D[];
  tail: THREE.Object3D | null;
  legs: THREE.Object3D[];
  ears: THREE.Object3D[];
  tentacles?: THREE.Object3D[];
  flamePlumes?: THREE.Object3D[];
  flameEmbers?: THREE.Object3D[];
  eyes: QQEyeRig | null;
  capeMesh?: THREE.Object3D;
  innerGlowCore?: THREE.Mesh;
  ambientOrbs?: THREE.Object3D[];
  wingWrists?: THREE.Object3D[];
  tailTip?: THREE.Object3D | null;
  throatSac?: THREE.Mesh | null;
  emissivePulseMat?: THREE.MeshStandardMaterial;
  baseScale: number;
  shadowDisc: THREE.Mesh;
  divineFinish?: DivineFinish;
  animatedCoatMat?: THREE.MeshStandardMaterial;
  animatedBellyMat?: THREE.MeshStandardMaterial;
  animatedAccentMat?: THREE.MeshStandardMaterial;
  accessoryGroup?: THREE.Group;
  equippedAccessoryId?: string | null;
}

export interface ThiefQQRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  tail: THREE.Object3D;
  legs: THREE.Object3D[];
  lootSack: THREE.Mesh;
  stolenOrb: THREE.Mesh;
  stunStarsGroup: THREE.Group;
  shadowDisc: THREE.Mesh;
}

// Shared unit eye geometries & static materials across all QQs (zero duplicate GPU buffers!)
// All concentric spherical caps are centered on (0,0,0) so pupilGroup rotation glides smoothly
// across the eyeball surface with zero clipping or protruding edges from any camera angle.
const SHARED_EYE_CORNEA_GEO = new THREE.SphereGeometry(1, 16, 12);
const SHARED_EYE_IRIS_GEO = (() => {
  const thetaMax = Math.PI * 0.37;
  const radius = 1.018;
  const geo = new THREE.SphereGeometry(radius, 18, 12, 0, Math.PI * 2, 0, thetaMax);
  // Remap UVs to clean planar radial coordinates around the +Y cap pole so our fibrous
  // round & vertical-slit iris textures project cleanly with zero polar distortion!
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const maxR = radius * Math.sin(thetaMax);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const pz = pos.getZ(i);
    const u = Math.max(0.01, Math.min(0.99, 0.5 + px / (2 * maxR)));
    const v = Math.max(0.01, Math.min(0.99, 0.5 + pz / (2 * maxR)));
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
})();
const SHARED_EYE_GLINT_MAIN_GEO = new THREE.SphereGeometry(0.18, 10, 8);
const SHARED_EYE_GLINT_SUB_GEO = new THREE.SphereGeometry(0.09, 8, 6);
const SHARED_EYE_LASH_GEO = new THREE.TorusGeometry(0.94, 0.085, 6, 16, Math.PI * 0.88);
const SHARED_EYE_LID_GEO = new THREE.SphereGeometry(1.065, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54);
const SHARED_HAPPY_ARC_GEO = new THREE.TorusGeometry(0.68, 0.14, 6, 14, Math.PI);
const SHARED_GLINT_MAT = new THREE.MeshBasicMaterial({ color: 0xfffef8 });
const SHARED_HAPPY_ARC_MAT = new THREE.MeshBasicMaterial({ color: 0x1b1522 });
const SHARED_EYE_LASH_MAT = new THREE.MeshStandardMaterial({
  color: 0x181122,
  roughness: 0.38,
  metalness: 0.05,
});
const SHARED_BLUSH_GEO = new THREE.SphereGeometry(0.34, 8, 6);
const SHARED_BLUSH_MAT = new THREE.MeshBasicMaterial({
  color: 0xff8fa3,
  transparent: true,
  opacity: 0.34,
});
const SHARED_BUBBLE_GEO = new THREE.SphereGeometry(1, 12, 10);
const SHARED_BUBBLE_MAT = new THREE.MeshStandardMaterial({
  color: 0xe0f7ff,
  emissive: 0x7dd3fc,
  emissiveIntensity: 0.38,
  roughness: 0.06,
  metalness: 0.18,
  transparent: true,
  opacity: 0.52,
  depthWrite: false,
});

// Shared static creature detail materials (reused across all QQs for minimal VRAM & draw state)
const SHARED_NOSE_MAT = new THREE.MeshStandardMaterial({
  color: 0x1c1718,
  roughness: 0.12,
  metalness: 0.12,
});
const SHARED_PINK_NOSE_MAT = new THREE.MeshStandardMaterial({
  color: 0xf48da0,
  roughness: 0.16,
  metalness: 0.06,
});
const SHARED_INNER_EAR_MAT = new THREE.MeshStandardMaterial({
  color: 0xf7c1bb,
  roughness: 0.72,
  metalness: 0.02,
});
const SHARED_HORN_IVORY_MAT = new THREE.MeshStandardMaterial({
  color: 0xf5ebd2,
  roughness: 0.32,
  metalness: 0.12,
});
const SHARED_CAT_STAR_GLOW_MAT = new THREE.MeshStandardMaterial({
  color: 0xfef08a,
  emissive: 0xfacc15,
  emissiveIntensity: 0.98,
  roughness: 0.24,
});
const SHARED_MOSS_PATCH_MAT = new THREE.MeshStandardMaterial({
  color: 0x4c9455,
  roughness: 0.9,
  metalness: 0.02,
});
const SHARED_BONSAI_LEAF_MAT = new THREE.MeshStandardMaterial({
  color: 0x5fb866,
  roughness: 0.7,
  metalness: 0.02,
});
const SHARED_PANDA_LEAF_MAT = new THREE.MeshStandardMaterial({
  color: 0x4eb35d,
  emissive: 0x1e5c2c,
  emissiveIntensity: 0.2,
  roughness: 0.56,
  metalness: 0.02,
});
const SHARED_EUCALYPTUS_LEAF_MAT = new THREE.MeshStandardMaterial({
  color: 0x5c9a86,
  roughness: 0.58,
  metalness: 0.04,
  side: THREE.DoubleSide,
});
const SHARED_EUCALYPTUS_SILVER_MAT = new THREE.MeshStandardMaterial({
  color: 0x84baa8,
  roughness: 0.54,
  metalness: 0.04,
  side: THREE.DoubleSide,
});
const SHARED_GUM_BLOSSOM_MAT = new THREE.MeshStandardMaterial({
  color: 0xfef3c7,
  emissive: 0xf59e0b,
  emissiveIntensity: 0.34,
  roughness: 0.65,
});
const SHARED_STARFISH_MAT = new THREE.MeshStandardMaterial({
  color: 0xff8a5b,
  emissive: 0xd9480f,
  emissiveIntensity: 0.24,
  roughness: 0.38,
  metalness: 0.06,
});
const SHARED_CORAL_SPRIG_MAT = new THREE.MeshStandardMaterial({
  color: 0x38d9c0,
  emissive: 0x0d9488,
  emissiveIntensity: 0.36,
  roughness: 0.32,
  metalness: 0.08,
});
const SHARED_PEARL_SHELL_MAT = new THREE.MeshStandardMaterial({
  color: 0xfef1e8,
  emissive: 0x99f6e4,
  emissiveIntensity: 0.22,
  roughness: 0.18,
  metalness: 0.22,
});
const SHARED_KOALA_INNER_EAR_MAT = new THREE.MeshStandardMaterial({
  color: 0xc29fa3,
  roughness: 0.84,
  metalness: 0.02,
});
// Shared Legendary Solar-Ember Stag materials (Tail of Fire, royal antlers, gold hooves — zero per-frame allocations!)
const SHARED_FLAME_CORE_MAT = new THREE.MeshStandardMaterial({
  color: 0xfff8dc,
  emissive: 0xffe066,
  emissiveIntensity: 1.85,
  roughness: 0.14,
  metalness: 0.0,
});
const SHARED_FLAME_MID_MAT = new THREE.MeshStandardMaterial({
  color: 0xff941a,
  emissive: 0xff6200,
  emissiveIntensity: 1.5,
  roughness: 0.2,
  metalness: 0.0,
  transparent: true,
  opacity: 0.88,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const SHARED_FLAME_OUTER_MAT = new THREE.MeshStandardMaterial({
  color: 0xff3d14,
  emissive: 0xe62e00,
  emissiveIntensity: 1.35,
  roughness: 0.24,
  metalness: 0.0,
  transparent: true,
  opacity: 0.74,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const SHARED_FLAME_EMBER_MAT = new THREE.MeshStandardMaterial({
  color: 0xfff2a6,
  emissive: 0xff9f1c,
  emissiveIntensity: 1.9,
  roughness: 0.1,
  metalness: 0.0,
});
const SHARED_STAR_SPOT_MAT = new THREE.MeshStandardMaterial({
  color: 0xfff4c2,
  emissive: 0xf59e0b,
  emissiveIntensity: 0.72,
  roughness: 0.28,
  metalness: 0.08,
});
const SHARED_HOOF_GOLD_MAT = new THREE.MeshStandardMaterial({
  color: 0x6b4423,
  emissive: 0xd97706,
  emissiveIntensity: 0.28,
  roughness: 0.24,
  metalness: 0.58,
});
const SHARED_ANTLER_IVORY_MAT = new THREE.MeshStandardMaterial({
  color: 0xf5ebd6,
  emissive: 0x5c3e10,
  emissiveIntensity: 0.16,
  roughness: 0.32,
  metalness: 0.12,
});
// Shared Polar Bear QQ winter scarf & arctic detail materials
const SHARED_POLAR_SCARF_RED_MAT = new THREE.MeshStandardMaterial({
  color: 0xe11d48,
  emissive: 0x4c0519,
  emissiveIntensity: 0.14,
  roughness: 0.72,
  metalness: 0.02,
});
const SHARED_POLAR_SCARF_TEAL_MAT = new THREE.MeshStandardMaterial({
  color: 0x14b8a6,
  emissive: 0x0f766e,
  emissiveIntensity: 0.16,
  roughness: 0.72,
  metalness: 0.02,
});
const SHARED_POLAR_ICE_GEM_MAT = new THREE.MeshStandardMaterial({
  color: 0xbaf2ff,
  emissive: 0x38bdf8,
  emissiveIntensity: 0.82,
  roughness: 0.12,
  metalness: 0.2,
});
const SHARED_POLAR_PAW_PAD_MAT = new THREE.MeshStandardMaterial({
  color: 0x2a3340,
  roughness: 0.56,
  metalness: 0.04,
});
const SHARED_POLAR_INNER_EAR_MAT = new THREE.MeshStandardMaterial({
  color: 0xcfe2f2,
  roughness: 0.78,
  metalness: 0.02,
});

/**
 * Shared sculpted curved teardrop Australian eucalyptus leaf geometry (zero per-leaf buffer dupes!).
 */
const SHARED_EUCALYPTUS_LEAF_GEO = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.055, 0.035, 0.068, 0.14, 0, 0.23);
  shape.bezierCurveTo(-0.068, 0.14, -0.055, 0.035, 0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 1,
    curveSegments: 8,
  });
  // Add gentle natural leaf cup & downward arch along the blade length
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, y / 0.23));
    const archZ = -t * t * 0.042 + Math.abs(x) * 0.18;
    pos.setZ(i, z + archZ);
  }
  geo.computeVertexNormals();
  return geo;
})();

/**
 * Shared sculpted 5-point plump tidepool starfish charm geometry (cradled by QQ Octopus!).
 */
const SHARED_STARFISH_GEO = (() => {
  const shape = new THREE.Shape();
  const points = 5;
  const rOut = 0.095;
  const rIn = 0.042;
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? rOut : rIn;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
})();

/**
 * Shared high-poly beveled teardrop Pangolin armor shield-scale geometry (~280 smooth tris, zero blocky facets!):
 * - Smooth Bezier artichoke-petal silhouette with 3-segment rounded bevels
 * - Transverse carapace arch + subtle longitudinal dorsal keel + natural downward distal scoop
 * - Planar [0..1] UVs so `qqPangolinCrystalMap` & `qqPangolinCrystalNormal` project chevron crystal bands cleanly!
 */
const SHARED_PANGOLIN_SCALE_GEO = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.068, 0.008, 0.105, 0.065, 0.088, 0.135);
  shape.bezierCurveTo(0.068, 0.205, 0.026, 0.255, 0, 0.275);
  shape.bezierCurveTo(-0.026, 0.255, -0.068, 0.205, -0.088, 0.135);
  shape.bezierCurveTo(-0.105, 0.065, -0.068, 0.008, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.007,
    bevelSegments: 3,
    curveSegments: 14,
  });

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, y / 0.275));
    const lat = x / 0.105;
    // Author directly in horizontal dorsal shingle space:
    // - width along X, length backward along +Z (0..0.275), convex beveled jewel keel facing UP (+Y)!
    const crossArch = -lat * lat * 0.03;
    const keel = (1 - Math.min(1, Math.abs(lat) * 1.35)) * Math.sin(t * Math.PI) * 0.016;
    const lengthDrop = -t * t * 0.028;
    const thicknessY = z - 0.008 + crossArch + keel + lengthDrop;
    pos.setXYZ(i, x, thicknessY, y);
    uv.setXY(i, Math.max(0.01, Math.min(0.99, 0.5 + lat * 0.48)), Math.max(0.01, Math.min(0.99, t)));
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
})();

/**
 * Builds a smooth, cambered high-poly scalloped chiropteran bat-wing membrane mesh (right-side +X;
 * mirror X scale `-1` or negative side vertex X for left wing — here parameterized for +X with DoubleSide!).
 */
function createSculptedBatMembraneGeometry(isOuterHand: boolean): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  if (!isOuterHand) {
    // Inner Plagiopatagium: shoulder (0, 0.08) -> wrist (0.30, 0.16) -> trailing ankle (0.03, -0.18)
    shape.moveTo(0, 0.08);
    shape.bezierCurveTo(0.11, 0.15, 0.22, 0.18, 0.30, 0.15);
    shape.lineTo(0.28, -0.09);
    // Deep graceful chiropteran scalloped trailing edge bay
    shape.bezierCurveTo(0.20, -0.03, 0.11, -0.06, 0.03, -0.17);
    shape.bezierCurveTo(0.01, -0.08, 0.0, 0.0, 0, 0.08);
  } else {
    // Outer Dactylopatagium (Hand-Wing): wrist (0, 0.15) -> wingtip (0.48, 0.03) -> 3 scalloped finger bays back to (0, -0.09)
    shape.moveTo(0, 0.15);
    shape.bezierCurveTo(0.16, 0.17, 0.34, 0.12, 0.48, 0.02);
    // Scallop bay 1 (between 3rd & 4th digit)
    shape.bezierCurveTo(0.40, -0.02, 0.35, -0.06, 0.33, -0.13);
    // Scallop bay 2 (between 4th & 5th digit)
    shape.bezierCurveTo(0.25, -0.06, 0.19, -0.08, 0.15, -0.15);
    // Scallop bay 3 (back to inner wrist margin)
    shape.bezierCurveTo(0.09, -0.08, 0.04, -0.07, 0, -0.09);
    shape.lineTo(0, 0.15);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.006,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.0025,
    bevelSegments: 2,
    curveSegments: 18,
  });

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const span = isOuterHand ? 0.48 : 0.30;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = Math.max(0, Math.min(1, x / span));
    const v = Math.max(0, Math.min(1, (y + 0.18) / 0.36));
    // Natural aerodynamic bat-wing camber billow (+Z forward/upward cup!)
    const camber = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * (isOuterHand ? 0.038 : 0.028);
    const sweepBack = u * u * (isOuterHand ? 0.055 : 0.02);
    pos.setZ(i, z - camber + sweepBack);
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

const SHARED_BAT_INNER_MEMBRANE_GEO = createSculptedBatMembraneGeometry(false);
const SHARED_BAT_OUTER_MEMBRANE_GEO = createSculptedBatMembraneGeometry(true);

/**
 * Shared high-poly concave spoon-cupped Echo-Bat ear pinna with 4 delicate transverse acoustic pleats
 * (replaces blocky ConeGeometry with an organic curved 22x18 mammalian shell!).
 */
const SHARED_BAT_CUPPED_EAR_GEO = (() => {
  const segU = 22;
  const segV = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = ear base on skull, 1 = rounded ear apex
    // Tear-spoon width profile: narrow base -> wide rounded mid-pinna -> soft rounded apex
    const widthProfile = Math.sin(Math.pow(v, 0.72) * Math.PI) * (1 - 0.15 * v);
    const halfW = 0.022 + 0.095 * widthProfile;
    const y = v * 0.33;
    // Gentle backward & outward organic ear sweep + acoustic transverse pleat ripples
    const pleat = Math.sin(v * Math.PI * 7.0) * 0.0045 * Math.sin(v * Math.PI);

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // -1..+1 across concave front opening + closed back shell
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const x = cosT * halfW;
      // Front face (sinT < 0 -> -Z) is deeply concave spoon-cupped; back face (+Z) is smoothly convex!
      let z: number;
      if (sinT < 0) {
        // Concave inner ear bowl facing forward (-Z)
        const cupDepth = 0.036 * widthProfile;
        z = -sinT * cupDepth * 0.55 - 0.012 * widthProfile + pleat;
      } else {
        // Rounded outer back of ear (+Z)
        z = sinT * (0.034 * widthProfile + 0.01) + pleat * 0.5;
      }
      z += v * v * 0.028;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = (iv + 1) * stride + iu;
      const c = (iv + 1) * stride + (iu + 1);
      const d = iv * stride + (iu + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
})();

/**
 * Builds a smoothly tapered organic tube mesh (tentacles, reptilian/mammal/aquatic tails)
 * along any 3D CatmullRomCurve3 with biological thick-base -> delicate-tip falloff,
 * optional mid-tail plush swell (`midBulge`), rounded closed tip & base caps (NEVER cut off!),
 * clean tangent-space UVs, and smooth vertex normals.
 */
export function createTaperedTubeGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegs: number,
  baseRadius: number,
  tipRadius: number,
  radialSegs = 10,
  taperExp = 0.78,
  midBulge = 0,
  uvLengthScale = 2.2,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const normalVec = new THREE.Vector3();
  const vert = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    curve.getPointAt(u, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    // Biological muscular base smoothly tapering to a graceful tip with optional bushy swell
    const r = Math.max(
      0.004,
      baseRadius * Math.pow(1 - u, taperExp) + tipRadius * u + Math.sin(u * Math.PI) * midBulge,
    );

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const theta = v * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      normalVec.set(
        cosT * N.x + sinT * B.x,
        cosT * N.y + sinT * B.y,
        cosT * N.z + sinT * B.z,
      ).normalize();

      vert.copy(pt).addScaledVector(normalVec, r);
      positions.push(vert.x, vert.y, vert.z);
      normals.push(normalVec.x, normalVec.y, normalVec.z);
      uvs.push(u * uvLengthScale, v);
    }
  }

  // Strictly outward CCW winding: (d - a) x (b - a) = B x T = +N!
  const ringStride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + (j + 1);
      const d = i * ringStride + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  // Closed rounded base cap (outward normal = -T)
  const baseCenterIdx = positions.length / 3;
  const startPt = curve.getPointAt(0);
  const startTan = curve.getTangentAt(0).normalize();
  const baseCap = startPt.clone().addScaledVector(startTan, -baseRadius * 0.5);
  positions.push(baseCap.x, baseCap.y, baseCap.z);
  normals.push(-startTan.x, -startTan.y, -startTan.z);
  uvs.push(0, 0.5);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(baseCenterIdx, j + 1, j);
  }

  // Smooth rounded tip cap vertex (outward normal = +T)
  const tipCenterIdx = positions.length / 3;
  const endPt = curve.getPointAt(1);
  const endTan = curve.getTangentAt(1).normalize();
  const tipCap = endPt.clone().addScaledVector(endTan, tipRadius * 1.35);
  positions.push(tipCap.x, tipCap.y, tipCap.z);
  normals.push(endTan.x, endTan.y, endTan.z);
  uvs.push(uvLengthScale, 0.5);

  const lastRingStart = tubularSegs * ringStride;
  for (let j = 0; j < radialSegs; j++) {
    indices.push(lastRingStart + j, lastRingStart + j + 1, tipCenterIdx);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const createTaperedTentacleGeometry = createTaperedTubeGeometry;

/**
 * Merges 2 staggered biological rows of sculpted graduated suction cups along a tentacle curve
 * into ONE single BufferGeometry (zero per-cup draw calls — 112 suckers across 8 tentacles in 8 meshes!).
 */
function createTentacleSuckerRowGeometry(
  curve: THREE.CatmullRomCurve3,
  baseRadius: number,
  tipRadius: number,
  pairs = 7,
): THREE.BufferGeometry {
  // Miniature concave suction-cup profile (LatheGeometry around +Y axis)
  const cupPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.75, 0.05),
    new THREE.Vector2(1.0, 0.42),
    new THREE.Vector2(0.95, 0.66),
    new THREE.Vector2(0.62, 0.72),
    new THREE.Vector2(0.45, 0.42),
    new THREE.Vector2(0.01, 0.36),
  ];
  const baseCup = new THREE.LatheGeometry(cupPts, 8);
  const bPos = baseCup.attributes.position as THREE.BufferAttribute;
  const bNorm = baseCup.attributes.normal as THREE.BufferAttribute;
  const bIdx = baseCup.index!;

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const down = new THREE.Vector3(0, -1, 0);
  const side = new THREE.Vector3();
  const ventral = new THREE.Vector3();
  const cupAxis = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const upAxis = new THREE.Vector3(0, 1, 0);
  const tmpV = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  let vertOffset = 0;

  for (let p = 0; p < pairs; p++) {
    for (let row = 0; row < 2; row++) {
      // Stagger left & right rows slightly along curve just like real octopus arms
      const t = 0.14 + (p / Math.max(1, pairs)) * 0.72 + (row === 1 ? 0.032 : 0);
      if (t >= 0.92) continue;
      curve.getPointAt(t, pt);
      curve.getTangentAt(t, tan).normalize();

      // Construct stable ventral-outward frame pointing gently downward/outward from tentacle belly
      side.crossVectors(tan, down);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      else side.normalize();
      ventral.crossVectors(side, tan).normalize();
      if (ventral.y > 0.25) ventral.negate();

      const armR = baseRadius * Math.pow(1 - t, 0.78) + tipRadius * t;
      const cupScale = armR * 0.44;
      const sSign = row === 0 ? -1 : 1;

      cupAxis.copy(ventral).addScaledVector(side, sSign * 0.46).normalize();
      q.setFromUnitVectors(upAxis, cupAxis);
      const center = pt.clone().addScaledVector(cupAxis, armR * 0.84);

      for (let vi = 0; vi < bPos.count; vi++) {
        tmpV.set(bPos.getX(vi) * cupScale, bPos.getY(vi) * cupScale, bPos.getZ(vi) * cupScale);
        tmpV.applyQuaternion(q).add(center);
        positions.push(tmpV.x, tmpV.y, tmpV.z);

        tmpN.set(bNorm.getX(vi), bNorm.getY(vi), bNorm.getZ(vi)).applyQuaternion(q).normalize();
        normals.push(tmpN.x, tmpN.y, tmpN.z);
      }

      for (let ii = 0; ii < bIdx.count; ii++) {
        indices.push(bIdx.getX(ii) + vertOffset);
      }
      vertOffset += bPos.count;
    }
  }

  baseCup.dispose();
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setIndex(indices);
  return merged;
}

interface CreatureMatOptions {
  color: THREE.ColorRepresentation;
  map?: THREE.Texture | null;
  roughnessMap?: THREE.Texture | null;
  normalMap?: THREE.Texture | null;
  normalScale?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveMap?: THREE.Texture | null;
  emissiveIntensity?: number;
  roughness: number;
  metalness?: number;
  transparent?: boolean;
  opacity?: number;
  depthWrite?: boolean;
  side?: THREE.Side;
  sheen?: number;
  sheenRoughness?: number;
  sheenColor?: THREE.ColorRepresentation;
  clearcoat?: number;
  clearcoatRoughness?: number;
  iridescence?: number;
  iridescenceIOR?: number;
}

/**
 * Factory for all tactile QQ materials:
 * - On desktop: MeshPhysicalMaterial with full sheen, clearcoat, iridescence + normal maps + backlit realism shader.
 * - On iPad/mobile (lightweightPbr): lean MeshStandardMaterial + normal maps + the exact same lightweight backlit rim/SSS shader!
 */
function createCreatureMaterial(
  mats: WorldMaterials,
  realism: Pick<
    QQMaterialRealismProfile,
    'rimStrength' | 'rimPower' | 'sssStrength' | 'sssColorHex' | 'verticalShadeStrength' | 'pearlGlowStrength'
  >,
  opts: CreatureMatOptions,
): THREE.MeshStandardMaterial {
  const normalScaleVec =
    opts.normalMap && opts.normalScale !== undefined
      ? new THREE.Vector2(opts.normalScale, opts.normalScale)
      : undefined;

  const baseParams: THREE.MeshStandardMaterialParameters = {
    color: opts.color,
    map: opts.map ?? null,
    roughnessMap: opts.roughnessMap ?? null,
    normalMap: opts.normalMap ?? null,
    emissive: opts.emissive ?? 0x000000,
    emissiveMap: opts.emissiveMap ?? null,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    roughness: opts.roughness,
    metalness: opts.metalness ?? 0.04,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1.0,
    depthWrite: opts.depthWrite ?? true,
    side: opts.side ?? THREE.FrontSide,
  };
  if (normalScaleVec !== undefined) {
    baseParams.normalScale = normalScaleVec;
  }

  let mat: THREE.MeshStandardMaterial;
  if (mats.lightweightPbr) {
    mat = new THREE.MeshStandardMaterial(baseParams);
  } else {
    const physParams: THREE.MeshPhysicalMaterialParameters = {
      ...baseParams,
      sheen: opts.sheen ?? 0,
      sheenRoughness: opts.sheenRoughness ?? 0.56,
      clearcoat: opts.clearcoat ?? 0,
      clearcoatRoughness: opts.clearcoatRoughness ?? 0.22,
      iridescence: opts.iridescence ?? 0,
      iridescenceIOR: opts.iridescenceIOR ?? 1.38,
    };
    if (opts.sheenColor !== undefined) {
      physParams.sheenColor = new THREE.Color(opts.sheenColor);
    }
    mat = new THREE.MeshPhysicalMaterial(physParams);
  }

  return applyQQRealismShader(mat, realism);
}

// Shared reusable natural-fantasy accessory geometries & materials (keeps draw calls & VRAM ultra-low on iPad)
const SHARED_LEAF_GEO = new THREE.SphereGeometry(1, 10, 8);
const SHARED_STEM_GEO = new THREE.CylinderGeometry(0.08, 0.12, 1, 6);
const SHARED_MUSHROOM_CAP_GEO = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62);
const SHARED_MUSHROOM_SPOT_GEO = new THREE.SphereGeometry(0.22, 7, 5);
const SHARED_PETAL_GEO = new THREE.SphereGeometry(1, 8, 6);
const SHARED_CRYSTAL_HORN_GEO = new THREE.OctahedronGeometry(1, 0);
const SHARED_DEWDROP_GEO = new THREE.SphereGeometry(1, 8, 6);

const SHARED_LEAF_CAP_MAT = new THREE.MeshStandardMaterial({
  color: 0x4ca65a,
  roughness: 0.68,
  metalness: 0.04,
});
const SHARED_LEAF_LIGHT_MAT = new THREE.MeshStandardMaterial({
  color: 0x73c96e,
  roughness: 0.64,
  metalness: 0.04,
});
const SHARED_MUSHROOM_RED_MAT = new THREE.MeshStandardMaterial({
  color: 0xc94a38,
  roughness: 0.42,
  metalness: 0.04,
});
const SHARED_MUSHROOM_CREAM_MAT = new THREE.MeshStandardMaterial({
  color: 0xfef3db,
  roughness: 0.72,
  metalness: 0.02,
});
const SHARED_FLOWER_GOLD_MAT = new THREE.MeshStandardMaterial({
  color: 0xfacc15,
  emissive: 0xd97706,
  emissiveIntensity: 0.35,
  roughness: 0.4,
});
const SHARED_FLOWER_PINK_MAT = new THREE.MeshStandardMaterial({
  color: 0xf9a8d4,
  roughness: 0.56,
});
const SHARED_FLOWER_WHITE_MAT = new THREE.MeshStandardMaterial({
  color: 0xfffbeb,
  roughness: 0.56,
});
const SHARED_FLOWER_BLUE_MAT = new THREE.MeshStandardMaterial({
  color: 0x93c5fd,
  roughness: 0.56,
});
const SHARED_DEWDROP_MAT = new THREE.MeshStandardMaterial({
  color: 0xe0f2fe,
  emissive: 0x38bdf8,
  emissiveIntensity: 0.5,
  roughness: 0.12,
  metalness: 0.1,
});

const ALL_SHARED_QQ_MODEL_RESOURCES: readonly unknown[] = [
  SHARED_EYE_CORNEA_GEO,
  SHARED_EYE_GLINT_MAIN_GEO,
  SHARED_EYE_GLINT_SUB_GEO,
  SHARED_EYE_LASH_GEO,
  SHARED_EYE_LID_GEO,
  SHARED_HAPPY_ARC_GEO,
  SHARED_GLINT_MAT,
  SHARED_HAPPY_ARC_MAT,
  SHARED_EYE_LASH_MAT,
  SHARED_BLUSH_GEO,
  SHARED_BLUSH_MAT,
  SHARED_BUBBLE_GEO,
  SHARED_BUBBLE_MAT,
  SHARED_NOSE_MAT,
  SHARED_PINK_NOSE_MAT,
  SHARED_INNER_EAR_MAT,
  SHARED_HORN_IVORY_MAT,
  SHARED_CAT_STAR_GLOW_MAT,
  SHARED_MOSS_PATCH_MAT,
  SHARED_BONSAI_LEAF_MAT,
  SHARED_PANDA_LEAF_MAT,
  SHARED_EUCALYPTUS_LEAF_MAT,
  SHARED_EUCALYPTUS_SILVER_MAT,
  SHARED_GUM_BLOSSOM_MAT,
  SHARED_STARFISH_MAT,
  SHARED_CORAL_SPRIG_MAT,
  SHARED_PEARL_SHELL_MAT,
  SHARED_KOALA_INNER_EAR_MAT,
  SHARED_FLAME_CORE_MAT,
  SHARED_FLAME_MID_MAT,
  SHARED_FLAME_OUTER_MAT,
  SHARED_FLAME_EMBER_MAT,
  SHARED_STAR_SPOT_MAT,
  SHARED_HOOF_GOLD_MAT,
  SHARED_ANTLER_IVORY_MAT,
  SHARED_POLAR_SCARF_RED_MAT,
  SHARED_POLAR_SCARF_TEAL_MAT,
  SHARED_POLAR_ICE_GEM_MAT,
  SHARED_POLAR_PAW_PAD_MAT,
  SHARED_POLAR_INNER_EAR_MAT,
  SHARED_EUCALYPTUS_LEAF_GEO,
  SHARED_STARFISH_GEO,
  SHARED_PANGOLIN_SCALE_GEO,
  SHARED_BAT_INNER_MEMBRANE_GEO,
  SHARED_BAT_OUTER_MEMBRANE_GEO,
  SHARED_BAT_CUPPED_EAR_GEO,
  SHARED_LEAF_GEO,
  SHARED_STEM_GEO,
  SHARED_MUSHROOM_CAP_GEO,
  SHARED_MUSHROOM_SPOT_GEO,
  SHARED_PETAL_GEO,
  SHARED_CRYSTAL_HORN_GEO,
  SHARED_DEWDROP_GEO,
  SHARED_LEAF_CAP_MAT,
  SHARED_LEAF_LIGHT_MAT,
  SHARED_MUSHROOM_RED_MAT,
  SHARED_MUSHROOM_CREAM_MAT,
  SHARED_FLOWER_GOLD_MAT,
  SHARED_FLOWER_PINK_MAT,
  SHARED_FLOWER_WHITE_MAT,
  SHARED_FLOWER_BLUE_MAT,
  SHARED_DEWDROP_MAT,
  ...getSharedQQAccessoryResources(),
];

const SHARED_QQ_RESOURCE_SET: ReadonlySet<unknown> = new Set(ALL_SHARED_QQ_MODEL_RESOURCES);

/**
 * Returns every module-level shared BufferGeometry and Material owned by `qqModels.ts`
 * so `clearWorld()` seed-reset disposal never frees resources reused across worlds.
 */
export function getSharedQQModelResources(): readonly unknown[] {
  return ALL_SHARED_QQ_MODEL_RESOURCES;
}

/**
 * Reusable natural leaf beret/cap accessory (used on QQ Cat).
 */
function attachLeafCap(parent: THREE.Object3D, y: number, z: number, scale = 1): THREE.Group {
  const cap = new THREE.Group();
  cap.position.set(0.02, y, z);
  cap.rotation.set(0.12, -0.18, -0.16);
  cap.scale.setScalar(scale);

  const mainLeaf = new THREE.Mesh(SHARED_LEAF_GEO, SHARED_LEAF_CAP_MAT);
  mainLeaf.scale.set(0.155, 0.036, 0.125);
  mainLeaf.castShadow = true;

  const sideLeaf = new THREE.Mesh(SHARED_LEAF_GEO, SHARED_LEAF_LIGHT_MAT);
  sideLeaf.scale.set(0.095, 0.026, 0.072);
  sideLeaf.position.set(-0.085, 0.018, 0.03);
  sideLeaf.rotation.set(0.2, 0.5, 0.25);

  const stem = new THREE.Mesh(SHARED_STEM_GEO, SHARED_LEAF_CAP_MAT);
  stem.scale.set(0.13, 0.095, 0.13);
  stem.position.set(0.01, 0.055, 0.015);
  stem.rotation.z = -0.32;

  const dew = new THREE.Mesh(SHARED_DEWDROP_GEO, SHARED_DEWDROP_MAT);
  dew.scale.setScalar(0.022);
  dew.position.set(0.07, 0.036, -0.045);

  cap.add(mainLeaf, sideLeaf, stem, dew);
  parent.add(cap);
  return cap;
}

/**
 * Reusable storybook red spotted mushroom cap "helmet" (used on QQ Crocodile & Moss Turtle).
 */
function attachMushroomHelmet(parent: THREE.Object3D, y: number, z: number, scale = 1): THREE.Group {
  const helm = new THREE.Group();
  helm.position.set(0, y, z);
  helm.rotation.x = 0.08;
  helm.scale.setScalar(scale);

  const stem = new THREE.Mesh(SHARED_STEM_GEO, SHARED_MUSHROOM_CREAM_MAT);
  stem.scale.set(0.42, 0.075, 0.42);
  stem.position.y = 0.02;

  const cap = new THREE.Mesh(SHARED_MUSHROOM_CAP_GEO, SHARED_MUSHROOM_RED_MAT);
  cap.scale.set(0.13, 0.105, 0.13);
  cap.position.y = 0.048;
  cap.castShadow = true;

  const gills = new THREE.Mesh(SHARED_LEAF_GEO, SHARED_MUSHROOM_CREAM_MAT);
  gills.scale.set(0.122, 0.016, 0.122);
  gills.position.y = 0.052;

  helm.add(stem, cap, gills);

  // Cute storybook cream spots across red cap
  const spots: [number, number, number, number][] = [
    [0, 0.145, -0.015, 0.14],
    [-0.078, 0.112, -0.045, 0.11],
    [0.08, 0.114, -0.035, 0.115],
    [-0.055, 0.115, 0.072, 0.1],
    [0.06, 0.118, 0.065, 0.105],
  ];
  for (const [sx, sy, sz, ss] of spots) {
    const sp = new THREE.Mesh(SHARED_MUSHROOM_SPOT_GEO, SHARED_MUSHROOM_CREAM_MAT);
    sp.scale.setScalar(ss);
    sp.position.set(sx, sy, sz);
    helm.add(sp);
  }

  parent.add(helm);
  return helm;
}

/**
 * Reusable woodland flower crown / floral wreath (used on Cloud Puff, Star Fawn, Fox Sprig, Moss Turtle).
 */
function attachFlowerCrown(
  parent: THREE.Object3D,
  y: number,
  z: number,
  radius: number,
  count = 6,
  tiltX = 0.1,
): THREE.Group {
  const crown = new THREE.Group();
  crown.position.set(0, y, z);
  crown.rotation.x = tiltX;

  const petalMats = [SHARED_FLOWER_WHITE_MAT, SHARED_FLOWER_PINK_MAT, SHARED_FLOWER_BLUE_MAT];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const fx = Math.cos(a) * radius;
    const fz = Math.sin(a) * radius;

    const leaf = new THREE.Mesh(SHARED_LEAF_GEO, SHARED_LEAF_CAP_MAT);
    leaf.scale.set(0.045, 0.014, 0.028);
    leaf.position.set(fx * 0.96, -0.008, fz * 0.96);
    leaf.rotation.y = -a + 0.4;
    crown.add(leaf);

    const blossom = new THREE.Group();
    blossom.position.set(fx, 0.012, fz);
    blossom.rotation.set(0.25 * Math.sin(a), -a, -0.25 * Math.cos(a));
    const pMat = petalMats[i % petalMats.length];
    for (let p = 0; p < 4; p++) {
      const pa = (p / 4) * Math.PI * 2;
      const petal = new THREE.Mesh(SHARED_PETAL_GEO, pMat);
      petal.scale.set(0.022, 0.012, 0.022);
      petal.position.set(Math.cos(pa) * 0.02, 0, Math.sin(pa) * 0.02);
      blossom.add(petal);
    }
    const center = new THREE.Mesh(SHARED_PETAL_GEO, SHARED_FLOWER_GOLD_MAT);
    center.scale.setScalar(0.016);
    center.position.y = 0.008;
    blossom.add(center);
    crown.add(blossom);
  }
  parent.add(crown);
  return crown;
}

/**
 * Reusable leafy woodland ruff collar (used on Fox Sprig).
 */
function attachLeafyRuff(parent: THREE.Object3D, y: number, z: number, radius: number): THREE.Group {
  const ruff = new THREE.Group();
  ruff.position.set(0, y, z);
  ruff.rotation.x = 0.34;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const leaf = new THREE.Mesh(SHARED_LEAF_GEO, i % 2 === 0 ? SHARED_LEAF_CAP_MAT : SHARED_LEAF_LIGHT_MAT);
    leaf.scale.set(0.048, 0.015, 0.088);
    leaf.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
    leaf.rotation.set(0.28, -a + Math.PI / 2, 0);
    ruff.add(leaf);
  }
  parent.add(ruff);
  return ruff;
}

/**
 * Reusable mystical crystal brow horns / tiara (used on Crystal Owl & Celestial Wyrm).
 */
function attachCrystalTiara(
  parent: THREE.Object3D,
  y: number,
  z: number,
  crystalMat: THREE.Material,
  accentMat: THREE.Material,
  scale = 1,
): THREE.Group {
  const tiara = new THREE.Group();
  tiara.position.set(0, y, z);
  tiara.scale.setScalar(scale);

  const centerShard = new THREE.Mesh(SHARED_CRYSTAL_HORN_GEO, crystalMat);
  centerShard.scale.set(0.032, 0.085, 0.026);
  centerShard.position.set(0, 0.055, -0.02);
  tiara.add(centerShard);

  [-1, 1].forEach((side) => {
    const sideHorn = new THREE.Mesh(SHARED_CRYSTAL_HORN_GEO, accentMat);
    sideHorn.scale.set(0.026, 0.072, 0.024);
    sideHorn.position.set(side * 0.068, 0.042, 0.005);
    sideHorn.rotation.z = side * -0.42;
    sideHorn.rotation.x = -0.18;
    tiara.add(sideHorn);
  });

  parent.add(tiara);
  return tiara;
}

/**
 * Builds an expressive, animated multi-layered animal eye pair:
 * - Fibrous painted radial iris (round or feline/reptile vertical slit) with glossy wet cornea
 * - Delicate sculpted upper lash/eyelid crease for Pixar-like warmth & crisp readability
 * - Movable iris + dual catchlights for curious gaze tracking & darting
 * - Smooth animated upper eyelid dome for natural blinking & peaceful sleep
 * - Toggleable "^ ^" happy crescent squint arcs + rosy cheek blush
 */
function buildSoulfulEyes(
  parent: THREE.Object3D,
  eyeSpacingX: number,
  eyeY: number,
  eyeZ: number,
  eyeRadius: number,
  irisHex: string,
  eyeDarkHex: string,
  browMat: THREE.Material,
  mats: WorldMaterials,
  forwardTilted = false,
  eyeStyle: 'round' | 'slit' = 'round',
): QQEyeRig {
  const scaledRadius = eyeRadius * 1.1;
  const corneaMat = mats.lightweightPbr
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(eyeDarkHex).multiplyScalar(0.28),
        roughness: 0.04,
        metalness: 0.14,
      })
    : new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(eyeDarkHex).multiplyScalar(0.28),
        roughness: 0.04,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
      });

  const irisTex = eyeStyle === 'slit' ? mats.qqIrisSlitMap : mats.qqIrisRoundMap;
  const irisColor = new THREE.Color(irisHex);
  const irisMat = mats.lightweightPbr
    ? new THREE.MeshStandardMaterial({
        color: irisColor,
        map: irisTex,
        emissive: irisColor,
        emissiveMap: irisTex,
        emissiveIntensity: 0.46,
        roughness: 0.06,
        metalness: 0.08,
      })
    : new THREE.MeshPhysicalMaterial({
        color: irisColor,
        map: irisTex,
        emissive: irisColor,
        emissiveMap: irisTex,
        emissiveIntensity: 0.48,
        roughness: 0.05,
        metalness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
      });

  const built: {
    openGroup: THREE.Group;
    pupilGroup: THREE.Group;
    happyArc: THREE.Mesh;
    lid: THREE.Mesh;
  }[] = [];

  [-1, 1].forEach((side) => {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * eyeSpacingX, eyeY, eyeZ);
    eyePivot.scale.setScalar(scaledRadius);
    if (!forwardTilted) {
      eyePivot.rotation.y = side * -0.22;
    }

    // Open eye sub-group (hidden during "^ ^" happy squint)
    const openGroup = new THREE.Group();
    const cornea = new THREE.Mesh(SHARED_EYE_CORNEA_GEO, corneaMat);

    // Concentric spherical textured iris + dual jewel catchlights facing -Z.
    // Rotating pupilGroup around (0,0,0) keeps every layer flush on the eyeball with zero clipping!
    const pupilGroup = new THREE.Group();
    const iris = new THREE.Mesh(SHARED_EYE_IRIS_GEO, irisMat);
    iris.rotation.x = -Math.PI / 2; // rotates +Y pole cleanly to -Z (front of eye), +Z -> +Y (up!)

    const glint1 = new THREE.Mesh(SHARED_EYE_GLINT_MAIN_GEO, SHARED_GLINT_MAT);
    glint1.scale.set(1.05, 1.05, 0.36);
    glint1.position.set(-0.24, 0.31, -0.97);
    const glint2 = new THREE.Mesh(SHARED_EYE_GLINT_SUB_GEO, SHARED_GLINT_MAT);
    glint2.scale.set(1, 1, 0.36);
    glint2.position.set(0.24, -0.22, -0.985);

    pupilGroup.add(iris, glint1, glint2);

    // Delicate dark upper eyelash / eye-socket framing arc for instant expressive depth
    const lashArc = new THREE.Mesh(SHARED_EYE_LASH_GEO, SHARED_EYE_LASH_MAT);
    lashArc.position.set(0, 0.08, -0.34);
    lashArc.rotation.z = 0.06 * Math.PI + side * -0.05;
    lashArc.scale.set(1.02, 0.96, 0.85);

    // Animated upper eyelid dome: starts hidden & tucked back (+0.48*PI toward +Z inside skull),
    // and sweeps smoothly DOWN over +Y -> -Z (-0.48*PI) only during blinks or sleep!
    const lid = new THREE.Mesh(SHARED_EYE_LID_GEO, browMat);
    lid.rotation.x = Math.PI * 0.48;
    lid.visible = false;
    openGroup.add(cornea, pupilGroup, lashArc, lid);

    // "^ ^" Happy crescent squint arc (visible when happy/partying/greeted!)
    const happyArc = new THREE.Mesh(SHARED_HAPPY_ARC_GEO, SHARED_HAPPY_ARC_MAT);
    happyArc.position.set(0, -0.04, -0.78);
    happyArc.visible = false;

    // Soft subtle storybook cheek blush beneath eye
    const blush = new THREE.Mesh(SHARED_BLUSH_GEO, SHARED_BLUSH_MAT);
    blush.scale.set(1.25, 0.65, 0.36);
    blush.position.set(side * 0.34, -1.02, -0.34);

    eyePivot.add(openGroup, happyArc, blush);
    parent.add(eyePivot);

    built.push({ openGroup, pupilGroup, happyArc, lid });
  });

  return {
    leftOpenGroup: built[0].openGroup,
    rightOpenGroup: built[1].openGroup,
    leftPupilGroup: built[0].pupilGroup,
    rightPupilGroup: built[1].pupilGroup,
    leftHappyArc: built[0].happyArc,
    rightHappyArc: built[1].happyArc,
    leftLid: built[0].lid,
    rightLid: built[1].lid,
  };
}

/**
 * Builds sculpted multi-feather or moth-veil wings (far more realistic than plain cones).
 */
function buildSculptedWingPair(
  style: 'feathered' | 'moth' | 'dragon',
  primaryMat: THREE.Material,
  accentMat: THREE.Material,
  scale = 1,
): [THREE.Group, THREE.Group] {
  const makeHalf = (side: -1 | 1): THREE.Group => {
    const wing = new THREE.Group();

    if (style === 'moth') {
      const fore = new THREE.Shape();
      fore.moveTo(0, 0);
      fore.bezierCurveTo(0.18, 0.22, 0.46, 0.24, 0.52, 0.04);
      fore.bezierCurveTo(0.46, -0.14, 0.2, -0.12, 0, -0.06);
      const foreGeo = new THREE.ExtrudeGeometry(fore, {
        depth: 0.025,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.01,
        bevelSegments: 2,
      });
      const foreMesh = new THREE.Mesh(foreGeo, accentMat);

      const hind = new THREE.Shape();
      hind.moveTo(0, -0.05);
      hind.bezierCurveTo(0.16, -0.04, 0.34, -0.14, 0.26, -0.34);
      hind.bezierCurveTo(0.16, -0.26, 0.05, -0.18, 0, -0.1);
      const hindGeo = new THREE.ExtrudeGeometry(hind, {
        depth: 0.02,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 1,
      });
      const hindMesh = new THREE.Mesh(hindGeo, primaryMat);
      wing.add(foreMesh, hindMesh);
    } else if (style === 'dragon') {
      const membrane = new THREE.Shape();
      membrane.moveTo(0, 0);
      membrane.lineTo(0.48, 0.28);
      membrane.quadraticCurveTo(0.42, 0.04, 0.56, -0.08);
      membrane.quadraticCurveTo(0.32, -0.14, 0.26, -0.28);
      membrane.quadraticCurveTo(0.12, -0.14, 0, -0.12);
      const memGeo = new THREE.ExtrudeGeometry(membrane, {
        depth: 0.02,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 1,
      });
      const memMesh = new THREE.Mesh(memGeo, accentMat);

      const sparCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0.01),
        new THREE.Vector3(0.24, 0.17, 0.01),
        new THREE.Vector3(0.48, 0.28, 0.01),
      ]);
      const spar = new THREE.Mesh(new THREE.TubeGeometry(sparCurve, 10, 0.022, 6, false), primaryMat);
      wing.add(memMesh, spar);
    } else {
      // Multi-layered avian feathers (3 staggered sculpted primary feathers + covert ridge)
      const featherShape = new THREE.Shape();
      featherShape.moveTo(0, 0);
      featherShape.quadraticCurveTo(0.22, 0.075, 0.44, 0.02);
      featherShape.quadraticCurveTo(0.25, -0.065, 0, -0.03);
      const fGeo = new THREE.ExtrudeGeometry(featherShape, {
        depth: 0.02,
        bevelEnabled: true,
        bevelThickness: 0.007,
        bevelSize: 0.007,
        bevelSegments: 1,
      });

      const layers = [
        { rotZ: 0.22, y: 0.04, s: 1.05, mat: primaryMat },
        { rotZ: -0.04, y: 0.0, s: 0.94, mat: accentMat },
        { rotZ: -0.28, y: -0.04, s: 0.8, mat: primaryMat },
      ];
      for (const l of layers) {
        const f = new THREE.Mesh(fGeo, l.mat);
        f.position.y = l.y;
        f.rotation.z = l.rotZ;
        f.scale.setScalar(l.s);
        wing.add(f);
      }
    }

    wing.scale.set(side * scale, scale, scale);
    return wing;
  };

  return [makeHalf(-1), makeHalf(1)];
}

/**
 * Builds sculpted branched organic antlers using TubeGeometry.
 */
function buildBranchedAntlers(parent: THREE.Object3D, y: number, z: number, mat: THREE.Material, tipMat: THREE.Material): void {
  [-1, 1].forEach((side) => {
    const mainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.08, y, z),
      new THREE.Vector3(side * 0.16, y + 0.16, z - 0.02),
      new THREE.Vector3(side * 0.24, y + 0.34, z + 0.03),
      new THREE.Vector3(side * 0.21, y + 0.48, z + 0.06),
    ]);
    const mainBranch = new THREE.Mesh(new THREE.TubeGeometry(mainCurve, 10, 0.017, 5, false), mat);

    const tineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.17, y + 0.2, z - 0.01),
      new THREE.Vector3(side * 0.26, y + 0.27, z - 0.08),
      new THREE.Vector3(side * 0.31, y + 0.36, z - 0.11),
    ]);
    const tine = new THREE.Mesh(new THREE.TubeGeometry(tineCurve, 8, 0.012, 5, false), mat);

    const bud = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), tipMat);
    bud.position.set(side * 0.21, y + 0.49, z + 0.06);

    parent.add(mainBranch, tine, bud);
  });
}

/**
 * Procedurally constructs a stunning, realistic 18–32 part QQ Creature from its DNA.
 * Every archetype has true anatomical silhouettes, organic PBR bump/sheen/iridescence materials,
 * soulful multi-layered eyes, articulated limbs, and expressive tails/wings.
 */
export function buildQQCreatureRig(qq: QQCreature, mats: WorldMaterials): QQVisualRig {
  const root = new THREE.Group();
  root.name = `QQ_${qq.dna.archetype}_${qq.id}`;
  const bodyGroup = new THREE.Group();
  bodyGroup.name = `QQ_Body_${qq.dna.archetype}`;
  const headGroup = new THREE.Group();
  headGroup.name = `QQ_Head_${qq.dna.archetype}`;
  // Slightly elevate scale so detailed anatomy reads crisply from third-person camera
  // (Octopus and Divine QQs are trimmed by 20% via computeQQVisualScale for harmonious proportions)
  const visualScale = computeQQVisualScale(qq.dna.archetype, qq.rarity, qq.dna.scale);
  bodyGroup.scale.setScalar(visualScale);
  root.add(bodyGroup);

  const arch = qq.dna.archetype;
  const divineFinish = qq.dna.divineFinish;
  const realism = getQQMaterialRealismProfile(arch, qq.rarity, divineFinish);
  const primaryColor = new THREE.Color(qq.dna.primaryColor);
  const secondaryColor = new THREE.Color(qq.dna.secondaryColor);
  const accentColor = new THREE.Color(qq.dna.accentColor);
  const darkTint = primaryColor.clone().multiplyScalar(0.42);

  const isFurredOrFeathered =
    arch === 'fox_sprig' ||
    arch === 'cloud_puff' ||
    arch === 'crystal_owl' ||
    arch === 'star_fawn' ||
    arch === 'hero_otter' ||
    arch === 'qq_cat' ||
    arch === 'qq_red_panda' ||
    arch === 'qq_polar_bear';
  const isGlassyPuffer = arch === 'qq_puffer' && !divineFinish;

  const coatNormalMap =
    arch === 'crystal_owl' || arch === 'divine_phoenix'
      ? mats.featherNormal
      : arch === 'celestial_wyrm' || arch === 'qq_puffer' || arch === 'qq_crocodile' || arch === 'qq_snake'
        ? mats.scaleNormal
        : arch === 'moss_turtle'
          ? mats.shellNormal
          : mats.furNormal;

  // Species-authentic tactile PBR materials with true tangent-space normal maps & shared
  // backlit rim + subsurface wrap shading (works on both desktop Physical and iPad Standard PBR!)
  const coatMat = createCreatureMaterial(mats, realism, {
    color: arch === 'qq_cat' && !divineFinish ? new THREE.Color(0xffffff) : primaryColor,
    map:
      arch === 'qq_cat' && !divineFinish
        ? mats.qqCatStarMap
        : isFurredOrFeathered && !divineFinish
          ? mats.qqVelvetFurMap
          : null,
    roughnessMap:
      isFurredOrFeathered && !divineFinish
        ? mats.qqVelvetRoughnessMap
        : arch === 'qq_crocodile' || arch === 'moss_turtle'
          ? mats.qqCrocScaleRoughnessMap
          : null,
    normalMap: coatNormalMap,
    normalScale: realism.normalScale,
    emissive:
      arch === 'qq_cat' && !divineFinish
        ? new THREE.Color(0xffe999)
        : isGlassyPuffer
          ? accentColor.clone().multiplyScalar(0.32)
          : new THREE.Color(0x000000),
    emissiveMap: arch === 'qq_cat' && !divineFinish ? mats.qqCatStarEmissiveMap : null,
    emissiveIntensity: arch === 'qq_cat' && !divineFinish ? 1.12 : isGlassyPuffer ? 0.3 : 0,
    roughness:
      isGlassyPuffer
        ? 0.1
        : arch === 'celestial_wyrm' || arch === 'divine_phoenix'
          ? 0.22
          : arch === 'moss_turtle' || arch === 'qq_crocodile'
            ? 0.4
            : 0.76,
    metalness:
      arch === 'celestial_wyrm'
        ? 0.26
        : arch === 'qq_crocodile'
          ? 0.3
          : arch === 'qq_puffer'
            ? 0.1
            : 0.04,
    transparent: isGlassyPuffer,
    opacity: isGlassyPuffer ? 0.8 : 1.0,
    sheen:
      arch === 'celestial_wyrm' || arch === 'moss_turtle' || arch === 'qq_crocodile'
        ? 0.22
        : arch === 'qq_puffer'
          ? 0.48
          : 0.92,
    sheenRoughness: 0.52,
    sheenColor: secondaryColor,
    iridescence:
      qq.rarity === 'divine' || arch === 'celestial_wyrm'
        ? 0.85
        : arch === 'qq_puffer'
          ? 0.82
          : qq.rarity === 'legendary'
            ? 0.44
            : 0.0,
    iridescenceIOR: 1.38,
    clearcoat:
      isGlassyPuffer
        ? 1.0
        : arch === 'celestial_wyrm' || arch === 'divine_phoenix'
          ? 0.8
          : arch === 'qq_crocodile'
            ? 0.62
            : 0.05,
    clearcoatRoughness: isGlassyPuffer ? 0.06 : 0.22,
  });

  const bellyMat = createCreatureMaterial(
    mats,
    { ...realism, rimStrength: realism.rimStrength * 0.82, pearlGlowStrength: realism.pearlGlowStrength * 0.5 },
    {
      color: secondaryColor,
      map: isFurredOrFeathered && !divineFinish ? mats.qqVelvetFurMap : null,
      roughnessMap: isFurredOrFeathered && !divineFinish ? mats.qqVelvetRoughnessMap : null,
      normalMap: mats.furNormal,
      normalScale: 0.52,
      roughness: 0.78,
      metalness: 0.02,
      sheen: 0.88,
      sheenRoughness: 0.58,
      sheenColor: 0xffffff,
    },
  );

  const accentMat = createCreatureMaterial(
    mats,
    { ...realism, rimStrength: realism.rimStrength * 0.68, sssStrength: realism.sssStrength * 0.5 },
    {
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: qq.rarity === 'divine' ? 0.76 : qq.rarity === 'legendary' ? 0.48 : 0.28,
      roughness: 0.24,
      metalness: 0.22,
      clearcoat: 0.68,
      transparent: arch === 'divine_phoenix' || arch === 'celestial_wyrm',
      opacity: arch === 'divine_phoenix' || arch === 'celestial_wyrm' ? 0.88 : 1.0,
    },
  );

  const setPhysicalFinish = (
    m: THREE.MeshStandardMaterial,
    clearcoat: number,
    iridescence: number,
    iridescenceIOR?: number,
  ) => {
    if (!mats.lightweightPbr && m instanceof THREE.MeshPhysicalMaterial) {
      m.clearcoat = clearcoat;
      m.iridescence = iridescence;
      if (iridescenceIOR !== undefined) m.iridescenceIOR = iridescenceIOR;
    }
  };

  if (divineFinish === 'gold') {
    coatMat.metalness = 0.68;
    coatMat.roughness = 0.22;
    coatMat.emissive.set('#b47b0c');
    coatMat.emissiveIntensity = 0.34;
    setPhysicalFinish(coatMat, 0.95, 0.25);
    bellyMat.metalness = 0.45;
    bellyMat.roughness = 0.28;
    bellyMat.emissive.set('#9c7014');
    bellyMat.emissiveIntensity = 0.22;
    accentMat.metalness = 0.78;
    accentMat.roughness = 0.16;
    accentMat.emissive.set('#f59e0b');
    accentMat.emissiveIntensity = 0.85;
  } else if (divineFinish === 'silver') {
    coatMat.metalness = 0.74;
    coatMat.roughness = 0.16;
    coatMat.emissive.set('#8aa8cc');
    coatMat.emissiveIntensity = 0.34;
    setPhysicalFinish(coatMat, 1.0, 0.35);
    bellyMat.metalness = 0.52;
    bellyMat.roughness = 0.2;
    bellyMat.emissive.set('#b9d4f2');
    bellyMat.emissiveIntensity = 0.26;
    accentMat.metalness = 0.65;
    accentMat.roughness = 0.14;
    accentMat.emissive.set('#38bdf8');
    accentMat.emissiveIntensity = 0.9;
  } else if (divineFinish === 'bronze') {
    coatMat.metalness = 0.66;
    coatMat.roughness = 0.26;
    coatMat.emissive.set('#7a3e12');
    coatMat.emissiveIntensity = 0.36;
    setPhysicalFinish(coatMat, 0.82, 0.22);
    bellyMat.metalness = 0.44;
    bellyMat.roughness = 0.32;
    bellyMat.emissive.set('#80471e');
    bellyMat.emissiveIntensity = 0.24;
    accentMat.metalness = 0.72;
    accentMat.roughness = 0.22;
    accentMat.emissive.set('#d97706');
    accentMat.emissiveIntensity = 0.78;
  } else if (divineFinish === 'fire') {
    coatMat.metalness = 0.16;
    coatMat.roughness = 0.28;
    coatMat.emissive.set('#ff3b00');
    coatMat.emissiveIntensity = 0.76;
    setPhysicalFinish(coatMat, 0.72, 0.15);
    bellyMat.metalness = 0.12;
    bellyMat.roughness = 0.3;
    bellyMat.emissive.set('#ff9900');
    bellyMat.emissiveIntensity = 0.52;
    accentMat.metalness = 0.15;
    accentMat.roughness = 0.2;
    accentMat.emissive.set('#ff6a00');
    accentMat.emissiveIntensity = 1.15;
  } else if (divineFinish === 'rainbow') {
    coatMat.metalness = 0.32;
    coatMat.roughness = 0.14;
    coatMat.emissive.set('#a855f7');
    coatMat.emissiveIntensity = 0.52;
    setPhysicalFinish(coatMat, 1.0, 1.0, 1.85);
    bellyMat.metalness = 0.24;
    bellyMat.roughness = 0.18;
    bellyMat.emissive.set('#22d3ee');
    bellyMat.emissiveIntensity = 0.42;
    setPhysicalFinish(bellyMat, 0.9, 1.0);
    accentMat.metalness = 0.3;
    accentMat.roughness = 0.14;
    accentMat.emissive.set('#facc15');
    accentMat.emissiveIntensity = 0.92;
    setPhysicalFinish(accentMat, 0.8, 1.0);
  }

  const darkExtremityMat = createCreatureMaterial(
    mats,
    { ...realism, rimStrength: realism.rimStrength * 0.65, pearlGlowStrength: 0 },
    {
      color: darkTint,
      normalMap: mats.furNormal,
      normalScale: 0.35,
      roughness: 0.54,
      metalness: 0.06,
    },
  );

  const noseMat = SHARED_NOSE_MAT;
  const innerEarMat = SHARED_INNER_EAR_MAT;
  const hornMat = SHARED_HORN_IVORY_MAT;

  const wings: THREE.Object3D[] = [];
  const legs: THREE.Object3D[] = [];
  const ears: THREE.Object3D[] = [];
  const tentacles: THREE.Object3D[] = [];
  const flamePlumes: THREE.Object3D[] = [];
  const flameEmbers: THREE.Object3D[] = [];
  const ambientOrbs: THREE.Object3D[] = [];
  const wingWrists: THREE.Object3D[] = [];
  let eyes: QQEyeRig | null = null;
  let capeMesh: THREE.Object3D | undefined;
  let innerGlowCore: THREE.Mesh | undefined;
  let tail: THREE.Object3D | null = null;
  let tailTip: THREE.Object3D | null = null;
  let throatSac: THREE.Mesh | null = null;
  let emissivePulseMat: THREE.MeshStandardMaterial | undefined;
  let haloMesh: THREE.Object3D | null = null;
  let haloHeightY = 1.05;

  // =========================================================================
  // ARCHETYPE 1: FOX SPRIG — Sleek Woodland Kit Fox with cupped ears & S-brush tail
  // =========================================================================
  if (arch === 'fox_sprig') {
    // Tapered organic Lathe torso
    const torsoPts = [
      new THREE.Vector2(0.01, -0.34),
      new THREE.Vector2(0.18, -0.26),
      new THREE.Vector2(0.24, -0.06),
      new THREE.Vector2(0.21, 0.14),
      new THREE.Vector2(0.25, 0.28),
      new THREE.Vector2(0.15, 0.38),
      new THREE.Vector2(0.01, 0.41),
    ];
    const torsoGeo = new THREE.LatheGeometry(torsoPts, 18);
    torsoGeo.rotateX(Math.PI / 2);
    const torso = new THREE.Mesh(torsoGeo, coatMat);
    torso.position.set(0, 0.34, 0.04);
    torso.castShadow = true;

    // Lush cream chest ruff & neck bridge
    const chestRuff = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), bellyMat);
    chestRuff.scale.set(0.95, 1.15, 0.85);
    chestRuff.position.set(0, 0.37, -0.18);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.22, 12), coatMat);
    neck.position.set(0, 0.47, -0.22);
    neck.rotation.x = 0.28;
    bodyGroup.add(torso, chestRuff, neck);

    // 4 Articulated fox legs (haunch + slender shin + dark sock paws)
    const legSpecs: [number, number, boolean][] = [
      [-0.13, -0.16, true],
      [0.13, -0.16, true],
      [-0.14, 0.22, false],
      [0.14, 0.22, false],
    ];
    for (const [lx, lz, isFront] of legSpecs) {
      const legGrp = new THREE.Group();
      legGrp.position.set(lx, 0.28, lz);
      const thigh = new THREE.Mesh(
        new THREE.CapsuleGeometry(isFront ? 0.055 : 0.072, 0.12, 6, 10),
        coatMat,
      );
      thigh.position.y = -0.05;
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.16, 8), darkExtremityMat);
      shin.position.set(0, -0.18, isFront ? -0.01 : 0.02);
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), darkExtremityMat);
      paw.scale.set(0.95, 0.65, 1.35);
      paw.position.set(0, -0.25, -0.02);
      legGrp.add(thigh, shin, paw);
      bodyGroup.add(legGrp);
      legs.push(legGrp);
    }

    // Head Group (articulated for curious head tilts)
    headGroup.position.set(0, 0.58, -0.28);
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 16), coatMat);
    cranium.scale.set(1.06, 0.92, 1.05);
    cranium.castShadow = true;
    const cheekFluffL = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), bellyMat);
    cheekFluffL.scale.set(1.25, 0.72, 0.9);
    cheekFluffL.position.set(-0.145, -0.04, -0.04);
    cheekFluffL.rotation.z = 0.25;
    const cheekFluffR = cheekFluffL.clone();
    cheekFluffR.position.x = 0.145;
    cheekFluffR.rotation.z = -0.25;

    // Smooth tapered fox muzzle + sculpted nose bridge + glossy black nose
    const muzzle = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.14, 8, 14), bellyMat);
    muzzle.rotation.x = Math.PI / 2 - 0.12;
    muzzle.scale.set(1.12, 1.0, 0.82);
    muzzle.position.set(0, -0.048, -0.21);
    const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.13, 8, 12), coatMat);
    bridge.rotation.x = Math.PI / 2 - 0.08;
    bridge.scale.set(1.0, 1.0, 0.72);
    bridge.position.set(0, -0.008, -0.195);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), noseMat);
    nose.scale.set(1.15, 0.85, 0.9);
    nose.position.set(0, -0.032, -0.325);

    // Sculpted double-layered curved fox ears (articulated for natural ear twitches)
    [-1, 1].forEach((side) => {
      const earGrp = new THREE.Group();
      earGrp.position.set(side * 0.12, 0.13, 0.02);
      earGrp.rotation.set(-0.12, side * -0.2, side * -0.26);
      earGrp.userData.baseRotZ = earGrp.rotation.z;
      const outer = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), coatMat);
      outer.scale.set(0.76, 1.55, 0.42);
      outer.position.y = 0.12;
      outer.castShadow = true;
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), innerEarMat);
      inner.scale.set(0.68, 1.42, 0.25);
      inner.position.set(0, 0.11, -0.025);
      const earTip = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), darkExtremityMat);
      earTip.scale.set(0.72, 1.35, 0.42);
      earTip.position.y = 0.235;
      earGrp.add(outer, inner, earTip);
      headGroup.add(earGrp);
      ears.push(earGrp);
    });

    // Natural woodland leafy ruff collar + tiny blossom tucked behind right ear
    attachLeafyRuff(bodyGroup, 0.47, -0.21, 0.155);
    attachFlowerCrown(headGroup, 0.155, -0.01, 0.125, 4, 0.14);

    eyes = buildSoulfulEyes(headGroup, 0.095, 0.03, -0.145, 0.044, qq.dna.accentColor, qq.dna.eyeColor, coatMat, mats, false, realism.eyeStyle);
    headGroup.add(cranium, cheekFluffL, cheekFluffR, muzzle, bridge, nose);
    bodyGroup.add(headGroup);

    // Sweeping S-curved bushy fox brush tail (smoothly swollen plush middle + snowy tapered tip!)
    const tailGrp = new THREE.Group();
    tailGrp.position.set(0, 0.34, 0.34);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.06, 0.22),
      new THREE.Vector3(0, 0.24, 0.36),
      new THREE.Vector3(0, 0.44, 0.32),
      new THREE.Vector3(0, 0.52, 0.28),
    ]);
    const tailBody = new THREE.Mesh(
      createTaperedTubeGeometry(tailCurve, 18, 0.072, 0.022, 12, 0.72, 0.056),
      coatMat,
    );
    tailBody.castShadow = true;
    const tailPlume = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), bellyMat);
    tailPlume.scale.set(0.85, 1.38, 0.88);
    tailPlume.position.set(0, 0.47, 0.3);
    tailGrp.add(tailBody, tailPlume);
    bodyGroup.add(tailGrp);
    tail = tailGrp;
    haloHeightY = 1.06;

    // =========================================================================
    // ARCHETYPE 2: CLOUD PUFF — Silken Alpine Moth-Lamb Spirit
    // =========================================================================
  } else if (arch === 'cloud_puff') {
    // Sculpted layered fleece body (organic wool billows, not a single sphere)
    const coreFleece = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 14), coatMat);
    coreFleece.scale.set(1.05, 0.9, 1.24);
    coreFleece.position.set(0, 0.34, 0.04);
    coreFleece.castShadow = true;
    bodyGroup.add(coreFleece);

    const woolOffsets: [number, number, number, number][] = [
      [-0.18, 0.38, -0.05, 0.14],
      [0.18, 0.38, -0.05, 0.14],
      [-0.16, 0.36, 0.18, 0.15],
      [0.16, 0.36, 0.18, 0.15],
      [0, 0.48, 0.08, 0.16],
      [0, 0.26, -0.14, 0.15],
    ];
    for (const [wx, wy, wz, wr] of woolOffsets) {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(wr, 10, 8), wy > 0.42 ? bellyMat : coatMat);
      tuft.position.set(wx, wy, wz);
      bodyGroup.add(tuft);
    }

    // 4 delicate tufted legs with tiny polished hooves
    [
      [-0.13, -0.14],
      [0.13, -0.14],
      [-0.14, 0.2],
      [0.14, 0.2],
    ].forEach(([lx, lz]) => {
      const legGrp = new THREE.Group();
      legGrp.position.set(lx, 0.22, lz);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.036, 0.16, 8), bellyMat);
      upper.position.y = -0.08;
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.06, 8), darkExtremityMat);
      hoof.position.y = -0.18;
      legGrp.add(upper, hoof);
      bodyGroup.add(legGrp);
      legs.push(legGrp);
    });

    // Head Group with lop velvet ears, tiny snout, and curled silk-moth antennae
    headGroup.position.set(0, 0.5, -0.26);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), bellyMat);
    face.scale.set(0.96, 0.94, 1.06);
    face.castShadow = true;
    const crownWool = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), coatMat);
    crownWool.scale.set(1.15, 0.72, 1.0);
    crownWool.position.set(0, 0.14, 0.02);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), innerEarMat);
    nose.position.set(0, -0.04, -0.17);

    // Drooping satin lop ears (articulated for gentle twitches) + glowing moth antennae tips
    [-1, 1].forEach((side) => {
      const earGrp = new THREE.Group();
      earGrp.position.set(side * 0.16, 0.03, 0.01);
      earGrp.rotation.z = side * -0.42;
      earGrp.userData.baseRotZ = earGrp.rotation.z;
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.16, 6, 10), coatMat);
      ear.scale.set(0.65, 1.0, 1.15);
      ear.position.set(side * 0.02, -0.05, 0);
      const earLining = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.12, 5, 8), innerEarMat);
      earLining.scale.set(0.4, 1.0, 0.9);
      earLining.position.set(side * 0.005, -0.06, -0.025);
      earGrp.add(ear, earLining);
      headGroup.add(earGrp);
      ears.push(earGrp);

      // Feathered silken curl antennae with glowing dew-pearl tips
      const antCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.06, 0.16, -0.04),
        new THREE.Vector3(side * 0.13, 0.27, -0.08),
        new THREE.Vector3(side * 0.19, 0.29, -0.03),
      ]);
      const ant = new THREE.Mesh(new THREE.TubeGeometry(antCurve, 10, 0.014, 6, false), accentMat);
      const antGlow = new THREE.Mesh(SHARED_DEWDROP_GEO, accentMat);
      antGlow.scale.setScalar(0.03);
      antGlow.position.set(side * 0.19, 0.29, -0.03);
      headGroup.add(ant, antGlow);
    });

    // Tiny meadow daisy/clover flower crown
    attachFlowerCrown(headGroup, 0.185, 0.0, 0.115, 6, 0.08);

    eyes = buildSoulfulEyes(headGroup, 0.085, 0.015, -0.135, 0.045, qq.dna.accentColor, qq.dna.eyeColor, coatMat, mats, false, realism.eyeStyle);
    headGroup.add(face, crownWool, nose);
    bodyGroup.add(headGroup);

    // Always give Cloud Puff delicate translucent silk-moth wings
    const [wL, wR] = buildSculptedWingPair('moth', coatMat, accentMat, 0.95);
    wL.position.set(-0.22, 0.42, 0.05);
    wR.position.set(0.22, 0.42, 0.05);
    bodyGroup.add(wL, wR);
    wings.push(wL, wR);

    const puffTail = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bellyMat);
    puffTail.position.set(0, 0.34, 0.38);
    bodyGroup.add(puffTail);
    tail = puffTail;
    haloHeightY = 0.98;

    // =========================================================================
    // ARCHETYPE 3: CRYSTAL OWL — Sculpted Forest Owl with facial disc & feathered wings
    // =========================================================================
  } else if (arch === 'crystal_owl') {
    const owlBodyPts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.16, 0.05),
      new THREE.Vector2(0.25, 0.22),
      new THREE.Vector2(0.23, 0.44),
      new THREE.Vector2(0.18, 0.56),
      new THREE.Vector2(0.01, 0.6),
    ];
    const owlTorso = new THREE.Mesh(new THREE.LatheGeometry(owlBodyPts, 18), coatMat);
    owlTorso.position.set(0, 0.11, 0.02);
    owlTorso.rotation.x = 0.12;
    owlTorso.castShadow = true;

    // Scalloped pale plumage breast bib
    const breast = new THREE.Mesh(new THREE.SphereGeometry(0.205, 14, 12), bellyMat);
    breast.scale.set(0.95, 1.18, 0.68);
    breast.position.set(0, 0.35, -0.11);
    bodyGroup.add(owlTorso, breast);

    // Articulated golden bird legs & perched talons
    [-0.1, 0.1].forEach((lx) => {
      const foot = new THREE.Group();
      foot.position.set(lx, 0.14, -0.02);
      const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.12, 7), hornMat);
      ankle.position.y = -0.06;
      foot.add(ankle);
      [-0.28, 0, 0.28].forEach((ang) => {
        const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.075, 4, 6), hornMat);
        toe.rotation.x = Math.PI / 2;
        toe.rotation.z = ang;
        toe.position.set(Math.sin(ang) * 0.03, -0.12, -0.045);
        foot.add(toe);
      });
      bodyGroup.add(foot);
      legs.push(foot);
    });

    // Owl Head with iconic heart-shaped facial disc, hooked raptor beak, & feathered ear tufts
    headGroup.position.set(0, 0.64, -0.03);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), coatMat);
    skull.scale.set(1.12, 0.94, 0.98);
    skull.castShadow = true;

    // Heart facial disc halves
    [-0.085, 0.085].forEach((fx) => {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.035, 16), bellyMat);
      disc.rotation.x = Math.PI / 2;
      disc.position.set(fx, -0.01, -0.175);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.014, 6, 16), darkExtremityMat);
      rim.position.set(fx, -0.01, -0.185);
      headGroup.add(disc, rim);
    });

    // Hooked golden raptor beak (smooth curved upper & lower bill)
    const beakTop = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.125, 14), hornMat);
    beakTop.rotation.x = -Math.PI / 2 + 0.35;
    beakTop.position.set(0, -0.055, -0.23);

    // Swept owl plumicorn feather tufts (articulated for expressive ear flicks) + crystal tiara
    [-1, 1].forEach((side) => {
      const tuftGrp = new THREE.Group();
      tuftGrp.position.set(side * 0.15, 0.145, -0.02);
      tuftGrp.rotation.set(-0.18, 0, side * -0.46);
      tuftGrp.userData.baseRotZ = tuftGrp.rotation.z;
      const tuft = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.14, 6, 12), accentMat);
      tuft.scale.set(0.85, 1.0, 0.48);
      tuft.position.y = 0.04;
      const tipCrystal = new THREE.Mesh(SHARED_CRYSTAL_HORN_GEO, mats.crystalShard);
      tipCrystal.scale.set(0.022, 0.042, 0.022);
      tipCrystal.position.y = 0.13;
      tuftGrp.add(tuft, tipCrystal);
      headGroup.add(tuftGrp);
      ears.push(tuftGrp);
    });

    attachCrystalTiara(headGroup, 0.145, -0.09, mats.crystalShard, accentMat, 1.05);

    eyes = buildSoulfulEyes(headGroup, 0.09, 0.01, -0.175, 0.054, '#f5b841', '#141414', darkExtremityMat, mats, true, realism.eyeStyle);
    headGroup.add(skull, beakTop);
    bodyGroup.add(headGroup);

    // Multi-layered avian feathered wings
    const [wL, wR] = buildSculptedWingPair('feathered', coatMat, accentMat, 1.12);
    wL.position.set(-0.22, 0.46, 0.04);
    wR.position.set(0.22, 0.46, 0.04);
    bodyGroup.add(wL, wR);
    wings.push(wL, wR);

    // Fanned smooth rounded tail feathers (5 overlapping plumes)
    const tailFan = new THREE.Group();
    tailFan.position.set(0, 0.16, 0.21);
    [-0.36, -0.18, 0, 0.18, 0.36].forEach((ang, idx) => {
      const tf = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.036, 0.18, 6, 10),
        idx % 2 === 0 ? darkExtremityMat : coatMat,
      );
      tf.scale.set(1.05, 1.0, 0.26);
      tf.position.set(Math.sin(ang) * 0.09, -0.03, 0.11);
      tf.rotation.set(Math.PI / 2 - 0.32, 0, -ang);
      tailFan.add(tf);
    });
    bodyGroup.add(tailFan);
    tail = tailFan;
    haloHeightY = 1.12;

    // =========================================================================
    // ARCHETYPE 4: MOSS TURTLE — Ancient Terrarium Tortoise with Scute Carapace & Bonsai Garden
    // =========================================================================
  } else if (arch === 'moss_turtle') {
    const carapaceMat = createCreatureMaterial(mats, realism, {
      color: accentColor.clone().lerp(new THREE.Color(0xffffff), 0.35),
      map: mats.qqShellPatternMap,
      roughnessMap: mats.qqCrocScaleRoughnessMap,
      normalMap: mats.shellNormal,
      normalScale: 0.95,
      roughness: 0.4,
      metalness: 0.18,
      clearcoat: 0.56,
      clearcoatRoughness: 0.22,
    });

    // Sculpted domed scute carapace + marginal rim plates + plastron belly
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      carapaceMat,
    );
    dome.scale.set(1.06, 0.92, 1.24);
    dome.position.set(0, 0.17, 0.04);
    dome.castShadow = true;

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 8, 18), darkExtremityMat);
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1.06, 1.22, 1.0);
    rim.position.set(0, 0.18, 0.04);

    const plastron = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.28, 0.1, 14), bellyMat);
    plastron.scale.set(1.02, 1.0, 1.18);
    plastron.position.set(0, 0.13, 0.04);

    // Smoothly domed organic scute ridges along shell spine
    for (let s = -1; s <= 1; s++) {
      const scute = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), carapaceMat);
      scute.scale.set(1.12, 0.34, 1.08);
      scute.position.set(0, 0.49 - Math.abs(s) * 0.055, 0.04 + s * 0.16);
      scute.rotation.x = s * 0.32;
      bodyGroup.add(scute);
    }

    // Miniature living botanical bonsai & glowing dew-blossom on top of shell
    const mossPatch = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 14, 10),
      SHARED_MOSS_PATCH_MAT,
    );
    mossPatch.scale.set(1.22, 0.32, 1.35);
    mossPatch.position.set(-0.04, 0.5, 0.06);

    const twigCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.02, 0.5, 0.06),
      new THREE.Vector3(-0.05, 0.64, 0.03),
      new THREE.Vector3(0.04, 0.74, -0.02),
    ]);
    const twig = new THREE.Mesh(new THREE.TubeGeometry(twigCurve, 10, 0.02, 8, false), mats.woodBark);
    const blossom = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), accentMat);
    blossom.position.set(0.04, 0.76, -0.02);
    [0, 1.25, 2.5, 3.8, 5.1].forEach((a) => {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), SHARED_BONSAI_LEAF_MAT);
      leaf.scale.set(1.35, 0.28, 0.78);
      leaf.position.set(-0.02 + Math.cos(a) * 0.085, 0.63 + (a % 0.05), 0.04 + Math.sin(a) * 0.085);
      leaf.rotation.set(Math.sin(a) * 0.42, -a, Math.cos(a) * 0.35);
      bodyGroup.add(leaf);
    });
    bodyGroup.add(dome, rim, plastron, mossPatch, twig, blossom);

    // 4 Sturdy wrinkled columnar tortoise legs with claws
    [
      [-0.25, -0.18],
      [0.25, -0.18],
      [-0.24, 0.24],
      [0.24, 0.24],
    ].forEach(([lx, lz]) => {
      const legGrp = new THREE.Group();
      legGrp.position.set(lx, 0.16, lz);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.085, 0.16, 10), coatMat);
      col.position.y = -0.08;
      col.castShadow = true;
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 5), hornMat);
        claw.rotation.x = -Math.PI / 2;
        claw.position.set(c * 0.028, -0.14, -0.08);
        legGrp.add(claw);
      }
      legGrp.add(col);
      bodyGroup.add(legGrp);
      legs.push(legGrp);
    });

    // Curved reptilian neck + sculpted gentle tortoise head
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.2, -0.3),
      new THREE.Vector3(0, 0.26, -0.42),
      new THREE.Vector3(0, 0.33, -0.49),
    ]);
    const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 10, 0.072, 10, false), coatMat);
    bodyGroup.add(neck);

    headGroup.position.set(0, 0.34, -0.52);
    const tHead = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), coatMat);
    tHead.scale.set(0.95, 0.82, 1.25);
    tHead.castShadow = true;
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), bellyMat);
    jaw.scale.set(0.9, 0.55, 1.15);
    jaw.position.set(0, -0.05, -0.03);
    // Tiny whimsical red toadstool & flower ring adorning the moss shell garden
    attachMushroomHelmet(bodyGroup, 0.47, 0.19, 0.72);
    attachFlowerCrown(bodyGroup, 0.505, 0.05, 0.18, 5, 0.04);

    eyes = buildSoulfulEyes(headGroup, 0.085, 0.03, -0.095, 0.038, '#84e8b4', qq.dna.eyeColor, coatMat, mats, false, realism.eyeStyle);
    headGroup.add(tHead, jaw);
    bodyGroup.add(headGroup);

    const stubTail = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.16, 7), coatMat);
    stubTail.rotation.x = Math.PI * 0.42;
    stubTail.position.set(0, 0.16, 0.48);
    bodyGroup.add(stubTail);
    tail = stubTail;
    haloHeightY = 1.02;

    // =========================================================================
    // ARCHETYPE 5: STAR FAWN — Legendary Solar-Ember Celestial Stag with Tail of Fire!
    // =========================================================================
  } else if (arch === 'star_fawn') {
    // Sculpted noble stag torso with proud deep chest, athletic tucked waist & rounded haunches
    const deerBodyPts = [
      new THREE.Vector2(0.008, -0.37),
      new THREE.Vector2(0.145, -0.32),
      new THREE.Vector2(0.205, -0.19),
      new THREE.Vector2(0.195, -0.02),
      new THREE.Vector2(0.182, 0.14),
      new THREE.Vector2(0.202, 0.27),
      new THREE.Vector2(0.142, 0.35),
      new THREE.Vector2(0.008, 0.39),
    ];
    const deerTorsoGeo = new THREE.LatheGeometry(deerBodyPts, 24);
    deerTorsoGeo.rotateX(Math.PI / 2);
    const deerTorso = new THREE.Mesh(deerTorsoGeo, coatMat);
    deerTorso.position.set(0, 0.48, 0.03);
    deerTorso.castShadow = true;

    // Luminous golden-amber constellation spots shimmering softly across flanks & shoulders
    const spotCoords: [number, number, number, number][] = [
      [-0.178, 0.57, 0.06, 1.05],
      [0.178, 0.57, 0.06, 1.05],
      [-0.184, 0.54, 0.19, 1.15],
      [0.184, 0.54, 0.19, 1.15],
      [-0.168, 0.58, 0.28, 0.85],
      [0.168, 0.58, 0.28, 0.85],
      [-0.172, 0.55, -0.08, 0.82],
      [0.172, 0.55, -0.08, 0.82],
      [-0.145, 0.61, 0.13, 0.72],
      [0.145, 0.61, 0.13, 0.72],
    ];
    const spotGeo = new THREE.SphereGeometry(0.024, 10, 8);
    for (const [sx, sy, sz, sc] of spotCoords) {
      const spot = new THREE.Mesh(spotGeo, SHARED_STAR_SPOT_MAT);
      spot.position.set(sx, sy, sz);
      spot.scale.set(0.65 * sc, 0.85 * sc, 1.15 * sc);
      bodyGroup.add(spot);
    }

    // Sculpted arched muscular stag neck tapering gracefully from chest into skull
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.50, -0.22),
      new THREE.Vector3(0, 0.67, -0.28),
      new THREE.Vector3(0, 0.81, -0.30),
    ]);
    const neck = new THREE.Mesh(
      createTaperedTubeGeometry(neckCurve, 14, 0.118, 0.072, 16, 0.72, 0.008),
      coatMat,
    );
    neck.castShadow = true;

    // Layered regal winter-reindeer plush chest & throat ruff
    const throatBib = new THREE.Mesh(new THREE.SphereGeometry(0.122, 16, 12), bellyMat);
    throatBib.scale.set(0.95, 1.38, 0.72);
    throatBib.position.set(0, 0.55, -0.27);

    const ruffTuftGeo = new THREE.SphereGeometry(0.062, 10, 8);
    const ruffSpecs: [number, number, number, number, number, number][] = [
      [0, 0.44, -0.34, 0.82, 1.45, 0.58],
      [-0.075, 0.50, -0.31, 0.72, 1.35, 0.55],
      [0.075, 0.50, -0.31, 0.72, 1.35, 0.55],
      [-0.105, 0.58, -0.26, 0.65, 1.18, 0.55],
      [0.105, 0.58, -0.26, 0.65, 1.18, 0.55],
    ];
    for (const [rx, ry, rz, sx, sy, sz] of ruffSpecs) {
      const tuft = new THREE.Mesh(ruffTuftGeo, bellyMat);
      tuft.position.set(rx, ry, rz);
      tuft.scale.set(sx, sy, sz);
      tuft.rotation.x = 0.24;
      bodyGroup.add(tuft);
    }

    // Regal golden sun-crest collar nestled above the plush chest ruff
    const collarRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.108, 0.013, 8, 22),
      mats.brassMetal,
    );
    collarRing.position.set(0, 0.64, -0.272);
    collarRing.rotation.x = Math.PI / 2 + 0.34;
    bodyGroup.add(collarRing);
    [-1, 0, 1].forEach((k) => {
      const gem = new THREE.Mesh(SHARED_CRYSTAL_HORN_GEO, SHARED_FLAME_CORE_MAT);
      const a = k * 0.46;
      gem.position.set(Math.sin(a) * 0.114, 0.618 - (k === 0 ? 0.012 : 0), -0.272 - Math.cos(a) * 0.11);
      gem.scale.set(0.018, 0.032, 0.014);
      bodyGroup.add(gem);
    });

    bodyGroup.add(deerTorso, neck, throatBib);

    // 4 Articulated sculpted stag legs with plush feathered fetlocks & burnished gold-ember cloven hooves
    const upperLegGeo = new THREE.CapsuleGeometry(0.052, 0.14, 8, 12);
    const jointGeo = new THREE.SphereGeometry(0.034, 10, 8);
    const cannonGeo = new THREE.CylinderGeometry(0.030, 0.021, 0.195, 12);
    const fetlockGeo = new THREE.ConeGeometry(0.035, 0.068, 10);
    const coronetGeo = new THREE.TorusGeometry(0.024, 0.0055, 6, 14);
    const hoofGeo = new THREE.CylinderGeometry(0.024, 0.036, 0.056, 12);
    const hoofToeGeo = new THREE.SphereGeometry(0.014, 8, 6);

    [
      [-0.115, -0.20],
      [0.115, -0.20],
      [-0.12, 0.25],
      [0.12, 0.25],
    ].forEach(([lx, lz]) => {
      const legGrp = new THREE.Group();
      legGrp.position.set(lx, 0.44, lz);

      const upper = new THREE.Mesh(upperLegGeo, coatMat);
      upper.position.y = -0.075;
      upper.castShadow = true;

      const joint = new THREE.Mesh(jointGeo, coatMat);
      joint.position.y = -0.165;

      const lower = new THREE.Mesh(cannonGeo, coatMat);
      lower.position.y = -0.27;
      lower.castShadow = true;

      const fetlock = new THREE.Mesh(fetlockGeo, bellyMat);
      fetlock.position.set(0, -0.355, 0.008);
      fetlock.rotation.x = 0.16;

      const coronet = new THREE.Mesh(coronetGeo, SHARED_FLAME_CORE_MAT);
      coronet.rotation.x = Math.PI / 2;
      coronet.position.y = -0.383;

      const hoof = new THREE.Mesh(hoofGeo, SHARED_HOOF_GOLD_MAT);
      hoof.position.y = -0.412;
      hoof.castShadow = true;

      const toeL = new THREE.Mesh(hoofToeGeo, SHARED_HOOF_GOLD_MAT);
      toeL.scale.set(0.85, 0.95, 1.2);
      toeL.position.set(-0.012, -0.425, -0.024);
      const toeR = new THREE.Mesh(hoofToeGeo, SHARED_HOOF_GOLD_MAT);
      toeR.scale.set(0.85, 0.95, 1.2);
      toeR.position.set(0.012, -0.425, -0.024);

      legGrp.add(upper, joint, lower, fetlock, coronet, hoof, toeL, toeR);
      bodyGroup.add(legGrp);
      legs.push(legGrp);
    });

    // Refined sculpted stag head + smooth anatomical tapered deer nose (ZERO boxy cylinder!)
    headGroup.position.set(0, 0.84, -0.31);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.148, 22, 18), coatMat);
    skull.scale.set(0.93, 0.9, 1.16);
    skull.castShadow = true;

    // Gentle cheek contours bridging cranium smoothly into the tapered muzzle
    const cheekGeo = new THREE.SphereGeometry(0.072, 12, 10);
    [-1, 1].forEach((side) => {
      const cheek = new THREE.Mesh(cheekGeo, coatMat);
      cheek.scale.set(0.76, 0.84, 1.12);
      cheek.position.set(side * 0.074, -0.028, -0.072);
      headGroup.add(cheek);
    });

    // Organic sloping nasal bridge & rounded tapered deer muzzle (seamless blend from forehead to nose tip!)
    const muzzleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.016, -0.04),
      new THREE.Vector3(0, -0.014, -0.148),
      new THREE.Vector3(0, -0.036, -0.242),
    ]);
    const muzzleBridge = new THREE.Mesh(
      createTaperedTubeGeometry(muzzleCurve, 14, 0.096, 0.044, 18, 0.72, 0.012),
      coatMat,
    );
    muzzleBridge.castShadow = true;

    // Velvety cream lower jawline & delicate twin deer muzzle-lip cushions
    const lowerJaw = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.092, 8, 14), bellyMat);
    lowerJaw.rotation.x = Math.PI / 2 - 0.16;
    lowerJaw.scale.set(0.95, 1.0, 0.72);
    lowerJaw.position.set(0, -0.064, -0.176);

    const lipPadGeo = new THREE.SphereGeometry(0.029, 12, 10);
    [-1, 1].forEach((side) => {
      const lip = new THREE.Mesh(lipPadGeo, bellyMat);
      lip.scale.set(0.94, 0.76, 1.05);
      lip.position.set(side * 0.023, -0.054, -0.242);
      headGroup.add(lip);
    });

    // Sculpted heart-shaped glossy deer rhinarium nose pad with subtle nostrils & wet highlight
    const noseGroup = new THREE.Group();
    const nosePad = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 14), noseMat);
    nosePad.scale.set(1.14, 0.82, 0.72);
    nosePad.position.set(0, -0.03, -0.285);
    const nosePhiltrum = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), noseMat);
    nosePhiltrum.scale.set(0.85, 1.0, 0.75);
    nosePhiltrum.position.set(0, -0.048, -0.282);
    const nostrilGeo = new THREE.SphereGeometry(0.0085, 8, 6);
    [-1, 1].forEach((side) => {
      const nostril = new THREE.Mesh(nostrilGeo, SHARED_EYE_LASH_MAT);
      nostril.scale.set(0.75, 1.15, 0.65);
      nostril.position.set(side * 0.019, -0.031, -0.301);
      noseGroup.add(nostril);
    });
    const noseGlint = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), SHARED_GLINT_MAT);
    noseGlint.position.set(-0.01, -0.02, -0.307);
    noseGroup.add(nosePad, nosePhiltrum, noseGlint);

    // Radiant golden star blaze on forehead
    const foreheadBlaze = new THREE.Mesh(SHARED_CRYSTAL_HORN_GEO, SHARED_STAR_SPOT_MAT);
    foreheadBlaze.scale.set(0.026, 0.042, 0.012);
    foreheadBlaze.position.set(0, 0.074, -0.142);
    foreheadBlaze.rotation.x = -0.38;

    // Graceful sculpted cupped stag ears with blush hollows
    const stagEarOutGeo = new THREE.SphereGeometry(0.092, 14, 12);
    const stagEarInGeo = new THREE.SphereGeometry(0.06, 10, 8);
    [-1, 1].forEach((side) => {
      const earGrp = new THREE.Group();
      earGrp.position.set(side * 0.132, 0.088, 0.028);
      earGrp.rotation.z = side * -0.52;
      earGrp.userData.baseRotZ = earGrp.rotation.z;
      const ear = new THREE.Mesh(stagEarOutGeo, coatMat);
      ear.scale.set(0.38, 1.55, 0.68);
      ear.position.y = 0.055;
      ear.castShadow = true;
      const earIn = new THREE.Mesh(stagEarInGeo, innerEarMat);
      earIn.scale.set(0.25, 1.24, 0.5);
      earIn.position.set(0, 0.05, -0.022);
      earGrp.add(ear, earIn);
      headGroup.add(earGrp);
      ears.push(earGrp);
    });

    // Royal 6-Point Tapered Celestial Stag Antlers crowned with glowing solar-flame buds!
    const pedicleGeo = new THREE.TorusGeometry(0.024, 0.0085, 8, 14);
    const antlerBudCoreGeo = new THREE.OctahedronGeometry(0.028, 1);
    const antlerBudHaloGeo = new THREE.OctahedronGeometry(0.042, 1);
    [-1, 1].forEach((side) => {
      const pedicle = new THREE.Mesh(pedicleGeo, SHARED_ANTLER_IVORY_MAT);
      pedicle.rotation.x = Math.PI / 2;
      pedicle.position.set(side * 0.068, 0.112, 0.012);
      headGroup.add(pedicle);

      const mainBeamCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.068, 0.112, 0.012),
        new THREE.Vector3(side * 0.155, 0.25, -0.015),
        new THREE.Vector3(side * 0.255, 0.43, 0.04),
        new THREE.Vector3(side * 0.205, 0.61, 0.075),
      ]);
      const mainBeam = new THREE.Mesh(
        createTaperedTubeGeometry(mainBeamCurve, 16, 0.023, 0.006, 10, 0.72),
        SHARED_ANTLER_IVORY_MAT,
      );
      mainBeam.castShadow = true;

      const browTineCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.125, 0.2, -0.008),
        new THREE.Vector3(side * 0.155, 0.24, -0.095),
        new THREE.Vector3(side * 0.135, 0.31, -0.145),
      ]);
      const browTine = new THREE.Mesh(
        createTaperedTubeGeometry(browTineCurve, 10, 0.014, 0.004, 8, 0.76),
        SHARED_ANTLER_IVORY_MAT,
      );

      const trezTineCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.215, 0.35, 0.015),
        new THREE.Vector3(side * 0.315, 0.41, -0.055),
        new THREE.Vector3(side * 0.355, 0.51, -0.085),
      ]);
      const trezTine = new THREE.Mesh(
        createTaperedTubeGeometry(trezTineCurve, 10, 0.015, 0.004, 8, 0.76),
        SHARED_ANTLER_IVORY_MAT,
      );

      const crownForkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.24, 0.48, 0.055),
        new THREE.Vector3(side * 0.165, 0.56, 0.025),
        new THREE.Vector3(side * 0.125, 0.64, 0.01),
      ]);
      const crownFork = new THREE.Mesh(
        createTaperedTubeGeometry(crownForkCurve, 10, 0.012, 0.004, 8, 0.76),
        SHARED_ANTLER_IVORY_MAT,
      );

      // Glowing solar-flame buds crowning the upper tips
      const tipLocations: [number, number, number, number][] = [
        [side * 0.205, 0.625, 0.075, 1.0],
        [side * 0.358, 0.522, -0.085, 0.78],
      ];
      for (const [tx, ty, tz, sc] of tipLocations) {
        const budCore = new THREE.Mesh(antlerBudCoreGeo, SHARED_FLAME_CORE_MAT);
        budCore.position.set(tx, ty, tz);
        budCore.scale.set(0.85 * sc, 1.45 * sc, 0.85 * sc);
        const budHalo = new THREE.Mesh(antlerBudHaloGeo, SHARED_FLAME_MID_MAT);
        budHalo.position.set(tx, ty + 0.008 * sc, tz);
        budHalo.scale.set(0.9 * sc, 1.55 * sc, 0.9 * sc);
        budHalo.renderOrder = 2;
        headGroup.add(budCore, budHalo);
      }

      headGroup.add(mainBeam, browTine, trezTine, crownFork);
    });

    eyes = buildSoulfulEyes(
      headGroup,
      0.098,
      0.026,
      -0.105,
      0.043,
      '#f59e0b',
      '#1c1208',
      coatMat,
      mats,
      false,
      realism.eyeStyle,
    );
    headGroup.add(skull, muzzleBridge, lowerJaw, noseGroup, foreheadBlaze);
    bodyGroup.add(headGroup);

    // =========================================================================
    // LEGENDARY TAIL OF FIRE — Volumetric Multi-Layer Animated Solar Flame Plume
    // =========================================================================
    const fireTailGroup = new THREE.Group();
    fireTailGroup.position.set(0, 0.5, 0.36);

    // Plush tapered fur tail root blending smoothly out of the stag's rump into incandescent fire
    const rootFurCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.01, -0.02),
      new THREE.Vector3(0, 0.03, 0.05),
      new THREE.Vector3(0, 0.07, 0.11),
    ]);
    const rootFur = new THREE.Mesh(
      createTaperedTubeGeometry(rootFurCurve, 8, 0.062, 0.034, 12, 0.72),
      bellyMat,
    );
    const emberHeart = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), SHARED_FLAME_CORE_MAT);
    emberHeart.position.set(0, 0.062, 0.092);
    fireTailGroup.add(rootFur, emberHeart);

    // 5 interwoven sculpting 3D flame tongues (white-gold inner core + molten amber mid + crimson-solar outer wisps)
    const flameSpecs: Array<{
      pts: THREE.Vector3[];
      baseR: number;
      tipR: number;
      midBulge: number;
      mat: THREE.Material;
      renderOrder: number;
    }> = [
      // Plume 0: Incandescent white-gold central roaring solar spine (opaque core)
      {
        pts: [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0.14, 0.21),
          new THREE.Vector3(0, 0.36, 0.32),
          new THREE.Vector3(0, 0.56, 0.24),
        ],
        baseR: 0.072,
        tipR: 0.006,
        midBulge: 0.036,
        mat: SHARED_FLAME_CORE_MAT,
        renderOrder: 1,
      },
      // Plume 1: Left swirling molten amber-orange flame ribbon
      {
        pts: [
          new THREE.Vector3(-0.01, 0, 0),
          new THREE.Vector3(-0.085, 0.16, 0.23),
          new THREE.Vector3(-0.115, 0.4, 0.41),
          new THREE.Vector3(-0.035, 0.65, 0.36),
        ],
        baseR: 0.064,
        tipR: 0.005,
        midBulge: 0.034,
        mat: SHARED_FLAME_MID_MAT,
        renderOrder: 2,
      },
      // Plume 2: Right counter-swirling molten amber-orange flame ribbon
      {
        pts: [
          new THREE.Vector3(0.01, 0, 0),
          new THREE.Vector3(0.085, 0.15, 0.22),
          new THREE.Vector3(0.118, 0.38, 0.42),
          new THREE.Vector3(0.04, 0.63, 0.38),
        ],
        baseR: 0.062,
        tipR: 0.005,
        midBulge: 0.032,
        mat: SHARED_FLAME_MID_MAT,
        renderOrder: 2,
      },
      // Plume 3: Towering outer crimson-solar crest flame lick
      {
        pts: [
          new THREE.Vector3(0, 0.02, 0.02),
          new THREE.Vector3(0.025, 0.24, 0.26),
          new THREE.Vector3(-0.048, 0.54, 0.47),
          new THREE.Vector3(0.018, 0.8, 0.4),
        ],
        baseR: 0.048,
        tipR: 0.004,
        midBulge: 0.026,
        mat: SHARED_FLAME_OUTER_MAT,
        renderOrder: 3,
      },
      // Plume 4: Sweeping lower trailing crimson-orange flame whip
      {
        pts: [
          new THREE.Vector3(0, -0.01, 0.04),
          new THREE.Vector3(-0.028, 0.08, 0.28),
          new THREE.Vector3(0.038, 0.24, 0.54),
          new THREE.Vector3(0.012, 0.46, 0.64),
        ],
        baseR: 0.046,
        tipR: 0.004,
        midBulge: 0.022,
        mat: SHARED_FLAME_OUTER_MAT,
        renderOrder: 3,
      },
    ];

    for (const fSpec of flameSpecs) {
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.05, 0.08);
      const curve = new THREE.CatmullRomCurve3(fSpec.pts);
      const plumeMesh = new THREE.Mesh(
        createTaperedTubeGeometry(curve, 16, fSpec.baseR, fSpec.tipR, 12, 0.78, fSpec.midBulge),
        fSpec.mat,
      );
      plumeMesh.renderOrder = fSpec.renderOrder;
      pivot.add(plumeMesh);
      fireTailGroup.add(pivot);
      flamePlumes.push(pivot);
    }

    // 6 glowing floating ember spark droplets continuously peeling off the fire tail
    const emberGeo = new THREE.OctahedronGeometry(0.022, 0);
    for (let eIdx = 0; eIdx < 6; eIdx++) {
      const ember = new THREE.Mesh(emberGeo, SHARED_FLAME_EMBER_MAT);
      ember.scale.set(0.85, 1.35, 0.85);
      ember.userData.phase = eIdx / 6;
      ember.userData.speed = 0.65 + (eIdx % 3) * 0.18;
      ember.userData.spreadX = ((eIdx % 2 === 0 ? 1 : -1) * (0.04 + (eIdx % 3) * 0.045));
      ember.userData.baseZ = 0.2 + (eIdx % 3) * 0.1;
      ember.userData.riseH = 0.62 + (eIdx % 2) * 0.24;
      fireTailGroup.add(ember);
      flameEmbers.push(ember);
    }

    bodyGroup.add(fireTailGroup);
    tail = fireTailGroup;
    haloHeightY = 1.6;

    // =========================================================================
    // ARCHETYPE 6: CELESTIAL WYRM — Sinuous Iridescent Eastern Cloud-Dragon
    // =========================================================================
  } else if (arch === 'celestial_wyrm') {
    // Flowing sinuous S-curved dragon torso tapering gracefully down to its tail tip!
    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.74, -0.28),
      new THREE.Vector3(0, 0.52, -0.06),
      new THREE.Vector3(0, 0.36, 0.16),
      new THREE.Vector3(0, 0.48, 0.38),
      new THREE.Vector3(0, 0.38, 0.58),
      new THREE.Vector3(0, 0.52, 0.76),
    ]);
    const dragonBody = new THREE.Mesh(
      createTaperedTubeGeometry(spineCurve, 28, 0.145, 0.032, 12, 0.82, 0.02),
      coatMat,
    );
    dragonBody.castShadow = true;
    bodyGroup.add(dragonBody);

    // 7 Smoothly sculpted iridescent dorsal crest fins running down the dragon's spine
    for (let i = 1; i <= 7; i++) {
      const t = i / 8;
      const pt = spineCurve.getPoint(t);
      const fin = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.11 - t * 0.04, 6, 10), accentMat);
      fin.scale.set(0.55, 1.15, 1.35);
      fin.position.set(pt.x, pt.y + 0.125, pt.z);
      fin.rotation.x = -0.45;
      bodyGroup.add(fin);
    }

    // Flowing silken neck mane plumes
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const plume = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.14, 6, 10), bellyMat);
      plume.position.set(Math.cos(a) * 0.12, 0.68 + Math.sin(a) * 0.08, -0.22);
      plume.rotation.set(0.68, 0, -a + Math.PI / 2);
      bodyGroup.add(plume);
    }

    // Sculpted Horned Dragon Head + Smooth Tapered Snout + Flowing Golden Barbel Whiskers
    headGroup.position.set(0, 0.78, -0.34);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 16), coatMat);
    skull.scale.set(0.96, 0.85, 1.25);
    skull.castShadow = true;
    const snout = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.14, 8, 14), coatMat);
    snout.rotation.x = Math.PI / 2;
    snout.scale.set(1.05, 1.0, 0.78);
    snout.position.set(0, -0.015, -0.19);
    const lowerJaw = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.12, 6, 12), bellyMat);
    lowerJaw.rotation.x = Math.PI / 2 + 0.08;
    lowerJaw.scale.set(1.0, 1.0, 0.65);
    lowerJaw.position.set(0, -0.055, -0.175);
    const crownGem = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), accentMat);
    crownGem.scale.set(0.85, 1.25, 0.7);
    crownGem.position.set(0, 0.135, -0.08);

    // Swept dragon horns + curling golden whiskers
    [-1, 1].forEach((side) => {
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.07, 0.11, 0.0),
        new THREE.Vector3(side * 0.14, 0.24, 0.1),
        new THREE.Vector3(side * 0.18, 0.34, 0.24),
      ]);
      const horn = new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 14, 0.02, 10, false), hornMat);
      headGroup.add(horn);

      const whiskerCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.07, -0.03, -0.25),
        new THREE.Vector3(side * 0.18, -0.08, -0.32),
        new THREE.Vector3(side * 0.28, 0.02, -0.24),
      ]);
      const whisker = new THREE.Mesh(new THREE.TubeGeometry(whiskerCurve, 14, 0.011, 8, false), accentMat);
      headGroup.add(whisker);
    });

    attachCrystalTiara(headGroup, 0.125, -0.05, mats.crystalShard, accentMat, 1.08);
    eyes = buildSoulfulEyes(headGroup, 0.092, 0.025, -0.14, 0.046, '#fef08a', '#162436', coatMat, mats, false, realism.eyeStyle);
    headGroup.add(skull, snout, lowerJaw, crownGem);
    bodyGroup.add(headGroup);

    // Sculpted dragon wings
    const [wL, wR] = buildSculptedWingPair('dragon', coatMat, accentMat, 1.15);
    wL.position.set(-0.14, 0.56, -0.04);
    wR.position.set(0.14, 0.56, -0.04);
    bodyGroup.add(wL, wR);
    wings.push(wL, wR);

    // Tail crystal tuft at tip of S-curve
    const tailTuft = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), accentMat);
    tailTuft.scale.set(0.75, 0.75, 1.45);
    tailTuft.position.set(0, 0.54, 0.78);
    bodyGroup.add(tailTuft);
    tail = tailTuft;
    haloHeightY = 1.24;

    // =========================================================================
    // ARCHETYPE 7: HERO OTTER — Sleek River Champion with Whiskers, Webbed Paws & Flowing Cape
    // =========================================================================
  } else if (arch === 'hero_otter') {
    const otterCoatMat = createCreatureMaterial(mats, realism, {
      color: primaryColor,
      map: mats.qqVelvetFurMap,
      roughnessMap: mats.qqVelvetRoughnessMap,
      normalMap: mats.furNormal,
      normalScale: 0.62,
      roughness: 0.54,
      metalness: 0.04,
      sheen: 0.88,
      sheenRoughness: 0.5,
      sheenColor: 0xd6b08c,
      clearcoat: 0.28,
      clearcoatRoughness: 0.3,
    });
    const capeMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.56, sssStrength: 0.18, pearlGlowStrength: 0 },
      {
        color: 0x0f766e, // Weathered sea-explorer deep teal canvas
        map: mats.qqVelvetFurMap,
        normalMap: mats.fabricNormal,
        normalScale: 0.45,
        roughness: 0.68,
        sheen: 0.72,
        sheenColor: 0x99f6e4,
        side: THREE.DoubleSide,
      },
    );
    const capeTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd99b43, // Warm weathered ochre stitched hem & satchel strap
      roughness: 0.62,
      metalness: 0.18,
    });

    // Sleek streamlined river-otter torso
    const otterPts = [
      new THREE.Vector2(0.01, -0.44),
      new THREE.Vector2(0.16, -0.34),
      new THREE.Vector2(0.22, -0.1),
      new THREE.Vector2(0.21, 0.16),
      new THREE.Vector2(0.15, 0.36),
      new THREE.Vector2(0.01, 0.44),
    ];
    const otterGeo = new THREE.LatheGeometry(otterPts, 18);
    otterGeo.rotateX(Math.PI / 2);
    const torso = new THREE.Mesh(otterGeo, otterCoatMat);
    torso.scale.set(1.0, 0.9, 1.08);
    torso.position.set(0, 0.31, 0.02);
    torso.castShadow = true;

    // Cream chest & chin bib + weathered leather explorer strap
    const bib = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), bellyMat);
    bib.scale.set(0.92, 0.78, 1.38);
    bib.position.set(0, 0.25, -0.12);

    // Flowing Weathered Explorer's Cape (drapes cleanly BACKWARD along +Z over shoulders & back!)
    const capePivot = new THREE.Group();
    capePivot.position.set(0, 0.525, -0.1);
    const capeShape = new THREE.Shape();
    capeShape.moveTo(-0.17, 0.0);
    capeShape.lineTo(0.17, 0.0);
    capeShape.quadraticCurveTo(0.28, -0.22, 0.25, -0.46);
    capeShape.lineTo(0.14, -0.52); // subtle weathered explorer notch
    capeShape.lineTo(0.07, -0.48);
    capeShape.quadraticCurveTo(0.0, -0.55, -0.12, -0.51);
    capeShape.lineTo(-0.24, -0.47);
    capeShape.quadraticCurveTo(-0.27, -0.22, -0.17, 0.0);
    const capeGeo = new THREE.ExtrudeGeometry(capeShape, { depth: 0.022, bevelEnabled: true, bevelSize: 0.007, bevelThickness: 0.007 });
    const cape = new THREE.Mesh(capeGeo, capeMat);
    // Negative PI/2 rotates the -Y cape length cleanly backward toward +Z just above the spine crest
    cape.rotation.x = -Math.PI / 2 + 0.08;
    cape.castShadow = true;

    // Weathered gold-ochre shoulder collar seated cleanly behind the neck
    const capeCollar = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.024, 8, 18, Math.PI * 1.15), capeTrimMat);
    capeCollar.rotation.set(Math.PI / 2 + 0.22, 0, -Math.PI * 0.075);
    capeCollar.position.set(0, -0.045, -0.05);
    capePivot.add(cape, capeCollar);
    capeMesh = capePivot;

    const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), mats.brassMetal);
    clasp.scale.set(1.1, 1.1, 0.5);
    clasp.position.set(0, 0.41, -0.27);

    bodyGroup.add(torso, bib, capePivot, clasp);

    // 4 Sturdy Webbed River-Otter Paws
    [
      [-0.14, -0.2],
      [0.14, -0.2],
      [-0.15, 0.24],
      [0.15, 0.24],
    ].forEach(([lx, lz]) => {
      const legGrp = new THREE.Group();
      legGrp.position.set(lx, 0.22, lz);
      const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.14, 6, 8), otterCoatMat);
      limb.position.y = -0.09;
      const webbedPaw = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), darkExtremityMat);
      webbedPaw.scale.set(1.22, 0.42, 1.48);
      webbedPaw.position.set(0, -0.19, -0.03);
      legGrp.add(limb, webbedPaw);
      bodyGroup.add(legGrp);
      legs.push(legGrp);
    });

    // Expressive River-Otter Head with Fuzzy Whiskered Muzzle, Twitching Rounded Ears & Explorer Band
    headGroup.position.set(0, 0.54, -0.36);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 14), otterCoatMat);
    skull.scale.set(1.12, 0.88, 1.02);
    skull.castShadow = true;

    // Wide rounded fuzzy otter cheek-muzzle pads + fuzzy cheek tufts
    [-1, 1].forEach((side) => {
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.074, 10, 8), bellyMat);
      pad.scale.set(1.18, 0.9, 0.96);
      pad.position.set(side * 0.066, -0.04, -0.162);
      const cheekTuft = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.1, 8), bellyMat);
      cheekTuft.rotation.z = side * -1.12;
      cheekTuft.position.set(side * 0.175, -0.045, -0.06);
      headGroup.add(pad, cheekTuft);
    });

    // Glossy black otter diamond nose
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), noseMat);
    nose.scale.set(1.25, 0.78, 0.85);
    nose.position.set(0, -0.015, -0.228);

    // Rounded little side otter ears (articulated) + 4 pairs of prominent fuzzy whiskers
    [-1, 1].forEach((side) => {
      const earGrp = new THREE.Group();
      earGrp.position.set(side * 0.175, 0.095, 0.02);
      earGrp.userData.baseRotZ = 0;
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), otterCoatMat);
      ear.scale.set(0.92, 0.92, 0.55);
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), innerEarMat);
      inner.position.set(0, 0, -0.025);
      earGrp.add(ear, inner);
      headGroup.add(earGrp);
      ears.push(earGrp);

      // 4 crisp fuzzy otter whiskers fanning out per cheek
      [-0.034, -0.012, 0.012, 0.034].forEach((wy, idx) => {
        const whisker = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0055, 0.0028, 0.24, 5),
          bellyMat,
        );
        whisker.rotation.z = Math.PI / 2 + side * (idx - 1.5) * 0.14;
        whisker.rotation.y = side * -0.16;
        whisker.position.set(side * 0.175, -0.04 + wy, -0.165);
        headGroup.add(whisker);
      });
    });

    // Explorer Crest Headband seated cleanly on upper forehead above eyes & inside ears (zero clipping!)
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.156, 0.021, 8, 18), capeMat);
    band.scale.set(1.08, 1.0, 1.0);
    band.rotation.x = Math.PI / 2 - 0.18;
    band.position.set(0, 0.096, -0.006);
    const crestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), mats.brassMetal);
    crestGem.position.set(0, 0.114, -0.156);

    eyes = buildSoulfulEyes(headGroup, 0.092, 0.024, -0.148, 0.044, '#38d9c0', '#16100b', otterCoatMat, mats, true, realism.eyeStyle);
    headGroup.add(skull, nose, band, crestGem);
    bodyGroup.add(headGroup);

    // Muscular, smoothly tapering river-otter rudder tail (closed sculpted tip — never cut off!)
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.28, 0.34),
      new THREE.Vector3(0, 0.22, 0.58),
      new THREE.Vector3(0, 0.26, 0.84),
      new THREE.Vector3(0, 0.35, 1.02),
    ]);
    const otterTail = new THREE.Mesh(
      createTaperedTubeGeometry(tailCurve, 18, 0.115, 0.016, 12, 0.86, 0.008),
      otterCoatMat,
    );
    otterTail.scale.set(1.0, 0.74, 1.0);
    otterTail.castShadow = true;
    bodyGroup.add(otterTail);
    tail = otterTail;
    haloHeightY = 1.08;

    // =========================================================================
    // ARCHETYPE 8: QQ CAT — Sleek Mystical Woodland Kitty with Whiskers, Collar Bell & S-Tail
    // =========================================================================
  } else if (arch === 'qq_cat') {
    const catBodyPts = [
      new THREE.Vector2(0.01, -0.34),
      new THREE.Vector2(0.16, -0.27),
      new THREE.Vector2(0.21, -0.06),
      new THREE.Vector2(0.19, 0.14),
      new THREE.Vector2(0.22, 0.28),
      new THREE.Vector2(0.14, 0.37),
      new THREE.Vector2(0.01, 0.4),
    ];
    const catTorsoGeo = new THREE.LatheGeometry(catBodyPts, 20);
    catTorsoGeo.rotateX(Math.PI / 2);
    const catTorso = new THREE.Mesh(catTorsoGeo, coatMat);
    catTorso.position.set(0, 0.34, 0.03);
    catTorso.castShadow = true;

    // Plush cream chest fluff + tabby saddle stripes + cute collar with brass bell
    const chestFluff = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), bellyMat);
    chestFluff.scale.set(0.95, 1.15, 0.75);
    chestFluff.position.set(0, 0.37, -0.17);

    const collarMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.42, sssStrength: 0.14, pearlGlowStrength: 0 },
      { color: 0x6b274b, roughness: 0.56, metalness: 0.08, sheen: 0.5 },
    );
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.024, 8, 20), collarMat);
    collar.rotation.x = Math.PI / 2 - 0.25;
    collar.position.set(0, 0.475, -0.2);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 12), mats.brassMetal);
    bell.position.set(0, 0.432, -0.322);
    const bellBand = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.006, 6, 14), mats.brassMetal);
    bellBand.rotation.x = Math.PI / 2;
    bellBand.position.set(0, 0.432, -0.322);
    const bellSlit = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), noseMat);
    bellSlit.position.set(0, 0.402, -0.345);
    bodyGroup.add(catTorso, chestFluff, collar, bell, bellBand, bellSlit);

    // Glowing golden crescent & star sigils adorning QQ Cat's lavender flanks & back
    const backCrescent = new THREE.Mesh(
      new THREE.TorusGeometry(0.056, 0.013, 6, 14, Math.PI * 1.25),
      SHARED_CAT_STAR_GLOW_MAT,
    );
    backCrescent.rotation.set(Math.PI / 2, 0, 0.4);
    backCrescent.position.set(0, 0.548, 0.04);
    const starLeft = new THREE.Mesh(SHARED_CRYSTAL_HORN_GEO, SHARED_CAT_STAR_GLOW_MAT);
    starLeft.scale.set(0.028, 0.012, 0.028);
    starLeft.position.set(-0.145, 0.45, 0.08);
    const starRight = new THREE.Mesh(SHARED_CRYSTAL_HORN_GEO, SHARED_CAT_STAR_GLOW_MAT);
    starRight.scale.set(0.028, 0.012, 0.028);
    starRight.position.set(0.145, 0.45, 0.08);
    bodyGroup.add(backCrescent, starLeft, starRight);

    // 4 Graceful feline legs with cream mitten paws
    [
      [-0.12, -0.17, true],
      [0.12, -0.17, true],
      [-0.13, 0.21, false],
      [0.13, 0.21, false],
    ].forEach(([lx, lz, isFront]) => {
      const legGrp = new THREE.Group();
      legGrp.position.set(lx as number, 0.29, lz as number);
      const upper = new THREE.Mesh(
        new THREE.CapsuleGeometry(isFront ? 0.048 : 0.062, 0.13, 6, 12),
        coatMat,
      );
      upper.position.y = -0.06;
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.033, 0.15, 10), coatMat);
      lower.position.set(0, -0.19, isFront ? -0.01 : 0.02);
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), bellyMat);
      paw.scale.set(0.98, 0.65, 1.25);
      paw.position.set(0, -0.265, -0.02);
      legGrp.add(upper, lower, paw);
      bodyGroup.add(legGrp);
      legs.push(legGrp);
    });

    // Rounded expressive feline head + plush muzzle pads + pink nose + whiskers + tall pointed cat ears
    headGroup.position.set(0, 0.59, -0.25);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), coatMat);
    skull.scale.set(1.12, 0.94, 0.98);
    skull.castShadow = true;

    // Luminous golden 4-point celestial forehead star (matching iconic QQ Cat concept art!)
    const browStar = new THREE.Mesh(SHARED_CRYSTAL_HORN_GEO, SHARED_CAT_STAR_GLOW_MAT);
    browStar.scale.set(0.028, 0.042, 0.012);
    browStar.position.set(0, 0.105, -0.175);
    headGroup.add(browStar);

    // Plush twin whisker pads, cute feline ":3" smile, fluffy cheek tufts & satin pink cat nose
    [-0.052, 0.052].forEach((mx) => {
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), bellyMat);
      pad.scale.set(1.16, 0.86, 0.84);
      pad.position.set(mx, -0.048, -0.178);
      const cheekTuft = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), coatMat);
      cheekTuft.scale.set(1.3, 0.72, 0.76);
      cheekTuft.position.set(mx * 3.15, -0.042, -0.045);
      cheekTuft.rotation.z = mx < 0 ? 0.24 : -0.24;
      headGroup.add(pad, cheekTuft);
    });
    const catSmileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.052, -0.068, -0.208),
      new THREE.Vector3(-0.025, -0.088, -0.218),
      new THREE.Vector3(0.0, -0.068, -0.222),
      new THREE.Vector3(0.025, -0.088, -0.218),
      new THREE.Vector3(0.052, -0.068, -0.208),
    ]);
    const catSmile = new THREE.Mesh(
      new THREE.TubeGeometry(catSmileCurve, 16, 0.0075, 6, false),
      SHARED_EYE_LASH_MAT,
    );
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.027, 10, 8), SHARED_PINK_NOSE_MAT);
    nose.scale.set(1.25, 0.82, 0.78);
    nose.position.set(0, -0.028, -0.222);

    // Softly sculpted curved feline ears with velvety pink interior & fluffy tufts + whiskers
    [-1, 1].forEach((side) => {
      const earGrp = new THREE.Group();
      earGrp.position.set(side * 0.135, 0.135, 0.0);
      earGrp.rotation.set(-0.1, side * -0.18, side * -0.3);
      earGrp.userData.baseRotZ = earGrp.rotation.z;
      const outer = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), coatMat);
      outer.scale.set(0.86, 1.48, 0.44);
      outer.position.y = 0.098;
      outer.castShadow = true;
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 10), innerEarMat);
      inner.scale.set(0.76, 1.32, 0.24);
      inner.position.set(0, 0.09, -0.024);
      // Soft ear-tip fluff + plush inner ear fuzz
      const tipTuft = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), bellyMat);
      tipTuft.scale.set(0.72, 1.55, 0.58);
      tipTuft.position.set(side * 0.008, 0.225, 0);
      tipTuft.rotation.z = side * -0.18;
      const baseFluff = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), bellyMat);
      baseFluff.scale.set(0.96, 0.72, 0.55);
      baseFluff.position.set(side * -0.02, 0.045, -0.038);
      earGrp.add(outer, inner, tipTuft, baseFluff);
      headGroup.add(earGrp);
      ears.push(earGrp);

      // 3 crisp whiskers per cheek
      [-0.02, 0, 0.02].forEach((wy, idx) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0025, 0.2, 6), bellyMat);
        w.rotation.z = Math.PI / 2 + side * (idx - 1) * 0.16;
        w.position.set(side * 0.165, -0.045 + wy, -0.165);
        headGroup.add(w);
      });
    });

    // Tiny natural woodland leaf cap perched jauntily on QQ Cat's head
    attachLeafCap(headGroup, 0.195, -0.015, 1.08);

    eyes = buildSoulfulEyes(
      headGroup,
      0.095,
      0.022,
      -0.165,
      0.052,
      '#fde047',
      '#241046',
      coatMat,
      mats,
      true,
      realism.eyeStyle,
    );
    headGroup.add(skull, nose, catSmile);
    bodyGroup.add(headGroup);

    // Lush, plush bushy S-curved feline plume tail with glowing lavender-white fur billows
    const catTailGrp = new THREE.Group();
    catTailGrp.position.set(0, 0.36, 0.32);
    const catTailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.14, 0.16),
      new THREE.Vector3(0, 0.36, 0.18),
      new THREE.Vector3(0, 0.54, 0.08),
      new THREE.Vector3(0, 0.62, 0.22),
    ]);
    const catTailTube = new THREE.Mesh(
      createTaperedTubeGeometry(catTailCurve, 20, 0.064, 0.024, 12, 0.76, 0.022),
      coatMat,
    );
    catTailTube.castShadow = true;
    catTailGrp.add(catTailTube);
    const tailPlumeSpecs: [number, number, boolean][] = [
      [0.28, 0.088, false],
      [0.52, 0.105, false],
      [0.74, 0.112, true],
      [0.92, 0.095, true],
      [1.0, 0.068, true],
    ];
    for (const [t, rad, isTip] of tailPlumeSpecs) {
      const pt = catTailCurve.getPoint(t);
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(rad, 12, 10),
        isTip ? bellyMat : coatMat,
      );
      puff.scale.set(0.95, 1.18, 1.08);
      puff.position.copy(pt);
      catTailGrp.add(puff);
    }
    bodyGroup.add(catTailGrp);
    tail = catTailGrp;
    haloHeightY = 1.08;

    // =========================================================================
    // ARCHETYPE 9: QQ PUFFERFISH — Buoyant Iridescent Orb Fish with Radial Spines & Flutter Fins
    // =========================================================================
  } else if (arch === 'qq_puffer') {
    const finMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.9, pearlGlowStrength: 0.65 },
      {
        color: accentColor.clone().lerp(new THREE.Color(0xe0f2fe), 0.38),
        emissive: accentColor,
        emissiveIntensity: 0.44,
        roughness: 0.14,
        metalness: 0.08,
        transparent: true,
        opacity: 0.72,
        clearcoat: 0.9,
        side: THREE.DoubleSide,
      },
    );
    const spineMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 1.05, pearlGlowStrength: 0.75 },
      {
        color: 0xf0fbff,
        emissive: accentColor.clone().lerp(new THREE.Color(0xffffff), 0.45),
        emissiveIntensity: 0.48,
        roughness: 0.12,
        metalness: 0.1,
        clearcoat: 0.95,
      },
    );
    const innerCoreMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.22,
      roughness: 0.22,
      transparent: true,
      opacity: 0.64,
    });

    // Plump buoyant glassy semi-translucent body with soft internal bioluminescent core
    const puffY = 0.48;
    coatMat.depthWrite = false;
    const orbBody = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 20), coatMat);
    orbBody.scale.set(1.06, 0.96, 1.12);
    orbBody.position.set(0, puffY, 0.0);
    orbBody.renderOrder = 2;
    orbBody.castShadow = true;

    // Soft glowing internal bioluminescent nucleus clearly visible through the glassy outer shell!
    const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.215, 16, 14), innerCoreMat);
    coreMesh.scale.set(1.04, 0.94, 1.08);
    coreMesh.position.set(0, puffY + 0.01, 0.0);
    coreMesh.renderOrder = 1;
    innerGlowCore = coreMesh;

    const heartPearl = new THREE.Mesh(
      new THREE.SphereGeometry(0.115, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92 }),
    );
    heartPearl.position.set(0, puffY + 0.02, -0.02);
    heartPearl.renderOrder = 1;

    // Smooth translucent pearlescent belly under-dome
    const pufferBellyMat = bellyMat.clone();
    pufferBellyMat.transparent = true;
    pufferBellyMat.opacity = 0.72;
    const bellyDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.312, 22, 14, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44),
      pufferBellyMat,
    );
    bellyDome.scale.set(1.04, 0.98, 1.1);
    bellyDome.position.set(0, puffY - 0.015, 0.0);
    bodyGroup.add(coreMesh, heartPearl, orbBody, bellyDome);

    // 26 Smooth radially-oriented pearl-tipped puffer spines distributed cleanly across the dorsal & side body
    const spineGeo = new THREE.ConeGeometry(0.025, 0.12, 10);
    spineGeo.translate(0, 0.058, 0);
    const upAxis = new THREE.Vector3(0, 1, 0);
    const dirVec = new THREE.Vector3();
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let s = 0; s < 30; s++) {
      const yNorm = 1 - (s / 29) * 1.45; // upper & mid sphere (skip very bottom)
      if (yNorm < -0.35) continue;
      const rRing = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
      const theta = goldenAngle * s;
      const nx = Math.cos(theta) * rRing;
      const ny = yNorm;
      const nz = Math.sin(theta) * rRing;
      // Leave clean face opening around front (-Z) for eyes & puckered lips
      if (nz < -0.58 && ny > -0.25 && ny < 0.45) continue;
      dirVec.set(nx, ny, nz).normalize();
      const spine = new THREE.Mesh(spineGeo, spineMat);
      spine.position.set(nx * 0.315, puffY + ny * 0.285, nz * 0.335);
      spine.quaternion.setFromUnitVectors(upAxis, dirVec);
      bodyGroup.add(spine);
    }

    // Articulated facial front (wide-set soulful eyes + adorable puckered "O" fish lips)
    headGroup.position.set(0, puffY, 0);
    const lipMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.52, pearlGlowStrength: 0 },
      {
        color: 0xf48da0,
        roughness: 0.18,
        clearcoat: 0.85,
      },
    );
    const lips = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.026, 12, 18), lipMat);
    lips.position.set(0, -0.045, -0.345);
    const lipInner = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), noseMat);
    lipInner.scale.set(1.0, 0.85, 0.5);
    lipInner.position.set(0, -0.045, -0.335);

    // Subtle raised glassy eye domes + wide-set luminous glossy ocean-blue eyes
    [-1, 1].forEach((side) => {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), coatMat);
      socket.position.set(side * 0.165, 0.085, -0.255);
      headGroup.add(socket);
    });
    eyes = buildSoulfulEyes(
      headGroup,
      0.17,
      0.09,
      -0.285,
      0.062,
      '#60a5fa',
      '#0b1428',
      coatMat,
      mats,
      false,
      realism.eyeStyle,
    );
    headGroup.add(lips, lipInner);
    bodyGroup.add(headGroup);

    // Translucent scalloped dorsal crest fin
    const dorsalShape = new THREE.Shape();
    dorsalShape.moveTo(0, 0);
    dorsalShape.quadraticCurveTo(0.06, 0.16, 0.18, 0.14);
    dorsalShape.quadraticCurveTo(0.24, 0.05, 0.2, -0.02);
    dorsalShape.lineTo(0, -0.02);
    const dorsalGeo = new THREE.ExtrudeGeometry(dorsalShape, { depth: 0.018, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006 });
    const dorsalFin = new THREE.Mesh(dorsalGeo, finMat);
    dorsalFin.rotation.y = Math.PI / 2;
    dorsalFin.position.set(-0.009, puffY + 0.28, -0.02);
    bodyGroup.add(dorsalFin);

    // Fluttering pectoral side fins with delicate luminous fin rays (wired into `wings` array!)
    const pecShape = new THREE.Shape();
    pecShape.moveTo(0, 0);
    pecShape.bezierCurveTo(0.08, 0.14, 0.24, 0.16, 0.26, 0.02);
    pecShape.bezierCurveTo(0.24, -0.12, 0.08, -0.1, 0, -0.04);
    const pecGeo = new THREE.ExtrudeGeometry(pecShape, { depth: 0.016, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005 });
    const rayGeo = new THREE.CylinderGeometry(0.005, 0.008, 0.2, 5);
    rayGeo.rotateZ(-Math.PI / 2);
    rayGeo.translate(0.11, 0, 0.008);
    [-1, 1].forEach((side) => {
      const finGrp = new THREE.Group();
      const finMesh = new THREE.Mesh(pecGeo, finMat);
      finGrp.add(finMesh);
      [-0.24, 0.0, 0.26].forEach((rz) => {
        const ray = new THREE.Mesh(rayGeo, spineMat);
        ray.rotation.z = rz;
        finGrp.add(ray);
      });
      finGrp.scale.set(side, 1, 1);
      finGrp.position.set(side * 0.32, puffY - 0.02, -0.04);
      bodyGroup.add(finGrp);
      wings.push(finGrp);
    });

    // Scalloped fanned caudal tail fin with delicate rays
    const tailShape = new THREE.Shape();
    tailShape.moveTo(0, 0);
    tailShape.bezierCurveTo(0.12, 0.16, 0.26, 0.22, 0.3, 0.1);
    tailShape.quadraticCurveTo(0.22, 0.0, 0.3, -0.1);
    tailShape.bezierCurveTo(0.26, -0.22, 0.12, -0.16, 0, 0);
    const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.02, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006 });
    const pufferTailGrp = new THREE.Group();
    pufferTailGrp.position.set(0, puffY, 0.33);
    const pufferTailMesh = new THREE.Mesh(tailGeo, finMat);
    pufferTailMesh.rotation.y = -Math.PI / 2;
    pufferTailMesh.position.x = 0.01;
    pufferTailGrp.add(pufferTailMesh);
    [-0.3, 0, 0.3].forEach((rx) => {
      const ray = new THREE.Mesh(rayGeo, spineMat);
      ray.rotation.y = -Math.PI / 2;
      ray.rotation.x = rx;
      pufferTailGrp.add(ray);
    });
    bodyGroup.add(pufferTailGrp);
    tail = pufferTailGrp;

    // 6 Orbiting translucent glossy water bubbles floating around QQ Pufferfish (shared geometry & material!)
    const bubbleSpecs: [number, number, number, number, number][] = [
      [0.4, 0.56, 0.86, 0.048, 1.8],
      [1.45, 0.62, 0.64, 0.036, 2.2],
      [2.5, 0.54, 0.92, 0.042, 1.6],
      [3.65, 0.58, 0.56, 0.03, 2.5],
      [4.75, 0.6, 0.82, 0.052, 1.9],
      [5.7, 0.52, 0.42, 0.034, 2.3],
    ];
    for (const [bAng, bRad, bY, bSize, bSpeed] of bubbleSpecs) {
      const bubble = new THREE.Mesh(SHARED_BUBBLE_GEO, SHARED_BUBBLE_MAT);
      bubble.scale.setScalar(bSize);
      bubble.position.set(Math.cos(bAng) * bRad, bY, Math.sin(bAng) * bRad);
      bubble.userData.baseAngle = bAng;
      bubble.userData.orbitRadius = bRad;
      bubble.userData.baseY = bY;
      bubble.userData.bobSpeed = bSpeed;
      bubble.renderOrder = 3;
      bodyGroup.add(bubble);
      ambientOrbs.push(bubble);
    }

    haloHeightY = 1.08;

    // =========================================================================
    // ARCHETYPE 10: QQ CROCODILE — Low-Slung River Croc with Ridged Scutes, Snout & Cute Fangs
    // =========================================================================
  } else if (arch === 'qq_crocodile') {
    // Rich emerald-and-gold normal-mapped diamond scales + segmented cream ribbed belly plates!
    const crocScaleMat = createCreatureMaterial(mats, realism, {
      color: divineFinish ? primaryColor : new THREE.Color(0xffffff),
      map: divineFinish ? null : mats.qqCrocScaleMap,
      roughnessMap: mats.qqCrocScaleRoughnessMap,
      normalMap: mats.scaleNormal,
      normalScale: 0.96,
      roughness: 0.3,
      metalness: 0.28,
      clearcoat: 0.68,
      clearcoatRoughness: 0.18,
      iridescence: 0.44,
    });
    const crocBellyMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.44, sssStrength: 0.24, pearlGlowStrength: 0 },
      {
        color: divineFinish ? secondaryColor : new THREE.Color(0xffffff),
        map: divineFinish ? null : mats.qqCrocBellyMap,
        normalMap: mats.bellyRibNormal,
        normalScale: 0.78,
        roughness: 0.62,
        metalness: 0.04,
      },
    );
    const scuteRidgeMat = createCreatureMaterial(mats, realism, {
      color: 0xc89d3c, // Glinting gold-rimmed dorsal osteoderm scutes
      normalMap: mats.scaleNormal,
      normalScale: 0.72,
      roughness: 0.26,
      metalness: 0.48,
      clearcoat: 0.64,
    });

    // Streamlined low-slung crocodile torso + tactile segmented cream ribbed belly
    const crocPts = [
      new THREE.Vector2(0.01, -0.44),
      new THREE.Vector2(0.17, -0.35),
      new THREE.Vector2(0.24, -0.12),
      new THREE.Vector2(0.25, 0.14),
      new THREE.Vector2(0.19, 0.36),
      new THREE.Vector2(0.11, 0.48),
      new THREE.Vector2(0.01, 0.52),
    ];
    const crocTorsoGeo = new THREE.LatheGeometry(crocPts, 20);
    crocTorsoGeo.rotateX(Math.PI / 2);
    const crocTorso = new THREE.Mesh(crocTorsoGeo, crocScaleMat);
    crocTorso.scale.set(1.12, 0.72, 1.06);
    crocTorso.position.set(0, 0.24, 0.04);
    crocTorso.castShadow = true;

    const crocBelly = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), crocBellyMat);
    crocBelly.scale.set(1.06, 0.48, 2.05);
    crocBelly.position.set(0, 0.165, 0.04);
    bodyGroup.add(crocTorso, crocBelly);

    // Double row of smooth sculpted dorsal osteoderm scutes down the back
    for (let r = 0; r < 5; r++) {
      const rz = -0.22 + r * 0.145;
      const archY = 0.405 - Math.abs(r - 2) * 0.018;
      [-0.065, 0.065].forEach((rx) => {
        const scute = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), scuteRidgeMat);
        scute.scale.set(0.85, 0.72, 1.38);
        scute.position.set(rx, archY, rz);
        bodyGroup.add(scute);
      });
    }

    // 4 Sturdy splayed crocodile legs with webbed clawed toes
    [
      [-0.24, -0.22],
      [0.24, -0.22],
      [-0.25, 0.26],
      [0.25, 0.26],
    ].forEach(([lx, lz]) => {
      const side = lx < 0 ? -1 : 1;
      const legGrp = new THREE.Group();
      legGrp.position.set(lx, 0.2, lz);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.11, 6, 10), crocScaleMat);
      upper.rotation.z = side * 0.48;
      upper.position.set(side * 0.04, -0.05, 0);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), crocScaleMat);
      foot.scale.set(1.18, 0.42, 1.42);
      foot.position.set(side * 0.08, -0.15, -0.03);
      for (let t = -1; t <= 1; t++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.045, 6), hornMat);
        claw.rotation.x = -Math.PI / 2;
        claw.position.set(side * 0.08 + t * 0.032, -0.155, -0.115);
        legGrp.add(claw);
      }
      legGrp.add(upper, foot);
      bodyGroup.add(legGrp);
      legs.push(legGrp);
    });

    // Sculpted Crocodile Head: broad cranium, raised eye ridges, long tapered snout, nostrils & cute peeking fangs
    headGroup.position.set(0, 0.29, -0.44);
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 14), crocScaleMat);
    cranium.scale.set(1.12, 0.72, 1.15);
    cranium.castShadow = true;

    // Long sculpted upper snout + rounded snout tip + cream lower jaw
    const upperSnout = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.34, 8, 16), crocScaleMat);
    upperSnout.rotation.x = Math.PI / 2;
    upperSnout.scale.set(1.12, 1.0, 0.62);
    upperSnout.position.set(0, -0.005, -0.27);
    upperSnout.castShadow = true;

    const lowerJaw = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.31, 8, 14), crocBellyMat);
    lowerJaw.rotation.x = Math.PI / 2 + 0.04;
    lowerJaw.scale.set(1.06, 1.0, 0.48);
    lowerJaw.position.set(0, -0.068, -0.25);

    // Subtle sculpted smile seam along the cheerful snout
    const crocGrinCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.11, -0.036, -0.14),
      new THREE.Vector3(-0.102, -0.05, -0.3),
      new THREE.Vector3(0.0, -0.044, -0.44),
      new THREE.Vector3(0.102, -0.05, -0.3),
      new THREE.Vector3(0.11, -0.036, -0.14),
    ]);
    const crocGrin = new THREE.Mesh(
      new THREE.TubeGeometry(crocGrinCurve, 18, 0.006, 6, false),
      SHARED_EYE_LASH_MAT,
    );
    headGroup.add(crocGrin);

    // Twin raised nostril domes near snout tip
    [-0.042, 0.042].forEach((nx) => {
      const nostrilBump = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), crocScaleMat);
      nostrilBump.position.set(nx, 0.048, -0.435);
      const nostrilHole = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), noseMat);
      nostrilHole.position.set(nx, 0.062, -0.448);
      headGroup.add(nostrilBump, nostrilHole);
    });

    // 8 Cute peeking ivory fangs along the cheerful croc grin
    [-1, 1].forEach((side) => {
      [-0.15, -0.24, -0.33, -0.4].forEach((fz, idx) => {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.016, idx === 1 ? 0.056 : 0.044, 8), hornMat);
        tooth.rotation.x = idx === 1 ? 0 : Math.PI;
        tooth.position.set(side * (0.106 - idx * 0.01), idx === 1 ? -0.044 : -0.05, fz);
        headGroup.add(tooth);
      });

      // Raised dorsal crocodile brow sockets
      const brow = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), crocScaleMat);
      brow.scale.set(0.95, 1.05, 1.15);
      brow.position.set(side * 0.105, 0.105, -0.05);
      headGroup.add(brow);
    });

    // Tiny whimsical terracotta-red spotted mushroom cap "helmet" perched snugly between QQ Crocodile's brows!
    attachMushroomHelmet(headGroup, 0.115, -0.04, 1.08);

    eyes = buildSoulfulEyes(
      headGroup,
      0.108,
      0.112,
      -0.095,
      0.049,
      '#fbbf24',
      '#0f2418',
      crocScaleMat,
      mats,
      true,
      realism.eyeStyle,
    );
    headGroup.add(cranium, upperSnout, lowerJaw);
    bodyGroup.add(headGroup);

    // Powerful, muscular smoothly tapering crocodile tail with 7 graduated dorsal ridge scutes!
    const crocTailGrp = new THREE.Group();
    crocTailGrp.position.set(0, 0.22, 0.4);
    const crocTailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.05, -0.02, 0.28),
      new THREE.Vector3(0.15, 0.01, 0.58),
      new THREE.Vector3(0.22, 0.05, 0.88),
      new THREE.Vector3(0.2, 0.09, 1.06),
    ]);
    const crocTailMesh = new THREE.Mesh(
      createTaperedTubeGeometry(crocTailCurve, 22, 0.14, 0.014, 12, 0.92, 0),
      crocScaleMat,
    );
    crocTailMesh.scale.set(0.95, 0.84, 1.0);
    crocTailMesh.castShadow = true;
    crocTailGrp.add(crocTailMesh);

    for (let k = 1; k <= 7; k++) {
      const t = k / 8;
      const pt = crocTailCurve.getPoint(t);
      const armR = 0.14 * Math.pow(1 - t, 0.92) + 0.014 * t;
      const ridge = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.014, armR * 0.42), 8, 6), scuteRidgeMat);
      ridge.scale.set(0.55, 1.2, 1.45);
      ridge.position.set(pt.x, pt.y + armR * 0.78, pt.z);
      crocTailGrp.add(ridge);
    }
    bodyGroup.add(crocTailGrp);
    tail = crocTailGrp;
    haloHeightY = 0.88;
  } else if (arch === 'divine_phoenix') {
    // =========================================================================
    // ARCHETYPE 11: DIVINE PHOENIX — Regal Soaring Firebird with Crown Plumes,
    // Sculpted Curved Beak, Grand Layered Wings & 3 Flowing Ribbon Tail Streamers
    // =========================================================================
    const bodyPts = [
      new THREE.Vector2(0.01, -0.36),
      new THREE.Vector2(0.18, -0.26),
      new THREE.Vector2(0.24, -0.05),
      new THREE.Vector2(0.21, 0.18),
      new THREE.Vector2(0.12, 0.36),
      new THREE.Vector2(0.01, 0.44),
    ];
    const phoenixTorsoGeo = new THREE.LatheGeometry(bodyPts, 20);
    phoenixTorsoGeo.rotateX(Math.PI / 2);
    const phoenixTorso = new THREE.Mesh(phoenixTorsoGeo, coatMat);
    phoenixTorso.scale.set(0.95, 0.92, 1.08);
    phoenixTorso.position.set(0, 0.44, 0.02);
    phoenixTorso.castShadow = true;

    // Luminous feathered breast shield
    const breastShield = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), bellyMat);
    breastShield.scale.set(0.92, 1.02, 1.15);
    breastShield.position.set(0, 0.42, -0.16);

    // Graceful S-curved swan/phoenix neck rising forward toward -Z
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.48, -0.18),
      new THREE.Vector3(0, 0.62, -0.28),
      new THREE.Vector3(0, 0.74, -0.32),
    ]);
    const neckMesh = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 14, 0.088, 12, false), coatMat);
    neckMesh.castShadow = true;
    bodyGroup.add(phoenixTorso, breastShield, neckMesh);

    // Sculpted raptor-phoenix head facing -Z
    headGroup.position.set(0, 0.77, -0.34);
    const headDome = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 14), coatMat);
    headDome.scale.set(0.94, 0.92, 1.16);
    headDome.castShadow = true;

    // Hooked royal golden beak pointing along -Z
    const beakUpper = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.16, 10), hornMat);
    beakUpper.rotation.x = -Math.PI / 2 + 0.16;
    beakUpper.position.set(0, -0.01, -0.19);
    const beakLower = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.1, 8), hornMat);
    beakLower.rotation.x = -Math.PI / 2 - 0.12;
    beakLower.position.set(0, -0.045, -0.155);

    // 3 Sweeping Royal Crown Plumes arcing back from forehead
    [-0.26, 0, 0.26].forEach((spread, idx) => {
      const len = idx === 1 ? 0.42 : 0.34;
      const plumeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(spread * 0.18, 0.1, -0.04),
        new THREE.Vector3(spread * 0.48, 0.26, 0.08),
        new THREE.Vector3(spread * 0.68, 0.21, len * 0.68),
      ]);
      const plume = new THREE.Mesh(
        new THREE.TubeGeometry(plumeCurve, 12, idx === 1 ? 0.022 : 0.016, 6, false),
        accentMat,
      );
      const tipGem = new THREE.Mesh(new THREE.OctahedronGeometry(idx === 1 ? 0.044 : 0.032, 0), bellyMat);
      tipGem.scale.set(0.8, 0.6, 1.5);
      tipGem.position.set(spread * 0.68, 0.21, len * 0.68);
      headGroup.add(plume, tipGem);
    });

    // Feathered cheek tufts
    [-1, 1].forEach((side) => {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 8), bellyMat);
      tuft.rotation.set(Math.PI * 0.42, 0, side * -0.55);
      tuft.position.set(side * 0.12, -0.02, 0.02);
      headGroup.add(tuft);
    });

    eyes = buildSoulfulEyes(headGroup, 0.095, 0.025, -0.095, 0.04, qq.dna.accentColor, qq.dna.eyeColor, coatMat, mats, false, realism.eyeStyle);
    headGroup.add(headDome, beakUpper, beakLower);
    bodyGroup.add(headGroup);

    // Grand 3-Tier Majestic Sweeping Phoenix Wings
    const [pWingL, pWingR] = buildSculptedWingPair('feathered', coatMat, accentMat, 1.48);
    pWingL.position.set(-0.2, 0.52, -0.04);
    pWingR.position.set(0.2, 0.52, -0.04);
    // Add luminous shoulder mantle plumes on top of each wing
    [pWingL, pWingR].forEach((w) => {
      const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bellyMat);
      mantle.scale.set(1.3, 0.55, 0.9);
      mantle.position.set(0.08, 0.04, 0.02);
      w.add(mantle);
    });
    bodyGroup.add(pWingL, pWingR);
    wings.push(pWingL, pWingR);

    // 3 Flowing S-Curved Ribbon Tail Streamers with Radiant Ocelli Tips
    const phoenixTailGrp = new THREE.Group();
    phoenixTailGrp.position.set(0, 0.42, 0.38);
    [
      { xOff: 0, len: 0.96, yArc: 0.16, mat: accentMat, tipSize: 0.068 },
      { xOff: -0.22, len: 0.78, yArc: 0.08, mat: coatMat, tipSize: 0.052 },
      { xOff: 0.22, len: 0.78, yArc: 0.08, mat: coatMat, tipSize: 0.052 },
    ].forEach((pl) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(pl.xOff * 0.55, pl.yArc, pl.len * 0.38),
        new THREE.Vector3(pl.xOff * 0.92, -0.06, pl.len * 0.72),
        new THREE.Vector3(pl.xOff, 0.08, pl.len),
      ]);
      const streamer = new THREE.Mesh(
        createTaperedTubeGeometry(curve, 18, 0.032, 0.011, 8, 0.75, 0),
        pl.mat,
      );
      streamer.castShadow = true;
      const ocellus = new THREE.Mesh(new THREE.OctahedronGeometry(pl.tipSize, 0), bellyMat);
      ocellus.scale.set(1.1, 0.32, 1.75);
      ocellus.position.set(pl.xOff, 0.08, pl.len + 0.04);
      phoenixTailGrp.add(streamer, ocellus);
    });
    bodyGroup.add(phoenixTailGrp);
    tail = phoenixTailGrp;

    // Golden Raptor Talons neatly tucked beneath torso
    [-0.1, 0.1].forEach((lx) => {
      const legGrp = new THREE.Group();
      legGrp.position.set(lx, 0.25, -0.02);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.18, 8), hornMat);
      shin.position.y = -0.09;
      const talonF = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.08, 6), hornMat);
      talonF.rotation.x = -Math.PI / 2;
      talonF.position.set(0, -0.18, -0.045);
      const talonB = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.06, 6), hornMat);
      talonB.rotation.x = Math.PI / 2;
      talonB.position.set(0, -0.18, 0.035);
      legGrp.add(shin, talonF, talonB);
      bodyGroup.add(legGrp);
      legs.push(legGrp);
    });
    haloHeightY = 1.24;
  } else if (arch === 'qq_axolotl') {
    // =========================================================================
    // ARCHETYPE 12: QQ AXOLOTL — Pastel Rose-and-Gold Water Sprite with
    // 6 Feathery External Gills, Translucent Dorsal-to-Tail Ribbon Fin & Wide Smile
    // =========================================================================
    const axoBodyMat = createCreatureMaterial(mats, realism, {
      color: primaryColor,
      roughness: 0.2,
      metalness: 0.04,
      clearcoat: 0.78,
      clearcoatRoughness: 0.14,
      sheen: 0.48,
      sheenColor: 0xffe4f0,
    });
    const axoFinMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.85, pearlGlowStrength: 0.36 },
      {
        color: primaryColor.clone().lerp(new THREE.Color('#fde047'), 0.32),
        emissive: accentColor,
        emissiveIntensity: 0.34,
        transparent: true,
        opacity: 0.74,
        roughness: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      },
    );
    const gillFrondMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.82, sssStrength: 0.52 },
      {
        color: '#f472b6',
        emissive: '#f59e0b',
        emissiveIntensity: 0.36,
        roughness: 0.36,
      },
    );

    // Sleek plump salamander torso with creamy belly
    const axoTorsoPts = [
      new THREE.Vector2(0.01, -0.34),
      new THREE.Vector2(0.16, -0.26),
      new THREE.Vector2(0.21, -0.04),
      new THREE.Vector2(0.19, 0.2),
      new THREE.Vector2(0.11, 0.36),
      new THREE.Vector2(0.01, 0.42),
    ];
    const axoTorsoGeo = new THREE.LatheGeometry(axoTorsoPts, 18);
    axoTorsoGeo.rotateX(Math.PI / 2);
    const axoTorso = new THREE.Mesh(axoTorsoGeo, axoBodyMat);
    axoTorso.scale.set(1.06, 0.82, 1.04);
    axoTorso.position.set(0, 0.24, 0.04);
    axoTorso.castShadow = true;

    const axoBelly = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), bellyMat);
    axoBelly.scale.set(1.0, 0.56, 1.65);
    axoBelly.position.set(0, 0.17, 0.02);

    // Translucent golden-rose dorsal ridge fin along the spine
    const dorsalFin = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), axoFinMat);
    dorsalFin.scale.set(0.16, 0.72, 2.55);
    dorsalFin.position.set(0, 0.4, 0.08);
    bodyGroup.add(axoTorso, axoBelly, dorsalFin);

    // 4 Cute stubby aquatic legs with tiny rosy toes
    [
      [-0.19, -0.14],
      [0.19, -0.14],
      [-0.19, 0.2],
      [0.19, 0.2],
    ].forEach(([lx, lz]) => {
      const side = lx < 0 ? -1 : 1;
      const legGrp = new THREE.Group();
      legGrp.position.set(lx, 0.19, lz);
      const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.1, 6, 10), axoBodyMat);
      limb.rotation.z = side * 0.58;
      limb.position.set(side * 0.04, -0.05, 0);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), bellyMat);
      foot.scale.set(1.15, 0.45, 1.25);
      foot.position.set(side * 0.08, -0.13, -0.02);
      legGrp.add(limb, foot);
      bodyGroup.add(legGrp);
      legs.push(legGrp);
    });

    // Broad, adorable smiling axolotl head with 3 pairs of feathery pastel rose-and-gold gills!
    headGroup.position.set(0, 0.31, -0.32);
    const axoHead = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 14), axoBodyMat);
    axoHead.scale.set(1.16, 0.84, 1.04);
    axoHead.castShadow = true;

    // Rosy cheek blushes & sweet upturned smile curve
    [-0.13, 0.13].forEach((cx) => {
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), gillFrondMat);
      blush.scale.set(1.1, 0.65, 0.45);
      blush.position.set(cx, -0.04, -0.175);
      headGroup.add(blush);
    });
    const smileArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.011, 6, 14, Math.PI * 0.72),
      noseMat,
    );
    smileArc.rotation.z = Math.PI * 1.14;
    smileArc.position.set(0, -0.032, -0.205);

    // 6 Feathery External Gill Fronds (3 per side, fanned out like golden-tipped blossom plumes!)
    [-1, 1].forEach((side) => {
      const gillCluster = new THREE.Group();
      gillCluster.position.set(side * 0.21, 0.02, 0.04);
      gillCluster.userData.baseRotZ = 0;
      const angles = [0.55, 0.08, -0.38];
      angles.forEach((ang, gIdx) => {
        const stem = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.024, 0.16 + (gIdx === 1 ? 0.04 : 0), 6, 8),
          gillFrondMat,
        );
        stem.rotation.z = side * -(Math.PI * 0.5 - ang);
        stem.rotation.y = side * -0.22;
        stem.position.set(side * 0.09, Math.sin(ang) * 0.085, (gIdx - 1) * 0.035);

        // Golden luminous feather-tip pearls along each gill branch
        const tipGlow = new THREE.Mesh(SHARED_DEWDROP_GEO, accentMat);
        tipGlow.scale.setScalar(0.034);
        tipGlow.position.set(
          side * (0.175 + (gIdx === 1 ? 0.02 : 0)),
          Math.sin(ang) * 0.15,
          (gIdx - 1) * 0.04,
        );
        const midFringe = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), axoFinMat);
        midFringe.scale.set(1.2, 0.7, 0.7);
        midFringe.position.set(side * 0.12, Math.sin(ang) * 0.105, (gIdx - 1) * 0.035);
        gillCluster.add(stem, midFringe, tipGlow);
      });
      headGroup.add(gillCluster);
      ears.push(gillCluster);
    });

    // Tiny luminous gold water-drop crown gem on forehead
    const crownPearl = new THREE.Mesh(SHARED_DEWDROP_GEO, accentMat);
    crownPearl.scale.set(0.04, 0.052, 0.04);
    crownPearl.position.set(0, 0.165, -0.07);
    headGroup.add(axoHead, smileArc, crownPearl);

    eyes = buildSoulfulEyes(
      headGroup,
      0.102,
      0.025,
      -0.165,
      0.048,
      '#fde047',
      qq.dna.eyeColor,
      axoBodyMat,
      mats,
      false,
      realism.eyeStyle,
    );
    bodyGroup.add(headGroup);

    // Graceful S-curved smoothly tapering salamander tail with translucent swimming ribbon fin!
    const axoTailGrp = new THREE.Group();
    axoTailGrp.position.set(0, 0.22, 0.34);
    const axoTailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.06, 0.02, 0.25),
      new THREE.Vector3(-0.04, 0.04, 0.52),
      new THREE.Vector3(0.02, 0.03, 0.78),
    ]);
    const tailCore = new THREE.Mesh(
      createTaperedTubeGeometry(axoTailCurve, 18, 0.088, 0.012, 10, 0.86, 0),
      axoBodyMat,
    );
    const tailFinUpper = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), axoFinMat);
    tailFinUpper.scale.set(0.14, 0.78, 2.35);
    tailFinUpper.position.set(0.01, 0.045, 0.44);
    axoTailGrp.add(tailCore, tailFinUpper);
    bodyGroup.add(axoTailGrp);
    tail = axoTailGrp;
    haloHeightY = 0.86;
  } else if (arch === 'qq_red_panda') {
    // =========================================================================
    // ARCHETYPE 13: QQ RED PANDA — Russet Woodland Acrobat with Expressive
    // White Brow Markings, Fluffy Ringed Tail & Emerald Leaf-Crown Accent
    // =========================================================================
    const pandaDarkMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.62, sssStrength: 0.22 },
      {
        color: '#2c1810',
        normalMap: mats.furNormal,
        normalScale: 0.52,
        roughness: 0.74,
        sheen: 0.6,
        sheenColor: '#6b3b24',
      },
    );
    const pandaTailMat = createCreatureMaterial(mats, realism, {
      color: divineFinish ? primaryColor : 0xffffff,
      map: divineFinish ? null : mats.qqRedPandaTailMap,
      roughnessMap: mats.qqVelvetRoughnessMap,
      normalMap: mats.furNormal,
      normalScale: 0.68,
      roughness: 0.78,
      metalness: 0.02,
      sheen: 0.92,
      sheenRoughness: 0.54,
      sheenColor: 0xf7dfc0,
    });
    const pandaLeafMat = SHARED_PANDA_LEAF_MAT;

    // Plump cozy russet torso with dark espresso chest/belly fur
    const pandaTorso = new THREE.Mesh(new THREE.SphereGeometry(0.25, 18, 14), coatMat);
    pandaTorso.scale.set(1.04, 0.92, 1.32);
    pandaTorso.position.set(0, 0.34, 0.04);
    pandaTorso.castShadow = true;

    const pandaBelly = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), pandaDarkMat);
    pandaBelly.scale.set(0.95, 0.65, 1.25);
    pandaBelly.position.set(0, 0.25, 0.02);

    const chestBib = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), bellyMat);
    chestBib.scale.set(1.0, 0.9, 0.75);
    chestBib.position.set(0, 0.34, -0.22);
    bodyGroup.add(pandaTorso, pandaBelly, chestBib);

    // 4 Sturdy chocolate-brown woodland paws
    [
      [-0.15, -0.17],
      [0.15, -0.17],
      [-0.16, 0.21],
      [0.16, 0.21],
    ].forEach(([lx, lz]) => {
      const legGrp = new THREE.Group();
      legGrp.position.set(lx, 0.24, lz);
      const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.14, 6, 10), pandaDarkMat);
      limb.position.y = -0.09;
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), pandaDarkMat);
      paw.scale.set(1.08, 0.56, 1.28);
      paw.position.set(0, -0.19, -0.02);
      legGrp.add(limb, paw);
      bodyGroup.add(legGrp);
      legs.push(legGrp);
    });

    // Round expressive Red Panda head with snowy cream muzzle, cheek ruffs, brow spots & white-rimmed ears!
    headGroup.position.set(0, 0.52, -0.29);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.205, 18, 16), coatMat);
    skull.scale.set(1.12, 0.94, 1.02);
    skull.castShadow = true;

    // Fluffy cream cheeks & short cream muzzle with button black nose
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), bellyMat);
    muzzle.scale.set(1.15, 0.84, 1.05);
    muzzle.position.set(0, -0.055, -0.17);
    const buttonNose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), noseMat);
    buttonNose.position.set(0, -0.038, -0.255);

    [-1, 1].forEach((side) => {
      // Fluffy cream cheek fluff
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), bellyMat);
      cheek.scale.set(1.1, 0.78, 0.75);
      cheek.position.set(side * 0.135, -0.055, -0.085);
      headGroup.add(cheek);

      // Iconic expressive white eyebrow dot above each eye!
      const browDot = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), bellyMat);
      browDot.scale.set(1.22, 0.78, 0.55);
      browDot.position.set(side * 0.092, 0.092, -0.168);
      headGroup.add(browDot);

      // Dark russet tear-stripe below eye
      const tearStripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.055, 4, 6), pandaDarkMat);
      tearStripe.position.set(side * 0.095, -0.05, -0.165);
      tearStripe.rotation.z = side * 0.22;
      headGroup.add(tearStripe);

      // Rounded white-rimmed red panda ears (articulated for lively twitches!)
      const earGrp = new THREE.Group();
      earGrp.position.set(side * 0.155, 0.155, -0.01);
      earGrp.rotation.z = side * -0.34;
      earGrp.userData.baseRotZ = earGrp.rotation.z;
      const earRim = new THREE.Mesh(new THREE.SphereGeometry(0.076, 12, 10), bellyMat);
      earRim.scale.set(0.95, 1.15, 0.45);
      const earCenter = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), coatMat);
      earCenter.scale.set(0.88, 1.04, 0.36);
      earCenter.position.set(0, -0.008, -0.015);
      earGrp.add(earRim, earCenter);
      headGroup.add(earGrp);
      ears.push(earGrp);
    });

    // Whimsical emerald leaf-crown accent perched on top of the Red Panda's head
    for (let lf = 0; lf < 5; lf++) {
      const a = -0.85 + (lf / 4) * 1.7;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), pandaLeafMat);
      leaf.scale.set(1.3, 0.24, 0.72);
      leaf.position.set(Math.sin(a) * 0.105, 0.19 + Math.cos(a) * 0.025, -0.065 + Math.abs(a) * 0.02);
      leaf.rotation.set(0.25, -a, Math.sin(a) * -0.45);
      headGroup.add(leaf);
    }
    const crownBerry = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), accentMat);
    crownBerry.position.set(0, 0.215, -0.09);
    headGroup.add(skull, muzzle, buttonNose, crownBerry);

    eyes = buildSoulfulEyes(
      headGroup,
      0.096,
      0.022,
      -0.165,
      0.046,
      '#d97706',
      qq.dna.eyeColor,
      coatMat,
      mats,
      false,
      realism.eyeStyle,
    );
    bodyGroup.add(headGroup);

    // Lush, solid, seamlessly 6-band striped fluffy Red Panda tail (zero hollow/translucent artifacts!)
    const pandaTailGrp = new THREE.Group();
    pandaTailGrp.position.set(0, 0.3, 0.29);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.04, 0.25),
      new THREE.Vector3(0, 0.13, 0.52),
      new THREE.Vector3(0, 0.1, 0.78),
    ]);
    const tailTube = new THREE.Mesh(
      createTaperedTubeGeometry(tailCurve, 24, 0.105, 0.052, 14, 0.62, 0.052, 1.0),
      pandaTailMat,
    );
    tailTube.castShadow = true;
    pandaTailGrp.add(tailTube);
    bodyGroup.add(pandaTailGrp);
    tail = pandaTailGrp;
    haloHeightY = 1.02;
  } else if (arch === 'qq_octopus') {
    // =========================================================================
    // ARCHETYPE 14: QQ OCTOPUS — Bioluminescent Reef Cephalopod with Sculpted Pear Mantle,
    // Raised Supra-Ocular Brows, Scallop-Pearl Coral Crown, 8 Tapered Articulated Tentacles,
    // 112 Graduated Suction Cups (merged per arm!) & Cradled Tidepool Starfish
    // =========================================================================
    const octoSkinMat = createCreatureMaterial(mats, realism, {
      color: divineFinish ? primaryColor : new THREE.Color(0xffffff),
      map: divineFinish ? null : mats.qqOctopusSkinMap,
      emissive: divineFinish ? accentColor : new THREE.Color(0x5eead4),
      emissiveMap: divineFinish ? null : mats.qqOctopusEmissiveMap,
      emissiveIntensity: divineFinish ? 0.5 : 1.05,
      normalMap: mats.qqOctopusNormal,
      normalScale: 0.68,
      roughness: 0.16,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07,
      iridescence: 0.72,
      iridescenceIOR: 1.42,
    });
    const suckerMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.48, sssStrength: 0.34, pearlGlowStrength: 0.12 },
      {
        color: 0xffdfd0,
        roughness: 0.34,
        metalness: 0.04,
        clearcoat: 0.55,
      },
    );

    const octoY = 0.44;

    // 1. Sculpted Pear-Shaped Mantle & Expressive Head Dome (all articulated inside headGroup!)
    headGroup.position.set(0, octoY, 0);

    // Muscular collar skirt transitioning smoothly into the 8-arm crown
    const collarMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14), octoSkinMat);
    collarMesh.scale.set(1.06, 0.78, 1.04);
    collarMesh.position.set(0, 0.02, 0.01);
    collarMesh.castShadow = true;

    // Iconic pear-shaped cephalopod mantle bulb sweeping gracefully backward & upward
    const mantlePts = [
      new THREE.Vector2(0.01, -0.02),
      new THREE.Vector2(0.18, 0.04),
      new THREE.Vector2(0.22, 0.15),
      new THREE.Vector2(0.295, 0.31),
      new THREE.Vector2(0.32, 0.46),
      new THREE.Vector2(0.275, 0.59),
      new THREE.Vector2(0.165, 0.69),
      new THREE.Vector2(0.055, 0.735),
      new THREE.Vector2(0.0, 0.745),
    ];
    const mantleGeo = new THREE.LatheGeometry(mantlePts, 24);
    const mantle = new THREE.Mesh(mantleGeo, octoSkinMat);
    mantle.scale.set(0.98, 0.96, 1.08);
    mantle.position.set(0, 0.06, 0.04);
    mantle.rotation.x = 0.3;
    mantle.castShadow = true;

    // Subtle 3D raised glowing turquoise chromatophore jewel-rings positioned cleanly on the tilted mantle skin
    const jewelCoords: [number, number, number, number][] = [
      [-0.25, 0.45, 0.2, 0.036],
      [0.25, 0.45, 0.2, 0.036],
      [0, 0.56, -0.08, 0.04],
      [-0.19, 0.58, 0.32, 0.032],
      [0.19, 0.58, 0.32, 0.032],
    ];
    for (const [jx, jy, jz, jr] of jewelCoords) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(jr, jr * 0.24, 6, 14), SHARED_CORAL_SPRIG_MAT);
      ring.position.set(jx, jy, jz);
      ring.lookAt(jx * 2, jy * 1.4, jz * 2);
      headGroup.add(ring);
    }

    // Adorable curved lateral siphon tube (authentic cephalopod water-jet funnel!)
    const siphonPts = [
      new THREE.Vector2(0.036, 0.0),
      new THREE.Vector2(0.032, 0.07),
      new THREE.Vector2(0.044, 0.115),
      new THREE.Vector2(0.026, 0.115),
      new THREE.Vector2(0.018, 0.04),
    ];
    const siphon = new THREE.Mesh(new THREE.LatheGeometry(siphonPts, 12), octoSkinMat);
    siphon.position.set(0.22, 0.04, -0.02);
    siphon.rotation.set(0.18, 0.1, -1.28);

    // Sculpted supra-ocular brow ridges + cozy coral cheek cushions framing big expressive eyes
    [-1, 1].forEach((side) => {
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.1, 6, 12), octoSkinMat);
      brow.rotation.z = Math.PI / 2 + side * -0.26;
      brow.rotation.y = side * -0.28;
      brow.scale.set(1.0, 1.0, 0.72);
      brow.position.set(side * 0.138, 0.22, -0.185);
      headGroup.add(brow);
    });

    // Cute gentle playful smile beneath the expressive eyes
    const octoSmileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.058, 0.035, -0.232),
      new THREE.Vector3(0.0, 0.016, -0.246),
      new THREE.Vector3(0.058, 0.035, -0.232),
    ]);
    const octoSmile = new THREE.Mesh(
      new THREE.TubeGeometry(octoSmileCurve, 12, 0.0085, 6, false),
      SHARED_EYE_LASH_MAT,
    );

    // 2. Iridescent Scallop-Shell & Sea-Coral Crown perched proudly atop the mantle crest!
    const shellCrown = new THREE.Group();
    shellCrown.position.set(0.01, 0.72, 0.17);
    shellCrown.rotation.set(0.16, 0, -0.06);
    shellCrown.scale.setScalar(1.22);
    for (let rib = -3; rib <= 3; rib++) {
      const fanAng = rib * 0.22;
      const ribLen = 0.145 - Math.abs(rib) * 0.012;
      const shellRib = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, ribLen, 5, 8), SHARED_PEARL_SHELL_MAT);
      shellRib.scale.set(0.95, 1.0, 0.48);
      shellRib.position.set(Math.sin(fanAng) * 0.072, Math.cos(fanAng) * 0.078, 0);
      shellRib.rotation.z = -fanAng;
      shellCrown.add(shellRib);
    }
    const crownPearl = new THREE.Mesh(SHARED_DEWDROP_GEO, SHARED_PEARL_SHELL_MAT);
    crownPearl.scale.setScalar(0.052);
    crownPearl.position.set(0, 0.045, -0.038);
    shellCrown.add(crownPearl);

    // Miniature branching turquoise coral sprigs flanking the shell crown
    [-1, 1].forEach((side) => {
      const coralCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.09, 0.01, 0.01),
        new THREE.Vector3(side * 0.165, 0.115, 0.02),
        new THREE.Vector3(side * 0.21, 0.205, -0.01),
      ]);
      const branch = new THREE.Mesh(new THREE.TubeGeometry(coralCurve, 8, 0.015, 6, false), SHARED_CORAL_SPRIG_MAT);
      const sideTwigCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.145, 0.085, 0.015),
        new THREE.Vector3(side * 0.225, 0.125, -0.02),
      ]);
      const sideTwig = new THREE.Mesh(new THREE.TubeGeometry(sideTwigCurve, 6, 0.01, 5, false), SHARED_CORAL_SPRIG_MAT);
      const bud = new THREE.Mesh(SHARED_DEWDROP_GEO, SHARED_DEWDROP_MAT);
      bud.scale.setScalar(0.026);
      bud.position.set(side * 0.21, 0.21, -0.01);
      shellCrown.add(branch, sideTwig, bud);
    });

    // Delicate iridescent scalloped inter-arm umbrella web joining the 8 tentacle bases!
    const webMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.95, pearlGlowStrength: 0.58 },
      {
        color: 0xe879b8,
        emissive: 0x2dd4bf,
        emissiveIntensity: 0.22,
        roughness: 0.2,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
        depthWrite: false,
      },
    );
    const webPts = [
      new THREE.Vector2(0.14, 0.04),
      new THREE.Vector2(0.24, -0.02),
      new THREE.Vector2(0.32, -0.09),
      new THREE.Vector2(0.35, -0.14),
    ];
    const armWeb = new THREE.Mesh(new THREE.LatheGeometry(webPts, 24), webMat);
    armWeb.position.set(0, -0.04, 0);
    headGroup.add(armWeb);

    eyes = buildSoulfulEyes(
      headGroup,
      0.138,
      0.132,
      -0.215,
      0.066,
      '#fbbf24',
      '#1a0830',
      octoSkinMat,
      mats,
      false,
      'round',
    );
    headGroup.add(collarMesh, mantle, siphon, octoSmile, shellCrown);
    bodyGroup.add(headGroup);

    // 3. EIGHT Articulated Tapered S-Curved Tentacles with 112 Sculpted Suction Cups!
    // Each arm is pivoted radially at the collar so QQWorldEngine ripples all 8 organically!
    const armConfigs: {
      angle: number;
      reach: number;
      dropY: number;
      tipCurlY: number;
      swirlSide: number;
      holdStarfish?: boolean;
    }[] = [
      // Front-right (playfully raised, cradling a baby golden-coral starfish!)
      { angle: -Math.PI * 0.36, reach: 0.56, dropY: -0.14, tipCurlY: 0.14, swirlSide: 0.14, holdStarfish: true },
      // Front-left (inquisitively waving forward & upward)
      { angle: -Math.PI * 0.64, reach: 0.58, dropY: -0.18, tipCurlY: 0.08, swirlSide: -0.16 },
      // Mid-front right & left (graceful low sweep curling outward)
      { angle: -Math.PI * 0.1, reach: 0.68, dropY: -0.32, tipCurlY: -0.08, swirlSide: 0.18 },
      { angle: -Math.PI * 0.9, reach: 0.68, dropY: -0.32, tipCurlY: -0.08, swirlSide: -0.18 },
      // Mid-back right & left (sweeping wide & spiralling gently up)
      { angle: Math.PI * 0.18, reach: 0.72, dropY: -0.34, tipCurlY: -0.04, swirlSide: 0.2 },
      { angle: Math.PI * 0.82, reach: 0.72, dropY: -0.34, tipCurlY: -0.04, swirlSide: -0.2 },
      // Rear right & left (dramatic arching back plumes framing the silhouette!)
      { angle: Math.PI * 0.4, reach: 0.64, dropY: -0.22, tipCurlY: 0.16, swirlSide: 0.14 },
      { angle: Math.PI * 0.6, reach: 0.64, dropY: -0.22, tipCurlY: 0.16, swirlSide: -0.14 },
    ];

    armConfigs.forEach((cfg, idx) => {
      const armPivot = new THREE.Group();
      const baseX = Math.cos(cfg.angle) * 0.165;
      const baseZ = Math.sin(cfg.angle) * 0.165;
      armPivot.position.set(baseX, octoY - 0.06, baseZ);
      // Orient local +Z outward along the radial arm angle so X-rotation curls the tentacle up/down!
      armPivot.rotation.y = Math.atan2(baseX, baseZ);
      armPivot.userData.armIndex = idx;

      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(cfg.swirlSide * 0.25, cfg.dropY * 0.62, cfg.reach * 0.34),
        new THREE.Vector3(cfg.swirlSide * 0.65, cfg.dropY, cfg.reach * 0.68),
        new THREE.Vector3(cfg.swirlSide * 1.05, cfg.dropY * 0.52 + cfg.tipCurlY * 0.55, cfg.reach * 0.96),
        new THREE.Vector3(cfg.swirlSide * 0.72, cfg.tipCurlY, cfg.reach * 0.88),
      ]);

      const armMesh = new THREE.Mesh(
        createTaperedTentacleGeometry(armCurve, 18, 0.082, 0.015, 10),
        octoSkinMat,
      );
      armMesh.castShadow = true;

      // 14 graduated sculpted suction cups in 2 staggered rows merged into 1 single draw call!
      const suckersMesh = new THREE.Mesh(
        createTentacleSuckerRowGeometry(armCurve, 0.082, 0.015, 7),
        suckerMat,
      );

      armPivot.add(armMesh, suckersMesh);

      if (cfg.holdStarfish) {
        const tipPt = armCurve.getPointAt(0.86);
        const starfish = new THREE.Mesh(SHARED_STARFISH_GEO, SHARED_STARFISH_MAT);
        starfish.position.set(tipPt.x - 0.02, tipPt.y + 0.055, tipPt.z + 0.02);
        starfish.rotation.set(0.35, -0.4, 0.25);
        armPivot.add(starfish);
      }

      bodyGroup.add(armPivot);
      tentacles.push(armPivot);
    });

    // 4. Six Orbiting Bioluminescent Tidepool Bubbles (shared geometry & material!)
    const octoBubbleSpecs: [number, number, number, number, number][] = [
      [0.3, 0.66, 0.95, 0.044, 1.7],
      [1.35, 0.72, 0.68, 0.032, 2.2],
      [2.45, 0.64, 1.08, 0.038, 1.5],
      [3.55, 0.7, 0.58, 0.028, 2.4],
      [4.65, 0.68, 0.92, 0.046, 1.9],
      [5.75, 0.62, 0.48, 0.032, 2.1],
    ];
    for (const [bAng, bRad, bY, bSize, bSpeed] of octoBubbleSpecs) {
      const bubble = new THREE.Mesh(SHARED_BUBBLE_GEO, SHARED_BUBBLE_MAT);
      bubble.scale.setScalar(bSize);
      bubble.position.set(Math.cos(bAng) * bRad, bY, Math.sin(bAng) * bRad);
      bubble.userData.baseAngle = bAng;
      bubble.userData.orbitRadius = bRad;
      bubble.userData.baseY = bY;
      bubble.userData.bobSpeed = bSpeed;
      bubble.renderOrder = 3;
      bodyGroup.add(bubble);
      ambientOrbs.push(bubble);
    }

    haloHeightY = 1.36;
  } else if (arch === 'qq_koala') {
    // =========================================================================
    // ARCHETYPE 15: QQ KOALA — Ultra-Plush Silver-Ash Marsupial with Giant Snowy-Fringed
    // Tufted Ears, Iconic Sculpted Leathery Nose, Cozy Climbing Paws & Eucalyptus Branch
    // =========================================================================
    const koalaCoatMat = createCreatureMaterial(mats, realism, {
      color: divineFinish ? primaryColor : new THREE.Color(0xffffff),
      map: divineFinish ? null : mats.qqKoalaFurMap,
      roughnessMap: divineFinish ? null : mats.qqKoalaRoughnessMap,
      normalMap: mats.qqKoalaNormal,
      normalScale: 0.82,
      roughness: 0.86,
      metalness: 0.02,
      sheen: 0.96,
      sheenRoughness: 0.58,
      sheenColor: 0xf4f2ec,
    });
    const koalaCreamMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.92, sssStrength: 0.42 },
      {
        color: 0xf6f2e8,
        map: mats.qqVelvetFurMap,
        roughnessMap: mats.qqVelvetRoughnessMap,
        normalMap: mats.furNormal,
        normalScale: 0.62,
        roughness: 0.84,
        metalness: 0.01,
        sheen: 0.95,
        sheenRoughness: 0.55,
        sheenColor: 0xffffff,
      },
    );
    // Iconic velvety-pebbled matte-satin black leathery koala nose (never shiny plastic!)
    const koalaNoseMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.4, sssStrength: 0.08, pearlGlowStrength: 0 },
      {
        color: 0x1d1b1e,
        normalMap: mats.organicNormal,
        normalScale: 0.48,
        roughness: 0.36,
        metalness: 0.06,
        clearcoat: 0.24,
        clearcoatRoughness: 0.42,
      },
    );
    const koalaPawPadMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.35, sssStrength: 0.1 },
      {
        color: 0x3b383d,
        roughness: 0.68,
        metalness: 0.02,
      },
    );

    // 1. Plump, Huggable Seated Pear-Shaped Koala Torso + Heart Cream Belly + Speckled Rump!
    const koalaBodyPts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.22, 0.03),
      new THREE.Vector2(0.295, 0.14),
      new THREE.Vector2(0.285, 0.28),
      new THREE.Vector2(0.24, 0.41),
      new THREE.Vector2(0.175, 0.5),
      new THREE.Vector2(0.01, 0.54),
    ];
    const koalaTorso = new THREE.Mesh(new THREE.LatheGeometry(koalaBodyPts, 22), koalaCoatMat);
    koalaTorso.scale.set(1.06, 1.0, 1.02);
    koalaTorso.position.set(0, 0.04, 0.02);
    koalaTorso.castShadow = true;

    // Plush snowy-cream chest & tummy fur patch
    const bellyPatch = new THREE.Mesh(new THREE.SphereGeometry(0.215, 16, 14), koalaCreamMat);
    bellyPatch.scale.set(0.92, 1.08, 0.68);
    bellyPatch.position.set(0, 0.27, -0.145);

    // Cozy rounded koala shoulder bolsters & authentic cream-dappled rear haunch spots
    [-1, 1].forEach((side) => {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), koalaCoatMat);
      shoulder.scale.set(1.05, 0.92, 1.0);
      shoulder.position.set(side * 0.2, 0.41, -0.02);
      bodyGroup.add(shoulder);

      const rumpPatch = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), koalaCreamMat);
      rumpPatch.scale.set(1.05, 0.85, 0.55);
      rumpPatch.position.set(side * 0.11, 0.19, 0.265);
      bodyGroup.add(rumpPatch);
    });

    // Cute stubby plush koala tail nub
    const tailNub = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), koalaCreamMat);
    tailNub.position.set(0, 0.15, 0.305);
    bodyGroup.add(koalaTorso, bellyPatch, tailNub);
    tail = tailNub;

    // 2. Articulated Cozy Climbing Arms & Seated Hind Legs with Sculpted Paw Pads & Tiny Claws
    [-1, 1].forEach((side) => {
      // Cozy curved front climbing arms hugging forward toward the eucalyptus twig!
      const armGrp = new THREE.Group();
      armGrp.position.set(side * 0.23, 0.4, -0.08);
      const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.15, 6, 12), koalaCoatMat);
      upperArm.position.set(side * -0.02, -0.08, -0.06);
      upperArm.rotation.set(0.75, 0, side * -0.35);
      upperArm.castShadow = true;

      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.066, 12, 10), koalaCoatMat);
      paw.scale.set(0.95, 0.78, 1.15);
      paw.position.set(side * -0.075, -0.15, -0.155);
      const pawPad = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), koalaPawPadMat);
      pawPad.scale.set(0.9, 0.55, 0.95);
      pawPad.position.set(side * -0.09, -0.165, -0.175);
      armGrp.add(upperArm, paw, pawPad);

      // Tiny sculpted curved eucalyptus-climbing claws (3 per paw)
      [-0.022, 0, 0.022].forEach((cx) => {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.036, 6), hornMat);
        claw.rotation.x = -Math.PI * 0.45;
        claw.position.set(side * -0.075 + cx, -0.165, -0.22);
        armGrp.add(claw);
      });
      bodyGroup.add(armGrp);
      legs.push(armGrp);

      // Sturdy seated woolly hind legs & feet
      const hindGrp = new THREE.Group();
      hindGrp.position.set(side * 0.21, 0.16, 0.08);
      const thigh = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), koalaCoatMat);
      thigh.scale.set(0.92, 0.96, 1.12);
      thigh.castShadow = true;
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), koalaCoatMat);
      foot.scale.set(0.98, 0.56, 1.38);
      foot.position.set(side * 0.02, -0.105, -0.12);
      const solePad = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), koalaPawPadMat);
      solePad.scale.set(0.9, 0.42, 1.12);
      solePad.position.set(side * 0.02, -0.11, -0.15);
      hindGrp.add(thigh, foot, solePad);
      [-0.026, 0, 0.026].forEach((cx) => {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.038, 6), hornMat);
        claw.rotation.x = -Math.PI * 0.48;
        claw.position.set(side * 0.02 + cx, -0.118, -0.22);
        hindGrp.add(claw);
      });
      bodyGroup.add(hindGrp);
      legs.push(hindGrp);
    });

    // 3. Sculpted Fresh Eucalyptus Branch held proudly in front paws (curved teardrop leaves + gum blossom!)
    const twigGroup = new THREE.Group();
    twigGroup.position.set(0, 0.27, -0.335);
    const branchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.25, -0.05, 0.02),
      new THREE.Vector3(-0.08, -0.01, -0.03),
      new THREE.Vector3(0.1, 0.04, -0.04),
      new THREE.Vector3(0.26, 0.15, -0.02),
    ]);
    const branchStem = new THREE.Mesh(new THREE.TubeGeometry(branchCurve, 12, 0.017, 7, false), mats.woodBark);
    twigGroup.add(branchStem);

    // 7 Sculpted curved teardrop Australian eucalyptus leaves angled cleanly outward from chest fur!
    const leafSpecs: { t: number; rotX: number; rotY: number; rotZ: number; scale: number; silver: boolean }[] = [
      { t: 0.14, rotX: -0.42, rotY: 0.35, rotZ: 1.15, scale: 0.78, silver: false },
      { t: 0.32, rotX: -0.52, rotY: -0.25, rotZ: -0.92, scale: 0.84, silver: true },
      { t: 0.52, rotX: -0.45, rotY: 0.2, rotZ: 0.85, scale: 0.9, silver: false },
      { t: 0.68, rotX: -0.48, rotY: -0.2, rotZ: -0.78, scale: 0.86, silver: true },
      { t: 0.82, rotX: -0.36, rotY: 0.15, rotZ: 0.55, scale: 0.82, silver: false },
      { t: 0.92, rotX: -0.32, rotY: -0.1, rotZ: -0.4, scale: 0.76, silver: true },
      { t: 1.0, rotX: -0.22, rotY: 0.0, rotZ: -0.1, scale: 0.8, silver: false },
    ];
    for (const lf of leafSpecs) {
      const pt = branchCurve.getPointAt(lf.t);
      const leafMesh = new THREE.Mesh(
        SHARED_EUCALYPTUS_LEAF_GEO,
        lf.silver ? SHARED_EUCALYPTUS_SILVER_MAT : SHARED_EUCALYPTUS_LEAF_MAT,
      );
      leafMesh.position.copy(pt);
      leafMesh.rotation.set(lf.rotX, lf.rotY, lf.rotZ);
      leafMesh.scale.setScalar(lf.scale);
      twigGroup.add(leafMesh);
    }

    // Fluffy creamy-gold Australian gum-blossom pompom & morning dewdrop at branch tip!
    const tipPt = branchCurve.getPointAt(0.95);
    const blossomCore = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), SHARED_GUM_BLOSSOM_MAT);
    blossomCore.position.set(tipPt.x + 0.015, tipPt.y + 0.045, tipPt.z - 0.015);
    twigGroup.add(blossomCore);
    for (let st = 0; st < 6; st++) {
      const sa = (st / 6) * Math.PI * 2;
      const stamen = new THREE.Mesh(SHARED_DEWDROP_GEO, SHARED_FLOWER_GOLD_MAT);
      stamen.scale.setScalar(0.014);
      stamen.position.set(
        tipPt.x + 0.015 + Math.cos(sa) * 0.042,
        tipPt.y + 0.055 + Math.sin(sa) * 0.032,
        tipPt.z - 0.025,
      );
      twigGroup.add(stamen);
    }
    const dew = new THREE.Mesh(SHARED_DEWDROP_GEO, SHARED_DEWDROP_MAT);
    dew.scale.setScalar(0.018);
    dew.position.set(branchCurve.getPointAt(0.54).x - 0.04, branchCurve.getPointAt(0.54).y + 0.06, -0.05);
    twigGroup.add(dew);
    bodyGroup.add(twigGroup);

    // 4. NEXT-LEVEL SCULPTED KOALA HEAD: Broad Plush Cheeks, Giant Snowy-Fringed Ears & Iconic Nose!
    headGroup.position.set(0, 0.62, -0.06);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.225, 22, 18), koalaCoatMat);
    skull.scale.set(1.12, 0.96, 0.98);
    skull.castShadow = true;

    // Soft forehead downy cowlick crest between ears
    const cowlick = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), koalaCoatMat);
    cowlick.scale.set(1.2, 0.68, 0.92);
    cowlick.position.set(0, 0.195, -0.02);

    // Fluffy plush koala jowl-cheeks + snowy-cream chin tuft
    [-1, 1].forEach((side) => {
      const cheekFluff = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), koalaCoatMat);
      cheekFluff.scale.set(1.16, 0.86, 0.82);
      cheekFluff.position.set(side * 0.155, -0.058, -0.065);
      headGroup.add(cheekFluff);
    });
    const chinFluff = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), koalaCreamMat);
    chinFluff.scale.set(1.15, 0.72, 0.78);
    chinFluff.position.set(0, -0.118, -0.158);

    // ICONIC SCULPTED OVAL LEATHERY KOALA NOSE (broad pear/shield bridge + nostrils!)
    const koalaNosePts = [
      new THREE.Vector2(0.005, -0.088),
      new THREE.Vector2(0.044, -0.072),
      new THREE.Vector2(0.06, -0.02),
      new THREE.Vector2(0.054, 0.045),
      new THREE.Vector2(0.036, 0.085),
      new THREE.Vector2(0.005, 0.096),
    ];
    const koalaNose = new THREE.Mesh(new THREE.LatheGeometry(koalaNosePts, 18), koalaNoseMat);
    koalaNose.scale.set(1.06, 1.08, 0.68);
    koalaNose.position.set(0, -0.01, -0.228);
    koalaNose.rotation.x = 0.16;

    // Twin subtle carved crescent nostrils at the base of the koala nose
    [-0.026, 0.026].forEach((nx) => {
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), SHARED_NOSE_MAT);
      nostril.scale.set(1.2, 0.68, 0.6);
      nostril.position.set(nx, -0.068, -0.264);
      headGroup.add(nostril);
    });

    // Sweet serene contented koala smile tucked below the leathery nose
    const koalaSmileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.052, -0.105, -0.224),
      new THREE.Vector3(-0.024, -0.122, -0.232),
      new THREE.Vector3(0.0, -0.108, -0.236),
      new THREE.Vector3(0.024, -0.122, -0.232),
      new THREE.Vector3(0.052, -0.105, -0.224),
    ]);
    const koalaSmile = new THREE.Mesh(
      new THREE.TubeGeometry(koalaSmileCurve, 16, 0.007, 6, false),
      SHARED_EYE_LASH_MAT,
    );

    // SIGNATURE GIANT ROUND KOALA EARS WITH 9-PLUME SNOWY-WHITE FLUFFY FRINGE!
    [-1, 1].forEach((side) => {
      const earGrp = new THREE.Group();
      earGrp.position.set(side * 0.235, 0.082, 0.015);
      earGrp.rotation.set(-0.06, side * -0.18, side * -0.12);
      earGrp.userData.baseRotZ = earGrp.rotation.z;

      // Thick rounded ash-grey outer ear dome
      const outerPinna = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), koalaCoatMat);
      outerPinna.scale.set(1.06, 1.08, 0.44);

      // Velvety warm rose-taupe inner ear recess
      const innerHollow = new THREE.Mesh(new THREE.SphereGeometry(0.102, 12, 10), SHARED_KOALA_INNER_EAR_MAT);
      innerHollow.scale.set(0.95, 0.96, 0.24);
      innerHollow.position.set(side * -0.01, -0.006, -0.042);

      earGrp.add(outerPinna, innerHollow);

      // 9 lush layered snowy-white fluffy ear-fringe plumes framing the entire ear halo!
      for (let f = 0; f < 9; f++) {
        const ang = -Math.PI * 0.72 + (f / 8) * Math.PI * 1.44;
        const rad = 0.118 + (f % 2) * 0.018;
        const plume = new THREE.Mesh(new THREE.SphereGeometry(0.048 + (f % 3) * 0.008, 10, 8), koalaCreamMat);
        plume.scale.set(1.12, 1.25, 0.62);
        plume.position.set(
          side * Math.cos(ang) * rad - side * 0.015,
          Math.sin(ang) * rad,
          -0.036 + (f % 2) * 0.012,
        );
        plume.rotation.z = side * (ang * 0.45);
        earGrp.add(plume);
      }

      // Extra plush snowy inner-ear tuft bursting from the ear base (classic real-koala fluff!)
      const innerTuft = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 8), koalaCreamMat);
      innerTuft.scale.set(1.25, 0.92, 0.56);
      innerTuft.position.set(side * -0.062, -0.02, -0.052);
      earGrp.add(innerTuft);

      headGroup.add(earGrp);
      ears.push(earGrp);
    });

    // Miniature twin-leaf silver eucalyptus sprout tucked jauntily behind left ear!
    const earSprig = new THREE.Group();
    earSprig.position.set(-0.14, 0.205, -0.035);
    earSprig.rotation.set(-0.12, 0.22, 0.36);
    const earLeaf1 = new THREE.Mesh(SHARED_EUCALYPTUS_LEAF_GEO, SHARED_EUCALYPTUS_SILVER_MAT);
    earLeaf1.scale.setScalar(0.86);
    const earLeaf2 = new THREE.Mesh(SHARED_EUCALYPTUS_LEAF_GEO, SHARED_EUCALYPTUS_LEAF_MAT);
    earLeaf2.scale.setScalar(0.76);
    earLeaf2.rotation.set(0.15, 0.25, -0.56);
    const earBud = new THREE.Mesh(SHARED_DEWDROP_GEO, SHARED_GUM_BLOSSOM_MAT);
    earBud.scale.setScalar(0.03);
    earBud.position.set(-0.01, 0.025, -0.02);
    earSprig.add(earLeaf1, earLeaf2, earBud);
    headGroup.add(earSprig);

    eyes = buildSoulfulEyes(
      headGroup,
      0.118,
      0.036,
      -0.185,
      0.044,
      '#d97706',
      '#170e0a',
      koalaCoatMat,
      mats,
      true,
      'round',
    );
    headGroup.add(skull, cowlick, chinFluff, koalaNose, koalaSmile);
    bodyGroup.add(headGroup);

    haloHeightY = 1.08;

    // =========================================================================
    // ARCHETYPE 16: QQ POLAR BEAR — Plush Arctic Snow Bear with Cozy Winter Scarf!
    // =========================================================================
  } else if (arch === 'qq_polar_bear') {
    const polarCoatMat = createCreatureMaterial(mats, realism, {
      color: primaryColor,
      map: mats.qqVelvetFurMap,
      roughnessMap: mats.qqVelvetRoughnessMap,
      normalMap: mats.furNormal,
      normalScale: 0.7,
      roughness: 0.68,
      metalness: 0.02,
      sheen: 0.85,
      sheenRoughness: 0.52,
      sheenColor: 0xbae6fd,
    });

    // Broad, huggable plush arctic bear torso (LatheGeometry rotated horizontally along Z)
    const bearBodyPts = [
      new THREE.Vector2(0.01, -0.4),
      new THREE.Vector2(0.21, -0.34),
      new THREE.Vector2(0.305, -0.18),
      new THREE.Vector2(0.325, 0.02),
      new THREE.Vector2(0.31, 0.22),
      new THREE.Vector2(0.23, 0.35),
      new THREE.Vector2(0.01, 0.41),
    ];
    const bearTorsoGeo = new THREE.LatheGeometry(bearBodyPts, 24);
    bearTorsoGeo.rotateX(Math.PI / 2);
    const bearTorso = new THREE.Mesh(bearTorsoGeo, polarCoatMat);
    bearTorso.position.set(0, 0.43, 0.02);
    bearTorso.scale.set(1.04, 0.96, 1.0);
    bearTorso.castShadow = true;

    // Soft snowy belly cushion & broad muscular polar shoulder hump
    const bearBelly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), bellyMat);
    bearBelly.scale.set(1.05, 0.68, 1.32);
    bearBelly.position.set(0, 0.28, 0.01);

    const shoulderHump = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), polarCoatMat);
    shoulderHump.scale.set(1.12, 0.85, 1.05);
    shoulderHump.position.set(0, 0.56, -0.18);

    // Cozy ribbed crimson-berry & aurora-teal winter knit scarf + fluttering tail + ice crystal pin!
    const scarfCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.205, 0.068, 10, 24),
      SHARED_POLAR_SCARF_RED_MAT,
    );
    scarfCollar.rotation.x = Math.PI / 2 + 0.34;
    scarfCollar.position.set(0, 0.57, -0.27);

    const scarfStripeGeo = new THREE.TorusGeometry(0.072, 0.014, 8, 14);
    [-0.95, 0, 0.95].forEach((a) => {
      const band = new THREE.Mesh(scarfStripeGeo, SHARED_POLAR_SCARF_TEAL_MAT);
      band.position.set(Math.sin(a) * 0.205, 0.56 - Math.cos(a) * 0.065, -0.27 - Math.cos(a) * 0.195);
      band.rotation.y = a;
      bodyGroup.add(band);
    });

    const iceBrooch = new THREE.Mesh(SHARED_CRYSTAL_HORN_GEO, SHARED_POLAR_ICE_GEM_MAT);
    iceBrooch.scale.set(0.042, 0.062, 0.028);
    iceBrooch.position.set(0, 0.505, -0.495);
    iceBrooch.rotation.x = -0.35;

    // Fluttering winter scarf tail sweeping back over left shoulder (animated via capeMesh!)
    const scarfTailGroup = new THREE.Group();
    scarfTailGroup.position.set(-0.14, 0.57, -0.21);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.08, 0.03, 0.14),
      new THREE.Vector3(-0.14, -0.02, 0.28),
      new THREE.Vector3(-0.18, -0.09, 0.4),
    ]);
    const scarfTailMesh = new THREE.Mesh(
      createTaperedTubeGeometry(tailCurve, 12, 0.056, 0.044, 10, 0.4),
      SHARED_POLAR_SCARF_RED_MAT,
    );
    scarfTailMesh.scale.set(0.75, 0.45, 1.0);
    const scarfTipBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.088, 0.042, 0.09),
      SHARED_POLAR_SCARF_TEAL_MAT,
    );
    scarfTipBand.position.set(-0.165, -0.065, 0.355);
    scarfTipBand.rotation.set(0.38, -0.25, 0.2);
    scarfTailGroup.add(scarfTailMesh, scarfTipBand);
    bodyGroup.add(scarfTailGroup);
    capeMesh = scarfTailGroup;

    bodyGroup.add(bearTorso, bearBelly, shoulderHump, scarfCollar, iceBrooch);

    // 4 Sturdy chubby polar bear legs with sculpted wide paws, 3 toe beans & dark paw pads!
    const bearLegGeo = new THREE.CapsuleGeometry(0.088, 0.14, 8, 12);
    const bearPawGeo = new THREE.SphereGeometry(0.095, 14, 12);
    const bearToeGeo = new THREE.SphereGeometry(0.032, 8, 6);
    const bearPadGeo = new THREE.SphereGeometry(0.052, 8, 6);
    [
      [-0.18, -0.22],
      [0.18, -0.22],
      [-0.185, 0.24],
      [0.185, 0.24],
    ].forEach(([lx, lz]) => {
      const legGrp = new THREE.Group();
      legGrp.position.set(lx, 0.34, lz);

      const upper = new THREE.Mesh(bearLegGeo, polarCoatMat);
      upper.position.y = -0.105;

      const paw = new THREE.Mesh(bearPawGeo, polarCoatMat);
      paw.scale.set(1.08, 0.52, 1.32);
      paw.position.set(0, -0.292, -0.028);

      const pad = new THREE.Mesh(bearPadGeo, SHARED_POLAR_PAW_PAD_MAT);
      pad.scale.set(1.1, 0.3, 1.15);
      pad.position.set(0, -0.33, -0.025);

      [-0.048, 0, 0.048].forEach((tx, tIdx) => {
        const toe = new THREE.Mesh(bearToeGeo, polarCoatMat);
        toe.scale.set(0.88, 0.82, 1.15);
        toe.position.set(tx, -0.304, -0.125 - (tIdx === 1 ? 0.014 : 0));
        legGrp.add(toe);
      });

      legGrp.add(upper, paw, pad);
      bodyGroup.add(legGrp);
      legs.push(legGrp);
    });

    // Fluffy snow pom-pom polar bear tail
    const bearTailGrp = new THREE.Group();
    bearTailGrp.position.set(0, 0.44, 0.42);
    const bearTail = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), polarCoatMat);
    bearTail.scale.set(0.95, 0.92, 1.1);
    bearTail.position.set(0, 0.01, 0.045);
    bearTailGrp.add(bearTail);
    bodyGroup.add(bearTailGrp);
    tail = bearTailGrp;

    // Refined sculpted Polar Bear head + smooth anatomical tapered bear muzzle (ZERO boxiness!)
    headGroup.position.set(0, 0.68, -0.36);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.205, 22, 18), polarCoatMat);
    skull.scale.set(1.04, 0.94, 1.08);
    skull.castShadow = true;

    // Plush round cheek ruffs framing the bear's warm face
    const bearCheekGeo = new THREE.SphereGeometry(0.092, 12, 10);
    [-1, 1].forEach((side) => {
      const cheek = new THREE.Mesh(bearCheekGeo, polarCoatMat);
      cheek.scale.set(0.95, 0.84, 0.92);
      cheek.position.set(side * 0.145, -0.048, -0.04);
      headGroup.add(cheek);
    });

    // Organic smooth-tapered polar bear muzzle blending seamlessly from brow to soft nose tip
    const bearMuzzleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.008, -0.06),
      new THREE.Vector3(0, -0.02, -0.155),
      new THREE.Vector3(0, -0.036, -0.232),
    ]);
    const bearMuzzle = new THREE.Mesh(
      createTaperedTubeGeometry(bearMuzzleCurve, 14, 0.114, 0.064, 18, 0.68, 0.014),
      polarCoatMat,
    );
    bearMuzzle.castShadow = true;

    // Soft velvety white lower chin & twin gentle bear muzzle pads + warm smile curve
    const bearChin = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), bellyMat);
    bearChin.scale.set(1.05, 0.72, 1.38);
    bearChin.position.set(0, -0.088, -0.205);

    const bearLipGeo = new THREE.SphereGeometry(0.038, 12, 10);
    [-1, 1].forEach((side) => {
      const lip = new THREE.Mesh(bearLipGeo, bellyMat);
      lip.scale.set(1.0, 0.82, 1.05);
      lip.position.set(side * 0.032, -0.064, -0.252);
      headGroup.add(lip);
    });

    const bearSmile = new THREE.Mesh(
      new THREE.TorusGeometry(0.04, 0.0085, 6, 14, Math.PI * 0.82),
      SHARED_EYE_LASH_MAT,
    );
    bearSmile.rotation.z = Math.PI * 1.09;
    bearSmile.position.set(0, -0.068, -0.278);

    // Sculpted glossy obsidian polar bear nose pad with subtle nostrils & sunlight catchlight
    const bearNoseGrp = new THREE.Group();
    const bearNosePad = new THREE.Mesh(new THREE.SphereGeometry(0.044, 16, 14), noseMat);
    bearNosePad.scale.set(1.22, 0.84, 0.74);
    bearNosePad.position.set(0, -0.024, -0.296);
    const bearPhiltrum = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), noseMat);
    bearPhiltrum.position.set(0, -0.048, -0.292);
    const bearNostrilGeo = new THREE.SphereGeometry(0.01, 8, 6);
    [-1, 1].forEach((side) => {
      const n = new THREE.Mesh(bearNostrilGeo, SHARED_EYE_LASH_MAT);
      n.position.set(side * 0.024, -0.026, -0.32);
      bearNoseGrp.add(n);
    });
    const bearNoseGlint = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 6), SHARED_GLINT_MAT);
    bearNoseGlint.position.set(-0.014, -0.012, -0.325);
    bearNoseGrp.add(bearNosePad, bearPhiltrum, bearNoseGlint);

    // Classic small rounded polar bear ears with soft frost-tinted hollows
    const bearEarOutGeo = new THREE.SphereGeometry(0.072, 14, 12);
    const bearEarInGeo = new THREE.SphereGeometry(0.044, 10, 8);
    [-1, 1].forEach((side) => {
      const earGrp = new THREE.Group();
      earGrp.position.set(side * 0.145, 0.145, 0.01);
      earGrp.rotation.z = side * -0.26;
      earGrp.userData.baseRotZ = earGrp.rotation.z;
      const earOut = new THREE.Mesh(bearEarOutGeo, polarCoatMat);
      earOut.scale.set(1.02, 1.0, 0.56);
      const earIn = new THREE.Mesh(bearEarInGeo, SHARED_POLAR_INNER_EAR_MAT);
      earIn.scale.set(0.95, 0.92, 0.42);
      earIn.position.set(0, -0.004, -0.024);
      earGrp.add(earOut, earIn);
      headGroup.add(earGrp);
      ears.push(earGrp);
    });

    // Deep glacier-sapphire soulful eyes framed crisply above the tapered bear muzzle
    eyes = buildSoulfulEyes(
      headGroup,
      0.106,
      0.042,
      -0.155,
      0.044,
      '#38bdf8',
      '#0c2438',
      polarCoatMat,
      mats,
      true,
      'round',
    );
    headGroup.add(skull, bearMuzzle, bearChin, bearSmile, bearNoseGrp);
    bodyGroup.add(headGroup);

    haloHeightY = 1.18;
  } else if (arch === 'qq_snake') {
    // =========================================================================
    // SHOWSTOPPER SPECIES #17 — ROYAL DESERT SNAKE QQ ("Sunspire Cobra-Serpent")
    // Iridescent desert-jade scaled coil, sculpted ventral belly plates, flared
    // golden sun-eye royal hood, adorable jewel-viper head with flicking forked
    // tongue, brass sun-circlet crown, and animated rattling golden tail beads!
    // =========================================================================
    const snakeScaleMat = createCreatureMaterial(mats, realism, {
      color: divineFinish ? primaryColor : primaryColor.clone(),
      normalMap: mats.scaleNormal,
      normalScale: 0.84,
      roughness: 0.34,
      metalness: 0.14,
      clearcoat: 0.52,
      clearcoatRoughness: 0.24,
      iridescence: 0.42,
      iridescenceIOR: 1.38,
    });
    const snakeBellyMat = createCreatureMaterial(mats, realism, {
      color: new THREE.Color('#fef3c7'),
      roughness: 0.48,
      metalness: 0.04,
      sheen: 0.35,
      sheenColor: new THREE.Color('#fde68a'),
    });
    const snakeGoldMat = new THREE.MeshStandardMaterial({
      color: 0xf5b83d,
      emissive: 0x7c4a08,
      emissiveIntensity: 0.24,
      roughness: 0.24,
      metalness: 0.72,
    });
    const snakeTurquoiseMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x0d9488,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.16,
    });
    const tongueMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0x881337,
      emissiveIntensity: 0.28,
      roughness: 0.32,
    });

    // 1. Continuous 1.5-turn coiled serpent body rising gracefully into a proud S-curve neck
    const coilCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.24, 0.11, 0.24),
      new THREE.Vector3(-0.08, 0.12, 0.36),
      new THREE.Vector3(-0.34, 0.14, 0.12),
      new THREE.Vector3(-0.32, 0.16, -0.2),
      new THREE.Vector3(-0.02, 0.18, -0.34),
      new THREE.Vector3(0.28, 0.21, -0.14),
      new THREE.Vector3(0.26, 0.26, 0.16),
      new THREE.Vector3(-0.02, 0.32, 0.24),
      new THREE.Vector3(-0.18, 0.42, 0.06),
      new THREE.Vector3(-0.06, 0.56, -0.06),
      new THREE.Vector3(0.0, 0.72, -0.09),
      new THREE.Vector3(0.0, 0.85, -0.16),
    ]);
    const coilGeo = createTaperedTubeGeometry(
      coilCurve,
      44,
      0.112,
      0.082,
      14,
      0.72,
      0.028,
      3.0,
    );
    const coilMesh = new THREE.Mesh(coilGeo, snakeScaleMat);
    coilMesh.castShadow = true;
    coilMesh.receiveShadow = true;
    bodyGroup.add(coilMesh);

    // 2. Sculpted golden-amber diamond dorsal markings along the curving spine
    const diamondGeo = new THREE.OctahedronGeometry(0.048, 0);
    for (let d = 0; d < 9; d++) {
      const u = 0.14 + (d / 8) * 0.68;
      const pt = coilCurve.getPoint(u);
      const tan = coilCurve.getTangent(u);
      const mark = new THREE.Mesh(diamondGeo, d % 2 === 0 ? snakeGoldMat : snakeTurquoiseMat);
      mark.position.set(pt.x, pt.y + 0.095, pt.z);
      mark.scale.set(0.82, 0.26, 1.35);
      mark.rotation.y = Math.atan2(tan.x, tan.z);
      bodyGroup.add(mark);
    }

    // 3. Cream-gold ridged ventral belly plates curving up the proud chest
    for (let v = 0; v < 7; v++) {
      const u = 0.7 + (v / 6) * 0.26;
      const pt = coilCurve.getPoint(u);
      const plate = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 8), snakeBellyMat);
      plate.scale.set(1.16, 0.44, 0.54);
      plate.position.set(pt.x, pt.y - 0.01, pt.z - 0.068);
      bodyGroup.add(plate);
    }

    // 4. Flared Royal Desert Cobra Hood behind the neck with golden sun-eye chevron rings
    const hoodGroup = new THREE.Group();
    hoodGroup.position.set(0, 0.72, -0.09);
    hoodGroup.rotation.x = 0.12;
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 14), snakeScaleMat);
      wing.scale.set(0.76, 1.18, 0.26);
      wing.position.set(side * 0.135, 0.02, 0.025);
      wing.rotation.z = side * -0.18;
      wing.rotation.y = side * -0.24;
      wing.castShadow = true;

      const innerGlow = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), snakeBellyMat);
      innerGlow.scale.set(0.62, 1.04, 0.18);
      innerGlow.position.set(side * 0.115, 0.01, -0.015);
      innerGlow.rotation.z = side * -0.18;
      innerGlow.rotation.y = side * -0.24;

      const eyeSpotRing = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.012, 8, 16), snakeGoldMat);
      eyeSpotRing.position.set(side * 0.165, 0.045, -0.032);
      eyeSpotRing.rotation.y = side * -0.28;
      const eyeSpotCore = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), snakeTurquoiseMat);
      eyeSpotCore.scale.set(1, 1.2, 0.45);
      eyeSpotCore.position.set(side * 0.165, 0.045, -0.036);

      hoodGroup.add(wing, innerGlow, eyeSpotRing, eyeSpotCore);
    });
    const hoodCollar = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.022, 8, 20), snakeGoldMat);
    hoodCollar.rotation.x = Math.PI / 2 + 0.22;
    hoodCollar.position.set(0, -0.1, -0.02);
    hoodGroup.add(hoodCollar);
    bodyGroup.add(hoodGroup);

    // 5. Animated Rattling Golden Tail Tip curling playfully up on the back-right flank
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0.26, 0.13, 0.24);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.14, 0.08, 0.08),
      new THREE.Vector3(0.18, 0.24, 0.02),
      new THREE.Vector3(0.13, 0.4, -0.04),
    ]);
    const tailStem = new THREE.Mesh(
      createTaperedTubeGeometry(tailCurve, 14, 0.068, 0.03, 10, 0.82, 0.008, 1.8),
      snakeScaleMat,
    );
    tailStem.castShadow = true;
    tailPivot.add(tailStem);
    // 4 stacked golden rattle beads + glowing turquoise tip charm
    const rattleOffsets: [number, number, number, number][] = [
      [0.135, 0.43, -0.045, 0.052],
      [0.125, 0.49, -0.052, 0.046],
      [0.115, 0.545, -0.058, 0.038],
      [0.108, 0.595, -0.062, 0.028],
    ];
    rattleOffsets.forEach(([rx, ry, rz, rad], idx) => {
      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(rad, 12, 10),
        idx === 3 ? snakeTurquoiseMat : snakeGoldMat,
      );
      bead.scale.set(1.05, 0.85, 1.05);
      bead.position.set(rx, ry, rz);
      tailPivot.add(bead);
    });
    bodyGroup.add(tailPivot);
    tail = tailPivot;

    // 6. Expressive Sculpted Desert Serpent Head + Sun-Circlet Diadem + Playful Forked Tongue
    headGroup.position.set(0, 0.89, -0.2);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.185, 22, 18), snakeScaleMat);
    skull.scale.set(1.14, 0.82, 1.24);
    skull.castShadow = true;

    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 14), snakeScaleMat);
    snout.scale.set(1.02, 0.66, 1.18);
    snout.position.set(0, -0.022, -0.155);
    snout.castShadow = true;

    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), snakeBellyMat);
    jaw.scale.set(0.96, 0.44, 1.08);
    jaw.position.set(0, -0.064, -0.115);

    // Sculpted cute brow ridges framing the soulful golden slit eyes
    [-1, 1].forEach((side) => {
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.075, 6, 10), snakeScaleMat);
      brow.position.set(side * 0.115, 0.088, -0.1);
      brow.rotation.z = Math.PI / 2 + side * -0.25;
      brow.rotation.y = side * 0.35;
      headGroup.add(brow);

      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), SHARED_EYE_LASH_MAT);
      nostril.position.set(side * 0.044, -0.008, -0.275);
      headGroup.add(nostril);
    });

    // Ornate golden desert sun-circlet crown & central glowing turquoise crest gem
    const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.016, 8, 20, Math.PI * 1.2), snakeGoldMat);
    circlet.rotation.x = Math.PI / 2 - 0.18;
    circlet.rotation.z = -Math.PI * 0.6;
    circlet.position.set(0, 0.115, -0.055);
    const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), snakeTurquoiseMat);
    crownGem.scale.set(0.82, 1.35, 0.62);
    crownGem.position.set(0, 0.155, -0.135);
    headGroup.add(circlet, crownGem);

    // Gentle friendly smile & cute flicking coral forked tongue
    const snakeSmileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.085, -0.052, -0.215),
      new THREE.Vector3(-0.042, -0.068, -0.268),
      new THREE.Vector3(0.0, -0.062, -0.285),
      new THREE.Vector3(0.042, -0.068, -0.268),
      new THREE.Vector3(0.085, -0.052, -0.215),
    ]);
    const snakeSmile = new THREE.Mesh(
      new THREE.TubeGeometry(snakeSmileCurve, 18, 0.009, 6, false),
      SHARED_EYE_LASH_MAT,
    );

    const tongueGroup = new THREE.Group();
    tongueGroup.position.set(0, -0.064, -0.278);
    const tongueStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, 0.095, 6), tongueMat);
    tongueStem.rotation.x = Math.PI / 2 + 0.18;
    tongueStem.position.set(0, -0.008, -0.042);
    [-1, 1].forEach((side) => {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.044, 5), tongueMat);
      tip.rotation.x = -Math.PI / 2 + 0.16;
      tip.rotation.z = side * -0.36;
      tip.position.set(side * 0.016, -0.018, -0.098);
      tongueGroup.add(tip);
    });
    tongueGroup.add(tongueStem);

    // Soulful luminous golden-amber slit eyes
    eyes = buildSoulfulEyes(
      headGroup,
      0.114,
      0.036,
      -0.142,
      0.046,
      '#fbbf24',
      '#1e1408',
      snakeScaleMat,
      mats,
      true,
      'slit',
    );

    headGroup.add(skull, snout, jaw, snakeSmile, tongueGroup);
    bodyGroup.add(headGroup);

    haloHeightY = 1.32;
  } else if (arch === 'qq_crystal_bat') {
    // =========================================================================
    // ARCHETYPE 18: CRYSTAL BAT (Prism Grotto Secret Rare) — Ultra-Plush Midnight
    // Velvet Echo-Bat with Fluffy Snowy-Lavender Neck Ruff, 2-Joint Articulated
    // Veined Crystal-Membrane Chiropteran Wings, Sculpted Concave Fluted Pinnae,
    // Heart Leaf-Nose, Articulated Prism Lantern Tail & Orbiting Sonic Echoes!
    // =========================================================================
    const batCoatMat = createCreatureMaterial(mats, realism, {
      color: divineFinish ? primaryColor : new THREE.Color(primaryColor),
      map: divineFinish ? null : mats.qqVelvetFurMap,
      roughnessMap: divineFinish ? null : mats.qqVelvetRoughnessMap,
      normalMap: mats.furNormal,
      normalScale: 0.78,
      roughness: 0.82,
      metalness: 0.04,
      sheen: 0.96,
      sheenRoughness: 0.52,
      sheenColor: new THREE.Color('#e9d5ff'),
    });
    const batRuffMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 1.05, sssStrength: 0.48 },
      {
        color: divineFinish ? secondaryColor : new THREE.Color('#f5edff'),
        map: divineFinish ? null : mats.qqVelvetFurMap,
        roughnessMap: divineFinish ? null : mats.qqVelvetRoughnessMap,
        normalMap: mats.furNormal,
        normalScale: 0.66,
        roughness: 0.84,
        metalness: 0.02,
        sheen: 0.98,
        sheenRoughness: 0.48,
        sheenColor: 0xffffff,
      },
    );
    const wingMembraneMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 1.15, sssStrength: 0.62, pearlGlowStrength: 0.65 },
      {
        color: '#ffffff',
        map: mats.qqBatWingMap,
        emissiveMap: mats.qqBatWingEmissiveMap,
        normalMap: mats.qqBatWingNormal,
        normalScale: 0.72,
        emissive: '#c084fc',
        emissiveIntensity: 0.88,
        roughness: 0.24,
        metalness: 0.14,
        clearcoat: 0.62,
        clearcoatRoughness: 0.18,
        iridescence: 0.78,
        iridescenceIOR: 1.42,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      },
    );
    emissivePulseMat = wingMembraneMat;

    const crystalJewelMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 1.1, pearlGlowStrength: 0.72 },
      {
        color: '#a5f3fc',
        normalMap: mats.qqPangolinCrystalNormal,
        normalScale: 0.35,
        emissive: '#22d3ee',
        emissiveIntensity: 0.85,
        roughness: 0.12,
        metalness: 0.24,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        iridescence: 0.85,
      },
    );
    const earInnerMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.95, sssStrength: 0.55 },
      {
        color: '#f5d0fe',
        normalMap: mats.organicNormal,
        normalScale: 0.32,
        emissive: '#c026d3',
        emissiveIntensity: 0.32,
        roughness: 0.52,
        sheen: 0.65,
        sheenColor: '#fae8ff',
      },
    );

    // 1. High-Poly 26-Segment Sculpted Plump Teardrop Bat Torso + Fluffy Snowy-Lavender Neck Ruff!
    const batTorsoPts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.11, 0.03),
      new THREE.Vector2(0.205, 0.13),
      new THREE.Vector2(0.242, 0.27),
      new THREE.Vector2(0.225, 0.4),
      new THREE.Vector2(0.165, 0.49),
      new THREE.Vector2(0.01, 0.52),
    ];
    const torso = new THREE.Mesh(new THREE.LatheGeometry(batTorsoPts, 26), batCoatMat);
    torso.scale.set(0.98, 1.0, 0.92);
    torso.position.set(0, 0.31, 0.01);
    torso.castShadow = true;

    // Plush heart-shaped lavender-cream velvet chest fluff
    const chestFluff = new THREE.Mesh(new THREE.SphereGeometry(0.185, 22, 18), batRuffMat);
    chestFluff.scale.set(0.95, 1.04, 0.68);
    chestFluff.position.set(0, 0.56, -0.13);

    // Fluffy 12-tuft Honduran/vesper bat neck ruff collar framing the head!
    const ruffGroup = new THREE.Group();
    ruffGroup.position.set(0, 0.72, -0.05);
    for (let r = 0; r < 12; r++) {
      const a = (r / 12) * Math.PI * 2;
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), batRuffMat);
      const frontBoost = Math.max(0, -Math.cos(a)) * 0.28;
      tuft.scale.set(0.92, 0.76 + frontBoost * 0.4, 1.32 + frontBoost);
      tuft.position.set(Math.sin(a) * 0.175, -frontBoost * 0.05, Math.cos(a) * 0.165);
      tuft.rotation.y = a;
      tuft.rotation.x = 0.28;
      ruffGroup.add(tuft);
    }

    // 2. Cute Tucked Dangling Bat Feet with 3 Curved Crystal Gripping Talons Each
    [-1, 1].forEach((side) => {
      const foot = new THREE.Group();
      foot.position.set(side * 0.098, 0.33, -0.02);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.075, 8, 12), batCoatMat);
      thigh.rotation.x = 0.25;
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), batCoatMat);
      paw.scale.set(1.05, 0.72, 1.25);
      paw.position.set(0, -0.062, -0.02);
      foot.add(thigh, paw);
      for (let t = -1; t <= 1; t++) {
        const clawCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(t * 0.014, -0.068, -0.04),
          new THREE.Vector3(t * 0.016, -0.092, -0.062),
          new THREE.Vector3(t * 0.016, -0.118, -0.048),
        ]);
        const claw = new THREE.Mesh(
          createTaperedTubeGeometry(clawCurve, 8, 0.0085, 0.002, 6, 0.8),
          crystalJewelMat,
        );
        foot.add(claw);
      }
      bodyGroup.add(foot);
      legs.push(foot);
    });

    // 3. Two-Stage Articulated Chiropteran Crystal-Membrane Wings (`wings` shoulder + `wingWrists` hand-fan!)
    [-1, 1].forEach((side) => {
      const wingGrp = new THREE.Group();
      wingGrp.position.set(side * 0.185, 0.62, 0.02);

      // Inner shoulder-to-wrist humerus & radius bone
      const innerBoneCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.08, 0),
        new THREE.Vector3(side * 0.14, 0.145, -0.018),
        new THREE.Vector3(side * 0.295, 0.15, 0.012),
      ]);
      const innerBone = new THREE.Mesh(
        createTaperedTubeGeometry(innerBoneCurve, 14, 0.028, 0.019, 10, 0.75),
        batCoatMat,
      );

      // Smooth cambered inner patagium membrane
      const innerMembrane = new THREE.Mesh(SHARED_BAT_INNER_MEMBRANE_GEO, wingMembraneMat);
      innerMembrane.scale.x = side;
      innerMembrane.castShadow = true;

      // Curved crystal wrist thumb-claw
      const thumbCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.285, 0.155, 0.008),
        new THREE.Vector3(side * 0.305, 0.215, -0.024),
        new THREE.Vector3(side * 0.29, 0.245, -0.045),
      ]);
      const thumbClaw = new THREE.Mesh(
        createTaperedTubeGeometry(thumbCurve, 8, 0.014, 0.003, 7, 0.8),
        crystalJewelMat,
      );
      wingGrp.add(innerBone, innerMembrane, thumbClaw);

      // Articulated Outer Hand-Wing pivoted cleanly at the wrist joint!
      const wristGrp = new THREE.Group();
      wristGrp.position.set(side * 0.295, 0, 0.012);
      wristGrp.userData.side = side;

      const outerMembrane = new THREE.Mesh(SHARED_BAT_OUTER_MEMBRANE_GEO, wingMembraneMat);
      outerMembrane.scale.x = side;
      outerMembrane.castShadow = true;
      wristGrp.add(outerMembrane);

      // 3 sweeping anatomical chiropteran finger-spar bones radiating from the wrist!
      const fingerTargets: Array<[number, number, number, number]> = [
        [0.48, 0.02, 0.055, 0.015],  // Leading 3rd digit out to wingtip
        [0.33, -0.13, 0.036, 0.012], // Mid 4th digit to scallop peak 1
        [0.15, -0.15, 0.018, 0.011], // Inner 5th digit to scallop peak 2
      ];
      fingerTargets.forEach(([fx, fy, fz, baseR]) => {
        const fCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.15, 0),
          new THREE.Vector3(side * fx * 0.52, 0.15 + (fy - 0.15) * 0.42, fz * 0.35),
          new THREE.Vector3(side * fx, fy, fz),
        ]);
        const spar = new THREE.Mesh(
          createTaperedTubeGeometry(fCurve, 12, baseR, 0.004, 8, 0.8),
          batCoatMat,
        );
        const dewTip = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), crystalJewelMat);
        dewTip.scale.set(1.25, 0.85, 0.85);
        dewTip.position.set(side * fx, fy, fz);
        wristGrp.add(spar, dewTip);
      });

      wingGrp.add(wristGrp);
      bodyGroup.add(wingGrp);
      wings.push(wingGrp);
      wingWrists.push(wristGrp);
    });

    // 4. Two-Stage Articulated Pendulum Tail Holding a Smooth Lathed Prism Teardrop Lantern!
    const batTailGrp = new THREE.Group();
    batTailGrp.position.set(0, 0.36, 0.14);
    const batTailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.09, 0.14),
      new THREE.Vector3(0, -0.05, 0.28),
    ]);
    const batTailMesh = new THREE.Mesh(
      createTaperedTubeGeometry(batTailCurve, 16, 0.032, 0.013, 10, 0.8),
      batCoatMat,
    );
    batTailGrp.add(batTailMesh);

    const lanternPivot = new THREE.Group();
    lanternPivot.position.set(0, -0.05, 0.285);
    const lanternPts = [
      new THREE.Vector2(0.005, -0.09),
      new THREE.Vector2(0.042, -0.045),
      new THREE.Vector2(0.054, 0.0),
      new THREE.Vector2(0.032, 0.052),
      new THREE.Vector2(0.005, 0.082),
    ];
    const tailLantern = new THREE.Mesh(new THREE.LatheGeometry(lanternPts, 16), crystalJewelMat);
    const tailHaloRing = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.006, 8, 20), earInnerMat);
    tailHaloRing.rotation.x = Math.PI / 2;
    lanternPivot.add(tailLantern, tailHaloRing);
    batTailGrp.add(lanternPivot);
    bodyGroup.add(batTailGrp);
    tail = batTailGrp;
    tailTip = lanternPivot;

    // 5. High-Poly Sculpted Echo-Bat Head with Concave Fluted Pinnae, Heart Leaf-Nose & Fuzzy Cheeks!
    headGroup.position.set(0, 0.85, -0.07);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.225, 28, 22), batCoatMat);
    skull.scale.set(1.12, 0.96, 1.02);
    skull.castShadow = true;

    // Fluffy plush bat cheek tufts
    [-1, 1].forEach((side) => {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), batCoatMat);
      cheek.scale.set(1.15, 0.82, 0.88);
      cheek.position.set(side * 0.165, -0.045, -0.075);
      headGroup.add(cheek);
    });

    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.102, 18, 14), batRuffMat);
    muzzle.scale.set(1.18, 0.78, 0.85);
    muzzle.position.set(0, -0.052, -0.172);

    // Sculpted beveled Heart-Shaped Leaf-Nose (authentic leaf-nosed bat charm!)
    const leafNoseShape = new THREE.Shape();
    leafNoseShape.moveTo(0, -0.026);
    leafNoseShape.bezierCurveTo(0.032, -0.022, 0.036, 0.008, 0, 0.038);
    leafNoseShape.bezierCurveTo(-0.036, 0.008, -0.032, -0.022, 0, -0.026);
    const leafNoseGeo = new THREE.ExtrudeGeometry(leafNoseShape, {
      depth: 0.01,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
      curveSegments: 10,
    });
    const batNose = new THREE.Mesh(leafNoseGeo, earInnerMat);
    batNose.position.set(0, -0.026, -0.246);
    batNose.rotation.x = -0.18;

    // Smooth lathed forehead crystal star-drop jewel
    const browGem = new THREE.Mesh(new THREE.SphereGeometry(0.038, 16, 12), crystalJewelMat);
    browGem.scale.set(0.75, 1.32, 0.55);
    browGem.position.set(0, 0.125, -0.195);

    // Oversized Concave Spoon-Cupped Acoustic Echo-Ears (registered in `ears[]` for radar swivels!)
    [-1, 1].forEach((side) => {
      const earPivot = new THREE.Group();
      const baseRotZ = side * -0.34;
      earPivot.position.set(side * 0.135, 0.13, 0.01);
      earPivot.rotation.set(-0.1, side * 0.22, baseRotZ);
      earPivot.userData.baseRotZ = baseRotZ;

      const outerPinna = new THREE.Mesh(SHARED_BAT_CUPPED_EAR_GEO, batCoatMat);
      outerPinna.castShadow = true;
      const innerPinna = new THREE.Mesh(SHARED_BAT_CUPPED_EAR_GEO, earInnerMat);
      innerPinna.scale.set(0.8, 0.88, 0.72);
      innerPinna.position.set(0, 0.018, -0.009);

      // Cute fluffy inner ear-base tragus fur puff
      const earFluff = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), batRuffMat);
      earFluff.scale.set(1.1, 0.85, 0.8);
      earFluff.position.set(0, 0.04, -0.022);

      earPivot.add(outerPinna, innerPinna, earFluff);
      headGroup.add(earPivot);
      ears.push(earPivot);
    });

    // Gentle bat smile & tiny curved ivory fangs
    const batSmileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.052, -0.072, -0.215),
      new THREE.Vector3(0, -0.086, -0.236),
      new THREE.Vector3(0.052, -0.072, -0.215),
    ]);
    const batSmile = new THREE.Mesh(
      new THREE.TubeGeometry(batSmileCurve, 12, 0.006, 6, false),
      SHARED_EYE_LASH_MAT,
    );
    [-1, 1].forEach((side) => {
      const fangCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.034, -0.075, -0.222),
        new THREE.Vector3(side * 0.032, -0.104, -0.224),
      ]);
      const fang = new THREE.Mesh(
        createTaperedTubeGeometry(fangCurve, 6, 0.0085, 0.0018, 6, 0.85),
        SHARED_HORN_IVORY_MAT,
      );
      headGroup.add(fang);
    });

    eyes = buildSoulfulEyes(
      headGroup,
      0.098,
      0.032,
      -0.178,
      0.058,
      '#fb7185',
      '#240718',
      batCoatMat,
      mats,
      true,
      'round',
    );

    // 3 Orbiting Glowing Bioluminescent Sonic-Crystal Motes
    const batOrbSpecs: [number, number, number, number, number][] = [
      [0.4, 0.56, 0.82, 0.032, 2.1],
      [2.5, 0.62, 0.64, 0.026, 2.5],
      [4.6, 0.54, 0.94, 0.03, 1.8],
    ];
    for (const [bAng, bRad, bY, bSize, bSpeed] of batOrbSpecs) {
      const orb = new THREE.Mesh(SHARED_BUBBLE_GEO, crystalJewelMat);
      orb.scale.setScalar(bSize);
      orb.position.set(Math.cos(bAng) * bRad, bY, Math.sin(bAng) * bRad);
      orb.userData.baseAngle = bAng;
      orb.userData.orbitRadius = bRad;
      orb.userData.baseY = bY;
      orb.userData.bobSpeed = bSpeed;
      bodyGroup.add(orb);
      ambientOrbs.push(orb);
    }

    headGroup.add(skull, muzzle, batNose, browGem, batSmile);
    bodyGroup.add(torso, chestFluff, ruffGroup, headGroup);
    haloHeightY = 1.42;
  } else if (arch === 'qq_glow_gecko') {
    // =========================================================================
    // ARCHETYPE 19: GLOW GECKO (Prism Grotto Secret Rare) — Wet Pebbled-Skin
    // Bioluminescent Cave Gecko with ~1,200 Sobel-Mapped Dermal Tubercles,
    // Glowing Neon-Mint Constellation Rosettes, Pulsing Gular Throat Pouch,
    // 5-Digit Fanned Lamellae Toe Pads & 2-Stage Articulated Fat-Gecko Tail!
    // =========================================================================
    const geckoSkinMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 1.08, sssStrength: 0.54, pearlGlowStrength: 0.52 },
      {
        color: divineFinish ? primaryColor : new THREE.Color('#ffffff'),
        map: divineFinish ? null : mats.qqGeckoSkinMap,
        emissiveMap: divineFinish ? null : mats.qqGeckoEmissiveMap,
        normalMap: mats.qqGeckoNormal,
        normalScale: 0.94,
        emissive: '#34d399',
        emissiveIntensity: 0.85,
        roughness: 0.26,
        metalness: 0.06,
        clearcoat: 0.86,
        clearcoatRoughness: 0.12,
        iridescence: 0.44,
        iridescenceIOR: 1.38,
      },
    );
    emissivePulseMat = geckoSkinMat;

    const geckoBellyMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.92, sssStrength: 0.62 },
      {
        color: divineFinish ? secondaryColor : new THREE.Color('#d1fae5'),
        normalMap: mats.bellyRibNormal,
        normalScale: 0.36,
        emissive: '#10b981',
        emissiveIntensity: 0.16,
        roughness: 0.36,
        metalness: 0.02,
        clearcoat: 0.52,
        clearcoatRoughness: 0.2,
      },
    );
    const bioMintMat = createCreatureMaterial(
      mats,
      { ...realism, pearlGlowStrength: 0.65 },
      {
        color: '#a7f3d0',
        normalMap: mats.organicNormal,
        normalScale: 0.28,
        emissive: '#34d399',
        emissiveIntensity: 0.92,
        roughness: 0.2,
        clearcoat: 0.8,
      },
    );
    const bioCyanMat = createCreatureMaterial(
      mats,
      { ...realism, pearlGlowStrength: 0.68 },
      {
        color: '#a5f3fc',
        emissive: '#22d3ee',
        emissiveIntensity: 0.88,
        roughness: 0.18,
        clearcoat: 0.85,
      },
    );

    // Seamless wrap-free dorsal & flank UV projection: eliminates 100% of tube end-cap polar UV pinching!
    const applyDorsalSkinUVs = (
      geo: THREE.BufferGeometry,
      scaleU = 1.35,
      scaleV = 1.18,
      offsetU = 0.5,
      offsetV = 0.5,
    ): THREE.BufferGeometry => {
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const flankSpread = 1 + Math.max(0, 0.18 - vy) * 1.35;
        uv.setXY(i, offsetU + vx * flankSpread * scaleU, offsetV + vz * scaleV);
      }
      uv.needsUpdate = true;
      return geo;
    };

    // 1. High-Poly 36x20 Continuous S-Curved Supple Amphibian Spine & Ribcage!
    const bodyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.26, -0.3),
      new THREE.Vector3(-0.015, 0.28, -0.14),
      new THREE.Vector3(0.018, 0.285, 0.04),
      new THREE.Vector3(0, 0.245, 0.26),
    ]);
    const torso = new THREE.Mesh(
      applyDorsalSkinUVs(
        createTaperedTubeGeometry(bodyCurve, 36, 0.148, 0.128, 20, 0.72, 0.048, 1.8),
        1.42,
        1.15,
      ),
      geckoSkinMat,
    );
    torso.scale.set(1.22, 0.82, 1.0);
    torso.castShadow = true;

    // Smooth pearlescent ventral belly contour
    const bellyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.19, -0.25),
      new THREE.Vector3(0, 0.175, 0.0),
      new THREE.Vector3(0, 0.18, 0.22),
    ]);
    const belly = new THREE.Mesh(
      createTaperedTubeGeometry(bellyCurve, 22, 0.125, 0.105, 16, 0.75, 0.036, 1.4),
      geckoBellyMat,
    );
    belly.scale.set(1.16, 0.56, 1.0);

    // Subtle soft glowing dorsal dew-crest beads along the supple spine
    for (let d = 0; d < 7; d++) {
      const u = 0.12 + (d / 6) * 0.78;
      const pt = bodyCurve.getPointAt(u);
      const crestDrop = new THREE.Mesh(
        new THREE.SphereGeometry(0.022 + Math.sin(u * Math.PI) * 0.008, 12, 10),
        d % 2 === 0 ? bioMintMat : bioCyanMat,
      );
      crestDrop.scale.set(0.75, 0.65, 1.35);
      crestDrop.position.set(pt.x * 1.22, pt.y * 0.82 + 0.132, pt.z);
      bodyGroup.add(crestDrop);
    }

    // 2. Four Anatomical 2-Joint Splayed Climbing Limbs with 5-Digit Fanned Lamellae Toe Pads!
    const geckoLegs: Array<[number, number, number, boolean]> = [
      [-0.175, -0.17, -0.32, true],
      [0.175, -0.17, 0.32, true],
      [-0.185, 0.18, -0.46, false],
      [0.185, 0.18, 0.46, false],
    ];
    geckoLegs.forEach(([lx, lz, splayY, isFront]) => {
      const side = Math.sign(lx);
      const legGrp = new THREE.Group();
      legGrp.position.set(lx, 0.22, lz);
      legGrp.rotation.y = splayY;

      // Sculpted curved 2-segment limb (humerus/femur -> elbow/knee -> wrist/ankle)
      const limbCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.095, -0.045, isFront ? -0.02 : 0.02),
        new THREE.Vector3(side * 0.135, -0.175, -0.025),
      ]);
      const limbMesh = new THREE.Mesh(
        createTaperedTubeGeometry(limbCurve, 14, 0.046, 0.028, 12, 0.75, 0.008),
        geckoSkinMat,
      );
      limbMesh.castShadow = true;

      // Fanned 5-toe climbing foot with rounded glowing adhesive spatula pads!
      const footPad = new THREE.Group();
      footPad.position.set(side * 0.135, -0.182, -0.025);
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), geckoSkinMat);
      palm.scale.set(1.15, 0.52, 1.15);
      footPad.add(palm);

      for (let t = -2; t <= 2; t++) {
        const toeAngle = t * 0.36 + side * 0.12;
        const toeLen = 0.056 - Math.abs(t) * 0.006;
        const dx = Math.sin(toeAngle) * toeLen;
        const dz = -Math.cos(toeAngle) * toeLen;
        const toeCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.002, 0),
          new THREE.Vector3(dx * 0.55, 0.008, dz * 0.55),
          new THREE.Vector3(dx, -0.004, dz),
        ]);
        const toeStem = new THREE.Mesh(
          createTaperedTubeGeometry(toeCurve, 6, 0.011, 0.008, 7),
          geckoSkinMat,
        );
        const lamellaDisc = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), bioMintMat);
        lamellaDisc.scale.set(1.05, 0.42, 1.28);
        lamellaDisc.position.set(dx, -0.006, dz);
        lamellaDisc.rotation.y = -toeAngle;
        footPad.add(toeStem, lamellaDisc);
      }

      legGrp.add(limbMesh, footPad);
      bodyGroup.add(legGrp);
      legs.push(legGrp);
    });

    // 3. Two-Stage Articulated Plump Leopard/Crested-Gecko Fat Tail (`tail` + `tailTip` + `innerGlowCore`)!
    const geckoTailGrp = new THREE.Group();
    geckoTailGrp.position.set(0, 0.235, 0.24);
    const proxTailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.055, 0.01, 0.16),
      new THREE.Vector3(0.065, 0.045, 0.31),
    ]);
    const proxTailMesh = new THREE.Mesh(
      applyDorsalSkinUVs(
        createTaperedTubeGeometry(proxTailCurve, 22, 0.108, 0.096, 18, 0.65, 0.032, 1.2),
        1.55,
        1.25,
        0.5,
        0.8,
      ),
      geckoSkinMat,
    );
    proxTailMesh.castShadow = true;
    geckoTailGrp.add(proxTailMesh);

    const distalTailPivot = new THREE.Group();
    distalTailPivot.position.set(0.065, 0.045, 0.3);
    const distTailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.045, 0.065, 0.15),
      new THREE.Vector3(-0.125, 0.165, 0.26),
      new THREE.Vector3(-0.085, 0.245, 0.29),
    ]);
    const distTailMesh = new THREE.Mesh(
      applyDorsalSkinUVs(
        createTaperedTubeGeometry(distTailCurve, 24, 0.096, 0.022, 18, 0.78, 0.028, 1.2),
        1.6,
        1.3,
        0.5,
        1.15,
      ),
      geckoSkinMat,
    );
    distTailMesh.castShadow = true;

    // Luminous pulsing internal bioluminescent lantern tip (`innerGlowCore`)
    const tailGlowCore = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 14), bioCyanMat);
    tailGlowCore.scale.set(0.92, 0.92, 1.28);
    tailGlowCore.position.set(-0.092, 0.23, 0.282);
    innerGlowCore = tailGlowCore;

    distalTailPivot.add(distTailMesh, tailGlowCore);
    geckoTailGrp.add(distalTailPivot);
    bodyGroup.add(geckoTailGrp);
    tail = geckoTailGrp;
    tailTip = distalTailPivot;

    // 4. Anatomically Contoured Crested-Gecko Head + Prominent Dorsolateral Eye Domes + Eyelash Brow Fringes + Pulsing Throat Sac!
    headGroup.position.set(0, 0.33, -0.31);
    const headProfileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.015, 0.08),
      new THREE.Vector3(0, 0.022, -0.055),
      new THREE.Vector3(0, -0.008, -0.185),
      new THREE.Vector3(0, -0.03, -0.285),
    ]);
    const headMesh = new THREE.Mesh(
      applyDorsalSkinUVs(
        createTaperedTubeGeometry(headProfileCurve, 28, 0.138, 0.062, 22, 0.7, 0.028, 1.2),
        1.5,
        1.3,
        0.5,
        0.2,
      ),
      geckoSkinMat,
    );
    headMesh.scale.set(1.14, 0.72, 1.0);
    headMesh.castShadow = true;

    // Pulsing bioluminescent gular throat sac under the lower jaw!
    const gularSac = new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 14), geckoBellyMat);
    gularSac.scale.set(1.08, 0.56, 1.18);
    gularSac.position.set(0, -0.064, -0.115);
    throatSac = gularSac;

    // Raised dorsolateral Crested-Gecko orbital sockets + scalloped neon-mint supraorbital eyelash fringes!
    [-1, 1].forEach((side) => {
      const orbitDome = new THREE.Mesh(new THREE.SphereGeometry(0.064, 16, 14), geckoSkinMat);
      orbitDome.scale.set(0.95, 1.0, 1.08);
      orbitDome.position.set(side * 0.118, 0.066, -0.135);
      headGroup.add(orbitDome);

      for (let f = 0; f < 5; f++) {
        const u = f / 4;
        const browScale = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), bioMintMat);
        browScale.scale.set(0.72, 1.55, 0.92);
        browScale.position.set(
          side * (0.146 - Math.abs(u - 0.5) * 0.024),
          0.132 + Math.sin(u * Math.PI) * 0.018,
          -0.098 - u * 0.092,
        );
        browScale.rotation.z = side * -0.52;
        headGroup.add(browScale);
      }
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), SHARED_EYE_LASH_MAT);
      nostril.position.set(side * 0.044, -0.012, -0.286);
      headGroup.add(nostril);
    });

    // Cheerful wide upturned gecko grin cleanly proud of the sculpted snout contour
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.138, -0.022, -0.135),
      new THREE.Vector3(-0.082, -0.048, -0.245),
      new THREE.Vector3(0.0, -0.056, -0.292),
      new THREE.Vector3(0.082, -0.048, -0.245),
      new THREE.Vector3(0.138, -0.022, -0.135),
    ]);
    const smile = new THREE.Mesh(
      new THREE.TubeGeometry(smileCurve, 20, 0.008, 7, false),
      SHARED_EYE_LASH_MAT,
    );

    eyes = buildSoulfulEyes(
      headGroup,
      0.128,
      0.068,
      -0.148,
      0.068,
      '#fde047',
      '#1a1204',
      geckoSkinMat,
      mats,
      false,
      'slit',
    );

    headGroup.add(headMesh, gularSac, smile);
    bodyGroup.add(torso, belly, headGroup);
    haloHeightY = 0.94;
  } else if (arch === 'qq_amethyst_pangolin') {
    // =========================================================================
    // ARCHETYPE 20: AMETHYST PANGOLIN (Prism Grotto Secret Legendary!) —
    // Sovereign Crystalline Pangolin Plated in 50+ Beveled Teardrop Amethyst &
    // Rose-Quartz Chevron Scales (Zero Blocky Octahedrons!), Smooth Curved
    // Mammalian Snout, Curved Ivory Digging Claws & 2-Joint Lotus-Lantern Tail!
    // =========================================================================
    const pangoVelvetMat = createCreatureMaterial(mats, realism, {
      color: divineFinish ? secondaryColor : new THREE.Color(secondaryColor),
      map: divineFinish ? null : mats.qqVelvetFurMap,
      roughnessMap: divineFinish ? null : mats.qqVelvetRoughnessMap,
      normalMap: mats.furNormal,
      normalScale: 0.68,
      roughness: 0.78,
      metalness: 0.03,
      sheen: 0.94,
      sheenRoughness: 0.52,
      sheenColor: new THREE.Color('#fae8ff'),
    });
    const amethystArmorMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.95, pearlGlowStrength: 0.34 },
      {
        color: divineFinish ? primaryColor : new THREE.Color('#c084fc'),
        map: divineFinish ? null : mats.qqPangolinCrystalMap,
        roughnessMap: divineFinish ? null : mats.qqPangolinCrystalRoughnessMap,
        normalMap: mats.qqPangolinCrystalNormal,
        normalScale: 0.92,
        emissive: '#4c1d95',
        emissiveIntensity: 0.24,
        roughness: 0.22,
        metalness: 0.2,
        clearcoat: 0.9,
        clearcoatRoughness: 0.09,
        iridescence: 0.78,
        iridescenceIOR: 1.45,
      },
    );
    const roseQuartzArmorMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 1.0, pearlGlowStrength: 0.4 },
      {
        color: '#f5d0fe',
        map: divineFinish ? null : mats.qqPangolinCrystalMap,
        roughnessMap: divineFinish ? null : mats.qqPangolinCrystalRoughnessMap,
        normalMap: mats.qqPangolinCrystalNormal,
        normalScale: 0.86,
        emissive: '#86198f',
        emissiveIntensity: 0.3,
        roughness: 0.18,
        metalness: 0.18,
        clearcoat: 0.94,
        clearcoatRoughness: 0.08,
        iridescence: 0.86,
        iridescenceIOR: 1.48,
      },
    );
    emissivePulseMat = roseQuartzArmorMat;

    const clawIvoryMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.6 },
      {
        color: '#fef3c7',
        normalMap: mats.shellNormal,
        normalScale: 0.42,
        emissive: '#d97706',
        emissiveIntensity: 0.2,
        roughness: 0.22,
        metalness: 0.24,
        clearcoat: 0.72,
      },
    );
    const pangoNoseMat = createCreatureMaterial(
      mats,
      { ...realism, rimStrength: 0.42, pearlGlowStrength: 0 },
      {
        color: '#2a1638',
        normalMap: mats.organicNormal,
        normalScale: 0.48,
        roughness: 0.32,
        metalness: 0.06,
        clearcoat: 0.35,
      },
    );

    // 1. Smooth 32x20 Arched Organic Mammalian Pangolin Torso Core
    const pangoSpineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.41, -0.34),
      new THREE.Vector3(0, 0.48, -0.1),
      new THREE.Vector3(0, 0.47, 0.14),
      new THREE.Vector3(0, 0.37, 0.38),
    ]);
    const torso = new THREE.Mesh(
      createTaperedTubeGeometry(pangoSpineCurve, 32, 0.175, 0.152, 20, 0.55, 0.055, 1.6),
      pangoVelvetMat,
    );
    torso.scale.set(1.0, 0.92, 1.0);
    torso.castShadow = true;

    // 2. 43 Overlapping Curved Beveled Artichoke-Shield Scales (`SHARED_PANGOLIN_SCALE_GEO`) in 8 Staggered Shingle Rows!
    // Sampled directly on the outer surface of `pangoSpineCurve` with extra convex-arch clearance over the rising neck/shoulders!
    const rowConfigs: Array<{ u: number; count: number; maxTheta: number; scale: number }> = [
      { u: 0.02, count: 4, maxTheta: 0.88, scale: 0.74 },
      { u: 0.15, count: 5, maxTheta: 1.06, scale: 0.86 },
      { u: 0.29, count: 6, maxTheta: 1.16, scale: 0.95 },
      { u: 0.44, count: 6, maxTheta: 1.2, scale: 0.98 },
      { u: 0.58, count: 6, maxTheta: 1.18, scale: 0.96 },
      { u: 0.72, count: 6, maxTheta: 1.12, scale: 0.9 },
      { u: 0.86, count: 5, maxTheta: 1.0, scale: 0.82 },
      { u: 0.97, count: 5, maxTheta: 0.88, scale: 0.74 },
    ];
    rowConfigs.forEach((row, rIdx) => {
      const pt = pangoSpineCurve.getPointAt(row.u);
      const tan = pangoSpineCurve.getTangentAt(row.u);
      const rTube =
        0.175 * Math.pow(1 - row.u, 0.55) +
        0.152 * row.u +
        Math.pow(Math.sin(row.u * Math.PI), 1.6) * 0.055;
      const shoulderLift = Math.max(0, 0.52 - row.u) * 0.072;
      const slopePitch =
        -Math.atan2(tan.y * 0.92, tan.z) - 0.1 - Math.max(0, 0.45 - row.u) * 0.18;

      for (let i = 0; i < row.count; i++) {
        const frac = row.count === 1 ? 0 : (i / (row.count - 1)) * 2 - 1;
        const theta = frac * row.maxTheta;
        const rSurfX = rTube + 0.016 + shoulderLift * 0.85;
        const rSurfY = rTube * 0.92 + 0.018 + shoulderLift;
        const sx = Math.sin(theta) * rSurfX;
        const sy = pt.y * 0.92 + Math.cos(theta) * rSurfY;
        const isCenterRose = Math.abs(frac) < 0.22 || (rIdx + i) % 3 === 0;
        const plate = new THREE.Mesh(
          SHARED_PANGOLIN_SCALE_GEO,
          isCenterRose ? roseQuartzArmorMat : amethystArmorMat,
        );
        plate.scale.setScalar(row.scale * (1 - Math.abs(frac) * 0.1));
        plate.position.set(sx, sy, pt.z + (rIdx % 2 === 1 ? 0.012 : 0));
        plate.rotation.order = 'ZYX';
        plate.rotation.set(slopePitch, 0, -theta);
        plate.castShadow = true;
        bodyGroup.add(plate);
      }
    });

    // 3. Four Muscular Fossorial Digging Limbs with Shingled Shoulder Pauldrons & Curved Claws!
    const pangoLegCoords: Array<[number, number, boolean]> = [
      [-0.215, -0.19, true],
      [0.215, -0.19, true],
      [-0.225, 0.21, false],
      [0.225, 0.21, false],
    ];
    pangoLegCoords.forEach(([lx, lz, isFront]) => {
      const side = Math.sign(lx);
      const legGrp = new THREE.Group();
      legGrp.position.set(lx, 0.26, lz);

      const limbCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.02, 0),
        new THREE.Vector3(side * 0.02, -0.08, isFront ? -0.025 : 0.015),
        new THREE.Vector3(0, -0.18, isFront ? -0.04 : -0.015),
      ]);
      const limb = new THREE.Mesh(
        createTaperedTubeGeometry(limbCurve, 12, 0.074, 0.054, 12, 0.65, 0.012),
        pangoVelvetMat,
      );
      limb.castShadow = true;

      const pawPad = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), pangoNoseMat);
      pawPad.scale.set(1.05, 0.48, 1.25);
      pawPad.position.set(0, -0.21, isFront ? -0.045 : -0.02);

      // 2 overlapping shoulder/thigh armor pauldron scales hugging outer limb flanks cleanly
      [0, 1].forEach((pIdx) => {
        const pauldron = new THREE.Mesh(
          SHARED_PANGOLIN_SCALE_GEO,
          pIdx === 0 ? amethystArmorMat : roseQuartzArmorMat,
        );
        pauldron.scale.setScalar(0.54 - pIdx * 0.05);
        pauldron.position.set(side * (0.092 + pIdx * 0.008), 0.032 - pIdx * 0.068, -0.08);
        pauldron.rotation.order = 'ZYX';
        pauldron.rotation.set(0.52, 0, -side * 1.28);
        legGrp.add(pauldron);
      });

      // 3 curved tapered fossorial digging claws (longest middle claw, authentic pangolin anatomy!)
      for (let c = -1; c <= 1; c++) {
        const clawLen = (isFront ? 0.105 : 0.078) * (c === 0 ? 1.18 : 0.88);
        const cz0 = isFront ? -0.065 : -0.04;
        const clawCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(c * 0.028, -0.2, cz0),
          new THREE.Vector3(c * 0.032, -0.195, cz0 - clawLen * 0.58),
          new THREE.Vector3(c * 0.032, -0.232, cz0 - clawLen),
        ]);
        const claw = new THREE.Mesh(
          createTaperedTubeGeometry(clawCurve, 10, 0.018, 0.0035, 8, 0.82),
          clawIvoryMat,
        );
        legGrp.add(claw);
      }

      legGrp.add(limb, pawPad);
      bodyGroup.add(legGrp);
      legs.push(legGrp);
    });

    // 4. Two-Stage Articulated Heavy Armored Prehensile Tail + Glowing Rose-Quartz Lotus Lantern!
    const pangoTailGrp = new THREE.Group();
    pangoTailGrp.position.set(0, 0.36, 0.36);
    const proxPangoCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.055, 0.2),
      new THREE.Vector3(0, -0.045, 0.38),
    ]);
    const proxPangoCore = new THREE.Mesh(
      createTaperedTubeGeometry(proxPangoCurve, 18, 0.155, 0.108, 16, 0.65),
      pangoVelvetMat,
    );
    proxPangoCore.castShadow = true;
    pangoTailGrp.add(proxPangoCore);

    // 4 triple-scale armor rings along proximal tail riding flush on the outer tail surface
    [0.08, 0.34, 0.6, 0.86].forEach((u) => {
      const pt = proxPangoCurve.getPointAt(u);
      const tan = proxPangoCurve.getTangentAt(u);
      const rTail = 0.155 * Math.pow(1 - u, 0.65) + 0.108 * u + 0.008;
      const tailPitch = -Math.atan2(tan.y, tan.z) - 0.08;
      [-1, 0, 1].forEach((s) => {
        const theta = s * 0.82;
        const plate = new THREE.Mesh(
          SHARED_PANGOLIN_SCALE_GEO,
          s === 0 ? roseQuartzArmorMat : amethystArmorMat,
        );
        plate.scale.setScalar(0.68 - u * 0.14);
        plate.position.set(Math.sin(theta) * rTail, pt.y + Math.cos(theta) * rTail, pt.z);
        plate.rotation.order = 'ZYX';
        plate.rotation.set(tailPitch, 0, -theta);
        plate.castShadow = true;
        pangoTailGrp.add(plate);
      });
    });

    // Articulated distal tail tip curving gracefully upward with 6-petal Rose-Quartz Lotus Lantern!
    const pangoDistalPivot = new THREE.Group();
    pangoDistalPivot.position.set(0, -0.045, 0.37);
    const distPangoCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.035, 0.18),
      new THREE.Vector3(0, 0.135, 0.34),
      new THREE.Vector3(0, 0.225, 0.42),
    ]);
    const distPangoCore = new THREE.Mesh(
      createTaperedTubeGeometry(distPangoCurve, 18, 0.106, 0.036, 14, 0.75),
      pangoVelvetMat,
    );
    distPangoCore.castShadow = true;
    pangoDistalPivot.add(distPangoCore);

    [0.14, 0.44, 0.72].forEach((u, idx) => {
      const pt = distPangoCurve.getPointAt(u);
      const tan = distPangoCurve.getTangentAt(u);
      const rDist = 0.106 * Math.pow(1 - u, 0.75) + 0.036 * u + 0.008;
      const plate = new THREE.Mesh(
        SHARED_PANGOLIN_SCALE_GEO,
        idx % 2 === 0 ? amethystArmorMat : roseQuartzArmorMat,
      );
      plate.scale.setScalar(0.56 - u * 0.2);
      plate.position.set(0, pt.y + rDist, pt.z);
      plate.rotation.x = -Math.atan2(tan.y, tan.z) - 0.08;
      pangoDistalPivot.add(plate);
    });

    // Sculpted 6-petal Glowing Rose-Quartz Lotus Blossom at the tail apex (`innerGlowCore`)
    const lotusGroup = new THREE.Group();
    lotusGroup.position.set(0, 0.24, 0.44);
    const lotusCore = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 14), roseQuartzArmorMat);
    innerGlowCore = lotusCore;
    lotusGroup.add(lotusCore);
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(
        SHARED_PANGOLIN_SCALE_GEO,
        p % 2 === 0 ? roseQuartzArmorMat : amethystArmorMat,
      );
      petal.scale.setScalar(0.36);
      petal.position.set(Math.sin(a) * 0.03, -0.012, Math.cos(a) * 0.03);
      petal.rotation.order = 'YXZ';
      petal.rotation.set(-0.68, a, 0);
      lotusGroup.add(petal);
    }
    pangoDistalPivot.add(lotusGroup);
    pangoTailGrp.add(pangoDistalPivot);
    bodyGroup.add(pangoTailGrp);
    tail = pangoTailGrp;
    tailTip = pangoDistalPivot;

    // 5. Smooth Sculpted Curved Pangolin Head & Tapered Snout (ZERO raw cones!) + Rose-Quartz Tiara!
    headGroup.position.set(0, 0.46, -0.38);
    const snoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0.08),
      new THREE.Vector3(0, 0.015, -0.07),
      new THREE.Vector3(0, -0.022, -0.21),
      new THREE.Vector3(0, -0.062, -0.33),
    ]);
    const sculptedHead = new THREE.Mesh(
      createTaperedTubeGeometry(snoutCurve, 28, 0.178, 0.044, 20, 0.82, 0.026, 1.3),
      pangoVelvetMat,
    );
    sculptedHead.scale.set(1.04, 0.94, 1.0);
    sculptedHead.castShadow = true;

    // Soft plush cheeks & wet leathery pebbled pangolin nose tip
    [-1, 1].forEach((side) => {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.076, 14, 12), pangoVelvetMat);
      cheek.scale.set(0.95, 0.85, 1.15);
      cheek.position.set(side * 0.12, -0.035, -0.085);
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), SHARED_EYE_LASH_MAT);
      nostril.position.set(side * 0.018, -0.062, -0.362);
      headGroup.add(cheek, nostril);
    });

    const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 14), pangoNoseMat);
    noseTip.scale.set(1.06, 0.86, 1.12);
    noseTip.position.set(0, -0.064, -0.338);

    // Gentle friendly smile tucked beneath the tapered muzzle
    const pangoSmileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.048, -0.068, -0.235),
      new THREE.Vector3(0, -0.082, -0.275),
      new THREE.Vector3(0.048, -0.068, -0.235),
    ]);
    const pangoSmile = new THREE.Mesh(
      new THREE.TubeGeometry(pangoSmileCurve, 12, 0.0055, 6, false),
      SHARED_EYE_LASH_MAT,
    );

    // 5-Scale Shingled Forehead & Snout Bridge Rose-Quartz Royal Tiara Crest riding proud on top of skull!
    [-2, -1, 0, 1, 2].forEach((s) => {
      const crest = new THREE.Mesh(
        SHARED_PANGOLIN_SCALE_GEO,
        Math.abs(s) !== 1 ? roseQuartzArmorMat : amethystArmorMat,
      );
      crest.scale.setScalar(s === 0 ? 0.56 : 0.47 - Math.abs(s) * 0.04);
      crest.position.set(s * 0.056, 0.212 - s * s * 0.015, -0.108 + Math.abs(s) * 0.02);
      crest.rotation.order = 'ZYX';
      crest.rotation.set(-0.16, 0, -s * 0.36);
      headGroup.add(crest);
    });
    // Dorsal bridge scale leading gracefully down the snout
    const bridgeScale = new THREE.Mesh(SHARED_PANGOLIN_SCALE_GEO, amethystArmorMat);
    bridgeScale.scale.setScalar(0.42);
    bridgeScale.position.set(0, 0.164, -0.198);
    bridgeScale.rotation.x = 0.24;
    headGroup.add(bridgeScale);

    // Sculpted cupped pangolin ear rims (registered in `ears[]` for gentle twitches!)
    [-1, 1].forEach((side) => {
      const earPivot = new THREE.Group();
      const baseRotZ = side * -0.18;
      earPivot.position.set(side * 0.165, 0.055, 0.02);
      earPivot.rotation.z = baseRotZ;
      earPivot.userData.baseRotZ = baseRotZ;
      const earOuter = new THREE.Mesh(new THREE.SphereGeometry(0.054, 14, 12), pangoVelvetMat);
      earOuter.scale.set(0.52, 0.96, 0.88);
      const earCup = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), SHARED_INNER_EAR_MAT);
      earCup.scale.set(0.42, 0.75, 0.68);
      earCup.position.set(side * 0.008, 0, -0.014);
      earPivot.add(earOuter, earCup);
      headGroup.add(earPivot);
      ears.push(earPivot);
    });

    eyes = buildSoulfulEyes(
      headGroup,
      0.114,
      0.028,
      -0.118,
      0.052,
      '#fbbf24',
      '#241305',
      pangoVelvetMat,
      mats,
      true,
      'round',
    );

    headGroup.add(sculptedHead, noseTip, pangoSmile);
    bodyGroup.add(torso, headGroup);
    haloHeightY = 1.02;
  }

  // Optional procedural trait wings for non-winged species (Fox Sprig, Moss Turtle, Star Fawn, QQ Cat)
  if (qq.dna.hasWings && wings.length === 0) {
    const [wL, wR] = buildSculptedWingPair('feathered', bellyMat, accentMat, qq.rarity === 'divine' ? 1.15 : 0.85);
    const wy = arch === 'moss_turtle' ? 0.36 : arch === 'star_fawn' ? 0.56 : 0.44;
    wL.position.set(-0.2, wy, 0.02);
    wR.position.set(0.2, wy, 0.02);
    bodyGroup.add(wL, wR);
    wings.push(wL, wR);
  }

  // Optional procedural branched antlers on non-fawn species
  if (qq.dna.hasAntlers && arch !== 'star_fawn' && arch !== 'celestial_wyrm' && arch !== 'divine_phoenix') {
    buildBranchedAntlers(headGroup, 0.14, 0.0, hornMat, accentMat);
  }

  // Legendary / Divine Celestial Orbiting Halo Crown
  if (qq.dna.hasHalo) {
    const haloGroup = new THREE.Group();
    haloGroup.position.y = haloHeightY;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.022, 8, 28),
      arch === 'star_fawn' && qq.rarity === 'legendary' ? SHARED_FLAME_CORE_MAT : accentMat,
    );
    ring.rotation.x = Math.PI / 2;
    haloGroup.add(ring);
    if (qq.rarity === 'legendary' && arch === 'star_fawn') {
      // Sovereign Legendary solar starburst crown: tilted golden accent ring + 4 glowing ember-star crystals
      const innerSunRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.012, 8, 28),
        mats.brassMetal,
      );
      innerSunRing.rotation.x = Math.PI / 2 - 0.18;
      haloGroup.add(innerSunRing);
      const starGemGeo = new THREE.OctahedronGeometry(0.042, 0);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        const gem = new THREE.Mesh(starGemGeo, SHARED_FLAME_EMBER_MAT);
        gem.position.set(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36);
        gem.scale.set(0.85, 1.35, 0.85);
        haloGroup.add(gem);
      }
    } else if (qq.rarity === 'legendary' && arch === 'qq_amethyst_pangolin') {
      // Sovereign Legendary Amethyst & Rose-Quartz Prism Crown: tilted golden ring + 6 smooth crystal drop jewels!
      const outerPrismRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.38, 0.013, 10, 32),
        mats.brassMetal,
      );
      outerPrismRing.rotation.x = Math.PI / 2 + 0.18;
      haloGroup.add(outerPrismRing);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const drop = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 12), accentMat);
        drop.scale.set(0.8, 1.45, 0.8);
        drop.position.set(Math.cos(a) * 0.38, Math.sin(a * 2) * 0.025, Math.sin(a) * 0.38);
        haloGroup.add(drop);
      }
    } else if (qq.rarity === 'divine') {
      const outerRingMat =
        divineFinish === 'silver'
          ? coatMat
          : divineFinish === 'bronze'
            ? coatMat
            : divineFinish === 'fire'
              ? accentMat
              : mats.brassMetal;
      const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.015, 8, 32), outerRingMat);
      outerRing.rotation.x = Math.PI / 2 + 0.22;
      haloGroup.add(outerRing);

      const rainbowGemColors = [0xff4d4d, 0xffa62b, 0xffe44d, 0x4ade80, 0x38bdf8, 0xc084fc];
      const gemCount = divineFinish === 'rainbow' ? 6 : 4;
      for (let k = 0; k < gemCount; k++) {
        const a = (k / gemCount) * Math.PI * 2;
        const gemMat =
          divineFinish === 'rainbow'
            ? new THREE.MeshStandardMaterial({
                color: rainbowGemColors[k % rainbowGemColors.length],
                emissive: rainbowGemColors[k % rainbowGemColors.length],
                emissiveIntensity: 0.95,
                roughness: 0.15,
              })
            : divineFinish === 'fire'
              ? accentMat
              : mats.crystalShard;
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), gemMat);
        gem.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
        haloGroup.add(gem);
      }
    }
    bodyGroup.add(haloGroup);
    haloMesh = haloGroup;
  }

  // Ground rarity aura ring + True Sight beacon beam + radial contact shadow
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.6, 28),
    new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.03;
  root.add(auraRing);

  const beaconBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.34, 8.5, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beaconBeam.position.y = 4.25;
  beaconBeam.visible = false;
  root.add(beaconBeam);

  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.48 * visualScale, 18), mats.contactShadow);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.032;
  root.add(shadowDisc);

  // On iPad/mobile (`lightweightPbr`), QQs rely on crisp `shadowDisc` blob contact shadows
  // rather than dozens of per-limb directional shadow-map draw calls.
  if (mats.lightweightPbr) {
    bodyGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = false;
      }
    });
  }

  // Merge static, opaque leaf meshes sharing identical materials inside `headGroup` and `bodyGroup`
  // while leaving every articulated limb, ear, eye, wing, tail, tentacle, flame, and halo untouched.
  const headExcludes = new Set<THREE.Object3D>([
    ...ears,
    ...flamePlumes,
    ...flameEmbers,
    ...ambientOrbs,
  ]);
  if (eyes) {
    headExcludes.add(eyes.leftOpenGroup);
    headExcludes.add(eyes.rightOpenGroup);
    headExcludes.add(eyes.leftPupilGroup);
    headExcludes.add(eyes.rightPupilGroup);
    headExcludes.add(eyes.leftHappyArc);
    headExcludes.add(eyes.rightHappyArc);
    headExcludes.add(eyes.leftLid);
    headExcludes.add(eyes.rightLid);
  }
  if (throatSac) headExcludes.add(throatSac);
  if (haloMesh) headExcludes.add(haloMesh);
  batchStaticMeshesByMaterial(headGroup, {
    excludeRoots: headExcludes,
    protectedResources: SHARED_QQ_RESOURCE_SET,
    includeHiddenRoot: true,
    namePrefix: `QQHead_${arch}`,
  });

  const bodyExcludes = new Set<THREE.Object3D>([
    headGroup,
    ...wings,
    ...wingWrists,
    ...legs,
    ...tentacles,
    ...ears,
    ...flamePlumes,
    ...flameEmbers,
    ...ambientOrbs,
  ]);
  if (tail) bodyExcludes.add(tail);
  if (tailTip) bodyExcludes.add(tailTip);
  if (haloMesh) bodyExcludes.add(haloMesh);
  if (capeMesh) bodyExcludes.add(capeMesh);
  if (innerGlowCore) bodyExcludes.add(innerGlowCore);
  if (throatSac) bodyExcludes.add(throatSac);
  batchStaticMeshesByMaterial(bodyGroup, {
    excludeRoots: bodyExcludes,
    protectedResources: SHARED_QQ_RESOURCE_SET,
    includeHiddenRoot: true,
    namePrefix: `QQBody_${arch}`,
  });

  return {
    root,
    bodyGroup,
    headGroup,
    auraRing,
    beaconBeam,
    haloMesh,
    wings,
    tail,
    legs,
    ears,
    tentacles: tentacles.length > 0 ? tentacles : undefined,
    flamePlumes: flamePlumes.length > 0 ? flamePlumes : undefined,
    flameEmbers: flameEmbers.length > 0 ? flameEmbers : undefined,
    eyes,
    capeMesh,
    innerGlowCore,
    ambientOrbs: ambientOrbs.length > 0 ? ambientOrbs : undefined,
    wingWrists: wingWrists.length > 0 ? wingWrists : undefined,
    tailTip,
    throatSac,
    emissivePulseMat,
    baseScale: visualScale,
    shadowDisc,
    divineFinish,
    animatedCoatMat: divineFinish === 'rainbow' || divineFinish === 'fire' ? coatMat : undefined,
    animatedBellyMat: divineFinish === 'rainbow' || divineFinish === 'fire' ? bellyMat : undefined,
    animatedAccentMat: divineFinish === 'rainbow' || divineFinish === 'fire' ? accentMat : undefined,
  };
}

/**
 * Builds the mischievous Bandit Thief QQ ("Umbra Snatch") that prowls outside the
 * Campfire Safe Haven and steals unsecured carried QQs one at a time.
 */
export function buildThiefQQRig(mats: WorldMaterials): ThiefQQRig {
  const root = new THREE.Group();
  root.name = 'QQ_Bandit_UmbraSnatch';
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'QQ_Bandit_Body';
  bodyGroup.scale.setScalar(1.28);
  root.add(bodyGroup);

  const banditProfile = {
    rimStrength: 0.72,
    rimPower: 2.35,
    sssStrength: 0.22,
    sssColorHex: 0x9f7aea,
    verticalShadeStrength: 0.26,
    pearlGlowStrength: 0,
  };
  const furMat = createCreatureMaterial(mats, banditProfile, {
    color: 0x241d30,
    map: mats.qqVelvetFurMap,
    normalMap: mats.furNormal,
    normalScale: 0.62,
    roughness: 0.64,
    sheen: 0.85,
    sheenColor: 0x7c5ca8,
  });
  const maskMat = new THREE.MeshStandardMaterial({ color: 0xe8e0f0, roughness: 0.72 });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: 0xb92b3a,
    emissive: 0x450b12,
    emissiveIntensity: 0.35,
    roughness: 0.7,
  });
  const sackMat = new THREE.MeshStandardMaterial({ color: 0x8f6b47, roughness: 0.88 });
  const clawMat = new THREE.MeshStandardMaterial({ color: 0x120f17, roughness: 0.4 });

  // Sleek crouched bandit torso
  const torsoPts = [
    new THREE.Vector2(0.01, -0.38),
    new THREE.Vector2(0.18, -0.28),
    new THREE.Vector2(0.24, -0.02),
    new THREE.Vector2(0.19, 0.24),
    new THREE.Vector2(0.01, 0.38),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 16);
  torsoGeo.rotateX(Math.PI / 2);
  const torso = new THREE.Mesh(torsoGeo, furMat);
  torso.position.set(0, 0.38, 0.02);
  torso.castShadow = true;

  // Crimson bandit neck scarf
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 8, 16), scarfMat);
  scarf.rotation.x = Math.PI / 2 - 0.15;
  scarf.position.set(0, 0.5, -0.2);

  // Loot sack slung over the bandit's back (scales up when holding a stolen QQ!)
  const lootSack = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), sackMat);
  lootSack.scale.set(1.05, 1.15, 0.95);
  lootSack.position.set(0, 0.62, 0.14);
  lootSack.castShadow = true;

  // Glowing floating stolen-QQ capture orb above the sack (only visible while fleeing with loot)
  const stolenOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 1),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.9 }),
  );
  stolenOrb.position.set(0, 1.05, 0.12);
  stolenOrb.visible = false;

  bodyGroup.add(torso, scarf, lootSack, stolenOrb);

  // 4 Swift Bandit Legs
  const legs: THREE.Object3D[] = [];
  [
    [-0.14, -0.18],
    [0.14, -0.18],
    [-0.15, 0.22],
    [0.15, 0.22],
  ].forEach(([lx, lz]) => {
    const legGrp = new THREE.Group();
    legGrp.position.set(lx, 0.32, lz);
    const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.2, 6, 8), furMat);
    limb.position.y = -0.12;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), clawMat);
    paw.scale.set(1, 0.6, 1.35);
    paw.position.set(0, -0.26, -0.02);
    legGrp.add(limb, paw);
    bodyGroup.add(legGrp);
    legs.push(legGrp);
  });

  // Mischievous Bandit Head with contoured crescent domino mask, glowing amber eyes & sculpted ears
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.58, -0.32);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 16), furMat);
  skull.scale.set(1.08, 0.88, 1.05);
  const maskArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.155, 0.042, 10, 22, Math.PI * 0.86),
    maskMat,
  );
  maskArc.rotation.x = Math.PI / 2;
  maskArc.rotation.z = Math.PI * 0.07;
  maskArc.scale.set(1.16, 1.05, 0.72);
  maskArc.position.set(0, 0.035, -0.04);
  const muzzle = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.13, 8, 14), maskMat);
  muzzle.rotation.x = Math.PI / 2 - 0.1;
  muzzle.scale.set(1.08, 1.0, 0.82);
  muzzle.position.set(0, -0.045, -0.21);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), clawMat);
  nose.position.set(0, -0.028, -0.32);

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.092, 14, 12), furMat);
    ear.scale.set(0.75, 1.52, 0.42);
    ear.position.set(side * 0.14, 0.16, 0.03);
    ear.rotation.set(-0.2, 0, side * -0.44);
    const earIn = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), scarfMat);
    earIn.scale.set(0.6, 1.35, 0.25);
    earIn.position.set(side * 0.135, 0.155, 0.005);
    earIn.rotation.set(-0.2, 0, side * -0.44);
    headGroup.add(ear, earIn);
  });

  buildSoulfulEyes(headGroup, 0.1, 0.035, -0.155, 0.048, '#ff6b4a', '#1b0910', furMat, mats, true, 'slit');
  headGroup.add(skull, maskArc, muzzle, nose);
  bodyGroup.add(headGroup);

  // Striped bushy raccoon-bandit tail tapering smoothly to a closed dark tip!
  const tailGrp = new THREE.Group();
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.36, 0.34),
    new THREE.Vector3(0, 0.48, 0.56),
    new THREE.Vector3(0, 0.64, 0.72),
  ]);
  const tailBody = new THREE.Mesh(
    createTaperedTubeGeometry(tailCurve, 18, 0.084, 0.032, 12, 0.72, 0.026),
    furMat,
  );
  tailGrp.add(tailBody);
  [0.32, 0.62, 0.84].forEach((t) => {
    const pt = tailCurve.getPoint(t);
    const rBand = 0.084 * Math.pow(1 - t, 0.72) + 0.032 * t + Math.sin(t * Math.PI) * 0.026;
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(rBand * 0.96, 0.017, 8, 14), maskMat);
    stripe.position.copy(pt);
    stripe.rotation.x = 0.55;
    tailGrp.add(stripe);
  });
  bodyGroup.add(tailGrp);
  const tail: THREE.Object3D = tailGrp;

  // Subtle shadowy aura ring beneath the Thief so players spot it fast!
  const banditRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 24),
    new THREE.MeshBasicMaterial({
      color: 0xf87171,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  banditRing.rotation.x = -Math.PI / 2;
  banditRing.position.y = 0.04;
  root.add(banditRing);

  // Orbiting dizzy golden-aqua stars visible when stunned for 3s by Hero Otter QQ!
  const stunStarsGroup = new THREE.Group();
  stunStarsGroup.position.set(0, 1.22, -0.22);
  const starMat = new THREE.MeshBasicMaterial({ color: 0x5eead4 });
  const starGoldMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * Math.PI * 2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), s % 2 === 0 ? starGoldMat : starMat);
    star.position.set(Math.cos(a) * 0.42, Math.sin(a * 2) * 0.06, Math.sin(a) * 0.42);
    stunStarsGroup.add(star);
  }
  const stunRingMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.018, 6, 24),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.7 }),
  );
  stunRingMesh.rotation.x = Math.PI / 2;
  stunStarsGroup.add(stunRingMesh);
  stunStarsGroup.visible = false;
  bodyGroup.add(stunStarsGroup);

  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.62, 18), mats.contactShadow);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  if (mats.lightweightPbr) {
    bodyGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) obj.castShadow = false;
    });
  }
  batchStaticMeshesByMaterial(headGroup, {
    protectedResources: SHARED_QQ_RESOURCE_SET,
    includeHiddenRoot: true,
    namePrefix: 'BanditHead',
  });
  batchStaticMeshesByMaterial(bodyGroup, {
    excludeRoots: new Set<THREE.Object3D>([
      headGroup,
      tail,
      ...legs,
      lootSack,
      stolenOrb,
      stunStarsGroup,
    ]),
    protectedResources: SHARED_QQ_RESOURCE_SET,
    includeHiddenRoot: true,
    namePrefix: 'BanditBody',
  });

  return {
    root,
    bodyGroup,
    headGroup,
    tail,
    legs,
    lootSack,
    stolenOrb,
    stunStarsGroup,
    shadowDisc,
  };
}
