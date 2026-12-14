import { HISTORY_LIMIT, SAMPLE_INTERVAL } from './rules.js';
import { biodiversity } from './species.js';

export function sample(world) {
  const pop = world.organisms.length;
  const { living, diversity } = biodiversity(world);
  let sum = 0,
    highest = 0;
  for (const body of world.organisms) {
    sum += body.gen;
    highest = Math.max(highest, body.gen);
  }
  return { t: world.t, gen: sum / Math.max(1, pop), gen_max: highest, pop, living, diversity };
}

export function recordHistory(world) {
  const { history, earlier } = world;
  history.push(sample(world));
  if (history.length <= HISTORY_LIMIT) return;
  const oldest = history.shift();
  const stride = earlier.length < 2 ? SAMPLE_INTERVAL : earlier[1].t - earlier[0].t;
  if (earlier.length && oldest.t - earlier.at(-1).t < stride) return;
  earlier.push(oldest);
  // Keep the first sample and progressively thin older points as time passes.
  if (earlier.length === HISTORY_LIMIT) world.earlier = earlier.filter((_, i) => i % 2 === 0);
}

export function fullHistory(world) {
  const points = world.earlier.concat(world.history);
  if (points.at(-1).t === world.t) points.pop();
  points.push(sample(world));
  return points;
}
