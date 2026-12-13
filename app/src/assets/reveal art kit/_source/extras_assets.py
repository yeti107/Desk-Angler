"""Extra reveal sprites: rarity edge glint, wax 'new' seal, haul summary plaque + pips, reveal-all button,
lantern flicker overlay, dust motes."""
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, binary_erosion, binary_dilation, sobel

OUT = 'reveal/kit'
rng = np.random.default_rng(21)


def hx(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def save(rgba, name, scale=2, folder=''):
    im = Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), 'RGBA')
    im.save(f'{OUT}/native/{name}.png')
    im.resize((im.width * scale, im.height * scale), Image.NEAREST).save(f'{OUT}/{folder}{name}.png')


def sheet(frames, name, sc=2):
    h = max(f.shape[0] for f in frames); w = sum(f.shape[1] for f in frames)
    out = np.zeros((h, w, 4)); x = 0
    for f in frames:
        out[:f.shape[0], x:x + f.shape[1]] = f; x += f.shape[1]
    im = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')
    im.save(f'{OUT}/sheets/{name}_native.png')
    im.resize((im.width * sc, im.height * sc), Image.NEAREST).save(f'{OUT}/sheets/{name}.png')


def shade(mask, light=(-0.6, -0.8), blur=1.5):
    b = gaussian_filter(mask.astype(float), blur)
    gy, gx = sobel(b, 0), sobel(b, 1)
    n = -(gx * light[0] + gy * light[1])
    return n / (np.abs(n).max() + 1e-9)


def grade(rgb):
    lum = (rgb @ np.array([0.3, 0.55, 0.15]))[..., None]
    return (rgb * 0.85 + lum * 0.15) * 0.94 + np.array([22, 16, 32]) * 0.06


# =====================================================================
# 1) RARITY GLINT: a spark of light runs once around the face-down card's edge
# =====================================================================
back = np.array(Image.open('card_back_100px.png').convert('RGBA'))
M = 2                                             # margin around the card
bm = np.zeros((140 + 2 * M, 100 + 2 * M), bool); bm[M:M + 140, M:M + 100] = back[..., 3] > 0
rim = bm & ~binary_erosion(bm, iterations=2)           # 2px light band on the card edge
halo = binary_dilation(bm, iterations=2) & ~bm         # 2px bloom outside it
yy, xx = np.mgrid[0:bm.shape[0], 0:bm.shape[1]]
# perimeter parameter 0..1 clockwise from top-left, by walking a rectangle (works for the card's near-rect outline)
def perim_t(x, y):
    W_, H_ = 100 + 2 * M - 1, 140 + 2 * M - 1
    P = 2 * (W_ + H_)
    cx, cy = W_ / 2, H_ / 2
    ax, ay = (x - cx) / W_, (y - cy) / H_
    t = np.where(np.abs(ay) >= np.abs(ax),
                 np.where(ay < 0, x, W_ + H_ + (W_ - x)),
                 np.where(ax > 0, W_ + y, 2 * W_ + H_ + (H_ - y)))
    return t / P
T = perim_t(xx, yy)
GLINTS = {'rare': ['#e8f0ff', '#9ab4d8'], 'epic': ['#ffe0f4', '#e070b8'], 'legendary': ['#fff4c8', '#e0a838'],
          'shiny': ['#ffffff', '#f0a0a0', '#f0e0a0', '#a8f0c8', '#a0c8f0', '#d0a8f0']}
NF = 12
for name, cols in GLINTS.items():
    frames = []
    for f in range(NF):
        head = (f + 1) / NF * 1.08 - 0.04         # travels once round, starting top-left
        a = np.zeros(bm.shape + (4,))
        d = (head - T) % 1.0                       # distance behind the head
        tail = 0.30
        k = np.clip(1 - d / tail, 0, 1) * (d < tail)
        if f == NF - 1:
            k *= 0.4
        for m, mult in ((rim, 1.0), (halo, 0.7)):
            sel = m & (k > 0.05)
            if len(cols) > 2:
                ci = ((T * 10).astype(int) % (len(cols) - 1)) + 1
                rgb = np.array([hx(c) for c in cols])[np.where(k > 0.75, 0, ci)]
            else:
                rgb = np.where((k > 0.75)[..., None], hx(cols[0]), hx(cols[1]))
            a[sel, :3] = rgb[sel]
            a[sel, 3] = np.clip(k[sel] * 255 * mult, 0, 255)
        # a little 4-point star rides the head
        hd = (np.abs(((T - head + 0.5) % 1) - 0.5) < 0.006) & rim & ~binary_erosion(bm, iterations=1)
        if hd.any() and f < NF - 1:
            ys, xs = np.nonzero(hd); y0, x0 = ys[0], xs[0]
            for (dx, dy, al) in ((0, 0, 255), (1, 0, 240), (-1, 0, 240), (0, 1, 240), (0, -1, 240), (2, 0, 200), (-2, 0, 200), (0, 2, 200), (0, -2, 200), (3, 0, 110), (-3, 0, 110), (0, 3, 110), (0, -3, 110), (1, 1, 120), (-1, -1, 120), (1, -1, 120), (-1, 1, 120)):
                y, x = y0 + dy, x0 + dx
                if 0 <= y < a.shape[0] and 0 <= x < a.shape[1]:
                    a[y, x, :3] = hx(cols[0]); a[y, x, 3] = max(a[y, x, 3], al)
        frames.append(a)
    sheet(frames, f'glint_{name}')

# =====================================================================
# 2) WAX 'NEW' SEAL (22x22 native, sits on a card's top-right corner)
# =====================================================================
S = 24
sy, sx = np.mgrid[0:S, 0:S].astype(float)
ang = np.arctan2(sy - 11.5, sx - 11.5)
rad = np.sqrt((sx - 11.5) ** 2 + (sy - 11.5) ** 2)
edge = 9.6 + 0.9 * np.sin(ang * 5 + 0.7) + 0.6 * np.sin(ang * 9 + 2.1) + 0.5 * np.sin(ang * 3)
blob = rad <= edge
blob |= ((sx - 19.5) ** 2 + (sy - 19) ** 2 <= 3.2)        # a drip of wax squeezed out
blob |= ((sx - 4) ** 2 + (sy - 18.5) ** 2 <= 2.2)
inner = rad <= 6.6
ringgroove = (np.abs(rad - 7.4) < 0.7)
WAX = np.array([hx(c) for c in ('#30100f', '#4a1615', '#661f1c', '#842b24', '#a03c2e', '#c05a40', '#de8a66')])
n = shade(blob, blur=1.1)
idx = 3.0 + n * 2.6                                          # domed outer wax
img = WAX[np.clip(np.round(idx), 0, 6).astype(int)]
# pressed dish: flat, darker, lit from below-right (it is sunk in)
img[inner] = WAX[2]
dish_e = inner & ~binary_erosion(inner)
img[dish_e & (sx + sy < 23)] = WAX[0]                        # upper-left inner wall in shadow
img[dish_e & (sx + sy >= 23)] = WAX[5]                       # lower-right inner wall catches light
# raised fish inside the dish
pil = Image.new('L', (S, S), 0); dr = ImageDraw.Draw(pil)
dr.ellipse((7, 9, 14, 14), fill=1); dr.polygon([(13, 11.5), (17, 8.5), (17, 14.5)], fill=1)
fish = np.array(pil, bool) & inner
fe = fish & ~binary_erosion(fish)
img[fish] = WAX[4]
img[fe & (sx + sy < 22)] = WAX[6]
img[fe & (sx + sy >= 22)] = WAX[1]
img[11, 9] = WAX[0]
# rim lip around the dish (pushed-up wax)
lip = binary_dilation(inner, iterations=1) & ~inner & blob
img[lip & (sx + sy < 23)] = WAX[5]
img[lip & (sx + sy >= 23)] = WAX[1]
# outer edge darkened so it sits on the card, plus a gloss highlight
oe = blob & ~binary_erosion(blob)
img[oe] = img[oe] * 0.6
img[(sx - 6) ** 2 + (sy - 6) ** 2 <= 1.0] = WAX[6]
img[5, 5] = hx('#f4c0a0')
img = grade(img)
seal = np.dstack([img, blob * 255.0])
save(seal, 'seal_new')
# small icon version for the summary plaque (9x9)
sm = Image.fromarray(seal.astype(np.uint8), 'RGBA').resize((9, 9), Image.NEAREST)
save(np.array(sm).astype(float), 'pip_new')

# =====================================================================
# 3) SUMMARY: rarity pips + plaque
# =====================================================================
PIPS = {'common': ('#4a4a4c', '#8a8a88', '#c8c8c0'), 'uncommon': ('#1e3e36', '#3e7a66', '#8ac8a8'),
        'rare': ('#3a4458', '#8a9ab4', '#e0e8f4'), 'epic': ('#3a1a44', '#9a4ab0', '#f0b0f0'),
        'legendary': ('#5a3a0e', '#d0a030', '#fff0b0')}
gy_, gx_ = np.mgrid[0:9, 0:9].astype(float)
gem = (np.abs(gx_ - 4) + np.abs(gy_ - 4)) <= 4.2
facet_hi = gem & (gx_ + gy_ <= 6)
facet_lo = gem & (gx_ + gy_ >= 10)
for name, (d, m, l) in PIPS.items():
    a = np.zeros((9, 9, 4)); a[gem, :3] = hx(m); a[gem, 3] = 255
    a[facet_lo, :3] = hx(d); a[facet_hi & ~(gx_ + gy_ <= 3), :3] = (hx(m) + hx(l)) / 2
    rimg = gem & ~binary_erosion(gem)
    a[rimg, :3] = a[rimg, :3] * 0.65
    a[2, 3, :3] = hx(l); a[3, 2, :3] = hx(l); a[3, 3, :3] = hx(l)
    save(a, f'pip_{name}')
# shiny star pip
a = np.zeros((9, 9, 4))
cols = ['#f0a0a0', '#f0e0a0', '#a8f0c8', '#a0c8f0', '#d0a8f0']
star = [(4, 0), (4, 1), (4, 2), (4, 3), (4, 4), (4, 5), (4, 6), (4, 7), (4, 8), (0, 4), (1, 4), (2, 4), (3, 4), (5, 4), (6, 4), (7, 4), (8, 4),
        (3, 3), (5, 5), (3, 5), (5, 3)]
for i, (x, y) in enumerate(star):
    a[y, x, :3] = hx(cols[i % 5]); a[y, x, 3] = 255
a[4, 4, :3] = 255
for (x, y) in ((4, 0), (4, 8), (0, 4), (8, 4)):
    a[y, x, 3] = 150
save(a, 'pip_shiny')

# plaque: dark wood board, brass caps, recessed channel; the app writes the counts beside each pip
PW, PH = 176, 26
py_, px_ = np.mgrid[0:PH, 0:PW].astype(float)
board = np.ones((PH, PW), bool)
for (cx, cy) in ((0, 0), (PW - 1, 0), (0, PH - 1), (PW - 1, PH - 1)):
    board &= ((px_ - cx) ** 2 + (py_ - cy) ** 2) > 4
WD = np.array([hx(c) for c in ('#140d0a', '#1e1410', '#2a1c15', '#36241b', '#432d21', '#4f3628')])
grain = np.sin(py_ * 0.9 + np.sin(px_ * 0.05) * 2.5) * 0.6 + (gaussian_filter(rng.random((PH, PW)), (0.4, 3)) - 0.5) * 2
pidx = 3 + grain * 0.7 + shade(board, blur=2) * 1.2
img = WD[np.clip(np.round(pidx), 0, 5).astype(int)]
chan = (px_ >= 6) & (px_ < PW - 6) & (py_ >= 5) & (py_ < PH - 5)
img[chan] = img[chan] * 0.55
img[(py_ == 5) & chan] = WD[0]
img[(py_ == PH - 6) & chan] = img[(py_ == PH - 6) & chan] * 0.6 + WD[5] * 0.4
edge_b = board & ~binary_erosion(board)
img[edge_b & (py_ < PH / 2)] = WD[5]
img[edge_b & (py_ >= PH / 2)] = WD[0]
BR = np.array([hx(c) for c in ('#3a2a14', '#6a5024', '#9a7a3a', '#c8a85a', '#e8d090')])
for cx in (2, PW - 3):
    for cy in (2, PH - 3):
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                y, x = cy + dy, cx + dx
                img[y, x] = BR[2 if (dx + dy) > 0 else 3 if (dx + dy) == 0 else 4]
        img[cy + 1, cx + 1] = BR[0]
img = grade(img)
save(np.dstack([img, board * 255.0]), 'summary_plaque')
# slot centres for pips (native, relative to plaque top-left) -> also in layout json
SLOTS = {k: (12 + i * 24, PH // 2) for i, k in enumerate(['common', 'uncommon', 'rare', 'epic', 'legendary', 'shiny', 'new'])}

# =====================================================================
# 4) REVEAL-ALL BUTTON (wood plaque, brass frame, fanned-cards icon)
# =====================================================================
BW, BH = 34, 22
by, bx = np.mgrid[0:BH, 0:BW].astype(float)
body = np.ones((BH, BW), bool)
for (cx, cy) in ((0, 0), (BW - 1, 0), (0, BH - 1), (BW - 1, BH - 1)):
    body &= ((bx - cx) ** 2 + (by - cy) ** 2) > 2
def button(state):
    lit = {'normal': 0.0, 'hover': 0.6, 'pressed': -0.4}[state]
    g = np.sin(by * 1.1 + np.sin(bx * 0.2) * 1.5) * 0.5
    idx = 2.6 + g * 0.6 + shade(body, blur=1.6) * (1.2 if state != 'pressed' else -0.8) + lit
    im_ = WD[np.clip(np.round(idx), 0, 5).astype(int)]
    fr = body & ~binary_erosion(body, iterations=1)
    fr2 = binary_erosion(body, iterations=1) & ~binary_erosion(body, iterations=2)
    im_[fr] = BR[1]; im_[fr2 & (by < BH / 2)] = BR[3 + (state == 'hover')]; im_[fr2 & (by >= BH / 2)] = BR[1]
    if state == 'pressed':
        im_[fr2] = BR[1]
    # three fanned card backs
    for k, (ox, rot) in enumerate(((-5, -16), (0, 0), (5, 16))):
        c = Image.new('L', (40, 40), 0); ImageDraw.Draw(c).rectangle((16, 13, 23, 25), fill=1)
        c = np.array(c.rotate(-rot, resample=Image.NEAREST, center=(20, 30))).astype(bool)
        c = c[9:31, 3:37]
        sx_ = int(ox)
        c = np.roll(c, sx_, axis=1) & body
        ce = c & ~binary_erosion(c)
        im_[c] = hx('#2a2440') * (1.15 if state == 'hover' else 1)
        im_[ce] = BR[3] if state != 'pressed' else BR[2]
        im_[c & ~ce & ((bx + by) % 3 == 0)] = hx('#4a4268')
    # little sweep arrow under the fan
    for x in range(10, 25):
        y = 18 if 12 < x < 22 else 17
        im_[y, x] = hx('#d8c890') if state == 'hover' else BR[3]
    im_[16, 23] = im_[17, 24] = im_[18, 23] = im_[17, 23]
    off = 1 if state == 'pressed' else 0
    a_ = np.dstack([grade(im_), body * 255.0])
    if off:
        a_ = np.roll(a_, 1, axis=0); a_[0] = 0
    return a_
for st in ('normal', 'hover', 'pressed'):
    save(button(st), f'button_reveal_all_{st}')

# =====================================================================
# 5) AMBIENT: lantern flicker overlay (table scale) + dust motes
# =====================================================================
W, H = 200, 150
ty, tx = np.mgrid[0:H, 0:W].astype(float)
lx, ly = 194, 150
flick = [1.0, 0.82, 0.94, 0.7, 0.9, 1.0, 0.78, 0.88]
for f, s in enumerate(flick):
    r = 118 + 10 * s + rng.uniform(-3, 3)
    d = np.sqrt((tx - lx) ** 2 + ((ty - ly) * 1.15) ** 2)
    k = np.clip(1 - d / r, 0, 1) ** 1.5 * s
    # quantise to 5 bands + checker dither on band edges so it stays pixel art
    band = np.floor(k * 5) / 5
    frac = k * 5 - np.floor(k * 5)
    band += ((frac > 0.5) & ((tx + ty) % 2 == 0)) * 0.2
    a = np.zeros((H, W, 4)); a[..., :3] = hx('#f0a050'); a[..., 3] = band * 46
    save(a, f'lantern_light_{f}', scale=4)
# motes: 1px, 2px, soft plus; 3 brightness steps each
frames = []
for shape in ('dot', 'pair', 'plus'):
    for b in (0.45, 0.7, 1.0):
        a = np.zeros((3, 3, 4)); c = hx('#f4d8a0')
        pts = {'dot': [(1, 1, 1)], 'pair': [(1, 1, 1), (2, 1, 0.5)], 'plus': [(1, 1, 1), (0, 1, .4), (2, 1, .4), (1, 0, .4), (1, 2, .4)]}[shape]
        for (x, y, al) in pts:
            a[y, x, :3] = c; a[y, x, 3] = 255 * b * al
        frames.append(a)
sheet(frames, 'dust_motes', sc=4)

import json
json.dump({'summary_plaque': {'size_native': [PW, PH], 'pip_slots_native': SLOTS},
           'seal_new': {'size_native': [S, S], 'anchor_on_card_native': [76, -3]},
           'glint': {'frame_native': [104, 144], 'frames': NF, 'offset_from_card_native': [-2, -2]},
           'button_reveal_all': {'size_native': [BW, BH]}},
          open(f'{OUT}/extras_layout.json', 'w'), indent=2)
print('extras done')
