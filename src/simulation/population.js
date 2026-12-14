import { PARAMS, learn } from './brain.js';
import { gaussian, uniform } from './random.js';
import { avoidRocks } from './terrain.js';
import {
  TAU,
  MIN_POP,
  MAX_POP,
  MIN_AGE,
  MAX_AGE,
  MAX_ENERGY,
  PLANT_ENERGY,
  bound,
  clamp,
} from './rules.js';

function inherit(world, parent) {
  const genome = Array(PARAMS);
  for (let i = 0; i < PARAMS; i++) {
    genome[i] = parent ? parent.genome[i] + world.mutation * gaussian(world) : 0.5 * gaussian(world);
  }
  return genome;
}

export function spawn(world, parent) {
  const body = {
    id: world.nextId++,
    age: 0,
    health: 100,
    angle: TAU * uniform(world),
    x: parent ? bound(parent.x + gaussian(world)) : 3 + 94 * uniform(world),
    y: parent ? bound(parent.y + gaussian(world)) : 3 + 94 * uniform(world),
    energy: parent ? 0.4 * parent.energy : 60,
    hue: parent ? (parent.hue + 0.03 * gaussian(world) + 1) % 1 : uniform(world),
    gen: parent ? parent.gen + 1 : 0,
    genome: inherit(world, parent),
    learned: Array(PARAMS).fill(0),
    trace: Array(PARAMS).fill(0),
    baseline: 0,
  };
  if (!parent) avoidRocks(body, world.rocks);
  if (body.gen > (world.record?.gen ?? 0)) {
    world.record = { id: body.id, gen: body.gen, t: world.t, hue: body.hue };
  }
  world.organisms.push(body);
}

export function metabolize(world, body, move, eaters) {
  const before = body.energy;
  const cost =
    0.06 * (1 + body.age / MAX_AGE) + 0.12 * ((move.speed + 1) / 2) ** 2 + (move.eat ? 0.03 : 0);
  const gain = move.food ? PLANT_ENERGY / eaters.get(move.food) : 0;
  if (gain) world.eaten++;
  body.energy = clamp(before - cost + gain, 0, MAX_ENERGY);
  const starvation = body.energy === 0 ? 1 : 0;
  const recovery = body.energy > 30 ? 0.1 : 0;
  body.health = Math.min(100, body.health - starvation - (move.hit ? 2 : 0) + recovery);
  body.age++;
  if (world.learning) learn(body, body.energy - before);
}

export function updatePopulation(world) {
  const previous = world.organisms;
  world.organisms = previous.filter((body) => body.health > 0 && body.age < MAX_AGE);
  world.deaths += previous.length - world.organisms.length;
  const survivors = world.organisms.length;
  for (let i = 0; i < survivors && world.organisms.length < MAX_POP; i++) {
    const parent = world.organisms[i];
    if (parent.energy <= 90 || parent.age <= MIN_AGE) continue;
    spawn(world, parent);
    parent.energy *= 0.5;
    world.births++;
  }
  while (world.organisms.length < MIN_POP) {
    spawn(world);
    world.respawns++;
  }
}
