import { localizeNarrativeEvent, type Language } from '../game/i18n';
import type { NarrativeChoice, NarrativeEvent } from '../game/types';

interface NarrativeModalProps {
  event: NarrativeEvent;
  language: Language;
  onChoose: (choice: NarrativeChoice) => void;
}

const RESONANCE_COLORS = {
  harmony: '#86efac',
  curiosity: '#7dd3fc',
  valor: '#fbbf24',
} as const;

export function NarrativeModal({ event, language, onChoose }: NarrativeModalProps) {
  const localized = localizeNarrativeEvent(event, language);
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center safe-area-modal bg-[#0a1013]/72"
      role="dialog"
      aria-modal="true"
      aria-label={localized.title}
    >
      <div className="w-full max-w-[540px] max-h-[90dvh] overflow-y-auto touch-scroll rounded-2xl bg-[#152227] border border-[#e6c57a]/55 shadow-[0_24px_60px_rgba(4,8,10,0.85)] p-5 sm:p-7 flex flex-col gap-4 sm:gap-5">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-[#e6c57a] tracking-wide">
            {localized.speaker}
          </span>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#fbf4e1] leading-snug">
            {localized.title}
          </h2>
        </div>

        <p className="text-sm sm:text-[15px] leading-relaxed text-[#e8e0cc]">{localized.body}</p>

        <div className="flex flex-col gap-2.5 pt-1">
          {localized.choices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              onClick={() => onChoose(choice)}
              className="w-full min-h-[52px] text-left px-4 py-3 rounded-xl bg-[#1d2e34] hover:bg-[#263d45] border border-[#e6c57a]/30 hover:border-[#e6c57a]/75 transition-colors cursor-pointer flex flex-col gap-0.5 active:scale-[0.98]"
            >
              <span className="text-sm font-semibold text-[#fbf4e1]">{choice.label}</span>
              <span
                className="text-xs font-medium"
                style={{ color: RESONANCE_COLORS[choice.resonance] }}
              >
                {choice.detail}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
