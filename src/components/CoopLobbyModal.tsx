import { useEffect, useState } from 'react';
import { Check, Copy, Loader2, Play, RefreshCw, Users, Wifi, X } from 'lucide-react';
import {
  isValidRoomCode,
  normalizeRoomCode,
  type CoopHudState,
} from '../game/coopProtocol';
import { getUi, type Language } from '../game/i18n';

interface CoopLobbyModalProps {
  coop: CoopHudState;
  language: Language;
  onHostRoom: () => void;
  onStartHostedGame: () => void;
  onJoinRoom: (code: string) => void;
  onClose: () => void;
}

export function CoopLobbyModal({
  coop,
  language,
  onHostRoom,
  onStartHostedGame,
  onJoinRoom,
  onClose,
}: CoopLobbyModalProps) {
  const ui = getUi(language);
  const [tab, setTab] = useState<'host' | 'join'>(coop.role === 'guest' ? 'join' : 'host');
  const [joinInput, setJoinInput] = useState('');
  const [copied, setCopied] = useState(false);

  // Auto-open Host room when entering Host tab while idle
  useEffect(() => {
    if (tab === 'host' && coop.role === 'solo' && coop.status === 'idle') {
      onHostRoom();
    }
  }, [tab, coop.role, coop.status, onHostRoom]);

  const handleCopyCode = async () => {
    if (!coop.roomCode) return;
    try {
      await navigator.clipboard.writeText(coop.roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = coop.roomCode;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } catch {
        // ignore
      }
    }
  };

  const normalizedJoin = normalizeRoomCode(joinInput);
  const canSubmitJoin = isValidRoomCode(normalizedJoin) && coop.status !== 'connecting';
  const hostCodeReady = coop.role === 'host' && Boolean(coop.roomCode);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#091014]/76 backdrop-blur-sm safe-area-modal"
      data-testid="coop-lobby-modal"
    >
      <div className="w-full max-w-[440px] rounded-2xl bg-[#121d22]/96 border border-[#e3c37d]/45 shadow-[0_24px_60px_rgba(4,8,12,0.78)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#e3c37d]/20">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#1d323b] border border-[#38bdf8]/45 flex items-center justify-center text-[#7dd3fc]">
              <Users className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-[#fbf4e1] leading-tight">
                {ui.coopTitle}
              </h2>
              <p className="text-xs text-[#b7c4c9]">{ui.coopSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label={ui.coopTitle}
            data-testid="coop-close-btn"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[#19282e] hover:bg-[#233740] border border-[#e3c37d]/25 text-[#d7ccb2] flex items-center justify-center cursor-pointer active:scale-95"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Switch Tabs */}
        <div className="px-5 pt-4">
          <div
            className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0d1519] border border-[#e3c37d]/20"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'host'}
              data-testid="coop-tab-host"
              onClick={() => {
                setTab('host');
                if (coop.role !== 'host') {
                  onHostRoom();
                }
              }}
              className={`min-h-[42px] rounded-lg text-sm font-semibold cursor-pointer ${
                tab === 'host'
                  ? 'bg-[#e4ba64] text-[#141f23] shadow-sm'
                  : 'bg-transparent text-[#c9c0aa] hover:text-[#fbf4e1]'
              }`}
            >
              {ui.hostRoom}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'join'}
              data-testid="coop-tab-join"
              onClick={() => setTab('join')}
              className={`min-h-[42px] rounded-lg text-sm font-semibold cursor-pointer ${
                tab === 'join'
                  ? 'bg-[#38bdf8] text-[#0c1b24] shadow-sm'
                  : 'bg-transparent text-[#c9c0aa] hover:text-[#fbf4e1]'
              }`}
            >
              {ui.joinRoom}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5">
          {tab === 'host' ? (
            <div className="flex flex-col gap-4" data-testid="coop-host-panel">
              <div className="rounded-xl bg-[#0e171b] border border-[#e3c37d]/30 p-4 flex flex-col items-center gap-2.5">
                <span className="text-[11px] uppercase tracking-[0.18em] font-semibold text-[#cbbd9f]">
                  {ui.roomCode}
                </span>

                {hostCodeReady ? (
                  <div className="flex items-center gap-3">
                    <span
                      className="font-mono-num text-3xl sm:text-4xl font-bold tracking-[0.28em] text-[#fde68a] pl-2"
                      data-testid="coop-room-code"
                    >
                      {coop.roomCode}
                    </span>
                    <button
                      type="button"
                      data-testid="coop-copy-code-btn"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-[#1c2e35] hover:bg-[#253c45] border border-[#e3c37d]/40 text-xs font-semibold text-[#fbf4e1] cursor-pointer active:scale-95 transition-colors"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#6ee7b7]" aria-hidden="true" />
                          <span className="text-[#6ee7b7]">{ui.copied}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{ui.copy}</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : coop.status === 'error' ? (
                  <div className="flex flex-col items-center gap-2 py-1 text-center">
                    <span className="text-xs text-[#fca5a5]">{coop.error}</span>
                    <button
                      type="button"
                      onClick={onHostRoom}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#22353d] hover:bg-[#2c444e] text-xs font-semibold text-[#fbf4e1] cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      {ui.retryRoomCode}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 py-2 text-sm text-[#d7ccb2]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#e4ba64]" aria-hidden="true" />
                    <span>{ui.generatingCode}</span>
                  </div>
                )}

                <div className="flex items-center gap-2 text-xs mt-0.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      coop.peerConnected
                        ? 'bg-[#34d399]'
                        : hostCodeReady
                          ? 'bg-[#fbbf24] animate-pulse'
                          : 'bg-[#94a3b8]'
                    }`}
                  />
                  <span
                    className={
                      coop.peerConnected ? 'text-[#6ee7b7] font-semibold' : 'text-[#c7bfa9]'
                    }
                    data-testid="coop-host-status"
                  >
                    {coop.peerConnected
                      ? ui.p2Ready
                      : hostCodeReady
                        ? ui.waitingForP2
                        : ui.connectingDirectory}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-[#19262b] border border-[#fbbf24]/35 px-3 py-2">
                  <span className="font-bold text-[#fbbf24]">{ui.p1Host}</span>
                  <p className="text-[#c9c0aa] mt-0.5 leading-snug">{ui.p1Desc}</p>
                </div>
                <div className="rounded-lg bg-[#162730] border border-[#38bdf8]/35 px-3 py-2">
                  <span className="font-bold text-[#38bdf8]">{ui.p2Guest}</span>
                  <p className="text-[#c9c0aa] mt-0.5 leading-snug">{ui.p2Desc}</p>
                </div>
              </div>

              <button
                type="button"
                data-testid="coop-enter-valley-btn"
                disabled={!hostCodeReady}
                onClick={onStartHostedGame}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#e4ba64] hover:bg-[#f0ca78] disabled:opacity-45 disabled:cursor-not-allowed text-[#152024] font-semibold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform shadow-[0_10px_24px_rgba(8,12,16,0.45)]"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>{coop.peerConnected ? ui.startCoopAdventure : ui.enterWhileWaiting}</span>
              </button>
            </div>
          ) : (
            <form
              className="flex flex-col gap-4"
              data-testid="coop-join-panel"
              onSubmit={(e) => {
                e.preventDefault();
                if (canSubmitJoin) {
                  onJoinRoom(normalizedJoin);
                }
              }}
            >
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="coop-join-code-input"
                  className="text-xs font-semibold uppercase tracking-widest text-[#cbbd9f]"
                >
                  {ui.enterHostCode}
                </label>
                <input
                  id="coop-join-code-input"
                  data-testid="coop-join-input"
                  type="text"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={4}
                  placeholder="ABCD"
                  value={joinInput}
                  onChange={(e) => setJoinInput(normalizeRoomCode(e.target.value))}
                  className="w-full min-h-[56px] rounded-xl bg-[#0d161a] border-2 border-[#38bdf8]/40 focus:border-[#38bdf8] focus:outline-none text-center font-mono-num text-3xl font-bold tracking-[0.35em] text-[#e0f2fe] placeholder:text-[#475f6b] uppercase"
                />
              </div>

              {coop.role === 'guest' && coop.status === 'connecting' && (
                <div className="flex items-center justify-center gap-2 text-xs text-[#7dd3fc]">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>{ui.connectingToRoom(coop.roomCode ?? '')}</span>
                </div>
              )}

              {coop.role === 'guest' && coop.status === 'error' && coop.error && (
                <div
                  className="rounded-xl bg-[#2a1417] border border-[#f87171]/45 px-3.5 py-2.5 text-xs text-[#fecaca]"
                  data-testid="coop-join-error"
                >
                  {coop.error}
                </div>
              )}

              <button
                type="submit"
                data-testid="coop-join-submit-btn"
                disabled={!canSubmitJoin}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#38bdf8] hover:bg-[#60cdf9] disabled:opacity-45 disabled:cursor-not-allowed text-[#0b1b24] font-semibold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform shadow-[0_10px_24px_rgba(8,12,16,0.45)]"
              >
                <Wifi className="w-4 h-4" aria-hidden="true" />
                <span>{coop.status === 'connecting' && coop.role === 'guest' ? ui.joining : ui.joinRoom}</span>
              </button>

              <p className="text-[11px] text-center text-[#a9b8be] leading-relaxed">
                {ui.coopJoinFooter}
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
