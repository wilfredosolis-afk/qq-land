import {
  Check,
  Crown,
  Home,
  IceCreamCone,
  ScrollText,
  Shirt,
  Snowflake,
  Sparkles,
  Star,
  Sun,
  X,
} from 'lucide-react';
import {
  DEFAULT_GUARDIAN_STYLE_P1,
  DEFAULT_GUARDIAN_STYLE_P2,
  type GuardianStyleSelection,
} from '../game/cosmetics';
import {
  getLocalizedShopItemCopy,
  getUi,
  type Language,
} from '../game/i18n';
import {
  canPurchaseShopItem,
  getShopItemsByVendor,
  type ShopItemDef,
} from '../game/shopCatalog';
import type { HudSnapshot, QQCreature } from '../game/types';

interface PippinShopModalProps {
  hud: HudSnapshot;
  allQQs: readonly QQCreature[];
  language: Language;
  onClose: () => void;
  onClaimFreeScoop: () => void;
  onAcceptQuest: () => void;
  onCraftScoop: () => void;
  onDeliverScoop: () => void;
  onPurchaseItem: (itemId: string) => void;
  onEquipStyle: (partial: Partial<GuardianStyleSelection>) => void;
  onEquipTheme: (themeId: string | null) => void;
  onUseTreat: (itemId: string) => void;
}

/**
 * Friendly Chef Pippin Penguin emblem with chef hat & pastel ice-cream scoop!
 */
function ChefPippinEmblem() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 drop-shadow-[0_4px_10px_rgba(103,232,249,0.35)]"
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="30" fill="#102937" stroke="#67e8f9" strokeWidth="2.5" />
      {/* Chef toque hat */}
      <circle cx="27" cy="14" r="5" fill="#f8fdff" />
      <circle cx="33" cy="12" r="5.5" fill="#f8fdff" />
      <circle cx="38" cy="15" r="4.5" fill="#f8fdff" />
      <rect x="23" y="16" width="18" height="6" rx="2" fill="#e2f3fa" />
      {/* Penguin head & white belly */}
      <ellipse cx="32" cy="37" rx="14" ry="15" fill="#1e293b" />
      <ellipse cx="32" cy="40" rx="9.5" ry="11" fill="#f8fafc" />
      {/* Cute bow-tie & eyes & orange beak */}
      <circle cx="27.5" cy="31" r="2.2" fill="#0f172a" />
      <circle cx="36.5" cy="31" r="2.2" fill="#0f172a" />
      <circle cx="26.9" cy="30.3" r="0.8" fill="#ffffff" />
      <circle cx="35.9" cy="30.3" r="0.8" fill="#ffffff" />
      <polygon points="32,33 36,36 32,38 28,36" fill="#fb923c" />
      <polygon points="27,41 32,43 27,45" fill="#f472b6" />
      <polygon points="37,41 32,43 37,45" fill="#f472b6" />
      {/* Mini ice-cream cone held on right flipper */}
      <polygon points="46,42 52,42 49,50" fill="#e0a458" />
      <circle cx="49" cy="39" r="3.4" fill="#7fe5d8" />
      <circle cx="49" cy="35.5" r="2.5" fill="#ff99b8" />
    </svg>
  );
}

function getCategoryIcon(category: ShopItemDef['category']) {
  switch (category) {
    case 'guardian_cloak':
      return <Shirt className="w-4 h-4 text-[#7dd3fc]" aria-hidden="true" />;
    case 'guardian_hat':
      return <Crown className="w-4 h-4 text-[#a5f3fc]" aria-hidden="true" />;
    case 'guardian_aura':
      return <Sparkles className="w-4 h-4 text-[#6ee7b7]" aria-hidden="true" />;
    case 'sanctuary_theme':
      return <Home className="w-4 h-4 text-[#67e8f9]" aria-hidden="true" />;
    default:
      return <IceCreamCone className="w-4 h-4 text-[#f9a8d4]" aria-hidden="true" />;
  }
}

export function PippinShopModal({
  hud,
  allQQs,
  language,
  onClose,
  onClaimFreeScoop,
  onAcceptQuest,
  onCraftScoop,
  onDeliverScoop,
  onPurchaseItem,
  onEquipStyle,
  onEquipTheme,
  onUseTreat,
}: PippinShopModalProps) {
  const ui = getUi(language);
  const items = getShopItemsByVendor('pippin_frost_scoops');
  const inv = hud.shopInventory;
  const sunTokens = inv.wallet.sun_tokens ?? 0;
  const starPearls = inv.wallet.star_pearls ?? 0;

  const questDone = hud.pippinQuestStatus === 'completed';
  const allBerriesPicked = hud.frostberriesCollected >= hud.frostberriesTarget;
  const questActive = hud.pippinQuestStatus === 'active' || hud.pippinQuestStatus === 'ready_to_turn_in';
  const questPct = Math.min(
    100,
    Math.round((hud.frostberriesCollected / Math.max(1, hud.frostberriesTarget)) * 100),
  );
  const polarBearQQ = allQQs.find((q) => q.dna.archetype === 'qq_polar_bear');
  const polarBearAlreadyBefriended = Boolean(
    polarBearQQ && hud.collectedIds.includes(polarBearQQ.id),
  );

  const freeScoopReady = hud.penguinDailyTreatCooldown <= 0;

  const isGuest = hud.coop.role === 'guest';
  const activeGuardianStyle = isGuest ? hud.p2GuardianStyle : hud.guardianStyle;
  const fallbackStyle = isGuest ? DEFAULT_GUARDIAN_STYLE_P2 : DEFAULT_GUARDIAN_STYLE_P1;

  const isItemEquipped = (item: ShopItemDef): boolean => {
    if (item.category === 'guardian_cloak' && item.cosmeticId) {
      return activeGuardianStyle.cloakId === item.cosmeticId;
    }
    if (item.category === 'guardian_hat' && item.cosmeticId) {
      return activeGuardianStyle.hatId === item.cosmeticId;
    }
    if (item.category === 'guardian_aura' && item.cosmeticId) {
      return activeGuardianStyle.auraId === item.cosmeticId;
    }
    if (item.category === 'sanctuary_theme' && item.sanctuaryThemeId) {
      return inv.equippedSanctuaryThemeId === item.sanctuaryThemeId;
    }
    return false;
  };

  const handleToggleEquip = (item: ShopItemDef) => {
    const equipped = isItemEquipped(item);
    if (item.category === 'guardian_cloak' && item.cosmeticId) {
      onEquipStyle({
        cloakId: equipped ? fallbackStyle.cloakId : item.cosmeticId,
      });
    } else if (item.category === 'guardian_hat' && item.cosmeticId) {
      onEquipStyle({
        hatId: equipped ? fallbackStyle.hatId : item.cosmeticId,
      });
    } else if (item.category === 'guardian_aura' && item.cosmeticId) {
      onEquipStyle({
        auraId: equipped ? fallbackStyle.auraId : item.cosmeticId,
      });
    } else if (item.category === 'sanctuary_theme' && item.sanctuaryThemeId) {
      onEquipTheme(equipped ? null : item.sanctuaryThemeId);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#071117]/78 backdrop-blur-sm safe-area-modal"
      data-testid="pippin-shop-modal"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-[820px] max-h-[90dvh] flex flex-col rounded-2xl bg-[#111c24]/96 border border-[#67e8f9]/45 shadow-[0_24px_64px_rgba(4,10,18,0.85)] overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-gradient-to-r from-[#0e2a38]/95 via-[#142330]/95 to-[#281b2d]/95 border-b border-[#67e8f9]/30">
          <div className="flex items-center gap-3 min-w-0">
            <ChefPippinEmblem />
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-[#ecfeff] leading-tight truncate">
                {ui.pippinShopTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#f9a8d4] font-medium truncate">
                {ui.pippinShopSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 ml-auto">
            <div
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2a1f10] border border-[#f59e0b]/50 text-[#fde047] font-mono-num text-sm font-bold"
              data-testid="pippin-wallet-sun-tokens"
              title={ui.sunTokensLabel}
            >
              <Sun className="w-4 h-4 text-[#fbbf24]" aria-hidden="true" />
              <span>{sunTokens}</span>
            </div>
            <div
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1f1830] border border-[#c084fc]/50 text-[#e9d5ff] font-mono-num text-sm font-bold"
              data-testid="pippin-wallet-star-pearls"
              title={ui.starPearlsLabel}
            >
              <Star className="w-4 h-4 text-[#d8b4fe]" aria-hidden="true" />
              <span>{starPearls}</span>
            </div>
            <button
              type="button"
              data-testid="pippin-shop-close-btn"
              onClick={onClose}
              aria-label={ui.pippinCloseBtn}
              className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl bg-[#1c2c38] hover:bg-[#263c4b] border border-[#67e8f9]/30 text-[#ecfeff] cursor-pointer active:scale-95 transition-transform"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-4 sm:p-6 flex flex-col gap-4">
          {/* Free Daily Treat Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#132935]/90 border border-[#7fe5d8]/35">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#e0f2fe]">
              <IceCreamCone className="w-4 h-4 text-[#ff99b8] shrink-0" aria-hidden="true" />
              <span className="font-semibold">
                {freeScoopReady
                  ? ui.pippinFreeTreatBtn
                  : ui.pippinFreeTreatWait(Math.ceil(hud.penguinDailyTreatCooldown))}
              </span>
            </div>
            <button
              type="button"
              data-testid="pippin-free-scoop-btn"
              disabled={!freeScoopReady}
              onClick={onClaimFreeScoop}
              className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-bold transition-transform ${
                freeScoopReady
                  ? 'bg-[#7fe5d8] hover:bg-[#99f6e4] text-[#0c262b] cursor-pointer active:scale-95'
                  : 'bg-[#1a2b34] text-[#7c9aa8] cursor-not-allowed'
              }`}
            >
              {freeScoopReady
                ? ui.promptOrderScoop
                : `${Math.ceil(hud.penguinDailyTreatCooldown)}s`}
            </button>
          </div>

          {/* 2-Stage Winter Quest Card */}
          <div
            className="rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-[#0e2d3b]/90 via-[#152432]/90 to-[#241c32]/90 border border-[#67e8f9]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            data-testid="pippin-quest-card"
          >
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#67e8f9]">
                <ScrollText className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{ui.pippinQuestTitle}</span>
              </div>
              <p className="text-sm text-[#e6f6ff] leading-snug">{ui.pippinQuestSummary}</p>
              <p className="text-xs text-[#f9a8d4] font-medium">{ui.pippinQuestRewardLine}</p>

              {!questDone && (
                <div className="mt-1.5 flex items-center gap-2.5 max-w-[340px]">
                  <div className="flex-1 h-2.5 rounded-full bg-[#0b1720] border border-[#67e8f9]/30 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#38bdf8] to-[#7fe5d8] transition-all duration-300"
                      style={{ width: `${questPct}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono-num font-semibold text-[#a5f3fc] whitespace-nowrap">
                    {ui.pippinQuestProgress(hud.frostberriesCollected, hud.frostberriesTarget)}
                  </span>
                </div>
              )}
            </div>

            <div className="shrink-0 flex flex-col sm:items-end gap-2">
              {questDone ? (
                <div
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0e3832] border border-[#34d399]/55 text-[#6ee7b7] text-xs sm:text-sm font-semibold"
                  data-testid="pippin-quest-done-badge"
                >
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{ui.pippinQuestDoneBadge}</span>
                </div>
              ) : hud.hasPolarBearScoop ? (
                <>
                  <div
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#163646] border border-[#67e8f9]/55 text-[#a5f3fc] text-xs font-semibold"
                    data-testid="pippin-scoop-ready-badge"
                  >
                    <Snowflake className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{ui.pippinQuestDeliverHint}</span>
                  </div>
                  {polarBearAlreadyBefriended && (
                    <button
                      type="button"
                      data-testid="pippin-quest-deliver-now-btn"
                      onClick={onDeliverScoop}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#7fe5d8] to-[#ff99b8] hover:opacity-95 text-[#111e26] font-bold text-xs cursor-pointer active:scale-[0.98] transition-transform whitespace-nowrap"
                    >
                      {ui.pippinQuestDeliverNowBtn}
                    </button>
                  )}
                </>
              ) : allBerriesPicked ? (
                <button
                  type="button"
                  data-testid="pippin-quest-craft-btn"
                  onClick={onCraftScoop}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#38bdf8] to-[#7fe5d8] hover:from-[#7dd3fc] hover:to-[#99f6e4] text-[#091c24] font-bold text-sm cursor-pointer shadow-[0_6px_20px_rgba(56,189,248,0.35)] active:scale-[0.98] transition-transform whitespace-nowrap"
                >
                  {ui.pippinQuestCraftBtn}
                </button>
              ) : !questActive ? (
                <button
                  type="button"
                  data-testid="pippin-quest-accept-btn"
                  onClick={onAcceptQuest}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#7fe5d8] hover:bg-[#99f6e4] text-[#0d2228] font-bold text-sm cursor-pointer active:scale-[0.98] transition-transform whitespace-nowrap"
                >
                  {ui.pippinQuestAcceptBtn}
                </button>
              ) : (
                <span className="px-3.5 py-2 rounded-xl bg-[#182c38] border border-[#67e8f9]/30 text-[#a5f3fc] text-xs font-semibold">
                  {ui.pippinQuestProgress(hud.frostberriesCollected, hud.frostberriesTarget)}
                </span>
              )}
            </div>
          </div>

          {/* 6 Frost Scoops Shop Wares */}
          <div className="flex flex-col gap-3">
            <h3 className="text-xs font-bold uppercase tracking-widest text-[#9ec5d8]">
              {ui.pippinSectionWares}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {items.map((item) => {
                const copy = getLocalizedShopItemCopy(
                  item.id,
                  item.name,
                  item.description,
                  language,
                );
                const owned = !item.repeatable && inv.ownedItemIds.includes(item.id);
                const equipped = owned && isItemEquipped(item);
                const charges = item.repeatable ? inv.consumableCharges[item.id] ?? 0 : 0;
                const check = canPurchaseShopItem(inv, item.id);
                const isPearl = item.currency === 'star_pearls';

                return (
                  <div
                    key={item.id}
                    data-testid={`pippin-item-${item.id}`}
                    className={`rounded-xl p-3.5 border flex flex-col justify-between gap-3 transition-colors ${
                      equipped
                        ? 'bg-[#122e30]/92 border-[#34d399]/60'
                        : owned
                          ? 'bg-[#152633]/90 border-[#67e8f9]/45'
                          : 'bg-[#0f1d26]/90 border-[#67e8f9]/22'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-[#0b161e] border border-[#67e8f9]/25 flex items-center justify-center shrink-0 mt-0.5">
                          {getCategoryIcon(item.category)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#ecfeff] leading-snug">
                            {copy.name}
                          </div>
                          <p className="text-xs text-[#b7d1df] leading-relaxed mt-0.5">
                            {copy.description}
                          </p>
                        </div>
                      </div>

                      {!owned && (
                        <div
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono-num font-bold shrink-0 ${
                            isPearl
                              ? 'bg-[#261a3b] border border-[#c084fc]/45 text-[#e9d5ff]'
                              : 'bg-[#2b2010] border border-[#f59e0b]/45 text-[#fde047]'
                          }`}
                        >
                          {isPearl ? (
                            <Star className="w-3.5 h-3.5 text-[#d8b4fe]" aria-hidden="true" />
                          ) : (
                            <Sun className="w-3.5 h-3.5 text-[#fbbf24]" aria-hidden="true" />
                          )}
                          <span>{item.price}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      {item.repeatable ? (
                        <>
                          {charges > 0 && (
                            <button
                              type="button"
                              data-testid={`pippin-use-${item.id}`}
                              onClick={() => onUseTreat(item.id)}
                              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#f9a8d4] hover:bg-[#fbcfe8] text-[#2a1020] font-bold text-xs cursor-pointer active:scale-95 transition-transform"
                            >
                              {ui.shopUseBtn(charges)}
                            </button>
                          )}
                          <button
                            type="button"
                            data-testid={`pippin-buy-${item.id}`}
                            disabled={!check.ok}
                            onClick={() => onPurchaseItem(item.id)}
                            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg font-bold text-xs transition-transform ${
                              check.ok
                                ? 'bg-[#7fe5d8] hover:bg-[#99f6e4] text-[#0c242b] cursor-pointer active:scale-95'
                                : 'bg-[#192832] text-[#7b97a6] border border-[#67e8f9]/15 cursor-not-allowed'
                            }`}
                          >
                            {check.ok
                              ? ui.shopBuyBtn
                              : ui.shopNeedMore(check.missingAmount ?? item.price)}
                          </button>
                        </>
                      ) : owned ? (
                        <button
                          type="button"
                          data-testid={`pippin-equip-${item.id}`}
                          onClick={() => handleToggleEquip(item)}
                          className={`min-h-[40px] px-4 py-1.5 rounded-lg font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform ${
                            equipped
                              ? 'bg-[#10382e] border border-[#34d399]/65 text-[#6ee7b7] hover:bg-[#164a3d]'
                              : 'bg-[#7fe5d8] hover:bg-[#99f6e4] text-[#0c242b]'
                          }`}
                        >
                          {equipped && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                          <span>
                            {equipped
                              ? item.category === 'sanctuary_theme'
                                ? `${ui.shopEquippedLabel} · ${ui.shopClassicThemeBtn}`
                                : ui.shopEquippedLabel
                              : ui.shopEquipBtn}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid={`pippin-buy-${item.id}`}
                          disabled={!check.ok}
                          onClick={() => onPurchaseItem(item.id)}
                          className={`min-h-[40px] px-4 py-1.5 rounded-lg font-bold text-xs transition-transform ${
                            check.ok
                              ? 'bg-[#7fe5d8] hover:bg-[#99f6e4] text-[#0c242b] cursor-pointer active:scale-95'
                              : 'bg-[#192832] text-[#7b97a6] border border-[#67e8f9]/15 cursor-not-allowed'
                          }`}
                        >
                          {check.ok
                            ? ui.shopBuyBtn
                            : ui.shopNeedMore(check.missingAmount ?? item.price)}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
