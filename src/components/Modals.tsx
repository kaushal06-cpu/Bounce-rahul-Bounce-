import React, { useState } from 'react';
import { LEVELS, LOADING_TIPS, buildShareText, pickRandom } from '../game/comedy';
import type { AudioSlot, HudSnapshot, LevelId } from '../game/types';

interface TitleModalProps {
  highScore: number;
  highestUnlockedLevel: LevelId;
  selectedLevel: LevelId;
  onSelectLevel: (level: LevelId) => void;
  onStart: () => void;
  onOpenVoiceModal: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export const TitleOverlay: React.FC<TitleModalProps> = ({
  highScore,
  highestUnlockedLevel,
  selectedLevel,
  onSelectLevel,
  onStart,
  onOpenVoiceModal,
  muted,
  onToggleMute,
}) => {
  const [tip] = useState(() => pickRandom(LOADING_TIPS));

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-7 pointer-events-none">
      {/* Top Utility Row */}
      <div className="pt-safe flex items-center justify-between gap-4">
        <div className="text-xs sm:text-sm font-semibold text-purple-200/90 font-mono-num hud-stroke">
          BEST {highScore}
        </div>
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onOpenVoiceModal}
            className="h-10 px-3.5 rounded-xl bg-[#19122b]/90 border border-purple-300/25 text-xs font-semibold text-purple-100 hover:bg-[#261c40] transition-colors whitespace-nowrap"
          >
            Voice Clips
          </button>
          <button
            type="button"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            onClick={onToggleMute}
            className="w-10 h-10 rounded-xl bg-[#19122b]/90 border border-purple-300/25 flex items-center justify-center text-purple-100 hover:bg-[#261c40] transition-colors"
          >
            {muted ? (
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M22 9l-6 6M16 9l6 6" strokeLinecap="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.5 8.5a5 5 0 010 7M19 5a9 9 0 010 14" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Center Negative-Space Title Lockup & Primary CTA */}
      <div className="my-auto mx-auto w-full max-w-lg flex flex-col items-center text-center pointer-events-auto">
        {/* Custom Inline SVG Title Lockup */}
        <svg
          viewBox="0 0 420 112"
          className="w-full max-w-[360px] sm:max-w-[420px] drop-shadow-xl"
          role="img"
          aria-label="Bounce Rahul Bounce"
        >
          <rect x="16" y="10" width="388" height="90" rx="18" fill="#171029" stroke="#a78bfa" strokeWidth="3" />
          <text
            x="210"
            y="45"
            textAnchor="middle"
            fill="#fbbf24"
            fontFamily="Bricolage Grotesque, system-ui, sans-serif"
            fontWeight="800"
            fontSize="26"
            letterSpacing="1.5"
          >
            BOUNCE RAHUL
          </text>
          <text
            x="210"
            y="82"
            textAnchor="middle"
            fill="#f8fafc"
            fontFamily="Bricolage Grotesque, system-ui, sans-serif"
            fontWeight="800"
            fontSize="32"
            letterSpacing="2"
          >
            BOUNCE!
          </text>
        </svg>

        <p className="mt-3 text-sm sm:text-base text-purple-100/90 max-w-md leading-snug hud-stroke">
          {tip}
        </p>

        {/* Stage Selector (Unlocked Levels) */}
        <div className="mt-5 w-full bg-[#150f24]/92 border border-purple-400/25 rounded-2xl p-3">
          <div className="text-[11px] font-bold text-purple-300/80 mb-2">
            SELECT STAGE
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {([1, 2, 3, 4, 5] as LevelId[]).map((lvl) => {
              const locked = lvl > highestUnlockedLevel;
              const active = selectedLevel === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  disabled={locked}
                  onClick={() => onSelectLevel(lvl)}
                  title={LEVELS[lvl].name}
                  className={`min-h-[44px] px-1.5 py-1.5 rounded-xl text-xs font-bold transition-colors flex flex-col items-center justify-center ${
                    locked
                      ? 'bg-[#0f0b1a] text-purple-400/35 border border-purple-500/10 cursor-not-allowed'
                      : active
                        ? 'bg-amber-400 text-[#0d0a14] border border-amber-200'
                        : 'bg-[#211838] text-purple-100 border border-purple-400/25 hover:bg-[#2c204a]'
                  }`}
                >
                  <span className="font-mono-num">L{lvl}</span>
                  <span className="text-[10px] font-semibold truncate w-full text-center">
                    {locked ? 'Locked' : LEVELS[lvl].name.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary CTA */}
        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="mt-5 w-full sm:w-auto min-w-[230px] min-h-[52px] px-8 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-[#0d0a14] font-display font-extrabold text-lg tracking-wide shadow-xl transition-transform cursor-pointer"
        >
          Start Yatra
        </button>
      </div>

      {/* Bottom Safe Margin: Flat Control Hint + Parody Disclaimer */}
      <div className="pb-safe flex flex-col items-center gap-1.5 text-center">
        <div className="text-xs text-purple-200/75 hud-stroke">
          Left/Right or A/D Move · Space Jump · Shift Dash · P Pause
        </div>
        <div className="text-xs font-semibold text-purple-300/80 hud-stroke">
          Parody game. All dialogue is fictional.
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  levelName: string;
  onResume: () => void;
  onRestart: () => void;
  onOpenVoiceModal: () => void;
  onQuitToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  levelName,
  onResume,
  onRestart,
  onOpenVoiceModal,
  onQuitToTitle,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 bg-[#0d0a14]/82 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
    >
      <div className="w-full max-w-sm rounded-2xl bg-[#181229] border border-purple-300/30 p-6 shadow-2xl text-center">
        <h2 className="font-display font-extrabold text-2xl text-white">Game Paused</h2>
        <p className="text-xs text-purple-200/80 mt-1">{levelName}</p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[46px] rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0d0a14] font-display font-extrabold text-base cursor-pointer"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full min-h-[44px] rounded-xl bg-[#261c40] hover:bg-[#312452] border border-purple-300/25 text-white font-semibold text-sm cursor-pointer"
          >
            Restart
          </button>
          <button
            type="button"
            onClick={onOpenVoiceModal}
            className="w-full min-h-[44px] rounded-xl bg-[#261c40] hover:bg-[#312452] border border-purple-300/25 text-purple-100 font-semibold text-sm cursor-pointer"
          >
            Custom Voice Clips
          </button>
          <button
            type="button"
            onClick={onQuitToTitle}
            className="w-full min-h-[44px] rounded-xl bg-transparent hover:bg-white/5 border border-purple-300/20 text-purple-200 font-semibold text-sm cursor-pointer"
          >
            Title Screen
          </button>
        </div>

        <p className="mt-4 text-[11px] text-purple-300/70">
          Parody game. All dialogue is fictional.
        </p>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  hud: HudSnapshot;
  onRetry: () => void;
  onQuitToTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({ hud, onRetry, onQuitToTitle }) => {
  const [shareStatus, setShareStatus] = useState<'idle' | 'copied'>('idle');

  const handleShare = async () => {
    const text = buildShareText(hud.score, hud.levelName, hud.victory);
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Bounce Rahul Bounce',
          text,
          url: window.location.href,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setShareStatus('copied');
      setTimeout(() => setShareStatus('idle'), 2200);
    } catch {
      setShareStatus('copied');
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-[#0d0a14]/86 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={hud.victory ? 'Victory' : 'Game Over'}
    >
      <div className="w-full max-w-md rounded-2xl bg-[#181229] border border-purple-300/35 p-6 shadow-2xl text-center">
        <div className="text-xs font-bold text-amber-300 font-mono-num">
          {hud.victory ? 'ELECTION RESULT: CLEAN SWEEP' : `REACHED L${hud.level} · ${hud.levelName.toUpperCase()}`}
        </div>
        <h2 className="font-display font-extrabold text-3xl text-white mt-1">
          {hud.victory ? 'Yatra Victorious!' : 'Yatra Paused!'}
        </h2>
        <p className="mt-2 text-sm text-purple-100/90 leading-snug">{hud.endLine}</p>

        {/* 3 Tabular Stat Tiles */}
        <div className="mt-5 grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-[#110c1e] border border-purple-400/20 p-3">
            <div className="text-[11px] text-purple-300/80 font-semibold">SCORE</div>
            <div className="text-xl font-extrabold text-white font-mono-num mt-0.5">{hud.score}</div>
          </div>
          <div className="rounded-xl bg-[#110c1e] border border-purple-400/20 p-3">
            <div className="text-[11px] text-purple-300/80 font-semibold">BEST</div>
            <div className="text-xl font-extrabold text-amber-300 font-mono-num mt-0.5">{hud.highScore}</div>
          </div>
          <div className="rounded-xl bg-[#110c1e] border border-purple-400/20 p-3">
            <div className="text-[11px] text-purple-300/80 font-semibold">OOPS</div>
            <div className="text-xl font-extrabold text-rose-300 font-mono-num mt-0.5">{hud.oopsCount}</div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRetry}
            className="w-full min-h-[48px] rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0d0a14] font-display font-extrabold text-base cursor-pointer"
          >
            Play Again
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleShare}
              className="min-h-[44px] rounded-xl bg-[#271d42] hover:bg-[#332657] border border-purple-300/30 text-white font-semibold text-sm cursor-pointer"
            >
              {shareStatus === 'copied' ? 'Score Copied!' : 'Share Score'}
            </button>
            <button
              type="button"
              onClick={onQuitToTitle}
              className="min-h-[44px] rounded-xl bg-transparent hover:bg-white/5 border border-purple-300/25 text-purple-200 font-semibold text-sm cursor-pointer"
            >
              Title Screen
            </button>
          </div>
        </div>

        <p className="mt-4 text-[11px] text-purple-300/70">
          Parody game. All dialogue is fictional.
        </p>
      </div>
    </div>
  );
};

interface VoiceClipsModalProps {
  clips: Partial<Record<AudioSlot, string>>;
  onSetClip: (slot: AudioSlot, file: File | null) => void;
  onClose: () => void;
}

const SLOT_LABELS: { slot: AudioSlot; label: string }[] = [
  { slot: 'intro', label: 'Level Intro' },
  { slot: 'oops', label: 'Oops Moment' },
  { slot: 'powerup', label: 'Power-Up Pickup' },
  { slot: 'gameover', label: 'Game Over Taunt' },
  { slot: 'victory', label: 'Boss Victory' },
];

export const VoiceClipsModal: React.FC<VoiceClipsModalProps> = ({
  clips,
  onSetClip,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#0d0a14]/88 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Custom Voice Clips"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#181229] border border-purple-300/35 p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display font-extrabold text-xl text-white">Custom Voice Clips</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Voice Clips"
            className="w-10 h-10 rounded-xl bg-[#251c3d] text-purple-100 hover:bg-[#332754] flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>
        <p className="text-xs text-purple-200/80 mt-1.5 leading-relaxed">
          Optional: drop in original MP3/WAV clips recorded by a voice actor or impressionist. Empty slots automatically use the comic Hinglish announcer. Do not use AI voice cloning.
        </p>

        <div className="mt-4 flex flex-col gap-2.5 max-h-[55vh] overflow-y-auto pr-1">
          {SLOT_LABELS.map(({ slot, label }) => {
            const hasClip = Boolean(clips[slot]);
            return (
              <div
                key={slot}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#110c1e] border border-purple-400/20"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">{label}</div>
                  <div className="text-[11px] text-purple-300/75 truncate">
                    {hasClip ? 'Custom clip loaded' : 'Using Hinglish TTS announcer'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <label className="min-h-[38px] px-3 rounded-lg bg-[#291e45] hover:bg-[#36285a] text-xs font-semibold text-purple-100 flex items-center cursor-pointer">
                    Load Audio
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        if (file) onSetClip(slot, file);
                      }}
                    />
                  </label>
                  {hasClip && (
                    <button
                      type="button"
                      onClick={() => onSetClip(slot, null)}
                      className="min-h-[38px] px-2.5 rounded-lg bg-rose-500/20 text-rose-200 text-xs font-semibold cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full min-h-[44px] rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0d0a14] font-display font-extrabold text-sm cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
};
