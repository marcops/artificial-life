import { PLANT_ENERGY, SIZE, clamp } from './rules.js';
import { hunter, capacity, MAX_TRAIT } from './traits.js';
import { GRID_THRESHOLD, Neighborhood } from './neighborhood.js';
import { huntingTarget, pursue } from './hunting.js';
import { nearest } from './terrain.js';
import { gaussian } from './random.js';

const INPUTS = 10,
  HIDDEN = 8,
  OUTPUTS = 3;
const HIDDEN_BIAS = INPUTS * HIDDEN;
const OUTPUT_WEIGHTS = HIDDEN_BIAS + HIDDEN;
const OUTPUT_BIAS = OUTPUT_WEIGHTS + HIDDEN * OUTPUTS;
export const PARAMS = OUTPUT_BIAS + OUTPUTS;
const RANGE = 15,
  NOISE = 0.3,
  DECAY = 0.9;

// Decisions are synchronous. Reuse scratch space and keep only the action per organism.
const input = new Float64Array(INPUTS);
const hidden = new Float64Array(HIDDEN);
const weights = new Float64Array(PARAMS);
const delta = new Float64Array(OUTPUTS);
const vision = new Neighborhood(RANGE * MAX_TRAIT, 20);

function sense(body, target, offset, range, distance) {
  if (!target || distance >= range) {
    input.fill(0, offset, offset + 3);
    return;
  }
  const dx = target.x - body.x,
    dy = target.y - body.y;
  const angle = Math.atan2(dy, dx) - body.angle;
  input[offset] = Math.sin(angle);
  input[offset + 1] = Math.cos(angle);
  input[offset + 2] = 1 - (distance ?? Math.sqrt(dx * dx + dy * dy)) / range;
}

function closestWall({ x, y }, distance) {
  if (distance === x) return { x: 0, y };
  if (distance === SIZE - x) return { x: SIZE, y };
  return { x, y: distance === y ? 0 : SIZE };
}

function readInputs(world, body, neighbors) {
  const range = RANGE * body.traits.vision;
  const plant = hunter(body.traits) ? null : nearest(body, world.plants, range);
  const prey = huntingTarget(body, neighbors, plant, range);
  sense(body, prey ?? plant, 0, range);
  sense(body, nearest(body, neighbors, range), 3, range);
  let distance = Math.min(range, body.x, SIZE - body.x, body.y, SIZE - body.y);
  let obstacle = closestWall(body, distance);
  for (const [x, y, radius] of world.rocks) {
    const dx = x - body.x;
    const dy = y - body.y;
    if (Math.abs(dx) > distance + radius || Math.abs(dy) > distance + radius) continue;
    const gap = Math.hypot(dx, dy) - radius;
    if (gap < distance) {
      obstacle = { x, y };
      distance = gap;
    }
  }
  sense(body, obstacle, 6, range, Math.max(0, distance));
  input[9] = body.energy / capacity(body.traits);
  return prey;
}

function activateHidden(body, learning) {
  for (let i = 0; i < PARAMS; i++) weights[i] = body.genome[i] + (learning ? body.learned[i] : 0);
  for (let j = 0; j < HIDDEN; j++) {
    let value = weights[HIDDEN_BIAS + j];
    for (let i = 0; i < INPUTS; i++) value += weights[HIDDEN * i + j] * input[i];
    hidden[j] = Math.tanh(value);
  }
}

function sampleOutput(world, k) {
  let value = weights[OUTPUT_BIAS + k];
  for (let j = 0; j < HIDDEN; j++) value += weights[OUTPUT_WEIGHTS + OUTPUTS * j + k] * hidden[j];
  const mean = Math.tanh(value);
  const noise = gaussian(world);
  delta[k] = (noise / NOISE) * (1 - mean * mean);
  return clamp(mean + NOISE * noise, -1, 1);
}

// Backpropagate the Gaussian policy's log probability into eligibility traces.
function updateTrace(trace) {
  for (let k = 0; k < OUTPUTS; k++) trace[OUTPUT_BIAS + k] = DECAY * trace[OUTPUT_BIAS + k] + delta[k];
  for (let j = 0; j < HIDDEN; j++) {
    let gradient = 0;
    for (let k = 0; k < OUTPUTS; k++) {
      const index = OUTPUT_WEIGHTS + OUTPUTS * j + k;
      gradient += weights[index] * delta[k];
      trace[index] = DECAY * trace[index] + hidden[j] * delta[k];
    }
    gradient *= 1 - hidden[j] * hidden[j];
    trace[HIDDEN_BIAS + j] = DECAY * trace[HIDDEN_BIAS + j] + gradient;
    for (let i = 0; i < INPUTS; i++) {
      const index = HIDDEN * i + j;
      trace[index] = DECAY * trace[index] + input[i] * gradient;
    }
  }
}

function decide(world, body, neighbors) {
  const prey = readInputs(world, body, neighbors);
  activateHidden(body, world.learning);
  const turn = sampleOutput(world, 0);
  const speed = sampleOutput(world, 1);
  const eat = sampleOutput(world, 2) > 0;
  if (world.learning) updateTrace(body.trace);
  const move = { turn, speed, eat, hit: false, dx: 0, dy: 0, food: null };
  if (prey) pursue(body, move, prey);
  return move;
}

export function decideAll(world) {
  const bodies = world.organisms;
  if (bodies.length < GRID_THRESHOLD) return bodies.map((body) => decide(world, body, bodies));
  for (const body of bodies) vision.add(body, body);
  const moves = bodies.map((body) => decide(world, body, vision.around(body)));
  vision.clear();
  return moves;
}

export function learn(body, reward) {
  const rate = (0.01 * (reward - body.baseline)) / PLANT_ENERGY;
  body.baseline = 0.95 * body.baseline + 0.05 * reward;
  for (let i = 0; i < PARAMS; i++) {
    body.learned[i] = clamp(body.learned[i] + rate * body.trace[i], -2, 2);
  }
}
