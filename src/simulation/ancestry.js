export const ARCHIVE_LIMIT = 2048;

function relative({ id, gen, hue, traits, parent, founder, offspring, age }, t) {
  return { id, gen, hue, traits, parent, founder, offspring, born: Math.max(0, t - age) };
}

export function remember(world, body) {
  world.archive.push({ ...relative(body, world.t), died: world.t });
  if (world.archive.length > ARCHIVE_LIMIT) world.archive.shift();
}

export function familyTree(world) {
  return world.archive.concat(world.organisms.map((body) => relative(body, world.t)));
}
