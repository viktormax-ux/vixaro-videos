"""Exercise pictograms for LOCKED IN.

Each figure is a stick-and-capsule body built from joint angles (degrees, 0 = right, 90 = up),
plus simple equipment, an optional cyan glow on the working muscle and teal motion arrows.
The drawing is auto-fitted into a 200 x 150 viewBox. Output: assets/fig/<name>.svg

Usage: python3 tools/figures.py
"""
import math
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'fig')
INK, FAR, GHOST, KIT, GROUND, GLOW, ARROW = '#0B0D10', '#93a1ad', '#cfd8de', '#d3dbe1', '#b6c1c9', '#00E5FF', '#06879a'
L = dict(torso=46, neck=5, head=9.5, ua=25, fa=23, th=40, sh=38, ft=13)
W = dict(torso=13, th=10.5, sh=8, ua=8, fa=6.5, ft=6)


def P(p, a, ln):
    r = math.radians(a)
    return (p[0] + ln * math.cos(r), p[1] - ln * math.sin(r))


class Fig:
    def __init__(self, name, ground=None):
        self.name, self.ground = name, ground
        self.items = []   # (layer, kind, data)
        self.pts = []

    def add(self, layer, kind, data, pts):
        self.items.append((layer, kind, data))
        self.pts += pts

    # --- body -----------------------------------------------------------
    def body(self, hip, trunk, near_leg, far_leg, near_arm, far_arm, head=None,
             hipF=None, shF=None, front=False, ghost=False, s=1.0):
        """near_leg/far_leg = (thigh, shin, foot) angles; arms = (upper, fore). front=True: both sides in ink."""
        ln = {k: v * s for k, v in L.items()}
        sh = P(hip, trunk, ln['torso'])
        hd = P(sh, trunk if head is None else head, ln['neck'] + ln['head'])
        col_near = GHOST if ghost else INK
        col_far = GHOST if ghost else (INK if front else FAR)
        lay_far = 0 if not ghost else -1
        lay_near = 2 if not ghost else -1
        hips = {'near': hip, 'far': hipF or hip}
        shs = {'near': sh, 'far': shF or sh}
        joints = {'hip': hip, 'sh': sh, 'head': hd}
        for side, leg, lay, col in (('far', far_leg, lay_far, col_far), ('near', near_leg, lay_near, col_near)):
            if leg is None:
                continue
            k = P(hips[side], leg[0], ln['th'])
            a = P(k, leg[1], ln['sh'])
            t = P(a, leg[2], ln['ft'])
            self.add(lay, 'seg', (hips[side], k, W['th'] * s, col), [hips[side], k])
            self.add(lay, 'seg', (k, a, W['sh'] * s, col), [k, a])
            self.add(lay, 'seg', (a, t, W['ft'] * s, col), [a, t])
            joints[side + '_knee'], joints[side + '_ankle'], joints[side + '_toe'] = k, a, t
        for side, arm, lay, col in (('far', far_arm, lay_far, col_far), ('near', near_arm, lay_near + 0.5, col_near)):
            if arm is None:
                continue
            e = P(shs[side], arm[0], ln['ua'])
            w = P(e, arm[1], ln['fa'])
            self.add(lay, 'seg', (shs[side], e, W['ua'] * s, col), [shs[side], e])
            self.add(lay, 'seg', (e, w, W['fa'] * s, col), [e, w])
            joints[side + '_elbow'], joints[side + '_wrist'] = e, w
        tcol = GHOST if ghost else INK
        tl = 1 if not ghost else -1
        if hipF is not None:   # front view pelvis
            self.add(tl, 'seg', (hip, hipF, W['torso'] * s * .9, tcol), [hip, hipF])
        if shF is not None:
            self.add(tl, 'seg', (sh, shF, W['torso'] * s * .8, tcol), [sh, shF])
        mid_hip = ((hip[0] + (hipF or hip)[0]) / 2, (hip[1] + (hipF or hip)[1]) / 2)
        mid_sh = P(mid_hip, trunk, ln['torso']) if hipF is not None else sh
        if hipF is not None:
            hd = P(mid_sh, trunk if head is None else head, ln['neck'] + ln['head'])
            joints['head'] = hd
        self.add(tl, 'seg', (mid_hip, mid_sh, W['torso'] * s, tcol), [mid_hip, mid_sh])
        self.add(tl, 'circle', (hd, ln['head'], tcol), [(hd[0] - ln['head'], hd[1] - ln['head']), (hd[0] + ln['head'], hd[1] + ln['head'])])
        return joints

    # --- props ----------------------------------------------------------
    def rect(self, x, y, w, h, fill=KIT, rx=1.5, layer=-2):
        self.add(layer, 'rect', (x, y, w, h, fill, rx), [(x, y), (x + w, y + h)])

    def ball(self, c, r=7, layer=3):
        self.add(layer, 'ball', (c, r), [(c[0] - r, c[1] - r), (c[0] + r, c[1] + r)])

    def weight(self, c, w=14, h=12, layer=3):
        self.add(layer, 'rect', (c[0] - w / 2, c[1] - h / 2, w, h, '#3a4652', 2.5), [(c[0] - w / 2, c[1] - h / 2), (c[0] + w / 2, c[1] + h / 2)])

    def glow(self, c, r=11):
        self.add(-3, 'glow', (c, r), [c])

    def arrow(self, a, b, ctrl=None, both=False):
        self.add(4, 'arrow', (a, b, ctrl, both), [a, b] + ([ctrl] if ctrl else []))

    # --- render ---------------------------------------------------------
    def svg(self, vw=200, vh=150, pad=9):
        xs = [p[0] for p in self.pts]
        ys = [p[1] for p in self.pts] + ([self.ground] if self.ground is not None else [])
        x0, x1, y0, y1 = min(xs) - 6, max(xs) + 6, min(ys) - 6, max(ys) + 2
        k = min((vw - 2 * pad) / (x1 - x0), (vh - 2 * pad) / (y1 - y0))
        ox = (vw - (x1 - x0) * k) / 2 - x0 * k
        oy = (vh - (y1 - y0) * k) / 2 - y0 * k
        T = lambda p: (round(p[0] * k + ox, 2), round(p[1] * k + oy, 2))
        out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {vw} {vh}" role="img" aria-label="{self.name}">',
               f'<defs><marker id="ah-{self.name}" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse">'
               f'<path d="M0,0 L10,5 L0,10 z" fill="{ARROW}"/></marker>'
               f'<radialGradient id="gl-{self.name}"><stop offset="0" stop-color="{GLOW}" stop-opacity=".75"/><stop offset="1" stop-color="{GLOW}" stop-opacity="0"/></radialGradient></defs>']
        if self.ground is not None:
            gy = T((0, self.ground))[1]
            out.append(f'<line x1="4" y1="{gy}" x2="{vw - 4}" y2="{gy}" stroke="{GROUND}" stroke-width="1.6" stroke-linecap="round"/>')
        for layer, kind, d in sorted(self.items, key=lambda it: it[0]):
            if kind == 'seg':
                a, b, w, c = d
                (ax, ay), (bx, by) = T(a), T(b)
                out.append(f'<line x1="{ax}" y1="{ay}" x2="{bx}" y2="{by}" stroke="{c}" stroke-width="{round(w * k, 2)}" stroke-linecap="round"/>')
            elif kind == 'circle':
                c, r, col = d
                cx, cy = T(c)
                out.append(f'<circle cx="{cx}" cy="{cy}" r="{round(r * k, 2)}" fill="{col}"/>')
            elif kind == 'rect':
                x, y, w, h, fill, rx = d
                (ax, ay) = T((x, y))
                out.append(f'<rect x="{ax}" y="{ay}" width="{round(w * k, 2)}" height="{round(h * k, 2)}" rx="{rx}" fill="{fill}"/>')
            elif kind == 'ball':
                c, r = d
                cx, cy = T(c)
                rr = round(r * k, 2)
                out.append(f'<circle cx="{cx}" cy="{cy}" r="{rr}" fill="#fff" stroke="{INK}" stroke-width="1.3"/>'
                           f'<circle cx="{cx}" cy="{cy}" r="{round(rr * .38, 2)}" fill="{INK}"/>')
            elif kind == 'glow':
                c, r = d
                cx, cy = T(c)
                out.append(f'<circle cx="{cx}" cy="{cy}" r="{round(r * k, 2)}" fill="url(#gl-{self.name})"/>')
            elif kind == 'arrow':
                a, b, ctrl, both = d
                (ax, ay), (bx, by) = T(a), T(b)
                ms = f' marker-start="url(#ah-{self.name})"' if both else ''
                if ctrl:
                    cx, cy = T(ctrl)
                    path = f'M{ax},{ay} Q{cx},{cy} {bx},{by}'
                else:
                    path = f'M{ax},{ay} L{bx},{by}'
                out.append(f'<path d="{path}" fill="none" stroke="{ARROW}" stroke-width="2" stroke-linecap="round" marker-end="url(#ah-{self.name})"{ms}/>')
        out.append('</svg>')
        return ''.join(out)


FIGS = []


def fig(fn):
    FIGS.append(fn)
    return fn


@fig
def split():
    f = Fig('split', ground=135)
    j = f.body((95, 88), 90, (-4, -93, 0), (-101, 172, -40), (-93, -90), (-88, -90))
    f.weight(j['near_wrist'], 9, 12)
    f.glow(((95 + j['near_knee'][0]) / 2, 86), 13)
    f.arrow((62, 64), (62, 100), both=True)
    return f


@fig
def goblet():
    f = Fig('goblet', ground=135)
    j = f.body((80, 101), 68, (6, -108, 0), (9, -106, 0), (-78, 72), (-74, 76))
    f.weight((j['near_wrist'][0] + 2, j['near_wrist'][1] + 2), 15, 13)
    f.glow((98, 99), 13)
    f.arrow((48, 70), (48, 106), both=True)
    return f


@fig
def slrdl():
    f = Fig('slrdl', ground=135)
    j = f.body((100, 57), -12, (-92, -86, 0), (172, 172, -95), (-90, -90), (-86, -88))
    f.weight(j['near_wrist'], 10, 12)
    f.glow((99, 80), 12)
    f.arrow((166, 52), (150, 84), ctrl=(170, 72))
    return f


@fig
def bridge():
    f = Fig('bridge', ground=131)
    f.body((88, 101), 208.8, (18, -80, 0), (18, 18, 70), (-4, 0), (-6, 0))
    f.glow((88, 103), 13)
    f.arrow((70, 132), (70, 104))
    return f


@fig
def pushup():
    f = Fig('pushup', ground=134)
    j = f.body((102, 99), 156.5, (-23.5, -23.5, -80), (-23.5, -23.5, -84), (-90, -90), (-88, -90))
    f.glow((83, 84), 12)
    f.arrow((150, 70), (150, 96), both=True)
    return f


@fig
def row():
    f = Fig('row', ground=134)
    f.rect(60, 58, 90, 5, '#7d8a95', 1)
    f.rect(58, 58, 5, 77, KIT, 1)
    j = f.body((126, 117), 170, (-8, -8, 80), (-8, -8, 84), (88, 90), (89, 91))
    f.glow((86, 112), 12)
    f.arrow((60, 108), (60, 76))
    return f


@fig
def sideplank():
    f = Fig('sideplank', ground=134)
    j = f.body((85, 112), 167.8, (-12.2, -12.2, 0), (-12.2, -12.2, 0), (90, 90), (-90, 0))
    f.glow((66, 108), 13)
    f.arrow((100, 130), (100, 106))
    return f


@fig
def deadbug():
    f = Fig('deadbug', ground=134)
    f.body((100, 126), 180, (90, 0, 90), (12, 12, 80), (90, 90), (168, 172))
    f.glow((80, 124), 12)
    f.arrow((150, 92), (172, 112), ctrl=(170, 92))
    return f


@fig
def latlunge():
    f = Fig('latlunge', ground=134)
    j = f.body((92, 66), 92, (-125, -125, -160), (-45, -92, -10), (-78, -60), (-102, -120), hipF=(108, 66), front=True)
    f.glow((118, 80), 12)
    f.arrow((60, 142), (140, 142), both=True)
    return f


@fig
def wallsit():
    f = Fig('wallsit', ground=137)
    f.rect(26, 20, 8, 117, KIT, 1)
    f.body((42, 99), 90, (0, -90, 0), (2, -88, 0), (0, 0), (2, 2))
    f.glow((62, 98), 13)
    return f


@fig
def nordic():
    f = Fig('nordic', ground=136)
    f.rect(20, 131, 110, 5, KIT, 1)
    f.body((70, 90), 90, (-90, 180, -100), None, (-90, -90), None, ghost=True)
    j = f.body((96, 100), 50, (-130, 178, -105), None, (-40, 10), (-36, 14))
    f.rect(26, 117, 14, 7, '#3a4652', 2)
    f.glow((83, 113), 12)
    f.arrow((118, 40), (150, 82), ctrl=(150, 48))
    return f


@fig
def copen():
    f = Fig('copen', ground=135)
    f.rect(112, 106, 72, 29, KIT, 2)
    f.body((84, 100), 180, (0, 0, 80), (-48, 0, 0), (40, -20), (-90, 0))
    f.glow((104, 101), 13)
    f.arrow((66, 132), (66, 108))
    return f


@fig
def calf():
    f = Fig('calf', ground=135)
    f.rect(96, 118, 60, 17, KIT, 1.5)
    f.rect(168, 10, 7, 125, KIT, 1)
    j = f.body((104, 37), 90, (-90, -90, -50), (-96, -150, -80), (5, 8), (2, 6), s=.95)
    f.glow((104, 92), 11)
    f.arrow((82, 128), (82, 100))
    return f


@fig
def airplane():
    f = Fig('airplane', ground=135)
    j = f.body((100, 57), -8, (-92, -86, 0), (172, 172, -95), (90, 90), (-90, -90))
    f.glow((100, 60), 13)
    f.arrow((86, 38), (116, 40), ctrl=(100, 20))
    return f


@fig
def walldrill():
    f = Fig('walldrill', ground=134)
    f.rect(184, 6, 8, 128, KIT, 1)
    j = f.body((134, 80), 45, (-12, -104, 12), (225, 225, -20), (8, 10), (12, 12))
    f.glow((140, 84), 12)
    f.arrow((150, 126), (150, 98))
    return f


@fig
def pogo():
    f = Fig('pogo', ground=136)
    f.body((100, 46), 92, (-92, -90, -62), (-90, -92, -64), (-110, -40), (-104, -36), s=.95)
    f.add(-2, 'rect', (88, 134.5, 26, 2.5, '#d9e0e5', 1.2), [(88, 134), (114, 137)])
    f.arrow((76, 120), (76, 92), both=True)
    return f


@fig
def skater():
    f = Fig('skater', ground=134)
    j = f.body((110, 86), 74, (-70, -98, -10), (-152, -160, 200), (160, 120), (-20, 30), hipF=(124, 88), front=True)
    f.glow((116, 104), 12)
    f.arrow((40, 116), (88, 116))
    return f


@fig
def landing():
    f = Fig('landing', ground=135)
    f.rect(16, 96, 40, 39, KIT, 2)
    j = f.body((92, 99), 64, (20, -106, 0), (22, -104, 0), (-28, 0), (-24, 4))
    f.glow((110, 96), 12)
    f.arrow((48, 76), (78, 92), ctrl=(66, 64))
    return f


@fig
def ankle():
    f = Fig('ankle', ground=135)
    f.rect(170, 10, 8, 125, KIT, 1)
    j = f.body((114, 91), 90, (-4, -108, 0), (-95, 180, -80), (2, 2), (4, 4))
    f.glow((146, 116), 11)
    f.arrow((138, 80), (162, 90), ctrl=(156, 76))
    return f


@fig
def couch():
    f = Fig('couch', ground=137)
    f.rect(20, 60, 10, 77, KIT, 1)
    j = f.body((66, 103), 90, (10, -100, 0), (-132, 90, 90), (-62, -22), (-58, -18))
    f.glow((62, 112), 12)
    f.arrow((86, 58), (86, 80))
    return f


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for fn in FIGS:
        f = fn()
        with open(os.path.join(OUT, f.name + '.svg'), 'w') as fh:
            fh.write(f.svg())
    print(len(FIGS), 'figures written to', os.path.normpath(OUT))
