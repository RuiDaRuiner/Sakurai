import {
  ARENA_LEFT,
  ARENA_PLATFORMS,
  ARENA_RIGHT,
  GROUND_Y,
  MAX_ATTACK_TOKENS,
  MAX_WAVES,
  VIRTUAL_W,
  type EnemyKind,
  type EnemyState,
  type InputState,
  type PlayerState,
  type SimEvent,
  type SimState,
} from './types';

export const GRAVITY = 720;
export const PLAYER_RUN_SPEED = 148;
export const PLAYER_JUMP_VEL = -278;
export const PLAYER_DOUBLE_JUMP_VEL = -246;
export const PLAYER_DASH_SPEED = 325;
export const PLAYER_DASH_DURATION = 0.16;
export const PLAYER_DASH_COOLDOWN = 0.48;
export const COYOTE_TIME = 0.1;
export const JUMP_BUFFER_TIME = 0.12;
export const ATTACK_BUFFER_TIME = 0.13;
export const DASH_BUFFER_TIME = 0.1;
export const COMBO_DECAY_TIME = 3.2;
export const SPIRIT_ORB_COST = 100;
export const MAX_SPIRIT = 300;
export const PLAYER_MAX_HP = 6;

const ATTACK_TIMINGS: Record<0 | 1 | 2, { windup: number; active: number; recovery: number; damage: number; reach: number; height: number; knockX: number; knockY: number }> = {
  0: { windup: 0.045, active: 0.10, recovery: 0.11, damage: 22, reach: 38, height: 28, knockX: 110, knockY: -75 },
  1: { windup: 0.045, active: 0.11, recovery: 0.12, damage: 26, reach: 42, height: 34, knockX: 130, knockY: -125 },
  2: { windup: 0.07, active: 0.13, recovery: 0.19, damage: 42, reach: 50, height: 38, knockX: 215, knockY: -145 },
};

export function clampDt(rawDt: number): number {
  if (!Number.isFinite(rawDt) || rawDt <= 0) return 0;
  return Math.min(rawDt, 0.05);
}

export function createEmptyInput(): InputState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    jumpHeld: false,
    jumpJustPressed: false,
    attackJustPressed: false,
    dashJustPressed: false,
    tempestJustPressed: false,
    aimDir: 0,
  };
}

export function createPlayer(): PlayerState {
  const startX = 240;
  const startY = GROUND_Y;
  return {
    x: startX,
    y: startY,
    vx: 0,
    vy: 0,
    w: 16,
    h: 28,
    facing: 1,
    grounded: true,
    onPlatformId: null,
    coyoteTimer: COYOTE_TIME,
    jumpBufferTimer: 0,
    attackBufferTimer: 0,
    dashBufferTimer: 0,
    jumpsRemaining: 2,
    dropThroughTimer: 0,

    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    spirit: 100, // Start with 1 spirit orb ready so Tempest is discoverable early
    maxSpirit: MAX_SPIRIT,
    invulnTimer: 0,
    hurtTimer: 0,
    hitFlashTimer: 0,

    attackPhase: 'none',
    attackTimer: 0,
    comboStep: 0,
    comboResetTimer: 0,
    attackSwingId: 0,
    attackHitIds: [],

    dashTimer: 0,
    dashCooldown: 0,
    dashDir: 1,

    tempestTimer: 0,
    tempestPulseTimer: 0,
    tempestHitIds: [],

    walkDist: 0,
    squashX: 1,
    squashY: 1,
    idleTime: 0,
    scarf: Array.from({ length: 6 }, (_, i) => ({ x: startX - i * 4, y: startY - 18 })),
  };
}

export function createInitialState(bestScore = 0): SimState {
  const player = createPlayer();
  return {
    mode: 'title',
    time: 0,
    runTime: 0,
    hitstopTimer: 0,
    cameraX: Math.max(0, Math.min(720 - VIRTUAL_W, player.x - VIRTUAL_W * 0.5)),
    cameraY: 0,
    trauma: 0,
    tempestTintTimer: 0,

    wave: 1,
    waveBannerTimer: 0,
    waveTransitionTimer: 0,
    waveSpawned: false,
    enemiesRemainingToSpawn: [],
    spawnTimer: 0,

    score: 0,
    bestScore,
    combo: 0,
    maxCombo: 0,
    comboTimer: 0,
    kills: 0,
    parries: 0,
    damageTaken: 0,
    nextEntityId: 1,
    nextSwingId: 1,

    defeatDelayTimer: 0,
    pendingOutcome: 'none',

    player,
    enemies: [],
    projectiles: [],
    pickups: [],
    slashArcs: [],
    afterimages: [],
    floatingTexts: [],
    events: [],
  };
}

export function getWaveComposition(wave: number): EnemyKind[] {
  switch (wave) {
    case 1:
      return ['tanuki', 'tanuki', 'tanuki', 'tengu'];
    case 2:
      return ['tanuki', 'tengu', 'tanuki', 'oni', 'tengu'];
    case 3:
      return ['tanuki', 'kitsune', 'oni', 'tengu', 'kitsune', 'tanuki'];
    case 4:
      return ['oni', 'kitsune', 'tengu', 'oni', 'tengu', 'kitsune', 'tanuki'];
    case 5:
      return ['boss', 'tengu', 'kitsune'];
    default:
      return ['tanuki', 'tengu', 'oni', 'kitsune'];
  }
}

export function resetRunState(state: SimState, mode: 'playing' | 'title' = 'playing'): void {
  const best = Math.max(state.bestScore, state.score);
  const fresh = createInitialState(best);
  Object.assign(state, fresh);
  state.mode = mode;
  if (mode === 'playing') {
    queueWave(state, 1);
  }
}

export function queueWave(state: SimState, wave: number): void {
  state.wave = wave;
  state.waveBannerTimer = 2.0;
  state.waveTransitionTimer = 0;
  state.waveSpawned = false;
  state.enemiesRemainingToSpawn = [...getWaveComposition(wave)];
  state.spawnTimer = 0.25;
  if (wave === MAX_WAVES) {
    pushEvent(state, { type: 'boss_enter' });
  }
}

export function pushEvent(state: SimState, ev: SimEvent): void {
  state.events.push(ev);
}

export function drainEvents(state: SimState): SimEvent[] {
  if (state.events.length === 0) return [];
  const copy = state.events.slice();
  state.events.length = 0;
  return copy;
}

export function calculateScore(baseValue: number, combo: number): number {
  const mult = 1 + Math.min(3, Math.floor(combo / 3) * 0.25);
  return Math.round(baseValue * mult);
}

export function registerComboHit(state: SimState, addAmount = 1): void {
  state.combo += addAmount;
  if (state.combo > state.maxCombo) {
    state.maxCombo = state.combo;
  }
  state.comboTimer = COMBO_DECAY_TIME;
}

export function addSpirit(player: PlayerState, amount: number): void {
  player.spirit = Math.max(0, Math.min(player.maxSpirit, player.spirit + amount));
}

export function addTrauma(state: SimState, amount: number): void {
  state.trauma = Math.min(1, state.trauma + amount);
}

export function createEnemy(state: SimState, kind: EnemyKind, x: number, y: number): EnemyState {
  const id = state.nextEntityId++;
  switch (kind) {
    case 'tanuki':
      return {
        id,
        kind,
        x,
        y: GROUND_Y,
        vx: 0,
        vy: 0,
        w: 20,
        h: 18,
        facing: x > state.player.x ? -1 : 1,
        hp: 40,
        maxHp: 40,
        damage: 1,
        scoreValue: 100,
        state: 'move',
        stateTimer: 0.9,
        attackCooldown: 0.8 + (id % 3) * 0.25,
        hasToken: false,
        hitFlashTimer: 0,
        lastHitSwingId: -1,
        koTimer: 0,
        anchorX: x,
        anchorY: GROUND_Y,
        targetX: state.player.x,
        targetY: GROUND_Y,
        phaseAngle: id * 1.1,
        grounded: true,
        patternIndex: 0,
        squashX: 1,
        squashY: 1,
      };
    case 'tengu':
      return {
        id,
        kind,
        x,
        y: Math.min(148, y),
        vx: 0,
        vy: 0,
        w: 22,
        h: 26,
        facing: x > state.player.x ? -1 : 1,
        hp: 58,
        maxHp: 58,
        damage: 1,
        scoreValue: 180,
        state: 'move',
        stateTimer: 1.0,
        attackCooldown: 1.1 + (id % 3) * 0.3,
        hasToken: false,
        hitFlashTimer: 0,
        lastHitSwingId: -1,
        koTimer: 0,
        anchorX: x,
        anchorY: 112 + (id % 3) * 16,
        targetX: x,
        targetY: 120,
        phaseAngle: id * 1.7,
        grounded: false,
        patternIndex: 0,
        squashX: 1,
        squashY: 1,
      };
    case 'oni':
      return {
        id,
        kind,
        x,
        y: GROUND_Y,
        vx: 0,
        vy: 0,
        w: 28,
        h: 36,
        facing: x > state.player.x ? -1 : 1,
        hp: 110,
        maxHp: 110,
        damage: 2,
        scoreValue: 260,
        state: 'move',
        stateTimer: 1.2,
        attackCooldown: 1.0,
        hasToken: false,
        hitFlashTimer: 0,
        lastHitSwingId: -1,
        koTimer: 0,
        anchorX: x,
        anchorY: GROUND_Y,
        targetX: state.player.x,
        targetY: GROUND_Y,
        phaseAngle: id * 0.9,
        grounded: true,
        patternIndex: 0,
        squashX: 1,
        squashY: 1,
      };
    case 'kitsune':
      return {
        id,
        kind,
        x,
        y: 126,
        vx: 0,
        vy: 0,
        w: 24,
        h: 24,
        facing: x > state.player.x ? -1 : 1,
        hp: 72,
        maxHp: 72,
        damage: 1,
        scoreValue: 240,
        state: 'move',
        stateTimer: 0.9,
        attackCooldown: 1.35,
        hasToken: false,
        hitFlashTimer: 0,
        lastHitSwingId: -1,
        koTimer: 0,
        anchorX: x,
        anchorY: 122,
        targetX: state.player.x,
        targetY: state.player.y - 16,
        phaseAngle: id * 2.1,
        grounded: false,
        patternIndex: 0,
        squashX: 1,
        squashY: 1,
      };
    case 'boss':
      return {
        id,
        kind: 'boss',
        x: Math.max(ARENA_LEFT + 80, Math.min(ARENA_RIGHT - 80, 520)),
        y: 128,
        vx: 0,
        vy: 0,
        w: 44,
        h: 52,
        facing: -1,
        hp: 460,
        maxHp: 460,
        damage: 2,
        scoreValue: 1500,
        state: 'move',
        stateTimer: 1.1,
        attackCooldown: 1.1,
        hasToken: true,
        hitFlashTimer: 0,
        lastHitSwingId: -1,
        koTimer: 0,
        anchorX: 360,
        anchorY: 118,
        targetX: state.player.x,
        targetY: GROUND_Y,
        phaseAngle: 0,
        grounded: false,
        patternIndex: 0,
        squashX: 1,
        squashY: 1,
      };
  }
}

export function countActiveTokens(enemies: EnemyState[]): number {
  let count = 0;
  for (const e of enemies) {
    if (e.hasToken && e.state !== 'ko' && e.kind !== 'boss') count++;
  }
  return count;
}

export function acquireAttackToken(enemy: EnemyState, enemies: EnemyState[]): boolean {
  if (enemy.kind === 'boss') return true;
  if (enemy.hasToken) return true;
  if (countActiveTokens(enemies) < MAX_ATTACK_TOKENS) {
    enemy.hasToken = true;
    return true;
  }
  return false;
}

export function releaseAttackToken(enemy: EnemyState): void {
  if (enemy.kind !== 'boss') {
    enemy.hasToken = false;
  }
}

export function startAttack(state: SimState): boolean {
  const p = state.player;
  if (p.hurtTimer > 0 || p.dashTimer > 0 || p.tempestTimer > 0) return false;
  if (p.attackPhase === 'windup' || p.attackPhase === 'active') return false;

  if (p.attackPhase === 'recovery' || p.comboResetTimer > 0) {
    p.comboStep = ((p.comboStep + 1) % 3) as 0 | 1 | 2;
  } else {
    p.comboStep = 0;
  }

  const spec = ATTACK_TIMINGS[p.comboStep];
  p.attackPhase = 'windup';
  p.attackTimer = spec.windup;
  p.comboResetTimer = 0.52;
  p.attackSwingId = state.nextSwingId++;
  p.attackHitIds = [];
  p.vx = p.facing * (p.comboStep === 2 ? 120 : 68);
  p.squashX = 1.15;
  p.squashY = 0.9;
  return true;
}

export function startDash(state: SimState, dir: -1 | 1): boolean {
  const p = state.player;
  if (p.dashCooldown > 0 || p.dashTimer > 0 || p.tempestTimer > 0) return false;
  p.dashDir = dir;
  p.facing = dir;
  p.dashTimer = PLAYER_DASH_DURATION;
  p.dashCooldown = PLAYER_DASH_COOLDOWN;
  p.invulnTimer = Math.max(p.invulnTimer, PLAYER_DASH_DURATION + 0.05);
  p.attackPhase = 'none';
  p.attackTimer = 0;
  p.vx = dir * PLAYER_DASH_SPEED;
  p.vy = 0;
  p.squashX = 1.32;
  p.squashY = 0.76;
  pushEvent(state, { type: 'dash', x: p.x, y: p.y - 14 });
  return true;
}

export function triggerTempest(state: SimState): boolean {
  const p = state.player;
  if (p.spirit < SPIRIT_ORB_COST || p.tempestTimer > 0 || state.pendingOutcome !== 'none') return false;
  p.spirit -= SPIRIT_ORB_COST;
  p.tempestTimer = 0.42;
  p.tempestPulseTimer = 0;
  p.tempestHitIds = [];
  p.invulnTimer = Math.max(p.invulnTimer, 0.52);
  p.attackPhase = 'none';
  p.vx *= 0.25;
  p.vy = Math.min(p.vy, -45);
  state.tempestTintTimer = 0.46;
  state.hitstopTimer = Math.max(state.hitstopTimer, 0.055);
  addTrauma(state, 0.55);
  pushEvent(state, { type: 'tempest', x: p.x, y: p.y - 16 });
  state.floatingTexts.push({
    x: p.x,
    y: p.y - 42,
    vy: -24,
    text: 'TEMPEST!',
    color: '#ffd177',
    life: 0.75,
    maxLife: 0.75,
    scale: 1.25,
  });
  return true;
}

export function getAttackHitbox(p: PlayerState): { x: number; y: number; w: number; h: number } {
  const spec = ATTACK_TIMINGS[p.comboStep];
  const x = p.facing === 1 ? p.x - 4 : p.x - spec.reach + 4;
  const y = p.y - p.h * 0.5 - spec.height * 0.56;
  return { x, y, w: spec.reach, h: spec.height };
}

function rectsOverlap(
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

export function damagePlayer(state: SimState, amount: number, sourceX: number): boolean {
  const p = state.player;
  if (p.invulnTimer > 0 || state.pendingOutcome !== 'none' || state.mode !== 'playing') {
    return false;
  }
  p.hp = Math.max(0, p.hp - amount);
  state.damageTaken += amount;
  p.invulnTimer = 0.85;
  p.hurtTimer = 0.22;
  p.hitFlashTimer = 0.14;
  p.attackPhase = 'none';
  p.attackTimer = 0;
  const pushDir = p.x >= sourceX ? 1 : -1;
  p.vx = pushDir * 155;
  p.vy = -140;
  p.grounded = false;
  p.squashX = 0.76;
  p.squashY = 1.24;
  state.combo = 0;
  state.comboTimer = 0;
  state.hitstopTimer = Math.max(state.hitstopTimer, 0.05);
  addTrauma(state, 0.52);
  pushEvent(state, { type: 'player_hurt', x: p.x, y: p.y - 14, value: amount, heavy: true });
  state.floatingTexts.push({
    x: p.x,
    y: p.y - 34,
    vy: -32,
    text: `-${amount}`,
    color: '#ff6e7a',
    life: 0.65,
    maxLife: 0.65,
    scale: 1.1,
  });

  if (p.hp <= 0) {
    state.pendingOutcome = 'gameover';
    state.defeatDelayTimer = 0.55;
    state.bestScore = Math.max(state.bestScore, state.score);
  }
  return true;
}

export function damageEnemy(
  state: SimState,
  enemy: EnemyState,
  amount: number,
  knockX: number,
  knockY: number,
  isHeavy = false,
  customLabel?: string
): void {
  if (enemy.state === 'ko') return;
  enemy.hp -= amount;
  enemy.hitFlashTimer = 0.09;
  const resistance = enemy.kind === 'boss' ? 0.18 : enemy.kind === 'oni' ? 0.45 : 1.0;
  enemy.vx = knockX * resistance;
  if (!enemy.grounded || enemy.kind === 'tanuki') {
    enemy.vy = Math.min(enemy.vy, knockY * resistance);
  }
  enemy.squashX = 0.78;
  enemy.squashY = 1.22;

  registerComboHit(state, 1);
  addSpirit(state.player, enemy.kind === 'boss' ? 8 : 11);

  state.floatingTexts.push({
    x: enemy.x + ((state.nextEntityId % 5) - 2) * 3,
    y: enemy.y - enemy.h - 4,
    vy: -36,
    text: customLabel ?? `${amount}`,
    color: customLabel ? '#ffe082' : isHeavy ? '#ffb3ba' : '#fff5e6',
    life: 0.58,
    maxLife: 0.58,
    scale: isHeavy || customLabel ? 1.15 : 0.95,
  });

  if (enemy.hp <= 0) {
    enemy.hp = 0;
    enemy.state = 'ko';
    enemy.koTimer = enemy.kind === 'boss' ? 0.95 : 0.36;
    releaseAttackToken(enemy);
    enemy.vx = knockX * (enemy.kind === 'boss' ? 0.4 : 1.15);
    enemy.vy = enemy.kind === 'boss' ? -120 : -180;
    enemy.grounded = false;

    const gained = calculateScore(enemy.scoreValue, state.combo);
    state.score += gained;
    if (state.score > state.bestScore) state.bestScore = state.score;
    state.kills += 1;
    state.hitstopTimer = Math.max(state.hitstopTimer, enemy.kind === 'boss' ? 0.12 : 0.065);
    addTrauma(state, enemy.kind === 'boss' ? 0.85 : 0.34);

    pushEvent(state, {
      type: 'kill',
      x: enemy.x,
      y: enemy.y - enemy.h * 0.5,
      value: gained,
      heavy: true,
    });

    // Spawn magnetic pickups
    const spiritCount = enemy.kind === 'boss' ? 6 : enemy.kind === 'oni' ? 2 : 1;
    for (let i = 0; i < spiritCount; i++) {
      state.pickups.push({
        id: state.nextEntityId++,
        kind: 'spirit',
        x: enemy.x,
        y: enemy.y - enemy.h * 0.5,
        vx: (i - (spiritCount - 1) / 2) * 58 + (Math.random() - 0.5) * 20,
        vy: -130 - Math.random() * 40,
        value: 16,
        life: 9.0,
      });
    }
    if (state.player.hp < state.player.maxHp && (enemy.kind === 'oni' || state.kills % 5 === 0)) {
      state.pickups.push({
        id: state.nextEntityId++,
        kind: 'dango',
        x: enemy.x,
        y: enemy.y - enemy.h * 0.5,
        vx: (Math.random() - 0.5) * 55,
        vy: -165,
        value: 1,
        life: 11.0,
      });
    }
  } else {
    state.hitstopTimer = Math.max(state.hitstopTimer, isHeavy ? 0.05 : 0.032);
    addTrauma(state, isHeavy ? 0.28 : 0.14);
    pushEvent(state, {
      type: isHeavy ? 'hit_heavy' : 'hit_light',
      x: enemy.x,
      y: enemy.y - enemy.h * 0.5,
      value: amount,
      combo: state.combo,
      heavy: isHeavy,
    });
  }
}

export function resolveProjectileParries(state: SimState, hitBox: { x: number; y: number; w: number; h: number }): number {
  let parriedCount = 0;
  for (const proj of state.projectiles) {
    if (proj.owner !== 'enemy') continue;
    if (
      rectsOverlap(
        hitBox.x,
        hitBox.y,
        hitBox.w,
        hitBox.h,
        proj.x - proj.radius,
        proj.y - proj.radius,
        proj.radius * 2,
        proj.radius * 2
      )
    ) {
      proj.owner = 'player';
      proj.parried = true;
      proj.vx = -proj.vx * 1.65;
      proj.vy = -proj.vy * 1.15 - 12;
      proj.damage = 46;
      proj.life = 2.4;
      parriedCount++;
      state.parries += 1;
      state.score += calculateScore(120, state.combo);
      if (state.score > state.bestScore) state.bestScore = state.score;
      addSpirit(state.player, 28);
      registerComboHit(state, 2);
      state.hitstopTimer = Math.max(state.hitstopTimer, 0.068);
      addTrauma(state, 0.38);
      pushEvent(state, { type: 'parry', x: proj.x, y: proj.y, heavy: true });
      state.floatingTexts.push({
        x: proj.x,
        y: proj.y - 14,
        vy: -38,
        text: 'PARRY!',
        color: '#ffe07d',
        life: 0.72,
        maxLife: 0.72,
        scale: 1.2,
      });
    }
  }
  return parriedCount;
}

export function stepPlayerPhysics(state: SimState, input: InputState, dt: number): void {
  const p = state.player;
  p.idleTime += dt;

  // Cooldowns & timers
  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  if (p.hurtTimer > 0) p.hurtTimer = Math.max(0, p.hurtTimer - dt);
  if (p.hitFlashTimer > 0) p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
  if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  if (p.dropThroughTimer > 0) p.dropThroughTimer = Math.max(0, p.dropThroughTimer - dt);
  if (p.comboResetTimer > 0) p.comboResetTimer = Math.max(0, p.comboResetTimer - dt);

  // Squash & stretch damping back to 1
  const damp = 1 - Math.exp(-16 * dt);
  p.squashX += (1 - p.squashX) * damp;
  p.squashY += (1 - p.squashY) * damp;

  // Input buffers
  if (input.jumpJustPressed) p.jumpBufferTimer = JUMP_BUFFER_TIME;
  else if (p.jumpBufferTimer > 0) p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);

  if (input.attackJustPressed) p.attackBufferTimer = ATTACK_BUFFER_TIME;
  else if (p.attackBufferTimer > 0) p.attackBufferTimer = Math.max(0, p.attackBufferTimer - dt);

  if (input.dashJustPressed) p.dashBufferTimer = DASH_BUFFER_TIME;
  else if (p.dashBufferTimer > 0) p.dashBufferTimer = Math.max(0, p.dashBufferTimer - dt);

  // Tempest trigger
  if (input.tempestJustPressed && state.pendingOutcome === 'none') {
    triggerTempest(state);
  }

  // Horizontal intent
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0 && p.dashTimer <= 0 && p.attackPhase !== 'active' && p.hurtTimer <= 0) {
    p.facing = moveDir as -1 | 1;
  } else if (input.aimDir !== 0 && p.attackBufferTimer > 0 && p.dashTimer <= 0 && p.attackPhase === 'none') {
    p.facing = input.aimDir;
  }

  // Active Tempest flurry
  if (p.tempestTimer > 0) {
    p.tempestTimer = Math.max(0, p.tempestTimer - dt);
    p.tempestPulseTimer -= dt;
    p.vx *= 0.85;
    p.vy *= 0.85;
    if (p.tempestPulseTimer <= 0) {
      p.tempestPulseTimer = 0.095;
      p.tempestHitIds = [];
      state.slashArcs.push({
        x: p.x,
        y: p.y - 16,
        facing: (Math.random() > 0.5 ? 1 : -1) as -1 | 1,
        comboStep: 2,
        life: 0.16,
        maxLife: 0.16,
        radius: 68,
        isTempest: true,
      });
      state.afterimages.push({
        x: p.x,
        y: p.y,
        facing: p.facing,
        alpha: 0.72,
        pose: 'tempest',
        comboStep: 2,
        tint: '#ff9bb4',
      });
      const tempestBox = { x: p.x - 84, y: p.y - 84, w: 168, h: 120 };
      resolveProjectileParries(state, tempestBox);
      for (const e of state.enemies) {
        if (e.state === 'ko' || p.tempestHitIds.includes(e.id)) continue;
        if (rectsOverlap(tempestBox.x, tempestBox.y, tempestBox.w, tempestBox.h, e.x - e.w * 0.5, e.y - e.h, e.w, e.h)) {
          p.tempestHitIds.push(e.id);
          const dir = e.x >= p.x ? 1 : -1;
          damageEnemy(state, e, 24, dir * 135, -100, true);
        }
      }
    }
  } else {
    // Dash input
    if (p.dashBufferTimer > 0 && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      const dashDir = moveDir !== 0 ? (moveDir as -1 | 1) : p.facing;
      if (startDash(state, dashDir)) {
        p.dashBufferTimer = 0;
      }
    }

    // Attack input
    if (p.attackBufferTimer > 0 && p.dashTimer <= 0 && p.hurtTimer <= 0) {
      if (input.aimDir !== 0 && p.attackPhase === 'none') {
        p.facing = input.aimDir;
      }
      if (startAttack(state)) {
        p.attackBufferTimer = 0;
      }
    }
  }

  // Drop through one-way platforms
  if (input.down && p.jumpBufferTimer > 0 && p.grounded && p.onPlatformId !== null) {
    p.dropThroughTimer = 0.24;
    p.grounded = false;
    p.onPlatformId = null;
    p.y += 4;
    p.vy = 48;
    p.jumpBufferTimer = 0;
  }

  // Dash movement
  if (p.dashTimer > 0) {
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    p.vx = p.dashDir * PLAYER_DASH_SPEED;
    p.vy = 0;
    if (Math.random() < 0.8) {
      state.afterimages.push({
        x: p.x,
        y: p.y,
        facing: p.facing,
        alpha: 0.65,
        pose: 'dash',
        comboStep: 0,
        tint: '#ffd796',
      });
    }
  } else if (p.tempestTimer <= 0) {
    // Attack state machine
    if (p.attackPhase !== 'none') {
      p.attackTimer -= dt;
      if (p.attackPhase === 'windup' && p.attackTimer <= 0) {
        const spec = ATTACK_TIMINGS[p.comboStep];
        p.attackPhase = 'active';
        p.attackTimer = spec.active;
        state.slashArcs.push({
          x: p.x + p.facing * 12,
          y: p.y - 16,
          facing: p.facing,
          comboStep: p.comboStep,
          life: 0.14,
          maxLife: 0.14,
          radius: spec.reach * 0.92,
        });
        pushEvent(state, {
          type: 'slash',
          x: p.x + p.facing * 18,
          y: p.y - 16,
          comboStep: p.comboStep,
        });
      } else if (p.attackPhase === 'active') {
        const spec = ATTACK_TIMINGS[p.comboStep];
        const hitBox = getAttackHitbox(p);
        resolveProjectileParries(state, hitBox);
        for (const e of state.enemies) {
          if (e.state === 'ko' || p.attackHitIds.includes(e.id)) continue;
          if (rectsOverlap(hitBox.x, hitBox.y, hitBox.w, hitBox.h, e.x - e.w * 0.5, e.y - e.h, e.w, e.h)) {
            p.attackHitIds.push(e.id);
            const heavy = p.comboStep === 2;
            damageEnemy(state, e, spec.damage, p.facing * spec.knockX, spec.knockY, heavy);
          }
        }
        if (p.attackTimer <= 0) {
          p.attackPhase = 'recovery';
          p.attackTimer = spec.recovery;
        }
      } else if (p.attackPhase === 'recovery' && p.attackTimer <= 0) {
        p.attackPhase = 'none';
      }
    }

    // Standard horizontal acceleration / deceleration
    if (p.hurtTimer <= 0) {
      const controlFactor = p.attackPhase === 'none' ? 1 : 0.42;
      const targetVx = moveDir * PLAYER_RUN_SPEED * controlFactor;
      const accel = p.grounded ? 18 : 12;
      p.vx += (targetVx - p.vx) * (1 - Math.exp(-accel * dt));
      if (Math.abs(moveDir) === 0 && Math.abs(p.vx) < 4) p.vx = 0;
    } else {
      p.vx *= 1 - Math.exp(-8 * dt);
    }

    // Coyote timer
    if (p.grounded) {
      p.coyoteTimer = COYOTE_TIME;
      p.jumpsRemaining = 2;
    } else if (p.coyoteTimer > 0) {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    // Jump execution (coyote or double jump)
    if (p.jumpBufferTimer > 0 && p.hurtTimer <= 0) {
      if (p.coyoteTimer > 0) {
        p.vy = PLAYER_JUMP_VEL;
        p.grounded = false;
        p.onPlatformId = null;
        p.coyoteTimer = 0;
        p.jumpsRemaining = 1;
        p.jumpBufferTimer = 0;
        p.squashX = 0.82;
        p.squashY = 1.22;
        pushEvent(state, { type: 'jump', x: p.x, y: p.y });
      } else if (p.jumpsRemaining > 0) {
        p.vy = PLAYER_DOUBLE_JUMP_VEL;
        p.jumpsRemaining = 0;
        p.jumpBufferTimer = 0;
        p.squashX = 0.84;
        p.squashY = 1.18;
        state.afterimages.push({
          x: p.x,
          y: p.y,
          facing: p.facing,
          alpha: 0.5,
          pose: 'dash',
          comboStep: 0,
          tint: '#ffc2d1',
        });
        pushEvent(state, { type: 'jump', x: p.x, y: p.y });
      }
    }

    // Variable jump height cut
    if (!input.jumpHeld && p.vy < -85) {
      p.vy *= 0.65;
    }

    // Gravity
    p.vy = Math.min(460, p.vy + GRAVITY * dt);
  }

  // Integrate position
  const prevY = p.y;
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  // Track walk distance for gait-synced bob/run frames
  if (p.grounded && Math.abs(p.vx) > 8) {
    p.walkDist += Math.abs(p.vx) * dt;
  }

  // Arena horizontal bounds
  const halfW = p.w * 0.5;
  if (p.x < ARENA_LEFT + halfW) {
    p.x = ARENA_LEFT + halfW;
    p.vx = Math.max(0, p.vx);
  } else if (p.x > ARENA_RIGHT - halfW) {
    p.x = ARENA_RIGHT - halfW;
    p.vx = Math.min(0, p.vx);
  }

  // One-way platform & ground collision
  const wasGrounded = p.grounded;
  p.grounded = false;
  p.onPlatformId = null;

  if (p.vy >= 0 && p.dropThroughTimer <= 0) {
    for (const plat of ARENA_PLATFORMS) {
      const withinX = p.x + halfW - 2 > plat.x && p.x - halfW + 2 < plat.x + plat.w;
      if (withinX && prevY <= plat.y + 4 && p.y >= plat.y) {
        p.y = plat.y;
        p.vy = 0;
        p.grounded = true;
        p.onPlatformId = plat.id;
        break;
      }
    }
  }

  if (!p.grounded && p.y >= GROUND_Y) {
    p.y = GROUND_Y;
    p.vy = 0;
    p.grounded = true;
    p.onPlatformId = null;
  }

  if (!wasGrounded && p.grounded) {
    p.squashX = 1.24;
    p.squashY = 0.78;
    pushEvent(state, { type: 'land', x: p.x, y: p.y });
  }

  // Update spring scarf nodes
  const anchorX = p.x - p.facing * 4;
  const anchorY = p.y - 19;
  p.scarf[0].x = anchorX;
  p.scarf[0].y = anchorY;
  for (let i = 1; i < p.scarf.length; i++) {
    const prev = p.scarf[i - 1];
    const node = p.scarf[i];
    // Gentle twilight breeze blowing left
    node.x += (-18 - p.vx * 0.14) * dt;
    node.y += Math.sin(state.time * 5.2 + i * 0.8) * 14 * dt;
    const dx = node.x - prev.x;
    const dy = node.y - prev.y;
    const dist = Math.hypot(dx, dy) || 0.001;
    const segLen = 4.2;
    if (dist > segLen) {
      node.x = prev.x + (dx / dist) * segLen;
      node.y = prev.y + (dy / dist) * segLen;
    }
  }
}

export function stepEnemies(state: SimState, dt: number): void {
  const p = state.player;
  const playerLeft = p.x - p.w * 0.5;
  const playerTop = p.y - p.h;

  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
    const damp = 1 - Math.exp(-12 * dt);
    e.squashX += (1 - e.squashX) * damp;
    e.squashY += (1 - e.squashY) * damp;

    if (e.state === 'ko') {
      e.koTimer -= dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vy += GRAVITY * 0.72 * dt;
      if (e.y >= GROUND_Y) {
        e.y = GROUND_Y;
        e.vy = -e.vy * 0.25;
        e.vx *= 0.65;
      }
      if (e.koTimer <= 0) {
        state.enemies.splice(i, 1);
      }
      continue;
    }

    const dx = p.x - e.x;
    const dy = (p.y - 14) - (e.y - e.h * 0.5);
    const dist = Math.hypot(dx, dy) || 1;
    e.attackCooldown = Math.max(0, e.attackCooldown - dt);
    e.phaseAngle += dt;

    switch (e.kind) {
      case 'tanuki': {
        // Bouncing chaser with crouch telegraph -> pounce
        if (e.state === 'move') {
          e.facing = dx >= 0 ? 1 : -1;
          const speed = 46;
          e.vx += (e.facing * speed - e.vx) * (1 - Math.exp(-6 * dt));
          if (e.grounded && e.attackCooldown <= 0 && dist < 135 && acquireAttackToken(e, state.enemies)) {
            e.state = 'telegraph';
            e.stateTimer = 0.42;
            e.vx = 0;
            e.squashX = 1.28;
            e.squashY = 0.7;
            pushEvent(state, { type: 'telegraph', x: e.x, y: e.y - e.h });
          }
        } else if (e.state === 'telegraph') {
          e.stateTimer -= dt;
          e.vx *= 0.8;
          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.55;
            e.vx = e.facing * 172;
            e.vy = -175;
            e.grounded = false;
            e.squashX = 0.78;
            e.squashY = 1.25;
          }
        } else if (e.state === 'attack') {
          e.stateTimer -= dt;
          if (e.grounded || e.stateTimer <= 0) {
            releaseAttackToken(e);
            e.state = 'recover';
            e.stateTimer = 0.48;
            e.attackCooldown = 1.35;
          }
        } else if (e.state === 'recover') {
          e.stateTimer -= dt;
          e.vx *= 0.84;
          if (e.stateTimer <= 0) {
            e.state = 'move';
          }
        }
        e.vy = Math.min(420, e.vy + GRAVITY * 0.85 * dt);
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.y >= GROUND_Y) {
          e.y = GROUND_Y;
          e.vy = 0;
          e.grounded = true;
        }
        break;
      }

      case 'tengu': {
        // Ranged kiter: maintains comfortable altitude and shoots deflectable firebolts
        e.facing = dx >= 0 ? 1 : -1;
        const desiredDist = 140;
        const desiredX = p.x - e.facing * desiredDist;
        const desiredY = 104 + Math.sin(e.phaseAngle * 2.1) * 18;
        if (e.state === 'move') {
          const sx = Math.max(-78, Math.min(78, (desiredX - e.x) * 1.4));
          const sy = Math.max(-62, Math.min(62, (desiredY - e.y) * 2.0));
          e.vx += (sx - e.vx) * (1 - Math.exp(-4 * dt));
          e.vy += (sy - e.vy) * (1 - Math.exp(-4 * dt));
          if (e.attackCooldown <= 0 && dist < 290 && acquireAttackToken(e, state.enemies)) {
            e.state = 'telegraph';
            e.stateTimer = 0.56;
            e.targetX = p.x;
            e.targetY = p.y - 16;
            pushEvent(state, { type: 'telegraph', x: e.x, y: e.y - 16 });
          }
        } else if (e.state === 'telegraph') {
          e.stateTimer -= dt;
          e.vx *= 0.86;
          e.vy *= 0.86;
          e.targetX = p.x;
          e.targetY = p.y - 16;
          if (e.stateTimer <= 0) {
            const aimDx = e.targetX - e.x;
            const aimDy = e.targetY - (e.y - 14);
            const aimLen = Math.hypot(aimDx, aimDy) || 1;
            const speed = 138;
            state.projectiles.push({
              id: state.nextEntityId++,
              owner: 'enemy',
              kind: 'orb',
              x: e.x + e.facing * 10,
              y: e.y - 14,
              vx: (aimDx / aimLen) * speed,
              vy: (aimDy / aimLen) * speed,
              radius: 5,
              damage: 1,
              life: 3.4,
              parried: false,
            });
            pushEvent(state, { type: 'enemy_shoot', x: e.x, y: e.y - 14 });
            releaseAttackToken(e);
            e.state = 'recover';
            e.stateTimer = 0.45;
            e.attackCooldown = 2.05;
          }
        } else {
          e.stateTimer -= dt;
          e.vx *= 0.9;
          e.vy *= 0.9;
          if (e.stateTimer <= 0) e.state = 'move';
        }
        e.x += e.vx * dt;
        e.y = Math.max(58, Math.min(176, e.y + e.vy * dt));
        break;
      }

      case 'oni': {
        // Heavy armored line-of-sight charger with crimson glint telegraph
        if (e.state === 'move') {
          e.facing = dx >= 0 ? 1 : -1;
          e.vx += (e.facing * 36 - e.vx) * (1 - Math.exp(-5 * dt));
          if (e.grounded && e.attackCooldown <= 0 && Math.abs(dx) < 175 && acquireAttackToken(e, state.enemies)) {
            e.state = 'telegraph';
            e.stateTimer = 0.58;
            e.vx = 0;
            e.squashX = 1.22;
            e.squashY = 0.82;
            pushEvent(state, { type: 'telegraph', x: e.x, y: e.y - 26 });
          }
        } else if (e.state === 'telegraph') {
          e.stateTimer -= dt;
          e.vx *= 0.82;
          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.36;
            e.vx = e.facing * 238;
            e.squashX = 1.2;
            e.squashY = 0.88;
            addTrauma(state, 0.14);
          }
        } else if (e.state === 'attack') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            releaseAttackToken(e);
            e.state = 'recover';
            e.stateTimer = 0.68;
            e.attackCooldown = 1.65;
          }
        } else {
          e.stateTimer -= dt;
          e.vx *= 0.84;
          if (e.stateTimer <= 0) e.state = 'move';
        }
        e.vy = Math.min(420, e.vy + GRAVITY * dt);
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.y >= GROUND_Y) {
          e.y = GROUND_Y;
          e.vy = 0;
          e.grounded = true;
        }
        break;
      }

      case 'kitsune': {
        // Twin-tailed flanker/orbiter that lunges diagonally through player position
        e.facing = dx >= 0 ? 1 : -1;
        if (e.state === 'move') {
          const orbitX = p.x + Math.cos(e.phaseAngle * 1.45) * 95;
          const orbitY = Math.max(66, Math.min(165, p.y - 78 + Math.sin(e.phaseAngle * 2.2) * 26));
          e.vx += ((orbitX - e.x) * 2.3 - e.vx) * (1 - Math.exp(-5 * dt));
          e.vy += ((orbitY - e.y) * 2.3 - e.vy) * (1 - Math.exp(-5 * dt));
          if (e.attackCooldown <= 0 && dist < 190 && acquireAttackToken(e, state.enemies)) {
            e.state = 'telegraph';
            e.stateTimer = 0.45;
            e.targetX = p.x;
            e.targetY = p.y - 12;
            pushEvent(state, { type: 'telegraph', x: e.x, y: e.y - 14 });
          }
        } else if (e.state === 'telegraph') {
          e.stateTimer -= dt;
          e.vx *= 0.82;
          e.vy *= 0.82;
          if (e.stateTimer <= 0) {
            const adx = e.targetX - e.x;
            const ady = e.targetY - e.y;
            const len = Math.hypot(adx, ady) || 1;
            e.vx = (adx / len) * 228;
            e.vy = (ady / len) * 228;
            e.state = 'attack';
            e.stateTimer = 0.42;
          }
        } else if (e.state === 'attack') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0 || e.y >= GROUND_Y - 2) {
            releaseAttackToken(e);
            e.state = 'recover';
            e.stateTimer = 0.45;
            e.attackCooldown = 1.65;
          }
        } else {
          e.stateTimer -= dt;
          e.vx *= 0.86;
          e.vy *= 0.86;
          if (e.stateTimer <= 0) e.state = 'move';
        }
        e.x += e.vx * dt;
        e.y = Math.max(54, Math.min(GROUND_Y - 2, e.y + e.vy * dt));
        break;
      }

      case 'boss': {
        stepBoss(state, e, dt);
        break;
      }
    }

    // Keep within arena bounds
    const hw = e.w * 0.5;
    if (e.x < ARENA_LEFT + hw) {
      e.x = ARENA_LEFT + hw;
      e.vx = Math.abs(e.vx) * 0.4;
    } else if (e.x > ARENA_RIGHT - hw) {
      e.x = ARENA_RIGHT - hw;
      e.vx = -Math.abs(e.vx) * 0.4;
    }

    // Contact damage against player
    const eLeft = e.x - e.w * 0.42;
    const eTop = e.y - e.h * 0.88;
    if (rectsOverlap(playerLeft, playerTop, p.w, p.h, eLeft, eTop, e.w * 0.84, e.h * 0.84)) {
      damagePlayer(state, e.damage, e.x);
    }
  }
}

function stepBoss(state: SimState, boss: EnemyState, dt: number): void {
  const p = state.player;
  const dx = p.x - boss.x;
  boss.facing = dx >= 0 ? 1 : -1;
  const enraged = boss.hp < boss.maxHp * 0.5;

  if (boss.state === 'move') {
    const hoverX = p.x + Math.sin(boss.phaseAngle * 0.9) * 140;
    const clampedX = Math.max(ARENA_LEFT + 70, Math.min(ARENA_RIGHT - 70, hoverX));
    const hoverY = 104 + Math.sin(boss.phaseAngle * 2.0) * 18;
    boss.vx += ((clampedX - boss.x) * 1.6 - boss.vx) * (1 - Math.exp(-3.5 * dt));
    boss.vy += ((hoverY - boss.y) * 2.2 - boss.vy) * (1 - Math.exp(-3.5 * dt));
    boss.stateTimer -= dt;
    if (boss.attackCooldown <= 0 && boss.stateTimer <= 0) {
      boss.state = 'telegraph';
      boss.patternIndex = (boss.patternIndex + 1) % 3;
      boss.stateTimer = enraged ? 0.52 : 0.68;
      boss.targetX = p.x;
      boss.targetY = p.y - 12;
      pushEvent(state, { type: 'telegraph', x: boss.x, y: boss.y - 30 });
    }
  } else if (boss.state === 'telegraph') {
    boss.stateTimer -= dt;
    boss.vx *= 0.84;
    boss.vy *= 0.84;
    if (boss.patternIndex === 1) {
      boss.targetX = p.x;
      boss.targetY = GROUND_Y - 12;
    }
    if (boss.stateTimer <= 0) {
      if (boss.patternIndex === 0) {
        // Fan of deflectable spirit feathers
        const count = enraged ? 5 : 3;
        const baseAngle = Math.atan2(p.y - 14 - (boss.y - 24), p.x - boss.x);
        for (let k = 0; k < count; k++) {
          const spread = (k - (count - 1) / 2) * 0.24;
          const speed = enraged ? 162 : 140;
          state.projectiles.push({
            id: state.nextEntityId++,
            owner: 'enemy',
            kind: 'feather',
            x: boss.x + boss.facing * 12,
            y: boss.y - 24,
            vx: Math.cos(baseAngle + spread) * speed,
            vy: Math.sin(baseAngle + spread) * speed,
            radius: 6,
            damage: 1,
            life: 3.8,
            parried: false,
          });
        }
        pushEvent(state, { type: 'enemy_shoot', x: boss.x, y: boss.y - 24 });
        boss.state = 'recover';
        boss.stateTimer = enraged ? 0.5 : 0.72;
        boss.attackCooldown = enraged ? 1.15 : 1.55;
      } else if (boss.patternIndex === 1) {
        // Crimson Dive Slash across the terrace
        const adx = boss.targetX - boss.x;
        const ady = boss.targetY - boss.y;
        const len = Math.hypot(adx, ady) || 1;
        boss.vx = (adx / len) * (enraged ? 280 : 240);
        boss.vy = (ady / len) * (enraged ? 280 : 240);
        boss.state = 'attack';
        boss.stateTimer = 0.45;
        addTrauma(state, 0.28);
      } else {
        // Sweeping shockwave orbs across the ground
        boss.vy = 200;
        boss.state = 'attack';
        boss.stateTimer = 0.48;
      }
    }
  } else if (boss.state === 'attack') {
    boss.stateTimer -= dt;
    if (boss.y >= GROUND_Y - 2) {
      boss.y = GROUND_Y - 2;
      if (boss.patternIndex === 2) {
        // Ground shockwave pair
        for (const dir of [-1, 1] as const) {
          state.projectiles.push({
            id: state.nextEntityId++,
            owner: 'enemy',
            kind: 'wave',
            x: boss.x + dir * 20,
            y: GROUND_Y - 10,
            vx: dir * (enraged ? 185 : 155),
            vy: 0,
            radius: 7,
            damage: 1,
            life: 3.0,
            parried: false,
          });
        }
        addTrauma(state, 0.35);
        pushEvent(state, { type: 'enemy_shoot', x: boss.x, y: GROUND_Y - 12 });
      }
      boss.state = 'recover';
      boss.stateTimer = enraged ? 0.58 : 0.85;
      boss.attackCooldown = enraged ? 1.05 : 1.45;
    } else if (boss.stateTimer <= 0) {
      boss.state = 'recover';
      boss.stateTimer = 0.6;
      boss.attackCooldown = enraged ? 1.1 : 1.5;
    }
  } else {
    boss.stateTimer -= dt;
    boss.vx *= 0.88;
    boss.vy *= 0.88;
    if (boss.stateTimer <= 0) {
      boss.state = 'move';
      boss.stateTimer = enraged ? 0.65 : 0.95;
    }
  }

  boss.x += boss.vx * dt;
  boss.y = Math.max(58, Math.min(GROUND_Y, boss.y + boss.vy * dt));
}

export function stepProjectiles(state: SimState, dt: number): void {
  const p = state.player;
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const proj = state.projectiles[i];
    proj.life -= dt;
    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;

    if (
      proj.life <= 0 ||
      proj.x < ARENA_LEFT - 20 ||
      proj.x > ARENA_RIGHT + 20 ||
      proj.y < -20 ||
      proj.y > GROUND_Y + 20
    ) {
      state.projectiles.splice(i, 1);
      continue;
    }

    if (proj.owner === 'enemy') {
      if (
        rectsOverlap(
          p.x - p.w * 0.45,
          p.y - p.h * 0.9,
          p.w * 0.9,
          p.h * 0.9,
          proj.x - proj.radius,
          proj.y - proj.radius,
          proj.radius * 2,
          proj.radius * 2
        )
      ) {
        if (damagePlayer(state, proj.damage, proj.x)) {
          state.projectiles.splice(i, 1);
        }
      }
    } else {
      // Parried projectile damages enemies
      for (const e of state.enemies) {
        if (e.state === 'ko') continue;
        if (
          rectsOverlap(
            e.x - e.w * 0.5,
            e.y - e.h,
            e.w,
            e.h,
            proj.x - proj.radius,
            proj.y - proj.radius,
            proj.radius * 2,
            proj.radius * 2
          )
        ) {
          damageEnemy(state, e, proj.damage, Math.sign(proj.vx) * 180, -110, true, 'COUNTER!');
          state.projectiles.splice(i, 1);
          break;
        }
      }
    }
  }
}

export function stepPickups(state: SimState, dt: number): void {
  const p = state.player;
  for (let i = state.pickups.length - 1; i >= 0; i--) {
    const item = state.pickups[i];
    item.life -= dt;
    if (item.life <= 0) {
      state.pickups.splice(i, 1);
      continue;
    }

    const dx = p.x - item.x;
    const dy = (p.y - 14) - item.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist < 84) {
      const pull = (1 - dist / 84) * 320 + 80;
      item.vx += (dx / dist) * pull * dt * 6;
      item.vy += (dy / dist) * pull * dt * 6;
      item.vx *= 0.88;
      item.vy *= 0.88;
    } else {
      item.vy += GRAVITY * 0.55 * dt;
      item.vx *= 0.96;
    }

    item.x += item.vx * dt;
    item.y += item.vy * dt;
    if (item.y >= GROUND_Y - 5) {
      item.y = GROUND_Y - 5;
      item.vy = -item.vy * 0.35;
    }

    if (dist < 18) {
      if (item.kind === 'spirit') {
        addSpirit(p, item.value);
        state.score += 20;
        if (state.score > state.bestScore) state.bestScore = state.score;
        pushEvent(state, { type: 'pickup_spirit', x: item.x, y: item.y });
      } else {
        p.hp = Math.min(p.maxHp, p.hp + item.value);
        pushEvent(state, { type: 'pickup_dango', x: item.x, y: item.y });
        state.floatingTexts.push({
          x: p.x,
          y: p.y - 34,
          vy: -28,
          text: '+1 HP',
          color: '#a9f0c1',
          life: 0.65,
          maxLife: 0.65,
          scale: 1.0,
        });
      }
      state.pickups.splice(i, 1);
    }
  }
}

export function stepWaveDirector(state: SimState, dt: number): void {
  if (state.waveBannerTimer > 0) {
    state.waveBannerTimer = Math.max(0, state.waveBannerTimer - dt);
  }

  if (state.enemiesRemainingToSpawn.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      const nextKind = state.enemiesRemainingToSpawn.shift()!;
      const side = state.nextEntityId % 2 === 0 ? 1 : -1;
      let spawnX = state.player.x + side * (165 + (state.nextEntityId % 3) * 35);
      spawnX = Math.max(ARENA_LEFT + 34, Math.min(ARENA_RIGHT - 34, spawnX));
      if (Math.abs(spawnX - state.player.x) < 95) {
        spawnX = state.player.x > 360 ? ARENA_LEFT + 56 : ARENA_RIGHT - 56;
      }
      state.enemies.push(createEnemy(state, nextKind, spawnX, nextKind === 'tengu' ? 115 : GROUND_Y));
      state.spawnTimer = nextKind === 'boss' ? 1.4 : 0.85;
    }
    return;
  }

  // Check if all enemies in wave are cleared
  const alive = state.enemies.filter((e) => e.state !== 'ko').length;
  if (alive === 0 && state.enemies.length === 0 && state.pendingOutcome === 'none') {
    if (state.wave >= MAX_WAVES) {
      state.pendingOutcome = 'victory';
      state.defeatDelayTimer = 0.45;
      state.bestScore = Math.max(state.bestScore, state.score);
      pushEvent(state, { type: 'victory' });
    } else if (state.waveTransitionTimer <= 0) {
      state.waveTransitionTimer = 1.45;
      pushEvent(state, { type: 'wave_clear', value: state.wave });
      // Reward small heal on wave 3 clear
      if (state.wave === 2 || state.wave === 4) {
        state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1);
      }
    } else {
      state.waveTransitionTimer -= dt;
      if (state.waveTransitionTimer <= 0) {
        queueWave(state, state.wave + 1);
      }
    }
  }
}

export function stepVisualEffects(state: SimState, dt: number): void {
  if (state.trauma > 0) state.trauma = Math.max(0, state.trauma - dt * 1.9);
  if (state.tempestTintTimer > 0) state.tempestTintTimer = Math.max(0, state.tempestTintTimer - dt);

  for (let i = state.slashArcs.length - 1; i >= 0; i--) {
    state.slashArcs[i].life -= dt;
    if (state.slashArcs[i].life <= 0) state.slashArcs.splice(i, 1);
  }
  for (let i = state.afterimages.length - 1; i >= 0; i--) {
    state.afterimages[i].alpha -= dt * 3.6;
    if (state.afterimages[i].alpha <= 0) state.afterimages.splice(i, 1);
  }
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.life -= dt;
    ft.y += ft.vy * dt;
    ft.vy *= 0.94;
    if (ft.life <= 0) state.floatingTexts.splice(i, 1);
  }
}

export function stepSimulation(state: SimState, input: InputState, rawDt: number): void {
  const dt = clampDt(rawDt);
  state.time += dt;

  // Ambient camera pan and idle scarf motion on title screen
  if (state.mode === 'title') {
    const p = state.player;
    p.idleTime += dt;
    p.x = 222;
    p.y = GROUND_Y;
    p.facing = 1;
    p.scarf[0].x = p.x - 4;
    p.scarf[0].y = p.y - 19;
    for (let i = 1; i < p.scarf.length; i++) {
      const prev = p.scarf[i - 1];
      const node = p.scarf[i];
      node.x += -26 * dt;
      node.y += Math.sin(state.time * 4.4 + i * 0.9) * 16 * dt;
      const dx = node.x - prev.x;
      const dy = node.y - prev.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      if (dist > 4.2) {
        node.x = prev.x + (dx / dist) * 4.2;
        node.y = prev.y + (dy / dist) * 4.2;
      }
    }
    const desiredCam = 112 + Math.sin(state.time * 0.28) * 16;
    state.cameraX += (desiredCam - state.cameraX) * (1 - Math.exp(-2 * dt));
    return;
  }

  if (state.mode !== 'playing') return;

  // Real-time visual timers tick even during hitstop
  stepVisualEffects(state, dt);

  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }

  // Brief final beat before showing Victory or Game Over modal
  if (state.pendingOutcome !== 'none') {
    state.defeatDelayTimer -= dt;
    stepEnemies(state, dt * 0.35);
    if (state.defeatDelayTimer <= 0) {
      state.mode = state.pendingOutcome;
      if (state.pendingOutcome === 'gameover') {
        pushEvent(state, { type: 'gameover' });
      }
    }
    return;
  }

  state.runTime += dt;

  // Combo decay
  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - dt);
    if (state.comboTimer === 0) state.combo = 0;
  }

  stepPlayerPhysics(state, input, dt);
  stepWaveDirector(state, dt);
  stepEnemies(state, dt);
  stepProjectiles(state, dt);
  stepPickups(state, dt);

  // Smooth camera tracking
  const maxCam = 720 - VIRTUAL_W;
  const lookAhead = state.player.facing * 26;
  const desiredCam = Math.max(0, Math.min(maxCam, state.player.x + lookAhead - VIRTUAL_W * 0.5));
  state.cameraX += (desiredCam - state.cameraX) * (1 - Math.exp(-6.5 * dt));
}
