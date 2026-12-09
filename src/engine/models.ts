import * as THREE from 'three';
import type { FieldShrineKind, HazardDef, QQCreature } from '../game/types';
import { CREEK_BRIDGE, WATER_LEVEL, bridgeDeckProfileY } from '../game/terrain';
import { computeVerticalGradientWeight } from '../game/visualPolish';
import { applyQQRealismShader } from './qqShaders';
import type { WorldMaterials } from './textures';
import {
  buildQQCreatureRig,
  buildThiefQQRig,
  type QQVisualRig,
  type ThiefQQRig,
} from './qqModels';

export { buildQQCreatureRig, buildThiefQQRig, type QQVisualRig, type ThiefQQRig };

/**
 * Bakes a smooth top-to-bottom vertex color gradient (warm sunlit top highlight ->
 * deeper cool-toned underside shading) onto foliage canopies and mushroom caps
 * so they harmonize with the illustrated clover-and-grass ground.
 */
export function applyVerticalColorGradient(
  geo: THREE.BufferGeometry,
  topHex: number,
  bottomHex: number,
): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const topC = new THREE.Color(topHex);
  const botC = new THREE.Color(bottomHex);
  const cur = new THREE.Color();
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const w = computeVerticalGradientWeight(pos.getY(i), minY, maxY);
    cur.copy(botC).lerp(topC, w);
    colors[i * 3] = cur.r;
    colors[i * 3 + 1] = cur.g;
    colors[i * 3 + 2] = cur.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Builds a solid, downward-facing 3D pleated radial mushroom gill vault (lamellae)
 * that seals the underside of giant woodland, bouncy, and hiding-prop mushroom caps
 * so looking up beneath tall toadstools reveals rich radiating fungal gills instead of empty air.
 * Triangle winding is strictly outward-downward (`normal.y < 0`) for single-sided FrontSide speed.
 */
export function createMushroomGillUndersideGeometry(
  outerRadius: number,
  innerRadius: number,
  rimY: number,
  vaultArchHeight: number,
  radialSegs = 64,
  ringSegs = 5,
): THREE.BufferGeometry {
  const segs = radialSegs % 2 === 0 ? radialSegs : radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= ringSegs; j++) {
    const t = j / ringSegs; // 0 = inner stem collar, 1 = outer cap rim
    const r = innerRadius + (outerRadius - innerRadius) * t;
    // Concave adnate gill arch: hugs the stem collar, vaults smoothly into the dome, lands flush at cap rim
    const archY =
      rimY +
      Math.sin(t * Math.PI) * vaultArchHeight +
      (1 - t) * (1 - t) * vaultArchHeight * 0.36;
    // Physical 3D radial gill pleating peaking smoothly in the broad mid-underside and tapering to 0 at edges
    const pleatAmp = outerRadius * 0.03 * Math.sin(t * Math.PI);

    for (let i = 0; i <= segs; i++) {
      const wrapI = i % segs;
      const ang = (wrapI / segs) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const isBladeCrest = wrapI % 2 === 0;
      const yOffset = isBladeCrest ? -pleatAmp : pleatAmp * 0.65;

      positions.push(cosA * r, archY + yOffset, sinA * r);
      const rNorm = r / outerRadius;
      uvs.push(0.5 + 0.5 * rNorm * cosA, 0.5 + 0.5 * rNorm * sinA);
    }
  }

  const stride = segs + 1;
  for (let j = 0; j < ringSegs; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * stride + i;
      const b = (j + 1) * stride + i;
      const c = (j + 1) * stride + (i + 1);
      const d = j * stride + (i + 1);
      // Downward-facing normals ((b-a) x (d-a) points along -Y)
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
}

/**
 * Builds an organic tapered fairytale mushroom stem (`LatheGeometry`) with a grounded
 * bulbous volva base, a gently ruffled veil collar (annulus skirt), and a flared upper neck
 * that joins seamlessly into the radial underside gills.
 */
export function createSculptedMushroomStemGeometry(
  height: number,
  baseRadius: number,
  neckRadius: number,
  collarHeightFrac = 0.76,
  radialSegs = 16,
  rootDepth = -0.35,
): THREE.BufferGeometry {
  const collarY = height * collarHeightFrac;
  const collarR = neckRadius + (baseRadius - neckRadius) * (1 - collarHeightFrac);
  const topY = height + Math.max(0.18, height * 0.08);

  const profile: THREE.Vector2[] = [
    new THREE.Vector2(Math.max(0.04, baseRadius * 0.94), rootDepth),
    new THREE.Vector2(baseRadius * 1.08, height * 0.04),
    new THREE.Vector2(baseRadius * 1.0, height * 0.14),
    new THREE.Vector2(baseRadius * 0.84, height * 0.32),
    new THREE.Vector2(baseRadius * 0.72, height * 0.52),
    new THREE.Vector2(collarR * 1.02, collarY - height * 0.07),
    // Soft bell-shaped ruffled veil skirt (annulus)
    new THREE.Vector2(collarR * 1.38, collarY - height * 0.025),
    new THREE.Vector2(collarR * 1.24, collarY + height * 0.025),
    new THREE.Vector2(collarR * 0.96, collarY + height * 0.06),
    // Fluted upper neck flaring softly into the radial gill vault
    new THREE.Vector2(neckRadius * 1.02, height * 0.92),
    new THREE.Vector2(neckRadius * 1.18, height * 0.99),
    new THREE.Vector2(neckRadius * 0.82, topY),
    new THREE.Vector2(0.01, topY + 0.02),
  ];

  const geo = new THREE.LatheGeometry(profile, radialSegs);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.02) continue;
    const ang = Math.atan2(z, x);
    // Delicate organic 9-lobe ruffle on the annulus veil collar
    const collarDist = Math.abs(y - collarY) / (height * 0.075);
    if (collarDist < 1.0) {
      const ruffleWeight = (1.0 - collarDist) * (1.0 - collarDist);
      const radialWave = 1.0 + Math.sin(ang * 9.0) * 0.085 * ruffleWeight;
      const yWave = Math.cos(ang * 9.0) * height * 0.014 * ruffleWeight;
      pos.setXYZ(i, x * radialWave, y + yWave, z * radialWave);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export type PlayerVariant = 'p1' | 'p2';

export interface PlayerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  scarfTail: THREE.Object3D;
  crownSparks: THREE.Object3D[];
  lanternOrb: THREE.Mesh;
  wardDome: THREE.Mesh;
  shadowDisc: THREE.Mesh;
  badgeSprite: THREE.Sprite;
}

const playerBadgeTextureCache: Partial<Record<PlayerVariant, THREE.CanvasTexture>> = {};

function getPlayerBadgeTexture(variant: PlayerVariant): THREE.CanvasTexture {
  const existing = playerBadgeTextureCache[variant];
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 64);
    const isP2 = variant === 'p2';
    const x = 14;
    const y = 10;
    const w = 100;
    const h = 44;
    const r = 22;

    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();

    ctx.fillStyle = isP2 ? 'rgba(8, 47, 73, 0.88)' : 'rgba(69, 34, 8, 0.88)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = isP2 ? '#38bdf8' : '#fbbf24';
    ctx.stroke();

    ctx.font = '800 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isP2 ? '#e0f2fe' : '#fef3c7';
    ctx.fillText(isP2 ? 'P2' : 'P1', 64, 33);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  playerBadgeTextureCache[variant] = tex;
  return tex;
}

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
 * Builds the Player Explorer ("QQ Keeper") directly inspired by the user's custom character sketch:
 * plump dome-shaped tunic silhouette, cute oval feet, cheerfully raised oval hands,
 * round joyful face with sculpted happy `^ ^` eyes and `:3` smile, and a tall luminous
 * dome crown surrounded by 5 floating radiating aura sparks.
 */
export function buildPlayerRig(
  mats: WorldMaterials,
  variant: PlayerVariant = 'p1',
  showBadge = false,
): PlayerRig {
  const isP2 = variant === 'p2';
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const keeperTunicProfile = {
    rimStrength: 0.62,
    rimPower: 2.55,
    sssStrength: 0.24,
    sssColorHex: isP2 ? 0x99f6e4 : 0xffe4b5,
    verticalShadeStrength: 0.24,
    pearlGlowStrength: 0,
  };
  const keeperSkinProfile = {
    rimStrength: 0.56,
    rimPower: 2.5,
    sssStrength: 0.36,
    sssColorHex: 0xffd2b8,
    verticalShadeStrength: 0.18,
    pearlGlowStrength: 0,
  };

  const tunicMat = applyQQRealismShader(
    mats.lightweightPbr
      ? new THREE.MeshStandardMaterial({
          color: isP2 ? 0x245d75 : 0x3b726c,
          normalMap: mats.fabricNormal,
          normalScale: new THREE.Vector2(0.42, 0.42),
          roughness: 0.72,
          metalness: 0.04,
        })
      : new THREE.MeshPhysicalMaterial({
          color: isP2 ? 0x245d75 : 0x3b726c,
          normalMap: mats.fabricNormal,
          normalScale: new THREE.Vector2(0.42, 0.42),
          roughness: 0.72,
          metalness: 0.04,
          sheen: 0.72,
          sheenColor: new THREE.Color(isP2 ? 0x67e8f9 : 0x88d4c8),
        }),
    keeperTunicProfile,
  );
  const hemTrimMat = new THREE.MeshStandardMaterial({
    color: isP2 ? 0x67e8f9 : 0xe6b868,
    roughness: 0.36,
    metalness: 0.38,
  });
  const skinMat = applyQQRealismShader(
    mats.lightweightPbr
      ? new THREE.MeshStandardMaterial({
          color: 0xfff3e2,
          roughness: 0.54,
          metalness: 0.0,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xfff3e2,
          roughness: 0.54,
          metalness: 0.0,
          sheen: 0.42,
          sheenColor: new THREE.Color(0xffdfd2),
        }),
    keeperSkinProfile,
  );
  const handMat = mats.lightweightPbr
    ? new THREE.MeshStandardMaterial({
        color: 0x3a2d28,
        roughness: 0.46,
        metalness: 0.08,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x3a2d28,
        roughness: 0.46,
        metalness: 0.08,
        clearcoat: 0.34,
      });
  const footMat = handMat;
  const faceInkMat = mats.lightweightPbr
    ? new THREE.MeshStandardMaterial({
        color: 0x1e1a24,
        roughness: 0.16,
        metalness: 0.08,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x1e1a24,
        roughness: 0.16,
        metalness: 0.08,
        clearcoat: 0.85,
      });
  const blushMat = new THREE.MeshStandardMaterial({
    color: 0xf48c8c,
    roughness: 0.65,
    transparent: true,
    opacity: 0.78,
  });
  const crownDomeMat = applyQQRealismShader(
    mats.lightweightPbr
      ? new THREE.MeshStandardMaterial({
          color: isP2 ? 0x2dd4bf : 0xf7c24e,
          emissive: isP2 ? 0x0d9488 : 0xe58e1a,
          emissiveIntensity: 0.42,
          roughness: 0.28,
          metalness: 0.14,
        })
      : new THREE.MeshPhysicalMaterial({
          color: isP2 ? 0x2dd4bf : 0xf7c24e,
          emissive: isP2 ? 0x0d9488 : 0xe58e1a,
          emissiveIntensity: 0.42,
          roughness: 0.28,
          metalness: 0.14,
          clearcoat: 0.78,
          clearcoatRoughness: 0.18,
          sheen: 0.55,
          sheenColor: new THREE.Color(isP2 ? 0xa5f3fc : 0xffe8a3),
        }),
    {
      rimStrength: 0.78,
      rimPower: 2.1,
      sssStrength: 0.32,
      sssColorHex: isP2 ? 0x99f6e4 : 0xfff3b0,
      verticalShadeStrength: 0.12,
      pearlGlowStrength: 0.36,
    },
  );
  const sparkMat = new THREE.MeshStandardMaterial({
    color: isP2 ? 0x38bdf8 : 0xea6a18,
    emissive: isP2 ? 0x06b6d4 : 0xf59e0b,
    emissiveIntensity: 0.68,
    roughness: 0.22,
    metalness: 0.18,
  });
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: isP2 ? 0x22d3ee : 0xe2834b,
    roughness: 0.64,
    metalness: 0.06,
  });

  // 1. Two cute oval little feet visibly peeking below the dome tunic (bottom flush at y = 0)
  const makeFoot = (x: number): THREE.Group => {
    const grp = new THREE.Group();
    grp.position.set(x, 0.32, 0);
    const footMesh = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 14), footMat);
    footMesh.scale.set(0.88, 1.28, 1.24);
    footMesh.position.set(0, -0.17, -0.02);
    footMesh.castShadow = true;
    grp.add(footMesh);
    return grp;
  };
  const leftLeg = makeFoot(-0.16);
  const rightLeg = makeFoot(0.16);
  bodyPivot.add(leftLeg, rightLeg);

  // 2. Plump dome/bell-shaped tunic body (raised cleanly at y=0.31 so oval feet show clearly as sketched!)
  const domePts = [
    new THREE.Vector2(0.01, 0.31),
    new THREE.Vector2(0.32, 0.31),
    new THREE.Vector2(0.36, 0.37),
    new THREE.Vector2(0.37, 0.52),
    new THREE.Vector2(0.355, 0.68),
    new THREE.Vector2(0.305, 0.82),
    new THREE.Vector2(0.22, 0.93),
    new THREE.Vector2(0.13, 0.99),
    new THREE.Vector2(0.01, 1.0),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(domePts, 28), tunicMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Subtle golden embroidered hem ring & collar band for crisp visual definition
  const hemRing = new THREE.Mesh(new THREE.TorusGeometry(0.356, 0.024, 8, 28), hemTrimMat);
  hemRing.rotation.x = Math.PI / 2;
  hemRing.position.y = 0.34;
  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.028, 8, 20), ribbonMat);
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.y = 0.985;
  const collarBell = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), mats.brassMetal);
  collarBell.position.set(0, 0.935, -0.195);
  bodyPivot.add(hemRing, collarRing, collarBell);

  // Sleek subtle back ribbon tail (keeps the clean dome silhouette while still animating with speed)
  const scarfTail = new THREE.Group();
  scarfTail.position.set(0, 0.94, 0.22);
  const ribMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.24, 6, 10), ribbonMat);
  ribMesh.scale.set(1.3, 1.0, 0.38);
  ribMesh.position.set(0, -0.14, 0.07);
  ribMesh.rotation.x = 0.22;
  scarfTail.add(ribMesh);
  bodyPivot.add(scarfTail);

  // Tiny brass charm lantern tucked softly at the back-right hip with lightweight additive glow
  const lanternFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.13, 10), mats.brassMetal);
  lanternFrame.position.set(0.29, 0.48, 0.19);
  const lanternOrb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), mats.glowPaper);
  lanternOrb.position.set(0.29, 0.48, 0.19);
  const hipGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: mats.glowHaloMap,
      color: 0xffc76e,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  hipGlow.position.set(0.29, 0.48, 0.19);
  hipGlow.scale.setScalar(0.32);
  bodyPivot.add(lanternFrame, lanternOrb, hipGlow);

  // 3. Cheerfully raised oval hands/paws poised at the sides of the shoulders (bold contrast like sketch!)
  const makeRaisedHand = (side: -1 | 1): THREE.Group => {
    const grp = new THREE.Group();
    grp.position.set(side * 0.38, 0.83, -0.02);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 14), handMat);
    paw.scale.set(0.76, 1.48, 0.72);
    paw.position.set(side * 0.09, 0.11, -0.02);
    paw.rotation.z = side * -0.32;
    paw.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.02, 6, 12), hemTrimMat);
    cuff.position.set(side * 0.045, 0.015, -0.01);
    cuff.rotation.x = Math.PI / 2;
    cuff.rotation.y = side * -0.32;
    grp.add(paw, cuff);
    return grp;
  };
  const leftArm = makeRaisedHand(-1);
  const rightArm = makeRaisedHand(1);
  bodyPivot.add(leftArm, rightArm);

  // 4. Round expressive oval head facing -Z (forward)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.26, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.255, 24, 20), skinMat);
  head.scale.set(0.96, 1.07, 0.94);
  head.castShadow = true;
  headGroup.add(head);

  // Sculpted happy closed-arc eyes (`^ ^`) directly from the sketch
  [-1, 1].forEach((side) => {
    const eyeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.044, 0.036, -0.23),
      new THREE.Vector3(side * 0.092, 0.102, -0.234),
      new THREE.Vector3(side * 0.144, 0.032, -0.208),
    ]);
    const eyeArc = new THREE.Mesh(new THREE.TubeGeometry(eyeCurve, 14, 0.016, 8, false), faceInkMat);
    headGroup.add(eyeArc);

    // Warm rosy cheek blushes below each happy eye
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), blushMat);
    blush.scale.set(1.25, 0.65, 0.35);
    blush.position.set(side * 0.145, -0.02, -0.195);
    blush.rotation.y = side * -0.45;
    headGroup.add(blush);
  });

  // Adorable sculpted `:3` / `w` smile mouth directly from the sketch
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.098, -0.048, -0.226),
    new THREE.Vector3(-0.052, -0.108, -0.238),
    new THREE.Vector3(0.0, -0.068, -0.246),
    new THREE.Vector3(0.052, -0.108, -0.238),
    new THREE.Vector3(0.098, -0.048, -0.226),
  ]);
  const smileMesh = new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 22, 0.015, 8, false), faceInkMat);
  headGroup.add(smileMesh);

  // 5. Tall rounded dome / arch radiant crown sitting right atop the head (iconic silhouette from sketch!)
  const crownPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.188, 0.02),
    new THREE.Vector2(0.208, 0.14),
    new THREE.Vector2(0.198, 0.30),
    new THREE.Vector2(0.158, 0.45),
    new THREE.Vector2(0.098, 0.56),
    new THREE.Vector2(0.036, 0.61),
    new THREE.Vector2(0.0, 0.63),
  ];
  const crownDome = new THREE.Mesh(new THREE.LatheGeometry(crownPts, 24), crownDomeMat);
  crownDome.position.set(0, 0.185, 0.01);
  crownDome.scale.set(1.0, 1.0, 0.92);
  crownDome.castShadow = true;
  const crownBaseBand = new THREE.Mesh(new THREE.TorusGeometry(0.194, 0.022, 8, 24), mats.brassMetal);
  crownBaseBand.rotation.x = Math.PI / 2;
  crownBaseBand.position.set(0, 0.215, 0.01);
  headGroup.add(crownDome, crownBaseBand);

  // 6. Five bold floating radiating aura sparks flanking the tall dome crown (3 left-top, 2 right-top as sketched!)
  const crownSparks: THREE.Object3D[] = [];
  const sparkSpecs: { x: number; y: number; z: number; rotZ: number; len: number }[] = [
    { x: -0.32, y: 0.44, z: 0.0, rotZ: 0.30, len: 0.21 },
    { x: -0.24, y: 0.68, z: -0.02, rotZ: 0.16, len: 0.20 },
    { x: -0.10, y: 0.87, z: 0.01, rotZ: 0.06, len: 0.20 },
    { x: 0.16, y: 0.85, z: -0.01, rotZ: -0.22, len: 0.21 },
    { x: 0.33, y: 0.57, z: 0.01, rotZ: -0.26, len: 0.26 },
  ];
  const sparkGlowMat = new THREE.SpriteMaterial({
    map: mats.glowHaloMap,
    color: isP2 ? 0x38bdf8 : 0xffb347,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (const sp of sparkSpecs) {
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), sparkMat);
    shard.scale.set(0.55, sp.len / 0.084, 0.55);
    shard.position.set(sp.x, sp.y, sp.z);
    shard.rotation.z = sp.rotZ;
    shard.userData.baseY = sp.y;
    shard.userData.baseX = sp.x;
    const halo = new THREE.Sprite(sparkGlowMat);
    // Counter-scale so the additive halo remains softly circular around the elongated spark
    halo.scale.set(0.42 / 0.55, 0.42 / (sp.len / 0.084), 1);
    shard.add(halo);
    headGroup.add(shard);
    crownSparks.push(shard);
  }

  bodyPivot.add(headGroup);

  // Aegis Dew Shield Dome (hidden unless hazardWard buff active)
  const wardDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.02, 18, 14),
    new THREE.MeshPhysicalMaterial({
      color: 0x80f0e6,
      emissive: 0x26a69a,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.26,
      roughness: 0.1,
      depthWrite: false,
    }),
  );
  wardDome.position.y = 0.94;
  wardDome.visible = false;
  root.add(wardDome);

  // Soft radial blob contact shadow grounding the player cleanly on grass & Sanctuary flagstones
  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.62, 18), mats.contactShadow);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.032;
  root.add(shadowDisc);

  // Lightweight floating P1 / P2 Co-op badge above the crown (hidden in Solo mode)
  const badgeSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getPlayerBadgeTexture(variant),
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  badgeSprite.scale.set(0.76, 0.38, 1);
  badgeSprite.position.set(0, 2.38, 0);
  badgeSprite.renderOrder = 25;
  badgeSprite.visible = showBadge;
  root.add(badgeSprite);

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    scarfTail,
    crownSparks,
    lanternOrb,
    wardDome,
    shadowDisc,
    badgeSprite,
  };
}

/**
 * Builds composite 3–10 part interactive Hiding Props (Underneath, Behind, On Top Of).
 */
export function buildHidingProp(qq: QQCreature, mats: WorldMaterials): PropVisualRig {
  const root = new THREE.Group();
  const interactivePart = new THREE.Group();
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
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 1.35), mats.stoneMasonry);
    slab.position.y = 0.58;
    slab.castShadow = true;
    slab.receiveShadow = true;
    const leftBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 1.1), mats.stoneTrim);
    leftBase.position.set(-0.62, 0.21, 0);
    const rightBase = leftBase.clone();
    rightBase.position.x = 0.62;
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
    // Stepped archway + side stepping stone so players can jump right up!
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.15, 0.68), mats.stoneMasonry);
    pL.position.set(-1.05, 1.07, 0);
    pL.castShadow = true;
    const pR = pL.clone();
    pR.position.x = 1.05;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.42, 0.88), mats.stoneTrim);
    lintel.position.set(0, 2.14, 0);
    lintel.castShadow = true;
    const stepStone = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 0.92, 10), mats.stoneMasonry);
    stepStone.position.set(-1.95, 0.46, 0.55);
    stepStone.castShadow = true;
    interactivePart.add(pL, pR, lintel, stepStone);
  } else if (kind === 'lantern_post') {
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.85, 0.85, 10), mats.stoneMasonry);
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
    // crystal_boulder (also used for Divine Moonlit Shrine Altar!)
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
    const step1 = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.72, 0.62, 8), mats.mossyBoulder);
    step1.position.set(0, 0.31, -1.75);

    interactivePart.add(baseRock, upperPlatform, step1);

    // Crystal spire accents
    const shardCount = isDivine ? 6 : 3;
    for (let i = 0; i < shardCount; i++) {
      const a = (i / shardCount) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.22, isDivine ? 1.5 : 0.95, 5), mats.crystalShard);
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
  const propShadow = new THREE.Mesh(new THREE.CircleGeometry(propShadowRadius, 16), mats.contactShadow);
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
 * Builds the Central Sanctuary Campfire Safe Haven & Grand Lantern Arch landmark.
 * The crackling hearth protects the player from the Thief QQ and securely houses banked QQs.
 */
export function buildSanctuaryLandmark(mats: WorldMaterials): {
  group: THREE.Group;
  flameGroup: THREE.Group;
  safeRing: THREE.Mesh;
  fireLight: THREE.PointLight;
  emberBed: THREE.Mesh;
  upgradePillars: THREE.Object3D[];
  smokePuffs: THREE.Sprite[];
  emberSparks: THREE.Sprite[];
  campfireGlowSprites: THREE.Sprite[];
  lanternGlowSprites: THREE.Sprite[];
} {
  const group = new THREE.Group();

  // Wide terraced cobblestone sanctuary plaza embedded flush with the meadow ground (top at y = +0.015!)
  const plazaBase = new THREE.Mesh(new THREE.CylinderGeometry(9.85, 10.55, 0.28, 32), mats.stoneMasonry);
  plazaBase.position.y = -0.125;
  plazaBase.receiveShadow = true;
  group.add(plazaBase);

  // Subtle glowing amber Safe Haven boundary ring etched flush onto the Sanctuary flagstones
  const safeRing = new THREE.Mesh(
    new THREE.RingGeometry(8.9, 9.32, 48),
    new THREE.MeshBasicMaterial({
      color: 0xf6b756,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  safeRing.rotation.x = -Math.PI / 2;
  safeRing.position.y = 0.024;
  group.add(safeRing);

  // Campfire stone hearth ring (12 individual sculpted warm mossy slate hearth boulders)
  const hearthStoneGeo = new THREE.DodecahedronGeometry(0.42, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const stone = new THREE.Mesh(hearthStoneGeo, mats.mossyBoulder);
    stone.scale.set(1.12, 0.72, 0.96);
    stone.position.set(Math.cos(a) * 1.68, 0.24, Math.sin(a) * 1.68);
    stone.rotation.set(i * 0.4, a, i * 0.2);
    stone.castShadow = true;
    stone.receiveShadow = true;
    group.add(stone);
  }

  // Glowing coal & ember bed inside the hearth
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xff5a1f,
    emissive: 0xff3b0a,
    emissiveIntensity: 1.45,
    roughness: 0.65,
  });
  const emberBed = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.55, 0.2, 16), emberMat);
  emberBed.position.y = 0.12;
  group.add(emberBed);

  // Expandable Sanctuary Stone Boundary Pillars (revealed as player upgrades capacity with Stone!)
  const upgradePillars: THREE.Object3D[] = [];
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2 + Math.PI / 8;
    const pillarGrp = new THREE.Group();
    const pr = 9.95;
    pillarGrp.position.set(Math.cos(a) * pr, 0, Math.sin(a) * pr);
    const pBase = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.36, 8), mats.stoneTrim);
    pBase.position.y = 0.18;
    const pShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 1.45, 8), mats.stoneMasonry);
    pShaft.position.y = 1.04;
    pShaft.castShadow = true;
    const pCap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.22, 8), mats.stoneTrim);
    pCap.position.y = 1.84;
    const pOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), mats.glowPaper);
    pOrb.position.y = 2.15;
    pillarGrp.add(pBase, pShaft, pCap, pOrb);
    pillarGrp.visible = false;
    group.add(pillarGrp);
    upgradePillars.push(pillarGrp);
  }

  // Crossed charred campfire logs
  const charredWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3b271c,
    map: mats.woodBark.map,
    roughness: 0.92,
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.25;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 2.05, 8), charredWoodMat);
    log.position.set(Math.cos(a) * 0.35, 0.5, Math.sin(a) * 0.35);
    log.rotation.z = Math.cos(a) * 0.85;
    log.rotation.x = -Math.sin(a) * 0.85;
    log.castShadow = true;
    group.add(log);
  }

  // Sculpted multi-layered animated Campfire Flames using curved LatheGeometry teardrop tongues
  const flameGroup = new THREE.Group();
  flameGroup.position.y = 0.34;

  const makeFlameGeo = (rad: number, height: number, segs = 14) => {
    const pts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(rad * 0.72, height * 0.1),
      new THREE.Vector2(rad, height * 0.28),
      new THREE.Vector2(rad * 0.84, height * 0.52),
      new THREE.Vector2(rad * 0.44, height * 0.76),
      new THREE.Vector2(rad * 0.14, height * 0.92),
      new THREE.Vector2(0.001, height),
    ];
    return new THREE.LatheGeometry(pts, segs);
  };

  const outerFlameMat = new THREE.MeshBasicMaterial({
    color: 0xff5a14,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const midFlameMat = new THREE.MeshBasicMaterial({
    color: 0xffa624,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const coreFlameMat = new THREE.MeshBasicMaterial({
    color: 0xfff6c2,
    transparent: true,
    opacity: 0.95,
  });

  const outerMain = new THREE.Mesh(makeFlameGeo(0.62, 1.62, 16), outerFlameMat);
  const outerL = new THREE.Mesh(makeFlameGeo(0.36, 1.18, 12), outerFlameMat);
  outerL.position.set(-0.36, 0.04, 0.16);
  outerL.rotation.z = 0.26;
  const outerR = new THREE.Mesh(makeFlameGeo(0.34, 1.12, 12), outerFlameMat);
  outerR.position.set(0.35, 0.04, -0.18);
  outerR.rotation.z = -0.24;
  const outerB = new THREE.Mesh(makeFlameGeo(0.32, 1.05, 12), outerFlameMat);
  outerB.position.set(0.08, 0.02, -0.32);
  outerB.rotation.x = -0.22;

  const midFlame = new THREE.Mesh(makeFlameGeo(0.42, 1.28, 14), midFlameMat);
  midFlame.position.y = 0.04;
  const coreFlame = new THREE.Mesh(makeFlameGeo(0.24, 0.86, 12), coreFlameMat);
  coreFlame.position.y = 0.06;
  flameGroup.add(outerMain, outerL, outerR, outerB, midFlame, coreFlame);

  // Soft additive hearth glow halos enveloping the Campfire flames (zero extra dynamic PointLights!)
  const campfireGlowSprites: THREE.Sprite[] = [];
  const fireOuterGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: mats.glowHaloMap,
      color: 0xff8a2b,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  fireOuterGlow.position.set(0, 0.95, 0);
  fireOuterGlow.scale.set(3.8, 3.4, 1);
  const fireCoreGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: mats.glowHaloMap,
      color: 0xffdf85,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  fireCoreGlow.position.set(0, 0.72, 0);
  fireCoreGlow.scale.set(2.05, 1.9, 1);
  flameGroup.add(fireOuterGlow, fireCoreGlow);
  campfireGlowSprites.push(fireOuterGlow, fireCoreGlow);

  group.add(flameGroup);

  // Sculpted wrought-iron camp tripod arching over flames with crowned spark-hood, chimney flue & brass kettle
  const ironMat = mats.darkIron;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, 4.35, 10), ironMat);
    pole.position.set(Math.cos(a) * 1.15, 2.08, Math.sin(a) * 1.15);
    pole.rotation.z = Math.cos(a) * 0.43;
    pole.rotation.x = -Math.sin(a) * 0.43;
    pole.castShadow = true;
    group.add(pole);
  }

  // Ornate wrought-iron hearth chimney hood & brass crown atop the campfire tripod (eliminates empty top!)
  const tripodRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 18), ironMat);
  tripodRing.rotation.x = Math.PI / 2;
  tripodRing.position.y = 3.75;

  const sparkHood = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 1.38, 0.68, 8, 1, false), ironMat);
  sparkHood.position.y = 4.18;
  sparkHood.castShadow = true;
  const hoodRim = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.055, 8, 16), mats.brassMetal);
  hoodRim.rotation.x = Math.PI / 2;
  hoodRim.position.y = 3.85;
  const flueCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.46, 0.52, 8), ironMat);
  flueCollar.position.y = 4.72;
  const flueCap = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.34, 8), mats.brassMetal);
  flueCap.position.y = 5.26;
  const finialOrb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), mats.glowPaper);
  finialOrb.position.y = 5.52;
  // 4 slender chimney cap struts supporting the brass rain-cap
  for (let s = 0; s < 4; s++) {
    const sa = (s / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 6), ironMat);
    strut.position.set(Math.cos(sa) * 0.32, 5.04, Math.sin(sa) * 0.32);
    group.add(strut);
  }
  group.add(tripodRing, sparkHood, hoodRim, flueCollar, flueCap, finialOrb);

  // Soft radial-faded translucent chimney smoke puffs + tiny rising orange ember sparks
  const smokePuffs: THREE.Sprite[] = [];
  for (let k = 0; k < 6; k++) {
    const puffMat = new THREE.SpriteMaterial({
      map: mats.softSmokeMap,
      color: 0xf4ede2,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const puff = new THREE.Sprite(puffMat);
    puff.position.set(0, 5.45 + k * 0.72, 0);
    puff.scale.setScalar(1.2);
    group.add(puff);
    smokePuffs.push(puff);
  }

  const emberSparks: THREE.Sprite[] = [];
  for (let e = 0; e < 8; e++) {
    const emberMat = new THREE.SpriteMaterial({
      map: mats.glowHaloMap,
      color: e % 2 === 0 ? 0xff922b : 0xffc759,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ember = new THREE.Sprite(emberMat);
    ember.position.set(0, 1.3 + e * 0.35, 0);
    ember.scale.setScalar(0.22);
    group.add(ember);
    emberSparks.push(ember);
  }

  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.15, 6), ironMat);
  chain.position.y = 3.12;
  const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), mats.brassMetal);
  kettle.scale.set(1.16, 0.84, 1.16);
  kettle.position.y = 2.46;
  const kettleLid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.09, 12), mats.brassMetal);
  kettleLid.position.y = 2.78;
  const kettleHandle = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 6, 14, Math.PI), ironMat);
  kettleHandle.position.y = 2.72;
  group.add(chain, kettle, kettleLid, kettleHandle);

  // Cozy wooden seating logs tucked neatly to the west & east hearth flanks (front walkway stays 100% open!)
  [-1, 1].forEach((side) => {
    const bench = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 2.15, 10), mats.woodBark);
    bench.rotation.z = Math.PI / 2;
    bench.rotation.y = side * 1.32;
    bench.position.set(side * 4.35, 0.27, 0.25);
    bench.castShadow = true;
    bench.receiveShadow = true;
    const benchShadow = new THREE.Mesh(new THREE.CircleGeometry(1.18, 14), mats.contactShadow);
    benchShadow.rotation.x = -Math.PI / 2;
    benchShadow.scale.set(1.15, 0.56, 1);
    benchShadow.rotation.z = side * 1.32;
    benchShadow.position.set(side * 4.35, 0.032, 0.25);
    group.add(bench, benchShadow);
  });

  // Neat grounded firewood rack tucked off to the west-northwest side of the Campfire
  const woodpile = new THREE.Group();
  woodpile.position.set(-3.75, 0.02, -2.65);
  woodpile.rotation.y = 0.52;
  const pileLogGeo = new THREE.CylinderGeometry(0.13, 0.145, 1.28, 8);
  const pileLayout: [number, number, number][] = [
    [-0.28, 0.14, 0],
    [0.0, 0.14, 0.02],
    [0.28, 0.14, -0.01],
    [-0.14, 0.36, 0.01],
    [0.14, 0.36, -0.02],
    [0.0, 0.57, 0],
  ];
  pileLayout.forEach(([lx, ly, lz]) => {
    const fLog = new THREE.Mesh(pileLogGeo, mats.woodBark);
    fLog.rotation.x = Math.PI / 2;
    fLog.position.set(lx, ly, lz);
    fLog.castShadow = true;
    fLog.receiveShadow = true;
    woodpile.add(fLog);
  });
  [-0.46, 0.46].forEach((sx) => {
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.72, 6), mats.woodTrim);
    stake.position.set(sx, 0.34, 0);
    stake.castShadow = true;
    woodpile.add(stake);
  });
  const pileShadow = new THREE.Mesh(new THREE.CircleGeometry(0.98, 14), mats.contactShadow);
  pileShadow.rotation.x = -Math.PI / 2;
  pileShadow.scale.set(1.12, 0.92, 1);
  pileShadow.position.y = 0.014;
  woodpile.add(pileShadow);
  group.add(woodpile);

  // Warm flickering campfire PointLight illuminating the safe haven plaza
  const fireLight = new THREE.PointLight(0xff9b42, 6.2, 24, 1.45);
  fireLight.position.set(0, 2.35, 0);
  group.add(fireLight);

  // Towering Grand Lantern Arch behind the Campfire Safe Haven — crowned with a pitched shingled Sanctuary canopy!
  const archZ = -7.2;
  const leftCol = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.64, 8.2, 12), mats.stoneMasonry);
  leftCol.position.set(-4.5, 4.1, archZ);
  leftCol.castShadow = true;
  const rightCol = leftCol.clone();
  rightCol.position.x = 4.5;

  // Carved stone plinths & capitals on both columns
  [-4.5, 4.5].forEach((cx) => {
    const colBase = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.92, 0.72, 10), mats.stoneTrim);
    colBase.position.set(cx, 0.36, archZ);
    const colCap = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.54, 0.45, 10), mats.stoneTrim);
    colCap.position.set(cx, 7.62, archZ);
    group.add(colBase, colCap);
  });

  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.72, 1.18), mats.woodBark);
  crossBeam.position.set(0, 8.05, archZ);
  crossBeam.castShadow = true;

  const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.44, 0.68), mats.woodTrim);
  upperBeam.position.set(0, 6.8, archZ);

  // Pitched double-eaved cedar-shingle Sanctuary roof over the Grand Lantern Arch
  const roofSlopeFront = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.24, 2.35), mats.shingleRoof);
  roofSlopeFront.position.set(0, 9.02, archZ + 0.92);
  roofSlopeFront.rotation.x = 0.46;
  roofSlopeFront.castShadow = true;

  const roofSlopeBack = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.24, 2.35), mats.shingleRoof);
  roofSlopeBack.position.set(0, 9.02, archZ - 0.92);
  roofSlopeBack.rotation.x = -0.46;
  roofSlopeBack.castShadow = true;

  const ridgeBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 13.6, 10), mats.brassMetal);
  ridgeBeam.rotation.z = Math.PI / 2;
  ridgeBeam.position.set(0, 9.62, archZ);

  // Ornate brass roof finials & central glowing Sun-Crest Medallion atop the Arch ridge
  [-6.7, 6.7].forEach((fx) => {
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.78, 8), mats.brassMetal);
    finial.position.set(fx, 10.0, archZ);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mats.glowPaper);
    knob.position.set(fx, 10.45, archZ);
    group.add(finial, knob);
  });

  const crestRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.08, 10, 22), mats.brassMetal);
  crestRing.position.set(0, 10.32, archZ);
  const crestSun = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 1), mats.glowPaper);
  crestSun.position.set(0, 10.32, archZ);
  group.add(roofSlopeFront, roofSlopeBack, ridgeBeam, crestRing, crestSun);

  // Draped mossy ivy garlands along the arch beam
  for (let v = -4; v <= 4; v++) {
    const vx = v * 1.15;
    const vine = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mats.foliageCanopy);
    vine.scale.set(1.25, 0.62, 0.85);
    vine.position.set(vx, 8.32 + Math.cos(v * 0.9) * 0.14, archZ + 0.66);
    group.add(vine);
  }

  const lanternGlowSprites: THREE.Sprite[] = [];
  [-2.8, 0, 2.8].forEach((lx, idx) => {
    const isCenter = idx === 1;
    const lanternY = isCenter ? 5.55 : 5.8;
    const rad = isCenter ? 0.46 : 0.35;
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, isCenter ? 1.05 : 0.75, 6),
      mats.brassMetal,
    );
    cord.position.set(lx, 6.32 - (isCenter ? 0.12 : 0), archZ);

    const lantern = new THREE.Mesh(new THREE.SphereGeometry(rad, 12, 10), mats.glowPaper);
    lantern.scale.set(0.92, 1.24, 0.92);
    lantern.position.set(lx, lanternY, archZ);

    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.45, rad * 0.68, 0.12, 10), mats.brassMetal);
    topCap.position.set(lx, lanternY + rad * 1.18, archZ);
    const botCap = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.62, rad * 0.32, 0.14, 10), mats.brassMetal);
    botCap.position.set(lx, lanternY - rad * 1.18, archZ);

    // Warm additive lantern halo (zero extra PointLights!)
    const lanternGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mats.glowHaloMap,
        color: 0xffbf5e,
        transparent: true,
        opacity: isCenter ? 0.56 : 0.46,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    lanternGlow.position.set(lx, lanternY, archZ + 0.05);
    lanternGlow.scale.setScalar(isCenter ? 2.55 : 1.95);
    lanternGlow.userData.baseScale = isCenter ? 2.55 : 1.95;
    lanternGlow.userData.baseOpacity = isCenter ? 0.56 : 0.46;
    lanternGlowSprites.push(lanternGlow);

    group.add(cord, lantern, topCap, botCap, lanternGlow);
  });

  // Subtle warm additive halo behind the ridge Sun-Crest medallion
  const crestGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: mats.glowHaloMap,
      color: 0xffd275,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  crestGlow.position.set(0, 10.32, archZ + 0.08);
  crestGlow.scale.setScalar(2.15);
  crestGlow.userData.baseScale = 2.15;
  crestGlow.userData.baseOpacity = 0.42;
  lanternGlowSprites.push(crestGlow);
  group.add(crestGlow);

  group.add(leftCol, rightCol, crossBeam, upperBeam);

  return {
    group,
    flameGroup,
    safeRing,
    fireLight,
    emberBed,
    upgradePillars,
    smokePuffs,
    emberSparks,
    campfireGlowSprites,
    lanternGlowSprites,
  };
}

/**
 * Builds one of the 3 distinct interactive hazards with clear visual telegraph rings.
 */
export function buildHazardRig(def: HazardDef, mats: WorldMaterials): HazardVisualRig {
  const root = new THREE.Group();

  let coreColor = 0xf97316;
  let activeColor = 0xfef3c7;

  if (def.kind === 'steam_geyser') {
    coreColor = 0xf59e0b;
    activeColor = 0xe2f4ff;
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.18, 0.55, 10), mats.stoneMasonry);
    vent.position.y = 0.27;
    vent.castShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.14, 8, 16), mats.stoneTrim);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.54;
    root.add(vent, rim);
  } else if (def.kind === 'spore_bloom') {
    coreColor = 0xc084fc;
    activeColor = 0xa855f7;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 0.65, 10), mats.mushroomStem);
    stalk.position.y = 0.32;
    root.add(stalk);
  } else {
    // arc_crystal
    coreColor = 0x38bdf8;
    activeColor = 0x7dd3fc;
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 0.45, 8), mats.stoneTrim);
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
  coreMesh.position.y = def.kind === 'arc_crystal' ? 1.35 : def.kind === 'spore_bloom' ? 0.85 : 0.35;
  coreMesh.castShadow = true;
  root.add(coreMesh);

  // Ground telegraph warning ring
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

  // Active eruption visual (steam jet column, spore dome, or expanding shockwave ring)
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
  const intactGroup = new THREE.Group();
  root.add(intactGroup);

  if (kind === 'wood') {
    // Stacked firewood logs tied with warm rope & leafy twig
    const logOffsets: [number, number, number, number][] = [
      [-0.22, 0.16, 0, 0.08],
      [0.22, 0.16, 0.04, -0.06],
      [0, 0.38, -0.02, 0.03],
    ];
    logOffsets.forEach(([x, y, z, rz]) => {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.25, 9), mats.woodBark);
      log.rotation.x = Math.PI / 2;
      log.rotation.z = rz;
      log.position.set(x, y, z);
      log.castShadow = true;
      intactGroup.add(log);
    });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.032, 6, 14), mats.brassMetal);
    band.position.set(0, 0.24, 0);
    intactGroup.add(band);
  } else {
    // Sculpted interlocking warm mossy slate Stone cluster with pale crystal vein
    const stoneA = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), mats.mossyBoulder);
    stoneA.scale.set(1.15, 0.85, 1.0);
    stoneA.position.set(0, 0.38, 0);
    stoneA.castShadow = true;
    stoneA.receiveShadow = true;
    const stoneB = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), mats.stoneTrim);
    stoneB.position.set(0.46, 0.25, 0.24);
    stoneB.rotation.set(0.4, 0.9, 0.2);
    stoneB.castShadow = true;
    const stoneC = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), mats.mossyBoulder);
    stoneC.position.set(-0.42, 0.22, -0.18);
    stoneC.rotation.set(0.2, -0.6, 0.5);
    const glint = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), mats.crystalShard);
    glint.position.set(0.1, 0.78, 0.05);
    intactGroup.add(stoneA, stoneB, stoneC, glint);
  }

  // Freshly dug dirt mound shown when the Bandit buries this Wood or Stone node
  const buriedMound = new THREE.Group();
  buriedMound.visible = false;
  const dirtMat = new THREE.MeshStandardMaterial({
    color: 0x4c3522,
    roughness: 0.96,
    metalness: 0.02,
  });
  const clodMat = new THREE.MeshStandardMaterial({
    color: 0x3b2718,
    roughness: 0.98,
    metalness: 0.01,
  });
  const moundDome = new THREE.Mesh(new THREE.SphereGeometry(0.76, 12, 8), dirtMat);
  moundDome.scale.set(1.18, 0.46, 1.1);
  moundDome.position.y = 0.08;
  moundDome.castShadow = true;
  moundDome.receiveShadow = true;
  buriedMound.add(moundDome);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const clod = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14 + (i % 2) * 0.05, 0), clodMat);
    clod.position.set(Math.cos(a) * 0.74, 0.07, Math.sin(a) * 0.7);
    clod.rotation.set(i * 0.6, i * 0.9, 0.3);
    buriedMound.add(clod);
  }

  // Subtle poking tip so keen-eyed explorers can tell whether Wood or Stone is buried beneath
  if (kind === 'wood') {
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.38, 7), mats.woodBark);
    tip.position.set(0.16, 0.34, 0.08);
    tip.rotation.set(0.45, 0.2, -0.35);
    buriedMound.add(tip);
  } else {
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mats.crystalShard);
    tip.position.set(-0.12, 0.36, 0.06);
    tip.rotation.set(0.25, 0.5, 0.3);
    buriedMound.add(tip);
  }
  root.add(buriedMound);

  const glowRing = new THREE.Mesh(
    new THREE.RingGeometry(0.72, 0.88, 22),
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

/**
 * Builds the Spooky Bandit Dungeon Jail tucked deep in the dark northeast frontier.
 * Features obsidian-moss stonework sunk deep into terrain, crooked spiked iron bars,
 * hanging chains, gothic spire roof, gnarled dead thorn-trees, eerie soul-lanterns, and spectral mist.
 */
export function buildBanditJailRig(mats: WorldMaterials): {
  root: THREE.Group;
  gatePivot: THREE.Group;
  lockMesh: THREE.Mesh;
  beaconLight: THREE.Mesh;
  eerieLanterns: THREE.Group[];
  mistRing: THREE.Mesh;
} {
  const root = new THREE.Group();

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

  // Heavy mossy obsidian stone plinth sunk deep into ground so edges NEVER float
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.45, 6.2), mats.spookyStone);
  plinth.position.y = -0.36;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  root.add(plinth);

  // Cracked corner stone bollards
  const half = 2.38;
  const h = 3.25;
  [
    [-half, -half],
    [half, -half],
    [-half, half],
    [half, half],
  ].forEach(([px, pz], idx) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, h + 0.2, 7), mats.spookyStone);
    pillar.position.set(px, h / 2 + 0.24, pz);
    pillar.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.035;
    pillar.castShadow = true;

    // Jagged iron corner spear finial
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.65, 6), ironMat);
    spike.position.set(px, h + 0.62, pz);
    root.add(pillar, spike);
  });

  // Top iron lintel frames with jagged upward prison spikes
  const topBeamN = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.28, 0.34), ironMat);
  topBeamN.position.set(0, h + 0.26, -half);
  const topBeamS = topBeamN.clone();
  topBeamS.position.z = half;
  const topBeamW = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 5.3), ironMat);
  topBeamW.position.set(-half, h + 0.26, 0);
  const topBeamE = topBeamW.clone();
  topBeamE.position.x = half;
  root.add(topBeamN, topBeamS, topBeamW, topBeamE);

  // Steep crooked gothic pagoda/dungeon spire roof
  const roofLower = new THREE.Mesh(new THREE.ConeGeometry(4.25, 2.25, 4), mats.spookyStone);
  roofLower.rotation.y = Math.PI / 4;
  roofLower.position.y = h + 1.42;
  roofLower.castShadow = true;

  const roofSpire = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.9, 4), ironMat);
  roofSpire.rotation.y = Math.PI / 4;
  roofSpire.position.y = h + 3.0;
  roofSpire.castShadow = true;
  root.add(roofLower, roofSpire);

  // Heavy wrought-iron prison bars + jagged tips along North, West, East walls
  for (let i = -3; i <= 3; i++) {
    const offset = i * 0.62;
    const barBack = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, h - 0.05, 6), ironMat);
    barBack.position.set(offset, h / 2 + 0.24, -half);
    const barWest = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, h - 0.05, 6), ironMat);
    barWest.position.set(-half, h / 2 + 0.24, offset);
    const barEast = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, h - 0.05, 6), ironMat);
    barEast.position.set(half, h / 2 + 0.24, offset);
    root.add(barBack, barWest, barEast);

    // Spikes protruding along the top lintel
    const spkS = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.34, 5), ironMat);
    spkS.position.set(offset, h + 0.52, half);
    const spkN = spkS.clone();
    spkN.position.z = -half;
    root.add(spkS, spkN);
  }

  // Draped heavy iron chain links across the top lintel
  for (let c = -4; c <= 4; c++) {
    const cx = c * 0.45;
    const sag = Math.cos((c / 4) * Math.PI * 0.5) * 0.35;
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 6, 10), ironMat);
    link.position.set(cx, h + 0.05 - sag, half + 0.18);
    link.rotation.y = (c % 2) * (Math.PI / 2);
    root.add(link);
  }

  // Front (south) hinged barred Jail Gate with glowing cursed brass padlock
  const gatePivot = new THREE.Group();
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

  // Two crooked gallows lantern brackets with swaying eerie green-violet soul lanterns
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

  // Two gnarled dead thorn-trees flanking the spooky jail
  [-1, 1].forEach((side) => {
    const tx = side * 4.9;
    const tz = -1.2;
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx, -0.4, tz),
      new THREE.Vector3(tx + side * 0.35, 1.6, tz + 0.3),
      new THREE.Vector3(tx - side * 0.2, 3.5, tz - 0.15),
      new THREE.Vector3(tx + side * 0.55, 5.1, tz + 0.25),
    ]);
    const deadTrunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 12, 0.26, 7, false), deadWoodMat);
    deadTrunk.castShadow = true;
    root.add(deadTrunk);

    // 3 crooked skeletal boughs reaching skyward
    for (let b = 0; b < 3; b++) {
      const startPt = trunkCurve.getPoint(0.45 + b * 0.2);
      const bAngle = side * (0.4 + b * 0.9);
      const bCurve = new THREE.CatmullRomCurve3([
        startPt,
        startPt.clone().add(new THREE.Vector3(Math.cos(bAngle) * 1.1, 0.85, Math.sin(bAngle) * 1.1)),
        startPt.clone().add(new THREE.Vector3(Math.cos(bAngle) * 1.9, 1.55, Math.sin(bAngle) * 1.5)),
      ]);
      const branch = new THREE.Mesh(new THREE.TubeGeometry(bCurve, 8, 0.085 - b * 0.015, 6, false), deadWoodMat);
      root.add(branch);
    }
  });

  // Eerie tattered Bandit Flag + Spectral Soul-Fire Beacon atop the Gothic Spire
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.3, 6), ironMat);
  pole.position.set(0, h + 4.45, 0);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.82), flagMat);
  flag.position.set(0.88, h + 5.1, 0);
  const beaconLight = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 1), violetGlowMat);
  beaconLight.position.set(0, h + 5.72, 0);

  root.add(pole, flag, beaconLight);

  // Swirling eerie spectral mist ring hugging the dungeon base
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
 * Builds a cozy grounded Woodland Keeper Hut / Forager Cottage (9+ parts) with deep stone
 * foundation (zero floating edges on hills) that breaks up sightlines across the valley.
 */
export function buildWoodlandHutRig(mats: WorldMaterials, variant: number): THREE.Group {
  const root = new THREE.Group();
  const isThatch = variant % 2 === 0;
  const roofMat = isThatch ? mats.thatchRoof : mats.shingleRoof;

  // Deeply buried stone masonry foundation plinth (sinks 1.15m into hill slopes!)
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.75, 3.9), mats.stoneMasonry);
  foundation.position.y = -0.32;
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  root.add(foundation);

  // Warm lime-plaster cottage walls
  const walls = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.55, 3.5), mats.plasterWall);
  walls.position.y = 1.78;
  walls.castShadow = true;
  walls.receiveShadow = true;
  root.add(walls);

  // Exposed dark timber corner posts & wall framing beams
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

  // Steep overhanging pitched gable roof (front & back slopes + triangular gable ends)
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

  // Gable filler prisms under roof peak
  const gableGeo = new THREE.ConeGeometry(2.45, 1.85, 4);
  const gable = new THREE.Mesh(gableGeo, mats.plasterWall);
  gable.rotation.y = Math.PI / 4;
  gable.scale.set(1.12, 1.0, 0.98);
  gable.position.set(0, 3.92, 0);
  root.add(slopeL, slopeR, ridge, gable);

  // Rustic stone chimney rising through the roof
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.74, 2.65, 0.74), mats.stoneMasonry);
  chimney.position.set(1.32, 4.42, -0.58);
  chimney.castShadow = true;
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.92), mats.stoneTrim);
  chimneyCap.position.set(1.32, 5.76, -0.58);
  root.add(chimney, chimneyCap);

  // Arched wooden cottage door + brass handle + stone doorstep
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.72, 0.14), mats.woodTrim);
  door.position.set(0, 1.4, 1.76);
  const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), mats.brassMetal);
  doorKnob.position.set(0.32, 1.38, 1.86);
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.42, 0.78), mats.stoneTrim);
  step.position.set(0, 0.34, 2.08);
  root.add(door, doorKnob, step);

  // Warmly glowing cottage windows on front & sides with timber mullions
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

export interface FieldShrineRig {
  root: THREE.Group;
  kind: FieldShrineKind;
  setCharged: (charged: boolean) => void;
  animate: (timeSec: number, ringBoost: number) => void;
}

/**
 * Shared angular stratified slate rock helper for the Mossy Healing Spring Cairn
 * (crisp faceted crags with flattened bottom, zero brick-ball spheres!).
 */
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
 * Builds one of three handcrafted, interactive Woodland Field Shrines that replace the
 * legacy blocky ruin obstacles while preserving sightline cover for Bandit ambushes
 * and iPad 60 FPS efficiency (shared materials, zero dynamic PointLights, crisp contact shadow):
 * - Variant 0 (`supply_hearth`): Keeper's Lantern Supply Shrine (timber/shingle canopy, lantern, firewood & stone cache)
 * - Variant 1 (`chime_arch`): Whispering Chime Archway (curved torii sanctuary gate + swaying brass wind-bell)
 * - Variant 2 (`healing_spring`): Mossy Healing Spring Cairn (stratified slate alcove, glowing aqua dew basin & crystals)
 */
export function buildFieldShrineRig(mats: WorldMaterials, variant: number): FieldShrineRig {
  const root = new THREE.Group();
  const kindIdx = ((variant % 3) + 3) % 3;
  const kind: FieldShrineKind =
    kindIdx === 0 ? 'supply_hearth' : kindIdx === 1 ? 'chime_arch' : 'healing_spring';

  // Crisp grounded blob contact shadow for iPad-friendly spatial grounding
  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(2.15, 20), mats.contactShadow);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.032;
  root.add(shadowDisc);

  let bellPivot: THREE.Group | null = null;
  let floatingCrystals: THREE.Mesh[] = [];
  let chargeMat: THREE.MeshStandardMaterial | null = null;
  let haloSprite: THREE.Sprite | null = null;
  let baseHaloScale = 1.75;
  let charged = true;

  if (kind === 'supply_hearth') {
    // 1. Stepped circular mossy stone plinth deeply rooted into terrain slopes
    const basePlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.86, 2.08, 0.88, 8),
      mats.stoneMasonry,
    );
    basePlinth.position.y = -0.22; // sinks 0.66m below ground, top at y = 0.22
    basePlinth.receiveShadow = true;
    basePlinth.castShadow = true;

    const topTerrace = new THREE.Mesh(
      new THREE.CylinderGeometry(1.66, 1.8, 0.24, 8),
      mats.stoneTrim,
    );
    topTerrace.position.y = 0.32; // top at y = 0.44
    topTerrace.receiveShadow = true;
    topTerrace.castShadow = true;

    // 2. Recessed carved stone hearth back-wall with matching coping stone
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.34, 1.86, 0.42), mats.stoneMasonry);
    backWall.position.set(0, 1.35, -0.58);
    backWall.castShadow = true;
    backWall.receiveShadow = true;

    const copingLedge = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.16, 0.56), mats.stoneTrim);
    copingLedge.position.set(0, 2.32, -0.58);
    copingLedge.castShadow = true;
    copingLedge.receiveShadow = true;

    // 3. Four timber canopy posts & eaves framing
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

    // 4. Sloped fairytale shingle gable canopy roof & ridge beam with brass finials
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

    const ridgeBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 3.04, 8), mats.woodBark);
    ridgeBeam.rotation.z = Math.PI / 2;
    ridgeBeam.position.set(0, 3.1, 0);

    [-1.54, 1.54].forEach((fx) => {
      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mats.brassMetal);
      finial.position.set(fx, 3.12, 0);
      root.add(finial);
    });

    // 5. Sheltered firewood bundle (left) & dressed sanctuary stone offering (right)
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

    // 6. Hanging warm brass Sanctuary Spirit Lantern suspended cleanly inside the sheltered arch
    bellPivot = new THREE.Group();
    bellPivot.position.set(0, 2.54, 0.18);
    const lanternRod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.44, 6), mats.brassMetal);
    lanternRod.position.y = -0.22;
    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 8), mats.brassMetal);
    lanternCap.position.y = -0.42;
    const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.08, 8), mats.brassMetal);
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
    // Graceful curved fairytale Torii Sanctuary Bell-Gate with swaying golden wind-bell!
    const pedGeo = new THREE.CylinderGeometry(0.42, 0.56, 1.05, 8);
    const colGeo = new THREE.CylinderGeometry(0.19, 0.26, 3.35, 10);
    const collarGeo = new THREE.TorusGeometry(0.24, 0.042, 6, 14);

    [-1, 1].forEach((side) => {
      const ped = new THREE.Mesh(pedGeo, mats.stoneTrim);
      ped.position.set(side * 1.48, 0.04, 0); // sinks 0.48m into terrain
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

    // Mortised crossbeam + grand upswept gabled shingle gate lintel
    const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(3.82, 0.22, 0.26), mats.woodTrim);
    tieBeam.position.set(0, 3.12, 0);
    tieBeam.castShadow = true;

    const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(4.26, 0.3, 0.44), mats.woodBark);
    upperBeam.position.set(0, 3.84, 0);
    upperBeam.castShadow = true;

    // Sculpted upturned torii eave wings + shingle roof slopes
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

    // Sculpted hanging brass Sanctuary Wind-Bell (LatheGeometry!) + luminous clapper gem
    bellPivot = new THREE.Group();
    bellPivot.position.set(0, 3.08, 0);

    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.46, 6), mats.brassMetal);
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
    // Mossy Healing Spring Cairn: stratified natural slate alcove + luminous aqua dew basin & crystals!
    const cragGeo = createCairnCragGeometry();

    const basinBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 1.98, 0.96, 10),
      mats.stoneTrim,
    );
    basinBase.position.y = -0.12; // sinks 0.6m into terrain, top at y = 0.36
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

    // Stratified slate rock cairn arching behind the basin (uses natural cliffRockNormal!)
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

    // Small natural moss tufts nestled into the cairn shoulders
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

    // Luminous healing crystal cluster & pouring aqua spring stream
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
        c.position.y = baseY + Math.sin(timeSec * 2.2 + i * 1.4 + variant) * (charged ? 0.065 : 0.015);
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
 * Root sits at world Y = 0 and every deck plank top surface aligns to the exact millimeter with
 * `bridgeDeckProfileY(localZ)` in `src/game/terrain.ts` so Player, QQs, and Bandit walk cleanly
 * across the arched planks with sparkling creek water flowing underneath.
 */
export function buildCreekFootbridgeRig(mats: WorldMaterials): THREE.Group {
  const root = new THREE.Group();
  const { halfLength, halfWidth, baseDeckY, plankThickness } = CREEK_BRIDGE;

  const deckSlopeAt = (z: number): number => {
    const eps = 0.22;
    return (bridgeDeckProfileY(z + eps) - bridgeDeckProfileY(z - eps)) / (eps * 2);
  };

  // 1. Solid stone masonry approach abutments & flush entry ramps anchored deep into both banks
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

    // Gentle beveled stone entry apron flush with the dry trail on each bank
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(halfWidth * 2.1, 0.28, 0.9),
      mats.stoneTrim,
    );
    apron.position.set(0, baseDeckY - 0.16, endSign * (halfLength + 1.05));
    apron.rotation.x = endSign * 0.14;
    apron.receiveShadow = true;
    root.add(apron);

    // Low stone cheek bollards flanking the bridge entrance
    [-1, 1].forEach((sideSign) => {
      const bollard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.64), mats.stoneTrim);
      bollard.position.set(sideSign * (halfWidth + 0.18), baseDeckY + 0.26, endSign * (halfLength + 0.62));
      bollard.castShadow = true;
      bollard.receiveShadow = true;
      root.add(bollard);
    });
  });

  // 2. 19 arched timber deck planks whose top faces follow bridgeDeckProfileY(pz) exactly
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

  // 3. Heavy arched under-deck stringer beams & deep riverbed support piers (open center arch!)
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

    // Timber pilings anchored into the creek bed beneath the arch shoulders
    for (const pz of pierZs) {
      const topY = bridgeDeckProfileY(pz) - plankThickness - 0.08;
      const h = Math.max(0.6, topY - pierBottom);
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, h, 8), mats.woodBark);
      pier.position.set(stringerX, pierBottom + h * 0.5, pz);
      pier.castShadow = true;
      root.add(pier);
    }

    // 4. Curved side handrails, posts & glowing warm brass bridge lanterns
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

      // Warm glowing brass lanterns at the 4 bridge entry posts and 2 center apex posts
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
