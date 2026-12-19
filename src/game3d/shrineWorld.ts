import * as THREE from 'three';
import { ARENA_RADIUS } from './types3d';

function createStoneTextures(maxAniso: number) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  // Deep twilight slate mortar for crisp tile contrast
  cctx.fillStyle = '#1b1426';
  cctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#2d2d2d';
  bctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const tileSize = size / tiles;
  const stonePalette = ['#393048', '#423752', '#342b42', '#473c57', '#3d334c'];
  for (let row = 0; row < tiles; row++) {
    const offset = row % 2 === 0 ? 0 : tileSize * 0.5;
    for (let col = -1; col <= tiles; col++) {
      const tx = col * tileSize + offset;
      const ty = row * tileSize;
      const pad = 3;
      const colHex = stonePalette[(row * 5 + col * 3 + 10) % stonePalette.length];
      cctx.fillStyle = colHex;
      cctx.fillRect(tx + pad, ty + pad, tileSize - pad * 2, tileSize - pad * 2);

      // Pixel bevel top highlight + bottom shade
      cctx.fillStyle = '#5c4e70';
      cctx.fillRect(tx + pad, ty + pad, tileSize - pad * 2, 4);
      cctx.fillStyle = '#282135';
      cctx.fillRect(tx + pad, ty + tileSize - pad - 4, tileSize - pad * 2, 4);

      // Speckled stone grain (pixel-crisp 4x4 flecks)
      for (let g = 0; g < 14; g++) {
        const gx = tx + pad + 4 + ((g * 17 + row * 11) % (tileSize - pad * 2 - 8));
        const gy = ty + pad + 4 + ((g * 23 + col * 7) % (tileSize - pad * 2 - 8));
        cctx.fillStyle = g % 3 === 0 ? '#514466' : '#2f273d';
        cctx.fillRect(gx, gy, 4, 4);
      }

      // Subtle moss tucked near corners
      if ((row + col) % 3 === 0) {
        cctx.fillStyle = '#335c46';
        cctx.fillRect(tx + pad, ty + pad, 10, 6);
        cctx.fillStyle = '#4e8560';
        cctx.fillRect(tx + pad + 2, ty + pad, 6, 3);
      }

      // Bump map tile
      bctx.fillStyle = '#c8c8c8';
      bctx.fillRect(tx + pad, ty + pad, tileSize - pad * 2, tileSize - pad * 2);
      bctx.fillStyle = '#ececec';
      bctx.fillRect(tx + pad, ty + pad, tileSize - pad * 2, 3);
    }
  }

  const albedo = new THREE.CanvasTexture(colorCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(8, 8);
  albedo.magFilter = THREE.NearestFilter;
  albedo.minFilter = THREE.LinearMipmapLinearFilter;
  albedo.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(8, 8);
  bump.anisotropy = maxAniso;

  return { albedo, bump };
}

function createWoodTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4a1d24';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? '#61252d' : '#532027';
    ctx.fillRect(0, y + 1, 128, 14);
    ctx.fillStyle = '#753139';
    ctx.fillRect(0, y + 1, 128, 2);
    ctx.fillStyle = '#240c12';
    ctx.fillRect(0, y, 128, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.magFilter = THREE.NearestFilter;
  tex.anisotropy = maxAniso;
  return tex;
}

function createShojiTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Warm backlit shrine interior glow
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#ffd485');
  grad.addColorStop(0.55, '#ffba66');
  grad.addColorStop(1, '#d97a48');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Dark wooden lattice grid (classic kumiko shoji doors)
  ctx.fillStyle = '#2d151d';
  for (let x = 0; x <= 128; x += 24) {
    ctx.fillRect(x - 2, 0, 4, 128);
  }
  for (let y = 0; y <= 128; y += 26) {
    ctx.fillRect(0, y - 2, 128, 4);
  }
  // Thick center split + lower kick panel
  ctx.fillRect(60, 0, 8, 128);
  ctx.fillRect(0, 96, 128, 32);
  ctx.fillStyle = '#47222b';
  ctx.fillRect(6, 102, 50, 20);
  ctx.fillRect(72, 102, 50, 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.anisotropy = maxAniso;
  return tex;
}

function createRoofTileTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1b1629';
  ctx.fillRect(0, 0, 128, 128);

  for (let row = 0; row < 8; row++) {
    const y = row * 16;
    ctx.fillStyle = '#2b243e';
    ctx.fillRect(0, y + 2, 128, 12);
    ctx.fillStyle = '#3c3354';
    ctx.fillRect(0, y + 2, 128, 3);
    for (let col = 0; col < 8; col++) {
      const x = col * 16 + (row % 2 === 0 ? 0 : 8);
      ctx.fillStyle = '#141020';
      ctx.fillRect(x, y, 2, 16);
      ctx.fillStyle = '#473c63';
      ctx.fillRect(x + 4, y + 3, 6, 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.magFilter = THREE.NearestFilter;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBlossomTexture(baseHex: string, midHex: string, hiHex: string, shadeHex: string): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Crisp pixel-art flower cluster dither pattern
  for (let i = 0; i < 64; i++) {
    const x = (i * 23 + (i % 7) * 11) % (size - 6);
    const y = (i * 19 + (i % 5) * 13) % (size - 6);
    if (i % 4 === 0) {
      ctx.fillStyle = shadeHex;
      ctx.fillRect(x, y, 6, 6);
    } else if (i % 3 === 0) {
      ctx.fillStyle = hiHex;
      ctx.fillRect(x, y, 4, 4);
      ctx.fillRect(x + 2, y - 2, 2, 2);
    } else {
      ctx.fillStyle = midHex;
      ctx.fillRect(x, y, 5, 5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  return tex;
}

function createFloorMedallionTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const c = size * 0.5;
  // Soft inlaid dark stone recess ring
  ctx.strokeStyle = 'rgba(24, 16, 36, 0.55)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(c, c, 108, 0, Math.PI * 2);
  ctx.stroke();

  // Delicate muted bronze/gold hairline outer & inner rings
  ctx.strokeStyle = 'rgba(222, 184, 128, 0.42)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(c, c, 114, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c, c, 100, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle carved 8-point shrine compass ticks around outer rim
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 86, c + Math.sin(a) * 86);
    ctx.lineTo(c + Math.cos(a) * 100, c + Math.sin(a) * 100);
    ctx.stroke();
  }

  // Faint inlaid 5-petal sakura crest right at arena center
  ctx.save();
  ctx.translate(c, c);
  ctx.fillStyle = 'rgba(235, 162, 184, 0.14)';
  ctx.strokeStyle = 'rgba(228, 192, 148, 0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i / 5) * Math.PI * 2 - Math.PI * 0.5);
    ctx.beginPath();
    ctx.ellipse(0, -34, 14, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function createSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(95, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color('#130d26') },
      midColor: { value: new THREE.Color('#472852') },
      horizonColor: { value: new THREE.Color('#e08158') },
      bottomColor: { value: new THREE.Color('#1c142e') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = horizonColor;
        if (h > 0.0) {
          float t1 = smoothstep(0.0, 0.24, h);
          float t2 = smoothstep(0.20, 0.65, h);
          col = mix(horizonColor, midColor, t1);
          col = mix(col, topColor, t2);
          col = floor(col * 20.0 + 0.5) / 20.0;
        } else {
          col = mix(horizonColor, bottomColor, smoothstep(0.0, -0.35, h));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

function buildToriiGate(
  vermilionMat: THREE.Material,
  darkCapMat: THREE.Material,
  goldMat: THREE.Material,
  stoneMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const span = 5.6;
  const h = 7.4;

  for (const side of [-1, 1]) {
    const px = side * (span * 0.5);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.72, 0.95, 8), stoneMat);
    base.position.set(px, 0.475, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.35, 10), darkCapMat);
    collar.position.set(px, 1.0, 0);
    g.add(collar);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, h, 10), vermilionMat);
    pillar.position.set(px, h * 0.5 + 0.35, 0);
    pillar.rotation.z = side * 0.03;
    pillar.castShadow = true;
    g.add(pillar);
  }

  // Lower crossbeam (nuki) with dark end wedges
  const nuki = new THREE.Mesh(new THREE.BoxGeometry(span + 2.6, 0.46, 0.34), vermilionMat);
  nuki.position.set(0, 5.85, 0);
  nuki.castShadow = true;
  g.add(nuki);

  for (const side of [-1, 1]) {
    const wedge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.62, 0.38), darkCapMat);
    wedge.position.set(side * (span * 0.5 + 0.4), 5.85, 0);
    g.add(wedge);
  }

  // Upper lintel (kasagi) + curved dark roof cap
  const shimaki = new THREE.Mesh(new THREE.BoxGeometry(span + 3.6, 0.48, 0.62), vermilionMat);
  shimaki.position.set(0, 7.38, 0);
  shimaki.castShadow = true;
  g.add(shimaki);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(span + 4.3, 0.38, 0.94), darkCapMat);
  cap.position.set(0, 7.75, 0);
  cap.castShadow = true;
  g.add(cap);

  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.38, 0.98), darkCapMat);
    tip.position.set(side * (span * 0.5 + 2.25), 7.96, 0);
    tip.rotation.z = side * 0.32;
    g.add(tip);
  }

  // Sacred central plaque
  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.4, 0.24), goldMat);
  plaqueFrame.position.set(0, 6.62, 0.14);
  g.add(plaqueFrame);
  const plaqueInner = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.12, 0.28), darkCapMat);
  plaqueInner.position.set(0, 6.62, 0.16);
  g.add(plaqueInner);
  const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 0.3), goldMat);
  emblem.position.set(0, 6.62, 0.18);
  g.add(emblem);

  return g;
}

function buildShrineHall(
  vermilionMat: THREE.Material,
  roofMat: THREE.Material,
  darkCapMat: THREE.Material,
  goldMat: THREE.Material,
  shojiMat: THREE.Material,
  lanternGlowMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();

  // Main sanctuary chamber
  const body = new THREE.Mesh(new THREE.BoxGeometry(8.6, 4.2, 4.6), vermilionMat);
  body.position.set(0, 2.7, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Dark corner timber columns & top eave beam
  for (const sx of [-4.2, -1.7, 1.7, 4.2]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.4, 0.32), darkCapMat);
    col.position.set(sx, 2.75, 2.32);
    g.add(col);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.35, 0.5), darkCapMat);
  beam.position.set(0, 4.7, 2.32);
  g.add(beam);

  // Backlit wooden shoji lattice doorway
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(3.3, 3.1, 0.24), darkCapMat);
  doorFrame.position.set(0, 2.15, 2.28);
  g.add(doorFrame);
  const shoji = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.75), shojiMat);
  shoji.position.set(0, 2.15, 2.42);
  g.add(shoji);

  // Flanking small glowing shoji side windows
  for (const side of [-1, 1]) {
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.5, 0.2), darkCapMat);
    winFrame.position.set(side * 2.95, 2.7, 2.28);
    g.add(winFrame);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.24), shojiMat);
    win.position.set(side * 2.95, 2.7, 2.4);
    g.add(win);
  }

  // Hanging red paper chochin lanterns flanking the doorway
  for (const side of [-1, 1]) {
    const lx = side * 1.9;
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 6), darkCapMat);
    cord.position.set(lx, 4.35, 2.65);
    g.add(cord);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.52, 8), lanternGlowMat);
    bulb.position.set(lx, 3.85, 2.65);
    g.add(bulb);
    const capT = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.1, 8), darkCapMat);
    capT.position.set(lx, 4.12, 2.65);
    g.add(capT);
    const capB = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.1, 8), darkCapMat);
    capB.position.set(lx, 3.58, 2.65);
    g.add(capB);
  }

  // Symmetrical gabled Shinto tiled roof (NO skewed non-uniform scale after rotation!)
  const slopeGeo = new THREE.BoxGeometry(11.4, 0.34, 4.5);
  const frontSlope = new THREE.Mesh(slopeGeo, roofMat);
  frontSlope.position.set(0, 5.85, 1.85);
  frontSlope.rotation.x = 0.52;
  frontSlope.castShadow = true;
  g.add(frontSlope);

  const backSlope = new THREE.Mesh(slopeGeo, roofMat);
  backSlope.position.set(0, 5.85, -1.85);
  backSlope.rotation.x = -0.52;
  backSlope.castShadow = true;
  g.add(backSlope);

  // Subtle dark gable fill wall inside roof peak
  const gableFill = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.9, 4.1), darkCapMat);
  gableFill.position.set(0, 5.55, 0);
  g.add(gableFill);

  // Main ridge beam + gold ridge end caps
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.52, 0.62), darkCapMat);
  ridge.position.set(0, 6.95, 0);
  g.add(ridge);

  for (const side of [-1, 1]) {
    const endCap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.72, 0.8), goldMat);
    endCap.position.set(side * 5.85, 7.05, 0);
    g.add(endCap);
  }

  // Traditional decorative gold katsuogi billets along roof ridge
  for (let i = -2; i <= 2; i++) {
    const billet = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.15, 8), goldMat);
    billet.rotation.x = Math.PI * 0.5;
    billet.position.set(i * 1.8, 7.28, 0);
    g.add(billet);
  }

  // Crossed gold chigi finials on both gables
  for (const side of [-1, 1]) {
    for (const tilt of [-0.48, 0.48]) {
      const chigi = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.85, 0.24), goldMat);
      chigi.position.set(side * 4.4, 7.35, 0);
      chigi.rotation.x = tilt;
      g.add(chigi);
    }
  }

  // Veranda wooden railings flanking steps
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.18), vermilionMat);
    rail.position.set(side * 4.1, 1.28, 4.1);
    g.add(rail);
    for (const rx of [2.95, 5.2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.82, 0.22), vermilionMat);
      post.position.set(side * rx, 0.95, 4.1);
      g.add(post);
      const knob = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.26), goldMat);
      knob.position.set(side * rx, 1.4, 4.1);
      g.add(knob);
    }
  }

  return g;
}

function buildStoneLantern(
  stoneMat: THREE.Material,
  darkStoneMat: THREE.Material,
  glowMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.72, 0.36, 6), darkStoneMat);
  foot.position.y = 0.18;
  foot.receiveShadow = true;
  g.add(foot);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1.25, 6), stoneMat);
  post.position.y = 0.96;
  post.castShadow = true;
  g.add(post);

  const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.18, 0.96), darkStoneMat);
  ledge.position.y = 1.62;
  g.add(ledge);

  const core = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.54), glowMat);
  core.position.y = 2.02;
  g.add(core);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.66, 0.12), darkStoneMat);
      mullion.position.set(sx * 0.28, 2.02, sz * 0.28);
      g.add(mullion);
    }
  }

  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.02, 0.7, 4), darkStoneMat);
  roof.position.y = 2.68;
  roof.rotation.y = Math.PI * 0.25;
  roof.castShadow = true;
  g.add(roof);

  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), stoneMat);
  finial.position.y = 3.12;
  g.add(finial);

  return g;
}

function buildSakuraTree(
  trunkMat: THREE.Material,
  petalMats: THREE.Material[],
  scale = 1
): THREE.Group {
  const g = new THREE.Group();

  // Grounded flared root mound so tree never looks floating
  const rootBase = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.92, 0.65, 7), trunkMat);
  rootBase.position.y = 0.25;
  rootBase.receiveShadow = true;
  g.add(rootBase);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.56, 3.8, 7), trunkMat);
  trunk.position.y = 2.0;
  trunk.castShadow = true;
  g.add(trunk);

  // Angled gnarled boughs extending directly inside canopy clusters
  const bough1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 2.5, 6), trunkMat);
  bough1.position.set(-0.95, 3.45, 0.25);
  bough1.rotation.z = 0.74;
  bough1.rotation.y = 0.25;
  g.add(bough1);

  const bough2 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.24, 2.4, 6), trunkMat);
  bough2.position.set(1.0, 3.6, -0.2);
  bough2.rotation.z = -0.68;
  bough2.rotation.y = -0.2;
  g.add(bough2);

  // Crisp pixel-textured multi-tiered blossom canopy puffs
  const puffs = [
    { x: 0, y: 4.65, z: 0, r: 1.85, m: 0 },
    { x: -1.7, y: 4.0, z: 0.5, r: 1.48, m: 1 },
    { x: 1.7, y: 4.2, z: -0.35, r: 1.56, m: 2 },
    { x: -0.65, y: 5.2, z: -0.85, r: 1.38, m: 2 },
    { x: 0.9, y: 5.05, z: 0.85, r: 1.28, m: 1 },
    { x: 0.15, y: 5.75, z: 0.08, r: 1.18, m: 2 },
    { x: -1.1, y: 4.7, z: 1.05, r: 1.05, m: 2 },
  ];
  for (const pf of puffs) {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(pf.r, 1), petalMats[pf.m]);
    mesh.position.set(pf.x, pf.y, pf.z);
    mesh.scale.set(1.18, 0.76, 1.06);
    mesh.castShadow = true;
    g.add(mesh);
  }

  g.scale.setScalar(scale);
  return g;
}

export interface ShrineWorldHandle {
  group: THREE.Group;
  lanternLights: THREE.PointLight[];
  petalsMesh: THREE.InstancedMesh;
  updatePetals: (dt: number, time: number) => void;
  dispose: () => void;
}

export function buildShrineWorld(
  scene: THREE.Scene,
  maxAniso: number,
  isSoftwareGl: boolean
): ShrineWorldHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // Rich twilight sky dome + deeper, clearer horizon-matched FogExp2
  const sky = createSkyDome();
  group.add(sky);
  disposables.push(sky.geometry, sky.material as THREE.Material);
  scene.fog = new THREE.FogExp2(0x2a1d3d, 0.0115);
  scene.background = new THREE.Color(0x1b122b);

  // Glowing twilight moon framed cleanly in upper-right sky
  const moonGroup = new THREE.Group();
  const moonGeo = new THREE.SphereGeometry(3.4, 18, 14);
  const moonMat = new THREE.MeshBasicMaterial({ color: 0xfff2cf, fog: false });
  moonGroup.add(new THREE.Mesh(moonGeo, moonMat));
  const moonGlowGeo = new THREE.SphereGeometry(5.6, 16, 12);
  const moonGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffd79e,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    fog: false,
  });
  moonGroup.add(new THREE.Mesh(moonGlowGeo, moonGlowMat));
  moonGroup.position.set(14.5, 16.5, -45);
  group.add(moonGroup);
  disposables.push(moonGeo, moonMat, moonGlowGeo, moonGlowMat);

  // Procedural pixel-3D textures
  const { albedo: stoneMap, bump: stoneBump } = createStoneTextures(maxAniso);
  const woodMap = createWoodTexture(maxAniso);
  const shojiMap = createShojiTexture(maxAniso);
  const roofMap = createRoofTileTexture(maxAniso);
  const medallionMap = createFloorMedallionTexture();
  const blossomTex0 = createBlossomTexture('#a8426b', '#c95c88', '#ea92b4', '#752949');
  const blossomTex1 = createBlossomTexture('#cf6992', '#e88cae', '#ffbfd4', '#a1436a');
  const blossomTex2 = createBlossomTexture('#e899b4', '#f7b9ce', '#ffe4ee', '#bf6a89');
  disposables.push(
    stoneMap,
    stoneBump,
    woodMap,
    shojiMap,
    roofMap,
    medallionMap,
    blossomTex0,
    blossomTex1,
    blossomTex2
  );

  // Materials
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: stoneMap,
    bumpMap: stoneBump,
    bumpScale: 0.09,
    roughness: 0.85,
    metalness: 0.06,
  });
  const terraceRimMat = new THREE.MeshStandardMaterial({
    color: 0x332942,
    roughness: 0.88,
    metalness: 0.08,
  });
  const woodDeckMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: woodMap,
    roughness: 0.62,
    metalness: 0.05,
  });
  const vermilionMat = new THREE.MeshStandardMaterial({
    color: 0xb82433,
    roughness: 0.34,
    metalness: 0.12,
  });
  const darkCapMat = new THREE.MeshStandardMaterial({
    color: 0x20172d,
    roughness: 0.56,
    metalness: 0.18,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: roofMap,
    roughness: 0.58,
    metalness: 0.22,
  });
  const shojiMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: shojiMap,
    emissive: 0xffa64a,
    emissiveMap: shojiMap,
    emissiveIntensity: 0.85,
    roughness: 0.4,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffcf6a,
    roughness: 0.22,
    metalness: 0.86,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x5c516b,
    roughness: 0.88,
    metalness: 0.04,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xffaa40,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x291722,
    roughness: 0.94,
    metalness: 0.02,
  });
  const petalMats = [
    new THREE.MeshStandardMaterial({ map: blossomTex0, roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ map: blossomTex1, roughness: 0.72 }),
    new THREE.MeshStandardMaterial({ map: blossomTex2, roughness: 0.66 }),
  ];
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x211733, roughness: 0.95 });
  const mountainMat = new THREE.MeshStandardMaterial({ color: 0x35254d, roughness: 0.95 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4dfd0, roughness: 0.8 });
  disposables.push(
    floorMat,
    terraceRimMat,
    woodDeckMat,
    vermilionMat,
    darkCapMat,
    roofMat,
    shojiMat,
    goldMat,
    stoneMat,
    lanternGlowMat,
    trunkMat,
    ...petalMats,
    hillMat,
    mountainMat,
    snowMat
  );

  // Extended outdoor ground terrain below the raised shrine courtyard
  const outerGround = new THREE.Mesh(new THREE.CylinderGeometry(74, 78, 4, 24), hillMat);
  outerGround.position.y = -2.85;
  group.add(outerGround);

  // Main raised Shrine Courtyard
  const arenaFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(ARENA_RADIUS + 0.6, ARENA_RADIUS + 1.4, 1.4, 24),
    floorMat
  );
  arenaFloor.position.y = -0.7;
  arenaFloor.receiveShadow = true;
  group.add(arenaFloor);

  // Crisp stone border rim marking combat boundary
  const borderRing = new THREE.Mesh(
    new THREE.TorusGeometry(ARENA_RADIUS - 0.1, 0.15, 8, 48),
    terraceRimMat
  );
  borderRing.rotation.x = Math.PI * 0.5;
  borderRing.position.y = 0.05;
  group.add(borderRing);

  // Subtle inlaid carved compass & sakura emblem flush on courtyard stone
  const medallionGeo = new THREE.PlaneGeometry(11.2, 11.2);
  const medallionMat = new THREE.MeshBasicMaterial({
    map: medallionMap,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const medallion = new THREE.Mesh(medallionGeo, medallionMat);
  medallion.rotation.x = -Math.PI * 0.5;
  medallion.position.y = 0.015;
  group.add(medallion);
  disposables.push(medallionGeo, medallionMat);

  // North sanctuary veranda steps
  const deck = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.6, 5.4), woodDeckMat);
  deck.position.set(0, 0.3, -13.6);
  deck.receiveShadow = true;
  group.add(deck);

  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.18, 0.62), stoneMat);
    step.position.set(0, 0.09 + s * 0.18, -10.8 - s * 0.56);
    step.receiveShadow = true;
    group.add(step);
  }

  // Grand Vermilion Torii Gate framing the north sanctuary vista
  const torii = buildToriiGate(vermilionMat, darkCapMat, goldMat, stoneMat);
  torii.position.set(0, 0, -9.8);
  group.add(torii);

  // Symmetrical Shinto Sanctuary Hall with tiled gable roof & glowing shoji doors
  const shrineHall = buildShrineHall(
    vermilionMat,
    roofMat,
    darkCapMat,
    goldMat,
    shojiMat,
    lanternGlowMat
  );
  shrineHall.position.set(0, 0, -15.4);
  group.add(shrineHall);

  // Four Stone Lanterns around the courtyard with warm PointLights (capped at 4)
  const lanternCoords = [
    { x: -6.2, z: -7.2 },
    { x: 6.2, z: -7.2 },
    { x: -8.8, z: 4.4 },
    { x: 8.8, z: 4.4 },
  ];
  const lanternLights: THREE.PointLight[] = [];
  for (const pos of lanternCoords) {
    const l = buildStoneLantern(stoneMat, darkCapMat, lanternGlowMat);
    l.position.set(pos.x, 0, pos.z);
    group.add(l);

    if (!isSoftwareGl || lanternLights.length < 4) {
      const pl = new THREE.PointLight(0xffb34e, 11.5, 16, 1.7);
      pl.position.set(pos.x, 2.25, pos.z);
      group.add(pl);
      lanternLights.push(pl);
    }
  }

  // Six Lush Pixel-3D Sakura Blossom Trees framing the outdoor perimeter
  const treeCoords = [
    { x: -11.6, z: -6.8, s: 1.12 },
    { x: 11.6, z: -6.4, s: 1.15 },
    { x: -13.2, z: 2.0, s: 1.05 },
    { x: 13.0, z: 2.4, s: 1.06 },
    { x: -9.8, z: -12.8, s: 1.24 },
    { x: 9.8, z: -12.8, s: 1.24 },
  ];
  for (const tc of treeCoords) {
    const tree = buildSakuraTree(trunkMat, petalMats, tc.s);
    tree.position.set(tc.x, 0, tc.z);
    tree.rotation.y = tc.x * 0.4;
    group.add(tree);
  }

  // Perimeter carved wooden posts & gold caps
  const postGeo = new THREE.BoxGeometry(0.32, 1.12, 0.32);
  const postCount = 16;
  const posts = new THREE.InstancedMesh(postGeo, darkCapMat, postCount);
  const dummy = new THREE.Object3D();
  let placed = 0;
  for (let i = 0; i < postCount; i++) {
    const ang = (i / postCount) * Math.PI * 2;
    const pz = Math.sin(ang) * (ARENA_RADIUS + 0.15);
    const px = Math.cos(ang) * (ARENA_RADIUS + 0.15);
    if (pz < -9.2 && Math.abs(px) < 3.8) continue;
    dummy.position.set(px, 0.56, pz);
    dummy.rotation.set(0, -ang, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    posts.setMatrixAt(placed++, dummy.matrix);
  }
  posts.count = placed;
  posts.instanceMatrix.needsUpdate = true;
  posts.computeBoundingSphere();
  group.add(posts);
  disposables.push(postGeo);

  // Distant Mt. Fuji landmark with snow cap — cleanly centered & framed
  const fujiGroup = new THREE.Group();
  const fujiBody = new THREE.Mesh(new THREE.ConeGeometry(28, 20, 16), mountainMat);
  fujiBody.position.y = 8.2;
  fujiGroup.add(fujiBody);
  const fujiCap = new THREE.Mesh(new THREE.ConeGeometry(8.6, 6.2, 16), snowMat);
  fujiCap.position.y = 15.2;
  fujiGroup.add(fujiCap);
  fujiGroup.position.set(-7.5, -2.5, -48);
  group.add(fujiGroup);

  // Distant misty Pagoda silhouette on east ridge
  const pag = new THREE.Group();
  for (let t = 0; t < 4; t++) {
    const rw = 4.6 - t * 0.72;
    const bw = 2.8 - t * 0.42;
    const body = new THREE.Mesh(new THREE.BoxGeometry(bw, 1.9, bw), darkCapMat);
    body.position.y = t * 2.5 + 1.0;
    pag.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(rw, 1.15, 4), vermilionMat);
    roof.position.y = t * 2.5 + 2.2;
    roof.rotation.y = Math.PI * 0.25;
    pag.add(roof);
  }
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 3.2, 6), goldMat);
  spire.position.y = 11.4;
  pag.add(spire);
  pag.position.set(22, -0.8, -28);
  group.add(pag);

  // Distant twilight Pine / Cedar silhouettes flanking east & west (leaving center Mt. Fuji vista clear!)
  const cedarTrunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 6.5, 6);
  const cedarLeafGeo = new THREE.ConeGeometry(2.6, 6.8, 7);
  const cedarMat = new THREE.MeshStandardMaterial({ color: 0x1b2434, roughness: 0.94 });
  const cedarCount = 18;
  const cedarTrunks = new THREE.InstancedMesh(cedarTrunkGeo, trunkMat, cedarCount);
  const cedarLeaves = new THREE.InstancedMesh(cedarLeafGeo, cedarMat, cedarCount);
  let cPlaced = 0;
  for (let i = 0; i < 28 && cPlaced < cedarCount; i++) {
    const ang = (i / 28) * Math.PI * 2;
    const dist = 20.5 + (i % 3) * 4.2;
    const cx = Math.cos(ang) * dist;
    const cz = Math.sin(ang) * dist;
    // Keep center north vista to Mt. Fuji & Torii unobstructed
    if (cz < -8 && Math.abs(cx) < 16) continue;
    const sc = 0.85 + (i % 4) * 0.22;
    dummy.position.set(cx, 2.2 * sc, cz);
    dummy.rotation.set(0, ang, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    cedarTrunks.setMatrixAt(cPlaced, dummy.matrix);
    dummy.position.set(cx, 6.2 * sc, cz);
    dummy.updateMatrix();
    cedarLeaves.setMatrixAt(cPlaced, dummy.matrix);
    cPlaced++;
  }
  cedarTrunks.count = cPlaced;
  cedarLeaves.count = cPlaced;
  cedarTrunks.instanceMatrix.needsUpdate = true;
  cedarLeaves.instanceMatrix.needsUpdate = true;
  cedarTrunks.computeBoundingSphere();
  cedarLeaves.computeBoundingSphere();
  group.add(cedarTrunks);
  group.add(cedarLeaves);
  disposables.push(cedarTrunkGeo, cedarLeafGeo, cedarMat);

  // Subtle floating distant shrine sky-lanterns for JRPG twilight depth
  const skyLanternGeo = new THREE.BoxGeometry(0.42, 0.56, 0.42);
  const skyLanternMat = new THREE.MeshBasicMaterial({ color: 0xffc873, fog: false });
  const skyLanternCount = 12;
  const skyLanterns = new THREE.InstancedMesh(skyLanternGeo, skyLanternMat, skyLanternCount);
  const skyLanternCoords = [
    [-16, 9, -24],
    [-12, 12, -32],
    [10, 11, -26],
    [17, 8, -22],
    [-20, 7, -16],
    [19, 12, -30],
    [-8, 13, -36],
    [6, 10, -34],
    [-14, 6, -12],
    [14, 6.5, -12],
    [-4, 14, -40],
    [11, 14, -38],
  ];
  skyLanterns.frustumCulled = false;
  group.add(skyLanterns);
  disposables.push(skyLanternGeo, skyLanternMat);

  // Floating 3D Sakura Petals InstancedMesh (140 drifting petals!)
  const petalCount = 140;
  const petalGeo = new THREE.PlaneGeometry(0.24, 0.14);
  const petalInstMat = new THREE.MeshBasicMaterial({
    color: 0xffc6d6,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });
  const petalsMesh = new THREE.InstancedMesh(petalGeo, petalInstMat, petalCount);
  petalsMesh.frustumCulled = false;

  const petalData = Array.from({ length: petalCount }, (_, i) => ({
    x: ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 28,
    y: Math.abs((Math.sin(i * 78.233) * 43758.5453) % 1) * 11 + 0.5,
    z: ((Math.sin(i * 45.164) * 43758.5453) % 1) * 26 - 2,
    speedY: 0.65 + (i % 5) * 0.14,
    phase: i * 0.7,
  }));

  const updatePetals = (dt: number, time: number) => {
    for (let i = 0; i < petalCount; i++) {
      const pd = petalData[i];
      pd.y -= pd.speedY * dt;
      pd.x -= 0.7 * dt;
      if (pd.y < 0.15) {
        pd.y = 10.5;
        pd.x = ((i * 7.3 + time) % 28) - 14;
        pd.z = ((i * 5.1 + time * 0.7) % 24) - 12;
      }
      if (pd.x < -16) pd.x = 16;
      dummy.position.set(pd.x + Math.sin(time * 1.6 + pd.phase) * 0.35, pd.y, pd.z);
      dummy.rotation.set(time * 1.8 + pd.phase, time * 1.2 + pd.phase, time * 2.1);
      dummy.scale.setScalar(0.85 + (i % 3) * 0.18);
      dummy.updateMatrix();
      petalsMesh.setMatrixAt(i, dummy.matrix);
    }
    petalsMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < skyLanternCount; i++) {
      const [bx, by, bz] = skyLanternCoords[i];
      dummy.position.set(bx + Math.sin(time * 0.5 + i) * 0.35, by + Math.sin(time * 0.9 + i * 1.3) * 0.4, bz);
      dummy.rotation.set(0, time * 0.25 + i, 0);
      dummy.scale.setScalar(0.85 + (i % 3) * 0.18);
      dummy.updateMatrix();
      skyLanterns.setMatrixAt(i, dummy.matrix);
    }
    skyLanterns.instanceMatrix.needsUpdate = true;
  };
  updatePetals(0, 0);
  group.add(petalsMesh);
  disposables.push(petalGeo, petalInstMat);

  scene.add(group);

  return {
    group,
    lanternLights,
    petalsMesh,
    updatePetals,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
