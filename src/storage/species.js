import { DIMENSIONS, EXTINCT_LIMIT } from '../simulation/species.js';
import { MAX_POP } from '../simulation/rules.js';
import { check, integer, list, number } from './validate.js';

function checkNode(node, { species, t, nextId }, seen, checkTraits) {
  check(integer(node?.id, 1, species.total) && !seen.has(node.id));
  seen.add(node.id);
  check(node.parent === null || integer(node.parent, 1, node.id - 1));
  check(integer(node.founder, 1, nextId - 1));
  check(integer(node.born, species.since, t));
  check(integer(node.peak, 1, MAX_POP) && integer(node.count, 0, node.peak));
  checkTraits(node.traits);
}

export function checkSpecies(world, checkTraits) {
  const { species, organisms, t } = world;
  check(integer(species?.since, 0, t) && integer(species.total, 0, world.nextId - 1));
  const { living, extinct } = species;
  check(living && typeof living === 'object' && !Array.isArray(living));
  const counts = new Map(),
    seen = new Set();
  for (const body of organisms) {
    check(integer(body.species, 1, species.total));
    counts.set(body.species, (counts.get(body.species) ?? 0) + 1);
  }
  check(Object.keys(living).length === counts.size);
  for (const [id, count] of counts) {
    const node = living[id];
    checkNode(node, world, seen, checkTraits);
    check(node.id === id && node.count === count && node.died === null);
    check(list(node.genes, DIMENSIONS) && node.genes.every((value) => number(value, 0, 1)));
  }
  check(list(extinct, Math.min(EXTINCT_LIMIT, species.total - counts.size)));
  let last = species.since;
  for (const node of extinct) {
    checkNode(node, world, seen, checkTraits);
    check(!node.count && integer(node.died, Math.max(last, node.born), t));
    last = node.died;
  }
}
