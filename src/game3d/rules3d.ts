import {
  ARENA_RADIUS,
  MAX_ATTACK_TOKENS,
  MAX_SPIRIT,
  MAX_WAVES,
  PLAYER_MAX_HP,
  SPIRIT_ORB_COST,
  type Enemy3D,
  type EnemyKind,
  type Input3D,
  type Player3D,
  type SimEvent3D,
  type SimState3D,
} from './types3d';

export const GRAVITY = 28;
export const PLAYER_SPEED = 7.4;
export const PLAYER_JUMP_VEL = 10.6;
export const PLAYER_DOUBLE_JUMP_VEL = 9.4;
export const PLAYER_DASH_SPEED = 16.5;
export const PLAYER_DASH_DURATION = 0.22;
export const PLAYER_DASH_COOLDOWN = 0.44;
export const SHURIKEN_COOLDOWN = 0.42;
export const KUNAI_COOLDOWN = 0.95;
export const SHEATHE_IDLE_DELAY = 4.5;
export const COYOTE_TIME = 0.11;
export const JUMP_BUFFER_TIME = 0.12;
export const ATTACK_BUFFER_TIME = 0.14;
export const DASH_BUFFER_TIME = 0.1;
export const COMBO_DECAY_TIME = 3.5;

const ATTACK_SPECS: Record<
  0 | 1 | 2,
  { windup: number; active: number; recovery: number; damage: number; reach: number; halfArcRad: number; lunge: number; knock: number }
> = {
  0: { windup: 0.045, active: 0.11, recovery: 0.11, damage: 24, reach: 3.15, halfArcRad: 1.25, lunge: 4.5, knock: 5.2 },
  1: { windup: 0.045, active: 0.11, recovery: 0.12, damage: 28, reach: 3.35, halfArcRad: 1.38, lunge: 5.2, knock: 6.2 },
  2: { windup: 0.085, active: 0.15, recovery: 0.19, damage: 48, reach: 3.95, halfArcRad: Math.PI, lunge: 6.8, knock: 9.2 },
};

const HEAVY_SPEC = { windup: 0.14, active: 0.16, recovery: 0.22, damage: 64, reach: 4.35, halfArcRad: Math.PI, lunge: 8.2, knock: 11.2 };

export function clampDt(rawDt: number): number {
  if (!Number.isFinite(rawDt) || rawDt <= 0) return 0;
  return Math.min(rawDt, 0.05);
}

export function createEmptyInput3D(): Input3D {
  return {
    moveX: 0,
    moveZ: 0,
    jumpHeld: false,
    jumpJustPressed: false,
    attackJustPressed: false,
    heavyJustPressed: false,
    dashJustPressed: false,
    tempestJustPressed: false,
    shurikenJustPressed: false,
    kunaiJustPressed: false,
    drawToggleJustPressed: false,
    aimDirX: 0,
    aimDirZ: -1,
    hasAimDir: false,
  };
}

export function createPlayer3D(): Player3D {
  return {
    x: 0,
    y: 0,
    z: 3.2,
    vx: 0,
    vy: 0,
    vz: 0,
    facingX: 0,
    facingZ: -1,
    screenFacing: 1,
    radius: 0.55,
    grounded: true,
    coyoteTimer: COYOTE_TIME,
    jumpBufferTimer: 0,
    attackBufferTimer: 0,
    dashBufferTimer: 0,
    jumpsRemaining: 2,

    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    spirit: 100, // 1 orb ready at start so Sakura Tempest is immediately usable
    maxSpirit: MAX_SPIRIT,
    invulnTimer: 0,
    hurtTimer: 0,
    hitFlashTimer: 0,

    attackPhase: 'none',
    attackTimer: 0,
    attackPhaseDuration: 0.1,
    comboStep: 0,
    isHeavySpin: false,
    comboResetTimer: 0,
    attackHitIds: [],

    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirZ: -1,
    dashHitIds: [],

    tempestTimer: 0,
    tempestPulseTimer: 0,
    tempestHitIds: [],

    weaponDrawn: true,
    sheatheIdleTimer: SHEATHE_IDLE_DELAY,
    skillAnim: 'none',
    skillTimer: 0,
    skillDuration: 0.25,
    shurikenCooldown: 0,
    kunaiCooldown: 0,

    walkDist: 0,
    squashX: 1,
    squashY: 1,
  };
}

export function createInitialState3D(bestScore = 0): SimState3D {
  return {
    mode: 'title',
    time: 0,
    runTime: 0,
    hitstopTimer: 0,
    trauma: 0,
    tempestTintTimer: 0,

    wave: 1,
    waveBannerTimer: 0,
    waveTransitionTimer: 0,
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

    defeatDelayTimer: 0,
    pendingOutcome: 'none',

    player: createPlayer3D(),
    enemies: [],
    projectiles: [],
    pickups: [],
    slashEffects: [],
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
      return ['tanuki', 'tengu', 'oni', 'tanuki', 'tengu'];
    case 3:
      return ['tanuki', 'kitsune', 'oni', 'tengu', 'kitsune', 'tanuki'];
    case 4:
      return ['oni', 'kitsune', 'tengu', 'oni', 'kitsune', 'tengu', 'tanuki'];
    case 5:
      return ['boss', 'tengu', 'kitsune'];
    default:
      return ['tanuki', 'tengu', 'oni', 'kitsune'];
  }
}

export function queueWave(state: SimState3D, wave: number): void {
  state.wave = wave;
  state.waveBannerTimer = 2.0;
  state.waveTransitionTimer = 0;
  state.enemiesRemainingToSpawn = [...getWaveComposition(wave)];
  state.spawnTimer = 0.25;
  if (wave === MAX_WAVES) {
    state.events.push({ type: 'boss_enter' });
  }
}

export function resetRunState3D(state: SimState3D, mode: 'playing' | 'title' = 'playing'): void {
  const best = Math.max(state.bestScore, state.score);
  const fresh = createInitialState3D(best);
  Object.assign(state, fresh);
  state.mode = mode;
  if (mode === 'playing') {
    queueWave(state, 1);
  }
}

export function drainEvents3D(state: SimState3D): SimEvent3D[] {
  if (state.events.length === 0) return [];
  const copy = state.events.slice();
  state.events.length = 0;
  return copy;
}

export function calculateScore(baseValue: number, combo: number): number {
  const mult = 1 + Math.min(3, Math.floor(combo / 3) * 0.25);
  return Math.round(baseValue * mult);
}

export function addTrauma(state: SimState3D, amount: number): void {
  state.trauma = Math.min(1, state.trauma + amount);
}

export function createEnemy3D(state: SimState3D, kind: EnemyKind, x: number, z: number): Enemy3D {
  const id = state.nextEntityId++;
  const dx = state.player.x - x;
  const dz = state.player.z - z;
  const len = Math.hypot(dx, dz) || 1;
  switch (kind) {
    case 'tanuki':
      return {
        id,
        kind,
        x,
        y: 0,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        facingX: dx / len,
        facingZ: dz / len,
        screenFacing: dx >= 0 ? 1 : -1,
        radius: 0.65,
        height: 1.35,
        hp: 46,
        maxHp: 46,
        damage: 1,
        scoreValue: 100,
        state: 'move',
        stateTimer: 0.8,
        attackCooldown: 0.75 + (id % 3) * 0.25,
        hasToken: false,
        hitFlashTimer: 0,
        koTimer: 0,
        phaseAngle: id * 1.1,
        targetX: state.player.x,
        targetZ: state.player.z,
        patternIndex: 0,
        squashX: 1,
        squashY: 1,
      };
    case 'tengu':
      return {
        id,
        kind,
        x,
        y: 1.5,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        facingX: dx / len,
        facingZ: dz / len,
        screenFacing: dx >= 0 ? 1 : -1,
        radius: 0.72,
        height: 2.0,
        hp: 62,
        maxHp: 62,
        damage: 1,
        scoreValue: 180,
        state: 'move',
        stateTimer: 1.0,
        attackCooldown: 1.15 + (id % 3) * 0.3,
        hasToken: false,
        hitFlashTimer: 0,
        koTimer: 0,
        phaseAngle: id * 1.7,
        targetX: state.player.x,
        targetZ: state.player.z,
        patternIndex: 0,
        squashX: 1,
        squashY: 1,
      };
    case 'oni':
      return {
        id,
        kind,
        x,
        y: 0,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        facingX: dx / len,
        facingZ: dz / len,
        screenFacing: dx >= 0 ? 1 : -1,
        radius: 0.92,
        height: 2.5,
        hp: 120,
        maxHp: 120,
        damage: 2,
        scoreValue: 260,
        state: 'move',
        stateTimer: 1.1,
        attackCooldown: 1.05,
        hasToken: false,
        hitFlashTimer: 0,
        koTimer: 0,
        phaseAngle: id * 0.85,
        targetX: state.player.x,
        targetZ: state.player.z,
        patternIndex: 0,
        squashX: 1,
        squashY: 1,
      };
    case 'kitsune':
      return {
        id,
        kind,
        x,
        y: 0.85,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        facingX: dx / len,
        facingZ: dz / len,
        screenFacing: dx >= 0 ? 1 : -1,
        radius: 0.72,
        height: 1.9,
        hp: 78,
        maxHp: 78,
        damage: 1,
        scoreValue: 240,
        state: 'move',
        stateTimer: 0.9,
        attackCooldown: 1.3,
        hasToken: false,
        hitFlashTimer: 0,
        koTimer: 0,
        phaseAngle: id * 2.1,
        targetX: state.player.x,
        targetZ: state.player.z,
        patternIndex: 0,
        squashX: 1,
        squashY: 1,
      };
    case 'boss':
      return {
        id,
        kind: 'boss',
        x: 0,
        y: 1.2,
        z: -5.5,
        vx: 0,
        vy: 0,
        vz: 0,
        facingX: 0,
        facingZ: 1,
        screenFacing: -1,
        radius: 1.4,
        height: 3.8,
        hp: 520,
        maxHp: 520,
        damage: 2,
        scoreValue: 1800,
        state: 'move',
        stateTimer: 1.1,
        attackCooldown: 1.1,
        hasToken: true,
        hitFlashTimer: 0,
        koTimer: 0,
        phaseAngle: 0,
        targetX: 0,
        targetZ: 2.0,
        patternIndex: 0,
        squashX: 1,
        squashY: 1,
      };
  }
}

export function countActiveTokens(enemies: Enemy3D[]): number {
  let count = 0;
  for (const e of enemies) {
    if (e.hasToken && e.state !== 'ko' && e.kind !== 'boss') count++;
  }
  return count;
}

export function acquireAttackToken(enemy: Enemy3D, enemies: Enemy3D[]): boolean {
  if (enemy.kind === 'boss') return true;
  if (enemy.hasToken) return true;
  if (countActiveTokens(enemies) < MAX_ATTACK_TOKENS) {
    enemy.hasToken = true;
    return true;
  }
  return false;
}

export function releaseAttackToken(enemy: Enemy3D): void {
  if (enemy.kind !== 'boss') enemy.hasToken = false;
}

export function startAttack3D(state: SimState3D, forceHeavy = false): boolean {
  const p = state.player;
  if (p.hurtTimer > 0 || p.dashTimer > 0 || p.tempestTimer > 0) return false;
  if (p.attackPhase === 'windup' || p.attackPhase === 'active') return false;

  if (forceHeavy) {
    p.comboStep = 2;
    p.isHeavySpin = true;
  } else if (p.attackPhase === 'recovery' || p.comboResetTimer > 0) {
    p.comboStep = ((p.comboStep + 1) % 3) as 0 | 1 | 2;
    p.isHeavySpin = false;
  } else {
    p.comboStep = 0;
    p.isHeavySpin = false;
  }

  // Soft target-assist toward nearest enemy within 5.5m
  let bestEnemy: Enemy3D | null = null;
  let bestDist = 5.5;
  for (const e of state.enemies) {
    if (e.state === 'ko') continue;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d < bestDist) {
      bestDist = d;
      bestEnemy = e;
    }
  }
  if (bestEnemy) {
    const dx = bestEnemy.x - p.x;
    const dz = bestEnemy.z - p.z;
    const len = Math.hypot(dx, dz) || 1;
    p.facingX = dx / len;
    p.facingZ = dz / len;
    p.screenFacing = p.facingX >= 0 ? 1 : -1;
  }

  const spec = p.isHeavySpin ? HEAVY_SPEC : ATTACK_SPECS[p.comboStep];
  p.weaponDrawn = true;
  p.sheatheIdleTimer = SHEATHE_IDLE_DELAY;
  p.skillAnim = 'none';
  p.skillTimer = 0;
  p.attackPhase = 'windup';
  p.attackTimer = spec.windup;
  p.attackPhaseDuration = spec.windup;
  p.comboResetTimer = 0.62;
  p.attackHitIds = [];
  p.vx = p.facingX * spec.lunge;
  p.vz = p.facingZ * spec.lunge;
  p.squashX = p.isHeavySpin ? 1.12 : 1.14;
  p.squashY = p.isHeavySpin ? 0.90 : 0.91;
  return true;
}

export function startDash3D(state: SimState3D, dirX: number, dirZ: number): boolean {
  const p = state.player;
  if (p.dashCooldown > 0 || p.dashTimer > 0 || p.tempestTimer > 0) return false;
  const len = Math.hypot(dirX, dirZ);
  const nx = len > 0.01 ? dirX / len : p.facingX;
  const nz = len > 0.01 ? dirZ / len : p.facingZ;
  p.dashDirX = nx;
  p.dashDirZ = nz;
  p.facingX = nx;
  p.facingZ = nz;
  if (Math.abs(nx) > 0.1) p.screenFacing = nx >= 0 ? 1 : -1;
  p.weaponDrawn = true;
  p.sheatheIdleTimer = SHEATHE_IDLE_DELAY;
  p.skillAnim = 'none';
  p.skillTimer = 0;
  p.dashTimer = PLAYER_DASH_DURATION;
  p.dashCooldown = PLAYER_DASH_COOLDOWN;
  p.dashHitIds = [];
  p.invulnTimer = Math.max(p.invulnTimer, PLAYER_DASH_DURATION + 0.08);
  p.attackPhase = 'none';
  p.vx = nx * PLAYER_DASH_SPEED;
  p.vz = nz * PLAYER_DASH_SPEED;
  p.vy = 0;
  p.squashX = 1.24;
  p.squashY = 0.84;
  state.slashEffects.push({
    id: state.nextEntityId++,
    x: p.x + nx * 0.9,
    y: p.y + 0.95,
    z: p.z + nz * 0.9,
    angle: Math.atan2(nx, nz),
    comboStep: 1,
    radius: 2.6,
    arcSpan: Math.PI * 0.95,
    life: 0.22,
    maxLife: 0.22,
    isTempest: false,
  });
  state.events.push({ type: 'dash', x: p.x, y: p.y + 0.8, z: p.z });
  return true;
}

function findSoftTargetDir(state: SimState3D, maxDist = 11): { dx: number; dz: number } {
  const p = state.player;
  let best: Enemy3D | null = null;
  let bestD = maxDist;
  for (const e of state.enemies) {
    if (e.state === 'ko') continue;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  if (best) {
    const dx = best.x - p.x;
    const dz = best.z - p.z;
    const len = Math.hypot(dx, dz) || 1;
    return { dx: dx / len, dz: dz / len };
  }
  return { dx: p.facingX, dz: p.facingZ };
}

export function throwShuriken3D(state: SimState3D): boolean {
  const p = state.player;
  if (p.shurikenCooldown > 0 || p.hurtTimer > 0 || p.tempestTimer > 0 || state.pendingOutcome !== 'none') {
    return false;
  }
  const { dx, dz } = findSoftTargetDir(state, 13);
  p.facingX = dx;
  p.facingZ = dz;
  if (Math.abs(dx) > 0.1) p.screenFacing = dx >= 0 ? 1 : -1;
  p.weaponDrawn = true;
  p.sheatheIdleTimer = SHEATHE_IDLE_DELAY;
  p.shurikenCooldown = SHURIKEN_COOLDOWN;
  p.skillAnim = 'shuriken';
  p.skillDuration = 0.26;
  p.skillTimer = 0.26;
  p.attackPhase = 'none';

  const speed = 19.5;
  state.projectiles.push({
    id: state.nextEntityId++,
    owner: 'player',
    kind: 'shuriken',
    x: p.x + dx * 0.85,
    y: p.y + 0.95,
    z: p.z + dz * 0.85,
    vx: dx * speed,
    vy: 0,
    vz: dz * speed,
    radius: 0.56,
    damage: 22,
    life: 1.5,
    parried: false,
  });
  state.events.push({ type: 'shuriken', x: p.x, y: p.y + 0.95, z: p.z });
  return true;
}

export function throwKunaiFan3D(state: SimState3D): boolean {
  const p = state.player;
  if (p.kunaiCooldown > 0 || p.hurtTimer > 0 || p.tempestTimer > 0 || state.pendingOutcome !== 'none') {
    return false;
  }
  const { dx, dz } = findSoftTargetDir(state, 12);
  p.facingX = dx;
  p.facingZ = dz;
  if (Math.abs(dx) > 0.1) p.screenFacing = dx >= 0 ? 1 : -1;
  p.weaponDrawn = true;
  p.sheatheIdleTimer = SHEATHE_IDLE_DELAY;
  p.kunaiCooldown = KUNAI_COOLDOWN;
  p.skillAnim = 'kunai';
  p.skillDuration = 0.3;
  p.skillTimer = 0.3;
  p.attackPhase = 'none';

  const baseAngle = Math.atan2(dx, dz);
  const spread = 0.22;
  const speed = 22.0;
  for (const offset of [-spread, 0, spread]) {
    const a = baseAngle + offset;
    const vx = Math.sin(a) * speed;
    const vz = Math.cos(a) * speed;
    state.projectiles.push({
      id: state.nextEntityId++,
      owner: 'player',
      kind: 'kunai',
      x: p.x + Math.sin(a) * 0.85,
      y: p.y + 0.95,
      z: p.z + Math.cos(a) * 0.85,
      vx,
      vy: 0,
      vz,
      radius: 0.48,
      damage: 18,
      life: 1.25,
      parried: false,
    });
  }
  state.events.push({ type: 'kunai', x: p.x, y: p.y + 0.95, z: p.z });
  return true;
}

export function toggleWeaponDraw3D(state: SimState3D): boolean {
  const p = state.player;
  if (p.attackPhase !== 'none' || p.dashTimer > 0 || p.tempestTimer > 0 || p.hurtTimer > 0) return false;
  p.weaponDrawn = !p.weaponDrawn;
  p.sheatheIdleTimer = p.weaponDrawn ? SHEATHE_IDLE_DELAY : 0;
  p.skillAnim = p.weaponDrawn ? 'draw' : 'sheathe';
  p.skillDuration = p.weaponDrawn ? 0.28 : 0.34;
  p.skillTimer = p.skillDuration;
  state.events.push({ type: p.weaponDrawn ? 'draw' : 'sheathe', x: p.x, y: p.y + 0.9, z: p.z });
  return true;
}

export function triggerTempest3D(state: SimState3D): boolean {
  const p = state.player;
  if (p.spirit < SPIRIT_ORB_COST || p.tempestTimer > 0 || state.pendingOutcome !== 'none') return false;
  p.spirit -= SPIRIT_ORB_COST;
  p.weaponDrawn = true;
  p.sheatheIdleTimer = SHEATHE_IDLE_DELAY;
  p.skillAnim = 'none';
  p.skillTimer = 0;
  p.tempestTimer = 0.72;
  p.tempestPulseTimer = 0;
  p.tempestHitIds = [];
  p.invulnTimer = Math.max(p.invulnTimer, 0.78);
  p.attackPhase = 'none';
  state.tempestTintTimer = 0.72;
  state.hitstopTimer = Math.max(state.hitstopTimer, 0.055);
  addTrauma(state, 0.6);
  state.events.push({ type: 'tempest', x: p.x, y: p.y + 1.0, z: p.z });
  state.floatingTexts.push({
    id: state.nextEntityId++,
    x: p.x,
    y: p.y + 2.8,
    z: p.z,
    vy: 1.4,
    text: 'SAKURA TEMPEST!',
    color: '#ffe082',
    life: 0.85,
    maxLife: 0.85,
    scale: 1.2,
  });
  return true;
}

export function damagePlayer3D(state: SimState3D, amount: number, sourceX: number, sourceZ: number): boolean {
  const p = state.player;
  if (p.invulnTimer > 0 || state.pendingOutcome !== 'none' || state.mode !== 'playing') return false;
  p.hp = Math.max(0, p.hp - amount);
  state.damageTaken += amount;
  p.invulnTimer = 0.88;
  p.hurtTimer = 0.22;
  p.hitFlashTimer = 0.14;
  p.attackPhase = 'none';
  const dx = p.x - sourceX;
  const dz = p.z - sourceZ;
  const len = Math.hypot(dx, dz) || 1;
  p.vx = (dx / len) * 7.2;
  p.vz = (dz / len) * 7.2;
  p.vy = 4.6;
  p.grounded = false;
  p.squashX = 0.78;
  p.squashY = 1.25;
  state.combo = 0;
  state.comboTimer = 0;
  state.hitstopTimer = Math.max(state.hitstopTimer, 0.05);
  addTrauma(state, 0.55);
  state.events.push({ type: 'player_hurt', x: p.x, y: p.y + 1.0, z: p.z, value: amount });
  state.floatingTexts.push({
    id: state.nextEntityId++,
    x: p.x,
    y: p.y + 2.3,
    z: p.z,
    vy: 1.6,
    text: `-${amount}`,
    color: '#ff6e7a',
    life: 0.68,
    maxLife: 0.68,
    scale: 1.15,
  });

  if (p.hp <= 0) {
    state.pendingOutcome = 'gameover';
    state.defeatDelayTimer = 0.55;
    state.bestScore = Math.max(state.bestScore, state.score);
  }
  return true;
}

export function damageEnemy3D(
  state: SimState3D,
  enemy: Enemy3D,
  amount: number,
  knockX: number,
  knockZ: number,
  isHeavy = false,
  customLabel?: string
): void {
  if (enemy.state === 'ko') return;
  enemy.hp -= amount;
  enemy.hitFlashTimer = 0.1;
  const resistance = enemy.kind === 'boss' ? 0.18 : enemy.kind === 'oni' ? 0.45 : 1.0;
  enemy.vx += knockX * resistance;
  enemy.vz += knockZ * resistance;
  if (enemy.kind === 'tanuki') enemy.vy = Math.max(enemy.vy, 3.2 * resistance);
  enemy.squashX = 0.78;
  enemy.squashY = 1.22;

  state.combo += 1;
  if (state.combo > state.maxCombo) state.maxCombo = state.combo;
  state.comboTimer = COMBO_DECAY_TIME;
  state.player.spirit = Math.min(state.player.maxSpirit, state.player.spirit + (enemy.kind === 'boss' ? 8 : 11));

  const isCrit = isHeavy || state.combo >= 8;
  state.floatingTexts.push({
    id: state.nextEntityId++,
    x: enemy.x + (Math.random() - 0.5) * 0.4,
    y: enemy.y + enemy.height + 0.35,
    z: enemy.z,
    vy: 1.9,
    text: customLabel ?? `${amount}`,
    color: customLabel ? '#ffe082' : isCrit ? '#ffb3c6' : '#fff7eb',
    life: 0.62,
    maxLife: 0.62,
    scale: isCrit || customLabel ? 1.18 : 0.95,
  });

  if (enemy.hp <= 0) {
    enemy.hp = 0;
    enemy.state = 'ko';
    enemy.koTimer = enemy.kind === 'boss' ? 1.0 : 0.42;
    releaseAttackToken(enemy);
    enemy.vy = enemy.kind === 'boss' ? 4.5 : 6.2;
    const gained = calculateScore(enemy.scoreValue, state.combo);
    state.score += gained;
    if (state.score > state.bestScore) state.bestScore = state.score;
    state.kills += 1;
    state.hitstopTimer = Math.max(state.hitstopTimer, enemy.kind === 'boss' ? 0.12 : 0.062);
    addTrauma(state, enemy.kind === 'boss' ? 0.85 : 0.35);
    state.events.push({ type: 'kill', x: enemy.x, y: enemy.y + enemy.height * 0.5, z: enemy.z, value: gained });

    const spiritCount = enemy.kind === 'boss' ? 6 : enemy.kind === 'oni' ? 2 : 1;
    for (let i = 0; i < spiritCount; i++) {
      const ang = (i / Math.max(1, spiritCount)) * Math.PI * 2;
      state.pickups.push({
        id: state.nextEntityId++,
        kind: 'spirit',
        x: enemy.x,
        y: enemy.y + 0.8,
        z: enemy.z,
        vx: Math.cos(ang) * 2.4,
        vy: 4.5,
        vz: Math.sin(ang) * 2.4,
        value: 16,
        life: 10,
      });
    }
    if (state.player.hp < state.player.maxHp && (enemy.kind === 'oni' || state.kills % 4 === 0)) {
      state.pickups.push({
        id: state.nextEntityId++,
        kind: 'dango',
        x: enemy.x,
        y: enemy.y + 0.8,
        z: enemy.z,
        vx: (Math.random() - 0.5) * 2.0,
        vy: 5.5,
        vz: (Math.random() - 0.5) * 2.0,
        value: 1,
        life: 12,
      });
    }
  } else {
    state.hitstopTimer = Math.max(state.hitstopTimer, isHeavy ? 0.048 : 0.03);
    addTrauma(state, isHeavy ? 0.28 : 0.14);
    state.events.push({
      type: isHeavy ? 'hit_heavy' : 'hit_light',
      x: enemy.x,
      y: enemy.y + enemy.height * 0.5,
      z: enemy.z,
      combo: state.combo,
    });
  }
}

export function resolveArcHitsAndParries(
  state: SimState3D,
  centerX: number,
  centerZ: number,
  dirX: number,
  dirZ: number,
  reach: number,
  halfArcRad: number,
  damage: number,
  knock: number,
  isHeavy: boolean,
  hitIds: number[]
): void {
  const fullCircle = halfArcRad >= Math.PI - 0.01;
  // 1. Deflect enemy projectiles inside slash arc
  for (const proj of state.projectiles) {
    if (proj.owner !== 'enemy') continue;
    const dx = proj.x - centerX;
    const dz = proj.z - centerZ;
    const d = Math.hypot(dx, dz);
    if (d <= reach + proj.radius) {
      let inArc = fullCircle || d < 1.1;
      if (!inArc) {
        const dot = (dx / d) * dirX + (dz / d) * dirZ;
        inArc = Math.acos(Math.max(-1, Math.min(1, dot))) <= halfArcRad;
      }
      if (inArc) {
        proj.owner = 'player';
        proj.parried = true;
        proj.vx = -proj.vx * 1.65;
        proj.vz = -proj.vz * 1.65;
        proj.vy = 0;
        proj.damage = 52;
        proj.life = 2.6;
        state.parries += 1;
        state.score += calculateScore(130, state.combo);
        if (state.score > state.bestScore) state.bestScore = state.score;
        state.player.spirit = Math.min(state.player.maxSpirit, state.player.spirit + 30);
        state.combo += 2;
        if (state.combo > state.maxCombo) state.maxCombo = state.combo;
        state.comboTimer = COMBO_DECAY_TIME;
        state.hitstopTimer = Math.max(state.hitstopTimer, 0.068);
        addTrauma(state, 0.42);
        state.events.push({ type: 'parry', x: proj.x, y: proj.y, z: proj.z });
        state.floatingTexts.push({
          id: state.nextEntityId++,
          x: proj.x,
          y: proj.y + 0.8,
          z: proj.z,
          vy: 1.8,
          text: 'PARRY!',
          color: '#ffe07d',
          life: 0.78,
          maxLife: 0.78,
          scale: 1.25,
        });
      }
    }
  }

  // 2. Hit enemies in 3D hack-and-slash cone/circle
  for (const e of state.enemies) {
    if (e.state === 'ko' || hitIds.includes(e.id)) continue;
    const dx = e.x - centerX;
    const dz = e.z - centerZ;
    const d = Math.hypot(dx, dz);
    if (d <= reach + e.radius) {
      let inArc = fullCircle || d < 1.2;
      if (!inArc) {
        const dot = (dx / (d || 1)) * dirX + (dz / (d || 1)) * dirZ;
        inArc = Math.acos(Math.max(-1, Math.min(1, dot))) <= halfArcRad;
      }
      if (inArc) {
        hitIds.push(e.id);
        const nx = d > 0.01 ? dx / d : dirX;
        const nz = d > 0.01 ? dz / d : dirZ;
        damageEnemy3D(state, e, damage, nx * knock, nz * knock, isHeavy);
      }
    }
  }
}

function clampToArena(obj: { x: number; z: number; vx: number; vz: number }, radius: number): void {
  const maxR = ARENA_RADIUS - radius;
  const dist = Math.hypot(obj.x, obj.z);
  if (dist > maxR && dist > 0.001) {
    const nx = obj.x / dist;
    const nz = obj.z / dist;
    obj.x = nx * maxR;
    obj.z = nz * maxR;
    const radialDot = obj.vx * nx + obj.vz * nz;
    if (radialDot > 0) {
      obj.vx -= radialDot * nx;
      obj.vz -= radialDot * nz;
    }
  }
}

export function stepPlayer3D(state: SimState3D, input: Input3D, dt: number): void {
  const p = state.player;
  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  if (p.hurtTimer > 0) p.hurtTimer = Math.max(0, p.hurtTimer - dt);
  if (p.hitFlashTimer > 0) p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
  if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  if (p.shurikenCooldown > 0) p.shurikenCooldown = Math.max(0, p.shurikenCooldown - dt);
  if (p.kunaiCooldown > 0) p.kunaiCooldown = Math.max(0, p.kunaiCooldown - dt);
  if (p.comboResetTimer > 0) p.comboResetTimer = Math.max(0, p.comboResetTimer - dt);
  if (p.skillTimer > 0) {
    p.skillTimer = Math.max(0, p.skillTimer - dt);
    if (p.skillTimer <= 0) p.skillAnim = 'none';
  }

  // Automatic serene katana sheathe after idle peace window
  if (p.weaponDrawn && p.attackPhase === 'none' && p.dashTimer <= 0 && p.tempestTimer <= 0 && p.skillTimer <= 0) {
    p.sheatheIdleTimer -= dt;
    if (p.sheatheIdleTimer <= 0) {
      p.weaponDrawn = false;
      p.skillAnim = 'sheathe';
      p.skillDuration = 0.34;
      p.skillTimer = 0.34;
      state.events.push({ type: 'sheathe', x: p.x, y: p.y + 0.9, z: p.z });
    }
  }

  const damp = 1 - Math.exp(-15 * dt);
  p.squashX += (1 - p.squashX) * damp;
  p.squashY += (1 - p.squashY) * damp;

  if (input.jumpJustPressed) p.jumpBufferTimer = JUMP_BUFFER_TIME;
  else if (p.jumpBufferTimer > 0) p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);

  if (input.attackJustPressed || input.heavyJustPressed) p.attackBufferTimer = ATTACK_BUFFER_TIME;
  else if (p.attackBufferTimer > 0) p.attackBufferTimer = Math.max(0, p.attackBufferTimer - dt);

  if (input.dashJustPressed) p.dashBufferTimer = DASH_BUFFER_TIME;
  else if (p.dashBufferTimer > 0) p.dashBufferTimer = Math.max(0, p.dashBufferTimer - dt);

  if (input.tempestJustPressed && state.pendingOutcome === 'none') {
    triggerTempest3D(state);
  } else if (input.shurikenJustPressed && state.pendingOutcome === 'none') {
    throwShuriken3D(state);
  } else if (input.kunaiJustPressed && state.pendingOutcome === 'none') {
    throwKunaiFan3D(state);
  } else if (input.drawToggleJustPressed && state.pendingOutcome === 'none') {
    toggleWeaponDraw3D(state);
  }

  const moveLen = Math.hypot(input.moveX, input.moveZ);
  const mx = moveLen > 1 ? input.moveX / moveLen : input.moveX;
  const mz = moveLen > 1 ? input.moveZ / moveLen : input.moveZ;

  if (moveLen > 0.08 && p.dashTimer <= 0 && p.attackPhase !== 'active' && p.hurtTimer <= 0) {
    p.facingX = mx / (Math.hypot(mx, mz) || 1);
    p.facingZ = mz / (Math.hypot(mx, mz) || 1);
    if (Math.abs(mx) > 0.1) p.screenFacing = mx >= 0 ? 1 : -1;
  }

  // Sakura Tempest flurry
  if (p.tempestTimer > 0) {
    p.tempestTimer = Math.max(0, p.tempestTimer - dt);
    p.tempestPulseTimer -= dt;
    p.vx *= 0.85;
    p.vz *= 0.85;
    if (p.tempestPulseTimer <= 0) {
      p.tempestPulseTimer = 0.1;
      p.tempestHitIds = [];
      state.slashEffects.push({
        id: state.nextEntityId++,
        x: p.x,
        y: p.y + 1.0,
        z: p.z,
        angle: Math.random() * Math.PI * 2,
        comboStep: 2,
        radius: 5.2,
        arcSpan: Math.PI * 2,
        life: 0.22,
        maxLife: 0.22,
        isTempest: true,
      });
      state.afterimages.push({
        x: p.x,
        y: p.y,
        z: p.z,
        screenFacing: p.screenFacing,
        alpha: 0.72,
        color: 0xff8fab,
      });
      resolveArcHitsAndParries(state, p.x, p.z, 1, 0, 5.4, Math.PI, 26, 7.5, true, p.tempestHitIds);
    }
  } else {
    if (p.dashBufferTimer > 0 && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      if (startDash3D(state, moveLen > 0.1 ? mx : p.facingX, moveLen > 0.1 ? mz : p.facingZ)) {
        p.dashBufferTimer = 0;
      }
    }

    if (p.attackBufferTimer > 0 && p.dashTimer <= 0 && p.hurtTimer <= 0) {
      if (input.hasAimDir && p.attackPhase === 'none') {
        p.facingX = input.aimDirX;
        p.facingZ = input.aimDirZ;
        if (Math.abs(input.aimDirX) > 0.1) p.screenFacing = input.aimDirX >= 0 ? 1 : -1;
      }
      if (startAttack3D(state, input.heavyJustPressed)) {
        p.attackBufferTimer = 0;
      }
    }
  }

  if (p.dashTimer > 0) {
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    p.vx = p.dashDirX * PLAYER_DASH_SPEED;
    p.vz = p.dashDirZ * PLAYER_DASH_SPEED;
    p.vy = 0;
    // Directional Dash Slash damages & pierces enemies directly along the dash path
    resolveArcHitsAndParries(
      state,
      p.x,
      p.z,
      p.dashDirX,
      p.dashDirZ,
      2.35,
      Math.PI * 0.65,
      30,
      7.4,
      true,
      p.dashHitIds
    );
    if (Math.random() < 0.78) {
      state.afterimages.push({
        x: p.x,
        y: p.y,
        z: p.z,
        screenFacing: p.screenFacing,
        alpha: 0.65,
        color: 0xe29cff,
      });
    }
  } else if (p.tempestTimer <= 0) {
    if (p.attackPhase !== 'none') {
      p.attackTimer -= dt;
      const spec = p.isHeavySpin ? HEAVY_SPEC : ATTACK_SPECS[p.comboStep];
      if (p.attackPhase === 'windup' && p.attackTimer <= 0) {
        p.attackPhase = 'active';
        p.attackTimer = spec.active;
        p.attackPhaseDuration = spec.active;
        const yaw = Math.atan2(p.facingX, p.facingZ);
        state.slashEffects.push({
          id: state.nextEntityId++,
          x: p.x,
          y: p.y + 1.0,
          z: p.z,
          angle: yaw,
          comboStep: p.comboStep,
          radius: spec.reach * 0.9,
          arcSpan: spec.halfArcRad * 2,
          life: p.isHeavySpin ? 0.28 : 0.2,
          maxLife: p.isHeavySpin ? 0.28 : 0.2,
          isTempest: false,
        });
        state.events.push({ type: 'slash', x: p.x, y: p.y + 1.0, z: p.z, comboStep: p.comboStep });
      } else if (p.attackPhase === 'active') {
        resolveArcHitsAndParries(
          state,
          p.x,
          p.z,
          p.facingX,
          p.facingZ,
          spec.reach,
          spec.halfArcRad,
          spec.damage,
          spec.knock,
          p.comboStep === 2 || p.isHeavySpin,
          p.attackHitIds
        );
        if (p.attackTimer <= 0) {
          p.attackPhase = 'recovery';
          p.attackTimer = spec.recovery;
          p.attackPhaseDuration = spec.recovery;
        }
      } else if (p.attackPhase === 'recovery' && p.attackTimer <= 0) {
        p.attackPhase = 'none';
      }
    }

    if (p.hurtTimer <= 0) {
      const factor = p.attackPhase === 'none' ? 1 : 0.35;
      const tvx = mx * PLAYER_SPEED * factor;
      const tvz = mz * PLAYER_SPEED * factor;
      const accel = p.grounded ? 16 : 10;
      p.vx += (tvx - p.vx) * (1 - Math.exp(-accel * dt));
      p.vz += (tvz - p.vz) * (1 - Math.exp(-accel * dt));
    } else {
      p.vx *= 1 - Math.exp(-8 * dt);
      p.vz *= 1 - Math.exp(-8 * dt);
    }

    if (p.grounded) {
      p.coyoteTimer = COYOTE_TIME;
      p.jumpsRemaining = 2;
    } else if (p.coyoteTimer > 0) {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (p.jumpBufferTimer > 0 && p.hurtTimer <= 0) {
      if (p.coyoteTimer > 0) {
        p.vy = PLAYER_JUMP_VEL;
        p.grounded = false;
        p.coyoteTimer = 0;
        p.jumpsRemaining = 1;
        p.jumpBufferTimer = 0;
        p.squashX = 0.82;
        p.squashY = 1.24;
        state.events.push({ type: 'jump', x: p.x, y: p.y, z: p.z });
      } else if (p.jumpsRemaining > 0) {
        p.vy = PLAYER_DOUBLE_JUMP_VEL;
        p.jumpsRemaining = 0;
        p.jumpBufferTimer = 0;
        p.squashX = 0.84;
        p.squashY = 1.2;
        state.afterimages.push({
          x: p.x,
          y: p.y,
          z: p.z,
          screenFacing: p.screenFacing,
          alpha: 0.55,
          color: 0xffc2d1,
        });
        state.events.push({ type: 'jump', x: p.x, y: p.y, z: p.z });
      }
    }

    if (!input.jumpHeld && p.vy > 3.2) {
      p.vy *= 0.72;
    }

    p.vy -= GRAVITY * dt;
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.z += p.vz * dt;

  if (p.grounded) {
    p.walkDist += Math.hypot(p.vx, p.vz) * dt;
  }

  clampToArena(p, p.radius);

  const wasGrounded = p.grounded;
  if (p.y <= 0) {
    p.y = 0;
    p.vy = 0;
    p.grounded = true;
  }
  if (!wasGrounded && p.grounded) {
    p.squashX = 1.22;
    p.squashY = 0.78;
    state.events.push({ type: 'land', x: p.x, y: 0, z: p.z });
  }
}

export function stepEnemies3D(state: SimState3D, dt: number): void {
  const p = state.player;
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
      e.z += e.vz * dt;
      e.vy -= GRAVITY * 0.75 * dt;
      if (e.y < 0) {
        e.y = 0;
        e.vy = -e.vy * 0.25;
        e.vx *= 0.65;
        e.vz *= 0.65;
      }
      if (e.koTimer <= 0) state.enemies.splice(i, 1);
      continue;
    }

    const dx = p.x - e.x;
    const dz = p.z - e.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    e.facingX = dirX;
    e.facingZ = dirZ;
    if (Math.abs(dx) > 0.15) e.screenFacing = dx >= 0 ? 1 : -1;
    e.attackCooldown = Math.max(0, e.attackCooldown - dt);
    e.phaseAngle += dt;

    if (e.kind === 'tanuki') {
      if (e.state === 'move') {
        e.vx += (dirX * 3.1 - e.vx) * (1 - Math.exp(-6 * dt));
        e.vz += (dirZ * 3.1 - e.vz) * (1 - Math.exp(-6 * dt));
        if (e.y <= 0.01 && e.attackCooldown <= 0 && dist < 5.5 && acquireAttackToken(e, state.enemies)) {
          e.state = 'telegraph';
          e.stateTimer = 0.45;
          e.targetX = p.x;
          e.targetZ = p.z;
          e.vx *= 0.2;
          e.vz *= 0.2;
          e.squashX = 1.28;
          e.squashY = 0.7;
          state.events.push({ type: 'telegraph', x: e.x, y: e.y + 1.4, z: e.z });
        }
      } else if (e.state === 'telegraph') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          const adx = e.targetX - e.x;
          const adz = e.targetZ - e.z;
          const al = Math.hypot(adx, adz) || 1;
          e.vx = (adx / al) * 9.5;
          e.vz = (adz / al) * 9.5;
          e.vy = 6.8;
          e.state = 'attack';
          e.stateTimer = 0.55;
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.y <= 0.02 || e.stateTimer <= 0) {
          releaseAttackToken(e);
          e.state = 'recover';
          e.stateTimer = 0.48;
          e.attackCooldown = 1.3;
        }
      } else {
        e.stateTimer -= dt;
        e.vx *= 0.85;
        e.vz *= 0.85;
        if (e.stateTimer <= 0) e.state = 'move';
      }
      e.vy -= GRAVITY * 0.85 * dt;
      e.y += e.vy * dt;
      if (e.y < 0) {
        e.y = 0;
        e.vy = 0;
      }
    } else if (e.kind === 'tengu') {
      const desiredDist = 7.0;
      const desiredX = p.x - dirX * desiredDist;
      const desiredZ = p.z - dirZ * desiredDist;
      if (e.state === 'move') {
        e.vx += ((desiredX - e.x) * 1.3 - e.vx) * (1 - Math.exp(-4 * dt));
        e.vz += ((desiredZ - e.z) * 1.3 - e.vz) * (1 - Math.exp(-4 * dt));
        e.y = 1.35 + Math.sin(e.phaseAngle * 2.4) * 0.35;
        if (e.attackCooldown <= 0 && dist < 13 && acquireAttackToken(e, state.enemies)) {
          e.state = 'telegraph';
          e.stateTimer = 0.58;
          e.targetX = p.x;
          e.targetZ = p.z;
          state.events.push({ type: 'telegraph', x: e.x, y: e.y + 1.5, z: e.z });
        }
      } else if (e.state === 'telegraph') {
        e.stateTimer -= dt;
        e.vx *= 0.85;
        e.vz *= 0.85;
        e.targetX = p.x;
        e.targetZ = p.z;
        if (e.stateTimer <= 0) {
          const adx = e.targetX - e.x;
          const adz = e.targetZ - e.z;
          const al = Math.hypot(adx, adz) || 1;
          state.projectiles.push({
            id: state.nextEntityId++,
            owner: 'enemy',
            kind: 'orb',
            x: e.x + (adx / al) * 0.8,
            y: 1.0,
            z: e.z + (adz / al) * 0.8,
            vx: (adx / al) * 7.8,
            vy: 0,
            vz: (adz / al) * 7.8,
            radius: 0.42,
            damage: 1,
            life: 3.4,
            parried: false,
          });
          state.events.push({ type: 'enemy_shoot', x: e.x, y: 1.0, z: e.z });
          releaseAttackToken(e);
          e.state = 'recover';
          e.stateTimer = 0.48;
          e.attackCooldown = 2.05;
        }
      } else {
        e.stateTimer -= dt;
        e.vx *= 0.88;
        e.vz *= 0.88;
        if (e.stateTimer <= 0) e.state = 'move';
      }
    } else if (e.kind === 'oni') {
      if (e.state === 'move') {
        e.vx += (dirX * 2.2 - e.vx) * (1 - Math.exp(-5 * dt));
        e.vz += (dirZ * 2.2 - e.vz) * (1 - Math.exp(-5 * dt));
        if (e.attackCooldown <= 0 && dist < 8.5 && acquireAttackToken(e, state.enemies)) {
          e.state = 'telegraph';
          e.stateTimer = 0.6;
          e.targetX = p.x;
          e.targetZ = p.z;
          e.vx *= 0.2;
          e.vz *= 0.2;
          state.events.push({ type: 'telegraph', x: e.x, y: 2.2, z: e.z });
        }
      } else if (e.state === 'telegraph') {
        e.stateTimer -= dt;
        e.vx *= 0.8;
        e.vz *= 0.8;
        if (e.stateTimer <= 0) {
          const adx = e.targetX - e.x;
          const adz = e.targetZ - e.z;
          const al = Math.hypot(adx, adz) || 1;
          e.vx = (adx / al) * 12.2;
          e.vz = (adz / al) * 12.2;
          e.state = 'attack';
          e.stateTimer = 0.38;
          addTrauma(state, 0.16);
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          releaseAttackToken(e);
          e.state = 'recover';
          e.stateTimer = 0.72;
          e.attackCooldown = 1.65;
        }
      } else {
        e.stateTimer -= dt;
        e.vx *= 0.84;
        e.vz *= 0.84;
        if (e.stateTimer <= 0) e.state = 'move';
      }
    } else if (e.kind === 'kitsune') {
      if (e.state === 'move') {
        const orbitX = p.x + Math.cos(e.phaseAngle * 1.45) * 5.2;
        const orbitZ = p.z + Math.sin(e.phaseAngle * 1.45) * 5.2;
        e.vx += ((orbitX - e.x) * 2.1 - e.vx) * (1 - Math.exp(-5 * dt));
        e.vz += ((orbitZ - e.z) * 2.1 - e.vz) * (1 - Math.exp(-5 * dt));
        e.y = 0.7 + Math.sin(e.phaseAngle * 3.0) * 0.25;
        if (e.attackCooldown <= 0 && dist < 8.5 && acquireAttackToken(e, state.enemies)) {
          e.state = 'telegraph';
          e.stateTimer = 0.48;
          e.targetX = p.x;
          e.targetZ = p.z;
          state.events.push({ type: 'telegraph', x: e.x, y: 1.8, z: e.z });
        }
      } else if (e.state === 'telegraph') {
        e.stateTimer -= dt;
        e.vx *= 0.82;
        e.vz *= 0.82;
        if (e.stateTimer <= 0) {
          const adx = e.targetX - e.x;
          const adz = e.targetZ - e.z;
          const al = Math.hypot(adx, adz) || 1;
          e.vx = (adx / al) * 11.8;
          e.vz = (adz / al) * 11.8;
          e.state = 'attack';
          e.stateTimer = 0.42;
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          releaseAttackToken(e);
          e.state = 'recover';
          e.stateTimer = 0.48;
          e.attackCooldown = 1.6;
        }
      } else {
        e.stateTimer -= dt;
        e.vx *= 0.85;
        e.vz *= 0.85;
        if (e.stateTimer <= 0) e.state = 'move';
      }
    } else if (e.kind === 'boss') {
      stepBoss3D(state, e, dt);
    }

    e.x += e.vx * dt;
    e.z += e.vz * dt;
    clampToArena(e, e.radius);

    // Subtle enemy separation so hordes don't collapse into a single point
    for (let j = i - 1; j >= 0; j--) {
      const other = state.enemies[j];
      if (other.state === 'ko') continue;
      const sdx = e.x - other.x;
      const sdz = e.z - other.z;
      const sd = Math.hypot(sdx, sdz) || 0.01;
      const minSep = e.radius + other.radius;
      if (sd < minSep) {
        const push = (minSep - sd) * 2.5 * dt;
        e.x += (sdx / sd) * push;
        e.z += (sdz / sd) * push;
        other.x -= (sdx / sd) * push;
        other.z -= (sdz / sd) * push;
      }
    }

    // Contact damage against player
    const cd = Math.hypot(p.x - e.x, p.z - e.z);
    if (cd < p.radius + e.radius * 0.82 && Math.abs(p.y - e.y) < 1.8) {
      damagePlayer3D(state, e.damage, e.x, e.z);
    }
  }
}

function stepBoss3D(state: SimState3D, boss: Enemy3D, dt: number): void {
  const p = state.player;
  const enraged = boss.hp < boss.maxHp * 0.5;
  if (boss.state === 'move') {
    const hoverX = Math.cos(boss.phaseAngle * 0.7) * 5.8;
    const hoverZ = Math.sin(boss.phaseAngle * 0.7) * 5.8 - 1.5;
    boss.vx += ((hoverX - boss.x) * 1.4 - boss.vx) * (1 - Math.exp(-3.5 * dt));
    boss.vz += ((hoverZ - boss.z) * 1.4 - boss.vz) * (1 - Math.exp(-3.5 * dt));
    boss.y = 1.2 + Math.sin(boss.phaseAngle * 2.0) * 0.35;
    boss.stateTimer -= dt;
    if (boss.attackCooldown <= 0 && boss.stateTimer <= 0) {
      boss.state = 'telegraph';
      boss.patternIndex = (boss.patternIndex + 1) % 3;
      boss.stateTimer = enraged ? 0.55 : 0.72;
      boss.targetX = p.x;
      boss.targetZ = p.z;
      state.events.push({ type: 'telegraph', x: boss.x, y: 3.4, z: boss.z });
    }
  } else if (boss.state === 'telegraph') {
    boss.stateTimer -= dt;
    boss.vx *= 0.84;
    boss.vz *= 0.84;
    if (boss.patternIndex === 1) {
      boss.targetX = p.x;
      boss.targetZ = p.z;
    }
    if (boss.stateTimer <= 0) {
      if (boss.patternIndex === 0) {
        const count = enraged ? 5 : 3;
        const base = Math.atan2(p.x - boss.x, p.z - boss.z);
        for (let k = 0; k < count; k++) {
          const spread = (k - (count - 1) / 2) * 0.28;
          const speed = enraged ? 9.4 : 7.8;
          state.projectiles.push({
            id: state.nextEntityId++,
            owner: 'enemy',
            kind: 'feather',
            x: boss.x + Math.sin(base + spread) * 1.0,
            y: 1.0,
            z: boss.z + Math.cos(base + spread) * 1.0,
            vx: Math.sin(base + spread) * speed,
            vy: 0,
            vz: Math.cos(base + spread) * speed,
            radius: 0.48,
            damage: 1,
            life: 3.6,
            parried: false,
          });
        }
        state.events.push({ type: 'enemy_shoot', x: boss.x, y: 1.2, z: boss.z });
        boss.state = 'recover';
        boss.stateTimer = enraged ? 0.52 : 0.75;
        boss.attackCooldown = enraged ? 1.1 : 1.5;
      } else if (boss.patternIndex === 1) {
        const adx = boss.targetX - boss.x;
        const adz = boss.targetZ - boss.z;
        const al = Math.hypot(adx, adz) || 1;
        const speed = enraged ? 14.5 : 12.2;
        boss.vx = (adx / al) * speed;
        boss.vz = (adz / al) * speed;
        boss.y = 0.2;
        boss.state = 'attack';
        boss.stateTimer = 0.52;
        addTrauma(state, 0.3);
      } else {
        // Radial burst of 6 shrine orbs
        const count = enraged ? 8 : 6;
        for (let k = 0; k < count; k++) {
          const a = (k / count) * Math.PI * 2 + boss.phaseAngle;
          const speed = enraged ? 7.8 : 6.4;
          state.projectiles.push({
            id: state.nextEntityId++,
            owner: 'enemy',
            kind: 'wave',
            x: boss.x + Math.cos(a) * 1.1,
            y: 0.75,
            z: boss.z + Math.sin(a) * 1.1,
            vx: Math.cos(a) * speed,
            vy: 0,
            vz: Math.sin(a) * speed,
            radius: 0.5,
            damage: 1,
            life: 3.2,
            parried: false,
          });
        }
        addTrauma(state, 0.42);
        state.events.push({ type: 'enemy_shoot', x: boss.x, y: 0.8, z: boss.z });
        boss.state = 'recover';
        boss.stateTimer = enraged ? 0.6 : 0.85;
        boss.attackCooldown = enraged ? 1.15 : 1.6;
      }
    }
  } else if (boss.state === 'attack') {
    boss.stateTimer -= dt;
    if (boss.stateTimer <= 0) {
      boss.state = 'recover';
      boss.stateTimer = 0.62;
      boss.attackCooldown = enraged ? 1.0 : 1.45;
    }
  } else {
    boss.stateTimer -= dt;
    boss.vx *= 0.86;
    boss.vz *= 0.86;
    if (boss.stateTimer <= 0) {
      boss.state = 'move';
      boss.stateTimer = enraged ? 0.65 : 0.95;
    }
  }
}

export function stepProjectiles3D(state: SimState3D, dt: number): void {
  const p = state.player;
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const proj = state.projectiles[i];
    proj.life -= dt;
    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;
    proj.z += proj.vz * dt;

    if (proj.life <= 0 || Math.hypot(proj.x, proj.z) > ARENA_RADIUS + 2.5) {
      state.projectiles.splice(i, 1);
      continue;
    }

    if (proj.owner === 'enemy') {
      const d = Math.hypot(p.x - proj.x, p.z - proj.z);
      if (d < p.radius + proj.radius && Math.abs(p.y + 0.9 - proj.y) < 1.2) {
        if (damagePlayer3D(state, proj.damage, proj.x, proj.z)) {
          state.projectiles.splice(i, 1);
        }
      }
    } else {
      for (const e of state.enemies) {
        if (e.state === 'ko') continue;
        const d = Math.hypot(e.x - proj.x, e.z - proj.z);
        if (d < e.radius + proj.radius) {
          damageEnemy3D(
            state,
            e,
            proj.damage,
            proj.vx * (proj.parried ? 0.6 : 0.25),
            proj.vz * (proj.parried ? 0.6 : 0.25),
            proj.parried,
            proj.parried ? 'COUNTER!' : undefined
          );
          state.projectiles.splice(i, 1);
          break;
        }
      }
    }
  }
}

export function stepPickups3D(state: SimState3D, dt: number): void {
  const p = state.player;
  for (let i = state.pickups.length - 1; i >= 0; i--) {
    const item = state.pickups[i];
    item.life -= dt;
    if (item.life <= 0) {
      state.pickups.splice(i, 1);
      continue;
    }
    const dx = p.x - item.x;
    const dz = p.z - item.z;
    const dist = Math.hypot(dx, dz) || 1;
    if (dist < 4.5) {
      const pull = (1 - dist / 4.5) * 14 + 3;
      item.vx += (dx / dist) * pull * dt * 4;
      item.vz += (dz / dist) * pull * dt * 4;
      item.vx *= 0.88;
      item.vz *= 0.88;
    } else {
      item.vx *= 0.94;
      item.vz *= 0.94;
    }
    item.vy -= GRAVITY * 0.65 * dt;
    item.x += item.vx * dt;
    item.y += item.vy * dt;
    item.z += item.vz * dt;
    if (item.y < 0.35) {
      item.y = 0.35;
      item.vy = -item.vy * 0.3;
    }
    if (dist < 1.05) {
      if (item.kind === 'spirit') {
        p.spirit = Math.min(p.maxSpirit, p.spirit + item.value);
        state.score += 20;
        if (state.score > state.bestScore) state.bestScore = state.score;
        state.events.push({ type: 'pickup_spirit', x: item.x, y: item.y, z: item.z });
      } else {
        p.hp = Math.min(p.maxHp, p.hp + item.value);
        state.events.push({ type: 'pickup_dango', x: item.x, y: item.y, z: item.z });
        state.floatingTexts.push({
          id: state.nextEntityId++,
          x: p.x,
          y: p.y + 2.4,
          z: p.z,
          vy: 1.5,
          text: '+1 HP',
          color: '#a9f0c1',
          life: 0.7,
          maxLife: 0.7,
          scale: 1.05,
        });
      }
      state.pickups.splice(i, 1);
    }
  }
}

export function stepWaveDirector3D(state: SimState3D, dt: number): void {
  if (state.waveBannerTimer > 0) state.waveBannerTimer = Math.max(0, state.waveBannerTimer - dt);

  if (state.enemiesRemainingToSpawn.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      const kind = state.enemiesRemainingToSpawn.shift()!;
      const angle = (state.nextEntityId * 1.9 + state.time) % (Math.PI * 2);
      const r = kind === 'boss' ? 6.0 : 8.6;
      const sx = kind === 'boss' ? 0 : Math.cos(angle) * r;
      const sz = kind === 'boss' ? -5.8 : Math.sin(angle) * r;
      state.enemies.push(createEnemy3D(state, kind, sx, sz));
      state.spawnTimer = kind === 'boss' ? 1.5 : 0.75;
    }
    return;
  }

  const alive = state.enemies.filter((e) => e.state !== 'ko').length;
  if (alive === 0 && state.enemies.length === 0 && state.pendingOutcome === 'none') {
    if (state.wave >= MAX_WAVES) {
      state.pendingOutcome = 'victory';
      state.defeatDelayTimer = 0.45;
      state.bestScore = Math.max(state.bestScore, state.score);
      state.events.push({ type: 'victory' });
    } else if (state.waveTransitionTimer <= 0) {
      state.waveTransitionTimer = 1.4;
      state.events.push({ type: 'wave_clear', value: state.wave });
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

export function stepVisuals3D(state: SimState3D, dt: number): void {
  if (state.trauma > 0) state.trauma = Math.max(0, state.trauma - dt * 1.9);
  if (state.tempestTintTimer > 0) state.tempestTintTimer = Math.max(0, state.tempestTintTimer - dt);

  for (let i = state.slashEffects.length - 1; i >= 0; i--) {
    state.slashEffects[i].life -= dt;
    if (state.slashEffects[i].life <= 0) state.slashEffects.splice(i, 1);
  }
  for (let i = state.afterimages.length - 1; i >= 0; i--) {
    state.afterimages[i].alpha -= dt * 3.4;
    if (state.afterimages[i].alpha <= 0) state.afterimages.splice(i, 1);
  }
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.life -= dt;
    ft.y += ft.vy * dt;
    ft.vy *= 0.92;
    if (ft.life <= 0) state.floatingTexts.splice(i, 1);
  }
}

export function stepSimulation3D(state: SimState3D, input: Input3D, rawDt: number): void {
  const dt = clampDt(rawDt);
  state.time += dt;

  if (state.mode === 'title') {
    // Player stands heroically before the Torii gate
    state.player.x = 0;
    state.player.y = 0;
    state.player.z = 2.6;
    state.player.screenFacing = 1;
    return;
  }

  if (state.mode !== 'playing') return;

  stepVisuals3D(state, dt);

  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }

  if (state.pendingOutcome !== 'none') {
    state.defeatDelayTimer -= dt;
    stepEnemies3D(state, dt * 0.35);
    if (state.defeatDelayTimer <= 0) {
      state.mode = state.pendingOutcome;
      if (state.pendingOutcome === 'gameover') {
        state.events.push({ type: 'gameover' });
      }
    }
    return;
  }

  state.runTime += dt;

  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - dt);
    if (state.comboTimer === 0) state.combo = 0;
  }

  stepPlayer3D(state, input, dt);
  stepWaveDirector3D(state, dt);
  stepEnemies3D(state, dt);
  stepProjectiles3D(state, dt);
  stepPickups3D(state, dt);
}
