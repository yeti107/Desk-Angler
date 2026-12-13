"""Preview of the whole shop entrance + shopkeeper idle/talk, composed exactly as the app will (800x600, 30 fps)."""
import os, sys, subprocess
import numpy as np
from PIL import Image
sys.path.insert(0, '.')
import pixfont

O = 'shop/out/'
FPS = 30
L = lambda p: Image.open(p).convert('RGBA')
JOURNAL = L('menu/journal.png')
D = O + 'door/'
DOOR_EXT, DOOR_IN = L(D + 'door_exterior.png'), L(D + 'door_inside_glimpse.png')
LEAF = [L(D + f'door_leaf_{i}.png') for i in range(6)]
SPILL = [L(D + f'door_spill_{i}.png') for i in range(6)]
DRAIN = [L(D + f'rain_{i}.png') for i in range(4)]
BG, KEEP, COUNTER, PROPS = L(O + 'shop_background.png'), L(O + 'shopkeeper.png'), L(O + 'shop_counter.png'), L(O + 'shop_props.png')
FR = {n: L(O + f'frames/keeper_{n}.png') for n in ('eyes_half', 'eyes_closed', 'mouth_1', 'mouth_2')}
A = O + 'ambient/'
LIGHT = [L(A + f'lantern_light_{i}.png') for i in range(8)]
FLAME = [L(A + f'lantern_flame_{i}.png') for i in range(3)]
RAIN = [L(A + f'window_rain_{i}.png') for i in range(4)]
frames = []


def fade(img, col, a):
    if a <= 0:
        return img
    ov = Image.new('RGBA', img.size, col + (int(255 * min(1, a)),))
    out = img.copy(); out.alpha_composite(ov); return out


DT = {'f': 0}
def door_scene(i):
    im = DOOR_EXT.copy(); im.alpha_composite(DOOR_IN); im.alpha_composite(SPILL[i]); im.alpha_composite(LEAF[i])
    DT['f'] += 1; im.alpha_composite(DRAIN[(DT['f'] // 2) % 4]); return im


def zoom(img, s, cx, cy):
    """scale about (cx, cy) with nearest neighbour (pixel-art safe), keep 800x600"""
    w, h = int(800 / s), int(600 / s)
    x0 = int(np.clip(cx - w / 2, 0, 800 - w)); y0 = int(np.clip(cy - h / 2, 0, 600 - h))
    return img.crop((x0, y0, x0 + w, y0 + h)).resize((800, 600), Image.NEAREST)


T = {'t': 0}


def shop(t, eyes=None, mouth=None, box=None):
    """shop scene at time t (seconds): breathing, lantern flicker, flame, rain, optional face frames + placeholder dialogue"""
    im = BG.copy()
    im.alpha_composite(LIGHT[int(t * 7.5) % 8])
    im.alpha_composite(FLAME[int(t * 10) % 3])
    im.alpha_composite(RAIN[int(t * 6) % 4])
    k = KEEP.copy()
    if eyes:
        k.alpha_composite(FR['eyes_' + eyes])
    if mouth:
        k.alpha_composite(FR['mouth_' + str(mouth)])
    breath = -4 if (t % 3.2) > 1.6 else 0                      # 1 native px up, held, every 3.2 s
    im.alpha_composite(k, (0, breath))
    im.alpha_composite(COUNTER); im.alpha_composite(PROPS)
    if box is not None:
        draw_box(im, *box)
    return im


def draw_box(im, text, choices=None, sel=0):
    """PREVIEW-ONLY placeholder dialogue box (the app draws its own box + text)"""
    arr = np.array(im)
    x0, y0, x1, y1 = 24, 432, 776, 580
    arr[y0:y1, x0:x1, :3] = (arr[y0:y1, x0:x1, :3] * 0.25 + np.array([14, 10, 10]) * 0.75).astype(np.uint8)
    for (a, b) in ((y0, y0 + 4), (y1 - 4, y1)):
        arr[a:b, x0:x1, :3] = (150, 118, 70)
    arr[y0:y1, x0:x0 + 4, :3] = (150, 118, 70); arr[y0:y1, x1 - 4:x1, :3] = (150, 118, 70)
    small = np.zeros((40, 180, 4), np.uint8)
    pixfont.draw(small, text, 2, 2, (226, 212, 180, 255))
    if choices:
        for i, c in enumerate(choices):
            col = (240, 200, 120, 255) if i == sel else (150, 140, 120, 255)
            pixfont.draw(small, ('- ' if i == sel else '  ') + c, 4 + i * 60, 22, col)
    sm = Image.fromarray(small, 'RGBA').resize((720, 160), Image.NEAREST)
    base = Image.fromarray(arr, 'RGBA'); base.alpha_composite(sm, (44, 444)); im.paste(base)


def add(img, n=1):
    for _ in range(n):
        frames.append(img.convert('RGB'))


def ease_in(t):
    return t * t * t


# 1) journal, fade to black
for f in range(int(0.8 * FPS)): add(JOURNAL)
for f in range(int(0.5 * FPS)): add(fade(JOURNAL, (0, 0, 0), (f + 1) / (0.5 * FPS)))
add(Image.new('RGBA', (800, 600), (0, 0, 0, 255)), 6)
# 2) the door fades in out of the dark, rain on the boards
for f in range(int(0.6 * FPS)): add(fade(door_scene(0), (0, 0, 0), 1 - (f + 1) / (0.6 * FPS)))
add(door_scene(0), int(0.5 * FPS))
# 3) door swings open (each leaf frame held 4 frames; slow at the end)
for i, hold in zip(range(6), (3, 3, 4, 4, 5, 6)):
    add(door_scene(i), hold)
add(door_scene(5), int(0.25 * FPS))
# 4) step in: zoom into the doorway while the warm light swallows the screen
cx, cy = 64 * 4, 70 * 4
N = int(0.8 * FPS)
for f in range(N):
    u = ease_in((f + 1) / N)
    add(fade(zoom(door_scene(5), 1 + 2.6 * u, cx, cy), (240, 176, 96), min(1, ((f + 1) / N) * 1.15)))
# 5) the warm light settles into the shop
N = int(0.6 * FPS)
t = 0.0
for f in range(N):
    add(fade(shop(t), (240, 176, 96), 1 - (f + 1) / N)); t += 1 / FPS
# 6) idle: breathing, flicker, a blink
for f in range(int(1.2 * FPS)):
    add(shop(t)); t += 1 / FPS
for e, n in (('half', 2), ('closed', 3), ('half', 2)):
    for _ in range(n):
        add(shop(t, eyes=e)); t += 1 / FPS
for f in range(int(0.5 * FPS)):
    add(shop(t)); t += 1 / FPS
# 7) he talks: text types out, mouth cycles while letters appear, rests on spaces/punctuation
def say(line, after=0.9):
    global t
    cyc = [1, 2, 1, 0]
    shown = ''
    for i, ch in enumerate(line):
        shown += ch
        for k in range(2):                                     # 2 frames per letter (~15 letters/s)
            m = 0 if ch in ' .,!?' else cyc[(i // 2 + k) % 4]
            add(shop(t, mouth=m or None, box=(shown,))); t += 1 / FPS
    for f in range(int(after * FPS)):
        blink = 'closed' if 10 <= f < 13 else None
        add(shop(t, eyes=blink, box=(shown,))); t += 1 / FPS
say("EVENING. CAUGHT ANYTHING GOOD?")
say("LET'S HAVE A LOOK THEN.", after=0.5)
# 8) choices appear
for f in range(int(0.9 * FPS)):
    add(shop(t, box=("WHAT'LL IT BE?", ['SELL FISH', 'LEAVE'], 0))); t += 1 / FPS
for f in range(int(0.6 * FPS)):
    add(shop(t, box=("WHAT'LL IT BE?", ['SELL FISH', 'LEAVE'], 0 if f < 9 else 0))); t += 1 / FPS

os.makedirs('shop/preview_frames', exist_ok=True)
for f in os.listdir('shop/preview_frames'):
    os.remove('shop/preview_frames/' + f)
for i, f in enumerate(frames):
    f.save(f'shop/preview_frames/{i:04d}.png')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', 'shop/preview_frames/%04d.png', '-c:v', 'libx264',
                '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', O + 'shop_entrance_preview.mp4'], check=True)
print('frames', len(frames), 'seconds', len(frames) / FPS)
