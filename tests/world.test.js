import assert from 'node:assert/strict';
import test from 'node:test';
import { maturity } from '../src/simulation/traits.js';
import { createWorld, step } from '../src/simulation/world.js';
import { snapshot } from '../src/simulation/snapshot.js';
import { MAX_AGE } from '../src/simulation/rules.js';
import { pack, unpack } from '../src/storage/format.js';

const advance = (w, n) => {
  for (let i = 0; i < n; i++) step(w);
};

test('only the genome passes to a newborn, and survivor IDs stay stable', () => {
  const w = createWorld(7, 10);
  w.mutation = 0;
  const [dying, parent] = w.organisms;
  dying.age = MAX_AGE - 1;
  parent.age = maturity(parent.traits);
  parent.energy = 120;
  step(w);
  const child = w.organisms.at(-1);
  assert.equal(child.id, 11);
  assert.equal(child.gen, 1);
  assert.equal(child.age, 0);
  assert.equal(w.organisms[0].id, parent.id);
  assert.deepEqual(child.genome, parent.genome);
  assert.ok(parent.learned.some((v) => v !== 0));
  assert.ok(child.learned.every((v) => v === 0));
  assert.equal(snapshot(w).stats.gen_max, 1);
});

test('export and import preserve the next steps exactly, including learning and RNG', () => {
  const w = createWorld();
  assert.equal(w.organisms.length, 100);
  advance(w, 423);
  assert.ok(w.births > 0);
  const restored = unpack(JSON.parse(JSON.stringify(pack(w))));
  advance(restored, 80);
  advance(w, 80);
  assert.deepEqual(restored, w);
  assert.equal(w.history.at(-1).t, 500);
});

test('a disabled learner keeps its weights and trace', () => {
  const w = createWorld(1, 10);
  w.learning = false;
  advance(w, 10);
  for (const b of w.organisms) {
    assert.ok(b.learned.every((v) => v === 0));
    assert.ok(b.trace.every((v) => v === 0));
  }
});

test('reject incompatible, malformed and oversized saves', () => {
  const w = createWorld(11, 10);
  assert.throws(() => unpack({ world: w, format: 'other' }));
  for (const patch of [
    { speed: 900 },
    { organisms: Array(401).fill(w.organisms[0]) },
    { history: [] },
    { rng: -1 },
  ]) {
    assert.throws(() => unpack(pack({ ...w, ...patch })));
  }
  w.organisms[1].genome[0] = NaN;
  assert.throws(() => unpack(pack(w)));
});

test('the first birth sets the record, which survives ties, death and saving', () => {
  const w = createWorld(1, 10);
  assert.equal(w.record, null);
  for (const body of w.organisms.slice(0, 2)) {
    Object.assign(body, { age: maturity(body.traits), energy: 120 });
  }
  step(w);
  const [first, second] = w.organisms.slice(-2);
  assert.equal(first.gen, second.gen);
  const record = { id: first.id, gen: 1, t: 1, hue: first.hue };
  assert.deepEqual(w.record, record);
  assert.equal(snapshot(w).stats.recordAlive, true);
  first.health = 0;
  first.energy = 0;
  step(w);
  assert.equal(snapshot(w).stats.recordAlive, false);
  assert.deepEqual(unpack(JSON.parse(JSON.stringify(pack(w)))).record, record);
  Object.assign(second, { age: maturity(second.traits), energy: 120 });
  step(w);
  assert.equal(w.record.gen, 2);
  assert.equal(w.record.t, 3);
  assert.equal(w.record.id, w.organisms.at(-1).id);
});

test('older saves report a known peak without inventing a missing organism', () => {
  const w = createWorld(1, 10);
  advance(w, 200);
  delete w.record;
  const body = w.organisms[0];
  Object.assign(body, { gen: 1, age: 20 });
  assert.equal(unpack(pack(w)).record.inferred, true);
  assert.equal(w.record.id, body.id);
  assert.equal(w.record.t, 180);
  delete w.record;
  w.history.at(-2).gen_max = 2;
  assert.deepEqual(unpack(pack(w)).record, { id: null, gen: 2, t: 150, inferred: true });
  w.record.t = 201;
  assert.throws(() => unpack(pack(w)));
});
