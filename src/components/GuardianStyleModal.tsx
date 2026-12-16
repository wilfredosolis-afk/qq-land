import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Check,
  Crown,
  Gem,
  Lock,
  Palette,
  Shirt,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  GUARDIAN_AURA_PRESETS,
  GUARDIAN_CLOAK_PRESETS,
  GUARDIAN_HAT_PRESETS,
  isCosmeticUnlocked,
  type GuardianPlayerSlot,
  type GuardianStyleSelection,
} from '../game/cosmetics';
import {
  QQ_ACCESSORY_PRESETS,
  SANCTUARY_THEME_PRESETS,
  isQQAccessoryUnlocked,
  isSanctuaryThemeUnlocked,
} from '../game/qqAccessories';
import {
  getLocalizedCosmeticName,
  getLocalizedSanctuaryThemeCopy,
  getLocalizedShopItemCopy,
  getUi,
  type Language,
} from '../game/i18n';
import { getShopItemById } from '../game/shopCatalog';
import type { HudSnapshot, QQCreature } from '../game/types';
import { QQPortraitSVG } from './QQEmblemSVG';

export type WardrobeTab = 'guardian' | 'qq' | 'themes';

interface GuardianStyleModalProps {
  hud: HudSnapshot;
  allQQs: readonly QQCreature[];
  language: Language;
  initialTab?: WardrobeTab;
  onClose: () => void;
  onEquipStyle: (partial: Partial<GuardianStyleSelection>) => void;
  onPurchaseItem: (itemId: string) => void;
  onEquipQQAccessory: (qqId: string, accessoryId: string | null) => void;
  onEquipTheme: (themeId: string | null) => void;
}

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

export function GuardianStyleModal({
  hud,
  allQQs,
  language,
  initialTab = 'guardian',
  onClose,
  onEquipStyle,
  onPurchaseItem,
  onEquipQQAccessory,
  onEquipTheme,
}: GuardianStyleModalProps) {
  const ui = getUi(language);
  const slot: GuardianPlayerSlot = hud.coop.role === 'guest' ? 'p2' : 'p1';
  const activeStyle = slot === 'p2' ? hud.p2GuardianStyle : hud.guardianStyle;
  const ownedIds = hud.shopInventory.ownedItemIds;
  const sunTokens = hud.shopInventory.wallet.sun_tokens;
  const starPearls = hud.shopInventory.wallet.star_pearls;
  const equippedThemeId = hud.shopInventory.equippedSanctuaryThemeId ?? null;
  const equippedAccessories = hud.equippedQQAccessories ?? {};
  const playerShort = slot === 'p2' ? ui.p2Short : ui.p1Short;

  const [activeTab, setActiveTab] = useState<WardrobeTab>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Sort befriended QQs with the active Slot 0 companion first for instant dress-up
  const collectedQQs = useMemo(() => {
    const collectedSet = new Set(hud.collectedIds);
    const list = allQQs.filter((q) => collectedSet.has(q.id));
    const slot0 = hud.equippedSlots[0];
    if (slot0) {
      list.sort((a, b) => (a.id === slot0 ? -1 : b.id === slot0 ? 1 : 0));
    }
    return list;
  }, [allQQs, hud.collectedIds, hud.equippedSlots]);

  const [selectedQQId, setSelectedQQId] = useState<string | null>(
    () => collectedQQs[0]?.id ?? null,
  );
  useEffect(() => {
    if (collectedQQs.length === 0) {
      setSelectedQQId(null);
    } else if (!selectedQQId || !collectedQQs.some((q) => q.id === selectedQQId)) {
      setSelectedQQId(collectedQQs[0].id);
    }
  }, [collectedQQs, selectedQQId]);

  // Auto-equip a newly purchased QQ accessory directly onto the currently selected QQ
  const pendingAccessoryRef = useRef<{ shopItemId: string; qqId: string; accessoryId: string } | null>(
    null,
  );
  useEffect(() => {
    const pending = pendingAccessoryRef.current;
    if (pending && ownedIds.includes(pending.shopItemId)) {
      pendingAccessoryRef.current = null;
      onEquipQQAccessory(pending.qqId, pending.accessoryId);
    }
  }, [ownedIds, onEquipQQAccessory]);

  const getUnlockHint = (shopItemId?: string): string => {
    if (!shopItemId) return '';
    const item = getShopItemById(shopItemId);
    if (item?.vendor === 'pippin_frost_scoops') return ui.wardrobeLockedPippin;
    return ui.wardrobeLockedOasis;
  };

  const selectedQQ = collectedQQs.find((q) => q.id === selectedQQId) ?? null;
  const selectedQQAccessoryId = selectedQQ ? (equippedAccessories[selectedQQ.id] ?? null) : null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#081014]/78 backdrop-blur-sm safe-area-modal"
      data-testid="guardian-style-modal"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-[780px] max-h-[88dvh] flex flex-col rounded-2xl bg-[#131e24]/96 border border-[#e3c37d]/45 shadow-[0_24px_64px_rgba(4,8,12,0.85)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 bg-gradient-to-r from-[#1c2b30]/95 via-[#162228]/95 to-[#241c30]/95 border-b border-[#e3c37d]/30">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#20333b] border border-[#e3c37d]/45 flex items-center justify-center shrink-0">
              <Shirt className="w-5 h-5 text-[#fde047]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#fbf4e1] leading-tight truncate">
                {ui.wardrobeTitle}
              </h2>
              <p className="text-xs text-[#9ecbe0] truncate">
                {ui.wardrobeSubtitle(playerShort)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              data-testid="wardrobe-wallet"
              className="hidden sm:inline-flex items-center gap-3 px-3 py-1.5 rounded-xl bg-[#0e171c]/90 border border-[#e3c37d]/28 text-xs font-mono-num"
            >
              <span className="inline-flex items-center gap-1 text-[#fde047]" title={ui.sunTokensLabel}>
                <Sun className="w-3.5 h-3.5 text-[#fbbf24]" aria-hidden="true" />
                {sunTokens}
              </span>
              <span className="inline-flex items-center gap-1 text-[#67e8f9]" title={ui.starPearlsLabel}>
                <Gem className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
                {starPearls}
              </span>
            </div>

            <button
              type="button"
              data-testid="guardian-style-close-btn"
              onClick={onClose}
              aria-label={ui.wardrobeCloseBtn}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#202d34] hover:bg-[#2b3c46] border border-[#e3c37d]/30 text-[#fbf4e1] cursor-pointer active:scale-95 transition-transform"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 3 Touch-Friendly Tabs */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-2.5 bg-[#0f181d]/95 border-b border-[#e3c37d]/20 flex-wrap">
          <div className="grid grid-cols-3 gap-1.5 flex-1 min-w-[260px]" role="tablist">
            {(
              [
                { id: 'guardian', label: ui.wardrobeTabGuardian, icon: Shirt },
                { id: 'qq', label: ui.wardrobeTabQQDressUp, icon: Crown },
                { id: 'themes', label: ui.wardrobeTabCampThemes, icon: Palette },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const selected = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-testid={`wardrobe-tab-${id}`}
                  onClick={() => setActiveTab(id)}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    selected
                      ? 'bg-[#2a3f46] border-[#e6c57a]/75 text-[#fce7b2]'
                      : 'bg-[#142026] border-[#e3c37d]/16 text-[#a9bac4] hover:text-[#fbf4e1] hover:bg-[#1a2930]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
          <div className="flex sm:hidden items-center gap-2.5 px-2.5 py-1 rounded-lg bg-[#142026] border border-[#e3c37d]/20 text-[11px] font-mono-num">
            <span className="inline-flex items-center gap-1 text-[#fde047]">
              <Sun className="w-3 h-3 text-[#fbbf24]" aria-hidden="true" />
              {sunTokens}
            </span>
            <span className="inline-flex items-center gap-1 text-[#67e8f9]">
              <Gem className="w-3 h-3 text-[#38bdf8]" aria-hidden="true" />
              {starPearls}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-4 sm:p-5 flex flex-col gap-5">
          {activeTab === 'guardian' && (
            <>
              {/* Cloaks Section */}
              <section className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#cbbd9f]">
                  <Shirt className="w-3.5 h-3.5 text-[#fbbf24]" aria-hidden="true" />
                  <span>{ui.wardrobeCloaks}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {GUARDIAN_CLOAK_PRESETS.map((preset) => {
                    const unlocked = isCosmeticUnlocked(preset, ownedIds);
                    const selected = activeStyle.cloakId === preset.id;
                    const label = getLocalizedCosmeticName(preset.id, preset.name, language);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`style-cloak-${preset.id}`}
                        disabled={!unlocked}
                        onClick={() => onEquipStyle({ cloakId: preset.id })}
                        className={`min-h-[64px] p-3 rounded-xl border text-left flex items-center gap-3 transition-all ${
                          selected
                            ? 'bg-[#1a332e]/95 border-[#34d399]/75 shadow-[0_0_16px_rgba(52,211,153,0.22)] cursor-pointer'
                            : unlocked
                              ? 'bg-[#142028]/90 hover:bg-[#1b2b36] border-[#e3c37d]/28 cursor-pointer active:scale-[0.98]'
                              : 'bg-[#10181d]/75 border-[#e3c37d]/12 opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div
                          className="w-9 h-9 rounded-full shrink-0 border-2 flex items-center justify-center"
                          style={{
                            backgroundColor: hexToCss(preset.primaryHex),
                            borderColor: hexToCss(preset.trimHex),
                          }}
                        >
                          {selected ? (
                            <Check className="w-4 h-4 text-white drop-shadow" aria-hidden="true" />
                          ) : !unlocked ? (
                            <Lock className="w-3.5 h-3.5 text-white/85" aria-hidden="true" />
                          ) : (
                            <span
                              className="w-3 h-3 rounded-full"
                              style={{ backgroundColor: hexToCss(preset.scarfHex) }}
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-[#fbf4e1] truncate">
                            {label}
                          </div>
                          {!unlocked && (
                            <div className="text-[10px] text-[#9fb2bd] truncate">
                              {getUnlockHint(preset.shopItemId)}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Hats & Crowns Section */}
              <section className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#cbbd9f]">
                  <Crown className="w-3.5 h-3.5 text-[#5eead4]" aria-hidden="true" />
                  <span>{ui.wardrobeHats}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {GUARDIAN_HAT_PRESETS.map((preset) => {
                    const unlocked = isCosmeticUnlocked(preset, ownedIds);
                    const selected = activeStyle.hatId === preset.id;
                    const label = getLocalizedCosmeticName(preset.id, preset.name, language);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`style-hat-${preset.id}`}
                        disabled={!unlocked}
                        onClick={() => onEquipStyle({ hatId: preset.id })}
                        className={`min-h-[64px] p-3 rounded-xl border text-left flex items-center gap-3 transition-all ${
                          selected
                            ? 'bg-[#1a332e]/95 border-[#34d399]/75 shadow-[0_0_16px_rgba(52,211,153,0.22)] cursor-pointer'
                            : unlocked
                              ? 'bg-[#142028]/90 hover:bg-[#1b2b36] border-[#e3c37d]/28 cursor-pointer active:scale-[0.98]'
                              : 'bg-[#10181d]/75 border-[#e3c37d]/12 opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div
                          className="w-9 h-9 rounded-full shrink-0 border-2 flex items-center justify-center"
                          style={{
                            backgroundColor: hexToCss(preset.primaryHex),
                            borderColor: hexToCss(preset.accentHex),
                          }}
                        >
                          {selected ? (
                            <Check className="w-4 h-4 text-[#0f172a]" aria-hidden="true" />
                          ) : !unlocked ? (
                            <Lock className="w-3.5 h-3.5 text-[#0f172a]" aria-hidden="true" />
                          ) : (
                            <Crown className="w-4 h-4 text-[#0f172a]" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-[#fbf4e1] truncate">
                            {label}
                          </div>
                          {!unlocked && (
                            <div className="text-[10px] text-[#9fb2bd] truncate">
                              {getUnlockHint(preset.shopItemId)}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Crown Aura Section */}
              <section className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#cbbd9f]">
                  <Sparkles className="w-3.5 h-3.5 text-[#f9a8d4]" aria-hidden="true" />
                  <span>{ui.wardrobeAuras}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {GUARDIAN_AURA_PRESETS.map((preset) => {
                    const unlocked = isCosmeticUnlocked(preset, ownedIds);
                    const selected = activeStyle.auraId === preset.id;
                    const label = getLocalizedCosmeticName(preset.id, preset.name, language);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`style-aura-${preset.id}`}
                        disabled={!unlocked}
                        onClick={() => onEquipStyle({ auraId: preset.id })}
                        className={`min-h-[60px] p-3 rounded-xl border text-left flex items-center gap-2.5 transition-all ${
                          selected
                            ? 'bg-[#1a332e]/95 border-[#34d399]/75 shadow-[0_0_16px_rgba(52,211,153,0.22)] cursor-pointer'
                            : unlocked
                              ? 'bg-[#142028]/90 hover:bg-[#1b2b36] border-[#e3c37d]/28 cursor-pointer active:scale-[0.98]'
                              : 'bg-[#10181d]/75 border-[#e3c37d]/12 opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div
                          className="w-8 h-8 rounded-full shrink-0 border-2 flex items-center justify-center"
                          style={{
                            backgroundColor: hexToCss(preset.sparkHex),
                            borderColor: hexToCss(preset.glowHex),
                          }}
                        >
                          {selected ? (
                            <Check className="w-4 h-4 text-[#0f172a]" aria-hidden="true" />
                          ) : !unlocked ? (
                            <Lock className="w-3.5 h-3.5 text-[#0f172a]" aria-hidden="true" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5 text-[#0f172a]" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#fbf4e1] truncate">{label}</div>
                          {!unlocked && (
                            <div className="text-[10px] text-[#9fb2bd] truncate">
                              {getUnlockHint(preset.shopItemId)}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {activeTab === 'qq' && (
            <div className="flex flex-col gap-4" data-testid="wardrobe-qq-panel">
              {/* Befriended QQ Selector */}
              <section className="flex flex-col gap-2">
                <span className="text-xs font-bold uppercase tracking-widest text-[#cbbd9f]">
                  {ui.wardrobePickQQ}
                </span>
                {collectedQQs.length === 0 ? (
                  <div className="rounded-xl bg-[#10181d]/85 border border-[#e3c37d]/18 px-4 py-5 text-center text-xs sm:text-sm text-[#a9bac4]">
                    {ui.wardrobeNoQQsYet}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1.5">
                    {collectedQQs.map((qq) => {
                      const isSel = qq.id === selectedQQId;
                      const wearing = Boolean(equippedAccessories[qq.id]);
                      return (
                        <button
                          key={qq.id}
                          type="button"
                          data-testid={`dressup-qq-${qq.id}`}
                          onClick={() => setSelectedQQId(qq.id)}
                          className={`relative shrink-0 min-w-[78px] px-2.5 py-2 rounded-xl border flex flex-col items-center gap-1 cursor-pointer transition-all ${
                            isSel
                              ? 'bg-[#1d3430]/95 border-[#facc15]/80 shadow-[0_0_14px_rgba(250,204,21,0.2)]'
                              : 'bg-[#142028]/90 hover:bg-[#1c2c37] border-[#e3c37d]/20'
                          }`}
                        >
                          {wearing && (
                            <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-[#f472b6] border border-[#131e24]" />
                          )}
                          <QQPortraitSVG qq={qq} size={42} />
                          <span className="text-[11px] font-semibold text-[#fbf4e1] max-w-[72px] truncate">
                            {qq.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Companion Accessories Boutique Grid */}
              <section className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#cbbd9f]">
                    <Crown className="w-3.5 h-3.5 text-[#f9a8d4]" aria-hidden="true" />
                    <span>{ui.wardrobeAccessoriesSection}</span>
                  </div>
                  {selectedQQ && selectedQQAccessoryId && (
                    <button
                      type="button"
                      data-testid="dressup-clear-accessory-btn"
                      onClick={() => onEquipQQAccessory(selectedQQ.id, null)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1d2830] hover:bg-[#273640] border border-[#e3c37d]/24 text-[11px] font-semibold text-[#d4ccb8] cursor-pointer"
                    >
                      <Ban className="w-3 h-3" aria-hidden="true" />
                      {ui.wardrobeNoneAccessory}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {QQ_ACCESSORY_PRESETS.map((preset) => {
                    const unlocked = isQQAccessoryUnlocked(preset, ownedIds);
                    const shopItem = preset.shopItemId ? getShopItemById(preset.shopItemId) : undefined;
                    const label = getLocalizedCosmeticName(preset.id, preset.name, language);
                    const shopCopy = shopItem
                      ? getLocalizedShopItemCopy(shopItem.id, shopItem.name, shopItem.description, language)
                      : null;
                    const isWearing = selectedQQ !== null && selectedQQAccessoryId === preset.id;
                    const balance = shopItem
                      ? shopItem.currency === 'star_pearls'
                        ? starPearls
                        : sunTokens
                      : 0;
                    const canAfford = shopItem ? balance >= shopItem.price : true;

                    return (
                      <div
                        key={preset.id}
                        data-testid={`dressup-acc-${preset.id}`}
                        className={`rounded-xl border p-3 flex items-center justify-between gap-3 transition-colors ${
                          isWearing
                            ? 'bg-[#1a332e]/95 border-[#34d399]/75 shadow-[0_0_14px_rgba(52,211,153,0.18)]'
                            : unlocked
                              ? 'bg-[#142028]/92 border-[#e3c37d]/26'
                              : 'bg-[#111a20]/85 border-[#c084fc]/22'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-10 h-10 rounded-xl shrink-0 border-2 flex items-center justify-center"
                            style={{
                              backgroundColor: hexToCss(preset.primaryHex),
                              borderColor: hexToCss(preset.accentHex),
                            }}
                          >
                            {isWearing ? (
                              <Check className="w-5 h-5 text-white drop-shadow" aria-hidden="true" />
                            ) : !unlocked ? (
                              <Lock className="w-4 h-4 text-white/90 drop-shadow" aria-hidden="true" />
                            ) : preset.slot === 'head' ? (
                              <Crown className="w-4 h-4 text-white drop-shadow" aria-hidden="true" />
                            ) : (
                              <Sparkles className="w-4 h-4 text-white drop-shadow" aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs sm:text-sm font-bold text-[#fbf4e1] truncate">
                                {label}
                              </span>
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-[#0f181d] border border-[#e3c37d]/20 text-[#b7c8d2]">
                                {preset.slot === 'head' ? ui.wardrobeSlotHead : ui.wardrobeSlotNeck}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#9fb2bd] leading-snug line-clamp-2 mt-0.5">
                              {shopCopy?.description ?? ui.wardrobeFree}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {unlocked ? (
                            <button
                              type="button"
                              data-testid={`dressup-equip-${preset.id}`}
                              disabled={!selectedQQ}
                              onClick={() => {
                                if (!selectedQQ) return;
                                onEquipQQAccessory(selectedQQ.id, isWearing ? null : preset.id);
                              }}
                              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold border transition-colors ${
                                !selectedQQ
                                  ? 'bg-[#131d22] border-[#e3c37d]/15 text-[#6f828d] cursor-not-allowed'
                                  : isWearing
                                    ? 'bg-[#154032] border-[#34d399]/65 text-[#6ee7b7] cursor-pointer'
                                    : 'bg-[#223540] hover:bg-[#2c4452] border-[#e3c37d]/40 text-[#fbf4e1] cursor-pointer'
                              }`}
                            >
                              {isWearing ? ui.wardrobeEquipped : ui.wardrobeEquip}
                            </button>
                          ) : shopItem ? (
                            <button
                              type="button"
                              data-testid={`dressup-buy-${preset.id}`}
                              disabled={!canAfford}
                              onClick={() => {
                                if (selectedQQ) {
                                  pendingAccessoryRef.current = {
                                    shopItemId: shopItem.id,
                                    qqId: selectedQQ.id,
                                    accessoryId: preset.id,
                                  };
                                }
                                onPurchaseItem(shopItem.id);
                              }}
                              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-bold border inline-flex items-center gap-1 transition-colors ${
                                canAfford
                                  ? 'bg-[#e4ba64] hover:bg-[#f2ca78] border-[#f6d98f] text-[#141f23] cursor-pointer active:scale-95'
                                  : 'bg-[#121b22] border-[#e3c37d]/16 text-[#8396a2] cursor-not-allowed'
                              }`}
                            >
                              {shopItem.currency === 'star_pearls' ? (
                                <Gem className="w-3 h-3 shrink-0" aria-hidden="true" />
                              ) : (
                                <Sun className="w-3 h-3 shrink-0" aria-hidden="true" />
                              )}
                              <span>{shopItem.price}</span>
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'themes' && (
            <div className="flex flex-col gap-3" data-testid="wardrobe-themes-panel">
              <p className="text-xs text-[#b3c5d0]">{ui.wardrobeThemesSubtitle}</p>
              <div className="flex flex-col gap-2.5">
                {SANCTUARY_THEME_PRESETS.map((preset) => {
                  const key = preset.id ?? 'default';
                  const unlocked = isSanctuaryThemeUnlocked(preset, ownedIds);
                  const active = equippedThemeId === preset.id;
                  const copy = getLocalizedSanctuaryThemeCopy(
                    preset.id,
                    preset.name,
                    preset.description,
                    language,
                  );
                  const shopItem = preset.shopItemId ? getShopItemById(preset.shopItemId) : undefined;
                  const isBoutique = shopItem?.vendor === 'sanctuary_trader';
                  const balance = shopItem
                    ? shopItem.currency === 'star_pearls'
                      ? starPearls
                      : sunTokens
                    : 0;
                  const canAfford = shopItem ? balance >= shopItem.price : true;
                  const vendorLabel =
                    preset.vendorTag === 'default'
                      ? ui.wardrobeVendorDefault
                      : preset.vendorTag === 'oasis_bazaar'
                        ? ui.wardrobeVendorOasis
                        : preset.vendorTag === 'pippin_frost_scoops'
                          ? ui.wardrobeVendorPippin
                          : ui.wardrobeVendorBoutique;

                  return (
                    <div
                      key={key}
                      data-testid={`theme-card-${key}`}
                      className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 transition-colors ${
                        active
                          ? 'bg-[#1a332e]/95 border-[#34d399]/75 shadow-[0_0_16px_rgba(52,211,153,0.2)]'
                          : unlocked
                            ? 'bg-[#142028]/92 border-[#e3c37d]/26'
                            : 'bg-[#111a20]/82 border-[#c084fc]/22'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-xl shrink-0 border-2 flex items-center justify-center"
                          style={{
                            background: `linear-gradient(135deg, ${preset.primarySwatch}, ${preset.accentSwatch})`,
                            borderColor: active ? '#6ee7b7' : 'rgba(255,255,255,0.28)',
                          }}
                        >
                          {active ? (
                            <Check className="w-5 h-5 text-white drop-shadow" aria-hidden="true" />
                          ) : !unlocked ? (
                            <Lock className="w-4 h-4 text-white/90 drop-shadow" aria-hidden="true" />
                          ) : (
                            <Palette className="w-4 h-4 text-white drop-shadow" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs sm:text-sm font-bold text-[#fbf4e1]">
                              {copy.name}
                            </span>
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-[#0f181d] border border-[#e3c37d]/20 text-[#e6c57a]">
                              {vendorLabel}
                            </span>
                          </div>
                          <p className="text-[11px] sm:text-xs text-[#a8bac5] mt-0.5 leading-snug">
                            {copy.description}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {unlocked ? (
                          <button
                            type="button"
                            data-testid={`theme-equip-${key}`}
                            onClick={() => onEquipTheme(preset.id)}
                            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#154032] border-[#34d399]/65 text-[#6ee7b7]'
                                : 'bg-[#223540] hover:bg-[#2c4452] border-[#e3c37d]/40 text-[#fbf4e1]'
                            }`}
                          >
                            {active ? ui.wardrobeEquipped : ui.wardrobeEquip}
                          </button>
                        ) : isBoutique && shopItem ? (
                          <button
                            type="button"
                            data-testid={`theme-buy-${key}`}
                            disabled={!canAfford}
                            onClick={() => onPurchaseItem(shopItem.id)}
                            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1 transition-colors ${
                              canAfford
                                ? 'bg-[#e4ba64] hover:bg-[#f2ca78] border-[#f6d98f] text-[#141f23] cursor-pointer active:scale-95'
                                : 'bg-[#121b22] border-[#e3c37d]/16 text-[#8396a2] cursor-not-allowed'
                            }`}
                          >
                            <Gem className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>
                              {ui.wardrobeBuy} {shopItem.price}
                            </span>
                          </button>
                        ) : (
                          <span className="text-[10px] font-semibold text-[#9fb2bd] px-2 py-1 rounded-lg bg-[#0f181d] border border-[#e3c37d]/15">
                            {getUnlockHint(preset.shopItemId)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
