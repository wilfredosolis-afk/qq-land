import { Globe, RefreshCw, Sun, Sunrise, Moon, Users } from 'lucide-react';
import {
  LANGUAGE_OPTIONS,
  getLocalizedAtmosphere,
  getUi,
  type Language,
} from '../game/i18n';
import type { TimeOfDay } from '../game/types';
import { QQLandTitleEmblem } from './QQEmblemSVG';

interface TitleOverlayProps {
  seed: string;
  timeOfDay: TimeOfDay;
  touchMode: boolean;
  language: Language;
  onStart: () => void;
  onOpenCoop: () => void;
  onShuffleSeed: () => void;
  onChangeTimeOfDay: (t: TimeOfDay) => void;
  onChangeLanguage: (lang: Language) => void;
}

const ATMOSPHERE_ICONS: { id: TimeOfDay; icon: typeof Sunrise }[] = [
  { id: 'golden_hour', icon: Sunrise },
  { id: 'sunlit_noon', icon: Sun },
  { id: 'starlit_dusk', icon: Moon },
];

export function TitleOverlay({
  seed,
  timeOfDay,
  touchMode,
  language,
  onStart,
  onOpenCoop,
  onShuffleSeed,
  onChangeTimeOfDay,
  onChangeLanguage,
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

      <div className="relative z-10 flex-1 min-h-0 flex items-center overflow-y-auto touch-scroll px-5 sm:px-14 py-3 sm:py-6 [@media(max-height:500px)]:py-2 safe-area-modal">
        <div className="pointer-events-auto w-full max-w-[400px] [@media(max-height:500px)]:max-w-[440px] my-auto flex flex-col items-start gap-3.5 sm:gap-5 [@media(max-height:500px)]:gap-2">
          <div className="w-[220px] sm:w-[290px] [@media(max-height:500px)]:w-[170px] [&>svg]:w-full [&>svg]:h-auto">
            <QQLandTitleEmblem />
          </div>

          <p className="text-sm sm:text-[15px] [@media(max-height:500px)]:text-xs [@media(max-height:500px)]:leading-snug leading-relaxed text-[#ece4d0] hud-text-shadow max-w-[38ch] [@media(max-height:500px)]:max-w-[46ch]">
            {ui.titleTagline}
          </p>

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
              {ui.enterGame}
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

          {/* Language Selector, Procedural World Seed & Atmosphere Switcher */}
          <div className="w-full pt-2.5 [@media(max-height:500px)]:pt-2 flex flex-col gap-2.5 sm:gap-3 [@media(max-height:500px)]:gap-1.5 border-t border-[#e8c77b]/25">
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
