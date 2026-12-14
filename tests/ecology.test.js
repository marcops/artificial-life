import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step } from '../src/simulation/world.js';
import { climate } from '../src/simulation/climate.js';
import { hunt, huntingTarget, pursue } from '../src/simulation/hunting.js';
import { updateIllness } from '../src/simulation/illness.js';
import { collectFood, movePopulation } from '../src/simulation/movement.js';
import { metabolize } from '../src/simulation/population.js';
import { diet, NEUTRAL } from '../src/simulation/traits.js';
import { snapshot } from '../src/simulation/snapshot.js';
import { pack, unpack } from '../src/storage/format.js';

const mixed = { ...NEUTRAL, diet: 0.8 };
const action = () => ({ turn: 0, speed: 0, eat: true, dx: 0, dy: 0 });

test('omnivores can forage and hunt but cannot take both meals at once', () => {
  const w = createWorld(1, 10);
  const [body, prey] = w.organisms;
  Object.assign(body, { x: 10, y: 10, traits: mixed });
  Object.assign(prey, { x: 11, y: 10, traits: NEUTRAL });
  const food = { x: 10, y: 10 };
  w.plants = [food];
  assert.equal(diet(body.traits), 'Omnivore');
  assert.equal(huntingTarget(body, [body, prey], food, 15), null);
  assert.equal(huntingTarget(body, [body, prey], null, 15), prey);
  body.energy = 20;
  const move = action();
  pursue(body, move, huntingTarget(body, [body, prey], food, 15));
  w.t = 23;
  hunt(w, [move]);
  assert.ok(move.meal > 0);
  assert.equal(collectFood(w, [move]).size, 0);
  assert.equal(collectFood(w, [action()]).size, 1);
});

test('cold slows travel and heat increases the cost of the same movement', () => {
  const w = createWorld(1, 10);
  const makeBody = () => ({ ...w.organisms[0], x: 10, y: 10, angle: 0, traits: NEUTRAL });
  const normal = makeBody();
  const cold = makeBody();
  movePopulation({ organisms: [normal], rocks: [] }, [action()]);
  movePopulation({ organisms: [cold], rocks: [] }, [action()], climate(1100).motion);
  assert.ok(cold.x < normal.x);
  const hot = makeBody();
  w.learning = false;
  metabolize(w, normal, action(), new Map());
  metabolize(w, hot, action(), new Map(), climate(2350).cost);
  assert.ok(hot.energy < normal.energy);
  assert.equal(climate(1350), undefined);
  assert.equal(climate(2650), undefined);
});

test('contact affects the next health update and resistance reduces the loss', () => {
  const w = createWorld(2, 10);
  const bodies = w.organisms.slice(0, 3);
  const moves = bodies.map(action);
  for (const body of bodies) Object.assign(body, { x: 10, y: 10, angle: 0, traits: NEUTRAL });
  bodies[0].illness = 5;
  movePopulation({ organisms: bodies, rocks: [] }, moves);
  assert.equal(moves[1].exposed, true);
  assert.equal(bodies[1].illness, 0);
  w.rng = 1972;
  const hit = updateIllness(w, bodies[1], moves[1]);
  assert.ok(hit > 0);
  bodies[2].traits = { ...NEUTRAL, resistance: 1.3 };
  w.rng = 1972;
  const reduced = updateIllness(w, bodies[2], moves[2]);
  assert.ok(reduced > 0 && reduced < hit);
  assert.ok(bodies[2].illness < bodies[1].illness);
  assert.equal(w.cases, 2);
});

test('an active episode survives export, reload and replay', () => {
  const w = createWorld(1, 10);
  for (let i = 0; i < 350; i++) step(w);
  assert.ok(snapshot(w).stats.ill > 0);
  const copy = unpack(JSON.parse(JSON.stringify(pack(w))));
  for (let i = 0; i < 200; i++) {
    step(w);
    step(copy);
  }
  assert.deepEqual(copy, w);
  copy.organisms[0].illness = -1;
  assert.throws(() => unpack(pack(copy)));
});

test('presence records keep the best uninterrupted run when a group disappears and returns', () => {
  const w = createWorld(1, 10);
  for (const body of w.organisms) body.traits = NEUTRAL;
  w.organisms[0].traits = mixed;
  step(w);
  step(w);
  w.organisms[0].traits = NEUTRAL;
  step(w);
  assert.deepEqual(w.runs.Omnivore, { current: 0, best: 2 });
  assert.equal(w.timeline.at(-1).type, 'omnivoreGone');
  w.organisms[0].traits = mixed;
  step(w);
  assert.deepEqual(w.runs.Omnivore, { current: 1, best: 2 });
  assert.deepEqual(w.runs.Grazer, { current: 4, best: 4 });
  assert.deepEqual(unpack(JSON.parse(JSON.stringify(pack(w)))).runs, w.runs);
});

test('version two preserves diet, ancestry and the random stream while adding new fields', () => {
  const w = createWorld(9, 10);
  w.organisms[0].age = 2499;
  step(w);
  const old = structuredClone(w);
  delete old.runs;
  delete old.cases;
  for (const body of [...old.organisms, ...old.archive]) {
    delete body.illness;
    delete body.traits.resistance;
  }
  const upgraded = unpack({ format: 'artificial-life/2', world: old });
  assert.equal(upgraded.rng, w.rng);
  assert.equal(upgraded.organisms[0].traits.diet, w.organisms[0].traits.diet);
  assert.equal(upgraded.archive[0].traits.resistance, 1);
  assert.equal(upgraded.organisms[0].illness, 0);
  assert.equal(upgraded.runs.Grazer.current, 0);
});
