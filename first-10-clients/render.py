"""Edit, grade and render the vertical reel "Първите 10 клиента".

Usage: python3 render.py RAW_DIR OUT.mp4 [--edit short|long] [--from F --to F] [--still F ...]
Video only (audio is built by soundtrack.py and muxed afterwards). The cut lists
live in timeline.py: "short" is the 30 s cut, "long" the 43.5 s voiceover cut.
"""
import argparse
import math
import subprocess
import sys
from functools import lru_cache

import cv2
import numpy as np

import mograph as M
import timeline as TL

FPS = 24
W, H = 1080, 1920
E = TL.get("short")  # replaced in main()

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
def seg_t(f, k):
    return (f - E["seg"][k][0]) / FPS


def in_seg(f, k):
    a, b = E["seg"][k]
    return a <= f < b


def shot(f):
    """Return (rgb float image, warmth) for global frame f, before grading."""
    if in_seg(f, "A"):
        p = E["A"]
        img = sample("01_bell", p["src0"] + seg_t(f, "A") * p["speed"])
        # accelerate the push-in for the match cut: bell lands where the clock will be
        z0 = E["seg"]["A"][1] - p["zoom_frames"]
        u = ease_in((f - z0) / p["zoom_frames"], 2.2) if f >= z0 else 0.0
        return zoom(img, 1 + p["zmax"] * u, 0, 912), -0.7
    if E["whip"][0] <= f < E["whip"][1]:
        return whip(f), -0.68
    if in_seg(f, "B"):
        return clock(f), -0.75
    if in_seg(f, "C"):
        return counter_phone(f), -0.6
    if in_seg(f, "D"):
        p = E["D"]
        img = sample("04_phone_push", p["src0"] + seg_t(f, "D") * p["speed"])
        k = f - (E["seg"]["D"][1] - p["zoom_frames"])
        if k >= 0:
            img = zoom(img, 1 + 0.75 * ease_in(k / p["zoom_frames"], 2.5), 540, 980)
            bright = [0, 0, 0, 0, 0, 0, 0, 0.05, 0.15, 0.35, 0.6, 0.85][k]
            img = img * (1 - bright) + np.array([0.93, 0.98, 1.0], np.float32) * bright
        return img, -0.5
    if in_seg(f, "E"):
        return VOID.render(f - E["seg"]["E"][0]), None
    if in_seg(f, "F"):
        p = E["F"]
        img = sample("05_airplane_fpv", p["src0"] + seg_t(f, "F") * p["speed"])
        k = f - E["seg"]["F"][0]
        if k < 4:
            a = [0.85, 0.5, 0.22, 0.07][k]
            img = img * (1 - a) + np.array([1.0, 0.95, 0.86], np.float32) * a
        return img, 0.45
    if in_seg(f, "G"):
        img = sample("06_cafe", TL.g_src(E, seg_t(f, "G")))
        n = E["G"]["push_frames"]
        k = f - (E["seg"]["G"][1] - n)
        if k >= 0:
            img = zoom(img, 1 + 0.24 * ease_io(k / n), 400, 930)
        return img * (1 - 0.18 * LEAK[..., None]) + LEAK[..., None] * np.array([0.32, 0.17, 0.05], np.float32), 1.1
    if in_seg(f, "H"):
        p = E["H"]
        t = seg_t(f, "H")
        img = sample("07_bell_ring", p["src0"] + t * p["speed"])
        w = -0.35 + 1.0 * ease_io((t - p["warm_t0"]) / 0.6)
        return img, w
    if in_seg(f, "I"):
        for (a, b, name, s0) in E["montage"]:
            if a <= f < b:
                img = sample(name, s0 + (f - a) / FPS)
                if name == "06_cafe":
                    img = zoom(img, 1.18, 400, 930)
                else:
                    img = zoom(img, 1.0 + 0.06 * (f - a) / (b - a), W / 2, H / 2)
                return img, 0.6
    if in_seg(f, "J"):
        p = E["J"]
        t = seg_t(f, "J")
        src = p["src0"] + t * p["speed"]
        img = sample("12_final", min(src, p["src_end"]))
        if p["push"] and src > p["src_end"]:
            t_hold = (src - p["src_end"]) / p["speed"]
            hold_len = (E["seg"]["J"][1] - E["seg"]["J"][0]) / FPS - (p["src_end"] - p["src0"]) / p["speed"]
            img = zoom(img, 1 + p["push"] * ease_io(t_hold / hold_len * 1.0) , 530, 1150)
        return img, 0.65
    raise ValueError(f)


def clock(f):
    t = seg_t(f, "B")
    img = sample("02_clock", E["B"]["src0"] + t * E["B"]["speed"])
    u = ease_io(t / 0.9)
    z = 1.18 + (1.0 - 1.18) * u
    return zoom(img, z, 1080, 902)


def counter_phone(f):
    return sample("03_counter_phone", E["C"]["src0"] + seg_t(f, "C") * E["C"]["speed"])


def whip(f):
    w0, w1 = E["whip"]
    p = (f - (w0 - 0.5)) / (w1 - w0)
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
    for (fr, v) in E["counter"]:
        if f >= fr:
            val, since = v, f - fr
    if val == 0:
        return 0, 0, 0.0
    alpha = 1.0
    j0 = E["seg"]["J"][0]
    if f >= j0 + 16:
        alpha = max(0.0, 1 - (f - j0 - 16) / 12)
    return val, since, alpha


def frame(f):
    img, w = shot(f)
    img = grade(img, w)
    if f in E["cut_flash"]:
        img = img * 1.12 + 0.02
    val, since, alpha = counter_state(f)
    if val:
        img = M.composite_counter(img, CTR, val, since, alpha)
    return finish(img, f)


VOID = None
CTR = None


def main():
    global RAW, VOID, CTR, E
    ap = argparse.ArgumentParser()
    ap.add_argument("raw")
    ap.add_argument("out")
    ap.add_argument("--edit", default="short", choices=sorted(TL.EDITS))
    ap.add_argument("--from", dest="f0", type=int, default=0)
    ap.add_argument("--to", dest="f1", type=int, default=None)
    ap.add_argument("--still", type=int, nargs="*")
    a = ap.parse_args()
    RAW = a.raw
    E = TL.get(a.edit)
    if a.f1 is None:
        a.f1 = E["total"]
    v = E["void"]
    VOID = M.Void(n=v["n"], type=v["type"], morph=v["morph"], fold=v["fold"])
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
