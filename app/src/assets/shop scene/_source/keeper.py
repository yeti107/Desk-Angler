"""The shopkeeper: big old man leaning on the counter. Own layer, 200x150, transparent."""
import sys
sys.path.insert(0, 'shop')
from common import *

import os
EYES = os.environ.get('EYES', 'open')          # open | half | closed
MOUTH = int(os.environ.get('MOUTH', '0'))      # 0 closed smile | 1 talking | 2 open
NAME = os.environ.get('NAME', 'shopkeeper')
kp = Layer()
SKIN = ramp('#2a1816', '#42251f', '#5c3529', '#784735', '#925a42', '#a86e52', '#bc8464', '#cc9a7a')
HAIR = ramp('#3e3a3a', '#5a5452', '#787068', '#968c82', '#b2a89a', '#ccc4b4', '#e2dccc')
KNIT = ramp('#0e1016', '#151922', '#1d232e', '#27303c', '#323d4a', '#3f4b58', '#4e5a66', '#5e6a74')
APRON = ramp('#120e0c', '#1a1410', '#241c16', '#30251c', '#3e3024', '#4c3a2c')
TAT = '#3a4a5a'
CX = 128

# ---------------------------------------------------------------- torso (behind everything else)
torso = poly([(101, 60), (155, 60), (162, 74), (159, 105), (97, 105), (94, 74)])
kp.paint(torso, KNIT, bias=-0.6, tex=noise * 0.15, sigma=3.0, light=1.0)
# ---------------------------------------------------------------- upper arms (thick, sleeves pushed up)
ARM = [(103, 60), (92, 63), (85, 77), (81, 96), (83, 106), (96, 106), (99, 86), (103, 72)]
armL = poly(ARM)
armR = poly([(2 * CX - x, y) for (x, y) in ARM])
kp.paint(armL, KNIT, bias=0.4, tex=noise * 0.15, sigma=4.0, k=4.5, light=1.2)
kp.paint(armR, KNIT, bias=-0.2, tex=noise * 0.15, sigma=4.0, k=4.5, light=1.2)
# folds where the sleeve bunches toward the elbow
for sgn in (-1, 1):
    for (x0, y0, x1, y1) in ((98, 84, 91, 90), (96, 90, 89, 95), (100, 78, 95, 82)):
        X0, X1 = (x0, x1) if sgn < 0 else (2 * CX - x0, 2 * CX - x1)
        kp.line([(X0, y0), (X1, y1)], KNIT[0], 0.55)
        kp.line([(X0, y0 - 1), (X1, y1 - 1)], KNIT[5], 0.3)
# lantern catches the top of his right shoulder (viewer's left)
kp.blend(armL & ell(97, 64, 7, 4), KNIT[7], 0.35)
# separation: shadow where the arms meet the body
for m_arm, sgn in ((armL, -1), (armR, 1)):
    sep = binary_dilation(m_arm, iterations=1) & torso & ~m_arm
    kp.blend(sep, KNIT[0], 0.75)
    inner = m_arm & ~binary_erosion(m_arm, iterations=2) & binary_dilation(torso, iterations=2)
    kp.blend(inner, KNIT[1], 0.4)
# cable knit: twisted ropes running down the sleeves and either side of the chest
def cables(m, x_centres, slope=0.0):
    for xc in x_centres:
        for y in range(0, H):
            if not m[y].any():
                continue
            x = xc + slope * (y - 60)
            ph = (y % 6)
            off = [-1, 0, 1, 1, 0, -1][ph]
            for dx, a, c in ((off - 1, 0.5, KNIT[1]), (off + 1, 0.45, KNIT[6]), (-off - 1, 0.25, KNIT[1])):
                xi = int(round(x + dx))
                if 0 <= xi < W and m[y, xi]:
                    kp.blend((yy == y) & (xx == xi), c, a)
        # rib grooves either side of each cable
        for side in (-3, 3):
            for y in range(H):
                xi = int(round(xc + slope * (y - 60) + side))
                if 0 <= xi < W and m[y, xi]:
                    kp.blend((yy == y) & (xx == xi), KNIT[0], 0.35)
cables(armL, [93, 88], slope=-0.25)
cables(armR, [163, 168], slope=0.25)
cables(torso, [105, 151])
# purl texture: checker of slightly darker stitches
kp.blend((torso | armL | armR) & ((xx // 1 + yy // 2) % 2 == 0), KNIT[1], 0.12)
# ---------------------------------------------------------------- apron (bib + straps)
bib = poly([(110, 70), (146, 70), (150, 105), (106, 105)])
kp.paint(bib, APRON, bias=0.4, tex=noise * 0.25, sigma=2.0, light=1.0)
for (x0, x1) in ((110, 104), (146, 152)):                  # straps up over the shoulders
    st = poly([(x0, 70), (x0 + (3 if x0 < CX else -3), 70), (x1 + (3 if x0 < CX else -3), 58), (x1, 58)])
    kp.paint(st, APRON, bias=0.2, sigma=0.8, light=1.0)
kp.blend(bib & ~binary_erosion(bib), APRON[0], 0.5)
pocket = rect(116, 86, 140, 98)
kp.blend(pocket & ~binary_erosion(pocket), APRON[0], 0.7)
kp.blend(pocket & (yy == 86), APRON[5], 0.4)
kp.line([(121, 80), (120, 87)], '#b8a070'); kp.px(121, 79, '#3a3632'); kp.px(120, 88, '#2a2018')       # pencil stub in pocket
rag = poly([(131, 83), (137, 82), (138, 87), (132, 88)])
kp.paint(rag, ramp('#3a3a3a', '#5a5654', '#767070', '#8e8884'), sigma=0.6, light=0.8)
# stains + scale glints on the apron
kp.blend(bib & (noise2 > 1.0), '#1a120c', 0.4)
for (x, y) in ((114, 92), (143, 76), (126, 101), (140, 96), (118, 74)):
    kp.px(x, y, '#a8b4b0', 0.6)

# ---------------------------------------------------------------- roll-neck collar
collar = poly([(110, 60), (146, 60), (150, 68), (106, 68)])
kp.paint(collar, KNIT, bias=0.2, sigma=1.2, light=1.0)
for x in range(108, 150, 2):
    kp.blend(collar & (xx == x), KNIT[1], 0.4)

# ---------------------------------------------------------------- head
head = ell(CX, 40, 16, 18.5)
kp.paint(head, SKIN, bias=0.3, tex=noise2 * 0.15, sigma=3.0, light=1.0)
# forehead wrinkles (curved), crown age spots
for (y, a, x0, x1) in ((31, 0.32, -7, 6), (33.5, 0.38, -9, 9)):
    for x in range(CX + x0, CX + x1 + 1):
        yy_ = y + 0.012 * (x - CX) ** 2 + 0.5 * np.sin(x * 0.7)
        kp.px(x, yy_, SKIN[2], a * (1 - abs(x - CX) / 12))
        kp.px(x, yy_ - 1, SKIN[6], a * 0.3)
for (x, y) in ((121, 26), (133, 24), (138, 29), (124, 30)):
    kp.px(x, y, SKIN[3], 0.5)
kp.blend(head & ell(121, 27, 4, 3), SKIN[7], 0.35)                                               # lantern shine on the dome
kp.px(120, 26, '#e8c0a0', 0.7)
# white hair: tufts above and behind the ears, a few wisps across the top
for (x0, sgn) in ((113, -1), (143, 1)):
    tuft = poly([(x0 + sgn * 0.5, 28), (x0 + sgn * 3.5, 29.5), (x0 + sgn * 4.5, 33), (x0 + sgn * 3, 36), (x0 + sgn * 1, 35), (x0, 32)])
    kp.paint(tuft, HAIR, bias=0.3 if sgn < 0 else -0.2, tex=noise * 0.4, sigma=0.9, light=0.8)
    tuft2 = poly([(x0 + sgn * 1, 49), (x0 + sgn * 3.5, 50.5), (x0 + sgn * 2.5, 54), (x0, 52)])
    kp.paint(tuft2, HAIR, bias=-0.3, tex=noise * 0.4, sigma=0.8, light=0.8)
    for k in range(3):
        kp.px(x0 + sgn * (4 + k % 2), 29 + k * 2, HAIR[5], 0.6)
for wisp in ([(122, 23), (125, 21.5), (129, 21.5)], [(126, 22.5), (130, 21), (133, 22)], [(131, 23), (135, 22.5)]):
    kp.line(wisp, HAIR[5], 0.5)

# ears: big old-man ears standing out from the head
EARC = {}
for (ex, sgn) in ((111, -1), (145, 1)):
    ear = poly([(ex - sgn * 1, 37), (ex + sgn * 2.5, 36), (ex + sgn * 4, 39), (ex + sgn * 4, 45), (ex + sgn * 3, 50), (ex + sgn * 0.5, 51),
                (ex - sgn * 1, 48)])
    kp.paint(ear, SKIN, bias=0.2 if sgn < 0 else -0.5, sigma=0.9, light=1.0)
    kp.line([(ex + sgn * 2, 38.5), (ex + sgn * 2.8, 42), (ex + sgn * 2.2, 46)], SKIN[2], 0.7)   # inner fold
    kp.line([(ex + sgn * 1.2, 41), (ex + sgn * 1.4, 44)], SKIN[1], 0.6)                         # ear hole shadow
    kp.px(ex + sgn * 3.2, 39, SKIN[6], 0.5)                                                     # lit rim
    kp.px(ex + sgn * 2, 49.5, '#b06e5a', 0.6)                                                   # lobe
    EARC[sgn] = ear
# spectacles pushed up on the forehead
for sx in (121.5, 134.5):
    rimg = ell(sx, 27.5, 3.8, 2.6) & ~ell(sx, 27.5, 2.7, 1.6)
    kp.blend(rimg, '#3a2a18', 0.95)
    kp.blend(rimg & (yy <= 26) & (xx < sx + 1), '#c89a50', 0.85)                     # top of the wire catches the lantern
    lens = ell(sx, 27.5, 2.7, 1.6)
    kp.blend(lens, '#e8d8b8', 0.35)
    kp.px(sx - 1, 27, '#fff4dc', 0.9); kp.px(sx, 26.5, '#fff4dc', 0.6)
kp.line([(125.3, 26.5), (130.7, 26.5)], '#3a2a18', 0.95)
kp.line([(117.7, 28), (113, 30.5)], '#3a2a18', 0.9); kp.line([(138.3, 28), (143, 30.5)], '#3a2a18', 0.9)
# ---------------------------------------------------------------- face: brows, eyes, nose, cheeks
# deep eye sockets in soft shadow
for ex in (120, 136):
    kp.blend(ell(ex, 40, 5, 2.6), SKIN[2], 0.45)
# eyes (EYES = open | half | closed)
for (ex, sgn) in ((120, -1), (136, 1)):
    if EYES == 'open':
        # kind smiling eyes: lids curve down over a dark iris, lower lid pushed up by the smile -> crescents
        for (dx, dy, c, a) in ((-3, 1, SKIN[1], 0.8), (-2, 0, '#1a100e', 0.95), (-1, -0.4, '#1a100e', 1), (0, -0.5, '#1a100e', 1),
                               (1, -0.4, '#1a100e', 1), (2, 0, '#1a100e', 0.95), (3, 1, SKIN[1], 0.8)):
            kp.px(ex + dx, 40 + dy, c, a)
        kp.px(ex - 1, 41, '#2a1c18'); kp.px(ex, 41, '#3a2a24'); kp.px(ex + 1, 41, '#2a1c18')
        kp.px(ex + (0 if sgn > 0 else -1), 41, '#d8d0c0', 0.9)
        kp.px(ex - 2, 41, '#7a6a5c', 0.6); kp.px(ex + 2, 41, '#7a6a5c', 0.6)
    elif EYES == 'half':
        for dx in range(-3, 4):
            for y in (39, 40):
                kp.px(ex + dx, y, SKIN[4] if y == 40 else SKIN[5])
        for dx in range(-2, 3):
            kp.px(ex + dx, 40.6, '#1a100e', 0.95)
        kp.px(ex - 3, 41, SKIN[1], 0.8); kp.px(ex + 3, 41, SKIN[1], 0.8)
        kp.px(ex - 1, 41, '#2a1c18'); kp.px(ex, 41, '#3a2a24'); kp.px(ex + 1, 41, '#2a1c18')
        kp.px(ex - 2, 41, '#5a4a40', 0.8); kp.px(ex + 2, 41, '#5a4a40', 0.8)
    else:
        # closed: the lid comes down into a soft downward-curved lash line
        for dx in range(-3, 4):
            for y in (39, 40, 41):
                kp.px(ex + dx, y, SKIN[5] if y == 39 else SKIN[4])
        for (dx, dy) in ((-3, 41), (-2, 41.5), (-1, 42), (0, 42), (1, 42), (2, 41.5), (3, 41)):
            kp.px(ex + dx, dy, '#1a100e', 0.95)
    for dx in range(-2, 3):                                                                            # lower lid, lit + plump
        kp.px(ex + dx, 42 if EYES != 'closed' else 42.6, SKIN[5], 0.75 if EYES != 'closed' else 0.5)
    kp.px(ex - 1, 43, SKIN[2], 0.5); kp.px(ex + 1, 43, SKIN[2], 0.5)                                   # soft bag
    ox = ex + sgn * 4
    for (dx, dy) in ((0, -1), (1, -2), (0, 0), (1, 0), (2, 0), (0, 1), (1, 2)):
        kp.px(ox + sgn * dx, 40 + dy, SKIN[2], 0.55)
# huge bushy white eyebrows, drooping at the outer ends
for (ex, sgn) in ((120, -1), (136, 1)):
    brow = poly([(ex - sgn * 4, 35.5), (ex - sgn * 1, 34), (ex + sgn * 3, 34.5), (ex + sgn * 6.5, 36.5), (ex + sgn * 7, 39),
                 (ex + sgn * 4, 37.5), (ex, 37.2), (ex - sgn * 4, 37.5)])
    kp.paint(brow, HAIR, bias=0.6 if sgn < 0 else 0.0, tex=noise * 0.6, sigma=0.8, light=0.6)
    for k in range(5):                                                                                 # stray long hairs
        x = ex + sgn * (k * 1.6 - 1)
        kp.px(x, 33.5 - (k % 2), HAIR[6], 0.55)
    kp.px(ex + sgn * 7.5, 39.5, HAIR[4], 0.7)
# nose: big, round, kindly bulb
bridge = poly([(126, 37), (130, 37), (131.5, 44), (124.5, 44)])
kp.paint(bridge, SKIN, bias=0.4, sigma=1.4, light=1.0)
bulb = ell(CX, 47, 5, 4.2)
kp.paint(bulb, SKIN, bias=0.5, sigma=1.6, light=1.0)
for (wx, sgn) in ((123.5, -1), (132.5, 1)):
    wing = ell(wx, 48.5, 2.2, 2.0)
    kp.paint(wing, SKIN, bias=-0.1 if sgn < 0 else -0.6, sigma=0.8, light=1.0)
kp.blend(bulb, '#b05a48', 0.18)                                                                       # a little ruddy
kp.blend(bulb & (xx >= 130) & ~ell(126.5, 46, 3.5, 3), SKIN[2], 0.5)                                    # shadow side of the bulb
kp.blend(bridge & (xx >= 130), SKIN[2], 0.45)
kp.blend(ell(133.5, 45, 1.6, 3.5) & ~bulb, SKIN[1], 0.35)                                             # cast shadow onto the cheek
kp.px(126, 45, '#e0b090', 0.8); kp.px(127, 44, '#d0a080', 0.6)                                       # highlight
kp.px(125, 50, '#2a1612'); kp.px(126, 50, '#2a1612', 0.7); kp.px(131, 50, '#2a1612'); kp.px(130, 50, '#2a1612', 0.7)
kp.blend(ell(CX, 51.3, 5, 0.9), SKIN[1], 0.5)                                                         # under-nose shadow
# rosy cheek apples pushed up by the smile
for cx_ in (118.5, 137.5):
    kp.blend(ell(cx_, 46, 3.6, 2.6), '#c06a52', 0.22)
    kp.px(cx_ - 1, 45, SKIN[7], 0.45)
# smile lines from the nose wings down into the moustache
kp.line([(121.5, 47), (119.5, 50), (118.5, 53)], SKIN[2], 0.55)
kp.line([(134.5, 47), (136.5, 50), (137.5, 53)], SKIN[2], 0.55)

# weathering: mottled skin, age spots, a few broken veins on the nose, lines under the eyes, temple veins
kp.blend(head & (noise2 > 1.2), SKIN[3], 0.18)
for (x, y) in ((116, 33), (139, 31), (117, 47), (141, 45), (130, 25)):
    kp.px(x, y, SKIN[2], 0.45)
for (x, y) in ((126, 47), (130, 48), (129, 46)):
    kp.px(x, y, '#a04838', 0.35)
for ex in (120, 136):
    kp.line([(ex - 2, 44), (ex + 2, 44.5)], SKIN[2], 0.35)
kp.line([(114, 36), (115, 38), (114, 40)], SKIN[3], 0.35)

# ---------------------------------------------------------------- beard + walrus moustache
beard = poly([(113, 50), (117, 53), (122, 55), (134, 55), (139, 53), (143, 50), (144, 56), (142, 63), (137, 69), (131, 72),
              (125, 72), (119, 69), (114, 63), (112, 56)])
kp.paint(beard, HAIR, bias=0.1, tex=noise * 0.6, sigma=2.0, light=0.9)
# strands: short downward strokes, darker between
for _ in range(70):
    x, y = rng.uniform(113, 143), rng.uniform(55, 71)
    if beard[int(y), int(x)]:
        c = HAIR[1] if rng.random() < 0.5 else HAIR[5]
        kp.line([(x, y), (x + (CX - x) * 0.05, y + 2)], c, 0.35)
# moustache: thick, droops past the corners of the mouth
mous = poly([(CX, 51.5), (133, 51), (138, 52.5), (141, 55), (142, 58), (139.5, 57.5), (136, 56), (131, 55.5), (CX, 56),
             (125, 55.5), (120, 56), (116.5, 57.5), (114, 58), (115, 55), (118, 52.5), (123, 51)])
kp.paint(mous, HAIR, bias=0.8, tex=noise * 0.5, sigma=1.0, light=0.9)
for x in range(116, 141, 2):
    yb = 52 + abs(x - CX) * 0.22
    kp.line([(x, yb), (x + (1 if x > CX else -1), yb + 3)], HAIR[2], 0.4)
kp.px(CX, 52, HAIR[2], 0.6)                                                                          # parting under the nose
# mouth under the moustache (MOUTH = 0 closed smile | 1 talking | 2 open, laughing)
if MOUTH == 0:
    for x in range(125, 132):
        kp.px(x, 57, '#2a1410', 0.9)
    kp.px(124, 56.5, '#2a1410', 0.8); kp.px(132, 56.5, '#2a1410', 0.8)
    for x in range(126, 131):
        kp.px(x, 58, '#9a5a4a', 0.9)
    kp.px(128, 58, '#b87862', 0.9)
    kp.px(127, 59, HAIR[2], 0.5); kp.px(129, 59, HAIR[2], 0.5)
else:
    depth = 2 if MOUTH == 1 else 3
    kp.px(124, 56.5, '#2a1410', 0.8); kp.px(132, 56.5, '#2a1410', 0.8)
    for x in range(125, 132):
        kp.px(x, 57, '#1a0a08')
    for d in range(1, depth):
        for x in range(125 + d, 132 - d + (1 if MOUTH == 2 else 0)):
            kp.px(x, 57 + d, '#1a0a08' if d < depth - 1 or MOUTH == 1 else '#3a1410')
    if MOUTH == 2:
        for x in (127, 128, 129):
            kp.px(x, 57, '#c8bca8', 0.9)                                                            # top teeth under the moustache
    ly = 57 + depth
    for x in range(126, 131):
        kp.px(x, ly, '#9a5a4a', 0.95)
    kp.px(128, ly, '#b87862', 0.95)
    kp.px(127, ly + 1, HAIR[2], 0.5); kp.px(129, ly + 1, HAIR[2], 0.5)

# ---------------------------------------------------------------- pencil tucked behind his left ear (viewer's right)
kp.line([(141, 37), (149, 33)], '#c8a050'); kp.line([(141, 38), (149, 34)], '#8a6a30', 0.8)
kp.px(150, 32.5, '#e8b8a0'); kp.px(140, 38, '#2a2420')

# ---------------------------------------------------------------- the counter cuts him off at the chest
COUNTER_Y = 90
kp.A[yy >= COUNTER_Y + 4] = False                # 4px tucked behind the separate counter layer (room to breathe)
# his body darkens a little just above the counter edge (the counter blocks the lantern's bounce)
kp.blend(kp.A & (yy >= COUNTER_Y - 6), '#0a0606', np.clip((yy - (COUNTER_Y - 6)) / 6, 0, 0.45))
# ---------------------------------------------------------------- finishing light
Aall = kp.A.copy()
edge = Aall & ~binary_erosion(Aall)
kp.blend(edge & (xx > CX + 8) & (yy < 88), '#6a8088', 0.35 + COOL * 0.3)       # cold window rim on his far side
kp.blend(edge & (xx < CX - 8) & (yy < 88), '#f0a860', 0.18)                     # warm rim on the lantern side
kp.blend(Aall & (xx > CX + 10), '#0c0a14', np.clip((xx - CX - 10) / 60, 0, 0.35))  # far side falls into shadow
kp.finish(NAME, colors=96)
print('keeper ok')
