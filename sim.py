"""Simulation engine: 2D world, plants, organisms, tiny neural controllers.

Every organism owns a 115-parameter network (10 inputs -> 8 hidden -> 3 outputs).
All networks run together as one batched PyTorch call.

Two separate learning mechanisms:
  * genome  - inherited weights, changed only by mutation + natural selection
  * learned - a per-life delta added on top of the genome, trained during life by
              REINFORCE with eligibility traces (reward = change in own energy).
              Starts at zero at birth and is NOT inherited.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, asdict

import torch

torch.set_grad_enabled(False)

N_IN, N_HID, N_OUT = 10, 8, 3
SHAPES = [(N_IN, N_HID), (N_HID,), (N_HID, N_OUT), (N_OUT,)]
N_PARAMS = sum(math.prod(s) for s in SHAPES)  # 115

ORG_FIELDS = ["pos", "ang", "energy", "health", "age", "hue", "gen",
              "genome", "learned", "trace", "baseline", "eaten"]


@dataclass
class Config:
    size: float = 100.0
    n_start: int = 100
    max_pop: int = 400
    min_pop: int = 10
    max_plants: int = 320
    n_rocks: int = 7
    sensor_range: float = 15.0
    max_speed: float = 0.8
    max_turn: float = 0.35
    eat_radius: float = 1.6
    plant_energy: float = 18.0
    start_energy: float = 60.0
    max_energy: float = 120.0
    repro_energy: float = 90.0
    repro_min_age: int = 150
    max_age: int = 2500
    base_cost: float = 0.06
    move_cost: float = 0.12
    eat_cost: float = 0.03
    plant_rate: float = 0.35      # expected new plants per step per fertile patch (peak)
    season: int = 2000            # steps for a full cycle of the fertile patches
    mutation: float = 0.06
    learning: bool = True
    lr: float = 0.01
    trace_decay: float = 0.9
    sigma: float = 0.3            # exploration noise of the policy
    seed: int = 0


def unpack(w: torch.Tensor):
    out, i = [], 0
    for s in SHAPES:
        n = math.prod(s)
        out.append(w[:, i:i + n].reshape(-1, *s))
        i += n
    return out


def forward(w: torch.Tensor, x: torch.Tensor) -> torch.Tensor:
    W1, b1, W2, b2 = unpack(w)
    h = torch.tanh(torch.bmm(x.unsqueeze(1), W1).squeeze(1) + b1)
    return torch.tanh(torch.bmm(h.unsqueeze(1), W2).squeeze(1) + b2)


class World:
    def __init__(self, cfg: Config | None = None):
        self.cfg = cfg or Config()
        self.reset()

    # ------------------------------------------------------------------ setup
    def reset(self):
        c = self.cfg
        self.g = torch.Generator().manual_seed(c.seed)
        self.t = 0
        self.births = self.deaths = self.respawns = 0
        self.history: list[dict] = []
        self._win_eaten = 0
        self._win_org_steps = 0
        self._win_reward = 0.0

        rocks = []
        while len(rocks) < c.n_rocks:
            r = 2.5 + 3.5 * self._rand(1).item()
            x, y = (10 + (c.size - 20) * self._rand(2)).tolist()
            if all(math.hypot(x - a, y - b) > r + rr + 4 for a, b, rr in rocks):
                rocks.append((x, y, r))
        self.rocks = torch.tensor(rocks)                       # [K,3]
        self.patches = 15 + (c.size - 30) * self._rand(5, 2)   # fertile regions
        self.patch_phase = 2 * math.pi * self._rand(5)

        self.plants = torch.zeros(0, 2)
        for _ in range(150):
            self._grow_plants()

        for f in ORG_FIELDS:
            setattr(self, f, None)
        self._spawn_random(c.n_start)

    def _rand(self, *shape):
        return torch.rand(shape, generator=self.g)

    def _randn(self, *shape):
        return torch.randn(shape, generator=self.g)

    @property
    def n(self) -> int:
        return self.pos.shape[0]

    def _append(self, **f):
        for k in ORG_FIELDS:
            cur = getattr(self, k)
            setattr(self, k, f[k] if cur is None else torch.cat([cur, f[k]]))

    def _keep(self, mask: torch.Tensor):
        for k in ORG_FIELDS:
            setattr(self, k, getattr(self, k)[mask])

    def _spawn_random(self, n: int):
        c = self.cfg
        z = torch.zeros(n)
        self._append(
            pos=self._free_points(n), ang=2 * math.pi * self._rand(n),
            energy=z + c.start_energy, health=z + 100, age=z.clone(),
            hue=self._rand(n), gen=z.clone(),
            genome=0.5 * self._randn(n, N_PARAMS), learned=torch.zeros(n, N_PARAMS),
            trace=torch.zeros(n, N_PARAMS), baseline=z.clone(), eaten=z.clone())

    def _free_points(self, n: int) -> torch.Tensor:
        p = 3 + (self.cfg.size - 6) * self._rand(n, 2)
        return self._push_out_of_rocks(p, 0.5)

    def _push_out_of_rocks(self, p: torch.Tensor, margin: float):
        hit = torch.zeros(p.shape[0], dtype=torch.bool)
        for x, y, r in self.rocks.tolist():
            d = p - torch.tensor([x, y])
            dist = d.norm(dim=1).clamp(min=1e-6)
            inside = dist < r + margin
            if inside.any():
                p[inside] = torch.tensor([x, y]) + d[inside] / dist[inside, None] * (r + margin)
                hit |= inside
        self._last_hit = hit
        return p

    # ----------------------------------------------------------------- plants
    def _grow_plants(self):
        c = self.cfg
        new = []
        for k in range(self.patches.shape[0]):
            season = 0.5 + 0.5 * math.sin(2 * math.pi * self.t / c.season + self.patch_phase[k].item())
            if self._rand(1).item() < c.plant_rate * season:
                new.append(self.patches[k] + 7 * self._randn(2))
        if self._rand(1).item() < 0.08:   # a little everywhere
            new.append(c.size * self._rand(2))
        if not new or self.plants.shape[0] >= c.max_plants:
            return
        p = torch.stack(new).clamp(1, c.size - 1)
        d = torch.cdist(p, self.rocks[:, :2]) - self.rocks[:, 2]
        p = p[(d > 0.3).all(dim=1)]
        self.plants = torch.cat([self.plants, p])[: c.max_plants]

    # ---------------------------------------------------------------- sensors
    def _rel(self, vec: torch.Tensor, dist: torch.Tensor) -> torch.Tensor:
        R = self.cfg.sensor_range
        a = torch.atan2(vec[:, 1], vec[:, 0]) - self.ang
        seen = (dist < R).float()
        return torch.stack([torch.sin(a) * seen, torch.cos(a) * seen,
                            (1 - dist.clamp(max=R) / R)], 1)

    def _nearest(self, src: torch.Tensor, dst: torch.Tensor, exclude_self=False):
        if dst.shape[0] == 0 or (exclude_self and dst.shape[0] < 2):
            n = src.shape[0]
            return torch.zeros(n, 2), torch.full((n,), 1e9), torch.zeros(n, dtype=torch.long)
        D = torch.cdist(src, dst)
        if exclude_self:
            D.fill_diagonal_(1e9)
        dist, idx = D.min(dim=1)
        return dst[idx] - src, dist, idx

    def sense(self) -> torch.Tensor:
        c = self.cfg
        pv, pd, _ = self._nearest(self.pos, self.plants)
        ov, od, _ = self._nearest(self.pos, self.pos, exclude_self=True)
        # obstacles: rock edges and the four walls
        x, y = self.pos[:, 0], self.pos[:, 1]
        rv = self.rocks[None, :, :2] - self.pos[:, None, :]                # [N,K,2]
        rd = rv.norm(dim=2) - self.rocks[None, :, 2]
        one, zero = torch.ones_like(x), torch.zeros_like(x)
        wv = torch.stack([torch.stack([-one, zero], 1), torch.stack([one, zero], 1),
                          torch.stack([zero, -one], 1), torch.stack([zero, one], 1)], 1)
        wd = torch.stack([x, c.size - x, y, c.size - y], 1)
        allv, alld = torch.cat([rv, wv], 1), torch.cat([rd, wd], 1)
        bd, bi = alld.min(dim=1)
        bv = allv[torch.arange(self.n), bi]
        return torch.cat([self._rel(pv, pd), self._rel(ov, od), self._rel(bv, bd.clamp(min=0)),
                          (self.energy / c.max_energy)[:, None]], 1)

    # ------------------------------------------------------------------- step
    def step(self):
        c = self.cfg
        self.t += 1
        self._grow_plants()
        if self.n == 0:
            self._spawn_random(c.min_pop)

        x = self.sense()
        w = self.genome + self.learned if c.learning else self.genome
        eps = self._randn(self.n, N_OUT)
        if c.learning:
            with torch.enable_grad():
                wv = w.clone().requires_grad_(True)
                mu = forward(wv, x)
                a = mu.detach() + c.sigma * eps
                logp = (-(a - mu) ** 2 / (2 * c.sigma ** 2)).sum()
                grad, = torch.autograd.grad(logp, wv)
        else:
            a = forward(w, x) + c.sigma * eps
        a = a.clamp(-1, 1)

        # --- act: turn, move
        self.ang = (self.ang + a[:, 0] * c.max_turn) % (2 * math.pi)
        speed = (a[:, 1] + 1) / 2 * c.max_speed
        self.pos = self.pos + speed[:, None] * torch.stack([torch.cos(self.ang), torch.sin(self.ang)], 1)
        self.pos = self.pos.clamp(0.5, c.size - 0.5)
        self.pos = self._push_out_of_rocks(self.pos, 0.5)
        bumped = self._last_hit
        if self.n > 1:   # soft collisions between organisms
            d = self.pos[:, None, :] - self.pos[None, :, :]
            dist = d.norm(dim=2).fill_diagonal_(1e9)
            push = ((1.0 - dist).clamp(min=0) / dist.clamp(min=1e-3))[:, :, None] * d
            self.pos = (self.pos + 0.5 * push.sum(1)).clamp(0.5, c.size - 0.5)

        # --- eat
        e_before = self.energy.clone()
        want = a[:, 2] > 0
        _, pd, pi = self._nearest(self.pos, self.plants)
        can = want & (pd < c.eat_radius)
        gain = torch.zeros(self.n)
        if can.any():
            counts = torch.bincount(pi[can], minlength=self.plants.shape[0]).float()
            gain[can] = c.plant_energy / counts[pi[can]]
            keep = torch.ones(self.plants.shape[0], dtype=torch.bool)
            keep[pi[can]] = False
            self.plants = self.plants[keep]
            self._win_eaten += int(can.sum())
        self.eaten += can.float()

        # --- metabolism, ageing, health
        cost = (c.base_cost * (1 + self.age / c.max_age)
                + c.move_cost * (speed / c.max_speed) ** 2 + c.eat_cost * want.float())
        self.energy = (self.energy - cost + gain).clamp(max=c.max_energy)
        starving = self.energy <= 0
        self.energy = self.energy.clamp(min=0)
        self.health = (self.health - 1.0 * starving.float() - 2.0 * bumped.float()
                       + 0.1 * (self.energy > 30).float()).clamp(max=100)
        self.age += 1

        # --- individual learning (lifetime only, not inherited)
        reward = self.energy - e_before
        self._win_reward += float(reward.sum())
        if c.learning:
            adv = (reward - self.baseline) / c.plant_energy
            self.baseline = 0.95 * self.baseline + 0.05 * reward
            self.trace = c.trace_decay * self.trace + grad
            self.learned = (self.learned + c.lr * adv[:, None] * self.trace).clamp(-2, 2)
        self._win_org_steps += self.n

        # --- death
        alive = (self.health > 0) & (self.age < c.max_age)
        self.deaths += int((~alive).sum())
        self._keep(alive)

        # --- reproduction (asexual, mutated genome, fresh learned delta)
        ready = (self.energy > c.repro_energy) & (self.age > c.repro_min_age)
        idx = ready.nonzero().flatten()[: max(0, c.max_pop - self.n)]
        if len(idx):
            k = len(idx)
            child_e = self.energy[idx] * 0.4
            self.energy[idx] *= 0.5
            z = torch.zeros(k)
            self._append(
                pos=(self.pos[idx] + self._randn(k, 2)).clamp(0.5, c.size - 0.5),
                ang=2 * math.pi * self._rand(k), energy=child_e, health=z + 100,
                age=z.clone(), hue=(self.hue[idx] + 0.03 * self._randn(k)) % 1.0,
                gen=self.gen[idx] + 1,
                genome=self.genome[idx] + c.mutation * self._randn(k, N_PARAMS),
                learned=torch.zeros(k, N_PARAMS), trace=torch.zeros(k, N_PARAMS),
                baseline=z.clone(), eaten=z.clone())
            self.births += k

        if self.n < c.min_pop:
            self.respawns += c.min_pop - self.n
            self._spawn_random(c.min_pop - self.n)

        if self.t % 50 == 0:
            self._record()

    # ------------------------------------------------------------------ stats
    def _record(self):
        steps = max(1, self._win_org_steps)
        self.history.append({
            "t": self.t, "pop": self.n, "plants": int(self.plants.shape[0]),
            "food": round(1000 * self._win_eaten / steps, 2),
            "gen": round(float(self.gen.mean()), 2) if self.n else 0,
            "learned": round(float(self.learned.abs().mean()), 4) if self.n else 0,
        })
        self.history = self.history[-400:]
        self._win_eaten = self._win_org_steps = 0
        self._win_reward = 0.0

    def stats(self) -> dict:
        n = self.n
        return {
            "t": self.t, "pop": n, "plants": int(self.plants.shape[0]),
            "births": self.births, "deaths": self.deaths, "respawns": self.respawns,
            "gen_max": int(self.gen.max()) if n else 0,
            "gen_avg": round(float(self.gen.mean()), 1) if n else 0,
            "energy_avg": round(float(self.energy.mean()), 1) if n else 0,
            "age_avg": round(float(self.age.mean()), 0) if n else 0,
            "learned_avg": round(float(self.learned.abs().mean()), 4) if n else 0,
            "food_rate": self.history[-1]["food"] if self.history else 0,
            "params": N_PARAMS, "learning": self.cfg.learning, "mutation": self.cfg.mutation,
        }

    def snapshot(self) -> dict:
        c = self.cfg
        orgs = torch.stack([self.pos[:, 0], self.pos[:, 1], self.ang,
                            self.energy / c.max_energy, self.hue], 1)
        return {"type": "frame", "orgs": orgs.round(decimals=2).flatten().tolist(),
                "plants": self.plants.round(decimals=1).flatten().tolist(),
                "stats": self.stats(), "hist": self.history[-1] if self.history else None}

    def init_message(self) -> dict:
        return {"type": "init", "size": self.cfg.size, "rocks": self.rocks.tolist(),
                "history": self.history, "config": asdict(self.cfg)}
