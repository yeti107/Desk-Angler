"""Card reveal kit: table backdrop + modular sprites (all at the card's native pixel scale)."""
import os
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, binary_erosion, binary_dilation

OUT = 'reveal/kit'
for d in ('', '/native', '/sheets'):
    os.makedirs(OUT + d, exist_ok=True)
rng = np.random.default_rng(3)
SC = 4


def hx(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def ramp(*hs):
    return np.array([hx(h) for h in hs])


def save(rgba, name, scale=2):
    im = Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), 'RGBA')
    im.save(f'{OUT}/native/{name}.png')
    im.resize((im.width * scale, im.height * scale), Image.NEAREST).save(f'{OUT}/{name}.png')
    return im


def grade(img):
    lum = (img @ np.array([0.3, 0.55, 0.15]))[..., None]
    img = img * 0.82 + lum * 0.18
    return img * 0.94 + np.array([22, 16, 32]) * 0.06


def quant(img, n=64):
    return np.array(Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).quantize(colors=n, method=Image.Quantize.MEDIANCUT,
                                                                                     dither=Image.Dither.NONE).convert('RGB')).astype(float)


# =====================================================================
# 1) TABLE BACKDROP 200x150
# =====================================================================
W, H = 200, 150
yy, xx = np.mgrid[0:H, 0:W].astype(float)
img = np.zeros((H, W, 3))
WOOD = ramp('#140e0b', '#1c130f', '#251913', '#2f2018', '#3a271d', '#463023', '#52392a')
# planks run left-right, each ~19px tall with its own grain phase and tone
plank = (yy // 19).astype(int)
phase = rng.uniform(0, 6.28, 20)
tone = rng.uniform(-0.6, 0.6, 20)
wob = np.sin(xx * 0.035 + phase[plank]) * 2.2 + np.sin(xx * 0.011 + phase[plank] * 2) * 3
grain = np.sin((yy % 19 + wob) * 0.95 + phase[plank]) * 0.7
grain += (gaussian_filter(rng.random((H, W)), (0.4, 3.0)) - 0.5) * 2.2
base = 3.2 + tone[plank] + grain * 0.8
img[:] = WOOD[np.clip(np.round(base), 0, 6).astype(int)]
# plank seams + highlight lip
for k in range(1, 9):
    y = k * 19
    if y < H:
        img[y] = WOOD[0]
        if y + 1 < H:
            img[y + 1] = img[y + 1] * 0.7 + WOOD[5] * 0.3
# butt joints where planks meet end to end
for k in range(9):
    x = int(rng.integers(30, 170))
    y0, y1 = k * 19 + 1, min(k * 19 + 19, H)
    img[y0:y1, x] = WOOD[0]; img[y0:y1, x + 1] = img[y0:y1, x + 1] * 0.7 + WOOD[5] * 0.3
    for yn in (y0 + 3, y1 - 4):                                         # nail heads
        if yn < H:
            for xn in (x - 3, x + 4):
                img[yn, xn] = hx('#3a3634'); img[yn - 1, xn] = hx('#5a5654')
# knots
for _ in range(4):
    cx, cy = rng.integers(10, 190), rng.integers(5, 145)
    for r, c in ((3.2, WOOD[2]), (2.0, WOOD[1]), (0.9, WOOD[3])):
        m = ((xx - cx) / (r * 1.8)) ** 2 + ((yy - cy) / r) ** 2 <= 1
        img[m] = c
# scratches, a burn mark, a water ring
for _ in range(22):
    x0, y0 = rng.integers(0, 200), rng.integers(0, 150)
    ln = rng.integers(4, 14); dx = rng.uniform(-1, 1); dy = rng.uniform(-0.4, 0.4)
    for t in range(ln):
        x, y = int(x0 + dx * t), int(y0 + dy * t)
        if 0 <= x < W and 0 <= y < H:
            img[y, x] = img[y, x] * 0.6 + WOOD[6] * 0.4
burn = ((xx - 168) / 7) ** 2 + ((yy - 30) / 5) ** 2 <= 1
img[burn] = img[burn] * 0.45
ring = np.abs(np.sqrt((xx - 26) ** 2 + ((yy - 118) * 1.1) ** 2) - 9) < 0.8
img[ring] = img[ring] * 0.75 + hx('#120c0a') * 0.25

# old map tucked into the top-left corner
mp = np.zeros((H, W), bool)
edge_pts = [(0, 0), (64, 0), (62, 6), (66, 12), (60, 20), (63, 28), (55, 34), (48, 38), (40, 37), (30, 44), (20, 42), (12, 47), (0, 46)]
im_ = Image.new('L', (W, H), 0); ImageDraw.Draw(im_).polygon(edge_pts, fill=1); mp = np.array(im_, bool)
PAPER = ramp('#55452f', '#66533a', '#786245', '#88704f', '#977d58', '#a38962')
pn = gaussian_filter(rng.random((H, W)), 1.4)
pn = (pn - pn.mean()) / pn.std()
pidx = np.clip(np.round(3.2 + pn * 0.6 - np.sqrt(xx ** 2 + yy ** 2) * 0.012), 0, 5).astype(int)
img[mp] = PAPER[pidx][mp]
# foxing and a fold line
fox = mp & (pn > 1.6)
img[fox] = img[fox] * 0.8
fold = mp & (np.abs(xx - yy * 0.9 - 14) < 0.6)
img[fold] = img[fold] * 0.85
# ink coastline, dotted route, an X, a compass rose, a sea serpent doodle
INK = hx('#2a2018')
coast = [(0, 30), (6, 27), (10, 22), (16, 21), (20, 16), (26, 15), (30, 10), (36, 9), (40, 4), (44, 0)]
for (x0, y0), (x1, y1) in zip(coast[:-1], coast[1:]):
    for t in np.linspace(0, 1, 12):
        x, y = int(round(x0 + (x1 - x0) * t)), int(round(y0 + (y1 - y0) * t))
        img[y, x] = img[y, x] * 0.3 + INK * 0.7
land = mp & (yy < 30 - xx * 0.68)
img[land & ((xx + yy) % 3 == 0)] = img[land & ((xx + yy) % 3 == 0)] * 0.85
for t in np.linspace(0, 1, 16):
    x, y = int(18 + 26 * t), int(34 - 18 * t + 4 * np.sin(t * 6))
    if t * 16 % 2 < 1 and mp[y, x]:
        img[y, x] = img[y, x] * 0.4 + hx('#6a2a20') * 0.6
for d in (-1, 0, 1):
    img[16 + d, 46 + d] = hx('#6a2a20'); img[16 + d, 46 - d] = hx('#6a2a20')
for (dx, dy) in ((0, -4), (0, -3), (0, 3), (0, 4), (-4, 0), (-3, 0), (3, 0), (4, 0), (0, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
    img[38 + dy, 10 + dx] = img[38 + dy, 10 + dx] * 0.35 + INK * 0.65
img[33, 10] = hx('#6a2a20')
for t in np.linspace(0, 1, 18):                                      # serpent humps
    x = int(28 + 22 * t); y = int(26 + 2.2 * np.sin(t * 9))
    if mp[y, x] and np.sin(t * 9) < 0.2:
        img[y, x] = img[y, x] * 0.4 + INK * 0.6
# map casts a shadow on the table and curls up a little at its torn edge
sh = binary_dilation(mp, iterations=2) & ~mp
sh &= (xx > 2) | (yy > 2)
img[sh] = img[sh] * 0.55
curl = mp & ~binary_erosion(mp, iterations=1) & (xx + yy > 40)
img[curl] = img[curl] * 0.75 + PAPER[5] * 0.25
# a tack holding it down
for (dx, dy, c) in ((0, 0, '#8a7040'), (1, 0, '#6a5230'), (0, 1, '#6a5230'), (-1, -1, '#b89b64')):
    img[8 + dy, 52 + dx] = hx(c)

# lantern in the bottom-right corner: its base peeks in, warm light pools across the wood
lx, ly = 194, 150
d = np.sqrt((xx - lx) ** 2 + ((yy - ly) * 1.15) ** 2)
k = np.clip(1 - d / 135, 0, 1) ** 1.4
img = img * (1 + k[..., None] * 1.1) + hx('#e09048') * (k[..., None] * 0.22)
base_m = ((xx - lx) ** 2 + (yy - ly) ** 2) <= 17 ** 2
img[base_m] = hx('#1e1a18')
rim_m = base_m & ~(((xx - lx) ** 2 + (yy - ly) ** 2) <= 15.5 ** 2)
img[rim_m] = hx('#4a3a2a')
for a in np.linspace(3.3, 4.6, 10):
    x, y = int(lx + 16.2 * np.cos(a)), int(ly + 16.2 * np.sin(a))
    if 0 <= x < W and 0 <= y < H:
        img[y, x] = hx('#8a6a3a')
glass = ((xx - lx) ** 2 + (yy - ly) ** 2) <= 9 ** 2
img[glass] = img[glass] * 0.3 + hx('#c88a3a') * 0.7
flame = ((xx - lx + 2) ** 2 + (yy - ly + 2) ** 2) <= 3.2 ** 2
img[flame] = hx('#f4d488')
# scattered tackle: two flies, a coiled bit of line, a lead weight
for (fx, fy, c1, c2) in ((150, 120, '#7a3a30', '#a86a44'), (36, 92, '#3e5a58', '#8a9a90')):
    for (dx, dy, c) in ((0, 0, c1), (1, -1, c2), (2, -1, c2), (-1, 1, '#b0aca0'), (-2, 2, '#8a8678')):
        img[fy + dy, fx + dx] = hx(c)
for a in np.linspace(0, 4.5 * np.pi, 60):
    r = 4 + a * 0.35
    x, y = int(178 + r * np.cos(a) * 1.2), int(96 + r * np.sin(a) * 0.8)
    if 0 <= x < W and 0 <= y < H:
        img[y, x] = img[y, x] * 0.45 + hx('#a8aca4') * 0.55
for (dx, dy) in ((0, 0), (1, 0), (0, 1), (1, 1)):
    img[70 + dy, 172 + dx] = hx('#4a4a50')
img[70, 172] = hx('#7a7a82')
# vignette: darkness pressing in at the edges
v = np.sqrt(((xx - 100) / 125) ** 2 + ((yy - 80) / 100) ** 2)
img *= np.clip(1.22 - v * 0.6, 0.5, 1.1)[..., None]
img = quant(grade(img), 72)
table = save(np.dstack([img, np.full((H, W), 255)]), 'table_backdrop_200x150', scale=4)

# =====================================================================
# 2) CARD MOTION SPRITES (from the card back, 100x140)
# =====================================================================
back = Image.open('card_back_100px.png').convert('RGBA')
BW_, BH_ = back.size
backa = np.array(back).astype(float)

# flip frames: card turns away (narrower, darker), edge-on, then the other face turns in
FLIP_W = [100, 84, 62, 38, 16]
FLIP_DARK = [0.0, 0.12, 0.26, 0.4, 0.55]
for i, (w, dk) in enumerate(zip(FLIP_W, FLIP_DARK)):
    fr = back.resize((w, BH_), Image.NEAREST)
    a = np.array(fr).astype(float)
    a[..., :3] *= (1 - dk)
    # the edge nearest us catches a thin light line (card thickness)
    a[:, -1, :3] = a[:, -1, :3] * 0.4 + hx('#8a8070') * 0.6 * (a[:, -1, 3:4] > 0)
    canvas = np.zeros((BH_, BW_, 4)); x0 = (BW_ - w) // 2
    canvas[:, x0:x0 + w] = a
    save(canvas, f'flip_back_{i}')
edge = np.zeros((BH_, BW_, 4))
e0 = BW_ // 2 - 2
edge[2:BH_ - 2, e0:e0 + 4, :3] = [hx('#2a2420'), hx('#8a8070'), hx('#6a6050'), hx('#2a2420')]
edge[2:BH_ - 2, e0:e0 + 4, 3] = 255
save(edge, 'flip_edge')

# tilted card backs for the deal-in and a messy pile (nearest-neighbour rotation keeps pixels crisp)
for ang in (-20, -16, -12, -8, -5, -2, 2, 5, 8, 12, 16, 20):
    r = back.rotate(ang, resample=Image.NEAREST, expand=True)
    save(np.array(r).astype(float), f'back_tilt_{ang:+d}'.replace('+', 'p').replace('-', 'm'))
save(backa, 'card_back')

# card shadow (cast on the table) at three lift heights
for name, grow_, alpha in (('shadow_rest', 1, 120), ('shadow_hover', 3, 95), ('shadow_lifted', 6, 70)):
    m = np.zeros((BH_ + 16, BW_ + 16), bool)
    m[8 - grow_:8 + BH_ + grow_, 8 - grow_:8 + BW_ + grow_] = True
    soft = binary_erosion(m, iterations=2)
    a = np.zeros(m.shape + (4,))
    a[m, :3] = hx('#050304'); a[m, 3] = alpha * 0.55
    a[soft, 3] = alpha
    save(a, name)

# white card flash (for the reveal moment)
flash = np.zeros((BH_, BW_, 4)); flash[..., :3] = 255; flash[..., 3] = (backa[..., 3] > 0) * 255
save(flash, 'card_flash')

# =====================================================================
# 3) GLOWS: stepped pixel auras around the card, one per rarity
# =====================================================================
GW, GH = BW_ + 24, BH_ + 24
gy, gx = np.mgrid[0:GH, 0:GW]
dist = np.maximum(np.maximum(12 - gx, gx - (GW - 13)), np.maximum(12 - gy, gy - (GH - 13)))
GLOWS = {
    'hover': ['#e8d8b0'],
    'rare': ['#9ab4d8', '#c8d8ec'],
    'epic': ['#c86aa8', '#f0a8d8'],
    'legendary': ['#d8a030', '#f8d878'],
    'shiny': ['#f0a0a0', '#f0e0a0', '#a8f0c8', '#a0c8f0', '#d0a8f0'],
}
for name, cols in GLOWS.items():
    a = np.zeros((GH, GW, 4))
    bands = [(1, 0.75), (3, 0.5), (6, 0.32), (10, 0.16)]          # distance outside the card, alpha
    prev = 0
    for (dd, al) in bands:
        m = (dist > prev) & (dist <= dd)
        if len(cols) > 2:                                          # rainbow: colours rotate around the card
            ang = (np.arctan2(gy - GH / 2, gx - GW / 2) + np.pi) / (2 * np.pi)
            idx = (ang * len(cols) * 2).astype(int) % len(cols)
            for k, c in enumerate(cols):
                sel = m & (idx == k)
                a[sel, :3] = hx(c); a[sel, 3] = al * 255
        else:
            c = cols[0] if dd > 2 or len(cols) == 1 else cols[-1]
            a[m, :3] = hx(c); a[m, 3] = al * 255
        prev = dd
    a[(dist <= 0)] = 0                                             # hollow: the card sits in the middle
    # dither the outer bands so they read as pixel-art light, not a blur
    a[(dist > 6) & ((gx + gy) % 2 == 0), 3] *= 0.5
    save(a, f'glow_{name}')

# =====================================================================
# 4) PARTICLE SHEETS (frames left to right)
# =====================================================================
def sheet(frames, name, sc=2):
    h = max(f.shape[0] for f in frames); w = sum(f.shape[1] for f in frames)
    out = np.zeros((h, w, 4)); x = 0
    for f in frames:
        out[:f.shape[0], x:x + f.shape[1]] = f; x += f.shape[1]
    im = Image.fromarray(out.astype(np.uint8), 'RGBA')
    im.save(f'{OUT}/sheets/{name}_native.png')
    im.resize((im.width * sc, im.height * sc), Image.NEAREST).save(f'{OUT}/sheets/{name}.png')

SPARK_COLS = {'white': ['#ffffff', '#d8d8e0'], 'blue': ['#e8f0ff', '#9ab4d8'], 'pink': ['#ffe8f8', '#e080c0'],
              'gold': ['#fff4c8', '#e0a838'], 'rainbow': ['#ffffff', '#f0a0a0', '#a8f0c8', '#a0c8f0', '#f0e0a0']}
for name, cols in SPARK_COLS.items():
    frames = []
    for f, size in enumerate((0, 1, 2, 3, 2, 1)):                 # twinkle: grow, flare, shrink
        a = np.zeros((7, 7, 4)); c = 3
        core = hx(cols[0]); arm = hx(cols[1 + (f % (len(cols) - 1))])
        a[c, c, :3] = core; a[c, c, 3] = 255
        for k in range(1, size + 1):
            for (dx, dy) in ((k, 0), (-k, 0), (0, k), (0, -k)):
                a[c + dy, c + dx, :3] = arm if k > 1 else core; a[c + dy, c + dx, 3] = 255 if k < size else 170
        if size == 3:
            for (dx, dy) in ((1, 1), (-1, -1), (1, -1), (-1, 1)):
                a[c + dy, c + dx, :3] = arm; a[c + dy, c + dx, 3] = 140
        frames.append(a)
    sheet(frames, f'sparkle_{name}')

# dust puff for the slam (placed at the card's bottom corners; mirror for the right side)
frames = []
for f in range(6):
    a = np.zeros((16, 24, 4))
    for _ in range(5 + f * 2):
        r = 1.2 + f * 0.45 + rng.uniform(0, 1.0)
        cx = 5 + f * 1.6 + rng.uniform(-1, 4); cy = 10.5 - f * 0.4 + rng.uniform(-1.5, 1.5)
        cx = min(cx, 23 - r); cy = min(max(cy, r), 15 - r)
        m = ((np.mgrid[0:16, 0:24][1] - cx) ** 2 + (np.mgrid[0:16, 0:24][0] - cy) ** 2) <= r ** 2
        a[m, :3] = hx('#8a7a66') if rng.random() < 0.5 else hx('#6a5c4c')
        a[m, 3] = max(0, 220 - f * 38)
    frames.append(a)
sheet(frames, 'dust_puff')

# shockwave ring across the table (full 200x150 frames, centred where the card lands)
frames = []
for f in range(6):
    a = np.zeros((150, 200, 4))
    r = 56 + f * 14
    ring_m = np.abs(np.sqrt(((xx - 100) / 1.0) ** 2 + ((yy - 75) / 0.82) ** 2) - r) < (2.2 - f * 0.25)
    a[ring_m, :3] = hx('#f0d8a0'); a[ring_m, 3] = max(0, 200 - f * 34)
    a[ring_m & ((xx + yy) % 2 == 0), 3] *= 0.6
    frames.append(a)
sheet(frames, 'shockwave', sc=4)

# light rays behind the card (6 frames = one step of a slow spin)
for name, cols in (('gold', ['#f0c860', '#c89030']), ('rainbow', ['#f0a0a0', '#f0e0a0', '#a8f0c8', '#a0c8f0', '#d0a8f0'])):
    frames = []
    for f in range(6):
        a = np.zeros((160, 160, 4))
        ry, rx = np.mgrid[0:160, 0:160] - 80
        ang = (np.arctan2(ry, rx) + f * (np.pi / 12) / 6 * 1.0)
        rad = np.sqrt(rx ** 2 + ry ** 2)
        k = (np.floor(ang / (np.pi / 12)) % 2 == 0) & (rad > 20) & (rad < 80)
        fall = np.clip(1 - (rad - 20) / 60, 0, 1)
        if len(cols) > 2:
            ci = (np.floor(ang / (np.pi / 12)) / 2).astype(int) % len(cols)
            for i, c in enumerate(cols):
                sel = k & (ci == i); a[sel, :3] = hx(c)
        else:
            a[k, :3] = hx(cols[0])
        a[k, 3] = (fall[k] * 150).astype(int)
        a[k & ((rx + ry) % 2 == 0), 3] *= 0.55
        frames.append(a)
    sheet(frames, f'rays_{name}')
print('kit done')
