import { Check, Flame, Gem, ScrollText, Shirt, Sparkles, Sun, X } from 'lucide-react';
import {
  DAILY_BOUNTY_ALL_THREE_BONUS_PEARLS,
  type DailyBountyBoardState,
} from '../game/dailyBounties';
import { getLocalizedBountyCopy, getUi, type Language } from '../game/i18n';

interface DailyBountiesModalProps {
  board: DailyBountyBoardState;
  sunTokens: number;
  starPearls: number;
  language: Language;
  onClaim: (bountyId: string) => void;
  onVisitBoutique: () => void;
  onClose: () => void;
}

export function DailyBountiesModal({
  board,
  sunTokens,
  starPearls,
  language,
  onClaim,
  onVisitBoutique,
  onClose,
}: DailyBountiesModalProps) {
  const ui = getUi(language);
  const claimedCount = board.bounties.filter((b) => b.claimed).length;
  const totalCount = board.bounties.length || 3;
  const bonusPct = Math.round((claimedCount / totalCount) * 100);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#081014]/78 backdrop-blur-sm safe-area-modal"
      data-testid="daily-bounties-modal"
      role="dialog"
      aria-modal="true"
      aria-label={ui.bountiesTitle}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-[580px] max-h-[88dvh] flex flex-col rounded-2xl bg-[#131e24]/96 border border-[#e3c37d]/45 shadow-[0_24px_64px_rgba(4,8,12,0.86)] overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 bg-gradient-to-r from-[#1d2b31]/95 via-[#18222d]/95 to-[#281e38]/95 border-b border-[#e3c37d]/30">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#243240] border border-[#e3c37d]/45 flex items-center justify-center shrink-0">
              <ScrollText className="w-5 h-5 text-[#fde047]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#e6c57a]">
                  {ui.bountiesEyebrow}
                </span>
                <span
                  data-testid="bounties-streak-badge"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    board.streakCount > 0
                      ? 'bg-[#3b2614]/90 border-[#fb923c]/60 text-[#fed7aa]'
                      : 'bg-[#1a2730]/80 border-[#e3c37d]/20 text-[#b4c2cb]'
                  }`}
                >
                  <Flame className="w-3 h-3 text-[#fb923c]" aria-hidden="true" />
                  {ui.bountiesStreak(board.streakCount)}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-[#fbf4e1] leading-tight">
                {ui.bountiesTitle}
              </h2>
            </div>
          </div>

          <button
            type="button"
            data-testid="daily-bounties-close-btn"
            onClick={onClose}
            aria-label={ui.wardrobeCloseBtn}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#202d34] hover:bg-[#2b3c46] border border-[#e3c37d]/30 text-[#fbf4e1] cursor-pointer active:scale-95 transition-transform shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-xs sm:text-sm text-[#c7d4dc] leading-snug max-w-[360px]">
              {ui.bountiesSubtitle}
            </p>
            <div className="inline-flex items-center gap-3 px-3 py-1.5 rounded-xl bg-[#0f181d] border border-[#e3c37d]/25 text-xs font-mono-num">
              <span className="inline-flex items-center gap-1 text-[#fde047]" title={ui.sunTokensLabel}>
                <Sun className="w-3.5 h-3.5 text-[#fbbf24]" aria-hidden="true" />
                {sunTokens}
              </span>
              <span className="inline-flex items-center gap-1 text-[#67e8f9]" title={ui.starPearlsLabel}>
                <Gem className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
                {starPearls}
              </span>
            </div>
          </div>

          {/* 3 Daily Bounty Cards */}
          <div className="flex flex-col gap-2.5">
            {board.bounties.map((bounty, idx) => {
              const copy = getLocalizedBountyCopy(bounty.kind, bounty.target, language);
              const pct = Math.min(100, Math.round((bounty.progress / bounty.target) * 100));
              const ready = !bounty.claimed && bounty.progress >= bounty.target;

              return (
                <div
                  key={bounty.id}
                  data-testid={`bounty-card-${idx}`}
                  data-bounty-kind={bounty.kind}
                  className={`rounded-xl border p-3.5 sm:p-4 flex flex-col gap-2.5 transition-colors ${
                    bounty.claimed
                      ? 'bg-[#111c20]/75 border-[#34d399]/30 opacity-80'
                      : ready
                        ? 'bg-[#1c2b24]/95 border-[#facc15]/75 shadow-[0_0_18px_rgba(250,204,21,0.16)]'
                        : 'bg-[#15222a]/92 border-[#e3c37d]/24'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-bold text-[#fbf4e1] leading-tight">
                        {copy.title}
                      </h3>
                      <p className="text-xs text-[#b3c5d0] mt-0.5 leading-snug">{copy.hint}</p>
                    </div>

                    {bounty.claimed ? (
                      <span
                        data-testid={`bounty-claimed-${idx}`}
                        className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#163529] border border-[#34d399]/45 text-[#6ee7b7] text-xs font-bold"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        {ui.bountiesClaimed}
                      </span>
                    ) : ready ? (
                      <button
                        type="button"
                        data-testid={`bounty-claim-btn-${idx}`}
                        onClick={() => onClaim(bounty.id)}
                        className="shrink-0 min-h-[38px] px-4 py-1.5 rounded-xl bg-[#e4ba64] hover:bg-[#f2ca78] text-[#141f23] text-xs font-bold shadow cursor-pointer active:scale-95 transition-transform"
                      >
                        {ui.bountiesClaim}
                      </button>
                    ) : (
                      <span className="shrink-0 px-2.5 py-1 rounded-lg bg-[#0f191f] border border-[#e3c37d]/18 text-[#9fb2bd] text-[11px] font-semibold font-mono-num">
                        {bounty.progress}/{bounty.target}
                      </span>
                    )}
                  </div>

                  {/* Progress Bar & Rewards */}
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-2 rounded-full bg-[#0c1419] border border-[#e3c37d]/15 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          bounty.claimed
                            ? 'bg-[#34d399]'
                            : ready
                              ? 'bg-gradient-to-r from-[#facc15] to-[#fde047]'
                              : 'bg-gradient-to-r from-[#38bdf8] to-[#818cf8]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-mono-num font-semibold shrink-0">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#122634] border border-[#38bdf8]/35 text-[#67e8f9]">
                        <Gem className="w-3 h-3" aria-hidden="true" />+{bounty.rewardPearls}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#2b2312] border border-[#fbbf24]/35 text-[#fde047]">
                        <Sun className="w-3 h-3" aria-hidden="true" />+{bounty.rewardTokens}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* All-3 Bonus Track */}
          <div
            data-testid="bounties-all-bonus"
            className={`rounded-xl border p-3.5 flex flex-col gap-2 ${
              board.allThreeBonusClaimed
                ? 'bg-[#17322a]/90 border-[#34d399]/55'
                : 'bg-[#1b1c30]/90 border-[#c084fc]/35'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-[#f3e8ff]">
                <Sparkles className="w-4 h-4 text-[#e879f9] shrink-0" aria-hidden="true" />
                {board.allThreeBonusClaimed
                  ? ui.bountiesAllBonusDone
                  : ui.bountiesAllBonusLabel(
                      claimedCount,
                      totalCount,
                      DAILY_BOUNTY_ALL_THREE_BONUS_PEARLS,
                    )}
              </span>
              {!board.allThreeBonusClaimed && (
                <span className="inline-flex items-center gap-1 font-mono-num text-[#67e8f9] shrink-0">
                  <Gem className="w-3.5 h-3.5" aria-hidden="true" />+
                  {DAILY_BOUNTY_ALL_THREE_BONUS_PEARLS}
                </span>
              )}
            </div>
            <div className="h-2 rounded-full bg-[#0e101c] overflow-hidden border border-[#c084fc]/20">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  board.allThreeBonusClaimed
                    ? 'bg-[#34d399]'
                    : 'bg-gradient-to-r from-[#a855f7] via-[#e879f9] to-[#38bdf8]'
                }`}
                style={{ width: `${bonusPct}%` }}
              />
            </div>
          </div>

          {/* Footer CTA -> Dress Up QQs in Boutique */}
          <div className="flex items-center justify-end gap-2 pt-0.5">
            <button
              type="button"
              data-testid="bounties-visit-boutique-btn"
              onClick={onVisitBoutique}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#273847] hover:bg-[#32485b] border border-[#e3c37d]/40 text-[#fbf4e1] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer active:scale-[0.98] transition-all"
            >
              <Shirt className="w-4 h-4 text-[#fde047]" aria-hidden="true" />
              {ui.bountiesVisitBoutique}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
