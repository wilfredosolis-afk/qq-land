import type { GameRulesState } from './rules';
import type { GameMode, TimeOfDay } from './types';

export const SAVED_RUN_STORAGE_KEY = 'qq-land-saved-run-v1';
export const GAME_MODE_STORAGE_KEY = 'qq-land-game-mode-v1';
export const ONBOARDING_DISMISSED_STORAGE_KEY = 'qq-land-onboarding-dismissed-v1';

export interface SavedResourceState {
  id: string;
  collected: boolean;
  buried: boolean;
}

export interface SavedRunData {
  version: 1;
  savedAtMs: number;
  seed: string;
  gameMode: GameMode;
  timeOfDay: TimeOfDay;
  elapsedSec: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  rules: GameRulesState;
  openedPropIds: string[];
  beckonedQQIds: string[];
  resources: SavedResourceState[];
  fieldShrineCooldowns: number[];
  partyActive: boolean;
  totalQQs: number;
  inCavern?: boolean;
  cavernVisited?: boolean;
}

export interface SavedRunSummary {
  seed: string;
  gameMode: GameMode;
  timeOfDay: TimeOfDay;
  collectedCount: number;
  securedCount: number;
  totalQQs: number;
  elapsedSec: number;
  savedAtMs: number;
  partyActive: boolean;
}

export type OnboardingStepId = 'find_otter' | 'bank_campfire' | 'follow_fireflies';

export interface OnboardingGuideState {
  visible: boolean;
  stepId: OnboardingStepId | null;
  stepNumber: 1 | 2 | 3;
  totalSteps: 3;
}

const VALID_TIME_OF_DAY: ReadonlySet<string> = new Set([
  'golden_hour',
  'sunlit_noon',
  'starlit_dusk',
]);

const VALID_GAME_MODE: ReadonlySet<string> = new Set(['classic', 'cozy']);

export function isValidGameMode(v: unknown): v is GameMode {
  return typeof v === 'string' && VALID_GAME_MODE.has(v);
}

export function loadPreferredGameMode(): GameMode {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const saved = window.localStorage.getItem(GAME_MODE_STORAGE_KEY);
      if (isValidGameMode(saved)) return saved;
    } catch {
      // Ignore storage access errors
    }
  }
  return 'classic';
}

export function savePreferredGameMode(mode: GameMode): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(GAME_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage access errors
    }
  }
}

export function loadOnboardingDismissed(): boolean {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      return window.localStorage.getItem(ONBOARDING_DISMISSED_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }
  return false;
}

export function saveOnboardingDismissed(dismissed: boolean): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      if (dismissed) {
        window.localStorage.setItem(ONBOARDING_DISMISSED_STORAGE_KEY, '1');
      } else {
        window.localStorage.removeItem(ONBOARDING_DISMISSED_STORAGE_KEY);
      }
    } catch {
      // Ignore storage access errors
    }
  }
}

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((item) => typeof item === 'string');
}

/**
 * Defensively validates and parses serialized SavedRunData JSON so corrupted,
 * outdated, or defeated (0-heart) saves can never crash the game on load.
 */
export function parseSavedRun(raw: string | null): SavedRunData | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>;
    if (!obj || typeof obj !== 'object') return null;
    if (obj.version !== 1) return null;
    if (typeof obj.seed !== 'string' || obj.seed.trim().length < 2) return null;
    if (!isValidGameMode(obj.gameMode)) return null;
    if (typeof obj.timeOfDay !== 'string' || !VALID_TIME_OF_DAY.has(obj.timeOfDay)) return null;
    if (
      typeof obj.elapsedSec !== 'number' ||
      !Number.isFinite(obj.elapsedSec) ||
      obj.elapsedSec < 0
    ) {
      return null;
    }
    if (
      typeof obj.playerX !== 'number' ||
      !Number.isFinite(obj.playerX) ||
      typeof obj.playerZ !== 'number' ||
      !Number.isFinite(obj.playerZ) ||
      typeof obj.playerYaw !== 'number' ||
      !Number.isFinite(obj.playerYaw)
    ) {
      return null;
    }

    const rules = obj.rules as Partial<GameRulesState> | undefined;
    if (!rules || typeof rules !== 'object') return null;
    if (typeof rules.hearts !== 'number' || !Number.isFinite(rules.hearts) || rules.hearts <= 0) {
      return null;
    }
    if (!isStringArray(rules.collectedIds) || !isStringArray(rules.securedIds)) {
      return null;
    }
    if (!isStringArray(rules.carryingIds)) return null;

    const openedPropIds = isStringArray(obj.openedPropIds) ? obj.openedPropIds : [];
    const beckonedQQIds = isStringArray(obj.beckonedQQIds) ? obj.beckonedQQIds : [];
    const resources: SavedResourceState[] = Array.isArray(obj.resources)
      ? obj.resources
          .filter(
            (r): r is SavedResourceState =>
              Boolean(r) &&
              typeof r === 'object' &&
              typeof (r as SavedResourceState).id === 'string' &&
              typeof (r as SavedResourceState).collected === 'boolean' &&
              typeof (r as SavedResourceState).buried === 'boolean',
          )
          .map((r) => ({ id: r.id, collected: r.collected, buried: r.buried }))
      : [];
    const fieldShrineCooldowns = Array.isArray(obj.fieldShrineCooldowns)
      ? obj.fieldShrineCooldowns.map((n) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : 0))
      : [];
    const totalQQs =
      typeof obj.totalQQs === 'number' && Number.isFinite(obj.totalQQs) && obj.totalQQs > 0
        ? Math.round(obj.totalQQs)
        : 17;

    return {
      version: 1,
      savedAtMs:
        typeof obj.savedAtMs === 'number' && Number.isFinite(obj.savedAtMs)
          ? obj.savedAtMs
          : Date.now(),
      seed: obj.seed.trim(),
      gameMode: obj.gameMode,
      timeOfDay: obj.timeOfDay as TimeOfDay,
      elapsedSec: obj.elapsedSec,
      playerX: obj.playerX,
      playerZ: obj.playerZ,
      playerYaw: obj.playerYaw,
      rules: rules as GameRulesState,
      openedPropIds,
      beckonedQQIds,
      resources,
      fieldShrineCooldowns,
      partyActive: Boolean(obj.partyActive),
      totalQQs,
    };
  } catch {
    return null;
  }
}

export function summarizeSavedRun(save: SavedRunData): SavedRunSummary {
  return {
    seed: save.seed,
    gameMode: save.gameMode,
    timeOfDay: save.timeOfDay,
    collectedCount: save.rules.collectedIds.length,
    securedCount: save.rules.securedIds.length,
    totalQQs: save.totalQQs,
    elapsedSec: save.elapsedSec,
    savedAtMs: save.savedAtMs,
    partyActive: save.partyActive,
  };
}

export function loadSavedRun(): SavedRunData | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    return parseSavedRun(window.localStorage.getItem(SAVED_RUN_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function loadSavedRunSummary(): SavedRunSummary | null {
  const save = loadSavedRun();
  return save ? summarizeSavedRun(save) : null;
}

export function persistSavedRun(data: SavedRunData): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(SAVED_RUN_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedRun(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(SAVED_RUN_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Evaluates the optional 3-step First-Minute Onboarding Mini-Guide:
 * 1. Find & befriend Rippletide the Hero Otter nearby
 * 2. Walk back to the glowing Sanctuary Campfire to keep your QQ safe
 * 3. Stand still for 3 seconds to follow golden fireflies (or open the Bag for riddles)
 * Automatically retires once the player has collected 2+ QQs (or manually dismissed).
 */
export function evaluateOnboardingGuide(input: {
  dismissed: boolean;
  partyActive: boolean;
  collectedCount: number;
  carryingCount: number;
  securedCount: number;
}): OnboardingGuideState {
  if (
    input.dismissed ||
    input.partyActive ||
    input.securedCount >= 2 ||
    (input.collectedCount >= 2 && input.carryingCount === 0)
  ) {
    return {
      visible: false,
      stepId: null,
      stepNumber: 3,
      totalSteps: 3,
    };
  }

  if (input.collectedCount === 0) {
    return {
      visible: true,
      stepId: 'find_otter',
      stepNumber: 1,
      totalSteps: 3,
    };
  }

  if (input.carryingCount > 0 && input.securedCount === 0) {
    return {
      visible: true,
      stepId: 'bank_campfire',
      stepNumber: 2,
      totalSteps: 3,
    };
  }

  return {
    visible: true,
    stepId: 'follow_fireflies',
    stepNumber: 3,
    totalSteps: 3,
  };
}
