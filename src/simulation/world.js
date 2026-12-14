import { decide } from './brain.js';
import { startTracking, milestone, newRuns } from './records.js';
import { hunt } from './hunting.js';
import { startEpisode } from './illness.js';
import { climate, CYCLE } from './climate.js';
import { populateTerrain, grow } from './terrain.js';
import { spawn, metabolize, updatePopulation } from './population.js';
import { movePopulation, collectFood } from './movement.js';
import { SAMPLE_INTERVAL, HISTORY_LIMIT, MAX_POP, MIN_POP } from './rules.js';

function initialState(seed, count) {
  if (!Number.isInteger(count) || count < MIN_POP || count > MAX_POP) {
    throw new RangeError('Invalid population');
  }
  return {
    seed,
    rng: seed,
    count,
    t: 0,
    nextId: 1,
    births: 0,
    deaths: 0,
    respawns: 0,
    bites: 0,
    cases: 0,
    runs: newRuns(),
    allowExtinction: false,
    archive: [],
    eaten: 0,
    orgSteps: 0,
    foodRate: 0,
    learning: true,
    mutation: 0.06,
    speed: 1,
    paused: false,
    record: null,
    history: [{ t: 0, gen: 0, gen_max: 0 }],
  };
}

export function createWorld(seed = 1, count = 100) {
  const world = { ...initialState(seed, count), rocks: [], patches: [], plants: [], organisms: [] };
  populateTerrain(world);
  startTracking(world);
  for (let i = 0; i < count; i++) spawn(world);
  return world;
}

function record(world) {
  world.foodRate = (1000 * world.eaten) / world.orgSteps;
  world.eaten = 0;
  world.orgSteps = 0;
  const generations = world.organisms.map((body) => body.gen);
  world.history.push({
    t: world.t,
    gen: generations.reduce((a, b) => a + b, 0) / Math.max(1, generations.length),
    gen_max: Math.max(0, ...generations),
  });
  if (world.history.length > HISTORY_LIMIT) world.history.shift();
}

export function step(world) {
  if (!world.organisms.length) return;
  world.t++;
  const event = climate(world.t);
  if (event && world.t % CYCLE === event.start) milestone(world, event.type, event.duration);
  grow(world, event?.growth);
  startEpisode(world);
  // All organisms sense the same positions before any of them move.
  const moves = world.organisms.map((body) => decide(world, body));
  movePopulation(world, moves, event?.motion);
  hunt(world, moves);
  const eaters = collectFood(world, moves);
  world.organisms.forEach((body, i) => metabolize(world, body, moves[i], eaters, event?.cost));
  world.orgSteps += world.organisms.length;
  updatePopulation(world);
  if (!world.organisms.length) {
    world.paused = true;
    milestone(world, 'end', world.deaths);
  }
  if (world.t % SAMPLE_INTERVAL === 0) record(world);
}
