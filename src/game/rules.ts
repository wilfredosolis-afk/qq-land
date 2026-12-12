import {
  RARITY_ORDER,
  type ActiveBuffs,
  type DroppedQQRecord,
  type EndRunSnapshot,
  type FieldShrineKind,
  type GameMode,
  type NarrativeChoice,
  type QQCreature,
  type Rarity,
  type ResonanceStats,
  type ResourceKind,
} from './types';
import type { ArtDecoRewardId, WildflowerKind } from './cottageQuests';
import { getDominantResonance } from './narrative';

/**
 * Balanced Sanctuary & Campfire pacing constants:
 * - Starts with 4 secure QQ slots; Stone upgrades scale 4 -> 8 -> 12 -> 16 (costs 2, 2, 3 Stone = 7 total for all 14 QQs).
 * - Campfire holds 100 fuel and drains at 0.7225/sec (15% slower than 0.85/sec -> ~138s full burn),
 *   giving generous time to explore the expanded valley while still making wood gathering meaningful.
 * - Hero Otter's Tidebreaker Stun freezes the Bandit for an exact 3.0 seconds.
 */
export const MAX_FIRE_FUEL = 100;
export const FIRE_DECAY_PER_SEC = Number((0.85 * 0.85).toFixed(4)); // 0.7225 (15% slower fuel burn)
export const WOOD_FUEL_RESTORE = 35;
export const HERO_OTTER_STUN_SEC = 3.0;

export const SANCTUARY_TIERS: readonly { level: number; capacity: number; upgradeStoneCost: number | null }[] = [
  { level: 1, capacity: 4, upgradeStoneCost: 2 },
  { level: 2, capacity: 8, upgradeStoneCost: 2 },
  { level: 3, capacity: 12, upgradeStoneCost: 3 },
  { level: 4, capacity: 16, upgradeStoneCost: null },
];

export function getSanctuaryTier(level: number): { level: number; capacity: number; upgradeStoneCost: number | null } {
  const idx = Math.max(0, Math.min(SANCTUARY_TIERS.length - 1, level - 1));
  return SANCTUARY_TIERS[idx];
}

export interface GameRulesState {
  hearts: number;
  maxHearts: number;
  score: number;
  collectedIds: string[];
  carryingIds: string[];
  securedIds: string[];
  jailedIds: string[];
  droppedQQs: DroppedQQRecord[];
  woodCount: number;
  stoneCount: number;
  fireFuel: number;
  sanctuaryLevel: number;
  sanctuaryCapacity: number;
  revealedIds: string[];
  equippedSlots: [string | null, string | null, string | null];
  slotCooldowns: [number, number, number];
  activeBuffs: ActiveBuffs;
  resonance: ResonanceStats;
  unlockedRiddleIds: string[];
  triggeredEvents: string[];
  chosenChoices: string[];
  seekerRangeBonus: number;
  collectedWildflowers: WildflowerKind[];
  hasSilverSalmon: boolean;
  otterFeastCompleted: boolean;
  paradeWhistleUnlocked: boolean;
  paradeActive: boolean;
  completedCottageQuests: string[];
  installedArtDecoIds: ArtDecoRewardId[];
}

export function createInitialRulesState(qqs: readonly QQCreature[]): GameRulesState {
  // Start with the first 4 riddles unlocked (including the Hero Otter lead!)
  const starterRiddles = qqs.slice(0, 4).map((q) => q.id);
  const startTier = getSanctuaryTier(1);
  return {
    hearts: 5,
    maxHearts: 5,
    score: 0,
    collectedIds: [],
    carryingIds: [],
    securedIds: [],
    jailedIds: [],
    droppedQQs: [],
    woodCount: 1,
    stoneCount: 0,
    fireFuel: MAX_FIRE_FUEL,
    sanctuaryLevel: startTier.level,
    sanctuaryCapacity: startTier.capacity,
    revealedIds: [],
    equippedSlots: [null, null, null],
    slotCooldowns: [0, 0, 0],
    activeBuffs: {
      trueSightSec: 0,
      galeLeapSec: 0,
      hazardWardSec: 0,
      harmonyCallSec: 0,
      swiftPawsSec: 0,
      seekerPulseSec: 0,
      banditStunSec: 0,
      ribbonSwimSec: 0,
      somersaultDashSec: 0,
    },
    resonance: { harmony: 0, curiosity: 0, valor: 0 },
    unlockedRiddleIds: starterRiddles,
    triggeredEvents: [],
    chosenChoices: [],
    seekerRangeBonus: 0,
    collectedWildflowers: [],
    hasSilverSalmon: false,
    otterFeastCompleted: false,
    paradeWhistleUnlocked: false,
    paradeActive: false,
    completedCottageQuests: [],
    installedArtDecoIds: [],
  };
}

export function collectQQInState(
  state: GameRulesState,
  qq: QQCreature,
  allQQs: readonly QQCreature[],
): { state: GameRulesState; isNew: boolean; autoEquippedSlot: number | null; victory: boolean } {
  if (state.collectedIds.includes(qq.id)) {
    return { state, isNew: false, autoEquippedSlot: null, victory: false };
  }

  const nextCollected = [...state.collectedIds, qq.id];
  const nextCarrying = state.carryingIds.includes(qq.id)
    ? state.carryingIds
    : [...state.carryingIds, qq.id];
  const nextRevealed = state.revealedIds.includes(qq.id)
    ? state.revealedIds
    : [...state.revealedIds, qq.id];

  // Auto-equip into first empty companion slot
  const nextEquipped: [string | null, string | null, string | null] = [...state.equippedSlots];
  let autoEquippedSlot: number | null = null;
  for (let i = 0; i < 3; i++) {
    if (nextEquipped[i] === null) {
      nextEquipped[i] = qq.id;
      autoEquippedSlot = i;
      break;
    }
  }

  // Unlock next unfound QQ riddle automatically when collecting one
  const nextRiddles = [...state.unlockedRiddleIds];
  if (!nextRiddles.includes(qq.id)) nextRiddles.push(qq.id);
  const nextUnfound = allQQs.find(
    (item) => !nextCollected.includes(item.id) && !nextRiddles.includes(item.id),
  );
  if (nextUnfound) {
    nextRiddles.push(nextUnfound.id);
  }

  const nextState: GameRulesState = {
    ...state,
    score: state.score + qq.points,
    collectedIds: nextCollected,
    carryingIds: nextCarrying,
    revealedIds: nextRevealed,
    equippedSlots: nextEquipped,
    unlockedRiddleIds: nextRiddles,
  };

  return {
    state: nextState,
    isNew: true,
    autoEquippedSlot,
    victory: nextCollected.length >= allQQs.length && allQQs.length > 0,
  };
}

/**
 * Reunites every QQ at the Sanctuary Campfire dance floor for the Grand Sanctuary Party!
 * Restores full vitality and blazes the Campfire to eternal celebration warmth.
 */
export function gatherAllQQsForParty(
  state: GameRulesState,
  allQQs: readonly QQCreature[],
): GameRulesState {
  const allIds = allQQs.map((q) => q.id);
  const partyCapacity = Math.max(state.sanctuaryCapacity, allIds.length);
  return {
    ...state,
    hearts: state.maxHearts,
    fireFuel: MAX_FIRE_FUEL,
    collectedIds: allIds,
    securedIds: allIds,
    carryingIds: [],
    jailedIds: [],
    droppedQQs: [],
    revealedIds: Array.from(new Set([...state.revealedIds, ...allIds])),
    sanctuaryCapacity: partyCapacity,
  };
}

/**
 * Collects a Wood bundle or Stone deposit in the valley.
 */
export function collectResourceInState(
  state: GameRulesState,
  kind: ResourceKind,
  amount = 1,
): GameRulesState {
  if (kind === 'wood') {
    return { ...state, woodCount: state.woodCount + amount, score: state.score + 15 * amount };
  }
  return { ...state, stoneCount: state.stoneCount + amount, score: state.score + 20 * amount };
}

/**
 * Ticks campfire fuel down smoothly at a balanced rate.
 */
export function tickCampfireFuel(
  state: GameRulesState,
  dt: number,
  gameMode: GameMode = 'classic',
): { state: GameRulesState; justExtinguished: boolean } {
  if (gameMode === 'cozy') {
    if (state.fireFuel >= MAX_FIRE_FUEL) {
      return { state, justExtinguished: false };
    }
    return {
      state: { ...state, fireFuel: MAX_FIRE_FUEL },
      justExtinguished: false,
    };
  }
  if (state.fireFuel <= 0 || dt <= 0) {
    return { state, justExtinguished: false };
  }
  const nextFuel = Math.max(0, state.fireFuel - FIRE_DECAY_PER_SEC * dt);
  return {
    state: { ...state, fireFuel: nextFuel },
    justExtinguished: state.fireFuel > 0 && nextFuel <= 0,
  };
}

/**
 * Feeds 1 Wood onto the Sanctuary Campfire, restoring +35 fuel (up to 100) and relighting if out.
 */
export function stokeCampfireWithWood(
  state: GameRulesState,
): { state: GameRulesState; stoked: boolean; relit: boolean } {
  if (state.woodCount <= 0 || state.fireFuel >= MAX_FIRE_FUEL - 0.5) {
    return { state, stoked: false, relit: false };
  }
  const wasOut = state.fireFuel <= 0;
  const nextFuel = Math.min(MAX_FIRE_FUEL, state.fireFuel + WOOD_FUEL_RESTORE);
  return {
    state: {
      ...state,
      woodCount: state.woodCount - 1,
      fireFuel: nextFuel,
      score: state.score + 25,
    },
    stoked: true,
    relit: wasOut && nextFuel > 0,
  };
}

/**
 * Expands the Sanctuary capacity using collected Stone (4 -> 8 -> 12 -> 16 -> 24 QQs).
 */
export function upgradeSanctuaryWithStone(
  state: GameRulesState,
): { state: GameRulesState; upgraded: boolean; costUsed: number } {
  const currentTier = getSanctuaryTier(state.sanctuaryLevel);
  if (currentTier.upgradeStoneCost === null || state.stoneCount < currentTier.upgradeStoneCost) {
    return { state, upgraded: false, costUsed: 0 };
  }
  const nextTier = getSanctuaryTier(state.sanctuaryLevel + 1);
  return {
    state: {
      ...state,
      stoneCount: state.stoneCount - currentTier.upgradeStoneCost,
      sanctuaryLevel: nextTier.level,
      sanctuaryCapacity: nextTier.capacity,
      score: state.score + 150,
    },
    upgraded: true,
    costUsed: currentTier.upgradeStoneCost,
  };
}

/**
 * Banks carried QQs at the Sanctuary Campfire up to the current sanctuaryCapacity limit
 * and restores Vitality Hearts. Excess carried QQs remain with the player until Stone expands capacity.
 */
export function secureCarriedQQsAtCampfire(
  state: GameRulesState,
  allQQs: readonly QQCreature[],
): {
  state: GameRulesState;
  newlySecuredCount: number;
  newlySecuredIds: string[];
  remainingCarriedCount: number;
  capacityFull: boolean;
  healed: boolean;
  victory: boolean;
} {
  const openSlots = Math.max(0, state.sanctuaryCapacity - state.securedIds.length);
  const candidates = state.carryingIds.filter((id) => !state.securedIds.includes(id));
  const toSecure = candidates.slice(0, openSlots);
  const remainingCarried = candidates.slice(openSlots);

  const nextSecured = [...state.securedIds, ...toSecure];
  const healed = state.hearts < state.maxHearts;
  const bonusPoints = toSecure.length * 50;

  const nextState: GameRulesState = {
    ...state,
    hearts: state.maxHearts,
    score: state.score + bonusPoints,
    carryingIds: remainingCarried,
    securedIds: nextSecured,
  };

  return {
    state: nextState,
    newlySecuredCount: toSecure.length,
    newlySecuredIds: toSecure,
    remainingCarriedCount: remainingCarried.length,
    capacityFull: remainingCarried.length > 0 || nextSecured.length >= state.sanctuaryCapacity,
    healed,
    victory: nextSecured.length >= allQQs.length && allQQs.length > 0,
  };
}

/**
 * Multi-QQ theft mechanic:
 * - The Bandit can steal MORE than one QQ in a strike (up to maxSteal, default 2).
 * - The Bandit carries 1 stolen QQ in its sack back to the Bandit Jail.
 * - Any additional stolen QQ(s) stay dropped right at the location where they were stolen!
 * - If source === 'player': blocked if player is inside a LIT Safe Haven or protected by Aegis Dew.
 * - If source === 'sanctuary': ONLY succeeds when campfire fuel has dropped to 0!
 */
export function stealQQsFromTarget(
  state: GameRulesState,
  allQQs: readonly QQCreature[],
  opts: {
    source: 'player' | 'sanctuary';
    inSafeHaven: boolean;
    dropPosition: { x: number; y: number; z: number };
    maxSteal?: number;
  },
): {
  state: GameRulesState;
  carriedByBandit: QQCreature | null;
  droppedHere: QQCreature[];
  blockedByWard: boolean;
  blockedByFire: boolean;
} {
  const maxSteal = opts.maxSteal ?? 2;
  const fireLit = state.fireFuel > 0;

  if (opts.source === 'sanctuary') {
    if (fireLit) {
      return {
        state,
        carriedByBandit: null,
        droppedHere: [],
        blockedByWard: false,
        blockedByFire: true,
      };
    }
    if (state.securedIds.length === 0) {
      return {
        state,
        carriedByBandit: null,
        droppedHere: [],
        blockedByWard: false,
        blockedByFire: false,
      };
    }
    const stealIds = state.securedIds.slice(-maxSteal).reverse();
    const stolenQQs = stealIds
      .map((id) => allQQs.find((q) => q.id === id))
      .filter((q): q is QQCreature => Boolean(q));
    if (stolenQQs.length === 0) {
      return { state, carriedByBandit: null, droppedHere: [], blockedByWard: false, blockedByFire: false };
    }
    const stolenSet = new Set(stolenQQs.map((q) => q.id));
    const carriedByBandit = stolenQQs[0];
    const droppedHere = stolenQQs.slice(1);
    const newDrops: DroppedQQRecord[] = droppedHere.map((q, idx) => ({
      qqId: q.id,
      x: opts.dropPosition.x + (idx % 2 === 0 ? 1.25 : -1.25),
      y: opts.dropPosition.y,
      z: opts.dropPosition.z + 0.9 + idx * 0.6,
    }));

    const nextEquipped: [string | null, string | null, string | null] = [
      state.equippedSlots[0] && stolenSet.has(state.equippedSlots[0]) ? null : state.equippedSlots[0],
      state.equippedSlots[1] && stolenSet.has(state.equippedSlots[1]) ? null : state.equippedSlots[1],
      state.equippedSlots[2] && stolenSet.has(state.equippedSlots[2]) ? null : state.equippedSlots[2],
    ];

    return {
      state: {
        ...state,
        securedIds: state.securedIds.filter((id) => !stolenSet.has(id)),
        collectedIds: state.collectedIds.filter((id) => !stolenSet.has(id)),
        equippedSlots: nextEquipped,
        droppedQQs: [...state.droppedQQs, ...newDrops],
      },
      carriedByBandit,
      droppedHere,
      blockedByWard: false,
      blockedByFire: false,
    };
  }

  // Source === 'player'
  if ((opts.inSafeHaven && fireLit) || state.carryingIds.length === 0) {
    return {
      state,
      carriedByBandit: null,
      droppedHere: [],
      blockedByWard: false,
      blockedByFire: opts.inSafeHaven && fireLit,
    };
  }
  if (state.activeBuffs.hazardWardSec > 0) {
    return {
      state,
      carriedByBandit: null,
      droppedHere: [],
      blockedByWard: true,
      blockedByFire: false,
    };
  }

  // Steal up to maxSteal (2 by default, or 3 if player carries 4+ QQs)
  const countToSteal = Math.min(state.carryingIds.length, state.carryingIds.length >= 4 ? Math.max(maxSteal, 3) : maxSteal);
  const stealIds = state.carryingIds.slice(-countToSteal).reverse();
  const stolenQQs = stealIds
    .map((id) => allQQs.find((q) => q.id === id))
    .filter((q): q is QQCreature => Boolean(q));
  if (stolenQQs.length === 0) {
    return { state, carriedByBandit: null, droppedHere: [], blockedByWard: false, blockedByFire: false };
  }

  const stolenSet = new Set(stolenQQs.map((q) => q.id));
  const carriedByBandit = stolenQQs[0];
  const droppedHere = stolenQQs.slice(1);
  const newDrops: DroppedQQRecord[] = droppedHere.map((q, idx) => ({
    qqId: q.id,
    x: opts.dropPosition.x + Math.cos(idx * 2.2) * 1.35,
    y: opts.dropPosition.y,
    z: opts.dropPosition.z + Math.sin(idx * 2.2) * 1.35,
  }));

  const nextEquipped: [string | null, string | null, string | null] = [
    state.equippedSlots[0] && stolenSet.has(state.equippedSlots[0]) ? null : state.equippedSlots[0],
    state.equippedSlots[1] && stolenSet.has(state.equippedSlots[1]) ? null : state.equippedSlots[1],
    state.equippedSlots[2] && stolenSet.has(state.equippedSlots[2]) ? null : state.equippedSlots[2],
  ];

  return {
    state: {
      ...state,
      carryingIds: state.carryingIds.filter((id) => !stolenSet.has(id)),
      collectedIds: state.collectedIds.filter((id) => !stolenSet.has(id)),
      equippedSlots: nextEquipped,
      droppedQQs: [...state.droppedQQs, ...newDrops],
    },
    carriedByBandit,
    droppedHere,
    blockedByWard: false,
    blockedByFire: false,
  };
}

/**
 * Legacy helper wrapper for single-QQ steal checks.
 */
export function stealCarriedQQ(
  state: GameRulesState,
  allQQs: readonly QQCreature[],
  inSafeHaven: boolean,
): { state: GameRulesState; stolenQQ: QQCreature | null; blockedByWard: boolean } {
  const res = stealQQsFromTarget(state, allQQs, {
    source: 'player',
    inSafeHaven,
    dropPosition: { x: 0, y: 0, z: 0 },
    maxSteal: 1,
  });
  return {
    state: res.state,
    stolenQQ: res.carriedByBandit,
    blockedByWard: res.blockedByWard,
  };
}

/**
 * Bandit deposits its carried stolen QQ inside the Bandit Jail.
 */
export function depositStolenQQInJail(
  state: GameRulesState,
  qqId: string,
): GameRulesState {
  if (state.jailedIds.includes(qqId)) return state;
  return {
    ...state,
    jailedIds: [...state.jailedIds, qqId],
  };
}

/**
 * Bandit scoops up a previously dropped stolen QQ from the ground to carry it to the Jail.
 */
export function banditGrabDroppedQQ(
  state: GameRulesState,
  qqId: string,
): GameRulesState {
  return {
    ...state,
    droppedQQs: state.droppedQQs.filter((d) => d.qqId !== qqId),
  };
}

/**
 * Player picks up a dropped stolen QQ where it was left behind.
 */
export function pickupDroppedQQ(
  state: GameRulesState,
  qq: QQCreature,
): GameRulesState {
  const withoutDrop = state.droppedQQs.filter((d) => d.qqId !== qq.id);
  const reclaimed = reclaimStolenQQ({ ...state, droppedQQs: withoutDrop }, qq);
  return reclaimed;
}

/**
 * Player unlocks the Bandit Jail and frees ALL jailed QQs back into their carrying satchel.
 */
export function rescueAllJailedQQs(
  state: GameRulesState,
  allQQs: readonly QQCreature[],
): { state: GameRulesState; rescuedQQs: QQCreature[] } {
  if (state.jailedIds.length === 0) {
    return { state, rescuedQQs: [] };
  }
  const rescuedQQs = state.jailedIds
    .map((id) => allQQs.find((q) => q.id === id))
    .filter((q): q is QQCreature => Boolean(q));

  let nextState: GameRulesState = { ...state, jailedIds: [] };
  for (const qq of rescuedQQs) {
    nextState = reclaimStolenQQ(nextState, qq);
  }
  return { state: nextState, rescuedQQs };
}

/**
 * Reclaims a stolen QQ after tagging/interacting with the fleeing Thief QQ or picking up a dropped QQ.
 */
export function reclaimStolenQQ(
  state: GameRulesState,
  qq: QQCreature,
): GameRulesState {
  const nextCollected = state.collectedIds.includes(qq.id)
    ? state.collectedIds
    : [...state.collectedIds, qq.id];
  const nextCarrying = state.carryingIds.includes(qq.id)
    ? state.carryingIds
    : [...state.carryingIds, qq.id];
  const nextEquipped: [string | null, string | null, string | null] = [...state.equippedSlots];
  if (!nextEquipped.includes(qq.id)) {
    for (let i = 0; i < 3; i++) {
      if (nextEquipped[i] === null) {
        nextEquipped[i] = qq.id;
        break;
      }
    }
  }
  return {
    ...state,
    score: state.score + 75,
    collectedIds: nextCollected,
    carryingIds: nextCarrying,
    equippedSlots: nextEquipped,
  };
}

export function equipQQToSlot(
  state: GameRulesState,
  qqId: string,
  slotIndex: 0 | 1 | 2,
): GameRulesState {
  if (!state.collectedIds.includes(qqId)) return state;
  const next: [string | null, string | null, string | null] = [...state.equippedSlots];
  // Avoid duplicates across slots: swap if already in another slot
  const existingIdx = next.indexOf(qqId);
  if (existingIdx !== -1 && existingIdx !== slotIndex) {
    next[existingIdx] = next[slotIndex];
  }
  next[slotIndex] = qqId;
  return { ...state, equippedSlots: next };
}

export function activateSlotAbility(
  state: GameRulesState,
  slotIndex: 0 | 1 | 2,
  allQQs: readonly QQCreature[],
): { state: GameRulesState; activatedQQ: QQCreature | null } {
  const qqId = state.equippedSlots[slotIndex];
  if (!qqId) return { state, activatedQQ: null };
  if (state.slotCooldowns[slotIndex] > 0.05) return { state, activatedQQ: null };

  const qq = allQQs.find((q) => q.id === qqId);
  if (!qq) return { state, activatedQQ: null };

  const nextCooldowns: [number, number, number] = [...state.slotCooldowns];
  nextCooldowns[slotIndex] = qq.ability.cooldownSec;

  const nextBuffs: ActiveBuffs = { ...state.activeBuffs };
  const dur = qq.ability.durationSec + (state.resonance.curiosity >= 3 ? 1.5 : 0);

  switch (qq.ability.type) {
    case 'seeker_pulse':
      nextBuffs.seekerPulseSec = Math.max(nextBuffs.seekerPulseSec, dur);
      break;
    case 'true_sight':
      nextBuffs.trueSightSec = Math.max(nextBuffs.trueSightSec, dur);
      break;
    case 'gale_leap':
      nextBuffs.galeLeapSec = Math.max(nextBuffs.galeLeapSec, dur);
      break;
    case 'hazard_ward':
      nextBuffs.hazardWardSec = Math.max(nextBuffs.hazardWardSec, dur);
      break;
    case 'harmony_call':
      nextBuffs.harmonyCallSec = Math.max(nextBuffs.harmonyCallSec, dur);
      break;
    case 'swift_paws':
      nextBuffs.swiftPawsSec = Math.max(nextBuffs.swiftPawsSec, dur);
      break;
    case 'bandit_stun':
      // Exact 3.0s stun power from Hero Otter QQ!
      nextBuffs.banditStunSec = Math.max(nextBuffs.banditStunSec, HERO_OTTER_STUN_SEC);
      break;
    case 'ribbon_swim':
      nextBuffs.ribbonSwimSec = Math.max(nextBuffs.ribbonSwimSec, dur);
      break;
    case 'somersault_dash':
      nextBuffs.somersaultDashSec = Math.max(nextBuffs.somersaultDashSec, dur);
      break;
  }

  // Legendary Star Fawn's blazing Tail of Fire ignites a Solar Trailblaze Surge
  // (stacking swift flame speed + protective solar flame ward alongside Lantern Sight!)
  if (qq.dna.archetype === 'star_fawn' && qq.rarity === 'legendary') {
    const blazeDur = Number(Math.max(6.5, dur * 0.72).toFixed(1));
    nextBuffs.swiftPawsSec = Math.max(nextBuffs.swiftPawsSec, blazeDur);
    nextBuffs.hazardWardSec = Math.max(nextBuffs.hazardWardSec, blazeDur);
  }

  return {
    state: {
      ...state,
      slotCooldowns: nextCooldowns,
      activeBuffs: nextBuffs,
    },
    activatedQQ: qq,
  };
}

export function applyHazardDamage(
  state: GameRulesState,
  damage = 1,
  gameMode: GameMode = 'classic',
): { state: GameRulesState; blockedByWard: boolean; protectedByCozy: boolean; defeated: boolean } {
  if (gameMode === 'cozy') {
    return { state, blockedByWard: false, protectedByCozy: true, defeated: false };
  }
  if (state.activeBuffs.hazardWardSec > 0) {
    return { state, blockedByWard: true, protectedByCozy: false, defeated: false };
  }
  const nextHearts = Math.max(0, state.hearts - damage);
  return {
    state: { ...state, hearts: nextHearts },
    blockedByWard: false,
    protectedByCozy: false,
    defeated: nextHearts <= 0,
  };
}

export function applyNarrativeChoice(
  state: GameRulesState,
  eventId: string,
  choice: NarrativeChoice,
  allQQs: readonly QQCreature[],
): { state: GameRulesState; rewardSummary: string } {
  const nextResonance: ResonanceStats = {
    ...state.resonance,
    [choice.resonance]: state.resonance[choice.resonance] + choice.resonanceGain,
  };

  let nextHearts = state.hearts;
  let nextSeekerBonus = state.seekerRangeBonus;
  const nextBuffs: ActiveBuffs = { ...state.activeBuffs };
  const nextRiddles = [...state.unlockedRiddleIds];
  let rewardSummary = 'Your choices echo softly through QQ Land.';

  switch (choice.effect) {
    case 'reveal_rare_clue': {
      // Unlock up to 2 unfound Rare/Legendary/Divine or any unfound riddles
      const candidates = allQQs
        .filter((q) => !state.collectedIds.includes(q.id) && !nextRiddles.includes(q.id))
        .sort((a, b) => RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity));
      const picked = candidates.slice(0, 2);
      picked.forEach((p) => nextRiddles.push(p.id));
      rewardSummary =
        picked.length > 0
          ? `Unlocked ${picked.length} rare field riddle${picked.length > 1 ? 's' : ''} in your Satchel!`
          : 'Your Satchel already holds every remaining riddle!';
      break;
    }
    case 'heal_full':
      nextHearts = state.maxHearts;
      rewardSummary = 'Sanctuary nectar restored all Vitality Hearts!';
      break;
    case 'boost_ability_range':
      nextSeekerBonus += 18;
      nextBuffs.seekerPulseSec = Math.max(nextBuffs.seekerPulseSec, 8);
      rewardSummary = 'Companion Seeker range permanently expanded!';
      break;
    case 'grant_shield':
      nextHearts = Math.min(state.maxHearts, nextHearts + 1);
      nextBuffs.hazardWardSec = Math.max(nextBuffs.hazardWardSec, 14);
      rewardSummary = 'Aegis Dew shields you from hazards (+1 Heart)!';
      break;
    case 'speed_blessing':
      nextBuffs.swiftPawsSec = Math.max(nextBuffs.swiftPawsSec, 12);
      rewardSummary = 'Meadow breeze quickens your stride!';
      break;
    case 'coax_legendary':
      nextBuffs.harmonyCallSec = Math.max(nextBuffs.harmonyCallSec, 14);
      nextBuffs.trueSightSec = Math.max(nextBuffs.trueSightSec, 12);
      rewardSummary = 'Harmony aura calms shy Rare & Legendary QQs!';
      break;
    case 'divine_blessing':
      nextHearts = state.maxHearts;
      nextBuffs.hazardWardSec = Math.max(nextBuffs.hazardWardSec, 15);
      nextBuffs.swiftPawsSec = Math.max(nextBuffs.swiftPawsSec, 15);
      nextBuffs.trueSightSec = Math.max(nextBuffs.trueSightSec, 15);
      rewardSummary = 'Sanctuary Blessing active: Full Hearts, Aegis, Sight & Swiftness!';
      break;
  }

  return {
    state: {
      ...state,
      hearts: nextHearts,
      seekerRangeBonus: nextSeekerBonus,
      activeBuffs: nextBuffs,
      resonance: nextResonance,
      unlockedRiddleIds: nextRiddles,
      triggeredEvents: state.triggeredEvents.includes(eventId)
        ? state.triggeredEvents
        : [...state.triggeredEvents, eventId],
      chosenChoices: [...state.chosenChoices, choice.id],
    },
    rewardSummary,
  };
}

export function getHighestRarity(collectedIds: readonly string[], allQQs: readonly QQCreature[]): Rarity | 'none' {
  let bestIdx = -1;
  for (const id of collectedIds) {
    const qq = allQQs.find((q) => q.id === id);
    if (qq) {
      const idx = RARITY_ORDER.indexOf(qq.rarity);
      if (idx > bestIdx) bestIdx = idx;
    }
  }
  return bestIdx >= 0 ? RARITY_ORDER[bestIdx] : 'none';
}

export function createEndRunSnapshot(
  outcome: 'victory' | 'defeat',
  state: GameRulesState,
  allQQs: readonly QQCreature[],
  elapsedSec: number,
  seed: string,
): EndRunSnapshot {
  return {
    outcome,
    collectedCount: state.collectedIds.length,
    totalQQs: allQQs.length,
    score: state.score,
    elapsedSec,
    highestRarity: getHighestRarity(state.collectedIds, allQQs),
    dominantResonance: getDominantResonance(state.resonance),
    seed,
  };
}

/**
 * Applies the field blessing granted by one of the three interactive woodland field shrines:
 * - `supply_hearth`: Grants +1 Wood or +1 Stone (whichever helps most / requested) + 10s Swift Paws + full Stamina.
 * - `chime_arch`: Triggers 12s Seeker Echo Pulse + 10s True Sight to pinpoint the closest unfound QQ & nearby threats.
 * - `healing_spring`: Restores +1 Heart (up to maxHearts) + 12s Aegis Dew Hazard Ward + full Stamina.
 */
export function applyFieldShrineBlessing(
  state: GameRulesState,
  kind: FieldShrineKind,
  preferredSupply?: ResourceKind,
  actorPrefix = '',
): {
  state: GameRulesState;
  bannerText: string;
  bannerTone: 'gold' | 'emerald' | 'azure';
  refillStamina: boolean;
  triggerSeeker: boolean;
  grantedResource?: ResourceKind;
} {
  const nextBuffs: ActiveBuffs = { ...state.activeBuffs };
  const lead = actorPrefix ? `${actorPrefix} ` : 'You ';

  if (kind === 'supply_hearth') {
    // Prefer Wood if Campfire is below 60% or Wood <= Stone; otherwise respect preferredSupply / Stone
    const grant: ResourceKind =
      preferredSupply ?? (state.fireFuel < 60 || state.woodCount <= state.stoneCount ? 'wood' : 'stone');
    nextBuffs.swiftPawsSec = Math.max(nextBuffs.swiftPawsSec, 10);
    const nextState: GameRulesState = {
      ...state,
      woodCount: state.woodCount + (grant === 'wood' ? 1 : 0),
      stoneCount: state.stoneCount + (grant === 'stone' ? 1 : 0),
      activeBuffs: nextBuffs,
      score: state.score + 25,
    };
    const resLabel = grant === 'wood' ? `Wood (${nextState.woodCount})` : `Stone (${nextState.stoneCount})`;
    return {
      state: nextState,
      bannerText: `${lead}gathered ${resLabel} & Swift Paws from the Supply Shrine!`,
      bannerTone: grant === 'wood' ? 'gold' : 'azure',
      refillStamina: true,
      triggerSeeker: false,
      grantedResource: grant,
    };
  }

  if (kind === 'chime_arch') {
    nextBuffs.seekerPulseSec = Math.max(nextBuffs.seekerPulseSec, 12);
    nextBuffs.trueSightSec = Math.max(nextBuffs.trueSightSec, 10);
    return {
      state: {
        ...state,
        activeBuffs: nextBuffs,
        score: state.score + 25,
      },
      bannerText: `${lead}rang the Whispering Chime Arch — Echo Pulse & True Sight active!`,
      bannerTone: 'gold',
      refillStamina: false,
      triggerSeeker: true,
    };
  }

  // healing_spring
  const healed = state.hearts < state.maxHearts;
  const nextHearts = Math.min(state.maxHearts, state.hearts + 1);
  nextBuffs.hazardWardSec = Math.max(nextBuffs.hazardWardSec, 12);
  return {
    state: {
      ...state,
      hearts: nextHearts,
      activeBuffs: nextBuffs,
      score: state.score + 25,
    },
    bannerText: healed
      ? `${lead}drank from the Healing Spring (+1 Heart & 12s Aegis Ward)!`
      : `${lead}refreshed at the Healing Spring (Full Stamina & 12s Aegis Ward)!`,
    bannerTone: 'emerald',
    refillStamina: true,
    triggerSeeker: false,
  };
}

/**
 * Adds the Silver King Salmon to the Keeper's quest inventory upon splash-scooping it in Crystal Creek.
 */
export function catchSilverSalmonInState(state: GameRulesState): {
  state: GameRulesState;
  caught: boolean;
} {
  if (state.hasSilverSalmon || state.otterFeastCompleted) {
    return { state, caught: false };
  }
  return {
    state: {
      ...state,
      hasSilverSalmon: true,
      score: state.score + 120,
    },
    caught: true,
  };
}

/**
 * Delivers the Silver King Salmon to the Otter Family Cottage dining table, serving their
 * steaming feast platter and permanently unlocking the QQ Parade Whistle reward!
 */
export function completeOtterSalmonFeastInState(state: GameRulesState): {
  state: GameRulesState;
  completed: boolean;
} {
  if (!state.hasSilverSalmon || state.otterFeastCompleted) {
    return { state, completed: false };
  }
  const nextCompleted = state.completedCottageQuests.includes('otter_family')
    ? [...state.completedCottageQuests]
    : [...state.completedCottageQuests, 'otter_family'];
  return {
    state: {
      ...state,
      hasSilverSalmon: false,
      otterFeastCompleted: true,
      paradeWhistleUnlocked: true,
      completedCottageQuests: nextCompleted,
      score: state.score + 400,
    },
    completed: true,
  };
}

/**
 * Toggles the QQ Parade Whistle on/off to call up to 3 secured Sanctuary QQs out into
 * a wiggling parade line behind the Keeper (or send them cheerfully back to the Campfire).
 */
export function toggleParadeWhistleInState(state: GameRulesState): {
  state: GameRulesState;
  changed: boolean;
  paradeActive: boolean;
  reason?: 'locked' | 'no_secured_qqs';
} {
  if (!state.paradeWhistleUnlocked) {
    return { state, changed: false, paradeActive: false, reason: 'locked' };
  }
  if (!state.paradeActive && state.securedIds.length === 0) {
    return { state, changed: false, paradeActive: false, reason: 'no_secured_qqs' };
  }
  const nextActive = !state.paradeActive;
  return {
    state: {
      ...state,
      paradeActive: nextActive,
    },
    changed: true,
    paradeActive: nextActive,
  };
}

export const PENGUIN_ICE_CREAM_FLAVORS = [
  'Aurora Mint Cone',
  'Glacier Berry Swirl',
  'Solar Vanilla Sundae',
] as const;

export type PenguinIceCreamFlavor = (typeof PENGUIN_ICE_CREAM_FLAVORS)[number];

/**
 * Applies a refreshing ice-cream treat served by Chef Pippin at Frostglen's Penguin Kiosk:
 * restores +1 Heart (up to maxHearts), grants 12s Swift Paws sugar-rush sprint,
 * wraps the Keeper in 12s Aegis Frost Shield, and awards +50 score!
 */
export function applyPenguinIceCreamTreat(
  state: GameRulesState,
  flavorIndex = 0,
): {
  state: GameRulesState;
  flavor: PenguinIceCreamFlavor;
  healed: boolean;
  refillStamina: boolean;
} {
  const safeIdx =
    ((Math.floor(flavorIndex) % PENGUIN_ICE_CREAM_FLAVORS.length) +
      PENGUIN_ICE_CREAM_FLAVORS.length) %
    PENGUIN_ICE_CREAM_FLAVORS.length;
  const flavor = PENGUIN_ICE_CREAM_FLAVORS[safeIdx];
  const nextHearts = Math.min(state.maxHearts, state.hearts + 1);
  return {
    state: {
      ...state,
      hearts: nextHearts,
      score: state.score + 50,
      activeBuffs: {
        ...state.activeBuffs,
        swiftPawsSec: Math.max(state.activeBuffs.swiftPawsSec, 12),
        hazardWardSec: Math.max(state.activeBuffs.hazardWardSec, 12),
      },
    },
    flavor,
    healed: nextHearts > state.hearts,
    refillStamina: true,
  };
}
