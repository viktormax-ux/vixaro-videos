"""Motion graphics for "Първите 10 клиента" reel.

- void_frame(i): the 'inside the phone' void where a long generic message types
  itself, reshapes into one short personal sentence, and folds into a paper airplane.
- counter_layer(value, ...): the glowing customer counter used in the montage.
All functions return float32 RGB images in 0..1 (and alpha where relevant), 1080x1920.
"""
import math
import os
import random

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H = 1080, 1920
FONT_DIR = os.environ.get("FONT_DIR", os.path.join(os.path.dirname(__file__), "fonts"))
SERIF = os.path.join(FONT_DIR, "CormorantGaramond[wght].ttf")
SERIF_IT = os.path.join(FONT_DIR, "CormorantGaramond-Italic[wght].ttf")
SANS = os.path.join(FONT_DIR, "Manrope[wght].ttf")

LONG_TEXT = ("Уважаеми клиенти! Възползвайте се от нашите невероятни "
             "намаления на целия асортимент. Големи отстъпки само тази "
             "седмица. Посетете ни още днес!")
SHORT_TEXT = "Мария, сетих се за теб."

E_FRAMES = 90  # 3.75 s at 24 fps


def font(path, size, var=None):
    f = ImageFont.truetype(path, size)
    if var:
        f.set_variation_by_name(var)
    return f


def ease_io(u):
    u = min(max(u, 0.0), 1.0)
    return u * u * (3 - 2 * u)


def ease_out(u):
    u = min(max(u, 0.0), 1.0)
    return 1 - (1 - u) ** 3


def ease_in(u):
    u = min(max(u, 0.0), 1.0)
    return u ** 3


# ---------------------------------------------------------------- layout
def layout_block(text, fnt, max_w, x0, line_h):
    """Greedy word wrap; returns list of (char, x, y_baseline) and block height."""
    words = text.split(" ")
    lines, cur = [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if fnt.getlength(t) <= max_w:
            cur = t
        else:
            lines.append(cur)
            cur = w
    lines.append(cur)
    out = []
    for li, line in enumerate(lines):
        for ci, ch in enumerate(line):
            x = x0 + fnt.getlength(line[:ci])
            out.append((ch, x, li * line_h))
        if li < len(lines) - 1:
            out.append((" ", x0 + fnt.getlength(line), li * line_h))
    return out, len(lines) * line_h


def layout_center_line(text, fnt, cy):
    tw = fnt.getlength(text)
    x0 = (W - tw) / 2
    return [(ch, x0 + fnt.getlength(text[:i]), cy) for i, ch in enumerate(text)]


_glyph_cache = {}


def glyph(ch, path, size, var):
    key = (ch, path, size, var)
    if key not in _glyph_cache:
        f = font(path, size, var)
        asc, desc = f.getmetrics()
        w = max(1, int(math.ceil(f.getlength(ch))) + 8)
        h = asc + desc + 8
        im = Image.new("L", (w, h), 0)
        ImageDraw.Draw(im).text((4, 4), ch, font=f, fill=255)
        _glyph_cache[key] = (np.asarray(im, dtype=np.float32) / 255.0, asc + 4)
    return _glyph_cache[key]


def paste_glyph(canvas, g, x, y_base, asc, alpha, scale=1.0):
    """Additively paste a glyph mask (float) at x, baseline y with alpha."""
    if alpha <= 0.002:
        return
    if abs(scale - 1.0) > 1e-3:
        g = cv2.resize(g, (max(1, int(g.shape[1] * scale)), max(1, int(g.shape[0] * scale))),
                       interpolation=cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC)
        asc = asc * scale
    x0, y0 = int(round(x - 4 * scale)), int(round(y_base - asc))
    h, w = g.shape
    xa, ya = max(0, x0), max(0, y0)
    xb, yb = min(W, x0 + w), min(H, y0 + h)
    if xb <= xa or yb <= ya:
        return
    sub = g[ya - y0:yb - y0, xa - x0:xb - x0]
    canvas[ya:yb, xa:xb] = np.maximum(canvas[ya:yb, xa:xb], sub * alpha)


# ---------------------------------------------------------------- void scene
class Void:
    def __init__(self, seed=7, n=E_FRAMES, type=(4, 28), morph=(35, 53), fold=(70, 77)):
        self.n, self.k_type, self.k_morph, self.k_fold = n, type, morph, fold
        rnd = random.Random(seed)
        self.small = 50
        self.big = 94
        f_small = font(SANS, self.small, "Regular")
        f_big = font(SERIF_IT, self.big, "Medium Italic")
        block, bh = layout_block(LONG_TEXT, f_small, 900, 90, int(self.small * 1.45))
        top = H * 0.40 - bh / 2
        self.long = [(c, x, y + top + self.small) for c, x, y in block]
        self.short = layout_center_line(SHORT_TEXT, f_big, H * 0.47)
        # map each short char to a long char (case-insensitive), consume each source once
        used = set()
        self.mapping = []
        for ch, _, _ in self.short:
            if ch == " ":
                self.mapping.append(None)
                continue
            cands = [i for i, (c, _, _) in enumerate(self.long)
                     if c.lower() == ch.lower() and i not in used]
            if cands:
                i = rnd.choice(cands)
                used.add(i)
                self.mapping.append(i)
            else:
                self.mapping.append(-1)  # spawn from glow
        self.used = used
        # dissolve directions for unused glyphs
        self.drift = {i: (rnd.uniform(-60, 60), rnd.uniform(-120, -20), rnd.uniform(0, 0.35))
                      for i in range(len(self.long))}
        # dust particles
        self.dust = [(rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(1.0, 4.5),
                      rnd.uniform(-8, 8), rnd.uniform(-14, -2), rnd.uniform(0.15, 0.6))
                     for _ in range(70)]
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        r = np.sqrt(((xx - W / 2) / (W * 0.75)) ** 2 + ((yy - H * 0.45) / (H * 0.55)) ** 2)
        glow = np.clip(1 - r, 0, 1) ** 2
        self.bg = np.stack([0.010 + 0.020 * glow, 0.020 + 0.050 * glow, 0.026 + 0.060 * glow], -1)

    # -- paper airplane (stylised dart seen from above / three-quarter)
    @staticmethod
    def plane_polys(cx, cy, s, rot):
        pts = {
            "nose": (1.0, 0.0), "lt": (-0.78, -0.46), "rt": (-0.70, 0.36),
            "cb": (-0.80, -0.03), "kb": (-0.66, 0.16),
        }
        c, sn = math.cos(rot), math.sin(rot)

        def P(k):
            x, y = pts[k]
            return (cx + s * (x * c - y * sn), cy + s * (x * sn + y * c))
        polys = [
            ([P("nose"), P("cb"), P("kb")], 0.38),   # keel, in shadow
            ([P("nose"), P("cb"), P("rt")], 0.72),   # far wing
            ([P("nose"), P("lt"), P("cb")], 1.00),   # near wing, lit
        ]
        crease = (P("nose"), P("cb"))
        return polys, crease

    def render(self, i):
        """Return float32 RGB frame for void frame index i (0..self.n-1)."""
        t = i / 24.0
        img = self.bg.copy()
        text = np.zeros((H, W), np.float32)
        warm = np.zeros((H, W), np.float32)  # warm-tinted layer
        lines = np.zeros((H, W), np.float32)

        # slow camera drift: everything scales about centre
        drift = 1.0 + 0.035 * (i / self.n)

        def D(x, y):
            return (W / 2 + (x - W / 2) * drift, H * 0.45 + (y - H * 0.45) * drift)

        # dust
        dl = np.zeros((H, W), np.float32)
        for (x, y, rr, vx, vy, a) in self.dust:
            px, py = D((x + vx * t) % W, (y + vy * t) % H)
            cv2.circle(dl, (int(px), int(py)), int(rr), a * 0.35, -1, cv2.LINE_AA)
        dl = cv2.GaussianBlur(dl, (0, 0), 1.6)

        n = len(self.long)
        TYPE_START, TYPE_END = self.k_type
        MORPH_START, MORPH_END = self.k_morph
        FOLD_START, FOLD_END = self.k_fold
        fly_len = max(8, self.n - FOLD_START - 9)
        typed = int(np.clip((i - TYPE_START) / (TYPE_END - TYPE_START), 0, 1) * n)

        # ---- long generic text (typing, then dim, then dissolve)
        if i < MORPH_END + 4:
            dim = 1.0 - 0.45 * ease_io((i - TYPE_END) / 8) if i > TYPE_END else 1.0
            for k in range(min(typed, n)):
                ch, x, y = self.long[k]
                if ch == " ":
                    continue
                g, asc = glyph(ch, SANS, self.small, "Regular")
                if k in self.used and i >= MORPH_START:
                    continue  # drawn by the morph below
                a = dim
                dx = dy = 0.0
                if i >= MORPH_START:
                    ddx, ddy, delay = self.drift[k]
                    u = ease_in((i - MORPH_START) / 14 - delay)
                    a *= (1 - u)
                    dx, dy = ddx * u, ddy * u
                # freshly typed chars flash brighter
                if k > typed - 4 and i < TYPE_END + 2:
                    a = min(1.0, a * 1.25)
                px, py = D(x + dx, y + dy)
                paste_glyph(text, g, px, py, asc, a, drift)
            # blinking cursor
            if TYPE_START <= i < MORPH_START and (i // 6) % 2 == 0:
                k = min(typed, n - 1)
                _, x, y = self.long[k]
                x = x + (glyph(self.long[k][0], SANS, self.small, "Regular")[0].shape[1] - 8
                         if typed >= n else 0)
                px, py = D(x + 2, y)
                cv2.line(lines, (int(px), int(py - self.small * 0.8)), (int(px), int(py + 6)), 0.9, 3,
                         cv2.LINE_AA)

        # ---- morph to short personal sentence
        if MORPH_START <= i < FOLD_END:
            u_all = (i - MORPH_START) / (MORPH_END - MORPH_START)
            fold_u = ease_in((i - FOLD_START) / (FOLD_END - FOLD_START)) if i >= FOLD_START else 0.0
            for j, (ch, tx, ty) in enumerate(self.short):
                src = self.mapping[j]
                if src is None:
                    continue
                stagger = j / len(self.short) * 0.35
                u = ease_io((u_all - stagger) / 0.65)
                if src >= 0:
                    _, sx, sy = self.long[src]
                else:
                    sx, sy = W / 2 + (j - len(self.short) / 2) * 14, H * 0.47
                x = sx + (tx - sx) * u
                y = sy + (ty - sy) * u - math.sin(u * math.pi) * 70
                # fold: collapse towards centre
                if fold_u > 0:
                    x = x + (W / 2 - x) * fold_u
                    y = y + (H * 0.47 - y) * fold_u
                gs, ascs = glyph(ch, SANS, self.small, "Regular")
                gb, ascb = glyph(ch, SERIF_IT, self.big, "Medium Italic")
                px, py = D(x, y)
                a_src = (1 - u) * (1.0 if src >= 0 else 0.0)
                a_dst = u * (1 - fold_u)
                sc_s = (1 + u * (self.big / self.small - 1) * 0.6) * drift
                sc_b = (self.small / self.big + (1 - self.small / self.big) * u) * drift * (1 - 0.7 * fold_u)
                paste_glyph(text, gs, px, py, asc=ascs, alpha=a_src * 0.6, scale=sc_s)
                paste_glyph(warm, gb, px, py, asc=ascb, alpha=a_dst, scale=sc_b)

        # ---- paper airplane
        plane = np.zeros((H, W), np.float32)
        if i >= FOLD_START + 4:  # plane emerges as the sentence collapses
            v = (i - FOLD_START - 4)
            grow = ease_out(v / 5)
            fly = min(1.0, max(0, v - 4) / fly_len) ** 2
            cx = W / 2 + fly * 620
            cy = H * 0.47 - fly * 760 + math.sin(fly * math.pi) * 60
            s = (40 + 150 * grow) * (1 - 0.65 * fly)
            rot = -0.35 - 0.25 * fly
            polys, crease = self.plane_polys(cx, cy, s, rot)
            for poly, shade in polys:
                pts_ = np.array(poly, np.float32) * 16
                cv2.fillPoly(plane, [pts_.astype(np.int32)], shade, cv2.LINE_AA, shift=4)
            (ax, ay), (bx, by) = crease
            cv2.line(plane, (int(ax * 16), int(ay * 16)), (int(bx * 16), int(by * 16)), 0.30,
                     max(1, int(s / 60)), cv2.LINE_AA, shift=4)
            # trail
            if fly > 0:
                for k in range(1, 7):
                    fk = max(0.0, fly - k * 0.06)
                    tx = W / 2 + fk * 620
                    ty = H * 0.47 - fk * 760 + math.sin(fk * math.pi) * 60
                    cv2.circle(lines, (int(tx), int(ty)), 3, 0.25 * (1 - k / 7), -1, cv2.LINE_AA)

        # ---- compose with glow
        cold = np.array([0.86, 0.95, 1.0], np.float32)
        hot = np.array([1.0, 0.86, 0.62], np.float32)
        warm_amt = np.clip((i - MORPH_END) / 6, 0, 1)
        short_col = cold * (1 - warm_amt) + hot * warm_amt

        def glow(m, s1, s2):
            small = cv2.resize(m, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
            g1 = cv2.GaussianBlur(m, (0, 0), s1)
            g2 = cv2.resize(cv2.GaussianBlur(small, (0, 0), s2 / 4), (W, H))
            return g1, g2

        g1, g2 = glow(text + lines, 5, 36)
        img += (text + lines)[..., None] * cold * 1.0 + g1[..., None] * cold * 0.8 + g2[..., None] * np.array(
            [0.25, 0.55, 0.7]) * 0.9
        w1, w2 = glow(warm, 6, 42)
        pulse = 1.0 + 0.6 * math.exp(-((i - MORPH_END - 3) / 4.0) ** 2)
        img += warm[..., None] * short_col + (w1[..., None] * 0.7 + w2[..., None] * 1.1) * short_col * pulse
        p1, p2 = glow(plane, 6, 50)
        img = img * (1 - np.clip(plane, 0, 1)[..., None]) + plane[..., None] * np.array([1.0, 0.97, 0.92]) + (p1[..., None] * 0.25 + p2[..., None] * 0.9) * hot
        img += dl[..., None] * np.array([0.55, 0.75, 0.8])

        # entry: white screen fades into the void
        if i < 7:
            a = 1 - ease_out(i / 7)
            img = img * (1 - a) + np.array([0.93, 0.98, 1.0], np.float32) * a
        # exit flash into the rooftops shot
        if i >= self.n - 3:
            a = [0.3, 0.65, 0.95][i - (self.n - 3)]
            img = img * (1 - a) + np.array([1.0, 0.95, 0.86], np.float32) * a
        return np.clip(img, 0, 1.4)


# ---------------------------------------------------------------- counter
class Counter:
    def __init__(self):
        self.fnum = font(SANS, 128, "Light")
        self.flab = font(SANS, 27, "SemiBold")
        self.cache = {}

    def layer(self, value):
        """RGBA-ish float mask (H, W) for a number plus label, right aligned."""
        if value in self.cache:
            return self.cache[value]
        im = Image.new("L", (W, H), 0)
        d = ImageDraw.Draw(im)
        right = W - 78
        s = str(value)
        tw = self.fnum.getlength(s)
        d.text((right - tw, 250), s, font=self.fnum, fill=255)
        lab = "КЛИЕНТ" if value == 1 else "КЛИЕНТА"
        spaced = " ".join(lab)
        lw = self.flab.getlength(spaced)
        d.text((right - lw, 425), spaced, font=self.flab, fill=225)
        m = np.asarray(im, np.float32) / 255.0
        self.cache[value] = m
        return m


def composite_counter(img, ctr, value, since, alpha):
    """Add glowing counter to img (float RGB). `since` = frames since value change."""
    if alpha <= 0.002 or value < 1:
        return img
    m = ctr.layer(value)
    # roll-in: new number slides up 30px and fades in over 4 frames
    u = ease_out(min(1.0, since / 4.0))
    shift = int((1 - u) * 30)
    if shift:
        m = np.roll(m, shift, axis=0)
    a = alpha * (0.35 + 0.65 * u)
    col = np.array([1.0, 0.88, 0.66], np.float32)
    g1 = cv2.GaussianBlur(m, (0, 0), 6)
    small = cv2.resize(m, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    g2 = cv2.resize(cv2.GaussianBlur(small, (0, 0), 9), (W, H))
    pulse = 1 + 1.2 * math.exp(-(since / 3.0) ** 2)
    shadow = cv2.GaussianBlur(m, (0, 0), 14)
    img = img * (1 - 0.35 * a * shadow[..., None])
    img = img * (1 - a * m[..., None]) + a * m[..., None] * col
    img = img + a * (g1[..., None] * 0.55 + g2[..., None] * 0.9 * pulse) * col
    return img
