import { TAU, bound } from './rules.js';
import { avoidRocks, nearest } from './terrain.js';
import { hunter, pace, NEUTRAL } from './traits.js';
import { GRID_THRESHOLD, Neighborhood } from './neighborhood.js';

const contacts = new Neighborhood(1, 10);

function advance(body, move, rocks, motion) {
  body.angle = (body.angle + 0.35 * move.turn + TAU) % TAU;
  const speed = 0.4 * (move.speed + 1) * pace(body.traits ?? NEUTRAL) * motion;
  body.x = bound(body.x + speed * Math.cos(body.angle));
  body.y = bound(body.y + speed * Math.sin(body.angle));
  move.hit = avoidRocks(body, rocks);
}

// Accumulate displacements before applying them so both bodies share the impact.
function applyContact(bodies, moves, i, j) {
  const dx = bodies[i].x - bodies[j].x;
  const dy = bodies[i].y - bodies[j].y;
  const squared = dx * dx + dy * dy;
  if (squared >= 1) return;
  if (bodies[i].illness) moves[j].exposed = true;
  if (bodies[j].illness) moves[i].exposed = true;
  const distance = Math.sqrt(squared);
  const scale = (0.5 * (1 - distance)) / Math.max(distance, 0.001);
  moves[i].dx += scale * dx;
  moves[i].dy += scale * dy;
  moves[j].dx -= scale * dx;
  moves[j].dy -= scale * dy;
}

function collisions(bodies, moves) {
  if (bodies.length < GRID_THRESHOLD) {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = 0; j < i; j++) applyContact(bodies, moves, i, j);
    }
    return;
  }
  for (let i = 0; i < bodies.length; i++) {
    for (const j of contacts.around(bodies[i])) applyContact(bodies, moves, i, j);
    contacts.add(bodies[i], i);
  }
  contacts.clear();
}

export function movePopulation({ organisms, rocks }, moves, motion = 1) {
  organisms.forEach((body, i) => advance(body, moves[i], rocks, motion));
  collisions(organisms, moves);
  organisms.forEach((body, i) => {
    body.x = bound(body.x + moves[i].dx);
    body.y = bound(body.y + moves[i].dy);
  });
}

export function collectFood(world, moves) {
  const eaters = new Map();
  for (let i = 0; i < moves.length; i++) {
    const move = moves[i];
    const body = world.organisms[i];
    if (!move.eat || move.meal != null || body.health <= 0 || hunter(body.traits)) continue;
    move.food = nearest(body, world.plants, 1.6);
    if (move.food) eaters.set(move.food, (eaters.get(move.food) ?? 0) + 1);
  }
  if (eaters.size) world.plants = world.plants.filter((plant) => !eaters.has(plant));
  return eaters;
}
