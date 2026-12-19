import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GameAudio } from '../game/audio';
import {
  clampDt,
  createEmptyInput3D,
  createInitialState3D,
  drainEvents3D,
  resetRunState3D,
  stepSimulation3D,
} from './rules3d';
import { buildShrineWorld, type ShrineWorldHandle } from './shrineWorld';
import { createSpriteLibrary, type SpriteLibrary } from './spriteTextures';
import { MAX_WAVES, type Enemy3D, type HudSnapshot, type Input3D, type SimState3D } from './types3d';

const BEST_SCORE_KEY = 'sakura_blade_best_score_v1';

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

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
    // ignore storage errors
  }
}

interface BurstParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

interface ShockRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface EnemyVisual {
  group: THREE.Group;
  spriteMat: THREE.MeshBasicMaterial;
  spriteMesh: THREE.Mesh;
  shadow: THREE.Mesh;
  bang: THREE.Mesh;
  hpBg: THREE.Mesh;
  hpFill: THREE.Mesh;
  telegraphLine: THREE.Mesh;
}

export class GameEngine3D {
  private mountEl: HTMLElement;
  private floatLayerEl: HTMLElement | null;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private world: ShrineWorldHandle;
  private sprites: SpriteLibrary;
  private audio: GameAudio;

  private state: SimState3D;
  private input: Input3D;
  private keysHeld = new Set<string>();
  private touchState = { left: false, right: false, up: false, down: false, jumpHeld: false };

  // Dynamic actor visual pools
  private playerGroup: THREE.Group;
  private playerMat: THREE.MeshBasicMaterial;
  private playerSprite: THREE.Mesh;
  private playerShadow: THREE.Mesh;
  private playerRing: THREE.Mesh;

  private enemyVisuals = new Map<number, EnemyVisual>();
  private projectileMeshes = new Map<number, THREE.Mesh>();
  private pickupMeshes = new Map<number, THREE.Mesh>();
  private slashMeshes = new Map<number, THREE.Group>();
  private afterimageMeshes: THREE.Mesh[] = [];
  private floatEls = new Map<number, HTMLDivElement>();

  // Pooled burst particles
  private burstPool: BurstParticle[];
  private burstInst: THREE.InstancedMesh;
  private burstCursor = 0;
  private shockRings: ShockRing[] = [];

  // Reusable shared geometries/materials
  private planeGeo = new THREE.PlaneGeometry(1, 1);
  private shadowGeo = new THREE.PlaneGeometry(1, 1);
  private projGeo = new THREE.OctahedronGeometry(0.42, 1);
  private enemyProjMat = new THREE.MeshBasicMaterial({ color: 0xff9a54 });
  private playerProjMat = new THREE.MeshBasicMaterial({ color: 0xfff0a0 });
  private ringGeo = new THREE.RingGeometry(0.55, 0.72, 24);
  private dummy = new THREE.Object3D();
  private _v3 = new THREE.Vector3();
  private _raycaster = new THREE.Raycaster();
  private _ndc = new THREE.Vector2();
  private _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  private ghostHp = 6;
  private bossGhostHp = 520;
  private lastSignature = '';
  private hudEmitAccum = 0;
  private lastTime = 0;
  private frameId = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private camPos = new THREE.Vector3(0, 9.5, 16.5);
  private camLook = new THREE.Vector3(0, 1.8, -3.0);

  constructor(
    mountEl: HTMLElement,
    floatLayerEl: HTMLElement | null,
    onHudUpdate: (snapshot: HudSnapshot) => void
  ) {
    this.mountEl = mountEl;
    this.floatLayerEl = floatLayerEl;
    this.onHudUpdate = onHudUpdate;
    this.audio = new GameAudio();
    this.state = createInitialState3D(loadBestScore());
    this.input = createEmptyInput3D();

    this.isSoftwareGl = detectSoftwareGl();

    // Renderer configured for HD-2D JRPG color & tone pipeline
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = 'block h-full w-full outline-none';
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.dataset.testid = 'game-canvas';
    this.renderer.domElement.setAttribute('aria-label', 'Sakura Blade 3D shrine arena');
    mountEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.2, 180);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // Studio environment map for crisp metallic reflections (gold plaque, stone rim)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Rich HD-2D JRPG twilight lighting rig (cool moonlight vs warm sunset key)
    const hemi = new THREE.HemisphereLight(0x7464b5, 0x26172c, 0.58);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffb47a, 2.45);
    keyLight.position.set(14, 22, 12);
    keyLight.castShadow = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 55;
      keyLight.shadow.camera.left = -16;
      keyLight.shadow.camera.right = 16;
      keyLight.shadow.camera.top = 16;
      keyLight.shadow.camera.bottom = -16;
      keyLight.shadow.bias = -0.0006;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9bc0ff, 0.95);
    rimLight.position.set(-10, 11, -14);
    this.scene.add(rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.world = buildShrineWorld(this.scene, maxAniso, this.isSoftwareGl);
    this.sprites = createSpriteLibrary();

    // Hero pixel billboard & contact shadow + JRPG selection ring
    this.playerGroup = new THREE.Group();
    this.playerMat = new THREE.MeshBasicMaterial({
      map: this.sprites.player.idle,
      transparent: true,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
    });
    this.playerSprite = new THREE.Mesh(this.planeGeo, this.playerMat);
    this.playerSprite.scale.set(2.55, 1.92, 1);
    this.playerSprite.position.y = 0.92;
    this.playerGroup.add(this.playerSprite);

    this.playerShadow = new THREE.Mesh(
      this.shadowGeo,
      new THREE.MeshBasicMaterial({
        map: this.sprites.shadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.92,
      })
    );
    this.playerShadow.rotation.x = -Math.PI * 0.5;
    this.playerShadow.scale.set(1.65, 1.65, 1);
    this.playerShadow.position.y = 0.025;
    this.playerGroup.add(this.playerShadow);

    this.playerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.76, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffcf70,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.playerRing.rotation.x = -Math.PI * 0.5;
    this.playerRing.position.y = 0.03;
    this.playerGroup.add(this.playerRing);
    this.scene.add(this.playerGroup);

    // Pooled 3D burst particles (InstancedMesh)
    const burstCount = 96;
    const bGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const bMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.burstInst = new THREE.InstancedMesh(bGeo, bMat, burstCount);
    this.burstInst.frustumCulled = false;
    this.burstPool = Array.from({ length: burstCount }, () => ({
      active: false,
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      scale: 1,
      color: new THREE.Color(0xffffff),
    }));
    this.scene.add(this.burstInst);

    // Check ?autostart=1
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.startRun();
    } else {
      this.syncBodyState();
      this.emitHud(true);
    }

    this.handleResize();
    this.bindEvents();
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  public startRun(): void {
    this.audio.unlock();
    this.clearHeldInputs();
    this.clearDynamicVisuals();
    resetRunState3D(this.state, 'playing');
    this.ghostHp = this.state.player.hp;
    this.bossGhostHp = 520;
    this.syncBodyState();
    this.audio.playWaveClear();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.renderer.domElement.focus({ preventScroll: true });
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
      this.emitHud(true);
    }
  }

  public returnToTitle(): void {
    this.clearHeldInputs();
    this.clearDynamicVisuals();
    resetRunState3D(this.state, 'title');
    this.syncBodyState();
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud(true);
  }

  public setTouchDir(dir: 'left' | 'right' | 'up' | 'down' | 'jump', pressed: boolean): void {
    this.audio.unlock();
    if (dir === 'jump') {
      if (pressed && !this.touchState.jumpHeld) this.input.jumpJustPressed = true;
      this.touchState.jumpHeld = pressed;
    } else {
      this.touchState[dir] = pressed;
    }
    this.syncDirectionalInputs();
  }

  public triggerTouchAction(action: 'attack' | 'heavy' | 'dash' | 'tempest'): void {
    this.audio.unlock();
    if (this.state.mode !== 'playing') return;
    if (action === 'attack') this.input.attackJustPressed = true;
    if (action === 'heavy') this.input.heavyJustPressed = true;
    if (action === 'dash') this.input.dashJustPressed = true;
    if (action === 'tempest') this.input.tempestJustPressed = true;
  }

  public destroy(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.clearDynamicVisuals();
    this.world.dispose();
    this.sprites.dispose();
    this.planeGeo.dispose();
    this.shadowGeo.dispose();
    this.projGeo.dispose();
    this.enemyProjMat.dispose();
    this.playerProjMat.dispose();
    this.ringGeo.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }

  private clearDynamicVisuals(): void {
    for (const v of this.enemyVisuals.values()) {
      this.scene.remove(v.group);
      v.spriteMat.dispose();
    }
    this.enemyVisuals.clear();
    for (const m of this.projectileMeshes.values()) this.scene.remove(m);
    this.projectileMeshes.clear();
    for (const m of this.pickupMeshes.values()) this.scene.remove(m);
    this.pickupMeshes.clear();
    for (const g of this.slashMeshes.values()) this.scene.remove(g);
    this.slashMeshes.clear();
    for (const m of this.afterimageMeshes) this.scene.remove(m);
    this.afterimageMeshes.length = 0;
    for (const r of this.shockRings) {
      this.scene.remove(r.mesh);
      r.mat.dispose();
    }
    this.shockRings.length = 0;
    for (const el of this.floatEls.values()) el.remove();
    this.floatEls.clear();
  }

  private syncBodyState(): void {
    document.body.dataset.state = this.state.mode === 'victory' ? 'gameover' : this.state.mode;
    document.body.dataset.outcome = this.state.mode;
  }

  private clearHeldInputs(): void {
    this.keysHeld.clear();
    this.touchState.left = false;
    this.touchState.right = false;
    this.touchState.up = false;
    this.touchState.down = false;
    this.touchState.jumpHeld = false;
    this.input.moveX = 0;
    this.input.moveZ = 0;
    this.input.jumpHeld = false;
    this.input.jumpJustPressed = false;
    this.input.attackJustPressed = false;
    this.input.heavyJustPressed = false;
    this.input.dashJustPressed = false;
    this.input.tempestJustPressed = false;
    this.input.hasAimDir = false;
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.mountEl);
  }

  private handleResize = (): void => {
    const rect = this.mountEl.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width));
    const h = Math.max(200, Math.round(rect.height));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  private syncDirectionalInputs(): void {
    const right = this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') || this.touchState.right ? 1 : 0;
    const left = this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') || this.touchState.left ? 1 : 0;
    const down = this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') || this.touchState.down ? 1 : 0;
    const up = this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') || this.touchState.up ? 1 : 0;
    this.input.moveX = right - left;
    this.input.moveZ = down - up;
    this.input.jumpHeld = this.keysHeld.has('Space') || this.touchState.jumpHeld;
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

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.state.mode === 'title') {
      if (code === 'Enter' || code === 'Space') this.startRun();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.state.mode === 'playing' || this.state.mode === 'paused') this.togglePause();
      return;
    }

    if (code === 'KeyR') {
      this.startRun();
      return;
    }

    if (this.state.mode === 'gameover' || this.state.mode === 'victory') {
      if (code === 'Enter' || code === 'Space') this.startRun();
      return;
    }

    if (this.state.mode !== 'playing') return;

    this.keysHeld.add(code);
    this.syncDirectionalInputs();

    if (code === 'Space') this.input.jumpJustPressed = true;
    else if (code === 'KeyJ' || code === 'KeyZ' || code === 'Enter') this.input.attackJustPressed = true;
    else if (code === 'KeyH' || code === 'KeyC') this.input.heavyJustPressed = true;
    else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK' || code === 'KeyX')
      this.input.dashJustPressed = true;
    else if (code === 'KeyE' || code === 'KeyL') this.input.tempestJustPressed = true;
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
    this.syncDirectionalInputs();
  };

  private onBlur = (): void => this.clearHeldInputs();
  private onVisibilityChange = (): void => {
    if (document.hidden) this.clearHeldInputs();
  };
  private onContextMenu = (e: MouseEvent): void => e.preventDefault();

  private onPointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.state.mode !== 'playing') return;
    if (e.button === 2) {
      this.input.tempestJustPressed = true;
      return;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this._ndc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      this._raycaster.setFromCamera(this._ndc, this.camera);
      if (this._raycaster.ray.intersectPlane(this._groundPlane, this._v3)) {
        const dx = this._v3.x - this.state.player.x;
        const dz = this._v3.z - this.state.player.z;
        const len = Math.hypot(dx, dz);
        if (len > 0.2) {
          this.input.aimDirX = dx / len;
          this.input.aimDirZ = dz / len;
          this.input.hasAimDir = true;
        }
      }
    }
    this.input.attackJustPressed = true;
  };

  private spawnBurst(x: number, y: number, z: number, count: number, colorHex: number, speed = 5.5): void {
    for (let i = 0; i < count; i++) {
      const p = this.burstPool[this.burstCursor];
      this.burstCursor = (this.burstCursor + 1) % this.burstPool.length;
      const th = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.8);
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(th) * sp;
      p.vy = 2.0 + Math.random() * speed * 0.85;
      p.vz = Math.sin(th) * sp;
      p.maxLife = 0.28 + Math.random() * 0.28;
      p.life = p.maxLife;
      p.scale = 0.7 + Math.random() * 0.9;
      p.color.setHex(colorHex);
    }
  }

  private spawnRing(x: number, z: number, colorHex: number, maxScale = 4.2): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.rotation.x = -Math.PI * 0.5;
    mesh.position.set(x, 0.08, z);
    this.scene.add(mesh);
    this.shockRings.push({ mesh, mat, life: 0.36, maxLife: 0.36, maxScale });
  }

  private processEvents(): void {
    const events = drainEvents3D(this.state);
    for (const ev of events) {
      const x = ev.x ?? this.state.player.x;
      const y = ev.y ?? this.state.player.y + 0.8;
      const z = ev.z ?? this.state.player.z;
      switch (ev.type) {
        case 'jump':
          this.audio.playJump();
          this.spawnBurst(x, 0.2, z, 5, 0xf2dfc8, 3.0);
          break;
        case 'land':
          this.spawnBurst(x, 0.15, z, 6, 0xdbc5b4, 2.8);
          break;
        case 'slash':
          this.audio.playSlash(ev.comboStep ?? 0);
          break;
        case 'dash':
          this.audio.playDash();
          this.spawnBurst(x, y, z, 8, 0xffd177, 4.2);
          break;
        case 'tempest':
          this.audio.playTempest();
          this.spawnBurst(x, y, z, 28, 0xff8fab, 9.0);
          this.spawnRing(x, z, 0xffcf70, 7.6);
          break;
        case 'hit_light':
          this.audio.playHit(false, ev.combo ?? 1);
          this.spawnBurst(x, y, z, 7, 0xfff5d4, 5.5);
          break;
        case 'hit_heavy':
          this.audio.playHit(true, ev.combo ?? 1);
          this.spawnBurst(x, y, z, 14, 0xff9bb4, 7.5);
          this.spawnRing(x, z, 0xff8fab, 3.2);
          break;
        case 'kill':
          this.audio.playHit(true, 4);
          this.spawnBurst(x, y, z, 18, 0x3a2a4d, 7.2);
          this.spawnBurst(x, y, z, 12, 0xffd177, 6.2);
          this.spawnRing(x, z, 0xffe082, 4.0);
          break;
        case 'parry':
          this.audio.playParry();
          this.spawnBurst(x, y, z, 16, 0xfff5cc, 8.2);
          this.spawnRing(x, z, 0xfff5cc, 3.8);
          break;
        case 'player_hurt':
          this.audio.playHurt();
          this.spawnBurst(x, y, z, 10, 0xff6e7a, 5.5);
          break;
        case 'pickup_spirit':
          this.audio.playPickup(false);
          break;
        case 'pickup_dango':
          this.audio.playPickup(true);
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

  private getOrCreateEnemyVisual(e: Enemy3D): EnemyVisual {
    let vis = this.enemyVisuals.get(e.id);
    if (vis) return vis;

    const group = new THREE.Group();
    const spriteMat = new THREE.MeshBasicMaterial({
      map: this.sprites.enemies[e.kind][0],
      transparent: true,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
    });
    const spriteMesh = new THREE.Mesh(this.planeGeo, spriteMat);
    const baseW = e.kind === 'boss' ? 4.8 : e.kind === 'oni' ? 2.9 : 2.3;
    const baseH = e.kind === 'boss' ? 3.9 : e.kind === 'oni' ? 2.55 : 2.0;
    spriteMesh.scale.set(baseW, baseH, 1);
    spriteMesh.position.y = baseH * 0.46;
    group.add(spriteMesh);

    const shadow = new THREE.Mesh(
      this.shadowGeo,
      new THREE.MeshBasicMaterial({
        map: this.sprites.shadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.82,
      })
    );
    shadow.rotation.x = -Math.PI * 0.5;
    const sr = e.kind === 'boss' ? 3.2 : e.kind === 'oni' ? 1.9 : 1.45;
    shadow.scale.set(sr, sr, 1);
    shadow.position.y = 0.025;
    group.add(shadow);

    const bang = new THREE.Mesh(
      this.planeGeo,
      new THREE.MeshBasicMaterial({
        map: this.sprites.telegraphBang,
        transparent: true,
        alphaTest: 0.4,
        side: THREE.DoubleSide,
      })
    );
    bang.scale.set(0.75, 0.88, 1);
    bang.position.y = e.height + 0.85;
    bang.visible = false;
    group.add(bang);

    const hpBg = new THREE.Mesh(
      this.planeGeo,
      new THREE.MeshBasicMaterial({ color: 0x1b1426, side: THREE.DoubleSide })
    );
    hpBg.scale.set(e.kind === 'oni' ? 1.65 : 1.25, 0.16, 1);
    hpBg.position.y = e.height + 0.35;
    hpBg.visible = false;
    group.add(hpBg);

    const hpFill = new THREE.Mesh(
      this.planeGeo,
      new THREE.MeshBasicMaterial({ color: 0xe85662, side: THREE.DoubleSide })
    );
    hpFill.scale.set(e.kind === 'oni' ? 1.55 : 1.15, 0.1, 1);
    hpFill.position.y = e.height + 0.35;
    hpFill.position.z = 0.01;
    hpFill.visible = false;
    group.add(hpFill);

    // Ground telegraph lane strip for charging enemies
    const telegraphLine = new THREE.Mesh(
      this.planeGeo,
      new THREE.MeshBasicMaterial({
        color: 0xff5468,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    telegraphLine.rotation.x = -Math.PI * 0.5;
    telegraphLine.position.y = 0.03;
    telegraphLine.visible = false;
    group.add(telegraphLine);

    this.scene.add(group);
    vis = { group, spriteMat, spriteMesh, shadow, bang, hpBg, hpFill, telegraphLine };
    this.enemyVisuals.set(e.id, vis);
    return vis;
  }

  private syncSceneVisuals(dt: number): void {
    const s = this.state;
    const p = s.player;

    // 1. Update player pixel sprite & JRPG aura
    this.playerGroup.position.set(p.x, 0, p.z);
    if (p.tempestTimer > 0 || p.attackPhase === 'active' || p.attackPhase === 'windup') {
      this.playerMat.map =
        p.comboStep === 2
          ? this.sprites.player.attack2
          : p.comboStep === 1
            ? this.sprites.player.attack1
            : this.sprites.player.attack0;
    } else if (p.dashTimer > 0) {
      this.playerMat.map = this.sprites.player.dash;
    } else if (!p.grounded) {
      this.playerMat.map = this.sprites.player.jump;
    } else if (Math.hypot(p.vx, p.vz) > 0.6) {
      this.playerMat.map = Math.floor(p.walkDist * 1.8) % 2 === 0 ? this.sprites.player.run0 : this.sprites.player.run1;
    } else {
      this.playerMat.map = this.sprites.player.idle;
    }
    this.playerSprite.position.y = p.y + 0.92 + Math.sin(s.time * 4.5) * (Math.hypot(p.vx, p.vz) < 0.4 ? 0.03 : 0);
    this.playerSprite.scale.set(2.55 * p.screenFacing * p.squashX, 1.92 * p.squashY, 1);
    this.playerMat.color.setHex(p.hitFlashTimer > 0 ? 0xffffff : p.invulnTimer > 0 && Math.floor(s.time * 22) % 2 === 0 ? 0xff9bb4 : 0xffffff);
    this.playerSprite.quaternion.copy(this.camera.quaternion);
    this.playerSprite.scale.x = Math.abs(this.playerSprite.scale.x) * p.screenFacing;
    this.playerRing.visible = s.mode === 'playing';
    const shScale = Math.max(0.55, 1 - p.y * 0.16);
    this.playerShadow.scale.set(1.5 * shScale, 1.5 * shScale, 1);

    // 2. Enemies
    const activeEnemyIds = new Set<number>();
    for (const e of s.enemies) {
      activeEnemyIds.add(e.id);
      const vis = this.getOrCreateEnemyVisual(e);
      vis.group.position.set(e.x, 0, e.z);
      vis.spriteMat.map = this.sprites.enemies[e.kind][e.state === 'telegraph' ? 1 : 0];
      vis.spriteMat.color.setHex(e.hitFlashTimer > 0 ? 0xffe4b8 : e.state === 'ko' ? 0x7a6580 : 0xffffff);
      vis.spriteMat.opacity = e.state === 'ko' ? Math.max(0, e.koTimer / 0.42) : 1;
      const baseW = e.kind === 'boss' ? 4.8 : e.kind === 'oni' ? 2.9 : 2.3;
      const baseH = e.kind === 'boss' ? 3.9 : e.kind === 'oni' ? 2.55 : 2.0;
      vis.spriteMesh.position.y = e.y + baseH * 0.46;
      vis.spriteMesh.quaternion.copy(this.camera.quaternion);
      vis.spriteMesh.scale.set(baseW * e.screenFacing * e.squashX, baseH * e.squashY, 1);
      vis.bang.visible = e.state === 'telegraph';
      vis.bang.quaternion.copy(this.camera.quaternion);
      vis.bang.position.y = e.y + e.height + 0.85;

      const showBar = e.kind !== 'boss' && e.state !== 'ko' && e.hp < e.maxHp;
      vis.hpBg.visible = showBar;
      vis.hpFill.visible = showBar;
      if (showBar) {
        const bw = e.kind === 'oni' ? 1.55 : 1.15;
        vis.hpBg.position.y = e.y + e.height + 0.35;
        vis.hpFill.position.y = e.y + e.height + 0.35;
        vis.hpFill.scale.set(bw * Math.max(0, e.hp / e.maxHp), 0.1, 1);
        vis.hpBg.quaternion.copy(this.camera.quaternion);
        vis.hpFill.quaternion.copy(this.camera.quaternion);
      }

      if (e.state === 'telegraph' && (e.kind === 'oni' || e.kind === 'kitsune' || e.kind === 'boss')) {
        vis.telegraphLine.visible = true;
        const tdx = e.targetX - e.x;
        const tdz = e.targetZ - e.z;
        const dist = Math.max(1.2, Math.hypot(tdx, tdz));
        vis.telegraphLine.position.set(tdx * 0.5, 0.035, tdz * 0.5);
        vis.telegraphLine.scale.set(0.65, dist, 1);
        vis.telegraphLine.rotation.set(-Math.PI * 0.5, 0, -Math.atan2(tdx, tdz));
      } else {
        vis.telegraphLine.visible = false;
      }
    }
    for (const [id, vis] of this.enemyVisuals) {
      if (!activeEnemyIds.has(id)) {
        this.scene.remove(vis.group);
        vis.spriteMat.dispose();
        this.enemyVisuals.delete(id);
      }
    }

    // 3. Projectiles
    const activeProj = new Set<number>();
    for (const pr of s.projectiles) {
      activeProj.add(pr.id);
      let m = this.projectileMeshes.get(pr.id);
      if (!m) {
        m = new THREE.Mesh(this.projGeo, pr.parried ? this.playerProjMat : this.enemyProjMat);
        this.scene.add(m);
        this.projectileMeshes.set(pr.id, m);
      }
      m.material = pr.parried ? this.playerProjMat : this.enemyProjMat;
      m.position.set(pr.x, pr.y, pr.z);
      m.rotation.y += dt * 8;
      m.rotation.x += dt * 5;
      m.scale.setScalar(pr.kind === 'wave' ? 1.25 : 0.9);
    }
    for (const [id, m] of this.projectileMeshes) {
      if (!activeProj.has(id)) {
        this.scene.remove(m);
        this.projectileMeshes.delete(id);
      }
    }

    // 4. Pickups
    const activePick = new Set<number>();
    for (const pk of s.pickups) {
      activePick.add(pk.id);
      let m = this.pickupMeshes.get(pk.id);
      if (!m) {
        const mat = new THREE.MeshBasicMaterial({
          map: pk.kind === 'spirit' ? this.sprites.pickups.spirit : this.sprites.pickups.dango,
          transparent: true,
          alphaTest: 0.4,
          side: THREE.DoubleSide,
        });
        m = new THREE.Mesh(this.planeGeo, mat);
        m.scale.set(0.85, 0.72, 1);
        this.scene.add(m);
        this.pickupMeshes.set(pk.id, m);
      }
      m.position.set(pk.x, pk.y + Math.sin(s.time * 6 + pk.id) * 0.14, pk.z);
      m.quaternion.copy(this.camera.quaternion);
    }
    for (const [id, m] of this.pickupMeshes) {
      if (!activePick.has(id)) {
        this.scene.remove(m);
        (m.material as THREE.Material).dispose();
        this.pickupMeshes.delete(id);
      }
    }

    // 5. 3D Katana Slash Arc Ribbons
    const activeSlashes = new Set<number>();
    for (const sl of s.slashEffects) {
      activeSlashes.add(sl.id);
      let grp = this.slashMeshes.get(sl.id);
      if (!grp) {
        grp = new THREE.Group();
        const span = Math.min(Math.PI * 2, sl.arcSpan);
        const outerGeo = new THREE.RingGeometry(sl.radius * 0.68, sl.radius, 24, 1, -span * 0.5, span);
        const outerCol = sl.isTempest ? 0xff8fab : sl.comboStep === 2 ? 0xff4d64 : sl.comboStep === 1 ? 0xffcf70 : 0xffb3c6;
        const outerMat = new THREE.MeshBasicMaterial({
          color: outerCol,
          transparent: true,
          opacity: sl.isTempest ? 0.68 : 0.88,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const outer = new THREE.Mesh(outerGeo, outerMat);
        outer.rotation.x = -Math.PI * 0.5;
        grp.add(outer);

        const coreGeo = new THREE.RingGeometry(sl.radius * 0.82, sl.radius * 0.96, 24, 1, -span * 0.48, span * 0.96);
        const coreMat = new THREE.MeshBasicMaterial({
          color: 0xfffaf0,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const core = new THREE.Mesh(coreGeo, coreMat);
        core.rotation.x = -Math.PI * 0.5;
        core.position.y = 0.03;
        grp.add(core);

        this.scene.add(grp);
        this.slashMeshes.set(sl.id, grp);
      }
      const ratio = sl.life / sl.maxLife;
      grp.position.set(sl.x, sl.y, sl.z);
      grp.rotation.set(
        sl.comboStep === 1 ? 0.25 : -0.1,
        sl.angle - Math.PI * 0.5 + (1 - ratio) * (sl.comboStep === 1 ? -0.9 : 0.9),
        sl.comboStep === 2 ? 0.08 : 0.22
      );
      grp.scale.setScalar(0.88 + (1 - ratio) * 0.26);
      grp.children.forEach((child) => {
        const mesh = child as THREE.Mesh;
        (mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, ratio * 1.15);
      });
    }
    for (const [id, grp] of this.slashMeshes) {
      if (!activeSlashes.has(id)) {
        this.scene.remove(grp);
        grp.children.forEach((c) => {
          const m = c as THREE.Mesh;
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        });
        this.slashMeshes.delete(id);
      }
    }

    // 6. Afterimages
    while (this.afterimageMeshes.length < s.afterimages.length) {
      const m = new THREE.Mesh(
        this.planeGeo,
        new THREE.MeshBasicMaterial({
          map: this.sprites.player.dash,
          transparent: true,
          alphaTest: 0.4,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      this.scene.add(m);
      this.afterimageMeshes.push(m);
    }
    for (let i = 0; i < this.afterimageMeshes.length; i++) {
      const m = this.afterimageMeshes[i];
      if (i < s.afterimages.length) {
        const ai = s.afterimages[i];
        m.visible = true;
        m.position.set(ai.x, ai.y + 0.92, ai.z);
        m.quaternion.copy(this.camera.quaternion);
        m.scale.set(2.55 * ai.screenFacing, 1.92, 1);
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.color.setHex(ai.color);
        mat.opacity = Math.max(0, ai.alpha * 0.6);
      } else {
        m.visible = false;
      }
    }

    // 7. Pooled burst particles
    for (let i = 0; i < this.burstPool.length; i++) {
      const bp = this.burstPool[i];
      if (!bp.active) {
        this.dummy.position.set(0, -50, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.burstInst.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      bp.life -= dt;
      if (bp.life <= 0) {
        bp.active = false;
        continue;
      }
      bp.x += bp.vx * dt;
      bp.y += bp.vy * dt;
      bp.z += bp.vz * dt;
      bp.vy -= 14 * dt;
      if (bp.y < 0.08) {
        bp.y = 0.08;
        bp.vy *= -0.3;
      }
      const sc = bp.scale * (bp.life / bp.maxLife);
      this.dummy.position.set(bp.x, bp.y, bp.z);
      this.dummy.rotation.set(s.time * 6 + i, s.time * 5, 0);
      this.dummy.scale.setScalar(Math.max(0.01, sc));
      this.dummy.updateMatrix();
      this.burstInst.setMatrixAt(i, this.dummy.matrix);
      this.burstInst.setColorAt(i, bp.color);
    }
    this.burstInst.instanceMatrix.needsUpdate = true;
    if (this.burstInst.instanceColor) this.burstInst.instanceColor.needsUpdate = true;

    // 8. Shockwave rings
    for (let i = this.shockRings.length - 1; i >= 0; i--) {
      const r = this.shockRings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.mat.dispose();
        this.shockRings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(0.6 + prog * r.maxScale);
      r.mat.opacity = Math.max(0, (1 - prog) * 0.85);
    }

    // 9. Flickering stone lantern lights & floating sakura petals
    this.world.lanternLights.forEach((pl, idx) => {
      pl.intensity = 8.2 + Math.sin(s.time * 5.2 + idx * 1.7) * 1.1;
    });
    if (s.mode !== 'paused') {
      this.world.updatePetals(dt, s.time);
    }

    // 10. Floating 3D->2D damage numbers directly via DOM refs (no React re-render!)
    this.syncFloatingTexts();
  }

  private syncFloatingTexts(): void {
    const layer = this.floatLayerEl;
    if (!layer) return;
    const rect = layer.getBoundingClientRect();
    const activeIds = new Set<number>();

    for (const ft of this.state.floatingTexts) {
      activeIds.add(ft.id);
      let el = this.floatEls.get(ft.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'font-pixel-num hud-text-shadow-sm pointer-events-none absolute font-bold whitespace-nowrap';
        el.style.left = '0px';
        el.style.top = '0px';
        el.style.color = ft.color;
        el.style.fontSize = `${Math.round(14 * ft.scale)}px`;
        el.textContent = ft.text;
        layer.appendChild(el);
        this.floatEls.set(ft.id, el);
      }
      this._v3.set(ft.x, ft.y, ft.z).project(this.camera);
      if (this._v3.z < -1 || this._v3.z > 1) {
        el.style.opacity = '0';
        continue;
      }
      const sx = (this._v3.x * 0.5 + 0.5) * rect.width;
      const sy = (-this._v3.y * 0.5 + 0.5) * rect.height;
      el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -50%)`;
      el.style.opacity = String(Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4)));
    }
    for (const [id, el] of this.floatEls) {
      if (!activeIds.has(id)) {
        el.remove();
        this.floatEls.delete(id);
      }
    }
  }

  private updateCamera(dt: number): void {
    const s = this.state;
    let targetX = 0;
    let targetY = 9.2;
    let targetZ = 15.8;
    let lookX = 0;
    let lookY = 1.6;
    let lookZ = -3.4;

    if (s.mode === 'title') {
      // Sweeping JRPG shrine vista framing hero, Torii, symmetrical shrine roof, sakura grove, moon & Mt. Fuji
      const sway = Math.sin(s.time * 0.25) * 3.8;
      targetX = sway + 1.8;
      targetY = 5.4;
      targetZ = 16.2;
      lookX = 0;
      lookY = 3.2;
      lookZ = -10.5;
    } else {
      const tempestZoom = s.tempestTintTimer > 0 ? -1.8 : 0;
      targetX = s.player.x * 0.62;
      targetY = 9.2 + tempestZoom * 0.4;
      targetZ = s.player.z * 0.55 + 13.8 + tempestZoom;
      lookX = s.player.x * 0.72;
      lookY = 1.1;
      lookZ = s.player.z * 0.72 - 1.2;
    }

    const damp = 1 - Math.exp(-5.5 * dt);
    this.camPos.x += (targetX - this.camPos.x) * damp;
    this.camPos.y += (targetY - this.camPos.y) * damp;
    this.camPos.z += (targetZ - this.camPos.z) * damp;
    this.camLook.x += (lookX - this.camLook.x) * damp;
    this.camLook.y += (lookY - this.camLook.y) * damp;
    this.camLook.z += (lookZ - this.camLook.z) * damp;

    const shake = s.trauma * s.trauma * 0.48;
    this.camera.position.set(
      this.camPos.x + (Math.random() * 2 - 1) * shake,
      this.camPos.y + (Math.random() * 2 - 1) * shake * 0.7,
      this.camPos.z
    );
    this.camera.lookAt(this.camLook);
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
      comboRatio: Math.max(0, Math.min(1, s.comboTimer / 3.5)),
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

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 6);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = clampDt((now - this.lastTime) / 1000);
    this.lastTime = now;

    const prevMode = this.state.mode;
    stepSimulation3D(this.state, this.input, dt);

    // Clear edge triggers
    this.input.jumpJustPressed = false;
    this.input.attackJustPressed = false;
    this.input.heavyJustPressed = false;
    this.input.dashJustPressed = false;
    this.input.tempestJustPressed = false;
    this.input.hasAimDir = false;

    if (prevMode !== this.state.mode) {
      this.syncBodyState();
      if (this.state.mode === 'gameover' || this.state.mode === 'victory') {
        saveBestScore(this.state.bestScore);
      }
      this.emitHud(true);
    }

    this.processEvents();

    if (this.state.player.hp < this.ghostHp) {
      this.ghostHp = Math.max(this.state.player.hp, this.ghostHp - dt * 2.2);
    } else {
      this.ghostHp = this.state.player.hp;
    }

    const activeBoss = this.state.enemies.find((e) => e.kind === 'boss' && e.state !== 'ko');
    if (activeBoss) {
      if (activeBoss.hp < this.bossGhostHp) {
        this.bossGhostHp = Math.max(activeBoss.hp, this.bossGhostHp - dt * 115);
      } else {
        this.bossGhostHp = activeBoss.hp;
      }
    }

    this.updateCamera(dt);
    this.syncSceneVisuals(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }

    this.scheduleNextFrame();
  };
}
