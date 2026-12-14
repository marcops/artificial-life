import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorld, step } from '../src/simulation/world.js';
import { ARCHIVE_LIMIT, familyTree } from '../src/simulation/ancestry.js';
import { climate, CYCLE } from '../src/simulation/climate.js';
import { hunt, nearestPrey, pursue } from '../src/simulation/hunting.js';
import { collectFood } from '../src/simulation/movement.js';
import { grow } from '../src/simulation/terrain.js';
import { MAX_AGE } from '../src/simulation/rules.js';
import { NEUTRAL, capacity, inheritTraits, maturity, pace, upkeep } from '../src/simulation/traits.js';
import { snapshot } from '../src/simulation/snapshot.js';
import { pack, unpack } from '../src/storage/format.js';

const restore = (world) => unpack(JSON.parse(JSON.stringify(pack(world))));

test('traits pass unchanged at zero mutation and affect capacity, upkeep, speed and maturity', () => {
  const w = createWorld(1, 10);
  const parent = w.organisms[0];
  w.mutation = 0;
  assert.deepEqual(inheritTraits(w, parent.traits), parent.traits);
  w.mutation = 0.3;
  assert.notDeepEqual(inheritTraits(w, parent.traits), parent.traits);
  const larger = { ...NEUTRAL, size: 1.2 };
  assert.ok(capacity(larger) > capacity(NEUTRAL));
  const cost = (traits) => upkeep({ age: 0, traits }, { speed: 1 });
  assert.ok(cost(larger) > cost(NEUTRAL));
  assert.ok(cost({ ...NEUTRAL, vision: 1.2 }) > cost(NEUTRAL));
  assert.ok(cost({ ...NEUTRAL, speed: 1.2 }) > cost(NEUTRAL));
  assert.ok(pace({ ...NEUTRAL, armor: 1.2 }) < pace(NEUTRAL));
  assert.ok(maturity({ ...NEUTRAL, metabolism: 0.8 }) > maturity(NEUTRAL));
});

test('predators chase grazers, leave plants alone and transfer a fraction of prey energy', () => {
  const w = createWorld(1, 10);
  const [predator, prey, other] = w.organisms;
  const traits = { ...NEUTRAL, diet: 1 };
  Object.assign(predator, { traits, x: 10, y: 10 });
  Object.assign(other, { traits, x: 10, y: 10 });
  Object.assign(prey, { traits: { ...NEUTRAL, armor: 1.2 }, x: 11, y: 10 });
  assert.equal(nearestPrey(predator, [predator, other, prey], 5), prey);
  const move = { turn: 0, speed: 0, eat: true };
  w.plants = [{ x: 10, y: 10 }];
  assert.equal(collectFood(w, [move]).size, 0);
  pursue(predator, move, prey);
  w.t = 23;
  hunt(w, [move]);
  assert.equal(prey.energy, 50);
  assert.equal(prey.health, 90);
  assert.equal(move.meal, 7.5);
  assert.equal(w.timeline.at(-1).type, 'hunt');
  w.t++;
  hunt(w, [move]);
  assert.equal(w.bites, 1);
});

test('drought, bloom and shortage alter growth, end on schedule and repeat', () => {
  const w = createWorld(2, 10);
  assert.equal(climate(599), undefined);
  assert.ok(climate(600).growth < 1);
  assert.equal(climate(950), undefined);
  assert.ok(climate(1700).growth > 1);
  assert.equal(climate(3000 + CYCLE).growth, 0);
  w.plants = [];
  for (let i = 0; i < 100; i++) grow(w, climate(3000).growth);
  assert.equal(w.plants.length, 0);
  w.t = 599;
  step(w);
  assert.equal(w.timeline.at(-1).type, 'drought');
  assert.equal(snapshot(w).climate.type, 'drought');
});

test('family navigation retains the traits and relationships of deceased parents', () => {
  const w = createWorld(4, 10);
  const parent = w.organisms[0];
  Object.assign(parent, { energy: 110, age: 250 });
  step(w);
  const child = w.organisms.at(-1);
  assert.equal(child.parent, parent.id);
  parent.age = MAX_AGE - 1;
  step(w);
  const nodes = familyTree(restore(w));
  const relative = nodes.find((n) => n.id === child.parent);
  assert.equal(relative.died, w.t);
  assert.deepEqual(relative.traits, parent.traits);
  assert.equal(nodes.find((n) => n.id === child.id).founder, parent.id);
  assert.ok(!('genome' in relative));
});

test('extinction stops time, preserves records and round trips even at a chart boundary', () => {
  const w = createWorld(3, 10);
  w.allowExtinction = true;
  w.t = 49;
  for (const body of w.organisms) body.age = MAX_AGE - 1;
  step(w);
  assert.equal(w.organisms.length, 0);
  assert.equal(w.records.low.value, 0);
  assert.equal(w.timeline.at(-1).type, 'end');
  assert.ok(w.paused);
  assert.equal(snapshot(w).stats.learned_avg, 0);
  assert.deepEqual(w.history.at(-1), { t: 50, gen: 0, gen_max: 0, pop: 0, living: 0, diversity: 0 });
  const saved = restore(w);
  step(saved);
  assert.deepEqual(saved, w);
});

test('legacy saves migrate with neutral traits, invalid traits and ancestry are rejected', () => {
  const world = createWorld(3, 10);
  const w = unpack({ format: 'artificial-life/1', world });
  assert.deepEqual(w.organisms[0].traits, NEUTRAL);
  assert.equal(w.allowExtinction, false);
  assert.throws(() => restore({ ...w, archive: Array(ARCHIVE_LIMIT + 1).fill(null) }));
  w.organisms[0].traits.armor = 0;
  assert.throws(() => restore(w));
  w.organisms[0].traits.armor = 1;
  w.organisms[0].parent = w.organisms[0].id;
  assert.throws(() => restore(w));
});
