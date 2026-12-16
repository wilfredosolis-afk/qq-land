/**
 * Pure QQ Companion Accessory & Sanctuary Theme preset definitions.
 * Zero Three.js or DOM dependencies so this catalog maps 1:1 to Roblox Luau / DataStore.
 */

import type { QQArchetype } from './types';

export type QQAccessorySlot = 'head' | 'neck';

export type QQAccessoryStyle =
  | 'meadow_ribbon'
  | 'tiny_crown'
  | 'wizard_hat'
  | 'winter_scarf'
  | 'leaf_beret'
  | 'prism_charm';

export interface QQAccessoryPreset {
  readonly id: string;
  readonly name: string;
  readonly slot: QQAccessorySlot;
  readonly style: QQAccessoryStyle;
  readonly primaryHex: number;
  readonly accentHex: number;
  readonly unlockedByDefault: boolean;
  readonly shopItemId?: string;
}

export interface QQAccessoryAnchor {
  readonly headPos: readonly [number, number, number];
  readonly headRotX?: number;
  readonly headScale: number;
  readonly neckPos: readonly [number, number, number];
  readonly neckScale: number;
}

export interface SanctuaryThemePreset {
  readonly id: string | null;
  readonly name: string;
  readonly description: string;
  readonly primarySwatch: string;
  readonly accentSwatch: string;
  readonly unlockedByDefault: boolean;
  readonly shopItemId?: string;
  readonly vendorTag: 'default' | 'oasis_bazaar' | 'pippin_frost_scoops' | 'sanctuary_trader';
}

export const QQ_ACCESSORY_PRESETS: readonly QQAccessoryPreset[] = [
  {
    id: 'acc_meadow_ribbon',
    name: 'Meadow Daisy Bow',
    slot: 'head',
    style: 'meadow_ribbon',
    primaryHex: 0xf472b6,
    accentHex: 0xfef08a,
    unlockedByDefault: true,
  },
  {
    id: 'acc_tiny_crown',
    name: 'Tiny Sun Crown',
    slot: 'head',
    style: 'tiny_crown',
    primaryHex: 0xf6c453,
    accentHex: 0x38bdf8,
    unlockedByDefault: false,
    shopItemId: 'boutique_acc_tiny_crown',
  },
  {
    id: 'acc_wizard_hat',
    name: 'Starlight Wizard Hat',
    slot: 'head',
    style: 'wizard_hat',
    primaryHex: 0x4c3a91,
    accentHex: 0xfde047,
    unlockedByDefault: false,
    shopItemId: 'boutique_acc_wizard_hat',
  },
  {
    id: 'acc_leaf_beret',
    name: 'Sprout Leaf Beret',
    slot: 'head',
    style: 'leaf_beret',
    primaryHex: 0x4ade80,
    accentHex: 0xfbbf24,
    unlockedByDefault: false,
    shopItemId: 'boutique_acc_leaf_beret',
  },
  {
    id: 'acc_winter_scarf',
    name: 'Cozy Berry Scarf',
    slot: 'neck',
    style: 'winter_scarf',
    primaryHex: 0xe11d48,
    accentHex: 0xfef3c7,
    unlockedByDefault: false,
    shopItemId: 'boutique_acc_winter_scarf',
  },
  {
    id: 'acc_prism_charm',
    name: 'Prism Star Charm',
    slot: 'neck',
    style: 'prism_charm',
    primaryHex: 0x67e8f9,
    accentHex: 0xc084fc,
    unlockedByDefault: false,
    shopItemId: 'boutique_acc_prism_charm',
  },
] as const;

export const SANCTUARY_THEME_PRESETS: readonly SanctuaryThemePreset[] = [
  {
    id: null,
    name: 'Classic Meadow Hearth',
    description: 'Warm lantern stones surrounded by sunlit valley clover.',
    primarySwatch: '#4c956c',
    accentSwatch: '#f6c453',
    unlockedByDefault: true,
    vendorTag: 'default',
  },
  {
    id: 'sunspire_oasis',
    name: 'Sunspire Oasis Camp',
    description: 'Golden sandstone ring, glowing oasis lanterns, and warm desert trim.',
    primarySwatch: '#d98a3c',
    accentSwatch: '#2dd4bf',
    unlockedByDefault: false,
    shopItemId: 'oasis_theme_sanctuary',
    vendorTag: 'oasis_bazaar',
  },
  {
    id: 'frostglen_ice',
    name: 'Frostglen Ice-Lantern Camp',
    description: 'Glacier-cyan mosaic ring, crystalline frost bollards, and icicle trim.',
    primarySwatch: '#38bdf8',
    accentSwatch: '#e0f7ff',
    unlockedByDefault: false,
    shopItemId: 'pippin_theme_ice_palace',
    vendorTag: 'pippin_frost_scoops',
  },
  {
    id: 'art_deco_observatory',
    name: 'Art Deco Observatory',
    description: 'Midnight-indigo astrolabe ring, brass star bollards, and a spinning golden armillary.',
    primarySwatch: '#312e81',
    accentSwatch: '#facc15',
    unlockedByDefault: false,
    shopItemId: 'sanctuary_theme_observatory',
    vendorTag: 'sanctuary_trader',
  },
  {
    id: 'prism_geode',
    name: 'Prism Geode Sanctuary',
    description: 'Luminous amethyst-cyan ring, slate crystal pillars, and floating prism shards.',
    primarySwatch: '#7e22ce',
    accentSwatch: '#22d3ee',
    unlockedByDefault: false,
    shopItemId: 'sanctuary_theme_prism_geode',
    vendorTag: 'sanctuary_trader',
  },
] as const;

/**
 * Per-archetype attachment anchors in local `headGroup` coordinates (forward is `-Z`).
 * Tuned to each creature's sculpted skull radius and collar skirt in `qqModels.ts`.
 */
export const QQ_ACCESSORY_ANCHORS: Record<QQArchetype, QQAccessoryAnchor> = {
  fox_sprig: { headPos: [0, 0.17, 0.0], headScale: 0.92, neckPos: [0, -0.145, 0.05], neckScale: 0.92 },
  cloud_puff: { headPos: [0, 0.155, -0.01], headScale: 0.9, neckPos: [0, -0.14, 0.04], neckScale: 0.94 },
  crystal_owl: { headPos: [0, 0.19, 0.0], headScale: 0.98, neckPos: [0, -0.165, 0.02], neckScale: 1.02 },
  moss_turtle: { headPos: [0, 0.105, -0.01], headScale: 0.72, neckPos: [0, -0.07, 0.09], neckScale: 0.68 },
  star_fawn: { headPos: [0, 0.128, -0.02], headScale: 0.72, neckPos: [0, -0.13, 0.04], neckScale: 0.74 },
  celestial_wyrm: { headPos: [0, 0.13, -0.01], headScale: 0.78, neckPos: [0, -0.12, 0.05], neckScale: 0.78 },
  hero_otter: { headPos: [0, 0.155, -0.01], headScale: 0.96, neckPos: [0, -0.14, 0.04], neckScale: 0.92 },
  qq_cat: { headPos: [0, 0.18, 0.0], headScale: 0.95, neckPos: [0, -0.155, 0.04], neckScale: 0.94 },
  qq_puffer: { headPos: [0, 0.3, -0.01], headScale: 1.08, neckPos: [0, -0.23, -0.02], neckScale: 1.24 },
  qq_crocodile: { headPos: [0, 0.125, 0.01], headScale: 0.86, neckPos: [0, -0.09, 0.11], neckScale: 0.92 },
  divine_phoenix: { headPos: [0, 0.13, -0.02], headScale: 0.74, neckPos: [0, -0.125, 0.04], neckScale: 0.74 },
  qq_axolotl: { headPos: [0, 0.17, 0.0], headScale: 0.92, neckPos: [0, -0.135, 0.06], neckScale: 0.94 },
  qq_red_panda: { headPos: [0, 0.185, 0.0], headScale: 0.98, neckPos: [0, -0.155, 0.04], neckScale: 0.96 },
  qq_octopus: { headPos: [0, 0.72, 0.24], headRotX: 0.28, headScale: 0.98, neckPos: [0, -0.01, -0.01], neckScale: 1.12 },
  qq_koala: { headPos: [0, 0.21, 0.0], headScale: 1.05, neckPos: [0, -0.185, 0.03], neckScale: 1.06 },
  qq_polar_bear: { headPos: [0, 0.185, 0.0], headScale: 1.0, neckPos: [0, -0.175, 0.05], neckScale: 1.08 },
  qq_snake: { headPos: [0, 0.145, -0.01], headScale: 0.88, neckPos: [0, -0.14, 0.06], neckScale: 0.76 },
  qq_crystal_bat: { headPos: [0, 0.205, 0.0], headScale: 0.96, neckPos: [0, -0.18, 0.03], neckScale: 0.94 },
  qq_glow_gecko: { headPos: [0, 0.125, -0.02], headScale: 0.78, neckPos: [0, -0.095, 0.08], neckScale: 0.8 },
  qq_amethyst_pangolin: { headPos: [0, 0.12, -0.02], headScale: 0.76, neckPos: [0, -0.1, 0.09], neckScale: 0.82 },
};

export function getQQAccessoryPreset(id: string | null | undefined): QQAccessoryPreset | undefined {
  if (!id) return undefined;
  return QQ_ACCESSORY_PRESETS.find((p) => p.id === id);
}

export function getSanctuaryThemePreset(
  themeId: string | null | undefined,
): SanctuaryThemePreset | undefined {
  const key = themeId ?? null;
  return SANCTUARY_THEME_PRESETS.find((t) => t.id === key);
}

export function isQQAccessoryUnlocked(
  preset: QQAccessoryPreset,
  ownedShopItemIds: readonly string[],
): boolean {
  if (preset.unlockedByDefault) return true;
  if (!preset.shopItemId) return false;
  return ownedShopItemIds.includes(preset.shopItemId);
}

export function isSanctuaryThemeUnlocked(
  preset: SanctuaryThemePreset,
  ownedShopItemIds: readonly string[],
): boolean {
  if (preset.unlockedByDefault || preset.id === null) return true;
  if (!preset.shopItemId) return false;
  return ownedShopItemIds.includes(preset.shopItemId);
}

export function sanitizeQQAccessories(
  equipped: Record<string, string> | null | undefined,
  ownedShopItemIds: readonly string[],
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!equipped || typeof equipped !== 'object') return out;
  for (const [qqId, accId] of Object.entries(equipped)) {
    if (typeof qqId !== 'string' || !qqId || typeof accId !== 'string') continue;
    const preset = getQQAccessoryPreset(accId);
    if (preset && isQQAccessoryUnlocked(preset, ownedShopItemIds)) {
      out[qqId] = preset.id;
    }
  }
  return out;
}

export function equipQQAccessoryInMap(
  equipped: Record<string, string>,
  qqId: string,
  accessoryId: string | null,
  ownedShopItemIds: readonly string[],
): { map: Record<string, string>; changed: boolean } {
  if (!qqId) return { map: equipped, changed: false };
  if (accessoryId === null) {
    if (!(qqId in equipped)) return { map: equipped, changed: false };
    const next = { ...equipped };
    delete next[qqId];
    return { map: next, changed: true };
  }
  const preset = getQQAccessoryPreset(accessoryId);
  if (!preset || !isQQAccessoryUnlocked(preset, ownedShopItemIds)) {
    return { map: equipped, changed: false };
  }
  if (equipped[qqId] === preset.id) {
    return { map: equipped, changed: false };
  }
  return {
    map: { ...equipped, [qqId]: preset.id },
    changed: true,
  };
}

export function getQQAccessoryAnchor(archetype: QQArchetype): QQAccessoryAnchor {
  return QQ_ACCESSORY_ANCHORS[archetype];
}
