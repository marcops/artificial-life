import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step } from '../src/simulation/world.js';
import { collectFood, movePopulation } from '../src/simulation/movement.js';
import { metabolize, updatePopulation } from '../src/simulation/population.js';
import { MAX_POP, MIN_POP, MAX_AGE, PLANT_ENERGY } from '../src/simulation/rules.js';
import { snapshot } from '../src/simulation/snapshot.js';
import { NEUTRAL } from '../src/simulation/traits.js';
import { pack, unpack } from '../src/storage/format.js';

test('two organisms sharing a plant get half the energy each', () => {
  const world = createWorld(1, 10);
  world.learning = false;
  world.organisms = world.organisms.slice(0, 2);
  world.plants = [{ x: 10, y: 10 }];
  const moves = world.organisms.map((body) => {
    Object.assign(body, { x: 10, y: 10, traits: NEUTRAL });
    return { speed: -1, eat: true };
  });
  const eaters = collectFood(world, moves);
  assert.equal(world.plants.length, 0);
  for (const [index, body] of world.organisms.entries()) {
    const before = body.energy;
    metabolize(world, body, moves[index], eaters);
    assert.equal(body.energy, before - 0.09 + PLANT_ENERGY / 2);
    assert.equal(body.food, 0.5);
  }
  assert.equal(world.records.food.value, 0.5);
  assert.equal(world.records.food.id, world.organisms[0].id);
});

test('each body takes half the displacement from a collision', () => {
  const organisms = [
    { x: 10, y: 10, angle: 0 },
    { x: 10.5, y: 10, angle: 0 },
  ];
  const moves = organisms.map(() => ({ turn: 0, speed: -1, dx: 0, dy: 0 }));
  movePopulation({ organisms, rocks: [] }, moves);
  assert.deepEqual(
    organisms.map((body) => body.x),
    [9.75, 10.75],
  );
});

test('age limit removes an entire cohort and replenishes the minimum population', () => {
  const world = createWorld();
  for (const body of world.organisms) body.age = MAX_AGE - 1;
  step(world);
  assert.equal(world.deaths, 100);
  assert.equal(world.respawns, MIN_POP);
  assert.equal(world.organisms.length, MIN_POP);
  assert.ok(world.organisms.every((body) => body.age === 0 && body.id > 100));
  assert.equal(unpack(pack(world)), world);
});

test('the population cap prevents births without charging parents energy', () => {
  const world = createWorld(3, MAX_POP);
  const parent = world.organisms[0];
  Object.assign(parent, { age: 200, energy: 100 });
  updatePopulation(world);
  assert.equal(world.births, 0);
  assert.equal(parent.energy, 100);
});

test('render frames omit neural weights and do not consume random numbers', () => {
  const world = createWorld(42, 10);
  const before = structuredClone(world);
  const frame = snapshot(world);
  assert.deepEqual(world, before);
  assert.equal(frame.orgs.length, 10);
  assert.equal(frame.orgs[0].length, 12);
  assert.equal(frame.orgs[0][11], world.organisms[0].species);
  assert.deepEqual(frame.orgs[0][9], world.organisms[0].traits);
  assert.equal(frame.stats.params, 115);
  assert.equal(frame.plants.length, world.plants.length * 2);
});
