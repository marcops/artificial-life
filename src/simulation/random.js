import { TAU } from './rules.js';

// The generator state lives in each save. Draw order is part of replay compatibility.
export function uniform(world) {
  world.rng = (Math.imul(1664525, world.rng) + 1013904223) >>> 0;
  return world.rng / 4294967296;
}

export function gaussian(world) {
  return Math.sqrt(-2 * Math.log(1 - uniform(world))) * Math.cos(TAU * uniform(world));
}
