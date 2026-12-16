import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAVERN_CHAMBER_ARCHWAYS,
  CAVERN_DRIP_EMITTERS,
  CAVERN_LANTERN_POSTS,
  CAVERN_PLAYABLE_RADIUS,
  CAVERN_POOL_CENTER,
  CAVERN_POOL_RADIUS,
  CAVERN_RETURN_PORTAL_COORDS,
  CAVERN_SKYLIGHT_COORDS,
  CAVERN_SPAWN_POINT,
  CAVERN_STATIC_COLLIDERS,
  CAVERN_VAULT_STAIRS,
  CAVERN_WATER_Y,
  WATERFALL_PORTAL_LOCAL_Z,
  cavernFloorHeightAt,
  computeCavernBouncyMushrooms,
  getCavernCeilingHeightAt,
  getCavernChamberAt,
  getCavernSecretQQSpecs,
  getCavernWaterAt,
  getWaterfallPortalWorldCoords,
  isInsideCavernBounds,
} from './cavernLayout';
import { generateWorldLayout } from './qqGenerator';
import {
  collectQQInState,
  createInitialRulesState,
  depositStolenQQInJail,
  gatherAllQQsForParty,
  getSanctuarySlotSummary,
  pickupDroppedQQ,
  rescueAllJailedQQs,
  secureCarriedQQsAtCampfire,
  stealQQsFromTarget,
  upgradeSanctuaryWithStone,
} from './rules';
import { getQQMaterialRealismProfile } from './qqRealism';
import { getQQDanceMove } from './partyDance';
import { evaluateCreatureIdleMotion, selectQQParticleProfile } from './qqPersonality';
import {
  getLocalizedDanceLabel,
  getLocalizedSpeciesLabel,
  getLocalizedTrophyBadge,
  getLocalizedZoneLabel,
  getUi,
  type Language,
} from './i18n';
import {
  CAVERN_SPECIES_ARCHETYPES,
  createEmptyTrophyAlmanac,
  evaluateEarnedBadges,
  recordQQDiscoveryInAlmanac,
} from './trophyAlmanac';
import {
  RAINBOW_WATERFALL_CLIFF_COORDS,
  RAINBOW_WATERFALL_COVE_COORDS,
  WATER_LEVEL,
  WORLD_RADIUS,
  groundHeightAt,
} from './terrain';

test('Rainbow Waterfall secret portal sits directly behind the waterfall curtain with a clear return exit', () => {
  const wf = getWaterfallPortalWorldCoords();
  assert.equal(wf.y, WATER_LEVEL);
  const distFromCove = Math.hypot(
    wf.x - RAINBOW_WATERFALL_COVE_COORDS.x,
    wf.z - RAINBOW_WATERFALL_COVE_COORDS.z,
  );
  assert.ok(Math.abs(distFromCove - Math.abs(WATERFALL_PORTAL_LOCAL_Z)) < 0.05);
  // Exit landing lies out in front of the curtain, well outside the trigger zone so players never bounce back in!
  const portalToExit = Math.hypot(wf.exitX - wf.x, wf.exitZ - wf.z);
  assert.ok(portalToExit >= 5.5, `Expected exit >= 5.5m from portal, got ${portalToExit.toFixed(2)}`);

  // Recessed waterfall grotto alcove stays strictly below WATER_LEVEL across the portal chute
  // (both exact heightfield AND bilinearly sampled on 108-seg desktop & 80-seg iPad terrain meshes!)
  const seed = 420;
  const sinY = Math.sin(wf.yaw);
  const cosY = Math.cos(wf.yaw);
  for (const lx of [-3.5, 0, 3.5]) {
    for (const lz of [-10.5, -8.2, -5.8]) {
      const wx = RAINBOW_WATERFALL_COVE_COORDS.x + lx * cosY + lz * sinY;
      const wz = RAINBOW_WATERFALL_COVE_COORDS.z - lx * sinY + lz * cosY;
      const gh = groundHeightAt(wx, wz, seed);
      assert.ok(
        gh < WATER_LEVEL - 0.35,
        `Waterfall portal alcove (${lx}, ${lz}) must stay carved below WATER_LEVEL, got ${gh.toFixed(2)}`,
      );
    }
  }
  const distCliff = Math.hypot(
    RAINBOW_WATERFALL_COVE_COORDS.x - RAINBOW_WATERFALL_CLIFF_COORDS.x,
    RAINBOW_WATERFALL_COVE_COORDS.z - RAINBOW_WATERFALL_CLIFF_COORDS.z,
  );
  assert.ok(distCliff > 14);
  for (const segs of [108, 80]) {
    const step = (WORLD_RADIUS * 2) / segs;
    const gx = Math.floor((wf.x + WORLD_RADIUS) / step);
    const gz = Math.floor((wf.z + WORLD_RADIUS) / step);
    const tx = (wf.x + WORLD_RADIUS) / step - gx;
    const tz = (wf.z + WORLD_RADIUS) / step - gz;
    const hAt = (ix: number, iz: number) =>
      groundHeightAt(-WORLD_RADIUS + ix * step, -WORLD_RADIUS + iz * step, seed);
    const interp =
      hAt(gx, gz) * (1 - tx) * (1 - tz) +
      hAt(gx + 1, gz) * tx * (1 - tz) +
      hAt(gx, gz + 1) * (1 - tx) * tz +
      hAt(gx + 1, gz + 1) * tx * tz;
    assert.ok(
      interp < WATER_LEVEL - 0.15,
      `Interpolated ${segs}-seg terrain at waterfall portal must not clip above water, got ${interp.toFixed(2)}`,
    );
  }
});

test('Prism Grotto floor heightfield keeps crystal pool submerged and spawn terrace + north dais dry', () => {
  // Spawn terrace & return portal are dry and inside bounds
  assert.ok(isInsideCavernBounds(CAVERN_SPAWN_POINT.x, CAVERN_SPAWN_POINT.z));
  assert.ok(isInsideCavernBounds(CAVERN_RETURN_PORTAL_COORDS.x, CAVERN_RETURN_PORTAL_COORDS.z));
  assert.ok(cavernFloorHeightAt(CAVERN_SPAWN_POINT.x, CAVERN_SPAWN_POINT.z) > CAVERN_WATER_Y + 0.4);

  // Center of bioluminescent Crystal Pool stays strictly below water surface out past the pool rim
  for (const r of [0, 3.5, 7.0, CAVERN_POOL_RADIUS]) {
    const h = cavernFloorHeightAt(CAVERN_POOL_CENTER.x + r, CAVERN_POOL_CENTER.z);
    assert.ok(h < CAVERN_WATER_Y - 0.2, `Pool floor at r=${r} should stay sunken, got ${h}`);
  }
  assert.equal(
    getCavernWaterAt(CAVERN_POOL_CENTER.x, CAVERN_WATER_Y - 0.1, CAVERN_POOL_CENTER.z).inWater,
    true,
  );
  assert.equal(getCavernWaterAt(CAVERN_SPAWN_POINT.x, 0.5, CAVERN_SPAWN_POINT.z).inWater, false);

  // Northern Legendary Vault dais rises cleanly above main cave floor
  const daisY = cavernFloorHeightAt(0, -23.5);
  assert.ok(daisY > 1.35, `Expected raised north vault dais > 1.35m, got ${daisY}`);
});

test('Prism Grotto 3 bouncy cave-shrooms form a non-overlapping, physically reachable climb to Crystal Bat summit', () => {
  const shrooms = computeCavernBouncyMushrooms();
  assert.equal(shrooms.length, 3);
  assert.equal(shrooms[2].isRedPandaSummit, true);

  for (let i = 0; i < shrooms.length; i++) {
    const s = shrooms[i];
    assert.ok(
      Math.hypot(s.x, s.z) < CAVERN_PLAYABLE_RADIUS - 2,
      `Cavern shroom ${s.id} must sit well inside playable bounds`,
    );
    if (i > 0) {
      const prev = shrooms[i - 1];
      const horiz = Math.hypot(s.x - prev.x, s.z - prev.z);
      const capGap = horiz - (prev.capRadius + s.capRadius);
      const deltaY = s.capTopY - prev.capTopY;
      assert.ok(capGap > 0.5, `Caps ${prev.id} -> ${s.id} should not overlap (gap=${capGap})`);
      assert.ok(horiz < 8.5, `Step ${prev.id} -> ${s.id} must be reachable horizontally (${horiz})`);
      assert.ok(deltaY > 0.8 && deltaY < 3.5, `Step rise should be fun & reachable (${deltaY})`);
    }
  }
});

test('generateWorldLayout creates 17 surface QQs + 3 unique-named secret Prism Grotto QQs with zero duplicates', () => {
  const layout = generateWorldLayout('PRISM-GROTTO-25');
  assert.equal(layout.qqs.length, 17);
  assert.equal(layout.cavernQQs.length, 3);

  const specs = getCavernSecretQQSpecs();
  assert.equal(specs.length, 3);

  const allQQs = [...layout.qqs, ...layout.cavernQQs];
  const uniqueNames = new Set(allQQs.map((q) => q.name));
  const uniqueArchetypes = new Set(allQQs.map((q) => q.dna.archetype));
  assert.equal(uniqueNames.size, 20, 'All 20 QQs (17 surface + 3 secret cavern) must have unique names');
  assert.equal(uniqueArchetypes.size, 20, 'All 20 QQs must be distinct species with zero duplicates');

  for (const cqq of layout.cavernQQs) {
    assert.equal(cqq.isCavernSecret, true);
    assert.equal(cqq.zone, 'prism_grotto');
    assert.ok(cqq.rarity === 'rare' || cqq.rarity === 'legendary');
    assert.ok(isInsideCavernBounds(cqq.propPosition.x, cqq.propPosition.z));
  }
});

test('Secret cavern QQs award bonus Star Pearls, secure as VIP guests without taking Stone slots, and preserve 17-surface victory', () => {
  const layout = generateWorldLayout('GROTTO-RULES-1');
  const allQQs = [...layout.qqs, ...layout.cavernQQs];
  let rules = createInitialRulesState(layout.qqs);

  // Fill initial Sanctuary capacity (4 surface QQs)
  for (let i = 0; i < 4; i++) {
    const col = collectQQInState(rules, layout.qqs[i], allQQs);
    rules = col.state;
  }
  let sec = secureCarriedQQsAtCampfire(rules, allQQs);
  rules = sec.state;
  assert.equal(rules.securedIds.length, 4);
  assert.equal(rules.sanctuaryCapacity, 4);

  // Collect all 3 secret cavern QQs — should award +10 Rare, +10 Rare, +20 Legendary = +40 Star Pearls & NOT trigger victory!
  const pearlsBefore = rules.shopInventory.wallet.star_pearls;
  for (const cqq of layout.cavernQQs) {
    const col = collectQQInState(rules, cqq, allQQs);
    assert.equal(col.isNew, true);
    assert.equal(col.victory, false);
    rules = col.state;
  }
  assert.equal(rules.shopInventory.wallet.star_pearls - pearlsBefore, 40);

  // Even when surface Sanctuary capacity (4/4) is FULL, secret cavern QQs still secure cleanly as VIP guests!
  sec = secureCarriedQQsAtCampfire(rules, allQQs);
  rules = sec.state;
  assert.equal(sec.newlySecuredCount, 3);
  assert.equal(sec.remainingCarriedCount, 0);
  assert.equal(sec.victory, false);
  for (const cqq of layout.cavernQQs) {
    assert.ok(rules.securedIds.includes(cqq.id));
  }

  // Now test fresh run where only surface QQs are found: unfound cavern QQs must NOT be auto-added to party!
  let surfaceOnlyRules = createInitialRulesState(layout.qqs);
  for (let i = 0; i < layout.qqs.length; i++) {
    const col = collectQQInState(surfaceOnlyRules, layout.qqs[i], allQQs);
    surfaceOnlyRules = col.state;
    if (i === layout.qqs.length - 1) {
      assert.equal(col.victory, true, 'Collecting all 17 surface QQs must trigger victory without cavern QQs');
    }
  }
  const partyRules = gatherAllQQsForParty(surfaceOnlyRules, allQQs);
  assert.equal(partyRules.securedIds.length, 17);
  for (const cqq of layout.cavernQQs) {
    assert.ok(!partyRules.securedIds.includes(cqq.id), 'Unfound cavern QQs remain secret during party');
  }
});

test('Bandit sanctuary raid steals and flees cleanly even when ONLY secret Prism Grotto QQs are secured at an unlit Campfire', () => {
  const layout = generateWorldLayout('BANDIT-CAVERN-RAID');
  const allQQs = [...layout.qqs, ...layout.cavernQQs];
  let rules = createInitialRulesState(layout.qqs);

  // Collect & secure ONLY the 3 secret Prism Grotto QQs (0/17 surface, +3 secret)
  for (const cqq of layout.cavernQQs) {
    rules = collectQQInState(rules, cqq, allQQs).state;
  }
  rules = secureCarriedQQsAtCampfire(rules, allQQs).state;
  assert.equal(rules.securedIds.length, 3);

  // Extinguish Campfire -> Bandit raids Sanctuary!
  rules = { ...rules, fireFuel: 0 };
  const raid = stealQQsFromTarget(rules, allQQs, {
    source: 'sanctuary',
    inSafeHaven: false,
    dropPosition: { x: 3.6, y: 0, z: 0 },
    maxSteal: 2,
  });
  assert.ok(raid.carriedByBandit !== null, 'Bandit must resolve secret cavern QQ and flee with it');
  assert.equal(raid.droppedHere.length, 1);
  rules = raid.state;
  assert.equal(rules.securedIds.length, 1);

  // Recover dropped secret QQ & jail + rescue carried secret QQ
  rules = pickupDroppedQQ(rules, raid.droppedHere[0]);
  assert.ok(rules.carryingIds.includes(raid.droppedHere[0].id));
  rules = depositStolenQQInJail(rules, raid.carriedByBandit!.id);
  const rescued = rescueAllJailedQQs(rules, allQQs);
  assert.equal(rescued.rescuedQQs.length, 1);
  assert.equal(rescued.rescuedQQs[0].id, raid.carriedByBandit!.id);
});

test('All 3 secret cavern QQs have PBR realism, signature dances, particles, grotto_explorer badge, and EN/ES/DE localization', () => {
  const layout = generateWorldLayout('GROTTO-I18N');
  let almanac = createEmptyTrophyAlmanac();

  for (const cqq of layout.cavernQQs) {
    const realism = getQQMaterialRealismProfile(cqq.dna.archetype, cqq.rarity);
    assert.ok(realism.rimStrength > 0.5);
    const dance = getQQDanceMove(cqq);
    assert.ok(dance.label.length > 0);
    const particle = selectQQParticleProfile(cqq.dna.archetype, cqq.rarity);
    assert.ok(particle.primaryHex > 0 && particle.accentHex > 0);
    almanac = recordQQDiscoveryInAlmanac(almanac, cqq, 'GROTTO-I18N', 0, 17, 1000);
  }

  assert.equal(CAVERN_SPECIES_ARCHETYPES.length, 3);
  assert.ok(evaluateEarnedBadges(almanac).includes('grotto_explorer'));

  const langs: Language[] = ['en', 'es', 'de'];
  for (const lang of langs) {
    assert.ok(getLocalizedZoneLabel('prism_grotto', lang).length > 3);
    assert.ok(getLocalizedTrophyBadge('grotto_explorer', lang).name.length > 3);
    const ui = getUi(lang);
    assert.ok(ui.promptEnterCavern.length > 0);
    assert.ok(ui.promptExitCavern.length > 0);
    assert.ok(ui.bannerEnteredCavern.length > 10);
    assert.ok(ui.bannerCavernSecretFound('Crystal', 20).includes('20'));
    for (const cqq of layout.cavernQQs) {
      assert.ok(getLocalizedSpeciesLabel(cqq.dna.archetype, lang).length > 2);
      assert.ok(
        getLocalizedDanceLabel(getQQDanceMove(cqq).style, cqq.dna.archetype, lang).length > 3,
      );
    }
  }
});

test('Secret cavern QQs exhibit distinct realistic species idle kinematics (acoustic bat ear-scans, gecko head-cocks, pangolin armor curl)', () => {
  // 1. Crystal Bat: wide acoustic radar ear-scanning arc (> 0.25 rad peak across cycle)
  let maxBatEar = 0;
  for (let t = 0; t < 4; t += 0.12) {
    const batMotion = evaluateCreatureIdleMotion({
      archetype: 'qq_crystal_bat',
      behavior: 'wandering',
      timeSec: t,
      phaseOffset: 0.3,
      reactTimer: 0,
    });
    maxBatEar = Math.max(maxBatEar, Math.abs(batMotion.earTwitchL), Math.abs(batMotion.earTwitchR));
  }
  assert.ok(maxBatEar > 0.25, `Expected Crystal Bat radar ear scan > 0.25 rad, got ${maxBatEar}`);

  // 2. Glow Gecko: inquisitive lizard head-cock & sinuous S-tail wave when peeking
  let maxGeckoTilt = 0;
  let maxGeckoTail = 0;
  for (let t = 0; t < 4; t += 0.15) {
    const geckoMotion = evaluateCreatureIdleMotion({
      archetype: 'qq_glow_gecko',
      behavior: 'peeking_shy',
      timeSec: t,
      phaseOffset: 0.5,
      reactTimer: 0,
    });
    maxGeckoTilt = Math.max(maxGeckoTilt, Math.abs(geckoMotion.headTiltZ));
    maxGeckoTail = Math.max(maxGeckoTail, Math.abs(geckoMotion.tailWag));
  }
  assert.ok(maxGeckoTilt > 0.12, `Expected Glow Gecko inquisitive head tilt > 0.12 rad, got ${maxGeckoTilt}`);
  assert.ok(maxGeckoTail > 0.15, `Expected Glow Gecko sinuous tail wave > 0.15 rad, got ${maxGeckoTail}`);

  // 3. Amethyst Pangolin: deep protective armored pinecone curl while sleeping underneath its prism slab
  const pangoCurl = evaluateCreatureIdleMotion({
    archetype: 'qq_amethyst_pangolin',
    behavior: 'sleeping_curled',
    timeSec: 1.0,
    phaseOffset: 0,
    reactTimer: 0,
  });
  assert.ok(
    pangoCurl.bodyCurlPitch >= 0.45 && pangoCurl.bodyCurlDropY <= -0.12,
    `Expected deep pangolin armor curl, got pitch=${pangoCurl.bodyCurlPitch}, dropY=${pangoCurl.bodyCurlDropY}`,
  );
});

test('18/17 Safe + 2 Held regression: secret Prism Grotto VIPs never block the final surface QQs or end-game victory trigger', () => {
  const layout = generateWorldLayout('ENDGAME-VIP-18-17');
  const allQQs = [...layout.qqs, ...layout.cavernQQs];
  let rules = createInitialRulesState(layout.qqs);

  // Upgrade Sanctuary all the way to Max Level 4 (capacity = 17)
  rules = { ...rules, stoneCount: 10 };
  for (let i = 0; i < 3; i++) {
    rules = upgradeSanctuaryWithStone(rules).state;
  }
  assert.equal(rules.sanctuaryLevel, 4);
  assert.equal(rules.sanctuaryCapacity, 17);

  // Secure 15 surface QQs + all 3 secret Prism Grotto QQs -> securedIds.length === 18 (> 17!)
  for (let i = 0; i < 15; i++) {
    rules = collectQQInState(rules, layout.qqs[i], allQQs).state;
  }
  for (const cqq of layout.cavernQQs) {
    rules = collectQQInState(rules, cqq, allQQs).state;
  }
  rules = secureCarriedQQsAtCampfire(rules, allQQs).state;
  assert.equal(rules.securedIds.length, 18);

  // Player now holds the final 2 surface QQs (e.g. reclaimed from Bandit after collecting all 17!)
  rules = {
    ...rules,
    collectedIds: [...rules.collectedIds, layout.qqs[15].id, layout.qqs[16].id],
    carryingIds: [layout.qqs[15].id, layout.qqs[16].id],
  };

  // VIP slot summary MUST still see 2 open surface slots so auto-secure & Campfire prompt work!
  const slotsBefore = getSanctuarySlotSummary(rules, allQQs);
  assert.equal(slotsBefore.securedSurfaceCount, 15);
  assert.equal(slotsBefore.securedSecretCount, 3);
  assert.equal(slotsBefore.openSurfaceSlots, 2);
  assert.equal(slotsBefore.securableCount, 2);
  assert.equal(slotsBefore.canSecureAny, true);
  assert.equal(slotsBefore.allSurfaceSecured, false);

  // Banking at Campfire secures the final 2 surface QQs and immediately triggers end-game victory!
  const secured = secureCarriedQQsAtCampfire(rules, allQQs);
  assert.equal(secured.newlySecuredCount, 2);
  assert.equal(secured.remainingCarriedCount, 0);
  assert.equal(secured.victory, true);
  assert.equal(secured.state.securedIds.length, 20);
  assert.equal(getSanctuarySlotSummary(secured.state, allQQs).allSurfaceSecured, true);
});

test('V.2.6B multi-chamber Prism Grotto archways, ceiling vault, stairs, lanterns, and drip emitters stay clear and aligned', () => {
  // 1. Chamber classification covers all 3 distinct interconnected rooms
  assert.equal(getCavernChamberAt(CAVERN_SPAWN_POINT.x, CAVERN_SPAWN_POINT.z), 'entry_grotto');
  assert.equal(getCavernChamberAt(CAVERN_RETURN_PORTAL_COORDS.x, CAVERN_RETURN_PORTAL_COORDS.z), 'entry_grotto');
  assert.equal(getCavernChamberAt(CAVERN_POOL_CENTER.x, CAVERN_POOL_CENTER.z), 'echo_pool');
  assert.equal(getCavernChamberAt(-16, -9), 'echo_pool');
  assert.equal(getCavernChamberAt(0, -24.2), 'amethyst_vault');

  // 2. Skylight sits squarely in the Entry Grotto above the spawn-to-portal corridor with generous headroom
  assert.equal(getCavernChamberAt(CAVERN_SKYLIGHT_COORDS.x, CAVERN_SKYLIGHT_COORDS.z), 'entry_grotto');
  assert.ok(getCavernCeilingHeightAt(CAVERN_SKYLIGHT_COORDS.x, CAVERN_SKYLIGHT_COORDS.z) > 14);

  // 3. Sculpted vault ceiling clears all 3 bouncy cave-shrooms and every natural stone archway crown
  const shrooms = computeCavernBouncyMushrooms();
  for (const s of shrooms) {
    const ceilY = getCavernCeilingHeightAt(s.x, s.z);
    assert.ok(ceilY > s.domeCrownY + 8, `Ceiling at ${s.id} must give generous bounce headroom (${ceilY} vs ${s.domeCrownY})`);
  }
  assert.ok(CAVERN_CHAMBER_ARCHWAYS.length >= 4);
  for (const arch of CAVERN_CHAMBER_ARCHWAYS) {
    const midX = (arch.pierA.x + arch.pierB.x) * 0.5;
    const midZ = (arch.pierA.z + arch.pierB.z) * 0.5;
    const ceilY = getCavernCeilingHeightAt(midX, midZ);
    assert.ok(ceilY > arch.crownY + 4, `Arch ${arch.id} crown (${arch.crownY}) must fit beneath vault ceiling (${ceilY})`);
    assert.ok(arch.crownY - arch.thickness >= 8.2, `Arch ${arch.id} must give generous third-person camera clearance`);
  }

  // 4. Vault stairway floor ramp rises monotonically from startZ (-10.8) to endZ (-18.0) matching CAVERN_VAULT_STAIRS
  let prevH = -Infinity;
  for (let i = 0; i <= CAVERN_VAULT_STAIRS.stepCount; i++) {
    const t = i / CAVERN_VAULT_STAIRS.stepCount;
    const z = CAVERN_VAULT_STAIRS.startZ - t * (CAVERN_VAULT_STAIRS.startZ - CAVERN_VAULT_STAIRS.endZ);
    const h = cavernFloorHeightAt(0, z);
    const expected = CAVERN_VAULT_STAIRS.startY + t * (CAVERN_VAULT_STAIRS.endY - CAVERN_VAULT_STAIRS.startY);
    assert.ok(Math.abs(h - expected) < 0.02, `Stair ramp at z=${z.toFixed(2)} should match ${expected.toFixed(2)}, got ${h.toFixed(2)}`);
    assert.ok(h >= prevH, `Stair ramp must increase monotonically at z=${z.toFixed(2)}`);
    prevH = h;
  }

  // 5. All static colliders (arch piers, partition spurs, geode screens) & explorer lanterns stay clear of key landmarks
  const secretSpecs = getCavernSecretQQSpecs();
  for (const col of CAVERN_STATIC_COLLIDERS) {
    assert.ok(isInsideCavernBounds(col.x, col.z), `Collider (${col.x}, ${col.z}) must sit inside cavern bounds`);
    assert.ok(Math.hypot(col.x - CAVERN_SPAWN_POINT.x, col.z - CAVERN_SPAWN_POINT.z) - col.r > 4.5);
    assert.ok(Math.hypot(col.x - CAVERN_RETURN_PORTAL_COORDS.x, col.z - CAVERN_RETURN_PORTAL_COORDS.z) - col.r > 6.0);
    assert.ok(Math.hypot(col.x - CAVERN_POOL_CENTER.x, col.z - CAVERN_POOL_CENTER.z) - col.r > CAVERN_POOL_RADIUS + 2.0);
    // Central Entry walkway and Vault stairway corridor stay completely open
    assert.ok(!(Math.abs(col.x) - col.r < 6.5 && col.z > -20 && col.z < 24), `Collider (${col.x}, ${col.z}) encroaches on main corridor`);
    for (const q of secretSpecs) {
      assert.ok(Math.hypot(col.x - q.x, col.z - q.z) - col.r > 2.2, `Collider (${col.x}, ${col.z}) blocks secret QQ ${q.id}`);
    }
    for (const m of shrooms) {
      assert.ok(Math.hypot(col.x - m.x, col.z - m.z) - col.r > m.capRadius + 1.5, `Collider (${col.x}, ${col.z}) clips shroom ${m.id}`);
    }
  }
  for (const lp of CAVERN_LANTERN_POSTS) {
    assert.ok(isInsideCavernBounds(lp.x, lp.z));
    assert.ok(Math.hypot(lp.x - CAVERN_POOL_CENTER.x, lp.z - CAVERN_POOL_CENTER.z) > CAVERN_POOL_RADIUS + 1.8);
    assert.ok(cavernFloorHeightAt(lp.x, lp.z) > CAVERN_WATER_Y + 0.15, `Lantern ${lp.id} must sit on dry ground`);
  }

  // 6. All stalactite water-drip emitters sit strictly over the Central Echo Pool well below the ceiling
  assert.ok(CAVERN_DRIP_EMITTERS.length >= 10);
  for (const em of CAVERN_DRIP_EMITTERS) {
    const dPool = Math.hypot(em.x - CAVERN_POOL_CENTER.x, em.z - CAVERN_POOL_CENTER.z);
    assert.ok(dPool < CAVERN_POOL_RADIUS - 1.0, `Drip (${em.x}, ${em.z}) must fall inside Crystal Pool`);
    assert.ok(em.ceilingY > CAVERN_WATER_Y + 12, `Drip ceiling (${em.ceilingY}) should be high overhead`);
  }
});
