import { Check, Crown, Lock, Shirt, Sparkles, X } from 'lucide-react';
import {
  GUARDIAN_AURA_PRESETS,
  GUARDIAN_CLOAK_PRESETS,
  GUARDIAN_HAT_PRESETS,
  isCosmeticUnlocked,
  type GuardianPlayerSlot,
  type GuardianStyleSelection,
} from '../game/cosmetics';
import { getLocalizedCosmeticName, getUi, type Language } from '../game/i18n';
import { getShopItemById } from '../game/shopCatalog';
import type { HudSnapshot } from '../game/types';

interface GuardianStyleModalProps {
  hud: HudSnapshot;
  language: Language;
  onClose: () => void;
  onEquipStyle: (partial: Partial<GuardianStyleSelection>) => void;
}

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

export function GuardianStyleModal({
  hud,
  language,
  onClose,
  onEquipStyle,
}: GuardianStyleModalProps) {
  const ui = getUi(language);
  const slot: GuardianPlayerSlot = hud.coop.role === 'guest' ? 'p2' : 'p1';
  const activeStyle = slot === 'p2' ? hud.p2GuardianStyle : hud.guardianStyle;
  const ownedIds = hud.shopInventory.ownedItemIds;
  const playerShort = slot === 'p2' ? ui.p2Short : ui.p1Short;

  const getUnlockHint = (shopItemId?: string): string => {
    if (!shopItemId) return '';
    const item = getShopItemById(shopItemId);
    if (item?.vendor === 'pippin_frost_scoops') return ui.wardrobeLockedPippin;
    return ui.wardrobeLockedOasis;
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#081014]/78 backdrop-blur-sm safe-area-modal"
      data-testid="guardian-style-modal"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-[740px] max-h-[88dvh] flex flex-col rounded-2xl bg-[#131e24]/96 border border-[#e3c37d]/45 shadow-[0_24px_64px_rgba(4,8,12,0.85)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-gradient-to-r from-[#1c2b30]/95 via-[#162228]/95 to-[#241c30]/95 border-b border-[#e3c37d]/30">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#20333b] border border-[#e3c37d]/45 flex items-center justify-center shrink-0">
              <Shirt className="w-5 h-5 text-[#fde047]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-[#fbf4e1] leading-tight truncate">
                {ui.wardrobeTitle}
              </h2>
              <p className="text-xs text-[#9ecbe0] truncate">
                {ui.wardrobeSubtitle(playerShort)}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="guardian-style-close-btn"
            onClick={onClose}
            aria-label={ui.wardrobeCloseBtn}
            className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl bg-[#202d34] hover:bg-[#2b3c46] border border-[#e3c37d]/30 text-[#fbf4e1] cursor-pointer active:scale-95 transition-transform"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-4 sm:p-6 flex flex-col gap-5">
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
        </div>
      </div>
    </div>
  );
}
