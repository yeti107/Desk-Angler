"""Entrance: the front of the shack at night. Door (swing frames), front window, hanging sign, porch clutter,
and a glimpse of the real shop interior through the doorway."""
import sys, os
sys.path.insert(0, 'shop')
import numpy as np
import common as C
from common import *
from PIL import Image

OUT = 'shop/out/door'
os.makedirs(OUT + '/native', exist_ok=True)
DX0, DX1, DY0, DY1 = 42, 86, 36, 134            # doorway (inside of frame)
WX0, WX1, WY0, WY1 = 116, 170, 50, 94           # front window (inside of frame)
LX, LY = 100, 58                                # wall lantern
# light: wall lantern + window glow (warm), moonlight elsewhere
lam = np.clip(1 - np.sqrt((xx - LX) ** 2 + ((yy - LY) * 1.1) ** 2) / 62, 0, 1) ** 1.3
wgl = np.clip(1 - np.sqrt((xx - 143) ** 2 + ((yy - 80) * 1.2) ** 2) / 58, 0, 1) ** 1.5
C.WARM = np.clip(lam * 0.85 + wgl * 0.6, 0, 1)
WARM = C.WARM

ext = Layer()
# ---------------------------------------------------------------- weatherboard wall
BOARD = ramp('#07090c', '#0c1014', '#11161c', '#171e25', '#1e2730', '#27323c', '#33404a', '#425058')
row = (yy // 8).astype(int)
ph = rng.uniform(0, 6.3, 30)
g = np.sin(xx * 0.09 + ph[row] * 3 + np.sin(xx * 0.03 + ph[row]) * 2) * 0.5 + (gaussian_filter(rng.random((H, W)), (0.4, 3)) - 0.5) * 1.6
base = 2.4 + g * 0.7 + (yy % 8) * 0.12 - 0.4 + (xx - 60) / 220
ext.img[:] = BOARD[np.clip(np.round(base), 0, 7).astype(int)]; ext.A[:] = True
for k in range(1, 20):
    y = k * 8 + 2
    if y < H:
        ext.blend(rect(0, y, W - 1, y), '#030405', 0.8)
        ext.blend(rect(0, y + 1, W - 1, y + 1), BOARD[6], 0.3)
for _ in range(36):                                                      # wet streaks
    x = rng.integers(0, 200); y0 = rng.integers(10, 120)
    ext.line([(x, y0), (x, y0 + rng.integers(4, 18))], '#0a0e12', 0.35)
for _ in range(5):                                                       # a few mismatched replacement boards
    x0, r = rng.integers(0, 170), rng.integers(2, 15)
    ext.blend(rect(x0, r * 8 + 3, x0 + rng.integers(14, 30), r * 8 + 9), '#2a3038', 0.25)
ext.blend((yy > 120) & (noise2 > 0.1), '#1c2a1e', 0.5)                    # moss low down
ext.blend(ext.A, '#e09048', WARM * 0.38)
# ---------------------------------------------------------------- roof eave with drips
eave = rect(0, 0, W - 1, 9)
SH_ = ramp('#050506', '#0a0a0c', '#111114', '#18181c', '#202026')
ext.img[eave] = SH_[np.clip(np.round(2 + noise[eave] * 0.8 + ((xx[eave] // 6) % 2) * 0.6 - 0.4), 0, 4).astype(int)]
ext.paint(rect(0, 7, W - 1, 10), ramp('#0c0a08', '#16120e', '#201a14', '#2a2218'), bias=0.3, sigma=0.6)   # fascia board
ext.blend(rect(0, 11, W - 1, 12), '#020203', 0.7)
for x in range(4, 200, 9):                                               # hanging drips
    n = rng.integers(1, 4)
    for k in range(n):
        ext.px(x + (k % 2), 11 + k, '#5a6a74', 0.6)
# ---------------------------------------------------------------- porch boards
porch = rect(0, 135, W - 1, H - 1)
PB = ramp('#08070a', '#0e0c0e', '#151214', '#1c1818', '#25201e', '#2e2824')
pb = 2.2 + np.sin(xx * 0.05 + (yy - 135) * 0.9) * 0.4 + (gaussian_filter(rng.random((H, W)), (0.3, 4)) - 0.5) * 1.6 + WARM * 2
ext.img[porch] = PB[np.clip(np.round(pb), 0, 5).astype(int)][porch]
for y in (139, 144):
    ext.blend(porch & (yy == y), '#030304', 0.8)
ext.blend(porch & (yy == 135), '#3a3430', 0.6)
for (cx, cy, rx) in ((104, 146, 12), (30, 143, 8)):                       # puddles catching the warm light
    p = ell(cx, cy, rx, 1.8)
    ext.blend(p, '#1a2228', 0.7); ext.blend(p & ell(cx - 3, cy, 3, 0.8), '#c08048', 0.55)

WOOD = ramp('#0a0806', '#120e0a', '#1a140e', '#241a12', '#2e2216', '#3a2c1c', '#463422')
IRON = ramp('#0a0a0c', '#16161a', '#24242a', '#36363e', '#4a4a54')
# ---------------------------------------------------------------- door frame + step
frame = rect(DX0 - 5, DY0 - 6, DX1 + 5, DY1) & ~rect(DX0, DY0, DX1, DY1)
ext.paint(frame, WOOD, bias=0.2, sigma=1.2, light=1.0)
ext.paint(rect(DX0 - 7, DY0 - 8, DX1 + 7, DY0 - 6), WOOD, bias=0.8, sigma=0.6, light=1.0)     # lintel
ext.blend(rect(DX0 - 1, DY0, DX0 - 1, DY1), '#030202', 0.7); ext.blend(rect(DX1 + 1, DY0, DX1 + 1, DY1), '#030202', 0.7)
ext.paint(rect(DX0 - 9, DY1, DX1 + 9, DY1 + 2), WOOD, bias=0.8, sigma=0.8, light=1.0)
# ---------------------------------------------------------------- front window: frame, sill, shutters
wfr = rect(WX0 - 4, WY0 - 4, WX1 + 4, WY1 + 3) & ~rect(WX0, WY0, WX1, WY1)
ext.paint(wfr, WOOD, bias=0.4, sigma=1.0, light=1.0)
sill = rect(WX0 - 6, WY1 + 3, WX1 + 6, WY1 + 5)
ext.paint(sill, WOOD, bias=1.2, sigma=0.6, light=1.0)
ext.blend(rect(WX0 - 6, WY1 + 6, WX1 + 6, WY1 + 7), '#030202', 0.7)
SHUT = ramp('#0a0d0c', '#101614', '#16201c', '#1e2a24', '#28362e', '#33433a')                 # old green paint
for (x0, x1, skew) in ((WX0 - 13, WX0 - 6, 0), (WX1 + 6, WX1 + 13, 2)):
    sm = poly([(x0, WY0 - 4 + (skew if x0 > WX1 else 0)), (x1, WY0 - 4), (x1, WY1 + 3), (x0, WY1 + 3 + skew)])
    ext.paint(sm, SHUT, bias=0.3, sigma=0.8, light=1.0)
    for y in range(WY0 - 2, WY1 + 2, 3):                                   # louvres
        ext.blend(sm & (yy == y), SHUT[0], 0.7); ext.blend(sm & (yy == y + 1), SHUT[5], 0.3)
    ext.blend(sm & (noise > 1.0), '#3a3026', 0.5)                          # flaking paint
# glass: warm room inside, things on the sill, net + dried fish hanging, muntins, condensation
glass = rect(WX0, WY0, WX1, WY1)
GL = ramp('#2a160c', '#40220f', '#5a3214', '#76441a', '#925822', '#b0702e', '#c88a40')
gb = 5.4 - np.sqrt((xx - 136) ** 2 + (yy - 68) ** 2) / 12 + (gaussian_filter(rng.random((H, W)), (3, 0.5)) - 0.5)
ext.img[glass] = GL[np.clip(np.round(gb), 0, 6).astype(int)][glass]
ext.blend(glass & (yy >= 86), '#1e0e08', 0.75)                             # shelf inside under the window
for (x, h, w) in ((120, 7, 4), (126, 5, 3), (131, 9, 5), (152, 6, 4), (158, 8, 4), (164, 5, 3)):
    jar = rect(x, 86 - h, x + w - 1, 85)
    ext.blend(jar, '#1a100a', 0.85)                                        # jars + bottles in silhouette
    ext.px(x + 1, 86 - h + 2, '#e0a050', 0.7)
for (x, L_) in ((124, 9), (132, 12), (140, 10), (150, 11), (160, 9)):
    y = WY0 + 1
    hang = ell(x, y + 2 + L_ * 0.55, 1.6, L_ * 0.45) | poly([(x - 2, y), (x + 2, y), (x, y + 3)])     # tail up, body hanging
    ext.blend(hang, '#1e1008', 0.8)
for i in range(0, 20, 3):
    ext.line([(WX0, WY0 + i), (WX0 + 20 - i, WY0)], '#3a2010', 0.5)       # net in the top corner
ext.blend(glass & (yy >= WY1 - 6) & ((xx + yy) % 3 == 0), '#8a7a6a', 0.25)  # condensation fogging the bottom
for m in (rect(142, WY0, 143, WY1), rect(WX0, 71, WX1, 72)):              # muntins
    ext.paint(m, WOOD, bias=0.2, sigma=0.5, light=0.6)
below = rect(WX0 - 4, WY1 + 8, WX1 + 4, WY1 + 34)
ext.blend(below, '#e09048', np.clip(1 - (yy - WY1 - 8) / 26, 0, 1) * 0.12 * ((xx + yy) % 2 == 0))   # window light falling on the boards below
# ---------------------------------------------------------------- hanging sign (carved fish, no lettering)
ext.paint(rect(90, 17, 134, 18), IRON, bias=0.5, sigma=0.5)               # bracket arm
ext.line([(90, 18), (96, 24)], IRON[2]); ext.paint(ell(90, 17.5, 1.6, 1.6), IRON, sigma=0.5)
for x in (97, 127):
    for y in range(19, 24):
        ext.px(x, y, IRON[3] if y % 2 else IRON[1])                        # chains
board = poly([(94, 24), (130, 24), (131, 36), (129, 38), (95, 38), (93, 36)])
ext.paint(board, ramp('#1e140c', '#2e2014', '#3e2c1a', '#503822', '#62462a', '#745432'), bias=0.6, sigma=1.0, light=1.0)
ext.blend(board & ~binary_erosion(board), '#0c0805', 0.6)
fish = poly([(99, 31), (104, 27.5), (114, 27), (120, 29), (123, 26), (125, 26.5), (123.5, 31), (125, 35.5), (123, 36), (120, 33), (114, 35), (104, 34.5)])
ext.blend(fish, '#100a06', 0.75)                                          # carved recess
ext.blend(fish & ~binary_erosion(fish) & (yy > 31), '#8a6a40', 0.6)       # lit lower lip of the carving
ext.px(103, 30, '#d8b070'); ext.px(104, 30, '#d8b070', 0.6)                # brass-tack eye
for x in range(107, 118, 3):
    ext.px(x, 31, '#3a2a18', 0.7)
ext.blend(board & (noise > 1.2), '#0c0805', 0.35)                          # weathering
# ---------------------------------------------------------------- wall lantern
ext.line([(LX - 7, LY - 11), (LX, LY - 11), (LX, LY - 7)], '#2a2622')
ext.paint(rect(LX - 4, LY - 7, LX + 4, LY - 6), ramp('#1a1612', '#2e2820', '#4a3e2e'), sigma=0.5)
ext.fill(rect(LX - 3, LY - 5, LX + 3, LY + 5), '#d07a2a')
ext.fill(rect(LX - 2, LY - 4, LX + 2, LY + 4), '#f0b050'); ext.fill(rect(LX - 1, LY - 2, LX + 1, LY + 2), '#ffe08a')
ext.fill(rect(LX - 3, LY - 5, LX - 3, LY + 5), '#2a2016'); ext.fill(rect(LX + 3, LY - 5, LX + 3, LY + 5), '#2a2016')
ext.paint(rect(LX - 4, LY + 5, LX + 4, LY + 6), ramp('#1a1612', '#2e2820', '#4a3e2e'), sigma=0.5)
for r, a in ((8, 0.3), (12, 0.16), (17, 0.08)):
    ring = ell(LX, LY, r, r * 1.1) & ~ell(LX, LY, r - 4, (r - 4) * 1.1) & ~rect(LX - 4, LY - 7, LX + 4, LY + 6) & ((xx + yy) % 2 == 0)
    ext.blend(ring, '#f0a050', a)
# ---------------------------------------------------------------- left wall: floats on a nail, coiled rope, oar
for (cx, cy, col) in ((14, 64, ('#3a120c', '#5a1e12', '#7a2c1a', '#9a4026')), (26, 70, ('#2a2a1e', '#4a4630', '#6a6444', '#8a845a'))):
    ext.line([(20, 46), (cx, cy - 5)], '#4a3e2e', 0.8)
    ext.paint(ell(cx, cy, 4.2, 5.2), ramp(*col), sigma=0.8, light=0.6)
    ext.blend(ell(cx, cy, 4.2, 5.2) & (np.abs(yy - cy) < 0.6), '#0a0806', 0.5)
ext.paint(ell(20, 45.5, 1.2, 1.2), IRON, sigma=0.4)
for r in (6, 4.6, 3.2):                                                  # rope coil on a peg
    ringm = ell(15, 92, r + 1, r * 0.8 + 1) & ~ell(15, 92, r, r * 0.8)
    ext.paint(ringm, ramp('#1e1810', '#30261a', '#4a3a26', '#665034', '#7e6842'), sigma=0.6, light=0.4)
oar_shaft = poly([(31, 48), (33, 48), (26, 118), (24, 118)])
ext.paint(oar_shaft, WOOD, bias=1.0, sigma=0.6, light=0.6)
blade = poly([(22, 116), (28, 116), (29, 134), (26, 136), (20, 134)])
ext.paint(blade, ramp('#14100c', '#221a12', '#30261a', '#3e3222', '#4c3e2a'), bias=0.4, sigma=0.8, light=0.6)
ext.blend(blade & (yy > 128), '#3a1a10', 0.4)                              # worn red paint on the tip
# ---------------------------------------------------------------- porch clutter: crates, lobster pot, barrel
CR = ramp('#0c0a08', '#15110d', '#1e1812', '#282018', '#332a1e', '#3e3326')
for (x0, y0, x1, y1) in ((118, 118, 140, 134), (141, 121, 158, 134), (122, 106, 138, 117)):
    cm = rect(x0, y0, x1, y1)
    ext.paint(cm, CR, bias=0.4, sigma=0.8, light=1.0)
    for y in range(y0 + 3, y1, 4):
        ext.blend(cm & (yy == y), '#050403', 0.7)                          # slats
    ext.blend(cm & ((xx == x0) | (xx == x1)), CR[0], 0.6)
    ext.blend(cm & (yy == y0), CR[5], 0.5)
pot = ell(149, 121, 9, 7) & (yy <= 121)                                    # lobster pot (dome of netting) on the crate
for (x, y) in zip(*np.nonzero(pot.T)):
    if (x + y) % 3 == 0 or x in (141, 149, 157):
        ext.px(x, y, '#5a4a34', 0.85)
ext.line([(140, 121), (158, 121)], '#4a3a28')
barrel = rect(178, 104, 196, 134) & ~((yy < 106) & ((xx < 180) | (xx > 194)))
bx = (xx - 187) / 9.5
ext.paint(barrel, WOOD, bias=0.6 - np.abs(bx) * 1.2, sigma=0.8, light=0.6)
for x in range(180, 196, 3):
    ext.blend(barrel & (xx == x), '#070504', 0.5)                          # staves
for y in (108, 120, 131):
    ext.paint(barrel & (np.abs(yy - y) <= 0.6), IRON, bias=0.5, sigma=0.4)
ext.blend(ell(187, 104.5, 8.5, 1.3), '#0c1418', 0.9)                       # rainwater in the top
ext.blend(ell(184, 104.5, 2.5, 0.6), '#7a8a90', 0.5)
# contact shadows of everything on the porch
for m in (rect(118, 134, 158, 135), rect(178, 134, 196, 135), rect(20, 135, 30, 136)):
    ext.blend(m, '#020202', 0.7)
# ---------------------------------------------------------------- fog low on the left, vignette
ext.blend(ext.A, '#3a4a54', np.clip((yy - 100) / 50, 0, 1) * np.clip(1 - xx / 120, 0, 1) * 0.3)
v = np.sqrt(((xx - 100) / 125) ** 2 + ((yy - 78) / 95) ** 2)
ext.img *= np.clip(1.22 - v * 0.7, 0.35, 1.05)[..., None]

# ---------------------------------------------------------------- the door leaf (closed)
op = rect(DX0, DY0, DX1, DY1)
leaf = Layer()
LEAF = ramp('#0a0705', '#110c08', '#18110c', '#211710', '#2a1e14', '#342519', '#3f2d1e')
lcol = ((xx - DX0) // 9).astype(int)
lb = 2.6 + (gaussian_filter(rng.random((H, W)), (4, 0.5)) - 0.5) * 2 + lcol % 2 * 0.4 + C.WARM * 2.2 - 0.3
leaf.img[op] = LEAF[np.clip(np.round(lb), 0, 6).astype(int)][op]; leaf.A[op] = True
for k in range(1, 5):
    leaf.blend(op & (xx == DX0 + k * 9), '#050302', 0.8)
for (y0, y1) in ((46, 48), (120, 122)):
    leaf.paint(op & rect(DX0 + 1, y0, DX1 - 1, y1), LEAF, bias=1.4, sigma=0.6, light=0.6)
brace = poly([(DX0 + 3, 118), (DX0 + 7, 120), (DX1 - 3, 50), (DX1 - 7, 48)]) & op
leaf.paint(brace, LEAF, bias=1.2, sigma=0.6, light=0.6)
for y in (47, 121):
    leaf.paint(op & rect(DX0, y - 1, DX0 + 20, y + 1), IRON, sigma=0.5)
    leaf.paint(op & ell(DX0 + 20, y, 2, 2), IRON, sigma=0.5)
ringm = ell(DX1 - 7, 88, 3, 3.6) & ~ell(DX1 - 7, 88, 1.8, 2.4)
leaf.paint(ringm, IRON, bias=0.5, sigma=0.5); leaf.paint(ell(DX1 - 7, 84, 1.5, 1.5), IRON, sigma=0.4)
for (x, y) in ((DX0 + 5, 47), (DX0 + 14, 47), (DX0 + 5, 121), (DX0 + 14, 121)):
    leaf.px(x, y, '#5a5a62')
win = ell(64.5, 66, 6.5, 6.5)                                              # porthole in the door
leaf.fill(win, '#c07a30')
leaf.blend(win & ell(62.5, 64, 3.6, 3.6), '#f0b050', 1.0); leaf.blend(win & ell(61.5, 63, 1.5, 1.5), '#ffe08a', 1.0)
leaf.blend(win & (np.abs(xx - 64.5) < 0.6), '#2a1a10', 0.9); leaf.blend(win & (np.abs(yy - 66) < 0.6), '#2a1a10', 0.9)
leaf.paint(ell(64.5, 66, 8, 8) & ~win, IRON, bias=0.6, sigma=0.5)
leaf.blend(op & (yy >= DY1 - 1), '#e09048', 0.6)                           # light leaking under the door
ext.blend(rect(DX0 - 2, DY1 + 1, DX1 + 2, DY1 + 1), '#c07a30', 0.6)

ext.finish('door_exterior', colors=110, outdir=OUT)
leaf.finish('door_leaf_closed', colors=48, outdir=OUT)

# ---------------------------------------------------------------- glimpse through the doorway = the real shop, seen from back here
shop = Image.open('shop/out/shop_background.png').convert('RGBA')
for l in ('shopkeeper', 'shop_counter', 'shop_props'):
    shop.alpha_composite(Image.open(f'shop/out/{l}.png'))
S = 0.42
small = shop.convert('RGB').resize((int(200 * S), int(150 * S)), Image.BOX)          # area-averaged, so it stays clean
small = small.quantize(colors=56, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
sm = np.array(small).astype(float)
ins = np.zeros((H, W, 4))
ox = int(round((DX0 + DX1) / 2 - 128 * S))         # his face centred in the doorway
oy = 58 - int(round(30 * S))
sh, sw = sm.shape[:2]
ins[oy:oy + sh, ox:ox + sw, :3] = sm[:, :, :3] if ox >= 0 else 0
if ox < 0:
    ins[oy:oy + sh, 0:sw + ox, :3] = sm[:, -ox:, :3]
# floor of the shack below the counter, boards running away from you, warm
FL = ramp('#1a0e08', '#26150c', '#341d10', '#432614')
for y in range(oy + sh, DY1 + 1):
    t = (y - (oy + sh)) / max(1, DY1 - (oy + sh))
    for x in range(DX0, DX1 + 1):
        ins[y, x, :3] = FL[min(3, int(t * 3.5))]
        if (x - 64) % max(2, int(3 + t * 6)) == 0:
            ins[y, x, :3] *= 0.7
# whatever lies above the shop crop (ceiling) stays dark wood
ins[DY0:oy, DX0:DX1 + 1, :3] = np.array([26, 14, 8])
m = op
ins[~m] = 0; ins[m, 3] = 255
ins[m, :3] *= 0.92
Image.fromarray(ins.astype(np.uint8), 'RGBA').save(f'{OUT}/native/door_inside_glimpse.png')
Image.fromarray(ins.astype(np.uint8), 'RGBA').resize((800, 600), Image.NEAREST).save(f'{OUT}/door_inside_glimpse.png')

# ---------------------------------------------------------------- swing frames
leaf_im = Image.open(f'{OUT}/native/door_leaf_closed.png').convert('RGBA').crop((DX0, DY0, DX1 + 1, DY1 + 1))
lw, lh = leaf_im.size
ANG = [0, 22, 40, 56, 70, 82]
for i, a in enumerate(ANG):
    t = np.radians(a)
    w = max(2, int(round(lw * np.cos(t))))
    squeeze = int(round(lh * 0.10 * np.sin(t)))
    tile = leaf_im.transform((w, lh), Image.QUAD, data=(0, 0, 0, lh, lw, lh, lw, 0), resample=Image.NEAREST)
    arr = np.array(tile).astype(float)
    for x in range(w):
        cut = int(round(squeeze * x / max(1, w - 1)))
        arr[:cut, x, 3] = 0; arr[lh - cut:, x, 3] = 0
    arr[..., :3] *= (1 - 0.55 * np.sin(t))
    if a > 0:
        arr[:, -1, :3] = arr[:, -1, :3] * 0.4 + np.array([90, 70, 50]) * 0.6 * (arr[:, -1, 3:4] > 0)
    frame = Image.new('RGBA', (W, H))
    frame.alpha_composite(Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA'), (DX0, DY0))
    frame.save(f'{OUT}/native/door_leaf_{i}.png'); frame.resize((W * 4, H * 4), Image.NEAREST).save(f'{OUT}/door_leaf_{i}.png')
for i, a in enumerate(ANG):
    k = np.sin(np.radians(a))
    spill = np.zeros((H, W, 4))
    mm = poly([(DX0, DY1 + 1), (DX1, DY1 + 1), (DX1 + 30 * k, H), (DX0 - 22 * k, H)]) & (yy > DY1)
    fall = np.clip(1 - (yy - DY1) / 20, 0.3, 1)
    spill[mm, :3] = hx('#f0a050'); spill[mm, 3] = (fall[mm] * 120 * k)
    spill[mm & ((xx + yy) % 2 == 0), 3] *= 0.7
    im = Image.fromarray(spill.astype(np.uint8), 'RGBA'); im.save(f'{OUT}/native/door_spill_{i}.png')
    im.resize((W * 4, H * 4), Image.NEAREST).save(f'{OUT}/door_spill_{i}.png')
# ---------------------------------------------------------------- rain falling in front of the shack (4-frame loop)
r2 = np.random.default_rng(11)
drops = [(r2.integers(0, 200), r2.integers(0, 150), r2.integers(3, 7)) for _ in range(70)]
for f in range(4):
    a = np.zeros((H, W, 4))
    for (x, y0, L_) in drops:
        y = (y0 + f * 12) % 150
        for k in range(L_):
            xi, yi = x - k // 3, y + k
            if 0 <= xi < W and 12 <= yi < H:
                a[yi, xi, :3] = hx('#8aa0aa'); a[yi, xi, 3] = 70 + 25 * (k == L_ - 1)
    im = Image.fromarray(a.astype(np.uint8), 'RGBA'); im.save(f'{OUT}/native/rain_{f}.png')
    im.resize((800, 600), Image.NEAREST).save(f'{OUT}/rain_{f}.png')
import json
json.dump({'doorway_native': [DX0, DY0, DX1, DY1], 'zoom_focus_native': [(DX0 + DX1) / 2, 70], 'swing_angles': ANG,
           'window_native': [WX0, WY0, WX1, WY1]}, open(f'{OUT}/door_layout.json', 'w'), indent=2)
print('door ok')
