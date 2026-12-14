import { biodiversity } from './species.js';
import { PARAMS } from './brain.js';
import { capacity, hunter, omnivore } from './traits.js';
import { climate } from './climate.js';

function initialStats(world) {
  return {
    t: world.t,
    pop: world.organisms.length,
    plants: world.plants.length,
    births: world.births,
    deaths: world.deaths,
    respawns: world.respawns,
    predators: 0,
    omnivores: 0,
    ill: 0,
    cases: world.cases,
    bites: world.bites,
    allowExtinction: world.allowExtinction,
    food_rate: world.foodRate,
    params: PARAMS,
    learning: world.learning,
    mutation: world.mutation,
    gen_max: 0,
    record: world.record,
    recordAlive: false,
    gen_avg: 0,
    energy_avg: 0,
    age_avg: 0,
    learned_avg: 0,
  };
}

function statistics(world) {
  const stats = initialStats(world);
  for (const body of world.organisms) {
    if (hunter(body.traits)) stats.predators++;
    else if (omnivore(body.traits)) stats.omnivores++;
    if (body.illness) stats.ill++;
    if (body.id === world.record?.id) stats.recordAlive = true;
    stats.gen_max = Math.max(stats.gen_max, body.gen);
    stats.gen_avg += body.gen / stats.pop;
    stats.energy_avg += body.energy / stats.pop;
    stats.age_avg += body.age / stats.pop;
    for (const value of body.learned) stats.learned_avg += Math.abs(value);
  }
  stats.learned_avg /= Math.max(1, stats.pop) * PARAMS;
  return stats;
}

function pose({ id, x, y, angle, energy, hue, health, age, gen, traits, illness, species }) {
  return [
    id,
    x,
    y,
    angle,
    Math.round(energy / (capacity(traits) / 100)),
    hue * 360,
    Math.round(health),
    age,
    gen,
    traits,
    illness,
    species,
  ];
}

// Only send visible attributes across the worker boundary. Neural state stays in the worker.
export function snapshot(world) {
  const plants = [];
  for (const point of world.plants) plants.push(point.x, point.y);
  return {
    type: 'frame',
    paused: world.paused,
    climate: climate(world.t),
    speed: world.speed,
    stats: statistics(world),
    biodiversity: biodiversity(world),
    records: world.records,
    runs: world.runs,
    familyCount: Object.keys(world.families).length,
    orgs: world.organisms.map(pose),
    plants,
    hist: world.history.at(-1),
  };
}
