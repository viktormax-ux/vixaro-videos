"""Edit decision lists shared by render.py and soundtrack.py.

"short": the original 30 s cut (no narration).
"long":  43.5 s cut paced for the 41.7 s Milena voiceover (voice starts at 0.6 s).
Frames are at 24 fps.
"""
FPS = 24


def short():
    return dict(
        name="short", total=720,
        seg={"A": (0, 72), "B": (72, 116), "C": (116, 192), "D": (192, 228), "E": (228, 318),
             "F": (318, 422), "G": (422, 504), "H": (504, 557), "I": (557, 619), "J": (619, 720)},
        A=dict(src0=0.2, speed=1.0, zoom_frames=14, zmax=0.36),
        B=dict(src0=0.4, speed=1.0),
        C=dict(src0=0.4, speed=1.0),
        D=dict(src0=0.5, speed=1.633, zoom_frames=12),
        F=dict(src0=0.15, speed=1.327),
        G=dict(src0=0.7, t_break=1.25, speed1=1.2, speed2=1.708, push_frames=26),
        H=dict(src0=1.55, speed=1.127, warm_t0=0.75),
        J=dict(src0=1.2, speed=1.129, src_end=5.95, push=0.0),
        whip=(112, 120),
        montage=[(557, 573, "08_door", 0.15), (573, 585, "09_bag", 1.15), (585, 595, "10_handshake", 1.00),
                 (595, 604, "11_parcel", 2.00), (604, 612, "06_cafe", 4.60), (612, 619, "08_door", 1.70)],
        half=[579, 600],
        void=dict(n=90, type=(4, 28), morph=(35, 53), fold=(70, 77)),
        voice=None,
    )


def long():
    return dict(
        name="long", total=1044,
        seg={"A": (0, 100), "B": (100, 158), "C": (158, 245), "D": (245, 298), "E": (298, 432),
             "F": (432, 566), "G": (566, 672), "H": (672, 734), "I": (734, 802), "J": (802, 1044)},
        A=dict(src0=0.2, speed=0.72, zoom_frames=14, zmax=0.36),
        B=dict(src0=0.4, speed=1.0),
        C=dict(src0=0.3, speed=0.98),
        D=dict(src0=0.3, speed=1.18, zoom_frames=12),
        F=dict(src0=0.15, speed=1.04),
        G=dict(src0=0.6, t_break=1.6, speed1=1.0, speed2=1.32, push_frames=30),
        H=dict(src0=1.3, speed=1.0, warm_t0=1.05),
        J=dict(src0=0.0, speed=0.9, src_end=5.95, push=0.06),
        whip=(154, 162),
        montage=[(734, 752, "08_door", 0.10), (752, 767, "09_bag", 1.10), (767, 779, "10_handshake", 0.95),
                 (779, 789, "11_parcel", 1.95), (789, 796, "06_cafe", 4.60), (796, 802, "08_door", 1.70)],
        half=[760, 784],
        void=dict(n=134, type=(5, 44), morph=(54, 76), fold=(110, 118)),
        voice=dict(start=0.6),
    )


EDITS = {"short": short, "long": long}


def get(name):
    e = EDITS[name]()
    seg = e["seg"]
    # derived times (seconds)
    e["G_t_of"] = lambda src: g_t_of(e, src)
    ring_src = 2.50  # bell strike in 07_bell_ring
    e["t_ring"] = seg["H"][0] / FPS + (ring_src - e["H"]["src0"]) / e["H"]["speed"]
    ring_f = int(round(e["t_ring"] * FPS))
    cuts = [m[0] for m in e["montage"]]
    vals = [(ring_f, 1)]
    steps = sorted(cuts + e["half"]) + [seg["J"][0]]
    for k, f in enumerate(steps):
        vals.append((f, k + 2))
    e["counter"] = vals
    e["cut_flash"] = cuts + [seg["J"][0]]
    return e


def g_src(e, t):
    g = e["G"]
    if t < g["t_break"]:
        return g["src0"] + t * g["speed1"]
    return g["src0"] + g["t_break"] * g["speed1"] + (t - g["t_break"]) * g["speed2"]


def g_t_of(e, src):
    g = e["G"]
    s_break = g["src0"] + g["t_break"] * g["speed1"]
    if src < s_break:
        t = (src - g["src0"]) / g["speed1"]
    else:
        t = g["t_break"] + (src - s_break) / g["speed2"]
    return e["seg"]["G"][0] / FPS + t
