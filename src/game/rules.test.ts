import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acquireAttackToken,
  calculateScore,
  clampDt,
  createEmptyInput,
  createEnemy,
  createInitialState,
  damageEnemy,
  damagePlayer,
  resetRunState,
  resolveProjectileParries,
  startAttack,
  startDash,
  stepSimulation,
  triggerTempest,
} from './rules';
import { GROUND_Y, MAX_ATTACK_TOKENS, MAX_WAVES } from './types';

test('clampDt caps runaway frame delta to protect collision integrity', () => {
  assert.equal(clampDt(0.5), 0.05);
  assert.equal(clampDt(0.016), 0.016);
  assert.equal(clampDt(-1), 0);
  assert.equal(clampDt(Number.NaN), 0);
});

test('scoring scales cleanly with combo multiplier', () => {
  assert.equal(calculateScore(100, 0), 100);
  assert.equal(calculateScore(100, 3), 125);
  assert.equal(calculateScore(100, 6), 150);
  assert.equal(calculateScore(100, 40), 400);
});

test('player jump, coyote time, and platform bounds behave deterministically', () => {
  const state = createInitialState();
  resetRunState(state, 'playing');

  const input = createEmptyInput();
  input.jumpJustPressed = true;
  input.jumpHeld = true;
  stepSimulation(state, input, 0.016);

  assert.equal(state.player.grounded, false);
  assert.ok(state.player.vy < 0, 'player should gain upward velocity on jump');

  // Survive several seconds of idle simulation without crashing or tunneling below ground
  const idle = createEmptyInput();
  for (let i = 0; i < 180; i++) {
    stepSimulation(state, idle, 0.016);
  }
  assert.ok(state.player.y <= GROUND_Y, 'player must not fall through shrine floor');
  assert.equal(state.player.grounded, true);
});

test('3-hit katana combo cycles windup -> active -> recovery and increments step', () => {
  const state = createInitialState();
  resetRunState(state, 'playing');

  assert.equal(startAttack(state), true);
  assert.equal(state.player.comboStep, 0);
  assert.equal(state.player.attackPhase, 'windup');

  // Advance through windup and active frames into recovery
  for (let i = 0; i < 14; i++) {
    stepSimulation(state, createEmptyInput(), 0.016);
  }
  assert.equal(state.player.attackPhase, 'recovery');

  assert.equal(startAttack(state), true);
  assert.equal(state.player.comboStep, 1);

  for (let i = 0; i < 15; i++) {
    stepSimulation(state, createEmptyInput(), 0.016);
  }
  assert.equal(startAttack(state), true);
  assert.equal(state.player.comboStep, 2);
});

test('parrying an enemy projectile flips ownership, grants spirit, and awards score', () => {
  const state = createInitialState();
  resetRunState(state, 'playing');
  state.player.spirit = 0;
  state.projectiles.push({
    id: 99,
    owner: 'enemy',
    kind: 'orb',
    x: state.player.x + 20,
    y: state.player.y - 16,
    vx: -120,
    vy: 0,
    radius: 6,
    damage: 1,
    life: 2,
    parried: false,
  });

  const parried = resolveProjectileParries(state, {
    x: state.player.x - 4,
    y: state.player.y - 30,
    w: 42,
    h: 32,
  });

  assert.equal(parried, 1);
  assert.equal(state.projectiles[0].owner, 'player');
  assert.ok(state.projectiles[0].vx > 0, 'parried orb should reverse direction');
  assert.equal(state.parries, 1);
  assert.ok(state.player.spirit > 0);
  assert.ok(state.score > 0);
});

test('attack token pool caps simultaneous non-boss attackers', () => {
  const state = createInitialState();
  resetRunState(state, 'playing');
  const enemies = Array.from({ length: 5 }, (_, idx) => createEnemy(state, 'tanuki', 300 + idx * 30, GROUND_Y));
  state.enemies = enemies;

  let acquired = 0;
  for (const e of enemies) {
    if (acquireAttackToken(e, state.enemies)) acquired++;
  }
  assert.equal(acquired, MAX_ATTACK_TOKENS);
});

test('dash grants invulnerability and respects cooldown', () => {
  const state = createInitialState();
  resetRunState(state, 'playing');

  assert.equal(startDash(state, 1), true);
  assert.ok(state.player.dashTimer > 0);
  assert.ok(state.player.invulnTimer > 0);
  assert.equal(startDash(state, 1), false, 'dash must respect cooldown while active');
});

test('Sakura Tempest consumes 100 spirit and damages nearby enemies', () => {
  const state = createInitialState();
  resetRunState(state, 'playing');
  state.player.spirit = 100;
  const enemy = createEnemy(state, 'tanuki', state.player.x + 28, GROUND_Y);
  state.enemies.push(enemy);
  const initialHp = enemy.hp;

  assert.equal(triggerTempest(state), true);
  assert.equal(state.player.spirit, 0);

  // Clear hitstop and let pulse execute
  state.hitstopTimer = 0;
  stepSimulation(state, createEmptyInput(), 0.016);
  assert.ok(enemy.hp < initialHp, 'Tempest should damage nearby enemies');
});

test('defeat and victory conditions are genuinely reachable', () => {
  // Reachable defeat (no hidden HP floor)
  const defeatState = createInitialState();
  resetRunState(defeatState, 'playing');
  while (defeatState.player.hp > 0) {
    defeatState.player.invulnTimer = 0;
    damagePlayer(defeatState, 2, defeatState.player.x + 20);
  }
  assert.equal(defeatState.player.hp, 0);
  assert.equal(defeatState.pendingOutcome, 'gameover');

  defeatState.hitstopTimer = 0;
  for (let i = 0; i < 40; i++) {
    stepSimulation(defeatState, createEmptyInput(), 0.02);
  }
  assert.equal(defeatState.mode, 'gameover');

  // Reachable victory on clearing wave 5 boss
  const winState = createInitialState();
  resetRunState(winState, 'playing');
  winState.wave = MAX_WAVES;
  winState.enemiesRemainingToSpawn = [];
  const boss = createEnemy(winState, 'boss', winState.player.x + 40, GROUND_Y);
  winState.enemies = [boss];
  damageEnemy(winState, boss, boss.hp, 0, 0, true);
  assert.equal(boss.state, 'ko');

  winState.hitstopTimer = 0;
  for (let i = 0; i < 90; i++) {
    stepSimulation(winState, createEmptyInput(), 0.02);
  }
  assert.equal(winState.mode, 'victory');
});
