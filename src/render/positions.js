export function interpolateFrom(previous, rows) {
  const next = new Map();
  for (const [id, x, y, angle, energy, hue, health, age, gen, traits, illness, species] of rows) {
    const old = previous.get(id);
    const ox = old?.x ?? x,
      oy = old?.y ?? y,
      oa = old?.angle ?? angle;
    const turn = angle - oa;
    next.set(id, {
      id,
      energy,
      hue,
      inheritedHue: hue,
      health,
      age,
      gen,
      traits,
      illness,
      species,
      ox,
      oy,
      oa,
      dx: x - ox,
      dy: y - oy,
      da: Math.atan2(Math.sin(turn), Math.cos(turn)),
    });
  }

  return next;
}

export function closestToCenter(bodies, size) {
  let selected = null;
  let best = Infinity;
  for (const b of bodies.values()) {
    const d = Math.hypot(b.ox - size / 2, b.oy - size / 2);
    if (d < best) {
      best = d;
      selected = b.id;
    }
  }

  return selected;
}

export function hitTest(bodies, x, y) {
  let selected = null;
  let best = Infinity;
  for (const b of bodies.values()) {
    const d = Math.hypot(x - b.px, y - b.py);
    if (d < Math.max(14, b.length * 0.56) && d < best) {
      selected = b.id;
      best = d;
    }
  }

  return selected;
}
