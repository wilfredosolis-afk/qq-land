import type {
  GuardianEmoteId,
  GuardianPlayerSlot,
  GuardianStyleSelection,
} from './cosmetics';
import type { GameRulesState } from './rules';
import type {
  DivineForagerState,
  GameMode,
  ResourceKind,
  ThiefStatus,
  TimeOfDay,
} from './types';

/**
 * Unambiguous uppercase letters for 4-character room codes
 * (omits I, L, O to prevent human misreading on phones & tablets).
 */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const ROOM_CODE_LENGTH = 4;
export const COOP_PEER_PREFIX = 'qq-land-v1-';
export const COOP_SYNC_INTERVAL_SEC = 0.055; // ~18 Hz

export type CoopRole = 'solo' | 'host' | 'guest';

export type CoopConnectionStatus =
  | 'idle'
  | 'hosting_waiting'
  | 'connecting'
  | 'connected'
  | 'host_disconnected'
  | 'error';

export interface CoopHudState {
  role: CoopRole;
  roomCode: string | null;
  status: CoopConnectionStatus;
  peerConnected: boolean;
  error: string | null;
}

export interface CoopPlayerPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  jumping: boolean;
  emoteId?: GuardianEmoteId | null;
  emoteElapsedSec?: number;
  inCavern?: boolean;
}

export interface CoopThiefSnapshot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  state: ThiefStatus['state'];
  stolenQQId: string | null;
  stunRemainingSec: number;
  isHiding: boolean;
}

export interface CoopDivineSnapshot {
  qqId: string;
  state: DivineForagerState;
  x: number;
  y: number;
  z: number;
  yaw: number;
  carrying: boolean;
  cooldownRemaining: number;
  cooldownTotal: number;
}

export interface CoopResourceSnapshot {
  id: string;
  collected: boolean;
  buried: boolean;
}

export interface CoopDroppedResourceSnapshot {
  id: string;
  kind: ResourceKind;
  x: number;
  y: number;
  z: number;
}

export interface CoopWorldSnapshot {
  seq: number;
  elapsedSec: number;
  gameMode?: GameMode;
  timeOfDay: TimeOfDay;
  p1: CoopPlayerPose;
  p2: CoopPlayerPose | null;
  thief: CoopThiefSnapshot;
  rules: GameRulesState;
  openedPropIds: string[];
  revealedQQIds: string[];
  beckonedQQIds: string[];
  resources: CoopResourceSnapshot[];
  droppedResources: CoopDroppedResourceSnapshot[];
  divines: CoopDivineSnapshot[];
  fieldShrineCooldowns?: number[];
  penguinKioskCooldown?: number;
  partyActive: boolean;
  partySpotlight: { qqName: string; danceLabel: string } | null;
}

export type CoopIntent =
  | { kind: 'interact'; x: number; y: number; z: number }
  | { kind: 'liftProp'; qqId: string }
  | { kind: 'befriendQQ'; qqId: string }
  | { kind: 'depositCampfire' }
  | { kind: 'stokeFire' }
  | { kind: 'upgradeSanctuary' }
  | { kind: 'useCompanionAbility'; slotIndex: 0 | 1 | 2 }
  | { kind: 'cottageInteract'; cottageId: string }
  | { kind: 'equipSlot'; qqId: string; slotIndex: 0 | 1 | 2 }
  | { kind: 'launchFireworks' }
  | { kind: 'encoreDance' }
  | { kind: 'mushroomBounce'; mushroomId: string }
  | { kind: 'toggleParadeWhistle' }
  | { kind: 'acceptOasisQuest' }
  | { kind: 'completeOasisQuest' }
  | { kind: 'purchaseShopItem'; itemId: string; slot?: GuardianPlayerSlot }
  | { kind: 'useShopTreat'; itemId: string }
  | { kind: 'equipGuardianStyle'; partial: Partial<GuardianStyleSelection>; slot?: GuardianPlayerSlot }
  | { kind: 'equipSanctuaryTheme'; themeId: string | null }
  | { kind: 'equipQQAccessory'; qqId: string; accessoryId: string | null }
  | { kind: 'claimDailyBounty'; bountyId: string }
  | { kind: 'visitCavern' }
  | { kind: 'acceptPippinQuest' }
  | { kind: 'craftPolarBearScoop' }
  | { kind: 'deliverPolarBearScoop' }
  | { kind: 'claimFreePippinScoop' }
  | { kind: 'triggerEmote'; emoteId: GuardianEmoteId };

export type CoopEvent =
  | {
      kind: 'banner';
      text: string;
      tone: 'gold' | 'emerald' | 'crimson' | 'azure';
    }
  | { kind: 'capture'; qqId: string }
  | { kind: 'party_start' }
  | { kind: 'fireworks' }
  | { kind: 'encore_dance' }
  | { kind: 'mini_celebration'; qqIds: string[]; leadQQId: string }
  | { kind: 'mushroom_bounce'; mushroomId: string }
  | { kind: 'emote'; playerSlot: GuardianPlayerSlot; emoteId: GuardianEmoteId }
  | {
      kind: 'sfx';
      sound:
        | 'collect'
        | 'resource'
        | 'stoke'
        | 'upgrade'
        | 'stun'
        | 'rescue'
        | 'steal'
        | 'prop'
        | 'cottage'
        | 'bounce'
        | 'celebrate'
        | 'splash'
        | 'whistle'
        | 'emote';
    };

export type CoopMessage =
  | {
      type: 'coop:welcome';
      seed: string;
      gameMode?: GameMode;
      timeOfDay: TimeOfDay;
      snapshot: CoopWorldSnapshot;
    }
  | { type: 'coop:state'; snapshot: CoopWorldSnapshot }
  | { type: 'coop:guest_pose'; pose: CoopPlayerPose }
  | { type: 'coop:intent'; intent: CoopIntent }
  | { type: 'coop:event'; event: CoopEvent };

export function createIdleCoopHudState(): CoopHudState {
  return {
    role: 'solo',
    roomCode: null,
    status: 'idle',
    peerConnected: false,
    error: null,
  };
}

export function generateRoomCode(rng: () => number = Math.random): string {
  let out = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    const raw = rng();
    const clamped = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
    const idx = Math.floor(clamped * ROOM_CODE_ALPHABET.length);
    out += ROOM_CODE_ALPHABET[idx];
  }
  return out;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, ROOM_CODE_LENGTH);
}

export function isValidRoomCode(code: string): boolean {
  if (code.length !== ROOM_CODE_LENGTH) return false;
  for (let i = 0; i < code.length; i++) {
    const ch = code.charCodeAt(i);
    if (ch < 65 || ch > 90) return false;
  }
  return true;
}

export function roomCodeToPeerId(code: string): string {
  return `${COOP_PEER_PREFIX}${normalizeRoomCode(code)}`;
}

export function isCoopMessage(raw: unknown): raw is CoopMessage {
  if (!raw || typeof raw !== 'object') return false;
  const record = raw as Record<string, unknown>;
  const type = record.type;
  if (
    type !== 'coop:welcome' &&
    type !== 'coop:state' &&
    type !== 'coop:guest_pose' &&
    type !== 'coop:intent' &&
    type !== 'coop:event'
  ) {
    return false;
  }
  if (type === 'coop:welcome') {
    return (
      typeof record.seed === 'string' &&
      typeof record.timeOfDay === 'string' &&
      typeof record.snapshot === 'object' &&
      record.snapshot !== null
    );
  }
  if (type === 'coop:state') {
    return typeof record.snapshot === 'object' && record.snapshot !== null;
  }
  if (type === 'coop:guest_pose') {
    const pose = record.pose as Record<string, unknown> | undefined;
    return (
      !!pose &&
      typeof pose.x === 'number' &&
      typeof pose.y === 'number' &&
      typeof pose.z === 'number' &&
      typeof pose.yaw === 'number'
    );
  }
  if (type === 'coop:intent') {
    const intent = record.intent as Record<string, unknown> | undefined;
    return !!intent && typeof intent.kind === 'string';
  }
  if (type === 'coop:event') {
    const event = record.event as Record<string, unknown> | undefined;
    return !!event && typeof event.kind === 'string';
  }
  return false;
}

export function lerpAngleShortest(from: number, to: number, alpha: number): number {
  const t = Math.min(1, Math.max(0, alpha));
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return from + diff * t;
}

export function interpolatePlayerPose(
  current: CoopPlayerPose,
  target: CoopPlayerPose,
  alpha: number,
): CoopPlayerPose {
  const t = Math.min(1, Math.max(0, alpha));
  // Snap cleanly if teleported a long distance (e.g. Grand Sanctuary Party teleport)
  const distSq =
    (target.x - current.x) ** 2 +
    (target.y - current.y) ** 2 +
    (target.z - current.z) ** 2;
  if (distSq > 144 || Boolean(current.inCavern) !== Boolean(target.inCavern)) {
    return { ...target };
  }
  return {
    x: current.x + (target.x - current.x) * t,
    y: current.y + (target.y - current.y) * t,
    z: current.z + (target.z - current.z) * t,
    yaw: lerpAngleShortest(current.yaw, target.yaw, t),
    speed: current.speed + (target.speed - current.speed) * t,
    jumping: target.jumping,
    emoteId: target.emoteId ?? null,
    emoteElapsedSec: target.emoteElapsedSec ?? 0,
    inCavern: Boolean(target.inCavern),
  };
}
