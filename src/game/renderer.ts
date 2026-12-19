import { drawEnemySprite, drawPlayerSprite, px } from './sprites';
import {
  ARENA_LEFT,
  ARENA_PLATFORMS,
  ARENA_RIGHT,
  GROUND_Y,
  VIRTUAL_H,
  VIRTUAL_W,
  WORLD_WIDTH,
  type EnemyState,
  type SimState,
} from './types';

interface Particle {
  active: boolean;
  kind: 'petal' | 'spark' | 'dust' | 'ink' | 'ring';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  rot: number;
}

const MAX_PARTICLES = 180;
const SKY_BANDS = [
  '#231c3d',
  '#32264f',
  '#48325f',
  '#663e6c',
  '#8c4f70',
  '#b5666e',
  '#d8846c',
  '#eeab79',
];

const STARS = [
  { x: 34, y: 18 }, { x: 88, y: 31 }, { x: 142, y: 12 }, { x: 196, y: 26 },
  { x: 254, y: 15 }, { x: 310, y: 34 }, { x: 368, y: 14 }, { x: 424, y: 28 },
  { x: 458, y: 19 }, { x: 118, y: 48 }, { x: 278, y: 44 }, { x: 392, y: 46 },
  { x: 58, y: 56 }, { x: 168, y: 38 }, { x: 338, y: 52 }, { x: 446, y: 50 },
];

export class ShrineRenderer {
  private particles: Particle[];
  private cursor = 0;
  private vignetteGrad: CanvasGradient | null = null;

  constructor() {
    // Pre-allocate zero-GC ring buffer
    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      kind: 'petal',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      color: '#ffc2d1',
      life: 0,
      maxLife: 1,
      rot: 0,
    }));

    // Seed initial drifting sakura petals across the twilight sky
    for (let i = 0; i < 28; i++) {
      this.spawnPetal(Math.random() * VIRTUAL_W, Math.random() * GROUND_Y);
    }
  }

  public spawnBurst(
    x: number,
    y: number,
    count: number,
    kind: Particle['kind'],
    colors: string[],
    speedMin = 40,
    speedMax = 140
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      const angle = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      p.active = true;
      p.kind = kind;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd - (kind === 'dust' ? 16 : 30);
      p.size = kind === 'spark' ? 2 : kind === 'ink' ? 2 + (i % 2) : 2;
      p.color = colors[i % colors.length];
      p.maxLife = kind === 'dust' ? 0.35 + Math.random() * 0.2 : 0.3 + Math.random() * 0.32;
      p.life = p.maxLife;
      p.rot = Math.random() * Math.PI * 2;
    }
  }

  public spawnShockRing(x: number, y: number, color = '#ffe082', maxSize = 26): void {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.kind = 'ring';
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
    p.size = maxSize;
    p.color = color;
    p.maxLife = 0.26;
    p.life = 0.26;
    p.rot = 0;
  }

  private spawnPetal(x: number, y: number): void {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.kind = 'petal';
    p.x = x;
    p.y = y;
    p.vx = -18 - Math.random() * 18;
    p.vy = 14 + Math.random() * 16;
    p.size = Math.random() > 0.4 ? 2 : 3;
    p.color = Math.random() > 0.35 ? '#ffc2d1' : '#ffe3ea';
    p.maxLife = 8 + Math.random() * 4;
    p.life = p.maxLife;
    p.rot = Math.random() * 6.28;
  }

  public stepParticles(dt: number, camX: number): void {
    let petalCount = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      if (p.kind === 'petal') {
        petalCount++;
        p.rot += dt * 2.4;
        p.x += (p.vx + Math.sin(p.rot) * 14) * dt;
        p.y += (p.vy + Math.cos(p.rot * 0.8) * 5) * dt;
        if (p.y > GROUND_Y + 8) {
          p.y = -6;
          p.x = camX + Math.random() * (VIRTUAL_W + 60);
        }
        if (p.x < camX - 30) {
          p.x = camX + VIRTUAL_W + 24;
        }
      } else if (p.kind === 'ring') {
        // Rendered by life ratio
      } else if (p.kind === 'spark') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy += 120 * dt;
      } else if (p.kind === 'ink') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        if (p.y > GROUND_Y) {
          p.y = GROUND_Y;
          p.vy = -p.vy * 0.25;
          p.vx *= 0.6;
        }
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.9;
        p.vy *= 0.9;
      }
    }

    if (petalCount < 26) {
      this.spawnPetal(camX + VIRTUAL_W + Math.random() * 40, Math.random() * 140 - 10);
    }
  }

  public render(targetCanvas: HTMLCanvasElement, state: SimState): void {
    if (targetCanvas.width !== VIRTUAL_W || targetCanvas.height !== VIRTUAL_H) {
      targetCanvas.width = VIRTUAL_W;
      targetCanvas.height = VIRTUAL_H;
    }
    const ctx = targetCanvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    const t = state.time;

    // Decaying trauma^2 camera shake
    const shakeMag = state.trauma * state.trauma * 7.5;
    const shakeX = Math.round((Math.random() * 2 - 1) * shakeMag);
    const shakeY = Math.round((Math.random() * 2 - 1) * shakeMag);
    const camX = Math.round(state.cameraX) + shakeX;
    const camY = Math.round(state.cameraY) + shakeY;

    // 1. Twilight sky bands with pixel dithering transitions
    this.drawSky(ctx, t, camX);

    // 2. Parallax Mt. Fuji, clouds, ridges, pagoda & bamboo
    this.drawParallax(ctx, t, camX);

    // 3. World-space rendering
    ctx.save();
    ctx.translate(-camX, -camY);

    // Background sakura trees & grand vermilion Torii gate framing the shrine center
    this.drawSakuraTree(ctx, 132, GROUND_Y, 1.02, t);
    this.drawSakuraTree(ctx, 594, GROUND_Y, 1.05, t + 1.4);
    this.drawToriiGate(ctx, 360, GROUND_Y, 1.08);
    this.drawHangingLanternRow(ctx, t);

    // Stone shrine lanterns on terrace
    this.drawStoneLantern(ctx, 74, GROUND_Y, t);
    this.drawStoneLantern(ctx, 254, GROUND_Y, t + 0.9);
    this.drawStoneLantern(ctx, 466, GROUND_Y, t + 1.3);
    this.drawStoneLantern(ctx, 648, GROUND_Y, t + 1.7);

    // Shrine Terrace Ground & elevated vermilion bridges
    this.drawGroundAndPlatforms(ctx);

    // Tempest dramatic anime backdrop tint & radial speed lines
    if (state.tempestTintTimer > 0) {
      const a = Math.min(0.42, state.tempestTintTimer * 1.1);
      ctx.fillStyle = `rgba(42, 18, 44, ${a.toFixed(2)})`;
      ctx.fillRect(camX - 10, camY - 10, VIRTUAL_W + 20, VIRTUAL_H + 20);
      this.drawTempestSpeedLines(ctx, state.player.x, state.player.y - 16, t);
    }

    // Ground contact shadows
    this.drawShadow(ctx, state.player.x, state.player.y, 14);
    for (const e of state.enemies) {
      const shadowW = e.kind === 'boss' ? 32 : e.kind === 'oni' ? 22 : 14;
      this.drawShadow(ctx, e.x, e.y, shadowW);
    }

    // Pickups (spirit motes & healing dango)
    this.drawPickups(ctx, state);

    // Enemy attack telegraphs (sight lines / charge track)
    this.drawTelegraphs(ctx, state);

    // Dash / Tempest afterimages
    for (const img of state.afterimages) {
      ctx.save();
      ctx.translate(Math.round(img.x), Math.round(img.y));
      ctx.scale(img.facing, 1);
      drawPlayerSprite(ctx, {
        pose: img.pose,
        runFrame: 0,
        comboStep: img.comboStep,
        idleBob: 0,
        flash: false,
        tint: img.tint,
        alpha: Math.max(0, img.alpha * 0.55),
      });
      ctx.restore();
    }

    // Enemies
    for (const e of state.enemies) {
      this.drawEnemy(ctx, e, t);
    }

    // Player Scarf trail & Protagonist
    this.drawPlayer(ctx, state);

    // Katana Anime Slash Arcs
    this.drawSlashArcs(ctx, state);

    // Projectiles
    this.drawProjectiles(ctx, state);

    // Pooled Particles
    this.drawParticles(ctx);

    // Floating crisp pixel combat numbers
    this.drawFloatingTexts(ctx, state);

    ctx.restore();

    // Subtle cached warm sunset edge framing
    if (!this.vignetteGrad) {
      this.vignetteGrad = ctx.createRadialGradient(
        VIRTUAL_W * 0.5,
        VIRTUAL_H * 0.45,
        125,
        VIRTUAL_W * 0.5,
        VIRTUAL_H * 0.5,
        VIRTUAL_W * 0.65
      );
      this.vignetteGrad.addColorStop(0, 'rgba(27,20,38,0)');
      this.vignetteGrad.addColorStop(1, 'rgba(18,12,28,0.34)');
    }
    ctx.fillStyle = this.vignetteGrad;
    ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);
  }

  private drawSky(ctx: CanvasRenderingContext2D, t: number, camX: number): void {
    const bandH = Math.ceil(188 / SKY_BANDS.length);
    for (let i = 0; i < SKY_BANDS.length; i++) {
      const y = i * bandH;
      ctx.fillStyle = SKY_BANDS[i];
      ctx.fillRect(0, y, VIRTUAL_W, bandH);
      // Checkerboard pixel dithering seam
      if (i < SKY_BANDS.length - 1) {
        ctx.fillStyle = SKY_BANDS[i + 1];
        for (let x = 0; x < VIRTUAL_W; x += 4) {
          ctx.fillRect(x, y + bandH - 2, 2, 1);
          ctx.fillRect(x + 2, y + bandH - 1, 2, 1);
        }
      }
    }
    ctx.fillStyle = '#f2bc86';
    ctx.fillRect(0, 178, VIRTUAL_W, 56);

    // Twinkling pixel stars in upper twilight sky
    for (let i = 0; i < STARS.length; i++) {
      const s = STARS[i];
      const twinkle = Math.sin(t * 2.2 + i * 1.3) > 0.2;
      const sx = ((s.x - Math.round(camX * 0.04)) % VIRTUAL_W + VIRTUAL_W) % VIRTUAL_W;
      ctx.fillStyle = twinkle ? '#fff7e0' : '#bda8d6';
      ctx.fillRect(sx, s.y, twinkle ? 2 : 1, twinkle ? 2 : 1);
    }

    // Crescent Moon (right-center negative space glow)
    const mx = 366 - Math.round(camX * 0.05);
    const my = 48;
    ctx.fillStyle = 'rgba(255, 227, 176, 0.14)';
    ctx.beginPath();
    ctx.arc(mx, my, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 232, 186, 0.22)';
    ctx.beginPath();
    ctx.arc(mx, my, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff2cf';
    ctx.beginPath();
    ctx.arc(mx, my, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#32264f';
    ctx.beginPath();
    ctx.arc(mx + 6, my - 3, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawParallax(ctx: CanvasRenderingContext2D, t: number, camX: number): void {
    // Drifting pixel clouds
    const cloudOffset = Math.round(t * 4 + camX * 0.12);
    this.drawPixelCloud(ctx, ((60 - cloudOffset) % 580 + 580) % 580 - 60, 74, 62, '#c9888c');
    this.drawPixelCloud(ctx, ((280 - cloudOffset) % 580 + 580) % 580 - 60, 62, 48, '#b87687');
    this.drawPixelCloud(ctx, ((420 - cloudOffset) % 580 + 580) % 580 - 60, 92, 74, '#e09d84');

    // Distant Mt. Fuji silhouette
    const fujiX = 292 - Math.round(camX * 0.08);
    ctx.fillStyle = '#573d68';
    ctx.beginPath();
    ctx.moveTo(fujiX - 115, 196);
    ctx.lineTo(fujiX - 18, 108);
    ctx.lineTo(fujiX + 18, 108);
    ctx.lineTo(fujiX + 115, 196);
    ctx.closePath();
    ctx.fill();
    // Snow cap catching warm sunset peach highlight
    ctx.fillStyle = '#f2d9cb';
    ctx.beginPath();
    ctx.moveTo(fujiX - 18, 108);
    ctx.lineTo(fujiX + 18, 108);
    ctx.lineTo(fujiX + 42, 134);
    ctx.lineTo(fujiX + 20, 128);
    ctx.lineTo(fujiX + 4, 138);
    ctx.lineTo(fujiX - 12, 128);
    ctx.lineTo(fujiX - 36, 136);
    ctx.closePath();
    ctx.fill();

    // Far mountain ridge
    const r1 = -Math.round(camX * 0.16);
    ctx.fillStyle = '#402c54';
    for (let x = -40; x < VIRTUAL_W + 80; x += 4) {
      const wx = x - r1;
      const h = 166 + Math.round(Math.sin(wx * 0.015) * 18 + Math.cos(wx * 0.032) * 8);
      ctx.fillRect(x, h, 4, VIRTUAL_H - h);
    }

    // Distant Pagoda silhouette
    const pagX = 398 - Math.round(camX * 0.24);
    this.drawPagodaSilhouette(ctx, pagX, 178);

    // Near bamboo / cedar ridge
    const r2 = -Math.round(camX * 0.34);
    ctx.fillStyle = '#291e3b';
    for (let x = -20; x < VIRTUAL_W + 40; x += 4) {
      const wx = x - r2;
      const h = 186 + Math.round(Math.sin(wx * 0.024 + 1.2) * 12 + Math.cos(wx * 0.06) * 5);
      ctx.fillRect(x, h, 4, VIRTUAL_H - h);
    }

    // Atmospheric segmented bamboo grove with soft indigo depth & leaf clusters
    for (let i = 0; i < 12; i++) {
      const bx = ((i * 64 - Math.round(camX * 0.4)) % 760 + 760) % 760 - 70;
      const sway = Math.round(Math.sin(t * 1.1 + i * 0.9) * 1.5);
      const topY = 128 + (i % 4) * 14;
      const stalkCol = i % 2 === 0 ? '#2b2042' : '#33254a';
      const nodeCol = '#473361';
      ctx.fillStyle = stalkCol;
      ctx.fillRect(bx + sway, topY, 4, GROUND_Y - topY);
      ctx.fillStyle = nodeCol;
      for (let ny = topY + 14; ny < GROUND_Y; ny += 18) {
        ctx.fillRect(bx + sway - 1, ny, 6, 1);
      }
      // Delicate pixel bamboo leaf sprays near crown
      ctx.fillStyle = '#3a2b54';
      ctx.fillRect(bx + sway + 4, topY + 6, 9, 2);
      ctx.fillRect(bx + sway + 8, topY + 8, 6, 2);
      ctx.fillRect(bx + sway - 8, topY + 10, 8, 2);
      ctx.fillRect(bx + sway - 11, topY + 12, 5, 2);
    }
  }

  private drawPixelCloud(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, color: string): void {
    // Soft rounded multi-puff pixel sunset cloud
    px(ctx, x + 12, y, w - 24, 3, color);
    px(ctx, x + 6, y + 3, w - 12, 3, color);
    px(ctx, x + 2, y + 6, w - 4, 3, '#e49f8a');
    px(ctx, x, y + 9, w, 2, '#f5c6a3');
  }

  private drawPagodaSilhouette(ctx: CanvasRenderingContext2D, x: number, baseY: number): void {
    const col = '#2a1c38';
    const roof = '#41284c';
    // Spire
    px(ctx, x - 1, baseY - 76, 2, 16, col);
    px(ctx, x - 3, baseY - 68, 6, 2, col);
    // 4 tiers
    for (let i = 0; i < 4; i++) {
      const ty = baseY - 58 + i * 13;
      const rw = 26 + i * 8;
      const bw = 16 + i * 5;
      px(ctx, x - rw / 2, ty, rw, 3, roof);
      px(ctx, x - rw / 2 - 2, ty - 2, 4, 2, roof);
      px(ctx, x + rw / 2 - 2, ty - 2, 4, 2, roof);
      px(ctx, x - bw / 2, ty + 3, bw, 10, col);
      // Warm lit shrine window
      if (i >= 1) {
        px(ctx, x - 2, ty + 6, 4, 3, '#ffcf70');
      }
    }
  }

  private drawSakuraTree(ctx: CanvasRenderingContext2D, x: number, baseY: number, scale: number, t: number): void {
    const s = scale;
    const sway = Math.round(Math.sin(t * 1.5) * 1.5);
    // Gnarled dark sakura trunk & roots tucked seamlessly into canopy
    px(ctx, x - 10 * s, baseY - 8 * s, 20 * s, 8 * s, '#291926');
    px(ctx, x - 7 * s, baseY - 94 * s, 14 * s, 88 * s, '#291926');
    px(ctx, x - 5 * s, baseY - 90 * s, 4 * s, 84 * s, '#452b3b');
    // Curved side limbs anchoring into outer puffs
    px(ctx, x - 30 * s, baseY - 86 * s, 26 * s, 7 * s, '#291926');
    px(ctx, x - 38 * s, baseY - 92 * s, 16 * s, 6 * s, '#291926');
    px(ctx, x + 4 * s, baseY - 90 * s, 28 * s, 7 * s, '#291926');
    px(ctx, x + 22 * s, baseY - 96 * s, 18 * s, 6 * s, '#291926');

    // Rounded pixel-art blossom puffs (organic overlapping circles/ovals)
    const puffs = [
      { ox: -32 + sway, oy: -90, r: 22, c: '#a84d73' },
      { ox: 26 + sway, oy: -96, r: 24, c: '#9e476d' },
      { ox: -6 + sway, oy: -102, r: 26, c: '#bd5c82' },
      { ox: -22 + sway, oy: -98, r: 19, c: '#e084a5' },
      { ox: 14 + sway, oy: -104, r: 20, c: '#e895b0' },
      { ox: -2 + sway, oy: -112, r: 18, c: '#f2a8c0' },
      { ox: -28 + sway, oy: -98, r: 12, c: '#f7c1d2' },
      { ox: 22 + sway, oy: -106, r: 13, c: '#f7c1d2' },
      { ox: -4 + sway, oy: -116, r: 11, c: '#ffdce6' },
    ];
    for (const pf of puffs) {
      const cx = Math.round(x + pf.ox * s);
      const cy = Math.round(baseY + pf.oy * s);
      const r = Math.round(pf.r * s);
      // Pixel-quantized disc using horizontal strips
      ctx.fillStyle = pf.c;
      for (let dy = -r; dy <= r; dy += 2) {
        const hw = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)) / 2) * 2;
        ctx.fillRect(cx - hw, cy + dy, hw * 2, 2);
      }
    }
    // Delicate hanging sakura blossom trails
    ctx.fillStyle = '#f5b3c6';
    const vines = [-42, -26, 18, 34];
    vines.forEach((vx, idx) => {
      const vLen = 10 + (idx % 2) * 6;
      for (let vy = 0; vy < vLen; vy += 4) {
        px(ctx, x + vx * s + sway + (vy % 8 === 0 ? 1 : 0), baseY - 76 * s + vy, 2, 2, vy > 6 ? '#ffd9e4' : '#f2a0ba');
      }
    });
  }

  private drawToriiGate(ctx: CanvasRenderingContext2D, x: number, baseY: number, scale: number): void {
    const s = scale;
    const red = '#b83242';
    const redBright = '#d94854';
    const dark = '#1b1426';
    const cap = '#292238';

    // Stone bases
    px(ctx, x - 48 * s, baseY - 12 * s, 14 * s, 12 * s, '#3d364d');
    px(ctx, x + 34 * s, baseY - 12 * s, 14 * s, 12 * s, '#3d364d');

    // Pillars
    px(ctx, x - 46 * s, baseY - 118 * s, 10 * s, 108 * s, dark);
    px(ctx, x - 45 * s, baseY - 117 * s, 8 * s, 106 * s, red);
    px(ctx, x - 43 * s, baseY - 117 * s, 3 * s, 106 * s, redBright);

    px(ctx, x + 36 * s, baseY - 118 * s, 10 * s, 108 * s, dark);
    px(ctx, x + 37 * s, baseY - 117 * s, 8 * s, 106 * s, red);
    px(ctx, x + 39 * s, baseY - 117 * s, 3 * s, 106 * s, redBright);

    // Lower crossbeam (nuki)
    px(ctx, x - 56 * s, baseY - 98 * s, 112 * s, 9 * s, dark);
    px(ctx, x - 55 * s, baseY - 97 * s, 110 * s, 7 * s, red);
    px(ctx, x - 55 * s, baseY - 97 * s, 110 * s, 2 * s, redBright);

    // Sacred plaque in center
    px(ctx, x - 8 * s, baseY - 114 * s, 16 * s, 18 * s, '#1f182b');
    px(ctx, x - 6 * s, baseY - 112 * s, 12 * s, 14 * s, '#ffd177');
    px(ctx, x - 4 * s, baseY - 110 * s, 8 * s, 10 * s, '#2e223d');
    px(ctx, x - 1 * s, baseY - 108 * s, 2 * s, 6 * s, '#ffd177');

    // Upper lintel (kasagi) with curved upturned ends
    px(ctx, x - 66 * s, baseY - 122 * s, 132 * s, 11 * s, dark);
    px(ctx, x - 65 * s, baseY - 120 * s, 130 * s, 8 * s, red);
    px(ctx, x - 70 * s, baseY - 126 * s, 140 * s, 6 * s, cap);
    px(ctx, x - 74 * s, baseY - 129 * s, 10 * s, 5 * s, cap);
    px(ctx, x + 64 * s, baseY - 129 * s, 10 * s, 5 * s, cap);
  }

  private drawHangingLanternRow(ctx: CanvasRenderingContext2D, t: number): void {
    // Rope sag across upper shrine terrace
    for (let x = 230; x <= 620; x += 6) {
      const norm = (x - 425) / 195;
      const y = 68 + Math.round((1 - norm * norm) * 14);
      px(ctx, x, y, 6, 1, '#3b2c40');
    }
    const anchors = [265, 345, 425, 505, 585];
    anchors.forEach((ax, idx) => {
      const norm = (ax - 425) / 195;
      const ay = 69 + Math.round((1 - norm * norm) * 14);
      const sway = Math.round(Math.sin(t * 2.2 + idx * 1.1) * 1.5);
      // Warm soft pixel halo
      ctx.fillStyle = 'rgba(255, 200, 110, 0.14)';
      ctx.beginPath();
      ctx.arc(ax + sway, ay + 10, 14, 0, Math.PI * 2);
      ctx.fill();
      px(ctx, ax + sway, ay, 1, 5, '#2b2033');
      px(ctx, ax + sway - 4, ay + 5, 9, 11, '#1b1426');
      px(ctx, ax + sway - 3, ay + 6, 7, 9, '#c93b4b');
      px(ctx, ax + sway - 2, ay + 8, 5, 5, '#ffd177');
      px(ctx, ax + sway - 3, ay + 16, 7, 2, '#1b1426');
    });
  }

  private drawStoneLantern(ctx: CanvasRenderingContext2D, x: number, baseY: number, t: number): void {
    const flicker = 0.14 + Math.sin(t * 7 + x) * 0.03;
    ctx.fillStyle = `rgba(255, 207, 112, ${flicker.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, baseY - 32, 22, 0, Math.PI * 2);
    ctx.fill();

    // Base & column
    px(ctx, x - 9, baseY - 6, 18, 6, '#362e45');
    px(ctx, x - 5, baseY - 24, 10, 18, '#4a415c');
    px(ctx, x - 4, baseY - 24, 3, 18, '#665b7a');
    // Light box
    px(ctx, x - 8, baseY - 38, 16, 14, '#362e45');
    px(ctx, x - 4, baseY - 34, 8, 7, '#ffcf70');
    px(ctx, x - 2, baseY - 33, 4, 4, '#fff5d4');
    // Curved cap
    px(ctx, x - 13, baseY - 42, 26, 5, '#2b2438');
    px(ctx, x - 9, baseY - 45, 18, 3, '#4a415c');
    px(ctx, x - 2, baseY - 48, 4, 3, '#665b7a');
  }

  private drawGroundAndPlatforms(ctx: CanvasRenderingContext2D): void {
    // Main terrace base fill
    px(ctx, 0, GROUND_Y, WORLD_WIDTH, VIRTUAL_H - GROUND_Y, '#231b30');

    // Stone cap blocks with warm twilight rim light and moss specks
    for (let x = 0; x < WORLD_WIDTH; x += 24) {
      px(ctx, x, GROUND_Y, 23, 8, '#5a506d');
      px(ctx, x, GROUND_Y, 23, 2, '#9e8896'); // warm sunset top catchlight
      px(ctx, x, GROUND_Y + 8, 23, 1, '#1b1426');
      // Subtle moss tuft
      if ((x / 24) % 3 === 0) {
        px(ctx, x + 2, GROUND_Y, 6, 3, '#4a7a58');
        px(ctx, x + 3, GROUND_Y, 4, 1, '#7ab077');
      }
      // Ashlar stone blocks below
      px(ctx, x + 1, GROUND_Y + 10, 21, 14, '#362c45');
      px(ctx, x + 2, GROUND_Y + 11, 18, 2, '#4a3d5e');
      px(ctx, x + 12, GROUND_Y + 25, 21, 18, '#2b2338');
    }

    // Wooden shrine boundary posts at edges
    for (const bx of [ARENA_LEFT - 10, ARENA_RIGHT + 2]) {
      px(ctx, bx, GROUND_Y - 38, 8, 38, '#1b1426');
      px(ctx, bx + 1, GROUND_Y - 37, 6, 37, '#9e2b3f');
      px(ctx, bx - 1, GROUND_Y - 40, 10, 4, '#292238');
    }

    // Elevated one-way vermilion shrine platforms
    for (const plat of ARENA_PLATFORMS) {
      // Support brackets
      px(ctx, plat.x + 8, plat.y + 8, 5, 10, '#1b1426');
      px(ctx, plat.x + 9, plat.y + 8, 3, 9, '#7a2234');
      px(ctx, plat.x + plat.w - 13, plat.y + 8, 5, 10, '#1b1426');
      px(ctx, plat.x + plat.w - 12, plat.y + 8, 3, 9, '#7a2234');

      // Deck surface
      px(ctx, plat.x, plat.y, plat.w, plat.h, '#1b1426');
      px(ctx, plat.x + 1, plat.y + 1, plat.w - 2, plat.h - 2, '#b83242');
      px(ctx, plat.x + 1, plat.y + 1, plat.w - 2, 2, '#e8907c');
      // Gold trim studs
      for (let gx = plat.x + 10; gx < plat.x + plat.w - 8; gx += 20) {
        px(ctx, gx, plat.y + 4, 2, 2, '#ffd177');
      }
    }
  }

  private drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, halfW: number): void {
    // Project onto nearest surface below
    let shadowY = GROUND_Y;
    for (const plat of ARENA_PLATFORMS) {
      if (x > plat.x && x < plat.x + plat.w && y <= plat.y + 2 && plat.y < shadowY) {
        shadowY = plat.y;
      }
    }
    const height = Math.max(0, shadowY - y);
    const scale = Math.max(0.35, 1 - height / 150);
    ctx.fillStyle = `rgba(18, 12, 28, ${(0.38 * scale).toFixed(2)})`;
    const w = halfW * 2 * scale;
    ctx.fillRect(Math.round(x - w * 0.5), Math.round(shadowY - 1), Math.round(w), 3);
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, state: SimState): void {
    const p = state.player;
    // Blink softly during post-hurt invulnerability (not during dash)
    if (p.invulnTimer > 0 && p.dashTimer <= 0 && p.tempestTimer <= 0 && Math.floor(state.time * 22) % 2 === 0) {
      return;
    }

    // Connected silky flowing vermilion haori scarf ribbon
    for (let i = p.scarf.length - 1; i >= 1; i--) {
      const a = p.scarf[i];
      const b = p.scarf[i - 1];
      const thickness = i < 3 ? 4 : 3;
      const col = i === p.scarf.length - 1 ? '#f27280' : '#c93b4b';
      for (let step = 0; step <= 2; step++) {
        const u = step / 2;
        const sx = a.x + (b.x - a.x) * u;
        const sy = a.y + (b.y - a.y) * u;
        px(ctx, sx - thickness * 0.5, sy - thickness * 0.5, thickness, thickness, '#1b1426');
      }
      for (let step = 0; step <= 2; step++) {
        const u = step / 2;
        const sx = a.x + (b.x - a.x) * u;
        const sy = a.y + (b.y - a.y) * u;
        px(ctx, sx - (thickness - 1) * 0.5, sy - (thickness - 1) * 0.5, thickness - 1, thickness - 1, col);
      }
    }

    let pose: 'idle' | 'run' | 'jump' | 'fall' | 'dash' | 'attack' | 'hurt' | 'tempest' = 'idle';
    if (p.tempestTimer > 0) pose = 'tempest';
    else if (p.dashTimer > 0) pose = 'dash';
    else if (p.hurtTimer > 0) pose = 'hurt';
    else if (p.attackPhase === 'windup' || p.attackPhase === 'active') pose = 'attack';
    else if (!p.grounded) pose = p.vy < 0 ? 'jump' : 'fall';
    else if (Math.abs(p.vx) > 12) pose = 'run';

    const runFrame = Math.floor(p.walkDist / 16) % 4;
    const idleBob = Math.sin(p.idleTime * 4.2) > 0.5 ? -1 : 0;

    ctx.save();
    ctx.translate(Math.round(p.x), Math.round(p.y));
    ctx.scale(p.facing * p.squashX, p.squashY);
    drawPlayerSprite(ctx, {
      pose,
      runFrame,
      comboStep: p.comboStep,
      idleBob,
      flash: p.hitFlashTimer > 0,
    });
    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyState, t: number): void {
    ctx.save();
    ctx.translate(Math.round(e.x), Math.round(e.y));
    if (e.state === 'ko') {
      const alpha = Math.max(0, Math.min(1, e.koTimer / 0.36));
      ctx.globalAlpha = alpha;
      ctx.rotate(e.facing * (1 - alpha) * 1.4);
    }
    ctx.scale(e.facing * e.squashX, e.squashY);
    drawEnemySprite(ctx, e.kind, t, e.state, e.hitFlashTimer > 0);
    ctx.restore();

    // Compact world-space HP bar above damaged non-boss enemies
    if (e.kind !== 'boss' && e.state !== 'ko' && e.hp < e.maxHp) {
      const bw = e.kind === 'oni' ? 28 : 20;
      const bx = Math.round(e.x - bw * 0.5);
      const by = Math.round(e.y - e.h - 9);
      px(ctx, bx - 1, by - 1, bw + 2, 4, '#1b1426');
      px(ctx, bx, by, Math.round(bw * (e.hp / e.maxHp)), 2, '#e85662');
    }

    // Crisp anime telegraph "!" glint before attack
    if (e.state === 'telegraph') {
      const gx = Math.round(e.x);
      const gy = Math.round(e.y - e.h - 14);
      const pulse = Math.sin(t * 28) > 0;
      px(ctx, gx - 2, gy - 6, 4, 5, pulse ? '#fff5c2' : '#ff6e7a');
      px(ctx, gx - 1, gy, 2, 2, pulse ? '#fff5c2' : '#ff6e7a');
      // Four-point star sparkle
      px(ctx, gx - 5, gy - 4, 10, 1, '#ffe082');
      px(ctx, gx, gy - 9, 1, 10, '#ffe082');
    }
  }

  private drawTelegraphs(ctx: CanvasRenderingContext2D, state: SimState): void {
    for (const e of state.enemies) {
      if (e.state !== 'telegraph') continue;
      if (e.kind === 'tengu' || (e.kind === 'boss' && e.patternIndex === 0)) {
        // Dashed aim sight line
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 207, 112, 0.55)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y - 16);
        ctx.lineTo(e.targetX, e.targetY);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'oni') {
        // Ground charge lane highlight
        const laneX = e.facing === 1 ? e.x : e.x - 108;
        ctx.fillStyle = 'rgba(232, 86, 98, 0.25)';
        ctx.fillRect(Math.round(laneX), GROUND_Y - 3, 108, 4);
      } else if (e.kind === 'kitsune' || (e.kind === 'boss' && e.patternIndex === 1)) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 110, 122, 0.58)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y - 16);
        ctx.lineTo(e.targetX, e.targetY);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private drawSlashArcs(ctx: CanvasRenderingContext2D, state: SimState): void {
    for (const arc of state.slashArcs) {
      const ratio = arc.life / arc.maxLife;
      ctx.save();
      ctx.translate(Math.round(arc.x), Math.round(arc.y));
      ctx.scale(arc.facing, 1);

      const startA = arc.comboStep === 1 ? 0.9 : arc.comboStep === 2 ? -2.2 : -1.35;
      const endA = arc.comboStep === 1 ? -1.45 : arc.comboStep === 2 ? 1.85 : 1.05;
      const outerColor = arc.isTempest
        ? '#ff9bb4'
        : arc.comboStep === 2
          ? '#ff5f6d'
          : arc.comboStep === 1
            ? '#ffd177'
            : '#ffc2d1';

      ctx.globalAlpha = Math.min(1, ratio * 1.4);
      ctx.strokeStyle = outerColor;
      ctx.lineWidth = Math.max(2, (arc.isTempest ? 11 : arc.comboStep === 2 ? 10 : 7) * ratio);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-6, 0, arc.radius, startA, endA, arc.comboStep === 1);
      ctx.stroke();

      ctx.strokeStyle = '#fffaf0';
      ctx.lineWidth = Math.max(1, (arc.comboStep === 2 ? 5 : 3) * ratio);
      ctx.beginPath();
      ctx.arc(-4, 0, arc.radius - 1, startA + 0.1 * (arc.comboStep === 1 ? -1 : 1), endA, arc.comboStep === 1);
      ctx.stroke();

      ctx.restore();
    }
  }

  private drawTempestSpeedLines(ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 224, 232, 0.52)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2 + t * 5;
      const r0 = 36 + ((i * 19 + t * 200) % 28);
      const r1 = r0 + 58;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
      ctx.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, state: SimState): void {
    for (const proj of state.projectiles) {
      const x = Math.round(proj.x);
      const y = Math.round(proj.y);
      const r = proj.radius;
      if (proj.parried) {
        ctx.fillStyle = 'rgba(255, 224, 130, 0.35)';
        ctx.beginPath();
        ctx.arc(x, y, r + 5, 0, Math.PI * 2);
        ctx.fill();
        px(ctx, x - r, y - r, r * 2, r * 2, '#ffd177');
        px(ctx, x - r + 2, y - r + 2, r * 2 - 4, r * 2 - 4, '#fffaf0');
      } else if (proj.kind === 'wave') {
        px(ctx, x - r - 2, y - r, (r + 2) * 2, r * 2 + 2, '#c93b4b');
        px(ctx, x - r, y - r + 2, r * 2, r * 2 - 2, '#ffcf70');
      } else {
        ctx.fillStyle = 'rgba(255, 130, 90, 0.3)';
        ctx.beginPath();
        ctx.arc(x, y, r + 4, 0, Math.PI * 2);
        ctx.fill();
        px(ctx, x - r, y - r, r * 2, r * 2, '#d94854');
        px(ctx, x - r + 2, y - r + 2, r * 2 - 4, r * 2 - 4, '#ffe5a3');
      }
    }
  }

  private drawPickups(ctx: CanvasRenderingContext2D, state: SimState): void {
    for (const item of state.pickups) {
      const bob = Math.sin(state.time * 7 + item.id) * 1.5;
      const x = Math.round(item.x);
      const y = Math.round(item.y + bob);
      if (item.kind === 'spirit') {
        ctx.fillStyle = 'rgba(255, 180, 205, 0.3)';
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
        px(ctx, x - 3, y - 3, 6, 6, '#ff8fab');
        px(ctx, x - 1, y - 1, 2, 2, '#fff5f8');
      } else {
        // Healing sakura dango skewer
        px(ctx, x - 6, y - 1, 12, 2, '#8c6244');
        px(ctx, x - 5, y - 3, 4, 4, '#ffb3c6');
        px(ctx, x - 1, y - 3, 4, 4, '#fff8ee');
        px(ctx, x + 3, y - 3, 4, 4, '#7ec488');
      }
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      if (p.kind === 'ring') {
        const progress = 1 - p.life / p.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - progress);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, 3 * (1 - progress));
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4 + progress * p.size, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        if (p.kind !== 'petal') {
          ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        }
        px(ctx, p.x, p.y, p.size, p.kind === 'petal' ? Math.max(1, p.size - 1) : p.size, p.color);
        ctx.restore();
      }
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, state: SimState): void {
    ctx.save();
    ctx.textAlign = 'center';
    for (const ft of state.floatingTexts) {
      const alpha = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4));
      ctx.globalAlpha = alpha;
      const size = Math.round(9 * ft.scale);
      ctx.font = `bold ${size}px "Silkscreen", monospace`;
      ctx.fillStyle = '#1b1426';
      ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    }
    ctx.restore();
  }
}
