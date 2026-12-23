"""Small modelling kit: one bmesh per room, procedural painted materials, Cycles baking."""
import bpy, bmesh, math, random, os
from mathutils import Matrix, Vector, Euler
HERE = os.path.dirname(os.path.abspath(__file__))
R = random.Random(7)
MATS = {}

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.004, .012, .016, 1)
    return s

def rgb(h):
    c = [int(h[i:i+2], 16) / 255 for i in (1, 3, 5)]
    return tuple((x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in c) + (1,)

def mat(name, col, col2=None, grime=.55, rough=.6, metal=0., scale=3., kind='', world=True):
    """Painted surface: base + blotches of col2 + running stains + dirt gathered in corners (AO)."""
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links
    b = n['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = 0; m['rough'] = rough; m['metal'] = metal
    pos = n.new('ShaderNodeNewGeometry').outputs['Position'] if world else n.new('ShaderNodeTexCoord').outputs['Object']
    def noise(sc, det=6, stretch=None):
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = sc; t.inputs['Detail'].default_value = det
        if stretch: v = n.new('ShaderNodeVectorMath'); v.operation = 'MULTIPLY'; v.inputs[1].default_value = stretch; l.new(pos, v.inputs[0]); l.new(v.outputs[0], t.inputs['Vector'])
        else: l.new(pos, t.inputs['Vector'])
        return t.outputs[0]
    def ramp(x, a, z):
        r = n.new('ShaderNodeMapRange'); r.inputs[1].default_value = a; r.inputs[2].default_value = z; l.new(x, r.inputs[0]); return r.outputs[0]
    def mix(f, a, c, mode='MIX'):
        q = n.new('ShaderNodeMix'); q.data_type = 'RGBA'; q.blend_type = mode
        for v, i in ((f, 0), (a, 6), (c, 7)):
            if isinstance(v, (float, int)): q.inputs[i].default_value = v
            elif isinstance(v, tuple): q.inputs[i].default_value = v
            else: l.new(v, q.inputs[i])
        return q.outputs[2]
    def math_(op, a, c):
        q = n.new('ShaderNodeMath'); q.operation = op
        for v, i in ((a, 0), (c, 1)):
            if isinstance(v, (float, int)): q.inputs[i].default_value = v
            else: l.new(v, q.inputs[i])
        return q.outputs[0]
    c = rgb(col); sep = n.new('ShaderNodeSeparateXYZ'); l.new(pos, sep.inputs[0]); z = sep.outputs[2]
    if kind == 'wall':                       # cream over sea-green wainscot with a coral stripe
        c = mix(math_('LESS_THAN', z, 1.15), rgb(col), rgb(col2)); c = mix(math_('COMPARE', z, 1.19), c, rgb('#b8452f')); c.node.inputs[0].links[0].from_node.inputs[2].default_value = .045
    elif kind == 'check':
        k = n.new('ShaderNodeTexChecker'); k.inputs['Scale'].default_value = scale; k.inputs[1].default_value = c; k.inputs[2].default_value = rgb(col2); l.new(pos, k.inputs[0]); c = k.outputs[0]
        br = n.new('ShaderNodeTexBrick'); br.offset = 0; br.inputs['Scale'].default_value = scale; br.inputs['Mortar Size'].default_value = .02; br.inputs['Brick Width'].default_value = 1; br.inputs['Row Height'].default_value = 1; l.new(pos, br.inputs['Vector']); c = mix(math_('MULTIPLY', br.outputs[1], .8), c, (.01, .012, .01, 1))
    elif kind == 'stripe':
        q = math_('ADD', math_('MULTIPLY', sep.outputs[0], scale), math_('MULTIPLY', z, scale)); c = mix(math_('GREATER_THAN', math_('FRACT', q, 0), .5), c, rgb(col2))
    elif col2: c = mix(ramp(noise(scale), .48, .62), c, rgb(col2))
    c = mix(math_('MULTIPLY', ramp(noise(7, 8), .5, .72), grime), c, (.055, .032, .016, 1))
    c = mix(math_('MULTIPLY', ramp(noise(9, 5, (1, 1, .07)), .54, .7), grime * .85), c, (.075, .035, .014, 1))
    ao = n.new('ShaderNodeAmbientOcclusion'); ao.samples = 4; ao.inputs['Distance'].default_value = .35 if world else .08
    c = mix(math_('MULTIPLY', ramp(ao.outputs['AO'], .95, .35), min(1, grime + .25)), c, (.014, .02, .014, 1))
    l.new(c, b.inputs['Base Color']); m['color_node'] = c.node.name
    MATS[name] = m; return m

def glow(name, col, power):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new('GLOW_' + name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Emission Color'].default_value = rgb(col); b.inputs['Emission Strength'].default_value = power
    MATS[name] = m; return m

def pic(name, path):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path); u = n.new('ShaderNodeUVMap'); u.uv_map = 'pic'
    m.node_tree.links.new(u.outputs[0], t.inputs[0]); m.node_tree.links.new(t.outputs[0], n['Principled BSDF'].inputs['Base Color']); n['Principled BSDF'].inputs['Roughness'].default_value = .9
    MATS[name] = m; return m

class Kit:
    """Collects shapes into one mesh. Every add takes a material name."""
    def __init__(s, name): s.name = name; s.bm = bmesh.new(); s.uv = s.bm.loops.layers.uv.new('pic'); s.mats = []; s.M = Matrix()
    def _mi(s, m):
        m = MATS[m]
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def _fin(s, verts, m, X, smooth=False):
        bmesh.ops.transform(s.bm, matrix=s.M @ X, verts=verts); i = s._mi(m)
        for f in {f for v in verts for f in v.link_faces}: f.material_index = i; f.smooth = smooth
        return verts
    @staticmethod
    def X(p, r=(0, 0, 0), sc=(1, 1, 1)): return Matrix.LocRotScale(Vector(p), Euler([math.radians(a) for a in r]), Vector(sc if hasattr(sc, '__len__') else (sc,) * 3))
    def box(s, p, d, m, r=(0, 0, 0), bev=0.):
        t = bmesh.new(); g = bmesh.ops.create_cube(t, size=1); bmesh.ops.scale(t, vec=d, verts=g['verts'])
        if bev: bmesh.ops.bevel(t, geom=t.edges[:], offset=bev, segments=2, affect='EDGES', profile=.6)
        me = bpy.data.meshes.new('b'); t.to_mesh(me); t.free(); s._merge(me, m, s.X(p, r)); bpy.data.meshes.remove(me)
    def _merge(s, me, m, X):
        """Place a finished mesh before merging: bmesh reuses freed slots, so 'the last n verts' is not safe."""
        me.transform(s.M @ X); i = s._mi(m); me.polygons.foreach_set('material_index', [i] * len(me.polygons)); me.polygons.foreach_set('use_smooth', [False] * len(me.polygons)); s.bm.from_mesh(me)
    def cyl(s, p, r, h, m, rot=(0, 0, 0), r2=None, n=20, cap=True):
        v = bmesh.ops.create_cone(s.bm, cap_ends=cap, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)['verts']; s._fin(v, m, s.X(p, rot), True)
        for f in {f for q in v for f in q.link_faces}:
            if len(f.verts) > 4: f.smooth = False
        return v
    def ball(s, p, r, m, sc=(1, 1, 1), rot=(0, 0, 0), u=20, v=12):
        return s._fin(bmesh.ops.create_uvsphere(s.bm, u_segments=u, v_segments=v, radius=r)['verts'], m, s.X(p, rot, sc), True)
    def grid(s, rows, m, X=Matrix(), closed=True, smooth=True, flip=False):
        """Skin a list of rings of points."""
        vs = [[s.bm.verts.new(p) for p in r] for r in rows]; n = len(rows[0]); i = s._mi(m)
        for a, b in zip(vs, vs[1:]):
            for k in range(n if closed else n - 1):
                q = [a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]]
                try: f = s.bm.faces.new(q[::-1] if flip else q)
                except ValueError: continue
                f.material_index = i; f.smooth = smooth
        fl = [v for r in vs for v in r]; bmesh.ops.transform(s.bm, matrix=s.M @ X, verts=fl); return fl
    def lathe(s, prof, m, p=(0, 0, 0), r=(0, 0, 0), sc=(1, 1, 1), n=28, flip=False):
        return s.grid([[(a * math.cos(t / n * math.tau), a * math.sin(t / n * math.tau), z) for t in range(n)] for a, z in prof], m, s.X(p, r, sc), flip=flip)
    def torus(s, p, R_, r, m, rot=(0, 0, 0), n=32, k=8, arc=360):
        c = arc >= 360; N = n if c else n + 1
        rows = [[((R_ + r * math.cos(b / k * math.tau)) * math.cos(a / n * math.radians(arc)), (R_ + r * math.cos(b / k * math.tau)) * math.sin(a / n * math.radians(arc)), r * math.sin(b / k * math.tau)) for b in range(k)] for a in range(N)]
        if c: rows.append(rows[0])
        return s.grid(rows, m, s.X(p, rot), flip=True)
    def tube(s, pts, r, m, k=8, sub=8, r2=None):
        P = [Vector(p) for p in pts]; Q = []
        for i in range(len(P) - 1):
            a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
            for j in range(sub): t = j / sub; Q.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        Q.append(P[-1]); rows = []; up = Vector((.13, .21, .97))
        for i, q in enumerate(Q):
            T = (Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]).normalized(); N = up - T * up.dot(T)
            N = (N if N.length > .05 else T.orthogonal()).normalized(); up = N; B = T.cross(N); rr = r if r2 is None else r + (r2 - r) * i / (len(Q) - 1)
            rows.append([q + (N * math.cos(a / k * math.tau) + B * math.sin(a / k * math.tau)) * rr for a in range(k)])
        return s.grid(rows, m)
    def quad(s, p, w, h, m, r=(0, 0, 0)):
        """Picture plane, upright and facing -Y before rotation."""
        vs = [s.bm.verts.new(q) for q in ((-w/2, 0, -h/2), (w/2, 0, -h/2), (w/2, 0, h/2), (-w/2, 0, h/2))]; f = s.bm.faces.new(vs); f.material_index = s._mi(m)
        for lp, u in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): lp[s.uv].uv = u
        bmesh.ops.transform(s.bm, matrix=s.M @ s.X(p, r), verts=vs)
    def text(s, t, p, size, m, r=(90, 0, 0), ex=.02):
        c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.size = size; c.extrude = ex; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.resolution_u = 3
        c.font = bpy.data.fonts.get('stencil') or bpy.data.fonts.load(HERE + '/stencil.ttf'); c.font.name = 'stencil'
        o = bpy.data.objects.new('t', c); me = bpy.data.meshes.new_from_object(o); s._merge(me, m, s.X(p, r)); bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    def make(s, coll=None):
        me = bpy.data.meshes.new(s.name); s.bm.to_mesh(me); s.bm.free()
        for m in s.mats: me.materials.append(m)
        o = bpy.data.objects.new(s.name, me); (coll or bpy.context.scene.collection).objects.link(o); return o

def light(name, p, col, w, size=.15, spot=None, tgt=None, coll=None):
    d = bpy.data.lights.new(name, 'SPOT' if spot else 'POINT'); d.energy = w; d.color = rgb(col)[:3]; d.shadow_soft_size = size
    if spot: d.spot_size = math.radians(spot); d.spot_blend = .6
    o = bpy.data.objects.new(name, d); o.location = p; (coll or bpy.context.scene.collection).objects.link(o)
    if tgt: o.rotation_euler = (Vector(tgt) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
    return o

def unwrap(objs, margin=.0012):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        if 'atlas' not in o.data.uv_layers: o.data.uv_layers.new(name='atlas')
        o.data.uv_layers.active = o.data.uv_layers['atlas']; o.data.uv_layers['atlas'].active_render = True; o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=.2, correct_aspect=False); bpy.ops.object.mode_set(mode='OBJECT')

def bake(objs, name, size, samples, color_only=False, out='/tmp'):
    """Bake to a denoised JPEG and return the image loaded back."""
    import numpy as np, cv2
    img = bpy.data.images.new(name, size, size, float_buffer=True); s = bpy.context.scene; s.cycles.samples = samples; s.cycles.use_adaptive_sampling = False; s.cycles.max_bounces = s.cycles.diffuse_bounces = 3; s.cycles.sample_clamp_indirect = 3
    for m in {m for o in objs for m in o.data.materials}:
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; t.name = 'BAKE'; m.node_tree.nodes.active = t
    bk = s.render.bake; bk.margin = 6; bk.use_pass_glossy = False; bk.use_pass_transmission = False; bk.use_pass_emit = True
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if color_only: bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'})
    else: bpy.ops.object.bake(type='COMBINED')
    a = np.array(img.pixels[:], dtype=np.float32).reshape(size, size, 4)[::-1, :, 2::-1].copy()
    a = np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 0, None) ** (1 / 2.4) - .055); a = np.clip(a, 0, 1)
    if not color_only: a = cv2.fastNlMeansDenoisingColored((cv2.medianBlur(a.astype(np.float32), 3) * 255).astype(np.uint8), None, 4, 6, 5, 13).astype(np.float32) / 255
    p = f'{out}/{name}.jpg'; cv2.imwrite(p, (a * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 86])
    for m in {m for o in objs for m in o.data.materials}: m.node_tree.nodes.remove(m.node_tree.nodes['BAKE'])
    bpy.data.images.remove(img); return p

def baked_mat(name, path, rough=1., metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.get(os.path.basename(path)) or bpy.data.images.load(path)
    m.node_tree.links.new(t.outputs[0], n['Principled BSDF'].inputs['Base Color']); n['Principled BSDF'].inputs['Roughness'].default_value = rough; n['Principled BSDF'].inputs['Metallic'].default_value = metal; m.use_backface_culling = True
    return m

def bake_rooms(objs, size, spp, out):
    """Paint and light are baked apart: paint at full size, light with cheap materials, then multiplied together."""
    import numpy as np, cv2, time
    s = bpy.context.scene; s.cycles.use_adaptive_sampling = False; s.cycles.max_bounces = s.cycles.diffuse_bounces = 4; s.cycles.sample_clamp_indirect = 4; s.render.bake.margin = 8; s.render.use_persistent_data = True; P = {}; t0 = time.time()
    def run(o, kind, sz, n, flt):
        img = bpy.data.images.new(kind + o.name, sz, sz, float_buffer=True); s.cycles.samples = n
        for m in {m for m in o.data.materials}: t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; t.name = 'BAKE'; m.node_tree.nodes.active = t
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='DIFFUSE', pass_filter=flt)
        for m in {m for m in o.data.materials}: m.node_tree.nodes.remove(m.node_tree.nodes['BAKE'])
        return img, np.array(img.pixels[:], dtype=np.float32).reshape(sz, sz, 4)[:, :, :3].copy()
    for o in objs:
        for q in objs: q.hide_render = q is not o
        P[o.name] = run(o, 'paint', size, 6, {'COLOR'})
    print('paint %.0fs' % (time.time() - t0), flush=True)
    for o in objs:
        o.hide_render = False
        for i, m in enumerate(o.data.materials):
            if m.name.startswith('GLOW_'): continue
            c = bpy.data.materials.new('lit' + str(i)); c.use_nodes = True; n = c.node_tree.nodes; t = n.new('ShaderNodeTexImage'); t.image = P[o.name][0]; u = n.new('ShaderNodeUVMap'); u.uv_map = 'atlas'; c.node_tree.links.new(u.outputs[0], t.inputs[0]); b = n['Principled BSDF']; c.node_tree.links.new(t.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; o.data.materials[i] = c
    for o in objs:
        _, li = run(o, 'light', size // 2, spp, {'DIRECT', 'INDIRECT'})
        g = np.log1p(li * 4); g = cv2.bilateralFilter(cv2.medianBlur(g, 3), 7, .22, 2.2); g = cv2.bilateralFilter(g, 5, .1, 2); li = np.expm1(g) / 4
        a = np.clip(P[o.name][1] * cv2.resize(li, (size, size), interpolation=cv2.INTER_CUBIC), 0, 1)[::-1, :, ::-1]
        a = np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055); cv2.imwrite(f'{out}/{o.name}.jpg', (a * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88]); print('baked', o.name, '%.0fs' % (time.time() - t0), flush=True)
