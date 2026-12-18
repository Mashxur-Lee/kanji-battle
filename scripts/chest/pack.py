# 0.9.9.9.9.9 (round 14): the room's two bakes as 8-bit pictures (scripts/chest-room.mts makes WebP of them):  blender -b -P scripts/chest/pack.py -- <out>
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
OUT = sys.argv[sys.argv.index('--') + 1]
for n in ('L1', 'L2'):
    pack(f'{OUT}/room-{n}-clean.exr', f'{OUT}/room-{n}.png', 4.0)
pack(f'{OUT}/room-env.exr', f'{OUT}/room-env.png', 16.0)
