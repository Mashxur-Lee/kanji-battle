# 0.9.9.9.9.9 (round 14, the owner: "Make the chest very well detailed"): Convene's chest, built here part by part: lacquered staves, gold
# straps with rivets, scrollwork, the hat on its lock, kanji cut into the rim (they light up), a crystal on the hasp, velvet inside.
#   blender -b -P scripts/chest/chest.py -- <out folder> [look|bake]
# look: two pictures of it; bake: its surfaces into one atlas and chest.glb (see room.py and scripts/chest-room.mts).
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

args = sys.argv[sys.argv.index('--') + 1:]
OUT, MODE = args[0], (args[1] if len(args) > 1 else 'look')

W, D = 1.16, 0.76            # its outside
FOOT, TOP = 0.085, 0.555     # the body, from the feet to the rim
HB, RISE = 0.056, 0.235      # the lid: a straight band, then the arch
Z0 = TOP + 0.003             # where the lid sits
CZ = Z0 + HB                 # the arch's centre
X = V((1, 0, 0)); Y = V((0, 1, 0)); Z = V((0, 0, 1))


def arch(t, o=0.0):
    """a point of the lid's arch, t = 0 (front) … 1 (back), o: out from it"""
    a = math.pi * t
    return V((0, -(D / 2 + o) * math.cos(a), CZ + (RISE + o) * math.sin(a)))


def arch_normal(t):
    a = math.pi * t
    return V((0, -math.cos(a) / (D / 2), math.sin(a) / RISE)).normalized()


def arch_strip(x0, x1, inner, outer, t0, t1, n, w=0.003, seg=1):
    """a piece of the arch: between two x, two heights over it and two places along it"""
    bm = bmesh.new()
    rows = []
    for i in range(n + 1):
        t = t0 + (t1 - t0) * i / n
        a, b = arch(t, inner), arch(t, outer)
        rows.append([bm.verts.new((x0, a.y, a.z)), bm.verts.new((x1, a.y, a.z)), bm.verts.new((x1, b.y, b.z)), bm.verts.new((x0, b.y, b.z))])
    for p, q in zip(rows, rows[1:]):
        for k in range(4):
            j = (k + 1) % 4
            bm.faces.new((p[k], p[j], q[j], q[k]))
    bm.faces.new(rows[0]); bm.faces.new(list(reversed(rows[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bevel(bm, w, seg, 40)


def on_arch(x, t, o=0.0):
    """stands a flat part (facing -Y) on the arch"""
    n = arch_normal(t); p = arch(t, o); p.x = x
    up = X.cross(n) * 1  # along the arch, upwards
    if up.z < 0 and t < 0.5:
        up = -up
    m = Matrix((X, -n, up)).transposed().to_4x4()
    if m.determinant() < 0:
        m = Matrix((-X, -n, up)).transposed().to_4x4()
    return Matrix.Translation(p) @ m


S = fresh()
base, lid = Build('base'), Build('lid')

# ── the body: planks round it, velvet inside ──
hp = (TOP - FOOT - 0.02) / 5
for i in range(5):
    z = FOOT + 0.01 + hp * (i + 0.5)
    for sy in (-1, 1):
        base.put(box(W - 0.03, 0.034, hp - 0.003, 0.005, 2), 'wood', at(0, sy * (D / 2 - 0.02 + rnd.uniform(-0.0015, 0.0015)), z), X)
    for sx in (-1, 1):
        base.put(box(0.034, D - 0.05, hp - 0.003, 0.005, 2), 'wood', at(sx * (W / 2 - 0.02 + rnd.uniform(-0.0015, 0.0015)), 0, z), Y)
base.put(box(W - 0.06, D - 0.06, 0.02, 0, 1), 'iron', at(0, 0, FOOT + 0.005), X)


def lining(b, x, y, z0, z1, mat='velvet'):
    """the inside: four walls and a floor, seen from within"""
    bm = bmesh.new()
    c = [(-x, -y), (x, -y), (x, y), (-x, y)]
    n = 10
    lo = []; hi = []
    for i in range(4):  # (quilted a little: the walls bow between their buttons)
        (ax, ay), (bx, by) = c[i], c[(i + 1) % 4]
        for k in range(n):
            t = k / n
            lo.append(bm.verts.new((ax + (bx - ax) * t, ay + (by - ay) * t, z0))); hi.append(bm.verts.new((ax + (bx - ax) * t, ay + (by - ay) * t, z1)))
    m = len(lo)
    for i in range(m):
        j = (i + 1) % m
        bm.faces.new((lo[j], lo[i], hi[i], hi[j]))
    bm.faces.new(lo)
    bm.normal_update()
    b.put(bm, mat, None, X)


lining(base, W / 2 - 0.04, D / 2 - 0.04, FOOT + 0.09, TOP - 0.012)


def ring(b, w, d, z, h, out, mat, bev=0.003, thick=0.05):
    """a band round the chest"""
    for sy in (-1, 1):
        b.put(box(w + 2 * out, thick + out, h, bev, 2), mat, at(0, sy * (d / 2 - (thick - out) / 2), z), X)
    for sx in (-1, 1):
        b.put(box(thick + out, d - 2 * thick + 0.004, h, bev, 2), mat, at(sx * (w / 2 - (thick - out) / 2), 0, z), Y)


# the plinth, stepped
ring(base, W, D, FOOT + 0.02, 0.04, 0.02, 'gold', 0.005)
ring(base, W, D, FOOT + 0.049, 0.018, 0.013, 'gold', 0.006)
ring(base, W, D, FOOT + 0.064, 0.010, 0.006, 'iron', 0.002)
# the rim: a dark band with the kanji, a gold bead over and under it
RZ, RH = TOP - 0.036, 0.05
ring(base, W, D, RZ, RH, 0.008, 'iron', 0.002)
ring(base, W, D, TOP - 0.006, 0.012, 0.016, 'gold', 0.004)
ring(base, W, D, RZ - RH / 2 - 0.004, 0.011, 0.015, 'gold', 0.004)

FRONT, BACKX = -D / 2 - 0.008, W / 2 + 0.008


def rune(ch, M):
    base.put(glyph(ch, 0.044, 0.004, res=2), 'rune', M, X)


LEFT, RIGHT = '火水風雷光闇', '剣杖書星月天'
for i, ch in enumerate(LEFT):
    rune(ch, at(-0.505 + i * 0.076, FRONT - 0.001, RZ))
for i, ch in enumerate(RIGHT):
    rune(ch, at(0.125 + i * 0.076, FRONT - 0.001, RZ))
for i, ch in enumerate('木金土空心'):
    rune(ch, at(-BACKX - 0.001, 0.24 - i * 0.12, RZ, rz=-math.pi / 2))
for i, ch in enumerate('技体漢字魔'):
    rune(ch, at(BACKX + 0.001, -0.24 + i * 0.12, RZ, rz=math.pi / 2))


def rivet(b, M, r=0.0085):
    """a domed head, towards -Y of M"""
    b.put(dome(r, r * 0.75, 10, 2), 'gold', M @ Matrix.Rotation(math.pi / 2, 4, 'X'), X)
    b.put(lathe([(r * 1.35, 0), (r * 1.25, 0.0016), (r * 0.9, 0.002)], 10, cap=False), 'gold', M @ Matrix.Rotation(math.pi / 2, 4, 'X'), X)


# the corners: gold angles with a scalloped edge, riveted
Z1, Z2 = FOOT + 0.068, RZ - RH / 2 - 0.008


def corner_outline(w, z0, z1):
    """its inner edge waves three times"""
    pts = [(0, z0), (w, z0)]
    n = 24
    for i in range(1, n):
        t = i / n
        pts.append((w - 0.016 * (0.5 - 0.5 * math.cos(t * math.pi * 6)), z0 + (z1 - z0) * t))
    pts += [(w, z1), (0, z1)]
    return pts


CW = 0.088
for sx in (-1, 1):
    for sy in (-1, 1):
        for face in ('y', 'x'):
            pts = corner_outline(CW, Z1, Z2)
            bm = prism(pts, 0.011, 0.003, 2)
            # (its outline grows from the corner inwards)
            if face == 'y':
                M = Matrix.Translation((sx * (W / 2 + 0.009), sy * (D / 2 - 0.002), 0)) @ Matrix.Diagonal((-sx, -sy if sy > 0 else 1, 1, 1)).to_4x4()
                if sy > 0:
                    M = Matrix.Translation((sx * (W / 2 + 0.009), D / 2 - 0.002, 0)) @ Matrix.Diagonal((-sx, -1, 1, 1)).to_4x4()
            else:
                M = Matrix.Translation((sx * (W / 2 - 0.002), sy * (D / 2 + 0.009), 0)) @ Matrix(((0, -sx, 0, 0), (-sy, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))
            base.put(bm, 'gold', M, Z)
            for k in range(4):
                z = Z1 + (Z2 - Z1) * (k + 0.5) / 4
                if face == 'y':
                    rivet(base, at(sx * (W / 2 - 0.028), sy * (D / 2 + 0.009), z, rz=0 if sy < 0 else math.pi))
                else:
                    rivet(base, at(sx * (W / 2 + 0.009), sy * (D / 2 - 0.028), z, rz=math.pi / 2 * sx))
        base.put(box(0.026, 0.026, Z2 - Z1, 0.009, 3), 'gold', at(sx * (W / 2 + 0.001), sy * (D / 2 + 0.001), (Z1 + Z2) / 2), Z)

# the straps: a dark groove between two gold beads, rivets, and a leaf at the foot
SX = 0.375
for sx in (-1, 1):
    x = sx * SX
    for sy in (-1, 1):
        y = sy * (D / 2 + 0.003)
        base.put(box(0.078, 0.014, Z2 - Z1, 0.003, 2), 'gold', at(x, y, (Z1 + Z2) / 2), Z)
        base.put(box(0.046, 0.010, Z2 - Z1 - 0.02, 0.0015, 1), 'iron', at(x, sy * (D / 2 + 0.0065), (Z1 + Z2) / 2), Z)
        for e in (-1, 1):
            base.put(sweep([(x + e * 0.034, sy * (D / 2 + 0.010), z) for z in (Z1 + 0.002, (Z1 + Z2) / 2, Z2 - 0.002)], 0.0055, 8), 'gold', None, Z)
        for k in range(5):
            rivet(base, at(x, sy * (D / 2 + 0.011), Z1 + 0.03 + (Z2 - Z1 - 0.06) * k / 4, rz=0 if sy < 0 else math.pi), 0.0105)


def leaf(l, w, n=10):
    """a pointed leaf along +X"""
    up = [(l * i / n, w * math.sin(math.pi * (i / n) ** 0.75)) for i in range(n + 1)]
    return [(x, -z) for x, z in up] + [(x, z) for x, z in reversed(up[1:-1])]


def place2(x, z, a, y, flip=1, s=1.0):
    return Matrix.Translation((x, y, z)) @ Matrix.Diagonal((flip, 1, 1, 1)).to_4x4() @ Matrix.Rotation(-a, 4, 'Y') @ Matrix.Scale(s, 4)


# the scrollwork beside the lock: two scrolls from a stem, up and down, with leaves
def scroll(b, flip, zs, M, s=1.0, mat='gold'):
    """(x from 0 to 0.17, z from 0 to 0.15, facing -Y; mirrored by flip and zs)"""
    F = Matrix.Diagonal((flip * s, 1, zs * s, 1)).to_4x4()
    def bar(path, r, tp=None):
        b.put(sweep(path, r, 7, taper=tp, flat=0.85), mat, M @ F, X)
    c = (0.112, 0.085)
    sp = spiral(c[0], c[1], 0.052, 0.009, math.radians(-128), 1.72, 44)
    first = V(sp[0])
    stem = []
    for i in range(12):  # (the stem swings into the scroll)
        t = i / 12
        a, e = V((0.0, 0, 0.004)), first
        k1, k2 = V((0.035, 0, 0.002)), first + V((-0.030, 0, 0.012))
        stem.append((a * (1 - t) ** 3 + k1 * 3 * t * (1 - t) ** 2 + k2 * 3 * t * t * (1 - t) + e * t ** 3))
    bar([tuple(p) for p in stem] + sp, 0.0068, lambda t: 1 - 0.55 * t)
    b.put(dome(0.0115, 0.010, 10, 2), mat, M @ F @ Matrix.Translation((c[0], 0, c[1])) @ Matrix.Rotation(math.pi / 2, 4, 'X'), X)
    # a smaller one the other way
    c2 = (0.035, 0.062)
    sp2 = spiral(c2[0], c2[1], 0.030, 0.007, math.radians(-62), -1.45, 30)
    bar(sp2, 0.0052, lambda t: 1 - 0.5 * t)
    b.put(dome(0.0085, 0.008, 10, 2), mat, M @ F @ Matrix.Translation((c2[0], 0, c2[1])) @ Matrix.Rotation(math.pi / 2, 4, 'X'), X)
    for x, z, a, l, w in ((0.070, 0.026, 8, 0.052, 0.0105), (0.058, 0.040, 100, 0.040, 0.0085), (0.086, 0.126, 118, 0.036, 0.0085), (0.141, 0.126, 36, 0.034, 0.0085), (0.118, 0.028, -12, 0.040, 0.0085)):
        b.put(prism(leaf(l, w), 0.007, 0.0035, 2), mat, M @ F @ place2(x, z, math.radians(a), 0.002), X)


MID = (Z1 + Z2) / 2
for fx in (-1, 1):
    for zs in (-1, 1):
        scroll(base, fx, zs, at(fx * 0.142, -D / 2 + 0.002, MID), 1.05)
    base.put(prism([(0, -0.016), (0.016, 0), (0, 0.016), (-0.016, 0)], 0.012, 0.006, 1), 'gold', at(fx * 0.146, -D / 2 + 0.002, MID), X)
    for zs in (-1, 1):  # (the sides: the same scrolls, larger, round the handle)
        for fy in (-1, 1):
            scroll(base, fy, zs, at(fx * (W / 2 - 0.002), 0, MID, rz=math.pi / 2 * fx) @ Matrix.Translation((fy * 0.085, 0, 0)), 1.1)

# the handles: a boss, an eye and a ring
for sx in (-1, 1):
    M = at(sx * (W / 2 - 0.002), 0, MID + 0.03, rz=math.pi / 2 * sx)
    R90 = Matrix.Rotation(math.pi / 2, 4, 'X')
    base.put(lathe([(0.062, 0), (0.062, 0.006), (0.052, 0.011), (0.046, 0.008), (0.030, 0.014), (0.024, 0.022), (0, 0.026)], 24), 'gold', M @ R90, X)
    for k in range(8):
        a = k * math.pi / 4
        rivet(base, M @ Matrix.Translation((0.054 * math.cos(a), -0.008, 0.054 * math.sin(a))), 0.0045)
    n = 32
    base.put(sweep([(0.066 * math.sin(2 * math.pi * i / n), -0.036 - 0.004 * math.cos(2 * math.pi * i / n), -0.058 + 0.066 * math.cos(2 * math.pi * i / n)) for i in range(n)], 0.0085, 10, closed=True), 'gold', M, X)
    base.put(sweep([(0, -0.012, 0.012), (0, -0.040, 0.016), (0, -0.048, 0.0), (0, -0.036, -0.012), (0, -0.012, -0.012)], 0.008, 8, normal=X), 'gold', M, X)

# the lock plate: a shield in three steps, the hat on it, the keyhole under it
def shield(s, n=10):
    pts = []
    w, t, b = 0.118 * s, 0.118 * s, -0.165 * s
    pts += [(-w * 0.16, b), (w * 0.16, b)]
    for i in range(n + 1):
        u = i / n; pts.append((w * (0.16 + 0.84 * math.sin(u * math.pi / 2) ** 0.9), b + (t * 0.55 - b) * (1 - math.cos(u * math.pi / 2))))
    for i in range(1, 6):
        u = i / 5; pts.append((w * (1 - 0.16 * math.sin(u * math.pi)) if u < 1 else w, t * (0.55 + 0.45 * u)))
    for i in range(1, 8):
        u = i / 8; pts.append((w * (1 - 2 * u), t + 0.012 * s * math.sin(u * math.pi)))
    left = [(-x, z) for x, z in pts if x > w * 0.17 and z < t + 1e-6]
    return pts + list(reversed([p for p in left if p not in pts]))


LZ = MID + 0.012
L = at(0, -D / 2 + 0.002, LZ)
base.put(prism(shield(1.0), 0.014, 0.004, 2), 'gold', L, Z)
base.put(prism(shield(0.86), 0.019, 0.0015, 1), 'iron', L, Z)
sh = shield(0.93)
base.put(sweep([(x, -0.016, z) for x, z in sh], 0.0062, 8, closed=True), 'gold', L, X)
# the wizard's hat (the game's logo), raised
hat = [(-0.030, 0.0), (0.034, 0.0), (0.028, 0.020), (0.021, 0.038), (0.017, 0.052), (0.021, 0.060), (0.031, 0.066), (0.037, 0.063), (0.033, 0.073), (0.018, 0.077), (0.003, 0.070), (-0.008, 0.052), (-0.018, 0.028)]
HM = L @ Matrix.Translation((-0.002, -0.017, 0.012)) @ Matrix.Scale(1.12, 4)
base.put(prism(hat, 0.012, 0.005, 3), 'gold', HM, X)
brim = [(0.062 * math.cos(a) * (1 + 0.10 * math.cos(a)), -0.004 + 0.0135 * math.sin(a) - 0.010 * math.cos(a) ** 2 * (1 if math.cos(a) > 0 else 0.4)) for a in [2 * math.pi * i / 28 for i in range(28)]]
base.put(prism(brim, 0.014, 0.005, 3), 'gold', HM, X)
base.put(sweep([(-0.029, -0.0125, 0.012), (0.0, -0.0155, 0.008), (0.031, -0.0125, 0.012)], 0.0042, 6), 'iron', HM, X)
# the keyhole
KM = L @ Matrix.Translation((0, -0.017, -0.066))
base.put(lathe([(0.036, 0), (0.036, 0.004), (0.031, 0.007), (0.025, 0.0045)], 28), 'gold', KM @ Matrix.Rotation(math.pi / 2, 4, 'X'), X)
hole = [(0.0095 * math.cos(a), 0.007 + 0.0095 * math.sin(a)) for a in [math.radians(-55 + 290 * i / 14) for i in range(15)]] + [(-0.0075, -0.019), (0.0075, -0.019)]
base.put(prism(hole, 0.0058, 0.0, 1), 'black', KM, X)
for sx in (-1, 1):
    rivet(base, L @ Matrix.Translation((sx * 0.090, -0.017, 0.092)), 0.0075)
    rivet(base, L @ Matrix.Translation((sx * 0.060, -0.017, -0.085)), 0.0075)
rivet(base, L @ Matrix.Translation((0, -0.017, -0.128)), 0.0075)

# the feet: a dark ball held by claws
for sx in (-1, 1):
    for sy in (-1, 1):
        M = at(sx * (W / 2 - 0.045), sy * (D / 2 - 0.045), 0)
        base.put(lathe([(0.0, 0.0), (0.020, 0.003), (0.036, 0.014), (0.043, 0.032), (0.039, 0.052), (0.026, 0.068), (0.0, 0.074)], 18), 'iron', M, X)
        base.put(lathe([(0.030, 0.066), (0.050, 0.074), (0.056, 0.082), (0.052, 0.09)], 20), 'gold', M, X)
        for k in range(4):
            a = math.atan2(sy, sx) + (k - 0) * math.pi / 2
            c, s = math.cos(a), math.sin(a)
            path = [(0.046, 0.082), (0.054, 0.062), (0.052, 0.040), (0.046, 0.020), (0.044, 0.004)]
            base.put(sweep([(r * c, r * s, z) for r, z in path], 0.0135, 8, taper=lambda t: 1.15 - 0.75 * t, normal=V((-s, c, 0))), 'gold', M, Z)

# ── the lid ──
ring(lid, W, D, Z0 + HB / 2, HB, 0.004, 'wood', 0.004, 0.034)
ring(lid, W, D, Z0 + 0.008, 0.014, 0.016, 'gold', 0.004)
ring(lid, W, D, Z0 + HB - 0.004, 0.011, 0.013, 'gold', 0.004)
N = 10
for i in range(N):
    g = 0.004
    lid.put(arch_strip(-W / 2 + 0.02, W / 2 - 0.02, -0.026, rnd.uniform(-0.0012, 0.0012), (i + g) / N, (i + 1 - g) / N, 3, 0.004, 2), 'wood', None, X)
# the ends: boards under an arched band
for sx in (-1, 1):
    n = 6
    for k in range(n):
        y0, y1 = -D / 2 + 0.012 + (D - 0.024) * k / n, -D / 2 + 0.012 + (D - 0.024) * (k + 1) / n - 0.003
        pts = [(y0, CZ - 0.01), (y1, CZ - 0.01)]
        top = []
        for q in range(7):
            y = y1 + (y0 - y1) * q / 6
            top.append((y, CZ + (RISE - 0.014) * math.sqrt(max(0, 1 - (y / (D / 2 - 0.010)) ** 2))))
        pts += top
        lid.put(prism(pts, 0.020, 0.004, 2), 'wood', at(sx * (W / 2 - 0.028), 0, 0, rz=math.pi / 2 * sx) @ Matrix.Diagonal((sx * sx, 1, 1, 1)).to_4x4(), Z)
    lid.put(arch_strip(*sorted((sx * (W / 2 - 0.072), sx * (W / 2 + 0.010))), -0.03, 0.011, 0.0, 1.0, 30, 0.003, 2), 'gold', None, Y)
    lid.put(arch_strip(*sorted((sx * (W / 2 - 0.058), sx * (W / 2 - 0.018))), 0.0, 0.0125, 0.03, 0.97, 30, 0.0012, 1), 'iron', None, Y)
    for e in (0.070, -0.006):
        lid.put(sweep([tuple(arch(k / 30, 0.012) + X * sx * (W / 2 - e)) for k in range(31)], 0.0058, 8, normal=X), 'gold', None, Y)
    for k in range(9):
        lid.put(dome(0.0105, 0.008, 10, 2), 'gold', on_arch(sx * (W / 2 - 0.038), 0.07 + 0.86 * k / 8, 0.0125) @ Matrix.Rotation(math.pi / 2, 4, 'X'), X)
    # a star of eight points on each end
    star = [((0.075 if i % 2 == 0 else 0.026) * math.cos(math.pi * i / 8 + math.pi / 2), CZ + 0.095 + (0.075 if i % 2 == 0 else 0.026) * math.sin(math.pi * i / 8 + math.pi / 2)) for i in range(16)]
    lid.put(prism(star, 0.010, 0.004, 1), 'gold', at(sx * (W / 2 - 0.010), 0, 0, rz=math.pi / 2 * sx), X)
    lid.put(dome(0.014, 0.012, 12, 2), 'gold', at(sx * (W / 2 - 0.002), 0, CZ + 0.095, rz=math.pi / 2 * sx) @ Matrix.Rotation(math.pi / 2, 4, 'X'), X)
# the straps go on over it
for sx in (-1, 1):
    x = sx * SX
    lid.put(arch_strip(x - 0.039, x + 0.039, -0.002, 0.010, 0.0, 1.0, 30, 0.003, 2), 'gold', None, Y)
    lid.put(arch_strip(x - 0.023, x + 0.023, 0.0, 0.0135, 0.02, 0.98, 30, 0.0012, 1), 'iron', None, Y)
    for e in (-1, 1):
        lid.put(sweep([tuple(arch(k / 30, 0.011) + X * (x + e * 0.034)) for k in range(31)], 0.0055, 8, normal=X), 'gold', None, Y)
    for k in range(10):
        lid.put(dome(0.0105, 0.008, 10, 2), 'gold', on_arch(x, 0.06 + 0.88 * k / 9, 0.0135) @ Matrix.Rotation(math.pi / 2, 4, 'X'), X)
    for sy in (-1, 1):
        lid.put(box(0.078, 0.012, HB - 0.012, 0.003, 2), 'gold', at(x, sy * (D / 2 + 0.004), Z0 + HB / 2), Z)
# the two coins of the name: 漢 and 字
for x, ch in ((-0.185, '漢'), (0.185, '字')):
    M = on_arch(x, 0.235, 0.0)
    R90 = Matrix.Rotation(math.pi / 2, 4, 'X')
    lid.put(lathe([(0.093, -0.016), (0.093, 0.010), (0.086, 0.016), (0.078, 0.012), (0.075, 0.006)], 40), 'gold', M @ R90, X)
    lid.put(lathe([(0.076, 0.0), (0.076, 0.0075)], 32), 'iron', M @ R90, X)
    for k in range(16):
        a = k * math.pi / 8
        lid.put(dome(0.0038, 0.004, 8, 2), 'gold', M @ Matrix.Translation((0.0855 * math.cos(a), -0.0155, 0.0855 * math.sin(a))) @ R90, X)
    lid.put(glyph(ch, 0.128, 0.008, font='C:/Windows/Fonts/YuGothB.ttc', res=4), 'rune', M @ Matrix.Translation((0, -0.0105, 0)), X)
# the hasp: from the lid's arch down over the lock, with the crystal on it
def hasp(s):
    w = 0.052 * s
    return [(-w * 0.35, -0.088 * s), (w * 0.35, -0.088 * s), (w, -0.052 * s), (w * 0.86, -0.02 * s), (w, 0.012 * s), (w, 0.062 * s), (-w, 0.062 * s), (-w, 0.012 * s), (-w * 0.86, -0.02 * s), (-w, -0.052 * s)]


HZ = Z0 + 0.012
HP = at(0, -D / 2 - 0.014, HZ)
lid.put(prism(hasp(1.0), 0.013, 0.004, 2), 'gold', HP, Z)
lid.put(prism(hasp(0.8), 0.016, 0.0015, 1), 'iron', HP, Z)
lid.put(arch_strip(-0.052, 0.052, 0.004, 0.014, 0.0, 0.17, 6, 0.003, 2), 'gold', None, Y)
lid.put(box(0.104, 0.024, HB, 0.004, 2), 'gold', at(0, -D / 2 - 0.003, Z0 + HB / 2 + 0.004), Z)
for q in (-1, 1):
    rivet(lid, at(q * 0.036, -D / 2 - 0.016, Z0 + HB + 0.002), 0.007)
GZ = HZ - 0.012
R90 = Matrix.Rotation(math.pi / 2, 4, 'X')
GM = at(0, -D / 2 - 0.029, GZ)
lid.put(lathe([(0.041, -0.004), (0.041, 0.005), (0.036, 0.010), (0.031, 0.008)], 8), 'gold', GM @ R90 @ Matrix.Rotation(math.pi / 8, 4, 'Z'), X)
gem = lathe([(0.032, 0.0), (0.0325, 0.006), (0.0265, 0.017), (0.016, 0.0245)], 8)
lid.put(gem, 'gem', GM @ R90 @ Matrix.Rotation(math.pi / 8, 4, 'Z'), X)
for k in range(4):
    a = math.pi / 4 + k * math.pi / 2
    lid.put(sweep([(0.040 * math.cos(a), -0.004, 0.040 * math.sin(a)), (0.036 * math.cos(a), -0.014, 0.036 * math.sin(a)), (0.027 * math.cos(a), -0.018, 0.027 * math.sin(a))], 0.0045, 6, taper=lambda t: 1.1 - 0.5 * t, normal=X), 'gold', GM, X)
# scrolls climb from the hasp between the coins
for fx in (-1, 1):
    scroll(lid, fx, 1, on_arch(fx * 0.004, 0.235, 0.0) @ Matrix.Translation((0, 0, -0.045)), 0.62)
# the inside of the lid: velvet, a gold cord round it
bm = bmesh.new(); rows = []
for i in range(25):
    p = arch(i / 24, -0.030); rows.append((bm.verts.new((-W / 2 + 0.045, p.y, p.z)), bm.verts.new((W / 2 - 0.045, p.y, p.z))))
for a, b in zip(rows, rows[1:]):
    bm.faces.new((a[0], b[0], b[1], a[1]))
for k in (0, 1):
    vs = [r[k] for r in rows]; bm.faces.new(vs if k == 0 else list(reversed(vs)))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.reverse_faces(bm, faces=bm.faces)
lid.put(bm, 'velvet', None, X)
bm = bmesh.new(); c = [(W / 2 - 0.045, D / 2 - 0.030), (-W / 2 + 0.045, D / 2 - 0.030), (-W / 2 + 0.045, -D / 2 + 0.030), (W / 2 - 0.045, -D / 2 + 0.030)]
lo = [bm.verts.new((x, y, Z0 + 0.004)) for x, y in c]; hi = [bm.verts.new((x, y, CZ)) for x, y in c]
for i in range(4):
    j = (i + 1) % 4; bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.normal_update()
if bm.faces[:][0].normal.y * 1 > 0:
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
lid.put(bm, 'velvet', None, X)
for e in (-1, 1):
    lid.put(sweep([tuple(arch(k / 24, -0.036) + X * e * (W / 2 - 0.052)) for k in range(25)], 0.006, 8, normal=X), 'gold', None, Y)
# hinges at the back
for x in (-SX, 0, SX):
    lid.put(sweep([(x - 0.05, D / 2 + 0.014, TOP + 0.002), (x + 0.05, D / 2 + 0.014, TOP + 0.002)], 0.011, 10, normal=Z), 'gold', None, X)

# ── its surfaces ──
M = {}
s = Surface('wood')
g = s.tex('dark_wood_diff.jpg', 1.6); gh = s.tex('dark_wood_disp.jpg', 1.6, True); gr = s.tex('dark_wood_rough.jpg', 1.6, True)
bw = node(s.nt, 'ShaderNodeRGBToBW'); s.link(g, bw.inputs[0]); grain = bw.outputs[0]
edge = s.edge(0.006); wear = s.math('MULTIPLY', edge, s.ramp(s.noise(14, 6, 0.7), [(0.38, (0, 0, 0)), (0.62, (1, 1, 1))]), clamp=True)
lacquer = s.ramp(s.math('ADD', s.math('MULTIPLY', grain, 2.4), s.math('MULTIPLY', s.var(), 0.22)), [(0.10, (0.012, 0.007, 0.040)), (0.45, (0.048, 0.026, 0.135)), (0.9, (0.105, 0.060, 0.250))])
bare = s.mix(g, (0.55, 0.32, 0.16), 0.6, 'MULTIPLY'); bare = s.mix(bare, (1.5, 1.45, 1.6), 1.0, 'MULTIPLY')
dirt = s.ao(0.035)
col = s.mix(lacquer, bare, wear); col = s.mix(s.mix(col, (0.10, 0.07, 0.10), 1.0, 'MULTIPLY'), col, s.ramp(dirt, [(0.15, (0, 0, 0)), (0.75, (1, 1, 1))]))
s.set(col, s.math('ADD', s.math('MULTIPLY', gr, 0.35), s.math('ADD', 0.17, s.math('MULTIPLY', wear, 0.3)), clamp=True), 0.0, gh, 0.35, 0.004); M['wood'] = s

s = Surface('gold')
n1, n2 = s.noise(9, 6, 0.6), s.noise(70, 5, 0.65)
edge = s.edge(0.004); dirt = s.ramp(s.ao(0.016), [(0.35, (0, 0, 0)), (0.85, (1, 1, 1))])
body = s.ramp(n1, [(0.3, (0.56, 0.31, 0.075)), (0.55, (0.80, 0.50, 0.135)), (0.75, (0.90, 0.60, 0.20))])
col = s.mix((0.070, 0.032, 0.012), body, dirt); col = s.mix(col, (1.0, 0.79, 0.40), s.math('MULTIPLY', edge, 0.8, clamp=True))
rough = s.math('ADD', s.math('MULTIPLY', n2, 0.26), s.math('SUBTRACT', 0.34, s.math('MULTIPLY', s.math('MULTIPLY', dirt, 1.0), 0.16)), clamp=True)
s.set(col, rough, s.math('ADD', 0.45, s.math('MULTIPLY', dirt, 0.55)), n2, 0.16, 0.0012); M['gold'] = s

s = Surface('iron')
n1, n2 = s.noise(16, 6, 0.65), s.noise(95, 4, 0.7)
col = s.ramp(n1, [(0.3, (0.016, 0.013, 0.030)), (0.7, (0.050, 0.042, 0.082))]); col = s.mix(col, (0.22, 0.19, 0.30), s.math('MULTIPLY', s.edge(0.004), 0.5))
s.set(col, s.math('ADD', 0.34, s.math('MULTIPLY', n2, 0.3)), 0.85, n2, 0.25, 0.0015); M['iron'] = s

s = Surface('velvet')
v = s.tex('velour_velvet_diff.jpg', 3.0); vn = s.tex('velour_velvet_disp.jpg', 3.0, True)
col = s.mix(v, (0.60, 0.16, 1.25), 1.0, 'MULTIPLY')
s.set(s.mix(col, (0.10, 0.02, 0.22), 0.35), 0.82, 0.0, vn, 0.4, 0.003); M['velvet'] = s
M['black'] = Surface('black').set((0.004, 0.003, 0.008), 0.6, 0.0)
s = Surface('rune'); s.set((0.95, 0.74, 0.36), 0.35, 0.9); M['rune'] = s
s = Surface('gem'); s.set((0.72, 0.86, 1.0), 0.06, 0.0); M['gem'] = s
MM = {k: v.m for k, v in M.items()}
ob_b, ob_l = base.object(MM), lid.object(MM)
for o in (ob_b, ob_l):  # (a cut stone: flat faces)
    g = [i for i, m in enumerate(o.data.materials) if m.name == 'gem']
    for p in o.data.polygons:
        if p.material_index in g:
            p.use_smooth = False
tris = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
print('TRIS base', tris(ob_b), 'lid', tris(ob_l), flush=True)


def look_dev():
    """two pictures, to judge it by"""
    s = S
    s.render.resolution_x, s.render.resolution_y = 1400, 1000
    s.cycles.samples = 96; s.cycles.use_denoising = True
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast' if 'AgX - Medium High Contrast' in [i.identifier for i in bpy.types.ColorManagedViewSettings.bl_rna.properties['look'].enum_items] else s.view_settings.look
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (0.10, 0.11, 0.20, 1); bg.inputs[1].default_value = 0.5
    bpy.ops.mesh.primitive_plane_add(size=12); fl = bpy.context.object; m = bpy.data.materials.new('f'); m.use_nodes = True; fl.data.materials.append(m)
    next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (0.09, 0.06, 0.05, 1)
    def area(loc, to, size, power, col):
        l = bpy.data.lights.new('a', 'AREA'); l.size = size; l.energy = power; l.color = col
        o = bpy.data.objects.new('a', l); s.collection.objects.link(o); o.location = loc; o.rotation_euler = (V(to) - V(loc)).to_track_quat('-Z', 'Y').to_euler()
    area((-2.2, -2.4, 2.6), (0, 0, 0.4), 1.2, 130, (1.0, 0.82, 0.60)); area((2.6, -0.6, 1.8), (0, 0, 0.4), 1.0, 70, (0.55, 0.68, 1.0)); area((0, 2.4, 2.6), (0, 0, 0.5), 1.6, 120, (0.70, 0.72, 1.0)); area((0.3, -3.4, 0.9), (0, 0, 0.5), 2.0, 26, (1, 0.9, 0.8))
    cam = bpy.data.cameras.new('c'); cam.lens = 55; co = bpy.data.objects.new('c', cam); s.collection.objects.link(co); s.camera = co
    for name, loc, to, lens, opened in (('a', (-1.35, -2.35, 1.15), (0, 0, 0.40), 52, 0), ('b', (0.0, -1.55, 0.72), (0, -0.2, 0.47), 50, 0), ('c', (0.9, -2.1, 1.5), (0, 0, 0.5), 48, 1)):
        co.location = loc; co.rotation_euler = (V(to) - V(loc)).to_track_quat('-Z', 'Y').to_euler(); cam.lens = lens
        if opened:
            P = Matrix.Translation((0, D / 2 + 0.014, TOP)); ob_l.matrix_world = P @ Matrix.Rotation(math.radians(-100), 4, 'X') @ P.inverted()
        s.render.filepath = f'{OUT}/chest-{name}.png'; bpy.ops.render.render(write_still=True)


def seen():
    """the faces the cinematic never shows go: the eyes are all in front (see chest3d.ts), the lid shut or open"""
    eyes = [V((x, y, z)) for x in (-2.0, -1.0, 0.0, 1.0, 1.6) for y in (-3.6, -2.2, -1.5) for z in (0.45, 0.9, 1.7)]
    P = Matrix.Translation((0, D / 2 + 0.014, TOP))
    keep = {}
    for ang in (0, -55, -108):
        ob_l.matrix_world = P @ Matrix.Rotation(math.radians(ang), 4, 'X') @ P.inverted()
        bpy.context.view_layer.update()
        for o, other in ((ob_b, ob_l), (ob_l, ob_b)):
            c = o.copy(); c.data = o.data.copy(); S.collection.objects.link(c)
            at_ = c.data.attributes.new('was', 'INT', 'FACE'); at_.data.foreach_set('value', list(range(len(c.data.polygons))))
            bpy.context.view_layer.update()
            cull(c, eyes, (other,))
            keep.setdefault(o.name, set()).update(x.value for x in c.data.attributes['was'].data)
            bpy.data.objects.remove(c)
    ob_l.matrix_world = Matrix()
    for o in (ob_b, ob_l):
        b = bmesh.new(); b.from_mesh(o.data); b.faces.ensure_lookup_table()
        bmesh.ops.delete(b, geom=[f for f in b.faces if f.index not in keep[o.name]], context='FACES'); b.to_mesh(o.data); b.free()
        print('TRIS seen', o.name, tris(o), flush=True)


def bake_all(size=2048):
    full = [(o, o.data.copy()) for o in (ob_b, ob_l)]  # (the whole of it, for the room's shadows)
    seen()
    for o in (ob_b, ob_l):
        o.data.attributes.new('part', 'INT', 'FACE')
    for i, o in enumerate((ob_b, ob_l)):
        o.data.attributes['part'].data.foreach_set('value', [i] * len(o.data.polygons))
    for o in (ob_b, ob_l):
        o.select_set(True)
    bpy.context.view_layer.objects.active = ob_b
    bpy.ops.object.join()
    ob = ob_b
    names = [m.name for m in ob.data.materials]
    centre = V((0, 0, 0.4))
    def weight(c, n, mi):  # (what the camera sees - the front, the top - gets more of the picture; the velvet, the back and the underside little)
        k = 1.0
        if names[mi] in ('rune', 'gem'):
            return 0.03
        if names[mi] in ('velvet', 'black'):
            return 0.3
        if n.y > 0.6:
            k *= 0.35
        if n.z < -0.6:
            k *= 0.25
        if abs(n.x) > 0.7:
            k *= 0.6
        return k
    unwrap(ob, 'atlas', 55, 0.0012, weight)
    ob.data.uv_layers.active = ob.data.uv_layers['atlas']
    ob.data.uv_layers['atlas'].active_render = True
    surf = list(M.values())
    imgs = {}
    for ch in ('color', 'rough', 'metal'):
        for x in surf:
            x.show(ch)
        imgs[ch] = bake([ob], size, ch, 'EMIT', samples=12, margin=6, data=ch != 'color')
        save_png(imgs[ch], f'{OUT}/chest-{ch}.png')
    S.world = bpy.data.worlds.new('w')
    S.world.light_settings.distance = 0.22
    imgs['ao'] = bake([ob], size, 'ao', 'AO', samples=48, margin=6, data=True); save_png(imgs['ao'], f'{OUT}/chest-ao.png')
    # one mesh each for the body and the lid, three materials: the atlas, the kanji, the crystal
    keep = {'rune': bpy.data.materials.new('rune_'), 'gem': bpy.data.materials.new('gem_')}
    flat = bpy.data.materials.new('chest')
    me = ob.data
    idx = [names[p.material_index] for p in me.polygons]
    me.materials.clear(); me.materials.append(flat); me.materials.append(keep['rune']); me.materials.append(keep['gem'])
    me.polygons.foreach_set('material_index', [1 if n == 'rune' else 2 if n == 'gem' else 0 for n in idx])
    me.uv_layers.remove(me.uv_layers['src'])
    while me.color_attributes:
        me.color_attributes.remove(me.color_attributes[0])
    out = []
    for k, name in ((1, 'lid'), (0, 'base')):
        c = ob.copy(); out.append((c, name)); c.data = me.copy(); c.name = name; S.collection.objects.link(c)
        b = bmesh.new(); b.from_mesh(c.data); l = b.faces.layers.int['part']
        bmesh.ops.delete(b, geom=[f for f in b.faces if f[l] != k], context='FACES'); b.to_mesh(c.data); b.free()
        c.data.attributes.remove(c.data.attributes['part'])
        if k:  # (the lid turns about its hinge)
            P = V((0, D / 2 + 0.014, TOP)); c.data.transform(Matrix.Translation(-P)); c.location = P
    bpy.data.objects.remove(ob)
    for c, name in out:  # (their names are free now)
        c.name = name
    for (o, me0), name in zip(full, ('full_base', 'full_lid')):  # (room.py appends these two)
        f = bpy.data.objects.new(name, me0); S.collection.objects.link(f)
    for x in M.values():
        x.show('full')
    bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/chest.blend')
    for o in S.objects:
        o.select_set(o in [c for c, _ in out])
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/chest-raw.glb', use_selection=True, export_format='GLB', export_yup=True, export_apply=True, export_texcoords=True, export_normals=True, export_materials='EXPORT', export_animations=False)


if MODE == 'look':
    look_dev()
else:
    bake_all()
