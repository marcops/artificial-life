import assert from 'node:assert/strict';
import test from 'node:test';
import { maturity } from '../src/simulation/traits.js';
import { createWorld, step } from '../src/simulation/world.js';
import { EVENT_LIMIT } from '../src/simulation/records.js';
import { MAX_AGE } from '../src/simulation/rules.js';
import { pack, unpack } from '../src/storage/format.js';

function reproduce(world, parent) {
  Object.assign(parent, { energy: 120, age: maturity(parent.traits) });
  step(world);
  return world.organisms.at(-1);
}

test('direct offspring and total family descendants count different births', () => {
  const w = createWorld(1, 10);
  const founder = w.organisms[0];
  const child = reproduce(w, founder);
  const grandchild = reproduce(w, child);
  assert.equal(grandchild.founder, founder.id);
  assert.equal(w.records.offspring.id, founder.id);
  assert.equal(w.records.offspring.value, 1);
  assert.equal(w.records.family.value, 2);
  assert.equal(w.records.high.value, 12);
  for (const body of [founder, child, grandchild]) body.age = MAX_AGE - 1;
  step(w);
  assert.equal(w.families[founder.id], undefined);
  assert.equal(w.records.family.id, founder.id);
  assert.equal(w.records.oldest.value, MAX_AGE);
  assert.equal(w.records.low.value, 10);
  assert.ok(w.timeline.some((e) => e.type === 'extinct' && e.id === founder.id && e.value === 2));
  assert.deepEqual(unpack(JSON.parse(JSON.stringify(pack(w)))), w);
});

test('the timeline stays bounded when cohorts repeatedly die out', () => {
  const w = createWorld(2, 10);
  for (let i = 0; i < EVENT_LIMIT + 2; i++) {
    for (const body of w.organisms) body.age = MAX_AGE - 1;
    step(w);
  }
  assert.equal(w.timeline.length, EVENT_LIMIT);
  assert.equal(w.timeline.at(-1).t, w.t);
  assert.equal(w.timeline.at(-1).type, 'newcomers');
  assert.equal(Object.keys(w.families).length, w.organisms.length);
  assert.equal(w.records.oldest.t, 1);
});

test('older saves start tracking from living organisms without inventing ancestry', () => {
  const w = createWorld(3, 10);
  const child = reproduce(w, w.organisms[0]);
  delete w.records;
  delete w.timeline;
  delete w.families;
  unpack(pack(w));
  assert.equal(w.records.since, w.t);
  assert.equal(child.founder, child.id);
  assert.equal(w.records.offspring, undefined);
  assert.equal(w.record.id, child.id);
  assert.equal(w.timeline[0].type, 'resume');
  assert.deepEqual(unpack(JSON.parse(JSON.stringify(pack(w)))), w);
});

test('reject invalid family links, future records and unknown timeline events', () => {
  const w = createWorld(4, 10);
  assert.throws(() => unpack(pack({ ...w, families: {} })));
  assert.throws(() => unpack(pack({ ...w, timeline: [{ type: 'unknown', t: 0, value: 1, id: null }] })));
  w.records.high.t++;
  assert.throws(() => unpack(pack(w)));
});
