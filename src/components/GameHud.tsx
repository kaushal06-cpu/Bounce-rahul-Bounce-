import React from 'react';
import { POWERUP_INFO } from '../game/comedy';
import type { HudSnapshot, PowerUpType } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onControlPress: (control: 'left' | 'right' | 'jump' | 'dash', active: boolean) => void;
  activeInputs: { left: boolean; right: boolean; jump: boolean; dash: boolean };
}

function PowerUpSvg({ type }: { type: PowerUpType }) {
  if (type === 'white_tshirt') {
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
        <path
          d="M7 4l-4 4 2.5 2.5L7 9v11h10V9l1.5 1.5L21 8l-4-4c-1.5 1.2-3.5 1.2-5 0z"
          fill="#f8fafc"
          stroke="#0d0a14"
          strokeWidth="1.5"
        />
      </svg>
    );
  }
  if (type === 'chai') {
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
        <path d="M6 9h12l-2 11H8L6 9z" fill="#fb923c" stroke="#0d0a14" strokeWidth="1.5" />
        <path d="M9 6c0-1.5 1.5-2 1-3.5M14 6c0-1.5 1.5-2 1-3.5" stroke="#fed7aa" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'jiu_jitsu') {
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
        <rect x="3" y="9" width="18" height="4" rx="1.5" fill="#f43f5e" stroke="#0d0a14" strokeWidth="1.2" />
        <circle cx="12" cy="11" r="3" fill="#fb7185" stroke="#0d0a14" strokeWidth="1.2" />
        <path d="M9 13l-2 7M15 13l2 7" stroke="#f43f5e" strokeWidth="2.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <rect x="5" y="5" width="14" height="10" rx="1.5" fill="#38bdf8" stroke="#0d0a14" strokeWidth="1.5" />
      <rect x="7" y="7" width="10" height="6" fill="#0f172a" />
      <rect x="3" y="16" width="18" height="3" rx="1" fill="#bae6fd" stroke="#0d0a14" strokeWidth="1.2" />
    </svg>
  );
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onPause,
  onControlPress,
  activeInputs,
}) => {
  const activePowerList = (Object.keys(hud.activePowers) as PowerUpType[]).filter(
    (k) => hud.activePowers[k] > 0
  );

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
      {/* Top Perimeter HUD Clusters */}
      <div className="pt-safe px-3 sm:px-5 flex items-start justify-between gap-2">
        {/* Top-Left Cluster: Vitality Pips + Level Progress + Active Power-Ups */}
        <div className="flex flex-col gap-1.5 max-w-[54%]">
          <div className="flex items-center gap-2">
            {/* Heart Vitality Sockets */}
            <div className="flex items-center gap-1" aria-label={`Health ${hud.hp} of ${hud.maxHp}`}>
              {Array.from({ length: hud.maxHp }).map((_, idx) => {
                const full = idx < hud.hp;
                return (
                  <svg key={idx} viewBox="0 0 24 24" className="w-5 h-5 sm:w-6 sm:h-6 drop-shadow" aria-hidden="true">
                    <path
                      d="M12 21s-7.5-4.7-9.6-9C.6 8.3 2.8 4.5 6.6 4.5c2.1 0 3.9 1.1 5.4 2.8 1.5-1.7 3.3-2.8 5.4-2.8 3.8 0 6 3.8 4.2 7.5C19.5 16.3 12 21 12 21z"
                      fill={full ? '#f43f5e' : 'rgba(255,255,255,0.12)'}
                      stroke="#0d0a14"
                      strokeWidth="2"
                    />
                  </svg>
                );
              })}
            </div>

            {/* Active Shield Icons */}
            {hud.hasLaptopShield && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0d0a14]/85 border border-sky-400/50 text-[11px] font-bold text-sky-300">
                <PowerUpSvg type="laptop" />
                <span className="hidden sm:inline">Shield</span>
              </span>
            )}
            {hud.hasWinterShield && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0d0a14]/85 border border-slate-200/50 text-[11px] font-bold text-slate-100">
                <PowerUpSvg type="white_tshirt" />
                <span className="hidden sm:inline">Winter</span>
              </span>
            )}
          </div>

          {/* Level & Progress */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-purple-100 hud-stroke truncate">
              <span className="text-amber-300 font-mono-num">L{hud.level}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{hud.levelName}</span>
            </div>
            <div className="w-32 sm:w-44 h-2 rounded-full bg-[#1a132b]/90 border border-purple-400/25 overflow-hidden">
              <div
                className="w-full h-full bg-amber-400 origin-left transition-transform duration-150"
                style={{ transform: `scaleX(${hud.levelProgress})` }}
              />
            </div>
          </div>

          {/* Active Power-Up Timers */}
          {activePowerList.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
              {activePowerList.map((type) => (
                <div
                  key={type}
                  title={POWERUP_INFO[type].label}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#161026]/90 border border-purple-300/25 text-[11px] font-bold text-white"
                >
                  <PowerUpSvg type={type} />
                  <span className="font-mono-num">{hud.activePowers[type].toFixed(1)}s</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top-Right Cluster: Score / Combo / Best + Mute & Pause */}
        <div className="flex items-start gap-2 sm:gap-3 shrink-0">
          <div className="text-right">
            <div className="flex items-baseline justify-end gap-1.5">
              {hud.combo > 1 && (
                <span className="text-xs sm:text-sm font-extrabold text-amber-300 hud-stroke font-mono-num">
                  {hud.combo}x
                </span>
              )}
              <span
                className="text-2xl sm:text-3xl font-extrabold text-white font-mono-num hud-stroke leading-none"
                data-testid="hud-score"
              >
                {hud.score}
              </span>
            </div>
            <div className="text-[10px] sm:text-[11px] font-semibold text-purple-200/85 font-mono-num hud-stroke mt-0.5 whitespace-nowrap">
              BEST {hud.highScore} · ♥ {hud.coins}
            </div>
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-11 h-11 rounded-xl bg-[#181229]/90 border border-purple-300/25 flex items-center justify-center text-purple-100 hover:bg-[#251c3d] active:scale-95 transition-transform"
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
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-11 h-11 rounded-xl bg-[#181229]/90 border border-purple-300/25 flex items-center justify-center text-purple-100 hover:bg-[#251c3d] active:scale-95 transition-transform"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Boss HP Strip (Only Level 5) */}
      {hud.bossActive && (
        <div className="mx-auto w-64 sm:w-80 px-3 py-1.5 rounded-xl bg-[#161026]/92 border border-purple-400/35 text-center shadow-lg">
          <div className="flex items-center justify-between text-[11px] font-bold text-purple-100 mb-1">
            <span>EVM SLOT 3000</span>
            <span className="font-mono-num text-rose-300">
              {hud.bossHp}/{hud.bossMaxHp} HP
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#0d0a14] overflow-hidden border border-purple-300/20">
            <div
              className="h-full bg-rose-500 transition-[width] duration-150"
              style={{ width: `${Math.round((hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Transient Comic Banners (Level Intro & Slow-Mo Oops) */}
      <div className="px-4 flex flex-col items-center gap-2 pointer-events-none">
        {hud.oopsBanner && (
          <div
            data-testid="oops-banner"
            className="max-w-sm w-full px-4 py-2.5 rounded-xl bg-[#271329]/95 border-2 border-amber-400 text-center shadow-xl"
          >
            <div className="text-xs font-extrabold tracking-wide text-amber-300 font-display">
              {hud.oopsBanner.title}
            </div>
            <div className="text-xs sm:text-sm font-semibold text-white mt-0.5 leading-snug">
              {hud.oopsBanner.caption}
            </div>
          </div>
        )}

        {hud.levelBanner && !hud.oopsBanner && (
          <div className="max-w-md w-full px-4 py-2.5 rounded-xl bg-[#161026]/92 border border-purple-300/35 text-center shadow-xl">
            <div className="text-[11px] font-bold text-amber-300 font-mono-num">
              LEVEL {hud.levelBanner.level} · {hud.levelBanner.name.toUpperCase()}
            </div>
            <div className="text-xs sm:text-sm font-semibold text-purple-50 mt-0.5 leading-snug">
              {hud.levelBanner.line}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Thumb-Zone Touch Controls */}
      <div className="pb-safe px-3 sm:px-6 flex items-end justify-between gap-3">
        {/* Left/Right D-Pad */}
        <div className="flex items-center gap-2.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Move Left"
            data-active={activeInputs.left}
            onPointerDown={(e) => {
              e.preventDefault();
              onControlPress('left', true);
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              onControlPress('left', false);
            }}
            onPointerLeave={() => onControlPress('left', false)}
            onPointerCancel={() => onControlPress('left', false)}
            className={`touch-control-btn w-16 h-15 sm:w-[70px] sm:h-[62px] rounded-2xl border-2 flex items-center justify-center shadow-lg ${
              activeInputs.left
                ? 'bg-purple-600/90 border-purple-300 text-white'
                : 'bg-[#171128]/88 border-purple-400/35 text-purple-100'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-7 h-7" fill="currentColor" aria-hidden="true">
              <path d="M15 5l-7 7 7 7V5z" />
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Move Right"
            data-active={activeInputs.right}
            onPointerDown={(e) => {
              e.preventDefault();
              onControlPress('right', true);
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              onControlPress('right', false);
            }}
            onPointerLeave={() => onControlPress('right', false)}
            onPointerCancel={() => onControlPress('right', false)}
            className={`touch-control-btn w-16 h-15 sm:w-[70px] sm:h-[62px] rounded-2xl border-2 flex items-center justify-center shadow-lg ${
              activeInputs.right
                ? 'bg-purple-600/90 border-purple-300 text-white'
                : 'bg-[#171128]/88 border-purple-400/35 text-purple-100'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-7 h-7" fill="currentColor" aria-hidden="true">
              <path d="M9 5l7 7-7 7V5z" />
            </svg>
          </button>
        </div>

        {/* Center Subtle Parody Reminder on desktop/wide mobile */}
        <div className="hidden md:block text-[11px] font-medium text-purple-200/55 pb-1">
          Parody game. All dialogue is fictional.
        </div>

        {/* Right Action Buttons: DASH & JUMP */}
        <div className="flex items-center gap-2.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Dash"
            data-active={activeInputs.dash}
            onPointerDown={(e) => {
              e.preventDefault();
              onControlPress('dash', true);
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              onControlPress('dash', false);
            }}
            onPointerLeave={() => onControlPress('dash', false)}
            onPointerCancel={() => onControlPress('dash', false)}
            className={`touch-control-btn relative overflow-hidden w-[72px] h-15 sm:w-20 sm:h-[62px] rounded-2xl border-2 flex flex-col items-center justify-center font-display font-extrabold text-xs sm:text-sm tracking-wide shadow-lg ${
              hud.activePowers.jiu_jitsu > 0
                ? 'bg-rose-600/90 border-rose-300 text-white'
                : activeInputs.dash
                  ? 'bg-purple-600/90 border-purple-200 text-white'
                  : 'bg-[#1c1333]/90 border-purple-400/45 text-purple-100'
            }`}
          >
            <span
              className="absolute bottom-0 left-0 right-0 bg-white/15 pointer-events-none"
              style={{ height: `${Math.round(hud.dashReadyRatio * 100)}%` }}
            />
            <span className="relative z-10">DASH</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Jump"
            data-active={activeInputs.jump}
            onPointerDown={(e) => {
              e.preventDefault();
              onControlPress('jump', true);
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              onControlPress('jump', false);
            }}
            onPointerLeave={() => onControlPress('jump', false)}
            onPointerCancel={() => onControlPress('jump', false)}
            className={`touch-control-btn w-[76px] h-15 sm:w-[86px] sm:h-[62px] rounded-2xl border-2 flex items-center justify-center font-display font-extrabold text-xs sm:text-sm tracking-wide shadow-lg ${
              activeInputs.jump
                ? 'bg-amber-400 border-amber-200 text-[#0d0a14]'
                : 'bg-amber-500 border-amber-300 text-[#0d0a14]'
            }`}
          >
            JUMP
          </button>
        </div>
      </div>
    </div>
  );
};
