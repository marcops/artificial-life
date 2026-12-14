import { MIN_TRAIT, MAX_TRAIT, TRAITS } from './traits.js';

export const EXTINCT_LIMIT = 256;
const GROUPS = 4;
export const DIMENSIONS = TRAITS.length + 1 + GROUPS;
const LIMIT = DIMENSIONS * 0.28 ** 2;
const fingerprints = new WeakMap();

// Only inherited values enter the classifier. They stay fixed for a lifetime.
function fingerprint(body) {
  if (fingerprints.has(body)) return fingerprints.get(body);
  const genes = TRAITS.map((key) => (body.traits[key] - MIN_TRAIT) / (MAX_TRAIT - MIN_TRAIT));
  genes.push(body.traits.diet);
  const sums = Array(GROUPS).fill(0);
  for (let i = 0; i < body.genome.length; i++) sums[i % GROUPS] += body.genome[i];
  const scale = Math.sqrt(body.genome.length / GROUPS);
  for (const sum of sums) genes.push((1 + Math.tanh(sum / scale)) / 2);
  fingerprints.set(body, genes);
  return genes;
}

function distance(a, b) {
  let sum = 0;
  for (let i = 0; i < DIMENSIONS; i++) sum += (a[i] - b[i]) ** 2;
  return sum;
}

function match(living, genes, parent) {
  if (parent && distance(genes, parent.genes) <= LIMIT) return parent;
  let best = null,
    min = LIMIT;
  for (const node of Object.values(living)) {
    const d = distance(genes, node.genes);
    if (d <= min) {
      best = node;
      min = d;
    }
  }
  return best;
}

export function assignSpecies({ species, t }, body, parent) {
  const genes = fingerprint(body);
  const origin = species.living[parent?.species];
  const node = match(species.living, genes, origin);
  if (node) {
    body.species = node.id;
    node.peak = Math.max(node.peak, ++node.count);
    return false;
  }
  const id = ++species.total;
  body.species = id;
  species.living[id] = {
    id,
    parent: origin?.id ?? null,
    founder: body.id,
    born: t,
    died: null,
    peak: 1,
    count: 1,
    genes,
    traits: body.traits,
  };
  return true;
}

export function startSpecies(world) {
  world.species = { since: world.t, total: 0, living: {}, extinct: [] };
  for (const body of world.organisms) assignSpecies(world, body);
}

export function loseMember({ species, t }, body) {
  const group = species.living[body.species];
  if (--group.count) return false;
  group.died = t;
  delete group.genes;
  delete species.living[group.id];
  species.extinct.push(group);
  if (species.extinct.length > EXTINCT_LIMIT) species.extinct.shift();
  return true;
}

// RMS spread, scaled to 100% for equal groups at opposite extremes on every axis.
function diversity(organisms) {
  if (organisms.length < 2) return 0;
  const sums = Array(DIMENSIONS).fill(0);
  let squares = 0;
  for (const body of organisms) {
    const genes = fingerprint(body);
    for (let i = 0; i < DIMENSIONS; i++) {
      sums[i] += genes[i];
      squares += genes[i] ** 2;
    }
  }
  const n = organisms.length;
  const variance = squares / n - sums.reduce((total, x) => total + (x / n) ** 2, 0);
  return Math.round(200 * Math.sqrt(Math.max(0, variance) / DIMENSIONS));
}

const summaries = new WeakMap();

export function biodiversity({ species, organisms, nextId }) {
  const previous = summaries.get(species);
  if (previous?.nextId === nextId && previous.size === organisms.length) return previous.summary;
  const groups = Object.values(species.living);
  let leader;
  for (const group of groups) {
    if (!leader || group.count > leader.count) leader = group;
  }
  const summary = {
    living: groups.length,
    extinct: species.total - groups.length,
    dominant: leader?.id ?? null,
    count: leader?.count ?? 0,
    diversity: diversity(organisms),
    since: species.since,
  };
  summaries.set(species, { nextId, size: organisms.length, summary });
  return summary;
}

export function speciesTree({ species }) {
  const active = Object.values(species.living).map((group) => {
    const node = { ...group };
    delete node.genes;
    return node;
  });
  return active.sort((a, b) => b.count - a.count).concat(species.extinct.slice().reverse());
}
