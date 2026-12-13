"""Shack interior + counter (back layer) and counter props (front layer)."""
import sys, os
sys.path.insert(0, 'shop')
V = os.environ.get('VARIANT', '')
import common
if V == 'eerie':
    import eerie_light
from common import *
SUF = '_eerie' if V == 'eerie' else ''

bg = Layer()
PLANK = ramp('#0e0807', '#160d0a', '#20140e', '#2c1b12', '#3a2417', '#4a2e1c', '#5c3a22', '#704828', '#865830')

# ---------- back wall: vertical planks lit by the lantern ----------
col = (xx // 11).astype(int)
ph = rng.uniform(0, 6.3, 40); tone = rng.uniform(-0.5, 0.5, 40)
grain = np.sin(yy * 0.12 + np.sin(yy * 0.03 + ph[col]) * 3 + xx * 0.7 + ph[col]) * 0.5
grain += (gaussian_filter(rng.random((H, W)), (3.0, 0.4)) - 0.5) * 2.0
base = 2.2 + tone[col] + grain * 0.7 + (WARM * 6.0 - 1.0)
bg.img[:] = PLANK[np.clip(np.round(base), 0, 8).astype(int)]; bg.A[:] = True
for k in range(1, 19):                                   # plank gaps, lit edge on the left of each board
    x = k * 11
    if x < W:
        bg.blend(rect(x, 0, x, H - 1), '#060404', 0.85)
        bg.blend(rect(x + 1, 0, x + 1, H - 1), PLANK[6], 0.25 * WARM)
# knots + nail pairs at the rail lines
for _ in range(9):
    cx, cy = rng.integers(4, 196), rng.integers(10, 100)
    bg.blend(ell(cx, cy, 1.4, 2.4), PLANK[1], 0.8)
for ry in (16, 62):
    for k in range(18):
        bg.px(k * 11 + 5, ry, '#2a2622'); bg.px(k * 11 + 5, ry - 1, '#5a524a', 0.5 * WARM[ry, k * 11 + 5] + 0.2)
# horizontal rail behind (where shelves hang)
rail = rect(0, 60, W - 1, 63)
bg.paint(rail, PLANK, bias=-0.5, sigma=0.8, light=1.0)
bg.blend(rect(0, 64, W - 1, 64), '#060404', 0.6)

# ---------- ceiling beam ----------
beam = rect(0, 0, W - 1, 7)
bg.paint(beam, PLANK, bias=-1.6, sigma=1.0, light=0.8)
bg.blend(rect(0, 8, W - 1, 9), '#050303', 0.55)
for x in (34, 100, 166):                                 # joists coming toward us
    bg.paint(rect(x - 4, 0, x + 4, 9), PLANK, bias=-1.0, sigma=0.8, light=0.8)

# ---------- window (right), cold foggy night ----------
win = rect(164, 20, 193, 58)
glass = rect(167, 23, 190, 55)
bg.paint(win, PLANK, bias=-0.8, sigma=0.8, light=0.6)
NIGHT = ramp('#0a1014', '#101a22', '#18262f', '#22343e', '#30444e', '#46585e')
fog = 1.6 + (yy - 23) / 32 * 2.0 + noise2 * 0.6
bg.img[glass] = NIGHT[np.clip(np.round(fog), 0, 5).astype(int)][glass]
# a smudge of moon behind fog, dark shapes of distant pilings, rain streaks
bg.blend(glass & ell(174, 30, 4, 4), '#7a8a8c', 0.35)
bg.blend(glass & ell(174, 30, 2, 2), '#a8b4b0', 0.35)
for x0 in (170, 176, 185):
    bg.blend(glass & rect(x0, 44, x0 + 1, 55), '#0a0e12', 0.7)
for _ in range(16):
    x, y = rng.integers(167, 190), rng.integers(23, 50)
    bg.line([(x, y), (x - 1, y + 4)], '#5a6e74', 0.35)
for m in (rect(178, 23, 179, 55), rect(167, 38, 190, 39)):      # muntins
    bg.paint(m, PLANK, bias=-0.6, sigma=0.6, light=0.4)
bg.blend(rect(165, 58, 192, 59), PLANK[5], 0.6)                 # sill
bg.blend(rect(164, 60, 193, 60), '#060404', 0.5)
# cold light spilling onto the wall below and left of the window
bg.blend(~win & (COOL > 0.05), '#4a6068', COOL * 0.35)

# ---------- lantern hanging from the beam ----------
for y in range(8, 15):
    bg.px(LANT[0], y, '#3a3632' if y % 2 else '#56504a')
cap = poly([(61, 15), (71, 15), (69, 13), (63, 13)])
bg.paint(cap, ramp('#1a1612', '#2e2820', '#4a3e2e', '#6a5838'), sigma=0.8)
body = rect(62, 16, 70, 29)
bg.fill(body, '#d8822e')
bg.blend(rect(64, 18, 68, 27), '#f0b050', 1.0)
bg.blend(rect(65, 20, 67, 25), '#ffe08a', 1.0)
for x in (62, 70):
    bg.fill(rect(x, 16, x, 29), '#3a2e20')
bg.fill(rect(62, 22, 70, 22), '#4a3a26')
bg.paint(rect(61, 29, 71, 31), ramp('#1a1612', '#2e2820', '#4a3e2e', '#6a5838'), sigma=0.6)
# bloom: dithered rings round the lantern
for r, a in ((9, 0.5), (13, 0.32), (18, 0.18), (24, 0.08)):
    ring = ell(66, 23, r, r * 1.05) & ~ell(66, 23, r - 4, (r - 4) * 1.05) & ~rect(61, 13, 71, 31)
    bg.blend(ring & ((xx + yy) % 2 == 0), '#f0b060', a)

# ---------- strung dried fish across the back (above his head) ----------
string = [(84, 12), (100, 17), (118, 19), (138, 18), (156, 13)]
bg.line(string, '#6a5a44', 0.8)
FISHC = ramp('#1a1410', '#2c2218', '#40321e', '#584426', '#6e5630', '#86683a')
for i, (fx, fy) in enumerate(((92, 15), (106, 18), (126, 19), (146, 16))):
    L_ = 7 + (i % 2) * 2
    f = poly([(fx, fy + 1), (fx + 2.5, fy + 3), (fx + 2.6, fy + L_ * 0.75), (fx + 1, fy + L_), (fx - 0.6, fy + L_ * 0.75), (fx - 0.5, fy + 3)])
    tail = poly([(fx + 1, fy + L_ - 1), (fx + 3, fy + L_ + 3), (fx - 1, fy + L_ + 3)])
    bg.paint(f | tail, FISHC, sigma=0.8, light=0.8)
    bg.px(fx + 1, fy + 3, '#0a0808')

# ---------- shelves left (bait jars, bottles, tins) ----------
SHELF = PLANK
JAR_TINTS = ['#3e5a3a', '#5a5a2e', '#3a4a52', '#5a3a2e', '#4a5a4a']
def shelf(y, x0, x1):
    bg.paint(rect(x0, y, x1, y + 2), SHELF, bias=0.3, sigma=0.6, light=1.0)
    bg.blend(rect(x0, y + 3, x1, y + 4), '#060404', 0.6)
    for bx in (x0 + 3, x1 - 3):                                     # brackets
        bg.paint(poly([(bx, y + 3), (bx + 2, y + 3), (bx + 2, y + 8)]), SHELF, bias=-0.5, sigma=0.5)
def jar(x, y_base, w, h, tint, lid='#5a5048'):
    m = rect(x, y_base - h, x + w - 1, y_base - 1)
    m &= ~((yy == y_base - h) & ((xx == x) | (xx == x + w - 1)))
    t = hx(tint)
    G = np.array([t * 0.35, t * 0.55, t * 0.8, t, np.minimum(t * 1.3, 255)])
    bg.paint(m, G, sigma=0.8, light=1.0)
    bg.blend(m & (yy < y_base - h + 3), '#1a1a18', 0.4)                   # air gap at the top
    for k in range(rng.integers(1, 3)):                                   # something floating in it
        bg.px(x + rng.integers(1, w - 1), y_base - rng.integers(2, h - 2), '#c8b890', 0.5)
    bg.px(x + 1, y_base - h + 4, '#e0e0d0', 0.6)                          # glint
    bg.paint(rect(x - 1, y_base - h - 2, x + w, y_base - h - 1), ramp('#1e1a16', '#3a322a', lid, '#7a6e60'), sigma=0.5)
shelf(70, 2, 74)
x = 5
for (w, h, t) in ((7, 10, 0), (5, 7, 1), (8, 12, 2), (6, 8, 3), (7, 11, 4), (5, 6, 1), (8, 10, 0)):
    jar(x, 70, w, h, JAR_TINTS[t]); x += w + 2
shelf(94, 2, 64)
x = 5
for i in range(5):                                                       # bottles
    h = rng.integers(11, 15)
    m = rect(x, 94 - h + 4, x + 3, 93) | rect(x + 1, 94 - h, x + 2, 94 - h + 4)
    bg.paint(m, ramp('#0e1410', '#18241a', '#22362a', '#2e4a38', '#4a6a54'), sigma=0.6, light=0.9)
    bg.px(x + 1, 94 - h + 6, '#a8c0b0', 0.5)
    bg.fill(rect(x + 1, 94 - h - 1, x + 2, 94 - h - 1), '#6a5030')
    x += 6
for i in range(3):                                                       # stacked tins
    m = rect(36 + i * 9, 86, 43 + i * 9, 93)
    bg.paint(m, ramp('#1a1614', '#2e2620', '#4a3c2c', '#6a5638', '#8a7448'), sigma=0.6, light=1.0)
    bg.blend(m & (yy == 89), '#6a2a20', 0.6)
m = rect(40, 78, 47, 85); bg.paint(m, ramp('#1a1614', '#2e2620', '#4a3c2c', '#6a5638', '#8a7448'), sigma=0.6, light=1.0)

# ---------- right of him: coiled rope on a peg, net with floats, tackle box on a shelf ----------
for r in (7, 5.5, 4):
    ringm = ell(178, 78, r + 1, r * 0.8 + 1) & ~ell(178, 78, r, r * 0.8)
    bg.paint(ringm, ramp('#1e1810', '#30261a', '#4a3a26', '#665034', '#7e6842'), sigma=0.6, light=0.6)
bg.line([(178, 70), (178, 66)], '#2a2018')
shelf(96, 156, 198)
tb = rect(162, 86, 184, 95)
bg.paint(tb, ramp('#141818', '#1e2828', '#2a3a38', '#3a4e4a', '#4e6460'), sigma=0.8, light=0.6)
bg.fill(rect(171, 88, 175, 89), '#8a7448')
bg.blend(tb & (yy == 90), '#0a0e0e', 0.6)
# net draped in the top-left corner with cork floats
for i in range(0, 34, 3):
    bg.line([(0, 10 + i), (34 - i, 10)], '#3a3228', 0.45)
    bg.line([(0, 10 + i * 0.6), (i, 10 + i * 1.1)], '#3a3228', 0.35)
for (fx, fy) in ((8, 20), (18, 14), (4, 34), (26, 11)):
    bg.paint(ell(fx, fy, 2.2, 1.6), ramp('#3a1e14', '#5a2e1c', '#7a4428', '#9a5c36'), sigma=0.6)

# ---------- the counter ----------
TOP = ramp('#120b08', '#1c110c', '#281810', '#362015', '#452a1a', '#56341f', '#6a4026', '#80502e', '#986238')
top = rect(0, 90, W - 1, 98)
gr = np.sin(xx * 0.08 + yy * 1.7 + np.sin(xx * 0.05) * 2) * 0.6 + (gaussian_filter(rng.random((H, W)), (0.4, 4)) - 0.5) * 1.6
bg.paint(top, TOP, bias=1.2 + gr * 0.7, sigma=0.8, light=1.3)
bg.blend(rect(0, 90, W - 1, 90), TOP[8], 0.6 * WARM + 0.15)              # worn lit back edge
bg.blend(rect(0, 98, W - 1, 99), TOP[7], 0.5 * WARM + 0.1)               # rounded front lip catches light
bg.blend(rect(0, 100, W - 1, 101), '#050303', 0.8)                         # shadow under the lip
# rings, knife scores and a fish-scale smear on the top
for (cx, cy, r) in ((60, 94, 4), (150, 95, 3)):
    bg.blend(top & (np.abs(np.sqrt((xx - cx) ** 2 + ((yy - cy) * 2.2) ** 2) - r) < 0.6), '#140c08', 0.5)
for _ in range(14):
    x0, y0 = rng.integers(0, 200), rng.integers(91, 98)
    bg.line([(x0, y0), (x0 + rng.integers(3, 9), y0 + rng.integers(-1, 2))], '#140c08', 0.45)
# front panel: darker boards, kept plain so a dialogue box can sit on it
FRONT = ramp('#0a0605', '#110a08', '#18100b', '#20150e', '#2a1b12', '#352217')
front = rect(0, 102, W - 1, H - 1)
fcol = (xx // 14).astype(int)
fb = 1.6 + tone[fcol % 40] * 0.6 + (WARM * 3.0 - 1.0) + (gaussian_filter(rng.random((H, W)), (3, 0.4)) - 0.5) * 1.6
bg.img[front] = FRONT[np.clip(np.round(fb), 0, 5).astype(int)][front]
for k in range(1, 15):
    bg.blend(front & (xx == k * 14), '#040202', 0.7)
bg.blend(front & (yy == 116), '#040202', 0.5)                              # rail on the panel
bg.blend(front & (yy == 117), FRONT[5], 0.5)
bg.blend(front, '#000000', np.clip((yy - 102) / 48, 0, 1) * 0.35)          # falls into dark toward us
# vignette over the whole room
v = np.sqrt(((xx - 110) / 130) ** 2 + ((yy - 70) / 100) ** 2)
bg.img *= np.clip(1.15 - v * 0.55, 0.5, 1.1)[..., None]
if V == 'eerie':
    # cobwebs in the window corners and the top-left
    for (cx, cy, sx, sy) in ((167, 23, 1, 1), (190, 23, -1, 1), (0, 9, 1, 1)):
        for k in range(1, 6):
            bg.line([(cx, cy + k * 2), (cx + sx * k * 2, cy)], '#8a8478', 0.22)
        bg.line([(cx, cy), (cx + sx * 9, cy + sy * 9)], '#8a8478', 0.3)
    # a pale eye floating in the second jar
    bg.blend(ell(15.5, 64, 2.2, 2.2), '#c8c4a8', 0.85)
    bg.px(16, 64, '#1a1a14'); bg.px(15, 63, '#ffffff', 0.6)
    # deep scratch marks gouged into the board by the window
    for k in range(4):
        bg.line([(152 + k * 2, 68), (154 + k * 2, 80)], '#0a0605', 0.7)
        bg.line([(153 + k * 2, 68), (155 + k * 2, 80)], '#5a3a22', 0.25)
    # sooty lantern: dim the glass
    bg.blend(rect(62, 16, 70, 29), '#2a1a10', 0.45)
    # heavier dark pressing in from the edges
    v = np.sqrt(((xx - 105) / 115) ** 2 + ((yy - 75) / 90) ** 2)
    bg.img *= np.clip(1.25 - v * 0.75, 0.32, 1.0)[..., None]
bg.finish('shop_background' + SUF, colors=110)

# =================================================================
# props on the counter (separate front layer)
# =================================================================
pr = Layer()
BRASS = ramp('#2a1e10', '#46341a', '#6a5028', '#8e6e38', '#b08c4a', '#d0ae6a')
# brass balance scale, left end
pr.paint(rect(25, 103, 37, 106), BRASS, sigma=0.8, light=1.0)              # base
pr.paint(rect(30, 91, 32, 103), BRASS, sigma=0.6, light=1.0)               # post
pr.paint(rect(17, 90, 45, 91), BRASS, bias=0.3, sigma=0.5, light=1.0)      # beam
pr.paint(ell(31, 90, 2, 2), BRASS, bias=0.5, sigma=0.6)
for (cx, cy) in ((19, 100), (43, 98)):                                      # pans, one lower (weighed down)
    pr.line([(cx - 4, cy), (cx, 91)], '#5a4a30', 0.8); pr.line([(cx + 4, cy), (cx, 91)], '#5a4a30', 0.8)
    pan = ell(cx, cy + 1, 6, 1.8) & (yy >= cy)
    pr.paint(pan, BRASS, sigma=0.6, light=1.0)
# a small fish lying in the low pan
pr.paint(poly([(14, 100), (18, 98.5), (22, 99), (24, 97.5), (24, 100.5), (21, 100), (18, 101)]), ramp('#2a3230', '#3e4a46', '#5a6a62', '#7a8a80', '#a0aea2'),
         sigma=0.5, light=0.8)
pr.px(16, 99, '#0a0a0a')
# brass weights, left of the scale
for i, (wx, h) in enumerate(((3, 4), (8, 3), (12, 2))):
    pr.paint(rect(wx, 107 - h, wx + 3, 106), BRASS, sigma=0.5, light=1.0)
# coin dish between the scale and his elbow
dish = ell(56, 108, 6, 2) & (yy >= 106)
pr.paint(dish, BRASS, bias=-0.3, sigma=0.6, light=1.0)
for (cx, cy) in ((53, 106), (56, 106), (59, 107), (55, 105)):
    pr.paint(ell(cx, cy, 1.6, 0.9), ramp('#5a4420', '#8a6a30', '#c09a48', '#e8c878'), sigma=0.4)
bell = poly([(194, 103), (198, 103), (197.5, 99), (196, 97.5), (194.5, 99)])
pr.paint(bell, BRASS, bias=0.4, sigma=0.5, light=1.0)
pr.paint(rect(193, 104, 199, 105), BRASS, sigma=0.4)
pr.img = np.roll(pr.img, -14, axis=0); pr.A = np.roll(pr.A, -14, axis=0); pr.A[-14:] = False
if V == 'eerie':
    # a candle stub on a chipped saucer, wax run down the sides; the flame lights him from below
    pr.paint(ell(97, 106, 7, 1.8) & (yy >= 105), ramp('#2a2622', '#4a443c', '#6a6256', '#8a8070'), sigma=0.6, light=1.0)
    stub = rect(95, 95, 99, 105)
    pr.paint(stub, ramp('#5a4c38', '#7e6c50', '#a48e6a', '#c8b088', '#e0cca0'), sigma=0.8, light=1.0)
    for (x, y0, n) in ((95, 96, 6), (99, 97, 4), (97, 95, 2)):
        for y in range(y0, y0 + n):
            pr.px(x, y, '#d8c49a', 0.8)
    pr.px(97, 94, '#1a1410'); pr.px(97, 93, '#1a1410')
    flame = {(97, 92): '#fff4c8', (97, 91): '#ffe08a', (97, 90): '#f0b050', (96, 91): '#e08a30', (98, 91): '#e08a30', (97, 89): '#c86a28'}
    for (x, y), c in flame.items():
        pr.px(x, y, c)
    for (x, y) in ((96, 90), (98, 90), (97, 88)):
        pr.px(x, y, '#a85a24', 0.9)
pr.finish('shop_props' + SUF, colors=48)
print('bg ok')
