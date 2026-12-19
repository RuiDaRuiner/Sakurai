import { GameAudio } from './audio';
import { ShrineRenderer } from './renderer';
import {
  clampDt,
  createEmptyInput,
  createInitialState,
  drainEvents,
  resetRunState,
  stepSimulation,
} from './rules';
import { MAX_WAVES, type HudSnapshot, type InputState, type SimState } from './types';

const BEST_SCORE_KEY = 'sakura_blade_best_score_v1';

function loadBestScore(): number {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_KEY);
    const val = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number): void {
  try {
    window.localStorage.setItem(BEST_SCORE_KEY, String(Math.round(score)));
  } catch {
    // Ignore storage quota errors
  }
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private renderer: ShrineRenderer;
  private audio: GameAudio;
  private state: SimState;
  private input: InputState;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private lastSignature = '';
  private ghostHp = 6;
  private bossGhostHp = 460;
  private resizeObserver: ResizeObserver | null = null;
  private keysHeld = new Set<string>();
  private touchState = { left: false, right: false, down: false, jumpHeld: false };

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    this.renderer = new ShrineRenderer();
    this.audio = new GameAudio();
    this.onHudUpdate = onHudUpdate;
    this.state = createInitialState(loadBestScore());
    this.input = createEmptyInput();

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.startRun();
    } else {
      this.syncBodyState();
      this.emitHud(true);
    }

    this.handleResize();
    this.bindEvents();
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public startRun(): void {
    this.audio.unlock();
    this.clearHeldInputs();
    resetRunState(this.state, 'playing');
    this.ghostHp = this.state.player.hp;
    this.bossGhostHp = 460;
    this.syncBodyState();
    this.audio.playWaveClear();
    this.blurActiveElement();
    this.canvas.focus({ preventScroll: true });
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.state.mode === 'playing') {
      this.state.mode = 'paused';
      this.clearHeldInputs();
      this.syncBodyState();
      this.emitHud(true);
    } else if (this.state.mode === 'paused') {
      this.state.mode = 'playing';
      this.clearHeldInputs();
      this.syncBodyState();
      this.blurActiveElement();
      this.emitHud(true);
    }
  }

  public returnToTitle(): void {
    this.clearHeldInputs();
    resetRunState(this.state, 'title');
    this.syncBodyState();
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud(true);
  }

  public setTouchControl(control: 'left' | 'right' | 'down' | 'jump', pressed: boolean): void {
    this.audio.unlock();
    if (control === 'jump') {
      if (pressed && !this.touchState.jumpHeld) {
        this.input.jumpJustPressed = true;
      }
      this.touchState.jumpHeld = pressed;
    } else {
      this.touchState[control] = pressed;
    }
    this.syncDirectionalInputs();
  }

  public triggerTouchAction(action: 'attack' | 'dash' | 'tempest'): void {
    this.audio.unlock();
    if (this.state.mode !== 'playing') return;
    if (action === 'attack') this.input.attackJustPressed = true;
    if (action === 'dash') this.input.dashJustPressed = true;
    if (action === 'tempest') this.input.tempestJustPressed = true;
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
  }

  private blurActiveElement(): void {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  private syncBodyState(): void {
    const bodyState =
      this.state.mode === 'victory' ? 'gameover' : this.state.mode;
    document.body.dataset.state = bodyState;
    document.body.dataset.outcome = this.state.mode;
  }

  private clearHeldInputs(): void {
    this.keysHeld.clear();
    this.touchState.left = false;
    this.touchState.right = false;
    this.touchState.down = false;
    this.touchState.jumpHeld = false;
    this.input.left = false;
    this.input.right = false;
    this.input.up = false;
    this.input.down = false;
    this.input.jumpHeld = false;
    this.input.jumpJustPressed = false;
    this.input.attackJustPressed = false;
    this.input.dashJustPressed = false;
    this.input.tempestJustPressed = false;
    this.input.aimDir = 0;
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    if (this.canvas.parentElement) {
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  private handleResize = (): void => {
    if (this.canvas.width !== 480 || this.canvas.height !== 270) {
      this.canvas.width = 480;
      this.canvas.height = 270;
    }
  };

  private syncDirectionalInputs(): void {
    this.input.left =
      this.keysHeld.has('ArrowLeft') || this.keysHeld.has('KeyA') || this.touchState.left;
    this.input.right =
      this.keysHeld.has('ArrowRight') || this.keysHeld.has('KeyD') || this.touchState.right;
    this.input.up = this.keysHeld.has('ArrowUp') || this.keysHeld.has('KeyW');
    this.input.down =
      this.keysHeld.has('ArrowDown') || this.keysHeld.has('KeyS') || this.touchState.down;
    this.input.jumpHeld =
      this.keysHeld.has('Space') ||
      this.keysHeld.has('ArrowUp') ||
      this.keysHeld.has('KeyW') ||
      this.touchState.jumpHeld;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;
    this.audio.unlock();

    // Global mute shortcut
    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.state.mode === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startRun();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.state.mode === 'playing' || this.state.mode === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyR' && (this.state.mode === 'playing' || this.state.mode === 'paused' || this.state.mode === 'gameover' || this.state.mode === 'victory')) {
      this.startRun();
      return;
    }

    if (this.state.mode === 'gameover' || this.state.mode === 'victory') {
      if (code === 'Enter' || code === 'Space') {
        this.startRun();
      }
      return;
    }

    if (this.state.mode !== 'playing') return;

    this.keysHeld.add(code);
    this.syncDirectionalInputs();

    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      this.input.jumpJustPressed = true;
    } else if (code === 'KeyJ' || code === 'KeyZ' || code === 'Enter') {
      this.input.attackJustPressed = true;
    } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK' || code === 'KeyX') {
      this.input.dashJustPressed = true;
    } else if (code === 'KeyE' || code === 'KeyC' || code === 'KeyL') {
      this.input.tempestJustPressed = true;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
    this.syncDirectionalInputs();
  };

  private onBlur = (): void => {
    this.clearHeldInputs();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearHeldInputs();
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.state.mode !== 'playing') return;
    if (e.button === 2) {
      this.input.tempestJustPressed = true;
      return;
    }
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width > 0) {
      const clickRelX = (e.clientX - rect.left) / rect.width;
      const worldX = this.state.cameraX + clickRelX * 480;
      this.input.aimDir = worldX >= this.state.player.x ? 1 : -1;
    }
    this.input.attackJustPressed = true;
  };

  private processEvents(): void {
    const events = drainEvents(this.state);
    for (const ev of events) {
      const x = ev.x ?? this.state.player.x;
      const y = ev.y ?? this.state.player.y;
      switch (ev.type) {
        case 'jump':
          this.audio.playJump();
          this.renderer.spawnBurst(x, y, 5, 'dust', ['#f0dfd4', '#d1b5a5'], 20, 65);
          break;
        case 'land':
          this.renderer.spawnBurst(x, y, 6, 'dust', ['#e6d2c3', '#bca59b'], 22, 70);
          break;
        case 'slash':
          this.audio.playSlash(ev.comboStep ?? 0);
          break;
        case 'dash':
          this.audio.playDash();
          this.renderer.spawnBurst(x, y, 7, 'petal', ['#ffc2d1', '#ffe5b4'], 35, 95);
          break;
        case 'tempest':
          this.audio.playTempest();
          this.renderer.spawnBurst(x, y, 28, 'petal', ['#ff9bb4', '#ffd177', '#fff5f8'], 70, 210);
          this.renderer.spawnShockRing(x, y, '#ffd177', 74);
          break;
        case 'hit_light':
          this.audio.playHit(false, ev.combo ?? 1);
          this.renderer.spawnBurst(x, y, 8, 'spark', ['#fff5e6', '#ffd177'], 65, 160);
          break;
        case 'hit_heavy':
          this.audio.playHit(true, ev.combo ?? 1);
          this.renderer.spawnBurst(x, y, 14, 'spark', ['#fff5e6', '#ff8fab', '#ffd177'], 95, 210);
          this.renderer.spawnShockRing(x, y, '#ff9bb4', 24);
          break;
        case 'kill':
          this.audio.playHit(true, (ev.combo ?? 1) + 2);
          this.renderer.spawnBurst(x, y, 18, 'ink', ['#292238', '#4a3d61', '#c93b4b'], 75, 195);
          this.renderer.spawnBurst(x, y, 10, 'petal', ['#ffc2d1', '#ffe082'], 55, 140);
          this.renderer.spawnShockRing(x, y, '#ffe082', 34);
          break;
        case 'parry':
          this.audio.playParry();
          this.renderer.spawnBurst(x, y, 16, 'spark', ['#fff8d4', '#ffd177', '#ffffff'], 95, 220);
          this.renderer.spawnShockRing(x, y, '#fff8d4', 32);
          break;
        case 'player_hurt':
          this.audio.playHurt();
          this.renderer.spawnBurst(x, y, 12, 'spark', ['#ff6e7a', '#ffd177'], 65, 150);
          break;
        case 'pickup_spirit':
          this.audio.playPickup(false);
          this.renderer.spawnBurst(x, y, 5, 'spark', ['#ffc2d1', '#fff5f8'], 35, 80);
          break;
        case 'pickup_dango':
          this.audio.playPickup(true);
          this.renderer.spawnBurst(x, y, 8, 'spark', ['#a9f0c1', '#fff8ee'], 45, 95);
          break;
        case 'telegraph':
          this.audio.playTelegraph();
          break;
        case 'wave_clear':
          this.audio.playWaveClear();
          saveBestScore(this.state.bestScore);
          break;
        case 'boss_enter':
          this.audio.playTempest();
          break;
        case 'victory':
          this.audio.playWaveClear();
          saveBestScore(this.state.bestScore);
          break;
        case 'gameover':
          this.audio.playDefeat();
          saveBestScore(this.state.bestScore);
          break;
      }
    }
  }

  private emitHud(force = false): void {
    const s = this.state;
    const boss = s.enemies.find((e) => e.kind === 'boss' && e.state !== 'ko');
    const waveBannerText =
      s.waveBannerTimer > 0
        ? s.wave === MAX_WAVES
          ? 'Boss: Karasu-Ten'
          : `Wave ${s.wave} / ${MAX_WAVES}`
        : '';

    const sig = [
      s.mode,
      s.player.hp,
      Math.floor(s.player.spirit),
      s.score,
      s.bestScore,
      s.wave,
      waveBannerText,
      s.combo,
      s.kills,
      s.parries,
      this.audio.isMuted() ? 1 : 0,
      boss ? boss.hp : -1,
      Math.round(this.ghostHp * 10),
      Math.round(this.bossGhostHp),
      s.enemies.length,
    ].join('|');

    if (!force && sig === this.lastSignature) return;
    this.lastSignature = sig;

    this.onHudUpdate({
      mode: s.mode,
      hp: s.player.hp,
      maxHp: s.player.maxHp,
      ghostHp: this.ghostHp,
      spirit: s.player.spirit,
      maxSpirit: s.player.maxSpirit,
      score: s.score,
      bestScore: s.bestScore,
      wave: s.wave,
      maxWaves: MAX_WAVES,
      waveBannerText,
      combo: s.combo,
      maxCombo: s.maxCombo,
      comboRatio: Math.max(0, Math.min(1, s.comboTimer / 3.2)),
      kills: s.kills,
      parries: s.parries,
      damageTaken: s.damageTaken,
      runTime: s.runTime,
      muted: this.audio.isMuted(),
      boss: boss
        ? {
            name: 'Karasu-Ten, Crimson Tengu',
            hp: boss.hp,
            maxHp: boss.maxHp,
            ghostHp: this.bossGhostHp,
          }
        : null,
      enemiesAlive: s.enemies.filter((e) => e.state !== 'ko').length,
    });
  }

  private loop = (timestamp: number): void => {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = clampDt(rawDt);

    const prevMode = this.state.mode;
    stepSimulation(this.state, this.input, dt);

    // Clear one-shot edge triggers immediately after sim step
    this.input.jumpJustPressed = false;
    this.input.attackJustPressed = false;
    this.input.dashJustPressed = false;
    this.input.tempestJustPressed = false;
    this.input.aimDir = 0;

    if (prevMode !== this.state.mode) {
      this.syncBodyState();
      if (this.state.mode === 'gameover' || this.state.mode === 'victory') {
        saveBestScore(this.state.bestScore);
      }
      this.emitHud(true);
    }

    // Drain events into audio & particles
    this.processEvents();

    // Update ghost trailing vitality bars smoothly
    if (this.state.player.hp < this.ghostHp) {
      this.ghostHp = Math.max(this.state.player.hp, this.ghostHp - dt * 2.2);
    } else {
      this.ghostHp = this.state.player.hp;
    }

    const activeBoss = this.state.enemies.find((e) => e.kind === 'boss' && e.state !== 'ko');
    if (activeBoss) {
      if (activeBoss.hp < this.bossGhostHp) {
        this.bossGhostHp = Math.max(activeBoss.hp, this.bossGhostHp - dt * 110);
      } else {
        this.bossGhostHp = activeBoss.hp;
      }
    }

    // Always step ambient sakura particles except when paused
    if (this.state.mode !== 'paused') {
      this.renderer.stepParticles(dt, this.state.cameraX);
    }

    this.renderer.render(this.canvas, this.state);

    // Throttled HUD updates (~15Hz max when numeric meters animate)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }

    this.rafId = requestAnimationFrame(this.loop);
  };
}
