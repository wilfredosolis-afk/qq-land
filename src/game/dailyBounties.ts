/**
 * Deterministic Daily Bounty Board & Streak state for QQ Land.
 * Generates 3 kid-friendly goals per local calendar day awarding Star Pearls & Sun Tokens.
 * Pure TypeScript (safe to call with zero DOM/Three.js; localStorage wrapped defensively).
 */

import { SeededRNG } from './rng';

export type DailyBountyKind =
  | 'befriend_qqs'
  | 'secure_qqs'
  | 'gather_supplies'
  | 'bounce_mushrooms'
  | 'use_abilities'
  | 'perform_emote'
  | 'visit_cavern'
  | 'catch_salmon';

export interface DailyBountyItem {
  id: string;
  kind: DailyBountyKind;
  target: number;
  progress: number;
  rewardPearls: number;
  rewardTokens: number;
  claimed: boolean;
}

export interface DailyBountyBoardState {
  dayKey: string;
  bounties: DailyBountyItem[];
  streakCount: number;
  lastCompletedDayKey: string | null;
  allThreeBonusClaimed: boolean;
}

export interface DailyBountyRecordOutcome {
  state: DailyBountyBoardState;
  changed: boolean;
  newlyCompletedIds: string[];
}

export interface DailyBountyClaimOutcome {
  state: DailyBountyBoardState;
  claimed: boolean;
  pearlsAwarded: number;
  tokensAwarded: number;
  allThreeBonusTriggered: boolean;
}

interface BountyTemplate {
  readonly kind: DailyBountyKind;
  readonly tier: 'quick' | 'adventure' | 'explore';
  readonly target: number;
  readonly rewardPearls: number;
  readonly rewardTokens: number;
}

export const DAILY_BOUNTY_ALL_THREE_BONUS_PEARLS = 15;
export const DAILY_BOUNTY_STORAGE_KEY = 'qq-land-daily-bounties-v1';

const QUICK_TEMPLATES: readonly BountyTemplate[] = [
  { kind: 'perform_emote', tier: 'quick', target: 1, rewardPearls: 8, rewardTokens: 15 },
  { kind: 'gather_supplies', tier: 'quick', target: 4, rewardPearls: 8, rewardTokens: 20 },
  { kind: 'befriend_qqs', tier: 'quick', target: 3, rewardPearls: 10, rewardTokens: 20 },
];

const ADVENTURE_TEMPLATES: readonly BountyTemplate[] = [
  { kind: 'secure_qqs', tier: 'adventure', target: 3, rewardPearls: 12, rewardTokens: 25 },
  { kind: 'use_abilities', tier: 'adventure', target: 3, rewardPearls: 10, rewardTokens: 20 },
  { kind: 'bounce_mushrooms', tier: 'adventure', target: 3, rewardPearls: 10, rewardTokens: 20 },
];

const EXPLORE_TEMPLATES: readonly BountyTemplate[] = [
  { kind: 'visit_cavern', tier: 'explore', target: 1, rewardPearls: 12, rewardTokens: 25 },
  { kind: 'catch_salmon', tier: 'explore', target: 1, rewardPearls: 12, rewardTokens: 25 },
];

const VALID_KINDS = new Set<DailyBountyKind>([
  'befriend_qqs',
  'secure_qqs',
  'gather_supplies',
  'bounce_mushrooms',
  'use_abilities',
  'perform_emote',
  'visit_cavern',
  'catch_salmon',
]);

export function getLocalDayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPreviousDayKey(dayKey: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month, day));
  if (Number.isNaN(dt.getTime())) return null;
  dt.setUTCDate(dt.getUTCDate() - 1);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateDailyBounties(dayKey: string): DailyBountyItem[] {
  const rng = new SeededRNG(`qq-land-bounty:${dayKey}`);
  const picked: BountyTemplate[] = [];
  const used = new Set<DailyBountyKind>();

  const takeOne = (pool: readonly BountyTemplate[]) => {
    const candidates = pool.filter((t) => !used.has(t.kind));
    if (candidates.length === 0) return;
    const choice = rng.pick(candidates);
    used.add(choice.kind);
    picked.push(choice);
  };

  // Always include 1 quick goal, 1 adventure goal, and 1 explore/adventure goal for great pacing.
  takeOne(QUICK_TEMPLATES);
  takeOne(ADVENTURE_TEMPLATES);
  takeOne([...EXPLORE_TEMPLATES, ...ADVENTURE_TEMPLATES]);

  return picked.map((tpl, idx) => ({
    id: `${dayKey}:${tpl.kind}:${idx}`,
    kind: tpl.kind,
    target: tpl.target,
    progress: 0,
    rewardPearls: tpl.rewardPearls,
    rewardTokens: tpl.rewardTokens,
    claimed: false,
  }));
}

export function createDailyBountyBoard(
  dayKey: string,
  previous?: Pick<DailyBountyBoardState, 'streakCount' | 'lastCompletedDayKey'> | null,
): DailyBountyBoardState {
  const prevDay = getPreviousDayKey(dayKey);
  const lastDone = previous?.lastCompletedDayKey ?? null;
  const keepStreak =
    lastDone !== null && (lastDone === dayKey || (prevDay !== null && lastDone === prevDay));
  return {
    dayKey,
    bounties: generateDailyBounties(dayKey),
    streakCount: keepStreak ? Math.max(0, Math.floor(previous?.streakCount ?? 0)) : 0,
    lastCompletedDayKey: keepStreak ? lastDone : null,
    allThreeBonusClaimed: false,
  };
}

export function refreshDailyBountyBoardForDay(
  board: DailyBountyBoardState,
  dayKey: string,
): DailyBountyBoardState {
  if (board.dayKey === dayKey && board.bounties.length === 3) {
    return board;
  }
  return createDailyBountyBoard(dayKey, {
    streakCount: board.streakCount,
    lastCompletedDayKey: board.lastCompletedDayKey,
  });
}

export function recordBountyEvent(
  board: DailyBountyBoardState,
  kind: DailyBountyKind,
  amount = 1,
): DailyBountyRecordOutcome {
  const delta = Math.max(0, Math.floor(amount));
  if (delta <= 0) return { state: board, changed: false, newlyCompletedIds: [] };

  let changed = false;
  const newlyCompletedIds: string[] = [];
  const nextBounties = board.bounties.map((b) => {
    if (b.kind !== kind || b.claimed || b.progress >= b.target) return b;
    const nextProgress = Math.min(b.target, b.progress + delta);
    if (nextProgress === b.progress) return b;
    changed = true;
    if (nextProgress >= b.target) {
      newlyCompletedIds.push(b.id);
    }
    return { ...b, progress: nextProgress };
  });

  if (!changed) return { state: board, changed: false, newlyCompletedIds };
  return {
    state: {
      ...board,
      bounties: nextBounties,
    },
    changed: true,
    newlyCompletedIds,
  };
}

export function claimDailyBounty(
  board: DailyBountyBoardState,
  bountyId: string,
): DailyBountyClaimOutcome {
  const idx = board.bounties.findIndex((b) => b.id === bountyId);
  if (idx < 0) {
    return { state: board, claimed: false, pearlsAwarded: 0, tokensAwarded: 0, allThreeBonusTriggered: false };
  }
  const target = board.bounties[idx];
  if (target.claimed || target.progress < target.target) {
    return { state: board, claimed: false, pearlsAwarded: 0, tokensAwarded: 0, allThreeBonusTriggered: false };
  }

  const nextBounties = board.bounties.map((b, i) => (i === idx ? { ...b, claimed: true } : b));
  const allClaimed = nextBounties.length > 0 && nextBounties.every((b) => b.claimed);
  const allThreeBonusTriggered = allClaimed && !board.allThreeBonusClaimed;

  let nextStreak = board.streakCount;
  let nextLastDone = board.lastCompletedDayKey;
  if (allThreeBonusTriggered && board.lastCompletedDayKey !== board.dayKey) {
    const prevDay = getPreviousDayKey(board.dayKey);
    if (prevDay && board.lastCompletedDayKey === prevDay) {
      nextStreak = Math.max(0, Math.floor(board.streakCount)) + 1;
    } else {
      nextStreak = 1;
    }
    nextLastDone = board.dayKey;
  }

  return {
    state: {
      ...board,
      bounties: nextBounties,
      streakCount: nextStreak,
      lastCompletedDayKey: nextLastDone,
      allThreeBonusClaimed: board.allThreeBonusClaimed || allThreeBonusTriggered,
    },
    claimed: true,
    pearlsAwarded: target.rewardPearls + (allThreeBonusTriggered ? DAILY_BOUNTY_ALL_THREE_BONUS_PEARLS : 0),
    tokensAwarded: target.rewardTokens,
    allThreeBonusTriggered,
  };
}

export function countClaimableBounties(board: DailyBountyBoardState | null | undefined): number {
  if (!board) return 0;
  let count = 0;
  for (let i = 0; i < board.bounties.length; i++) {
    const b = board.bounties[i];
    if (!b.claimed && b.progress >= b.target) count++;
  }
  return count;
}

export function cloneDailyBountyBoard(board: DailyBountyBoardState): DailyBountyBoardState {
  return {
    dayKey: board.dayKey,
    bounties: board.bounties.map((b) => ({ ...b })),
    streakCount: Math.max(0, Math.floor(board.streakCount ?? 0)),
    lastCompletedDayKey: board.lastCompletedDayKey ?? null,
    allThreeBonusClaimed: Boolean(board.allThreeBonusClaimed),
  };
}

export function parseDailyBountyBoard(
  raw: unknown,
  todayKey: string,
): DailyBountyBoardState {
  if (!raw || typeof raw !== 'object') {
    return createDailyBountyBoard(todayKey);
  }
  const obj = raw as Record<string, unknown>;
  const dayKey = typeof obj.dayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.dayKey) ? obj.dayKey : null;
  const streakCount =
    typeof obj.streakCount === 'number' && Number.isFinite(obj.streakCount)
      ? Math.max(0, Math.floor(obj.streakCount))
      : 0;
  const lastCompletedDayKey =
    typeof obj.lastCompletedDayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.lastCompletedDayKey)
      ? obj.lastCompletedDayKey
      : null;

  if (!dayKey || dayKey !== todayKey) {
    return createDailyBountyBoard(todayKey, { streakCount, lastCompletedDayKey });
  }

  const rawList = Array.isArray(obj.bounties) ? obj.bounties : [];
  const parsedList: DailyBountyItem[] = [];
  const seenIds = new Set<string>();
  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const id = typeof item.id === 'string' && item.id.length > 0 ? item.id : null;
    const kind = typeof item.kind === 'string' && VALID_KINDS.has(item.kind as DailyBountyKind)
      ? (item.kind as DailyBountyKind)
      : null;
    const target =
      typeof item.target === 'number' && Number.isFinite(item.target) && item.target >= 1
        ? Math.floor(item.target)
        : null;
    if (!id || !kind || target === null || seenIds.has(id)) continue;
    seenIds.add(id);
    const progress =
      typeof item.progress === 'number' && Number.isFinite(item.progress)
        ? Math.max(0, Math.min(target, Math.floor(item.progress)))
        : 0;
    const rewardPearls =
      typeof item.rewardPearls === 'number' && Number.isFinite(item.rewardPearls)
        ? Math.max(0, Math.floor(item.rewardPearls))
        : 8;
    const rewardTokens =
      typeof item.rewardTokens === 'number' && Number.isFinite(item.rewardTokens)
        ? Math.max(0, Math.floor(item.rewardTokens))
        : 15;
    parsedList.push({
      id,
      kind,
      target,
      progress,
      rewardPearls,
      rewardTokens,
      claimed: Boolean(item.claimed),
    });
  }

  if (parsedList.length !== 3) {
    return createDailyBountyBoard(todayKey, { streakCount, lastCompletedDayKey });
  }

  return {
    dayKey,
    bounties: parsedList,
    streakCount,
    lastCompletedDayKey,
    allThreeBonusClaimed: Boolean(obj.allThreeBonusClaimed),
  };
}

export function loadDailyBountyBoard(todayKey: string = getLocalDayKey()): DailyBountyBoardState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDailyBountyBoard(todayKey);
    }
    const raw = window.localStorage.getItem(DAILY_BOUNTY_STORAGE_KEY);
    if (!raw) return createDailyBountyBoard(todayKey);
    return parseDailyBountyBoard(JSON.parse(raw), todayKey);
  } catch {
    return createDailyBountyBoard(todayKey);
  }
}

export function saveDailyBountyBoard(board: DailyBountyBoardState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(DAILY_BOUNTY_STORAGE_KEY, JSON.stringify(board));
  } catch {
    // Ignore storage quota / private-browsing errors safely.
  }
}
