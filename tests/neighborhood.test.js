import assert from 'node:assert/strict';
import test from 'node:test';
import { decideAll } from '../src/simulation/brain.js';
import { movePopulation } from '../src/simulation/movement.js';
import { GRID_THRESHOLD, Neighborhood } from '../src/simulation/neighborhood.js';
import { nearest } from '../src/simulation/terrain.js';
import { createWorld } from '../src/simulation/world.js';

test('a search preserves ties across cell boundaries and clears stale candidates', () => {
  const grid = new Neighborhood(19.5, 20);
  const a = { x: 39, y: 20 };
  const b = { x: 1, y: 20 };
  const center = { x: 20, y: 20 };
  grid.add(a, a);
  grid.add(b, b);
  assert.equal(nearest(center, grid.around(center), 19.5), a);
  grid.clear();
  assert.deepEqual(grid.around(center), []);
});

test('indexed searches include every in-range candidate in the original order', () => {
  const points = createWorld(123, 400).organisms.map(({ x, y }) => ({ x, y }));
  points.push({ x: 0, y: 0 }, { x: 100, y: 100 }, { x: 99.5, y: 100 });
  for (const [radius, width] of [
    [1, 10],
    [19.5, 20],
  ]) {
    const grid = new Neighborhood(radius, width);
    for (const point of points) grid.add(point, point);
    for (const point of points) {
      const inRange = (p) => Math.hypot(p.x - point.x, p.y - point.y) < radius;
      assert.deepEqual(grid.around(point).filter(inRange), points.filter(inRange));
    }
  }
});

test('switching to indexed searches keeps decisions, collisions and exposure identical', () => {
  const large = createWorld(7, GRID_THRESHOLD);
  const [a, b] = large.organisms;
  Object.assign(a, { x: 9.95, y: 10, illness: 10 });
  Object.assign(b, { x: 10.05, y: 10 });
  for (const body of large.organisms.slice(2)) {
    body.x = 40 + body.x / 3;
    body.y = 40 + body.y / 3;
  }
  Object.assign(large.organisms.at(-1), { x: 99, y: 99 });
  const small = structuredClone(large);
  small.organisms.pop();
  const indexed = decideAll(large);
  const direct = decideAll(small);
  assert.deepEqual(indexed.slice(0, -1), direct);
  for (const moves of [indexed, direct]) {
    moves[0].speed = -1;
    moves[1].speed = -1;
  }
  movePopulation(large, indexed);
  movePopulation(small, direct);
  assert.equal(indexed[1].exposed, true);
  assert.deepEqual(indexed.slice(0, -1), direct);
  assert.deepEqual(large.organisms.slice(0, -1), small.organisms);
});
