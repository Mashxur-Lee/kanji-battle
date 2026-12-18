# 0.9.9.9.9.9 (round 14): what chest.py and room.py build with (Blender 5, headless): parts with bevelled edges put into one mesh, each
# with a grain direction (the "src" UVs) and a shade of its own (the "var" colour), surfaces from Poly Haven's CC0 textures, and baking.
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix, Euler

V = Vector
ASSETS = os.environ.get('KW_CHEST_ASSETS', 'D:/DESKTOP/Kanji wizards resources/_claude-work/chest/assets')
rnd = random.Random(7)


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'OPTIX'
    p.get_devices()
    for d in p.devices:
        d.use = d.type == 'OPTIX'
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'GPU'
    return s


class Build:
    """parts collected into one mesh; mat: the name of its material"""
    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new('src')
        self.var = self.bm.loops.layers.color.new('var')
        self.mats = []

    def slot(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def put(self, bm, mat, M=None, along=V((1, 0, 0)), shade=None, uvscale=1.0):
        """takes a part over: its faces get the material, the grain along `along` (in the part's own space), and one shade"""
        along = V(along).normalized()
        k = rnd.random() if shade is None else shade
        ox, oy = rnd.random() * 7, rnd.random() * 7
        idx = self.slot(mat)
        bm.normal_update()
        vm = {}
        M = M or Matrix()
        flip = M.determinant() < 0
        for v in bm.verts:
            vm[v] = self.bm.verts.new(M @ v.co)
        for f in bm.faces:
            vs = [vm[v] for v in f.verts]
            cos = [v.co.copy() for v in f.verts]
            if flip:
                vs.reverse(); cos.reverse()
            try:
                nf = self.bm.faces.new(vs)
            except ValueError:
                continue
            nf.material_index = idx
            nf.smooth = True
            n = f.normal
            a = along
            if abs(n.dot(a)) > 0.9:
                a = V((0, 0, 1)) if abs(n.z) < 0.9 else V((0, 1, 0))
            b = n.cross(a)
            if b.length < 1e-6:
                b = V((0, 1, 0))
            b.normalize()
            for lp, co in zip(nf.loops, cos):
                lp[self.uv].uv = ((co.dot(a)) * uvscale + ox, (co.dot(b)) * uvscale + oy)
                lp[self.var] = (k, rnd.random() * 0 + k, k, 1)
        bm.free()

    def object(self, mats, sharp=38):
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        for m in self.mats:
            me.materials.append(mats[m])
        me.set_sharp_from_angle(angle=math.radians(sharp))
        return ob


# ── parts ──
def bevel(bm, w, seg=2, ang=30):
    if w <= 0:
        return bm
    es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(ang)]
    bmesh.ops.bevel(bm, geom=es, offset=w, segments=seg, profile=0.6, affect='EDGES', clamp_overlap=True)
    return bm


def box(x, y, z, w=0.004, seg=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(x, y, z), verts=bm.verts)
    return bevel(bm, w, seg)


def at(x, y, z, rx=0, ry=0, rz=0, s=1):
    return Matrix.Translation((x, y, z)) @ Euler((rx, ry, rz)).to_matrix().to_4x4() @ Matrix.Scale(s, 4)


def lathe(profile, n=24, cap=True):
    """profile: [(radius, z)…] from the foot up"""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-5:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    if cap:
        if len(rings[0]) > 1:
            bm.faces.new(list(reversed(rings[0])))
        if len(rings[-1]) > 1:
            bm.faces.new(rings[-1])
    bm.normal_update()
    return bm


def dome(r, h=None, n=10, rings=3):
    h = h or r * 0.7
    return lathe([(r, -0.001)] + [(r * math.cos(t * math.pi / 2 / rings), h * math.sin(t * math.pi / 2 / rings)) for t in range(rings)] + [(0, h)], n, cap=False)


def prism(points, depth, w=0.003, seg=2, two=False):
    """a flat outline in XZ (counter-clockwise seen from the front, -Y), `depth` thick towards the viewer (-Y)"""
    bm = bmesh.new()
    front = [bm.verts.new((x, -depth, z)) for x, z in points]
    back = [bm.verts.new((x, 0, z)) for x, z in points]
    n = len(points)
    bm.faces.new(front)
    if two:
        bm.faces.new(list(reversed(back)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[j], front[i], back[i], back[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if two is False:
        # (an open back: the normals are told by the front)
        bm.normal_update()
        ff = max(bm.faces, key=lambda f: len(f.verts))
        if ff.normal.y > 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
    if w > 0:
        es = [e for e in bm.edges if len(e.link_faces) == 2 and all(abs(v.co.y + depth) < 1e-6 for v in e.verts)]
        bmesh.ops.bevel(bm, geom=es, offset=w, segments=seg, profile=0.6, affect='EDGES', clamp_overlap=True)
    return bm


def sweep(path, r, n=6, closed=False, taper=None, flat=1.0, normal=V((0, -1, 0))):
    """a round bar along a path; taper(t): its thickness; flat: squeezed along `normal`"""
    bm = bmesh.new()
    P = [V(p) for p in path]
    m = len(P)
    rings = []
    for i, p in enumerate(P):
        a = P[(i - 1) % m] if closed or i else p
        b = P[(i + 1) % m] if closed or i < m - 1 else p
        t = (b - a).normalized()
        u = normal - t * normal.dot(t)
        if u.length < 1e-4:
            u = V((0, 0, 1)) - t * t.z
        u.normalize()
        s = t.cross(u)
        k = r * (taper(i / (m - 1)) if taper else 1)
        rings.append([bm.verts.new(p + u * (math.sin(2 * math.pi * q / n) * k * flat) + s * (math.cos(2 * math.pi * q / n) * k)) for q in range(n)])
    for i in range(m if closed else m - 1):
        a, b = rings[i], rings[(i + 1) % m]
        for q in range(n):
            w = (q + 1) % n
            bm.faces.new((a[q], a[w], b[w], b[q]))
    if not closed:
        bm.faces.new(rings[0]); bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def spiral(cx, cz, r0, r1, a0, turns, n=40, y=0):
    """a scroll in XZ: from radius r0 at angle a0 to r1 after `turns`"""
    out = []
    for i in range(n + 1):
        t = i / n
        a = a0 + turns * 2 * math.pi * t
        r = r0 + (r1 - r0) * t ** 0.8
        out.append((cx + r * math.cos(a), y, cz + r * math.sin(a)))
    return out


FONTS = {}


def glyph(ch, size, depth, font='C:/Windows/Fonts/YuGothB.ttc', w=0.0, res=3):
    """a character standing in XZ, facing the viewer (-Y), centred"""
    if font not in FONTS:
        FONTS[font] = bpy.data.fonts.load(font)
    cu = bpy.data.curves.new('g', 'FONT')
    cu.body = ch; cu.font = FONTS[font]; cu.size = size; cu.extrude = depth / 2; cu.bevel_depth = w; cu.bevel_resolution = 0; cu.resolution_u = res
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    ob = bpy.data.objects.new('g', cu)
    bpy.context.scene.collection.objects.link(ob)
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob)
    bm = bmesh.new(); bm.from_mesh(me); bpy.data.meshes.remove(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.dissolve_limit(bm, angle_limit=0.06, verts=bm.verts, edges=bm.edges)
    xs = [v.co.x for v in bm.verts]; ys = [v.co.y for v in bm.verts]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    bmesh.ops.transform(bm, matrix=Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Translation((-cx, -cy, 0)), verts=bm.verts)
    return bm


# ── surfaces ──
def node(nt, kind, **kw):
    n = nt.nodes.new(kind)
    for k, v in kw.items():
        setattr(n, k, v)
    return n


def image(path, data=False):
    im = bpy.data.images.load(path, check_existing=True)
    if data:
        im.colorspace_settings.name = 'Non-Color'
    return im


class Surface:
    """a Principled surface whose colour, roughness, metal and bump are told by sockets - and can be baked one by one"""
    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.nt = self.m.node_tree
        self.nt.nodes.clear()
        self.out = node(self.nt, 'ShaderNodeOutputMaterial')
        self.p = node(self.nt, 'ShaderNodeBsdfPrincipled')
        self.emit = node(self.nt, 'ShaderNodeEmission')
        self.link(self.p.outputs[0], self.out.inputs[0])
        self.color = self.rough = self.metal = self.height = None

    def link(self, a, b):
        self.nt.links.new(a, b)

    def tex(self, file, scale=1.0, data=False, uv='src', sx=None):
        t = node(self.nt, 'ShaderNodeTexImage'); t.image = image(f'{ASSETS}/tex/{file}', data)
        m = node(self.nt, 'ShaderNodeMapping'); m.inputs['Scale'].default_value = (sx or scale, scale, scale)
        u = node(self.nt, 'ShaderNodeUVMap'); u.uv_map = uv
        self.link(u.outputs[0], m.inputs[0]); self.link(m.outputs[0], t.inputs[0])
        return t.outputs[0]

    def noise(self, scale, detail=4, rough=0.55, stretch=(1, 1, 1)):
        t = node(self.nt, 'ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = detail; t.inputs['Roughness'].default_value = rough
        c = node(self.nt, 'ShaderNodeTexCoord'); m = node(self.nt, 'ShaderNodeMapping'); m.inputs['Scale'].default_value = stretch
        self.link(c.outputs['Object'], m.inputs[0]); self.link(m.outputs[0], t.inputs['Vector'])
        return t.outputs[0]

    def ramp(self, fac, stops):
        r = node(self.nt, 'ShaderNodeValToRGB'); e = r.color_ramp.elements
        while len(e) < len(stops):
            e.new(0.5)
        for el, (p, c) in zip(e, stops):
            el.position = p; el.color = (*c, 1) if len(c) == 3 else c
        self.link(fac, r.inputs[0])
        return r.outputs[0]

    def mix(self, a, b, fac, mode='MIX'):
        n = node(self.nt, 'ShaderNodeMix', data_type='RGBA', blend_type=mode)
        for s, v in ((n.inputs['Factor'], fac), (n.inputs[6], a), (n.inputs[7], b)):
            if hasattr(v, 'is_output'):
                self.link(v, s)
            else:
                s.default_value = v if not isinstance(v, tuple) else (*v, 1)
        return n.outputs[2]

    def math(self, op, a, b=0.0, c=0.0, clamp=False):
        n = node(self.nt, 'ShaderNodeMath', operation=op, use_clamp=clamp)
        for s, v in zip(n.inputs, (a, b, c)):
            if hasattr(v, 'is_output'):
                self.link(v, s)
            else:
                s.default_value = v
        return n.outputs[0]

    def var(self):
        n = node(self.nt, 'ShaderNodeVertexColor'); n.layer_name = 'var'
        return n.outputs[0]

    def ao(self, dist=0.03, samples=16, inside=False):
        n = node(self.nt, 'ShaderNodeAmbientOcclusion', samples=samples, inside=inside); n.inputs['Distance'].default_value = dist
        return n.outputs['AO']

    def edge(self, radius=0.004):
        """1 on worn edges: where a bevelled normal differs from the true one"""
        b = node(self.nt, 'ShaderNodeBevel', samples=8); b.inputs['Radius'].default_value = radius
        g = node(self.nt, 'ShaderNodeNewGeometry'); d = node(self.nt, 'ShaderNodeVectorMath', operation='DOT_PRODUCT')
        self.link(b.outputs[0], d.inputs[0]); self.link(g.outputs['Normal'], d.inputs[1])
        return self.math('MULTIPLY', self.math('SUBTRACT', 1.0, d.outputs['Value']), 6.0, clamp=True)

    def set(self, color=None, rough=None, metal=0.0, height=None, bump=0.3, dist=0.002, normal=None, nstr=1.0):
        self.color, self.rough, self.metal, self.height = color, rough, metal, height
        for s, v in ((self.p.inputs['Base Color'], color), (self.p.inputs['Roughness'], rough), (self.p.inputs['Metallic'], metal)):
            if hasattr(v, 'is_output'):
                self.link(v, s)
            elif v is not None:
                s.default_value = (*v, 1) if isinstance(v, tuple) else v
        last = None
        if normal is not None:
            n = node(self.nt, 'ShaderNodeNormalMap'); n.uv_map = 'src'; n.inputs['Strength'].default_value = nstr
            self.link(normal, n.inputs['Color']); last = n.outputs[0]
        if height is not None:
            b = node(self.nt, 'ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = dist
            self.link(height, b.inputs['Height'])
            if last is not None:
                self.link(last, b.inputs['Normal'])
            last = b.outputs[0]
        if last is not None:
            self.link(last, self.p.inputs['Normal'])
        return self

    def show(self, what):
        """what the bake reads: 'full', or one channel as light"""
        if what == 'full':
            self.link(self.p.outputs[0], self.out.inputs[0]); return
        v = getattr(self, what)
        s = self.emit.inputs['Color']
        for l in list(s.links):
            self.nt.links.remove(l)
        if hasattr(v, 'is_output'):
            self.link(v, s)
        else:
            v = 0.5 if v is None else v
            s.default_value = (*v, 1) if isinstance(v, tuple) else (v, v, v, 1)
        self.link(self.emit.outputs[0], self.out.inputs[0])


def target(ob, im):
    """every material of an object bakes into this picture"""
    for m in ob.data.materials:
        nt = m.node_tree
        n = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage')
        n.name = 'BAKE'; n.image = im
        nt.nodes.active = n
        for x in nt.nodes:
            x.select = x == n


def bake(obs, size, name, kind, samples=16, margin=8, data=False, passes=None, hdr=False, w=None):
    im = bpy.data.images.new(name, w or size, size, float_buffer=hdr, is_data=data)
    if hdr:
        im.colorspace_settings.name = 'Linear Rec.709'
    for o in bpy.context.scene.objects:
        o.select_set(False)
    for o in obs:
        target(o, im); o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    s = bpy.context.scene
    s.cycles.samples = samples
    s.render.bake.margin = margin
    s.render.bake.use_clear = True
    kw = {'type': kind}
    if passes is not None:
        kw['pass_filter'] = passes
    bpy.ops.object.bake(**kw)
    return im


def save_png(im, path, depth='8'):
    s = bpy.context.scene
    f = s.render.image_settings
    im.filepath_raw = path; im.file_format = 'PNG'
    im.save()
    print('saved', path, flush=True)


def unwrap(ob, name='atlas', angle=50, margin=0.002, weight=None):
    """an atlas of its own for the bake: cut by angle, sizes evened out (times weight(polygon centre, normal) when given), packed"""
    me = ob.data
    uv = me.uv_layers.get(name) or me.uv_layers.new(name=name)
    me.uv_layers.active = uv
    for o in bpy.context.scene.objects:
        o.select_set(o is ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=0, area_weight=0.4, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    if weight:
        bm = bmesh.from_edit_mesh(me); l = bm.loops.layers.uv[name]
        bm.faces.ensure_lookup_table()
        # islands: faces joined where their corners share a place in the atlas
        seen = set()
        for f0 in bm.faces:
            if f0.index in seen:
                continue
            isl, todo = [], [f0]; seen.add(f0.index)
            while todo:
                f = todo.pop(); isl.append(f)
                for e, lp in zip(f.edges, f.loops):
                    for g in e.link_faces:
                        if g.index in seen:
                            continue
                        a = {tuple(round(c, 5) for c in q[l].uv) for q in f.loops if q.vert in e.verts}
                        b = {tuple(round(c, 5) for c in q[l].uv) for q in g.loops if q.vert in e.verts}
                        if a == b:
                            seen.add(g.index); todo.append(g)
            area = sum(f.calc_area() for f in isl) or 1e-9
            k = sum(weight(f.calc_center_median(), f.normal, f.material_index) * f.calc_area() for f in isl) / area
            c = V((0, 0)); n = 0
            for f in isl:
                for q in f.loops:
                    c += q[l].uv; n += 1
            c /= n
            for f in isl:
                for q in f.loops:
                    q[l].uv = c + (q[l].uv - c) * k
        bmesh.update_edit_mesh(me)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='AXIS_ALIGNED', scale=True, margin_method='FRACTION', margin=margin, shape_method='CONVEX')
    bpy.ops.object.mode_set(mode='OBJECT')


def cull(ob, eyes, others=(), inset=0.12, reach=0.004, cone=None):
    """drops every face no eye ever sees (behind something, or turned away). eyes: [point…]; others: more objects in the way;
    cone(eye, point): whether the eye's picture reaches the point"""
    from mathutils.bvhtree import BVHTree
    trees = []
    for o in (ob, *others):
        bm = bmesh.new(); bm.from_mesh(o.data); bm.transform(o.matrix_world); bm.normal_update()
        trees.append(BVHTree.FromBMesh(bm)); bm.free()
    bm = bmesh.new(); bm.from_mesh(ob.data)
    M = ob.matrix_world
    dead = []
    for f in bm.faces:
        c = M @ f.calc_center_median(); n = (M.to_3x3() @ f.normal).normalized()
        pts = [c] + [(M @ v.co).lerp(c, inset) for v in f.verts]
        ok = False
        for e in eyes:
            if n.dot(e - c) <= 0:
                continue
            for p in pts:
                if cone and not cone(e, p):
                    continue
                d = e - p; l = d.length; d /= l
                if not any(t.ray_cast(p + n * reach, d, l)[0] for t in trees):
                    ok = True; break
            if ok:
                break
        if not ok:
            dead.append(f)
    a = len(bm.faces)
    bmesh.ops.delete(bm, geom=dead, context='FACES')
    bm.to_mesh(ob.data); bm.free()
    print('culled', ob.name, len(dead), 'of', a, flush=True)
    return len(dead)


def pack(src, dst, top):
    """a float picture as 8 bits: the square root of its light, `top` the brightest (chest3d.ts squares it again)"""
    import numpy as np
    im = bpy.data.images.load(src); im.colorspace_settings.name = 'Linear Rec.709'
    w, h = im.size; a = np.empty(w * h * 4, dtype=np.float32); im.pixels.foreach_get(a)
    a = a.reshape(-1, 4); a[:, :3] = np.sqrt(np.clip(a[:, :3] / top, 0, 1)); a[:, 3] = 1
    o = bpy.data.images.new('p', w, h, is_data=True); o.colorspace_settings.name = 'Non-Color'; o.pixels.foreach_set(a.ravel()); o.filepath_raw = dst; o.file_format = 'PNG'; o.save()
    print('packed', dst, flush=True)
