import {
  MAX_AGE,
  MIN_POP,
  MAX_POP,
  MAX_PLANTS,
  MAX_ENERGY,
  MAX_MUTATION,
  ROCKS,
  PATCHES,
  SIZE,
  TAU,
  SAMPLE_INTERVAL,
  HISTORY_LIMIT,
} from '../simulation/rules.js';
import { PARAMS } from '../simulation/brain.js';
import { ARCHIVE_LIMIT } from '../simulation/ancestry.js';
import { MAX_ILLNESS } from '../simulation/illness.js';
import { DIETS, TRAITS, MIN_TRAIT, MAX_TRAIT, NEUTRAL, capacity } from '../simulation/traits.js';
import { EVENT_LIMIT, EVENTS, startTracking, newRuns } from '../simulation/records.js';
import { SPEEDS } from '../playback.js';
import { check, integer, number, list } from './validate.js';
import { checkSpecies } from './species.js';
import { startSpecies } from '../simulation/species.js';

const format = 'artificial-life/4';
export const pack = (world) => ({ format, world });

const point = (p) => number(p?.x, 0, SIZE) && number(p?.y, 0, SIZE);

function checkSettings(world) {
  for (const key of ['t', 'nextId', 'births', 'deaths', 'respawns', 'orgSteps', 'eaten']) {
    check(integer(world[key]));
  }
  check(integer(world.seed, 0, 0xffffffff) && integer(world.rng, 0, 0xffffffff));
  check(integer(world.count, MIN_POP, MAX_POP) && SPEEDS.includes(world.speed));
  check(typeof world.paused === 'boolean' && typeof world.learning === 'boolean');
  check(number(world.foodRate, 0, 1000) && number(world.mutation, 0, MAX_MUTATION));
}

function checkTerrain({ rocks, patches, plants }) {
  check(list(rocks, ROCKS) && list(patches, PATCHES) && list(plants, 0, MAX_PLANTS));
  for (const entry of [...rocks, ...patches]) {
    check(list(entry, 3) && entry.every((value) => number(value, 0, SIZE)) && entry[2] <= 7);
  }
  check(plants.every(point));
}

function checkHistory({ history, earlier, t }) {
  check(list(earlier, 0, HISTORY_LIMIT - 1));
  check(list(history, 1, HISTORY_LIMIT));
  let last = -1;
  for (const sample of earlier.concat(history)) {
    check(integer(sample?.t, last + 1, t));
    check(integer(sample.gen_max, 0, sample.t) && number(sample.gen, 0, sample.gen_max));
    if (sample.pop !== undefined || sample.living !== undefined || sample.diversity !== undefined) {
      check(integer(sample.pop, 0, MAX_POP) && integer(sample.living, 0, sample.pop));
      check(integer(sample.diversity, 0, 100));
    }
    last = sample.t;
  }
  check(last === t - (t % SAMPLE_INTERVAL));
}

function checkTraits(body) {
  check(body.parent === null || integer(body.parent, 1, body.id - 1));
  checkGenomeTraits(body.traits);
}

function checkGenomeTraits(traits) {
  check(number(traits?.diet, 0, 1));
  for (const key of TRAITS) check(number(traits[key], MIN_TRAIT, MAX_TRAIT));
}

function checkPopulation({ organisms, nextId, t, allowExtinction, paused }) {
  check(list(organisms, 0, MAX_POP));
  check(organisms.length > 0 || (allowExtinction && paused));
  const ids = new Set();
  for (const body of organisms) {
    check(integer(body?.id, 1, nextId - 1) && !ids.has(body.id));
    ids.add(body.id);
    check(point(body) && number(body.angle, 0, TAU) && number(body.hue, 0, 1));
    checkTraits(body);
    check(integer(body.illness, 0, MAX_ILLNESS));
    check(number(body.energy, 0, capacity(body.traits)) && number(body.health, 0, 100));
    check(number(body.baseline, -MAX_ENERGY, MAX_ENERGY));
    check(integer(body.age, 0, MAX_AGE - 1) && integer(body.gen, 0, t));
    for (const vector of [body.genome, body.trace, body.learned]) {
      check(list(vector, PARAMS) && vector.every((n) => number(n, -1e8, 1e8)));
    }
  }
}

function checkArchive(world) {
  check(typeof world.allowExtinction === 'boolean' && integer(world.bites) && integer(world.cases));
  check(list(world.archive, world.organisms.length ? 0 : 1, ARCHIVE_LIMIT));
  const ids = new Set(world.organisms.map((body) => body.id));
  for (const node of world.archive) {
    checkIdentity(node, world);
    checkTraits(node);
    check(!ids.has(node.id) && integer(node.founder, 1, node.id));
    check(integer(node.offspring, 0, MAX_AGE));
    check(integer(node.born, 0, world.t) && integer(node.died, node.born, world.t));
    ids.add(node.id);
  }
}

// Older saves contain living organisms and periodic samples, but no birth log.
function knownPeak({ organisms, history, t }) {
  let peak = null;
  for (const { id, age, gen, hue } of organisms) {
    if (gen > (peak?.gen ?? 0)) peak = { id, gen, hue, t: t - age, inferred: true };
  }
  for (const sample of history) {
    const higher = sample.gen_max > (peak?.gen ?? 0);
    if (higher || (sample.gen_max === peak?.gen && sample.t < peak.t)) {
      peak = { id: null, gen: sample.gen_max, t: sample.t, inferred: true };
    }
  }
  return peak;
}

function checkRecord(world) {
  const peak = knownPeak(world);
  if (world.record === undefined) world.record = peak;
  const { record, nextId, t, organisms } = world;
  if (record === null) return check(!peak);
  check(integer(record.gen, peak?.gen ?? 1, t) && integer(record.t, record.gen, t));
  if (record.gen === peak?.gen) check(record.t <= peak.t);
  if (record.id === null) return check(record.inferred === true);
  check(integer(record.id, 1, nextId - 1) && number(record.hue, 0, 1));
  const body = organisms.find((b) => b.id === record.id);
  if (body) check(body.gen === record.gen && body.hue === record.hue && t - body.age === record.t);
}

function checkIdentity(item, world) {
  check(integer(item?.id, 1, world.nextId - 1));
  check(integer(item.gen, 0, world.t) && number(item.hue, 0, 1));
}

function checkFamilies(world) {
  check(world.families && typeof world.families === 'object' && !Array.isArray(world.families));
  const living = new Map();
  for (const body of world.organisms) {
    check(integer(body.founder, 1, body.id));
    check(integer(body.offspring, 0, MAX_AGE) && number(body.food, 0, MAX_AGE));
    living.set(body.founder, (living.get(body.founder) ?? 0) + 1);
  }
  check(Object.keys(world.families).length === living.size);
  for (const [id, count] of living) {
    const family = world.families[id];
    checkIdentity(family, world);
    check(family.id === id && family.living === count);
    check(integer(family.descendants, count - 1, world.births));
  }
}

function checkTracking(world) {
  if (world.records === undefined) startTracking(world);
  const { records, t } = world;
  for (const group of DIETS) {
    const run = world.runs[group];
    check(integer(run?.best, 0, t) && integer(run.current, 0, run.best));
  }
  check(integer(records.since, 0, t));
  for (const key of ['high', 'low']) {
    check(integer(records[key]?.value, 0, MAX_POP));
    check(integer(records[key].t, records.since, t));
  }
  check(integer(world.organisms.length, records.low.value, records.high.value));
  for (const key of ['oldest', 'offspring', 'food', 'family']) {
    const item = records[key];
    if (item === undefined) continue;
    checkIdentity(item, world);
    check(integer(item.t, records.since, t));
    if (key === 'food') check(number(item.value, 0, MAX_AGE));
    else check(integer(item.value, 1, key === 'family' ? world.births : MAX_AGE));
  }
  checkFamilies(world);
  checkTimeline(world);
}

function checkTimeline(world) {
  const { records, timeline, t } = world;
  check(list(timeline, 1, EVENT_LIMIT));
  let last = records.since;
  for (const event of timeline) {
    check(EVENTS.includes(event?.type) && integer(event.t, last, t));
    check(integer(event.value, 1));
    if (event.type === 'split' || event.type === 'lostSpecies') {
      check(event.value <= world.species.total);
      check(event.type === 'split' ? integer(event.id, 1, event.value - 1) : event.id === null);
      last = event.t;
      continue;
    }
    const hasHolder = [
      'generation',
      'extinct',
      'lifespan',
      'hunt',
      'predator',
      'omnivore',
      'illness',
    ].includes(event.type);
    check(hasHolder ? integer(event.id, 1, world.nextId - 1) : event.id === null);
    last = event.t;
  }
}

function upgradeFounders(world) {
  check(list(world.organisms, MIN_POP, MAX_POP));
  world.allowExtinction = false;
  world.archive = [];
  world.bites = 0;
  for (const body of world.organisms) {
    body.parent = null;
    body.traits = { ...NEUTRAL };
  }
}

function upgrade(world, version) {
  if (version === 'artificial-life/1') upgradeFounders(world);
  check(list(world.archive, 0, ARCHIVE_LIMIT) && list(world.organisms, 0, MAX_POP));
  world.cases = 0;
  world.runs = newRuns();
  for (const body of world.organisms) body.illness = 0;
  for (const body of [...world.organisms, ...world.archive]) body.traits.resistance = 1;
}

export function unpack(data) {
  check(
    [format, 'artificial-life/1', 'artificial-life/2', 'artificial-life/3'].includes(data?.format) &&
      data.world,
  );
  checkSettings(data.world);
  if (data.format !== format) {
    if (data.format !== 'artificial-life/3') upgrade(data.world, data.format);
    data.world.earlier = [];
  }
  checkTerrain(data.world);
  checkHistory(data.world);
  checkPopulation(data.world);
  checkArchive(data.world);
  checkRecord(data.world);
  if (data.format !== format) startSpecies(data.world);
  checkSpecies(data.world, checkGenomeTraits);
  checkTracking(data.world);
  return data.world;
}
