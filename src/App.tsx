import { useCallback, useEffect, useRef, useState } from 'react';
import { QQWorldEngine } from './engine/QQWorldEngine';
import { generateReadableSeed } from './game/rng';
import {
  getUi,
  loadSavedLanguage,
  saveLanguage,
  type Language,
} from './game/i18n';
import {
  loadOnboardingDismissed,
  loadSavedRunSummary,
  saveOnboardingDismissed,
  type SavedRunSummary,
} from './game/saveRun';
import type { GameMode, HudSnapshot, NarrativeChoice, QQCreature, TimeOfDay } from './game/types';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHud } from './components/GameHud';
import { SatchelModal } from './components/SatchelModal';
import { NarrativeModal } from './components/NarrativeModal';
import { StatusModal } from './components/StatusModal';
import { CoopLobbyModal } from './components/CoopLobbyModal';

function detectInitialTouchMode(): boolean {
  if (typeof window === 'undefined') return false;
  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const hasTouch = (navigator.maxTouchPoints ?? 0) > 0;
  return coarsePointer || hasTouch || window.innerWidth <= 1024;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<QQWorldEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [allQQs, setAllQQs] = useState<QQCreature[]>([]);
  const [satchelOpen, setSatchelOpen] = useState(false);
  const [coopModalOpen, setCoopModalOpen] = useState(false);
  const [touchMode, setTouchMode] = useState<boolean>(detectInitialTouchMode);
  const [language, setLanguage] = useState<Language>(loadSavedLanguage);
  const [savedRun, setSavedRun] = useState<SavedRunSummary | null>(loadSavedRunSummary);
  const [onboardingDismissed, setOnboardingDismissed] = useState<boolean>(loadOnboardingDismissed);
  const languageRef = useRef<Language>(language);
  languageRef.current = language;
  const manualTouchOverrideRef = useRef(false);
  const ui = getUi(language);

  // Auto-adapt touch controls on viewport resize or first touch gesture unless user explicitly toggled
  useEffect(() => {
    const onResize = () => {
      if (manualTouchOverrideRef.current) return;
      setTouchMode(detectInitialTouchMode());
    };
    const onFirstTouch = () => {
      if (manualTouchOverrideRef.current) return;
      setTouchMode(true);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('touchstart', onFirstTouch);
    };
  }, []);

  // Mount WebGLRenderer & QQWorldEngine strictly once so React HUD updates never tear down the 3D scene
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const initialSeed = params.get('seed') || 'AURORA-420';

    const engine = new QQWorldEngine(
      mount,
      initialSeed,
      (snap) => {
        setHud(snap);
      },
      autostart,
      (qqs) => {
        setAllQQs(qqs);
      },
    );
    engineRef.current = engine;
    engine.setLanguage(languageRef.current);
    if (import.meta.env.DEV) {
      (window as unknown as { __qqEngine?: QQWorldEngine }).__qqEngine = engine;
    }
    setAllQQs(engine.getWorldLayout().qqs);

    const onKeySatchel = (e: KeyboardEvent) => {
      if (document.body.dataset.state !== 'playing') return;
      if (e.code === 'KeyI' || e.code === 'Tab') {
        setSatchelOpen((prev) => !prev);
      } else if (e.code === 'Escape') {
        setSatchelOpen(false);
      }
    };
    window.addEventListener('keydown', onKeySatchel);

    return () => {
      window.removeEventListener('keydown', onKeySatchel);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = () => {
    setSatchelOpen(false);
    setCoopModalOpen(false);
    engineRef.current?.cancelCoopSetup();
    engineRef.current?.startGame();
    if (new URLSearchParams(window.location.search).get('party') === '1') {
      engineRef.current?.triggerSanctuaryPartyDebug(true);
    }
    setSavedRun(loadSavedRunSummary());
  };

  const handleResumeSavedRun = () => {
    setSatchelOpen(false);
    setCoopModalOpen(false);
    const ok = engineRef.current?.resumeSavedRun();
    if (ok && engineRef.current) {
      setAllQQs(engineRef.current.getWorldLayout().qqs);
    }
    setSavedRun(loadSavedRunSummary());
  };

  const handleChangeGameMode = (mode: GameMode) => {
    engineRef.current?.setGameMode(mode);
  };

  const handleDismissOnboarding = useCallback(() => {
    setOnboardingDismissed(true);
    saveOnboardingDismissed(true);
  }, []);

  const handleOpenCoop = () => {
    setCoopModalOpen(true);
  };

  const handleCloseCoop = () => {
    setCoopModalOpen(false);
    engineRef.current?.cancelCoopSetup();
  };

  const handleHostRoom = useCallback(() => {
    engineRef.current?.hostCoopRoom();
  }, []);

  const handleStartHostedGame = () => {
    setCoopModalOpen(false);
    setSatchelOpen(false);
    engineRef.current?.startHostedCoopGame();
  };

  const handleJoinRoom = (code: string) => {
    engineRef.current?.joinCoopRoom(code);
  };

  const handleShuffleSeed = (autoEnter = false) => {
    const nextSeed = generateReadableSeed();
    engineRef.current?.regenerateSeed(nextSeed, autoEnter);
    if (engineRef.current) {
      setAllQQs(engineRef.current.getWorldLayout().qqs);
    }
    setSatchelOpen(false);
  };

  const handleTimeOfDay = (t: TimeOfDay) => {
    engineRef.current?.setTimeOfDay(t);
  };

  const handleChangeLanguage = (nextLang: Language) => {
    setLanguage(nextLang);
    saveLanguage(nextLang);
    engineRef.current?.setLanguage(nextLang);
  };

  const handleOpenSatchel = useCallback(() => {
    setSatchelOpen(true);
    engineRef.current?.setSatchelOpen(true);
  }, []);

  const handleCloseSatchel = useCallback(() => {
    setSatchelOpen(false);
    engineRef.current?.setSatchelOpen(false);
  }, []);

  const handleInteract = useCallback(() => {
    engineRef.current?.triggerInteract();
  }, []);

  const handleFulfillCottageQuest = useCallback(() => {
    engineRef.current?.fulfillActiveCottageQuest();
  }, []);

  const handleToggleParadeWhistle = useCallback(() => {
    engineRef.current?.toggleParadeWhistle();
  }, []);

  const handleStokeFire = useCallback(() => {
    engineRef.current?.stokeCampfire();
  }, []);

  const handleUpgradeSanctuary = useCallback(() => {
    engineRef.current?.upgradeSanctuary();
  }, []);

  const handleActivateSlot = useCallback((slot: 0 | 1 | 2) => {
    engineRef.current?.activateSlot(slot);
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pauseGame();
  }, []);

  const handleLaunchFireworks = useCallback(() => {
    engineRef.current?.launchPartyFireworks();
  }, []);

  const handleEncoreDance = useCallback(() => {
    engineRef.current?.triggerEncoreDance();
  }, []);

  const handleOpenVictorySummary = useCallback(() => {
    engineRef.current?.openVictorySummary();
  }, []);

  const handleEquip = (qqId: string, slot: 0 | 1 | 2) => {
    engineRef.current?.equipQQ(qqId, slot);
  };

  const handleNarrativeChoice = (choice: NarrativeChoice) => {
    engineRef.current?.selectNarrativeChoice(choice);
  };

  const handleTouchMove = useCallback((x: number, z: number) => {
    engineRef.current?.setTouchMove(x, z);
  }, []);

  const handleTouchSprint = useCallback((active: boolean) => {
    engineRef.current?.setTouchSprint(active);
  }, []);

  const handleTouchJumpStart = useCallback(() => {
    engineRef.current?.triggerJump();
  }, []);

  const handleTouchJumpEnd = useCallback(() => {
    engineRef.current?.releaseJump();
  }, []);

  const handleToggleTouchMode = useCallback(() => {
    manualTouchOverrideRef.current = true;
    setTouchMode((prev) => {
      const next = !prev;
      if (!next) {
        engineRef.current?.setTouchMove(0, 0);
        engineRef.current?.setTouchSprint(false);
      }
      return next;
    });
  }, []);

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-[#11181c] select-none">
      {/* Dedicated isolated WebGL canvas mount sibling to all React overlays */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full touch-none" />

      {/* Title Screen over live orbiting 3D Sanctuary */}
      {hud && hud.phase === 'title' && (
        <TitleOverlay
          seed={hud.seed}
          gameMode={hud.gameMode}
          timeOfDay={hud.timeOfDay}
          touchMode={touchMode}
          muted={hud.muted}
          language={language}
          savedRun={savedRun}
          onStart={handleStart}
          onResumeSavedRun={handleResumeSavedRun}
          onOpenCoop={handleOpenCoop}
          onShuffleSeed={() => handleShuffleSeed(false)}
          onChangeGameMode={handleChangeGameMode}
          onChangeTimeOfDay={handleTimeOfDay}
          onChangeLanguage={handleChangeLanguage}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Optional 2-Player Room-Code Co-op Lobby Modal */}
      {hud && hud.phase === 'title' && coopModalOpen && (
        <CoopLobbyModal
          coop={hud.coop}
          language={language}
          onHostRoom={handleHostRoom}
          onStartHostedGame={handleStartHostedGame}
          onJoinRoom={handleJoinRoom}
          onClose={handleCloseCoop}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud && hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          allQQs={allQQs}
          touchMode={touchMode}
          onboardingDismissed={onboardingDismissed}
          onDismissOnboarding={handleDismissOnboarding}
          language={language}
          onToggleTouchMode={handleToggleTouchMode}
          onTouchMove={handleTouchMove}
          onTouchSprint={handleTouchSprint}
          onTouchJumpStart={handleTouchJumpStart}
          onTouchJumpEnd={handleTouchJumpEnd}
          onInteract={handleInteract}
          onFulfillCottageQuest={handleFulfillCottageQuest}
          onToggleParadeWhistle={handleToggleParadeWhistle}
          onStokeFire={handleStokeFire}
          onUpgradeSanctuary={handleUpgradeSanctuary}
          onActivateSlot={handleActivateSlot}
          onOpenSatchel={handleOpenSatchel}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onLaunchFireworks={handleLaunchFireworks}
          onEncoreDance={handleEncoreDance}
          onOpenVictorySummary={handleOpenVictorySummary}
        />
      )}

      {/* Dynamic Inventory Satchel & Field Almanac */}
      {hud && hud.phase === 'playing' && satchelOpen && !hud.activeNarrative && (
        <SatchelModal
          hud={hud}
          allQQs={allQQs}
          language={language}
          onClose={handleCloseSatchel}
          onEquip={handleEquip}
          onSpawnWildQQ={() => engineRef.current?.spawnWildQQ()}
        />
      )}

      {/* Adaptive Narrative Event Modal */}
      {hud && hud.phase === 'playing' && hud.activeNarrative && (
        <NarrativeModal
          event={hud.activeNarrative}
          language={language}
          onChoose={handleNarrativeChoice}
        />
      )}

      {/* Pause / Victory / Game Over Modal */}
      {hud && (hud.phase === 'paused' || hud.phase === 'gameover') && (
        <StatusModal
          mode={hud.phase}
          seed={hud.seed}
          gameMode={hud.gameMode}
          timeOfDay={hud.timeOfDay}
          musicEnabled={hud.musicEnabled}
          weatherAccentsEnabled={hud.weatherAccentsEnabled}
          partyActive={hud.partyActive}
          endRun={hud.endRun}
          language={language}
          onResume={() => engineRef.current?.resumeGame()}
          onReturnToParty={() => engineRef.current?.resumePartyFromSummary()}
          onRestartSameSeed={handleStart}
          onNewWorldSeed={() => handleShuffleSeed(true)}
          onReturnTitle={() => {
            setSatchelOpen(false);
            engineRef.current?.returnToTitle();
            setSavedRun(loadSavedRunSummary());
          }}
          onChangeTimeOfDay={handleTimeOfDay}
          onChangeLanguage={handleChangeLanguage}
          onToggleMusic={() => engineRef.current?.toggleMusic()}
          onToggleWeatherAccents={() => engineRef.current?.toggleWeatherAccents()}
        />
      )}

      {/* Clean Guest Dialog when Host disconnects */}
      {hud && hud.coop.status === 'host_disconnected' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#091014]/80 backdrop-blur-sm safe-area-modal"
          data-testid="host-disconnected-dialog"
        >
          <div className="w-full max-w-[380px] rounded-2xl bg-[#131e24]/96 border border-[#e3c37d]/45 p-6 text-center shadow-[0_24px_60px_rgba(4,8,12,0.8)] flex flex-col items-center gap-4">
            <h2 className="text-lg font-semibold text-[#fbf4e1]">{ui.hostLeftTitle}</h2>
            <p className="text-sm text-[#c7bfa9] leading-relaxed">{ui.hostLeftBody}</p>
            <button
              type="button"
              data-testid="host-disconnected-return-btn"
              onClick={() => {
                setSatchelOpen(false);
                setCoopModalOpen(false);
                engineRef.current?.leaveCoopToTitle();
              }}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#e4ba64] hover:bg-[#f0ca78] text-[#152024] font-semibold text-sm cursor-pointer active:scale-[0.98] transition-transform"
            >
              {ui.returnToTitle}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
