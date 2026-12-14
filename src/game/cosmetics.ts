/**
 * Pure Guardian cosmetic presets & emote motion definitions for Player 1 and Player 2.
 * Zero Three.js or DOM dependencies so this catalog ports cleanly to Roblox Luau / DataStore.
 */

export type GuardianPlayerSlot = 'p1' | 'p2';

export type GuardianHatStyle =
  | 'lantern_crown'
  | 'frost_beanie'
  | 'sun_turban'
  | 'explorer_hood';

export interface GuardianCloakPreset {
  readonly id: string;
  readonly name: string;
  readonly primaryHex: number;
  readonly trimHex: number;
  readonly scarfHex: number;
  readonly unlockedByDefault: boolean;
  readonly shopItemId?: string;
}

export interface GuardianHatPreset {
  readonly id: string;
  readonly name: string;
  readonly style: GuardianHatStyle;
  readonly primaryHex: number;
  readonly accentHex: number;
  readonly unlockedByDefault: boolean;
  readonly shopItemId?: string;
}

export interface GuardianAuraPreset {
  readonly id: string;
  readonly name: string;
  readonly sparkHex: number;
  readonly glowHex: number;
  readonly unlockedByDefault: boolean;
  readonly shopItemId?: string;
}

export interface GuardianStyleSelection {
  cloakId: string;
  hatId: string;
  auraId: string;
}

export interface ResolvedGuardianPalette {
  cloak: GuardianCloakPreset;
  hat: GuardianHatPreset;
  aura: GuardianAuraPreset;
}

export type GuardianEmoteId = 'wave' | 'cheer' | 'dance';

export interface GuardianEmoteDef {
  readonly id: GuardianEmoteId;
  readonly label: string;
  readonly durationSec: number;
  readonly cooldownSec: number;
  readonly loopable: boolean;
  readonly armWaveHz: number;
  readonly hopHeight: number;
  readonly sparkleHex: number;
}

export interface EmoteMotionSample {
  leftArmZ: number;
  rightArmZ: number;
  bodyHopY: number;
  bodySpinY: number;
  sparkleBurst: boolean;
  finished: boolean;
}

export const GUARDIAN_CLOAK_PRESETS: readonly GuardianCloakPreset[] = [
  {
    id: 'cloak_meadow_sage',
    name: 'Meadow Sage',
    primaryHex: 0x3b7d65,
    trimHex: 0xe6c36a,
    scarfHex: 0xd96b52,
    unlockedByDefault: true,
  },
  {
    id: 'cloak_azure_starlight',
    name: 'Azure Starlight',
    primaryHex: 0x3b6fa3,
    trimHex: 0x9de4ff,
    scarfHex: 0xf4a261,
    unlockedByDefault: true,
  },
  {
    id: 'cloak_sunspire_amber',
    name: 'Sunspire Amber',
    primaryHex: 0xc97b2e,
    trimHex: 0xffe49e,
    scarfHex: 0x2b8a88,
    unlockedByDefault: false,
    shopItemId: 'oasis_cloak_sunspire',
  },
  {
    id: 'cloak_frostglen_glacier',
    name: 'Frostglen Glacier',
    primaryHex: 0x5ba3c9,
    trimHex: 0xeaf8ff,
    scarfHex: 0xe65c78,
    unlockedByDefault: false,
    shopItemId: 'pippin_cloak_glacier',
  },
  {
    id: 'cloak_royal_twilight',
    name: 'Royal Twilight',
    primaryHex: 0x62479c,
    trimHex: 0xffd166,
    scarfHex: 0x52d6c8,
    unlockedByDefault: false,
    shopItemId: 'oasis_cloak_twilight',
  },
] as const;

export const GUARDIAN_HAT_PRESETS: readonly GuardianHatPreset[] = [
  {
    id: 'hat_lantern_crown',
    name: 'Lantern Crown',
    style: 'lantern_crown',
    primaryHex: 0xf7e1a0,
    accentHex: 0xffd166,
    unlockedByDefault: true,
  },
  {
    id: 'hat_starlight_crown',
    name: 'Starlight Crown',
    style: 'lantern_crown',
    primaryHex: 0xbceeff,
    accentHex: 0x67e8f9,
    unlockedByDefault: true,
  },
  {
    id: 'hat_sun_turban',
    name: 'Oasis Sun Turban',
    style: 'sun_turban',
    primaryHex: 0xf6d48b,
    accentHex: 0x34b3a0,
    unlockedByDefault: false,
    shopItemId: 'oasis_hat_sun_turban',
  },
  {
    id: 'hat_frost_beanie',
    name: 'Frostglen Pom Beanie',
    style: 'frost_beanie',
    primaryHex: 0x80d4f6,
    accentHex: 0xffffff,
    unlockedByDefault: false,
    shopItemId: 'pippin_hat_frost_beanie',
  },
  {
    id: 'hat_explorer_hood',
    name: 'Canyon Explorer Hood',
    style: 'explorer_hood',
    primaryHex: 0xb06b42,
    accentHex: 0xf5c469,
    unlockedByDefault: false,
    shopItemId: 'oasis_hat_explorer',
  },
] as const;

export const GUARDIAN_AURA_PRESETS: readonly GuardianAuraPreset[] = [
  {
    id: 'aura_golden_hearth',
    name: 'Golden Hearth',
    sparkHex: 0xffe082,
    glowHex: 0xffb74d,
    unlockedByDefault: true,
  },
  {
    id: 'aura_starlight_cyan',
    name: 'Starlight Cyan',
    sparkHex: 0x9be8ff,
    glowHex: 0x38bdf8,
    unlockedByDefault: true,
  },
  {
    id: 'aura_aurora_mint',
    name: 'Aurora Mint',
    sparkHex: 0x7ef2c8,
    glowHex: 0x34d399,
    unlockedByDefault: false,
    shopItemId: 'pippin_aura_aurora',
  },
  {
    id: 'aura_solar_prism',
    name: 'Solar Prism',
    sparkHex: 0xff9bd2,
    glowHex: 0xfde047,
    unlockedByDefault: false,
    shopItemId: 'oasis_aura_solar_prism',
  },
] as const;

export const DEFAULT_GUARDIAN_STYLE_P1: Readonly<GuardianStyleSelection> = {
  cloakId: 'cloak_meadow_sage',
  hatId: 'hat_lantern_crown',
  auraId: 'aura_golden_hearth',
};

export const DEFAULT_GUARDIAN_STYLE_P2: Readonly<GuardianStyleSelection> = {
  cloakId: 'cloak_azure_starlight',
  hatId: 'hat_starlight_crown',
  auraId: 'aura_starlight_cyan',
};

export const GUARDIAN_EMOTES: Record<GuardianEmoteId, GuardianEmoteDef> = {
  wave: {
    id: 'wave',
    label: 'Wave',
    durationSec: 1.6,
    cooldownSec: 0.8,
    loopable: false,
    armWaveHz: 4.5,
    hopHeight: 0.08,
    sparkleHex: 0x9be8ff,
  },
  cheer: {
    id: 'cheer',
    label: 'Cheer',
    durationSec: 2.0,
    cooldownSec: 1.0,
    loopable: false,
    armWaveHz: 6.0,
    hopHeight: 0.28,
    sparkleHex: 0xffe082,
  },
  dance: {
    id: 'dance',
    label: 'Dance',
    durationSec: 4.0,
    cooldownSec: 0.6,
    loopable: true,
    armWaveHz: 3.4,
    hopHeight: 0.18,
    sparkleHex: 0xf472b6,
  },
};

export const GUARDIAN_EMOTE_LIST: readonly GuardianEmoteDef[] = [
  GUARDIAN_EMOTES.wave,
  GUARDIAN_EMOTES.cheer,
  GUARDIAN_EMOTES.dance,
];

export function getDefaultGuardianStyle(slot: GuardianPlayerSlot): GuardianStyleSelection {
  return slot === 'p2' ? { ...DEFAULT_GUARDIAN_STYLE_P2 } : { ...DEFAULT_GUARDIAN_STYLE_P1 };
}

export function getCloakPreset(id: string): GuardianCloakPreset | undefined {
  return GUARDIAN_CLOAK_PRESETS.find((p) => p.id === id);
}

export function getHatPreset(id: string): GuardianHatPreset | undefined {
  return GUARDIAN_HAT_PRESETS.find((p) => p.id === id);
}

export function getAuraPreset(id: string): GuardianAuraPreset | undefined {
  return GUARDIAN_AURA_PRESETS.find((p) => p.id === id);
}

export function isCosmeticUnlocked(
  preset: { unlockedByDefault: boolean; shopItemId?: string },
  ownedShopItemIds: readonly string[],
): boolean {
  if (preset.unlockedByDefault) return true;
  if (!preset.shopItemId) return false;
  return ownedShopItemIds.includes(preset.shopItemId);
}

export function sanitizeGuardianStyle(
  selection: Partial<GuardianStyleSelection> | null | undefined,
  ownedShopItemIds: readonly string[],
  slot: GuardianPlayerSlot = 'p1',
): GuardianStyleSelection {
  const fallback = getDefaultGuardianStyle(slot);
  const cloak = selection?.cloakId ? getCloakPreset(selection.cloakId) : undefined;
  const hat = selection?.hatId ? getHatPreset(selection.hatId) : undefined;
  const aura = selection?.auraId ? getAuraPreset(selection.auraId) : undefined;

  return {
    cloakId: cloak && isCosmeticUnlocked(cloak, ownedShopItemIds) ? cloak.id : fallback.cloakId,
    hatId: hat && isCosmeticUnlocked(hat, ownedShopItemIds) ? hat.id : fallback.hatId,
    auraId: aura && isCosmeticUnlocked(aura, ownedShopItemIds) ? aura.id : fallback.auraId,
  };
}

export function resolveGuardianPalette(
  selection: GuardianStyleSelection,
  slot: GuardianPlayerSlot = 'p1',
): ResolvedGuardianPalette {
  const fallback = getDefaultGuardianStyle(slot);
  const cloak =
    getCloakPreset(selection.cloakId) ??
    getCloakPreset(fallback.cloakId) ??
    GUARDIAN_CLOAK_PRESETS[0];
  const hat =
    getHatPreset(selection.hatId) ?? getHatPreset(fallback.hatId) ?? GUARDIAN_HAT_PRESETS[0];
  const aura =
    getAuraPreset(selection.auraId) ?? getAuraPreset(fallback.auraId) ?? GUARDIAN_AURA_PRESETS[0];
  return { cloak, hat, aura };
}

export function getGuardianEmote(id: GuardianEmoteId): GuardianEmoteDef {
  return GUARDIAN_EMOTES[id];
}

/**
 * Deterministic pose offsets for synced P1 / P2 Guardian emotes (`Wave`, `Cheer`, `Dance`).
 */
export function evaluateEmoteMotion(
  emoteId: GuardianEmoteId,
  elapsedSec: number,
): EmoteMotionSample {
  const def = GUARDIAN_EMOTES[emoteId];
  const t = Math.max(0, elapsedSec);
  const finished = !def.loopable && t >= def.durationSec;
  if (finished) {
    return {
      leftArmZ: 0,
      rightArmZ: 0,
      bodyHopY: 0,
      bodySpinY: 0,
      sparkleBurst: false,
      finished: true,
    };
  }

  const phase = t * def.armWaveHz * Math.PI * 2;
  if (emoteId === 'wave') {
    const fade = Math.min(1, t / 0.15) * Math.min(1, (def.durationSec - t) / 0.2);
    return {
      leftArmZ: 0.12 * fade,
      rightArmZ: (-1.95 + Math.sin(phase) * 0.42) * fade,
      bodyHopY: Math.abs(Math.sin(t * Math.PI * 2.5)) * def.hopHeight * fade,
      bodySpinY: Math.sin(phase * 0.5) * 0.12 * fade,
      sparkleBurst: t < 0.12,
      finished: false,
    };
  }

  if (emoteId === 'cheer') {
    const hop = Math.abs(Math.sin(t * Math.PI * 3.0)) * def.hopHeight;
    return {
      leftArmZ: 2.15 + Math.sin(phase) * 0.28,
      rightArmZ: -2.15 - Math.sin(phase) * 0.28,
      bodyHopY: hop,
      bodySpinY: 0,
      sparkleBurst: Math.sin(t * Math.PI * 3.0) > 0.92,
      finished: false,
    };
  }

  // 'dance' (loopable rhythmic sway & celebratory twirl)
  const cycle = t % def.durationSec;
  const spin = cycle > 2.4 && cycle < 3.4 ? ((cycle - 2.4) / 1.0) * Math.PI * 2 : 0;
  return {
    leftArmZ: 1.15 + Math.sin(phase) * 0.55,
    rightArmZ: -1.15 + Math.sin(phase) * 0.55,
    bodyHopY: Math.abs(Math.sin(phase * 0.5)) * def.hopHeight,
    bodySpinY: spin + Math.sin(phase * 0.5) * 0.22,
    sparkleBurst: Math.abs(Math.sin(phase * 0.5)) > 0.94,
    finished: false,
  };
}
