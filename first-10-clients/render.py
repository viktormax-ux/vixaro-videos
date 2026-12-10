"""Edit, grade and render the 30 s vertical reel "Първите 10 клиента".

Usage: python3 render.py RAW_DIR OUT.mp4 [--from F --to F] [--still F ...]
Video only (audio is built by soundtrack.py and muxed afterwards).
"""
import argparse
import math
import subprocess
import sys
from functools import lru_cache

import cv2
import numpy as np

import mograph as M

FPS = 24
W, H = 1080, 1920
TOTAL = 720

# segment boundaries in frames
SEG = {
    "A": (0, 72), "B": (72, 116), "C": (116, 192), "D": (192, 228), "E": (228, 318),
    "F": (318, 422), "G": (422, 504), "H": (504, 557), "I": (557, 619), "J": (619, 720),
}
MONTAGE = [  # (start, end, clip, src_start)
    (557, 573, "08_door", 0.15),
    (573, 585, "09_bag", 1.15),
    (585, 595, "10_handshake", 1.00),
    (595, 604, "11_parcel", 2.00),
    (604, 612, "06_cafe", 4.60),
    (612, 619, "08_door", 1.70),
]
WHIP = (112, 120)  # frames of the clock -> counter whip pan
# customer counter: (frame, value)
COUNTER_STEPS = [(525, 1), (557, 2), (573, 3), (579, 4), (585, 5), (595, 6), (600, 7),
                 (604, 8), (612, 9), (619, 10)]
CUT_FLASH = [557, 573, 585, 595, 604, 612, 619]

RAW = "raw"


@lru_cache(maxsize=3)
def load(name):
    cap = cv2.VideoCapture(f"{RAW}/{name}.mp4")
    frames = []
    while True:
        ok, f = cap.read()
        if not ok:
            break
        frames.append(f[..., ::-1].copy())  # RGB uint8
    return frames


def sample(name, t):
    """Frame of clip `name` at source time t (s), blending neighbours."""
    fr = load(name)
    x = min(max(t * FPS, 0.0), len(fr) - 1.0)
    i0 = int(math.floor(x))
    a = x - i0
    f0 = fr[i0].astype(np.float32) / 255.0
    if a < 0.1 or i0 + 1 >= len(fr):
        return f0
    if a > 0.9:
        return fr[i0 + 1].astype(np.float32) / 255.0
    return f0 * (1 - a) + (fr[i0 + 1].astype(np.float32) / 255.0) * a


def zoom(img, z, ax, ay, dx=0.0, dy=0.0):
    """Scale by z about anchor (ax, ay), then translate."""
    if abs(z - 1) < 1e-4 and dx == 0 and dy == 0:
        return img
    m = np.array([[z, 0, ax * (1 - z) + dx], [0, z, ay * (1 - z) + dy]], np.float32)
    return cv2.warpAffine(img, m, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)


def ease_io(u):
    u = min(max(u, 0.0), 1.0)
    return u * u * (3 - 2 * u)


def ease_in(u, p=3):
    u = min(max(u, 0.0), 1.0)
    return u ** p


# ------------------------------------------------------------------ shots
def shot(f):
    """Return (rgb float image, warmth) for global frame f, before grading."""
    if SEG["A"][0] <= f < SEG["A"][1]:
        t = (f - SEG["A"][0]) / FPS
        img = sample("01_bell", 0.2 + t)
        # accelerate the push-in for the match cut: bell lands where the clock will be
        u = ease_in((f - 58) / 14, 2.2) if f >= 58 else 0.0
        img = zoom(img, 1 + 0.36 * u, 0, 912)
        return img, -0.7
    if WHIP[0] <= f < WHIP[1]:
        return whip(f), -0.68
    if SEG["B"][0] <= f < SEG["B"][1]:
        return clock(f), -0.75
    if SEG["C"][0] <= f < SEG["C"][1]:
        return counter_phone(f), -0.6
    if SEG["D"][0] <= f < SEG["D"][1]:
        t = (f - SEG["D"][0]) / FPS
        img = sample("04_phone_push", 0.5 + t * 1.633)
        k = f - (SEG["D"][1] - 12)
        if k >= 0:
            img = zoom(img, 1 + 0.75 * ease_in(k / 12, 2.5), 540, 980)
            bright = [0, 0, 0, 0, 0, 0, 0, 0.05, 0.15, 0.35, 0.6, 0.85][k]
            img = img * (1 - bright) + np.array([0.93, 0.98, 1.0], np.float32) * bright
        return img, -0.5
    if SEG["E"][0] <= f < SEG["E"][1]:
        return VOID.render(f - SEG["E"][0]), None
    if SEG["F"][0] <= f < SEG["F"][1]:
        t = (f - SEG["F"][0]) / FPS
        img = sample("05_airplane_fpv", 0.15 + t * 1.327)
        k = f - SEG["F"][0]
        if k < 4:
            a = [0.85, 0.5, 0.22, 0.07][k]
            img = img * (1 - a) + np.array([1.0, 0.95, 0.86], np.float32) * a
        return img, 0.45
    if SEG["G"][0] <= f < SEG["G"][1]:
        t = (f - SEG["G"][0]) / FPS
        src = 0.7 + t * 1.2 if t < 1.25 else 2.2 + (t - 1.25) * 1.708
        img = sample("06_cafe", src)
        k = f - (SEG["G"][1] - 26)
        if k >= 0:
            img = zoom(img, 1 + 0.24 * ease_io(k / 26), 400, 930)
        return img * (1 - 0.18 * LEAK[..., None]) + LEAK[..., None] * np.array([0.32, 0.17, 0.05], np.float32), 1.1
    if SEG["H"][0] <= f < SEG["H"][1]:
        t = (f - SEG["H"][0]) / FPS
        img = sample("07_bell_ring", 1.55 + t * 1.127)
        w = -0.35 + 1.0 * ease_io((t - 0.75) / 0.6)
        return img, w
    if SEG["I"][0] <= f < SEG["I"][1]:
        for (a, b, name, s0) in MONTAGE:
            if a <= f < b:
                t = (f - a) / FPS
                img = sample(name, s0 + t)
                if name == "06_cafe":
                    img = zoom(img, 1.18, 400, 930)
                else:
                    img = zoom(img, 1.0 + 0.06 * (f - a) / (b - a), W / 2, H / 2)
                return img, 0.6
    if SEG["J"][0] <= f < SEG["J"][1]:
        t = (f - SEG["J"][0]) / FPS
        img = sample("12_final", 1.2 + t * 1.129)
        return img, 0.65
    raise ValueError(f)


def clock(f):
    t = (f - SEG["B"][0]) / FPS
    img = sample("02_clock", 0.4 + t)
    u = ease_io(t / 0.9)
    z = 1.18 + (1.0 - 1.18) * u
    return zoom(img, z, 1080, 902)


def counter_phone(f):
    t = (f - SEG["C"][0]) / FPS
    return sample("03_counter_phone", 0.4 + t)


def whip(f):
    p = (f - (WHIP[0] - 0.5)) / (WHIP[1] - WHIP[0])
    a = clock(f)
    b = counter_phone(f)
    off = ease_io(p) * W
    canvas = np.concatenate([a, b], axis=1)
    x0 = int(round(off))
    img = canvas[:, x0:x0 + W]
    k = int(1 + 300 * math.sin(math.pi * p))
    if k > 1:
        img = cv2.blur(img, (k, 1), borderType=cv2.BORDER_REFLECT)
    return np.ascontiguousarray(img)


# ------------------------------------------------------------------ look
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
_r = np.sqrt(((xx - W / 2) / (W * 0.70)) ** 2 + ((yy - H * 0.48) / (H * 0.66)) ** 2)
VIGNETTE = (1 - 0.32 * np.clip(_r ** 2.2, 0, 1.6))[..., None].astype(np.float32)
del yy, xx, _r
rng = np.random.default_rng(11)
GRAIN = [cv2.resize(rng.standard_normal((H // 2, W // 2)).astype(np.float32), (W, H),
                    interpolation=cv2.INTER_LINEAR) for _ in range(24)]
LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)
# warm low-sun light leak for the cafe terrace (comes from top right)
_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32)
LEAK = np.clip(1 - np.sqrt(((_xx - W * 1.05) / (W * 0.95)) ** 2 + ((_yy - H * 0.12) / (H * 0.55)) ** 2), 0, 1) ** 1.6
del _yy, _xx


def grade(img, w):
    if w is not None:
        if w >= 0:
            gains = np.array([1 + 0.075 * w, 1 + 0.012 * w, 1 - 0.11 * w], np.float32)
        else:
            gains = np.array([1 + 0.06 * w, 1 + 0.004 * w, 1 - 0.07 * w], np.float32)
        img = img * gains
        L = img @ LUMA
        sh = ((1 - np.clip(L, 0, 1)) ** 2)[..., None]
        hi = (np.clip(L, 0, 1) ** 2)[..., None]
        teal = np.array([-0.025, 0.02, 0.035], np.float32) * (0.6 + 0.7 * max(0.0, -w))
        amber = np.array([0.05, 0.022, -0.03], np.float32) * (0.45 + 0.8 * max(0.0, w))
        img = img + sh * teal + hi * amber
        c = np.clip(img, 0, 1)
        img = img * 0.82 + (c * c * (3 - 2 * c)) * 0.18
        L = (img @ LUMA)[..., None]
        img = L + (img - L) * 0.94
    # halation / bloom
    L = img @ LUMA
    bright = np.clip(L - 0.68, 0, 1)
    small = cv2.resize(bright, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    bloom = cv2.resize(cv2.GaussianBlur(small, (0, 0), 7), (W, H))
    img = img + bloom[..., None] * np.array([0.95, 0.55, 0.32], np.float32) * 0.42
    img = img * VIGNETTE
    return img


def finish(img, f):
    g = GRAIN[(f * 7) % len(GRAIN)]
    L = np.clip(img @ LUMA, 0, 1)
    amt = (0.012 + 0.05 * L * (1 - L))[..., None]
    img = img + g[..., None] * amt
    return np.clip(img, 0, 1)


def counter_state(f):
    val, since = 0, 0
    for (fr, v) in COUNTER_STEPS:
        if f >= fr:
            val, since = v, f - fr
    if val == 0:
        return 0, 0, 0.0
    alpha = 1.0
    j0 = SEG["J"][0]
    if f >= j0 + 16:
        alpha = max(0.0, 1 - (f - j0 - 16) / 12)
    return val, since, alpha


def frame(f):
    img, w = shot(f)
    img = grade(img, w)
    if f in CUT_FLASH:
        img = img * 1.12 + 0.02
    val, since, alpha = counter_state(f)
    if val:
        img = M.composite_counter(img, CTR, val, since, alpha)
    return finish(img, f)


VOID = None
CTR = None


def main():
    global RAW, VOID, CTR
    ap = argparse.ArgumentParser()
    ap.add_argument("raw")
    ap.add_argument("out")
    ap.add_argument("--from", dest="f0", type=int, default=0)
    ap.add_argument("--to", dest="f1", type=int, default=TOTAL)
    ap.add_argument("--still", type=int, nargs="*")
    a = ap.parse_args()
    RAW = a.raw
    VOID = M.Void()
    CTR = M.Counter()
    if a.still:
        for f in a.still:
            out = (frame(f) * 255 + 0.5).astype(np.uint8)
            cv2.imwrite(f"{a.out}_{f:03d}.jpg", out[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 92])
        return
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
           "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "14",
           "-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart", a.out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for f in range(a.f0, a.f1):
        out = (frame(f) * 255 + 0.5).astype(np.uint8)
        p.stdin.write(out.tobytes())
        if f % 48 == 0:
            print("frame", f, file=sys.stderr, flush=True)
    p.stdin.close()
    p.wait()


if __name__ == "__main__":
    main()
