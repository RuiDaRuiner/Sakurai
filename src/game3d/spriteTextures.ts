import * as THREE from 'three';
import { drawEnemySprite, drawPlayerSprite, px } from '../game/sprites';
import type { EnemyKind } from './types3d';
import type { SamuraiAtlasMeta } from './samuraiAnimator';

function makePixelTexture(w: number, h: number, drawFn: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  drawFn(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export interface SpriteLibrary {
  player: {
    idle: THREE.CanvasTexture;
    run0: THREE.CanvasTexture;
    run1: THREE.CanvasTexture;
    attack0: THREE.CanvasTexture;
    attack1: THREE.CanvasTexture;
    attack2: THREE.CanvasTexture;
    dash: THREE.CanvasTexture;
    jump: THREE.CanvasTexture;
  };
  enemies: Record<EnemyKind, THREE.CanvasTexture[]>;
  pickups: {
    spirit: THREE.CanvasTexture;
    dango: THREE.CanvasTexture;
  };
  shadow: THREE.CanvasTexture;
  telegraphBang: THREE.CanvasTexture;
  dispose: () => void;
}

export interface SamuraiAssetPack {
  ready: boolean;
  atlasTex: THREE.Texture | null;
  atlasMeta: SamuraiAtlasMeta | null;
  shurikenTex: THREE.Texture | null;
  kunaiTex: THREE.Texture | null;
  sakuraSwirlTex: THREE.Texture | null;
  slashHeavyTex: THREE.Texture | null;
  sakuraPetalsTex: THREE.Texture | null;
  dispose: () => void;
}

function configureCrispTexture(tex: THREE.Texture): THREE.Texture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export function loadSamuraiAssetPack(): SamuraiAssetPack {
  const pack: SamuraiAssetPack = {
    ready: false,
    atlasTex: null,
    atlasMeta: null,
    shurikenTex: null,
    kunaiTex: null,
    sakuraSwirlTex: null,
    slashHeavyTex: null,
    sakuraPetalsTex: null,
    dispose: () => {
      pack.atlasTex?.dispose();
      pack.shurikenTex?.dispose();
      pack.kunaiTex?.dispose();
      pack.sakuraSwirlTex?.dispose();
      pack.slashHeavyTex?.dispose();
      pack.sakuraPetalsTex?.dispose();
    },
  };

  const loader = new THREE.TextureLoader();
  let disposed = false;
  const origDispose = pack.dispose;
  pack.dispose = () => {
    disposed = true;
    origDispose();
  };

  const loadTex = (url: string): Promise<THREE.Texture> =>
    new Promise((resolve, reject) => {
      loader.load(
        url,
        (t) => resolve(configureCrispTexture(t)),
        undefined,
        (err) => reject(err)
      );
    });

  Promise.all([
    fetch('/assets/samurai/atlases/samurai_atlas.json').then((r) => {
      if (!r.ok) throw new Error(`Atlas meta HTTP ${r.status}`);
      return r.json() as Promise<SamuraiAtlasMeta>;
    }),
    loadTex('/assets/samurai/atlases/samurai_atlas.png'),
    loadTex('/assets/samurai/weapons/shuriken.png'),
    loadTex('/assets/samurai/weapons/kunai.png'),
    loadTex('/assets/samurai/vfx/sakura_swirl.png'),
    loadTex('/assets/samurai/vfx/slash_heavy.png'),
    loadTex('/assets/samurai/vfx/sakura_petals.png'),
  ])
    .then(([meta, atlasTex, shurikenTex, kunaiTex, swirlTex, slashHeavyTex, petalsTex]) => {
      if (disposed) {
        atlasTex.dispose();
        shurikenTex.dispose();
        kunaiTex.dispose();
        swirlTex.dispose();
        slashHeavyTex.dispose();
        petalsTex.dispose();
        return;
      }
      // Prepare UV sub-rect sampling on the single shared atlas texture
      atlasTex.wrapS = THREE.ClampToEdgeWrapping;
      atlasTex.wrapT = THREE.ClampToEdgeWrapping;
      pack.atlasMeta = meta;
      pack.atlasTex = atlasTex;
      pack.shurikenTex = shurikenTex;
      pack.kunaiTex = kunaiTex;
      pack.sakuraSwirlTex = swirlTex;
      pack.slashHeavyTex = slashHeavyTex;
      pack.sakuraPetalsTex = petalsTex;
      pack.ready = true;
    })
    .catch((err) => {
      console.warn('Samurai atlas load failed, keeping fallback sprites:', err);
    });

  return pack;
}

export function createSpriteLibrary(): SpriteLibrary {
  const allTextures: THREE.CanvasTexture[] = [];
  const track = (tex: THREE.CanvasTexture) => {
    allTextures.push(tex);
    return tex;
  };

  // Player frames baked at 64x48 centered at bottom (x=28, y=44) — instant fallback before atlas loads
  const bakePlayer = (
    pose: 'idle' | 'run' | 'jump' | 'dash' | 'attack',
    runFrame = 0,
    comboStep = 0
  ) =>
    track(
      makePixelTexture(64, 48, (ctx) => {
        ctx.save();
        ctx.translate(28, 44);
        drawPlayerSprite(ctx, {
          pose,
          runFrame,
          comboStep,
          idleBob: 0,
          flash: false,
        });
        px(ctx, -16, -21, 10, 3, '#1b1426');
        px(ctx, -15, -20, 8, 2, '#c93b4b');
        px(ctx, -20, -19, 6, 3, '#1b1426');
        px(ctx, -19, -18, 4, 2, '#f27280');
        ctx.restore();
      })
    );

  // Enemy frames baked at 96x76 for boss, 64x56 for standard yokai
  const bakeEnemy = (kind: EnemyKind, state: 'move' | 'telegraph', timePhase: number) => {
    const w = kind === 'boss' ? 104 : 64;
    const h = kind === 'boss' ? 84 : 56;
    const cx = Math.floor(w / 2);
    const cy = h - 8;
    return track(
      makePixelTexture(w, h, (ctx) => {
        ctx.save();
        ctx.translate(cx, cy);
        drawEnemySprite(ctx, kind, timePhase, state, false);
        ctx.restore();
      })
    );
  };

  const spiritTex = track(
    makePixelTexture(24, 24, (ctx) => {
      px(ctx, 6, 6, 12, 12, '#ff8fab');
      px(ctx, 8, 4, 8, 16, '#ff8fab');
      px(ctx, 4, 8, 16, 8, '#ff8fab');
      px(ctx, 8, 8, 8, 8, '#ffd4e0');
      px(ctx, 9, 9, 4, 4, '#fff8fb');
    })
  );

  const dangoTex = track(
    makePixelTexture(28, 24, (ctx) => {
      px(ctx, 3, 11, 22, 2, '#8c6244');
      px(ctx, 4, 7, 6, 8, '#ffb3c6');
      px(ctx, 11, 7, 6, 8, '#fff7eb');
      px(ctx, 18, 7, 6, 8, '#7ec488');
      px(ctx, 5, 8, 2, 2, '#fff5f8');
    })
  );

  // Soft radial contact-shadow disc
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 64;
  shadowCanvas.height = 64;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(14, 9, 24, 0.78)');
  grad.addColorStop(0.55, 'rgba(14, 9, 24, 0.36)');
  grad.addColorStop(1, 'rgba(14, 9, 24, 0.0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 64, 64);
  const shadowTex = track(new THREE.CanvasTexture(shadowCanvas));
  shadowTex.needsUpdate = true;

  // Crisp anime "!" telegraph sparkle sprite
  const bangTex = track(
    makePixelTexture(24, 28, (ctx) => {
      px(ctx, 9, 2, 6, 14, '#1b1426');
      px(ctx, 10, 3, 4, 12, '#ffe07d');
      px(ctx, 9, 19, 6, 6, '#1b1426');
      px(ctx, 10, 20, 4, 4, '#ff6e7a');
      px(ctx, 3, 9, 18, 2, '#fff5c2');
    })
  );

  return {
    player: {
      idle: bakePlayer('idle', 0, 0),
      run0: bakePlayer('run', 0, 0),
      run1: bakePlayer('run', 2, 0),
      attack0: bakePlayer('attack', 0, 0),
      attack1: bakePlayer('attack', 0, 1),
      attack2: bakePlayer('attack', 0, 2),
      dash: bakePlayer('dash', 0, 0),
      jump: bakePlayer('jump', 0, 0),
    },
    enemies: {
      tanuki: [bakeEnemy('tanuki', 'move', 0), bakeEnemy('tanuki', 'telegraph', 0.4)],
      tengu: [bakeEnemy('tengu', 'move', 0), bakeEnemy('tengu', 'telegraph', 0.25)],
      oni: [bakeEnemy('oni', 'move', 0), bakeEnemy('oni', 'telegraph', 0.3)],
      kitsune: [bakeEnemy('kitsune', 'move', 0), bakeEnemy('kitsune', 'telegraph', 0.3)],
      boss: [bakeEnemy('boss', 'move', 0), bakeEnemy('boss', 'telegraph', 0.2)],
    },
    pickups: {
      spirit: spiritTex,
      dango: dangoTex,
    },
    shadow: shadowTex,
    telegraphBang: bangTex,
    dispose: () => {
      for (const tex of allTextures) tex.dispose();
    },
  };
}
