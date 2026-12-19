export type SamuraiAnimName =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'fall'
  | 'land'
  | 'draw'
  | 'sheathe'
  | 'light_combo'
  | 'heavy'
  | 'dash_slash'
  | 'sakura_special'
  | 'shuriken'
  | 'kunai'
  | 'hurt'
  | 'defeat';

export interface AtlasFrameEntry {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AtlasAnimMeta {
  fps: number;
  loop: boolean;
  count: number;
  frames: AtlasFrameEntry[];
}

export interface SamuraiAtlasMeta {
  image: string;
  width: number;
  height: number;
  cellWidth: number;
  cellHeight: number;
  pivot: { x: number; y: number };
  totalFrames: number;
  animations: Record<SamuraiAnimName, AtlasAnimMeta>;
}

export const SAMURAI_ANIM_SPECS: Record<SamuraiAnimName, { fps: number; loop: boolean; count: number }> = {
  idle:           { fps: 7,  loop: true,  count: 8 },
  walk:           { fps: 10, loop: true,  count: 8 },
  run:            { fps: 14, loop: true,  count: 8 },
  jump:           { fps: 12, loop: false, count: 6 },
  fall:           { fps: 9,  loop: true,  count: 4 },
  land:           { fps: 14, loop: false, count: 4 },
  draw:           { fps: 14, loop: false, count: 4 },
  sheathe:        { fps: 12, loop: false, count: 4 },
  light_combo:    { fps: 18, loop: false, count: 12 },
  heavy:          { fps: 14, loop: false, count: 8 },
  dash_slash:     { fps: 20, loop: false, count: 8 },
  sakura_special: { fps: 16, loop: false, count: 12 },
  shuriken:       { fps: 16, loop: false, count: 6 },
  kunai:          { fps: 16, loop: false, count: 6 },
  hurt:           { fps: 12, loop: false, count: 4 },
  defeat:         { fps: 8,  loop: false, count: 6 },
};

export interface AnimSnapshotInput {
  mode: 'title' | 'playing' | 'paused' | 'victory' | 'gameover';
  speedXZ: number;
  vy: number;
  grounded: boolean;
  wasGrounded: boolean;
  attackPhase: 'none' | 'windup' | 'active' | 'recovery';
  comboStep: 0 | 1 | 2;
  isHeavySpin: boolean;
  attackProgress: number; // 0..1 within current attack phase
  dashTimer: number;
  dashDuration: number;
  tempestTimer: number;
  tempestDuration: number;
  skillAnim: 'none' | 'shuriken' | 'kunai' | 'draw' | 'sheathe';
  skillTimer: number;
  skillDuration: number;
  hurtTimer: number;
  pendingOutcome: 'none' | 'victory' | 'gameover';
  weaponDrawn: boolean;
}

export interface SamuraiAnimState {
  current: SamuraiAnimName;
  frameIndex: number;
  elapsed: number;
  landTimer: number;
  lastComboStep: 0 | 1 | 2;
  prevWasGrounded: boolean;
  prevMode: string;
  blendAlpha: number; // brief transition settle scalar (0..1)
}

export function createSamuraiAnimState(): SamuraiAnimState {
  return {
    current: 'idle',
    frameIndex: 0,
    elapsed: 0,
    landTimer: 0,
    lastComboStep: 0,
    prevWasGrounded: true,
    prevMode: 'title',
    blendAlpha: 1,
  };
}

/**
 * Pure deterministic animation state machine synchronized with combat hitboxes,
 * movement speed, landing impact, katana draw/sheathe, and skill casts.
 */
export function stepSamuraiAnimator(
  anim: SamuraiAnimState,
  input: AnimSnapshotInput,
  dt: number
): { anim: SamuraiAnimName; frameIndex: number } {
  if (input.mode === 'paused') {
    return { anim: anim.current, frameIndex: anim.frameIndex };
  }

  // Detect landing impact edge
  if (input.grounded && !anim.prevWasGrounded && input.vy <= 0.1) {
    anim.landTimer = 0.24;
  }
  anim.prevWasGrounded = input.grounded;

  if (anim.landTimer > 0) {
    anim.landTimer = Math.max(0, anim.landTimer - dt);
  }

  // Determine target state by strict priority order
  let desired: SamuraiAnimName = 'idle';
  let forcedFrame: number | null = null;

  if (input.mode === 'gameover' || input.pendingOutcome === 'gameover') {
    desired = 'defeat';
  } else if (input.tempestTimer > 0 && input.tempestDuration > 0) {
    desired = 'sakura_special';
    const ratio = 1 - Math.max(0, Math.min(1, input.tempestTimer / input.tempestDuration));
    forcedFrame = Math.min(11, Math.floor(ratio * 12));
  } else if (input.hurtTimer > 0) {
    desired = 'hurt';
  } else if (input.dashTimer > 0 && input.dashDuration > 0) {
    desired = 'dash_slash';
    const ratio = 1 - Math.max(0, Math.min(1, input.dashTimer / input.dashDuration));
    forcedFrame = Math.min(7, Math.floor(ratio * 8));
  } else if (input.attackPhase !== 'none') {
    if (input.isHeavySpin) {
      desired = 'heavy';
      // Sync frames tightly to windup (0..2) -> active cleave (3..5) -> recovery (6..7)
      const p = Math.max(0, Math.min(1, input.attackProgress));
      if (input.attackPhase === 'windup') forcedFrame = Math.min(2, Math.floor(p * 3));
      else if (input.attackPhase === 'active') forcedFrame = 3 + Math.min(2, Math.floor(p * 3));
      else forcedFrame = 6 + Math.min(1, Math.floor(p * 2));
    } else {
      desired = 'light_combo';
      const stageOffset = input.comboStep * 4;
      const p = Math.max(0, Math.min(1, input.attackProgress));
      let sub = 0;
      if (input.attackPhase === 'windup') sub = 0;
      else if (input.attackPhase === 'active') sub = 1 + (p >= 0.5 ? 1 : 0);
      else sub = 3;
      forcedFrame = Math.min(11, stageOffset + sub);
    }
  } else if (input.skillAnim !== 'none' && input.skillTimer > 0 && input.skillDuration > 0) {
    desired = input.skillAnim;
    const count = SAMURAI_ANIM_SPECS[desired].count;
    const ratio = 1 - Math.max(0, Math.min(1, input.skillTimer / input.skillDuration));
    forcedFrame = Math.min(count - 1, Math.floor(ratio * count));
  } else if (!input.grounded) {
    desired = input.vy >= 0.35 ? 'jump' : 'fall';
  } else if (anim.landTimer > 0 && input.speedXZ < 6.0) {
    desired = 'land';
  } else if (input.speedXZ >= 4.4) {
    desired = 'run';
  } else if (input.speedXZ >= 0.45) {
    desired = 'walk';
  } else {
    desired = 'idle';
  }

  // Handle transition
  const switched = desired !== anim.current || (desired === 'light_combo' && input.comboStep !== anim.lastComboStep);
  if (switched) {
    anim.current = desired;
    anim.elapsed = 0;
    anim.blendAlpha = 0.2;
    anim.lastComboStep = input.comboStep;
  } else {
    anim.elapsed += dt;
    anim.blendAlpha = Math.min(1, anim.blendAlpha + dt * 10);
  }

  const spec = SAMURAI_ANIM_SPECS[anim.current];
  if (forcedFrame !== null) {
    anim.frameIndex = forcedFrame;
  } else {
    const rawIdx = Math.floor(anim.elapsed * spec.fps);
    anim.frameIndex = spec.loop ? rawIdx % spec.count : Math.min(spec.count - 1, rawIdx);
  }

  return { anim: anim.current, frameIndex: anim.frameIndex };
}
