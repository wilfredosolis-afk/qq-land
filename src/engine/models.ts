import * as THREE from 'three';
import { applyQQRealismShader } from './qqShaders';
import type { WorldMaterials } from './textures';
import {
  resolveGuardianPalette,
  type GuardianStyleSelection,
} from '../game/cosmetics';
import {
  buildQQCreatureRig,
  buildThiefQQRig,
  type QQVisualRig,
  type ThiefQQRig,
} from './qqModels';
import {
  applyVerticalColorGradient,
  createMushroomGillUndersideGeometry,
  createSculptedMushroomStemGeometry,
} from '../game/builders/meshHelpers';
import {
  buildSanctuaryLandmark,
  type SanctuaryLandmarkRig,
} from '../game/builders/sanctuaryBuilder';
import {
  buildCarriedResourceVisual,
  buildHazardRig,
  buildHidingProp,
  buildResourceNodeRig,
  buildWaystoneRig,
  type HazardVisualRig,
  type PropVisualRig,
} from '../game/builders/worldPropBuilders';
import {
  buildBanditJailRig,
  buildCreekFootbridgeRig,
  buildFieldShrineRig,
  buildRuinObstacleRig,
  buildWoodlandHutRig,
  type BanditJailRig,
  type FieldShrineRig,
} from '../game/builders/shrineAndRuinBuilders';

export {
  applyVerticalColorGradient,
  buildBanditJailRig,
  buildCarriedResourceVisual,
  buildCreekFootbridgeRig,
  buildFieldShrineRig,
  buildHazardRig,
  buildHidingProp,
  buildQQCreatureRig,
  buildResourceNodeRig,
  buildRuinObstacleRig,
  buildSanctuaryLandmark,
  buildThiefQQRig,
  buildWaystoneRig,
  buildWoodlandHutRig,
  createMushroomGillUndersideGeometry,
  createSculptedMushroomStemGeometry,
  type BanditJailRig,
  type FieldShrineRig,
  type HazardVisualRig,
  type PropVisualRig,
  type QQVisualRig,
  type SanctuaryLandmarkRig,
  type ThiefQQRig,
};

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
  applyStyle: (style: GuardianStyleSelection) => void;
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

/**
 * Builds the Player Explorer ("QQ Keeper") inside a clean named `THREE.Group`
 * (`Guardian_Player_P1` / `Guardian_Player_P2`) using shared textures & iPad-aware PBR materials.
 */
export function buildPlayerRig(
  mats: WorldMaterials,
  variant: PlayerVariant = 'p1',
  showBadge = false,
): PlayerRig {
  const isP2 = variant === 'p2';
  const root = new THREE.Group();
  root.name = isP2 ? 'Guardian_Player_P2' : 'Guardian_Player_P1';
  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'Guardian_BodyPivot';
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

  const hemRing = new THREE.Mesh(new THREE.TorusGeometry(0.356, 0.024, 8, 28), hemTrimMat);
  hemRing.rotation.x = Math.PI / 2;
  hemRing.position.y = 0.34;
  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.028, 8, 20), ribbonMat);
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.y = 0.985;
  const collarBell = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), mats.brassMetal);
  collarBell.position.set(0, 0.935, -0.195);
  bodyPivot.add(hemRing, collarRing, collarBell);

  const scarfTail = new THREE.Group();
  scarfTail.position.set(0, 0.94, 0.22);
  const ribMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.24, 6, 10), ribbonMat);
  ribMesh.scale.set(1.3, 1.0, 0.38);
  ribMesh.position.set(0, -0.14, 0.07);
  ribMesh.rotation.x = 0.22;
  scarfTail.add(ribMesh);
  bodyPivot.add(scarfTail);

  const lanternFrame = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.048, 0.13, 10),
    mats.brassMetal,
  );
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

  const headGroup = new THREE.Group();
  headGroup.name = 'Guardian_Head';
  headGroup.position.set(0, 1.26, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.255, 24, 20), skinMat);
  head.scale.set(0.96, 1.07, 0.94);
  head.castShadow = true;
  headGroup.add(head);

  [-1, 1].forEach((side) => {
    const eyeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.044, 0.036, -0.23),
      new THREE.Vector3(side * 0.092, 0.102, -0.234),
      new THREE.Vector3(side * 0.144, 0.032, -0.208),
    ]);
    const eyeArc = new THREE.Mesh(new THREE.TubeGeometry(eyeCurve, 14, 0.016, 8, false), faceInkMat);
    headGroup.add(eyeArc);

    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), blushMat);
    blush.scale.set(1.25, 0.65, 0.35);
    blush.position.set(side * 0.145, -0.02, -0.195);
    blush.rotation.y = side * -0.45;
    headGroup.add(blush);
  });

  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.098, -0.048, -0.226),
    new THREE.Vector3(-0.052, -0.108, -0.238),
    new THREE.Vector3(0.0, -0.068, -0.246),
    new THREE.Vector3(0.052, -0.108, -0.238),
    new THREE.Vector3(0.098, -0.048, -0.226),
  ]);
  const smileMesh = new THREE.Mesh(
    new THREE.TubeGeometry(smileCurve, 22, 0.015, 8, false),
    faceInkMat,
  );
  headGroup.add(smileMesh);

  const crownPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.188, 0.02),
    new THREE.Vector2(0.208, 0.14),
    new THREE.Vector2(0.198, 0.3),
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

  // Unlockable Shop Cosmetic Hat Accents (toggled live without rebuilding geometry!)
  const hatAccentPrimaryMat = new THREE.MeshStandardMaterial({
    color: 0xf6d48b,
    roughness: 0.54,
    metalness: 0.08,
  });
  const hatAccentGemMat = new THREE.MeshStandardMaterial({
    color: 0x34b3a0,
    emissive: 0x0d9488,
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.24,
  });

  const sunTurbanAcc = new THREE.Group();
  sunTurbanAcc.name = 'Guardian_Hat_SunTurban';
  const turbanTorus = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.068, 10, 22), hatAccentPrimaryMat);
  turbanTorus.rotation.x = Math.PI / 2;
  turbanTorus.position.set(0, 0.24, 0.01);
  const turbanGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 0), hatAccentGemMat);
  turbanGem.position.set(0, 0.27, -0.26);
  sunTurbanAcc.add(turbanTorus, turbanGem);
  sunTurbanAcc.visible = false;
  headGroup.add(sunTurbanAcc);

  const explorerHoodAcc = new THREE.Group();
  explorerHoodAcc.name = 'Guardian_Hat_ExplorerHood';
  const hoodBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.09, 20), hatAccentPrimaryMat);
  hoodBrim.position.set(0, 0.22, 0.0);
  const hoodBand = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.03, 8, 20), hatAccentGemMat);
  hoodBand.rotation.x = Math.PI / 2;
  hoodBand.position.set(0, 0.27, 0.0);
  explorerHoodAcc.add(hoodBrim, hoodBand);
  explorerHoodAcc.visible = false;
  headGroup.add(explorerHoodAcc);

  const frostBeanieAcc = new THREE.Group();
  frostBeanieAcc.name = 'Guardian_Hat_FrostBeanie';
  const beanieCuff = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 8, 20), hatAccentPrimaryMat);
  beanieCuff.rotation.x = Math.PI / 2;
  beanieCuff.position.set(0, 0.23, 0.01);
  const beaniePom = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), hatAccentGemMat);
  beaniePom.position.set(0, 0.84, 0.01);
  frostBeanieAcc.add(beanieCuff, beaniePom);
  frostBeanieAcc.visible = false;
  headGroup.add(frostBeanieAcc);

  const crownSparks: THREE.Object3D[] = [];
  const sparkSpecs: { x: number; y: number; z: number; rotZ: number; len: number }[] = [
    { x: -0.32, y: 0.44, z: 0.0, rotZ: 0.3, len: 0.21 },
    { x: -0.24, y: 0.68, z: -0.02, rotZ: 0.16, len: 0.2 },
    { x: -0.1, y: 0.87, z: 0.01, rotZ: 0.06, len: 0.2 },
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
    halo.scale.set(0.42 / 0.55, 0.42 / (sp.len / 0.084), 1);
    shard.add(halo);
    headGroup.add(shard);
    crownSparks.push(shard);
  }

  bodyPivot.add(headGroup);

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

  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.62, 18), mats.contactShadow);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.032;
  root.add(shadowDisc);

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

  const applyStyle = (style: GuardianStyleSelection) => {
    const palette = resolveGuardianPalette(style, variant);
    tunicMat.color.setHex(palette.cloak.primaryHex);
    hemTrimMat.color.setHex(palette.cloak.trimHex);
    ribbonMat.color.setHex(palette.cloak.scarfHex);

    crownDomeMat.color.setHex(palette.hat.primaryHex);
    crownDomeMat.emissive.setHex(palette.hat.accentHex);

    hatAccentPrimaryMat.color.setHex(palette.hat.primaryHex);
    hatAccentGemMat.color.setHex(palette.hat.accentHex);
    hatAccentGemMat.emissive.setHex(palette.hat.accentHex);

    sunTurbanAcc.visible = palette.hat.style === 'sun_turban';
    explorerHoodAcc.visible = palette.hat.style === 'explorer_hood';
    frostBeanieAcc.visible = palette.hat.style === 'frost_beanie';

    sparkMat.color.setHex(palette.aura.sparkHex);
    sparkMat.emissive.setHex(palette.aura.glowHex);
    sparkGlowMat.color.setHex(palette.aura.glowHex);
  };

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
    applyStyle,
  };
}
