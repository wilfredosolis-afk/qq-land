import type { DivineFinish, QQArchetype, QQCreature } from './types';

export const TROPHY_ALMANAC_STORAGE_KEY = 'qq-land-trophy-almanac-v1';
export const MAX_SEED_HISTORY = 8;
export const SPEED_KEEPER_THRESHOLD_SEC = 480; // 8 minutes

export const ALL_SPECIES_ARCHETYPES: readonly QQArchetype[] = [
  'fox_sprig',
  'cloud_puff',
  'crystal_owl',
  'moss_turtle',
  'star_fawn',
  'celestial_wyrm',
  'divine_phoenix',
  'hero_otter',
  'qq_cat',
  'qq_puffer',
  'qq_crocodile',
  'qq_axolotl',
  'qq_red_panda',
  'qq_octopus',
  'qq_koala',
  'qq_polar_bear',
  'qq_snake',
  'qq_crystal_bat',
  'qq_glow_gecko',
  'qq_amethyst_pangolin',
] as const;

export const CAVERN_SPECIES_ARCHETYPES: readonly QQArchetype[] = [
  'qq_crystal_bat',
  'qq_glow_gecko',
  'qq_amethyst_pangolin',
] as const;

export const TOTAL_SPECIES_COUNT = ALL_SPECIES_ARCHETYPES.length;

export const ALL_DIVINE_FINISHES: readonly DivineFinish[] = [
  'gold',
  'silver',
  'bronze',
  'fire',
  'rainbow',
] as const;

export type TrophyBadgeId =
  | 'first_friend'
  | 'shiny_spotter'
  | 'prism_master'
  | 'species_master'
  | 'valley_champion'
  | 'speed_keeper'
  | 'grotto_explorer';

export interface SeedHistoryEntry {
  seed: string;
  bestCollected: number;
  totalQQs: number;
  bestScore: number;
  bestTimeSec: number | null;
  completed: boolean;
  favorite: boolean;
  lastPlayedAtMs: number;
}

export interface TrophyAlmanacData {
  version: 1;
  discoveredSpecies: QQArchetype[];
  discoveredFinishes: DivineFinish[];
  completedRuns: number;
  bestTimeSec: number | null;
  bestScore: number;
  totalQQsCollected: number;
  seedHistory: SeedHistoryEntry[];
}

export interface TrophyBadgeDef {
  id: TrophyBadgeId;
  accentHex: string;
  check: (data: TrophyAlmanacData) => boolean;
}

export const TROPHY_BADGE_DEFS: readonly TrophyBadgeDef[] = [
  {
    id: 'first_friend',
    accentHex: '#6ee7b7',
    check: (d) => d.totalQQsCollected >= 1 || d.discoveredSpecies.length >= 1,
  },
  {
    id: 'shiny_spotter',
    accentHex: '#facc15',
    check: (d) => d.discoveredFinishes.length >= 1,
  },
  {
    id: 'prism_master',
    accentHex: '#e879f9',
    check: (d) => ALL_DIVINE_FINISHES.every((f) => d.discoveredFinishes.includes(f)),
  },
  {
    id: 'species_master',
    accentHex: '#38bdf8',
    check: (d) => d.discoveredSpecies.length >= TOTAL_SPECIES_COUNT,
  },
  {
    id: 'valley_champion',
    accentHex: '#fbbf24',
    check: (d) => d.completedRuns >= 1,
  },
  {
    id: 'speed_keeper',
    accentHex: '#fb923c',
    check: (d) => d.bestTimeSec !== null && d.bestTimeSec <= SPEED_KEEPER_THRESHOLD_SEC,
  },
  {
    id: 'grotto_explorer',
    accentHex: '#c084fc',
    check: (d) => CAVERN_SPECIES_ARCHETYPES.some((s) => d.discoveredSpecies.includes(s)),
  },
] as const;

const VALID_SPECIES_SET = new Set<string>(ALL_SPECIES_ARCHETYPES);
const VALID_FINISH_SET = new Set<string>(ALL_DIVINE_FINISHES);

export function createEmptyTrophyAlmanac(): TrophyAlmanacData {
  return {
    version: 1,
    discoveredSpecies: [],
    discoveredFinishes: [],
    completedRuns: 0,
    bestTimeSec: null,
    bestScore: 0,
    totalQQsCollected: 0,
    seedHistory: [],
  };
}

export function normalizeSeedCode(seed: string): string {
  return seed.trim().toUpperCase();
}

export function sortAndCapSeedHistory(
  entries: readonly SeedHistoryEntry[],
  maxEntries = MAX_SEED_HISTORY,
): SeedHistoryEntry[] {
  const bySeed = new Map<string, SeedHistoryEntry>();
  for (const raw of entries) {
    const cleanSeed = normalizeSeedCode(raw.seed);
    if (!cleanSeed) continue;
    const prev = bySeed.get(cleanSeed);
    if (!prev) {
      bySeed.set(cleanSeed, { ...raw, seed: cleanSeed });
    } else {
      const mergedBestTime =
        prev.bestTimeSec !== null && raw.bestTimeSec !== null
          ? Math.min(prev.bestTimeSec, raw.bestTimeSec)
          : prev.bestTimeSec ?? raw.bestTimeSec;
      bySeed.set(cleanSeed, {
        seed: cleanSeed,
        bestCollected: Math.max(prev.bestCollected, raw.bestCollected),
        totalQQs: Math.max(prev.totalQQs, raw.totalQQs),
        bestScore: Math.max(prev.bestScore, raw.bestScore),
        bestTimeSec: mergedBestTime,
        completed: prev.completed || raw.completed,
        favorite: prev.favorite || raw.favorite,
        lastPlayedAtMs: Math.max(prev.lastPlayedAtMs, raw.lastPlayedAtMs),
      });
    }
  }

  const favorites: SeedHistoryEntry[] = [];
  const regular: SeedHistoryEntry[] = [];
  for (const entry of bySeed.values()) {
    if (entry.favorite) {
      favorites.push(entry);
    } else {
      regular.push(entry);
    }
  }

  favorites.sort((a, b) => b.lastPlayedAtMs - a.lastPlayedAtMs);
  regular.sort((a, b) => b.lastPlayedAtMs - a.lastPlayedAtMs);

  const regularLimit = Math.max(0, maxEntries - favorites.length);
  return [...favorites, ...regular.slice(0, regularLimit)];
}

export function recordSeedVisitedInAlmanac(
  data: TrophyAlmanacData,
  seed: string,
  totalQQs: number,
  nowMs = Date.now(),
): TrophyAlmanacData {
  const cleanSeed = normalizeSeedCode(seed);
  if (!cleanSeed) return data;

  const safeTotal = Math.max(1, Math.floor(totalQQs));
  const existing = data.seedHistory.find((e) => e.seed === cleanSeed);
  const updatedEntry: SeedHistoryEntry = existing
    ? {
        ...existing,
        totalQQs: Math.max(existing.totalQQs, safeTotal),
        lastPlayedAtMs: Math.max(existing.lastPlayedAtMs, nowMs),
      }
    : {
        seed: cleanSeed,
        bestCollected: 0,
        totalQQs: safeTotal,
        bestScore: 0,
        bestTimeSec: null,
        completed: false,
        favorite: false,
        lastPlayedAtMs: nowMs,
      };

  const nextHistory = sortAndCapSeedHistory([
    updatedEntry,
    ...data.seedHistory.filter((e) => e.seed !== cleanSeed),
  ]);

  return {
    ...data,
    seedHistory: nextHistory,
  };
}

export function recordQQDiscoveryInAlmanac(
  data: TrophyAlmanacData,
  qq: { dna: Pick<QQCreature['dna'], 'archetype' | 'divineFinish'> },
  seed: string,
  currentCollected: number,
  totalQQs: number,
  currentScore: number,
  nowMs = Date.now(),
): TrophyAlmanacData {
  const archetype = qq.dna.archetype;
  const discoveredSpecies =
    VALID_SPECIES_SET.has(archetype) && !data.discoveredSpecies.includes(archetype)
      ? [...data.discoveredSpecies, archetype]
      : data.discoveredSpecies;

  const finish = qq.dna.divineFinish;
  const discoveredFinishes =
    finish && VALID_FINISH_SET.has(finish) && !data.discoveredFinishes.includes(finish)
      ? [...data.discoveredFinishes, finish]
      : data.discoveredFinishes;

  const safeScore = Math.max(0, Math.floor(currentScore));
  const safeCollected = Math.max(0, Math.floor(currentCollected));
  const safeTotal = Math.max(1, Math.floor(totalQQs));

  const cleanSeed = normalizeSeedCode(seed);
  let nextHistory = data.seedHistory;
  if (cleanSeed) {
    const existing = data.seedHistory.find((e) => e.seed === cleanSeed);
    const updatedEntry: SeedHistoryEntry = existing
      ? {
          ...existing,
          bestCollected: Math.max(existing.bestCollected, safeCollected),
          totalQQs: Math.max(existing.totalQQs, safeTotal),
          bestScore: Math.max(existing.bestScore, safeScore),
          lastPlayedAtMs: Math.max(existing.lastPlayedAtMs, nowMs),
        }
      : {
          seed: cleanSeed,
          bestCollected: safeCollected,
          totalQQs: safeTotal,
          bestScore: safeScore,
          bestTimeSec: null,
          completed: false,
          favorite: false,
          lastPlayedAtMs: nowMs,
        };

    nextHistory = sortAndCapSeedHistory([
      updatedEntry,
      ...data.seedHistory.filter((e) => e.seed !== cleanSeed),
    ]);
  }

  return {
    ...data,
    discoveredSpecies,
    discoveredFinishes,
    bestScore: Math.max(data.bestScore, safeScore),
    totalQQsCollected: data.totalQQsCollected + 1,
    seedHistory: nextHistory,
  };
}

export function recordRunCompletionInAlmanac(
  data: TrophyAlmanacData,
  summary: {
    seed: string;
    elapsedSec: number;
    score: number;
    collectedCount: number;
    totalQQs: number;
    nowMs?: number;
  },
): TrophyAlmanacData {
  const nowMs = summary.nowMs ?? Date.now();
  const safeElapsed =
    Number.isFinite(summary.elapsedSec) && summary.elapsedSec > 0
      ? Math.round(summary.elapsedSec)
      : null;
  const safeScore = Math.max(0, Math.floor(summary.score));
  const safeCollected = Math.max(0, Math.floor(summary.collectedCount));
  const safeTotal = Math.max(1, Math.floor(summary.totalQQs));

  const bestTimeSec =
    safeElapsed === null
      ? data.bestTimeSec
      : data.bestTimeSec === null
        ? safeElapsed
        : Math.min(data.bestTimeSec, safeElapsed);

  const cleanSeed = normalizeSeedCode(summary.seed);
  let nextHistory = data.seedHistory;
  if (cleanSeed) {
    const existing = data.seedHistory.find((e) => e.seed === cleanSeed);
    const seedBestTime =
      safeElapsed === null
        ? existing?.bestTimeSec ?? null
        : existing?.bestTimeSec != null
          ? Math.min(existing.bestTimeSec, safeElapsed)
          : safeElapsed;

    const updatedEntry: SeedHistoryEntry = existing
      ? {
          ...existing,
          bestCollected: Math.max(existing.bestCollected, safeCollected),
          totalQQs: Math.max(existing.totalQQs, safeTotal),
          bestScore: Math.max(existing.bestScore, safeScore),
          bestTimeSec: seedBestTime,
          completed: true,
          lastPlayedAtMs: Math.max(existing.lastPlayedAtMs, nowMs),
        }
      : {
          seed: cleanSeed,
          bestCollected: safeCollected,
          totalQQs: safeTotal,
          bestScore: safeScore,
          bestTimeSec: seedBestTime,
          completed: true,
          favorite: false,
          lastPlayedAtMs: nowMs,
        };

    nextHistory = sortAndCapSeedHistory([
      updatedEntry,
      ...data.seedHistory.filter((e) => e.seed !== cleanSeed),
    ]);
  }

  return {
    ...data,
    completedRuns: data.completedRuns + 1,
    bestTimeSec,
    bestScore: Math.max(data.bestScore, safeScore),
    seedHistory: nextHistory,
  };
}

export function toggleFavoriteSeedInAlmanac(
  data: TrophyAlmanacData,
  seed: string,
  totalQQs = TOTAL_SPECIES_COUNT,
  nowMs = Date.now(),
): TrophyAlmanacData {
  const cleanSeed = normalizeSeedCode(seed);
  if (!cleanSeed) return data;

  const existing = data.seedHistory.find((e) => e.seed === cleanSeed);
  const updatedEntry: SeedHistoryEntry = existing
    ? {
        ...existing,
        favorite: !existing.favorite,
      }
    : {
        seed: cleanSeed,
        bestCollected: 0,
        totalQQs: Math.max(1, Math.floor(totalQQs)),
        bestScore: 0,
        bestTimeSec: null,
        completed: false,
        favorite: true,
        lastPlayedAtMs: nowMs,
      };

  const nextHistory = sortAndCapSeedHistory([
    updatedEntry,
    ...data.seedHistory.filter((e) => e.seed !== cleanSeed),
  ]);

  return {
    ...data,
    seedHistory: nextHistory,
  };
}

export function evaluateEarnedBadges(data: TrophyAlmanacData): TrophyBadgeId[] {
  const earned: TrophyBadgeId[] = [];
  for (const def of TROPHY_BADGE_DEFS) {
    if (def.check(data)) {
      earned.push(def.id);
    }
  }
  return earned;
}

export function formatBestTime(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec) || sec <= 0) return '—';
  const rounded = Math.max(1, Math.round(sec));
  const mins = Math.floor(rounded / 60);
  const rem = rounded % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export function parseTrophyAlmanac(raw: string | null | undefined): TrophyAlmanacData {
  if (!raw || typeof raw !== 'string') {
    return createEmptyTrophyAlmanac();
  }
  try {
    const parsed = JSON.parse(raw) as Partial<TrophyAlmanacData> | null;
    if (!parsed || typeof parsed !== 'object') {
      return createEmptyTrophyAlmanac();
    }

    const discoveredSpecies: QQArchetype[] = [];
    if (Array.isArray(parsed.discoveredSpecies)) {
      for (const s of parsed.discoveredSpecies) {
        if (
          typeof s === 'string' &&
          VALID_SPECIES_SET.has(s) &&
          !discoveredSpecies.includes(s as QQArchetype)
        ) {
          discoveredSpecies.push(s as QQArchetype);
        }
      }
    }

    const discoveredFinishes: DivineFinish[] = [];
    if (Array.isArray(parsed.discoveredFinishes)) {
      for (const f of parsed.discoveredFinishes) {
        if (
          typeof f === 'string' &&
          VALID_FINISH_SET.has(f) &&
          !discoveredFinishes.includes(f as DivineFinish)
        ) {
          discoveredFinishes.push(f as DivineFinish);
        }
      }
    }

    const completedRuns =
      typeof parsed.completedRuns === 'number' &&
      Number.isFinite(parsed.completedRuns) &&
      parsed.completedRuns > 0
        ? Math.floor(parsed.completedRuns)
        : 0;

    const bestTimeSec =
      typeof parsed.bestTimeSec === 'number' &&
      Number.isFinite(parsed.bestTimeSec) &&
      parsed.bestTimeSec > 0
        ? Math.round(parsed.bestTimeSec)
        : null;

    const bestScore =
      typeof parsed.bestScore === 'number' &&
      Number.isFinite(parsed.bestScore) &&
      parsed.bestScore > 0
        ? Math.floor(parsed.bestScore)
        : 0;

    const totalQQsCollected =
      typeof parsed.totalQQsCollected === 'number' &&
      Number.isFinite(parsed.totalQQsCollected) &&
      parsed.totalQQsCollected > 0
        ? Math.floor(parsed.totalQQsCollected)
        : 0;

    const rawHistory: SeedHistoryEntry[] = [];
    if (Array.isArray(parsed.seedHistory)) {
      for (const item of parsed.seedHistory) {
        if (!item || typeof item !== 'object' || typeof item.seed !== 'string') continue;
        const cleanSeed = normalizeSeedCode(item.seed);
        if (!cleanSeed) continue;
        rawHistory.push({
          seed: cleanSeed,
          bestCollected:
            typeof item.bestCollected === 'number' && Number.isFinite(item.bestCollected)
              ? Math.max(0, Math.floor(item.bestCollected))
              : 0,
          totalQQs:
            typeof item.totalQQs === 'number' && Number.isFinite(item.totalQQs)
              ? Math.max(1, Math.floor(item.totalQQs))
              : TOTAL_SPECIES_COUNT,
          bestScore:
            typeof item.bestScore === 'number' && Number.isFinite(item.bestScore)
              ? Math.max(0, Math.floor(item.bestScore))
              : 0,
          bestTimeSec:
            typeof item.bestTimeSec === 'number' &&
            Number.isFinite(item.bestTimeSec) &&
            item.bestTimeSec > 0
              ? Math.round(item.bestTimeSec)
              : null,
          completed: Boolean(item.completed),
          favorite: Boolean(item.favorite),
          lastPlayedAtMs:
            typeof item.lastPlayedAtMs === 'number' && Number.isFinite(item.lastPlayedAtMs)
              ? Math.max(0, Math.floor(item.lastPlayedAtMs))
              : 0,
        });
      }
    }

    return {
      version: 1,
      discoveredSpecies,
      discoveredFinishes,
      completedRuns,
      bestTimeSec,
      bestScore,
      totalQQsCollected,
      seedHistory: sortAndCapSeedHistory(rawHistory),
    };
  } catch {
    return createEmptyTrophyAlmanac();
  }
}

export function loadTrophyAlmanac(): TrophyAlmanacData {
  try {
    if (typeof localStorage === 'undefined') return createEmptyTrophyAlmanac();
    return parseTrophyAlmanac(localStorage.getItem(TROPHY_ALMANAC_STORAGE_KEY));
  } catch {
    return createEmptyTrophyAlmanac();
  }
}

export function persistTrophyAlmanac(data: TrophyAlmanacData): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(TROPHY_ALMANAC_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
