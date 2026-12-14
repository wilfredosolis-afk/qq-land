import { Globe } from 'lucide-react';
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
}: StatusModalProps) {
  const ui = getUi(language);

  if (mode === 'paused') {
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

          <div className="flex flex-col gap-1.5 rounded-xl bg-[#1a292e] border border-[#e6c57a]/22 px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-3">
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
            <div className="flex flex-col gap-0.5 text-[10px] leading-snug text-[#9b9484] border-t border-[#e6c57a]/15 pt-1.5">
              <p>
                {ui.menuMusicCreditLabel}:{' '}
                <a
                  href={MENU_MUSIC_ATTRIBUTION.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#e6c57a]/45 text-[#d4ccb8] hover:text-[#fbf4e1]"
                >
                  {MENU_MUSIC_ATTRIBUTION.title}
                </a>{' '}
                by {MENU_MUSIC_ATTRIBUTION.author} (
                <a
                  href={MENU_MUSIC_ATTRIBUTION.licenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#e6c57a]/45 text-[#d4ccb8] hover:text-[#fbf4e1]"
                >
                  {MENU_MUSIC_ATTRIBUTION.license}
                </a>
                )
              </p>
              <p>
                {ui.partyMusicCreditLabel}:{' '}
                <a
                  href={PARTY_MUSIC_ATTRIBUTION.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#e6c57a]/45 text-[#d4ccb8] hover:text-[#fbf4e1]"
                >
                  {PARTY_MUSIC_ATTRIBUTION.title}
                </a>{' '}
                by {PARTY_MUSIC_ATTRIBUTION.author} (
                <a
                  href={PARTY_MUSIC_ATTRIBUTION.licenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#e6c57a]/45 text-[#d4ccb8] hover:text-[#fbf4e1]"
                >
                  {PARTY_MUSIC_ATTRIBUTION.license}
                </a>
                )
              </p>
              <p>
                {ui.waterAmbienceCreditLabel}:{' '}
                <a
                  href={WATER_AMBIENCE_ATTRIBUTION.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#e6c57a]/45 text-[#d4ccb8] hover:text-[#fbf4e1]"
                >
                  {WATER_AMBIENCE_ATTRIBUTION.title}
                </a>{' '}
                by {WATER_AMBIENCE_ATTRIBUTION.author} (
                <a
                  href={WATER_AMBIENCE_ATTRIBUTION.licenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#e6c57a]/45 text-[#d4ccb8] hover:text-[#fbf4e1]"
                >
                  {WATER_AMBIENCE_ATTRIBUTION.license}
                </a>
                )
              </p>
              <p>
                {ui.winterWindCreditLabel}:{' '}
                <a
                  href={WINTER_WIND_ATTRIBUTION.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#e6c57a]/45 text-[#d4ccb8] hover:text-[#fbf4e1]"
                >
                  {WINTER_WIND_ATTRIBUTION.title}
                </a>{' '}
                by {WINTER_WIND_ATTRIBUTION.author} (
                <a
                  href={WINTER_WIND_ATTRIBUTION.licenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#e6c57a]/45 text-[#d4ccb8] hover:text-[#fbf4e1]"
                >
                  {WINTER_WIND_ATTRIBUTION.license}
                </a>
                )
              </p>
              <p>
                {ui.banditMusicCreditLabel}:{' '}
                <a
                  href={BANDIT_CHASE_ATTRIBUTION.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#e6c57a]/45 text-[#d4ccb8] hover:text-[#fbf4e1]"
                >
                  {BANDIT_CHASE_ATTRIBUTION.title}
                </a>{' '}
                by {BANDIT_CHASE_ATTRIBUTION.author} (
                <a
                  href={BANDIT_CHASE_ATTRIBUTION.licenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#e6c57a]/45 text-[#d4ccb8] hover:text-[#fbf4e1]"
                >
                  {BANDIT_CHASE_ATTRIBUTION.license}
                </a>
                )
              </p>
              <p>
                {ui.waterSplashCreditLabel}:{' '}
                <a
                  href={WATER_SPLASH_ATTRIBUTION.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#e6c57a]/45 text-[#d4ccb8] hover:text-[#fbf4e1]"
                >
                  {WATER_SPLASH_ATTRIBUTION.title}
                </a>{' '}
                by {WATER_SPLASH_ATTRIBUTION.author} (
                <a
                  href={WATER_SPLASH_ATTRIBUTION.licenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#e6c57a]/45 text-[#d4ccb8] hover:text-[#fbf4e1]"
                >
                  {WATER_SPLASH_ATTRIBUTION.license}
                </a>
                )
              </p>
            </div>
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
            <button
              type="button"
              onClick={onReturnTitle}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-transparent hover:bg-[#1d2c31] text-[#c7bfa9] font-medium text-sm cursor-pointer transition-colors active:scale-[0.98]"
            >
              {ui.returnToTitle}
            </button>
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
