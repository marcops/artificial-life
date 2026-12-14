"""Headless run: the same world with and without individual learning.

    python bench.py --steps 6000
"""
import argparse
import time

from sim import Config, World

ap = argparse.ArgumentParser()
ap.add_argument("--steps", type=int, default=6000)
ap.add_argument("--seed", type=int, default=0)
args = ap.parse_args()

for learning in (False, True):
    w = World(Config(learning=learning, seed=args.seed))
    t0 = time.perf_counter()
    for _ in range(args.steps):
        w.step()
    dt = time.perf_counter() - t0
    food = [h["food"] for h in w.history]
    q = max(1, len(food) // 4)
    s = w.stats()
    print(f"learning={'on ' if learning else 'off'} | {args.steps / dt:6.0f} steps/s | "
          f"pop {s['pop']:3d} | gen max {s['gen_max']:3d} | respawns {s['respawns']:4d} | "
          f"food/1k steps: first quarter {sum(food[:q]) / q:5.2f} -> last quarter {sum(food[-q:]) / q:5.2f}")
