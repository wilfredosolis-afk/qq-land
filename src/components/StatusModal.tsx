import { useState } from 'react';
import { ArrowLeft, Box, Download, Globe, Music } from 'lucide-react';
import {
  GLB_EXPORT_TARGETS,
  formatGlbByteSize,
  type GlbExportResult,
  type GlbExportTargetId,
} from '../engine/gltfExporterTool';
import {
  BANDIT_CHASE_ATTRIBUTION,
  MENU_MUSIC_ATTRIBUTION,
  PARTY_MUSIC_ATTRIBUTION,
  WATER_AMBIENCE_ATTRIBUTION,
  WATER_SPLASH_ATTRIBUTION,
  WINTER_WIND_ATTRIBUTION,
} from '../game/qqMusicScore';
import {
  LANGUAGE_OPTIONS,
  getLocalizedAtmosphere,
  getLocalizedGlbTargetLabel,
  getLocalizedRarityLabel,
  getLocalizedResonanceLabel,
  getUi,
  type Language,
} from '../game/i18n';
import { RARITY_META, type EndRunSnapshot, type GameMode, type TimeOfDay } from '../game/types';

interface StatusModalProps {
  mode: 'paused' | 'gameover';
  seed: string;
  gameMode: GameMode;
  timeOfDay: TimeOfDay;
  musicEnabled: boolean;
  weatherAccentsEnabled: boolean;
  partyActive?: boolean;
  endRun: EndRunSnapshot | null;
  language: Language;
  onResume: () => void;
  onReturnToParty?: () => void;
  onRestartSameSeed: () => void;
  onNewWorldSeed: () => void;
  onReturnTitle: () => void;
  onChangeTimeOfDay: (t: TimeOfDay) => void;
  onChangeLanguage: (lang: Language) => void;
  onToggleMusic: () => void;
  onToggleWeatherAccents: () => void;
  showDevExport?: boolean;
  onExportGlb?: (targetId: GlbExportTargetId) => Promise<GlbExportResult>;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function StatusModal({
  mode,
  seed,
  gameMode,
  timeOfDay,
  musicEnabled,
  weatherAccentsEnabled,
  partyActive,
  endRun,
  language,
  onResume,
  onReturnToParty,
  onRestartSameSeed,
  onNewWorldSeed,
  onReturnTitle,
  onChangeTimeOfDay,
  onChangeLanguage,
  onToggleMusic,
  onToggleWeatherAccents,
  showDevExport = false,
  onExportGlb,
}: StatusModalProps) {
  const ui = getUi(language);
  const [showCredits, setShowCredits] = useState(false);
  const [showGlbExport, setShowGlbExport] = useState(false);
  const [exportingId, setExportingId] = useState<GlbExportTargetId | null>(null);
  const [exportStatus, setExportStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const audioCredits = [
    { label: ui.menuMusicCreditLabel, attr: MENU_MUSIC_ATTRIBUTION },
    { label: ui.partyMusicCreditLabel, attr: PARTY_MUSIC_ATTRIBUTION },
    { label: ui.waterAmbienceCreditLabel, attr: WATER_AMBIENCE_ATTRIBUTION },
    { label: ui.winterWindCreditLabel, attr: WINTER_WIND_ATTRIBUTION },
    { label: ui.banditMusicCreditLabel, attr: BANDIT_CHASE_ATTRIBUTION },
    { label: ui.waterSplashCreditLabel, attr: WATER_SPLASH_ATTRIBUTION },
  ];

  if (mode === 'paused') {
    if (showGlbExport && showDevExport && onExportGlb) {
      return (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center safe-area-modal bg-[#0a1013]/72"
          role="dialog"
          aria-modal="true"
          aria-label={ui.glbExportTitle}
        >
          <div
            data-testid="glb-export-panel"
            className="w-full max-w-[440px] max-h-[90dvh] overflow-y-auto touch-scroll rounded-2xl bg-[#152227] border border-[#38bdf8]/45 shadow-[0_24px_60px_rgba(4,8,10,0.85)] p-5 sm:p-6 flex flex-col gap-3.5"
          >
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#162a34] border border-[#38bdf8]/35 flex items-center justify-center shrink-0 mt-0.5">
                <Box className="w-4 h-4 text-[#67e8f9]" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-[#fbf4e1]">
                  {ui.glbExportTitle}
                </h2>
                <p className="text-xs text-[#c7bfa9] mt-0.5">{ui.glbExportSubtitle}</p>
              </div>
            </div>

            {exportStatus && (
              <div
                data-testid="glb-export-status"
                className={`rounded-xl px-3 py-2 text-xs font-semibold border ${
                  exportStatus.ok
                    ? 'bg-[#153328] border-[#34d399]/50 text-[#a7f3d0]'
                    : 'bg-[#36181c] border-[#f87171]/50 text-[#fecaca]'
                }`}
              >
                {exportStatus.text}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              {GLB_EXPORT_TARGETS.map((target) => {
                const isBusy = exportingId === target.id;
                const label = getLocalizedGlbTargetLabel(target.id, target.defaultLabel, language);
                return (
                  <div
                    key={target.id}
                    className="rounded-xl bg-[#1a292e] border border-[#e6c57a]/18 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#fbf4e1] truncate">{label}</div>
                      <div className="text-[10px] text-[#9bb0bc] font-mono-num truncate">
                        {target.filename}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`glb-export-btn-${target.id}`}
                      disabled={exportingId !== null}
                      onClick={async () => {
                        setExportingId(target.id);
                        setExportStatus(null);
                        try {
                          const res = await onExportGlb(target.id);
                          setExportStatus(
                            res.ok
                              ? {
                                  ok: true,
                                  text: ui.glbExportSuccess(
                                    res.filename,
                                    formatGlbByteSize(res.bytes),
                                  ),
                                }
                              : {
                                  ok: false,
                                  text: ui.glbExportError(res.error ?? 'Unknown error'),
                                },
                          );
                        } finally {
                          setExportingId(null);
                        }
                      }}
                      className="shrink-0 min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1d3a46] hover:bg-[#264b5b] disabled:opacity-55 border border-[#38bdf8]/40 text-[#bae6fd] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Download className="w-3 h-3" aria-hidden="true" />
                      {isBusy ? ui.glbExportExporting : ui.glbExportDownload}
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="glb-export-back-btn"
              onClick={() => setShowGlbExport(false)}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#1f3137] hover:bg-[#294048] text-[#fbf4e1] font-semibold text-sm border border-[#e6c57a]/30 cursor-pointer transition-colors active:scale-[0.98] inline-flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4 text-[#e6c57a]" aria-hidden="true" />
              {ui.creditsBack}
            </button>
          </div>
        </div>
      );
    }

    if (showCredits) {
      return (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center safe-area-modal bg-[#0a1013]/72"
          role="dialog"
          aria-modal="true"
          aria-label={ui.creditsTitle}
        >
          <div
            data-testid="credits-panel"
            className="w-full max-w-[420px] max-h-[90dvh] overflow-y-auto touch-scroll rounded-2xl bg-[#152227] border border-[#e6c57a]/45 shadow-[0_24px_60px_rgba(4,8,10,0.85)] p-5 sm:p-6 flex flex-col gap-4"
          >
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#1a292e] border border-[#e6c57a]/30 flex items-center justify-center shrink-0 mt-0.5">
                <Music className="w-4 h-4 text-[#e6c57a]" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-[#fbf4e1]">{ui.creditsTitle}</h2>
                <p className="text-xs text-[#c7bfa9] mt-0.5">{ui.creditsSubtitle}</p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {audioCredits.map(({ label, attr }) => (
                <div
                  key={label}
                  className="rounded-xl bg-[#1a292e] border border-[#e6c57a]/20 px-3.5 py-2.5 flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#e6c57a]">
                      {label}
                    </span>
                    <a
                      href={attr.licenseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[#142024] border border-[#e6c57a]/25 text-[#d4ccb8] hover:text-[#fbf4e1] hover:border-[#e6c57a]/55 shrink-0 transition-colors"
                    >
                      {attr.license}
                    </a>
                  </div>
                  <p className="text-xs text-[#fbf4e1] leading-snug">
                    <a
                      href={attr.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-[#e6c57a]/45 hover:text-[#fce7b2]"
                    >
                      {attr.title}
                    </a>{' '}
                    <span className="text-[#aba28d]">by {attr.author}</span>
                  </p>
                </div>
              ))}
            </div>

            <button
              type="button"
              data-testid="credits-back-btn"
              onClick={() => setShowCredits(false)}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#1f3137] hover:bg-[#294048] text-[#fbf4e1] font-semibold text-sm border border-[#e6c57a]/30 cursor-pointer transition-colors active:scale-[0.98] inline-flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4 text-[#e6c57a]" aria-hidden="true" />
              {ui.creditsBack}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center safe-area-modal bg-[#0a1013]/72"
        role="dialog"
        aria-modal="true"
        aria-label={ui.sanctuaryPaused}
      >
        <div className="w-full max-w-[420px] max-h-[90dvh] overflow-y-auto touch-scroll rounded-2xl bg-[#152227] border border-[#e6c57a]/45 shadow-[0_24px_60px_rgba(4,8,10,0.85)] p-5 sm:p-6 flex flex-col gap-4 sm:gap-5">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#fbf4e1]">{ui.sanctuaryPaused}</h2>
            <p className="text-xs text-[#c7bfa9] mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>
                {ui.worldSeed} <span className="font-mono-num text-[#f2d68d]">{seed}</span>
              </span>
              <span aria-hidden="true" className="text-[#e6c57a]/45">·</span>
              <span className={gameMode === 'cozy' ? 'text-[#6ee7b7] font-semibold' : 'text-[#e8c77b]'}>
                {gameMode === 'cozy' ? ui.cozyModeLabel : ui.classicModeLabel}
              </span>
              <span aria-hidden="true" className="text-[#e6c57a]/45">·</span>
              <span className="text-[#9ee6bc]">{ui.autoSavedBadge}</span>
            </p>
          </div>

          {/* Live Mid-Game Language Switcher */}
          <div className="flex flex-col gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#c7bfa9]">
              <Globe className="w-3.5 h-3.5 text-[#e6c57a]" aria-hidden="true" />
              {ui.languageLabel}
            </span>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label={ui.languageLabel} data-testid="pause-language-picker">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = language === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`pause-lang-btn-${opt.id}`}
                    aria-pressed={active}
                    onClick={() => onChangeLanguage(opt.id)}
                    className={`min-h-[42px] py-2 px-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors active:scale-95 ${
                      active
                        ? 'bg-[#e4ba64] text-[#141f23] border-[#fff0c4]'
                        : 'bg-[#1a292e] text-[#c7bfa9] border-[#e6c57a]/20 hover:text-[#fbf4e1]'
                    }`}
                  >
                    {opt.nativeLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-[#c7bfa9]">{ui.lightingAtmosphere}</span>
            <div className="grid grid-cols-3 gap-2">
              {(['golden_hour', 'sunlit_noon', 'starlit_dusk'] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeTimeOfDay(preset)}
                  className={`min-h-[42px] py-2 px-2 rounded-lg text-xs font-medium border cursor-pointer transition-colors active:scale-95 ${
                    timeOfDay === preset
                      ? 'bg-[#2a3f46] text-[#fce7b2] border-[#e6c57a]/70'
                      : 'bg-[#1a292e] text-[#c7bfa9] border-[#e6c57a]/20 hover:text-[#fbf4e1]'
                  }`}
                >
                  {getLocalizedAtmosphere(preset, language).shortLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Dynamic Weather & Sky Accents toggle */}
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#1a292e] border border-[#e6c57a]/22 px-3.5 py-2.5">
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-[#fbf4e1]">{ui.weatherTitle}</span>
              <span className="text-[11px] text-[#aba28d]">{ui.weatherSubtitle}</span>
            </div>
            <button
              type="button"
              data-testid="toggle-weather-accents-btn"
              onClick={onToggleWeatherAccents}
              aria-pressed={weatherAccentsEnabled}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors active:scale-95 shrink-0 ${
                weatherAccentsEnabled
                  ? 'bg-[#2a3f46] text-[#fce7b2] border-[#e6c57a]/70'
                  : 'bg-[#142024] text-[#9b9484] border-[#e6c57a]/20 hover:text-[#fbf4e1]'
              }`}
            >
              {weatherAccentsEnabled ? ui.weatherOn : ui.weatherOff}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#1a292e] border border-[#e6c57a]/22 px-3.5 py-2.5">
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-[#fbf4e1]">{ui.musicTitle}</span>
              <span className="text-[11px] text-[#aba28d]">{ui.musicSubtitle}</span>
            </div>
            <button
              type="button"
              onClick={onToggleMusic}
              aria-pressed={musicEnabled}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors active:scale-95 shrink-0 ${
                musicEnabled
                  ? 'bg-[#2a3f46] text-[#fce7b2] border-[#e6c57a]/70'
                  : 'bg-[#142024] text-[#9b9484] border-[#e6c57a]/20 hover:text-[#fbf4e1]'
              }`}
            >
              {musicEnabled ? ui.musicOn : ui.musicOff}
            </button>
          </div>

          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              onClick={onResume}
              className="w-full min-h-[46px] py-3 rounded-xl bg-[#e4ba64] hover:bg-[#f0ca78] text-[#141f23] font-semibold text-sm cursor-pointer transition-colors active:scale-[0.98]"
            >
              {ui.resumeExploration}
            </button>
            <button
              type="button"
              onClick={onNewWorldSeed}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#1f3137] hover:bg-[#294048] text-[#f4ecd8] font-medium text-sm border border-[#e6c57a]/25 cursor-pointer transition-colors active:scale-[0.98]"
            >
              {ui.generateNewSeed}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-transparent hover:bg-[#1d2c31] text-[#c7bfa9] font-medium text-sm border border-[#e6c57a]/15 cursor-pointer transition-colors active:scale-[0.98]"
              >
                {ui.returnToTitle}
              </button>
              <button
                type="button"
                data-testid="pause-credits-btn"
                onClick={() => setShowCredits(true)}
                className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-[#1a292e] hover:bg-[#23373e] text-[#e6c57a] font-medium text-sm border border-[#e6c57a]/25 cursor-pointer transition-colors active:scale-[0.98] inline-flex items-center justify-center gap-1.5"
              >
                <Music className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {ui.creditsButton}
              </button>
            </div>
            {showDevExport && onExportGlb && (
              <button
                type="button"
                data-testid="pause-glb-export-btn"
                onClick={() => {
                  setExportStatus(null);
                  setShowGlbExport(true);
                }}
                className="w-full min-h-[40px] py-2 px-3 rounded-xl bg-[#13252d] hover:bg-[#1a333e] text-[#7dd3fc] font-medium text-xs border border-[#38bdf8]/30 cursor-pointer transition-colors active:scale-[0.98] inline-flex items-center justify-center gap-1.5"
              >
                <Box className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {ui.glbExportButton}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const isVictory = endRun?.outcome === 'victory';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center safe-area-modal bg-[#0a1013]/78"
      role="dialog"
      aria-modal="true"
      aria-label={isVictory ? ui.victoryTitle : ui.defeatTitle}
    >
      <div className="w-full max-w-[460px] max-h-[90dvh] overflow-y-auto touch-scroll rounded-2xl bg-[#152227] border border-[#e6c57a]/55 shadow-[0_24px_64px_rgba(4,8,10,0.88)] p-5 sm:p-7 flex flex-col gap-4 sm:gap-5">
        <div>
          <span
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: isVictory ? '#fef08a' : '#f87171' }}
          >
            {isVictory ? ui.victoryEyebrow : ui.defeatEyebrow}
          </span>
          <h2 className="font-display text-3xl font-bold text-[#fbf4e1] mt-1">
            {isVictory ? ui.victoryTitle : ui.defeatTitle}
          </h2>
          <p className="text-sm text-[#d4ccb8] mt-1.5">
            {isVictory ? ui.victoryBody : ui.defeatBody}
          </p>
        </div>

        {endRun && (
          <div className="grid grid-cols-3 gap-3 py-3 border-y border-[#e6c57a]/20">
            <div className="flex flex-col">
              <span className="text-[11px] text-[#aba28d]">{ui.qqsFoundLabel}</span>
              <span className="font-mono-num text-xl font-bold text-[#fbf4e1]">
                {endRun.collectedCount}/{endRun.totalQQs}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[11px] text-[#aba28d]">{ui.scoreLabel}</span>
              <span className="font-mono-num text-xl font-bold text-[#f7d88b]">
                {endRun.score}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[11px] text-[#aba28d]">{ui.timeLabel}</span>
              <span className="font-mono-num text-xl font-bold text-[#fbf4e1]">
                {formatTime(endRun.elapsedSec)}
              </span>
            </div>
            <div className="col-span-3 flex items-center justify-between text-xs text-[#c7bfa9] pt-1">
              <span>
                {ui.highestRarity}:{' '}
                <strong
                  style={{
                    color:
                      endRun.highestRarity === 'none'
                        ? '#c7bfa9'
                        : RARITY_META[endRun.highestRarity].color,
                  }}
                >
                  {endRun.highestRarity === 'none'
                    ? ui.noneLabel
                    : getLocalizedRarityLabel(endRun.highestRarity, language)}
                </strong>
              </span>
              <span>
                {ui.pathLabel}: {getLocalizedResonanceLabel(endRun.dominantResonance, language)}
              </span>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          {isVictory && partyActive && onReturnToParty && (
            <button
              type="button"
              data-testid="return-to-party-btn"
              onClick={onReturnToParty}
              className="w-full min-h-[46px] py-3 rounded-xl bg-[#e4ba64] hover:bg-[#f0ca78] text-[#141f23] font-semibold text-sm cursor-pointer transition-colors active:scale-[0.98]"
            >
              {ui.returnToParty}
            </button>
          )}
          <button
            type="button"
            data-start="true"
            onClick={isVictory ? onNewWorldSeed : onRestartSameSeed}
            className={`w-full min-h-[46px] py-3 rounded-xl font-semibold text-sm cursor-pointer transition-colors active:scale-[0.98] ${
              isVictory && partyActive
                ? 'bg-[#1f3137] hover:bg-[#294048] text-[#f4ecd8] border border-[#e6c57a]/30'
                : 'bg-[#e4ba64] hover:bg-[#f0ca78] text-[#141f23]'
            }`}
          >
            {isVictory ? ui.exploreNewSeed : ui.tryAgain}
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full min-h-[44px] py-2.5 rounded-xl bg-transparent hover:bg-[#1d2c31] text-[#c7bfa9] font-medium text-sm cursor-pointer transition-colors active:scale-[0.98]"
          >
            {ui.returnToTitle}
          </button>
        </div>

        {isVictory && (
          <p className="text-[11px] text-center text-[#9b9484] pt-2 border-t border-[#e6c57a]/15">
            ♪ {ui.partyMusicCreditLabel}:{' '}
            <a
              href={PARTY_MUSIC_ATTRIBUTION.url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-[#e6c57a]/45 text-[#d4ccb8] hover:text-[#fbf4e1]"
            >
              {PARTY_MUSIC_ATTRIBUTION.title}
            </a>{' '}
            by {PARTY_MUSIC_ATTRIBUTION.author} —{' '}
            <a
              href={PARTY_MUSIC_ATTRIBUTION.licenseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-[#e6c57a]/45 text-[#d4ccb8] hover:text-[#fbf4e1]"
            >
              {PARTY_MUSIC_ATTRIBUTION.license}
            </a>
          </p>
        )}
      </div>
    </div>
  );
}
