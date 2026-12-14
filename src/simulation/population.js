import { PARAMS, learn } from './brain.js';
import { gaussian, uniform } from './random.js';
import { avoidRocks } from './terrain.js';
import { updateIllness } from './illness.js';
import { assignSpecies } from './species.js';
import { milestone, register, survives, trackLife, trackPopulation } from './records.js';
import { capacity, inheritTraits, maturity, upkeep } from './traits.js';
import { TAU, MIN_POP, MAX_POP, PLANT_ENERGY, bound, clamp } from './rules.js';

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
    illness: 0,
    angle: TAU * uniform(world),
    x: parent ? bound(parent.x + gaussian(world)) : 3 + 94 * uniform(world),
    y: parent ? bound(parent.y + gaussian(world)) : 3 + 94 * uniform(world),
    energy: parent ? 0.4 * parent.energy : 60,
    hue: parent ? (parent.hue + 0.03 * gaussian(world) + 1) % 1 : uniform(world),
    gen: parent ? parent.gen + 1 : 0,
    parent: parent?.id ?? null,
    traits: inheritTraits(world, parent?.traits),
    genome: inherit(world, parent),
    learned: Array(PARAMS).fill(0),
    trace: Array(PARAMS).fill(0),
    baseline: 0,
  };
  if (!parent) avoidRocks(body, world.rocks);
  if (assignSpecies(world, body, parent) && parent) {
    milestone(world, 'split', body.species, parent.species);
  }
  register(world, body, parent);
  world.organisms.push(body);
}

export function metabolize(world, body, move, eaters, costFactor = 1) {
  const before = body.energy;
  const cost = upkeep(body, move) * costFactor;
  const gain = move.food ? PLANT_ENERGY / eaters.get(move.food) : 0;
  if (gain) world.eaten++;
  body.energy = clamp(before - cost + gain + (move.meal ?? 0), 0, capacity(body.traits));
  const starvation = body.energy === 0 ? 1 : 0;
  const recovery = body.energy > 30 ? 0.1 : 0;
  const impact = move.hit ? 2 / body.traits.armor : 0;
  const illness = updateIllness(world, body, move);
  body.health = Math.min(100, body.health - starvation - impact - illness + recovery);
  body.age++;
  trackLife(world, body, gain / PLANT_ENERGY);
  if (world.learning) learn(body, body.energy - before);
}

export function updatePopulation(world) {
  const previous = world.organisms;
  world.organisms = previous.filter((body) => survives(world, body));
  world.deaths += previous.length - world.organisms.length;
  const survivors = world.organisms.length;
  for (let i = 0; i < survivors && world.organisms.length < MAX_POP; i++) {
    const parent = world.organisms[i];
    if (parent.energy <= 90 || parent.age <= maturity(parent.traits)) continue;
    spawn(world, parent);
    parent.energy *= 0.5;
  }
  const newcomers = world.allowExtinction ? 0 : Math.max(0, MIN_POP - world.organisms.length);
  for (let i = 0; i < newcomers; i++) {
    spawn(world);
    world.respawns++;
  }
  trackPopulation(world, newcomers);
}
