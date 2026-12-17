import test from 'node:test';
import assert from 'node:assert/strict';
import { BounceGameEngine, BASE_AUTO_BOUNCE_VY, SUPER_JUMP_VY } from './engine';
import type { InputState } from './types';

const idleInput: InputState = {
  left: false,
  right: false,
  jumpHeld: false,
  jumpJustPressed: false,
  jumpJustReleased: false,
  dashJustPressed: false,
};

test('game boots in title state and survives initial seconds without input', () => {
  const engine = new BounceGameEngine();
  assert.equal(engine.screen, 'title');

  engine.startRun(1);
  assert.equal(engine.screen, 'playing');

  // Simulate 3 seconds with zero player input
  for (let i = 0; i < 180; i++) {
    engine.update(1 / 60, idleInput);
  }

  assert.equal(engine.screen, 'playing');
  assert.equal(engine.player.hp, 4);
});

test('auto-bounces on ground contact and super-jumps when JUMP pressed', () => {
  const engine = new BounceGameEngine();
  engine.startRun(1);

  // Place player just above ground falling down
  engine.player.y = engine.groundY - engine.player.h - 2;
  engine.player.vy = 180;
  engine.update(1 / 30, idleInput);

  assert.equal(engine.player.grounded, true);
  assert.equal(engine.player.vy, BASE_AUTO_BOUNCE_VY);

  // Now press jump with coyote time active
  engine.setForcedOopsRoll(0.99); // prevent random oops
  engine.update(1 / 60, {
    ...idleInput,
    jumpHeld: true,
    jumpJustPressed: true,
  });

  assert.equal(engine.player.vy, SUPER_JUMP_VY);
});

test('dash moves player rapidly and Jiu-Jitsu Dash breaks obstacles', () => {
  const engine = new BounceGameEngine();
  engine.startRun(1);
  engine.player.activePowers.jiu_jitsu = 6;
  engine.player.x = 200;
  engine.player.y = engine.groundY - 52;

  engine.obstacles.push({
    id: 999,
    kind: 'selfie_crowd',
    x: 245,
    y: engine.groundY - 52,
    w: 44,
    h: 52,
    vx: 0,
    vy: 0,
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

  engine.update(1 / 60, { ...idleInput, dashJustPressed: true });
  for (let i = 0; i < 6; i++) {
    engine.update(1 / 60, idleInput);
  }

  const targetObs = engine.obstacles.find((o) => o.id === 999)!;
  assert.equal(targetObs.broken, true);
  assert.equal(engine.obstaclesBroken, 1);
  assert.ok(engine.score >= 75);
});

test('oops moment triggers slow-mo banner and sneeze spawns collectible coins', () => {
  const engine = new BounceGameEngine();
  engine.startRun(1);
  engine.triggerOops('sneeze');

  assert.equal(engine.oopsCount, 1);
  assert.ok(engine.slowMoTimer > 0);
  assert.ok(engine.oopsBanner !== null);
  assert.equal(engine.oopsBanner?.type, 'sneeze');
  const sneezeCoins = engine.coins.filter((c) => c.fromSneeze);
  assert.ok(sneezeCoins.length >= 2);
});

test('laptop shield absorbs 1 hazard hit without losing HP', () => {
  const engine = new BounceGameEngine();
  engine.startRun(1);
  engine.player.hasLaptopShield = true;
  engine.player.activePowers.laptop = 10;

  engine.damagePlayer(1, 'Gotcha!');
  assert.equal(engine.player.hp, 4);
  assert.equal(engine.player.hasLaptopShield, false);

  // Next hit after invuln clears reduces HP
  engine.player.invulnTimer = 0;
  engine.damagePlayer(1, 'Gotcha!');
  assert.equal(engine.player.hp, 3);
});

test('alliance bridge platforms crumble after repeated landings and respawn later', () => {
  const engine = new BounceGameEngine();
  engine.startRun(4);
  const alliancePlat = engine.platforms.find((p) => p.kind === 'alliance');
  assert.ok(alliancePlat);

  for (let i = 0; i < 5; i++) {
    engine.player.x = alliancePlat.x + 20;
    engine.player.y = alliancePlat.y - engine.player.h - 2;
    engine.player.vy = 180;
    engine.update(1 / 30, idleInput);
  }

  assert.equal(alliancePlat.crumbled, true);
  assert.ok(alliancePlat.respawnTimer > 0);
});

test('level 5 EVM boss takes damage and triggers victory at 0 HP', () => {
  let savedHighScore = 0;
  const engine = new BounceGameEngine({
    onHighScore: (s) => {
      savedHighScore = s;
    },
  });
  engine.startRun(5);

  assert.equal(engine.boss.active, true);
  assert.equal(engine.boss.hp, 12);

  engine.damageBoss(12);
  assert.equal(engine.boss.hp, 0);
  assert.equal(engine.boss.defeated, true);

  // Advance past defeat celebration timer
  for (let i = 0; i < 80; i++) {
    engine.update(1 / 60, idleInput);
  }

  assert.equal(engine.screen, 'gameover');
  assert.equal(engine.victory, true);
  assert.ok(savedHighScore >= 1000);
});
