"""Preview GIFs of the reveal, composed in screen space (800x600) exactly as the app will:
table at 4x, cards at 2x (Hearthstone-ish size), revealed card pops to 3x while it flips."""
import os
import numpy as np
from PIL import Image

K = 'reveal/kit/native/'
SH = 'reveal/kit/sheets/'
SW, SHH = 800, 600
FPS = 15
CARD_SCALE = 2         # cards on the table
REVEAL_SCALE = 3       # card while it flips
CX, CY = 400, 300      # centre of the pile on screen


def L(p):
    return Image.open(p).convert('RGBA')


TABLE = L(K + 'table_backdrop_200x150.png').resize((SW, SHH), Image.NEAREST)
BACK = L(K + 'card_back.png')
FLIP = [L(K + f'flip_back_{i}.png') for i in range(5)]
EDGE = L(K + 'flip_edge.png')
GLOW = {n: L(K + f'glow_{n}.png') for n in ('hover', 'rare', 'epic', 'legendary', 'shiny')}
FLASH = L(K + 'card_flash.png')


def frames_of(p, n):
    im = L(p); w = im.width // n
    return [im.crop((i * w, 0, (i + 1) * w, im.height)) for i in range(n)]


SPARK = {c: frames_of(SH + f'sparkle_{c}_native.png', 6) for c in ('white', 'blue', 'pink', 'gold', 'rainbow')}
DUST = frames_of(SH + 'dust_puff_native.png', 6)
SHOCK = [f.resize((SW, SHH), Image.NEAREST) for f in frames_of(SH + 'shockwave_native.png', 6)]
RAYS = {c: frames_of(SH + f'rays_{c}_native.png', 6) for c in ('gold', 'rainbow')}

_cache = {}


def sprite(img, scale, ang=0.0, key=None):
    """rotate at native resolution (nearest, crisp) then scale up; cached"""
    k = (key or id(img), round(scale, 3), round(ang, 1))
    if k not in _cache:
        im = img.rotate(ang, resample=Image.NEAREST, expand=True) if abs(ang) > 0.05 else img
        _cache[k] = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.NEAREST)
    return _cache[k]


def faded(spr, a):
    if a >= 0.999:
        return spr
    arr = np.array(spr); arr[..., 3] = (arr[..., 3].astype(float) * max(a, 0)).astype(np.uint8)
    return Image.fromarray(arr, 'RGBA')


def shadow_of(spr, alpha=0.45):
    """hard pixel drop-shadow (same as CSS filter: drop-shadow(x y 0 rgba(5,3,4,a)))"""
    arr = np.array(spr); out = np.zeros_like(arr)
    out[..., :3] = (5, 3, 4); out[..., 3] = (arr[..., 3] > 0) * int(255 * alpha)
    return Image.fromarray(out, 'RGBA')


def put(img, spr, cx, cy):
    """paste centred, snapped to the card's pixel grid (2 px)"""
    x = int(round((cx - spr.width / 2) / 2) * 2); y = int(round((cy - spr.height / 2) / 2) * 2)
    img.alpha_composite(spr, (x, y)) if 0 <= x and 0 <= y and x + spr.width <= SW and y + spr.height <= SHH else _paste_clip(img, spr, x, y)


def _paste_clip(img, spr, x, y):
    x0, y0 = max(0, -x), max(0, -y)
    x1, y1 = min(spr.width, SW - x), min(spr.height, SHH - y)
    if x1 > x0 and y1 > y0:
        img.alpha_composite(spr.crop((x0, y0, x1, y1)), (x + x0, y + y0))


def ease_out(t):
    return 1 - (1 - t) ** 3


# ---------- card fronts ----------
def front(kind, rarity, shiny, art, at):
    c = Image.new('RGBA', (100, 140)); c.alpha_composite(L(art), at)
    tag = rarity + ('_shiny' if shiny else '')
    for layer in ('frame', 'banner', 'box'):
        c.alpha_composite(L(f'template/{kind}/native/{layer}_{tag}.png'))
    return c


FRONTS = {
    'common': front('standard', 'common', False, 'minnow_art_layer.png', (0, 0)),
    'rare': front('standard', 'rare', False, 'minnow_art_layer.png', (0, 0)),
    'epic': front('standard', 'epic', False, 'minnow_art_layer.png', (0, 0)),
    'legendary': front('standard', 'legendary', False, 'gw_rising_legendary_70x61.png', (15, 15)),
    'shiny_legendary': front('fullart', 'legendary', True, 'shiny_gw_inside_the_jaws_100x140.png', (0, 0)),
}


def face_turn_frames(fr):
    out = []
    for w, dk in zip([100, 84, 62, 38, 16], [0.0, 0.12, 0.26, 0.4, 0.55]):
        a = np.array(fr.resize((w, 140), Image.NEAREST)).astype(float); a[..., :3] *= (1 - dk)
        c = np.zeros((140, 100, 4)); c[:, (100 - w) // 2:(100 - w) // 2 + w] = a
        out.append(Image.fromarray(c.astype(np.uint8), 'RGBA'))
    return out


# ---------- messy pile ----------
def messy_layout(n_under, seed):
    """offsets (screen px, relative to pile centre) + angle for each card under the top one.
    Most cards sit loosely around the centre; roughly every third one is knocked well out so it pokes from under the stack."""
    r = np.random.default_rng(seed)
    out = []
    for i in range(n_under):
        poke = (i % 3 == 0) or r.random() < 0.3
        if poke:
            a = r.uniform(0, 2 * np.pi)
            dist = r.uniform(46, 84)
            dx, dy = np.cos(a) * dist * 1.2, np.sin(a) * dist * 0.75
            ang = r.uniform(12, 30) * r.choice([-1, 1])
        else:
            dx, dy = r.uniform(-22, 22), r.uniform(-16, 16)
            ang = r.uniform(3, 11) * r.choice([-1, 1])
        out.append((int(dx) // 2 * 2, int(dy) // 2 * 2, round(float(ang), 1)))
    return out


class Scene:
    def __init__(self, n_under, seed=4):
        self.layout = messy_layout(n_under, seed)

    def draw_pile(self, img, upto=None):
        lay = self.layout if upto is None else self.layout[:upto]
        for dx, dy, ang in reversed(lay):          # deepest first
            spr = sprite(BACK, CARD_SCALE, ang, 'back')
            put(img, shadow_of(spr), CX + dx + 4, CY + dy + 6)
            put(img, spr, CX + dx, CY + dy)


# ---------- particles ----------
class Sparks:
    def __init__(self, rng):
        self.p = []; self.r = rng

    def burst(self, n, cols, half_w, half_h, speed=(1.2, 3.6), life=(10, 18)):
        r = self.r
        for _ in range(n):
            t = r.uniform(0, 4); side = int(t); u = t - side
            x, y = [(-half_w + 2 * half_w * u, -half_h), (-half_w + 2 * half_w * u, half_h), (-half_w, -half_h + 2 * half_h * u),
                    (half_w, -half_h + 2 * half_h * u)][side]
            d = np.array([x, y]); d /= np.linalg.norm(d) + 1e-9
            v = d * r.uniform(*speed)
            self.p.append(dict(x=CX + x, y=CY + y, vx=v[0], vy=v[1] - 0.4, age=-int(r.integers(0, 5)), life=int(r.integers(*life)),
                               col=cols[int(r.integers(len(cols)))]))

    def draw(self, img):
        for q in self.p:
            q['age'] += 1
            if q['age'] < 0:
                continue
            q['x'] += q['vx']; q['y'] += q['vy']; q['vx'] *= 0.94; q['vy'] *= 0.94
            if q['age'] < q['life']:
                put(img, sprite(SPARK[q['col']][min(5, int(q['age'] / q['life'] * 6))], 2, key=('sp', q['col'], min(5, int(q['age'] / q['life'] * 6)))),
                    q['x'], q['y'])
        self.p = [q for q in self.p if q['age'] < q['life']]


# ---------- timelines ----------
def deal_in(n_cards, seed=4, tail=6):
    sc = Scene(n_cards - 1, seed)
    targets = [(sc.layout[n_cards - 2 - i] if i < n_cards - 1 else (0, 0, 0.0)) for i in range(n_cards)]   # first dealt = deepest
    start = [i * 4 for i in range(n_cards)]; dur = 9
    frames = []
    for t in range(start[-1] + dur + tail):
        img = TABLE.copy()
        for i in range(n_cards):                     # landed, in deal order (deepest first)
            if t - start[i] >= dur:
                dx, dy, ang = targets[i]
                spr = sprite(BACK, CARD_SCALE, ang, 'back')
                put(img, shadow_of(spr), CX + dx + 4, CY + dy + 6); put(img, spr, CX + dx, CY + dy)
        for i in range(n_cards):                     # in flight
            k = t - start[i]
            if 0 <= k < dur:
                u = ease_out(k / dur); dx, dy, ang = targets[i]
                x = 940 + (CX + dx - 940) * u
                y = -220 + (CY + dy + 220) * u - np.sin(u * np.pi) * 50
                a = ang + 38 * (1 - u)
                spr = sprite(BACK, CARD_SCALE, a, 'back')
                put(img, shadow_of(spr, 0.32), x + 14 * (1 - u) + 4, y + 22 * (1 - u) + 6); put(img, spr, x, y)
        frames.append(img)
    return frames, sc


def hover(sc, n=10):
    frames = []
    for t in range(n):
        lift = min(t, 2) * 2
        pulse = 0.65 + 0.35 * np.sin(t / n * np.pi * 2)
        img = TABLE.copy(); sc.draw_pile(img)
        spr = sprite(BACK, CARD_SCALE, key='back')
        put(img, shadow_of(spr, 0.4), CX + 4 + lift, CY + 6 + lift * 2)
        put(img, faded(sprite(GLOW['hover'], CARD_SCALE, key='gh'), pulse), CX, CY - lift)
        put(img, spr, CX, CY - lift)
        frames.append(img)
    return frames


TIERS = {
    'common':          dict(glow=None, tremble=0, hold=1, rays=None, flash=0, shake=0, sparks=0, cols=[], shock=0, puffs=2),
    'rare':            dict(glow=['rare'], tremble=0, hold=1, rays=None, flash=0, shake=2, sparks=8, cols=['blue', 'white'], shock=0, puffs=2),
    'epic':            dict(glow=['epic'], tremble=0, hold=1, rays=None, flash=1, shake=4, sparks=18, cols=['pink', 'white'], shock=0, puffs=4),
    'legendary':       dict(glow=['legendary'], tremble=4, hold=2, rays=['gold'], flash=2, shake=8, sparks=28, cols=['gold', 'white'], shock=1, puffs=4),
    'shiny_legendary': dict(glow=['shiny', 'legendary'], tremble=6, hold=2, rays=['rainbow', 'gold'], flash=3, shake=10,
                            sparks=42, cols=['rainbow', 'gold', 'white'], shock=2, puffs=4),
}


def reveal(sc, tier, seed=1):
    cfg = TIERS[tier]; fr = FRONTS[tier]; faces = face_turn_frames(fr)
    sparks = Sparks(np.random.default_rng(seed)); frames = []

    def draw(card, scale, lift, glow_a=0.0, rays_a=0.0, flash=0.0, shake=(0, 0), fx=None):
        img = TABLE.copy(); sc.draw_pile(img)
        cy = CY - lift
        if cfg['rays'] and rays_a > 0:
            for j, rn in enumerate(cfg['rays']):
                put(img, faded(sprite(RAYS[rn][len(frames) % 6], scale, key=('ray', rn, len(frames) % 6)), rays_a * (1 if j == 0 else 0.7)), CX, cy)
        spr = sprite(card, scale, key=('c', id(card)))
        put(img, shadow_of(spr, max(0.18, 0.45 - lift / 300)), CX + 4 + lift // 3, CY + 6 + lift // 4)
        if cfg['glow'] and glow_a > 0:
            for j, g in enumerate(cfg['glow']):
                put(img, faded(sprite(GLOW[g], scale, key=('g', g)), glow_a * (1 if j == 0 else 0.6)), CX, cy)
        put(img, spr, CX, cy)
        if flash > 0:
            put(img, faded(sprite(FLASH, scale, key='fl'), flash), CX, cy)
        if fx:
            fx(img)
        if shake != (0, 0):
            out = Image.new('RGBA', (SW, SHH), (8, 6, 6, 255)); out.alpha_composite(img, shake); img = out
        frames.append(img)

    # 1) lift + pop up towards the viewer (2x -> 3x)
    steps = [(2.25, 10), (2.5, 22), (2.75, 34), (3.0, 40)]
    for s, lf in steps:
        draw(BACK, s, lf)
    S, LIFT = REVEAL_SCALE, 40
    # 2) anticipation (legendary+): tremble, rays and glow bloom
    for k in range(cfg['tremble']):
        frac = (k + 1) / (cfg['tremble'] + 1)
        draw(BACK, S, LIFT, glow_a=0.3 + 0.4 * frac, rays_a=frac)
        frames[-1] = Image.fromarray(np.roll(np.array(frames[-1]), 2 * (-1) ** k, axis=1))
    ga = 0.5 if cfg['glow'] else 0; ra = 1.0 if cfg['rays'] else 0
    # 3) flip
    for i, f in enumerate(FLIP):
        for _ in range(cfg['hold'] if i >= 3 else 1):
            draw(f, S, LIFT, ga, ra)
    draw(EDGE, S, LIFT, ga, ra)
    for i, f in enumerate(reversed(faces)):
        last = i == len(faces) - 1
        for _ in range(cfg['hold'] if i <= 1 else 1):
            draw(f, S, LIFT, ga + 0.12 * i, ra, flash=0.85 if (last and cfg['flash']) else 0)
    for k in range(cfg['flash'] - 1):
        draw(fr, S, LIFT, 1.0, ra, flash=0.55 - 0.2 * k)
    # a beat to read the card at full size
    for k in range(5):
        draw(fr, S, LIFT, 1.0 if cfg['glow'] else 0, ra)
    # 4) slam back down onto the pile (3x -> 2x)
    for s, lf in ([(2.5, 20), (2.0, 0)] if cfg['shake'] >= 4 else [(2.66, 26), (2.33, 12), (2.0, 0)]):
        draw(fr, s, lf, 1.0 if cfg['glow'] else 0, ra * 0.8)
    if cfg['sparks']:
        sparks.burst(cfg['sparks'], cfg['cols'], 100, 140)
    shock_t = [0, 3][:cfg['shock']]
    corners = [(-100, 140, False, False), (100, 140, True, False), (-100, -140, False, True), (100, -140, True, True)][:cfg['puffs']]
    for k in range(24):
        amp = cfg['shake'] * max(0, 1 - k / 6)
        shake = (int(round(amp * (-1) ** k)) // 2 * 2, int(round(amp * 0.5 * (-1) ** (k // 2))) // 2 * 2) if amp >= 1 else (0, 0)

        def fx(img, k=k):
            if k < 6:
                for (ox, oy, fx_, fy_) in corners:
                    d = DUST[k]
                    if fx_:
                        d = d.transpose(Image.FLIP_LEFT_RIGHT)
                    if fy_:
                        d = d.transpose(Image.FLIP_TOP_BOTTOM)
                    put(img, sprite(d, 2, key=('d', k, fx_, fy_)), CX + ox + (14 if fx_ else -14), CY + oy + (-6 if not fy_ else 6))
            for st in shock_t:
                if 0 <= k - st < 6:
                    img.alpha_composite(SHOCK[k - st])
            if tier == 'shiny_legendary' and k % 4 == 0 and k < 18:
                sparks.burst(4, ['rainbow', 'gold'], 100, 140, speed=(0.4, 1.2), life=(8, 12))
            sparks.draw(img)
        pulse = 0.75 + 0.25 * np.sin(k / 4.0)
        draw(fr, 2.0, 0, pulse if cfg['glow'] else 0, max(0.0, 1 - k / 14) * ra, shake=shake, fx=fx)
    return frames


def write_gif(frames, name):
    q = [f.convert('RGB').quantize(colors=255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE) for f in frames]
    d = [int(1000 / FPS)] * len(q); d[-1] = 900
    q[0].save(name, save_all=True, append_images=q[1:], duration=d, loop=0, disposal=2)


if __name__ == '__main__':
    os.makedirs('reveal/previews', exist_ok=True)
    for f in os.listdir('reveal/previews'):
        os.remove('reveal/previews/' + f)
    f8, sc8 = deal_in(8, seed=4)
    write_gif(f8 + hover(sc8), 'reveal/previews/1_deal_in_8_cards_then_hover.gif')
    f2, sc2 = deal_in(2, seed=7)
    write_gif(f2 + hover(sc2), 'reveal/previews/2_deal_in_2_cards_then_hover.gif')
    for i, tier in enumerate(['common', 'rare', 'epic', 'legendary', 'shiny_legendary']):
        sc = Scene(6, seed=4)
        write_gif(hover(sc, 6) + reveal(sc, tier), f'reveal/previews/{i + 3}_reveal_{tier}.gif')
    # stills for checking
    a = f8[-1]; b = f2[-1]
    s = Image.new('RGB', (1600, 600)); s.paste(a.convert('RGB'), (0, 0)); s.paste(b.convert('RGB'), (800, 0)); s.save('piles.png')
    print('previews done')
