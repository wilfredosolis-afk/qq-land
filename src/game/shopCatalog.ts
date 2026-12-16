/**
 * Shared soft-currency Shop Catalog & Wallet engine for QQ Land.
 * Zero Three.js or DOM dependencies so the exact item definitions and economy rules
 * power Oasis Bazaar (Phase 2B), Chef Pippin's Frost Scoops (Phase 2C), and future Roblox shops.
 */

export type ShopCurrency = 'sun_tokens' | 'star_pearls';

export type ShopVendorId = 'oasis_bazaar' | 'pippin_frost_scoops' | 'sanctuary_trader';

export type ShopItemCategory =
  | 'guardian_cloak'
  | 'guardian_hat'
  | 'guardian_aura'
  | 'qq_accessory'
  | 'sanctuary_theme'
  | 'treat_boost'
  | 'firework_pack';

export type RobloxMonetizationSlot = 'soft_currency' | 'game_pass' | 'dev_product';

export interface ShopTreatEffect {
  readonly kind: 'swift_paws' | 'gale_leap' | 'prismatic_luck' | 'firework_burst';
  readonly durationSec: number;
  readonly potency: number;
}

export interface ShopItemDef {
  readonly id: string;
  readonly vendor: ShopVendorId;
  readonly category: ShopItemCategory;
  readonly name: string;
  readonly description: string;
  readonly currency: ShopCurrency;
  readonly price: number;
  readonly repeatable: boolean;
  readonly cosmeticId?: string;
  readonly accessoryId?: string;
  readonly sanctuaryThemeId?: string;
  readonly treatEffect?: ShopTreatEffect;
  readonly robloxSlot: RobloxMonetizationSlot;
}

export interface ShopInventoryState {
  wallet: Record<ShopCurrency, number>;
  ownedItemIds: string[];
  consumableCharges: Record<string, number>;
  equippedSanctuaryThemeId: string | null;
}

export interface PurchaseCheckResult {
  ok: boolean;
  reason?: 'unknown_item' | 'already_owned' | 'insufficient_funds';
  missingAmount?: number;
}

export interface PurchaseOutcome {
  state: ShopInventoryState;
  purchased: boolean;
  item?: ShopItemDef;
  reason?: PurchaseCheckResult['reason'];
  missingAmount?: number;
}

export interface ConsumeTreatOutcome {
  state: ShopInventoryState;
  consumed: boolean;
  effect?: ShopTreatEffect;
}

export const SHOP_CURRENCY_META: Record<
  ShopCurrency,
  { readonly id: ShopCurrency; readonly label: string; readonly icon: string }
> = {
  sun_tokens: { id: 'sun_tokens', label: 'Sun Tokens', icon: 'sun' },
  star_pearls: { id: 'star_pearls', label: 'Star Pearls', icon: 'pearl' },
};

export const SHOP_CATALOG: readonly ShopItemDef[] = [
  // --- Phase 2B: Sunspire Dunes Oasis Bazaar Shop QQ ---
  {
    id: 'oasis_cloak_sunspire',
    vendor: 'oasis_bazaar',
    category: 'guardian_cloak',
    name: 'Sunspire Amber Cloak',
    description: 'Warm desert-gold cloak woven with turquoise oasis trim.',
    currency: 'sun_tokens',
    price: 45,
    repeatable: false,
    cosmeticId: 'cloak_sunspire_amber',
    robloxSlot: 'soft_currency',
  },
  {
    id: 'oasis_cloak_twilight',
    vendor: 'oasis_bazaar',
    category: 'guardian_cloak',
    name: 'Royal Twilight Cloak',
    description: 'Starlit plum cape stitched with shimmering golden constellations.',
    currency: 'star_pearls',
    price: 60,
    repeatable: false,
    cosmeticId: 'cloak_royal_twilight',
    robloxSlot: 'game_pass',
  },
  {
    id: 'oasis_hat_sun_turban',
    vendor: 'oasis_bazaar',
    category: 'guardian_hat',
    name: 'Oasis Sun Turban',
    description: 'Breezy golden desert wrap crowned with a glowing teal gem.',
    currency: 'sun_tokens',
    price: 35,
    repeatable: false,
    cosmeticId: 'hat_sun_turban',
    robloxSlot: 'soft_currency',
  },
  {
    id: 'oasis_hat_explorer',
    vendor: 'oasis_bazaar',
    category: 'guardian_hat',
    name: 'Canyon Explorer Hood',
    description: 'Sand-proof traveler hood built for sweeping dune adventures.',
    currency: 'sun_tokens',
    price: 40,
    repeatable: false,
    cosmeticId: 'hat_explorer_hood',
    robloxSlot: 'soft_currency',
  },
  {
    id: 'oasis_aura_solar_prism',
    vendor: 'oasis_bazaar',
    category: 'guardian_aura',
    name: 'Solar Prism Crown Glow',
    description: 'Swirling rose-and-gold sunbeam sparkles dancing above your crown.',
    currency: 'star_pearls',
    price: 55,
    repeatable: false,
    cosmeticId: 'aura_solar_prism',
    robloxSlot: 'game_pass',
  },
  {
    id: 'oasis_theme_sanctuary',
    vendor: 'oasis_bazaar',
    category: 'sanctuary_theme',
    name: 'Sunspire Oasis Camp Theme',
    description: 'Dresses your Sanctuary hearth in golden sandstone arches and oasis lanterns.',
    currency: 'sun_tokens',
    price: 90,
    repeatable: false,
    sanctuaryThemeId: 'sunspire_oasis',
    robloxSlot: 'game_pass',
  },
  {
    id: 'oasis_treat_sun_compass',
    vendor: 'oasis_bazaar',
    category: 'treat_boost',
    name: 'Honey-Date Sun Tonic',
    description: 'Boosts sparkle luck for rare finishes and speeds up dune sprinting.',
    currency: 'sun_tokens',
    price: 20,
    repeatable: true,
    treatEffect: { kind: 'prismatic_luck', durationSec: 45, potency: 1.35 },
    robloxSlot: 'dev_product',
  },
  {
    id: 'oasis_firework_pack',
    vendor: 'oasis_bazaar',
    category: 'firework_pack',
    name: 'Oasis Festival Firework Pack',
    description: 'Launch 3 dazzling desert-gold firework volleys anywhere in the valley!',
    currency: 'sun_tokens',
    price: 25,
    repeatable: true,
    treatEffect: { kind: 'firework_burst', durationSec: 8, potency: 3 },
    robloxSlot: 'dev_product',
  },

  // --- Phase 2C: Chef Pippin's Frostglen Ice Cream Kiosk ---
  {
    id: 'pippin_cloak_glacier',
    vendor: 'pippin_frost_scoops',
    category: 'guardian_cloak',
    name: 'Frostglen Glacier Coat',
    description: 'Cozy glacier-blue winter cloak trimmed with snowy fleece.',
    currency: 'sun_tokens',
    price: 45,
    repeatable: false,
    cosmeticId: 'cloak_frostglen_glacier',
    robloxSlot: 'soft_currency',
  },
  {
    id: 'pippin_hat_frost_beanie',
    vendor: 'pippin_frost_scoops',
    category: 'guardian_hat',
    name: 'Frostglen Pom Beanie',
    description: 'Fluffy knit winter hat topped with an icy snowflake pom-pom.',
    currency: 'sun_tokens',
    price: 30,
    repeatable: false,
    cosmeticId: 'hat_frost_beanie',
    robloxSlot: 'soft_currency',
  },
  {
    id: 'pippin_aura_aurora',
    vendor: 'pippin_frost_scoops',
    category: 'guardian_aura',
    name: 'Aurora Mint Shimmer',
    description: 'Northern Lights emerald-mint wisps trailing gently around your crown.',
    currency: 'star_pearls',
    price: 50,
    repeatable: false,
    cosmeticId: 'aura_aurora_mint',
    robloxSlot: 'game_pass',
  },
  {
    id: 'pippin_theme_ice_palace',
    vendor: 'pippin_frost_scoops',
    category: 'sanctuary_theme',
    name: 'Frostglen Ice-Lantern Camp Theme',
    description: 'Transforms your Sanctuary stone ring with crystalline ice lanterns.',
    currency: 'sun_tokens',
    price: 85,
    repeatable: false,
    sanctuaryThemeId: 'frostglen_ice',
    robloxSlot: 'game_pass',
  },
  {
    id: 'pippin_scoop_frostberry',
    vendor: 'pippin_frost_scoops',
    category: 'treat_boost',
    name: 'Frostberry Zoom Scoop',
    description: 'Chilly triple-berry cone granting a breezy sprint burst.',
    currency: 'sun_tokens',
    price: 15,
    repeatable: true,
    treatEffect: { kind: 'swift_paws', durationSec: 25, potency: 1.25 },
    robloxSlot: 'soft_currency',
  },
  {
    id: 'pippin_scoop_cloud_mint',
    vendor: 'pippin_frost_scoops',
    category: 'treat_boost',
    name: 'Cloud-Mint Bounce Cone',
    description: 'Whipped snowflake cone granting feather-light springy jumps.',
    currency: 'sun_tokens',
    price: 15,
    repeatable: true,
    treatEffect: { kind: 'gale_leap', durationSec: 25, potency: 1.25 },
    robloxSlot: 'soft_currency',
  },

  // --- V.2.7: Sanctuary Boutique (QQ Companion Accessories & Deluxe Camp Themes) ---
  {
    id: 'boutique_acc_tiny_crown',
    vendor: 'sanctuary_trader',
    category: 'qq_accessory',
    name: 'Tiny Sun Crown',
    description: 'A miniature gleaming golden crown with a sky-blue jewel for any befriended QQ.',
    currency: 'star_pearls',
    price: 30,
    repeatable: false,
    accessoryId: 'acc_tiny_crown',
    robloxSlot: 'game_pass',
  },
  {
    id: 'boutique_acc_wizard_hat',
    vendor: 'sanctuary_trader',
    category: 'qq_accessory',
    name: 'Starlight Wizard Hat',
    description: 'Pointy indigo-violet stargazer hat tied with a golden sparkle band.',
    currency: 'star_pearls',
    price: 25,
    repeatable: false,
    accessoryId: 'acc_wizard_hat',
    robloxSlot: 'game_pass',
  },
  {
    id: 'boutique_acc_leaf_beret',
    vendor: 'sanctuary_trader',
    category: 'qq_accessory',
    name: 'Sprout Leaf Beret',
    description: 'Jaunty forest-green beret topped with a tiny curled sprout and dewdrop.',
    currency: 'sun_tokens',
    price: 30,
    repeatable: false,
    accessoryId: 'acc_leaf_beret',
    robloxSlot: 'soft_currency',
  },
  {
    id: 'boutique_acc_winter_scarf',
    vendor: 'sanctuary_trader',
    category: 'qq_accessory',
    name: 'Cozy Berry Scarf',
    description: 'Snuggly woven crimson-and-cream scarf with fluttering knit tails.',
    currency: 'sun_tokens',
    price: 35,
    repeatable: false,
    accessoryId: 'acc_winter_scarf',
    robloxSlot: 'soft_currency',
  },
  {
    id: 'boutique_acc_prism_charm',
    vendor: 'sanctuary_trader',
    category: 'qq_accessory',
    name: 'Prism Star Charm',
    description: 'A glowing cyan-and-amethyst collar pendant crafted from Prism Grotto crystals.',
    currency: 'star_pearls',
    price: 40,
    repeatable: false,
    accessoryId: 'acc_prism_charm',
    robloxSlot: 'game_pass',
  },
  {
    id: 'sanctuary_theme_observatory',
    vendor: 'sanctuary_trader',
    category: 'sanctuary_theme',
    name: 'Art Deco Observatory Theme',
    description: 'Crowns your Sanctuary in a midnight astrolabe ring, brass star bollards, and a spinning armillary.',
    currency: 'star_pearls',
    price: 65,
    repeatable: false,
    sanctuaryThemeId: 'art_deco_observatory',
    robloxSlot: 'game_pass',
  },
  {
    id: 'sanctuary_theme_prism_geode',
    vendor: 'sanctuary_trader',
    category: 'sanctuary_theme',
    name: 'Prism Geode Sanctuary Theme',
    description: 'Adorns your Sanctuary with glowing amethyst-cyan pillars and floating crystal shards.',
    currency: 'star_pearls',
    price: 75,
    repeatable: false,
    sanctuaryThemeId: 'prism_geode',
    robloxSlot: 'game_pass',
  },
] as const;

export function createInitialShopInventoryState(): ShopInventoryState {
  return {
    wallet: {
      sun_tokens: 0,
      star_pearls: 0,
    },
    ownedItemIds: [],
    consumableCharges: {},
    equippedSanctuaryThemeId: null,
  };
}

export function getShopItemById(itemId: string): ShopItemDef | undefined {
  return SHOP_CATALOG.find((item) => item.id === itemId);
}

export function getShopItemsByVendor(vendor: ShopVendorId): ShopItemDef[] {
  return SHOP_CATALOG.filter((item) => item.vendor === vendor);
}

export function getShopItemsByCategory(category: ShopItemCategory): ShopItemDef[] {
  return SHOP_CATALOG.filter((item) => item.category === category);
}

export function awardCurrency(
  state: ShopInventoryState,
  currency: ShopCurrency,
  amount: number,
): ShopInventoryState {
  const safeDelta = Math.max(0, Math.floor(amount));
  if (safeDelta <= 0) return state;
  return {
    ...state,
    wallet: {
      ...state.wallet,
      [currency]: (state.wallet[currency] ?? 0) + safeDelta,
    },
  };
}

export function canPurchaseShopItem(
  state: ShopInventoryState,
  itemId: string,
): PurchaseCheckResult {
  const item = getShopItemById(itemId);
  if (!item) {
    return { ok: false, reason: 'unknown_item' };
  }
  if (!item.repeatable && state.ownedItemIds.includes(item.id)) {
    return { ok: false, reason: 'already_owned' };
  }
  const balance = state.wallet[item.currency] ?? 0;
  if (balance < item.price) {
    return {
      ok: false,
      reason: 'insufficient_funds',
      missingAmount: item.price - balance,
    };
  }
  return { ok: true };
}

export function purchaseShopItem(
  state: ShopInventoryState,
  itemId: string,
): PurchaseOutcome {
  const check = canPurchaseShopItem(state, itemId);
  if (!check.ok) {
    return {
      state,
      purchased: false,
      reason: check.reason,
      missingAmount: check.missingAmount,
    };
  }
  const item = getShopItemById(itemId)!;
  const nextWallet: Record<ShopCurrency, number> = {
    ...state.wallet,
    [item.currency]: (state.wallet[item.currency] ?? 0) - item.price,
  };

  const nextOwned =
    !item.repeatable && !state.ownedItemIds.includes(item.id)
      ? [...state.ownedItemIds, item.id]
      : [...state.ownedItemIds];

  const nextCharges = { ...state.consumableCharges };
  if (item.repeatable) {
    nextCharges[item.id] = (nextCharges[item.id] ?? 0) + 1;
  }

  return {
    state: {
      wallet: nextWallet,
      ownedItemIds: nextOwned,
      consumableCharges: nextCharges,
      equippedSanctuaryThemeId: item.sanctuaryThemeId ?? state.equippedSanctuaryThemeId,
    },
    purchased: true,
    item,
  };
}

export function consumeShopTreat(
  state: ShopInventoryState,
  itemId: string,
): ConsumeTreatOutcome {
  const item = getShopItemById(itemId);
  const current = state.consumableCharges[itemId] ?? 0;
  if (!item || !item.treatEffect || current <= 0) {
    return { state, consumed: false };
  }
  const nextCharges = { ...state.consumableCharges };
  if (current <= 1) {
    delete nextCharges[itemId];
  } else {
    nextCharges[itemId] = current - 1;
  }
  return {
    state: {
      ...state,
      consumableCharges: nextCharges,
    },
    consumed: true,
    effect: item.treatEffect,
  };
}

export function equipSanctuaryTheme(
  state: ShopInventoryState,
  themeId: string | null,
): ShopInventoryState {
  if (themeId === null) {
    return { ...state, equippedSanctuaryThemeId: null };
  }
  const matchingItem = SHOP_CATALOG.find(
    (item) => item.category === 'sanctuary_theme' && item.sanctuaryThemeId === themeId,
  );
  if (!matchingItem || !state.ownedItemIds.includes(matchingItem.id)) {
    return state;
  }
  return {
    ...state,
    equippedSanctuaryThemeId: themeId,
  };
}

export function cloneShopInventoryState(state: ShopInventoryState): ShopInventoryState {
  return {
    wallet: {
      sun_tokens: Math.max(0, Math.floor(state.wallet.sun_tokens ?? 0)),
      star_pearls: Math.max(0, Math.floor(state.wallet.star_pearls ?? 0)),
    },
    ownedItemIds: [...state.ownedItemIds],
    consumableCharges: { ...state.consumableCharges },
    equippedSanctuaryThemeId: state.equippedSanctuaryThemeId ?? null,
  };
}
