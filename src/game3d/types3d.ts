export type GameMode = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';
export type AttackPhase = 'none' | 'windup' | 'active' | 'recovery';
export type EnemyKind = 'tanuki' | 'tengu' | 'oni' | 'kitsune' | 'boss';
export type EnemyBehaviorState = 'move' | 'telegraph' | 'attack' | 'recover' | 'ko';

export const ARENA_RADIUS = 11.4;
export const MAX_WAVES = 5;
export const MAX_ATTACK_TOKENS = 3;
export const PLAYER_MAX_HP = 6;
export const MAX_SPIRIT = 300;
export const SPIRIT_ORB_COST = 100;

export interface Input3D {
  moveX: number; // -1..1 world/camera right
  moveZ: number; // -1..1 world/camera forward (negative Z = north/into screen)
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  attackJustPressed: boolean;
  heavyJustPressed: boolean;
  dashJustPressed: boolean;
  tempestJustPressed: boolean;
  shurikenJustPressed: boolean;
  kunaiJustPressed: boolean;
  drawToggleJustPressed: boolean;
  aimDirX: number;
  aimDirZ: number;
  hasAimDir: boolean;
}

export interface Player3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facingX: number;
  facingZ: number;
  screenFacing: -1 | 1; // Sprite horizontal flip relative to camera
  radius: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  attackBufferTimer: number;
  dashBufferTimer: number;
  jumpsRemaining: number;

  hp: number;
  maxHp: number;
  spirit: number;
  maxSpirit: number;
  invulnTimer: number;
  hurtTimer: number;
  hitFlashTimer: number;

  attackPhase: AttackPhase;
  attackTimer: number;
  attackPhaseDuration: number;
  comboStep: 0 | 1 | 2;
  isHeavySpin: boolean;
  comboResetTimer: number;
  attackHitIds: number[];

  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirZ: number;
  dashHitIds: number[];

  tempestTimer: number;
  tempestPulseTimer: number;
  tempestHitIds: number[];

  weaponDrawn: boolean;
  sheatheIdleTimer: number;
  skillAnim: 'none' | 'shuriken' | 'kunai' | 'draw' | 'sheathe';
  skillTimer: number;
  skillDuration: number;
  shurikenCooldown: number;
  kunaiCooldown: number;

  walkDist: number;
  squashX: number;
  squashY: number;
}

export interface Enemy3D {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facingX: number;
  facingZ: number;
  screenFacing: -1 | 1;
  radius: number;
  height: number;
  hp: number;
  maxHp: number;
  damage: number;
  scoreValue: number;

  state: EnemyBehaviorState;
  stateTimer: number;
  attackCooldown: number;
  hasToken: boolean;
  hitFlashTimer: number;
  koTimer: number;
  phaseAngle: number;
  targetX: number;
  targetZ: number;
  patternIndex: number;
  squashX: number;
  squashY: number;
}

export interface Projectile3D {
  id: number;
  owner: 'enemy' | 'player';
  kind: 'orb' | 'feather' | 'wave' | 'shuriken' | 'kunai';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  damage: number;
  life: number;
  parried: boolean;
}

export interface Pickup3D {
  id: number;
  kind: 'spirit' | 'dango';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  value: number;
  life: number;
}

export interface SlashEffect3D {
  id: number;
  x: number;
  y: number;
  z: number;
  angle: number; // Y-axis yaw facing
  comboStep: 0 | 1 | 2;
  radius: number;
  arcSpan: number;
  life: number;
  maxLife: number;
  isTempest: boolean;
}

export interface Afterimage3D {
  x: number;
  y: number;
  z: number;
  screenFacing: -1 | 1;
  alpha: number;
  color: number;
}

export interface FloatingText3D {
  id: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface SimEvent3D {
  type:
    | 'jump'
    | 'land'
    | 'slash'
    | 'dash'
    | 'tempest'
    | 'shuriken'
    | 'kunai'
    | 'draw'
    | 'sheathe'
    | 'hit_light'
    | 'hit_heavy'
    | 'kill'
    | 'parry'
    | 'player_hurt'
    | 'pickup_spirit'
    | 'pickup_dango'
    | 'telegraph'
    | 'enemy_shoot'
    | 'wave_clear'
    | 'boss_enter'
    | 'victory'
    | 'gameover';
  x?: number;
  y?: number;
  z?: number;
  value?: number;
  combo?: number;
  comboStep?: number;
}

export interface SimState3D {
  mode: GameMode;
  time: number;
  runTime: number;
  hitstopTimer: number;
  trauma: number;
  tempestTintTimer: number;

  wave: number;
  waveBannerTimer: number;
  waveTransitionTimer: number;
  enemiesRemainingToSpawn: EnemyKind[];
  spawnTimer: number;

  score: number;
  bestScore: number;
  combo: number;
  maxCombo: number;
  comboTimer: number;
  kills: number;
  parries: number;
  damageTaken: number;
  nextEntityId: number;

  defeatDelayTimer: number;
  pendingOutcome: 'none' | 'victory' | 'gameover';

  player: Player3D;
  enemies: Enemy3D[];
  projectiles: Projectile3D[];
  pickups: Pickup3D[];
  slashEffects: SlashEffect3D[];
  afterimages: Afterimage3D[];
  floatingTexts: FloatingText3D[];
  events: SimEvent3D[];
}

export interface HudSnapshot {
  mode: GameMode;
  hp: number;
  maxHp: number;
  ghostHp: number;
  spirit: number;
  maxSpirit: number;
  score: number;
  bestScore: number;
  wave: number;
  maxWaves: number;
  waveBannerText: string;
  combo: number;
  maxCombo: number;
  comboRatio: number;
  kills: number;
  parries: number;
  damageTaken: number;
  runTime: number;
  muted: boolean;
  shurikenReadyRatio: number; // 1 = ready
  kunaiReadyRatio: number; // 1 = ready
  dashReadyRatio: number; // 1 = ready
  weaponDrawn: boolean;
  boss: {
    name: string;
    hp: number;
    maxHp: number;
    ghostHp: number;
  } | null;
  enemiesAlive: number;
}
