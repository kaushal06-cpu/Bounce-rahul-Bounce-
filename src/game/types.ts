export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type LevelId = 1 | 2 | 3 | 4 | 5;

export type PowerUpType = 'white_tshirt' | 'chai' | 'jiu_jitsu' | 'laptop';

export type OopsType =
  | 'shoelace'
  | 'mic_drop'
  | 'wrong_signboard'
  | 'sneeze'
  | 'confetti_misfire';

export type AudioSlot = 'intro' | 'oops' | 'powerup' | 'gameover' | 'victory';

export type PlatformKind = 'ground' | 'bench' | 'alliance' | 'podium';

export interface Platform {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatformKind;
  label?: string;
  baseX: number;
  baseY: number;
  vx: number;
  vy: number;
  oscPhase: number;
  oscAmpX: number;
  oscAmpY: number;
  oscSpeed: number;
  wobble: number;
  standTime: number;
  maxStandTime: number;
  crumbled: boolean;
  respawnTimer: number;
}

export type ObstacleKind =
  | 'selfie_crowd'
  | 'walkout_door'
  | 'mic_shockwave'
  | 'flying_mic'
  | 'gotcha_bubble'
  | 'evm_number';

export interface Obstacle {
  id: number;
  kind: ObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  label?: string;
  telegraphTimer: number;
  activeTimer: number;
  phase: number;
  radius: number;
  maxRadius: number;
  closedAmount: number;
  broken: boolean;
  koTimer: number;
  koVy: number;
  koRot: number;
}

export interface Coin {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  collected: boolean;
  bobPhase: number;
  fromSneeze?: boolean;
}

export interface PowerUpPickup {
  id: number;
  type: PowerUpType;
  x: number;
  y: number;
  r: number;
  collected: boolean;
  bobPhase: number;
}

export interface BossState {
  active: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  reelValues: [string, string, string];
  reelSpinTimer: number;
  attackCooldown: number;
  telegraphTimer: number;
  pendingPattern: 'spread' | 'barrage' | 'slam';
  hitFlash: number;
  phase: number;
  defeated: boolean;
  defeatTimer: number;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dashBufferTimer: number;
  dashTimer: number;
  dashCooldown: number;
  invulnTimer: number;
  hitFlash: number;
  squashX: number;
  squashY: number;
  scaleTargetX: number;
  scaleTargetY: number;
  jumpCount: number;
  oopsCooldown: number;
  invertControlsTimer: number;
  tumbleTimer: number;
  expression: 'smile' | 'focus' | 'oops' | 'hurrah';
  expressionTimer: number;
  activePowers: Record<PowerUpType, number>;
  hasLaptopShield: boolean;
  hasWinterShield: boolean;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'circle' | 'rect' | 'ring' | 'star';
  rot: number;
  vRot: number;
  gravity: number;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased: boolean;
  dashJustPressed: boolean;
}

export interface OopsBanner {
  type: OopsType;
  title: string;
  caption: string;
  timer: number;
  duration: number;
}

export interface LevelIntroBanner {
  level: LevelId;
  name: string;
  subtitle: string;
  line: string;
  timer: number;
}

export interface HudSnapshot {
  screen: GameScreenState;
  victory: boolean;
  score: number;
  highScore: number;
  coins: number;
  combo: number;
  comboTimer: number;
  level: LevelId;
  levelName: string;
  levelProgress: number;
  highestUnlockedLevel: LevelId;
  hp: number;
  maxHp: number;
  dashReadyRatio: number;
  hasLaptopShield: boolean;
  hasWinterShield: boolean;
  activePowers: Record<PowerUpType, number>;
  bossHp: number;
  bossMaxHp: number;
  bossActive: boolean;
  oopsBanner: OopsBanner | null;
  levelBanner: LevelIntroBanner | null;
  endLine: string;
  oopsCount: number;
  obstaclesBroken: number;
}

export type GameSoundEvent =
  | 'boing'
  | 'jump'
  | 'dash'
  | 'coin'
  | 'powerup'
  | 'cheer'
  | 'groan'
  | 'mic_screech'
  | 'sad_trombone'
  | 'boss_hit'
  | 'victory'
  | 'door_slam'
  | 'crumble';
