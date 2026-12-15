import { useState } from 'react';
import { X, Compass, Sparkles, Trophy, Wand2 } from 'lucide-react';
import {
  getLocalizedDivineFinishLabel,
  getLocalizedDivinePassive,
  getLocalizedQQAbility,
  getLocalizedQQRiddle,
  getLocalizedRarityLabel,
  getLocalizedShortZoneLabel,
  getLocalizedSpeciesLabel,
  getUi,
  type Language,
} from '../game/i18n';
import {
  TROPHY_BADGE_DEFS,
  evaluateEarnedBadges,
  type TrophyAlmanacData,
} from '../game/trophyAlmanac';
import {
  RARITY_META,
  RARITY_ORDER,
  type HudSnapshot,
  type QQCreature,
  type Rarity,
} from '../game/types';
import { QQPortraitSVG } from './QQEmblemSVG';
import { TrophyAlmanacPanel } from './TrophyAlmanacPanel';

interface SatchelModalProps {
  hud: HudSnapshot;
  allQQs: readonly QQCreature[];
  almanac: TrophyAlmanacData;
  language: Language;
  onClose: () => void;
  onEquip: (qqId: string, slot: 0 | 1 | 2) => void;
  onSpawnWildQQ: () => void;
  onToggleFavoriteSeed: (seed: string) => void;
  onPlaySeed: (seed: string) => void;
}

export function SatchelModal({
  hud,
  allQQs,
  almanac,
  language,
  onClose,
  onEquip,
  onSpawnWildQQ,
  onToggleFavoriteSeed,
  onPlaySeed,
}: SatchelModalProps) {
  const ui = getUi(language);
  const [tab, setTab] = useState<'collection' | 'riddles' | 'trophies'>('collection');
  const [rarityFilter, setRarityFilter] = useState<Rarity | 'all'>('all');
  const earnedBadgeCount = evaluateEarnedBadges(almanac).length;

  const collectedQQs = allQQs.filter((q) => hud.collectedIds.includes(q.id));
  const filteredCollected =
    rarityFilter === 'all'
      ? collectedQQs
      : collectedQQs.filter((q) => q.rarity === rarityFilter);

  // Keep secret underground Prism Grotto QQs hidden from Clues until the player discovers the waterfall portal!
  const unfoundQQs = allQQs.filter(
    (q) => !hud.collectedIds.includes(q.id) && (!q.isCavernSecret || hud.cavernVisited),
  );
  const surfaceQQsTotal = hud.totalQQs || allQQs.filter((q) => !q.isCavernSecret).length;
  const surfaceCollectedCount = collectedQQs.filter((q) => !q.isCavernSecret).length;
  const secretIdSet = new Set(allQQs.filter((q) => q.isCavernSecret).map((q) => q.id));
  const surfaceSecuredCount = hud.securedIds.filter((id) => !secretIdSet.has(id)).length;
  const secretSecuredCount = hud.securedIds.length - surfaceSecuredCount;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center safe-area-modal bg-[#0a1013]/75"
      role="dialog"
      aria-modal="true"
      aria-label={ui.almanacTitle}
    >
      <div className="w-full max-w-[860px] max-h-[90dvh] sm:max-h-[85dvh] flex flex-col rounded-2xl bg-[#142024] border border-[#e3c37d]/45 shadow-[0_24px_64px_rgba(5,9,12,0.85)] overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap sm:flex-nowrap items-start sm:items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#e3c37d]/20">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#fbf4e1]">
              {ui.almanacTitle}
            </h2>
            <p className="text-xs sm:text-[13px] text-[#d5ccb5] mt-1 leading-relaxed">
              <span className="font-semibold text-[#fbf4e1]">
                {ui.foundCount(surfaceCollectedCount, surfaceQQsTotal)}
              </span>
              {hud.secretFoundCount > 0 && (
                <>
                  {' '}
                  <span className="text-[#d8b4fe] font-semibold">
                    (+{hud.secretFoundCount}/{hud.secretTotalCount} {ui.secretGrottoBadge})
                  </span>
                </>
              )}
              {' · '}
              <span className="text-[#9ee6bc]">
                {ui.safeAtCampCount(surfaceSecuredCount, hud.sanctuaryCapacity)}
                {secretSecuredCount > 0 ? ` (+${secretSecuredCount})` : ''}
              </span>
              {hud.carryingIds.length > 0 && (
                <>
                  {' · '}
                  <span className="text-[#fbbf24]">{ui.withYouCount(hud.carryingIds.length)}</span>
                </>
              )}
              {hud.jailedIds.length > 0 && (
                <>
                  {' · '}
                  <span className="text-[#fca5a5]">{ui.jailedCount(hud.jailedIds.length)}</span>
                </>
              )}
              {' · '}
              <span className="text-[#f4c678]">
                {hud.woodCount} {ui.woodShort}
              </span>
              {' · '}
              <span className="text-[#b8d4e8]">
                {hud.stoneCount} {ui.stoneShort}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="summon-wild-qq-btn"
              onClick={onSpawnWildQQ}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 sm:px-3.5 py-2 rounded-lg bg-[#22393d] hover:bg-[#2c4b50] border border-[#e3c37d]/45 text-xs font-semibold text-[#f7e7bf] cursor-pointer transition-colors whitespace-nowrap active:scale-95"
            >
              <Wand2 className="w-3.5 h-3.5 text-[#f2d68d]" aria-hidden="true" />
              <span className="hidden xs:inline sm:inline">{ui.summonWildQQ}</span>
              <span className="sm:hidden">{ui.summonShort}</span>
            </button>
            <button
              type="button"
              aria-label={ui.almanacTitle}
              onClick={onClose}
              className="w-10 h-10 rounded-lg bg-[#1d2d33] hover:bg-[#273c44] text-[#f5ebd2] flex items-center justify-center cursor-pointer transition-colors active:scale-95 shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs & Rarity Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 sm:px-6 py-2.5 sm:py-3 border-b border-[#e3c37d]/15 bg-[#101a1d]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('collection')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                tab === 'collection'
                  ? 'bg-[#e4ba64] text-[#141f23]'
                  : 'bg-[#1b292e] text-[#d5ccb5] hover:text-[#fbf4e1]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {ui.collectedTab(collectedQQs.length)}
            </button>
            <button
              type="button"
              onClick={() => setTab('riddles')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                tab === 'riddles'
                  ? 'bg-[#e4ba64] text-[#141f23]'
                  : 'bg-[#1b292e] text-[#d5ccb5] hover:text-[#fbf4e1]'
              }`}
            >
              <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {ui.cluesTab(unfoundQQs.length)}
            </button>
            <button
              type="button"
              data-testid="satchel-tab-trophies"
              onClick={() => setTab('trophies')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                tab === 'trophies'
                  ? 'bg-[#e4ba64] text-[#141f23]'
                  : 'bg-[#1b292e] text-[#d5ccb5] hover:text-[#fbf4e1]'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {ui.trophiesTab(earnedBadgeCount, TROPHY_BADGE_DEFS.length)}
            </button>
          </div>

          {tab === 'collection' && (
            <div className="flex items-center gap-1 overflow-x-auto touch-scroll-x pb-0.5">
              <button
                type="button"
                onClick={() => setRarityFilter('all')}
                className={`min-h-[36px] px-2 sm:px-2.5 py-1 rounded text-[11px] sm:text-xs font-medium cursor-pointer transition-colors shrink-0 ${
                  rarityFilter === 'all'
                    ? 'bg-[#2a3e44] text-[#fbf4e1]'
                    : 'text-[#aba28d] hover:text-[#ece4d0]'
                }`}
              >
                {ui.allFilter}
              </button>
              {RARITY_ORDER.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRarityFilter(r)}
                  className={`min-h-[36px] px-2 sm:px-2.5 py-1 rounded text-[11px] sm:text-xs font-medium cursor-pointer transition-colors shrink-0 ${
                    rarityFilter === r
                      ? 'bg-[#2a3e44] text-[#fbf4e1]'
                      : 'text-[#aba28d] hover:text-[#ece4d0]'
                  }`}
                  style={rarityFilter === r ? { color: RARITY_META[r].color } : undefined}
                >
                  {getLocalizedRarityLabel(r, language)}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 sanctuary-scroll touch-scroll">
          {tab === 'collection' ? (
            filteredCollected.length === 0 ? (
              <div className="py-12 sm:py-14 text-center flex flex-col items-center gap-2">
                <p className="font-display text-lg text-[#f2e8cf]">
                  {collectedQQs.length === 0
                    ? ui.noQQsYet
                    : ui.noRarityYet(getLocalizedRarityLabel(rarityFilter as Rarity, language))}
                </p>
                <p className="text-sm text-[#c7bfa9] max-w-[38ch] leading-relaxed">
                  {ui.emptySatchelTip}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredCollected.map((qq) => {
                  const meta = RARITY_META[qq.rarity];
                  const equippedIdx = hud.equippedSlots.indexOf(qq.id);
                  const isSecured = hud.securedIds.includes(qq.id);
                  const isJailed = hud.jailedIds.includes(qq.id);
                  const speciesLabel = getLocalizedSpeciesLabel(qq.dna.archetype, language);
                  const divineColorLabel = qq.dna.divineFinish
                    ? getLocalizedDivineFinishLabel(qq.dna.divineFinish, language)
                    : null;
                  const abilityCopy = getLocalizedQQAbility(qq, language);
                  const passiveCopy = qq.divinePassive
                    ? getLocalizedDivinePassive(qq.divinePassive.kind, language)
                    : null;

                  return (
                    <div
                      key={qq.id}
                      className="p-4 rounded-xl bg-[#19272c] border flex flex-col gap-3"
                      style={{ borderColor: meta.borderTint }}
                    >
                      {/* Clean Top Identity Row */}
                      <div className="flex items-center gap-3.5">
                        <QQPortraitSVG qq={qq} size={56} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display text-lg font-bold text-[#fbf4e1] truncate">
                              {qq.name}
                            </h3>
                            <span
                              className="text-xs font-semibold px-2 py-0.5 rounded-full shrink-0"
                              style={{
                                color: meta.color,
                                backgroundColor: meta.bgTint,
                              }}
                            >
                              {getLocalizedRarityLabel(qq.rarity, language)}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-[#c7bfa9]">
                            <span className="font-medium text-[#ebe3cf]">
                              {divineColorLabel ? `${divineColorLabel} ${speciesLabel}` : speciesLabel}
                            </span>
                            {qq.isCavernSecret && (
                              <span className="px-1.5 py-0.5 rounded bg-[#7c3aed]/35 border border-[#c084fc]/55 text-[10px] font-semibold text-[#e9d5ff]">
                                {ui.secretGrottoBadge}
                              </span>
                            )}
                            <span aria-hidden="true" className="text-[#78888d]">·</span>
                            <span>{getLocalizedShortZoneLabel(qq.zone, language)}</span>
                            <span aria-hidden="true" className="text-[#78888d]">·</span>
                            <span
                              className={
                                isSecured
                                  ? 'text-[#9ee6bc] font-semibold'
                                  : isJailed
                                    ? 'text-[#fca5a5] font-semibold'
                                    : 'text-[#fbbf24] font-semibold'
                              }
                            >
                              {isSecured
                                ? ui.safeAtCampBadge
                                : isJailed
                                  ? ui.inJailBadge
                                  : ui.withYouBadge}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Simple, Easy-to-Read Power Summary */}
                      <div className="rounded-lg bg-[#121e22] border border-[#e3c37d]/15 px-3 py-2.5 flex flex-col gap-1.5">
                        <p className="text-[13px] sm:text-sm text-[#f4ede0] leading-snug">
                          <span className="font-semibold text-[#f5d484]">{abilityCopy.name}:</span>{' '}
                          {abilityCopy.description}
                        </p>
                        {passiveCopy && (
                          <p className="text-xs sm:text-[13px] text-[#fef08a] leading-snug pt-1 border-t border-[#fef08a]/15">
                            <span className="font-semibold">{passiveCopy.name}:</span>{' '}
                            <span className="text-[#f5efcf]">{passiveCopy.description}</span>
                          </p>
                        )}
                      </div>

                      {/* Equip to Companion Slot 1 / 2 / 3 */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-xs text-[#b7ae98]">
                          {equippedIdx >= 0 ? ui.inSlot(equippedIdx + 1) : ui.pickSlot}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {([0, 1, 2] as const).map((slot) => {
                            const active = equippedIdx === slot;
                            return (
                              <button
                                key={slot}
                                type="button"
                                onClick={() => onEquip(qq.id, slot)}
                                className={`min-h-[36px] px-2.5 py-1 rounded text-xs font-mono-num font-semibold cursor-pointer transition-colors active:scale-95 ${
                                  active
                                    ? 'bg-[#e4ba64] text-[#141f23]'
                                    : 'bg-[#23353b] hover:bg-[#2f4750] text-[#ede5d2]'
                                }`}
                              >
                                {ui.slotLabel(slot + 1)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : tab === 'trophies' ? (
            <TrophyAlmanacPanel
              almanac={almanac}
              currentSeed={hud.seed}
              language={language}
              onToggleFavoriteSeed={onToggleFavoriteSeed}
              onPlaySeed={onPlaySeed}
            />
          ) : (
            <div className="flex flex-col gap-3">
              {unfoundQQs.map((qq) => {
                const unlocked = hud.unlockedRiddleIds.includes(qq.id);
                const meta = RARITY_META[qq.rarity];
                return (
                  <div
                    key={qq.id}
                    className="p-4 rounded-xl bg-[#18252a] border border-[#e3c37d]/20 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className="font-semibold px-2 py-0.5 rounded-full"
                          style={{
                            color: meta.color,
                            backgroundColor: meta.bgTint,
                          }}
                        >
                          {getLocalizedRarityLabel(qq.rarity, language)}
                        </span>
                        <span className="font-medium text-[#dfd6c2]">
                          {getLocalizedShortZoneLabel(qq.zone, language)}
                        </span>
                      </div>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                          unlocked
                            ? 'bg-[#233a33] text-[#9ee6bc]'
                            : 'bg-[#232f35] text-[#9aa4a8]'
                        }`}
                      >
                        {unlocked ? ui.clueOpen : ui.locked}
                      </span>
                    </div>
                    <p
                      className={`text-sm sm:text-[15px] leading-relaxed ${
                        unlocked ? 'text-[#fbf4e1]' : 'text-[#9aa4a8]'
                      }`}
                    >
                      {unlocked ? getLocalizedQQRiddle(qq, language) : ui.lockedClueText}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
