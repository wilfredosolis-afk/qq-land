import { memo, useMemo, useState } from 'react';
import {
  Backpack,
  Check,
  Copy,
  Fish,
  Flame,
  Flower2,
  Gamepad2,
  Gem,
  Hammer,
  Mountain,
  Music,
  Pause,
  ScrollText,
  Shirt,
  Smile,
  Sparkles,
  Sun,
  Trees,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { GuardianEmoteId } from '../game/cosmetics';
import { countClaimableBounties } from '../game/dailyBounties';
import {
  RARITY_META,
  type HudSnapshot,
  type QQCreature,
} from '../game/types';
import { type WildflowerKind } from '../game/cottageQuests';
import {
  getLocalizedAbilityTypeName,
  getLocalizedDivinePassive,
  getLocalizedQQAbility,
  getLocalizedRarityLabel,
  getLocalizedSpeciesLabel,
  getLocalizedWildflowerName,
  getLocalizedZoneLabel,
  getUi,
  type Language,
} from '../game/i18n';
import { PLAYABLE_RADIUS, SAFE_HAVEN_RADIUS } from '../game/terrain';
import { PARTY_MUSIC_ATTRIBUTION } from '../game/qqMusicScore';
import { evaluateOnboardingGuide } from '../game/saveRun';
import { QQPortraitSVG, VitalityHeartSVG } from './QQEmblemSVG';
import { TouchActionCluster, TouchJoystick } from './TouchControls';

interface GameHudProps {
  hud: HudSnapshot;
  allQQs: readonly QQCreature[];
  language: Language;
  touchMode: boolean;
  onboardingDismissed: boolean;
  onDismissOnboarding: () => void;
  onToggleTouchMode: () => void;
  onTouchMove: (x: number, z: number) => void;
  onTouchSprint: (active: boolean) => void;
  onTouchJumpStart: () => void;
  onTouchJumpEnd: () => void;
  onInteract: () => void;
  onFulfillCottageQuest: () => void;
  onToggleParadeWhistle: () => void;
  onStokeFire: () => void;
  onUpgradeSanctuary: () => void;
  onActivateSlot: (slot: 0 | 1 | 2) => void;
  onOpenSatchel: () => void;
  onOpenBounties: () => void;
  onOpenStyleModal: () => void;
  onTriggerEmote: (emoteId: GuardianEmoteId) => void;
  onToggleMute: () => void;
  onPause: () => void;
  onLaunchFireworks: () => void;
  onEncoreDance: () => void;
  onOpenVictorySummary: () => void;
}

export const GameHud = memo(function GameHud({
  hud,
  allQQs,
  language,
  touchMode,
  onboardingDismissed,
  onDismissOnboarding,
  onToggleTouchMode,
  onTouchMove,
  onTouchSprint,
  onTouchJumpStart,
  onTouchJumpEnd,
  onInteract,
  onFulfillCottageQuest,
  onToggleParadeWhistle,
  onStokeFire,
  onUpgradeSanctuary,
  onActivateSlot,
  onOpenSatchel,
  onOpenBounties,
  onOpenStyleModal,
  onTriggerEmote,
  onToggleMute,
  onPause,
  onLaunchFireworks,
  onEncoreDance,
  onOpenVictorySummary,
}: GameHudProps) {
  const [copiedRoomCode, setCopiedRoomCode] = useState(false);
  const [emoteWheelOpen, setEmoteWheelOpen] = useState(false);
  const ui = getUi(language);
  const qqById = useMemo(() => {
    const map = new Map<string, QQCreature>();
    for (let i = 0; i < allQQs.length; i++) {
      map.set(allQQs[i].id, allQQs[i]);
    }
    return map;
  }, [allQQs]);
  const totalQQs = hud.totalQQs || allQQs.filter((q) => !q.isCavernSecret).length;
  const surfaceFoundCount = hud.collectedIds.length - (hud.secretFoundCount ?? 0);
  const claimableBounties = countClaimableBounties(hud.dailyBounties);
  const carryingCount = hud.carryingIds.length;
  const securedSurfaceCount = hud.securedIds.filter(
    (id) => !qqById.get(id)?.isCavernSecret,
  ).length;
  const securedSecretCount = hud.securedIds.length - securedSurfaceCount;
  const securedCount = securedSurfaceCount;
  const jailedCount = hud.jailedIds.length;
  const droppedCount = hud.droppedQQs.length;
  const fuelPct = Math.max(0, Math.min(100, Math.round((hud.fireFuel / (hud.maxFireFuel || 100)) * 100)));
  const minimapRadiusPx = 44;
  const minimapWorldRadius = hud.inCavern ? 34 : PLAYABLE_RADIUS;
  const safeHavenMinimapR = Math.max(4.5, (SAFE_HAVEN_RADIUS / PLAYABLE_RADIUS) * minimapRadiusPx);

  const canStoke = hud.woodCount > 0 && hud.fireFuel < hud.maxFireFuel - 0.5;
  const onboardingGuide = evaluateOnboardingGuide({
    dismissed: onboardingDismissed,
    partyActive: hud.partyActive,
    collectedCount: hud.collectedIds.length,
    carryingCount,
    securedCount,
  });
  const onboardingText =
    onboardingGuide.stepId === 'find_otter'
      ? ui.onboardingFindOtter(touchMode)
      : onboardingGuide.stepId === 'bank_campfire'
        ? ui.onboardingBankCampfire
        : ui.onboardingFollowFireflies;

  const canUpgrade =
    hud.nextUpgradeStoneCost !== null && hud.stoneCount >= hud.nextUpgradeStoneCost;

  const activeBuffList: { label: string; sec: number; color: string }[] = [];
  if (hud.activeBuffs.banditStunSec > 0.1)
    activeBuffList.push({ label: getLocalizedAbilityTypeName('bandit_stun', language), sec: hud.activeBuffs.banditStunSec, color: '#38bdf8' });
  if (hud.activeBuffs.seekerPulseSec > 0.1)
    activeBuffList.push({ label: getLocalizedAbilityTypeName('seeker_pulse', language), sec: hud.activeBuffs.seekerPulseSec, color: '#fbbf24' });
  if (hud.activeBuffs.trueSightSec > 0.1)
    activeBuffList.push({ label: getLocalizedAbilityTypeName('true_sight', language), sec: hud.activeBuffs.trueSightSec, color: '#7dd3fc' });
  if (hud.activeBuffs.galeLeapSec > 0.1)
    activeBuffList.push({ label: getLocalizedAbilityTypeName('gale_leap', language), sec: hud.activeBuffs.galeLeapSec, color: '#6ee7b7' });
  if (hud.activeBuffs.hazardWardSec > 0.1)
    activeBuffList.push({ label: getLocalizedAbilityTypeName('hazard_ward', language), sec: hud.activeBuffs.hazardWardSec, color: '#5eead4' });
  if (hud.activeBuffs.harmonyCallSec > 0.1)
    activeBuffList.push({ label: getLocalizedAbilityTypeName('harmony_call', language), sec: hud.activeBuffs.harmonyCallSec, color: '#d8b4fe' });
  if (hud.activeBuffs.swiftPawsSec > 0.1)
    activeBuffList.push({ label: getLocalizedAbilityTypeName('swift_paws', language), sec: hud.activeBuffs.swiftPawsSec, color: '#fde047' });
  if (hud.activeBuffs.ribbonSwimSec > 0.1)
    activeBuffList.push({ label: getLocalizedAbilityTypeName('ribbon_swim', language), sec: hud.activeBuffs.ribbonSwimSec, color: '#f9a8d4' });
  if (hud.activeBuffs.somersaultDashSec > 0.1)
    activeBuffList.push({ label: getLocalizedAbilityTypeName('somersault_dash', language), sec: hud.activeBuffs.somersaultDashSec, color: '#fb923c' });

  const showBanditBanner =
    hud.thiefStatus &&
    (hud.thiefStatus.state === 'stalking' ||
      hud.thiefStatus.state === 'fleeing' ||
      hud.thiefStatus.state === 'hunting_divine' ||
      hud.thiefStatus.state === 'raiding_sanctuary' ||
      hud.thiefStatus.state === 'retrieving_drop' ||
      hud.thiefStatus.state === 'stunned' ||
      (hud.thiefStatus.state === 'burying' && hud.thiefStatus.distanceMeters <= 24));

  const renderContextualPromptAndSanctuary = (compact: boolean) => (
    <div className="flex flex-col items-center gap-1.5 sm:gap-2">
      {/* GRAND SANCTUARY PARTY LIVE CELEBRATION BAR — sits cleanly above bottom hotbar with zero top-HUD or touch-control overlap! */}
      {hud.partyActive && !hud.recentCapture && (
        <div
          className={`pointer-events-auto flex flex-wrap sm:flex-nowrap items-center justify-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 rounded-2xl bg-[#141d26]/94 border border-[#fbbf24]/75 shadow-[0_12px_32px_rgba(8,10,18,0.72)] ${
            compact ? 'max-w-[calc(100vw-230px)] sm:max-w-[460px]' : 'max-w-[94vw]'
          }`}
          data-testid="sanctuary-party-banner"
        >
          <div className="flex flex-col items-center sm:items-start text-center sm:text-left min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-[#fde047] whitespace-nowrap">
              <Music className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{ui.grandParty}</span>
              <span aria-hidden="true" className="text-[#fbbf24]/50">·</span>
              <span className="text-[#7dd3fc]">Art Deco {hud.installedArtDecoIds.length}/3</span>
            </div>
            {hud.partySpotlight && (
              <div
                className="text-xs sm:text-sm font-semibold text-[#fbf4e1] leading-snug mt-0.5 truncate max-w-[260px] sm:max-w-[320px]"
                data-testid="party-dance-spotlight"
              >
                {hud.partySpotlight.qqName}{' '}
                <span className="text-[#f9a8d4] font-medium">
                  · {hud.partySpotlight.danceLabel}
                </span>
              </div>
            )}
            <div
              className="text-[10px] text-[#c7bfa9]/90 leading-tight mt-0.5 truncate max-w-[260px] sm:max-w-[340px]"
              data-testid="party-music-credit"
            >
              <span>♪ </span>
              <a
                href={PARTY_MUSIC_ATTRIBUTION.url}
                target="_blank"
                rel="noopener noreferrer"
                onPointerDown={(e) => e.stopPropagation()}
                className="underline decoration-[#e6c57a]/45 hover:text-[#fbf4e1]"
              >
                {PARTY_MUSIC_ATTRIBUTION.title}
              </a>
              <span> — {PARTY_MUSIC_ATTRIBUTION.author} (</span>
              <a
                href={PARTY_MUSIC_ATTRIBUTION.licenseUrl}
                target="_blank"
                rel="noopener noreferrer"
                onPointerDown={(e) => e.stopPropagation()}
                className="underline decoration-[#e6c57a]/45 hover:text-[#fbf4e1]"
              >
                CC BY 4.0
              </a>
              <span>)</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              data-testid="party-encore-btn"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.currentTarget.blur();
                onEncoreDance();
              }}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[36px] rounded-xl bg-[#f472b6] hover:bg-[#f9a8d4] text-[#1a1019] font-semibold text-xs cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
            >
              <Music className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{ui.encoreDance}</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="party-fireworks-btn"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.currentTarget.blur();
                onLaunchFireworks();
              }}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[36px] rounded-xl bg-[#e4ba64] hover:bg-[#f2ca77] text-[#141f23] font-semibold text-xs cursor-pointer transition-transform active:scale-95"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{ui.fireworks}</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="party-victory-summary-btn"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenVictorySummary();
              }}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[36px] rounded-xl bg-[#22343c] hover:bg-[#2c444e] text-[#fbf4e1] border border-[#e6c57a]/45 font-medium text-xs cursor-pointer transition-transform active:scale-95"
            >
              <Trophy className="w-3.5 h-3.5 text-[#fde047] shrink-0" aria-hidden="true" />
              <span>{ui.summary}</span>
            </button>
          </div>
        </div>
      )}

      {/* 5-second Mini-Celebration Dance Indicator upon Campfire QQ Banking */}
      {!hud.partyActive && hud.miniCelebration && !hud.recentCapture && (
        <div
          className="pointer-events-none flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#18222a]/92 border border-[#f9a8d4]/65 shadow-[0_8px_22px_rgba(8,10,18,0.55)] text-xs sm:text-sm"
          data-testid="mini-celebration-banner"
        >
          <Music className="w-3.5 h-3.5 text-[#f9a8d4] shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[#fbf4e1]">{hud.miniCelebration.qqName}</span>
          <span className="text-[#fde047] font-medium">· {hud.miniCelebration.danceLabel}!</span>
        </div>
      )}

      {/* Compact Cozy Cottage Window Request Card while Peeking Inside */}
      {hud.activePeekCottage && (
        <div
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 rounded-xl bg-[#131f24]/92 border border-[#e8c77b]/55 shadow-[0_10px_24px_rgba(8,12,16,0.58)] max-w-[92vw] sm:max-w-[560px]"
          data-testid="cottage-peek-card"
        >
          <div className="flex flex-col text-left min-w-0">
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#fbf4e1]">
              <span>{hud.activePeekCottage.residentName}</span>
              <span aria-hidden="true" className="text-[#e3c37d]/60">·</span>
              <span className="text-[11px] sm:text-xs font-normal text-[#d6ccb2]">
                {hud.activePeekCottage.residentSubtitle}
              </span>
            </div>
            {hud.activePeekCottage.requestPrompt && (
              <span className="text-[11px] sm:text-xs text-[#f2dfae] leading-snug mt-0.5">
                {hud.activePeekCottage.requestCompleted
                  ? hud.activePeekCottage.cottageId === 'otter_family'
                    ? hud.activePeekCottage.requestPrompt
                    : ui.cottageThankYou(hud.activePeekCottage.rewardName ?? 'Art Deco')
                  : hud.activePeekCottage.requestPrompt}
              </span>
            )}
          </div>

          {hud.activePeekCottage.requestReady && hud.activePeekCottage.readyActionLabel && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="fulfill-cottage-quest-btn"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.currentTarget.blur();
                onFulfillCottageQuest();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl bg-[#d4a246] hover:bg-[#e3b357] text-[#141f23] font-semibold text-xs sm:text-sm shadow-[0_6px_16px_rgba(212,162,70,0.45)] cursor-pointer transition-transform active:scale-95 shrink-0"
            >
              {!touchMode && (
                <span className="w-5 h-5 rounded bg-[#141f23]/18 text-[#141f23] font-mono-num text-[11px] font-bold flex items-center justify-center">
                  F
                </span>
              )}
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{hud.activePeekCottage.readyActionLabel}</span>
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
        {hud.prompt && (
          <button
            type="button"
            tabIndex={-1}
            data-testid="interact-prompt"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.currentTarget.blur();
              onInteract();
            }}
            className={`pointer-events-auto flex items-center gap-2 sm:gap-3 rounded-xl bg-[#162328]/94 hover:bg-[#1e3138] border border-[#e8c77b]/65 shadow-[0_10px_24px_rgba(8,12,16,0.55)] cursor-pointer transition-transform active:scale-[0.98] ${
              compact ? 'px-3 py-1.5 min-h-[40px]' : 'px-4 py-2 min-h-[44px]'
            }`}
          >
            {!touchMode && (
              <span className="w-7 h-7 rounded-lg bg-[#e8c77b] text-[#141f23] font-mono-num font-bold text-sm flex items-center justify-center shrink-0">
                E
              </span>
            )}
            <div className="flex flex-col items-start text-left min-w-0">
              <span className="text-xs sm:text-sm font-semibold text-[#fbf4e1] leading-tight">
                {hud.prompt.actionLabel}{' '}
                <span
                  className="capitalize"
                  style={{
                    color: hud.prompt.rarity ? RARITY_META[hud.prompt.rarity].color : '#f5d484',
                  }}
                >
                  {hud.prompt.subjectLabel}
                </span>
              </span>
              {hud.prompt.hint && (
                <span className="text-[10px] sm:text-[11px] text-[#c7bfa9] leading-tight">
                  {hud.prompt.hint}
                </span>
              )}
            </div>
          </button>
        )}

      {hud.paradeWhistleUnlocked && !hud.partyActive && (
        <button
          type="button"
          tabIndex={-1}
          data-testid="parade-whistle-btn"
          aria-pressed={hud.paradeActive}
          aria-label={
            hud.paradeActive
              ? 'Stop QQ Parade and send QQs back to Sanctuary'
              : 'Blow QQ Parade Whistle to call up to 3 secured QQs'
          }
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleParadeWhistle();
          }}
          className={`pointer-events-auto flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 min-h-[40px] rounded-xl border text-xs font-semibold transition-all shadow-[0_8px_18px_rgba(8,12,15,0.45)] cursor-pointer active:scale-95 ${
            hud.paradeActive
              ? 'bg-gradient-to-b from-[#f0cf82] to-[#c99640] border-[#fff5d6] text-[#141f23] shadow-[0_0_20px_rgba(240,207,130,0.45)]'
              : 'bg-[#172834]/94 hover:bg-[#1f3747] border-[#7dd3fc]/65 text-[#e0f2fe]'
          }`}
        >
          {!touchMode && (
            <span
              className={`w-5 h-5 rounded font-mono-num text-[11px] font-bold flex items-center justify-center ${
                hud.paradeActive
                  ? 'bg-[#141f23]/18 text-[#141f23]'
                  : 'bg-[#38bdf8]/22 text-[#7dd3fc]'
              }`}
            >
              G
            </span>
          )}
          <Music
            className={`w-3.5 h-3.5 shrink-0 ${hud.paradeActive ? 'text-[#141f23]' : 'text-[#7dd3fc]'}`}
            aria-hidden="true"
          />
          <span className="whitespace-nowrap">
            {hud.paradeActive ? ui.parade(hud.paradeCount) : ui.whistle}
          </span>
        </button>
      )}

      {hud.inSafeHaven && (
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2" data-testid="sanctuary-actions">
          <button
            type="button"
            tabIndex={-1}
            disabled={!canStoke}
            data-testid="stoke-fire-btn"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.currentTarget.blur();
              onStokeFire();
            }}
            className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 min-h-[40px] rounded-xl border text-xs font-semibold transition-colors shadow-[0_8px_18px_rgba(8,12,15,0.45)] ${
              canStoke
                ? 'bg-[#2a1d13]/92 hover:bg-[#3b2819] border-[#f59e0b]/70 text-[#fde68a] cursor-pointer active:scale-95'
                : 'bg-[#141e22]/80 border-[#e3c37d]/20 text-[#8b8473] cursor-not-allowed'
            }`}
          >
            {!touchMode && (
              <span className="w-5 h-5 rounded bg-[#f59e0b]/25 text-[#fbbf24] font-mono-num text-[11px] flex items-center justify-center">
                F
              </span>
            )}
            <Flame className="w-3.5 h-3.5 text-[#fb923c] shrink-0" aria-hidden="true" />
            <span>{hud.fireLit ? ui.addWood : ui.relightFire}</span>
          </button>

          {hud.nextUpgradeStoneCost !== null && (
            <button
              type="button"
              tabIndex={-1}
              disabled={!canUpgrade}
              data-testid="upgrade-sanctuary-btn"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.currentTarget.blur();
                onUpgradeSanctuary();
              }}
              className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 min-h-[40px] rounded-xl border text-xs font-semibold transition-colors shadow-[0_8px_18px_rgba(8,12,15,0.45)] ${
                canUpgrade
                  ? 'bg-[#172834]/94 hover:bg-[#1f3747] border-[#7dd3fc]/70 text-[#e0f2fe] cursor-pointer active:scale-95'
                  : 'bg-[#141e22]/80 border-[#e3c37d]/20 text-[#8b8473] cursor-not-allowed'
              }`}
            >
              {!touchMode && (
                <span className="w-5 h-5 rounded bg-[#38bdf8]/20 text-[#7dd3fc] font-mono-num text-[11px] flex items-center justify-center">
                  U
                </span>
              )}
              <Hammer className="w-3.5 h-3.5 text-[#7dd3fc] shrink-0" aria-hidden="true" />
              <span className="font-mono-num whitespace-nowrap">
                {ui.expandBtn(hud.stoneCount, hud.nextUpgradeStoneCost)}
              </span>
            </button>
          )}
        </div>
      )}
      </div>
    </div>
  );

  const renderCompanionHotbar = (compactTouch: boolean) => (
    <div
      className={`pointer-events-auto rounded-2xl bg-[#131e22]/90 border border-[#e3c37d]/35 shadow-[0_10px_28px_rgba(8,12,16,0.55)] ${
        compactTouch
          ? 'grid grid-cols-3 gap-1.5 p-1.5 w-full max-w-[366px] sm:max-w-[440px] md:max-w-[520px]'
          : 'flex items-center gap-2.5 px-3 py-2'
      }`}
      aria-label="Active Companion Abilities"
      data-testid="companion-hotbar"
    >
      {([0, 1, 2] as const).map((slotIdx) => {
        const qqId = hud.equippedSlots[slotIdx];
        const qq = qqId ? (qqById.get(qqId) ?? null) : null;
        const localizedAbility = qq ? getLocalizedQQAbility(qq, language) : null;
        const cd = hud.slotCooldowns[slotIdx];
        const totalCd = hud.slotDurations[slotIdx] || 1;
        const ready = qq !== null && cd <= 0.05;
        const cdRatio = Math.max(0, Math.min(1, cd / totalCd));

        return (
          <button
            key={slotIdx}
            type="button"
            tabIndex={-1}
            disabled={!qq}
            aria-label={
              qq && localizedAbility
                ? `${qq.name} — ${localizedAbility.name}${touchMode ? '' : ` (${slotIdx + 1})`}`
                : `${ui.emptySlot} ${slotIdx + 1}`
            }
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.currentTarget.blur();
              onActivateSlot(slotIdx);
            }}
            className={`relative flex items-center rounded-xl border text-left transition-colors overflow-hidden active:scale-[0.97] ${
              compactTouch
                ? 'gap-1.5 px-2 py-1.5 min-h-[46px] min-w-0'
                : 'gap-2.5 px-3 py-1.5 min-w-[144px] sm:min-w-[186px]'
            } ${
              qq
                ? ready
                  ? 'bg-[#1c2c31] hover:bg-[#253b41] border-[#e8c77b]/55 cursor-pointer'
                  : 'bg-[#152024] border-[#e8c77b]/25 cursor-wait'
                : 'bg-[#10181b]/70 border-[#e8c77b]/15 opacity-75 cursor-default'
            }`}
          >
            {/* Cooldown Curtain */}
            {qq && !ready && (
              <div
                className="absolute inset-0 bg-[#0b1215]/70 origin-bottom pointer-events-none"
                style={{ transform: `scaleY(${cdRatio})` }}
              />
            )}

            {!touchMode && (
              <span className="relative z-10 w-5 h-5 rounded bg-[#27383e] text-[#f2d68d] font-mono-num text-[11px] font-semibold flex items-center justify-center shrink-0">
                {slotIdx + 1}
              </span>
            )}

            {qq && localizedAbility ? (
              <>
                <div className="relative z-10 shrink-0">
                  <QQPortraitSVG qq={qq} size={compactTouch ? 28 : 34} />
                </div>
                <div className="relative z-10 flex flex-col min-w-0 flex-1">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-[11px] sm:text-xs font-semibold text-[#fbf4e1] truncate">
                      {localizedAbility.name}
                    </span>
                    {!compactTouch && (
                      <span
                        className="text-[10px] font-mono-num shrink-0"
                        style={{ color: RARITY_META[qq.rarity].color }}
                      >
                        {qq.ability.type === 'bandit_stun' ? '3.0s' : `${qq.ability.potency.toFixed(1)}×`}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-[#c7bfa9] truncate">
                    {ready
                      ? compactTouch
                        ? qq.ability.type === 'bandit_stun'
                          ? ui.stun3sShort
                          : localizedAbility.shortRole
                        : `${qq.ability.category === 'movement' ? ui.moveShort : ui.worldShort} · ${localizedAbility.shortRole}`
                      : `${cd.toFixed(1)}s`}
                  </span>
                </div>
              </>
            ) : (
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] sm:text-xs font-medium text-[#958d7a] truncate">
                  {compactTouch ? ui.slotLabel(slotIdx + 1) : ui.emptySlot}
                </span>
                <span className="text-[9px] sm:text-[10px] text-[#787264] truncate">
                  {compactTouch ? ui.emptyShort : ui.befriendAQQ}
                </span>
              </div>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between safe-area-hud">
      {/* Low Vitality Subtle Crimson Edge Vignette */}
      {hud.hearts <= 2 && hud.hearts > 0 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 85px rgba(210, 58, 52, 0.36)',
          }}
        />
      )}

      {/* TOP ROW: Compact Left Vitality & Sanctuary Cluster | Compact Right Utility Icons & Minimap */}
      <div className="flex items-start justify-between gap-2 sm:gap-4 min-w-0">
        {/* Top-Left World-Matched Sanctuary Plaque */}
        <div className="flex flex-col gap-1.5 sm:gap-2 min-w-0">
          <div className="flex flex-col gap-1.5 px-2.5 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-[#131e22]/90 border border-[#e3c37d]/35 shadow-[0_8px_22px_rgba(8,12,15,0.45)] w-fit max-w-full">
            <div className="flex items-center gap-2.5 sm:gap-3.5">
              {/* Vitality Hearts */}
              <div className="flex flex-col gap-0.5 sm:gap-1">
                <span className="text-[9px] sm:text-[10px] font-semibold tracking-widest uppercase text-[#cbbd9f] leading-none">
                  {ui.vitality}
                </span>
                <div
                  className="flex items-center gap-0.5 sm:gap-1"
                  aria-label={`${ui.vitality} ${hud.hearts}/${hud.maxHearts}`}
                >
                  {Array.from({ length: hud.maxHearts }).map((_, idx) => (
                    <VitalityHeartSVG
                      key={idx}
                      filled={idx < hud.hearts}
                      className="w-4 h-4 sm:w-6 sm:h-6"
                    />
                  ))}
                </div>
                {/* Compact Stamina Bar */}
                <div className="w-full h-1 sm:h-1.5 rounded-full bg-[#0c1417] overflow-hidden mt-0.5">
                  <div
                    className="h-full bg-[#8adbb2] transition-transform duration-100 origin-left"
                    style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.stamina / 100))})` }}
                  />
                </div>
              </div>

              <div className="w-px h-8 sm:h-10 bg-[#e3c37d]/25 shrink-0" aria-hidden="true" />

              {/* Hero Collection Readout */}
              <div className="flex flex-col shrink-0">
                <span className="text-[9px] sm:text-[10px] font-semibold tracking-widest uppercase text-[#cbbd9f] leading-none">
                  {ui.qqsFoundLabel}
                </span>
                <div
                  className="flex items-baseline gap-1 font-display text-xl sm:text-2xl font-bold text-[#fbf4e1] hud-num-stroke leading-none mt-1"
                  data-testid="hud-found-count"
                >
                  <span>{surfaceFoundCount}</span>
                  <span className="text-xs sm:text-sm font-normal text-[#c2b89e]">/ {totalQQs}</span>
                  {hud.secretFoundCount > 0 && (
                    <span
                      className="ml-1 px-1.5 py-0.5 rounded-full bg-[#7c3aed]/35 border border-[#c084fc]/60 text-[10px] sm:text-[11px] font-mono-num font-bold text-[#e9d5ff]"
                      data-testid="hud-secret-count"
                    >
                      +{hud.secretFoundCount}
                    </span>
                  )}
                </div>
              </div>

              <div className="w-px h-10 bg-[#e3c37d]/25 hidden sm:block shrink-0" aria-hidden="true" />

              {/* Desktop/Tablet Campfire Sanctuary Security & Fuel Readout */}
              <div className="hidden sm:flex flex-col min-w-[112px]" data-testid="hud-campfire-status">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold tracking-widest uppercase text-[#cbbd9f]">
                    {ui.sanctuary}
                  </span>
                  <span
                    className={`font-mono-num text-[10px] font-semibold ${
                      hud.gameMode === 'cozy'
                        ? 'text-[#6ee7b7]'
                        : !hud.fireLit
                          ? 'text-[#f87171]'
                          : fuelPct < 25
                            ? 'text-[#fb923c]'
                            : 'text-[#fbbf24]'
                    }`}
                    data-testid="hud-fire-pct"
                  >
                    {hud.gameMode === 'cozy'
                      ? ui.cozyFireLabel
                      : hud.fireLit
                        ? ui.firePct(fuelPct)
                        : ui.fireOut}
                  </span>
                </div>
                <div className="flex items-baseline gap-2 text-xs font-mono-num mt-0.5 leading-none">
                  <span
                    className={
                      securedCount >= hud.sanctuaryCapacity
                        ? 'text-[#fbbf24] font-semibold'
                        : 'text-[#9ee6bc] font-semibold'
                    }
                    data-testid="hud-sanctuary-cap"
                  >
                    {ui.safeShort(securedCount, hud.sanctuaryCapacity)}
                  </span>
                  {securedSecretCount > 0 && (
                    <span className="text-[#d8b4fe] font-semibold">+{securedSecretCount}</span>
                  )}
                  {carryingCount > 0 && (
                    <span className="text-[#fbbf24] font-semibold">{ui.heldShort(carryingCount)}</span>
                  )}
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#0c1417] overflow-hidden mt-1">
                  <div
                    className="h-full transition-transform duration-150 origin-left"
                    style={{
                      transform: `scaleX(${Math.max(0, Math.min(1, hud.fireFuel / (hud.maxFireFuel || 100)))})`,
                      backgroundColor: !hud.fireLit
                        ? '#ef4444'
                        : fuelPct < 25
                          ? '#f97316'
                          : '#f59e0b',
                    }}
                  />
                </div>
              </div>

              <div className="w-px h-10 bg-[#e3c37d]/25 hidden lg:block shrink-0" aria-hidden="true" />

              {/* Desktop Wood & Stone Resource Counters */}
              <div className="hidden lg:flex flex-col gap-1 shrink-0" data-testid="hud-resources">
                <span className="text-[10px] font-semibold tracking-widest uppercase text-[#cbbd9f]">
                  {ui.supplies}
                </span>
                <div className="flex items-center gap-3 text-xs font-mono-num leading-none">
                  <span className="inline-flex items-center gap-1 text-[#f4c678]" title={ui.woodTooltip}>
                    <Trees className="w-3.5 h-3.5 text-[#d99b4e]" aria-hidden="true" />
                    <span data-testid="hud-wood-count">{hud.woodCount}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#b8d4e8]" title={ui.stoneTooltip}>
                    <Mountain className="w-3.5 h-3.5 text-[#93c5fd]" aria-hidden="true" />
                    <span data-testid="hud-stone-count">{hud.stoneCount}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#fde047]" title={ui.sunTokensLabel}>
                    <Sun className="w-3.5 h-3.5 text-[#fbbf24]" aria-hidden="true" />
                    <span data-testid="hud-sun-tokens">{hud.shopInventory.wallet.sun_tokens}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#67e8f9]" title={ui.starPearlsLabel}>
                    <Gem className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
                    <span data-testid="hud-star-pearls">{hud.shopInventory.wallet.star_pearls}</span>
                  </span>
                </div>
              </div>

              <div className="w-px h-10 bg-[#e3c37d]/25 hidden xl:block shrink-0" aria-hidden="true" />

              {/* Score Readout */}
              <div className="hidden xl:flex flex-col shrink-0">
                <span className="text-[10px] font-semibold tracking-widest uppercase text-[#cbbd9f]">
                  {ui.scoreLabel}
                </span>
                <span className="font-mono-num text-xl font-semibold text-[#f7d88b] leading-none mt-1">
                  {Math.round(hud.score)}
                </span>
              </div>
            </div>

            {/* Compact Phone/iPad-Portrait Survival Row: Always visible < lg so Supplies never collide with top-right utility/Co-op pill */}
            <div
              className="flex lg:hidden items-center flex-wrap gap-x-2.5 gap-y-1 pt-1 border-t border-[#e3c37d]/20 text-[11px] font-mono-num leading-none"
              data-testid="hud-mobile-survival-row"
            >
              <span
                className={`sm:hidden font-semibold ${
                  securedCount >= hud.sanctuaryCapacity ? 'text-[#fbbf24]' : 'text-[#9ee6bc]'
                }`}
              >
                {ui.safeShort(securedCount, hud.sanctuaryCapacity)}
                {securedSecretCount > 0 ? ` +${securedSecretCount}` : ''}
              </span>
              {carryingCount > 0 && (
                <span className="sm:hidden text-[#fbbf24] font-semibold">{ui.heldShort(carryingCount)}</span>
              )}
              <span
                className={`sm:hidden inline-flex items-center gap-1 font-semibold ${
                  hud.gameMode === 'cozy'
                    ? 'text-[#6ee7b7]'
                    : !hud.fireLit
                      ? 'text-[#f87171]'
                      : fuelPct < 25
                        ? 'text-[#fb923c]'
                        : 'text-[#fbbf24]'
                }`}
              >
                <Flame className="w-3 h-3" aria-hidden="true" />
                {hud.gameMode === 'cozy'
                  ? ui.cozyModeLabel
                  : hud.fireLit
                    ? `${fuelPct}%`
                    : ui.fireOutShort}
              </span>
              <span className="inline-flex items-center gap-1 text-[#f4c678]">
                <Trees className="w-3 h-3 text-[#d99b4e]" aria-hidden="true" />
                <span>{hud.woodCount}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[#b8d4e8]">
                <Mountain className="w-3 h-3 text-[#93c5fd]" aria-hidden="true" />
                <span>{hud.stoneCount}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[#fde047]">
                <Sun className="w-3 h-3 text-[#fbbf24]" aria-hidden="true" />
                <span>{hud.shopInventory.wallet.sun_tokens}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[#67e8f9]">
                <Gem className="w-3 h-3 text-[#38bdf8]" aria-hidden="true" />
                <span>{hud.shopInventory.wallet.star_pearls}</span>
              </span>
            </div>
          </div>

          {/* Clean inline metadata: Current Zone, Safe Haven state & Alerts */}
          <div
            className={`px-2.5 sm:px-3 py-1 rounded-lg flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-[#f4edd9] w-fit max-w-[calc(100vw-110px)] sm:max-w-xl ${
              hud.inCavern
                ? 'bg-[#1a1333]/92 border border-[#c084fc]/55'
                : 'bg-[#111b1f]/86 border border-[#e3c37d]/22'
            }`}
            data-testid="hud-zone-badge"
          >
            <span className={`font-semibold ${hud.inCavern ? 'text-[#e9d5ff]' : ''}`}>
              {getLocalizedZoneLabel(hud.zone, language)}
            </span>
            {hud.inCavern ? (
              <>
                <span aria-hidden="true" className="text-[#c084fc]/70">·</span>
                <span className="font-semibold text-[#67e8f9]" data-testid="hud-cavern-status">
                  {hud.secretFoundCount}/{hud.secretTotalCount} · {ui.cavernSafeZoneTag}
                </span>
              </>
            ) : hud.inSafeHaven ? (
              <>
                <span aria-hidden="true" className="text-[#e3c37d]/70">·</span>
                <span
                  className={`font-semibold ${hud.fireLit ? 'text-[#f8c16c]' : 'text-[#f87171]'}`}
                  data-testid="safe-haven-label"
                >
                  {hud.fireLit ? ui.safeHaven : ui.fireOutUnprotected}
                </span>
              </>
            ) : carryingCount > 0 ? (
              <>
                <span aria-hidden="true" className="text-[#e3c37d]/70">·</span>
                <span className="text-[#fbbf24]">
                  {ui.bringToFire(carryingCount)}
                </span>
              </>
            ) : null}
            {jailedCount > 0 && (
              <>
                <span aria-hidden="true" className="text-[#e3c37d]/70">·</span>
                <span className="text-[#fca5a5] font-semibold" data-testid="hud-jailed-label">
                  {ui.inNeJail(jailedCount)}
                </span>
              </>
            )}
            {droppedCount > 0 && (
              <>
                <span aria-hidden="true" className="text-[#e3c37d]/70">·</span>
                <span className="text-[#fde047] font-semibold" data-testid="hud-dropped-label">
                  {ui.droppedQQ(droppedCount)}
                </span>
              </>
            )}
            {hud.buriedResourceCount > 0 && (
              <>
                <span aria-hidden="true" className="text-[#e3c37d]/70">·</span>
                <span className="text-[#d6a972]" data-testid="hud-buried-count">
                  {ui.buriedCount(hud.buriedResourceCount)}
                </span>
              </>
            )}
            {hud.hasSilverSalmon && (
              <>
                <span aria-hidden="true" className="text-[#e3c37d]/70">·</span>
                <span
                  className="inline-flex items-center gap-1 text-[#fda4af] font-semibold"
                  data-testid="hud-silver-salmon"
                >
                  <Fish className="w-3.5 h-3.5 text-[#7dd3fc]" aria-hidden="true" />
                  {ui.salmonToOtter}
                </span>
              </>
            )}
            {hud.collectedWildflowers.length > 0 && (
              <>
                <span aria-hidden="true" className="text-[#e3c37d]/70">·</span>
                <span className="inline-flex items-center gap-1 text-[#a5f3fc] font-medium" data-testid="hud-wildflowers">
                  <Flower2 className="w-3 h-3" aria-hidden="true" />
                  {hud.collectedWildflowers
                    .map((k) => getLocalizedWildflowerName(k as WildflowerKind, language))
                    .join(', ')}
                </span>
              </>
            )}
            {hud.installedArtDecoIds.length > 0 && (
              <>
                <span aria-hidden="true" className="text-[#e3c37d]/70">·</span>
                <span className="inline-flex items-center gap-1 text-[#f7d88b] font-semibold" data-testid="hud-artdeco-count">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  Art Deco {hud.installedArtDecoIds.length}/3
                </span>
              </>
            )}
          </div>

          {/* First-Minute Onboarding Mini-Guide Strip (auto-retires once 2+ QQs found or dismissed) */}
          {onboardingGuide.visible && !hud.activePeekCottage && (
            <div
              className="pointer-events-auto flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#132528]/92 border border-[#6ee7b7]/45 shadow-[0_8px_20px_rgba(6,12,15,0.45)] w-fit max-w-[calc(100vw-118px)] sm:max-w-md"
              data-testid="onboarding-guide-strip"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#6ee7b7] shrink-0" aria-hidden="true" />
              <div className="flex flex-col min-w-0 leading-snug">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#6ee7b7]">
                  {ui.onboardingEyebrow(onboardingGuide.stepNumber, onboardingGuide.totalSteps)}
                </span>
                <span className="text-[11px] sm:text-xs font-medium text-[#fbf4e1]">
                  {onboardingText}
                </span>
              </div>
              <button
                type="button"
                tabIndex={-1}
                data-testid="dismiss-onboarding-btn"
                aria-label={ui.onboardingDismiss}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onDismissOnboarding();
                }}
                className="ml-1 w-6 h-6 rounded-lg flex items-center justify-center text-[#9ec4bc] hover:text-[#fbf4e1] hover:bg-[#1e3a3f] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Secured Divine QQs Autonomous Sanctuary Passive Status (hidden while everyone is dancing at the Party!) */}
          {!hud.partyActive && hud.divineForagers.length > 0 && (
            <div
              className="px-2.5 sm:px-3 py-1 rounded-lg bg-[#19221d]/88 border border-[#fef08a]/40 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] sm:text-xs w-fit max-w-[calc(100vw-110px)] sm:max-w-xl shadow-[0_6px_16px_rgba(8,12,15,0.4)]"
              data-testid="divine-passive-status"
            >
              {hud.divineForagers.map((df) => {
                const resLabel = df.passiveKind === 'gather_wood' ? ui.woodShort : ui.stoneShort;
                const localizedPassive = getLocalizedDivinePassive(df.passiveKind, language);
                const stateLabel =
                  df.state === 'foraging'
                    ? ui.foragingRes(resLabel)
                    : df.state === 'returning'
                      ? df.carrying
                        ? ui.bringingRes(resLabel)
                        : ui.returning
                      : df.state === 'fleeing_home'
                        ? ui.fleeingHome
                        : `${resLabel} ${df.cooldownRemaining}s`;
                return (
                  <span key={df.qqId} className="inline-flex items-center gap-1.5">
                    <span className="font-semibold text-[#fef08a]">{df.name}</span>
                    <span className="hidden sm:inline text-[#d6ccb2]">{localizedPassive.name}</span>
                    <span aria-hidden="true" className="text-[#fef08a]/50">·</span>
                    <span
                      className={`font-mono-num font-medium ${
                        df.state === 'fleeing_home'
                          ? 'text-[#fca5a5]'
                          : df.state === 'resting'
                            ? 'text-[#c7bfa9]'
                            : df.passiveKind === 'gather_wood'
                              ? 'text-[#fbbf24]'
                              : 'text-[#7dd3fc]'
                      }`}
                    >
                      {stateLabel}
                    </span>
                  </span>
                );
              })}
            </div>
          )}

          {/* Bandit Thief QQ Live Warning / Stun Readout */}
          {showBanditBanner && hud.thiefStatus && (
            <div
              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg border flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs w-fit max-w-[calc(100vw-110px)] sm:max-w-xl shadow-[0_6px_16px_rgba(8,12,15,0.45)] ${
                hud.thiefStatus.state === 'stunned'
                  ? 'bg-[#102530]/92 border-[#38bdf8]/70'
                  : hud.thiefStatus.state === 'burying'
                    ? 'bg-[#261f14]/92 border-[#d99b4e]/65'
                    : 'bg-[#271316]/92 border-[#f87171]/65'
              }`}
              data-testid="thief-alert"
            >
              <span
                className={`font-semibold uppercase tracking-wider text-[10px] ${
                  hud.thiefStatus.state === 'stunned'
                    ? 'text-[#7dd3fc]'
                    : hud.thiefStatus.state === 'burying'
                      ? 'text-[#fbbf24]'
                      : 'text-[#fca5a5]'
                }`}
              >
                {hud.thiefStatus.state === 'stunned'
                  ? ui.banditStunned(hud.thiefStatus.stunRemainingSec.toFixed(1))
                  : hud.thiefStatus.state === 'hunting_divine'
                    ? ui.banditHuntingDivine
                    : hud.thiefStatus.state === 'burying'
                      ? ui.banditBurying
                      : hud.thiefStatus.state === 'raiding_sanctuary'
                        ? ui.banditRaid
                        : hud.thiefStatus.state === 'retrieving_drop'
                          ? ui.banditRetrievingDrop
                          : hud.thiefStatus.state === 'fleeing'
                            ? ui.banditFleeing
                            : ui.banditStalking}
              </span>
              <span aria-hidden="true" className="text-[#f87171]/60">·</span>
              <span className="font-mono-num text-[#fef2f2]">
                {hud.thiefStatus.distanceMeters}m
              </span>
              <span className="hidden sm:inline text-[#f87171]/60" aria-hidden="true">·</span>
              <span className="hidden sm:inline text-[#fde2e2]">
                {hud.thiefStatus.state === 'stunned'
                  ? hud.thiefStatus.stolenQQName
                    ? ui.banditStunReclaim(hud.thiefStatus.stolenQQName)
                    : ui.banditStunFrozen
                  : hud.thiefStatus.state === 'hunting_divine'
                    ? ui.banditSpottedDivine
                    : hud.thiefStatus.state === 'burying'
                      ? ui.banditWatchMounds
                      : hud.thiefStatus.state === 'raiding_sanctuary'
                        ? ui.banditRelightNow
                        : hud.thiefStatus.state === 'retrieving_drop'
                          ? ui.banditGrabDrop
                          : hud.thiefStatus.state === 'fleeing'
                            ? ui.banditStopFlee(hud.thiefStatus.stolenQQName ?? 'QQ')
                            : ui.banditRetreatTip}
              </span>
            </div>
          )}

          {/* Live Discovery Loop Proximity Signal */}
          {hud.proximitySignal && (
            <div
              className="px-2.5 sm:px-3 py-1 rounded-lg bg-[#131e22]/86 border flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs w-fit max-w-[calc(100vw-110px)] sm:max-w-lg shadow-[0_6px_16px_rgba(8,12,15,0.4)]"
              style={{ borderColor: RARITY_META[hud.proximitySignal.rarity].borderTint }}
              data-testid="proximity-signal"
            >
              <span
                className="font-semibold uppercase tracking-wider text-[10px] shrink-0"
                style={{ color: RARITY_META[hud.proximitySignal.rarity].color }}
              >
                {hud.proximitySignal.intensity === 'close'
                  ? ui.strongChime
                  : hud.proximitySignal.intensity === 'warm'
                    ? ui.warmChime
                    : ui.faintChime}
              </span>
              <span aria-hidden="true" className="text-[#a89f8b]">·</span>
              <span className="font-mono-num text-[#fbf4e1] shrink-0">
                {hud.proximitySignal.distanceMeters}m
              </span>
              <span aria-hidden="true" className="text-[#a89f8b] hidden sm:inline">·</span>
              <span className="text-[#d6ccb2] truncate hidden sm:inline">{hud.proximitySignal.hint}</span>
            </div>
          )}

          {/* Active Ability Timers */}
          {activeBuffList.length > 0 && (
            <div className="px-1 flex flex-wrap items-center gap-2 sm:gap-3 text-[11px] sm:text-xs font-medium hud-text-shadow">
              {activeBuffList.map((b) => (
                <span key={b.label} style={{ color: b.color }} className="font-mono-num">
                  {b.label} {b.sec.toFixed(1)}s
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Top-Right Compact Utility Icons + Co-op Room Pill + Circular Sanctuary Radar Minimap */}
        <div className="flex flex-col sm:flex-row items-end sm:items-start gap-2 sm:gap-3 shrink-0">
          <div className="flex flex-col items-end gap-1.5">
            {/* Square Icon Utility Controls (2x2 compact grid on < sm phones, horizontal row on sm+) */}
            <div className="pointer-events-auto grid grid-cols-2 sm:flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-satchel-btn"
                aria-label={ui.tooltipSatchel}
                title={touchMode ? ui.tooltipSatchel : `${ui.tooltipSatchel} [I]`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenSatchel();
                }}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#131e22]/88 hover:bg-[#1f3137] border border-[#e3c37d]/40 text-[#f6ebd0] flex items-center justify-center shadow-[0_6px_16px_rgba(8,12,15,0.45)] cursor-pointer transition-colors active:scale-95"
              >
                <Backpack className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-bounties-btn"
                aria-label={ui.hudBountiesTitle}
                title={ui.hudBountiesTitle}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setEmoteWheelOpen(false);
                  onOpenBounties();
                }}
                className={`relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center shadow-[0_6px_16px_rgba(8,12,15,0.45)] cursor-pointer transition-colors active:scale-95 ${
                  claimableBounties > 0
                    ? 'bg-[#2b2916]/94 border-[#facc15]/80 text-[#fef08a]'
                    : 'bg-[#131e22]/88 hover:bg-[#1f3137] border-[#e3c37d]/40 text-[#f6ebd0]'
                }`}
              >
                <ScrollText className="w-4 h-4" aria-hidden="true" />
                {claimableBounties > 0 && (
                  <span
                    data-testid="hud-bounties-badge"
                    className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#facc15] text-[#141f23] text-[10px] font-extrabold font-mono-num flex items-center justify-center border border-[#131e22] shadow"
                  >
                    {claimableBounties}
                  </span>
                )}
              </button>
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-emote-menu-btn"
                aria-label={ui.emotesLabel}
                aria-expanded={emoteWheelOpen}
                title={touchMode ? ui.emotesLabel : `${ui.emotesLabel} [Z/X/C] · ${ui.wardrobeLabel}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setEmoteWheelOpen((prev) => !prev);
                }}
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center shadow-[0_6px_16px_rgba(8,12,15,0.45)] cursor-pointer transition-colors active:scale-95 ${
                  emoteWheelOpen || hud.activeEmote
                    ? 'bg-[#2a223a]/92 border-[#f472b6]/75 text-[#fbcfe8]'
                    : 'bg-[#131e22]/88 hover:bg-[#1f3137] border-[#e3c37d]/40 text-[#f6ebd0]'
                }`}
              >
                <Smile className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-mute-btn"
                aria-label={ui.tooltipAudio}
                title={touchMode ? ui.tooltipAudio : `${ui.tooltipAudio} [M]`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#131e22]/88 hover:bg-[#1f3137] border border-[#e3c37d]/40 text-[#f6ebd0] flex items-center justify-center shadow-[0_6px_16px_rgba(8,12,15,0.45)] cursor-pointer transition-colors active:scale-95"
              >
                {hud.muted ? (
                  <VolumeX className="w-4 h-4 text-[#f08c84]" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-touch-toggle-btn"
                aria-label={touchMode ? ui.tooltipTouchOn : ui.tooltipTouchOff}
                aria-pressed={touchMode}
                title={touchMode ? ui.tooltipTouchOn : ui.tooltipTouchOff}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleTouchMode();
                }}
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center shadow-[0_6px_16px_rgba(8,12,15,0.45)] cursor-pointer transition-colors active:scale-95 ${
                  touchMode
                    ? 'bg-[#2a3b33]/92 border-[#8adbb2]/70 text-[#a7f3d0]'
                    : 'bg-[#131e22]/88 hover:bg-[#1f3137] border-[#e3c37d]/40 text-[#f6ebd0]'
                }`}
              >
                <Gamepad2 className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-pause-btn"
                aria-label={ui.tooltipPause}
                title={touchMode ? ui.tooltipPause : `${ui.tooltipPause} [P]`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#131e22]/88 hover:bg-[#1f3137] border border-[#e3c37d]/40 text-[#f6ebd0] flex items-center justify-center shadow-[0_6px_16px_rgba(8,12,15,0.45)] cursor-pointer transition-colors active:scale-95"
              >
                <Pause className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Quick Emotes (Wave / Cheer / Dance) & Guardian Style Wardrobe Popover */}
            {emoteWheelOpen && (
              <div
                className="pointer-events-auto flex items-center gap-1.5 px-2 py-1.5 rounded-xl bg-[#111c22]/94 border border-[#f472b6]/45 shadow-[0_10px_28px_rgba(6,10,16,0.68)]"
                data-testid="hud-emote-wheel"
                onPointerDown={(e) => e.stopPropagation()}
              >
                {(
                  [
                    { id: 'wave', label: ui.emoteWave, keyHint: 'Z' },
                    { id: 'cheer', label: ui.emoteCheer, keyHint: 'X' },
                    { id: 'dance', label: ui.emoteDance, keyHint: 'C' },
                  ] as const
                ).map((em) => {
                  const active = hud.activeEmote === em.id;
                  return (
                    <button
                      key={em.id}
                      type="button"
                      tabIndex={-1}
                      data-testid={`emote-btn-${em.id}`}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onTriggerEmote(em.id);
                      }}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer active:scale-95 transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#f472b6] text-[#1a1019]'
                          : 'bg-[#1c2b33] hover:bg-[#273a45] text-[#f6ebd0] border border-[#e3c37d]/25'
                      }`}
                    >
                      {em.label}
                      {!touchMode && (
                        <span className="ml-1 text-[10px] opacity-70">[{em.keyHint}]</span>
                      )}
                    </button>
                  );
                })}
                <div className="w-px h-5 bg-[#e3c37d]/25" aria-hidden="true" />
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-wardrobe-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setEmoteWheelOpen(false);
                    onOpenStyleModal();
                  }}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#e4ba64] hover:bg-[#f0ca78] text-[#152024] font-bold text-xs inline-flex items-center gap-1 cursor-pointer active:scale-95 transition-transform whitespace-nowrap"
                >
                  <Shirt className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{ui.wardrobeLabel}</span>
                </button>
              </div>
            )}

            {/* Compact Co-op Room & Connection Pill (only shown in 2-Player Co-op; zero overlap with Solo HUD) */}
            {hud.coop.role !== 'solo' && hud.coop.roomCode && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-coop-pill"
                title={ui.copyRoomTooltip}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  const code = hud.coop.roomCode;
                  if (!code) return;
                  navigator.clipboard?.writeText(code).catch(() => {});
                  setCopiedRoomCode(true);
                  window.setTimeout(() => setCopiedRoomCode(false), 1600);
                }}
                className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#112028]/92 hover:bg-[#182e3a] border border-[#38bdf8]/45 text-[11px] font-medium text-[#e0f2fe] shadow-[0_6px_16px_rgba(6,12,18,0.48)] cursor-pointer active:scale-95 transition-colors"
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    hud.coop.peerConnected
                      ? 'bg-[#34d399]'
                      : 'bg-[#fbbf24] animate-pulse'
                  }`}
                />
                <Users className="w-3 h-3 text-[#7dd3fc] shrink-0 hidden sm:block" aria-hidden="true" />
                <span className={hud.coop.role === 'host' ? 'text-[#fbbf24] font-bold' : 'text-[#38bdf8] font-bold'}>
                  {hud.coop.role === 'host' ? ui.p1Short : ui.p2Short}
                </span>
                <span aria-hidden="true" className="text-[#7dd3fc]/50">·</span>
                <span className="font-mono-num font-bold tracking-wider text-[#fbf4e1]">
                  {hud.coop.roomCode}
                </span>
                <span className="hidden sm:inline text-[#9ecbe0]">
                  {hud.coop.peerConnected ? '2/2' : '1/2'}
                </span>
                {copiedRoomCode ? (
                  <Check className="w-3 h-3 text-[#6ee7b7] shrink-0" aria-hidden="true" />
                ) : (
                  <Copy className="w-3 h-3 text-[#9ecbe0] shrink-0" aria-hidden="true" />
                )}
              </button>
            )}
          </div>

          {/* Circular Real-Geometry Sanctuary / Prism Grotto Minimap (Always visible on Phones, Tablets & PCs!) */}
          <div
            className={`flex items-center justify-center w-[68px] h-[68px] sm:w-[86px] sm:h-[86px] lg:w-[104px] lg:h-[104px] rounded-full shadow-[0_8px_22px_rgba(8,12,15,0.5)] relative p-1 ${
              hud.inCavern
                ? 'bg-[#171130]/94 border-2 border-[#c084fc]/65'
                : 'bg-[#131e22]/90 border-2 border-[#e3c37d]/50'
            }`}
            aria-label="QQ Land Minimap"
            data-testid="hud-minimap"
          >
            <svg className="w-full h-full" viewBox="-48 -48 96 96">
              {hud.inCavern ? (
                <>
                  <circle cx="0" cy="0" r={minimapRadiusPx} fill="#1f1740" />
                  <circle
                    cx="0"
                    cy={(2.5 / minimapWorldRadius) * minimapRadiusPx}
                    r={(8.4 / minimapWorldRadius) * minimapRadiusPx}
                    fill="#38bdf8"
                    fillOpacity="0.34"
                    stroke="#67e8f9"
                    strokeWidth="1"
                  />
                  <circle
                    cx="0"
                    cy="0"
                    r={minimapRadiusPx - 3}
                    fill="none"
                    stroke="#a855f7"
                    strokeWidth="0.9"
                    strokeOpacity="0.45"
                    strokeDasharray="3 2.5"
                  />
                </>
              ) : (
                <>
                  <circle cx="0" cy="0" r={minimapRadiusPx} fill="#18272b" />
                  <line x1="0" y1="0" x2="-28" y2="-32" stroke="#c2b48d" strokeWidth="1.6" strokeOpacity="0.45" />
                  <line x1="0" y1="0" x2="31" y2="-28" stroke="#c2b48d" strokeWidth="1.6" strokeOpacity="0.45" />
                  <line x1="0" y1="0" x2="0" y2="40" stroke="#c2b48d" strokeWidth="1.6" strokeOpacity="0.45" />
                  <path d="M -24 24 Q 0 32 24 24" fill="none" stroke="#5cc4dc" strokeWidth="3.5" strokeOpacity="0.55" />
                  <circle
                    cx="0"
                    cy="0"
                    r={safeHavenMinimapR}
                    fill={hud.fireLit ? '#4a3724' : '#3a1619'}
                    fillOpacity="0.48"
                    stroke={hud.fireLit ? '#f5b352' : '#ef4444'}
                    strokeWidth="1.15"
                    strokeDasharray="2.5 1.8"
                  />
                </>
              )}

              {hud.minimapBlips.map((b, idx) => {
                const bx = (b.x / minimapWorldRadius) * minimapRadiusPx;
                const bz = (b.z / minimapWorldRadius) * minimapRadiusPx;
                if (b.kind === 'waterfall_portal' || b.kind === 'cavern_exit_portal') {
                  const outerCol = b.kind === 'cavern_exit_portal' ? '#38bdf8' : '#c084fc';
                  const innerCol = b.kind === 'cavern_exit_portal' ? '#e0f2fe' : '#67e8f9';
                  return (
                    <g key={idx}>
                      <circle cx={bx} cy={bz} r="5.2" fill={outerCol} fillOpacity="0.32" />
                      <circle cx={bx} cy={bz} r="3.4" fill="none" stroke={outerCol} strokeWidth="1.25" />
                      <circle cx={bx} cy={bz} r="1.6" fill={innerCol} />
                    </g>
                  );
                }
                if (b.kind === 'campfire') {
                  return (
                    <g key={idx}>
                      <circle
                        cx={bx}
                        cy={bz}
                        r="3.4"
                        fill={hud.fireLit ? '#fb923c' : '#7f1d1d'}
                        fillOpacity="0.5"
                      />
                      <circle cx={bx} cy={bz} r="2.1" fill={hud.fireLit ? '#fde047' : '#ef4444'} />
                    </g>
                  );
                }
                if (b.kind === 'waterfall_cove') {
                  return (
                    <g key={idx}>
                      <circle cx={bx} cy={bz} r="4.2" fill="#38bdf8" fillOpacity="0.28" />
                      <path
                        d={`M ${bx - 2.6} ${bz + 1.2} A 2.6 2.6 0 0 1 ${bx + 2.6} ${bz + 1.2}`}
                        fill="none"
                        stroke="#f9a8d4"
                        strokeWidth="1.2"
                      />
                      <circle cx={bx} cy={bz + 1.2} r="1.5" fill="#67e8f9" />
                    </g>
                  );
                }
                if (b.kind === 'mushroom_landmark') {
                  return (
                    <g key={idx}>
                      <circle cx={bx} cy={bz} r="4.0" fill="#f472b6" fillOpacity="0.25" />
                      <path
                        d={`M ${bx - 2.8} ${bz + 0.6} Q ${bx} ${bz - 3.0} ${bx + 2.8} ${bz + 0.6} Z`}
                        fill="#f472b6"
                        stroke="#67e8f9"
                        strokeWidth="0.6"
                      />
                      <rect x={bx - 0.8} y={bz + 0.5} width="1.6" height="2.0" fill="#fef3c7" />
                    </g>
                  );
                }
                if (b.kind === 'frostglen_kiosk') {
                  return (
                    <g key={idx}>
                      <circle cx={bx} cy={bz} r="5.0" fill="#bae6fd" fillOpacity="0.26" />
                      {/* Cute pastel ice-cream cone icon on snowy NW Frostglen */}
                      <polygon
                        points={`${bx - 1.8},${bz + 0.2} ${bx + 1.8},${bz + 0.2} ${bx},${bz + 3.6}`}
                        fill="#dfa255"
                      />
                      <circle cx={bx - 0.8} cy={bz - 0.6} r="1.4" fill="#7fe5d8" />
                      <circle cx={bx + 0.9} cy={bz - 0.6} r="1.4" fill="#ff99b8" />
                      <circle cx={bx} cy={bz - 1.8} r="1.2" fill="#fffbeb" />
                    </g>
                  );
                }
                if (b.kind === 'oasis_bazaar') {
                  return (
                    <g key={idx}>
                      <circle cx={bx} cy={bz} r="5.2" fill="#f59e0b" fillOpacity="0.26" />
                      {/* Warm crimson-and-gold Oasis Bazaar tent icon on Far-East Sunspire Dunes */}
                      <polygon
                        points={`${bx},${bz - 3.6} ${bx + 3.4},${bz - 0.2} ${bx - 3.4},${bz - 0.2}`}
                        fill="#dc4437"
                        stroke="#fde047"
                        strokeWidth="0.6"
                      />
                      <rect x={bx - 2.6} y={bz - 0.3} width="5.2" height="3.2" rx="0.5" fill="#f4c259" />
                      <circle cx={bx} cy={bz + 1.2} r="1.0" fill="#2dd4bf" />
                    </g>
                  );
                }
                if (b.kind === 'sunfire_date') {
                  return (
                    <g key={idx}>
                      <circle cx={bx} cy={bz} r="2.8" fill="#fbbf24" fillOpacity="0.34" />
                      <circle cx={bx} cy={bz} r="1.5" fill="#fde047" stroke="#b45309" strokeWidth="0.5" />
                    </g>
                  );
                }
                if (b.kind === 'frostberry') {
                  return (
                    <g key={idx}>
                      <circle cx={bx} cy={bz} r="2.8" fill="#67e8f9" fillOpacity="0.34" />
                      <circle cx={bx} cy={bz} r="1.5" fill="#a5f3fc" stroke="#0e7490" strokeWidth="0.5" />
                    </g>
                  );
                }
                if (b.kind === 'otter_cottage') {
                  return (
                    <g key={idx}>
                      <polygon
                        points={`${bx},${bz - 3.8} ${bx + 3.4},${bz - 0.5} ${bx - 3.4},${bz - 0.5}`}
                        fill="#e6a656"
                      />
                      <rect
                        x={bx - 2.6}
                        y={bz - 0.6}
                        width="5.2"
                        height="3.8"
                        rx="0.5"
                        fill="#f5e6cc"
                        stroke="#7c5333"
                        strokeWidth="0.6"
                      />
                      <rect x={bx - 0.4} y={bz + 0.3} width="2.1" height="1.8" fill="#fef08a" />
                    </g>
                  );
                }
                if (b.kind === 'riverside_cottage') {
                  return (
                    <g key={idx}>
                      <polygon
                        points={`${bx},${bz - 3.8} ${bx + 3.4},${bz - 0.5} ${bx - 3.4},${bz - 0.5}`}
                        fill={b.completed ? '#facc15' : '#38bdf8'}
                      />
                      <rect
                        x={bx - 2.6}
                        y={bz - 0.6}
                        width="5.2"
                        height="3.8"
                        rx="0.5"
                        fill={b.completed ? '#fef3c7' : '#e0f2fe'}
                        stroke="#1e3a4c"
                        strokeWidth="0.6"
                      />
                      <rect x={bx - 0.4} y={bz + 0.3} width="2.1" height="1.8" fill="#fde047" />
                    </g>
                  );
                }
                if (b.kind === 'coop_partner') {
                  const col = b.colorHex ?? '#38bdf8';
                  return (
                    <g key={idx}>
                      <circle cx={bx} cy={bz} r="4.6" fill={col} fillOpacity="0.28" />
                      <circle cx={bx} cy={bz} r="2.7" fill={col} stroke="#0b1820" strokeWidth="0.9" />
                    </g>
                  );
                }
                if (b.kind === 'wildflower') {
                  return (
                    <g key={idx}>
                      <circle
                        cx={bx}
                        cy={bz}
                        r="3.2"
                        fill={b.colorHex ?? '#a5f3fc'}
                        fillOpacity="0.32"
                      />
                      <circle
                        cx={bx}
                        cy={bz}
                        r="1.9"
                        fill={b.colorHex ?? '#a5f3fc'}
                        stroke="#141f23"
                        strokeWidth="0.6"
                      />
                    </g>
                  );
                }
                if (b.kind === 'silver_salmon') {
                  return (
                    <g key={idx}>
                      <circle cx={bx} cy={bz} r="4.8" fill="none" stroke="#bae6fd" strokeWidth="0.9" opacity="0.82" />
                      <circle cx={bx} cy={bz} r="2.2" fill="#ff7fa0" stroke="#e0f7ff" strokeWidth="0.8" />
                    </g>
                  );
                }
                if (b.kind === 'bandit_jail') {
                  return (
                    <g key={idx}>
                      {jailedCount > 0 && (
                        <circle
                          cx={bx}
                          cy={bz}
                          r="6.2"
                          fill="none"
                          stroke="#f87171"
                          strokeWidth="1.2"
                          opacity="0.9"
                        />
                      )}
                      <rect
                        x={bx - 3.2}
                        y={bz - 3.2}
                        width="6.4"
                        height="6.4"
                        rx="1"
                        fill={jailedCount > 0 ? '#991b1b' : '#334155'}
                        stroke="#f8fafc"
                        strokeWidth="0.9"
                      />
                      <line x1={bx - 1} y1={bz - 3} x2={bx - 1} y2={bz + 3} stroke="#e2e8f0" strokeWidth="0.8" />
                      <line x1={bx + 1} y1={bz - 3} x2={bx + 1} y2={bz + 3} stroke="#e2e8f0" strokeWidth="0.8" />
                    </g>
                  );
                }
                if (b.kind === 'dropped_qq') {
                  return (
                    <g key={idx}>
                      <circle cx={bx} cy={bz} r="5.5" fill="none" stroke="#fb923c" strokeWidth="1.2" opacity="0.9" />
                      <circle cx={bx} cy={bz} r="2.8" fill="#fef08a" stroke="#182024" strokeWidth="0.8" />
                    </g>
                  );
                }
                if (b.kind === 'dropped_resource') {
                  return (
                    <g key={idx}>
                      <rect
                        x={bx - 2.4}
                        y={bz - 2.4}
                        width="4.8"
                        height="4.8"
                        transform={`rotate(45 ${bx} ${bz})`}
                        fill="#fbbf24"
                        stroke="#182024"
                        strokeWidth="0.8"
                      />
                    </g>
                  );
                }
                if (b.kind === 'divine_forager') {
                  return (
                    <g key={idx}>
                      <circle cx={bx} cy={bz} r="5.2" fill="none" stroke="#fef08a" strokeWidth="1.1" opacity="0.85" />
                      <circle cx={bx} cy={bz} r="2.4" fill="#fef08a" stroke="#182024" strokeWidth="0.7" />
                    </g>
                  );
                }
                if (b.kind === 'thief') {
                  const isStunned = hud.thiefStatus?.state === 'stunned';
                  const urgent =
                    hud.thiefStatus?.state === 'stalking' ||
                    hud.thiefStatus?.state === 'fleeing' ||
                    hud.thiefStatus?.state === 'hunting_divine' ||
                    hud.thiefStatus?.state === 'raiding_sanctuary' ||
                    hud.thiefStatus?.state === 'retrieving_drop';
                  return (
                    <g key={idx}>
                      {(urgent || isStunned) && (
                        <circle
                          cx={bx}
                          cy={bz}
                          r="6.2"
                          fill="none"
                          stroke={isStunned ? '#38bdf8' : '#f87171'}
                          strokeWidth="1.2"
                          opacity="0.85"
                        />
                      )}
                      <polygon
                        points={`${bx},${bz - 3.6} ${bx + 3.2},${bz} ${bx},${bz + 3.6} ${bx - 3.2},${bz}`}
                        fill={isStunned ? '#38bdf8' : '#ef4444'}
                        stroke="#1c0d0f"
                        strokeWidth="0.9"
                      />
                    </g>
                  );
                }
                if (b.kind === 'waystone') {
                  return (
                    <rect
                      key={idx}
                      x={bx - 2.2}
                      y={bz - 2.2}
                      width="4.4"
                      height="4.4"
                      transform={`rotate(45 ${bx} ${bz})`}
                      fill="#f5d07a"
                    />
                  );
                }
                const col = b.rarity ? RARITY_META[b.rarity].color : '#fef08a';
                return (
                  <g key={idx}>
                    <circle cx={bx} cy={bz} r={b.kind === 'seeker_target' ? 4.2 : 3} fill={col} />
                    {b.kind === 'seeker_target' && (
                      <circle cx={bx} cy={bz} r="7" fill="none" stroke={col} strokeWidth="1.2" opacity="0.7" />
                    )}
                  </g>
                );
              })}

              {(() => {
                const px = (hud.playerX / minimapWorldRadius) * minimapRadiusPx;
                const pz = (hud.playerZ / minimapWorldRadius) * minimapRadiusPx;
                const deg = (-hud.playerYaw * 180) / Math.PI;
                return (
                  <g transform={`translate(${px}, ${pz}) rotate(${deg})`}>
                    <polygon points="0,-5 3.6,4 0,2 -3.6,4" fill="#fff7df" stroke="#111a1d" strokeWidth="1" />
                  </g>
                );
              })()}
            </svg>
            <span className="absolute -top-2 text-[8px] sm:text-[9px] font-bold text-[#e8c77b] bg-[#131e22] px-1 rounded">
              N
            </span>
          </div>
        </div>
      </div>

      {/* TOP-CENTER EPHEMERAL CAPTURE CELEBRATION OR STATUS BANNER */}
      <div className="fixed top-[146px] sm:top-5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pointer-events-none max-w-[92vw] sm:max-w-[520px]">
        {hud.recentCapture && (
          <div
            className="flex items-center gap-3 px-4 sm:px-5 py-2.5 sm:py-3 rounded-2xl bg-[#142024]/95 border shadow-[0_12px_32px_rgba(8,12,16,0.65)]"
            style={{ borderColor: RARITY_META[hud.recentCapture.qq.rarity].color }}
            data-testid="capture-banner"
          >
            <QQPortraitSVG qq={hud.recentCapture.qq} size={44} />
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2 text-[11px] sm:text-xs">
                <span
                  className="font-semibold uppercase tracking-wider"
                  style={{ color: RARITY_META[hud.recentCapture.qq.rarity].color }}
                >
                  {ui.qqBefriended(getLocalizedRarityLabel(hud.recentCapture.qq.rarity, language))}
                </span>
                <span aria-hidden="true" className="text-[#a89f8b]">·</span>
                <span className="font-mono-num text-[#f7d88b]">+{hud.recentCapture.qq.points}</span>
              </div>
              <div className="font-display text-base sm:text-lg font-bold text-[#fbf4e1] leading-tight truncate">
                {hud.recentCapture.qq.name}
              </div>
              <div className="text-[11px] sm:text-xs text-[#d6cebc] truncate">
                {getLocalizedSpeciesLabel(hud.recentCapture.qq.dna.archetype, language)} ·{' '}
                {getLocalizedQQAbility(hud.recentCapture.qq, language).name}
              </div>
              {hud.recentCapture.qq.divinePassive && (
                <div className="text-[10px] sm:text-[11px] font-medium text-[#fef08a] mt-0.5">
                  {getLocalizedDivinePassive(hud.recentCapture.qq.divinePassive.kind, language).name} (
                  {hud.recentCapture.qq.divinePassive.kind === 'gather_wood'
                    ? ui.autoWood
                    : ui.autoStone}
                  )
                </div>
              )}
            </div>
          </div>
        )}

        {!hud.recentCapture && !hud.partyActive && hud.statusBanner && (
          <div
            className="px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-[#131e22]/92 border text-xs sm:text-sm font-medium text-[#f8f1df] text-center shadow-[0_8px_22px_rgba(8,12,16,0.5)]"
            style={{
              borderColor:
                hud.statusBanner.tone === 'crimson'
                  ? 'rgba(248, 113, 113, 0.65)'
                  : hud.statusBanner.tone === 'azure'
                    ? 'rgba(125, 211, 252, 0.55)'
                    : hud.statusBanner.tone === 'emerald'
                      ? 'rgba(110, 231, 183, 0.55)'
                      : 'rgba(232, 199, 123, 0.6)',
            }}
          >
            {hud.statusBanner.text}
          </div>
        )}
      </div>

      {/* BOTTOM CLUSTER: Clean PC Hotbar OR Ergonomic Multi-Touch Thumb Controls + Companion Bar */}
      {!touchMode ? (
        <div className="flex flex-col items-center gap-2.5">
          {renderContextualPromptAndSanctuary(false)}
          {renderCompanionHotbar(false)}
        </div>
      ) : (
        <div className="flex flex-col gap-2 w-full">
          {/* Portrait Phones (< sm): Prompt/Sanctuary + Compact 3-Slot Bar above the thumb row */}
          <div className="flex sm:hidden flex-col items-center gap-1.5 w-full">
            {renderContextualPromptAndSanctuary(true)}
            {renderCompanionHotbar(true)}
          </div>

          {/* Thumb Row: Joystick (Bottom-Left) | Landscape/Tablet Center Hotbar | Action Cluster (Bottom-Right) */}
          <div className="flex items-end justify-between gap-2 sm:gap-3 w-full">
            <TouchJoystick onMove={onTouchMove} />

            {/* Landscape Phones & Tablets (sm+): Center Prompt, Sanctuary Buttons & Companion Bar between thumbs */}
            <div className="hidden sm:flex flex-col items-center gap-1.5 min-w-0 flex-1 pb-0.5">
              {renderContextualPromptAndSanctuary(true)}
              {renderCompanionHotbar(true)}
            </div>

            <TouchActionCluster
              language={language}
              stamina={hud.stamina}
              hasPrompt={Boolean(hud.prompt)}
              promptVerb={hud.prompt?.actionLabel}
              galeLeapActive={hud.activeBuffs.galeLeapSec > 0.1}
              onJumpStart={onTouchJumpStart}
              onJumpEnd={onTouchJumpEnd}
              onInteract={onInteract}
              onSprintChange={onTouchSprint}
            />
          </div>
        </div>
      )}
    </div>
  );
});
