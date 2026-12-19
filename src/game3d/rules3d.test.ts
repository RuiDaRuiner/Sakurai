import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acquireAttackToken,
  calculateScore,
  clampDt,
  createEmptyInput3D,
  createEnemy3D,
  createInitialState3D,
  damageEnemy3D,
  damagePlayer3D,
  resetRunState3D,
  resolveArcHitsAndParries,
  startAttack3D,
  startDash3D,
  stepSimulation3D,
  triggerTempest3D,
} from './rules3d';
import { ARENA_RADIUS, MAX_ATTACK_TOKENS, MAX_WAVES } from './types3d';

test('clampDt caps delta to prevent tunneling', () => {
  assert.equal(clampDt(1.0), 0.05);
  assert.equal(clampDt(0.016), 0.016);
  assert.equal(clampDt(-0.2), 0);
});

test('3D movement stays clamped inside the shrine courtyard perimeter', () => {
  const state = createInitialState3D();
  resetRunState3D(state, 'playing');
  const input = createEmptyInput3D();
  input.moveX = 1;
  for (let i = 0; i < 160; i++) {
    stepSimulation3D(state, input, 0.02);
  }
  assert.ok(Math.hypot(state.player.x, state.player.z) <= ARENA_RADIUS);
});

test('3-hit 3D hack-and-slash combo cycles and hits enemies inside arc', () => {
  const state = createInitialState3D();
  resetRunState3D(state, 'playing');
  const enemy = createEnemy3D(state, 'tanuki', state.player.x, state.player.z - 2.0);
  state.enemies = [enemy];
  const hp0 = enemy.hp;

  assert.equal(startAttack3D(state), true);
  assert.equal(state.player.comboStep, 0);

  for (let i = 0; i < 14; i++) {
    stepSimulation3D(state, createEmptyInput3D(), 0.016);
  }
  assert.ok(enemy.hp < hp0, 'slash 1 should damage enemy in front');

  assert.equal(startAttack3D(state), true);
  assert.equal(state.player.comboStep, 1);
  for (let i = 0; i < 16; i++) {
    stepSimulation3D(state, createEmptyInput3D(), 0.016);
  }
  assert.equal(startAttack3D(state, true), true);
  assert.equal(state.player.comboStep, 2);
});

test('parrying a 3D projectile reverses velocity and awards spirit + combo', () => {
  const state = createInitialState3D();
  resetRunState3D(state, 'playing');
  state.player.spirit = 0;
  state.projectiles.push({
    id: 50,
    owner: 'enemy',
    kind: 'orb',
    x: state.player.x,
    y: 1.0,
    z: state.player.z - 1.6,
    vx: 0,
    vy: 0,
    vz: 6,
    radius: 0.4,
    damage: 1,
    life: 2,
    parried: false,
  });

  resolveArcHitsAndParries(state, state.player.x, state.player.z, 0, -1, 3.2, Math.PI, 24, 5, false, []);
  assert.equal(state.projectiles[0].owner, 'player');
  assert.ok(state.projectiles[0].vz < 0, 'parried orb should fly back toward enemies');
  assert.equal(state.parries, 1);
  assert.ok(state.player.spirit > 0);
});

test('attack token pool limits simultaneous non-boss attackers', () => {
  const state = createInitialState3D();
  resetRunState3D(state, 'playing');
  const list = Array.from({ length: 5 }, (_, i) => createEnemy3D(state, 'tanuki', i * 1.5, -2));
  state.enemies = list;
  let granted = 0;
  for (const e of list) if (acquireAttackToken(e, state.enemies)) granted++;
  assert.equal(granted, MAX_ATTACK_TOKENS);
});

test('dash grants invulnerability and Sakura Tempest damages surrounding foes', () => {
  const state = createInitialState3D();
  resetRunState3D(state, 'playing');
  assert.equal(startDash3D(state, 1, 0), true);
  assert.ok(state.player.invulnTimer > 0);

  state.player.dashTimer = 0;
  state.player.spirit = 100;
  const foe = createEnemy3D(state, 'tanuki', state.player.x + 2.5, state.player.z);
  state.enemies = [foe];
  const before = foe.hp;
  assert.equal(triggerTempest3D(state), true);
  assert.equal(state.player.spirit, 0);
  state.hitstopTimer = 0;
  stepSimulation3D(state, createEmptyInput3D(), 0.016);
  assert.ok(foe.hp < before);
});

test('combo score scaling and victory/defeat reachability', () => {
  assert.equal(calculateScore(100, 0), 100);
  assert.equal(calculateScore(100, 6), 150);

  const lose = createInitialState3D();
  resetRunState3D(lose, 'playing');
  while (lose.player.hp > 0) {
    lose.player.invulnTimer = 0;
    damagePlayer3D(lose, 2, 0, -2);
  }
  assert.equal(lose.pendingOutcome, 'gameover');
  lose.hitstopTimer = 0;
  for (let i = 0; i < 40; i++) stepSimulation3D(lose, createEmptyInput3D(), 0.02);
  assert.equal(lose.mode, 'gameover');

  const win = createInitialState3D();
  resetRunState3D(win, 'playing');
  win.wave = MAX_WAVES;
  win.enemiesRemainingToSpawn = [];
  const boss = createEnemy3D(win, 'boss', 0, -2);
  win.enemies = [boss];
  damageEnemy3D(win, boss, boss.hp, 0, 0, true);
  win.hitstopTimer = 0;
  for (let i = 0; i < 90; i++) stepSimulation3D(win, createEmptyInput3D(), 0.02);
  assert.equal(win.mode, 'victory');
});
