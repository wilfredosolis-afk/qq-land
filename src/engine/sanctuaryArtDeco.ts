import * as THREE from 'three';
import type { WorldMaterials } from './textures';
import type { ArtDecoRewardId } from '../game/cottageQuests';
import { batchStaticMeshesByMaterial } from './scenePerfUtils';

export interface SanctuaryArtDecoRig {
  root: THREE.Group;
  groups: Record<ArtDecoRewardId, THREE.Group>;
  dynamicGroups: THREE.Object3D[];
  setInstalled: (installedIds: readonly ArtDecoRewardId[]) => void;
  setOasisLanternInstalled: (installed: boolean) => void;
  setIceFountainInstalled: (installed: boolean) => void;
  setSanctuaryTheme: (themeId: string | null) => void;
  animate: (dt: number, timeSec: number) => void;
}

const ART_DECO_REWARD_IDS: readonly ArtDecoRewardId[] = [
  'deco_sunburst_arch',
  'deco_obelisk_lanterns',
  'deco_ziggurat_brazier',
];

/**
 * Builds the 3 auto-installed 1920s Art Deco Sanctuary architectural reward sets
 * (Gilded Sunburst Arch Crown, Fluted Obelisk Lanterns, and Ziggurat Mosaic & Brass Urns)
 * mounted around the central Sanctuary Campfire Safe Haven (0, groundY, 0).
 * Uses zero additional PointLights (emissive frosted glass + brushed gold PBR) to keep iPad 60fps smooth.
 */
export function buildSanctuaryArtDecoRig(mats: WorldMaterials): SanctuaryArtDecoRig {
  const root = new THREE.Group();
  root.name = 'Sanctuary_ArtDecoRewards';

  // Signature Art Deco material palette: brushed gold brass, polished black onyx, warm ivory marble, frosted amber & jade glass
  const decoGoldMat = new THREE.MeshStandardMaterial({
    color: '#e8b948',
    roughness: 0.24,
    metalness: 0.88,
    emissive: '#784e08',
    emissiveIntensity: 0.14,
  });
  const decoOnyxMat = new THREE.MeshStandardMaterial({
    color: '#181c26',
    roughness: 0.22,
    metalness: 0.35,
  });
  const decoIvoryMat = new THREE.MeshStandardMaterial({
    color: '#f2e8d5',
    roughness: 0.42,
    metalness: 0.08,
  });
  const decoAmberGlassMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#f59e0b',
    emissiveIntensity: 1.05,
    roughness: 0.18,
  });
  const decoEmeraldGlassMat = new THREE.MeshStandardMaterial({
    color: '#6ee7b7',
    emissive: '#10b981',
    emissiveIntensity: 0.85,
    roughness: 0.18,
  });

  // =========================================================================
  // 1. GILDED SUNBURST ARCH CROWN (Pufferfish Apothecary Reward)
  // Crowns the existing Grand Lantern Arch at z = -7.2 (columns at x = ±4.5, ridge at y = 9.62)
  // =========================================================================
  const sunburstGroup = new THREE.Group();
  const archZ = -7.2;

  // Towering radiating 9-ray gilded Art Deco sunburst fan rising behind the Arch crest!
  const fanPivot = new THREE.Group();
  fanPivot.position.set(0, 10.25, archZ - 0.12);

  // Stepped black-onyx semicircle backing
  const onyxBacking = new THREE.Mesh(
    new THREE.CylinderGeometry(1.72, 1.85, 0.22, 16, 1, false, 0, Math.PI),
    decoOnyxMat,
  );
  onyxBacking.rotation.z = Math.PI / 2;
  onyxBacking.rotation.y = Math.PI / 2;
  fanPivot.add(onyxBacking);

  // Double concentric Art Deco brass halo rings
  const innerHalo = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.09, 8, 24, Math.PI), decoGoldMat);
  const outerHalo = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.075, 8, 28, Math.PI), decoGoldMat);
  fanPivot.add(innerHalo, outerHalo);

  // 9 stepped radiating gilded sunburst spears fanning cleanly upward
  for (let i = 0; i < 9; i++) {
    const t = i / 8; // 0..1
    const angle = (t - 0.5) * Math.PI * 0.92;
    const isMajor = i % 2 === 0;
    const rayLen = isMajor ? 2.85 : 2.15;
    const ray = new THREE.Mesh(
      new THREE.ConeGeometry(isMajor ? 0.19 : 0.13, rayLen, 4),
      decoGoldMat,
    );
    ray.position.set(Math.sin(angle) * (rayLen * 0.52 + 0.55), Math.cos(angle) * (rayLen * 0.52 + 0.55), 0);
    ray.rotation.z = -angle;
    fanPivot.add(ray);

    // Emerald glass diamond accent nestled at base of each major ray
    if (isMajor) {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), decoEmeraldGlassMat);
      gem.position.set(Math.sin(angle) * 1.68, Math.cos(angle) * 1.68, 0.12);
      fanPivot.add(gem);
    }
  }
  sunburstGroup.add(fanPivot);

  // Art Deco Stepped Chevron Collars & Fluted Gold Finials adorning both Grand Lantern Arch columns (x = ±4.5)
  [-4.5, 4.5].forEach((cx) => {
    // Stepped black-onyx & gold octagonal collar around column plinth
    const lowerCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.06, 0.34, 8), decoOnyxMat);
    lowerCollar.position.set(cx, 0.86, archZ);
    const goldBandLow = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.88, 0.14, 8), decoGoldMat);
    goldBandLow.position.set(cx, 1.1, archZ);
    const goldBandMid = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.18, 8), decoGoldMat);
    goldBandMid.position.set(cx, 4.1, archZ);

    // Glowing Art Deco chevron sconce facing south (+Z) toward the Sanctuary Campfire!
    const sconceBack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.35, 0.14), decoOnyxMat);
    sconceBack.position.set(cx, 4.35, archZ + 0.56);
    const sconceGlass = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.02, 0.16), decoAmberGlassMat);
    sconceGlass.position.set(cx, 4.35, archZ + 0.62);
    const sconceFinL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.48, 0.22), decoGoldMat);
    sconceFinL.position.set(cx - 0.24, 4.35, archZ + 0.62);
    const sconceFinR = sconceFinL.clone();
    sconceFinR.position.x = cx + 0.24;

    sunburstGroup.add(lowerCollar, goldBandLow, goldBandMid, sconceBack, sconceGlass, sconceFinL, sconceFinR);
  });

  // Hanging Art Deco geometric brass chevron frieze along the Arch crossbeam
  for (let i = -3; i <= 3; i++) {
    const chevron = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), decoGoldMat);
    chevron.scale.set(1.2, 0.85, 0.35);
    chevron.position.set(i * 1.45, 7.62, archZ + 0.64);
    sunburstGroup.add(chevron);
  }
  sunburstGroup.visible = false;
  root.add(sunburstGroup);

  // =========================================================================
  // 2. ART DECO OBELISK LANTERNS (Crocodile Riverside Workshop Reward)
  // 4 towering black-onyx & brushed-gold fluted obelisk lamps framing the Sanctuary plaza
  // =========================================================================
  const obeliskGroup = new THREE.Group();
  const obeliskSpots: [number, number][] = [
    [-6.6, -2.4],
    [6.6, -2.4],
    [-6.0, 5.4],
    [6.0, 5.4],
  ];
  const floatingSpireGems: THREE.Mesh[] = [];

  for (const [ox, oz] of obeliskSpots) {
    const lamp = new THREE.Group();
    lamp.position.set(ox, 0, oz);
    lamp.rotation.y = Math.atan2(-ox, -oz);

    // 3-tier stepped ziggurat black-onyx & gold plinth
    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 1.18), decoOnyxMat);
    tier1.position.y = 0.14;
    tier1.castShadow = true;
    const trim1 = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.06, 1.22), decoGoldMat);
    trim1.position.y = 0.29;
    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.34, 0.84), decoOnyxMat);
    tier2.position.y = 0.48;
    const trim2 = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.06, 0.88), decoGoldMat);
    trim2.position.y = 0.66;

    // Tapered fluted onyx obelisk shaft with 4 vertical gold brass ribs
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 2.75, 4), decoOnyxMat);
    shaft.rotation.y = Math.PI / 4;
    shaft.position.y = 2.04;
    shaft.castShadow = true;

    for (let r = 0; r < 4; r++) {
      const ra = (r / 4) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.7, 0.1), decoGoldMat);
      rib.position.set(Math.sin(ra) * 0.26, 2.04, Math.cos(ra) * 0.26);
      rib.rotation.y = ra;
      lamp.add(rib);
    }

    // Art Deco stepped brass lantern collar & frosted amber-glass geometric crown
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.62), decoGoldMat);
    neck.position.y = 3.46;
    const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.88, 6), decoAmberGlassMat);
    lanternGlass.position.y = 3.96;

    // 4 stepped golden vertical Art Deco cage fins around lantern glass
    for (let f = 0; f < 4; f++) {
      const fa = (f / 4) * Math.PI * 2 + Math.PI / 4;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.98, 0.16), decoGoldMat);
      fin.position.set(Math.sin(fa) * 0.29, 3.98, Math.cos(fa) * 0.29);
      fin.rotation.y = fa;
      lamp.add(fin);
    }

    // Stepped Art Deco skyscraper spire crown + glowing emerald diamond tip
    const cap1 = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.58), decoOnyxMat);
    cap1.position.y = 4.46;
    const cap2 = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.68, 4), decoGoldMat);
    cap2.rotation.y = Math.PI / 4;
    cap2.position.y = 4.86;
    const spireGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), decoEmeraldGlassMat);
    spireGem.position.y = 5.36;
    floatingSpireGems.push(spireGem);

    lamp.add(tier1, trim1, tier2, trim2, shaft, neck, lanternGlass, cap1, cap2, spireGem);
    obeliskGroup.add(lamp);
  }
  obeliskGroup.visible = false;
  root.add(obeliskGroup);

  // =========================================================================
  // 3. ZIGGURAT MOSAIC & BRASS URNS (Cat Tea Conservatory Reward)
  // Geometric Art Deco sunburst floor medallion + twin stepped brass torchieres
  // =========================================================================
  const zigguratGroup = new THREE.Group();

  // Concentric inlaid Art Deco marble, onyx & brass sunburst mosaic ring (r = 2.75..4.45m, flush on the y=0.22 cobblestone plaza!)
  const mosaicOnyxRing = new THREE.Mesh(new THREE.RingGeometry(2.75, 4.45, 32), decoOnyxMat);
  mosaicOnyxRing.rotation.x = -Math.PI / 2;
  mosaicOnyxRing.position.y = 0.228;
  const mosaicInnerBrass = new THREE.Mesh(new THREE.RingGeometry(2.68, 2.84, 32), decoGoldMat);
  mosaicInnerBrass.rotation.x = -Math.PI / 2;
  mosaicInnerBrass.position.y = 0.236;
  const mosaicOuterBrass = new THREE.Mesh(new THREE.RingGeometry(4.36, 4.54, 32), decoGoldMat);
  mosaicOuterBrass.rotation.x = -Math.PI / 2;
  mosaicOuterBrass.position.y = 0.236;
  zigguratGroup.add(mosaicOnyxRing, mosaicInnerBrass, mosaicOuterBrass);

  // 16 alternating ivory & gilded brass Art Deco sunburst floor rays inlaid around the hearth
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const isGold = i % 2 === 0;
    const wedge = new THREE.Mesh(
      new THREE.BoxGeometry(isGold ? 0.22 : 0.36, 0.018, 1.48),
      isGold ? decoGoldMat : decoIvoryMat,
    );
    wedge.position.set(Math.sin(a) * 3.6, 0.238, Math.cos(a) * 3.6);
    wedge.rotation.y = a;
    zigguratGroup.add(wedge);
  }

  // Twin stepped Art Deco brass & onyx ziggurat torchiere urns flanking the north side of the hearth!
  const urnOrbs: THREE.Mesh[] = [];
  [-3.85, 3.85].forEach((ux) => {
    const urn = new THREE.Group();
    urn.position.set(ux, 0, -3.55);

    const base1 = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.28, 1.06), decoOnyxMat);
    base1.position.y = 0.14;
    base1.castShadow = true;
    const base2 = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.3, 0.78), decoGoldMat);
    base2.position.y = 0.43;
    const base3 = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.56, 0.58), decoOnyxMat);
    base3.position.y = 0.86;

    // Fluted Art Deco flared golden bowl + twin stepped side wings
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.26, 0.42, 8), decoGoldMat);
    bowl.position.y = 1.34;
    const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 8, 16), decoGoldMat);
    bowlRim.rotation.x = Math.PI / 2;
    bowlRim.position.y = 1.54;

    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.54, 0.18), decoGoldMat);
      wing.position.set(side * 0.42, 0.92, 0);
      urn.add(wing);
    });

    // Warm frosted Art Deco glowing crystal orb nestled inside the brass urn
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), decoAmberGlassMat);
    orb.position.y = 1.78;
    urnOrbs.push(orb);

    urn.add(base1, base2, base3, bowl, bowlRim, orb);
    zigguratGroup.add(urn);
  });

  // Subtle decorative brass floor medallions beneath the Arch columns if installed
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 0.65), mats.brassMetal);
  plaque.position.set(0, 0.04, -5.65);
  zigguratGroup.add(plaque);

  zigguratGroup.visible = false;
  root.add(zigguratGroup);

  // =========================================================================
  // 4. SUNSPIRE OASIS LANTERN PAVILION (Merchant Scorch Desert Quest Reward)
  // Twin desert-brass lantern arches with floating turquoise oasis gems at E/W plaza flanks
  // =========================================================================
  const oasisLanternGroup = new THREE.Group();
  oasisLanternGroup.name = 'Sanctuary_SunspireOasisLantern';
  const oasisTurquoiseMat = new THREE.MeshStandardMaterial({
    color: '#2dd4bf',
    emissive: '#0d9488',
    emissiveIntensity: 0.92,
    roughness: 0.18,
  });
  const oasisSandstoneMat = new THREE.MeshStandardMaterial({
    color: '#e5b36e',
    roughness: 0.72,
    metalness: 0.08,
  });
  const oasisFloatingLanterns: THREE.Group[] = [];

  for (const side of [-1, 1]) {
    const lanternPost = new THREE.Group();
    lanternPost.position.set(side * 7.6, 0, 1.8);
    lanternPost.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.72, 0.42, 8), oasisSandstoneMat);
    base.position.y = 0.21;
    base.castShadow = true;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.8, 10), decoGoldMat);
    pole.position.y = 2.15;
    pole.castShadow = true;
    const arm = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.065, 8, 16, Math.PI), decoGoldMat);
    arm.position.set(0, 3.92, 0.65);
    arm.rotation.y = Math.PI / 2;
    const gemCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), oasisTurquoiseMat);
    gemCrest.position.set(0, 4.74, 0.65);

    const hang = new THREE.Group();
    hang.position.set(0, 3.55, 1.32);
    const lTop = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.22, 8), decoGoldMat);
    lTop.position.y = 0.24;
    const lCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 1), decoAmberGlassMat);
    lCore.scale.set(0.9, 1.32, 0.9);
    const lTrim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.032, 6, 14), oasisTurquoiseMat);
    lTrim.rotation.x = Math.PI / 2;
    const lHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mats.glowHaloMap,
        color: 0xffd166,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    lHalo.scale.setScalar(2.15);
    hang.add(lTop, lCore, lTrim, lHalo);
    oasisFloatingLanterns.push(hang);

    lanternPost.add(base, pole, arm, gemCrest, hang);
    oasisLanternGroup.add(lanternPost);
  }
  oasisLanternGroup.visible = false;
  root.add(oasisLanternGroup);

  // =========================================================================
  // 5. SUNSPIRE OASIS CAMP THEME (Purchasable Sanctuary Skin from Merchant Scorch)
  // Golden sandstone plinth ring, turquoise mosaic trim, and crimson-gold silk bunting
  // =========================================================================
  const oasisThemeGroup = new THREE.Group();
  oasisThemeGroup.name = 'Sanctuary_SunspireOasisTheme';
  const silkCrimsonMat = new THREE.MeshStandardMaterial({
    color: '#c83e37',
    roughness: 0.68,
    side: THREE.DoubleSide,
  });

  // Glowing turquoise & gold desert mosaic border inlaid flush atop the Sanctuary plaza
  const mosaicRing = new THREE.Mesh(
    new THREE.RingGeometry(8.25, 8.85, 48),
    new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  mosaicRing.rotation.x = -Math.PI / 2;
  mosaicRing.position.y = 0.03;
  oasisThemeGroup.add(mosaicRing);

  // 8 golden sandstone desert bollards framing the Safe Haven perimeter
  for (let b = 0; b < 8; b++) {
    const ba = (b / 8) * Math.PI * 2;
    const bx = Math.cos(ba) * 9.35;
    const bz = Math.sin(ba) * 9.35;
    // Leave southern front entrance clear
    if (bz > 7.8 && Math.abs(bx) < 3.2) continue;
    const bollard = new THREE.Group();
    bollard.position.set(bx, 0, bz);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.95, 8), oasisSandstoneMat);
    body.position.y = 0.48;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 6, 12), oasisTurquoiseMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.92;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), decoAmberGlassMat);
    orb.position.y = 1.18;
    bollard.add(body, collar, orb);
    oasisThemeGroup.add(bollard);
  }

  // Festive crimson & gold desert silk pennant drapes along the Grand Lantern Arch crossbeam
  for (let s = -4; s <= 4; s++) {
    const pennant = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.85, 3),
      s % 2 === 0 ? silkCrimsonMat : decoGoldMat,
    );
    pennant.rotation.x = Math.PI;
    pennant.position.set(s * 0.96, 6.25, -6.88);
    oasisThemeGroup.add(pennant);
  }
  oasisThemeGroup.visible = false;
  root.add(oasisThemeGroup);

  // =========================================================================
  // 6. WINTER ICE-LANTERN FOUNTAIN (Chef Pippin Frostglen Quest Reward)
  // Sparkling glacial-marble & aurora-crystal lantern fountain on NE plaza flank
  // =========================================================================
  const iceFountainGroup = new THREE.Group();
  iceFountainGroup.name = 'Sanctuary_FrostglenIceFountain';
  const frostMarbleMat = new THREE.MeshStandardMaterial({
    color: '#e6f6ff',
    roughness: 0.34,
    metalness: 0.12,
  });
  const frostCrystalMat = new THREE.MeshStandardMaterial({
    color: '#7fe5f8',
    emissive: '#06b6d4',
    emissiveIntensity: 0.88,
    roughness: 0.16,
    metalness: 0.18,
  });
  const frostWaterMat = new THREE.MeshStandardMaterial({
    color: '#67e8f9',
    emissive: '#0891b2',
    emissiveIntensity: 0.45,
    roughness: 0.12,
    transparent: true,
    opacity: 0.86,
  });

  const fountainPivot = new THREE.Group();
  fountainPivot.position.set(4.85, 0, -4.55);
  const fPlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.68, 0.34, 16), frostMarbleMat);
  fPlinth.position.y = 0.17;
  fPlinth.receiveShadow = true;
  const fBasinRim = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.18, 10, 22), frostMarbleMat);
  fBasinRim.rotation.x = Math.PI / 2;
  fBasinRim.position.y = 0.62;
  fBasinRim.castShadow = true;
  const fBasinWall = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.12, 0.48, 16), frostMarbleMat);
  fBasinWall.position.y = 0.46;
  const fPool = new THREE.Mesh(new THREE.CircleGeometry(1.18, 20), frostWaterMat);
  fPool.rotation.x = -Math.PI / 2;
  fPool.position.y = 0.68;
  const fPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 1.38, 10), frostMarbleMat);
  fPedestal.position.y = 1.18;
  fPedestal.castShadow = true;
  const fUpperBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.32, 0.28, 12), frostMarbleMat);
  fUpperBowl.position.y = 1.9;
  const fUpperPool = new THREE.Mesh(new THREE.CircleGeometry(0.68, 16), frostWaterMat);
  fUpperPool.rotation.x = -Math.PI / 2;
  fUpperPool.position.y = 2.05;

  // Spinning crystalline ice lantern spire hovering gently above the upper basin!
  const iceFountainSpire = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), frostCrystalMat);
  iceFountainSpire.scale.set(0.84, 1.48, 0.84);
  iceFountainSpire.position.y = 2.86;
  const iceFountainRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.036, 8, 20), frostCrystalMat);
  iceFountainRing.rotation.x = Math.PI / 2;
  iceFountainRing.position.y = 2.86;
  const iceFountainHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: mats.glowHaloMap,
      color: 0x7fe5f8,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  iceFountainHalo.position.set(0, 2.86, 0);
  iceFountainHalo.scale.setScalar(2.45);

  fountainPivot.add(
    fPlinth,
    fBasinWall,
    fBasinRim,
    fPool,
    fPedestal,
    fUpperBowl,
    fUpperPool,
    iceFountainSpire,
    iceFountainRing,
    iceFountainHalo,
  );
  iceFountainGroup.add(fountainPivot);
  iceFountainGroup.visible = false;
  root.add(iceFountainGroup);

  // =========================================================================
  // 7. FROSTGLEN ICE-LANTERN CAMP THEME (Purchasable Sanctuary Skin from Chef Pippin)
  // Luminous glacier-cyan mosaic ring, crystalline frost bollards & icicle arch trim
  // =========================================================================
  const frostThemeGroup = new THREE.Group();
  frostThemeGroup.name = 'Sanctuary_FrostglenIceTheme';
  const frostMosaicRing = new THREE.Mesh(
    new THREE.RingGeometry(8.25, 8.85, 48),
    new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  frostMosaicRing.rotation.x = -Math.PI / 2;
  frostMosaicRing.position.y = 0.032;
  frostThemeGroup.add(frostMosaicRing);

  for (let b = 0; b < 8; b++) {
    const ba = (b / 8) * Math.PI * 2;
    const bx = Math.cos(ba) * 9.35;
    const bz = Math.sin(ba) * 9.35;
    if (bz > 7.8 && Math.abs(bx) < 3.2) continue;
    const bollard = new THREE.Group();
    bollard.position.set(bx, 0, bz);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.96, 6), frostMarbleMat);
    body.position.y = 0.48;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.04, 6, 12), frostCrystalMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.94;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), frostCrystalMat);
    crystal.scale.set(0.85, 1.35, 0.85);
    crystal.position.y = 1.24;
    bollard.add(body, collar, crystal);
    frostThemeGroup.add(bollard);
  }

  for (let s = -4; s <= 4; s++) {
    const icicle = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, s % 2 === 0 ? 0.92 : 0.64, 5),
      s % 2 === 0 ? frostCrystalMat : frostMarbleMat,
    );
    icicle.rotation.x = Math.PI;
    icicle.position.set(s * 0.96, 6.26, -6.88);
    frostThemeGroup.add(icicle);
  }
  frostThemeGroup.visible = false;
  root.add(frostThemeGroup);

  // =========================================================================
  // 8. ART DECO OBSERVATORY CAMP THEME (Deluxe Sanctuary Boutique Theme)
  // Midnight-indigo astrolabe ring, brass star bollards & rotating armillary
  // =========================================================================
  const obsIndigoMat = new THREE.MeshStandardMaterial({
    color: '#1e1b4b',
    roughness: 0.34,
    metalness: 0.42,
    emissive: '#312e81',
    emissiveIntensity: 0.24,
  });
  const obsStarGlassMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#facc15',
    emissiveIntensity: 1.15,
    roughness: 0.16,
    metalness: 0.12,
  });

  const observatoryThemeGroup = new THREE.Group();
  observatoryThemeGroup.name = 'Sanctuary_ArtDecoObservatoryTheme';

  const obsOuterRing = new THREE.Mesh(
    new THREE.RingGeometry(8.18, 8.92, 48),
    new THREE.MeshBasicMaterial({
      color: 0x312e81,
      transparent: true,
      opacity: 0.66,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  obsOuterRing.rotation.x = -Math.PI / 2;
  obsOuterRing.position.y = 0.032;
  observatoryThemeGroup.add(obsOuterRing);

  const obsBrassRing = new THREE.Mesh(
    new THREE.RingGeometry(8.5, 8.62, 48),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  obsBrassRing.rotation.x = -Math.PI / 2;
  obsBrassRing.position.y = 0.036;
  observatoryThemeGroup.add(obsBrassRing);

  const obsBollardBodyGeo = new THREE.CylinderGeometry(0.22, 0.32, 1.08, 8);
  const obsBollardCapGeo = new THREE.CylinderGeometry(0.3, 0.24, 0.14, 8);
  const obsBollardHaloGeo = new THREE.TorusGeometry(0.28, 0.032, 6, 16);
  const obsStarGeo = new THREE.OctahedronGeometry(0.18, 0);

  for (let b = 0; b < 8; b++) {
    const ba = (b / 8) * Math.PI * 2;
    const bx = Math.cos(ba) * 9.35;
    const bz = Math.sin(ba) * 9.35;
    if (bz > 7.8 && Math.abs(bx) < 3.2) continue;
    const bollard = new THREE.Group();
    bollard.name = `Observatory_StarBollard_${b}`;
    bollard.position.set(bx, 0, bz);

    const body = new THREE.Mesh(obsBollardBodyGeo, obsIndigoMat);
    body.position.y = 0.54;
    const cap = new THREE.Mesh(obsBollardCapGeo, decoGoldMat);
    cap.position.y = 1.12;
    const halo = new THREE.Mesh(obsBollardHaloGeo, decoGoldMat);
    halo.position.y = 1.48;
    halo.rotation.y = ba;
    const star = new THREE.Mesh(obsStarGeo, obsStarGlassMat);
    star.position.y = 1.48;
    star.scale.set(0.85, 1.25, 0.85);
    bollard.add(body, cap, halo, star);
    observatoryThemeGroup.add(bollard);
  }

  // Twin-ring rotating golden armillary astrolabe above the North Grand Arch
  const obsArmillaryPivot = new THREE.Group();
  obsArmillaryPivot.name = 'Observatory_ArmillaryAstrolabe';
  obsArmillaryPivot.position.set(0, 7.6, -6.9);

  const obsArmillaryOuter = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.055, 8, 32),
    decoGoldMat,
  );
  const obsArmillaryInner = new THREE.Mesh(
    new THREE.TorusGeometry(0.86, 0.044, 8, 28),
    decoGoldMat,
  );
  obsArmillaryInner.rotation.x = Math.PI / 3;
  const obsArmillaryEquinox = new THREE.Mesh(
    new THREE.TorusGeometry(1.02, 0.028, 6, 28),
    obsStarGlassMat,
  );
  obsArmillaryEquinox.rotation.x = Math.PI / 2;
  const obsArmillaryCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), obsStarGlassMat);
  obsArmillaryPivot.add(
    obsArmillaryOuter,
    obsArmillaryInner,
    obsArmillaryEquinox,
    obsArmillaryCore,
  );
  observatoryThemeGroup.add(obsArmillaryPivot);

  observatoryThemeGroup.visible = false;
  root.add(observatoryThemeGroup);

  // =========================================================================
  // 9. PRISM GEODE SANCTUARY THEME (Deluxe Sanctuary Boutique Theme)
  // Luminous amethyst-cyan ring, slate crystal pillars & bobbing prism shards
  // =========================================================================
  const geodeSlateMat = new THREE.MeshStandardMaterial({
    color: '#252136',
    roughness: 0.62,
    metalness: 0.18,
  });
  const geodeAmethystMat = new THREE.MeshStandardMaterial({
    color: '#c084fc',
    emissive: '#9333ea',
    emissiveIntensity: 0.92,
    roughness: 0.18,
    metalness: 0.14,
  });
  const geodeCyanMat = new THREE.MeshStandardMaterial({
    color: '#67e8f9',
    emissive: '#06b6d4',
    emissiveIntensity: 0.95,
    roughness: 0.16,
    metalness: 0.14,
  });

  const prismGeodeThemeGroup = new THREE.Group();
  prismGeodeThemeGroup.name = 'Sanctuary_PrismGeodeTheme';

  const geodeOuterRing = new THREE.Mesh(
    new THREE.RingGeometry(8.2, 8.9, 48),
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  geodeOuterRing.rotation.x = -Math.PI / 2;
  geodeOuterRing.position.y = 0.032;
  prismGeodeThemeGroup.add(geodeOuterRing);

  const geodeInnerRing = new THREE.Mesh(
    new THREE.RingGeometry(8.02, 8.18, 48),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  geodeInnerRing.rotation.x = -Math.PI / 2;
  geodeInnerRing.position.y = 0.035;
  prismGeodeThemeGroup.add(geodeInnerRing);

  const geodeBaseGeo = new THREE.CylinderGeometry(0.28, 0.42, 0.88, 6);
  const geodeSpireGeo = new THREE.ConeGeometry(0.18, 0.92, 6);

  for (let b = 0; b < 8; b++) {
    const ba = (b / 8) * Math.PI * 2;
    const bx = Math.cos(ba) * 9.35;
    const bz = Math.sin(ba) * 9.35;
    if (bz > 7.8 && Math.abs(bx) < 3.2) continue;
    const pillar = new THREE.Group();
    pillar.name = `PrismGeode_Pillar_${b}`;
    pillar.position.set(bx, 0, bz);

    const base = new THREE.Mesh(geodeBaseGeo, geodeSlateMat);
    base.position.y = 0.44;
    const mainSpire = new THREE.Mesh(geodeSpireGeo, b % 2 === 0 ? geodeAmethystMat : geodeCyanMat);
    mainSpire.position.y = 1.24;
    const sideSpire = new THREE.Mesh(geodeSpireGeo, b % 2 === 0 ? geodeCyanMat : geodeAmethystMat);
    sideSpire.scale.set(0.68, 0.66, 0.68);
    sideSpire.position.set(0.22, 0.96, 0.08);
    sideSpire.rotation.z = -0.34;
    const sideSpire2 = new THREE.Mesh(geodeSpireGeo, geodeAmethystMat);
    sideSpire2.scale.set(0.56, 0.56, 0.56);
    sideSpire2.position.set(-0.2, 0.92, -0.06);
    sideSpire2.rotation.z = 0.36;
    pillar.add(base, mainSpire, sideSpire, sideSpire2);
    prismGeodeThemeGroup.add(pillar);
  }

  // North Arch radiating crystal crest
  for (let c = -2; c <= 2; c++) {
    const crestShard = new THREE.Mesh(
      geodeSpireGeo,
      Math.abs(c) === 1 ? geodeCyanMat : geodeAmethystMat,
    );
    const scaleY = 1.35 - Math.abs(c) * 0.24;
    crestShard.scale.set(0.95, scaleY, 0.95);
    crestShard.position.set(c * 0.62, 6.72 - Math.abs(c) * 0.14, -6.92);
    crestShard.rotation.z = -c * 0.22;
    prismGeodeThemeGroup.add(crestShard);
  }

  // 4 gently bobbing prism shards hovering around the upper Sanctuary perimeter
  const geodeFloatingShards: THREE.Mesh[] = [];
  const geodeFloatGeo = new THREE.OctahedronGeometry(0.32, 0);
  const shardAngles = [Math.PI * 0.2, Math.PI * 0.8, Math.PI * 1.25, Math.PI * 1.75];
  for (let i = 0; i < shardAngles.length; i++) {
    const a = shardAngles[i];
    const shard = new THREE.Mesh(geodeFloatGeo, i % 2 === 0 ? geodeCyanMat : geodeAmethystMat);
    shard.name = `PrismGeode_FloatingShard_${i}`;
    shard.scale.set(0.72, 1.55, 0.72);
    shard.position.set(Math.cos(a) * 7.45, 3.6, Math.sin(a) * 7.45);
    prismGeodeThemeGroup.add(shard);
    geodeFloatingShards.push(shard);
  }

  prismGeodeThemeGroup.visible = false;
  root.add(prismGeodeThemeGroup);

  const groups: Record<ArtDecoRewardId, THREE.Group> = {
    deco_sunburst_arch: sunburstGroup,
    deco_obelisk_lanterns: obeliskGroup,
    deco_ziggurat_brazier: zigguratGroup,
  };

  // Track smooth rise-in animation progress (0 -> 1) whenever a reward becomes newly installed
  const progress: Record<ArtDecoRewardId, number> = {
    deco_sunburst_arch: 0,
    deco_obelisk_lanterns: 0,
    deco_ziggurat_brazier: 0,
  };
  let oasisLanternProgress = 0;
  let iceFountainProgress = 0;
  const installedSet = new Set<ArtDecoRewardId>();

  const setInstalled = (installedIds: readonly ArtDecoRewardId[]) => {
    installedSet.clear();
    for (const id of installedIds) {
      installedSet.add(id);
    }
    (Object.keys(groups) as ArtDecoRewardId[]).forEach((id) => {
      const active = installedSet.has(id);
      if (active) {
        if (!groups[id].visible) {
          groups[id].visible = true;
          progress[id] = 0.01;
          groups[id].position.y = -1.6;
        }
      } else {
        groups[id].visible = false;
        progress[id] = 0;
        groups[id].position.y = 0;
      }
    });
  };

  const setOasisLanternInstalled = (installed: boolean) => {
    if (installed) {
      if (!oasisLanternGroup.visible) {
        oasisLanternGroup.visible = true;
        oasisLanternProgress = 0.01;
        oasisLanternGroup.position.y = -1.6;
      }
    } else {
      oasisLanternGroup.visible = false;
      oasisLanternProgress = 0;
      oasisLanternGroup.position.y = 0;
    }
  };

  const setIceFountainInstalled = (installed: boolean) => {
    if (installed) {
      if (!iceFountainGroup.visible) {
        iceFountainGroup.visible = true;
        iceFountainProgress = 0.01;
        iceFountainGroup.position.y = -1.6;
      }
    } else {
      iceFountainGroup.visible = false;
      iceFountainProgress = 0;
      iceFountainGroup.position.y = 0;
    }
  };

  const setSanctuaryTheme = (themeId: string | null) => {
    oasisThemeGroup.visible = themeId === 'sunspire_oasis';
    frostThemeGroup.visible = themeId === 'frostglen_ice';
    observatoryThemeGroup.visible = themeId === 'art_deco_observatory';
    prismGeodeThemeGroup.visible = themeId === 'prism_geode';
  };

  const animate = (dt: number, timeSec: number) => {
    for (let i = 0; i < ART_DECO_REWARD_IDS.length; i++) {
      const id = ART_DECO_REWARD_IDS[i];
      const grp = groups[id];
      if (!grp.visible) continue;
      if (progress[id] < 1) {
        progress[id] = Math.min(1, progress[id] + dt * 1.35);
        const eased = 1 - Math.pow(1 - progress[id], 3);
        grp.position.y = (1 - eased) * -1.6;
      } else {
        grp.position.y = 0;
      }
    }

    if (oasisLanternGroup.visible) {
      if (oasisLanternProgress < 1) {
        oasisLanternProgress = Math.min(1, oasisLanternProgress + dt * 1.35);
        const eased = 1 - Math.pow(1 - oasisLanternProgress, 3);
        oasisLanternGroup.position.y = (1 - eased) * -1.6;
      } else {
        oasisLanternGroup.position.y = 0;
      }
      for (let i = 0; i < oasisFloatingLanterns.length; i++) {
        const lan = oasisFloatingLanterns[i];
        lan.rotation.z = Math.sin(timeSec * 1.9 + i * Math.PI) * 0.08;
        lan.rotation.y = timeSec * 0.65 * (i === 0 ? 1 : -1);
      }
    }

    if (iceFountainGroup.visible) {
      if (iceFountainProgress < 1) {
        iceFountainProgress = Math.min(1, iceFountainProgress + dt * 1.35);
        const eased = 1 - Math.pow(1 - iceFountainProgress, 3);
        iceFountainGroup.position.y = (1 - eased) * -1.6;
      } else {
        iceFountainGroup.position.y = 0;
      }
      iceFountainSpire.rotation.y = timeSec * 1.25;
      iceFountainSpire.position.y = 2.86 + Math.sin(timeSec * 2.2) * 0.08;
      iceFountainRing.rotation.z = Math.sin(timeSec * 1.6) * 0.25;
      iceFountainRing.position.y = iceFountainSpire.position.y;
    }

    if (obeliskGroup.visible) {
      for (let i = 0; i < floatingSpireGems.length; i++) {
        const g = floatingSpireGems[i];
        g.rotation.y = timeSec * 1.3 + i * 0.9;
        g.position.y = 5.36 + Math.sin(timeSec * 2.4 + i) * 0.06;
      }
    }

    if (zigguratGroup.visible) {
      for (let i = 0; i < urnOrbs.length; i++) {
        const orb = urnOrbs[i];
        orb.rotation.y = timeSec * 0.85 * (i === 0 ? 1 : -1);
        orb.position.y = 1.78 + Math.sin(timeSec * 2.1 + i * 1.5) * 0.05;
      }
    }

    if (observatoryThemeGroup.visible) {
      obsArmillaryOuter.rotation.y = timeSec * 0.42;
      obsArmillaryOuter.rotation.z = Math.sin(timeSec * 0.55) * 0.16;
      obsArmillaryInner.rotation.y = -timeSec * 0.78;
      obsArmillaryInner.rotation.x = Math.PI / 3 + Math.cos(timeSec * 0.45) * 0.18;
      obsArmillaryEquinox.rotation.z = timeSec * 0.28;
      obsArmillaryCore.rotation.y = timeSec * 1.4;
      obsArmillaryCore.position.y = Math.sin(timeSec * 2.0) * 0.06;
    }

    if (prismGeodeThemeGroup.visible) {
      for (let i = 0; i < geodeFloatingShards.length; i++) {
        const shard = geodeFloatingShards[i];
        shard.rotation.y = timeSec * 0.9 * (i % 2 === 0 ? 1 : -1) + i;
        shard.position.y = 3.6 + Math.sin(timeSec * 1.85 + i * 1.4) * 0.24;
      }
    }
  };

  // Merge repeated static parts inside each architectural reward & theme group while keeping
  // every individually animated sub-part (armillary rings, floating shards/gems, lanterns, spire) free.
  const animatedArtDeco = new Set<THREE.Object3D>([
    ...floatingSpireGems,
    ...urnOrbs,
    ...oasisFloatingLanterns,
    iceFountainSpire,
    iceFountainRing,
    iceFountainHalo,
    obsArmillaryPivot,
    ...geodeFloatingShards,
  ]);
  const allThemeGroups = [
    sunburstGroup,
    obeliskGroup,
    zigguratGroup,
    oasisLanternGroup,
    iceFountainGroup,
    oasisThemeGroup,
    frostThemeGroup,
    observatoryThemeGroup,
    prismGeodeThemeGroup,
  ];
  for (let i = 0; i < allThemeGroups.length; i++) {
    batchStaticMeshesByMaterial(allThemeGroups[i], {
      excludeRoots: animatedArtDeco,
      includeHiddenRoot: true,
      namePrefix: allThemeGroups[i].name || `SanctuaryDeco_${i}`,
    });
  }

  const dynamicGroups: THREE.Object3D[] = [
    sunburstGroup,
    obeliskGroup,
    zigguratGroup,
    oasisLanternGroup,
    iceFountainGroup,
    obsArmillaryPivot,
    ...geodeFloatingShards,
  ];

  return {
    root,
    groups,
    dynamicGroups,
    setInstalled,
    setOasisLanternInstalled,
    setIceFountainInstalled,
    setSanctuaryTheme,
    animate,
  };
}
