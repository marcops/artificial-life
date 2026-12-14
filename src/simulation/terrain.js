import { SIZE, TAU, MAX_PLANTS, ROCKS, PATCHES, clamp } from './rules.js';
import { uniform, gaussian } from './random.js';

export function populateTerrain(world) {
  while (world.rocks.length < ROCKS) {
    const radius = 2.5 + 3.5 * uniform(world);
    const x = 10 + 80 * uniform(world);
    const y = 10 + 80 * uniform(world);
    if (world.rocks.every(([a, b, r]) => Math.hypot(x - a, y - b) > radius + r + 4)) {
      world.rocks.push([x, y, radius]);
    }
  }
  for (let i = 0; i < PATCHES; i++) {
    world.patches.push([15 + 70 * uniform(world), 15 + 70 * uniform(world), TAU * uniform(world)]);
  }
  for (let i = 0; i < 150; i++) grow(world);
}

function plant(world, rawX, rawY) {
  const x = clamp(rawX, 1, SIZE - 1);
  const y = clamp(rawY, 1, SIZE - 1);
  if (world.plants.length >= MAX_PLANTS) return;
  if (world.rocks.every(([a, b, r]) => Math.hypot(x - a, y - b) > r + 0.3)) world.plants.push({ x, y });
}

export function grow(world, growth = 1) {
  for (const [x, y, phase] of world.patches) {
    const season = 0.5 + 0.5 * Math.sin((TAU * world.t) / 2000 + phase);
    if (uniform(world) < 0.35 * season * growth) {
      plant(world, x + 7 * gaussian(world), y + 7 * gaussian(world));
    }
  }
  if (uniform(world) < 0.08 * growth) plant(world, SIZE * uniform(world), SIZE * uniform(world));
}

export function avoidRocks(body, rocks) {
  let hit = false;
  for (const [x, y, radius] of rocks) {
    const dx = body.x - x,
      dy = body.y - y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance >= radius + 0.5) continue;
    const scale = (radius + 0.5) / Math.max(distance, 1e-6);
    body.x = x + dx * scale;
    body.y = y + dy * scale;
    hit = true;
  }
  return hit;
}

export function nearest(body, points, range) {
  let best = range * range;
  let target;
  for (const point of points) {
    if (point === body) continue;
    const dx = point.x - body.x,
      dy = point.y - body.y;
    const squared = dx * dx + dy * dy;
    if (squared < best) {
      best = squared;
      target = point;
    }
  }
  return target;
}
