"""Marrow Bay Aquarium: nine camera rooms, the keeper's office and the deep tank, laid out as one real building.
usage: python build_map.py <texdir> <outdir> preview [room] | bake"""
import sys, json, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
TEX, OUT, MODE = sys.argv[1:4]; ONLY = sys.argv[4] if len(sys.argv) > 4 else None
sc = reset()
mat('wall', '#b5ac86', '#2f6f69', kind='wall', grime=.6); mat('tile', '#c9c3a4', '#2c6b69', kind='check', scale=2., grime=.6); mat('dtile', '#5b6a62', '#26393a', kind='check', scale=2., grime=.7)
mat('conc', '#6b7068', '#4b524c', grime=.7); mat('ceil', '#77786a', '#4a4b40', grime=.8); mat('iron', '#46524e', '#6b3a1c', grime=.7); mat('rust', '#7a4424', '#3d2413', grime=.6); mat('brass', '#b17a34', '#5e6b45', grime=.5)
mat('coral', '#c04a30', '#8a3523', grime=.5); mat('cream', '#dccfa4', '#a9996d', grime=.45); mat('teal', '#1f7773', '#155250', grime=.5); mat('wood', '#7b5330', '#4e321b', grime=.5, scale=6); mat('dark', '#14191a', '#20292a', grime=.3); mat('bone', '#cfc7a6', '#8f8663', grime=.6)
mat('velvet', '#7a1626', '#4a0c18', grime=.45, scale=1.2); mat('tent', '#c04a30', '#dccfa4', kind='stripe', scale=2.2, grime=.5); mat('sand', '#8e8a68', '#5f6b52', grime=.4); mat('kelp', '#3e5a22', '#22380f', grime=.3); mat('rock', '#3f4c45', '#28332e', grime=.4); mat('plush', '#c9432b', '#a13322', grime=.35, scale=9); mat('white', '#e8e2cc', grime=.2); mat('black', '#050505', grime=0); mat('blue', '#26506e', '#1b3a50', grime=.4); mat('yellow', '#c79a2a', '#8d6b1b', grime=.5); mat('blood', '#2c0b08', '#4a120c', grime=.3)
for g, c, p in (('warm', '#ffc680', 9), ('neonC', '#ff5a3a', 2.6), ('neonT', '#3affe0', 1.8), ('jelly', '#6a4fd8', .8), ('water', '#0f6f78', .5), ('red', '#ff2010', 8), ('eye', '#ffe9a0', 6), ('screen', '#5affc8', 1.6), ('moon', '#8fc8d8', 2)): glow(g, c, p)
for p in ('poster', 'rules', 'kid1', 'kid2', 'kid3', 'missing', 'board', 'mural', 'tally'): pic(p, f'{TEX}/{p}.png')
INFO = {'rooms': {}, 'lights': []}; KITS = []

def room(id, x0, x1, y0, y1, h, floor='tile', wall='wall', ceil='ceil', open_=()):
    """One-sided shell. open_: (side, centre, width, height)."""
    k = Kit('R_' + id); KITS.append(k); k.id = id; k.box_ = (x0, x1, y0, y1, h)
    def pl(a, b, c, d, m, n=1):
        P = [Vector(q) for q in (a, b, c, d)]; f = k.bm.faces.new([k.bm.verts.new(q) for q in P]); f.material_index = k._mi(m)
    pl((x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0), floor); pl((x0, y1, h), (x1, y1, h), (x1, y0, h), (x0, y0, h), ceil)
    for side, a, b, f in (('S', x0, x1, lambda t, z: (t, y0, z)), ('N', x1, x0, lambda t, z: (t, y1, z)), ('W', y1, y0, lambda t, z: (x0, t, z)), ('E', y0, y1, lambda t, z: (x1, t, z))):
        sg = 1 if b > a else -1; cur = a; ops = sorted([o for o in open_ if o[0] == side], key=lambda o: sg * o[1])
        for o in ops:
            s0, s1 = o[1] - sg * o[2] / 2, o[1] + sg * o[2] / 2; z0 = o[4] if len(o) > 4 else 0
            pl(f(s0, 0), f(cur, 0), f(cur, h), f(s0, h), wall); pl(f(s1, o[3]), f(s0, o[3]), f(s0, h), f(s1, h), wall)
            if z0: pl(f(s1, 0), f(s0, 0), f(s0, z0), f(s1, z0), wall)
            cur = s1
        pl(f(b, 0), f(cur, 0), f(cur, h), f(b, h), wall)
        n = {'S': (0, 1), 'N': (0, -1), 'W': (1, 0), 'E': (-1, 0)}[side]
        for o in ops:                                   # door frame fills the gap to the next room
            for s in (-1, 1): q = f(o[1] + s * (o[2] / 2 + .05), o[3] / 2); k.box((q[0] - n[0] * .1, q[1] - n[1] * .1, q[2]), (.34 if n[0] else .1, .34 if n[1] else .1, o[3]), 'coral')
            q = f(o[1], o[3] + .06); k.box((q[0] - n[0] * .1, q[1] - n[1] * .1, q[2]), (.34 if n[0] else o[2] + .2, .34 if n[1] else o[2] + .2, .12), 'coral')
        # skirting and cornice
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        k.box((cx if n[1] else (x0 if n[0] > 0 else x1), cy if n[0] else (y0 if n[1] > 0 else y1), h - .09), (x1 - x0 if n[1] else .12, y1 - y0 if n[0] else .12, .18), 'iron')
    return k
def cam(id, name, p, t, fov, spots): INFO['rooms'][id] = dict(name=name, pos=p, look=t, fov=fov, spots=spots)
def lamp(k, p, col='#ffc680', w=60, L=.4, g='warm', drop=.5, glowname=None):
    k.cyl((p[0], p[1], p[2] + .06), .03, drop, 'iron', n=8); k.lathe([(.05, .12), (.12, .08), (.3, -.06), (.31, -.08)], 'teal', p); k.ball((p[0], p[1], p[2] - .03), .085, g, u=12, v=8)
    light('L', (p[0], p[1], p[2] - .2), col, w, .12); INFO['lights'].append(dict(room=k.id, p=list(p), c=col, w=w))
def plush(k, p, yaw=0, s=1., eye='white', tilt=0):
    M0 = k.M; k.M = M0 @ Kit.X(p, (0, tilt, yaw), s)
    k.ball((0, 0, .14), .17, 'plush', (1.2, .9, .8), u=12, v=8)
    for q in (-1, 1):
        k.ball((q * .25, -.08, .2), .07, 'plush', (1, .8, 1.3), u=8, v=6); k.ball((q * .07, -.1, .29), .045, eye, u=8, v=6); k.ball((q * .07, -.142, .29), .017, 'black', u=6, v=4)
        for i in range(3): k.box((q * .18, .03 - i * .05, .03), (.14, .03, .03), 'plush', (0, q * 30, 0))
    k.torus((0, -.13, .14), .05, .008, 'black', (-90, 0, 0), n=8, k=4, arc=180); k.M = M0
def puddle_stuff(k, n, m='wood'):
    x0, x1, y0, y1, h = k.box_
    for _ in range(n): k.box((R.uniform(x0 + .5, x1 - .5), R.uniform(y0 + .5, y1 - .5), .015), (R.uniform(.1, .4), R.uniform(.06, .25), .02), R.choice([m, 'cream', 'white']), (0, 0, R.uniform(0, 180)))
def hand(k, p, r, s=1., m='bone'):
    M0 = k.M; k.M = M0 @ Kit.X(p, r, s); k.ball((0, 0, 0), .05, m, (1, .25, 1.1), u=10, v=6)
    for i in range(4): k.tube([((i - 1.5) * .024, 0, .035), ((i - 1.5) * .034, -.005, .13 + (.02 if i in (1, 2) else 0))], .011, m, k=6, sub=2)
    k.tube([(.04, 0, -.01), (.085, -.005, .05)], .012, m, k=6, sub=2); k.M = M0
def chair(k, p, yaw=0, m='teal', fall=0):
    M0 = k.M; k.M = M0 @ Kit.X(p, (fall, 0, yaw))
    k.box((0, 0, .44), (.44, .42, .05), m, bev=.015); k.box((0, .2, .72), (.44, .05, .45), m, (-8, 0, 0), bev=.015)
    for a in (-1, 1):
        for b in (-1, 1): k.cyl((a * .18, b * .17, .22), .016, .44, 'iron', n=6)
    k.M = M0
def sign(k, t, p, s, m, yaw=0, back='dark', w=None):
    M0 = k.M; k.M = M0 @ Kit.X(p, (0, 0, yaw)); w = w or len(t) * s * .52 + .25
    if back: k.box((0, .05, 0), (w, .07, s * 1.45), back, bev=.02)
    k.text(t, (0, -.01, -.02), s, m); k.M = M0

# ---------------------------------------------------------------- OFFICE
k = room('office', -3, 3, -2.5, 2.5, 3, 'dtile', open_=(('W', 0, 1.5, 2.3), ('N', 0, 4.2, 2.55, .95)))
k.box((0, 2.5, .93), (4.5, .4, .1), 'coral'); k.box((0, 2.52, 2.6), (4.5, .3, .1), 'coral')
for x in (-2.13, -.72, .72, 2.13): k.box((x, 2.53, 1.75), (.1, .14, 1.65), 'brass')
for x in (-1.9, -1.2, -.4, .3, 1.1, 1.8):
    for z in (1.0, 2.52): k.cyl((x, 2.44, z), .03, .05, 'iron', (90, 0, 0), n=6)
k.box((0, 1.55, .78), (3.6, .85, .07), 'wood', bev=.015); k.box((-1.55, 1.6, .38), (.45, .7, .74), 'teal', bev=.02); k.box((1.55, 1.6, .38), (.45, .7, .74), 'teal', bev=.02)
for z in (.2, .45, .66): k.box((1.55, 1.23, z), (.36, .03, .18), 'cream', bev=.01); k.cyl((1.55, 1.2, z), .02, .05, 'brass', (90, 0, 0), n=8)
def crt(p, s, yaw, on, m='cream'):
    M0 = k.M; k.M = M0 @ Kit.X(p, (0, 0, yaw), s); k.box((0, .12, .2), (.5, .4, .4), m, bev=.03); k.box((0, .4, .2), (.32, .24, .28), 'dark', bev=.02); k.box((-.04, -.085, .22), (.36, .02, .29), 'screen' if on else 'black', bev=.008)
    for z in (.12, .2, .28): k.cyl((.19, -.09, z), .015, .03, 'dark', (90, 0, 0), n=8)
    k.M = M0
crt((-1.3, 1.6, .815), 1, 22, False); crt((-1.32, 1.66, 1.21), .8, 26, True, 'teal'); crt((1.35, 1.62, .815), 1.05, -24, True)
# phone off the hook, tape deck, mug, bulb crab, papers
k.box((.72, 1.45, .86), (.2, .22, .09), 'coral', bev=.02); k.cyl((.72, 1.4, .915), .06, .02, 'cream', n=16); k.tube([(.63, 1.45, .86), (.5, 1.2, .8), (.42, 1.08, .6), (.45, 1.06, .32)], .008, 'black', k=5); k.box((.45, 1.06, .24), (.05, .05, .2), 'coral', (10, 20, 0), bev=.015)
k.box((-.62, 1.42, .86), (.36, .24, .09), 'iron', bev=.015); 
for s in (-1, 1): k.cyl((-.62 + s * .085, 1.42, .915), .065, .015, 'dark', n=16)
k.lathe([(.0, 0), (.045, 0), (.05, .11), (.043, .11), (.038, .02), (0, .02)], 'white', (.3, 1.3, .815)); plush(k, (1.0, 1.32, .815), -20, .8)
for a in range(7): k.box((R.uniform(-.5, .3), R.uniform(1.25, 1.5), .818 + a * .002), (.2, .28, .002), 'white', (0, 0, R.uniform(-40, 40)))
k.quad((.02, 1.33, .84), .26, .2, 'kid1', (-90, 0, 12))
# right wall: board, drawings, missing notices; back wall tally and coat
k.quad((2.98, 1.1, 1.95), 1.25, .7, 'board', (0, 0, 90 + 180)); k.quad((2.98, -.15, 1.8), .52, .39, 'kid3', (0, 4, 270)); k.quad((2.98, -.05, 1.3), .5, .37, 'kid2', (0, -5, 270)); k.quad((2.98, .42, 1.42), .36, .48, 'missing', (0, 2, 270))
k.quad((-2.98, 1.65, 1.75), .7, .96, 'poster', (0, 2, 90)); k.quad((-1.2, -2.48, 1.7), 1.8, 1.2, 'tally', (0, 0, 180)); k.quad((2.98, -1.4, 2.1), .8, .52, 'rules', (0, -2, 270))
# the last keeper's coat, hat and boots, standing in the corner a little too upright
k.cyl((2.45, -2.35, 1.95), .025, .5, 'brass', (90, 0, 0), n=8); k.lathe([(.05, 1.72), (.2, 1.66), (.27, 1.5), (.29, 1.1), (.36, .55), (.33, .55), (0, 1.0)], 'yellow', (2.45, -2.05, 0), sc=(1, .6, 1)); k.lathe([(0, 1.98), (.13, 1.94), (.16, 1.82), (.3, 1.73), (.31, 1.72), (.12, 1.74), (0, 1.75)], 'yellow', (2.45, -2.05, 0), (6, 0, 0))
for s in (-1, 1): k.tube([(2.45 + s * .24, -2.05, 1.6), (2.45 + s * .36, -2.0, 1.25), (2.45 + s * .33, -1.9, .88)], .075, 'yellow', r2=.09); k.box((2.45 + s * .13, -1.98, .1), (.13, .3, .2), 'dark', bev=.04); hand(k, (2.45 + s * .33, -1.88, .8), (180, 0, 0), 1.1)
# shelf with a jar, a spare glass eye, a plush; overhead steam pipe with a grate; wall pipes
k.box((2.8, .4, 2.45), (.35, 2.6, .04), 'wood'); plush(k, (2.8, .9, 2.47), 75, .9); plush(k, (2.8, .3, 2.47), 110, .7, 'eye'); k.cyl((2.8, -.2, 2.62), .09, .28, 'teal'); k.ball((2.8, -.55, 2.56), .09, 'white'); k.ball((2.725, -.55, 2.56), .04, 'brass'); k.ball((2.70, -.55, 2.56), .02, 'black')
k.torus((0, .3, 2.97), .48, .06, 'brass'); k.cyl((0, .3, 2.99), .46, .02, 'black', n=28)
for i in (-2, -1, 1, 2): k.box((i * .15, .3, 2.95), (.03, .86 - abs(i) * .12, .03), 'iron')
k.tube([(-2.9, 2.35, 0), (-2.88, 2.35, 2.6), (-2.6, 2.33, 2.82), (2.6, 2.33, 2.82), (2.88, 2.35, 2.6), (2.9, 2.35, 0)], .07, 'brass', k=10, sub=6); k.tube([(0, .8, 2.88), (.02, 1.5, 2.84), (0, 2.3, 2.82)], .1, 'iron', k=10)
for i, y in enumerate((-.95, 1.0)): k.cyl((-2.9, y, 1.5), .06, 3, 'iron', n=10)
sign(k, 'KEEPER', (-2.93, 0, 2.62), .22, 'cream', 90, 'coral')
lamp(k, (0, -.6, 2.6), w=46); light('desk', (1.35, 1.35, 1.2), '#5affc8', 5, .2); light('tankglow', (0, 3.4, 2.2), '#2bb6c4', 70, .8); puddle_stuff(k, 14, 'cream')
INFO['office'] = dict(door=[-3, 0, 0], pipe=[0, .3, 2.95])

# ---------------------------------------------------------------- 9 WEST PASSAGE
k = room('c9', -13.3, -3.3, -1.5, 1.5, 3, 'dtile', open_=(('E', 0, 1.5, 2.3), ('W', 0, 1.6, 2.4), ('N', -10.8, 2., 2.5), ('S', -7.5, 1.6, 2.4)))
for i in range(5):                                           # lockers, one ajar with something looking out
    x = -5.0 - i * .52; aj = i == 3
    k.box((x, 1.3, 1.0), (.5, .4, 1.9), 'black' if aj else 'teal', bev=.015); k.box((x + (.2 if aj else 0), 1.08 - (.18 if aj else 0), 1.0), (.47, .03, 1.86), 'teal', (0, 0, 55 if aj else 0), bev=.008)
    for z in (1.6, 1.66, 1.72): k.box((x + (.19 if aj else 0), 1.055 - (.19 if aj else 0), z), (.25, .01, .02), 'black', (0, 0, 55 if aj else 0))
for s in (-1, 1): k.ball((-6.6 + s * .045, 1.09, 1.55), .02, 'eye', u=8, v=6)
for y, z, m, r in ((-1.36, 2.7, 'brass', .07), (-1.38, 2.5, 'coral', .05), (1.38, 2.72, 'iron', .09)): k.cyl((-8.3, y, z), r, 10, m, (0, 90, 0), n=10)
k.quad((-5.4, -1.48, 1.65), .8, 1.1, 'poster', (0, -3, 180)); k.quad((-9.3, 1.48, 1.7), .5, .66, 'missing', (0, 3, 0)); k.quad((-8.75, 1.48, 1.62), .5, .66, 'missing', (0, -4, 0)); k.quad((-8.2, 1.48, 1.72), .5, .66, 'missing', (0, 1, 0))
sign(k, 'STAFF ONLY', (-11.9, -1.43, 2.1), .26, 'cream', 180, 'coral'); k.text('GO HOME', (-10.0, -1.48, 1.5), .5, 'blood', (90, 0, 180), .004)
k.tube([(-3.7, -.6, .03), (-5, .3, .03), (-7, -.5, .03), (-9.4, .4, .03), (-12, -.2, .03)], .03, 'black', k=6); chair(k, (-11.9, 1.05, 0), 160, fall=0); plush(k, (-11.9, 1.05, .47), 100, 1.1)
for i in range(7): k.box((-4.2 - i * .75, (-.22 if i % 2 else .1), .006), (.3, .12, .008), 'black', (0, 0, 8 if i % 2 else -8), bev=.003)
lamp(k, (-6.4, 0, 2.75), '#ff9a5a', 48, drop=.3); lamp(k, (-10.8, 0, 2.6), '#68d8c8', 26, g='moon')
cam('c9', 'West passage', (-3.7, -.75, 2.2), (-9.5, .25, 1.0), 70, [(-9.6, .1, 0), (-7.2, .15, 0), (-5.8, -.1, 0)])

# ---------------------------------------------------------------- 4 OCEAN TUNNEL
k = room('c4', -12.8, -8.8, 1.8, 13.8, 3.4, 'conc', 'dark', 'dark', open_=(('S', -10.8, 2., 2.5), ('N', -10.8, 2.6, 2.7), ('W', 7.5, 1.8, 2.5)))
arc = [(-1.9 * math.cos(a / 14 * math.pi), .9 + 2.1 * math.sin(a / 14 * math.pi)) for a in range(15)]
rows = [[(-10.8 + x, y, z) for x, z in [(-1.9, 0)] + arc + [(1.9, 0)]] for y in (1.85, 6.5)]; k.grid(rows, 'water', closed=False)
rows = [[(-10.8 + x, y, z) for x, z in [(-1.9, 0)] + arc + [(1.9, 0)]] for y in (8.5, 13.75)]; k.grid(rows, 'water', closed=False)
for y in (1.95, 3.5, 5.0, 6.5, 8.5, 10.0, 11.5, 13.0, 13.7): k.tube([(-10.8 - 1.86, y, 0), (-10.8 - 1.86, y, .9)] + [(-10.8 + x * .98, y, z * .99) for x, z in arc] + [(-10.8 + 1.86, y, .9), (-10.8 + 1.86, y, 0)], .075, 'iron', sub=3)
for s in (-1, 1):
    for a, b in ((1.9, 6.4), (8.6, 13.7)): k.box((-10.8 + s * 1.7, (a + b) / 2, .35), (.12, b - a, .12), 'brass'); k.box((-10.8 + s * 1.78, (a + b) / 2, .15), (.22, b - a, .3), 'coral')
for i in range(26):                                           # shapes pressed on the outside of the glass
    s = R.choice((-1, 1)); y = R.choice((R.uniform(2.2, 6.2), R.uniform(8.8, 13.3))); hand(k, (-10.8 + s * (1.83 - .02), y, R.uniform(.9, 1.5)), (0, 0, 90 * s), R.uniform(1.2, 1.7), 'black')
for i in range(12): y = R.choice((R.uniform(2.2, 6), R.uniform(9, 13))); s = R.choice((-1, 1)); x = R.uniform(.4, 1.3); k.ball((-10.8 + s * x, y, .9 + 2.02 * math.sqrt(1 - (x / 1.9) ** 2)), .3, 'dark', (R.uniform(.5, 1.3), .7, .1), (0, s * x * 38, 0), 10, 6)
k.box((-9.7, 4.2, .42), (.42, 1.5, .08), 'wood', bev=.02); [k.box((-9.7, 4.2 + q * .6, .2), (.3, .08, .4), 'iron') for q in (-1, 1)]; plush(k, (-9.7, 4.5, .46), 40)
for s in (-1, 1): k.box((-9.7 + s * .08, 3.75, .54), (.09, .22, .16), 'yellow', bev=.03)
sign(k, 'THE DEEP WALK', (-10.8, 13.62, 2.85), .24, 'neonT', 0)
for y in (3.5, 8, 12): light('t', (-10.8, y, 2.6), '#2bc0c4', 30, .5); INFO['lights'].append(dict(room='c4', p=[-10.8, y, 2.9], c='#2bc0c4', w=18))
cam('c4', 'The deep walk', (-9.95, 2.2, 2.2), (-11.1, 9.5, .85), 72, [(-10.9, 10.8, 0), (-10.7, 7.6, 0), (-11.0, 5.6, 0)])

# ---------------------------------------------------------------- 1 GRAND LOBBY
k = room('c1', -17, -5, 14.1, 24.1, 6, open_=(('S', -10.8, 2.6, 2.7), ('W', 19, 3., 3.), ('E', 19, 2.4, 2.7)))
M0 = k.M; k.M = Kit.X((-11, 19.6, 4.5), (0, -7, 14))           # hanging whale skeleton
k.tube([(-3.9, 0, .1), (-2, 0, .35), (0, 0, .45), (2, 0, .3), (3.6, 0, -.1), (4.6, 0, -.4)], .1, 'bone', k=8, r2=.03)
for i in range(22): k.cyl((-3.4 + i * .36, 0, .28 + .2 * math.sin((i + 2) / 24 * 3.14)), .15 - i * .004, .13, 'bone', (0, 90, 0), n=8); k.box((-3.4 + i * .36, 0, .5 + .2 * math.sin((i + 2) / 24 * 3.14)), (.05, .04, .34 - i * .01), 'bone')
for i in range(10):
    r = .95 * math.sin((i + 2.2) / 13 * 3.14) + .1
    for s in (-1, 1): k.tube([(-2.7 + i * .38, 0, .4), (-2.75 + i * .38, s * r * .8, .1), (-2.65 + i * .38, s * r, -.5), (-2.5 + i * .38, s * r * .45, -1.05)], .035, 'bone', k=6, sub=5, r2=.018)
k.ball((-4.2, 0, .15), .5, 'bone', (1.1, .9, .8)); k.tube([(-4.5, 0, .25), (-5.6, 0, .1), (-6.5, 0, -.35)], .24, 'bone', r2=.07)
for s in (-1, 1): k.tube([(-3.95, s * .5, -.1), (-5.0, s * .75, -.45), (-6.0, s * .5, -.75), (-6.5, s * .08, -.8)], .1, 'bone', r2=.06); k.ball((-4.35, s * .36, .15), .15, 'black'); k.tube([(-2.4, s * .6, -.3), (-2.0, s * 1.4, -.7), (-1.6, s * 1.9, -1.1)], .07, 'bone', r2=.03)
for x in (-3, 0, 2.6): k.cyl((x, 0, 1.2), .008, 1.6, 'black', n=5)
k.M = M0
k.lathe([(1.15, 0), (1.15, 1.0), (1.25, 1.02), (1.25, 1.1), (1.1, 1.1)], 'coral', (-7.3, 21.6, 0)); k.lathe([(1.1, 2.3), (1.4, 2.32), (1.4, 2.5), (.5, 3.0), (0, 3.3)], 'tent', (-7.3, 21.6, 0)) # ticket booth
for a in range(8): k.cyl((-7.3 + 1.1 * math.cos(a * .785 + .4), 21.6 + 1.1 * math.sin(a * .785 + .4), 1.7), .04, 1.25, 'brass', n=8)
k.lathe([(0, 1.0), (.2, 1.0), (.24, 1.3), (.16, 1.5), (.06, 1.55), (.06, 1.62), (.12, 1.7), (.13, 1.82), (.07, 1.92), (0, 1.94)], 'cream', (-7.45, 21.5, 0), (4, 6, 0)); k.ball((-7.53, 21.38, 1.8), .03, 'black'); k.ball((-7.43, 21.36, 1.8), .03, 'black')
sign(k, 'TICKETS', (-7.9, 20.3, 2.4), .24, 'neonC', -28)
for i in range(3): 
    x = -12.6 + i * 1.8; k.box((x, 16.6, .5), (.18, .9, 1.), 'teal', bev=.03); [k.tube([(x + .1, 16.6, .85), (x + .1 + .75 * math.cos(q), 16.6 + .3 * math.sin(q), .75 + .4 * math.sin(q))], .022, 'brass', sub=2) for q in (0, 2.1, 4.2)]
sign(k, 'MARROW BAY AQUARIUM', (-11, 23.98, 4.7), .62, 'neonC', 0, 'teal', 7.6); k.lathe([(0, 0), (.75, 0), (.75, .1), (.68, .1), (.66, .05), (0, .05)], 'brass', (-11, 24.05, 3.35), (90, 0, 0)); k.lathe([(0, .06), (.65, .06)], 'white', (-11, 24.0, 3.35), (90, 0, 0)); k.box((-11.1, 23.9, 3.5), (.05, .02, .4), 'black', (0, -35, 0)); k.box((-10.85, 23.9, 3.3), (.05, .02, .34), 'black', (0, 110, 0))
k.quad((-15.2, 24.07, 2.2), 1.2, 1.64, 'poster'); k.quad((-13.4, 24.07, 2.0), .5, .66, 'missing', (0, 3, 0)); k.quad((-12.8, 24.07, 1.9), .5, .66, 'missing', (0, -5, 0)); k.quad((-16.97, 22.3, 2.1), 1.1, .72, 'rules', (0, 0, 90))
rows = [[(-16.6 + i * .5 + .1 * math.sin(j), 23.3 - j * .05 + .15 * math.sin(i * 1.7), 5.6 - j * .32 - (.16 * i) * (j > 4)) for i in range(5)] for j in range(9)]; k.grid(rows, 'tent', closed=False); k.grid([r[::-1] for r in rows], 'tent', closed=False)
for x, y in ((-15.8, 15.2), (-6.2, 15.2)): k.lathe([(.0, 0), (.4, 0), (.45, .5), (.38, .5), (.36, .42), (0, .42)], 'coral', (x, y, 0)); [k.tube([(x, y, .4), (x + .3 * math.cos(a), y + .3 * math.sin(a), 1.2), (x + .75 * math.cos(a), y + .75 * math.sin(a), 1.0 + .3 * (a % 1))], .035, 'kelp', k=5, r2=.004) for a in range(9)]
for p in ((-14.6, 17.4, 0), (-9.0, 22.9, 0), (-15.9, 20.9, 0)): plush(k, p, R.uniform(-60, 60), 1.1, tilt=R.choice((0, 90)))
puddle_stuff(k, 34); lamp(k, (-13.6, 18, 4.9), w=190, drop=2); lamp(k, (-8.3, 18.6, 4.9), '#ff9a5a', 100, drop=2); light('neon', (-11, 23.2, 4.7), '#ff5a3a', 26, .8); light('tick', (-7.3, 21.6, 2.2), '#ffb060', 14)
cam('c1', 'Grand lobby', (-5.7, 14.8, 4.3), (-12.0, 20.6, 1.5), 74, [(-13.2, 19.6, 0), (-10.4, 18.6, 0), (-8.6, 17.6, 0)])

# ---------------------------------------------------------------- 2 REVUE STAGE
k = room('c2', -28.3, -17.3, 14.6, 23.6, 5, open_=(('E', 19, 3., 3.),))
k.box((-26.3, 19.1, .3), (3.9, 7.6, .6), 'wood', bev=.03); k.box((-24.32, 19.1, .3), (.06, 7.7, .62), 'coral')
M0 = k.M; k.M = Kit.X((-27.9, 19.1, .6), (0, 0, 90))            # scallop shell bandstand
for i in range(13):
    a0, a1 = math.pi * i / 13, math.pi * (i + 1) / 13; rows = []
    for j in range(9): t = j / 8; r = .3 + 3.0 * t; rows.append([(-r * math.cos(a0 + (a1 - a0) * q / 5) * 1.08, -1.5 * t * t - .16 * math.sin(q / 5 * 3.14) * t, r * math.sin(a0 + (a1 - a0) * q / 5) * 1.12 + .1 * math.sin(q / 5 * 3.14) * t) for q in range(6)])
    k.grid(rows, 'coral' if i % 2 else 'cream', closed=False)
    a = (a0 + a1) / 2; k.ball((-3.32 * math.cos(a) * 1.08, -1.58, 3.32 * math.sin(a) * 1.12), .07, 'warm' if i not in (3, 8, 9) else 'dark', u=8, v=6)
k.M = M0
for s in (-1, 1):                                              # torn velvet curtains
    y0 = 19.1 + s * 4.0; rows = [[(-24.5 + .13 * math.sin(i * 1.5) + .02 * j, y0 - s * i * .13 * (1 - .25 * math.sin(j / 9 * 3.1)), 4.7 - j * .45 + (.35 * abs(math.sin(i * 2.1)) if j == 9 else 0)) for i in range(11)] for j in range(10)]; k.grid(rows, 'velvet', closed=False); k.grid([r[::-1] for r in rows], 'velvet', closed=False)
k.grid([[(-24.45 + .1 * math.sin(i * 1.4), 23.1 - i * .2, 4.75 - j * .25 - .22 * abs(math.sin(i * .39)) * j) for i in range(41)] for j in range(4)][::-1], 'velvet', closed=False)
for i, (y, n) in enumerate(((16.6, 'DOTTIE'), (18.3, 'PINCH'), (20.0, 'FATHOM'), (21.7, 'INKWELL'))): k.cyl((-26.0, y, .68), .62, .16, 'teal', n=24); k.torus((-26, y, .76), .62, .03, 'brass', n=24); sign(k, n, (-24.27, y, .3), .2, 'cream', 90, 'dark')
for i in range(8): k.lathe([(.0, .0), (.1, 0), (.12, .1), (.05, .16)], 'dark', (-24.55, 15.9 + i * .92, .6)); k.ball((-24.55, 15.9 + i * .92, .7), .05, 'warm' if i in (1, 2, 5, 6) else 'dark', u=8, v=6)
for r in range(3):                                             # the audience never left
    for c in range(6):
        p = (-22.3 + r * 1.25 + R.uniform(-.1, .1), 15.9 + c * 1.2 + R.uniform(-.08, .08), 0); f = r == 2 and c == 4; chair(k, p, -90 + R.uniform(-10, 10), 'teal' if (r + c) % 2 else 'coral', 80 if f else 0)
        if not f and (r, c) not in ((1, 1), (0, 5)): plush(k, (p[0], p[1], .47), -90 if (r, c) != (1, 3) else 62, 1.15, 'white' if (r, c) != (1, 3) else 'eye')
sign(k, 'TIDEPOOL REVUE', (-22.9, 23.5, 3.8), .5, 'neonT', 0, 'dark', 4.6); k.quad((-21, 14.63, 2.2), 1.2, 1.64, 'poster', (0, 5, 180)); puddle_stuff(k, 24)
for i in range(6): k.tube([(-28, 15 + i * 1.6, 4.7), (-24, 15.4 + i * 1.5, 4.2), (-20, 15.2 + i * 1.6, 4.7)], .012, 'black', k=4)
light('stg', (-23.2, 19.1, 4.4), '#ffb870', 260, .3, 85, (-26.3, 19.1, 1.2)); light('stgfill', (-25.0, 17, 1.0), '#ff7a50', 26, .4); light('stgf2', (-25., 21, 1.0), '#ff7a50', 26, .4); light('rv', (-21, 22.6, 3.8), '#3affe0', 18, .6); INFO['lights'] += [dict(room='c2', p=[-23.2, 19.1, 4.4], c='#ffb870', w=160), dict(room='c2', p=[-25, 18, 1.1], c='#ff7a50', w=30)]
cam('c2', 'Revue stage', (-18.0, 15.4, 3.7), (-26.4, 19.4, 1.2), 62, [(-26, 16.6, .76), (-26, 18.3, .76), (-26, 20.0, .76), (-26, 21.7, .76)])

# ---------------------------------------------------------------- 3 TOUCH POOL
k = room('c3', -4.7, 5.3, 15, 23, 4, open_=(('W', 19, 2.4, 2.7),))
k.lathe([(2.6, 0), (2.6, .62), (2.68, .66), (2.68, .74), (2.2, .74), (2.2, .1), (0, .1)], 'tile', (1, 19.2, 0), n=40); k.lathe([(2.5, .741), (2.35, .745)], 'coral', (1, 19.2, 0), n=40)
k.lathe([(2.19, .6), (0, .6)], 'water', (1, 19.2, 0), n=40, flip=True)
k.ball((1, 19.4, .4), .75, 'rock', (1.3, 1, .9)); k.ball((.2, 18.9, .4), .4, 'rock'); k.lathe([(.0, 0), (.18, 0), (.12, .3), (.2, .6), (.3, .7), (0, .72)], 'cream', (1, 19.4, .95))
for i in range(12): a = i * .73; r = R.uniform(1.0, 1.9); hand(k, (1 + r * math.cos(a), 19.2 + r * math.sin(a), .62), (R.uniform(-18, 18), R.uniform(-18, 18), R.uniform(0, 360)), 1.7, 'bone' if i % 3 else 'blue')
k.quad((.3, 22.97, 2.2), 7.2, 2.3, 'mural'); k.text('TOUCH US', (.3, 22.94, 3.55), .5, 'blood', (90, 0, 0), .004)
for i in range(6): 
    for s in (-1, 1): x = -3.6 + i * .62; k.box((x + s * .09, 15.5, .1), (.13, .28, .1), 'yellow', bev=.035); k.cyl((x + s * .09, 15.42, .22), .06, .22, 'yellow', n=10)
    k.cyl((-3.6 + i * .62, 15.06, 1.35), .02, .14, 'brass', (90, 0, 0), n=6)
    if i != 4: k.lathe([(.03, 1.3), (.13, 1.2), (.16, .8), (.2, .55)], ('yellow', 'coral', 'teal')[i % 3], (-3.6 + i * .62, 15.18, 0), sc=(1, .5, 1), n=12)
k.quad((-4.67, 21.7, 1.9), 1.1, .72, 'rules', (0, 0, 90)); k.quad((2.6, 15.03, 1.9), .7, .5, 'kid2', (0, 4, 180)); k.quad((3.6, 15.03, 2.0), .7, .5, 'kid1', (0, -4, 180)); 
for i in range(5): k.lathe([(0, 0), (.17, 0), (.22, .3), (.2, .3), (.16, .03), (0, .03)], 'coral' if i % 2 else 'blue', (4.3 + .15 * (i % 2), 16.6 + i * .5, 0), n=14)
for i in range(9): k.box((3.9 - i * .28, 17.4 - i * .18 + .12 * (i % 2), .006), (.2, .1, .008), 'black', (0, 0, 30), bev=.003)
lamp(k, (1, 19.2, 3.3), w=60); light('pool', (1, 18.4, 1.0), '#2bc6c0', 60, .8); INFO['lights'].append(dict(room='c3', p=[1, 18.6, .9], c='#2bc6c0', w=50)); puddle_stuff(k, 14)
cam('c3', 'Touch pool', (4.8, 15.5, 3.3), (-.6, 19.8, .9), 74, [(-2.6, 19.6, 0), (-2.3, 17.4, 0), (1.0, 21.9, 0)])

# ---------------------------------------------------------------- 5 JELLY GALLERY
k = room('c5', -23.1, -13.1, 4, 11, 4, 'dtile', 'dark', 'dark', open_=(('E', 7.5, 1.8, 2.5), ('S', -17, 1.8, 2.5)))
cols = [(-21.6, 9.6), (-19.2, 9.6), (-16.8, 9.6), (-14.6, 9.7), (-21.6, 5.4), (-19.2, 5.4)]
for i, (x, y) in enumerate(cols):
    k.lathe([(.75, 0), (.75, .55), (.68, .6), (.6, .6)], 'teal', (x, y, 0)); k.lathe([(.6, 3.3), (.7, 3.32), (.75, 3.4), (.75, 4)], 'teal', (x, y, 0))
    if i == 2:                                               # broken column and what spilled from it
        for a in range(14): t = a / 14 * 6.28; h = R.uniform(.1, .7); k.box((x + .58 * math.cos(t), y + .58 * math.sin(t), .6 + h / 2), (.2, .02, h), 'neonT' if a == 3 else 'teal', (0, R.uniform(-14, 14), math.degrees(t) + 90))
        for a in range(24): k.box((x + R.uniform(-1.3, 1.3), y - R.uniform(.7, 2), .012), (R.uniform(.05, .2), R.uniform(.05, .2), .012), 'teal', (0, 0, R.uniform(0, 90)))
        k.tube([(x, y - .5, .62), (x + .1, y - .85, .4), (x, y - 1.3, .05), (x + .3, y - 2.2, .04)], .1, 'velvet', r2=.02)
    else:
        k.cyl((x, y, 1.95), .56, 2.7, 'jelly' if i != 4 else 'water', n=26, cap=False)
        if i == 4: k.ball((x, y - .5, 2.0), .24, 'brass'); k.ball((x, y - .68, 2.0), .13, 'black'); k.lathe([(0, 1.75), (.2, 1.75), (.34, 1.5), (.3, 1.0), (.12, .7)], 'yellow', (x, y - .3, 0))
        else:
            for q in range(3): z = 1.2 + q * .7 + R.uniform(-.1, .1); a = R.uniform(3.6, 5.8); px, py = x + .5 * math.cos(a), y + .5 * math.sin(a); k.lathe([(0, .16), (.1, .13), (.17, .03), (.15, 0)], 'white', (px, py, z), n=14); [k.tube([(px + .1 * math.cos(b), py + .1 * math.sin(b), z), (px + .12 * math.cos(b), py + .1 * math.sin(b), z - .25), (px + .05 * math.cos(b), py + .1 * math.sin(b), z - .45)], .008, 'white', k=4, sub=3) for b in range(6)]
sign(k, 'THE CHOIR ROOM', (-18.6, 10.9, 3.55), .32, 'neonC', 0); k.quad((-23.07, 7.5, 2), 1.1, .72, 'rules', (0, 0, 90))
for i in range(5): k.box((-22 + i * .02, 6.6 + i * .42, .4), (.4, .4, .06), 'wood', bev=.01); k.cyl((-22, 6.6 + i * .42, .2), .1, .4, 'iron', n=8)
for x, y in cols[:2] + cols[3:4] + cols[5:]: light('j', (x, y + (-1.0 if y > 7 else 1.0), 2), '#9a7bff', 38, .6)
light('j4', (-21.6, 6.5, 2), '#2bc6c0', 22, .6); INFO['lights'] += [dict(room='c5', p=[-19, 7.5, 2.6], c='#9a7bff', w=60), dict(room='c5', p=[-15, 7.5, 2.6], c='#ff7a5a', w=20)]; light('jc', (-15, 7.5, 3.2), '#ff8a6a', 16); puddle_stuff(k, 8, 'dark')
cam('c5', 'Choir room', (-13.6, 4.5, 3.2), (-19.5, 8.3, 1.0), 72, [(-20.0, 7.6, 0), (-17.3, 7.2, 0), (-15.8, 6.6, 0)])

# ---------------------------------------------------------------- 6 GIFT SHOP
k = room('c6', -11, -4, -7.8, -1.8, 3.2, open_=(('N', -7.5, 1.6, 2.4),))
for w in range(2):
    for z in range(4):
        y = -7.6 if w == 0 else None
        if w == 0:
            k.box((-7.5, -7.6, .5 + z * .62), (6.4, .36, .04), 'wood')
            for i in range(15):
                if (z, i) not in ((1, 9), (1, 10), (2, 4), (3, 12)): plush(k, (-10.4 + i * .42, -7.56, .52 + z * .62), 180 + (0 if (z, i) != (2, 9) else 150), .85, 'white' if (z, i) != (1, 6) else 'eye')
        else:
            k.box((-10.82, -4.6, .5 + z * .62), (.34, 4.6, .04), 'wood')
            for i in range(10):
                if R.random() < .8: (plush(k, (-10.78, -6.6 + i * .45, .52 + z * .62), 90, .85) if z % 2 else k.lathe([(0, 0), (.1, 0), (.13, .16), (.05, .3), (0, .3)], R.choice(('teal', 'coral', 'cream', 'blue')), (-10.78, -6.6 + i * .45, .52 + z * .62), n=12))
for x in (-10.7, -4.3): k.box((x, -7.6, 1.3), (.06, .36, 2.6), 'wood')
k.box((-5.0, -4.2, .5), (.7, 2.0, 1.), 'coral', bev=.03); k.box((-5.0, -4.2, 1.03), (.8, 2.1, .06), 'wood', bev=.02); k.box((-5.0, -4.6, 1.22), (.4, .4, .3), 'brass', bev=.04); k.box((-5.12, -4.6, 1.42), (.08, .36, .14), 'dark'); k.box((-5.35, -4.6, 1.1), (.4, .36, .06), 'dark')
k.lathe([(0, 1.06), (.08, 1.06), (.09, 1.3), (.02, 1.32)], 'teal', (-4.9, -3.6, 0)); k.ball((-4.9, -3.6, 1.45), .13, 'white'); k.ball((-5.0, -3.66, 1.46), .05, 'black')
k.cyl((-8.2, -4.7, .9), .03, 1.8, 'iron', n=8); k.cyl((-8.2, -4.7, .03), .3, .05, 'iron')
for z in range(4): [k.box((-8.2 + .24 * math.cos(a * 1.57 + z), -4.7 + .24 * math.sin(a * 1.57 + z), .75 + z * .3), (.2, .02, .24), ('cream', 'teal', 'coral', 'blue')[(a + z) % 4], (0, 0, math.degrees(a * 1.57 + z) + 90)) for a in range(4)]
plush(k, (-7.0, -5.6, 0), 150, 3.6); k.tube([(-6.1, -3.0, 0), (-6.05, -3.05, .8), (-6.1, -3.0, 1.9)], .005, 'white', k=4); k.ball((-6.1, -3.0, 2.12), .2, 'coral', (1, 1, 1.15)); 
sign(k, 'TAKE ONE HOME', (-7.5, -7.7, 2.92), .3, 'neonT', 180, 'dark'); k.quad((-4.03, -6.3, 1.9), .8, 1.1, 'poster', (0, 3, 270)); puddle_stuff(k, 20, 'coral')
lamp(k, (-7.5, -4.6, 2.75), '#ffb870', 60); light('gs', (-7.5, -7.0, 2.8), '#3affe0', 14, .5)
cam('c6', 'Gift shop', (-4.5, -2.2, 2.75), (-8.4, -6.0, .9), 76, [(-8.9, -3.2, 0), (-8.0, -3.5, 0), (-6.4, -4.0, 0)])

# ---------------------------------------------------------------- 7 DRY DOCK
k = room('c7', -21.6, -13.6, -12, -3.8, 4.5, 'conc', open_=(('N', -17, 1.8, 2.5),))
def skel(p, yaw, z=0, m='iron'):                               # half built performer on a hook
    M0 = k.M; k.M = M0 @ Kit.X(p, (0, 0, yaw)); k.tube([(0, 0, 2.9), (.02, 0, 2.2), (0, .02, 1.6), (0, 0, 1.0)], .035, m); k.ball((0, -.02, 2.35), .16, 'bone', (1, 1, 1.15)); k.box((0, -.08, 2.2), (.2, .16, .06), m, bev=.015)
    for s in (-1, 1): k.ball((s * .06, -.15, 2.38), .045, 'white', u=10, v=8); k.ball((s * .06, -.192, 2.38), .016, 'black', u=6, v=4); k.tube([(s * .05, 0, 1.95), (s * .32, 0, 1.92), (s * .4, .02, 1.45), (s * .36, -.05, .95)], .028, m, k=6, sub=4); hand(k, (s * .36, -.05, .88), (180, 0, 90), 1.4, 'iron'); k.tube([(s * .04, 0, 1.0), (s * .15, 0, .95), (s * .16, 0, .5), (s * .14, 0, .12)], .032, m, k=6, sub=4)
    for i in range(6): k.torus((0, 0, 1.25 + i * .12), .17 - abs(i - 3) * .015, .012, m, n=14, k=5)
    for i in range(5): k.tube([(0, .05, 2.0), (R.uniform(-.2, .2), .12, 1.6), (R.uniform(-.3, .3), .05, R.uniform(.8, 1.3))], .007, R.choice(('coral', 'yellow', 'blue')), k=4, sub=4)
    k.M = M0
k.cyl((-17.6, -10.2, 3.6), .06, 7.6, 'rust', (0, 90, 0), n=10)
for i, x in enumerate((-20.6, -19.3, -18.0)): skel((x, -10.2, .25), 180 + (12, -20, 6)[i]); k.cyl((x, -10.2, 3.4), .012, .7, 'iron', n=5)
k.box((-14.2, -8.2, .85), (1., 4.6, .08), 'wood', bev=.02); [k.box((-14.2, -8.2 + q * 2.1, .42), (.9, .12, .84), 'iron') for q in (-1, 0, 1)]
for i in range(4): y = -10.0 + i * .85; k.lathe([(0, 0), (.14, 0), (.17, .16), (.15, .3), (.08, .4), (0, .42)], ('coral', 'teal', 'yellow', 'bone')[i], (-14.1, y, .89)); [k.ball((-14.26, y + s * .06, 1.12), .035, 'eye' if i == 2 else 'black', u=8, v=6) for s in (-1, 1)]; k.box((-14.27, y, 1.0), (.05, .16, .035), 'black')
for i in range(12): k.box((-13.65, -10 + i * .3, 1.9 + .1 * math.sin(i)), (.03, .05, R.uniform(.2, .5)), R.choice(('iron', 'rust', 'wood')))
k.box((-13.64, -8.3, 1.9), (.03, 4.0, 1.1), 'wood')
for i in range(5): x = -21.0 + i * .35; k.tube([(x, -11.6, 4.5), (x + .05, -11.5, 3.2), (x - .03 + .1 * i, -11.3, 1.6 + .3 * (i % 2))], .02, 'iron', k=5)
k.lathe([(0, 0), (.5, 0), (.5, .12), (.44, .14), (0, .14)], 'coral', (-20.4, -6.2, 0)); k.cyl((-20.4, -6.2, .7), .03, 1.2, 'iron', n=8); sign(k, 'FATHOM', (-20.4, -6.7, .36), .16, 'cream', 0, 'dark'); k.text('STILL WALKS', (-21.57, -7.2, 2.0), .55, 'blood', (90, 0, 90), .004)
k.box((-16.2, -10.4, .4), (1.7, .7, .1), 'cream', bev=.02); [k.box((-16.2 + s * .7, -10.4, .18), (.06, .6, .36), 'iron') for s in (-1, 1)]; k.lathe([(0, 0), (.1, .02), (.24, .5), (.22, .9), (.1, 1.25), (0, 1.3)], 'white', (-15.6, -10.4, .55), (0, -90, 0), (.8, 1, 1)); k.box((-16.9, -10.4, .56), (.3, .26, .22), 'white', bev=.09)
k.box((-14.6, -5.0, .6), (1.3, 1.0, 1.2), 'wood', bev=.03); k.text('SPARES', (-15.26, -5.0, .7), .28, 'black', (90, 0, 270), .004); hand(k, (-14.8, -5.1, 1.24), (10, 0, 60), 1.6); hand(k, (-14.4, -4.8, 1.24), (-10, 0, 20), 1.6); puddle_stuff(k, 26, 'iron')
lamp(k, (-17.4, -7.6, 3.4), '#ffbf7a', 90, drop=1.6); light('dd', (-14.6, -8.2, 2.4), '#ffd9a0', 24); light('dr', (-20.6, -11.4, 3.2), '#ff3018', 34, .3); light('dk', (-18.4, -8.2, 3.2), '#ffd9a0', 60, .2); k.ball((-20.6, -11.9, 3.4), .1, 'red')
cam('c7', 'Dry dock', (-14.3, -4.4, 3.0), (-19.4, -9.6, 1.35), 66, [(-20.0, -7.4, 0), (-18.2, -7.0, 0), (-17.0, -5.4, 0)])

# ---------------------------------------------------------------- 8 PUMP ROOM
k = room('c8', -20.6, -13.6, -3.5, 3.7, 4, 'conc', open_=(('E', 0, 1.6, 2.4), ('N', -17, 1.8, 2.5), ('S', -17, 1.8, 2.5)))
for y in (-2.0, 2.2): k.cyl((-19.3, y, 1.2), .95, 2.3, 'rust', (90, 0, 90), n=30); [k.torus((-19.3 + q, y, 1.2), .97, .05, 'iron', (0, 90, 0), n=30, k=6) for q in (-.9, 0, .9)]; k.cyl((-18.12, y, 1.2), .42, .1, 'iron', (0, 90, 0)); k.cyl((-18.05, y, 1.2), .2, .04, 'red', (0, 90, 0)); [k.box((-18.02, y, 1.2 + q * .1), (.03, .42, .03), 'black') for q in (-1, 0, 1)]; k.box((-19.3, y, .12), (2.2, 1.2, .24), 'conc')
k.torus((-20.2, .1, 1.7), 1.15, .1, 'coral', (0, 90, 0), n=40); [k.cyl((-20.2, .1, 1.7), .045, 2.2, 'iron', (a * 45, 0, 0), n=8) for a in range(4)]; k.cyl((-20.2, .1, 1.7), .2, .3, 'brass', (0, 90, 0))
for i in range(8): z = 2.9 + (i % 3) * .3; y = -3.2 + i * .9; k.tube([(-20.5, y, z), (-17.5, y + .1, z), (-15.8, y * .9, z + .1), (-13.7, y * .9, z + .1)], .05 + .03 * (i % 3), ('brass', 'rust', 'coral', 'iron')[i % 4], sub=5)
for i in range(4): k.tube([(-14.0, -3.3 + i * .22, 0), (-14.0, -3.3 + i * .22, 2.2), (-14.3, -3.2 + i * .22, 3)], .05, ('brass', 'iron')[i % 2]); k.lathe([(0, 0), (.14, 0), (.14, .05), (0, .05)], 'white', (-14.08, -3.3 + i * .22, 1.4 + .3 * (i % 2)), (0, -90, 0), n=16)
k.torus((-14.12, -2.0, 1.4), .2, .025, 'coral', (0, 90, 0), n=20)
for i in range(16): a = i / 16 * 6.28; plush(k, (-14.7 + .5 * math.cos(a) * (1 - .4 * (i % 2)), 2.7 + .5 * math.sin(a) * (1 - .4 * (i % 2)), .0 + .1 * (i % 2)), R.uniform(0, 360), .9, tilt=R.choice((0, 80, 180)))   # a nest
for j in range(3): [k.box((-13.62, 1.6 + i * .09 + j * .7, 1.6 + j * .2), (.012, .02, .8), 'black', (12, 0, 0)) for i in range(5)]
sign(k, 'PUMPS MUST NOT STOP', (-15.0, 3.62, 3.0), .2, 'cream', 0, 'coral'); puddle_stuff(k, 12, 'rust')
light('b1', (-17.4, -2, 1.2), '#ff4020', 30, .3); light('b2', (-17.4, 2.2, 1.2), '#ff4020', 30, .3); lamp(k, (-15.6, .2, 3.1), '#ffb870', 46, drop=.8); INFO['lights'].append(dict(room='c8', p=[-17.5, 0, 1.3], c='#ff4020', w=40))
cam('c8', 'Pump room', (-14.7, -2.7, 2.65), (-18.3, 1.0, .95), 76, [(-17.2, 1.2, 0), (-16.6, .2, 0), (-15.4, .3, 0)])

# ---------------------------------------------------------------- DEEP TANK
k = Kit('R_tank'); k.id = 'tank'; KITS.append(k); k.box_ = (-7, 7, 2.9, 14, 6)
rows = [[(-8 + i * .5, 2.75 + j * .5, -.7 + .22 * math.sin(i * .6 + j * .3) + .2 * math.sin(j * .9) + R.uniform(0, .07)) for i in range(33)] for j in range(23)]; k.grid(rows, 'sand', closed=False)
k.box((0, 14.2, 2.5), (17, .2, 8), 'dark')
for i in range(26): s = R.choice((-1, 1)); q = R.uniform(.3, 1.1); k.ball((s * R.uniform(1.9, 7), R.uniform(4.6, 13), -.5), q, 'rock', (1, 1, R.uniform(.5, 1.6)), (0, 0, R.uniform(0, 90)), 8, 6)
for i in range(30):
    x, y, h = R.choice((-1, 1)) * R.uniform(1.6, 6.5), R.uniform(4, 13), R.uniform(2, 5); a = R.uniform(0, 6); L = [(x + .18 * math.sin(a + t), y + .1 * math.cos(a + t * 1.3), -.7 + t * h / 8) for t in range(9)]
    k.grid([[(p[0] - .13 * (1 - t / 9), p[1], p[2]), (p[0] + .13 * (1 - t / 9), p[1] + .02, p[2])] for t, p in enumerate(L)], 'kelp', closed=False); k.grid([[(p[0] + .13 * (1 - t / 9), p[1] + .02, p[2]), (p[0] - .13 * (1 - t / 9), p[1], p[2])] for t, p in enumerate(L)], 'kelp', closed=False)
for i in range(7): k.torus((-3.6 + i * .75, 10.6 - i * .15, -.7), 1.3 * math.sin((i + 1.5) / 9 * 3.14) + .25, .07, 'wood', (90, 0, 78), n=16, k=6, arc=180)
k.tube([(-4.4, 10.7, -.5), (-1.5, 10.2, -.6), (1.4, 9.6, -.3)], .12, 'wood'); chair(k, (.6, 6.4, -.62), 20, 'coral'); plush(k, (.6, 6.4, -.14), 10, 1.2)
for x, y in ((-1.5, 6), (-.6, 7.5), (1.8, 7.3)): k.lathe([(0, .5), (.12, .47), (.16, .3), (.1, .1), (0, .1)], 'brass', (x, y, -.75), (20, 10, 0)); k.ball((x, y - .13, -.45), .08, 'black')
light('tk', (0, 7.5, 6), '#2bb6c4', 520, .8); light('tk2', (-3, 9, 1.4), '#1fae90', 40, .8)

# ================================================================= OUTPUT
def V(p): return [round(p[0], 3), round(p[2], 3), round(-p[1], 3)]
for r in INFO['rooms'].values(): r['pos'] = V(r['pos']); r['look'] = V(r['look']); r['spots'] = [V(p) for p in r['spots']]
for l in INFO['lights']: l['p'] = V(l['p'])
for a in ('door', 'pipe'): INFO['office'][a] = V(INFO['office'][a])
INFO['plan'] = {k.id: [round(v, 2) for v in k.box_] for k in KITS if k.id != 'tank'}
objs = [k.make() for k in KITS]; print('tris', sum(len(o.data.polygons) for o in objs))
RAW = {k.id: [round(v, 2) for v in k.box_] for k in KITS}
def shot(name, pos, look, fov, path, w=640, h=360, smp=24, ortho=None):
    c = bpy.data.cameras.new(name); o = bpy.data.objects.new(name, c); sc.collection.objects.link(o); U = lambda p: Vector((p[0], -p[2], p[1])); o.location = U(pos); o.rotation_euler = (U(look) - U(pos)).to_track_quat('-Z', 'Y').to_euler(); c.sensor_fit = 'VERTICAL' if not ortho else 'AUTO'; c.angle = math.radians(fov)
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho; c.clip_start = 17.05
    sc.camera = o; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.cycles.samples = smp; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
if MODE == 'preview':
    for id, r in INFO['rooms'].items():
        if not ONLY or ONLY == id: shot(id, r['pos'], r['look'], r['fov'] * .8, f'{OUT}/{id}.png')
    if not ONLY or ONLY == 'office': shot('office', (0, 1.6, 2.1), (0, 1.45, -3), 66, f'{OUT}/office.png'); shot('office2', (0, 1.6, .4), (3, 1.5, 1.2), 70, f'{OUT}/office2.png')
if MODE == 'bake':
    shot('OVERVIEW', (-11.5, 20, -5.8), (-11.5, 0, -5.801), 40, f'{OUT}/overview.png', 1400, 1400, 24, 39)
    for id, r in INFO['rooms'].items(): shot('CAM_' + id, r['pos'], r['look'], r['fov'] * .8, f'{OUT}/still_{id}.png', 320, 180, 1)
    bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'marrow_bay_map.blend'), compress=True)
    json.dump(INFO, open(f'{OUT}/map.json', 'w'))
    for o in objs: unwrap([o])
    bake_rooms(objs, int(os.environ.get('RES', 2048)), int(os.environ.get('SPP', 64)), OUT)
    for o in list(objs):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; gm = [i for i, m in enumerate(o.data.materials) if m.name.startswith('GLOW_')]
        o.data.uv_layers.remove(o.data.uv_layers['pic']); bm = bmesh.new(); bm.from_mesh(o.data)
        g = bmesh.new(); g.from_mesh(o.data); bmesh.ops.delete(g, geom=[f for f in g.faces if f.material_index not in gm], context='FACES'); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in gm], context='FACES')
        me = bpy.data.meshes.new(o.name + '_glow'); g.to_mesh(me); [me.materials.append(m) for m in o.data.materials]; q = bpy.data.objects.new(o.name + '_glow', me); sc.collection.objects.link(q); bm.to_mesh(o.data)
        b = baked_mat('B_' + o.name, f'{OUT}/{o.name}.jpg'); o.data.materials.clear(); o.data.materials.append(b)
        for f in o.data.polygons: f.material_index = 0
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in sc.objects if o.type == 'MESH']
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/map.glb', use_selection=True, export_format='GLB', export_image_format='AUTO', export_materials='EXPORT', export_yup=True, export_animations=False)
    print('DONE', os.path.getsize(f'{OUT}/map.glb'))
