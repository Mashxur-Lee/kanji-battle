# 0.9.9.9.9.9 (round 14, the owner: "the chest should be in a room that looks like a wizard's house"): the house round Convene's chest -
# a timbered attic at night: a round window with the moon in it, shelves of spell books, a table of potions, a cauldron, candles.
#   blender -b -P scripts/chest/room.py -- <out folder> [look|bake|banner]      (after chest.py … bake: it puts the chest in)
# bake: every face the camera can see, in one atlas, twice: the room's own light (moon, candles, cauldron), and the light that comes out
# of the open chest, white - the game gives it its colour. Props and surfaces: Poly Haven (CC0); everything else is built here.
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

args = sys.argv[sys.argv.index('--') + 1:]
OUT, MODE = args[0], (args[1] if len(args) > 1 else 'look')
SIZE = int(args[2]) if len(args) > 2 else 4096
SPP = int(args[3]) if len(args) > 3 else 220
X = V((1, 0, 0)); Y = V((0, 1, 0)); Z = V((0, 0, 1))
DAIS = 0.10
BACK, SIDE, EAVE, RIDGE, NEAR = 2.35, 3.15, 2.15, 4.35, -5.6
WIN = (0.0, 2.30, 0.92)      # the round window: x, z, radius

S = fresh()
b = Build('room')
flames = []                  # [x, y, z, size]: the game draws the flames itself
glows = []


def flame(x, y, z, s=1.0):
    flames.append([round(x, 3), round(y, 3), round(z, 3), s])


# ── the shell ──
w = 0.235
n = int((2 * SIDE) / w) + 1
for i in range(n):  # floorboards, laid towards the window, joined here and there
    x = -SIDE + w * (i + 0.5)
    y = NEAR - rnd.random() * 1.5
    while y < BACK:
        l = rnd.uniform(1.7, 3.2)
        y2 = min(BACK + 0.05, y + l)
        b.put(box(w - 0.006, y2 - y - 0.006, 0.04, 0.004, 1), 'floor', at(x, (y + y2) / 2, -0.02 + rnd.uniform(-0.002, 0.002)), Y)
        y = y2


def gable(y, hole=None, mat='stone', depth=0.0):
    bm = bmesh.new()
    pts = [(-SIDE, 0), (SIDE, 0), (SIDE, EAVE), (0, RIDGE), (-SIDE, EAVE)]
    vs = [bm.verts.new((x, y, z)) for x, z in pts]
    es = [bm.edges.new((vs[i], vs[(i + 1) % 5])) for i in range(5)]
    if hole:
        cx, cz, r = hole; m = 48
        hs = [bm.verts.new((cx + r * math.cos(2 * math.pi * i / m), y, cz + r * math.sin(2 * math.pi * i / m))) for i in range(m)]
        es += [bm.edges.new((hs[i], hs[(i + 1) % m])) for i in range(m)]
    bmesh.ops.triangle_fill(bm, use_beauty=True, edges=es, normal=(0, -1, 0))
    for f in bm.faces:
        if f.normal.y > 0:
            f.normal_flip()
    return bm


b.put(gable(BACK, (WIN[0], WIN[1], WIN[2] + 0.05)), 'stone', None, X, uvscale=1)
for sx in (-1, 1):
    bm = bmesh.new()
    q = [(sx * SIDE, NEAR, 0), (sx * SIDE, BACK, 0), (sx * SIDE, BACK, EAVE), (sx * SIDE, NEAR, EAVE)]
    f = bm.faces.new([bm.verts.new(p) for p in (q if sx > 0 else reversed(q))]); bm.normal_update()
    if f.normal.x * sx > 0:
        f.normal_flip()
    b.put(bm, 'plaster', None, Y)
    # the roof's boards (and what keeps the moon out between them)
    bm = bmesh.new(); q = [(sx * (SIDE + 0.2), NEAR, EAVE - 0.06), (sx * (SIDE + 0.2), BACK + 0.4, EAVE - 0.06), (0, BACK + 0.4, RIDGE + 0.14), (0, NEAR, RIDGE + 0.14)]
    bm.faces.new([bm.verts.new(p) for p in q]); bm.normal_update()
    if bm.faces[:][0].normal.z > 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    b.put(bm, 'oakdark', None, Y)
    sl = math.hypot(SIDE, RIDGE - EAVE); a = math.atan2(RIDGE - EAVE, SIDE); m = 11
    for i in range(m):
        t = (i + 0.5) / m
        b.put(box(sl / m - 0.006, BACK - NEAR, 0.03, 0.003, 1), 'roof', at(sx * SIDE * (1 - t), (BACK + NEAR) / 2, EAVE + (RIDGE - EAVE) * t + 0.02, ry=sx * a), Y)


def beam(p, q, w=0.16, d=0.16, mat='beam', roll=0.0):
    """a hewn timber from p to q, not quite straight"""
    p, q = V(p), V(q); l = (q - p).length
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(l, w, d), verts=bm.verts)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).x) > l * 0.5], cuts=max(2, int(l / 0.35)), use_grid_fill=True)
    for v in bm.verts:
        v.co.y += rnd.uniform(-1, 1) * w * 0.035; v.co.z += rnd.uniform(-1, 1) * d * 0.035
    bevel(bm, 0.014, 2, 40)
    M = Matrix.Translation((p + q) / 2) @ (q - p).to_track_quat('X', 'Z').to_matrix().to_4x4() @ Matrix.Rotation(roll, 4, 'X')
    b.put(bm, mat, M, X)


# the timbers: posts and a rail on the back wall, rafters, tie beams, the ridge
for x in (-SIDE + 0.09, -1.22, 1.22, SIDE - 0.09):
    top = EAVE + (RIDGE - EAVE) * (1 - abs(x) / SIDE) - 0.04
    beam((x, BACK - 0.06, 0), (x, BACK - 0.06, top), 0.17, 0.15)
beam((-SIDE, BACK - 0.06, 1.12), (SIDE, BACK - 0.06, 1.12), 0.15, 0.13)
beam((-1.22, BACK - 0.05, 3.42), (1.22, BACK - 0.05, 3.42), 0.14, 0.12)
for sx in (-1, 1):
    beam((sx * 1.22, BACK - 0.07, 2.95), (sx * 0.62, BACK - 0.07, 3.42), 0.11, 0.10)
for y in (1.35, 0.1, -1.15, -2.4, -3.65):
    for sx in (-1, 1):
        beam((sx * (SIDE - 0.02), y, EAVE - 0.06), (0, y, RIDGE - 0.13), 0.13, 0.17)
        beam((sx * (SIDE - 0.08), y, 0), (sx * (SIDE - 0.08), y, EAVE), 0.15, 0.15)
beam((0, NEAR, RIDGE - 0.12), (0, BACK, RIDGE - 0.12), 0.17, 0.22)
for y in (1.35, -1.15):
    beam((-SIDE + 0.5, y, 3.02), (SIDE - 0.5, y, 3.02), 0.15, 0.19)
for sx in (-1, 1):
    beam((sx * (SIDE - 0.08), NEAR, EAVE - 0.02), (sx * (SIDE - 0.08), BACK, EAVE - 0.02), 0.14, 0.15)

# the window: a stone reveal, an oak ring, spokes and an inner ring, the sky behind
cx, cz, r = WIN
R90 = Matrix.Rotation(math.pi / 2, 4, 'X')
b.put(lathe([(r + 0.05, 0.0), (r + 0.05, 0.34)], 48, cap=False), 'stone', at(cx, BACK + 0.34, cz) @ R90 @ Matrix.Scale(-1, 4, (1, 0, 0)), X)
b.put(lathe([(r - 0.06, -0.05), (r - 0.06, 0.03), (r - 0.02, 0.06), (r + 0.10, 0.07), (r + 0.13, 0.04), (r + 0.13, -0.05)], 48, cap=False), 'beam', at(cx, BACK - 0.02, cz) @ R90, X)
for k in range(24):
    a = 2 * math.pi * k / 24
    b.put(dome(0.016, 0.012, 8, 2), 'gold', at(cx + (r + 0.06) * math.cos(a), BACK - 0.088, cz + (r + 0.06) * math.sin(a)) @ R90, X)
IR = 0.36
b.put(sweep([(cx + IR * math.cos(2 * math.pi * i / 36), BACK + 0.02, cz + IR * math.sin(2 * math.pi * i / 36)) for i in range(36)], 0.022, 6, closed=True), 'iron', None, X)
for k in range(8):
    a = 2 * math.pi * k / 8 + math.pi / 8
    b.put(sweep([(cx + q * math.cos(a), BACK + 0.02, cz + q * math.sin(a)) for q in (IR, r - 0.03)], 0.018, 6), 'iron', None, X)
star = [((0.30 if i % 2 == 0 else 0.11) * math.cos(math.pi * i / 8 + math.pi / 2) + cx, BACK + 0.02, (0.30 if i % 2 == 0 else 0.11) * math.sin(math.pi * i / 8 + math.pi / 2) + cz) for i in range(16)]
b.put(sweep(star, 0.013, 5, closed=True), 'iron', None, X)
for k in range(4):
    a = math.pi / 2 * k
    b.put(sweep([(cx + q * math.cos(a), BACK + 0.02, cz + q * math.sin(a)) for q in (0.30, IR)], 0.013, 5), 'iron', None, X)

# the sill: a thick shelf under the window, on brackets
b.put(box(2.2, 0.30, 0.06, 0.012, 2), 'oak', at(0, BACK - 0.24, 1.215), X)
for x in (-0.95, 0.95):
    b.put(prism([(0, 0), (0.22, 0), (0.20, -0.035), (0.06, -0.10), (0.035, -0.24), (0, -0.26)], 0.06, 0.008, 2, two=True), 'oak', Matrix.Translation((x - 0.03, BACK - 0.10, 1.185)) @ Matrix.Rotation(-math.pi / 2, 4, 'Z'), Z)

# ── small things ──
COVERS = ['book']


def book(M, t, hgt, d, mat='book'):
    """standing, its spine towards -Y: t thick, hgt high, d deep"""
    bm = bmesh.new()
    k = 4
    prof = [(-t / 2 + t * i / k, -d / 2 - 0.22 * t * math.sin(math.pi * i / k)) for i in range(k + 1)]
    ring = prof + [(t / 2, d / 2), (-t / 2, d / 2)]
    lo = [bm.verts.new((x, y, 0)) for x, y in ring]; hi = [bm.verts.new((x, y, hgt)) for x, y in ring]
    m = len(ring)
    for i in range(m):
        j = (i + 1) % m; bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bm.faces.new(hi); bm.faces.new(list(reversed(lo)))
    sh = rnd.random()
    b.put(bm, mat, M, Z, shade=sh)
    bm = bmesh.new()  # (the pages, seen from above)
    q = [(-t / 2 + 0.004, -d / 2 + 0.004), (t / 2 - 0.004, -d / 2 + 0.004), (t / 2 - 0.004, d / 2 - 0.003), (-t / 2 + 0.004, d / 2 - 0.003)]
    bm.faces.new([bm.verts.new((x, y, hgt + 0.0006)) for x, y in q]); b.put(bm, 'pages', M, X)
    for z in ((0.14, 0.2, 0.8, 0.86) if rnd.random() < 0.5 else (0.1, 0.36, 0.64, 0.9) if rnd.random() < 0.6 else (0.5,)):  # gold lines on the spine
        bm = bmesh.new(); hh = 0.0035 if len(str(z)) > 3 else 0.005
        lo = [bm.verts.new((x * 1.01, y - 0.0012, z * hgt - hh / 2)) for x, y in prof]; hi = [bm.verts.new((x * 1.01, y - 0.0012, z * hgt + hh / 2)) for x, y in prof]
        for i in range(k):
            bm.faces.new((lo[i], lo[i + 1], hi[i + 1], hi[i]))
        b.put(bm, 'gilt', M, X)
    if t > 0.032 and rnd.random() < 0.55:  # a label
        bm = bmesh.new(); z0, z1 = hgt * 0.42, hgt * 0.60
        lo = [bm.verts.new((x * 0.8, y - 0.0012, z0)) for x, y in prof[1:-1]]; hi = [bm.verts.new((x * 0.8, y - 0.0012, z1)) for x, y in prof[1:-1]]
        for i in range(len(lo) - 1):
            bm.faces.new((lo[i], lo[i + 1], hi[i + 1], hi[i]))
        b.put(bm, 'gilt' if rnd.random() < 0.5 else 'paper', M, X)


def potion(M, kind=None, s=1.0, mat=None):
    """a bottle: its glow is the liquid's own"""
    kind = kind or rnd.choice(('round', 'tall', 'flask', 'cone'))
    mat = mat or rnd.choice(('potA', 'potB', 'potC', 'potD'))
    P = {'round': [(0.0, 0), (0.030, 0), (0.044, 0.014), (0.050, 0.038), (0.044, 0.062), (0.026, 0.080), (0.014, 0.090), (0.013, 0.118), (0.018, 0.124)],
         'tall': [(0.0, 0), (0.026, 0), (0.030, 0.008), (0.030, 0.095), (0.024, 0.112), (0.012, 0.124), (0.012, 0.146), (0.017, 0.152)],
         'flask': [(0.0, 0), (0.046, 0), (0.050, 0.008), (0.042, 0.036), (0.016, 0.088), (0.013, 0.118), (0.018, 0.124)],
         'cone': [(0.0, 0), (0.018, 0), (0.020, 0.006), (0.014, 0.014), (0.036, 0.040), (0.040, 0.060), (0.034, 0.082), (0.014, 0.098), (0.013, 0.120), (0.018, 0.126)]}[kind]
    lvl = P[-1][1] * rnd.uniform(0.48, 0.66)
    b.put(lathe([(x, z) for x, z in P if z <= lvl], 14, cap=False), mat, M @ Matrix.Scale(s, 4), Z)
    last = [p for p in P if p[1] <= lvl][-1]
    b.put(lathe([last] + [(x, z) for x, z in P if z > lvl], 14, cap=False), 'glass', M @ Matrix.Scale(s, 4), Z)
    b.put(lathe([(0.0125, P[-1][1] - 0.006), (0.0145, P[-1][1] + 0.016), (0.0, P[-1][1] + 0.018)], 10, cap=False), 'cork', M @ Matrix.Scale(s, 4), Z)


def candle(x, y, z, r=0.022, hgt=0.12, lit=True, s=1.0):
    """wax run down its side"""
    k = 12
    bm = lathe([(r * 1.25, 0), (r * 1.05, hgt * 0.10), (r, hgt * 0.3), (r * 0.98, hgt * 0.9), (r * 1.04, hgt * 0.985), (r * 0.92, hgt), (r * 0.6, hgt - r * 0.28), (0, hgt - r * 0.34)], k, cap=False)
    for v in bm.verts:
        a = math.atan2(v.co.y, v.co.x); v.co.x *= 1 + 0.05 * math.sin(a * 3 + x * 9); v.co.y *= 1 + 0.05 * math.cos(a * 2 + y * 7)
    b.put(bm, 'wax', at(x, y, z), Z)
    for q in range(rnd.randint(2, 4)):
        a = rnd.random() * 6.28; l = rnd.uniform(0.25, 0.75) * hgt
        b.put(sweep([(math.cos(a) * r * 0.98, math.sin(a) * r * 0.98, hgt * 0.985), (math.cos(a) * r * 1.06, math.sin(a) * r * 1.06, hgt - l * 0.5), (math.cos(a) * r * 1.07, math.sin(a) * r * 1.07, hgt - l)], r * 0.17, 5, taper=lambda t: 0.7 + 0.6 * t), 'wax', at(x, y, z), Z)
    b.put(sweep([(0, 0, hgt - r * 0.3), (0.0008, 0, hgt + 0.010)], 0.0016, 5), 'iron', at(x, y, z), Z)
    if lit:
        flame(x, y, z + hgt + 0.012, s)


def orb(x, y, z, r, mat='orb'):
    b.put(lathe([(r * 0.95, 0), (r * 1.0, 0.012), (r * 0.72, 0.028), (r * 0.62, 0.05), (r * 0.78, 0.066)], 20, cap=False), 'gold', at(x, y, z), Z)
    b.put(lathe([(r * math.sin(math.pi * i / 14), r - r * math.cos(math.pi * i / 14)) for i in range(15)], 24, cap=False), mat, at(x, y, z + 0.045), Z)


def shelf(x0, x1, y, d, levels, top, side=1):
    """a bookcase against the back wall, filled"""
    W = x1 - x0; cxx = (x0 + x1) / 2
    for x in (x0 + 0.025, x1 - 0.025):
        b.put(box(0.05, d, top, 0.006, 2), 'oak', at(x, y, top / 2), Z)
    b.put(box(W - 0.06, 0.02, top, 0, 1), 'oakdark', at(cxx, y + d / 2 - 0.012, top / 2), Z)
    b.put(box(W + 0.07, d + 0.05, 0.05, 0.012, 2), 'oak', at(cxx, y - 0.012, top + 0.02), X)
    b.put(box(W + 0.03, d + 0.025, 0.035, 0.010, 2), 'oak', at(cxx, y - 0.006, top - 0.018), X)
    b.put(box(W, d, 0.09, 0.006, 2), 'oak', at(cxx, y, 0.045), X)
    zs = [0.09 + (top - 0.13) * i / levels for i in range(levels + 1)]
    for i in range(levels):
        z = zs[i]
        if i:
            b.put(box(W - 0.09, d - 0.02, 0.028, 0.004, 1), 'oak', at(cxx, y - 0.004, z - 0.014), X)
        room = zs[i + 1] - z - 0.035
        x = x0 + 0.055
        while x < x1 - 0.085:
            what = rnd.random()
            if what < 0.045 and x < x1 - 0.22:
                potion(at(x + 0.06, y - d * 0.16, z), s=min(1.45, room / 0.16)); x += 0.135; continue
            if what < 0.065 and x < x1 - 0.22:
                orb(x + 0.065, y - d * 0.16, z, 0.048); x += 0.14; continue
            if what < 0.13 and x < x1 - 0.30:  # lying, three on each other
                zz = z
                for q in range(rnd.randint(2, 4)):
                    t = rnd.uniform(0.026, 0.045); hh = rnd.uniform(0.18, 0.225)
                    if zz + t > z + room:
                        break
                    M = at(x + 0.115 + rnd.uniform(-0.008, 0.008), y - 0.05, zz + t / 2, rz=rnd.uniform(-0.08, 0.08)) @ Matrix.Rotation(math.pi / 2, 4, 'Y') @ Matrix.Translation((0, 0, -hh / 2))
                    book(M, t, hh, d * 0.62); zz += t + 0.001
                x += 0.245; continue
            t = rnd.choice((0.022, 0.027, 0.032, 0.038, 0.046, 0.054)); hh = min(room, rnd.uniform(0.68, 0.98) * room)
            lean = rnd.uniform(0.10, 0.2) if rnd.random() < 0.05 else 0
            if lean:
                x += math.sin(lean) * hh * 0.5
            book(at(x + t / 2, y - 0.02 + rnd.uniform(-0.016, 0.012), z, ry=-lean), t, hh, d * rnd.uniform(0.60, 0.72))
            x += t + 0.0015 + (0.02 if lean else 0)
    return zs


shelf(-3.02, -1.36, BACK - 0.30, 0.34, 5, 2.02)
shelf(1.36, 2.36, BACK - 0.30, 0.34, 5, 2.02)
# on top of them
for x in (-2.75, -2.6):
    book(at(x, BACK - 0.33, 2.065), 0.05, 0.27, 0.2)
zz = 2.065
for q in range(4):
    t = rnd.uniform(0.04, 0.06); hh = rnd.uniform(0.26, 0.31)
    book(at(-2.12 + rnd.uniform(-0.02, 0.02), BACK - 0.33, zz + t / 2, rz=rnd.uniform(-0.2, 0.2)) @ Matrix.Rotation(math.pi / 2, 4, 'Y') @ Matrix.Translation((0, 0, -hh / 2)), t, hh, 0.22); zz += t + 0.001
candle(-2.12, BACK - 0.33, zz, 0.026, 0.10)
candle(1.62, BACK - 0.36, 2.065, 0.030, 0.17); candle(1.71, BACK - 0.30, 2.065, 0.024, 0.09)

# a ladder on the left one
for e in (-1, 1):
    beam((-1.72 + e * 0.17, 1.18, 0.0), (-1.72 + e * 0.15, BACK - 0.44, 2.25), 0.05, 0.035, 'oak')
for k in range(7):
    t = (k + 0.7) / 7.4
    b.put(sweep([(-1.72 - 0.17, 1.18 + (BACK - 0.44 - 1.18) * t, 2.25 * t), (-1.72 + 0.17, 1.18 + (BACK - 0.44 - 1.18) * t, 2.25 * t)], 0.014, 8), 'oak', None, X)

# on the sill: candles, bottles, a few books
for x, hh, rr in ((-0.98, 0.20, 0.028), (-0.90, 0.12, 0.024), (-0.82, 0.07, 0.028), (0.86, 0.15, 0.028), (0.96, 0.24, 0.026), (1.03, 0.10, 0.024)):
    candle(x, BACK - 0.25 + rnd.uniform(-0.04, 0.02), 1.245, rr, hh)
potion(at(-0.66, BACK - 0.25, 1.245), 'round', 1.5, 'potB'); potion(at(-0.54, BACK - 0.22, 1.245), 'tall', 1.35, 'potA'); potion(at(-0.43, BACK - 0.27, 1.245), 'flask', 1.3, 'potD')
potion(at(0.46, BACK - 0.25, 1.245), 'cone', 1.5, 'potC'); potion(at(0.58, BACK - 0.22, 1.245), 'round', 1.2, 'potD'); potion(at(0.70, BACK - 0.26, 1.245), 'tall', 1.5, 'potB')

# ── the dais: two rings of cut stone, a circle inlaid in it ──
def wedge(r0, r1, a0, a1, z0, z1, k=3, g=0.004, bev=0.008):
    bm = bmesh.new(); A = []
    for i in range(k + 1):
        a = a0 + (a1 - a0) * i / k; A.append((math.cos(a), math.sin(a)))
    ga0, ga1 = g / max(r0, 0.1), g / r1
    def ring(r, gg):
        out = []
        for i in range(k + 1):
            a = (a0 + gg) + (a1 - a0 - 2 * gg) * i / k; out.append((r * math.cos(a), r * math.sin(a)))
        return out
    ins, outs = ring(r0 + g, ga0), ring(r1, ga1)
    pts = outs + list(reversed(ins)); lo = [bm.verts.new((x, y, z0)) for x, y in pts]; hi = [bm.verts.new((x, y, z1)) for x, y in pts]
    m = len(pts)
    for i in range(m):
        j = (i + 1) % m; bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bm.faces.new(hi)
    bm.normal_update()
    return bevel(bm, bev, 2, 40)


for i in range(18):
    b.put(wedge(1.10, 1.42, 2 * math.pi * i / 18, 2 * math.pi * (i + 1) / 18, 0, DAIS * 0.5), 'dais', None, X)
for i in range(14):
    b.put(wedge(0.80, 1.14, 2 * math.pi * (i + 0.5) / 14, 2 * math.pi * (i + 1.5) / 14, 0, DAIS + rnd.uniform(-0.0015, 0.0015)), 'dais', None, X)
for i in range(8):
    b.put(wedge(0.30, 0.80, 2 * math.pi * i / 8, 2 * math.pi * (i + 1) / 8, 0, DAIS + rnd.uniform(-0.001, 0.001)), 'dais', None, X)
b.put(lathe([(0.296, 0), (0.296, DAIS - 0.006), (0.288, DAIS), (0, DAIS)], 32, cap=False), 'dais', None, X)
for rr in (1.085, 0.975):
    b.put(lathe([(rr - 0.007, DAIS + 0.002), (rr + 0.007, DAIS + 0.002)], 72, cap=False).copy() if False else lathe([(rr + 0.006, DAIS - 0.004), (rr + 0.006, DAIS + 0.0035), (rr - 0.006, DAIS + 0.0035), (rr - 0.006, DAIS - 0.004)], 72, cap=False), 'gilt', None, X)
RUNES = '火水木金土風雷光闇星月天剣杖書魔'
for i, ch in enumerate(RUNES):
    a = 2 * math.pi * i / len(RUNES) - math.pi / 2
    g = glyph(ch, 0.085, 0.004, res=2)
    b.put(g, 'gilt', Matrix.Translation((1.03 * math.cos(a), 1.03 * math.sin(a), DAIS + 0.002)) @ Matrix.Rotation(a + math.pi / 2, 4, 'Z') @ Matrix.Rotation(-math.pi / 2, 4, 'X'), X)

# the rug that leads to it
RW, RY0, RY1 = 1.42, NEAR, -1.30
bm = bmesh.new(); ny, nx = 60, 8
gv = [[bm.verts.new((-RW / 2 + RW * i / nx + 0.006 * math.sin(j * 0.8 + i), RY0 + (RY1 - RY0) * j / ny, 0.010 + 0.0045 * math.sin(j * 0.55 + i * 0.4) * math.sin(i * 0.9 + 0.4))) for i in range(nx + 1)] for j in range(ny + 1)]
for j in range(ny):
    for i in range(nx):
        bm.faces.new((gv[j][i], gv[j][i + 1], gv[j + 1][i + 1], gv[j + 1][i]))
b.put(bm, 'rug', None, Y, shade=0.5)
for i in range(46):
    x = -RW / 2 + RW * (i + 0.5) / 46
    b.put(sweep([(x, RY1 - 0.005, 0.011), (x + rnd.uniform(-0.01, 0.01), RY1 + 0.035, 0.008), (x + rnd.uniform(-0.016, 0.016), RY1 + 0.065, 0.005)], 0.0045, 4), 'gilt', None, Y)

# candles round the dais, in their own wax
for a0, rr, group in ((205, 1.30, ((0, 0.17, 0.034), (0.085, 0.09, 0.030), (-0.07, 0.06, 0.036))), (335, 1.30, ((0, 0.14, 0.036), (-0.08, 0.21, 0.030), (0.075, 0.07, 0.032))),
                      (160, 1.32, ((0, 0.22, 0.032), (0.08, 0.12, 0.034), (-0.06, 0.08, 0.028))), (22, 1.32, ((0, 0.18, 0.034), (-0.075, 0.10, 0.030), (0.07, 0.15, 0.028))),
                      (126, 1.31, ((0, 0.12, 0.032), (0.07, 0.07, 0.03))), (56, 1.31, ((0, 0.15, 0.03), (-0.07, 0.09, 0.034)))):
    for da, hh, r0 in group:
        a = math.radians(a0) + da; q = rr + rnd.uniform(-0.05, 0.05)
        candle(q * math.cos(a), q * math.sin(a), DAIS * 0.5, r0, hh)

# ── the left: the table of potions ──
TX, TY, TZ = -2.35, -0.35, 0.80
b.put(box(0.86, 1.95, 0.065, 0.014, 2), 'oak', at(TX, TY, TZ - 0.033), Y)
for sx in (-1, 1):
    for sy in (-1, 1):
        b.put(lathe([(0.045, 0), (0.05, 0.02), (0.03, 0.05), (0.034, 0.10), (0.052, 0.22), (0.056, 0.30), (0.034, 0.42), (0.030, 0.46), (0.048, 0.50), (0.05, 0.60), (0.052, TZ - 0.066)], 14), 'oak', at(TX + sx * 0.34, TY + sy * 0.86, 0), Z)
    b.put(box(0.04, 1.70, 0.09, 0.006, 2), 'oak', at(TX + sx * 0.35, TY, TZ - 0.11), Y)
b.put(box(0.64, 0.05, 0.05, 0.008, 2), 'oak', at(TX, TY - 0.86, 0.14), X); b.put(box(0.64, 0.05, 0.05, 0.008, 2), 'oak', at(TX, TY + 0.86, 0.14), X); b.put(box(0.05, 1.7, 0.05, 0.008, 2), 'oak', at(TX, TY, 0.14), Y)


def open_book(M, w=0.19, d=0.26, t=0.035):
    for s in (-1, 1):
        bm = bmesh.new(); k = 9; lo = []; hi = []
        for i in range(k + 1):
            u = i / k; x = s * w * u; z = t * (math.sin(math.pi * min(1, u * 1.15) ** 0.6) * 0.75 + 0.12 * (1 - u)) + 0.006
            lo.append(bm.verts.new((x, -d / 2, z))); hi.append(bm.verts.new((x, d / 2, z)))
        for i in range(k):
            q = (lo[i], lo[i + 1], hi[i + 1], hi[i]); bm.faces.new(q if s > 0 else tuple(reversed(q)))
        b.put(bm, 'text', M, X, shade=0.5)
    b.put(box(2 * w + 0.03, d + 0.02, 0.012, 0.004, 1), 'book', M @ Matrix.Translation((0, 0, 0.004)), X, shade=0.12)


open_book(at(TX + 0.12, TY - 0.28, TZ, rz=0.5))
b.put(sweep([(0, 0, 0), (0.05, 0.02, 0.06), (0.07, 0.03, 0.16), (0.06, 0.03, 0.27)], 0.012, 5, taper=lambda t: 0.2 + 2.2 * math.sin(math.pi * min(1, t * 1.02)) ** 0.8, flat=0.12), 'paper', at(TX + 0.34, TY - 0.60, TZ + 0.045), Z)
b.put(lathe([(0.026, 0), (0.030, 0.006), (0.028, 0.034), (0.016, 0.044), (0.018, 0.052)], 12), 'potD', at(TX + 0.34, TY - 0.60, TZ), Z)
for i, (dx, dy, k, s, m) in enumerate(((0.28, 0.06, 'round', 2.0, 'potA'), (0.10, 0.16, 'flask', 2.3, 'potB'), (0.30, 0.26, 'tall', 1.7, 'potC'), (-0.10, 0.10, 'tall', 2.1, 'potD'), (-0.24, 0.30, 'round', 2.2, 'potC'), (0.16, 0.40, 'cone', 1.9, 'potA'), (0.33, 0.50, 'round', 1.4, 'potB'), (-0.05, 0.52, 'flask', 1.9, 'potD'))):
    potion(at(TX + dx, TY + dy, TZ, rz=i), k, s, m)
orb(TX + 0.22, TY - 0.78, TZ, 0.085)
candle(TX - 0.02, TY - 0.72, TZ, 0.03, 0.22); candle(TX - 0.10, TY - 0.64, TZ, 0.026, 0.13); candle(TX + 0.36, TY + 0.72, TZ, 0.03, 0.16); candle(TX + 0.27, TY + 0.80, TZ, 0.026, 0.25)
for q in range(5):  # rolled scrolls, one open
    b.put(sweep([(-0.15, 0, 0.022), (0.15, 0, 0.022)], 0.020, 10), 'paper', at(TX - 0.18 + 0.02 * q, TY - 0.36 + 0.046 * (q % 3), TZ + 0.038 * (q // 3), rz=0.25 + 0.06 * q), X)
# over it: three shelves of jars on the wall, herbs
for lv, z in enumerate((1.28, 1.66)):
    b.put(box(0.22, 1.7, 0.035, 0.008, 2), 'oak', at(-SIDE + 0.25, TY, z), Y)
    y = TY - 0.78
    while y < TY + 0.78:
        s = rnd.uniform(1.3, 2.1); potion(at(-SIDE + 0.25 + rnd.uniform(-0.02, 0.03), y, z + 0.018), None, s); y += 0.085 * s + rnd.uniform(0.01, 0.05)


def herbs(x, y, z, n=14, mat='herb'):
    for i in range(n):
        a = rnd.random() * 6.28; l = rnd.uniform(0.18, 0.34); sp = rnd.uniform(0.02, 0.09)
        b.put(sweep([(0, 0, 0), (math.cos(a) * sp * 0.4, math.sin(a) * sp * 0.4, -l * 0.5), (math.cos(a) * sp, math.sin(a) * sp, -l)], 0.005, 4, taper=lambda t: 0.6 + 2.6 * t * (1.25 - t)), mat, at(x, y, z), Z)
    b.put(lathe([(0.016, -0.05), (0.018, -0.03), (0.014, -0.02)], 8), 'gilt', at(x, y, z), Z)
    b.put(sweep([(x, y, z), (x, y, z + 0.12)], 0.003, 4), 'iron', None, Z)


for x, y, m in ((-2.15, -1.15, 'herb'), (-1.80, -1.16, 'lavender'), (-1.50, -1.14, 'herb'), (1.55, -1.16, 'lavender'), (1.86, -1.15, 'herb'), (2.2, -1.14, 'herb'), (-1.75, 1.34, 'lavender'), (1.8, 1.34, 'herb')):
    herbs(x, y, 2.86, 14, m)

# ── the right: the cauldron on its fire, the wizard's hat and staff ──
CX, CY = 2.02, -0.10
pr = [(0.0, 0.0), (0.10, 0.004), (0.20, 0.04), (0.275, 0.12), (0.30, 0.22), (0.285, 0.32), (0.25, 0.385), (0.262, 0.40), (0.30, 0.415), (0.30, 0.43), (0.245, 0.43), (0.235, 0.38), (0.23, 0.36)]
b.put(lathe(pr, 32, cap=False), 'iron', at(CX, CY, 0.16), X)
b.put(lathe([(0.262, 0.378), (0.15, 0.386), (0, 0.389)], 32, cap=False), 'brew', at(CX, CY, 0.16), X)
for i in range(9):
    a, q = rnd.random() * 6.28, rnd.uniform(0.02, 0.20); rr = rnd.uniform(0.012, 0.034)
    b.put(dome(rr, rr * 0.8, 10, 3), 'brew', at(CX + q * math.cos(a), CY + q * math.sin(a), 0.16 + 0.384), X)
for k in range(3):
    a = 2 * math.pi * k / 3 + 0.5
    b.put(sweep([(CX + 0.21 * math.cos(a), CY + 0.21 * math.sin(a), 0.24), (CX + 0.26 * math.cos(a), CY + 0.26 * math.sin(a), 0.12), (CX + 0.29 * math.cos(a), CY + 0.29 * math.sin(a), 0.0)], 0.022, 8), 'iron', None, Z)
for e in (-1, 1):
    b.put(sweep([(CX + e * 0.29, CY + 0.06 * math.cos(t), 0.42 + 0.06 * math.sin(t)) for t in [2 * math.pi * i / 14 for i in range(14)]], 0.010, 6, closed=True, normal=X), 'iron', None, X)
for i in range(7):
    a = i * 0.9; b.put(sweep([(CX + 0.24 * math.cos(a), CY + 0.24 * math.sin(a), 0.022), (CX + 0.02 * math.cos(a), CY + 0.02 * math.sin(a), 0.06)], 0.026, 7), 'log', None, X)
for i in range(16):
    a, q = rnd.random() * 6.28, rnd.random() * 0.13; b.put(dome(rnd.uniform(0.014, 0.03), None, 6, 2), 'ember', at(CX + q * math.cos(a), CY + q * math.sin(a), 0.004), X)
for i in range(13):
    a = 2 * math.pi * i / 13; b.put(dome(0.075, 0.062, 8, 3), 'dais', at(CX + 0.40 * math.cos(a), CY + 0.40 * math.sin(a), 0, rz=a), X)
b.put(sweep([(CX - 0.06, CY - 0.02, 0.50), (CX + 0.16, CY - 0.16, 0.86)], 0.013, 8), 'oak', None, Z)
glows.append([CX, CY, 0.56, 0.34])


def hat(M, s=1.0):
    """the wizard's hat: a wide brim that waves, a bent tip, a band with a buckle"""
    n = 32; bm = bmesh.new(); rows = []
    prof = [(0.36, 0.012), (0.30, 0.0), (0.21, 0.004), (0.168, 0.018), (0.158, 0.05), (0.146, 0.12), (0.122, 0.20), (0.098, 0.28), (0.075, 0.35), (0.055, 0.41), (0.036, 0.46), (0.018, 0.495), (0.004, 0.515)]
    for i, (r, z) in enumerate(prof):
        u = max(0, (z - 0.16) / 0.36); ox = 0.17 * u ** 2.0; dz = -0.10 * u ** 3
        row = []
        for k in range(n):
            a = 2 * math.pi * k / n; rr = r * (1 + (0.03 * math.sin(3 * a + i) if 3 < i < 10 else 0)); wz = (0.035 * math.sin(2 * a + 0.6) + 0.02 * math.sin(3 * a)) * (r / 0.36) ** 2 if i < 3 else 0
            row.append(bm.verts.new((rr * math.cos(a) + ox, rr * math.sin(a), z + dz + wz)))
        rows.append(row)
    for p, q in zip(rows, rows[1:]):
        for k in range(n):
            j = (k + 1) % n; bm.faces.new((p[k], p[j], q[j], q[k]))
    bm.faces.new(rows[-1])
    b.put(bm, 'hat', M @ Matrix.Scale(s, 4), Z, shade=0.5)
    b.put(lathe([(0.1665, 0.03), (0.164, 0.075)], n, cap=False), 'gilt', M @ Matrix.Scale(s, 4), Z)
    b.put(box(0.06, 0.012, 0.062, 0.004, 1), 'gold', M @ Matrix.Scale(s, 4) @ at(0, -0.167, 0.052), X); b.put(box(0.034, 0.014, 0.034, 0.002, 1), 'iron', M @ Matrix.Scale(s, 4) @ at(0, -0.168, 0.052), X)


# a stool with the hat on it, the staff against the post
b.put(lathe([(0.0, 0.50), (0.19, 0.50), (0.20, 0.51), (0.20, 0.535), (0.185, 0.548), (0, 0.548)], 24, cap=False), 'oak', at(1.92, -1.50, 0), X)
for k in range(3):
    a = 2 * math.pi * k / 3 + 0.4; b.put(sweep([(1.92 + 0.11 * math.cos(a), -1.50 + 0.11 * math.sin(a), 0.50), (1.92 + 0.19 * math.cos(a), -1.50 + 0.19 * math.sin(a), 0.0)], 0.020, 8), 'oak', None, Z)
hat(at(1.92, -1.50, 0.555, rz=2.5), 0.86)
b.put(sweep([(1.12, BACK - 0.42, 0.0), (1.13, BACK - 0.36, 0.5), (1.12, BACK - 0.28, 1.0), (1.14, BACK - 0.20, 1.50), (1.12, BACK - 0.18, 1.62)], 0.020, 8, taper=lambda t: 0.75 + 0.5 * t), 'log', None, Z)
b.put(sweep([(1.12 + (0.045 + 0.03 * math.sin(t * 3)) * math.cos(t * 9), BACK - 0.18 + (0.045 + 0.03 * math.sin(t * 3)) * math.sin(t * 9), 1.60 + t * 0.16) for t in [i / 24 for i in range(25)]], 0.010, 6), 'log', None, Z)
b.put(lathe([(0, -0.05), (0.030, -0.018), (0.034, 0.0), (0.028, 0.022), (0, 0.06)], 7, cap=False), 'potA', at(1.12, BACK - 0.18, 1.70), Z)
glows.append([1.12, BACK - 0.18, 1.70, 0.16])
# boxes and scrolls by the right shelf
b.put(box(0.46, 0.36, 0.32, 0.01, 2), 'oak', at(2.72, 0.95, 0.16, rz=0.3), X)
for i in range(6):
    b.put(sweep([(2.60 + 0.05 * (i % 3) + 0.02, 0.92 + 0.06 * (i // 3), 0.30), (2.60 + 0.07 * (i % 3) + rnd.uniform(-0.04, 0.04), 0.94 + 0.08 * (i // 3), 0.30 + rnd.uniform(0.30, 0.46))], 0.024, 10), 'paper', None, Z)
# stars and moons of brass on threads
for x, y, z, k in ((-0.92, -1.15, 2.36, 0), (0.98, -1.15, 2.52, 1), (-1.32, -1.15, 2.66, 1), (1.36, -1.15, 2.24, 0), (-0.55, 1.35, 2.82, 1)):
    if k:
        pts = [((0.07 if i % 2 == 0 else 0.030) * math.cos(math.pi * i / 5 + math.pi / 2), (0.07 if i % 2 == 0 else 0.030) * math.sin(math.pi * i / 5 + math.pi / 2)) for i in range(10)]
    else:
        pts = [(0.075 * math.cos(a), 0.075 * math.sin(a)) for a in [math.radians(50 + 260 * i / 16) for i in range(17)]] + [(0.030 + 0.062 * math.cos(a), 0.062 * math.sin(a)) for a in [math.radians(292 - 224 * i / 12) for i in range(13)]]
    b.put(prism(pts, 0.012, 0.003, 1, two=True), 'gold', at(x, y, z, rz=rnd.uniform(-0.3, 0.3)), X)
    b.put(sweep([(x, y, z + 0.07), (x, y, 2.93)], 0.002, 4), 'iron', None, Z)

# ── surfaces ──
M = {}


def wood(name, file, tint, scale, rough=0.5, wear=0.3, vary=0.5):
    s = Surface(name); g = s.tex(f'{file}_diff.jpg', scale)
    c = s.mix(g, tint, 1.0, 'MULTIPLY')
    c = s.mix(c, (0, 0, 0), s.math('MULTIPLY', s.var(), vary))
    c = s.mix(c, s.mix(c, (2.1, 1.9, 1.7), 1.0, 'MULTIPLY'), s.math('MULTIPLY', s.edge(0.008), wear, clamp=True))
    s.set(c, s.math('ADD', s.math('MULTIPLY', s.tex(f'{file}_rough.jpg', scale, True), 0.6), rough - 0.3, clamp=True), 0.0, normal=s.tex(f'{file}_nor.jpg', scale, True), nstr=1.2); M[name] = s


wood('floor', 'dark_wood', (1.85, 1.50, 1.22), 0.55, 0.46, 0.5, 0.45)
wood('roof', 'dark_wood', (1.10, 0.90, 0.78), 0.5, 0.6, 0.2, 0.5)
wood('beam', 'dark_wood', (1.45, 1.16, 0.92), 0.9, 0.55, 0.9, 0.3)
wood('oak', 'wood_table_worn', (0.92, 0.66, 0.46), 0.8, 0.45, 0.6, 0.35)
wood('oakdark', 'wood_table_worn', (0.30, 0.21, 0.16), 0.8, 0.6, 0.1, 0.3)
wood('log', 'dark_wood', (1.5, 1.1, 0.8), 2.0, 0.8, 0.6, 0.4)
s = Surface('stone'); s.set(s.mix(s.tex('stone_wall_04_diff.jpg', 0.42), (0.92, 0.86, 0.95), 1.0, 'MULTIPLY'), 0.85, 0.0, normal=s.tex('stone_wall_04_nor.jpg', 0.42, True), nstr=1.6); M['stone'] = s
s = Surface('dais'); s.set(s.mix(s.mix(s.tex('stone_wall_04_diff.jpg', 0.9), (0.62, 0.60, 0.78), 0.75), (0.02, 0.02, 0.05), s.math('MULTIPLY', s.var(), 0.4)), s.math('ADD', 0.35, s.math('MULTIPLY', s.noise(20), 0.35)), 0.0, s.noise(26, 8, 0.65), 0.35, 0.01); M['dais'] = s
s = Surface('plaster'); s.set(s.mix(s.tex('clay_plaster_diff.jpg', 0.5), (0.95, 0.78, 0.66), 1.0, 'MULTIPLY'), 0.9, 0.0, normal=s.tex('clay_plaster_nor.jpg', 0.5, True), nstr=1.2); M['plaster'] = s
# the rug: wine-red, a border in gold, a row of stars down the middle (from the place, no picture)
s = Surface('rug'); nt = s.nt; c = node(nt, 'ShaderNodeTexCoord'); sep = node(nt, 'ShaderNodeSeparateXYZ'); s.link(c.outputs['Object'], sep.inputs[0])
ax = s.math('ABSOLUTE', sep.outputs[0]); band = lambda a, w: s.math('LESS_THAN', s.math('ABSOLUTE', s.math('SUBTRACT', ax, a)), w)
yy = s.math('PINGPONG', sep.outputs[1], 0.21); diamond = s.math('LESS_THAN', s.math('ABSOLUTE', s.math('SUBTRACT', s.math('ADD', ax, yy), 0.20)), 0.014); dot = s.math('LESS_THAN', s.math('ADD', ax, yy), 0.055)
zig = s.math('LESS_THAN', s.math('ABSOLUTE', s.math('SUBTRACT', ax, s.math('ADD', 0.535, s.math('MULTIPLY', s.math('PINGPONG', sep.outputs[1], 0.06), 0.9)))), 0.010)
pat = s.math('MAXIMUM', s.math('MAXIMUM', band(0.655, 0.014), band(0.485, 0.008)), s.math('MAXIMUM', s.math('MAXIMUM', diamond, dot), zig))
base = s.mix((0.205, 0.014, 0.040), (0.075, 0.018, 0.145), s.math('GREATER_THAN', ax, 0.485)); weave = s.tex('velour_velvet_disp.jpg', 3.0, True)
s.set(s.mix(s.mix(base, (0.62, 0.38, 0.11), pat), (0, 0, 0), s.math('MULTIPLY', s.noise(5, 6), 0.35)), 0.95, 0.0, weave, 0.6, 0.004); M['rug'] = s
s = Surface('book'); cov = s.ramp(s.var(), [(0.0, (0.030, 0.014, 0.110)), (0.14, (0.120, 0.012, 0.022)), (0.28, (0.012, 0.052, 0.040)), (0.42, (0.110, 0.045, 0.014)), (0.56, (0.016, 0.032, 0.110)), (0.70, (0.075, 0.018, 0.090)), (0.84, (0.140, 0.085, 0.030)), (1.0, (0.030, 0.030, 0.040))])
s.nt.nodes[cov.node.name].color_ramp.interpolation = 'CONSTANT'
s.set(s.mix(cov, s.mix(cov, (2.4, 2.2, 2.0), 1.0, 'MULTIPLY'), s.math('MULTIPLY', s.noise(40, 5), 0.7)), 0.46, 0.0, s.tex('brown_leather_disp.jpg', 5, True), 0.4, 0.002); M['book'] = s
s = Surface('gold'); n = s.noise(22, 5); s.set(s.ramp(n, [(0.3, (0.48, 0.26, 0.06)), (0.7, (0.86, 0.56, 0.18))]), s.math('ADD', 0.24, s.math('MULTIPLY', n, 0.3)), 1.0); M['gold'] = s
M['gilt'] = Surface('gilt').set((0.70, 0.44, 0.13), 0.42, 0.65)
s = Surface('iron'); n = s.noise(30, 6, 0.7); s.set(s.ramp(n, [(0.3, (0.014, 0.013, 0.018)), (0.7, (0.055, 0.050, 0.058))]), s.math('ADD', 0.38, s.math('MULTIPLY', n, 0.3)), 0.8, n, 0.3, 0.004); M['iron'] = s
M['pages'] = Surface('pages').set((0.58, 0.47, 0.32), 0.9); M['cork'] = Surface('cork').set((0.28, 0.15, 0.07), 0.9)
s = Surface('paper'); s.set(s.ramp(s.noise(14, 6), [(0.3, (0.46, 0.34, 0.19)), (0.7, (0.70, 0.57, 0.38))]), 0.9); M['paper'] = s
s = Surface('text'); c = node(s.nt, 'ShaderNodeUVMap'); c.uv_map = 'src'; sep = node(s.nt, 'ShaderNodeSeparateXYZ'); s.link(c.outputs[0], sep.inputs[0])
ln = s.math('LESS_THAN', s.math('PINGPONG', sep.outputs[1], 0.0075), 0.0024); wd = s.math('GREATER_THAN', s.noise(90, 2), 0.42)
s.set(s.mix((0.70, 0.58, 0.40), (0.07, 0.04, 0.05), s.math('MULTIPLY', s.math('MULTIPLY', ln, wd), 0.8)), 0.9); M['text'] = s
s = Surface('hat'); s.set(s.mix((0.060, 0.022, 0.180), (0.115, 0.050, 0.300), s.noise(9, 6)), 0.92, 0.0, s.noise(220, 2), 0.5, 0.002); M['hat'] = s
s = Surface('herb'); s.set(s.mix((0.045, 0.085, 0.022), (0.13, 0.16, 0.05), s.noise(30)), 0.9); M['herb'] = s
s = Surface('lavender'); s.set(s.mix((0.13, 0.06, 0.24), (0.05, 0.08, 0.04), s.noise(24)), 0.9); M['lavender'] = s


def lit(name, col, rough, power, base=None):
    s = Surface(name).set(base or col, rough, 0.0); s.p.inputs['Emission Color'].default_value = (*col, 1); s.p.inputs['Emission Strength'].default_value = power; M[name] = s
    return s


lit('wax', (1.0, 0.52, 0.20), 0.5, 0.22, (0.80, 0.68, 0.48))
lit('potA', (0.55, 0.16, 1.0), 0.08, 1.3); lit('potB', (0.08, 0.62, 1.0), 0.08, 1.1); lit('potC', (0.16, 1.0, 0.36), 0.08, 0.9); lit('potD', (1.0, 0.20, 0.10), 0.08, 0.9)
lit('brew', (0.12, 1.0, 0.28), 0.15, 3.2); lit('ember', (1.0, 0.20, 0.03), 0.9, 16)
s = lit('orb', (0.50, 0.66, 1.0), 0.04, 0.8); s.link(s.ramp(s.noise(16, 8, 0.7), [(0.35, (0.03, 0.04, 0.16)), (0.6, (0.40, 0.50, 1.0)), (0.75, (0.95, 0.90, 1.0))]), s.p.inputs['Emission Color'])
s = Surface('glass').set((0.50, 0.58, 0.66), 0.08, 0.0); s.p.inputs['Alpha'].default_value = 1.0; M['glass'] = s

room = b.object({k: v.m for k, v in M.items()}, 40)


# ── Poly Haven's props (CC0) ──
def prop(name, M4, tris=None, only=None, skip=()):
    before = set(S.objects)
    bpy.ops.import_scene.gltf(filepath=f'{ASSETS}/{name}/{name}.gltf')
    new = [o for o in S.objects if o not in before]
    ms = [o for o in new if o.type == 'MESH' and (not only or only in o.name) and not any(k in o.name for k in skip)]
    for o in ms:
        me = o.data.copy(); me.transform(o.matrix_world); o.data = me; o.parent = None; o.matrix_world = Matrix()
    for o in new:
        if o not in ms:
            bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in ms:
        o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    for l in o.data.uv_layers:
        l.name = 'UVMap'; break
    zs = [v.co.z for v in o.data.vertices]; xs = [v.co.x for v in o.data.vertices]; ys = [v.co.y for v in o.data.vertices]
    if not name.startswith('lantern_ch'):
        o.data.transform(Matrix.Translation((-(min(xs) + max(xs)) / 2, -(min(ys) + max(ys)) / 2, -min(zs))))
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if tris and n > tris:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n; bpy.ops.object.modifier_apply(modifier='d')
    o.data.transform(M4); o.name = name
    return o


props = [
    prop('vintage_grandfather_clock_01', at(2.74, BACK - 0.36, 0, rz=-0.12), 5600),
    prop('wine_barrel_01', at(-2.62, -1.95, 0, rz=0.7), 2600),
    prop('wicker_basket_02', at(2.62, -0.95, 0, rz=0.4, s=1.7), 4200, only='base'),
    prop('lantern_chandelier_01', at(-1.62, 0.1 + 1.25, 2.93, s=1.0), 3200),
    prop('lantern_chandelier_01', at(1.62, 0.1 + 1.25, 2.93, s=1.0), 3200),
    prop('wooden_lantern_01', at(-2.62, -1.95, 0.87, rz=0.9), 4200),
    prop('wooden_lantern_01', at(1.30, -2.45, 0, rz=-0.5, s=1.15), 4200),
    prop('antique_ceramic_vase_01', at(-1.16, 1.78, 0, s=1.15), 2200),
    prop('brass_goblets', at(TX - 0.16, TY + 0.74, TZ, s=0.8), 2600),
    prop('brass_pot_01', at(2.70, -1.45, 0, s=1.25), 1800),
    prop('potted_plant_04', at(2.14, BACK - 0.34, 2.065, s=1.5), 3800),
    prop('brass_candleholders', at(-1.42, -1.62, 0, rz=0.4, s=1.15), 9000, only='holder_03'),
]
CH = Matrix.Translation((-1.42, -1.62, 0)) @ Matrix.Rotation(0.4, 4, 'Z') @ Matrix.Scale(1.15, 4)
tops = {}
for v in props[-1].data.vertices:  # (its candles' tips: the highest point of each)
    p = CH.inverted() @ v.co
    if p.z > 0.60:
        k = (round(p.x / 0.11), round(p.y / 0.11)); tops[k] = max(tops.get(k, (0, 0, 0)), (p.z, p.x, p.y))
for z, x, y in tops.values():
    if z > 0.68:
        q = CH @ V((x, y, z)); flame(q.x, q.y, q.z + 0.004, 0.85)
for o in props:
    for m in o.data.materials:  # (no see-through glass in a baked room)
        p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        if 'glass' in m.name.lower() and 'clock' not in o.name:
            for l in list(p.inputs['Base Color'].links) + list(p.inputs['Alpha'].links):
                m.node_tree.links.remove(l)
            p.inputs['Alpha'].default_value = 1; p.inputs['Transmission Weight'].default_value = 0
            p.inputs['Base Color'].default_value = (0.5, 0.24, 0.07, 1); p.inputs['Emission Color'].default_value = (1.0, 0.50, 0.16, 1); p.inputs['Emission Strength'].default_value = 1.1
for x in (-1.62, 1.62):
    glows.append([x, 1.35, 2.35, 0.5])
glows += [[-2.62, -1.95, 1.06, 0.30], [1.30, -2.45, 0.22, 0.34]]

# the sky behind the window
sky = bpy.data.materials.new('sky'); sky.use_nodes = True; nt = sky.node_tree; nt.nodes.clear()
o_ = node(nt, 'ShaderNodeOutputMaterial'); em = node(nt, 'ShaderNodeEmission'); nt.links.new(em.outputs[0], o_.inputs[0])
tc = node(nt, 'ShaderNodeTexCoord'); nz = node(nt, 'ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.1; nz.inputs['Detail'].default_value = 9; nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
rp = node(nt, 'ShaderNodeValToRGB'); el = rp.color_ramp.elements; el[0].position, el[0].color = 0.36, (0.010, 0.016, 0.075, 1); el[1].position, el[1].color = 0.72, (0.16, 0.20, 0.52, 1); nt.links.new(nz.outputs[0], rp.inputs[0])
vo = node(nt, 'ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 7; nt.links.new(tc.outputs['Object'], vo.inputs['Vector'])
st = node(nt, 'ShaderNodeMath', operation='LESS_THAN'); st.inputs[1].default_value = 0.035; nt.links.new(vo.outputs['Distance'], st.inputs[0])
ad = node(nt, 'ShaderNodeMix', data_type='RGBA', blend_type='ADD'); ad.inputs['Factor'].default_value = 1; nt.links.new(rp.outputs[0], ad.inputs[6]); nt.links.new(st.outputs[0], ad.inputs[7]); nt.links.new(ad.outputs[2], em.inputs[0]); em.inputs[1].default_value = 1.0
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, BACK + 1.0, 2.6), rotation=(math.pi / 2, 0, 0)); pl = bpy.context.object; pl.scale = (4.6, 3.6, 1); pl.name = 'sky'; bpy.ops.object.transform_apply(); pl.data.materials.append(sky)
moon = bpy.data.materials.new('moon'); moon.use_nodes = True; nt = moon.node_tree; nt.nodes.clear(); o_ = node(nt, 'ShaderNodeOutputMaterial'); em = node(nt, 'ShaderNodeEmission'); nt.links.new(em.outputs[0], o_.inputs[0])
tc = node(nt, 'ShaderNodeTexCoord'); nz = node(nt, 'ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 4; nz.inputs['Detail'].default_value = 8; nt.links.new(tc.outputs['Object'], nz.inputs['Vector']); rp = node(nt, 'ShaderNodeValToRGB'); el = rp.color_ramp.elements; el[0].position, el[0].color = 0.38, (0.62, 0.70, 0.95, 1); el[1].position, el[1].color = 0.58, (1.0, 0.98, 0.92, 1); nt.links.new(nz.outputs[0], rp.inputs[0]); nt.links.new(rp.outputs[0], em.inputs[0]); em.inputs[1].default_value = 3.0
bpy.ops.mesh.primitive_circle_add(vertices=48, radius=0.36, fill_type='NGON', location=(0.20, BACK + 0.9, 2.62), rotation=(math.pi / 2, 0, 0)); mo = bpy.context.object; mo.name = 'moon'; bpy.ops.object.transform_apply(); mo.data.materials.append(moon)

# the chest itself, for its shadow and what it hides
with bpy.data.libraries.load(f'{OUT}/chest.blend') as (src, dst):
    dst.objects = ['full_base', 'full_lid']
chest = dst.objects
for o in chest:
    S.collection.objects.link(o); o.location = (0, 0, DAIS)
P = Matrix.Translation((0, 0.38 + 0.014, 0.555))


def lid_at(deg):
    chest[1].matrix_world = Matrix.Translation((0, 0, DAIS)) @ P @ Matrix.Rotation(math.radians(-deg), 4, 'X') @ P.inverted()
    bpy.context.view_layer.update()


# a wall behind the eye, so that no other light comes in
blk = bpy.data.materials.new('blocker'); bpy.ops.mesh.primitive_plane_add(size=1, location=(0, NEAR - 0.02, 2.2), rotation=(-math.pi / 2, 0, 0)); wall = bpy.context.object; wall.scale = (7, 5, 1); wall.name = 'blocker'; blk.use_nodes = True; wall.data.materials.append(blk)
next(n for n in blk.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (0.10, 0.07, 0.05, 1)

# ── light ──
LIGHTS = []


def light(kind, loc, power, col, size=0.03, to=None, **kw):
    l = bpy.data.lights.new('l', kind); l.energy = power; l.color = col
    if kind in ('POINT', 'SPOT'):
        l.shadow_soft_size = size
    if kind == 'AREA':
        l.size = size
    for k, v in kw.items():
        setattr(l, k, v)
    o = bpy.data.objects.new('l', l); S.collection.objects.link(o); o.location = loc
    if to:
        o.rotation_euler = (V(to) - V(loc)).to_track_quat('-Z', 'Y').to_euler()
    LIGHTS.append(o)
    return o


WARM = (1.0, 0.50, 0.17)
for x, y, z, s in flames:
    light('POINT', (x, y, z + 0.03), 1.75 * s, WARM, 0.012)
for x in (-1.62, 1.62):
    light('POINT', (x, 1.35, 2.36), 11, (1.0, 0.56, 0.24), 0.06)
light('POINT', (-2.62, -1.95, 1.06), 3.2, WARM, 0.03); light('POINT', (1.30, -2.45, 0.22), 3.6, WARM, 0.03)
light('POINT', (CX, CY, 0.80), 5.5, (0.16, 1.0, 0.32), 0.16); light('POINT', (CX, CY, 0.09), 2.4, (1.0, 0.30, 0.06), 0.10)
light('POINT', (1.12, BACK - 0.30, 1.72), 1.6, (0.55, 0.25, 1.0), 0.05); light('POINT', (TX + 0.22, TY - 0.78, TZ + 0.13), 0.0, (0.5, 0.6, 1.0), 0.05)
light('SUN', (0, 4, 4), 7.5, (0.52, 0.66, 1.0), to=(0, 4 - 4, 4 - 4 * math.tan(math.radians(37))), angle=0.035)      # the moon, through the window
light('AREA', (0, BACK - 0.05, WIN[1]), 26, (0.42, 0.55, 1.0), 1.5, to=(0, -2, 0.2))                                       # its sky
light('AREA', (0, -4.6, 3.0), 30, (0.85, 0.72, 1.0), 2.6, to=(0, 0.6, 0.5))                                                 # (a little from the eye's side)
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (0.05, 0.06, 0.14, 1); bg.inputs[1].default_value = 0.35


for o in props:  # (the clock's pane would hide its face)
    if 'clock' in o.name:
        gi = [i for i, m in enumerate(o.data.materials) if 'glass' in m.name.lower()]
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in gi], context='FACES'); bm.to_mesh(o.data); bm.free()


def chest_light():
    """only the open chest shines: white, out of it, up and forward"""
    for o in LIGHTS:
        bpy.data.objects.remove(o)
    LIGHTS.clear()
    bg.inputs[1].default_value = 0
    for m in bpy.data.materials:
        for n in m.node_tree.nodes if m.node_tree else ():
            if n.type == 'BSDF_PRINCIPLED':
                n.inputs['Emission Strength'].default_value = 0
    for m in (sky, moon):
        next(n for n in m.node_tree.nodes if n.type == 'EMISSION').inputs[1].default_value = 0
    lid_at(108)
    light('AREA', (0, 0, DAIS + 0.50), 210, (1, 1, 1), 0.62, to=(0, -0.10, 3.0))
    light('POINT', (0, -0.06, DAIS + 0.80), 120, (1, 1, 1), 0.16)


# ── what is seen: from along the camera's way (chest3d.ts) ──
EYES = [V(p) for p in ((-1.75, -4.9, 2.05), (-1.2, -4.4, 1.9), (-0.8, -3.9, 1.6), (-0.4, -3.3, 1.35), (0, -2.9, 1.2), (0, -2.4, 1.05), (0.2, -3.6, 1.2), (0.9, -3.9, 1.6), (0, -4.6, 1.5), (0, -5.3, 1.7), (-0.5, -5.2, 1.9))]


def look():
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co
    S.cycles.use_denoising = True; S.cycles.samples = 128; S.view_settings.view_transform = 'AgX'; S.view_settings.exposure = 0.6
    def shot(name, loc, to, fov, res):
        co.location = loc; co.rotation_euler = (V(to) - V(loc)).to_track_quat('-Z', 'Y').to_euler(); c.sensor_fit = 'VERTICAL'; c.angle = math.radians(fov)
        S.render.resolution_x, S.render.resolution_y = res; S.render.filepath = f'{OUT}/room-{name}.png'; bpy.ops.render.render(write_still=True)
    shot('wide', (-1.2, -4.4, 1.9), (0.05, 0.3, 1.02), 44, (1600, 900))
    shot('near', (0, -2.7, 1.15), (0, 0.2, 0.85), 44, (1600, 900))
    shot('phone', (0, -4.6, 1.5), (0, 0.3, 1.25), 52, (600, 1200))
    chest_light(); S.view_settings.exposure = -0.4
    shot('open', (0, -3.4, 1.35), (0, 0.3, 1.05), 50, (1600, 900))


def join_all():
    global room
    bpy.ops.object.select_all(action='DESELECT')
    for o in (room, *props, pl, mo):
        o.select_set(True)
    bpy.context.view_layer.objects.active = room
    bpy.ops.object.join()
    room = bpy.context.view_layer.objects.active


def cone(e, p):
    """inside the picture: the camera looks at the chest, wide enough for any window"""
    d = (p - e).normalized(); f = (V((0, 0.3, 1.1)) - e).normalized()
    return d.dot(f) > math.cos(math.radians(47))


def denoise(src, out, size):
    """Intel's denoiser over a baked picture, through the compositor"""
    sc = bpy.data.scenes.new('clean'); sc.render.resolution_x = sc.render.resolution_y = size; sc.render.resolution_percentage = 100
    im = bpy.data.images.load(src)  # (its own colour space: Blender writes a baked picture with the sRGB curve, and says so in the file)
    ng = bpy.data.node_groups.new('clean', 'CompositorNodeTree'); ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    a, d, o = ng.nodes.new('CompositorNodeImage'), ng.nodes.new('CompositorNodeDenoise'), ng.nodes.new('NodeGroupOutput')
    a.image = im; ng.links.new(a.outputs[0], d.inputs[0]); ng.links.new(d.outputs[0], o.inputs[0])
    sc.compositing_node_group = ng; sc.render.use_compositing = True
    cam = bpy.data.objects.new('cc', bpy.data.cameras.new('cc')); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'; sc.render.filepath = out + '.exr'
    sc.view_settings.view_transform = 'Raw'
    bpy.ops.render.render(write_still=True, scene=sc.name); print('clean', out, flush=True)


def bake_all():
    uvm = room.data.uv_layers.new(name='UVMap')
    for u in room.data.uv_layers:
        u.active_render = u.name == 'UVMap'
    join_all()
    lid_at(0)
    tr = lambda: sum(len(p.vertices) - 2 for p in room.data.polygons)
    print('TRIS all', tr(), flush=True)
    whole = room.copy(); whole.data = room.data.copy(); whole.name = 'whole'   # (everything still throws its shadow and its light)
    cull(room, EYES, (), cone=cone)
    print('TRIS seen', tr(), flush=True)
    names = [m.name for m in room.data.materials]
    def weight(c, n, mi):  # (as large in the atlas as on the screen)
        d = min((e - c).length for e in EYES)
        e = min(EYES, key=lambda q: (q - c).length)
        k = max(0.16, abs(n.dot((e - c).normalized()))) ** 0.5
        if names[mi] in ('sky',):
            return 0.12
        if c.z > 3.0 or c.y < -3.2:
            k *= 0.6
        return k * (3.0 / max(1.6, d))
    unwrap(room, 'atlas', 60, 0.0008, weight)
    for u in room.data.uv_layers:
        u.active_render = u.name == 'UVMap'
    room.data.uv_layers.active = room.data.uv_layers['atlas']
    # the seen faces take the bake; the whole room, a hair behind them, only throws back light
    S.collection.objects.link(whole)
    bm = bmesh.new(); bm.from_mesh(whole.data); bm.normal_update()
    for v in bm.verts:
        v.co -= v.normal * 0.0015
    bm.to_mesh(whole.data); bm.free()
    S.cycles.use_denoising = False
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co; co.location = (-0.3, -3.5, 1.45)
    S.render.bake.view_from = 'ACTIVE_CAMERA'
    S.cycles.max_bounces = 5; S.cycles.sample_clamp_indirect = 4
    for name, spp, size in (('L1', SPP, SIZE), ('L2', SPP, SIZE // 2)):
        if name == 'L2':
            chest_light()
        im = bake([room], size, name, 'COMBINED', samples=spp, margin=6, passes={'DIRECT', 'INDIRECT', 'DIFFUSE', 'GLOSSY', 'EMIT'}, hdr=True)
        im.filepath_raw = f'{OUT}/room-{name}.exr'; im.file_format = 'OPEN_EXR'; im.save(); print('saved', name, flush=True)
        denoise(f'{OUT}/room-{name}.exr', f'{OUT}/room-{name}-clean', size)
    # out: places and the atlas only
    me = room.data
    for u in [u.name for u in me.uv_layers]:
        if u != 'atlas':
            me.uv_layers.remove(me.uv_layers[u])
    while me.color_attributes:
        me.color_attributes.remove(me.color_attributes[0])
    me.materials.clear(); me.materials.append(bpy.data.materials.new('room'))
    me.polygons.foreach_set('material_index', [0] * len(me.polygons))
    bpy.ops.object.select_all(action='DESELECT'); room.select_set(True); room.name = 'room'
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/room-raw.glb', use_selection=True, export_format='GLB', export_yup=True, export_normals=False, export_texcoords=True, export_materials='NONE', export_animations=False)
    json.dump({'flames': flames, 'glows': glows}, open(f'{OUT}/room.json', 'w'))


def panorama():
    """what the chest's gold mirrors: the room all round from where it stands (chest3d.ts makes its reflections of it)"""
    for o in chest:
        o.hide_render = True
    def lamp(name, col, k):
        m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o_ = node(nt, 'ShaderNodeOutputMaterial'); em = node(nt, 'ShaderNodeEmission'); nt.links.new(em.outputs[0], o_.inputs[0]); em.inputs[0].default_value = (*col, 1); em.inputs[1].default_value = k; return m
    hot, soft = lamp('hot', WARM, 46), lamp('soft', (0.85, 0.72, 1.0), 1.5)
    for x, y, z, s in flames:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.03, location=(x, y, z + 0.03)); o = bpy.context.object; o.scale.z = 2; o.data.materials.append(hot); o.visible_shadow = False; o.visible_diffuse = False
    bpy.ops.mesh.primitive_plane_add(size=2.6, location=(0, -4.6, 3.0)); o = bpy.context.object; o.rotation_euler = (V((0, 0.6, 0.5)) - o.location).to_track_quat('-Z', 'Y').to_euler(); o.data.materials.append(soft); o.visible_diffuse = False; o.visible_shadow = False
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co
    co.location = (0, -0.15, DAIS + 0.55); co.rotation_euler = (math.pi / 2, 0, 0)
    c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'
    S.cycles.use_denoising = True; S.cycles.samples = 384; S.view_settings.view_transform = 'Raw'; S.view_settings.exposure = 0
    S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = 1024, 512, 100
    S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_depth = '16'; S.render.filepath = f'{OUT}/room-env.exr'
    bpy.ops.render.render(write_still=True)


# ── Convene's three banners: three places in the tower, the weapon hangs a step in front of the eye (sharp), the room behind it soft ──
#    …/room.py -- <out> banner <width> <samples> [staff sword book]; then scripts/convene-pics.mts rooms <out>
#    name: the eye, what it looks at, the angle, how far the weapon hangs, the light, and how far left of the middle all that stands
BANNERS = {
    'staff': ((0.0, -3.1, 1.62), (0.0, 2.35, 1.92), 43, 1.7, 0.55, 0.20),
    'sword': ((0.5, -3.3, 1.42), (2.02, -0.1, 1.02), 43, 1.7, 0.75, 0.20),
    'book': ((-0.1, -3.4, 1.55), (-2.75, 0.1, 1.2), 40, 1.7, 0.65, 0.16),
}


def banner():
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co
    S.cycles.use_denoising = True; S.cycles.samples = SPP; S.view_settings.view_transform = 'AgX'
    S.render.resolution_x, S.render.resolution_y = SIZE, round(SIZE * 2 / 3)
    for name in (args[4:] or BANNERS):
        loc, to, fov, near, ev, left = BANNERS[name]
        co.location = loc; co.rotation_euler = (V(to) - V(loc)).to_track_quat('-Z', 'Y').to_euler(); c.sensor_fit = 'VERTICAL'; c.angle = math.radians(fov); c.shift_x = left * 1.5
        c.dof.use_dof = True; c.dof.focus_distance = near; c.dof.aperture_fstop = 0.9; c.dof.aperture_blades = 0
        S.view_settings.exposure = ev; S.render.filepath = f'{OUT}/banner-{name}.png'; bpy.ops.render.render(write_still=True)


if MODE == 'look':
    look()
elif MODE == 'banner':
    banner()
elif MODE == 'env':
    panorama()
else:
    bake_all()
