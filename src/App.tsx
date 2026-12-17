import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal, TitleOverlay, VoiceClipsModal } from './components/Modals';
import { audioEngine } from './game/audio';
import { BounceGameEngine } from './game/engine';
import { renderGame } from './game/renderer';
import type { AudioSlot, HudSnapshot, InputState, LevelId } from './game/types';

const HIGH_SCORE_KEY = 'brb_high_score_v1';
const UNLOCKED_LEVEL_KEY = 'brb_unlocked_level_v1';

function readStoredNumber(key: string, fallback: number): number {
  try {
    const val = window.localStorage.getItem(key);
    const parsed = val ? parseInt(val, 10) : NaN;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BounceGameEngine | null>(null);

  const [selectedLevel, setSelectedLevel] = useState<LevelId>(1);
  const [muted, setMuted] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [customClips, setCustomClips] = useState<Partial<Record<AudioSlot, string>>>({});
  const [activeInputs, setActiveInputs] = useState({
    left: false,
    right: false,
    jump: false,
    dash: false,
  });

  // Mutable input state read by 60fps loop without triggering React re-renders
  const keysHeldRef = useRef<Set<string>>(new Set());
  const touchHeldRef = useRef({ left: false, right: false, jump: false, dash: false });
  const prevJumpHeldRef = useRef(false);
  const jumpJustPressedRef = useRef(false);
  const jumpJustReleasedRef = useRef(false);
  const dashJustPressedRef = useRef(false);

  if (!engineRef.current) {
    const savedHigh = typeof window !== 'undefined' ? readStoredNumber(HIGH_SCORE_KEY, 0) : 0;
    const savedLvl = typeof window !== 'undefined'
      ? (Math.min(5, Math.max(1, readStoredNumber(UNLOCKED_LEVEL_KEY, 1))) as LevelId)
      : 1;

    engineRef.current = new BounceGameEngine(
      {
        onSound: (evt, combo) => audioEngine.play(evt, combo),
        onSpeakSlot: (slot, text) => audioEngine.playSlotOrSpeak(slot, text),
        onHighScore: (score) => {
          try {
            window.localStorage.setItem(HIGH_SCORE_KEY, String(score));
          } catch {
            // Ignore storage errors
          }
        },
        onUnlockLevel: (lvl) => {
          try {
            const prev = readStoredNumber(UNLOCKED_LEVEL_KEY, 1);
            if (lvl > prev) {
              window.localStorage.setItem(UNLOCKED_LEVEL_KEY, String(lvl));
            }
          } catch {
            // Ignore storage errors
          }
        },
      },
      savedHigh,
      savedLvl
    );
  }

  const [hud, setHud] = useState<HudSnapshot>(() => engineRef.current!.getHudSnapshot());

  const syncBodyState = useCallback((state: HudSnapshot['screen']) => {
    document.body.dataset.state = state;
  }, []);

  const clearInputs = useCallback(() => {
    keysHeldRef.current.clear();
    touchHeldRef.current = { left: false, right: false, jump: false, dash: false };
    prevJumpHeldRef.current = false;
    jumpJustPressedRef.current = false;
    jumpJustReleasedRef.current = false;
    dashJustPressedRef.current = false;
    setActiveInputs({ left: false, right: false, jump: false, dash: false });
  }, []);

  const startGame = useCallback(
    (levelToStart: LevelId) => {
      audioEngine.unlock();
      clearInputs();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const eng = engineRef.current!;
      eng.startRun(levelToStart);
      syncBodyState('playing');
      setHud(eng.getHudSnapshot());
    },
    [clearInputs, syncBodyState]
  );

  const handlePause = useCallback(() => {
    const eng = engineRef.current!;
    if (eng.screen === 'playing') {
      eng.pause();
      clearInputs();
      syncBodyState('paused');
      setHud(eng.getHudSnapshot());
    } else if (eng.screen === 'paused') {
      eng.resume();
      syncBodyState('playing');
      setHud(eng.getHudSnapshot());
    }
  }, [clearInputs, syncBodyState]);

  const handleQuitToTitle = useCallback(() => {
    const eng = engineRef.current!;
    clearInputs();
    eng.setupTitleDemo();
    syncBodyState('title');
    setHud(eng.getHudSnapshot());
  }, [clearInputs, syncBodyState]);

  const handleToggleMute = useCallback(() => {
    audioEngine.unlock();
    const nextMuted = audioEngine.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleControlPress = useCallback((control: 'left' | 'right' | 'jump' | 'dash', active: boolean) => {
    audioEngine.unlock();
    touchHeldRef.current[control] = active;
    if (control === 'jump') {
      if (active) jumpJustPressedRef.current = true;
      else jumpJustReleasedRef.current = true;
    }
    if (control === 'dash' && active) {
      dashJustPressedRef.current = true;
    }
    setActiveInputs((prev) => (prev[control] === active ? prev : { ...prev, [control]: active }));
  }, []);

  const handleSetClip = useCallback((slot: AudioSlot, file: File | null) => {
    if (file) {
      const url = URL.createObjectURL(file);
      audioEngine.setCustomClip(slot, url);
    } else {
      audioEngine.setCustomClip(slot, null);
    }
    setCustomClips(audioEngine.getCustomClips());
  }, []);

  // Mount Canvas & 60fps Game Loop once
  useEffect(() => {
    const canvas = canvasRef.current;
    const eng = engineRef.current!;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = window.innerWidth;
      const ch = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(cw * dpr));
      canvas.height = Math.max(1, Math.floor(ch * dpr));
      canvas.style.width = `${cw}px`;
      canvas.style.height = `${ch}px`;

      const scale = Math.min(cw / 430, ch / 660);
      const viewW = cw / scale;
      const viewH = ch / scale;
      eng.setViewport(viewW, viewH);
    };

    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(document.documentElement);

    // Support ?autostart=1
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      eng.startRun(1);
      syncBodyState('playing');
      setHud(eng.getHudSnapshot());
    } else {
      syncBodyState(eng.screen);
    }

    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;
    let lastScreen = eng.screen;
    let lastScore = eng.score;
    let lastHp = eng.player.hp;
    let lastLevel = eng.level;
    let lastOopsId = eng.oopsCount;

    const loop = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;

      const keys = keysHeldRef.current;
      const touch = touchHeldRef.current;
      const left = keys.has('ArrowLeft') || keys.has('KeyA') || touch.left;
      const right = keys.has('ArrowRight') || keys.has('KeyD') || touch.right;
      const jumpHeld = keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW') || touch.jump;

      const jumpJustPressed = jumpJustPressedRef.current || (jumpHeld && !prevJumpHeldRef.current);
      const jumpJustReleased = jumpJustReleasedRef.current || (!jumpHeld && prevJumpHeldRef.current);
      prevJumpHeldRef.current = jumpHeld;

      const input: InputState = {
        left,
        right,
        jumpHeld,
        jumpJustPressed,
        jumpJustReleased,
        dashJustPressed: dashJustPressedRef.current,
      };
      jumpJustPressedRef.current = false;
      jumpJustReleasedRef.current = false;
      dashJustPressedRef.current = false;

      eng.update(rawDt, input);
      renderGame(ctx, eng, canvas.width, canvas.height);

      // Update React HUD on discrete events or throttled 12Hz
      hudTimer += rawDt;
      const stateChanged =
        eng.screen !== lastScreen ||
        eng.score !== lastScore ||
        eng.player.hp !== lastHp ||
        eng.level !== lastLevel ||
        eng.oopsCount !== lastOopsId;

      if (stateChanged || hudTimer >= 0.085) {
        hudTimer = 0;
        if (eng.screen !== lastScreen) {
          syncBodyState(eng.screen);
        }
        lastScreen = eng.screen;
        lastScore = eng.score;
        lastHp = eng.player.hp;
        lastLevel = eng.level;
        lastOopsId = eng.oopsCount;
        setHud(eng.getHudSnapshot());
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [syncBodyState]);

  // Unified Keyboard & Focus-Loss Hygiene
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const eng = engineRef.current!;

      if (e.code === 'KeyM') {
        handleToggleMute();
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (eng.screen === 'playing' || eng.screen === 'paused') {
          e.preventDefault();
          handlePause();
        }
        return;
      }

      if (e.code === 'KeyR' && (eng.screen === 'playing' || eng.screen === 'paused' || eng.screen === 'gameover')) {
        e.preventDefault();
        startGame(selectedLevel);
        return;
      }

      if (eng.screen === 'title' && (e.code === 'Enter' || e.code === 'Space') && !voiceModalOpen) {
        e.preventDefault();
        startGame(selectedLevel);
        return;
      }

      if (eng.screen === 'gameover' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        startGame(selectedLevel);
        return;
      }

      if (eng.screen === 'playing') {
        audioEngine.unlock();
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          e.preventDefault();
        }
        keysHeldRef.current.add(e.code);
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyK' || e.code === 'KeyX') {
          dashJustPressedRef.current = true;
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
    };

    const onBlurOrHide = () => {
      clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlurOrHide);
    document.addEventListener('visibilitychange', onBlurOrHide);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlurOrHide);
      document.removeEventListener('visibilitychange', onBlurOrHide);
    };
  }, [clearInputs, handlePause, handleToggleMute, selectedLevel, startGame, voiceModalOpen]);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0d0a14]">
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className="block w-full h-full"
      />

      {hud.screen === 'title' && (
        <TitleOverlay
          highScore={hud.highScore}
          highestUnlockedLevel={hud.highestUnlockedLevel}
          selectedLevel={selectedLevel}
          onSelectLevel={setSelectedLevel}
          onStart={() => startGame(selectedLevel)}
          onOpenVoiceModal={() => setVoiceModalOpen(true)}
          muted={muted}
          onToggleMute={handleToggleMute}
        />
      )}

      {(hud.screen === 'playing' || hud.screen === 'paused') && (
        <GameHud
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onControlPress={handleControlPress}
          activeInputs={activeInputs}
        />
      )}

      {hud.screen === 'paused' && (
        <PauseModal
          levelName={`Level ${hud.level} · ${hud.levelName}`}
          onResume={handlePause}
          onRestart={() => startGame(selectedLevel)}
          onOpenVoiceModal={() => setVoiceModalOpen(true)}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {hud.screen === 'gameover' && (
        <GameOverModal
          hud={hud}
          onRetry={() => startGame(selectedLevel)}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {voiceModalOpen && (
        <VoiceClipsModal
          clips={customClips}
          onSetClip={handleSetClip}
          onClose={() => setVoiceModalOpen(false)}
        />
      )}
    </main>
  );
}
