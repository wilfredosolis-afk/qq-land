import {
  Compass,
  Globe,
  Play,
  RefreshCw,
  Shield,
  Sparkles,
  Sun,
  Sunrise,
  Moon,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  LANGUAGE_OPTIONS,
  getLocalizedAtmosphere,
  getUi,
  type Language,
} from '../game/i18n';
import type { SavedRunSummary } from '../game/saveRun';
import type { GameMode, TimeOfDay } from '../game/types';
import { QQLandTitleEmblem } from './QQEmblemSVG';

interface TitleOverlayProps {
  seed: string;
  gameMode: GameMode;
  timeOfDay: TimeOfDay;
  touchMode: boolean;
  muted: boolean;
  language: Language;
  savedRun: SavedRunSummary | null;
  trophyBadgeCount: number;
  trophyBadgeTotal: number;
  onStart: () => void;
  onResumeSavedRun: () => void;
  onOpenCoop: () => void;
  onOpenTrophies: () => void;
  onShuffleSeed: () => void;
  onChangeGameMode: (mode: GameMode) => void;
  onChangeTimeOfDay: (t: TimeOfDay) => void;
  onChangeLanguage: (lang: Language) => void;
  onToggleMute: () => void;
}

const ATMOSPHERE_ICONS: { id: TimeOfDay; icon: typeof Sunrise }[] = [
  { id: 'golden_hour', icon: Sunrise },
  { id: 'sunlit_noon', icon: Sun },
  { id: 'starlit_dusk', icon: Moon },
];

export function TitleOverlay({
  seed,
  gameMode,
  timeOfDay,
  touchMode,
  muted,
  language,
  savedRun,
  trophyBadgeCount,
  trophyBadgeTotal,
  onStart,
  onResumeSavedRun,
  onOpenCoop,
  onOpenTrophies,
  onShuffleSeed,
  onChangeGameMode,
  onChangeTimeOfDay,
  onChangeLanguage,
  onToggleMute,
}: TitleOverlayProps) {
  const ui = getUi(language);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between overflow-hidden">
      {/* Subtle left-side scrim so title sits over calm negative space without dimming the 3D Sanctuary landmark */}
      <div
        className="absolute inset-y-0 left-0 w-full max-w-[600px] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(13, 20, 24, 0.88) 0%, rgba(13, 20, 24, 0.58) 64%, rgba(13, 20, 24, 0) 100%)',
        }}
      />

      {/* Top-right Trophies & Sound Toolbar so desktop & iPad players can open Trophies or mute Main Menu music */}
      <div className="pointer-events-auto fixed top-3 right-3 sm:top-5 sm:right-6 z-20 flex items-center gap-2">
        <button
          type="button"
          data-testid="title-trophies-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenTrophies();
          }}
          className="h-10 sm:h-11 px-3 sm:px-3.5 rounded-xl flex items-center gap-2 bg-[#141e22]/88 hover:bg-[#1f2e34] border border-[#e8c77b]/40 text-[#fbf4e1] text-xs font-semibold transition-colors cursor-pointer active:scale-95 shadow-[0_8px_20px_rgba(8,12,16,0.45)] whitespace-nowrap"
        >
          <Trophy className="w-4 h-4 text-[#facc15] shrink-0" aria-hidden="true" />
          <span>{ui.trophyOpenTitleBtn}</span>
          <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded-md bg-[#2b2616] text-[#fde68a] border border-[#facc15]/35">
            {trophyBadgeCount}/{trophyBadgeTotal}
          </span>
        </button>
        <button
          type="button"
          data-testid="title-mute-btn"
          aria-label={ui.tooltipAudio}
          aria-pressed={muted}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center border transition-colors cursor-pointer active:scale-95 shadow-[0_8px_20px_rgba(8,12,16,0.45)] ${
            muted
              ? 'bg-[#2a1a1f]/90 border-[#f87171]/50 text-[#fca5a5] hover:bg-[#382128]'
              : 'bg-[#141e22]/88 border-[#e8c77b]/35 text-[#f6eedb] hover:bg-[#1f2e34]'
          }`}
        >
          {muted ? (
            <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
          ) : (
            <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
          )}
        </button>
      </div>

      <div className="relative z-10 flex-1 min-h-0 flex items-center overflow-y-auto touch-scroll px-5 sm:px-14 py-3 sm:py-6 [@media(max-height:500px)]:py-2 safe-area-modal">
        <div className="pointer-events-auto w-full max-w-[400px] [@media(max-height:500px)]:max-w-[440px] my-auto flex flex-col items-start gap-3.5 sm:gap-5 [@media(max-height:500px)]:gap-2">
          <div className="w-[220px] sm:w-[290px] [@media(max-height:500px)]:w-[170px] [&>svg]:w-full [&>svg]:h-auto">
            <QQLandTitleEmblem />
          </div>

          <p className="text-sm sm:text-[15px] [@media(max-height:500px)]:text-xs [@media(max-height:500px)]:leading-snug leading-relaxed text-[#ece4d0] hud-text-shadow max-w-[38ch] [@media(max-height:500px)]:max-w-[46ch]">
            {ui.titleTagline}
          </p>

          {/* Resume Auto-Saved Run CTA (shown whenever a valid local save exists) */}
          {savedRun && (
            <button
              type="button"
              data-testid="resume-saved-run-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onResumeSavedRun();
              }}
              className="w-full flex items-center justify-between gap-3 min-h-[50px] [@media(max-height:500px)]:min-h-[42px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#24433a]/95 to-[#1b3238]/95 hover:from-[#2d5347] hover:to-[#224048] active:scale-[0.98] border border-[#6ee7b7]/55 text-left transition-colors shadow-[0_10px_28px_rgba(8,14,16,0.55)] cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-[#6ee7b7]/20 border border-[#6ee7b7]/45 flex items-center justify-center shrink-0">
                  <Play className="w-4 h-4 text-[#6ee7b7] fill-[#6ee7b7]" aria-hidden="true" />
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-semibold text-[#fbf4e1] leading-tight truncate">
                    {ui.resumeSavedRun}
                  </span>
                  <span className="text-[11px] text-[#a7f3d0] truncate">
                    {savedRun.seed} ·{' '}
                    {ui.savedProgressMeta(
                      savedRun.collectedCount,
                      savedRun.totalQQs,
                      savedRun.gameMode === 'cozy' ? ui.cozyModeLabel : ui.classicModeLabel,
                    )}
                  </span>
                </div>
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#0f2222]/80 text-[#9ee6bc] border border-[#6ee7b7]/30 shrink-0 hidden sm:inline">
                {ui.autoSavedBadge}
              </span>
            </button>
          )}

          {/* Primary Solo Start CTA + Secondary Optional 2-Player Co-op CTA */}
          <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="flex-1 sm:flex-none min-h-[48px] [@media(max-height:500px)]:min-h-[42px] [@media(max-height:500px)]:py-2 px-7 py-3 rounded-xl bg-[#e4ba64] hover:bg-[#f0ca78] active:scale-[0.98] text-[#162024] font-semibold text-base [@media(max-height:500px)]:text-sm tracking-wide transition-transform shadow-[0_10px_28px_rgba(10,14,18,0.55)] cursor-pointer whitespace-nowrap"
            >
              {savedRun ? ui.newAdventure : ui.enterGame}
            </button>
            <button
              type="button"
              data-testid="open-coop-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCoop();
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] [@media(max-height:500px)]:min-h-[42px] [@media(max-height:500px)]:py-2 px-4 py-3 rounded-xl bg-[#15252d]/92 hover:bg-[#1d3440] active:scale-[0.98] border border-[#38bdf8]/55 text-[#e0f2fe] font-semibold text-sm tracking-wide transition-colors shadow-[0_8px_22px_rgba(10,14,18,0.45)] cursor-pointer whitespace-nowrap"
            >
              <Users className="w-4 h-4 text-[#38bdf8] shrink-0" aria-hidden="true" />
              <span>{ui.coopButton}</span>
            </button>
          </div>

          {/* Game Mode Switcher (Classic vs Kid-Friendly Cozy Mode) */}
          <div className="w-full pt-2.5 [@media(max-height:500px)]:pt-2 flex flex-col gap-2 sm:gap-2.5 [@media(max-height:500px)]:gap-1.5 border-t border-[#e8c77b]/25">
            <div className="grid grid-cols-2 gap-1.5" role="group" aria-label={ui.gameModeLabel} data-testid="title-game-mode-picker">
              <button
                type="button"
                data-testid="mode-btn-classic"
                aria-pressed={gameMode === 'classic'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onChangeGameMode('classic');
                }}
                className={`flex flex-col items-start min-h-[42px] [@media(max-height:500px)]:min-h-[34px] px-3 py-1.5 rounded-lg text-left transition-colors cursor-pointer border active:scale-95 ${
                  gameMode === 'classic'
                    ? 'bg-[#2a3c40] text-[#fce7b2] border-[#e8c77b]/75'
                    : 'bg-[#141e22]/85 text-[#c7bfa9] border-[#e8c77b]/20 hover:text-[#f6eedb]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold leading-tight">
                  <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {ui.classicModeLabel}
                </span>
                <span className="text-[10px] opacity-80 leading-tight mt-0.5 hidden sm:inline">
                  {ui.classicModeHint}
                </span>
              </button>
              <button
                type="button"
                data-testid="mode-btn-cozy"
                aria-pressed={gameMode === 'cozy'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onChangeGameMode('cozy');
                }}
                className={`flex flex-col items-start min-h-[42px] [@media(max-height:500px)]:min-h-[34px] px-3 py-1.5 rounded-lg text-left transition-colors cursor-pointer border active:scale-95 ${
                  gameMode === 'cozy'
                    ? 'bg-[#1e3d36] text-[#a7f3d0] border-[#6ee7b7]/75'
                    : 'bg-[#141e22]/85 text-[#c7bfa9] border-[#e8c77b]/20 hover:text-[#f6eedb]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold leading-tight">
                  {gameMode === 'cozy' ? (
                    <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#6ee7b7]" aria-hidden="true" />
                  ) : (
                    <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                  {ui.cozyModeLabel}
                </span>
                <span className="text-[10px] opacity-85 leading-tight mt-0.5 hidden sm:inline">
                  {ui.cozyModeHint}
                </span>
              </button>
            </div>
            {/* Language Switcher: English / Español / Deutsch */}
            <div className="flex items-center gap-1.5" role="group" aria-label={ui.languageLabel} data-testid="title-language-picker">
              <Globe className="w-4 h-4 text-[#e8c77b] shrink-0 mr-0.5" aria-hidden="true" />
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = language === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`lang-btn-${opt.id}`}
                    aria-pressed={active}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onChangeLanguage(opt.id);
                    }}
                    className={`flex-1 min-h-[38px] [@media(max-height:500px)]:min-h-[32px] px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border active:scale-95 ${
                      active
                        ? 'bg-[#e4ba64] text-[#141f23] border-[#fff0c4]'
                        : 'bg-[#141e22]/85 text-[#d6ccb4] border-[#e8c77b]/25 hover:text-[#fbf4e1]'
                    }`}
                  >
                    {opt.nativeLabel}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="text-xs text-[#d7ccb2] hud-text-shadow truncate">
                <span className="text-[#b6ab92]">{ui.worldSeed}</span>
                <span className="mx-1.5 sm:mx-2 text-[#e8c77b]/60">·</span>
                <span className="font-mono-num text-[#fbf4e1] font-semibold">{seed}</span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onShuffleSeed();
                }}
                className="inline-flex items-center gap-1.5 min-h-[38px] [@media(max-height:500px)]:min-h-[32px] [@media(max-height:500px)]:py-1 px-3 py-1.5 rounded-lg bg-[#182428]/90 hover:bg-[#23343a] border border-[#e8c77b]/35 text-xs font-medium text-[#f3e8ce] transition-colors cursor-pointer whitespace-nowrap shrink-0 active:scale-95"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                {ui.newWorld}
              </button>
            </div>

            <div className="flex items-center gap-1.5" role="group" aria-label={ui.lightingAtmosphere}>
              {ATMOSPHERE_ICONS.map((opt) => {
                const Icon = opt.icon;
                const active = timeOfDay === opt.id;
                const atm = getLocalizedAtmosphere(opt.id, language);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onChangeTimeOfDay(opt.id);
                    }}
                    className={`flex-1 min-h-[40px] [@media(max-height:500px)]:min-h-[34px] [@media(max-height:500px)]:py-1 inline-flex items-center justify-center gap-1.5 px-2 sm:px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap border active:scale-95 ${
                      active
                        ? 'bg-[#2a3c40] text-[#fce7b2] border-[#e8c77b]/70'
                        : 'bg-[#141e22]/85 text-[#c7bfa9] border-[#e8c77b]/20 hover:text-[#f6eedb]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline [@media(max-height:500px)]:hidden">{atm.label}</span>
                    <span className="sm:hidden [@media(max-height:500px)]:inline">{atm.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Single flat borderless bottom control hint with subtle ground scrim for contrast */}
      <div
        className="relative z-10 shrink-0 px-4 sm:px-8 pt-3 pb-3 sm:pt-5 sm:pb-5 [@media(max-height:500px)]:pt-1.5 [@media(max-height:500px)]:pb-2 text-center text-[11px] sm:text-xs font-medium text-[#f4ecd8] hud-text-shadow tracking-wide"
        style={{
          background:
            'linear-gradient(0deg, rgba(11, 18, 22, 0.82) 0%, rgba(11, 18, 22, 0.38) 65%, rgba(11, 18, 22, 0) 100%)',
        }}
      >
        {touchMode ? ui.controlsHintTouch : ui.controlsHintDesktop}
      </div>
    </div>
  );
}
