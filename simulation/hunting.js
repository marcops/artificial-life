import { hunter, omnivore, capacity } from './traits.js';
import { clamp } from './rules.js';
import { milestone } from './records.js';

export function nearestPrey(body, organisms, range) {
  let prey;
  let best = range * range;
  const mixed = omnivore(body.traits);
  for (const other of organisms) {
    if (other === body || hunter(other.traits) || (mixed && omnivore(other.traits))) continue;
    const squared = (other.x - body.x) ** 2 + (other.y - body.y) ** 2;
    if (squared >= best) continue;
    best = squared;
    prey = other;
  }
  return prey;
}

export function huntingTarget(body, organisms, plant, range) {
  if (hunter(body.traits)) return nearestPrey(body, organisms, range);
  if (!omnivore(body.traits) || (plant && body.energy >= capacity(body.traits) * 0.4)) return null;
  return nearestPrey(body, organisms, range);
}

export function pursue(body, move, prey) {
  if (!prey || body.energy > capacity(body.traits) * 0.85) return;
  const angle = Math.atan2(prey.y - body.y, prey.x - body.x) - body.angle;
  const turn = Math.atan2(Math.sin(angle), Math.cos(angle));
  move.turn = 0.8 * clamp(turn / 0.35, -1, 1) + 0.2 * move.turn;
  move.speed = Math.max(0.35, move.speed);
  move.prey = prey;
}

// Resolve encounters after movement, before metabolism, so gains cannot exceed energy taken.
export function hunt(world, moves) {
  for (const [i, move] of moves.entries()) {
    const { prey } = move;
    if (!prey || prey.health <= 0) continue;
    const body = world.organisms[i];
    if (body.health <= 0) continue;
    if ((world.t + body.id) % 24 !== 0 || Math.hypot(body.x - prey.x, body.y - prey.y) > 1.8) continue;
    const strength = omnivore(body.traits) ? 7 : 12;
    const damage = (strength * body.traits.size) / prey.traits.armor;
    const amount = Math.min(damage, prey.energy);
    prey.energy -= amount;
    prey.health -= damage;
    move.meal = amount * 0.75;
    if (++world.bites === 1) milestone(world, 'hunt', prey.id, body.id);
  }
}
