import { uniform } from './random.js';
import { milestone } from './records.js';
import { MIN_TRAIT } from './traits.js';

const DURATION = 180;
export const MAX_ILLNESS = Math.ceil(DURATION / MIN_TRAIT);

function start(world, body) {
  body.illness = Math.ceil(DURATION / body.traits.resistance);
  world.cases++;
}

export function startEpisode(world) {
  if (world.t % 2000 !== 350) return;
  const body = world.organisms[Math.floor(uniform(world) * world.organisms.length)];
  if (body.illness) return;
  start(world, body);
  milestone(world, 'illness', body.illness, body.id);
}

// Apply contact effects only after all movement has been resolved.
export function updateIllness(world, body, move) {
  if (!body.illness && move.exposed && uniform(world) < 0.25 / body.traits.resistance) {
    start(world, body);
  }
  if (!body.illness) return 0;
  body.illness--;
  return 0.24 / body.traits.resistance;
}
