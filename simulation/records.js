import { loseMember } from './species.js';
import { MAX_AGE } from './rules.js';
import { remember } from './ancestry.js';
import { DIETS, diet, hunter, omnivore } from './traits.js';

export const EVENT_LIMIT = 32;
export const EVENTS = [
  'start',
  'resume',
  'generation',
  'births',
  'extinct',
  'lifespan',
  'newcomers',
  'hunt',
  'predator',
  'omnivore',
  'cold',
  'heat',
  'illness',
  'grazerGone',
  'omnivoreGone',
  'predatorGone',
  'drought',
  'bloom',
  'shortage',
  'split',
  'lostSpecies',
  'end',
];

export function milestone(world, type, value, id = null) {
  world.timeline.push({ type, t: world.t, value, id });
  if (world.timeline.length > EVENT_LIMIT) world.timeline.shift();
}

export function newRuns() {
  return Object.fromEntries(DIETS.map((group) => [group, { current: 0, best: 0 }]));
}

function trackRuns(world) {
  for (const group of DIETS) {
    const run = world.runs[group];
    if (world.organisms.some((body) => diet(body.traits) === group)) {
      run.current++;
      run.best = Math.max(run.best, run.current);
    } else if (run.current) {
      milestone(world, group.toLowerCase() + 'Gone', run.current);
      run.current = 0;
    }
  }
}

function identity({ id, hue, gen }) {
  return { id, hue, gen };
}

function improve(world, key, body, value) {
  if (value <= (world.records[key]?.value ?? 0)) return;
  world.records[key] = { ...identity(body), value, t: world.t };
}

export function startTracking(world) {
  const size = world.organisms.length || world.count;
  const initial = { value: size, t: world.t };
  world.records = { since: world.t, high: initial, low: initial };
  world.families = {};
  world.timeline = [];
  milestone(world, world.t ? 'resume' : 'start', size);
  for (const body of world.organisms) {
    register(world, body);
    improve(world, 'oldest', body, body.age);
  }
}

export function register(world, body, parent) {
  body.offspring = 0;
  body.food = 0;
  body.founder = parent?.founder ?? body.id;
  if (!parent) {
    world.families[body.id] = { ...identity(body), living: 1, descendants: 0 };
    return;
  }
  const family = world.families[body.founder];
  if (hunter(body.traits) && !hunter(parent.traits)) milestone(world, 'predator', parent.id, body.id);
  if (omnivore(body.traits) && !omnivore(parent.traits)) {
    milestone(world, 'omnivore', parent.id, body.id);
  }
  family.living++;
  improve(world, 'family', family, ++family.descendants);
  improve(world, 'offspring', parent, ++parent.offspring);
  world.births++;
  if (world.births === 100 || world.births % 1000 === 0) milestone(world, 'births', world.births);
  if (body.gen > (world.record?.gen ?? 0)) {
    world.record = { ...identity(body), t: world.t };
    milestone(world, 'generation', body.gen, body.id);
  }
}

export function trackLife(world, body, food) {
  if (food) {
    body.food += food;
    improve(world, 'food', body, body.food);
  }
  if (body.age <= (world.records.oldest?.value ?? 0)) return;
  improve(world, 'oldest', body, body.age);
  if (body.age === MAX_AGE) milestone(world, 'lifespan', MAX_AGE, body.id);
}

export function survives(world, body) {
  if (body.health > 0 && body.age < MAX_AGE) return true;
  remember(world, body);
  if (loseMember(world, body)) milestone(world, 'lostSpecies', body.species);
  const family = world.families[body.founder];
  if (--family.living === 0) {
    if (family.descendants) milestone(world, 'extinct', family.descendants, family.id);
    delete world.families[body.founder];
  }
  return false;
}

export function trackPopulation(world, newcomers) {
  trackRuns(world);
  const { records, t } = world;
  const value = world.organisms.length;
  if (value > records.high.value) records.high = { value, t };
  if (value < records.low.value) records.low = { value, t };
  if (newcomers) milestone(world, 'newcomers', newcomers);
}
