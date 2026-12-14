import {
  Check,
  Crown,
  Flame,
  Home,
  ScrollText,
  Shirt,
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
import type { HudSnapshot } from '../game/types';

interface OasisShopModalProps {
  hud: HudSnapshot;
  language: Language;
  onClose: () => void;
  onAcceptQuest: () => void;
  onCompleteQuest: () => void;
  onPurchaseItem: (itemId: string) => void;
  onEquipStyle: (partial: Partial<GuardianStyleSelection>) => void;
  onEquipTheme: (themeId: string | null) => void;
  onUseTreat: (itemId: string) => void;
}

/**
 * Cute friendly Merchant Scorch Scorpion Trader emblem for the Bazaar header.
 */
function MerchantScorchEmblem() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 drop-shadow-[0_4px_10px_rgba(251,191,36,0.35)]"
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="30" fill="#2a1610" stroke="#f59e0b" strokeWidth="2.5" />
      {/* Arched golden scorpion tail + glowing lantern */}
      <path
        d="M 46 42 Q 55 24 44 13 Q 38 9 34 14"
        fill="none"
        stroke="#f59e0b"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="34" cy="18" r="4.5" fill="#fde047" />
      <circle cx="34" cy="18" r="2.2" fill="#fffbeb" />
      {/* Friendly terracotta body & waving pincers */}
      <ellipse cx="30" cy="40" rx="14" ry="11" fill="#d96b27" />
      <ellipse cx="30" cy="42" rx="9" ry="6" fill="#fbe2b4" />
      <path d="M 18 39 Q 10 34 12 27" fill="none" stroke="#f4a83b" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M 42 39 Q 50 34 48 27" fill="none" stroke="#f4a83b" strokeWidth="4.5" strokeLinecap="round" />
      {/* Crimson & gold merchant turban with turquoise jewel */}
      <ellipse cx="30" cy="27" rx="10" ry="6.5" fill="#b91c1c" />
      <rect x="20" y="28" width="20" height="3.2" rx="1.6" fill="#f6c453" />
      <polygon points="30,22 33,26 30,30 27,26" fill="#2dd4bf" />
      {/* Big cheerful eyes & smile */}
      <circle cx="25.5" cy="36" r="2.6" fill="#1b1210" />
      <circle cx="34.5" cy="36" r="2.6" fill="#1b1210" />
      <circle cx="24.8" cy="35.2" r="0.9" fill="#ffffff" />
      <circle cx="33.8" cy="35.2" r="0.9" fill="#ffffff" />
      <path d="M 27 41 Q 30 44 33 41" fill="none" stroke="#5b1f0d" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function getCategoryIcon(category: ShopItemDef['category']) {
  switch (category) {
    case 'guardian_cloak':
      return <Shirt className="w-4 h-4 text-[#fbbf24]" aria-hidden="true" />;
    case 'guardian_hat':
      return <Crown className="w-4 h-4 text-[#5eead4]" aria-hidden="true" />;
    case 'guardian_aura':
      return <Sparkles className="w-4 h-4 text-[#f9a8d4]" aria-hidden="true" />;
    case 'sanctuary_theme':
      return <Home className="w-4 h-4 text-[#fb923c]" aria-hidden="true" />;
    case 'firework_pack':
      return <Flame className="w-4 h-4 text-[#fde047]" aria-hidden="true" />;
    default:
      return <Sun className="w-4 h-4 text-[#fde047]" aria-hidden="true" />;
  }
}

export function OasisShopModal({
  hud,
  language,
  onClose,
  onAcceptQuest,
  onCompleteQuest,
  onPurchaseItem,
  onEquipStyle,
  onEquipTheme,
  onUseTreat,
}: OasisShopModalProps) {
  const ui = getUi(language);
  const oasisItems = getShopItemsByVendor('oasis_bazaar');
  const inv = hud.shopInventory;
  const sunTokens = inv.wallet.sun_tokens ?? 0;
  const starPearls = inv.wallet.star_pearls ?? 0;

  const questDone = hud.oasisQuestStatus === 'completed';
  const questReady =
    !questDone &&
    (hud.oasisQuestStatus === 'ready_to_turn_in' ||
      hud.sunfireDatesCollected >= hud.sunfireDatesTarget);
  const questActive = hud.oasisQuestStatus === 'active';
  const questPct = Math.min(
    100,
    Math.round((hud.sunfireDatesCollected / Math.max(1, hud.sunfireDatesTarget)) * 100),
  );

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
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#091115]/78 backdrop-blur-sm safe-area-modal"
      data-testid="oasis-shop-modal"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-[820px] max-h-[90dvh] flex flex-col rounded-2xl bg-[#161c22]/96 border border-[#f59e0b]/45 shadow-[0_24px_64px_rgba(4,8,12,0.85)] overflow-hidden">
        {/* Header with Merchant Scorch & Wallet */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-gradient-to-r from-[#2c1910]/95 via-[#1c2329]/95 to-[#132629]/95 border-b border-[#f59e0b]/30">
          <div className="flex items-center gap-3 min-w-0">
            <MerchantScorchEmblem />
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-[#fef3c7] leading-tight truncate">
                {ui.oasisShopTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#5eead4] font-medium truncate">
                {ui.oasisShopSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 ml-auto">
            <div
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2a1f10] border border-[#f59e0b]/50 text-[#fde047] font-mono-num text-sm font-bold"
              data-testid="shop-wallet-sun-tokens"
              title={ui.sunTokensLabel}
            >
              <Sun className="w-4 h-4 text-[#fbbf24]" aria-hidden="true" />
              <span>{sunTokens}</span>
            </div>
            <div
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1f1830] border border-[#c084fc]/50 text-[#e9d5ff] font-mono-num text-sm font-bold"
              data-testid="shop-wallet-star-pearls"
              title={ui.starPearlsLabel}
            >
              <Star className="w-4 h-4 text-[#d8b4fe]" aria-hidden="true" />
              <span>{starPearls}</span>
            </div>
            <button
              type="button"
              data-testid="oasis-shop-close-btn"
              onClick={onClose}
              aria-label={ui.shopCloseBtn}
              className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl bg-[#222d34] hover:bg-[#2d3b44] border border-[#e3c37d]/30 text-[#fbf4e1] cursor-pointer active:scale-95 transition-transform"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-4 sm:p-6 flex flex-col gap-5">
          {/* Desert Quest Banner Card */}
          <div
            className="rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-[#2a1d12]/90 via-[#1d2529]/90 to-[#112829]/90 border border-[#fbbf24]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            data-testid="oasis-quest-card"
          >
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#fbbf24]">
                <ScrollText className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{ui.oasisQuestTitle}</span>
              </div>
              <p className="text-sm text-[#f4edd9] leading-snug">{ui.oasisQuestSummary}</p>
              <p className="text-xs text-[#99f6e4] font-medium">{ui.oasisQuestRewardLine}</p>

              {/* Progress Bar */}
              {!questDone && (
                <div className="mt-1.5 flex items-center gap-2.5 max-w-[320px]">
                  <div className="flex-1 h-2.5 rounded-full bg-[#0d161b] border border-[#fbbf24]/30 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#f59e0b] to-[#fde047] transition-all duration-300"
                      style={{ width: `${questPct}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono-num font-semibold text-[#fde68a] whitespace-nowrap">
                    {ui.oasisQuestProgress(hud.sunfireDatesCollected, hud.sunfireDatesTarget)}
                  </span>
                </div>
              )}
            </div>

            <div className="shrink-0 flex items-center">
              {questDone ? (
                <div
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#10382e] border border-[#34d399]/50 text-[#6ee7b7] text-xs sm:text-sm font-semibold"
                  data-testid="oasis-quest-done-badge"
                >
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{ui.oasisQuestDoneBadge}</span>
                </div>
              ) : questReady ? (
                <button
                  type="button"
                  data-testid="oasis-quest-complete-btn"
                  onClick={onCompleteQuest}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#f59e0b] to-[#fbbf24] hover:from-[#fbbf24] hover:to-[#fde047] text-[#1a1308] font-bold text-sm cursor-pointer shadow-[0_6px_20px_rgba(245,158,11,0.4)] active:scale-[0.98] transition-transform whitespace-nowrap"
                >
                  {ui.oasisQuestTurnInBtn}
                </button>
              ) : !questActive ? (
                <button
                  type="button"
                  data-testid="oasis-quest-accept-btn"
                  onClick={onAcceptQuest}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#e4ba64] hover:bg-[#f0ca78] text-[#162024] font-bold text-sm cursor-pointer active:scale-[0.98] transition-transform whitespace-nowrap"
                >
                  {ui.oasisQuestAcceptBtn}
                </button>
              ) : (
                <span className="px-3.5 py-2 rounded-xl bg-[#1d2a30] border border-[#fbbf24]/30 text-[#fde68a] text-xs font-semibold">
                  {ui.oasisQuestProgress(hud.sunfireDatesCollected, hud.sunfireDatesTarget)}
                </span>
              )}
            </div>
          </div>

          {/* Shop Wares Grid */}
          <div className="flex flex-col gap-3">
            <h3 className="text-xs font-bold uppercase tracking-widest text-[#cbbd9f]">
              {ui.shopSectionWares}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {oasisItems.map((item) => {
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
                    data-testid={`shop-item-${item.id}`}
                    className={`rounded-xl p-3.5 border flex flex-col justify-between gap-3 transition-colors ${
                      equipped
                        ? 'bg-[#192b28]/92 border-[#34d399]/60'
                        : owned
                          ? 'bg-[#1a242c]/90 border-[#fbbf24]/40'
                          : 'bg-[#131d23]/90 border-[#e3c37d]/22'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-[#0d151a] border border-[#e3c37d]/25 flex items-center justify-center shrink-0 mt-0.5">
                          {getCategoryIcon(item.category)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#fbf4e1] leading-snug">
                            {copy.name}
                          </div>
                          <p className="text-xs text-[#c7bfa9] leading-relaxed mt-0.5">
                            {copy.description}
                          </p>
                        </div>
                      </div>

                      {/* Price Pill */}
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

                    {/* Action Row */}
                    <div className="flex items-center justify-end gap-2">
                      {item.repeatable ? (
                        <>
                          {charges > 0 && (
                            <button
                              type="button"
                              data-testid={`shop-use-${item.id}`}
                              onClick={() => onUseTreat(item.id)}
                              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#2dd4bf] hover:bg-[#5eead4] text-[#092422] font-bold text-xs cursor-pointer active:scale-95 transition-transform"
                            >
                              {ui.shopUseBtn(charges)}
                            </button>
                          )}
                          <button
                            type="button"
                            data-testid={`shop-buy-${item.id}`}
                            disabled={!check.ok}
                            onClick={() => onPurchaseItem(item.id)}
                            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg font-bold text-xs transition-transform ${
                              check.ok
                                ? 'bg-[#e4ba64] hover:bg-[#f0ca78] text-[#152024] cursor-pointer active:scale-95'
                                : 'bg-[#1c252b] text-[#8c897d] border border-[#e3c37d]/15 cursor-not-allowed'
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
                          data-testid={`shop-equip-${item.id}`}
                          onClick={() => handleToggleEquip(item)}
                          className={`min-h-[40px] px-4 py-1.5 rounded-lg font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform ${
                            equipped
                              ? 'bg-[#10382e] border border-[#34d399]/65 text-[#6ee7b7] hover:bg-[#164a3d]'
                              : 'bg-[#e4ba64] hover:bg-[#f0ca78] text-[#152024]'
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
                          data-testid={`shop-buy-${item.id}`}
                          disabled={!check.ok}
                          onClick={() => onPurchaseItem(item.id)}
                          className={`min-h-[40px] px-4 py-1.5 rounded-lg font-bold text-xs transition-transform ${
                            check.ok
                              ? 'bg-[#e4ba64] hover:bg-[#f0ca78] text-[#152024] cursor-pointer active:scale-95'
                              : 'bg-[#1c252b] text-[#8c897d] border border-[#e3c37d]/15 cursor-not-allowed'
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
