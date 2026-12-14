import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorld, step } from '../src/simulation/world.js';
import { snapshot } from '../src/simulation/snapshot.js';
import { MAX_AGE, MIN_AGE } from '../src/simulation/rules.js';
import { pack, unpack } from '../src/storage/format.js';

const advance = (w, n) => {
  for (let i = 0; i < n; i++) step(w);
};

test('only the genome passes to a newborn, and survivor IDs stay stable', () => {
  const w = createWorld(7, 10);
  w.mutation = 0;
  const [dying, parent] = w.organisms;
  dying.age = MAX_AGE - 1;
  parent.age = MIN_AGE;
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
