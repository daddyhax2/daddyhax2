"""The Tidepool Revue: four original animatronics, modelled, rigged and animated in Blender.
usage: python build_cast.py <who> <outdir> preview|bake"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
WHO, OUT, MODE = sys.argv[1:4]; sc = reset(); sin, cos, pi, tau = math.sin, math.cos, math.pi, math.tau
P = dict(world=False)
mat('coral', '#c8472c', '#94301f', grime=.6, rough=.5, **P); mat('cream', '#d9c999', '#a3905f', grime=.55, rough=.55, **P); mat('teal', '#1c6f70', '#0f4649', grime=.55, rough=.45, **P); mat('plum', '#5a2348', '#34122c', grime=.55, rough=.45, **P); mat('pale', '#c9a08e', '#94685c', grime=.5, rough=.5, **P)
mat('canvas', '#9a7f3d', '#5f5228', grime=.65, rough=.95, scale=5, **P); mat('dark', '#101415', '#1c2222', grime=.2, rough=.6, **P); mat('gum', '#4a0f18', '#230509', grime=.4, rough=.3, **P); mat('tooth', '#d8d0a4', '#97895a', grime=.5, rough=.35, **P); mat('white', '#e9e4cf', grime=.25, rough=.18, **P); mat('black', '#030303', grime=0, rough=.1, **P)
mat('stripe', '#c8472c', '#dccfa4', kind='stripe', scale=9, grime=.5, rough=.9, **P); mat('iron', '#4b5250', '#6b3c1f', grime=.6, rough=.45, metal=.7, **P); mat('brass', '#b27a35', '#59613f', grime=.55, rough=.38, metal=.75, **P); mat('wire', '#a52a1c', '#24466a', grime=.3, rough=.6, **P); mat('barn', '#b9b397', '#7f7a62', grime=.6, **P)
glow('eye', '#fff0b8', 9); glow('lure', '#ff9040', 10); glow('face', '#4cf0b4', 3.2)

BONES = {}; ORDER = []; k = Kit(WHO); k.dl = k.bm.verts.layers.deform.verify(); cur = [None]; seen = 0
def bone(n, p, par=None): BONES[n] = (Vector(p), par); ORDER.append(n)
def flush():
    """Everything modelled since the last call belongs to the current bone."""
    global seen; k.bm.verts.ensure_lookup_table()
    if cur[0]:
        for v in k.bm.verts:
            if not v[k.dl]: v[k.dl][ORDER.index(cur[0])] = 1.
def on(n): flush(); cur[0] = n
def eye(p, r, lid='coral', look=(0, 0), lash=0, droop=.25, dead=False):
    x, y, z = p
    if dead: k.ball(p, r * .95, 'dark'); k.ball((x, y - r * .72, z), r * .16, 'eye', u=8, v=6); return
    k.ball(p, r, 'white', u=24, v=16); a = Vector((sin(look[0]), -cos(look[0]), look[1])).normalized(); rx = (90 - math.degrees(math.asin(a.z)), 0, math.degrees(look[0]))
    q = Vector(p) + a * r * .93; k.cyl(q, r * .5, r * .16, 'teal' if lid != 'teal' else 'coral', rx, n=20); k.cyl(q + a * r * .06, r * .33, r * .1, 'black', rx, n=18); k.ball(q + a * r * .1, r * .1, 'eye', u=8, v=6)
    k.lathe([(r * 1.1 * cos(t / 7 * 1.35), r * 1.1 * sin(t / 7 * 1.35)) for t in range(8)], lid, p, (20 + droop * 60, 0, 0), n=22)
    for i in range(lash): t = (i / (lash - 1) - .5) * 1.8; k.tube([(x + r * sin(t), y - r * .85 * cos(t), z + r * .42), (x + r * 1.5 * sin(t), y - r * 1.5 * cos(t), z + r * .85)], r * .06, 'black', k=5, sub=2, r2=.002)
def barnacles(n, c, r, yb=.2):
    for _ in range(n):
        a = R.uniform(0, tau); b = R.uniform(-.4, 1.1); d = Vector((cos(a) * cos(b), sin(a) * cos(b), sin(b)))
        if d.y < -yb: continue
        s = R.uniform(.012, .035); q = Vector(c) + Vector((d.x * r[0], d.y * r[1], d.z * r[2])); e = d.to_track_quat('Z', 'Y').to_euler(); k.lathe([(s * 1.4, 0), (s * .7, s * 1.3), (s * .45, s * 1.3), (s * .3, s * .4)], 'barn', q, [math.degrees(v) for v in e], n=7)
def wires(a, b, n=4, sag=.08):
    for i in range(n): m = (Vector(a) + Vector(b)) / 2 + Vector((R.uniform(-sag, sag), R.uniform(-sag, 0), R.uniform(-sag, sag))); k.tube([a, m, b], .008, 'wire' if i % 2 else 'dark', k=5, sub=5)
def rod(a, b, r=.03, m='iron'): k.tube([a, b], r, m, sub=1); k.ball(a, r * 1.5, 'iron', u=10, v=8); k.ball(b, r * 1.5, 'iron', u=10, v=8)
ANIM = {}

# ================================================================= PINCH
if WHO == 'pinch':
    bone('root', (0, 0, 0)); bone('hip', (0, 0, .82), 'root'); bone('body', (0, 0, .9), 'hip'); bone('jaw', (0, -.02, 1.12), 'body')
    for s, n in ((-1, 'L'), (1, 'R')):
        bone('eye' + n, (s * .17, -.12, 1.62), 'body'); bone('leg' + n, (s * .24, 0, .8), 'hip'); bone('shin' + n, (s * .3, -.03, .44), 'leg' + n); bone('arm' + n, (s * .6, 0, 1.28), 'body'); bone('fore' + n, (s * .82, -.05, 1.0), 'arm' + n); bone('claw' + n, (s * .84, -.22, .82) if s > 0 else (s * .82, -.16, .82), 'fore' + n); bone('fin' + n, (s * .84 + .12, -.3, .8) if s > 0 else (s * .82 - .06, -.2, .8), 'claw' + n)
        for i in range(2): bone(f'side{n}{i}', (s * .56, .12 + i * .12, 1.0 - i * .1), 'body')
    on('hip'); k.box((0, 0, .8), (.44, .26, .16), 'iron', bev=.03); k.cyl((0, 0, .9), .13, .2, 'iron'); wires((-.1, -.1, .8), (.1, -.1, .98))
    on('body')
    up = [(.0, .52), (.2, .5), (.42, .4), (.58, .24), (.66, .07), (.64, 0)]; k.lathe(up, 'coral', (0, 0, 1.2), (6, 0, 0), (1, .68, 1), n=40)
    k.lathe([(.62, .0), (.5, -.06), (.3, -.1), (0, -.1)], 'gum', (0, 0, 1.22), sc=(1, .68, 1), n=40)
    for i in range(9): a = -pi / 2 + (i - 4) * .3; k.ball((.58 * cos(a), .4 * sin(a) - .015, 1.31), .075, 'coral', (1, .8, .7), (0, 0, 0), 12, 8)
    for i in range(15): a = -pi / 2 + (i - 7) * .135; k.box((.585 * cos(a), .4 * sin(a), 1.17), (.062, .035, .085 if i not in (4, 11) else .04), 'tooth', (0, 0, math.degrees(a) + 90), bev=.012)
    for x, y, z, q in ((.3, -.2, 1.62, .075), (-.42, .05, 1.55, .09), (.1, .22, 1.67, .1), (.48, .1, 1.47, .06), (-.2, .25, 1.62, .07)): k.ball((x, y, z), q, 'coral', (1, 1, .5), u=10, v=8)
    k.ball((-.4, -.24, 1.5), .13, 'black', (1, .6, .8), (0, 0, 40)); rod((-.46, -.24, 1.42), (-.32, -.24, 1.57), .014); wires((-.46, -.29, 1.44), (-.33, -.31, 1.56), 3, .04)     # a hole in the shell
    barnacles(26, (0, .02, 1.2), (.62, .44, .5))
    k.torus((0, -.02, .93), .3, .05, 'stripe', (0, 0, 0), n=28); k.ball((0, -.32, .92), .06, 'stripe'); [k.lathe([(0, 0), (.03, 0), (.1, -.24), (0, -.26)], 'stripe', (s * .04, -.34, .92), (-14, s * -18, 0), (1, .3, 1), n=10) for s in (-1, 1)]
    k.lathe([(.27, 0), (.27, .015), (.165, .02), (.165, .13), (0, .135)], 'cream', (.05, .06, 1.7), (-8, 14, 0), n=30); k.lathe([(.169, .022), (.169, .07)], 'stripe', (.05, .06, 1.7), (-8, 14, 0), n=30)
    on('jaw'); k.lathe([(.61, 0), (.63, -.05), (.52, -.2), (.3, -.28), (0, -.3)], 'cream', (0, 0, 1.13), sc=(1, .68, 1), n=40, flip=True); k.lathe([(.6, 0), (.4, -.05), (0, -.07)], 'gum', (0, 0, 1.13), sc=(1, .66, 1), n=40)
    for i in range(13): a = -pi / 2 + (i - 6) * .145; k.box((.565 * cos(a), .385 * sin(a), 1.145), (.06, .035, .075), 'tooth', (0, 0, math.degrees(a) + 90), bev=.012)
    for i in range(3): k.torus((0, 0, 1.06 - i * .07), .58 - i * .09, .012, 'coral', n=36, k=5) if i else None
    for s, n in ((-1, 'L'), (1, 'R')):
        on('eye' + n); k.tube([(s * .17, -.12, 1.55), (s * .18, -.14, 1.68), (s * .2, -.16, 1.8)], .035, 'iron'); [k.torus((s * .18, -.135, 1.62 + i * .045), .043, .014, 'coral', n=14, k=6) for i in range(4)]; eye((s * .2, -.18, 1.9), .115, 'coral', (s * -.12, 0), droop=.35 if s > 0 else .02)
        on('leg' + n); rod((s * .24, 0, .8), (s * .3, -.03, .44), .035); k.lathe([(.07, .3), (.13, .22), (.12, .04), (.08, 0)], 'coral', (s * .285, -.02, .47), (0, s * -8, 0), n=18)
        on('shin' + n); rod((s * .3, -.03, .44), (s * .32, 0, .1), .03); k.lathe([(.06, .32), (.11, .24), (.09, .06), (.06, 0)], 'coral', (s * .315, 0, .1), n=18); wires((s * .3, .06, .44), (s * .33, .06, .12), 2); k.lathe([(.0, .12), (.1, .11), (.13, .04), (.12, 0), (0, 0)], 'coral', (s * .32, -.05, 0), sc=(1, 1.4, 1), n=18); [k.lathe([(.035, 0), (.0, .16)], 'cream', (s * .32 + q * .07, -.2, .04), (84, 0, q * 14), n=8) for q in (-1, 0, 1)]
        for i in range(2):
            on(f'side{n}{i}'); y, z = .12 + i * .12, 1.0 - i * .1; k.tube([(s * .52, y, z), (s * .8, y + .03, z + .12), (s * .98, y - .02, z - .1)], .045, 'coral', r2=.035); k.tube([(s * .98, y - .02, z - .1), (s * 1.06, y - .06, z - .34), (s * 1.0, y - .1, z - .55)], .036, 'coral', r2=.004)
        on('arm' + n); k.ball((s * .6, 0, 1.28), .1, 'iron'); rod((s * .6, 0, 1.28), (s * .82, -.05, 1.0), .032); k.lathe([(.06, .26), (.1, .18), (.085, .02)], 'coral', (s * .8, -.045, 1.02), (0, s * -38, 0), n=16) if s > 0 else wires((s * .6, -.05, 1.28), (s * .82, -.1, 1.0), 6)
        on('fore' + n); b = (s * .84, -.22, .82) if s > 0 else (s * .82, -.16, .82); rod((s * .82, -.05, 1.0), b, .035); k.torus(b, .07, .03, 'brass', (45, 0, 0), n=18)
        S_ = 1.0 if s > 0 else .5; cx, cy, cz = b
        on('claw' + n); k.ball((cx, cy - .17 * S_, cz - .04 * S_), .2 * S_, 'coral', (1, 1.25, 1.25)); k.tube([(cx - .07 * S_ * s, cy - .3 * S_, cz - .05), (cx - .19 * S_ * s, cy - .52 * S_, cz + .0), (cx - .12 * S_ * s, cy - .76 * S_, cz + .02), (cx + .02 * S_ * s, cy - .86 * S_, cz + .02)], .115 * S_, 'coral', k=14, r2=.012); [k.ball((cx - (.09 - .02 * i) * S_ * s, cy - (.42 + i * .1) * S_, cz + .02), .035 * S_, 'tooth', u=10, v=8) for i in range(4)]; [k.ball((cx + R.uniform(-.1, .1) * S_, cy - R.uniform(.05, .25) * S_, cz + .2 * S_), .04 * S_, 'coral', u=8, v=6) for _ in range(5)]
        on('fin' + n); k.ball((cx + .13 * S_ * s, cy - .3 * S_, cz - .02), .07 * S_, 'brass'); k.tube([(cx + .13 * S_ * s, cy - .28 * S_, cz - .02), (cx + .24 * S_ * s, cy - .5 * S_, cz), (cx + .17 * S_ * s, cy - .72 * S_, cz + .02), (cx + .05 * S_ * s, cy - .84 * S_, cz + .02)], .085 * S_, 'coral', k=12, r2=.01); [k.ball((cx + (.15 - .01 * i) * S_ * s, cy - (.46 + i * .1) * S_, cz + .02), .028 * S_, 'tooth', u=10, v=8) for i in range(3)]
    def base(t, w=1): return {'body': (sin(t) * 1.5, 0, sin(t * 2) * 1.2), 'jaw': (2 + 2 * max(0, sin(t * 3)), 0, 0), 'eyeL': (sin(t * 2) * 8, 0, 6 * sin(t)), 'eyeR': (-6 * sin(t), 0, 10 * sin(t * 2 + 1)), 'armR': (4 * sin(t), 0, 0), 'armL': (-6 * sin(t + 1), 0, 0), 'finR': (0, 0, -9 - 9 * sin(t * 2)), 'finL': (0, 0, 14 * max(0, sin(t * 5))), **{f'side{n}{i}': (0, 9 * sin(t * 3 + i * 1.6 + (n == 'R')), 0) for n in 'LR' for i in (0, 1)}}
    def walk(t): d = base(t); d.update(hip=(0, 7 * sin(t), 8 * sin(t), .03 * sin(t), 0, .035 * abs(cos(t))), legL=(26 * sin(t), 0, 0), legR=(-26 * sin(t), 0, 0), shinL=(-24 * max(0, cos(t)), 0, 0), shinR=(-24 * max(0, -cos(t)), 0, 0), armR=(12 * sin(t), 0, 0), armL=(-18 * sin(t), 0, 0), body=(5, -5 * sin(t), -6 * sin(t))); return d
    def lean(t): d = base(t); d.update(body=(16, 12 + 3 * sin(t), 14), hip=(0, -10, 6), armR=(-62 + 4 * sin(t), 0, -12), foreR=(-20, 0, 0), jaw=(9 + 3 * sin(t * 2), 0, 0), eyeL=(-24, 12, 14), eyeR=(-20, -8, -10)); return d
    def scare(u): e = min(1, u * 3.2); j = sin(u * 60) * (1 - u) * 6; return {'hip': (0, j, 0, 0, -.25 * e, .1 * e), 'body': (-14 + 26 * e, j, j), 'jaw': (4 + 46 * e + j, 0, 0), 'armL': (-95 * e, 0, 40 * e), 'armR': (-105 * e + j * 2, 0, -34 * e), 'foreR': (-22 * e, 0, 0), 'finR': (0, 0, -48 + 44 * max(0, sin(u * 22))), 'finL': (0, 0, 40 * max(0, sin(u * 25))), 'eyeL': (-26 * e, -26 * e, 6 + j), 'eyeR': (-26 * e, 26 * e, -6 + j), **{f'side{n}{i}': (0, (-34 if n == 'R' else 34) * e + 14 * sin(u * 50 + i), 0) for n in 'LR' for i in (0, 1)}}

# ================================================================= DOTTIE
if WHO == 'dottie':
    bone('root', (0, 0, 0)); bone('base', (0, 0, .12), 'root'); bone('waist', (0, 0, .95), 'base'); bone('chest', (0, 0, 1.12), 'waist'); bone('head', (0, .02, 1.5), 'chest'); bone('jaw', (0, .16, 1.68), 'head'); bone('stalk0', (0, -.02, 2.2), 'head'); bone('stalk1', (0, -.1, 2.42), 'stalk0'); bone('stalk2', (0, -.38, 2.52), 'stalk1')
    for s, n in ((-1, 'L'), (1, 'R')): bone('arm' + n, (s * .23, 0, 1.38), 'chest'); bone('fore' + n, (s * .4, 0, 1.08), 'arm' + n); bone('hand' + n, (s * .42, -.1, .8), 'fore' + n); bone('fin' + n, (s * .42, .1, 1.85), 'head')
    on('base'); k.lathe([(0, .06), (.36, .06), (.4, .1), (.38, .16), (0, .16)], 'iron', n=30); [k.cyl((.28 * cos(a), .28 * sin(a), .045), .045, .04, 'brass', (0, 90, math.degrees(a)), n=12) for a in (.5, 1.57, 2.6, 3.7, 4.7, 5.8)]
    rows = []                                                  # a long mermaid gown with a torn hem
    for z, r, w in ((.13, .5, .06), (.2, .46, .055), (.32, .33, .035), (.5, .24, .012), (.72, .235, 0), (.9, .22, 0), (1.0, .16, 0)): rows.append([((r + w * sin(a / 40 * tau * 9)) * cos(a / 40 * tau), (r + w * sin(a / 40 * tau * 9)) * sin(a / 40 * tau) * .9, z + (.08 * abs(sin(a * 1.3)) if z < .15 else 0)) for a in range(40)])
    k.grid(rows, 'teal')
    for j in range(8):
        z = .4 + j * .075; r = (.29, .262, .25, .247, .246, .24, .23, .205)[j]
        for i in range(16):
            if R.random() < .87: a = (i + j % 2 / 2) / 16 * tau; k.ball((r * cos(a), r * .9 * sin(a), z), .05, 'teal' if (i + j) % 3 else 'coral', (1, .3, 1.1), (0, 0, math.degrees(a) + 90), 8, 6)
    k.ball((.16, -.17, .62), .07, 'black', (1, .4, 1.5)); wires((.13, -.2, .55), (.18, -.2, .7), 3, .03)
    on('waist'); k.cyl((0, 0, 1.03), .1, .16, 'iron'); [k.torus((0, 0, .98 + i * .045), .125, .018, 'dark', n=20, k=6) for i in range(4)]
    on('chest'); k.lathe([(.14, 1.1), (.21, 1.18), (.25, 1.3), (.22, 1.4), (.1, 1.46), (0, 1.47)], 'teal', sc=(1, .8, 1)); k.cyl((0, 0, 1.5), .07, .16, 'iron'); [k.ball((.17 * cos(a), .15 * sin(a) - .015, 1.47 - .03 * (sin(a) < 0) - .05 * max(0, -sin(a))), .032, 'white', u=12, v=8) for a in [i / 17 * tau for i in range(17)] if not 4.0 < a < 4.5]
    k.tube([(-.03, -.17, 1.4), (-.05, -.21, 1.3), (-.04, -.2, 1.16)], .004, 'white', k=4); k.ball((-.04, -.205, 1.14), .032, 'white')
    on('head'); c = (0, .02, 1.86)
    k.lathe([(0, .46), (.18, .43), (.34, .32), (.44, .15), (.47, -.04), (.45, -.1)], 'teal', c, (4, 0, 0), (1, .92, 1), n=40); k.lathe([(.44, -.1), (.3, -.02), (0, .02)], 'gum', c, (4, 0, 0), (1, .92, 1), n=40)
    k.lathe([(.47, 0), (.49, .02), (.47, .05)], 'coral', (0, .02, 1.77), (4, 0, 0), (1, .93, 1), n=40)
    for i in range(12): a = -pi / 2 + (i - 5.5) * .2; h = R.uniform(.1, .2); k.lathe([(.02, 0), (.014, -h * .5), (0, -h)], 'tooth', (.43 * cos(a), .02 + .4 * sin(a), 1.76), (R.uniform(-6, 6), 0, 0), n=8)
    eye((-.21, -.32, 1.98), .125, 'teal', (.1, 0), lash=5, droop=.3); eye((.22, -.3, 1.98), .125, dead=True); k.torus((.22, -.35, 1.98), .125, .018, 'iron', (90, 0, 20), n=24); wires((.17, -.42, 1.93), (.26, -.4, 1.86), 3, .05)
    [k.ball((s * .34, -.3, 1.82), .055, 'coral', (1, .3, .7), (0, 0, s * 45), 12, 8) for s in (-1, 1)]; k.ball((-.33, -.33, 1.83), .02, 'black', u=8, v=6); barnacles(16, c, (.45, .42, .43))
    for i in range(7): y = -.02 + i * .07; k.grid([[(-.006, y, 2.27 - i * .035), (.006, y, 2.27 - i * .035)], [(0, y + .1, 2.46 - i * .05 - (i % 2) * .05)] * 2], 'coral', smooth=False); k.tube([(0, y, 2.24 - i * .035), (0, y + .1, 2.47 - i * .05)], .01, 'iron', k=5, sub=1)
    on('jaw'); k.lathe([(.47, 0), (.5, -.05), (.46, -.18), (.33, -.29), (.1, -.33), (0, -.33)], 'teal', (0, -.03, 1.74), (-4, 0, 0), (1, .95, 1), n=40, flip=True); k.lathe([(.46, -.01), (.36, -.12), (0, -.18)], 'gum', (0, -.03, 1.74), (-4, 0, 0), (1, .95, 1), n=40); k.torus((0, -.03, 1.745), .475, .028, 'coral', (-4, 0, 0), n=40)
    for i in range(14): a = -pi / 2 + (i - 6.5) * .19; h = R.uniform(.13, .33) * (1 - .05 * abs(i - 6.5)); k.lathe([(.026, 0), (.018, h * .5), (0, h)], 'tooth', (.455 * cos(a), -.03 + .43 * sin(a), 1.74), (R.uniform(-4, 8), R.uniform(-7, 7), 0), n=8)
    on('stalk0'); k.tube([(0, -.02, 2.26), (0, -.05, 2.34), (0, -.1, 2.42)], .025, 'iron'); [k.torus((0, -.03 - i * .02, 2.28 + i * .035), .028, .008, 'teal', (20, 0, 0), n=10, k=5) for i in range(4)]
    on('stalk1'); k.tube([(0, -.1, 2.42), (0, -.22, 2.53), (0, -.38, 2.52)], .017, 'iron')
    on('stalk2'); k.tube([(0, -.38, 2.52), (0, -.5, 2.46), (0, -.54, 2.36)], .013, 'iron'); k.lathe([(.02, .06), (.05, .03), (.055, 0)], 'brass', (0, -.54, 2.32), n=14); k.ball((0, -.54, 2.27), .062, 'lure')
    for s, n in ((-1, 'L'), (1, 'R')):
        on('fin' + n); [k.tube([(s * .42, .08, 1.86), (s * (.6 + .02 * i), .12, 1.98 - i * .07), (s * (.78 - abs(i - 2) * .04), .16, 2.08 - i * .13)], .012, 'iron', k=5, sub=3) for i in range(5)]; g = [[(s * .42, .08, 1.9), (s * .42, .08, 1.82)]]; [k.grid([[(s * .43, .085, 1.86), (s * .43, .085, 1.85)], [(s * (.77 - abs(i - 2) * .04), .16, 2.08 - i * .13), (s * (.77 - abs(i - 1) * .04), .16, 1.95 - i * .13)]], 'coral', closed=True, smooth=False) for i in range(4) if not (s > 0 and i == 1)]
        on('arm' + n); k.ball((s * .23, 0, 1.38), .055, 'iron'); rod((s * .23, 0, 1.38), (s * .4, 0, 1.08), .02); k.ball((s * .25, 0, 1.38), .085, 'coral', (1, .8, 1))
        on('fore' + n); rod((s * .4, 0, 1.08), (s * .42, -.1, .8), .018); k.lathe([(.05, .27), (.047, .14), (.032, .0)], 'cream', (s * .42, -.095, .82), (19, 0, 0), n=16) if s < 0 else wires((s * .4, -.02, 1.08), (s * .42, -.12, .82), 5, .03)
        on('hand' + n); k.ball((s * .42, -.11, .77), .042, 'cream' if s < 0 else 'iron', (1, .7, 1.2)); [k.tube([(s * .42 + (i - 1.5) * .02, -.115, .75), (s * .42 + (i - 1.5) * .034, -.15, .66), (s * .42 + (i - 1.5) * .03, -.145, .56)], .011, 'cream' if s < 0 else 'iron', k=6, r2=.004) for i in range(4)]
    def base(t): return {'waist': (2 * sin(t), 5 * sin(t), 3 * sin(t)), 'head': (3 * sin(t * 2), -4 * sin(t), 7 * sin(t)), 'jaw': (3 + 3 * sin(t * 2), 0, 0), 'stalk0': (6 * sin(t * 2), 0, 6 * sin(t)), 'stalk1': (8 * sin(t * 2 - .6), 0, 9 * sin(t - .6)), 'stalk2': (10 * sin(t * 2 - 1.2), 0, 12 * sin(t - 1.2)), 'armL': (-8 + 5 * sin(t), 0, 8), 'foreL': (-55 + 6 * sin(t), 0, 0), 'handL': (0, 0, 10 * sin(t * 2)), 'armR': (3 * sin(t + 1), 0, -5), 'finL': (0, 14 * sin(t * 2), 0), 'finR': (0, -14 * sin(t * 2), 0)}
    def walk(t): d = base(t); d.update(base=(4 + 2 * sin(t * 2), 0, 3 * sin(t)), waist=(3, 12 * sin(t), 7 * sin(t)), head=(-4, -10 * sin(t), -8 * sin(t)), armL=(-34, 0, 26 + 8 * sin(t)), armR=(-30, 0, -26 + 8 * sin(t))); return d
    def lean(t): d = base(t); d.update(waist=(16, 0, 4 * sin(t)), head=(-8, 6 * sin(t), 16 + 3 * sin(t)), jaw=(14 + 4 * sin(t), 0, 0), armL=(-105, 0, 24), foreL=(-28 + 5 * sin(t * 2), 0, 0), handL=(35, 0, 0), armR=(-108, 0, -20), foreR=(-24 - 5 * sin(t * 2), 0, 0), handR=(35, 0, 0)); return d
    def scare(u): e = min(1, u * 3.4); j = sin(u * 64) * (1 - u) * 6; return {'waist': (30 * e, j, 0), 'head': (-34 * e + j, j, 12 * sin(u * 9) * e), 'jaw': (62 * e + j, 0, 0), 'stalk0': (-25 * e, 0, j * 3), 'stalk1': (j * 3, 0, j * 4), 'stalk2': (j * 4, 0, 0), 'armL': (-118 * e, 0, 42 * e), 'armR': (-122 * e, 0, -42 * e), 'foreL': (-22 + j, 0, 0), 'foreR': (-22 - j, 0, 0), 'finL': (0, 40 * sin(u * 40), 0), 'finR': (0, -40 * sin(u * 40), 0)}

# ================================================================= OLD FATHOM
if WHO == 'fathom':
    bone('root', (0, 0, 0)); bone('hip', (0, 0, 1.0), 'root'); bone('chest', (0, 0, 1.2), 'hip'); bone('head', (0, 0, 1.82), 'chest'); bone('hose', (0, .3, 2.15), 'head')
    for s, n in ((-1, 'L'), (1, 'R')): bone('arm' + n, (s * .36, 0, 1.68), 'chest'); bone('fore' + n, (s * .46, 0, 1.18), 'arm' + n); bone('hand' + n, (s * .47, -.06, .68), 'fore' + n); bone('leg' + n, (s * .17, 0, .98), 'hip'); bone('shin' + n, (s * .19, -.01, .54), 'leg' + n)
    def cloth(pts, m='canvas', n=30):                          # wrinkled tube
        rows = []
        for i, (x, y, z, r) in enumerate(pts): rows.append([(x + r * (1 + .05 * sin(a * 1.7 + i * 2.1) + .045 * sin(i * 2.3)) * cos(a / n * tau), y + r * (1 + .05 * sin(a * 1.3 + i)) * sin(a / n * tau), z + .012 * sin(a * .9 + i)) for a in range(n)])
        k.grid(rows, m)
    def seg(a, b, r1, r2, n=11): a, b = Vector(a), Vector(b); cloth([(*(b + (a - b) * i / n), r2 + (r1 - r2) * i / n) for i in range(n + 1)], n=24)
    on('hip'); cloth([(0, 0, .86, .12), (0, 0, .9, .25), (0, 0, 1.0, .29), (0, 0, 1.1, .28), (0, 0, 1.2, .29)]); k.torus((0, 0, 1.12), .3, .035, 'dark', n=30); [k.box((.31 * cos(a), .31 * sin(a), 1.12), (.12, .07, .13), 'iron', (0, 0, math.degrees(a) + 90), bev=.02) for a in (-2.6, -2.1, -1.57, -1.0, -.5, .6, 2.5)]
    on('chest'); cloth([(0, 0, 1.18 + i * .06, r) for i, r in enumerate((.285, .3, .31, .325, .335, .34, .33, .3, .22))]); k.lathe([(.4, 0), (.43, .03), (.4, .12), (.3, .22), (.23, .25)], 'brass', (0, 0, 1.56), sc=(1, .85, 1), n=36); [k.ball((.4 * cos(a), .34 * sin(a), 1.61), .02, 'iron', u=8, v=6) for a in [i / 12 * tau for i in range(12)]]
    k.box((0, -.32, 1.36), (.26, .07, .2), 'iron', bev=.03); k.text('14', (0, -.36, 1.36), .15, 'cream', ex=.004); k.ball((.2, -.24, 1.42), .06, 'black', (1, .5, 1.6)); k.box((0, .33, 1.4), (.3, .14, .4), 'iron', bev=.04); [k.tube([(s * .1, .3, 1.55), (s * .28, .12, 1.7), (s * .2, -.2, 1.62)], .02, 'dark') for s in (-1, 1)]
    on('head'); k.lathe([(.23, 0), (.25, .04), (.23, .08), (.2, .1), (.24, .16), (.285, .3), (.27, .42), (.2, .53), (.09, .59), (0, .6)], 'brass', (0, 0, 1.8), n=40); k.torus((0, 0, 1.84), .245, .025, 'brass', n=36)
    k.cyl((0, -.24, 2.1), .19, .13, 'brass', (90, 0, 0), n=36); k.torus((0, -.31, 2.1), .175, .03, 'brass', (90, 0, 0), n=36); k.cyl((0, -.3, 2.1), .155, .02, 'face', (90, 0, 0), n=36)
    [k.ball((.18 * cos(a), -.335, 2.1 + .18 * sin(a)), .013, 'iron', u=8, v=6) for a in [i / 10 * tau for i in range(10)]]; [k.cyl((s * .27, -.02, 2.12), .085, .06, 'brass', (0, 90, 0), n=20) or k.cyl((s * .295, -.02, 2.12), .06, .02, 'black', (0, 90, 0), n=20) for s in (-1, 1)]
    # what is left of the grille, and something in the water behind it
    k.tube([(-.07, -.35, 1.95), (-.065, -.36, 2.25)], .011, 'iron', sub=1); k.tube([(.03, -.35, 1.94), (.035, -.36, 2.26)], .011, 'iron', sub=1); k.tube([(.11, -.35, 1.97), (.13, -.4, 2.06)], .011, 'iron', sub=1); k.tube([(-.15, -.355, 2.12), (.15, -.355, 2.12)], .011, 'iron', sub=1)
    k.tube([(-.13, -.315, 2.04), (-.05, -.315, 2.01), (.04, -.315, 2.05), (.1, -.315, 2.14), (.04, -.315, 2.2), (-.05, -.315, 2.18)], .021, 'black', r2=.008); k.ball((-.13, -.325, 2.045), .028, 'black', u=10, v=8); k.ball((-.135, -.35, 2.052), .008, 'eye', u=6, v=4); barnacles(40, (0, .02, 2.08), (.28, .28, .3), .05); k.cyl((.12, .2, 2.32), .04, .1, 'brass', (-40, 30, 0), n=12)
    [k.tube([(R.uniform(-.2, .2), .24, R.uniform(1.9, 2.3)), (R.uniform(-.2, .2), .34, 1.7), (R.uniform(-.25, .25), .36, R.uniform(1.2, 1.5))], .014, 'teal', k=5, r2=.003) for _ in range(9)]
    on('hose'); k.tube([(0, .27, 2.18), (.03, .45, 2.1), (.12, .52, 1.6), (.1, .45, 1.0), (.2, .5, .55), (.16, .56, .42)], .036, 'dark', k=10); [k.torus((.03 + .02 * i, .43 + .02 * i, 2.1 - .1 * i), .04, .008, 'dark', (30, 0, 0), n=12, k=5) for i in range(3)]
    for s, n in ((-1, 'L'), (1, 'R')):
        on('arm' + n); k.ball((s * .36, 0, 1.68), .13, 'canvas'); seg((s * .36, 0, 1.68), (s * .46, 0, 1.18), .125, .1)
        on('fore' + n); k.ball((s * .46, 0, 1.18), .105, 'canvas'); seg((s * .46, 0, 1.18), (s * .47, -.06, .7), .1, .085); k.torus((s * .47, -.055, .72), .088, .022, 'brass', n=20)
        on('hand' + n); k.ball((s * .47, -.07, .62), .075, 'dark', (1, .7, 1.2)); [k.tube([(s * .47 + (i - 1.5) * .038, -.075, .57), (s * .47 + (i - 1.5) * .056, -.12, .44), (s * .47 + (i - 1.5) * .05, -.1, .28 - .03 * (i in (1, 2)))], .021, 'dark', k=8, r2=.012) for i in range(4)]; k.tube([(s * .41, -.08, .62), (s * .36, -.13, .52), (s * .37, -.15, .43)], .022, 'dark', k=8)
        on('leg' + n); seg((s * .17, 0, 1.0), (s * .19, -.01, .54), .165, .12)
        on('shin' + n); k.ball((s * .19, -.01, .54), .125, 'canvas'); seg((s * .19, -.01, .54), (s * .19, 0, .14), .12, .115); k.torus((s * .19, 0, .2), .12, .022, 'brass', n=20); k.box((s * .19, -.07, .08), (.21, .42, .16), 'iron', bev=.05); k.ball((s * .19, -.21, .07), .115, 'brass', (1, 1, .85))
    def base(t): return {'chest': (2 * sin(t), 2 * sin(t), 0), 'head': (4 + 2 * sin(t * 2), 6 * sin(t), 9 + 3 * sin(t)), 'armL': (3 * sin(t), 0, 4), 'armR': (-3 * sin(t), 0, -4), 'foreL': (-6, 0, 0), 'foreR': (-6, 0, 0), 'handL': (8 * sin(t * 2), 0, 0), 'handR': (-8 * sin(t * 2), 0, 0), 'hose': (4 * sin(t), 0, 6 * sin(t))}
    def walk(t): d = base(t); d.update(hip=(4, 4 * sin(t), 5 * sin(t), .04 * sin(t), 0, .03 * abs(cos(t))), chest=(8, -8 * sin(t), 0), head=(-6, 0, 14 * sin(t)), legL=(24 * sin(t), 0, 0), legR=(-24 * sin(t), 0, 0), shinL=(-26 * max(0, cos(t)), 0, 0), shinR=(-26 * max(0, -cos(t)), 0, 0), armL=(-16 * sin(t), 0, 5), armR=(16 * sin(t), 0, -5)); return d
    def lean(t): d = base(t); d.update(chest=(14, 0, 0), head=(-6, 0, 26 + 3 * sin(t)), armL=(-88 + 3 * sin(t), 0, 6), armR=(-84 - 3 * sin(t), 0, -6), foreL=(-14, 0, 0), foreR=(-14, 0, 0), handL=(-18, 0, 0), handR=(-18, 0, 0)); return d
    def scare(u): e = min(1, u * 3); j = sin(u * 58) * (1 - u) * 6; return {'chest': (22 * e, j, 0), 'head': (-14 * e + j, j, 30 * sin(u * 8) * e), 'armL': (-104 * e, 0, -8 * e + j), 'armR': (-104 * e, 0, 8 * e + j), 'foreL': (-16, 0, 0), 'foreR': (-16, 0, 0), 'handL': (-34 * e + j * 3, 0, 0), 'handR': (-34 * e - j * 3, 0, 0), 'hose': (j * 6, 0, j * 6)}

# ================================================================= MAESTRO INKWELL
if WHO == 'inkwell':
    bone('root', (0, 0, 0)); bone('body', (0, 0, .85), 'root'); bone('head', (0, 0, 1.12), 'body'); bone('mantle', (0, .1, 1.5), 'head'); bone('beak', (0, -.2, 1.04), 'head')
    ARMS = []; NS = 7
    for i in range(6):
        a = (-pi / 2 + (i - 2.5) * .62) if i in (0, 5) else (-pi / 2 + (-.95, .95, -2.2, 2.2)[i - 1]); up_ = i in (0, 5); s = -1 if i in (0, 1, 3) else 1
        if up_: s = -1 if i == 0 else 1; pts = [(s * .2, -.08, .98), (s * .42, -.12, 1.08), (s * .62, -.16, 1.02), (s * .72, -.26, .88), (s * .7, -.4, .8), (s * .6, -.5, .84), (s * .55, -.52, .95), (s * .6, -.5, 1.04)]
        else: c_, s_ = cos(a), sin(a); pts = [(c_ * r, s_ * r, z) for r, z in ((.16, .88), (.36, .84), (.5, .6), (.55, .34), (.6, .13), (.74, .05), (.88, .07), (.96, .16))]
        ARMS.append(pts)
        for j in range(NS): bone(f'a{i}_{j}', pts[j], 'body' if j == 0 else f'a{i}_{j-1}')
    on('body'); k.ball((0, 0, .92), .24, 'plum', (1, .9, .8)); k.cyl((0, 0, 1.05), .12, .2, 'iron')
    rows = [[((r + .035 * sin(a * tau / 48 * 12)) * cos(a / 48 * tau), (r + .035 * sin(a * tau / 48 * 12)) * sin(a / 48 * tau), z) for a in range(48)] for r, z in ((.3, .96), (.24, 1.02), (.13, 1.04))]; k.grid(rows, 'cream'); [k.lathe([(0, 0), (.02, .02), (.085, .13), (.07, .15), (0, .15)], 'coral', (0, -.3, .99), (0, q * 90, 0), (1, .5, 1), n=12) for q in (-1, 1)]; k.ball((0, -.31, .99), .035, 'coral')
    on('head'); k.ball((0, 0, 1.24), .3, 'plum', (1, .9, .82)); k.ball((.13, -.22, 1.22), .06, 'plum', (1.2, .8, .8))
    eye((-.13, -.23, 1.32), .105, 'plum', (.05, 0), droop=.3); eye((.14, -.23, 1.32), .105, 'plum', (-.05, 0), droop=.12); k.torus((.14, -.33, 1.32), .118, .014, 'brass', (90, 0, 8), n=28); k.tube([(.25, -.32, 1.28), (.31, -.25, 1.1), (.22, -.24, .98)], .005, 'brass', k=5)
    [k.ball((R.uniform(-.22, .22), -.2 + R.uniform(0, .03), 1.46 + R.uniform(-.02, .05)), R.uniform(.015, .03), 'pale', u=8, v=6) for _ in range(9)]; k.ball((-.24, -.06, 1.16), .08, 'black', (.5, 1, 1)); wires((-.27, -.1, 1.12), (-.28, -.05, 1.22), 3, .03)
    on('mantle'); k.lathe([(.26, -.12), (.32, .05), (.36, .22), (.33, .38), (.22, .5), (0, .55)], 'plum', (0, .06, 1.46), (-16, 0, 0), n=36); [k.torus((0, .06 + .29 * (.05 + i * .12), 1.5 + i * .12), .335 + .02 * sin(i * 1.5), .012, 'pale', (-16, 0, 0), n=36, k=5) for i in range(3)]; barnacles(18, (0, .14, 1.66), (.35, .36, .36), .1)
    k.lathe([(.2, 0), (.19, .02), (.14, .1), (.12, .2), (.07, .25), (0, .26)], 'brass', (.05, .2, 1.98), (-20, 12, 0), n=28); k.torus((.055, .285, 2.25), .035, .011, 'brass', (90, 0, 0), n=16)          # a ship's bell for a hat
    on('beak'); k.lathe([(.085, .06), (.09, 0), (.05, -.05)], 'gum', (0, -.24, 1.08), (90, 0, 0), n=18); k.lathe([(.055, 0), (.045, .05), (0, .11)], 'dark', (0, -.27, 1.06), (110, 0, 0), n=12)
    flush(); cur[0] = None
    for i, pts in enumerate(ARMS):                              # smooth skinned arms: weights blend along the chain
        V_ = [Vector(p) for p in pts]; k.tube(pts, .075, 'plum', k=12, sub=6, r2=.012)
        Q = [V_[j].lerp(V_[j + 1], f) for j in range(NS) for f in (0, .33, .66)]
        for q, c_ in enumerate(Q):
            t = q / len(Q); d = (V_[min(q // 3 + 1, NS)] - V_[q // 3]).normalized(); dn = (Vector((0, 0, -1)) if i not in (0, 5) else Vector((0, .4, -1))); dn = (dn - d * dn.dot(d)); dn = (dn if dn.length > .1 else Vector((0, 1, 0))).normalized(); r = .075 + (.012 - .075) * t; e = dn.to_track_quat('Z', 'Y').to_euler(); k.torus(c_ + dn * r * .9, r * .36, r * .16, 'pale', [math.degrees(v) for v in e], n=10, k=5)
        if i == 5: k.tube([(.56, -.5, .98), (.66, -.66, 1.3), (.7, -.72, 1.42)], .009, 'white', k=6, r2=.004); k.ball((.55, -.49, .95), .022, 'coral')
        [k.torus(V_[j], .08 - .009 * j, .014, 'brass', [math.degrees(v) for v in (V_[j + 1] - V_[j - 1]).to_track_quat('Z', 'Y').to_euler()], n=18, k=6) for j in (2, 4)]
        k.bm.verts.ensure_lookup_table()
        for v in [v for v in k.bm.verts if not v[k.dl]]:
            b = min(((v.co - (V_[j] + (V_[j + 1] - V_[j]) * max(0, min(1, (v.co - V_[j]).dot(V_[j + 1] - V_[j]) / (V_[j + 1] - V_[j]).length_squared))).x * Vector((1, 0, 0)) - Vector((0, (V_[j] + (V_[j + 1] - V_[j]) * max(0, min(1, (v.co - V_[j]).dot(V_[j + 1] - V_[j]) / (V_[j + 1] - V_[j]).length_squared))).y, (V_[j] + (V_[j + 1] - V_[j]) * max(0, min(1, (v.co - V_[j]).dot(V_[j + 1] - V_[j]) / (V_[j + 1] - V_[j]).length_squared))).z))).length, j) for j in range(NS))[1]
            f = max(0, min(1, (v.co - V_[b]).dot(V_[b + 1] - V_[b]) / (V_[b + 1] - V_[b]).length_squared)); I = lambda j: ORDER.index(f'a{i}_{j}')
            if f < .5 and b > 0: v[k.dl][I(b)] = .5 + f; v[k.dl][I(b - 1)] = .5 - f
            elif f >= .5 and b < NS - 1: v[k.dl][I(b)] = 1.5 - f; v[k.dl][I(b + 1)] = f - .5
            else: v[k.dl][I(b)] = 1.
    def curl(t, A, B, lift=0): return {f'a{i}_{j}': ((A if i in (0, 5) else B) * sin(t - j * .7 + i * 1.3) + lift * (i in (0, 5)) * (j < 2), 0, (A if i in (0, 5) else B) * .8 * cos(t - j * .6 + i * 2)) for i in range(6) for j in range(NS)}
    def base(t): d = curl(t, 7, 3); d.update(head=(3 * sin(t), 7 * sin(t), 8 * sin(t)), mantle=(4 * sin(t * 2), 0, 3 * sin(t)), beak=(8 * sin(t * 3), 0, 0), body=(0, 0, 2 * sin(t), 0, 0, .015 * sin(t * 2))); return d
    def walk(t): d = curl(t, 12, 11); d.update(body=(8, 5 * sin(t), 6 * sin(t), .03 * sin(t), 0, .04 * sin(t * 2)), head=(-6, -5 * sin(t), -5 * sin(t)), mantle=(8 * sin(t * 2), 0, 0)); return d
    def lean(t): d = curl(t * 1, 10, 4, -28); d.update(body=(10, 0, 0), head=(-4, 10 * sin(t), 18), beak=(16 * max(0, sin(t * 4)), 0, 0), mantle=(5 * sin(t * 2), 0, 0)); return d
    def scare(u): e = min(1, u * 3.2); j = sin(u * 62) * (1 - u) * 6; d = curl(u * 26, 15, 22, -46 * e); d.update(body=(12 * e, j, j, 0, -.2 * e, .1 * e), head=(-8 * e + j, j, 0), mantle=(22 * e + j, 0, j * 2), beak=(-34 * e, 0, 0, 0, -.07 * e, 0)); return d
flush()

# ================================================================= RIG
o = k.make(); o.name = WHO; [o.vertex_groups.new(name=n) for n in ORDER]
ad = bpy.data.armatures.new('rig_' + WHO); arm = bpy.data.objects.new('rig_' + WHO, ad); sc.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
for n in ORDER:
    b = ad.edit_bones.new(n); b.head = BONES[n][0]; b.tail = b.head + Vector((0, 0, .1)); b.roll = 0
    if BONES[n][1]: b.parent = ad.edit_bones[BONES[n][1]]
bpy.ops.object.mode_set(mode='OBJECT'); print(WHO, 'faces', len(o.data.polygons), 'axes', [tuple(round(v, 1) for v in c) for c in ad.bones['root'].matrix_local.to_3x3().col])
o.parent = arm; o.modifiers.new('rig', 'ARMATURE').object = arm
def pose(d):
    """Angles are in model space: (pitch forward, turn, roll, dx, dy, dz)."""
    for n in ORDER:
        r = d.get(n, (0, 0, 0)); p = arm.pose.bones[n]; p.rotation_mode = 'QUATERNION'; B = ad.bones[n].matrix_local.to_3x3(); W_ = Euler([math.radians(v) for v in (r[0], r[2], r[1])], 'YXZ').to_matrix()
        p.rotation_quaternion = (B.inverted() @ W_ @ B).to_quaternion(); p.location = B.inverted() @ Vector(r[3:6] if len(r) > 3 else (0, 0, 0))
sc.render.fps = 24; arm.animation_data_create(); ACTS = {}
for name, fr, fn in (('idle', 84, base), ('walk', 34, walk), ('lean', 66, lean), ('scare', 34, scare)):
    act = bpy.data.actions.new(name); act.use_fake_user = True; arm.animation_data.action = act; ACTS[name] = act
    for f in range(0, fr + 1, 2):
        pose(fn(f / fr * (1 if name == 'scare' else tau)))
        for n in ORDER: p = arm.pose.bones[n]; p.keyframe_insert('rotation_quaternion', frame=f); (n in ('hip', 'body', 'base', 'beak') and p.keyframe_insert('location', frame=f))
def render(name, act, f, path, cam=((-1.3, -3.6, 1.5), (0, 0, 1.15)), fov=42, w=420, h=620, smp=40):
    arm.animation_data.action = ACTS[act]; arm.animation_data.action_slot = ACTS[act].slots[0]; sc.frame_set(f); c = bpy.data.objects.get('pc')
    if not c:
        c = bpy.data.objects.new('pc', bpy.data.cameras.new('pc')); sc.collection.objects.link(c); light('k', (-1.8, -2.2, 3), '#ffd2a0', 170, .4); light('r', (2, 1.6, 2.4), '#35d0d8', 190, .4); light('f', (1.6, -2.4, .7), '#ff7050', 26, .5)
    c.location = cam[0]; c.rotation_euler = (Vector(cam[1]) - Vector(cam[0])).to_track_quat('-Z', 'Y').to_euler(); c.data.angle = math.radians(fov); sc.camera = c; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.cycles.samples = smp; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
if MODE == 'preview':
    render(WHO, 'idle', 10, f'{OUT}/c_{WHO}_a.png'); render(WHO, 'scare', 16, f'{OUT}/c_{WHO}_b.png', ((0, -2.6, 1.9), (0, 0, 1.4)), 50)
else:
    arm.animation_data.action = None; pose({}); bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, f'{WHO}.blend'), compress=True)
    unwrap([o], .002); p = bake([o], 'T_' + WHO, 1024, 24, True, OUT); a = baked_mat('soft', p, .55, 0); b = baked_mat('metal', p, .4, .7); g = {m.name: m for m in o.data.materials if m.name.startswith('GLOW_')}
    names = [m.name for m in o.data.materials]; met = [m.get('metal', 0) > .3 for m in o.data.materials]; new = [a, b] + list(g.values()); idx = [new.index(g[n]) if n in g else int(met[i]) for i, n in enumerate(names)]; fi = [idx[f.material_index] for f in o.data.polygons]
    o.data.materials.clear(); [o.data.materials.append(m) for m in new]; o.data.polygons.foreach_set('material_index', fi); o.data.uv_layers.remove(o.data.uv_layers['pic']); arm.animation_data.action = ACTS['idle']
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); arm.select_set(True); bpy.ops.export_scene.gltf(filepath=f'{OUT}/{WHO}.glb', use_selection=True, export_format='GLB', export_animation_mode='ACTIONS', export_optimize_animation_size=True, export_yup=True); print('DONE', WHO, os.path.getsize(f'{OUT}/{WHO}.glb'))
