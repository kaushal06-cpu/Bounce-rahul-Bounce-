import {
  ALLIANCE_LABELS,
  GAME_OVER_LINES,
  GOTCHA_QUESTIONS,
  LEVEL_INTRO_LINES,
  LEVELS,
  OOPS_CAPTIONS,
  POWERUP_INFO,
  VICTORY_LINES,
  pickRandom,
} from './comedy';
import type {
  BossState,
  Coin,
  FloatingText,
  GameScreenState,
  GameSoundEvent,
  HudSnapshot,
  InputState,
  LevelId,
  LevelIntroBanner,
  Obstacle,
  OopsBanner,
  OopsType,
  Particle,
  Platform,
  Player,
  PowerUpPickup,
  PowerUpType,
} from './types';

export interface EngineCallbacks {
  onSound?: (event: GameSoundEvent, combo?: number) => void;
  onSpeakSlot?: (slot: 'intro' | 'oops' | 'powerup' | 'gameover' | 'victory', text: string) => void;
  onHighScore?: (score: number) => void;
  onUnlockLevel?: (level: LevelId) => void;
}

const PARTICLE_POOL_SIZE = 160;
const FLOATING_TEXT_POOL_SIZE = 24;

export const GRAVITY = 1520;
export const BASE_AUTO_BOUNCE_VY = -530;
export const SUPER_JUMP_VY = -720;
export const AIR_BOOST_VY = -600;
export const MOVE_ACCEL = 2200;
export const MOVE_MAX_SPEED = 310;
export const CHAI_SPEED_MULT = 1.42;
export const DASH_SPEED = 780;
export const DASH_DURATION = 0.17;
export const DASH_COOLDOWN = 0.85;
export const OOPS_PROBABILITY = 1 / 8; // ~1 in 8 jumps

const OOPS_TYPES: OopsType[] = [
  'shoelace',
  'mic_drop',
  'wrong_signboard',
  'sneeze',
  'confetti_misfire',
];

const POWERUP_TYPES: PowerUpType[] = ['white_tshirt', 'chai', 'jiu_jitsu', 'laptop'];

export class BounceGameEngine {
  screen: GameScreenState = 'title';
  victory = false;
  level: LevelId = 1;
  highestUnlockedLevel: LevelId = 1;
  score = 0;
  highScore = 0;
  coinsCollected = 0;
  combo = 1;
  comboTimer = 0;
  levelDistance = 0;
  oopsCount = 0;
  obstaclesBroken = 0;
  endLine = '';

  viewW = 460;
  viewH = 680;
  groundY = 530;
  cameraX = 0;
  shakeTrauma = 0;
  hitstopTimer = 0;
  slowMoTimer = 0;
  simTime = 0;
  realTime = 0;

  player: Player;
  platforms: Platform[] = [];
  obstacles: Obstacle[] = [];
  coins: Coin[] = [];
  powerUps: PowerUpPickup[] = [];
  boss: BossState;
  particles: Particle[];
  floatingTexts: FloatingText[];

  oopsBanner: OopsBanner | null = null;
  levelBanner: LevelIntroBanner | null = null;

  private nextId = 1;
  private generatedUntilX = 0;
  private airBoostAvailable = true;
  private particleCursor = 0;
  private textCursor = 0;
  private callbacks: EngineCallbacks;
  private forcedOopsRoll: number | null = null;
  private bossArenaLocked = false;
  private bossArenaStartX = 0;
  private lastGroundCheckY = 530;

  constructor(callbacks: EngineCallbacks = {}, initialHighScore = 0, initialUnlockedLevel: LevelId = 1) {
    this.callbacks = callbacks;
    this.highScore = initialHighScore;
    this.highestUnlockedLevel = initialUnlockedLevel;

    this.particles = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      alpha: 1,
      life: 0,
      maxLife: 0.5,
      color: '#ffffff',
      shape: 'circle',
      rot: 0,
      vRot: 0,
      gravity: 300,
    }));

    this.floatingTexts = Array.from({ length: FLOATING_TEXT_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -50,
      text: '',
      color: '#ffffff',
      life: 0,
      maxLife: 0.9,
      scale: 1,
    }));

    this.player = this.createInitialPlayer();
    this.boss = this.createInitialBoss();
    this.setupTitleDemo();
  }

  setViewport(viewW: number, viewH: number): void {
    const prevGroundY = this.groundY;
    this.viewW = Math.max(360, viewW);
    this.viewH = Math.max(540, viewH);
    this.groundY = Math.round(this.viewH - Math.max(132, Math.min(185, this.viewH * 0.21)));

    const dy = this.groundY - prevGroundY;
    if (Math.abs(dy) > 0.5) {
      this.player.y += dy;
      for (const p of this.platforms) {
        p.y += dy;
        p.baseY += dy;
      }
      for (const o of this.obstacles) {
        o.y += dy;
      }
      for (const c of this.coins) {
        c.y += dy;
      }
      for (const pu of this.powerUps) {
        pu.y += dy;
      }
      if (this.boss.active) {
        this.boss.y += dy;
      }
    }
    this.lastGroundCheckY = this.groundY;
  }

  setForcedOopsRoll(roll: number | null): void {
    this.forcedOopsRoll = roll;
  }

  private createInitialPlayer(): Player {
    return {
      x: 110,
      y: this.groundY - 62,
      vx: 0,
      vy: BASE_AUTO_BOUNCE_VY * 0.75,
      w: 44,
      h: 62,
      facing: 1,
      hp: 4,
      maxHp: 4,
      grounded: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      dashBufferTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      invulnTimer: 0,
      hitFlash: 0,
      squashX: 1,
      squashY: 1,
      scaleTargetX: 1,
      scaleTargetY: 1,
      jumpCount: 0,
      oopsCooldown: 0,
      invertControlsTimer: 0,
      tumbleTimer: 0,
      expression: 'smile',
      expressionTimer: 0,
      activePowers: {
        white_tshirt: 0,
        chai: 0,
        jiu_jitsu: 0,
        laptop: 0,
      },
      hasLaptopShield: false,
      hasWinterShield: false,
    };
  }

  private createInitialBoss(): BossState {
    return {
      active: false,
      x: 0,
      y: 0,
      w: 124,
      h: 158,
      hp: 12,
      maxHp: 12,
      reelValues: ['272', 'LEAD', 'EVM'],
      reelSpinTimer: 0,
      attackCooldown: 1.5,
      telegraphTimer: 0,
      pendingPattern: 'spread',
      hitFlash: 0,
      phase: 1,
      defeated: false,
      defeatTimer: 0,
    };
  }

  setupTitleDemo(): void {
    this.screen = 'title';
    this.victory = false;
    this.level = 1;
    this.cameraX = 0;
    this.player = this.createInitialPlayer();
    this.player.x = 120;
    this.player.y = this.groundY - 62;
    this.platforms = [
      {
        id: this.nextId++,
        x: -200,
        y: this.groundY,
        w: 2400,
        h: 220,
        kind: 'ground',
        baseX: -200,
        baseY: this.groundY,
        vx: 0,
        vy: 0,
        oscPhase: 0,
        oscAmpX: 0,
        oscAmpY: 0,
        oscSpeed: 0,
        wobble: 0,
        standTime: 0,
        maxStandTime: 999,
        crumbled: false,
        respawnTimer: 0,
      },
    ];
    this.obstacles = [];
    this.coins = [];
    this.powerUps = [];
    this.boss = this.createInitialBoss();
    this.oopsBanner = null;
    this.levelBanner = null;
    this.slowMoTimer = 0;
    this.hitstopTimer = 0;
    this.shakeTrauma = 0;
  }

  startRun(startLevel: LevelId = 1): void {
    this.screen = 'playing';
    this.victory = false;
    this.level = startLevel;
    this.score = 0;
    this.coinsCollected = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.levelDistance = 0;
    this.oopsCount = 0;
    this.obstaclesBroken = 0;
    this.endLine = '';
    this.cameraX = 0;
    this.shakeTrauma = 0;
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.simTime = 0;
    this.bossArenaLocked = false;
    this.airBoostAvailable = true;

    this.player = this.createInitialPlayer();
    this.boss = this.createInitialBoss();
    this.oopsBanner = null;

    this.clearEntities();
    this.initLevel(startLevel, true);
  }

  pause(): void {
    if (this.screen === 'playing') {
      this.screen = 'paused';
    }
  }

  resume(): void {
    if (this.screen === 'paused') {
      this.screen = 'playing';
    }
  }

  private clearEntities(): void {
    this.platforms = [];
    this.obstacles = [];
    this.coins = [];
    this.powerUps = [];
    for (const p of this.particles) p.active = false;
    for (const ft of this.floatingTexts) ft.active = false;
  }

  private initLevel(levelId: LevelId, resetPosition: boolean): void {
    this.level = levelId;
    this.levelDistance = 0;
    if (levelId > this.highestUnlockedLevel) {
      this.highestUnlockedLevel = levelId;
      this.callbacks.onUnlockLevel?.(levelId);
    }

    const meta = LEVELS[levelId];
    const line = pickRandom(LEVEL_INTRO_LINES[levelId]);
    this.levelBanner = {
      level: levelId,
      name: meta.name,
      subtitle: meta.themeTag,
      line,
      timer: 3.1,
    };
    this.callbacks.onSpeakSlot?.('intro', line);

    if (resetPosition) {
      this.player.x = 110;
      this.player.y = this.groundY - this.player.h - 10;
      this.player.vx = 0;
      this.player.vy = BASE_AUTO_BOUNCE_VY * 0.7;
      this.cameraX = 0;
    }

    this.platforms = [];
    this.obstacles = [];
    this.coins = [];
    this.powerUps = [];

    if (levelId === 5) {
      this.setupBossArena();
      return;
    }

    this.bossArenaLocked = false;
    this.boss.active = false;

    const startX = Math.max(0, this.player.x - 160);
    // Safe starting platform / road segment (survives first few seconds without input)
    if (levelId !== 4) {
      this.platforms.push({
        id: this.nextId++,
        x: startX - 200,
        y: this.groundY,
        w: 900,
        h: 240,
        kind: 'ground',
        baseX: startX - 200,
        baseY: this.groundY,
        vx: 0,
        vy: 0,
        oscPhase: 0,
        oscAmpX: 0,
        oscAmpY: 0,
        oscSpeed: 0,
        wobble: 0,
        standTime: 0,
        maxStandTime: 999,
        crumbled: false,
        respawnTimer: 0,
      });
    } else {
      // Alliance bridge starter stable pier
      this.platforms.push({
        id: this.nextId++,
        x: startX - 120,
        y: this.groundY,
        w: 360,
        h: 240,
        kind: 'podium',
        label: 'Bridge Start',
        baseX: startX - 120,
        baseY: this.groundY,
        vx: 0,
        vy: 0,
        oscPhase: 0,
        oscAmpX: 0,
        oscAmpY: 0,
        oscSpeed: 0,
        wobble: 0,
        standTime: 0,
        maxStandTime: 999,
        crumbled: false,
        respawnTimer: 0,
      });
    }

    // Immediate welcoming coins right ahead so players get instant positive feedback
    for (let i = 0; i < 4; i++) {
      this.coins.push({
        id: this.nextId++,
        x: this.player.x + 120 + i * 52,
        y: this.groundY - 95 - (i % 2) * 32,
        vx: 0,
        vy: 0,
        r: 14,
        collected: false,
        bobPhase: i * 0.6,
      });
    }

    this.generatedUntilX = startX + 700;
    this.generateChunksUpTo(this.cameraX + this.viewW + 900);
  }

  private setupBossArena(): void {
    this.bossArenaLocked = true;
    const arenaStart = Math.max(0, Math.floor(this.player.x - 100));
    this.bossArenaStartX = arenaStart;
    this.cameraX = arenaStart;
    this.player.x = arenaStart + 90;
    this.player.y = this.groundY - this.player.h - 20;
    this.player.vx = 0;
    this.player.vy = BASE_AUTO_BOUNCE_VY * 0.7;

    // Solid counting-hall floor
    this.platforms.push({
      id: this.nextId++,
      x: arenaStart - 100,
      y: this.groundY,
      w: Math.max(this.viewW + 300, 900),
      h: 240,
      kind: 'ground',
      baseX: arenaStart - 100,
      baseY: this.groundY,
      vx: 0,
      vy: 0,
      oscPhase: 0,
      oscAmpX: 0,
      oscAmpY: 0,
      oscSpeed: 0,
      wobble: 0,
      standTime: 0,
      maxStandTime: 999,
      crumbled: false,
      respawnTimer: 0,
    });

    // Three strategic podium bounce pads to reach the EVM Slot Machine top weak spot
    const arenaSpan = Math.min(this.viewW, 720);
    const padPositions = [
      { rx: 0.22, ry: 120 },
      { rx: 0.48, ry: 185 },
      { rx: 0.72, ry: 110 },
    ];
    padPositions.forEach((pad, idx) => {
      const px = arenaStart + arenaSpan * pad.rx;
      const py = this.groundY - pad.ry;
      this.platforms.push({
        id: this.nextId++,
        x: px - 52,
        y: py,
        w: 104,
        h: 18,
        kind: 'bench',
        baseX: px - 52,
        baseY: py,
        vx: 0,
        vy: 0,
        oscPhase: idx * 1.3,
        oscAmpX: 0,
        oscAmpY: 14,
        oscSpeed: 2.2,
        wobble: 0,
        standTime: 0,
        maxStandTime: 999,
        crumbled: false,
        respawnTimer: 0,
      });
    });

    const bossW = 118;
    const bossH = 152;
    const bossX = arenaStart + Math.max(270, Math.min(this.viewW - 140, 560));
    this.boss = {
      active: true,
      x: bossX,
      y: this.groundY - bossH,
      w: bossW,
      h: bossH,
      hp: 12,
      maxHp: 12,
      reelValues: ['272', 'LEAD', 'EVM'],
      reelSpinTimer: 0,
      attackCooldown: 1.8,
      telegraphTimer: 0,
      pendingPattern: 'spread',
      hitFlash: 0,
      phase: 1,
      defeated: false,
      defeatTimer: 0,
    };

    // Spawn a helpful Jiu-Jitsu or Chai powerup in arena
    this.powerUps.push({
      id: this.nextId++,
      type: 'jiu_jitsu',
      x: arenaStart + arenaSpan * 0.48,
      y: this.groundY - 235,
      r: 18,
      collected: false,
      bobPhase: 0,
    });
  }

  private generateChunksUpTo(limitX: number): void {
    while (this.generatedUntilX < limitX) {
      const cx = this.generatedUntilX;
      const chunkW = 360 + Math.floor(Math.random() * 140);

      if (this.level === 1) {
        this.generatePadyatraChunk(cx, chunkW);
      } else if (this.level === 2) {
        this.generateParliamentChunk(cx, chunkW);
      } else if (this.level === 3) {
        this.generatePressChunk(cx, chunkW);
      } else if (this.level === 4) {
        this.generateAllianceChunk(cx, chunkW);
      }

      this.generatedUntilX += chunkW;
    }
  }

  private generatePadyatraChunk(cx: number, chunkW: number): void {
    // Solid highway ground
    this.platforms.push({
      id: this.nextId++,
      x: cx,
      y: this.groundY,
      w: chunkW + 8,
      h: 240,
      kind: 'ground',
      baseX: cx,
      baseY: this.groundY,
      vx: 0,
      vy: 0,
      oscPhase: 0,
      oscAmpX: 0,
      oscAmpY: 0,
      oscSpeed: 0,
      wobble: 0,
      standTime: 0,
      maxStandTime: 999,
      crumbled: false,
      respawnTimer: 0,
    });

    // Optional milestone platform above road
    const platX = cx + 90;
    const platY = this.groundY - 115 - Math.random() * 55;
    this.platforms.push({
      id: this.nextId++,
      x: platX,
      y: platY,
      w: 120,
      h: 18,
      kind: 'podium',
      baseX: platX,
      baseY: platY,
      vx: 0,
      vy: 0,
      oscPhase: 0,
      oscAmpX: 0,
      oscAmpY: 0,
      oscSpeed: 0,
      wobble: 0,
      standTime: 0,
      maxStandTime: 999,
      crumbled: false,
      respawnTimer: 0,
    });

    // Mohabbat ki Dukaan coin arc
    for (let i = 0; i < 4; i++) {
      this.coins.push({
        id: this.nextId++,
        x: platX + 12 + i * 38,
        y: platY - 42 - Math.sin((i / 3) * Math.PI) * 28,
        vx: 0,
        vy: 0,
        r: 14,
        collected: false,
        bobPhase: i * 0.7,
      });
    }

    // Selfie-seeking crowd hazard (1-2 per chunk)
    if (cx > 500) {
      this.obstacles.push({
        id: this.nextId++,
        kind: 'selfie_crowd',
        x: cx + chunkW * 0.58,
        y: this.groundY - 52,
        w: 44,
        h: 52,
        vx: -55 - Math.random() * 35,
        vy: 0,
        label: 'Selfie!',
        telegraphTimer: 0,
        activeTimer: 0,
        phase: Math.random() * Math.PI * 2,
        radius: 0,
        maxRadius: 0,
        closedAmount: 0,
        broken: false,
        koTimer: 0,
        koVy: 0,
        koRot: 0,
      });
    }

    this.maybeSpawnPowerUp(platX + 60, platY - 55, 0.34);
  }

  private generateParliamentChunk(cx: number, chunkW: number): void {
    // Solid hall floor
    this.platforms.push({
      id: this.nextId++,
      x: cx,
      y: this.groundY,
      w: chunkW + 8,
      h: 240,
      kind: 'ground',
      baseX: cx,
      baseY: this.groundY,
      vx: 0,
      vy: 0,
      oscPhase: 0,
      oscAmpX: 0,
      oscAmpY: 0,
      oscSpeed: 0,
      wobble: 0,
      standTime: 0,
      maxStandTime: 999,
      crumbled: false,
      respawnTimer: 0,
    });

    // Moving bench
    const benchX = cx + 80;
    const benchY = this.groundY - 125 - Math.random() * 40;
    this.platforms.push({
      id: this.nextId++,
      x: benchX,
      y: benchY,
      w: 130,
      h: 20,
      kind: 'bench',
      baseX: benchX,
      baseY: benchY,
      vx: 0,
      vy: 0,
      oscPhase: Math.random() * Math.PI * 2,
      oscAmpX: 48,
      oscAmpY: 16,
      oscSpeed: 2.1,
      wobble: 0,
      standTime: 0,
      maxStandTime: 999,
      crumbled: false,
      respawnTimer: 0,
    });

    // Coins above bench
    for (let i = 0; i < 3; i++) {
      this.coins.push({
        id: this.nextId++,
        x: benchX + 20 + i * 42,
        y: benchY - 46,
        vx: 0,
        vy: 0,
        r: 14,
        collected: false,
        bobPhase: i * 0.8,
      });
    }

    // Walkout door or Mic shockwave
    if (Math.random() < 0.55) {
      this.obstacles.push({
        id: this.nextId++,
        kind: 'walkout_door',
        x: cx + chunkW * 0.68,
        y: this.groundY - 108,
        w: 44,
        h: 108,
        vx: 0,
        vy: 0,
        label: 'WALKOUT',
        telegraphTimer: 0.7,
        activeTimer: 1.5,
        phase: Math.random() * 2,
        radius: 0,
        maxRadius: 0,
        closedAmount: 0,
        broken: false,
        koTimer: 0,
        koVy: 0,
        koRot: 0,
      });
    } else {
      this.obstacles.push({
        id: this.nextId++,
        kind: 'mic_shockwave',
        x: cx + chunkW * 0.55,
        y: this.groundY - 42,
        w: 30,
        h: 42,
        vx: 0,
        vy: 0,
        telegraphTimer: 0.85,
        activeTimer: 0,
        phase: 0,
        radius: 10,
        maxRadius: 115,
        closedAmount: 0,
        broken: false,
        koTimer: 0,
        koVy: 0,
        koRot: 0,
      });
    }

    this.maybeSpawnPowerUp(benchX + 65, benchY - 58, 0.36);
  }

  private generatePressChunk(cx: number, chunkW: number): void {
    this.platforms.push({
      id: this.nextId++,
      x: cx,
      y: this.groundY,
      w: chunkW + 8,
      h: 240,
      kind: 'ground',
      baseX: cx,
      baseY: this.groundY,
      vx: 0,
      vy: 0,
      oscPhase: 0,
      oscAmpX: 0,
      oscAmpY: 0,
      oscSpeed: 0,
      wobble: 0,
      standTime: 0,
      maxStandTime: 999,
      crumbled: false,
      respawnTimer: 0,
    });

    // Camera riser platform
    const riserX = cx + 100;
    const riserY = this.groundY - 120;
    this.platforms.push({
      id: this.nextId++,
      x: riserX,
      y: riserY,
      w: 112,
      h: 18,
      kind: 'podium',
      baseX: riserX,
      baseY: riserY,
      vx: 0,
      vy: 0,
      oscPhase: 0,
      oscAmpX: 0,
      oscAmpY: 0,
      oscSpeed: 0,
      wobble: 0,
      standTime: 0,
      maxStandTime: 999,
      crumbled: false,
      respawnTimer: 0,
    });

    for (let i = 0; i < 4; i++) {
      this.coins.push({
        id: this.nextId++,
        x: cx + 70 + i * 56,
        y: this.groundY - 175 - (i % 2) * 35,
        vx: 0,
        vy: 0,
        r: 14,
        collected: false,
        bobPhase: i * 0.5,
      });
    }

    // Flying boom mic
    this.obstacles.push({
      id: this.nextId++,
      kind: 'flying_mic',
      x: cx + chunkW * 0.72,
      y: this.groundY - 72 - Math.random() * 110,
      w: 48,
      h: 24,
      vx: -195 - Math.random() * 55,
      vy: 0,
      telegraphTimer: 0.55,
      activeTimer: 0,
      phase: Math.random() * Math.PI * 2,
      radius: 0,
      maxRadius: 0,
      closedAmount: 0,
      broken: false,
      koTimer: 0,
      koVy: 0,
      koRot: 0,
    });

    // Gotcha question bubble
    this.obstacles.push({
      id: this.nextId++,
      kind: 'gotcha_bubble',
      x: cx + chunkW * 0.45,
      y: this.groundY - 160 - Math.random() * 65,
      w: 112,
      h: 38,
      vx: -85,
      vy: 0,
      label: pickRandom(GOTCHA_QUESTIONS),
      telegraphTimer: 0.35,
      activeTimer: 0,
      phase: Math.random() * Math.PI * 2,
      radius: 0,
      maxRadius: 0,
      closedAmount: 0,
      broken: false,
      koTimer: 0,
      koVy: 0,
      koRot: 0,
    });

    this.maybeSpawnPowerUp(riserX + 56, riserY - 52, 0.38);
  }

  private generateAllianceChunk(cx: number, chunkW: number): void {
    // Two wobbly alliance platforms per chunk over the abyss, plus an optional high safety coin plank
    const p1x = cx + 16;
    const p1y = this.groundY - 10 - Math.random() * 45;
    this.platforms.push({
      id: this.nextId++,
      x: p1x,
      y: p1y,
      w: 145,
      h: 24,
      kind: 'alliance',
      label: pickRandom(ALLIANCE_LABELS),
      baseX: p1x,
      baseY: p1y,
      vx: 0,
      vy: 0,
      oscPhase: Math.random() * Math.PI * 2,
      oscAmpX: 0,
      oscAmpY: 8,
      oscSpeed: 2.6,
      wobble: 0,
      standTime: 0,
      maxStandTime: 1.35,
      crumbled: false,
      respawnTimer: 0,
    });

    const p2x = cx + chunkW * 0.52;
    const p2y = this.groundY - 45 - Math.random() * 65;
    this.platforms.push({
      id: this.nextId++,
      x: p2x,
      y: p2y,
      w: 145,
      h: 24,
      kind: 'alliance',
      label: pickRandom(ALLIANCE_LABELS),
      baseX: p2x,
      baseY: p2y,
      vx: 0,
      vy: 0,
      oscPhase: Math.random() * Math.PI * 2,
      oscAmpX: 16,
      oscAmpY: 10,
      oscSpeed: 2.4,
      wobble: 0,
      standTime: 0,
      maxStandTime: 1.35,
      crumbled: false,
      respawnTimer: 0,
    });

    // Coins linking the bridge gaps
    for (let i = 0; i < 4; i++) {
      this.coins.push({
        id: this.nextId++,
        x: p1x + 40 + i * 56,
        y: Math.min(p1y, p2y) - 70 - Math.sin((i / 3) * Math.PI) * 30,
        vx: 0,
        vy: 0,
        r: 14,
        collected: false,
        bobPhase: i * 0.65,
      });
    }

    // Occasional flying gotcha question
    if (Math.random() < 0.65) {
      this.obstacles.push({
        id: this.nextId++,
        kind: 'gotcha_bubble',
        x: cx + chunkW * 0.8,
        y: this.groundY - 175,
        w: 112,
        h: 38,
        vx: -115,
        vy: 0,
        label: pickRandom(GOTCHA_QUESTIONS),
        telegraphTimer: 0.35,
        activeTimer: 0,
        phase: Math.random() * Math.PI * 2,
        radius: 0,
        maxRadius: 0,
        closedAmount: 0,
        broken: false,
        koTimer: 0,
        koVy: 0,
        koRot: 0,
      });
    }

    this.maybeSpawnPowerUp(p2x + 70, p2y - 62, 0.4);
  }

  private maybeSpawnPowerUp(x: number, y: number, chance: number): void {
    if (Math.random() > chance) return;
    const type = pickRandom(POWERUP_TYPES);
    this.powerUps.push({
      id: this.nextId++,
      type,
      x,
      y,
      r: 18,
      collected: false,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  update(rawDt: number, input: InputState): void {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    this.realTime += dt;

    // Decay trauma in real time
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.9);

    if (this.screen === 'title') {
      this.updateTitleDemo(dt);
      return;
    }

    if (this.screen !== 'playing') {
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticles(dt);
      return;
    }

    let timeScale = 1;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
      timeScale = 0.34;
    }
    const simDt = dt * timeScale;
    this.simTime += simDt;

    if (this.oopsBanner) {
      this.oopsBanner.timer -= dt;
      if (this.oopsBanner.timer <= 0) {
        this.oopsBanner = null;
      }
    }
    if (this.levelBanner) {
      this.levelBanner.timer -= dt;
      if (this.levelBanner.timer <= 0) {
        this.levelBanner = null;
      }
    }

    // Combo decay
    if (this.combo > 1) {
      this.comboTimer -= simDt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
        this.comboTimer = 0;
      }
    }

    this.updatePlayer(simDt, input);
    this.updatePlatforms(simDt);
    this.updateObstacles(simDt);
    this.updateCoins(simDt);
    this.updatePowerUps(simDt);
    this.updateBoss(simDt);
    this.updateParticles(simDt);
    this.updateFloatingTexts(simDt);
    this.updateCameraAndProgression(simDt);
  }

  private updateTitleDemo(dt: number): void {
    this.cameraX += 58 * dt;
    this.player.x = this.cameraX + Math.min(180, this.viewW * 0.28);
    this.player.vy += GRAVITY * dt;
    this.player.y += this.player.vy * dt;
    if (this.player.y + this.player.h >= this.groundY) {
      this.player.y = this.groundY - this.player.h;
      this.player.vy = BASE_AUTO_BOUNCE_VY * 0.72;
      this.player.squashX = 1.18;
      this.player.squashY = 0.82;
    }
    this.player.squashX += (1 - this.player.squashX) * Math.min(1, dt * 12);
    this.player.squashY += (1 - this.player.squashY) * Math.min(1, dt * 12);
  }

  private updatePlayer(dt: number, input: InputState): void {
    const p = this.player;

    // Power-up timers
    for (const key of POWERUP_TYPES) {
      if (p.activePowers[key] > 0) {
        p.activePowers[key] = Math.max(0, p.activePowers[key] - dt);
        if (key === 'chai' && Math.random() < 0.45) {
          this.spawnParticle(
            p.x + p.w * 0.5,
            p.y + p.h * 0.6,
            -p.vx * 0.25 + (Math.random() - 0.5) * 30,
            -40 - Math.random() * 40,
            5,
            0.35,
            '#fb923c',
            'circle',
            -40
          );
        }
        if (key === 'white_tshirt' && p.activePowers[key] === 0) {
          p.hasWinterShield = false;
        }
        if (key === 'laptop' && p.activePowers[key] === 0) {
          p.hasLaptopShield = false;
        }
      }
    }

    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.oopsCooldown = Math.max(0, p.oopsCooldown - dt);
    p.invertControlsTimer = Math.max(0, p.invertControlsTimer - dt);
    p.tumbleTimer = Math.max(0, p.tumbleTimer - dt);
    if (p.expressionTimer > 0) {
      p.expressionTimer = Math.max(0, p.expressionTimer - dt);
      if (p.expressionTimer === 0) p.expression = 'smile';
    }

    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    p.dashBufferTimer = Math.max(0, p.dashBufferTimer - dt);

    if (input.jumpJustPressed) {
      p.jumpBufferTimer = 0.14;
    }
    if (input.dashJustPressed) {
      p.dashBufferTimer = 0.12;
    }

    // Horizontal input (swapped briefly on wrong_signboard Oops)
    const dirLeft = p.invertControlsTimer > 0 ? input.right : input.left;
    const dirRight = p.invertControlsTimer > 0 ? input.left : input.right;
    const moveAxis = (dirRight ? 1 : 0) - (dirLeft ? 1 : 0);

    if (moveAxis !== 0 && p.dashTimer <= 0) {
      p.facing = moveAxis > 0 ? 1 : -1;
    }

    // Dash activation
    const cooldownTarget = p.activePowers.jiu_jitsu > 0 ? DASH_COOLDOWN * 0.5 : DASH_COOLDOWN;
    if (p.dashBufferTimer > 0 && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      p.dashBufferTimer = 0;
      p.dashTimer = DASH_DURATION;
      p.dashCooldown = cooldownTarget;
      p.vx = p.facing * DASH_SPEED * (p.activePowers.jiu_jitsu > 0 ? 1.15 : 1);
      p.vy = -30; // slight buoyant hang
      p.squashX = 1.28;
      p.squashY = 0.76;
      p.expression = 'focus';
      p.expressionTimer = 0.35;
      this.callbacks.onSound?.('dash');
      this.addTrauma(0.18);
      for (let i = 0; i < 8; i++) {
        this.spawnParticle(
          p.x + p.w * 0.5,
          p.y + p.h * 0.5,
          -p.facing * (120 + Math.random() * 140),
          (Math.random() - 0.5) * 90,
          5 + Math.random() * 4,
          0.28,
          p.activePowers.jiu_jitsu > 0 ? '#f43f5e' : '#c084fc',
          'circle',
          0
        );
      }
    }

    const chaiMult = p.activePowers.chai > 0 ? CHAI_SPEED_MULT : 1;
    const maxVx = MOVE_MAX_SPEED * chaiMult;

    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      if (Math.random() < 0.7) {
        this.spawnParticle(
          p.x + p.w * 0.5,
          p.y + p.h * 0.55,
          -p.vx * 0.15,
          (Math.random() - 0.5) * 40,
          6,
          0.22,
          p.activePowers.jiu_jitsu > 0 ? '#fb7185' : '#a855f7',
          'circle',
          0
        );
      }
    } else {
      if (moveAxis !== 0) {
        p.vx += moveAxis * MOVE_ACCEL * chaiMult * dt;
        if (Math.abs(p.vx) > maxVx) {
          p.vx = Math.sign(p.vx) * maxVx;
        }
      } else {
        // Responsive friction
        const friction = Math.exp(-12 * dt);
        p.vx *= friction;
        if (Math.abs(p.vx) < 4) p.vx = 0;
      }

      // Gravity
      p.vy += GRAVITY * dt;
    }

    // Voluntary Jump / Super Bounce / Air Boost
    const jumpBoostMult = p.activePowers.white_tshirt > 0 ? 1.14 : 1;
    if (p.jumpBufferTimer > 0) {
      if (p.coyoteTimer > 0) {
        p.jumpBufferTimer = 0;
        p.coyoteTimer = 0;
        p.vy = SUPER_JUMP_VY * jumpBoostMult;
        p.squashX = 0.82;
        p.squashY = 1.24;
        p.jumpCount += 1;
        this.airBoostAvailable = true;
        this.callbacks.onSound?.('jump');
        this.spawnJumpDust(p.x + p.w * 0.5, p.y + p.h);
        this.maybeTriggerOops();
      } else if (this.airBoostAvailable && p.dashTimer <= 0) {
        p.jumpBufferTimer = 0;
        this.airBoostAvailable = false;
        p.vy = AIR_BOOST_VY * jumpBoostMult;
        p.squashX = 0.84;
        p.squashY = 1.2;
        p.jumpCount += 1;
        this.callbacks.onSound?.('jump');
        this.spawnJumpDust(p.x + p.w * 0.5, p.y + p.h);
        this.maybeTriggerOops();
      }
    }

    // Variable jump cut when releasing jump early
    if (input.jumpJustReleased && p.vy < -280) {
      p.vy *= 0.62;
    }

    const prevBottom = p.y + p.h;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Clamp player within camera corridor
    const minX = this.cameraX + 16;
    if (p.x < minX) {
      p.x = minX;
      if (p.vx < 0) p.vx = 0;
    }
    if (this.bossArenaLocked) {
      const maxArenaX = this.cameraX + Math.min(this.viewW, 740) - p.w - 16;
      if (p.x > maxArenaX) {
        p.x = maxArenaX;
        if (p.vx > 0) p.vx = 0;
      }
    }

    // Platform collision & AUTO-BOUNCE
    p.grounded = false;
    if (p.vy >= 0) {
      const newBottom = p.y + p.h;
      for (const plat of this.platforms) {
        if (plat.crumbled) continue;
        const horizOverlap = p.x + p.w - 8 > plat.x && p.x + 8 < plat.x + plat.w;
        if (horizOverlap && prevBottom <= plat.y + 14 && newBottom >= plat.y) {
          p.y = plat.y - p.h;

          // If Alliance Bridge platform, track standTime & wobble
          if (plat.kind === 'alliance') {
            plat.standTime += 0.34;
            plat.wobble = 1;
            if (plat.standTime >= plat.maxStandTime) {
              plat.crumbled = true;
              plat.respawnTimer = 2.4;
              this.callbacks.onSound?.('crumble');
              this.spawnCrumbleParticles(plat);
            }
          }

          // Auto-bounce or buffered Super-bounce!
          const isSuper = p.jumpBufferTimer > 0;
          if (isSuper) {
            p.jumpBufferTimer = 0;
            p.vy = SUPER_JUMP_VY * jumpBoostMult;
            p.jumpCount += 1;
            this.callbacks.onSound?.('jump');
            this.maybeTriggerOops();
          } else {
            p.vy = BASE_AUTO_BOUNCE_VY * jumpBoostMult;
            this.callbacks.onSound?.('boing');
          }

          p.grounded = true;
          p.coyoteTimer = 0.12;
          this.airBoostAvailable = true;
          p.squashX = 1.24;
          p.squashY = 0.78;
          this.spawnJumpDust(p.x + p.w * 0.5, plat.y);
          break;
        }
      }
    }

    // Abyss recovery in Level 4 (Alliance Bridge)
    if (p.y > this.viewH + 30) {
      this.damagePlayer(1, 'Mind the Coalition Gap!');
      // Rescue bounce back up onto nearest platform or forward spot
      const safePlat = this.platforms.find((pl) => !pl.crumbled && pl.x + pl.w > this.cameraX + 40);
      if (safePlat) {
        p.x = safePlat.x + safePlat.w * 0.4;
        p.y = safePlat.y - p.h - 20;
      } else {
        p.y = this.groundY - 120;
      }
      p.vy = SUPER_JUMP_VY * 0.95;
      p.vx = 0;
    }

    // Exponentially damp squash/stretch back to (1, 1)
    const damp = Math.min(1, dt * 13);
    p.squashX += (1 - p.squashX) * damp;
    p.squashY += (1 - p.squashY) * damp;
  }

  private maybeTriggerOops(): void {
    const p = this.player;
    if (p.oopsCooldown > 0 || this.screen !== 'playing') return;
    // Skip oops right at the very beginning of run
    if (p.jumpCount < 2) return;

    const roll = this.forcedOopsRoll !== null ? this.forcedOopsRoll : Math.random();
    if (roll >= OOPS_PROBABILITY) return;

    const type = pickRandom(OOPS_TYPES);
    this.triggerOops(type);
  }

  triggerOops(type: OopsType): void {
    const p = this.player;
    this.oopsCount += 1;
    p.oopsCooldown = 7.5;
    p.expression = 'oops';
    p.expressionTimer = 1.6;
    this.slowMoTimer = 0.95;
    this.addTrauma(0.28);

    const meta = OOPS_CAPTIONS[type];
    const line = pickRandom(meta.lines);
    this.oopsBanner = {
      type,
      title: meta.title,
      caption: line,
      timer: 2.4,
      duration: 2.4,
    };

    this.callbacks.onSpeakSlot?.('oops', line);

    switch (type) {
      case 'shoelace': {
        p.tumbleTimer = 0.9;
        p.vy = Math.min(p.vy, -360);
        this.callbacks.onSound?.('groan');
        this.spawnFloatingText(p.x, p.y - 14, 'TRIPPED!', '#fbbf24');
        break;
      }
      case 'mic_drop': {
        this.callbacks.onSound?.('mic_screech');
        this.spawnFloatingText(p.x, p.y - 14, 'BEEP-SCREECH!', '#f472b6');
        this.spawnParticle(p.x + p.w * 0.5, p.y + p.h * 0.5, 0, 0, 12, 0.5, '#f472b6', 'ring', 0);
        break;
      }
      case 'wrong_signboard': {
        p.invertControlsTimer = 1.5;
        this.callbacks.onSound?.('groan');
        this.spawnFloatingText(p.x, p.y - 18, 'WRONG WAY?!', '#38bdf8');
        break;
      }
      case 'sneeze': {
        this.callbacks.onSound?.('groan');
        this.spawnFloatingText(p.x, p.y - 18, 'ACHOO!', '#f8fafc');
        // Scatter 3 coins around Rahul so he can re-collect them
        const dropCount = Math.min(3, Math.max(2, this.coinsCollected > 0 ? 3 : 2));
        for (let i = 0; i < dropCount; i++) {
          const angle = -Math.PI * 0.75 + i * (Math.PI * 0.25);
          this.coins.push({
            id: this.nextId++,
            x: p.x + p.w * 0.5,
            y: p.y + 10,
            vx: Math.cos(angle) * (150 + i * 30),
            vy: -280 - i * 35,
            r: 14,
            collected: false,
            bobPhase: i,
            fromSneeze: true,
          });
        }
        break;
      }
      case 'confetti_misfire': {
        p.vy = -690;
        p.tumbleTimer = 0.7;
        this.callbacks.onSound?.('cheer');
        this.spawnFloatingText(p.x, p.y - 16, 'BOOM CONFETTI!', '#34d399');
        const colors = ['#f43f5e', '#fbbf24', '#34d399', '#38bdf8', '#c084fc'];
        for (let i = 0; i < 20; i++) {
          this.spawnParticle(
            p.x + p.w * 0.5,
            p.y + p.h * 0.5,
            (Math.random() - 0.5) * 320,
            -120 - Math.random() * 280,
            6 + Math.random() * 4,
            0.9,
            colors[i % colors.length],
            'rect',
            450
          );
        }
        break;
      }
    }
  }

  private updatePlatforms(dt: number): void {
    for (const plat of this.platforms) {
      if (plat.crumbled) {
        plat.respawnTimer -= dt;
        if (plat.respawnTimer <= 0) {
          plat.crumbled = false;
          plat.standTime = 0;
          plat.wobble = 0;
        }
        continue;
      }
      if (plat.oscAmpX !== 0 || plat.oscAmpY !== 0) {
        plat.oscPhase += plat.oscSpeed * dt;
        plat.x = plat.baseX + Math.sin(plat.oscPhase) * plat.oscAmpX;
        plat.y = plat.baseY + Math.cos(plat.oscPhase * 0.9) * plat.oscAmpY;
      }
      if (plat.wobble > 0) {
        plat.wobble = Math.max(0, plat.wobble - dt * 2.2);
      }
    }
  }

  private updateObstacles(dt: number): void {
    const p = this.player;
    const isJiuJitsuDashing = p.dashTimer > 0 && p.activePowers.jiu_jitsu > 0;

    for (const obs of this.obstacles) {
      if (obs.broken) {
        obs.koTimer += dt;
        obs.x += obs.vx * dt;
        obs.y += obs.koVy * dt;
        obs.koVy += GRAVITY * 0.8 * dt;
        obs.koRot += 9 * dt;
        continue;
      }

      if (obs.telegraphTimer > 0) {
        obs.telegraphTimer = Math.max(0, obs.telegraphTimer - dt);
      }

      switch (obs.kind) {
        case 'selfie_crowd': {
          // Run toward player when within range
          const dist = Math.abs(obs.x - p.x);
          if (dist < 320) {
            const dir = p.x < obs.x ? -1 : 1;
            obs.vx = dir * 92;
          }
          obs.x += obs.vx * dt;
          obs.phase += dt * 7;
          break;
        }
        case 'walkout_door': {
          if (obs.telegraphTimer <= 0) {
            obs.phase += dt * 2.2;
            const prevClosed = obs.closedAmount;
            obs.closedAmount = (Math.sin(obs.phase) + 1) * 0.5;
            if (prevClosed < 0.85 && obs.closedAmount >= 0.85 && Math.abs(obs.x - p.x) < 350) {
              this.callbacks.onSound?.('door_slam');
            }
          }
          break;
        }
        case 'mic_shockwave': {
          if (obs.telegraphTimer <= 0) {
            if (obs.radius === 10) {
              if (Math.abs(obs.x - p.x) < 360) {
                this.callbacks.onSound?.('mic_screech');
              }
            }
            obs.radius += 115 * dt;
            if (obs.radius > obs.maxRadius) {
              obs.radius = 10;
              obs.telegraphTimer = 1.1;
            }
          }
          break;
        }
        case 'flying_mic': {
          if (obs.telegraphTimer <= 0) {
            obs.x += obs.vx * dt;
            obs.phase += dt * 5;
            obs.y += Math.sin(obs.phase) * 35 * dt;
          }
          break;
        }
        case 'gotcha_bubble': {
          obs.x += obs.vx * dt;
          obs.phase += dt * 3;
          obs.y += Math.sin(obs.phase) * 45 * dt;
          break;
        }
        case 'evm_number': {
          obs.x += obs.vx * dt;
          obs.y += obs.vy * dt;
          obs.vy += 260 * dt;
          if (obs.y + obs.h > this.groundY) {
            obs.y = this.groundY - obs.h;
            obs.vy = -Math.abs(obs.vy) * 0.72;
          }
          obs.phase += dt * 6;
          break;
        }
      }

      // Collision check with Player
      let hit = false;
      if (obs.kind === 'mic_shockwave') {
        if (obs.telegraphTimer <= 0 && obs.radius > 22) {
          const cx = p.x + p.w * 0.5;
          const cy = p.y + p.h * 0.5;
          const dist = Math.hypot(cx - (obs.x + obs.w * 0.5), cy - (obs.y + 8));
          if (Math.abs(dist - obs.radius) < 20) {
            hit = true;
          }
        }
      } else if (obs.kind === 'walkout_door') {
        if (obs.closedAmount > 0.35) {
          hit = this.rectsOverlap(p.x + 6, p.y + 6, p.w - 12, p.h - 10, obs.x, obs.y, obs.w, obs.h * obs.closedAmount);
        }
      } else {
        hit = this.rectsOverlap(p.x + 6, p.y + 6, p.w - 12, p.h - 10, obs.x + 4, obs.y + 4, obs.w - 8, obs.h - 8);
      }

      if (hit) {
        if (isJiuJitsuDashing) {
          this.breakObstacle(obs);
        } else if (obs.kind === 'selfie_crowd' && p.vy > 40 && p.y + p.h - obs.y < 26) {
          // Bouncing cleanly on top of selfie crowd clears them!
          p.vy = SUPER_JUMP_VY * 0.85;
          this.breakObstacle(obs);
        } else if (p.dashTimer <= 0) {
          this.damagePlayer(1, obs.label || 'Ouch!');
          if (obs.kind === 'gotcha_bubble' || obs.kind === 'evm_number' || obs.kind === 'flying_mic') {
            this.breakObstacle(obs, false);
          }
        }
      }
    }
  }

  private breakObstacle(obs: Obstacle, awardPoints = true): void {
    obs.broken = true;
    obs.koTimer = 0;
    obs.vx = 180;
    obs.koVy = -320;
    if (awardPoints) {
      this.obstaclesBroken += 1;
      this.hitstopTimer = 0.045;
      this.addTrauma(0.32);
      const pts = 75 * this.combo;
      this.addScore(pts);
      this.bumpCombo();
      this.callbacks.onSound?.('boss_hit');
      this.spawnFloatingText(obs.x, obs.y - 10, `SMASH +${pts}`, '#fb7185');
    }
    for (let i = 0; i < 12; i++) {
      this.spawnParticle(
        obs.x + obs.w * 0.5,
        obs.y + obs.h * 0.5,
        (Math.random() - 0.5) * 260,
        -80 - Math.random() * 200,
        5 + Math.random() * 4,
        0.5,
        '#f43f5e',
        'rect',
        500
      );
    }
  }

  private updateCoins(dt: number): void {
    const p = this.player;
    const magnetRange = p.activePowers.chai > 0 ? 115 : 48;

    for (const c of this.coins) {
      if (c.collected) continue;
      c.bobPhase += dt * 4.5;

      if (c.fromSneeze) {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += GRAVITY * 0.7 * dt;
        if (c.y + c.r > this.groundY) {
          c.y = this.groundY - c.r;
          c.vy = -Math.abs(c.vy) * 0.55;
          c.vx *= 0.8;
        }
      }

      const px = p.x + p.w * 0.5;
      const py = p.y + p.h * 0.5;
      const dx = px - c.x;
      const dy = py - c.y;
      const dist = Math.hypot(dx, dy);

      if (dist < magnetRange && dist > 1) {
        c.x += (dx / dist) * 340 * dt;
        c.y += (dy / dist) * 340 * dt;
      }

      if (dist < c.r + 24) {
        c.collected = true;
        this.coinsCollected += 1;
        this.bumpCombo();
        const pts = 25 * this.combo;
        this.addScore(pts);
        this.callbacks.onSound?.('coin', this.combo);
        this.spawnFloatingText(c.x, c.y - 12, `+${pts}`, '#fbbf24');
        for (let i = 0; i < 6; i++) {
          this.spawnParticle(
            c.x,
            c.y,
            (Math.random() - 0.5) * 180,
            (Math.random() - 0.5) * 180,
            4,
            0.38,
            '#fbbf24',
            'star',
            200
          );
        }
      }
    }
  }

  private updatePowerUps(dt: number): void {
    const p = this.player;
    const px = p.x + p.w * 0.5;
    const py = p.y + p.h * 0.5;

    for (const pu of this.powerUps) {
      if (pu.collected) continue;
      pu.bobPhase += dt * 3.5;
      const dist = Math.hypot(px - pu.x, py - pu.y);
      if (dist < pu.r + 26) {
        pu.collected = true;
        const info = POWERUP_INFO[pu.type];
        p.activePowers[pu.type] = info.duration;
        if (pu.type === 'laptop') {
          p.hasLaptopShield = true;
        }
        if (pu.type === 'white_tshirt') {
          p.hasWinterShield = true;
        }
        p.expression = 'hurrah';
        p.expressionTimer = 1.1;
        this.addScore(100);
        this.callbacks.onSound?.('powerup');
        this.callbacks.onSpeakSlot?.('powerup', `${info.label}! ${info.effect}`);
        this.spawnFloatingText(pu.x, pu.y - 16, info.label.toUpperCase(), info.color);

        for (let i = 0; i < 14; i++) {
          this.spawnParticle(
            pu.x,
            pu.y,
            (Math.random() - 0.5) * 240,
            (Math.random() - 0.5) * 240,
            5,
            0.5,
            info.color,
            'circle',
            100
          );
        }
      }
    }
  }

  private updateBoss(dt: number): void {
    const b = this.boss;
    if (!b.active) return;

    if (b.defeated) {
      b.defeatTimer += dt;
      if (Math.random() < 0.45) {
        const colors = ['#fbbf24', '#34d399', '#f472b6', '#38bdf8'];
        this.spawnParticle(
          b.x + Math.random() * b.w,
          b.y + Math.random() * b.h,
          (Math.random() - 0.5) * 300,
          -150 - Math.random() * 200,
          7,
          0.9,
          colors[Math.floor(Math.random() * colors.length)],
          'rect',
          400
        );
      }
      if (b.defeatTimer >= 1.1 && this.screen === 'playing') {
        this.finishRun(true);
      }
      return;
    }

    b.hitFlash = Math.max(0, b.hitFlash - dt);
    b.phase = b.hp <= b.maxHp * 0.5 ? 2 : 1;

    if (b.reelSpinTimer > 0) {
      b.reelSpinTimer -= dt;
      const pool = ['272', 'NOTA', 'LEAD', 'TIE!', 'SWING', 'WAVE', 'EVM'];
      b.reelValues = [
        pool[Math.floor(Math.random() * pool.length)],
        pool[Math.floor(Math.random() * pool.length)],
        pool[Math.floor(Math.random() * pool.length)],
      ];
    }

    if (b.telegraphTimer > 0) {
      b.telegraphTimer -= dt;
      if (b.telegraphTimer <= 0) {
        this.fireBossAttack();
      }
    } else {
      b.attackCooldown -= dt * (b.phase === 2 ? 1.35 : 1);
      if (b.attackCooldown <= 0) {
        const patterns: ('spread' | 'barrage' | 'slam')[] = ['spread', 'barrage', 'slam'];
        b.pendingPattern = patterns[Math.floor(Math.random() * patterns.length)];
        b.telegraphTimer = 0.65;
        b.reelSpinTimer = 0.65;
        b.attackCooldown = b.phase === 2 ? 1.5 : 2.1;
      }
    }

    // Check player hitting the Boss
    const p = this.player;
    const isTopStomp =
      p.vy > 0 &&
      p.x + p.w > b.x + 8 &&
      p.x < b.x + b.w - 8 &&
      p.y + p.h >= b.y - 6 &&
      p.y + p.h <= b.y + 42;

    const isDashStrike =
      p.dashTimer > 0 &&
      this.rectsOverlap(p.x, p.y, p.w, p.h, b.x - 6, b.y, b.w + 12, b.h);

    if (isTopStomp || isDashStrike) {
      const dmg = p.activePowers.jiu_jitsu > 0 ? 2 : 1;
      this.damageBoss(dmg);
      if (isTopStomp) {
        p.vy = SUPER_JUMP_VY * 0.92;
        p.vx = -210;
      } else {
        p.dashTimer = 0;
        p.vx = -260;
        p.vy = -340;
      }
      p.invulnTimer = 0.45;
    } else if (
      p.invulnTimer <= 0 &&
      this.rectsOverlap(p.x + 6, p.y + 6, p.w - 12, p.h - 12, b.x + 10, b.y + 34, b.w - 16, b.h - 34)
    ) {
      this.damagePlayer(1, 'EVM Shock!');
      p.vx = -280;
      p.vy = -360;
    }
  }

  private fireBossAttack(): void {
    const b = this.boss;
    const labels = ['+272', '-40', 'EXIT POLL', 'RECOUNT!', 'NOTA!'];
    if (b.pendingPattern === 'spread') {
      for (let i = 0; i < 3; i++) {
        this.obstacles.push({
          id: this.nextId++,
          kind: 'evm_number',
          x: b.x - 20,
          y: b.y + 42 + i * 26,
          w: 58,
          h: 32,
          vx: -210 - i * 35,
          vy: -140 - i * 60,
          label: labels[(i + Math.floor(Math.random() * 5)) % labels.length],
          telegraphTimer: 0,
          activeTimer: 0,
          phase: 0,
          radius: 0,
          maxRadius: 0,
          closedAmount: 0,
          broken: false,
          koTimer: 0,
          koVy: 0,
          koRot: 0,
        });
      }
    } else if (b.pendingPattern === 'barrage') {
      for (let i = 0; i < 2; i++) {
        this.obstacles.push({
          id: this.nextId++,
          kind: 'evm_number',
          x: b.x - 20,
          y: this.groundY - 58 - i * 85,
          w: 66,
          h: 34,
          vx: -275,
          vy: -40,
          label: pickRandom(labels),
          telegraphTimer: 0,
          activeTimer: 0,
          phase: 0,
          radius: 0,
          maxRadius: 0,
          closedAmount: 0,
          broken: false,
          koTimer: 0,
          koVy: 0,
          koRot: 0,
        });
      }
    } else {
      // Slam shockwave from boss base
      this.obstacles.push({
        id: this.nextId++,
        kind: 'mic_shockwave',
        x: b.x,
        y: this.groundY - 24,
        w: 24,
        h: 24,
        vx: 0,
        vy: 0,
        telegraphTimer: 0.25,
        activeTimer: 0,
        phase: 0,
        radius: 14,
        maxRadius: 210,
        closedAmount: 0,
        broken: false,
        koTimer: 0,
        koVy: 0,
        koRot: 0,
      });
    }
  }

  damageBoss(amount: number): void {
    const b = this.boss;
    if (!b.active || b.defeated) return;
    b.hp = Math.max(0, b.hp - amount);
    b.hitFlash = 0.16;
    this.hitstopTimer = 0.055;
    this.addTrauma(0.42);
    this.addScore(150 * amount);
    this.callbacks.onSound?.('boss_hit');
    this.spawnFloatingText(b.x + b.w * 0.5, b.y - 12, `-${amount} EVM!`, '#a78bfa');

    if (b.hp <= 0) {
      b.defeated = true;
      b.defeatTimer = 0;
      this.addScore(1000);
      this.callbacks.onSound?.('victory');
      this.callbacks.onSound?.('cheer');
    }
  }

  damagePlayer(amount: number, reason: string): void {
    const p = this.player;
    if (p.invulnTimer > 0 || this.screen !== 'playing') return;

    // Laptop shield absorbs 1 hit cleanly!
    if (p.hasLaptopShield) {
      p.hasLaptopShield = false;
      p.activePowers.laptop = 0;
      p.invulnTimer = 1.1;
      this.hitstopTimer = 0.04;
      this.addTrauma(0.25);
      this.callbacks.onSound?.('boss_hit');
      this.spawnFloatingText(p.x, p.y - 18, 'LAPTOP BLOCKED!', '#38bdf8');
      return;
    }

    // White T-Shirt winter shield also absorbs 1 hit
    if (p.hasWinterShield) {
      p.hasWinterShield = false;
      p.invulnTimer = 1.0;
      this.hitstopTimer = 0.04;
      this.addTrauma(0.22);
      this.callbacks.onSound?.('boing');
      this.spawnFloatingText(p.x, p.y - 18, 'T-SHIRT IMMUNITY!', '#f8fafc');
      return;
    }

    p.hp = Math.max(0, p.hp - amount);
    p.invulnTimer = 1.25;
    p.hitFlash = 0.25;
    p.expression = 'oops';
    p.expressionTimer = 0.9;
    this.combo = 1;
    this.comboTimer = 0;
    this.hitstopTimer = 0.05;
    this.addTrauma(0.45);
    this.callbacks.onSound?.('groan');
    this.spawnFloatingText(p.x, p.y - 18, reason, '#f43f5e');

    for (let i = 0; i < 14; i++) {
      this.spawnParticle(
        p.x + p.w * 0.5,
        p.y + p.h * 0.5,
        (Math.random() - 0.5) * 240,
        -90 - Math.random() * 190,
        5,
        0.45,
        '#f43f5e',
        'circle',
        400
      );
    }

    if (p.hp <= 0) {
      this.finishRun(false);
    }
  }

  private finishRun(victory: boolean): void {
    this.victory = victory;
    this.screen = 'gameover';
    if (this.score >= this.highScore && this.score > 0) {
      this.highScore = this.score;
      this.callbacks.onHighScore?.(this.highScore);
    }
    this.endLine = victory ? pickRandom(VICTORY_LINES) : pickRandom(GAME_OVER_LINES);
    if (victory) {
      this.callbacks.onSpeakSlot?.('victory', this.endLine);
    } else {
      this.callbacks.onSound?.('sad_trombone');
      this.callbacks.onSpeakSlot?.('gameover', this.endLine);
    }
  }

  private updateCameraAndProgression(dt: number): void {
    const p = this.player;
    if (!this.bossArenaLocked) {
      const targetCamX = Math.max(this.cameraX, p.x - this.viewW * 0.34);
      const dx = targetCamX - this.cameraX;
      this.cameraX = targetCamX;
      this.levelDistance += dx + Math.max(0, p.vx) * dt * 0.15;

      // Also reward steady survival bounce progress subtly
      if (dx > 0) {
        this.addScore(Math.floor(dx * 0.18));
      }

      this.generateChunksUpTo(this.cameraX + this.viewW + 850);
      this.pruneBehindCamera();

      // Advance level when target distance is reached
      const meta = LEVELS[this.level];
      if (this.level < 5 && this.levelDistance >= meta.targetDistance) {
        const nextLevel = (this.level + 1) as LevelId;
        this.addScore(250);
        this.callbacks.onSound?.('cheer');
        this.initLevel(nextLevel, false);
      }
    } else {
      this.cameraX = this.bossArenaStartX;
    }
  }

  private pruneBehindCamera(): void {
    const cutoff = this.cameraX - 420;
    this.platforms = this.platforms.filter((pl) => pl.x + pl.w > cutoff);
    this.obstacles = this.obstacles.filter((o) => o.x + o.w > cutoff && o.koTimer < 1.5);
    this.coins = this.coins.filter((c) => !c.collected && c.x + c.r > cutoff);
    this.powerUps = this.powerUps.filter((pu) => !pu.collected && pu.x + pu.r > cutoff);
  }

  private updateParticles(dt: number): void {
    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        pt.active = false;
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
      pt.rot += pt.vRot * dt;
      pt.alpha = Math.max(0, 1 - pt.life / pt.maxLife);
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (const ft of this.floatingTexts) {
      if (!ft.active) continue;
      ft.life += dt;
      if (ft.life >= ft.maxLife) {
        ft.active = false;
        continue;
      }
      ft.y += ft.vy * dt;
    }
  }

  private spawnJumpDust(x: number, y: number): void {
    for (let i = 0; i < 4; i++) {
      this.spawnParticle(
        x + (Math.random() - 0.5) * 20,
        y - 2,
        (Math.random() - 0.5) * 90,
        -25 - Math.random() * 45,
        4 + Math.random() * 3,
        0.32,
        '#c4b5fd',
        'circle',
        40
      );
    }
  }

  private spawnCrumbleParticles(plat: Platform): void {
    for (let i = 0; i < 10; i++) {
      this.spawnParticle(
        plat.x + Math.random() * plat.w,
        plat.y + 8,
        (Math.random() - 0.5) * 140,
        -60 - Math.random() * 90,
        6,
        0.55,
        '#f472b6',
        'rect',
        550
      );
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
    shape: Particle['shape'],
    gravity: number
  ): void {
    const pt = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    pt.active = true;
    pt.x = x;
    pt.y = y;
    pt.vx = vx;
    pt.vy = vy;
    pt.size = size;
    pt.alpha = 1;
    pt.life = 0;
    pt.maxLife = maxLife;
    pt.color = color;
    pt.shape = shape;
    pt.rot = Math.random() * Math.PI * 2;
    pt.vRot = (Math.random() - 0.5) * 10;
    pt.gravity = gravity;
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    const ft = this.floatingTexts[this.textCursor];
    this.textCursor = (this.textCursor + 1) % FLOATING_TEXT_POOL_SIZE;
    ft.active = true;
    ft.x = x;
    ft.y = y;
    ft.vy = -52;
    ft.text = text;
    ft.color = color;
    ft.life = 0;
    ft.maxLife = 0.85;
    ft.scale = 1;
  }

  private bumpCombo(): void {
    this.combo = Math.min(5, this.combo + 1);
    this.comboTimer = 3.2;
  }

  private addScore(points: number): void {
    if (points <= 0) return;
    this.score += Math.round(points);
    if (this.score > this.highScore) {
      this.highScore = this.score;
    }
  }

  private addTrauma(amount: number): void {
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount);
  }

  private rectsOverlap(
    ax: number,
    ay: number,
    aw: number,
    ah: number,
    bx: number,
    by: number,
    bw: number,
    bh: number
  ): boolean {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  getHudSnapshot(): HudSnapshot {
    const meta = LEVELS[this.level];
    const progress =
      this.level === 5
        ? Math.max(0, Math.min(1, 1 - this.boss.hp / this.boss.maxHp))
        : Math.max(0, Math.min(1, this.levelDistance / meta.targetDistance));

    const cooldownTotal = this.player.activePowers.jiu_jitsu > 0 ? DASH_COOLDOWN * 0.5 : DASH_COOLDOWN;
    const dashReadyRatio =
      this.player.dashCooldown <= 0 ? 1 : Math.max(0, 1 - this.player.dashCooldown / cooldownTotal);

    return {
      screen: this.screen,
      victory: this.victory,
      score: Math.round(this.score),
      highScore: Math.round(this.highScore),
      coins: this.coinsCollected,
      combo: this.combo,
      comboTimer: this.comboTimer,
      level: this.level,
      levelName: meta.name,
      levelProgress: progress,
      highestUnlockedLevel: this.highestUnlockedLevel,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      dashReadyRatio,
      hasLaptopShield: this.player.hasLaptopShield,
      hasWinterShield: this.player.hasWinterShield,
      activePowers: { ...this.player.activePowers },
      bossHp: this.boss.hp,
      bossMaxHp: this.boss.maxHp,
      bossActive: this.boss.active,
      oopsBanner: this.oopsBanner ? { ...this.oopsBanner } : null,
      levelBanner: this.levelBanner ? { ...this.levelBanner } : null,
      endLine: this.endLine,
      oopsCount: this.oopsCount,
      obstaclesBroken: this.obstaclesBroken,
    };
  }
}
