// Crisp hand-crafted pixel sprite renderer helpers for Sakura Blade.
// Uses integer pixel coordinates and rich twilight shrine palette with dark indigo outlines (#1b1426).

const OUTLINE = '#1b1426';

export function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function drawPlayerSprite(
  ctx: CanvasRenderingContext2D,
  opts: {
    pose: 'idle' | 'run' | 'jump' | 'fall' | 'dash' | 'attack' | 'hurt' | 'tempest';
    runFrame: number;
    comboStep: number;
    idleBob: number;
    flash: boolean;
    tint?: string;
    alpha?: number;
  }
): void {
  const { pose, runFrame, comboStep, idleBob, flash, tint, alpha = 1 } = opts;
  ctx.save();
  if (alpha < 1) ctx.globalAlpha = alpha;

  const c = (normal: string) => (tint ? tint : flash ? '#fff9ee' : normal);

  const bob = pose === 'idle' ? idleBob : pose === 'run' ? (runFrame % 2 === 0 ? 0 : -1) : 0;
  const lean = pose === 'dash' ? 3 : pose === 'run' ? 1 : pose === 'attack' ? (comboStep === 2 ? 3 : 2) : 0;
  const ox = -8 + lean;
  const oy = -28 + bob;

  // Boots / feet & navy hakama legs
  if (pose === 'run') {
    const stride = [
      { lx: 1, rx: 10, ly: 24, ry: 23 },
      { lx: 4, rx: 7, ly: 24, ry: 24 },
      { lx: 10, rx: 1, ly: 23, ry: 24 },
      { lx: 6, rx: 5, ly: 24, ry: 24 },
    ][runFrame % 4];
    px(ctx, ox + stride.lx - 1, oy + stride.ly - 4, 6, 7, c(OUTLINE));
    px(ctx, ox + stride.lx, oy + stride.ly - 3, 4, 5, c('#2c3054'));
    px(ctx, ox + stride.lx, oy + stride.ly + 2, 5, 2, c('#f5e9dc'));

    px(ctx, ox + stride.rx - 1, oy + stride.ry - 4, 6, 7, c(OUTLINE));
    px(ctx, ox + stride.rx, oy + stride.ry - 3, 4, 5, c('#212442'));
    px(ctx, ox + stride.rx, oy + stride.ry + 2, 5, 2, c('#d9cbb8'));
  } else if (pose === 'jump' || pose === 'fall') {
    // Tucked dynamic anime jump legs
    px(ctx, ox + 2, oy + 20, 6, 6, c(OUTLINE));
    px(ctx, ox + 3, oy + 20, 4, 4, c('#2c3054'));
    px(ctx, ox + 3, oy + 24, 4, 2, c('#f5e9dc'));

    px(ctx, ox + 8, oy + (pose === 'jump' ? 18 : 22), 6, 6, c(OUTLINE));
    px(ctx, ox + 9, oy + (pose === 'jump' ? 19 : 22), 4, 4, c('#212442'));
    px(ctx, ox + 9, oy + (pose === 'jump' ? 23 : 26), 4, 2, c('#d9cbb8'));
  } else {
    // Grounded samurai stance
    px(ctx, ox + 2, oy + 21, 5, 7, c(OUTLINE));
    px(ctx, ox + 3, oy + 21, 3, 5, c('#2c3054'));
    px(ctx, ox + 2, oy + 26, 4, 2, c('#f5e9dc'));

    px(ctx, ox + 9, oy + 21, 5, 7, c(OUTLINE));
    px(ctx, ox + 10, oy + 21, 3, 5, c('#212442'));
    px(ctx, ox + 10, oy + 26, 4, 2, c('#d9cbb8'));
  }

  // Flowing pleated hakama skirt
  px(ctx, ox + 2, oy + 16, 12, 7, c(OUTLINE));
  px(ctx, ox + 3, oy + 16, 10, 6, c('#292c4e'));
  px(ctx, ox + 5, oy + 17, 2, 5, c('#3d4370'));
  px(ctx, ox + 9, oy + 17, 2, 5, c('#1f223d'));

  // Obi sash (vermilion + gold clasp)
  px(ctx, ox + 3, oy + 15, 10, 3, c('#c93b4b'));
  px(ctx, ox + 7, oy + 15, 2, 2, c('#ffd177'));

  // Cream & vermilion haori torso
  px(ctx, ox + 2, oy + 9, 12, 7, c(OUTLINE));
  px(ctx, ox + 3, oy + 9, 10, 6, c('#f6ebe0'));
  px(ctx, ox + 3, oy + 10, 2, 5, c('#c93b4b'));
  px(ctx, ox + 11, oy + 10, 2, 5, c('#c93b4b'));
  // Inner collar V
  px(ctx, ox + 6, oy + 9, 4, 2, c('#25203b'));
  px(ctx, ox + 7, oy + 10, 2, 2, c('#e85662'));

  // Back katana scabbard
  px(ctx, ox - 2, oy + 14, 12, 3, c(OUTLINE));
  px(ctx, ox - 1, oy + 15, 10, 1, c('#47354b'));
  px(ctx, ox + 8, oy + 14, 2, 2, c('#ffd177'));

  // Head & expressive anime face
  px(ctx, ox + 3, oy + 1, 10, 9, c(OUTLINE));
  px(ctx, ox + 4, oy + 3, 8, 6, c('#fbdcc4')); // warm skin
  px(ctx, ox + 9, oy + 5, 2, 2, c('#1e162e')); // crisp anime eye
  px(ctx, ox + 9, oy + 5, 1, 1, c('#ff9bb4')); // eye gleam
  px(ctx, ox + 4, oy + 7, 2, 1, c('#f0b09e')); // subtle cheek warmth

  // Spiky dark indigo anime hair
  px(ctx, ox + 2, oy - 1, 12, 5, c(OUTLINE));
  px(ctx, ox + 3, oy, 10, 4, c('#292242'));
  px(ctx, ox + 4, oy + 1, 4, 1, c('#4c3d6e')); // hair highlight
  // Bangs & rear spikes
  px(ctx, ox + 1, oy + 2, 3, 5, c('#292242'));
  px(ctx, ox + 0, oy + 4, 2, 3, c('#1b1426'));
  px(ctx, ox + 11, oy + 2, 2, 3, c('#292242'));
  // Sakura ribbon hair tie
  px(ctx, ox + 2, oy + 2, 3, 2, c('#ff9bb4'));
  px(ctx, ox + 1, oy + 3, 1, 2, c('#e85662'));

  // Drawn Katana blade & arm pose
  if (pose === 'attack' || pose === 'tempest') {
    const bladeColor = comboStep === 2 ? '#ffe49e' : '#f4f8ff';
    const edgeColor = comboStep === 2 ? '#ff6e7a' : '#ffd177';
    if (comboStep === 0) {
      px(ctx, ox + 11, oy + 12, 17, 2, c(bladeColor));
      px(ctx, ox + 11, oy + 14, 14, 1, c(edgeColor));
      px(ctx, ox + 10, oy + 11, 2, 4, c('#ffd177'));
    } else if (comboStep === 1) {
      // Rising slash pose
      px(ctx, ox + 10, oy + 10, 4, 2, c('#ffd177'));
      px(ctx, ox + 13, oy + 6, 4, 2, c(bladeColor));
      px(ctx, ox + 16, oy + 2, 4, 2, c(bladeColor));
      px(ctx, ox + 19, oy - 2, 4, 3, c(edgeColor));
    } else {
      // Heavy crimson cleave
      px(ctx, ox + 10, oy + 12, 21, 3, c(bladeColor));
      px(ctx, ox + 10, oy + 15, 19, 1, c(edgeColor));
      px(ctx, ox + 9, oy + 10, 3, 6, c('#ffd177'));
    }
  } else if (pose === 'dash') {
    px(ctx, ox - 8, oy + 13, 18, 2, c('#f4f8ff'));
    px(ctx, ox + 9, oy + 12, 2, 4, c('#ffd177'));
  } else {
    // Ready sword held across hip
    px(ctx, ox + 10, oy + 12, 3, 2, c('#fbdcc4'));
    px(ctx, ox + 12, oy + 11, 9, 2, c('#dce7f5'));
    px(ctx, ox + 12, oy + 10, 2, 4, c('#ffd177'));
    px(ctx, ox + 19, oy + 10, 3, 1, c('#ffffff'));
  }

  ctx.restore();
}

export function drawEnemySprite(
  ctx: CanvasRenderingContext2D,
  kind: 'tanuki' | 'tengu' | 'oni' | 'kitsune' | 'boss',
  time: number,
  state: string,
  flash: boolean
): void {
  const c = (normal: string) => (flash ? '#fff9ee' : normal);
  const telegraph = state === 'telegraph';

  if (kind === 'tanuki') {
    // Ink Tanuki Wisp: bouncy round yokai with leaf hat and amber eyes
    const bob = Math.sin(time * 9) * 1;
    px(ctx, -10, -17 + bob, 20, 16, c(OUTLINE));
    px(ctx, -9, -16 + bob, 18, 14, c(telegraph ? '#7d2f45' : '#332b45'));
    px(ctx, -7, -14 + bob, 14, 10, c(telegraph ? '#a63e58' : '#4a3d61'));
    // Belly puff
    px(ctx, -5, -8 + bob, 10, 5, c('#dfd1be'));
    // Leaf crown
    px(ctx, -4, -20 + bob, 8, 4, c('#4f8a5b'));
    px(ctx, -2, -21 + bob, 4, 2, c('#7cb874'));
    // Eyes
    const eyeCol = telegraph ? '#ffe07d' : '#ffbf5e';
    px(ctx, -5, -12 + bob, 3, 3, c(eyeCol));
    px(ctx, 2, -12 + bob, 3, 3, c(eyeCol));
    px(ctx, -4, -11 + bob, 1, 2, c(OUTLINE));
    px(ctx, 3, -11 + bob, 1, 2, c(OUTLINE));
    // Ears
    px(ctx, -9, -19 + bob, 4, 4, c('#2b233b'));
    px(ctx, 5, -19 + bob, 4, 4, c('#2b233b'));
    return;
  }

  if (kind === 'tengu') {
    // Lantern Tengu: flapping dark wings, glowing amber lantern belly, crimson mask
    const flap = Math.sin(time * 13) > 0 ? -3 : 2;
    // Left & right wings
    px(ctx, -20, -24 + flap, 10, 6, c(OUTLINE));
    px(ctx, -19, -23 + flap, 8, 4, c('#382b47'));
    px(ctx, -17, -22 + flap, 5, 2, c('#6e4c6b'));

    px(ctx, 10, -24 + flap, 10, 6, c(OUTLINE));
    px(ctx, 11, -23 + flap, 8, 4, c('#382b47'));
    px(ctx, 12, -22 + flap, 5, 2, c('#6e4c6b'));

    // Lantern torso
    px(ctx, -9, -18, 18, 16, c(OUTLINE));
    px(ctx, -8, -17, 16, 14, c(telegraph ? '#ffdf8c' : '#e89d4c'));
    px(ctx, -6, -15, 12, 10, c(telegraph ? '#fff5d4' : '#ffcf70'));
    // Ribs
    px(ctx, -8, -12, 16, 1, c('#9e4e2a'));
    px(ctx, -8, -8, 16, 1, c('#9e4e2a'));

    // Tengu mask head
    px(ctx, -7, -27, 14, 11, c(OUTLINE));
    px(ctx, -6, -26, 12, 9, c('#c93b4b'));
    px(ctx, -4, -24, 3, 2, c('#ffe8a6'));
    px(ctx, 1, -24, 3, 2, c('#ffe8a6'));
    // Pointed tengu nose facing right
    px(ctx, 4, -21, 5, 2, c('#e85662'));
    // Hat
    px(ctx, -5, -30, 10, 3, c('#292238'));
    px(ctx, -3, -31, 6, 1, c('#ffd177'));
    return;
  }

  if (kind === 'oni') {
    // Oni Ronin: heavy horned samurai silhouette with iron pauldrons and kanabo club
    const stomp = Math.sin(time * 5) > 0 ? 0 : -1;
    // Legs
    px(ctx, -10, -10, 7, 10, c(OUTLINE));
    px(ctx, -9, -9, 5, 8, c('#2f2940'));
    px(ctx, 3, -10, 7, 10, c(OUTLINE));
    px(ctx, 4, -9, 5, 8, c('#231e30'));

    // Broad armored torso
    px(ctx, -13, -27 + stomp, 26, 19, c(OUTLINE));
    px(ctx, -12, -26 + stomp, 24, 17, c(telegraph ? '#8a2538' : '#3c2e4a'));
    px(ctx, -8, -24 + stomp, 16, 13, c('#593344'));
    // Gold armor sash
    px(ctx, -12, -13 + stomp, 24, 3, c('#c93b4b'));
    px(ctx, -4, -14 + stomp, 8, 4, c('#ffd177'));
    // Spiked shoulder armor
    px(ctx, -16, -27 + stomp, 6, 8, c('#2a2036'));
    px(ctx, 10, -27 + stomp, 6, 8, c('#2a2036'));
    px(ctx, -15, -26 + stomp, 4, 3, c('#d99b4c'));
    px(ctx, 11, -26 + stomp, 4, 3, c('#d99b4c'));

    // Horned Oni Mask head
    px(ctx, -9, -37 + stomp, 18, 12, c(OUTLINE));
    px(ctx, -8, -36 + stomp, 16, 10, c('#b83244'));
    px(ctx, -5, -32 + stomp, 3, 2, c('#ffe8a6'));
    px(ctx, 2, -32 + stomp, 3, 2, c('#ffe8a6'));
    // White fangs
    px(ctx, -5, -28 + stomp, 2, 2, c('#fff3e6'));
    px(ctx, 3, -28 + stomp, 2, 2, c('#fff3e6'));
    // Curved golden horns
    px(ctx, -10, -42 + stomp, 3, 6, c('#ffd177'));
    px(ctx, 7, -42 + stomp, 3, 6, c('#ffd177'));

    // Heavy iron kanabo blade held forward
    px(ctx, 10, -22 + stomp, 12, 5, c(OUTLINE));
    px(ctx, 11, -21 + stomp, 10, 3, c(telegraph ? '#ffd177' : '#7b748a'));
    px(ctx, 14, -22 + stomp, 2, 1, c('#f6ebe0'));
    px(ctx, 18, -22 + stomp, 2, 1, c('#f6ebe0'));
    return;
  }

  if (kind === 'kitsune') {
    // Twin-tailed golden fox spirit with vermilion shrine mask
    const sway = Math.sin(time * 8) * 2;
    // Two glowing tails
    px(ctx, -18, -16 + sway, 10, 6, c('#f5d5a4'));
    px(ctx, -20, -18 + sway, 5, 4, c('#c93b4b'));
    px(ctx, -16, -9 - sway, 9, 5, c('#f5d5a4'));
    px(ctx, -18, -8 - sway, 4, 3, c('#c93b4b'));

    // Flowing robe body
    px(ctx, -9, -18, 18, 16, c(OUTLINE));
    px(ctx, -8, -17, 16, 14, c(telegraph ? '#ffdfb8' : '#f2dfc8'));
    px(ctx, -6, -15, 12, 10, c('#c93b4b'));
    px(ctx, -3, -12, 6, 8, c('#fff2e0'));

    // Fox mask head
    px(ctx, -8, -27, 16, 11, c(OUTLINE));
    px(ctx, -7, -26, 14, 9, c('#fff5e8'));
    // Fox ears
    px(ctx, -8, -32, 4, 6, c('#fff5e8'));
    px(ctx, -7, -31, 2, 4, c('#c93b4b'));
    px(ctx, 4, -32, 4, 6, c('#fff5e8'));
    px(ctx, 5, -31, 2, 4, c('#c93b4b'));
    // Painted vermilion eyes
    px(ctx, -4, -22, 3, 2, c(telegraph ? '#ff5468' : '#c93b4b'));
    px(ctx, 2, -22, 3, 2, c(telegraph ? '#ff5468' : '#c93b4b'));
    px(ctx, -2, -19, 4, 1, c('#ffd177'));
    return;
  }

  // Boss: Crimson Tengu Lord (Karasu-Ten)
  const flap = Math.sin(time * 8.5) * 4;
  // Massive feathered wings
  px(ctx, -42, -46 + flap, 24, 14, c(OUTLINE));
  px(ctx, -40, -44 + flap, 20, 10, c('#2c1d36'));
  px(ctx, -36, -42 + flap, 14, 4, c('#8c293f'));
  px(ctx, -30, -36 + flap, 12, 6, c('#3d2948'));

  px(ctx, 18, -46 + flap, 24, 14, c(OUTLINE));
  px(ctx, 20, -44 + flap, 20, 10, c('#2c1d36'));
  px(ctx, 22, -42 + flap, 14, 4, c('#8c293f'));
  px(ctx, 18, -36 + flap, 12, 6, c('#3d2948'));

  // Flowing dark-crimson war mantle
  px(ctx, -20, -38, 40, 34, c(OUTLINE));
  px(ctx, -18, -36, 36, 30, c(telegraph ? '#781f36' : '#331d36'));
  px(ctx, -14, -34, 28, 24, c('#9e2b42'));
  px(ctx, -10, -32, 20, 20, c('#c93b4b'));
  // Gold breastplate & sacred rope
  px(ctx, -12, -26, 24, 5, c('#f2dfc8'));
  px(ctx, -5, -27, 10, 7, c('#ffd177'));
  px(ctx, -3, -25, 6, 3, c('#c93b4b'));

  // Towering gilded Tengu mask
  px(ctx, -14, -54, 28, 19, c(OUTLINE));
  px(ctx, -12, -52, 24, 15, c('#d4374a'));
  px(ctx, -9, -46, 6, 4, c(telegraph ? '#fff8d4' : '#ffd177'));
  px(ctx, 3, -46, 6, 4, c(telegraph ? '#fff8d4' : '#ffd177'));
  px(ctx, -7, -45, 2, 2, c(OUTLINE));
  px(ctx, 5, -45, 2, 2, c(OUTLINE));
  // Golden crown crest
  px(ctx, -14, -60, 28, 7, c('#ffd177'));
  px(ctx, -6, -66, 12, 6, c('#ffd177'));
  px(ctx, -2, -62, 4, 4, c('#fff5e0'));
  px(ctx, -10, -58, 20, 2, c('#c93b4b'));
  // Long beak/nose
  px(ctx, 10, -42, 8, 4, c('#f05d6e'));
  // Glowing greatsword blade
  px(ctx, 16, -30, 22, 4, c(telegraph ? '#ffe599' : '#f2dfc8'));
  px(ctx, 16, -26, 20, 2, c('#ff6e7a'));
}
