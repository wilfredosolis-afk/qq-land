/**
 * Unified pure side-quest state engine for QQ Land.
 * Zero Three.js or DOM dependencies — bridges existing Riverside Cottage & Otter Feast favors
 * with upcoming Sunspire Dunes (Phase 2B) and Chef Pippin Frostglen (Phase 2C) quests,
 * with clean serializable snapshots for PeerJS Co-op and Roblox DataStore/RemoteEvents.
 */

import type { ShopCurrency } from './shopCatalog';

export type SideQuestBiome =
  | 'sanctuary_meadow'
  | 'crystal_creek'
  | 'frostglen_hollow'
  | 'sunspire_dunes';

export type SideQuestStatus = 'available' | 'active' | 'ready_to_turn_in' | 'completed';

export interface SideQuestObjectiveDef {
  readonly id: string;
  readonly label: string;
  readonly targetCount: number;
}

export interface SideQuestRewardDef {
  readonly score: number;
  readonly currency?: { readonly kind: ShopCurrency; readonly amount: number };
  readonly sanctuaryDecorationId?: string;
  readonly unlockCosmeticId?: string;
  readonly unlockFeatureId?: string;
}

export interface SideQuestDef {
  readonly id: string;
  readonly biome: SideQuestBiome;
  readonly giverId: string;
  readonly title: string;
  readonly summary: string;
  readonly objectives: readonly SideQuestObjectiveDef[];
  readonly reward: SideQuestRewardDef;
}

export interface SideQuestProgress {
  id: string;
  status: SideQuestStatus;
  counts: Record<string, number>;
  acceptedAtSec?: number;
  completedAtSec?: number;
}

export interface SideQuestState {
  quests: Record<string, SideQuestProgress>;
}

export interface CoopSideQuestEntry {
  id: string;
  status: SideQuestStatus;
  counts: Record<string, number>;
}

export interface CompleteQuestResult {
  state: SideQuestState;
  completed: boolean;
  reward?: SideQuestRewardDef;
}

export const SIDE_QUEST_DEFINITIONS: readonly SideQuestDef[] = [
  // --- Existing V.1 Riverside & Otter Family Favors ---
  {
    id: 'otter_salmon_feast',
    biome: 'crystal_creek',
    giverId: 'otter_family',
    title: 'Silver Salmon Dinner Feast',
    summary: 'Catch the shimmering Silver King Salmon in Crystal Creek and bring it to the Otter Cottage.',
    objectives: [{ id: 'deliver_salmon', label: 'Offer Silver King Salmon', targetCount: 1 }],
    reward: {
      score: 180,
      currency: { kind: 'sun_tokens', amount: 30 },
      unlockFeatureId: 'parade_whistle',
    },
  },
  {
    id: 'puffer_apothecary',
    biome: 'crystal_creek',
    giverId: 'puffer_apothecary',
    title: 'Dr. Pip’s Moonpetal Tea',
    summary: 'Gather a glowing Moonpetal Lily along Crystal Creek for Dr. Pip.',
    objectives: [{ id: 'deliver_moonpetal', label: 'Deliver Moonpetal Lily', targetCount: 1 }],
    reward: {
      score: 160,
      currency: { kind: 'sun_tokens', amount: 25 },
      sanctuaryDecorationId: 'arch_sunburst_crown',
    },
  },
  {
    id: 'croc_workshop',
    biome: 'crystal_creek',
    giverId: 'croc_workshop',
    title: 'Master Crag’s Rare Showcase',
    summary: 'Visit Master Crag while traveling with a Rare, Legendary, or Divine QQ.',
    objectives: [{ id: 'show_rare_qq', label: 'Show a Rare+ QQ', targetCount: 1 }],
    reward: {
      score: 160,
      currency: { kind: 'sun_tokens', amount: 25 },
      sanctuaryDecorationId: 'deco_obelisk_lanterns',
    },
  },
  {
    id: 'cat_conservatory',
    biome: 'crystal_creek',
    giverId: 'cat_conservatory',
    title: 'Mochi’s Sunbell Garland',
    summary: 'Find a bright Sunbell Blossom by the riverbanks for Mochi.',
    objectives: [{ id: 'deliver_sunbell', label: 'Deliver Sunbell Blossom', targetCount: 1 }],
    reward: {
      score: 160,
      currency: { kind: 'sun_tokens', amount: 25 },
      sanctuaryDecorationId: 'ziggurat_plinth_mosaic',
    },
  },

  // --- Phase 2B: Sunspire Dunes Desert Shop QQ Quest ---
  {
    id: 'oasis_sunfire_dates',
    biome: 'sunspire_dunes',
    giverId: 'oasis_bazaar',
    title: 'Sunfire Dates for the Oasis Bazaar',
    summary: 'Collect 3 golden Sunfire Dates hidden around Sunspire Dunes and bring them to the Oasis Merchant.',
    objectives: [{ id: 'gather_sunfire_dates', label: 'Gather Sunfire Dates', targetCount: 3 }],
    reward: {
      score: 220,
      currency: { kind: 'sun_tokens', amount: 50 },
      sanctuaryDecorationId: 'sunspire_oasis_lantern',
    },
  },

  // --- Phase 2C: Chef Pippin's Frostglen Ice Cream Quest ---
  {
    id: 'pippin_frostberry_scoop',
    biome: 'frostglen_hollow',
    giverId: 'pippin_frost_scoops',
    title: 'Chef Pippin’s Frostberry Special',
    summary: 'Gather 3 Frostberries in Frostglen Snowfields and deliver a fresh scoop to the Polar Bear.',
    objectives: [
      { id: 'gather_frostberries', label: 'Gather Frostberries', targetCount: 3 },
      { id: 'deliver_polar_scoop', label: 'Deliver Scoop to Polar Bear', targetCount: 1 },
    ],
    reward: {
      score: 220,
      currency: { kind: 'sun_tokens', amount: 45 },
      sanctuaryDecorationId: 'frostglen_ice_fountain',
    },
  },
] as const;

export function getSideQuestDef(
  questId: string,
  defs: readonly SideQuestDef[] = SIDE_QUEST_DEFINITIONS,
): SideQuestDef | undefined {
  return defs.find((q) => q.id === questId);
}

export function createInitialSideQuestState(
  defs: readonly SideQuestDef[] = SIDE_QUEST_DEFINITIONS,
): SideQuestState {
  const quests: Record<string, SideQuestProgress> = {};
  for (const def of defs) {
    const counts: Record<string, number> = {};
    for (const obj of def.objectives) {
      counts[obj.id] = 0;
    }
    quests[def.id] = {
      id: def.id,
      status: 'available',
      counts,
    };
  }
  return { quests };
}

function areAllObjectivesMet(def: SideQuestDef, counts: Record<string, number>): boolean {
  return def.objectives.every((obj) => (counts[obj.id] ?? 0) >= obj.targetCount);
}

export function acceptQuest(
  state: SideQuestState,
  questId: string,
  elapsedSec = 0,
  defs: readonly SideQuestDef[] = SIDE_QUEST_DEFINITIONS,
): SideQuestState {
  const def = getSideQuestDef(questId, defs);
  if (!def) return state;
  const existing = state.quests[questId];
  if (existing && existing.status !== 'available') {
    return state;
  }
  const counts: Record<string, number> = existing ? { ...existing.counts } : {};
  for (const obj of def.objectives) {
    if (typeof counts[obj.id] !== 'number') counts[obj.id] = 0;
  }
  const nextStatus: SideQuestStatus = areAllObjectivesMet(def, counts)
    ? 'ready_to_turn_in'
    : 'active';

  return {
    quests: {
      ...state.quests,
      [questId]: {
        id: questId,
        status: nextStatus,
        counts,
        acceptedAtSec: elapsedSec,
      },
    },
  };
}

export function advanceQuestProgress(
  state: SideQuestState,
  questId: string,
  objectiveId: string,
  delta = 1,
  defs: readonly SideQuestDef[] = SIDE_QUEST_DEFINITIONS,
): SideQuestState {
  const def = getSideQuestDef(questId, defs);
  if (!def) return state;
  const objDef = def.objectives.find((o) => o.id === objectiveId);
  if (!objDef) return state;

  const current = state.quests[questId];
  if (!current || current.status === 'completed') return state;

  const safeDelta = Math.max(0, Math.floor(delta));
  if (safeDelta <= 0) return state;

  const nextCounts: Record<string, number> = {
    ...current.counts,
    [objectiveId]: Math.min(objDef.targetCount, (current.counts[objectiveId] ?? 0) + safeDelta),
  };

  // Allow advancing an available quest (auto-activates it) or active quest smoothly
  const nextStatus: SideQuestStatus = areAllObjectivesMet(def, nextCounts)
    ? 'ready_to_turn_in'
    : 'active';

  return {
    quests: {
      ...state.quests,
      [questId]: {
        ...current,
        status: nextStatus,
        counts: nextCounts,
      },
    },
  };
}

export function isQuestReadyToTurnIn(
  state: SideQuestState,
  questId: string,
  defs: readonly SideQuestDef[] = SIDE_QUEST_DEFINITIONS,
): boolean {
  const def = getSideQuestDef(questId, defs);
  const progress = state.quests[questId];
  if (!def || !progress || progress.status === 'completed') return false;
  return areAllObjectivesMet(def, progress.counts);
}

export function completeQuest(
  state: SideQuestState,
  questId: string,
  elapsedSec = 0,
  defs: readonly SideQuestDef[] = SIDE_QUEST_DEFINITIONS,
): CompleteQuestResult {
  const def = getSideQuestDef(questId, defs);
  const progress = state.quests[questId];
  if (!def || !progress || progress.status === 'completed') {
    return { state, completed: false };
  }
  if (!areAllObjectivesMet(def, progress.counts)) {
    return { state, completed: false };
  }

  return {
    state: {
      quests: {
        ...state.quests,
        [questId]: {
          ...progress,
          status: 'completed',
          completedAtSec: elapsedSec,
        },
      },
    },
    completed: true,
    reward: def.reward,
  };
}

/**
 * Synchronizes legacy V.1 cottage & Otter Feast completion flags into the unified SideQuestState.
 */
export function syncLegacyCottageQuestsIntoState(
  state: SideQuestState,
  completedCottageIds: readonly string[],
  otterFeastCompleted: boolean,
  defs: readonly SideQuestDef[] = SIDE_QUEST_DEFINITIONS,
): SideQuestState {
  const doneIds = new Set<string>(completedCottageIds);
  if (otterFeastCompleted) doneIds.add('otter_salmon_feast');

  let changed = false;
  const nextQuests: Record<string, SideQuestProgress> = { ...state.quests };
  for (const id of doneIds) {
    const def = getSideQuestDef(id, defs);
    if (!def) continue;
    const prev = nextQuests[id];
    if (prev && prev.status === 'completed') continue;
    const fullCounts: Record<string, number> = {};
    for (const obj of def.objectives) {
      fullCounts[obj.id] = obj.targetCount;
    }
    nextQuests[id] = {
      id,
      status: 'completed',
      counts: fullCounts,
      acceptedAtSec: prev?.acceptedAtSec ?? 0,
      completedAtSec: prev?.completedAtSec ?? 0,
    };
    changed = true;
  }
  return changed ? { quests: nextQuests } : state;
}

export function toCoopSideQuestSnapshot(state: SideQuestState): CoopSideQuestEntry[] {
  return Object.values(state.quests).map((q) => ({
    id: q.id,
    status: q.status,
    counts: { ...q.counts },
  }));
}

export function applyCoopSideQuestSnapshot(
  state: SideQuestState,
  snapshot: readonly CoopSideQuestEntry[],
  defs: readonly SideQuestDef[] = SIDE_QUEST_DEFINITIONS,
): SideQuestState {
  const nextQuests: Record<string, SideQuestProgress> = { ...state.quests };
  for (const entry of snapshot) {
    const def = getSideQuestDef(entry.id, defs);
    if (!def) continue;
    const sanitizedCounts: Record<string, number> = {};
    for (const obj of def.objectives) {
      const raw = entry.counts[obj.id];
      sanitizedCounts[obj.id] =
        typeof raw === 'number' && Number.isFinite(raw)
          ? Math.max(0, Math.min(obj.targetCount, Math.floor(raw)))
          : 0;
    }
    nextQuests[entry.id] = {
      id: entry.id,
      status: entry.status,
      counts: sanitizedCounts,
      acceptedAtSec: nextQuests[entry.id]?.acceptedAtSec,
      completedAtSec: nextQuests[entry.id]?.completedAtSec,
    };
  }
  return { quests: nextQuests };
}
