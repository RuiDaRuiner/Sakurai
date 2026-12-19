export const VIRTUAL_W = 480;
export const VIRTUAL_H = 270;

export const ARENA_LEFT = 24;
export const ARENA_RIGHT = 696;
export const WORLD_WIDTH = 720;
export const GROUND_Y = 226;

export const MAX_WAVES = 5;
export const MAX_ATTACK_TOKENS = 3;

export type GameMode = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export interface Platform {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  oneWay: boolean;
}

export const ARENA_PLATFORMS: readonly Platform[] = [
  { id: 'left_deck', x: 108, y: 170, w: 120, h: 10, oneWay: true },
  { id: 'center_bridge', x: 300, y: 140, w: 120, h: 10, oneWay: true },
  { id: 'right_deck', x: 492, y: 170, w: 120, h: 10, oneWay: true },
];

export type AttackPhase = 'none' | 'windup' | 'active' | 'recovery';

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  attackJustPressed: boolean;
  dashJustPressed: boolean;
  tempestJustPressed: boolean;
  aimDir: -1 | 0 | 1;
}

export interface ScarfNode {
  x: number;
  y: number;
}

export interface Afterimage {
  x: number;
  y: number;
  facing: -1 | 1;
  alpha: number;
  pose: 'dash' | 'tempest' | 'attack';
  comboStep: number;
  tint: string;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: -1 | 1;
  grounded: boolean;
  onPlatformId: string | null;
  coyoteTimer: number;
  jumpBufferTimer: number;
  attackBufferTimer: number;
  dashBufferTimer: number;
  jumpsRemaining: number;
  dropThroughTimer: number;

  hp: number;
  maxHp: number;
  spirit: number;
  maxSpirit: number;
  invulnTimer: number;
  hurtTimer: number;
  hitFlashTimer: number;

  attackPhase: AttackPhase;
  attackTimer: number;
  comboStep: 0 | 1 | 2;
  comboResetTimer: number;
  attackSwingId: number;
  attackHitIds: number[];

  dashTimer: number;
  dashCooldown: number;
  dashDir: -1 | 1;

  tempestTimer: number;
  tempestPulseTimer: number;
  tempestHitIds: number[];

  walkDist: number;
  squashX: number;
  squashY: number;
  idleTime: number;
  scarf: ScarfNode[];
}

export type EnemyKind = 'tanuki' | 'tengu' | 'oni' | 'kitsune' | 'boss';

export type EnemyBehaviorState =
  | 'idle'
  | 'move'
  | 'telegraph'
  | 'attack'
  | 'recover'
  | 'ko';

export interface EnemyState {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: -1 | 1;
  hp: number;
  maxHp: number;
  damage: number;
  scoreValue: number;

  state: EnemyBehaviorState;
  stateTimer: number;
  attackCooldown: number;
  hasToken: boolean;
  hitFlashTimer: number;
  lastHitSwingId: number;
  koTimer: number;

  // Archetype-specific steering fields
  anchorX: number;
  anchorY: number;
  targetX: number;
  targetY: number;
  phaseAngle: number;
  grounded: boolean;
  patternIndex: number;
  squashX: number;
  squashY: number;
}

export interface Projectile {
  id: number;
  owner: 'enemy' | 'player';
  kind: 'orb' | 'feather' | 'wave';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  parried: boolean;
}

export interface Pickup {
  id: number;
  kind: 'spirit' | 'dango';
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  life: number;
}

export interface SlashArcEffect {
  x: number;
  y: number;
  facing: -1 | 1;
  comboStep: 0 | 1 | 2;
  life: number;
  maxLife: number;
  radius: number;
  isTempest?: boolean;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface SimEvent {
  type:
    | 'jump'
    | 'land'
    | 'slash'
    | 'dash'
    | 'tempest'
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
  value?: number;
  combo?: number;
  comboStep?: number;
  color?: string;
  text?: string;
  heavy?: boolean;
}

export interface SimState {
  mode: GameMode;
  time: number;
  runTime: number;
  hitstopTimer: number;
  cameraX: number;
  cameraY: number;
  trauma: number;
  tempestTintTimer: number;

  wave: number;
  waveBannerTimer: number;
  waveTransitionTimer: number;
  waveSpawned: boolean;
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
  nextSwingId: number;

  defeatDelayTimer: number;
  pendingOutcome: 'none' | 'victory' | 'gameover';

  player: PlayerState;
  enemies: EnemyState[];
  projectiles: Projectile[];
  pickups: Pickup[];
  slashArcs: SlashArcEffect[];
  afterimages: Afterimage[];
  floatingTexts: FloatingText[];
  events: SimEvent[];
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
  boss: {
    name: string;
    hp: number;
    maxHp: number;
    ghostHp: number;
  } | null;
  enemiesAlive: number;
}
