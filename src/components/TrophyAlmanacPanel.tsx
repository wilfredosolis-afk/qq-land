import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Crown,
  Gem,
  Play,
  Sparkles,
  Star,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  getLocalizedDivineFinishLabel,
  getLocalizedTrophyBadge,
  getUi,
  type Language,
} from '../game/i18n';
import {
  ALL_DIVINE_FINISHES,
  TOTAL_SPECIES_COUNT,
  TROPHY_BADGE_DEFS,
  evaluateEarnedBadges,
  formatBestTime,
  normalizeSeedCode,
  type TrophyAlmanacData,
  type TrophyBadgeId,
} from '../game/trophyAlmanac';
import { DIVINE_FINISH_META } from '../game/types';

export interface TrophyAlmanacPanelProps {
  almanac: TrophyAlmanacData;
  currentSeed: string;
  language: Language;
  onToggleFavoriteSeed: (seed: string) => void;
  onPlaySeed: (seed: string) => void;
}

const BADGE_ICONS: Record<TrophyBadgeId, typeof Sparkles> = {
  first_friend: Sparkles,
  shiny_spotter: Gem,
  prism_master: Award,
  species_master: BookOpen,
  valley_champion: Crown,
  speed_keeper: Zap,
  grotto_explorer: Compass,
};

export function TrophyAlmanacPanel({
  almanac,
  currentSeed,
  language,
  onToggleFavoriteSeed,
  onPlaySeed,
}: TrophyAlmanacPanelProps) {
  const ui = getUi(language);
  const earnedBadges = new Set(evaluateEarnedBadges(almanac));
  const normalizedCurrent = normalizeSeedCode(currentSeed);

  return (
    <div className="flex flex-col gap-5" data-testid="trophy-almanac-panel">
      {/* Lifetime Collector Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div className="rounded-xl bg-[#18252a] border border-[#e3c37d]/25 px-3 py-2.5 flex flex-col gap-0.5">
          <span className="text-[11px] font-medium text-[#b6ab92] uppercase tracking-wider">
            {ui.trophySpeciesLabel}
          </span>
          <span
            className="font-mono-num text-lg font-bold text-[#fbf4e1]"
            data-testid="trophy-stat-species"
          >
            {almanac.discoveredSpecies.length}
            <span className="text-xs font-normal text-[#9aa4a8]">/{TOTAL_SPECIES_COUNT}</span>
          </span>
        </div>

        <div className="rounded-xl bg-[#18252a] border border-[#e3c37d]/25 px-3 py-2.5 flex flex-col gap-0.5">
          <span className="text-[11px] font-medium text-[#b6ab92] uppercase tracking-wider">
            {ui.trophyFinishesLabel}
          </span>
          <span
            className="font-mono-num text-lg font-bold text-[#fef08a]"
            data-testid="trophy-stat-finishes"
          >
            {almanac.discoveredFinishes.length}
            <span className="text-xs font-normal text-[#9aa4a8]">/{ALL_DIVINE_FINISHES.length}</span>
          </span>
        </div>

        <div className="rounded-xl bg-[#18252a] border border-[#e3c37d]/25 px-3 py-2.5 flex flex-col gap-0.5">
          <span className="text-[11px] font-medium text-[#b6ab92] uppercase tracking-wider">
            {ui.trophyVictoriesLabel}
          </span>
          <span
            className="font-mono-num text-lg font-bold text-[#9ee6bc]"
            data-testid="trophy-stat-victories"
          >
            {almanac.completedRuns}
          </span>
        </div>

        <div className="rounded-xl bg-[#18252a] border border-[#e3c37d]/25 px-3 py-2.5 flex flex-col gap-0.5">
          <span className="text-[11px] font-medium text-[#b6ab92] uppercase tracking-wider">
            {ui.trophyBestTimeLabel}
          </span>
          <span
            className="font-mono-num text-lg font-bold text-[#7dd3fc]"
            data-testid="trophy-stat-best-time"
          >
            {formatBestTime(almanac.bestTimeSec)}
          </span>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-xl bg-[#18252a] border border-[#e3c37d]/25 px-3 py-2.5 flex flex-col gap-0.5">
          <span className="text-[11px] font-medium text-[#b6ab92] uppercase tracking-wider">
            {ui.trophyBestScoreLabel}
          </span>
          <span
            className="font-mono-num text-lg font-bold text-[#fbbf24]"
            data-testid="trophy-stat-best-score"
          >
            {almanac.bestScore.toLocaleString()}
          </span>
        </div>
      </div>

      {/* 5 Divine Shiny Finishes */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e8c77b] flex items-center gap-1.5">
            <Gem className="w-3.5 h-3.5" aria-hidden="true" />
            {ui.trophyFinishesHeading}
          </h3>
          <span className="text-xs font-mono-num text-[#b6ab92]">
            {almanac.discoveredFinishes.length}/{ALL_DIVINE_FINISHES.length}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {ALL_DIVINE_FINISHES.map((finish) => {
            const found = almanac.discoveredFinishes.includes(finish);
            const meta = DIVINE_FINISH_META[finish];
            const label = getLocalizedDivineFinishLabel(finish, language);
            const isRainbow = finish === 'rainbow';
            return (
              <div
                key={finish}
                data-testid={`trophy-finish-${finish}`}
                className={`rounded-xl px-3 py-2.5 border flex items-center sm:flex-col sm:text-center gap-2.5 sm:gap-1.5 transition-colors ${
                  found
                    ? 'bg-[#1a2b30] border-[#e8c77b]/55 shadow-[0_0_16px_rgba(232,199,123,0.12)]'
                    : 'bg-[#121c20] border-[#e3c37d]/12 opacity-65'
                }`}
              >
                <span
                  className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center border"
                  style={{
                    background: found
                      ? isRainbow
                        ? 'conic-gradient(from 0deg, #f472b6, #fbbf24, #34d399, #38bdf8, #a78bfa, #f472b6)'
                        : `radial-gradient(circle at 32% 30%, #ffffff, ${meta.color} 55%, #18252a 100%)`
                      : '#1c292e',
                    borderColor: found ? meta.color : 'rgba(227,195,125,0.2)',
                    boxShadow: found ? `0 0 12px ${meta.color}66` : 'none',
                  }}
                >
                  <Sparkles
                    className={`w-3.5 h-3.5 ${found ? 'text-[#141f23]' : 'text-[#6c777c]'}`}
                    aria-hidden="true"
                  />
                </span>
                <div className="min-w-0 flex flex-col sm:items-center">
                  <span
                    className="text-xs font-semibold truncate"
                    style={{ color: found ? meta.color : '#9aa4a8' }}
                  >
                    {label}
                  </span>
                  <span className="text-[10px] text-[#9aa4a8]">
                    {found ? ui.trophyFinishFound : ui.trophyFinishHidden}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6 Lifetime Collector Badges */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e8c77b] flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
            {ui.trophyBadgesHeading}
          </h3>
          <span className="text-xs font-mono-num text-[#b6ab92]">
            {earnedBadges.size}/{TROPHY_BADGE_DEFS.length}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {TROPHY_BADGE_DEFS.map((def) => {
            const earned = earnedBadges.has(def.id);
            const copy = getLocalizedTrophyBadge(def.id, language);
            const Icon = BADGE_ICONS[def.id];
            return (
              <div
                key={def.id}
                data-testid={`trophy-badge-${def.id}`}
                className={`rounded-xl p-3 border flex items-start gap-3 transition-colors ${
                  earned
                    ? 'bg-[#1a2b2f] border-[#e8c77b]/50'
                    : 'bg-[#131d21] border-[#e3c37d]/14 opacity-75'
                }`}
              >
                <span
                  className="w-9 h-9 rounded-lg shrink-0 flex items-center justify-center border"
                  style={{
                    backgroundColor: earned ? `${def.accentHex}22` : '#1a252a',
                    borderColor: earned ? `${def.accentHex}88` : 'rgba(227,195,125,0.18)',
                    color: earned ? def.accentHex : '#738086',
                  }}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-bold truncate ${
                        earned ? 'text-[#fbf4e1]' : 'text-[#b5b0a2]'
                      }`}
                    >
                      {copy.name}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${
                        earned
                          ? 'bg-[#214237] text-[#9ee6bc]'
                          : 'bg-[#1f2b30] text-[#8d989d]'
                      }`}
                    >
                      {earned ? ui.trophyBadgeEarned : ui.trophyBadgeLocked}
                    </span>
                  </div>
                  <p className="text-[11px] leading-snug text-[#c7bfa9]">{copy.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Seed History & Favorite Worlds */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e8c77b] flex items-center gap-1.5">
            <Star className="w-3.5 h-3.5" aria-hidden="true" />
            {ui.trophySeedsHeading}
          </h3>
          <span className="text-xs font-mono-num text-[#b6ab92]">
            {almanac.seedHistory.length}
          </span>
        </div>

        {almanac.seedHistory.length === 0 ? (
          <div className="rounded-xl bg-[#131d21] border border-[#e3c37d]/15 px-4 py-6 text-center text-xs sm:text-sm text-[#c7bfa9]">
            {ui.trophyNoSeedsYet}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {almanac.seedHistory.map((entry) => {
              const isCurrent = entry.seed === normalizedCurrent;
              return (
                <div
                  key={entry.seed}
                  data-testid={`seed-history-row-${entry.seed}`}
                  className={`rounded-xl px-3.5 py-2.5 border flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 ${
                    entry.favorite
                      ? 'bg-[#1e2c2f] border-[#e8c77b]/55'
                      : 'bg-[#162227] border-[#e3c37d]/20'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <button
                      type="button"
                      data-testid={`seed-fav-${entry.seed}`}
                      aria-label={entry.favorite ? ui.trophyUnstarSeedLabel : ui.trophyStarSeedLabel}
                      aria-pressed={entry.favorite}
                      onClick={() => onToggleFavoriteSeed(entry.seed)}
                      className={`w-10 h-10 rounded-lg flex items-center justify-center border transition-colors cursor-pointer shrink-0 active:scale-95 ${
                        entry.favorite
                          ? 'bg-[#3b3019] border-[#facc15]/70 text-[#facc15]'
                          : 'bg-[#1c2b30] border-[#e3c37d]/20 text-[#9aa4a8] hover:text-[#fde68a]'
                      }`}
                    >
                      <Star
                        className={`w-4 h-4 ${entry.favorite ? 'fill-[#facc15]' : ''}`}
                        aria-hidden="true"
                      />
                    </button>

                    <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono-num text-sm font-bold text-[#fbf4e1]">
                          {entry.seed}
                        </span>
                        {isCurrent && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#233a44] text-[#7dd3fc] border border-[#38bdf8]/40">
                            {ui.trophySeedActiveBadge}
                          </span>
                        )}
                        {entry.completed && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#1d3b31] text-[#9ee6bc] border border-[#6ee7b7]/35">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            {ui.trophySeedDoneBadge}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#c7bfa9]">
                        <span>
                          {ui.trophySeedBestMeta(
                            entry.bestCollected,
                            entry.totalQQs,
                            entry.bestScore,
                          )}
                        </span>
                        {entry.bestTimeSec !== null && (
                          <span className="inline-flex items-center gap-1 text-[#7dd3fc] font-mono-num">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            {formatBestTime(entry.bestTimeSec)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid={`seed-play-${entry.seed}`}
                    onClick={() => onPlaySeed(entry.seed)}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#e4ba64] hover:bg-[#f0ca78] text-[#141f23] text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 active:scale-95"
                  >
                    <Play className="w-3.5 h-3.5 fill-[#141f23]" aria-hidden="true" />
                    {ui.trophyPlaySeedBtn}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

interface TrophyAlmanacModalProps extends TrophyAlmanacPanelProps {
  onClose: () => void;
}

export function TrophyAlmanacModal({
  almanac,
  currentSeed,
  language,
  onToggleFavoriteSeed,
  onPlaySeed,
  onClose,
}: TrophyAlmanacModalProps) {
  const ui = getUi(language);
  const earnedCount = evaluateEarnedBadges(almanac).length;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center safe-area-modal bg-[#091014]/78 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={ui.trophiesModalTitle}
      data-testid="title-trophy-modal"
    >
      <div className="w-full max-w-[840px] max-h-[90dvh] sm:max-h-[85dvh] flex flex-col rounded-2xl bg-[#142024] border border-[#e3c37d]/45 shadow-[0_24px_64px_rgba(5,9,12,0.85)] overflow-hidden">
        <div className="flex items-start sm:items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#e3c37d]/20">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#facc15] shrink-0" aria-hidden="true" />
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#fbf4e1] truncate">
                {ui.trophiesModalTitle}
              </h2>
              <span className="text-xs font-mono-num font-semibold px-2 py-0.5 rounded-full bg-[#2b2616] text-[#fde68a] border border-[#facc15]/35 shrink-0">
                {earnedCount}/{TROPHY_BADGE_DEFS.length}
              </span>
            </div>
            <p className="text-xs sm:text-[13px] text-[#d5ccb5] mt-1 leading-relaxed">
              {ui.trophiesModalSubtitle}
            </p>
          </div>
          <button
            type="button"
            data-testid="close-title-trophy-modal-btn"
            aria-label={ui.trophiesModalTitle}
            onClick={onClose}
            className="w-10 h-10 rounded-lg bg-[#1d2d33] hover:bg-[#273c44] text-[#f5ebd2] flex items-center justify-center cursor-pointer transition-colors active:scale-95 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto touch-scroll p-4 sm:p-6">
          <TrophyAlmanacPanel
            almanac={almanac}
            currentSeed={currentSeed}
            language={language}
            onToggleFavoriteSeed={onToggleFavoriteSeed}
            onPlaySeed={onPlaySeed}
          />
        </div>
      </div>
    </div>
  );
}
