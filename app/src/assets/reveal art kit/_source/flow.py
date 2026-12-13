"""Full-session reveal preview: deal-in, hover glint, reveal -> haul row, NEW seal stamp,
reveal-all ripple (stops on rare+), summary, lantern flicker + dust motes. Screen space 800x600."""
import sys
import numpy as np
from PIL import Image
sys.path.insert(0, 'reveal')
import preview as P
sys.path.insert(0, '.')
import pixfont

K, SH = P.K, P.SH
SW, SHH = 800, 600
PX, PY = 300, 300                # pile centre (left of centre: haul fans on the right)
P.CX, P.CY = PX, PY
L, sprite, put, faded, shadow_of = P.L, P.sprite, P.put, P.faded, P.shadow_of
ease = P.ease_out

GLINT = {c: P.frames_of(SH + f'glint_{c}_native.png', 12) for c in ('rare', 'epic', 'legendary', 'shiny')}
SEAL = L(K + 'seal_new.png')
PIPS = {n: L(K + f'pip_{n}.png') for n in ('common', 'uncommon', 'rare', 'epic', 'legendary', 'shiny', 'new')}
PLAQUE = L(K + 'summary_plaque.png')
BTN = {s: L(K + f'button_reveal_all_{s}.png') for s in ('normal', 'hover', 'pressed')}
LANTERN = [L(K + f'lantern_light_{i}.png').resize((SW, SHH), Image.NEAREST) for i in range(8)]
MOTES = P.frames_of(SH + 'dust_motes_native.png', 9)
BTN_POS = (60, 552)              # centre, screen px (bottom-left, clear of the pile)
RANK = ['common', 'uncommon', 'rare', 'epic', 'legendary']


# ---------------------------------------------------------------- cards in this session
def make_front(rarity, shiny):
    kind = 'fullart' if (shiny and rarity == 'legendary') else 'standard'
    if rarity == 'legendary' and not shiny:
        return P.front('standard', 'legendary', False, 'gw_rising_legendary_70x61.png', (15, 15))
    if kind == 'fullart':
        return P.front('fullart', 'legendary', True, 'shiny_gw_inside_the_jaws_100x140.png', (0, 0))
    return P.front('standard', rarity, shiny, 'minnow_art_layer.png', (0, 0))


SESSION = [  # top of pile first
    dict(rarity='common', shiny=False, new=False),
    dict(rarity='epic', shiny=False, new=True),
    dict(rarity='common', shiny=False, new=False),
    dict(rarity='uncommon', shiny=False, new=True),
    dict(rarity='common', shiny=False, new=False),
    dict(rarity='legendary', shiny=False, new=True),
    dict(rarity='common', shiny=False, new=False),
]
for c in SESSION:
    c['front'] = make_front(c['rarity'], c['shiny'])
    f = c['front'].copy()
    if c['new']:
        f.alpha_composite(SEAL.crop((0, 3, 24, 24)), (76, 0))
    c['front_sealed'] = f


# ---------------------------------------------------------------- state
class State:
    def __init__(self, cards):
        n = len(cards)
        lay = P.messy_layout(n - 1, seed=11)
        self.pile = [dict(card=c, off=[0, 0, 0.0] if i == 0 else list(lay[i - 1])) for i, c in enumerate(cards)]
        self.total = n
        self.haul = []            # dicts: card, x, y, ang, scale
        self.actives = []         # draw dicts produced by running scripts
        self.scripts = []
        self.fx = []              # generators yielding draw callables
        self.shake = 0.0
        self.t = 0
        self.btn = 'normal'
        self.show_btn = False
        self.summary = None       # alpha 0..1
        self.hidden = set()       # ids of pile cards currently animated by a script
        self.frames = []
        self.motes = [dict(x=np.random.uniform(520, 800), y=np.random.uniform(300, 600), v=np.random.uniform(0.15, 0.4),
                           ph=np.random.uniform(0, 6.3), s=np.random.randint(0, 3)) for _ in range(14)]
        self.sparks = P.Sparks(np.random.default_rng(3))


ST = None


def haul_slot(i, n):
    sp = min(34, 210 / max(1, n - 1))
    jit = [(-6, -4), (4, 3), (-2, -2), (6, 5), (0, -5), (-5, 4), (3, -1), (-3, 2)]
    return 540 + i * sp, 300 + jit[i % 8][0], jit[i % 8][1]


# ---------------------------------------------------------------- render
def render():
    s = ST
    img = P.TABLE.copy()
    # ambient: lantern flicker (2 frames per step) + motes drifting up through the light
    img.alpha_composite(LANTERN[(s.t // 2) % 8])
    for m in s.motes:
        m['y'] -= m['v']; m['x'] += np.sin(s.t * 0.05 + m['ph']) * 0.3
        if m['y'] < 280:
            m['y'] = 600; m['x'] = np.random.uniform(520, 800)
        d = np.hypot(m['x'] - 776, (m['y'] - 600) * 1.15)
        b = 1 if d < 160 else 0
        if d < 300:
            put(img, sprite(MOTES[m['s'] * 3 + b], 4, key=('mote', m['s'], b)), m['x'], m['y'])
    # haul row (1x cards)
    for h in s.haul:
        spr = sprite(h['img'], h['scale'], h['ang'], key=('h', id(h['img'])))
        put(img, shadow_of(spr, 0.45), h['x'] + 2, h['y'] + 3)
        put(img, spr, h['x'], h['y'])
    # pile
    for p in reversed(s.pile):
        if id(p) in s.hidden:
            continue
        dx, dy, ang = p['off']
        spr = sprite(P.BACK, 2, ang, 'back')
        put(img, shadow_of(spr), PX + dx + 4, PY + dy + 6)
        put(img, spr, PX + dx, PY + dy)
    # button
    if s.show_btn:
        put(img, sprite(BTN[s.btn], 2, key=('btn', s.btn)), *BTN_POS)
    # summary
    if s.summary is not None:
        draw_summary(img, s.summary)
    # active cards
    for a in s.actives:
        draw_active(img, a)
    # fx
    alive = []
    for g in s.fx:
        try:
            next(g)(img); alive.append(g)
        except StopIteration:
            pass
    s.fx = alive
    s.sparks.draw(img)
    # shake
    if s.shake >= 1:
        amp = int(round(s.shake)) // 2 * 2
        dx = amp * (1 if s.t % 2 else -1); dy = (amp // 2) // 2 * 2 * (1 if (s.t // 2) % 2 else -1)
        out = Image.new('RGBA', (SW, SHH), (8, 6, 6, 255)); out.alpha_composite(img, (dx, dy)); img = out
    s.shake *= 0.7
    if s.shake < 1:
        s.shake = 0
    return img


def draw_active(img, a):
    sc = a['scale']; cx, cy = a['x'], a['y'] - a.get('lift', 0)
    for rn, ra in a.get('rays', []):
        put(img, faded(sprite(P.RAYS[rn][ST.t % 6], sc, key=('ray', rn, ST.t % 6, sc)), ra), cx, cy)
    spr = sprite(a['img'], sc, a.get('ang', 0), key=('a', id(a['img'])))
    lift = a.get('lift', 0)
    put(img, shadow_of(spr, max(0.18, 0.45 - lift / 300)), a['x'] + 4 + lift // 3, a['y'] + 6 + lift // 4)
    for g, ga in a.get('glow', []):
        put(img, faded(sprite(P.GLOW[g], sc, key=('g', g, sc)), ga), cx, cy)
    put(img, spr, cx, cy)
    if a.get('glint') is not None:
        c, f = a['glint']
        put(img, sprite(GLINT[c][f], sc, key=('gl', c, f, sc)), cx, cy)
    if a.get('flash', 0) > 0:
        put(img, faded(sprite(P.FLASH, sc, key=('fl', sc)), a['flash']), cx, cy)
    if a.get('seal') is not None:
        ss = a['seal']        # current seal scale relative to card scale
        sspr = sprite(SEAL, sc * ss, key=('seal', round(sc * ss, 2)))
        # anchor: seal centre at card-native (88, 9)
        put(img, sspr, cx + (88 - 50) * sc, cy + (9 - 70) * sc)


def draw_summary(img, alpha):
    pl = sprite(PLAQUE, 2, key='plaque')
    tmp = Image.new('RGBA', (SW, SHH)); put(tmp, pl, 400, 520)
    x0 = 400 - pl.width // 2; y0 = 520 - pl.height // 2
    counts = {r: sum(1 for c in SESSION if c['rarity'] == r) for r in RANK}
    counts['shiny'] = sum(1 for c in SESSION if c['shiny']); counts['new'] = sum(1 for c in SESSION if c['new'])
    for i, k in enumerate(RANK + ['shiny', 'new']):
        sx = x0 + (12 + i * 24) * 2; sy = y0 + 13 * 2
        put(tmp, sprite(PIPS[k], 2, key=('pip', k)), sx, sy)
        # preview-only digits (the app renders the real text)
        dig = Image.new('RGBA', (12, 5)); arr = np.array(dig)
        txt = str(counts[k])
        canvas = np.zeros((5, 12, 4), np.uint8)
        pixfont_draw(canvas, txt, 0, 0, (226, 210, 170))
        d = Image.fromarray(canvas, 'RGBA').resize((24, 10), Image.NEAREST)
        tmp.alpha_composite(d, (int(sx + 12), int(sy - 5)))
    img.alpha_composite(faded(tmp, alpha))


def pixfont_draw(arr, text, x, y, col):
    for ch in text:
        g = pixfont.G[ch]
        for r, row in enumerate(g):
            for c, v in enumerate(row):
                if v == '1':
                    arr[y + r, x + c, :3] = col; arr[y + r, x + c, 3] = 255
        x += len(g[0]) + 1


def tick(n=1):
    for _ in range(n):
        ST.actives = []
        alive = []
        for sc in ST.scripts:
            try:
                d = next(sc)
                if d:
                    ST.actives.append(d)
                alive.append(sc)
            except StopIteration:
                pass
        ST.scripts = alive
        ST.frames.append(render())
        ST.t += 1


def run_until_idle(extra=0):
    while ST.scripts:
        tick()
    tick(extra)


# ---------------------------------------------------------------- effects
def dust_at_corners(scale, n_corners):
    corners = [(-50, 70, False, False), (50, 70, True, False), (-50, -70, False, True), (50, -70, True, True)][:n_corners]
    for k in range(6):
        def draw(img, k=k):
            for (ox, oy, fx_, fy_) in corners:
                d = P.DUST[k]
                if fx_:
                    d = d.transpose(Image.FLIP_LEFT_RIGHT)
                if fy_:
                    d = d.transpose(Image.FLIP_TOP_BOTTOM)
                put(img, sprite(d, 2, key=('d', k, fx_, fy_)), PX + ox * scale + (14 if fx_ else -14), PY + oy * scale + (6 if fy_ else -6))
        yield draw


def shockwave(delay=0):
    for _ in range(delay):
        yield lambda img: None
    for k in range(6):
        yield (lambda img, k=k: img.alpha_composite(P.SHOCK[k]))


def wax_flecks():
    r = np.random.default_rng(5)
    pts = [dict(x=0, y=0, vx=r.uniform(-3, 3), vy=r.uniform(-3, 1)) for _ in range(7)]
    for k in range(8):
        def draw(img, k=k):
            for p in pts:
                x = PX + (88 - 50) * 3 + p['vx'] * k * 2; y = PY - 40 + (9 - 70) * 3 + p['vy'] * k * 2 + 0.3 * k * k
                img.alpha_composite(Image.new('RGBA', (3, 3), (150, 50, 40, 230 - k * 25)), (int(x), int(y)))
        yield draw


# ---------------------------------------------------------------- scripts (generators yielding draw dicts)
TIERS = P.TIERS


def promote_next():
    """after the top card leaves, the next one shuffles to the centre and straightens (4 frames)"""
    if not ST.pile:
        return
    p = ST.pile[0]; start = list(p['off'])
    def go():
        for k in range(4):
            u = ease((k + 1) / 4)
            p['off'] = [int(start[0] * (1 - u)) // 2 * 2, int(start[1] * (1 - u)) // 2 * 2, round(start[2] * (1 - u), 1)]
            yield None
    ST.scripts.append(go())


def to_haul(card, from_xy, from_scale, frames=6):
    """revealed card glides from the pile to its slot in the haul row, shrinking 2x -> 1x"""
    i = len(ST.haul) + sum(1 for s in ST.scripts if getattr(s, '_haul', False))
    tx, ty, tang = haul_slot(i, ST.total)
    img = card['front_sealed']
    def go():
        for k in range(frames):
            u = ease((k + 1) / frames)
            sc = from_scale + (1 - from_scale) * u
            sc = round(sc * 4) / 4
            yield dict(img=img, scale=sc, x=from_xy[0] + (tx - from_xy[0]) * u, y=from_xy[1] + (ty - from_xy[1]) * u - np.sin(u * np.pi) * 24,
                       ang=tang * u)
        ST.haul.append(dict(img=img, x=tx, y=ty, ang=tang, scale=1))
    g = go(); return g


def hover_script(card, frames=14, glint=None):
    for k in range(frames):
        lift = min(k, 2) * 2
        pulse = 0.65 + 0.35 * np.sin(k / 10 * np.pi * 2)
        d = dict(img=P.BACK, scale=2, x=PX, y=PY, lift=lift, glow=[('hover', pulse)])
        if glint and 2 <= k < 2 + 12:
            d['glint'] = (glint, k - 2)
        yield d


def glint_for(card):
    if card['shiny']:
        return 'shiny'
    return {'epic': 'epic', 'legendary': 'legendary'}.get(card['rarity'])      # rare could be added: GLINT['rare'] exists


def full_reveal(p):
    """the big per-tier reveal from the earlier kit, plus seal stamp, then off to the haul"""
    card = p['card']; tier = 'shiny_legendary' if (card['shiny'] and card['rarity'] == 'legendary') else card['rarity']
    cfg = TIERS.get(tier, TIERS['common'])
    faces = P.face_turn_frames(card['front'])
    glows = [(g, 1.0 if i == 0 else 0.6) for i, g in enumerate(cfg['glow'] or [])]
    rays = [(r, 1.0 if i == 0 else 0.7) for i, r in enumerate(cfg['rays'] or [])]
    ST.hidden.add(id(p))
    base = dict(x=PX, y=PY)
    for s, lf in [(2.25, 10), (2.5, 22), (2.75, 34), (3.0, 40)]:
        yield dict(base, img=P.BACK, scale=s, lift=lf)
    for k in range(cfg['tremble']):
        frac = (k + 1) / (cfg['tremble'] + 1)
        yield dict(base, img=P.BACK, scale=3, lift=40, x=PX + 2 * (-1) ** k, glow=[(g, a * (0.3 + 0.4 * frac)) for g, a in glows],
                   rays=[(r, a * frac) for r, a in rays])
    G = lambda m: [(g, a * m) for g, a in glows]
    for i, f in enumerate(P.FLIP):
        for _ in range(cfg['hold'] if i >= 3 else 1):
            yield dict(base, img=f, scale=3, lift=40, glow=G(0.5), rays=rays)
    yield dict(base, img=P.EDGE, scale=3, lift=40, glow=G(0.5), rays=rays)
    for i, f in enumerate(reversed(faces)):
        last = i == len(faces) - 1
        for _ in range(cfg['hold'] if i <= 1 else 1):
            yield dict(base, img=f, scale=3, lift=40, glow=G(0.5 + 0.12 * i), rays=rays, flash=0.85 if (last and cfg['flash']) else 0)
    for k in range(cfg['flash'] - 1):
        yield dict(base, img=card['front'], scale=3, lift=40, glow=G(1), rays=rays, flash=0.55 - 0.2 * k)
    # hold to read; NEW seal stamps down on the corner
    hold = 6
    seal_seq = [2.2, 1.6, 1.0, 0.9, 1.0] if card['new'] else []
    for k in range(hold + len(seal_seq)):
        d = dict(base, img=card['front'], scale=3, lift=40, glow=G(1), rays=rays)
        j = k - 2
        if card['new'] and j >= 0:
            d['seal'] = seal_seq[j] if j < len(seal_seq) else 1.0
            if j == 2:
                ST.shake = max(ST.shake, 4); ST.fx.append(wax_flecks())
        yield d
    # slam onto the pile (3x -> 2x)
    img_after = card['front_sealed']
    seq = [(2.5, 20), (2.0, 0)] if cfg['shake'] >= 4 else [(2.66, 26), (2.33, 12), (2.0, 0)]
    for s, lf in seq:
        yield dict(base, img=img_after, scale=s, lift=lf, glow=G(1), rays=[(r, a * 0.8) for r, a in rays])
    ST.pile.remove(p); ST.hidden.discard(id(p))
    ST.shake = max(ST.shake, cfg['shake'])
    ST.fx.append(dust_at_corners(2, cfg['puffs']))
    if cfg['sparks']:
        ST.sparks.burst(cfg['sparks'], cfg['cols'], 100, 140)
    for st in [0, 3][:cfg['shock']]:
        ST.fx.append(shockwave(st))
    promote_next()
    settle = 14 if cfg['shake'] >= 4 else 8
    for k in range(settle):
        pulse = 0.75 + 0.25 * np.sin(k / 4.0)
        yield dict(base, img=img_after, scale=2, glow=G(pulse), rays=[(r, a * max(0, 1 - k / 10)) for r, a in rays])
    yield from to_haul(card, (PX, PY), 2)


def quick_reveal(p):
    """reveal-all: no pop, fast 2x flip, straight to the haul (used for commons/uncommons)"""
    card = p['card']; ST.hidden.add(id(p))
    off = list(p['off']); x0, y0 = PX + off[0], PY + off[1]
    faces = P.face_turn_frames(card['front'])
    for lf in (6, 12):
        yield dict(img=P.BACK, scale=2, x=x0, y=y0, lift=lf)
    for f in (P.FLIP[0], P.FLIP[2], P.FLIP[4], P.EDGE, faces[4], faces[2], faces[0]):
        yield dict(img=f, scale=2, x=x0, y=y0, lift=12)
    if card['new']:
        for ss in (1.8, 1.2, 1.0):
            yield dict(img=card['front'], scale=2, x=x0, y=y0, lift=12, seal=ss)
    ST.pile.remove(p); ST.hidden.discard(id(p))
    yield from to_haul(card, (x0, y0 - 12), 2, frames=6)


def reveal_all():
    """ripple: one quick reveal every 3 frames from the top; a rare+ card waits for the pile to clear above it,
    then plays its full reveal before the ripple carries on"""
    while ST.pile:
        p = ST.pile[0]
        if RANK.index(p['card']['rarity']) >= 2 or p['card']['shiny']:
            while any(getattr(s, '_q', False) for s in ST.scripts):
                yield None
            # it's on top now: pull it to centre then do the full show
            promote_wait = 0
            while p['off'] != [0, 0, 0.0] and promote_wait < 6:
                yield None; promote_wait += 1
            p['off'] = [0, 0, 0.0]
            g = full_reveal(p)
            ST.scripts.append(g)
            while g in ST.scripts:
                yield None
            continue
        g = quick_reveal(p); g_wrap = tag(g, '_q')
        ST.scripts.append(g_wrap)
        ST.pile_wait = True
        # wait until this card has left the pile before starting the next
        for _ in range(3):
            yield None
        while p in ST.pile:
            yield None


class tag:
    def __init__(self, g, attr):
        self.g = g; setattr(self, attr, True)

    def __iter__(self):
        return self

    def __next__(self):
        return next(self.g)


# ---------------------------------------------------------------- the session
def session():
    global ST
    ST = State(SESSION)
    cards = ST.pile
    # deal-in: swoop from top-right, deepest card first
    n = len(cards); order = list(reversed(cards))
    start = {id(p): i * 4 for i, p in enumerate(order)}
    for p in cards:
        ST.hidden.add(id(p))
    def dealer(p, delay):
        for _ in range(delay):
            yield None
        dx, dy, ang = p['off']
        for k in range(9):
            u = ease(k / 9)
            yield dict(img=P.BACK, scale=2, x=940 + (PX + dx - 940) * u, y=-220 + (PY + dy + 220) * u - np.sin(u * np.pi) * 50,
                       ang=ang + 38 * (1 - u), lift=0)
        ST.hidden.discard(id(p))
    for p in order:
        ST.scripts.append(dealer(p, start[id(p)]))
    run_until_idle(4)
    ST.show_btn = True
    tick(3)
    # 1) top card (common): hover, click, reveal
    ST.scripts.append(hover_script(cards[0], 8)); run_until_idle()
    ST.scripts.append(full_reveal(ST.pile[0])); run_until_idle(2)
    # 2) epic NEW: hover shows the pink edge glint first
    top = ST.pile[0]
    ST.scripts.append(hover_script(top, 16, glint=glint_for(top['card']))); run_until_idle()
    ST.scripts.append(full_reveal(top)); run_until_idle(3)
    # 3) reveal-all button: hover, press
    ST.btn = 'hover'; tick(4); ST.btn = 'pressed'; tick(2); ST.btn = 'normal'
    ST.scripts.append(reveal_all()); run_until_idle(4)
    ST.show_btn = False
    # 4) summary: haul gathers into a fan in the middle, plaque fades in under it
    n = len(ST.haul)
    start_pos = [(h['x'], h['y'], h['ang']) for h in ST.haul]
    targets = []
    for i in range(n):
        m = (n - 1) / 2; sp = min(62, 520 / max(1, n - 1))
        targets.append((400 + (i - m) * sp, 250 + (i - m) ** 2 * 2.5, (i - m) * 4.5))
    for k in range(10):
        u = ease((k + 1) / 10)
        for h, (sx, sy, sa), (tx, ty, ta) in zip(ST.haul, start_pos, targets):
            h['x'] = sx + (tx - sx) * u; h['y'] = sy + (ty - sy) * u; h['ang'] = round(sa + (ta - sa) * u)
        ST.summary = None if k < 4 else (k - 3) / 6
        tick()
    ST.summary = 1.0
    tick(30)
    return ST.frames


if __name__ == '__main__':
    import os, subprocess
    frames = session()
    print('frames', len(frames))
    os.makedirs('reveal/previews/frames', exist_ok=True)
    for i, f in enumerate(frames):
        f.convert('RGB').save(f'reveal/previews/frames/{i:04d}.png')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '15', '-i', 'reveal/previews/frames/%04d.png',
                    '-vf', 'scale=800:600:flags=neighbor', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p',
                    'reveal/previews/8_full_session.mp4'], check=True)
