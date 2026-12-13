"""Shared helpers for the fish shop scene (200x150 native, shown at 4x)."""
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, binary_erosion, binary_dilation

W, H = 200, 150
SC = 4
yy, xx = np.mgrid[0:H, 0:W].astype(float)
rng = np.random.default_rng(7)
noise = gaussian_filter(rng.random((H, W)), 0.8); noise = (noise - noise.mean()) / noise.std()
noise2 = gaussian_filter(rng.random((H, W)), 2.0); noise2 = (noise2 - noise2.mean()) / noise2.std()

LV = np.array([-0.62, -0.6, 0.5]); LV /= np.linalg.norm(LV)      # key light from the lantern, upper left

# light in the room: warm lantern (hanging upper left of him) + cold window spill on the right
LANT = (66, 24)
d_l = np.sqrt((xx - LANT[0]) ** 2 + ((yy - LANT[1]) * 1.1) ** 2)
WARM = np.clip(1 - d_l / 175, 0, 1) ** 1.1
d_w = np.sqrt((xx - 182) ** 2 + ((yy - 42) * 1.2) ** 2)
COOL = np.clip(1 - d_w / 62, 0, 1) ** 1.5
UNDER = np.zeros((H, W))                       # candle light from below (eerie variant sets this)
LV_UNDER = np.array([-0.3, 0.7, 0.5]); LV_UNDER /= np.linalg.norm(LV_UNDER)


def hx(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def ramp(*hs):
    return np.array([hx(h) for h in hs])


def poly(pts):
    im = Image.new('L', (W, H), 0); ImageDraw.Draw(im).polygon([(float(x), float(y)) for x, y in pts], fill=1)
    return np.array(im, bool)


def ell(cx, cy, rx, ry):
    return ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1


def rect(x0, y0, x1, y1):
    return (xx >= x0) & (xx <= x1) & (yy >= y0) & (yy <= y1)


def shade(m, sigma=2.0, k=3.4, amb=0.1, lv=LV):
    b = gaussian_filter(m.astype(float), sigma)
    gy, gx = np.gradient(b)
    nx, ny, nz = -gx * k * sigma, -gy * k * sigma, np.full_like(b, 0.9)
    d = (nx * lv[0] + ny * lv[1] + nz * lv[2]) / np.sqrt(nx ** 2 + ny ** 2 + nz ** 2)
    return amb + (1 - amb) * np.clip((d + 0.25) / 1.25, 0, 1)


class Layer:
    def __init__(self):
        self.img = np.zeros((H, W, 3)); self.A = np.zeros((H, W), bool)

    def paint(self, m, rp, bias=0.0, tex=0.0, sigma=2.0, k=3.4, light=0.0, under=0.0):
        """light: how strongly the room light map pushes the ramp index (0 = ignore)
        under: blend in light from below (candle), weighted by the UNDER map"""
        import common as C
        s = shade(m, sigma, k)
        if under:
            su = shade(m, sigma, k, lv=C.LV_UNDER)
            u = np.clip(under * C.UNDER, 0, 1)
            s = s * (1 - u) + su * u
        import common as C
        b = bias + tex + light * (C.WARM * 2.2 - 1.0)
        idx = np.clip(np.round(s * (len(rp) - 1) + b), 0, len(rp) - 1).astype(int)
        self.img[m] = rp[idx[m]]; self.A[m] = True

    def fill(self, m, col):
        self.img[m] = hx(col) if isinstance(col, str) else col; self.A[m] = True

    def blend(self, m, col, a):
        c = hx(col) if isinstance(col, str) else np.asarray(col, float)
        a = a[m] if isinstance(a, np.ndarray) else a
        if isinstance(a, np.ndarray):
            a = a[:, None]
        self.img[m] = self.img[m] * (1 - a) + c * a

    def px(self, x, y, col, a=1.0):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < W and 0 <= y < H:
            c = hx(col) if isinstance(col, str) else np.asarray(col, float)
            self.img[y, x] = self.img[y, x] * (1 - a) + c * a if self.A[y, x] else c
            self.A[y, x] = True

    def line(self, pts, col, a=1.0):
        for (x0, y0), (x1, y1) in zip(pts[:-1], pts[1:]):
            n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
            for i in range(n + 1):
                t = i / max(n, 1); self.px(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, col, a)

    def finish(self, name, colors=96, keep_bright=True, outdir='shop/out'):
        import os
        os.makedirs(outdir + '/native', exist_ok=True)
        img = self.img.copy()
        # warm lantern wash over everything in the room (same map on every layer, so they match)
        import common as C
        w = C.WARM[..., None]
        img = img * (1 + w * 0.45) + np.array([255, 140, 50]) * (w ** 1.5) * 0.10
        lum = (img @ np.array([0.3, 0.55, 0.15]))[..., None]
        img = img * 0.88 + lum * 0.12
        img = img * 0.94 + np.array([22, 16, 32]) * 0.06
        img[~self.A] = 0
        np.save(f'shop/raw_{name}.npy', np.dstack([img, self.A.astype(float)]))      # pre-quantise copy, for building frame overlays
        keep = (img.max(axis=2) > 190) if keep_bright else np.zeros((H, W), bool)
        q = np.array(Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).quantize(colors=colors, method=Image.Quantize.MEDIANCUT,
                                                                                     dither=Image.Dither.NONE).convert('RGB'))
        q[keep] = np.clip(img[keep], 0, 255).astype(np.uint8)
        out = Image.fromarray(np.dstack([q, self.A.astype(np.uint8) * 255]), 'RGBA')
        out.save(f'{outdir}/native/{name}.png')
        out.resize((W * SC, H * SC), Image.NEAREST).save(f'{outdir}/{name}.png')
        return out
