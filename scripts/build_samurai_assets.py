#!/usr/bin/env python3
"""
Builds clean, transparent, pivot-normalized sprite assets and atlases
for the Sakura Blade samurai character from the attached reference sheet:
  public/assets/aistudio/Samurai_Sakura_Sprite_Atlas_4b598432.png

Outputs:
  public/assets/samurai/portraits/{hero_full.png, hero_portrait.png, expr_*.png}
  public/assets/samurai/ui/{heart.png, sakura_icon.png, shuriken_icon.png, alert.png, speech.png}
  public/assets/samurai/weapons/{katana.png, scabbard.png, shuriken.png, shuriken_spin.png, kunai.png, fan.png}
  public/assets/samurai/vfx/{slash_arc.png, slash_heavy.png, sakura_swirl.png, sakura_petals.png, sakura_bloom.png}
  public/assets/samurai/frames/<anim>/frame_XX.png
  public/assets/samurai/atlases/samurai_atlas.png
  public/assets/samurai/atlases/samurai_atlas.json
  .playwright-cli/samurai_atlas_preview.png
"""
import json
import math
import os
import struct
import subprocess
import zlib
from collections import deque

SRC_PNG = "public/assets/aistudio/Samurai_Sakura_Sprite_Atlas_4b598432.png"
OUT_ROOT = "public/assets/samurai"
CELL_W = 144
CELL_H = 144
FOOT_Y = 132  # Consistent bottom-center boot baseline inside each 144x144 cell
CENTER_X = 72
ATLAS_COLS = 16


# --- Minimal lossless RGBA PNG I/O (zero external Python deps) ---
def read_png_rgba(path):
    cmd = ["convert", path, "-depth", "8", "rgba:-"]
    raw = subprocess.check_output(cmd)
    dims = subprocess.check_output(["identify", "-format", "%w %h", path]).decode().strip().split()
    w, h = int(dims[0]), int(dims[1])
    assert len(raw) == w * h * 4, f"Expected {w*h*4}, got {len(raw)}"
    return w, h, bytearray(raw)


def write_png_rgba(path, w, h, buf):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    raw = bytearray()
    stride = w * 4
    for y in range(h):
        raw.append(0)  # filter byte None
        raw.extend(buf[y * stride : (y + 1) * stride])

    def chunk(ctype, data):
        c = ctype + data
        return struct.pack(">I", len(data)) + c + struct.pack(">I", zlib.crc32(c) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 6)) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


class Img:
    def __init__(self, w, h, buf=None):
        self.w = w
        self.h = h
        self.buf = buf if buf is not None else bytearray(w * h * 4)

    def copy(self):
        return Img(self.w, self.h, bytearray(self.buf))

    def get(self, x, y):
        i = (y * self.w + x) * 4
        return self.buf[i], self.buf[i + 1], self.buf[i + 2], self.buf[i + 3]

    def set(self, x, y, r, g, b, a):
        if 0 <= x < self.w and 0 <= y < self.h:
            i = (y * self.w + x) * 4
            self.buf[i] = r
            self.buf[i + 1] = g
            self.buf[i + 2] = b
            self.buf[i + 3] = a

    def blend_px(self, x, y, r, g, b, a):
        if not (0 <= x < self.w and 0 <= y < self.h) or a <= 0:
            return
        i = (y * self.w + x) * 4
        sa = a / 255.0
        da = self.buf[i + 3] / 255.0
        oa = sa + da * (1.0 - sa)
        if oa <= 0.0:
            return
        self.buf[i] = int((r * sa + self.buf[i] * da * (1.0 - sa)) / oa)
        self.buf[i + 1] = int((g * sa + self.buf[i + 1] * da * (1.0 - sa)) / oa)
        self.buf[i + 2] = int((b * sa + self.buf[i + 2] * da * (1.0 - sa)) / oa)
        self.buf[i + 3] = int(min(255, oa * 255.0))

    def blit(self, src, dx, dy, flip_x=False, opacity=1.0):
        for sy in range(src.h):
            ty = dy + sy
            if ty < 0 or ty >= self.h:
                continue
            for sx in range(src.w):
                tx = dx + (src.w - 1 - sx if flip_x else sx)
                if tx < 0 or tx >= self.w:
                    continue
                r, g, b, a = src.get(sx, sy)
                if a > 0:
                    self.blend_px(tx, ty, r, g, b, int(a * opacity))


def crop(src, x0, y0, x1, y1):
    x0, y0 = max(0, x0), max(0, y0)
    x1, y1 = min(src.w, x1), min(src.h, y1)
    out = Img(max(1, x1 - x0), max(1, y1 - y0))
    for y in range(out.h):
        si = ((y0 + y) * src.w + x0) * 4
        di = y * out.w * 4
        out.buf[di : di + out.w * 4] = src.buf[si : si + out.w * 4]
    return out


def clean_alpha(img, hard_floor=48, keep_soft=False, min_comp=14):
    """Remove faint background haze halos and tiny stray specks."""
    out = img.copy()
    w, h = out.w, out.h
    for i in range(0, len(out.buf), 4):
        a = out.buf[i + 3]
        if a < hard_floor:
            out.buf[i + 3] = 0
        elif not keep_soft and a >= 185:
            out.buf[i + 3] = 255
        elif not keep_soft:
            # Sharpen edge slightly for crisp pixel-art outline
            out.buf[i + 3] = int(min(255, (a - hard_floor) * 255 / max(1, 185 - hard_floor)))

    if min_comp > 0:
        visited = bytearray(w * h)
        for y in range(h):
            for x in range(w):
                idx = y * w + x
                if visited[idx] or out.buf[idx * 4 + 3] == 0:
                    continue
                q = deque([(x, y)])
                visited[idx] = 1
                comp = [(x, y)]
                while q:
                    cx, cy = q.popleft()
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < w and 0 <= ny < h:
                            nidx = ny * w + nx
                            if not visited[nidx] and out.buf[nidx * 4 + 3] > 0:
                                visited[nidx] = 1
                                q.append((nx, ny))
                                comp.append((nx, ny))
                if len(comp) < min_comp:
                    for cx, cy in comp:
                        out.buf[(cy * w + cx) * 4 + 3] = 0
    return out


def trim_alpha(img, thr=40, pad=1):
    w, h = img.w, img.h
    x0, y0, x1, y1 = w, h, -1, -1
    for y in range(h):
        b = y * w * 4
        for x in range(w):
            if img.buf[b + x * 4 + 3] > thr:
                if x < x0: x0 = x
                if x > x1: x1 = x
                if y < y0: y0 = y
                if y > y1: y1 = y
    if x1 < 0:
        return Img(1, 1)
    return crop(img, x0 - pad, y0 - pad, x1 + 1 + pad, y1 + 1 + pad)


def scale_nearest(img, target_w, target_h):
    out = Img(max(1, target_w), max(1, target_h))
    for y in range(out.h):
        sy = min(img.h - 1, int(y * img.h / out.h))
        for x in range(out.w):
            sx = min(img.w - 1, int(x * img.w / out.w))
            si = (sy * img.w + sx) * 4
            di = (y * out.w + x) * 4
            out.buf[di : di + 4] = img.buf[si : si + 4]
    return out


def scale_by_factor(img, factor):
    return scale_nearest(img, max(1, int(round(img.w * factor))), max(1, int(round(img.h * factor))))


def body_centroid_x(img, thr=120):
    """Find character horizontal center biased toward opaque dark/hair/outfit body mass
    (ignoring wide bright translucent slash trails so the character never jitters)."""
    sum_x = 0.0
    sum_w = 0.0
    for y in range(img.h):
        for x in range(img.w):
            r, g, b, a = img.get(x, y)
            if a < thr:
                continue
            lum = r * 0.3 + g * 0.59 + b * 0.11
            # Strong weight for dark hair/kimono outline; light weight for pale magenta slash FX
            weight = 2.6 if lum < 95 else (1.2 if a > 220 else 0.15)
            sum_x += x * weight
            sum_w += weight
    if sum_w <= 0:
        return img.w * 0.5
    return sum_x / sum_w


def foot_baseline_y(img, thr=140):
    """Find bottom-most solid pixel belonging to the boots/feet."""
    for y in range(img.h - 1, -1, -1):
        solid = 0
        for x in range(img.w):
            r, g, b, a = img.get(x, y)
            if a > thr and (r + g + b) < 420:
                solid += 1
        if solid >= 4:
            return y
    return img.h - 1


def place_in_cell(img, target_scale=1.0, offset_x=0, offset_y=0, anchor_mode="foot", squash_x=1.0, squash_y=1.0):
    """Place cleaned sprite cleanly into CELL_W x CELL_H centered on pivot."""
    sw = max(1, int(round(img.w * target_scale * squash_x)))
    sh = max(1, int(round(img.h * target_scale * squash_y)))
    scaled = scale_nearest(img, sw, sh)
    cell = Img(CELL_W, CELL_H)
    if anchor_mode == "center":
        dx = CENTER_X - scaled.w // 2 + offset_x
        dy = CELL_H // 2 - scaled.h // 2 + offset_y
    else:
        cx = int(round(body_centroid_x(scaled)))
        fy = foot_baseline_y(scaled)
        dx = CENTER_X - cx + offset_x
        dy = FOOT_Y - fy + offset_y
    cell.blit(scaled, dx, dy)
    return cell


def split_row_valleys(src, x0, x1, y0, y1, n, thr=105, keep_soft=False, min_comp=14):
    cols = []
    for x in range(x0, x1):
        s = 0
        for y in range(y0, y1):
            if src.buf[(y * src.w + x) * 4 + 3] > thr:
                s += 1
        cols.append(s)
    lx = next((i for i, c in enumerate(cols) if c >= 3), 0)
    rx = len(cols) - 1 - next((i for i, c in enumerate(reversed(cols)) if c >= 3), 0)
    step = (rx - lx) / n
    cuts = [x0 + lx]
    for k in range(1, n):
        est = lx + int(round(k * step))
        w0 = max(lx + 1, est - int(step * 0.25))
        w1 = min(rx - 1, est + int(step * 0.25))
        best = min(range(w0, w1 + 1), key=lambda i: cols[i])
        cuts.append(x0 + best)
    cuts.append(x0 + rx + 1)

    frames = []
    for i in range(n):
        c = crop(src, cuts[i], y0, cuts[i + 1], y1)
        c = clean_alpha(c, hard_floor=44 if keep_soft else 58, keep_soft=keep_soft, min_comp=min_comp)
        c = trim_alpha(c, thr=36 if keep_soft else 50, pad=1)
        frames.append(c)
    return frames


def tint_img(img, tr, tg, tb, strength=0.45):
    out = img.copy()
    for i in range(0, len(out.buf), 4):
        if out.buf[i + 3] > 0:
            out.buf[i] = int(out.buf[i] * (1 - strength) + tr * strength)
            out.buf[i + 1] = int(out.buf[i + 1] * (1 - strength) + tg * strength)
            out.buf[i + 2] = int(out.buf[i + 2] * (1 - strength) + tb * strength)
    return out


def add_sakura_petals_overlay(cell, seed, count=4, radius=38):
    out = cell.copy()
    colors = [(255, 194, 219), (255, 140, 184), (255, 232, 242), (218, 132, 235)]
    for i in range(count):
        a = seed * 1.9 + i * (2 * math.pi / max(1, count))
        r = radius * (0.62 + ((i * 37 + seed * 13) % 10) * 0.05)
        px = int(CENTER_X + math.cos(a) * r)
        py = int(CELL_H * 0.56 + math.sin(a) * r * 0.68)
        cr, cg, cb = colors[(i + seed) % len(colors)]
        # Crisp 4x3 pixel sakura petal
        for dy in range(-1, 2):
            for dx in range(-2, 3):
                if abs(dx) + abs(dy) <= 2:
                    out.blend_px(px + dx, py + dy, cr, cg, cb, 230)
    return out


def add_glint_star(cell, gx, gy, size=6, color=(255, 245, 200)):
    out = cell.copy()
    r, g, b = color
    for d in range(-size, size + 1):
        a = max(0, int(255 * (1 - abs(d) / (size + 1))))
        out.blend_px(gx + d, gy, r, g, b, a)
        out.blend_px(gx, gy + d, r, g, b, a)
    for d in range(-size // 2, size // 2 + 1):
        a = max(0, int(210 * (1 - abs(d) / (size // 2 + 1))))
        out.blend_px(gx + d, gy + d, 255, 184, 224, a)
        out.blend_px(gx + d, gy - d, 255, 184, 224, a)
    out.blend_px(gx, gy, 255, 255, 255, 255)
    return out


def add_motion_streak(cell, color=(212, 130, 238), rows=6, length=28):
    out = cell.copy()
    r, g, b = color
    for k in range(rows):
        y = 48 + k * 12
        lx = 10 + (k * 7) % 14
        cur_len = length + (k % 3) * 10
        for x in range(cur_len):
            a = int(175 * (x / cur_len))
            out.blend_px(lx + x, y, r, g, b, a)
            out.blend_px(lx + x, y + 1, 255, 228, 246, a // 2)
    return out


def add_eye_blink(cell):
    """Subtle anime blink line over chibi eyes (located around upper center)."""
    out = cell.copy()
    # Find bright/rose eye pixels in the face band y=38..62, x=56..92
    for y in range(44, 62):
        for x in range(58, 92):
            r, g, b, a = out.get(x, y)
            if a > 200 and r > 140 and g < 110 and b > 70 and b < 165:
                # Replace iris pixel with soft blush skin tone
                out.set(x, y, 245, 212, 206, 255)
    return out


def add_katana_draw_blade(cell, progress):
    """Draw a sleek purple-tinted sakura katana sliding from scabbard (0=sheathed, 1=drawn)."""
    out = cell.copy()
    # Scabbard / grip pivot at waist left-right
    base_x, base_y = 66, 94
    ang = -0.35 - progress * 0.72  # sweeps upward-right as drawn
    length = int(10 + progress * 38)
    for t in range(length):
        bx = int(base_x + math.cos(ang) * t)
        by = int(base_y + math.sin(ang) * t)
        out.blend_px(bx, by, 255, 240, 252, 255)
        out.blend_px(bx, by + 1, 186, 108, 204, 245)
        out.blend_px(bx - 1, by + 1, 36, 22, 46, 220)
    # Gold tsuba guard
    tx = int(base_x + math.cos(ang) * 4)
    ty = int(base_y + math.sin(ang) * 4)
    for dy in (-2, -1, 0, 1, 2):
        out.blend_px(tx + dy, ty, 248, 206, 114, 255)
    return out


def add_sakura_aura(cell, intensity=0.45, phase=0):
    out = cell.copy()
    cx, cy = CENTER_X, 78
    for y in range(20, 134):
        for x in range(18, 126):
            dx = (x - cx) / 48.0
            dy = (y - cy) / 52.0
            dist = math.sqrt(dx * dx + dy * dy)
            if 0.62 < dist < 1.04:
                ang = math.atan2(dy, dx) + phase * 1.4
                wave = 0.5 + 0.5 * math.sin(ang * 3.0)
                if wave > 0.6:
                    a = int(intensity * 150 * (1 - abs(dist - 0.84) / 0.22) * wave)
                    if out.buf[(y * out.w + x) * 4 + 3] < 40:
                        out.blend_px(x, y, 244, 152, 212, a)
    return out


def make_square_transparent(img, size=128, pad=4):
    trimmed = trim_alpha(img, thr=48, pad=1)
    max_d = max(trimmed.w, trimmed.h)
    sc = (size - pad * 2) / max(1, max_d)
    nw = max(1, int(round(trimmed.w * sc)))
    nh = max(1, int(round(trimmed.h * sc)))
    scaled = scale_nearest(trimmed, nw, nh)
    out = Img(size, size)
    out.blit(scaled, (size - nw) // 2, (size - nh) // 2)
    return out


def main():
    print("Loading reference sheet...")
    w, h, raw = read_png_rgba(SRC_PNG)
    sheet = Img(w, h, raw)

    # --- 1. PORTRAITS & EXPRESSIONS ---
    print("Extracting portraits & expressions...")
    hero_full = clean_alpha(trim_alpha(crop(sheet, 10, 14, 255, 326), thr=50, pad=2), hard_floor=48, min_comp=12)
    write_png_rgba(f"{OUT_ROOT}/portraits/hero_full.png", hero_full.w, hero_full.h, hero_full.buf)

    # High-res framed square portrait (clean crop inside frame border, zero corner specks)
    port_raw = crop(sheet, 18, 676, 184, 834)
    port_clean = scale_nearest(port_raw, 128, 128)
    write_png_rgba(f"{OUT_ROOT}/portraits/hero_portrait.png", 128, 128, port_clean.buf)

    # 10 expression icons (5x2 grid at x=198..520, y=668..845)
    expr_top = split_row_valleys(sheet, 198, 520, 668, 756, 5, thr=90, min_comp=10)
    expr_bot = split_row_valleys(sheet, 198, 520, 756, 845, 5, thr=90, min_comp=10)
    for i, ef in enumerate(expr_top + expr_bot):
        sq = make_square_transparent(ef, 64, 2)
        write_png_rgba(f"{OUT_ROOT}/portraits/expr_{i}.png", sq.w, sq.h, sq.buf)

    # --- 2. UI ICONS ---
    print("Extracting UI icons...")
    ui_heart = make_square_transparent(clean_alpha(crop(sheet, 830, 780, 882, 835), 60), 48, 3)
    ui_sakura = make_square_transparent(clean_alpha(crop(sheet, 880, 780, 932, 835), 60), 48, 3)
    ui_shuriken_icon = make_square_transparent(clean_alpha(crop(sheet, 934, 782, 988, 832), 65, min_comp=20), 48, 3)
    ui_alert = make_square_transparent(clean_alpha(crop(sheet, 558, 755, 608, 838), 60), 48, 3)
    ui_speech = make_square_transparent(clean_alpha(crop(sheet, 668, 755, 738, 818), 60), 48, 3)
    write_png_rgba(f"{OUT_ROOT}/ui/heart.png", ui_heart.w, ui_heart.h, ui_heart.buf)
    write_png_rgba(f"{OUT_ROOT}/ui/sakura_icon.png", ui_sakura.w, ui_sakura.h, ui_sakura.buf)
    write_png_rgba(f"{OUT_ROOT}/ui/shuriken_icon.png", ui_shuriken_icon.w, ui_shuriken_icon.h, ui_shuriken_icon.buf)
    write_png_rgba(f"{OUT_ROOT}/ui/alert.png", ui_alert.w, ui_alert.h, ui_alert.buf)
    write_png_rgba(f"{OUT_ROOT}/ui/speech.png", ui_speech.w, ui_speech.h, ui_speech.buf)

    # --- 3. WEAPONS & PROJECTILES ---
    print("Extracting weapons & projectiles...")
    # Clean standalone 4-point dark sakura shuriken from weapons row (zero stray trail)
    shuriken_proj = make_square_transparent(clean_alpha(crop(sheet, 1022, 772, 1084, 836), 65, min_comp=24), 64, 5)
    shuriken_spin = make_square_transparent(clean_alpha(crop(sheet, 984, 522, 1054, 588), 55, keep_soft=True, min_comp=28), 64, 4)
    kunai_proj = make_square_transparent(clean_alpha(crop(sheet, 1438, 528, 1516, 610), 55, keep_soft=True, min_comp=8), 64, 4)
    kunai_single = make_square_transparent(clean_alpha(crop(sheet, 1440, 526, 1516, 566), 55, min_comp=8), 64, 4)
    katana_blade = make_square_transparent(clean_alpha(crop(sheet, 1014, 672, 1308, 720), 60, min_comp=12), 128, 4)
    scabbard = make_square_transparent(clean_alpha(crop(sheet, 1014, 712, 1288, 756), 60, min_comp=12), 128, 4)
    fan = make_square_transparent(clean_alpha(crop(sheet, 1272, 724, 1392, 796), 60, min_comp=12), 96, 4)
    for fname, im in [
        ("shuriken.png", shuriken_proj),
        ("shuriken_spin.png", shuriken_spin),
        ("kunai.png", kunai_single),
        ("kunai_pair.png", kunai_proj),
        ("katana.png", katana_blade),
        ("scabbard.png", scabbard),
        ("fan.png", fan),
    ]:
        write_png_rgba(f"{OUT_ROOT}/weapons/{fname}", im.w, im.h, im.buf)

    # --- 4. VFX ELEMENTS ---
    print("Extracting VFX sprites...")
    vfx_defs = [
        ("slash_heavy.png", 10, 875, 290, 1008),
        ("slash_claws.png", 295, 878, 412, 1008),
        ("sakura_petals.png", 412, 878, 562, 1008),
        ("slash_arc.png", 560, 878, 660, 1008),
        ("sakura_crest.png", 662, 878, 825, 1008),
        ("sakura_swirl.png", 828, 876, 962, 1008),
        ("sakura_wave.png", 1072, 885, 1244, 1008),
        ("sakura_bloom.png", 1320, 872, 1520, 1012),
    ]
    for fname, x0, y0, x1, y1 in vfx_defs:
        im = make_square_transparent(clean_alpha(crop(sheet, x0, y0, x1, y1), 40, keep_soft=True, min_comp=10), 128, 4)
        write_png_rgba(f"{OUT_ROOT}/vfx/{fname}", im.w, im.h, im.buf)

    # --- 5. EXTRACT & NORMALIZE CHARACTER SPRITES ---
    print("Extracting character frames...")
    raw_idle = split_row_valleys(sheet, 264, 693, 36, 152, 6, thr=105)
    avg_idle_h = sum(f.h for f in raw_idle) / len(raw_idle)
    SCALE = 96.0 / max(1.0, avg_idle_h)
    print(f"  Base idle avg h={avg_idle_h:.1f}px -> uniform SCALE={SCALE:.3f}")

    raw_walk = split_row_valleys(sheet, 694, 1116, 36, 152, 6, thr=105)
    raw_run = split_row_valleys(sheet, 1122, 1520, 38, 152, 5, thr=105)
    raw_jump = split_row_valleys(sheet, 265, 620, 192, 306, 4, thr=105)
    raw_fall_land = split_row_valleys(sheet, 628, 960, 198, 316, 5, thr=105)
    raw_hurt = split_row_valleys(sheet, 1118, 1316, 198, 316, 3, thr=105)
    raw_defeat = split_row_valleys(sheet, 1324, 1524, 198, 316, 2, thr=105)

    # Attacks & skills keep soft glowing aura edges; y1=616 excludes the PORTRAIT & EXPRESSIONS text bar!
    raw_light = split_row_valleys(sheet, 12, 716, 362, 468, 7, thr=95, keep_soft=True, min_comp=12)
    raw_heavy = split_row_valleys(sheet, 730, 1090, 355, 470, 3, thr=90, keep_soft=True, min_comp=12)
    raw_dash = split_row_valleys(sheet, 1094, 1532, 355, 470, 3, thr=90, keep_soft=True, min_comp=12)
    raw_sakura = split_row_valleys(sheet, 10, 748, 505, 616, 4, thr=88, keep_soft=True, min_comp=16)
    raw_shuriken = split_row_valleys(sheet, 768, 916, 514, 618, 1, thr=90, keep_soft=True, min_comp=10)
    raw_kunai = split_row_valleys(sheet, 1152, 1435, 510, 618, 3, thr=90, keep_soft=True, min_comp=10)

    def c(img, ox=0, oy=0, sx=1.0, sy=1.0, sc=1.0):
        return place_in_cell(img, target_scale=SCALE * sc, offset_x=ox, offset_y=oy, squash_x=sx, squash_y=sy)

    # --- 6. RECONSTRUCT COMPLETE, SMOOTH, EXACT-COUNT ANIMATIONS ---
    print("Reconstructing full animation sets with exact frame counts...")

    # Idle (8 frames): breathing bob + blinking + subtle hair/sakura drift
    idle_frames = [
        c(raw_idle[0], oy=0, sx=1.00, sy=1.00),
        c(raw_idle[1], oy=-1, sx=0.99, sy=1.01),
        c(raw_idle[2], oy=-1, sx=0.98, sy=1.02),
        add_eye_blink(c(raw_idle[3], oy=0, sx=1.00, sy=1.00)),
        c(raw_idle[3], oy=1, sx=1.01, sy=0.99),
        c(raw_idle[4], oy=0, sx=1.00, sy=1.00),
        add_sakura_petals_overlay(c(raw_idle[5], oy=-1, sx=0.99, sy=1.01), seed=2, count=2, radius=32),
        c(raw_idle[0], oy=1, sx=1.01, sy=0.99),
    ]

    # Walk (8 frames): 6 authentic + 2 mid-stride interpolated bob frames
    walk_frames = [
        c(raw_walk[0], oy=0),
        c(raw_walk[1], oy=-2),
        c(raw_walk[2], oy=0),
        c(raw_walk[2], oy=1, sx=1.02, sy=0.98),
        c(raw_walk[3], oy=0),
        c(raw_walk[4], oy=-2),
        c(raw_walk[5], oy=0),
        c(raw_walk[5], oy=1, sx=1.02, sy=0.98),
    ]

    # Run (8 frames): dynamic forward-lean sprint with crisp bounce & hair trail
    run_frames = [
        c(raw_run[0], ox=2, oy=-1, sx=1.03, sy=0.98),
        c(raw_run[1], ox=3, oy=-4, sx=1.01, sy=1.02),
        c(raw_run[2], ox=2, oy=0, sx=1.04, sy=0.97),
        c(raw_run[2], ox=3, oy=-2, sx=1.02, sy=1.00),
        c(raw_run[3], ox=2, oy=-1, sx=1.03, sy=0.98),
        c(raw_run[4], ox=3, oy=-4, sx=1.01, sy=1.02),
        add_motion_streak(c(raw_run[4], ox=3, oy=-1, sx=1.04, sy=0.97), rows=3, length=18),
        c(raw_run[0], ox=1, oy=0, sx=1.02, sy=0.99),
    ]

    # Jump (6 frames): anticipation crouch -> launch stretch -> rising -> apex hold
    jump_frames = [
        c(raw_fall_land[3], oy=2, sx=1.10, sy=0.90),  # anticipation crouch
        c(raw_jump[0], oy=-2, sx=0.92, sy=1.08),      # launch stretch
        c(raw_jump[1], oy=-5, sx=0.95, sy=1.05),      # lift
        c(raw_jump[2], oy=-7, sx=0.98, sy=1.02),      # mid-ascent hair billowing
        c(raw_jump[3], oy=-8, sx=1.00, sy=1.00),      # peak rise
        c(raw_jump[3], oy=-6, sx=1.02, sy=0.98),      # apex float
    ]

    # Fall (4 frames): descending hair lift & trailing skirt
    fall_frames = [
        c(raw_fall_land[0], oy=-5, sx=0.97, sy=1.03),
        c(raw_fall_land[1], oy=-3, sx=0.96, sy=1.04),
        c(raw_fall_land[0], oy=-1, sx=0.95, sy=1.05),
        c(raw_fall_land[2], oy=0, sx=0.98, sy=1.02),
    ]

    # Landing (4 frames): impact squash -> knee dip -> sleeve settle -> upright recovery
    land_frames = [
        c(raw_fall_land[3], oy=3, sx=1.14, sy=0.86),
        c(raw_fall_land[3], oy=2, sx=1.08, sy=0.92),
        c(raw_fall_land[4], oy=1, sx=1.03, sy=0.97),
        c(raw_idle[0], oy=0, sx=1.00, sy=1.00),
    ]

    # Katana Draw (4 frames): hand reaches -> blade slides out -> glint -> combat ready
    draw_frames = [
        c(raw_idle[0], oy=2, sx=1.04, sy=0.96),
        add_katana_draw_blade(c(raw_idle[2], ox=1, oy=1, sx=1.02, sy=0.98), 0.35),
        add_glint_star(add_katana_draw_blade(c(raw_light[0], ox=2, oy=0), 0.8), 88, 72, size=6),
        c(raw_light[0], ox=2, oy=0),
    ]

    # Katana Sheathe (4 frames): flourish -> slide in -> gold click glint -> relaxed idle
    sheathe_frames = [
        c(raw_light[0], ox=1, oy=0),
        add_katana_draw_blade(c(raw_idle[4], oy=1), 0.45),
        add_glint_star(c(raw_idle[2], oy=2, sx=1.02, sy=0.98), 64, 92, size=7),
        c(raw_idle[0], oy=0),
    ]

    # Light Attack Combo (12 frames: 3 stages x 4 frames each)
    light_combo_frames = [
        # Stage 1: Quick horizontal slash
        c(raw_light[0], ox=-2, oy=1, sx=1.04, sy=0.96),
        c(raw_light[1], ox=2, oy=0, sx=1.06, sy=0.95),
        add_glint_star(c(raw_light[2], ox=5, oy=-1, sx=1.08, sy=0.96), 102, 74, size=6, color=(255, 224, 245)),
        c(raw_light[2], ox=3, oy=0),
        # Stage 2: Rising diagonal sakura cut
        c(raw_light[3], ox=-1, oy=0, sx=1.03, sy=0.98),
        c(raw_light[4], ox=4, oy=-2, sx=1.06, sy=0.96),
        add_sakura_petals_overlay(c(raw_light[4], ox=6, oy=-2), seed=4, count=3, radius=36),
        c(raw_light[5], ox=3, oy=-1),
        # Stage 3: Twin-cross leaping finisher
        c(raw_light[5], ox=0, oy=-2, sx=0.98, sy=1.04),
        tint_img(c(raw_light[6], ox=5, oy=-2, sx=1.08, sy=0.96, sc=1.04), 255, 200, 232, 0.25),
        add_sakura_petals_overlay(c(raw_light[6], ox=6, oy=-1, sc=1.04), seed=7, count=5, radius=42),
        c(raw_light[6], ox=2, oy=1, sx=1.04, sy=0.96),
    ]

    # Heavy Attack (8 frames): anticipation coil -> sakura charge -> cleave -> follow-through -> recovery
    heavy_frames = [
        c(raw_light[3], ox=-5, oy=2, sx=1.08, sy=0.92),
        add_sakura_aura(c(raw_heavy[0], ox=-4, oy=1, sx=1.06, sy=0.94), intensity=0.55, phase=0.2),
        add_glint_star(add_sakura_aura(c(raw_heavy[0], ox=-2, oy=0), intensity=0.7, phase=0.8), 86, 68, size=8),
        c(raw_heavy[1], ox=4, oy=-1, sc=1.05),
        tint_img(c(raw_heavy[1], ox=6, oy=-2, sc=1.06), 255, 214, 240, 0.26),
        add_sakura_petals_overlay(c(raw_heavy[2], ox=6, oy=0, sc=1.04), seed=9, count=5, radius=44),
        c(raw_heavy[2], ox=3, oy=1, sx=1.03, sy=0.98),
        c(raw_light[6], ox=1, oy=1, sx=1.02, sy=0.98),
    ]

    # Dash Slash (8 frames): low coil -> iaijutsu burst -> blinding streak -> passing cut -> settle
    dash_slash_frames = [
        c(raw_run[0], ox=-4, oy=3, sx=1.12, sy=0.88),
        add_motion_streak(c(raw_dash[0], ox=-2, oy=2, sx=1.14, sy=0.90), rows=4, length=24),
        add_motion_streak(c(raw_dash[1], ox=3, oy=0, sx=1.10, sy=0.94, sc=1.04), rows=6, length=34),
        tint_img(c(raw_dash[1], ox=6, oy=0, sc=1.06), 240, 190, 255, 0.28),
        c(raw_dash[2], ox=7, oy=-1, sc=1.06),
        add_sakura_petals_overlay(c(raw_dash[2], ox=5, oy=0, sc=1.04), seed=11, count=4, radius=42),
        c(raw_dash[2], ox=2, oy=2, sx=1.05, sy=0.95),
        c(raw_idle[0], ox=0, oy=1, sx=1.02, sy=0.98),
    ]

    # Sakura Special Skill (12 frames): leap -> swirl bloom -> double wave -> flourish
    sakura_special_frames = [
        add_sakura_aura(c(raw_sakura[0], ox=-2, oy=2, sx=1.06, sy=0.94), intensity=0.5, phase=0.0),
        add_sakura_petals_overlay(c(raw_sakura[0], ox=0, oy=0), seed=1, count=5, radius=40),
        add_sakura_aura(c(raw_sakura[1], ox=1, oy=-2, sc=1.02), intensity=0.75, phase=0.6),
        c(raw_sakura[1], ox=2, oy=-4, sc=1.04),
        add_sakura_petals_overlay(c(raw_sakura[2], ox=2, oy=-4, sc=1.08), seed=3, count=7, radius=48),
        tint_img(c(raw_sakura[2], ox=3, oy=-3, sc=1.10), 255, 200, 236, 0.28),
        add_sakura_petals_overlay(c(raw_sakura[2], ox=4, oy=-2, sc=1.08), seed=6, count=8, radius=52),
        c(raw_sakura[3], ox=4, oy=-2, sc=1.08),
        tint_img(add_sakura_petals_overlay(c(raw_sakura[3], ox=5, oy=-1, sc=1.08), seed=8, count=6, radius=48), 255, 224, 244, 0.22),
        c(raw_sakura[3], ox=2, oy=0, sc=1.04),
        add_sakura_petals_overlay(c(raw_light[5], ox=1, oy=1), seed=10, count=4, radius=38),
        c(raw_idle[2], ox=0, oy=0),
    ]

    # Shuriken Throw (6 frames)
    shuriken_frames = [
        c(raw_light[0], ox=-2, oy=1, sx=1.04, sy=0.96),
        c(raw_shuriken[0], ox=-1, oy=0, sc=1.03),
        add_glint_star(c(raw_shuriken[0], ox=3, oy=0, sc=1.04), 104, 72, size=6, color=(220, 165, 255)),
        add_motion_streak(c(raw_shuriken[0], ox=4, oy=0, sc=1.03), color=(190, 130, 245), rows=3, length=18),
        c(raw_kunai[2], ox=2, oy=1),
        c(raw_idle[0], ox=0, oy=0),
    ]

    # Kunai Throw (6 frames)
    kunai_frames = [
        c(raw_kunai[0], ox=-2, oy=1, sx=1.05, sy=0.95),
        c(raw_kunai[1], ox=2, oy=-1, sx=1.04, sy=0.98),
        add_glint_star(c(raw_kunai[1], ox=4, oy=-1), 102, 70, size=6, color=(255, 198, 232)),
        c(raw_kunai[2], ox=5, oy=0, sx=1.05, sy=0.96),
        add_motion_streak(c(raw_kunai[2], ox=3, oy=1), color=(236, 136, 198), rows=3, length=18),
        c(raw_idle[0], ox=0, oy=0),
    ]

    # Hurt (4 frames): white flash -> hard recoil -> stagger -> recover
    hurt_frames = [
        tint_img(c(raw_hurt[0], ox=-5, oy=-2, sx=0.90, sy=1.10), 255, 255, 255, 0.72),
        c(raw_hurt[1], ox=-6, oy=0, sx=0.94, sy=1.06),
        c(raw_hurt[2], ox=-3, oy=2, sx=1.04, sy=0.96),
        c(raw_hurt[0], ox=-1, oy=1, sx=1.02, sy=0.98),
    ]

    # Defeat (6 frames): heavy stagger -> kneel -> fall -> resting collapse
    defeat_frames = [
        tint_img(c(raw_hurt[1], ox=-4, oy=-1), 255, 180, 195, 0.5),
        c(raw_defeat[0], ox=-3, oy=2, sx=1.04, sy=0.96),
        c(raw_defeat[0], ox=-2, oy=6, sx=1.08, sy=0.90),
        c(raw_defeat[1], ox=-1, oy=8, sx=1.10, sy=0.86),
        c(raw_defeat[1], ox=0, oy=12, sx=1.14, sy=0.80),
        add_sakura_petals_overlay(c(raw_defeat[1], ox=0, oy=12, sx=1.14, sy=0.80), seed=5, count=4, radius=36),
    ]

    animations = {
        "idle":           {"fps": 7,  "loop": True,  "frames": idle_frames},
        "walk":           {"fps": 10, "loop": True,  "frames": walk_frames},
        "run":            {"fps": 14, "loop": True,  "frames": run_frames},
        "jump":           {"fps": 12, "loop": False, "frames": jump_frames},
        "fall":           {"fps": 9,  "loop": True,  "frames": fall_frames},
        "land":           {"fps": 14, "loop": False, "frames": land_frames},
        "draw":           {"fps": 14, "loop": False, "frames": draw_frames},
        "sheathe":        {"fps": 12, "loop": False, "frames": sheathe_frames},
        "light_combo":    {"fps": 18, "loop": False, "frames": light_combo_frames},
        "heavy":          {"fps": 14, "loop": False, "frames": heavy_frames},
        "dash_slash":     {"fps": 20, "loop": False, "frames": dash_slash_frames},
        "sakura_special": {"fps": 16, "loop": False, "frames": sakura_special_frames},
        "shuriken":       {"fps": 16, "loop": False, "frames": shuriken_frames},
        "kunai":          {"fps": 16, "loop": False, "frames": kunai_frames},
        "hurt":           {"fps": 12, "loop": False, "frames": hurt_frames},
        "defeat":         {"fps": 8,  "loop": False, "frames": defeat_frames},
    }

    # --- 7. SAVE INDIVIDUAL FRAMES + PACK UNIFORM ATLAS ---
    total_frames = sum(len(a["frames"]) for a in animations.values())
    rows = math.ceil(total_frames / ATLAS_COLS)
    atlas_w = ATLAS_COLS * CELL_W
    atlas_h = rows * CELL_H
    atlas = Img(atlas_w, atlas_h)
    meta = {
        "image": "/assets/samurai/atlases/samurai_atlas.png",
        "width": atlas_w,
        "height": atlas_h,
        "cellWidth": CELL_W,
        "cellHeight": CELL_H,
        "pivot": {"x": CENTER_X / CELL_W, "y": FOOT_Y / CELL_H},
        "totalFrames": total_frames,
        "animations": {},
    }

    slot = 0
    for anim_name, data in animations.items():
        frames = data["frames"]
        frame_entries = []
        for idx, frame in enumerate(frames):
            col = slot % ATLAS_COLS
            row = slot // ATLAS_COLS
            ax = col * CELL_W
            ay = row * CELL_H
            atlas.blit(frame, ax, ay)
            write_png_rgba(f"{OUT_ROOT}/frames/{anim_name}/frame_{idx:02d}.png", CELL_W, CELL_H, frame.buf)
            frame_entries.append({
                "index": idx,
                "x": ax,
                "y": ay,
                "w": CELL_W,
                "h": CELL_H,
            })
            slot += 1
        meta["animations"][anim_name] = {
            "fps": data["fps"],
            "loop": data["loop"],
            "count": len(frames),
            "frames": frame_entries,
        }
        print(f"  {anim_name:15s}: {len(frames):2d} frames")

    write_png_rgba(f"{OUT_ROOT}/atlases/samurai_atlas.png", atlas_w, atlas_h, atlas.buf)
    with open(f"{OUT_ROOT}/atlases/samurai_atlas.json", "w") as f:
        json.dump(meta, f, indent=2)

    # --- 8. COMPACT CONTACT-SHEET PREVIEW FOR VISUAL INSPECTION ---
    preview_cols = 12
    anim_keys = list(animations.keys())
    preview = Img(preview_cols * 96, len(anim_keys) * 96)
    # Dark checkerboard background so transparency & outlines are crystal clear
    for y in range(preview.h):
        for x in range(preview.w):
            chk = ((x // 16) + (y // 16)) % 2
            cval = 38 if chk == 0 else 50
            preview.set(x, y, cval, cval - 4, cval + 10, 255)
    for r_idx, anim_name in enumerate(anim_keys):
        for c_idx, fr in enumerate(animations[anim_name]["frames"][:preview_cols]):
            mini = scale_nearest(fr, 96, 96)
            preview.blit(mini, c_idx * 96, r_idx * 96)
    write_png_rgba(".playwright-cli/samurai_atlas_preview.png", preview.w, preview.h, preview.buf)
    print(f"DONE! Total {total_frames} frames packed into {atlas_w}x{atlas_h} atlas.")


if __name__ == "__main__":
    main()
