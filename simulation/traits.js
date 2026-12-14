import { gaussian, uniform } from './random.js';
import { clamp, MAX_AGE, MAX_ENERGY, MIN_AGE } from './rules.js';

export const TRAITS = ['size', 'speed', 'vision', 'armor', 'metabolism', 'resistance'];
export const DIETS = ['Grazer', 'Omnivore', 'Predator'];
export const MIN_TRAIT = 0.7;
export const MAX_TRAIT = 1.3;
export const NEUTRAL = {
  size: 1,
  speed: 1,
  vision: 1,
  armor: 1,
  metabolism: 1,
  resistance: 1,
  diet: 0.5,
};
export const hunter = (traits) => traits.diet >= 0.9;
export const omnivore = (traits) => traits.diet >= 0.72 && !hunter(traits);
export const diet = (traits) => (hunter(traits) ? 'Predator' : omnivore(traits) ? 'Omnivore' : 'Grazer');
export const capacity = (traits) => (MAX_ENERGY * (1 + traits.size)) / 2;
export const maturity = (traits) => Math.ceil(MIN_AGE / Math.min(1, traits.metabolism));
export const pace = (traits) => traits.speed / Math.sqrt(traits.armor);

export function inheritTraits(world, parent) {
  const traits = {};
  for (const key of TRAITS) {
    const value = parent ? parent[key] + world.mutation * gaussian(world) : 0.8 + uniform(world) * 0.4;
    traits[key] = clamp(value, MIN_TRAIT, MAX_TRAIT);
  }
  traits.diet = parent ? clamp(parent.diet + world.mutation * gaussian(world), 0, 1) : uniform(world);
  if (parent && uniform(world) < world.mutation * 0.25) {
    traits.diet = hunter(parent) ? 0.5 : 0.98;
  }
  return traits;
}

export function upkeep(body, move) {
  const { size, speed, vision, metabolism } = body.traits;
  const resting = 0.06 * (1 + body.age / MAX_AGE) * size * metabolism;
  const moving = 0.12 * ((speed * (move.speed + 1)) / 2) ** 2;
  return resting + moving + 0.04 * (vision - 1) + (move.eat ? 0.03 : 0);
}
