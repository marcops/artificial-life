# Artificial Life V1

A small natural ecosystem in which 100 organisms move, eat, age, reproduce and evolve, each controlled by its own tiny neural network. Learning is hybrid. **Genetic evolution** acts across generations, and **individual learning** acts during each organism's life.

V1 aims for a complete cycle that you can watch from start to finish. It does not try to simulate all of biology.

```
Python (simulation engine) ──► PyTorch (batched neural controllers) ──► WebSocket ──► Three.js (live view + controls)
```

## Run it

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python server.py              # open http://localhost:8765
```

Options: `--organisms 200`, `--seed 3`, `--port 9000`.

Headless comparison with and without individual learning:

```bash
python bench.py --steps 6000
```

## The brain: 115 parameters

Each organism has a multilayer perceptron (MLP) with **10 inputs → 8 hidden (tanh) → 3 outputs (tanh)**, which comes to **115 weights**. All networks run together as one batched PyTorch call (`torch.bmm`), so 100 organisms cost about the same as one.

| Inputs (10) | Outputs (3) |
|---|---|
| nearest plant: sin, cos (relative angle), closeness | turn |
| nearest organism: sin, cos, closeness | speed |
| nearest obstacle (rock or wall): sin, cos, closeness | eat (> 0 = try to eat) |
| own energy | |

The policy is stochastic: Gaussian noise (σ = 0.3) is added to each output. The noise lets the organisms explore.

## Two separate learning mechanisms

The actual weights are `genome + learned`.

- **Genome (evolution).** These are inherited. A child receives its parent's genome plus small Gaussian mutations. Only selection changes it: the organisms that gather enough energy reproduce.
- **Learned (individual learning).** This is a per-life delta that starts at **zero** at birth. It is trained online by REINFORCE with eligibility traces. The reward is the organism's own change in energy (eating is positive; moving, trying to eat and ageing cost energy). Nobody labels anything: each organism learns from its own experience alone.

The learned delta is **not inherited** in V1. This keeps what was learned within one life apart from what was selected across generations, so you can compare the two. Untick *Individual learning* in the UI to run on evolution alone, or run `bench.py`.

## World rules

- Each organism has energy, health, age, a genome and a lineage colour (hue, inherited with drift).
- Plants grow in 5 fertile regions. Each region's growth rate rises and falls with its own season, so food moves around the map. A few plants appear anywhere.
- Eating near a plant gives energy, shared if several organisms eat it at once. Moving, trying to eat and ageing cost energy.
- An organism with no energy loses health. Hitting a rock also costs health. An organism dies when its health runs out or when it reaches its maximum age.
- An organism with enough energy and age reproduces asexually and splits its energy with the child.
- If the population falls below 10, random organisms are added (shown as *Random respawns*).

All the numbers are in `Config` in `sim.py`.

## Files

| File | Role |
|---|---|
| `sim.py` | world, sensors, batched networks, learning, evolution, stats |
| `server.py` | runs the simulation and streams frames over WebSocket; serves `web/` |
| `web/` | Three.js view: organisms (cones coloured by lineage, sized by energy), plants, rocks, live stats, chart and controls |
| `bench.py` | headless run, learning off vs on |

## Controls

Speed (simulation steps per frame), mutation strength, individual learning on/off, number of organisms on reset, pause and reset. Drag to orbit the view and scroll to zoom.
