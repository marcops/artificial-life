import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step } from '../src/simulation/world.js';
import {
  EXTINCT_LIMIT,
  startSpecies,
  assignSpecies,
  loseMember,
  biodiversity,
  speciesTree,
} from '../src/simulation/species.js';
import { NEUTRAL } from '../src/simulation/traits.js';
import { MAX_AGE } from '../src/simulation/rules.js';
import { pack, unpack } from '../src/storage/format.js';

const restore = (world) => unpack(JSON.parse(JSON.stringify(pack(world))));

function organism(id, value) {
  const traits = Object.fromEntries(Object.keys(NEUTRAL).map((key) => [key, value]));
  traits.diet = 1;
  return { id, traits, genome: Array(115).fill(0) };
}

test('small changes accumulate across generations, even with a shared diet', () => {
  const root = organism(1, 0.7);
  const world = { organisms: [root], t: 0, nextId: 2 };
  startSpecies(world);
  const child = organism(2, 0.9),
    grandchild = organism(3, 1.1);
  child.learned = Array(115).fill(100);
  assert.equal(assignSpecies(world, child, root), false);
  assert.equal(child.species, root.species);
  world.t = 400;
  assert.equal(assignSpecies(world, grandchild, child), true);
  assert.notEqual(grandchild.species, child.species);
  const sibling = organism(4, 1.1);
  assert.equal(assignSpecies(world, sibling, child), false);
  assert.equal(sibling.species, grandchild.species);
  const branch = world.species.living[grandchild.species];
  assert.equal(branch.parent, root.species);
  assert.equal(branch.born, 400);
  assert.equal(loseMember(world, grandchild), false);
  assert.equal(loseMember(world, sibling), true);
  assert.equal(branch.died, 400);
  assert.equal(branch.peak, 2);
  assert.equal(assignSpecies(world, organism(5, 1.1), child), true);
  assert.equal(world.species.total, 3);
  assert.ok(speciesTree(world).every((node) => !('genes' in node)));
});

test('diversity ignores learning and responds to inherited network differences', () => {
  const a = organism(1, 1),
    b = organism(2, 1);
  const world = { organisms: [a, b], t: 0, nextId: 3 };
  b.learned = Array(115).fill(-100);
  startSpecies(world);
  assert.equal(biodiversity(world).diversity, 0);
  const c = organism(3, 1);
  c.genome.fill(2);
  world.organisms.push(c);
  world.nextId++;
  assert.equal(assignSpecies(world, c, b), true);
  assert.ok(biodiversity(world).diversity > 0);
  assert.equal(biodiversity(world).dominant, a.species);
});

test('zero mutation copies species and branching records survive a reload', () => {
  const world = createWorld(1, 10);
  world.mutation = 0;
  const [parent] = world.organisms;
  Object.assign(parent, { energy: 110, age: 250 });
  step(world);
  assert.equal(world.organisms.at(-1).species, parent.species);
  world.mutation = 0.3;
  for (const body of world.organisms) Object.assign(body, { energy: 100, age: 250 });
  step(world);
  const split = world.timeline.find((item) => item.type === 'split');
  assert.ok(split);
  assert.equal(world.species.living[split.value].parent, split.id);
  assert.deepEqual(restore(world), world);
});

test('pruning extinct species preserves lifetime totals and living memberships', () => {
  const world = createWorld(2, 10);
  while (world.species.extinct.length < EXTINCT_LIMIT) {
    for (const body of world.organisms) body.age = MAX_AGE - 1;
    step(world);
    assert.ok(world.t <= EXTINCT_LIMIT);
  }
  for (const body of world.organisms) body.age = MAX_AGE - 1;
  step(world);
  assert.equal(world.species.extinct.length, EXTINCT_LIMIT);
  assert.ok(biodiversity(world).extinct > EXTINCT_LIMIT);
  assert.ok(world.timeline.some((event) => event.type === 'lostSpecies'));
  assert.deepEqual(restore(world), world);
});

test('version 3 preserves ecology and begins species tracking at the imported step', () => {
  const world = createWorld(1, 10);
  step(world);
  const previous = structuredClone(world);
  delete previous.species;
  delete previous.earlier;
  for (const body of previous.organisms) delete body.species;
  previous.history = [{ t: 0, gen: 0, gen_max: 0 }];
  const migrated = unpack({ format: 'artificial-life/3', world: previous });
  assert.equal(migrated.species.since, 1);
  assert.equal(migrated.history[0].living, undefined);
  assert.deepEqual(migrated.runs, world.runs);
  assert.deepEqual(migrated.organisms, world.organisms);
  assert.equal(migrated.rng, world.rng);
  assert.deepEqual(restore(migrated), migrated);
});

test('reject inconsistent species memberships, lineages and reference genes', () => {
  const world = createWorld(3, 10);
  const group = world.species.living[1];
  group.parent = 1;
  assert.throws(() => restore(world));
  group.parent = null;
  group.count++;
  assert.throws(() => restore(world));
  group.count--;
  group.genes[0] = 3;
  assert.throws(() => restore(world));
});
