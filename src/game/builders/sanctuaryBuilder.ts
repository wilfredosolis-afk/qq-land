import * as THREE from 'three';
import type { WorldMaterials } from '../../engine/textures';

export interface SanctuaryLandmarkRig {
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
}

/**
 * Builds the Central Sanctuary Campfire Safe Haven & Grand Lantern Arch landmark.
 * Organized inside a clean named `THREE.Group` hierarchy using shared materials
 * so it stays iPad-efficient and ready for batch `.glb` export via `GLTFExporter`.
 */
export function buildSanctuaryLandmark(mats: WorldMaterials): SanctuaryLandmarkRig {
  const group = new THREE.Group();
  group.name = 'Sanctuary_Landmark';

  // Wide terraced cobblestone sanctuary plaza embedded flush with the meadow ground (top at y = +0.015!)
  const plazaBase = new THREE.Mesh(
    new THREE.CylinderGeometry(9.85, 10.55, 0.28, 32),
    mats.stoneMasonry,
  );
  plazaBase.name = 'Sanctuary_PlazaBase';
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
  safeRing.name = 'Sanctuary_SafeRing';
  safeRing.rotation.x = -Math.PI / 2;
  safeRing.position.y = 0.024;
  group.add(safeRing);

  // Campfire stone hearth ring (12 individual sculpted warm mossy slate hearth boulders)
  const hearthGroup = new THREE.Group();
  hearthGroup.name = 'Sanctuary_CampfireHearth';
  const hearthStoneGeo = new THREE.DodecahedronGeometry(0.42, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const stone = new THREE.Mesh(hearthStoneGeo, mats.mossyBoulder);
    stone.scale.set(1.12, 0.72, 0.96);
    stone.position.set(Math.cos(a) * 1.68, 0.24, Math.sin(a) * 1.68);
    stone.rotation.set(i * 0.4, a, i * 0.2);
    stone.castShadow = true;
    stone.receiveShadow = true;
    hearthGroup.add(stone);
  }
  group.add(hearthGroup);

  // Glowing coal & ember bed inside the hearth
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xff5a1f,
    emissive: 0xff3b0a,
    emissiveIntensity: 1.45,
    roughness: 0.65,
  });
  const emberBed = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.55, 0.2, 16), emberMat);
  emberBed.name = 'Sanctuary_EmberBed';
  emberBed.position.y = 0.12;
  group.add(emberBed);

  // Expandable Sanctuary Stone Boundary Pillars (revealed as player upgrades capacity with Stone!)
  const upgradePillarsGroup = new THREE.Group();
  upgradePillarsGroup.name = 'Sanctuary_UpgradePillars';
  const upgradePillars: THREE.Object3D[] = [];
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2 + Math.PI / 8;
    const pillarGrp = new THREE.Group();
    pillarGrp.name = `Sanctuary_UpgradePillar_${p}`;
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
    upgradePillarsGroup.add(pillarGrp);
    upgradePillars.push(pillarGrp);
  }
  group.add(upgradePillarsGroup);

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
    hearthGroup.add(log);
  }

  // Sculpted multi-layered animated Campfire Flames using curved LatheGeometry teardrop tongues
  const flameGroup = new THREE.Group();
  flameGroup.name = 'Sanctuary_CampfireFlames';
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
  const tripodGroup = new THREE.Group();
  tripodGroup.name = 'Sanctuary_CampfireTripod';
  const ironMat = mats.darkIron;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, 4.35, 10), ironMat);
    pole.position.set(Math.cos(a) * 1.15, 2.08, Math.sin(a) * 1.15);
    pole.rotation.z = Math.cos(a) * 0.43;
    pole.rotation.x = -Math.sin(a) * 0.43;
    pole.castShadow = true;
    tripodGroup.add(pole);
  }

  // Ornate wrought-iron hearth chimney hood & brass crown atop the campfire tripod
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
  for (let s = 0; s < 4; s++) {
    const sa = (s / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 6), ironMat);
    strut.position.set(Math.cos(sa) * 0.32, 5.04, Math.sin(sa) * 0.32);
    tripodGroup.add(strut);
  }
  tripodGroup.add(tripodRing, sparkHood, hoodRim, flueCollar, flueCap, finialOrb);

  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.15, 6), ironMat);
  chain.position.y = 3.12;
  const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), mats.brassMetal);
  kettle.scale.set(1.16, 0.84, 1.16);
  kettle.position.y = 2.46;
  const kettleLid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.09, 12), mats.brassMetal);
  kettleLid.position.y = 2.78;
  const kettleHandle = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 6, 14, Math.PI), ironMat);
  kettleHandle.position.y = 2.72;
  tripodGroup.add(chain, kettle, kettleLid, kettleHandle);
  group.add(tripodGroup);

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
  woodpile.name = 'Sanctuary_Woodpile';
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
  const archGroup = new THREE.Group();
  archGroup.name = 'Sanctuary_GrandLanternArch';
  const archZ = -7.2;
  const leftCol = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.64, 8.2, 12), mats.stoneMasonry);
  leftCol.position.set(-4.5, 4.1, archZ);
  leftCol.castShadow = true;
  const rightCol = leftCol.clone();
  rightCol.position.x = 4.5;

  [-4.5, 4.5].forEach((cx) => {
    const colBase = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.92, 0.72, 10), mats.stoneTrim);
    colBase.position.set(cx, 0.36, archZ);
    const colCap = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.54, 0.45, 10), mats.stoneTrim);
    colCap.position.set(cx, 7.62, archZ);
    archGroup.add(colBase, colCap);
  });

  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.72, 1.18), mats.woodBark);
  crossBeam.position.set(0, 8.05, archZ);
  crossBeam.castShadow = true;

  const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.44, 0.68), mats.woodTrim);
  upperBeam.position.set(0, 6.8, archZ);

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

  [-6.7, 6.7].forEach((fx) => {
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.78, 8), mats.brassMetal);
    finial.position.set(fx, 10.0, archZ);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mats.glowPaper);
    knob.position.set(fx, 10.45, archZ);
    archGroup.add(finial, knob);
  });

  const crestRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.08, 10, 22), mats.brassMetal);
  crestRing.position.set(0, 10.32, archZ);
  const crestSun = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 1), mats.glowPaper);
  crestSun.position.set(0, 10.32, archZ);
  archGroup.add(roofSlopeFront, roofSlopeBack, ridgeBeam, crestRing, crestSun);

  for (let v = -4; v <= 4; v++) {
    const vx = v * 1.15;
    const vine = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mats.foliageCanopy);
    vine.scale.set(1.25, 0.62, 0.85);
    vine.position.set(vx, 8.32 + Math.cos(v * 0.9) * 0.14, archZ + 0.66);
    archGroup.add(vine);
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

    const topCap = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 0.45, rad * 0.68, 0.12, 10),
      mats.brassMetal,
    );
    topCap.position.set(lx, lanternY + rad * 1.18, archZ);
    const botCap = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 0.62, rad * 0.32, 0.14, 10),
      mats.brassMetal,
    );
    botCap.position.set(lx, lanternY - rad * 1.18, archZ);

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

    archGroup.add(cord, lantern, topCap, botCap, lanternGlow);
  });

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
  archGroup.add(crestGlow, leftCol, rightCol, crossBeam, upperBeam);
  group.add(archGroup);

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
