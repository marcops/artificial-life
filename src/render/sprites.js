import { random, surface, glow, spot } from './drawing.js';
// A single atlas keeps texture switches independent of population size.
// Map the full inherited hue circle to a palette distinct from green food.
const hues = [
  4, 16, 24, 33, 40, 47, 157, 166, 175, 182, 193, 204, 217, 232, 248, 265, 281, 307, 331, 348,
];
const atlas = surface(224 * 10, 112 * 7);
const small = surface(112 * 10, 56 * 6);
small.imageSmoothingQuality = 'high';
const sprites = new Map();

export const speciesHue = (id) =>
  (((id * 7 + 4 * Math.floor(id / hues.length)) % hues.length) * 360) / hues.length;
export const speciesColor = (id) => 'hsl(' + hues[tileIndex(speciesHue(id), 0)] + ' 84% 73%)';

export function tileIndex(hue, variant) {
  return (Math.round((hue * hues.length) / 360) % hues.length) + variant * hues.length;
}

export function textureAtlas() {
  for (let i = 0; i < 60; i++) cell((i % 20) * 18, Math.floor(i / 20));
  atlas.drawImage(bud, 0, 672);
  return atlas.canvas;
}

function drawFlagella(g, tint) {
  // The pointed end trails behind the heading. Two fine, fading flagella.
  for (const sign of [-1, 1]) {
    const ink = g.createLinearGradient(-55, 0, -141, 0);
    ink.addColorStop(0, tint(92));
    ink.addColorStop(0.4, tint(70, 0.83, sign * 25));
    ink.addColorStop(1, tint(60, 0));
    g.strokeStyle = ink;
    g.lineWidth = sign > 0 ? 1.5 : 2;
    g.beginPath();
    g.moveTo(-50, 0);
    g.bezierCurveTo(-76, sign * 11, -78, -13, -105, sign * 4);
    g.quadraticCurveTo(-127, 12, -143, sign * 21);
    g.stroke();
  }
}

function membrane(g, tint) {
  const body = new Path2D();
  body.moveTo(-59, 0);
  body.bezierCurveTo(-41, -21, 21, -32, 49, -14);
  body.bezierCurveTo(83, 9, 29, 30, -11, 21);
  body.bezierCurveTo(-34, 17, -56, 9, -59, 0);
  const gel = g.createLinearGradient(0, -25, 0, 24);
  for (const [t, c] of [
    [0, tint(91)],
    [0.15, tint(62, 0.9, 12)],
    [0.47, tint(22, 0.69)],
    [0.69, tint(35, 0.76, -16)],
    [0.9, tint(62, 0.96)],
    [1, tint(96)],
  ]) {
    gel.addColorStop(t, c);
  }
  g.fillStyle = gel;
  g.fill(body);
  g.clip(body);
  g.lineWidth = 9;
  g.strokeStyle = tint(82, 0.46);
  g.stroke(body);
  g.lineWidth = 5;
  g.strokeStyle = tint(24, 0.64);
  g.stroke(body);

  return body;
}

function granules(g, tint, rand) {
  for (let i = 0; i < 310; i++) {
    const x = rand() * 120 - 60,
      y = rand() * 48 - 24;
    spot(g, x, y, rand() * 1.5, rand() > 0.42 ? tint(87, rand() * 0.83, 45) : '#00162080');
  }
  for (let i = 0; i < 18; i++) {
    const x = rand() * 88 - 42,
      y = rand() * 27 - 14,
      r = 1 + rand() * 3.8;
    spot(g, x, y, r, tint(80, 0.9, -25));
    spot(g, x + 0.35, y - 0.4, r * 0.79, tint(21, 0.93, 24));
    spot(g, x - r * 0.3, y - r * 0.56, r * 0.31, '#fffada');
  }
}

function nucleus(g, tint, rand) {
  g.translate(3 + rand() * 13, -1);
  g.rotate(-0.16);
  g.scale(1.16, 1);
  const core = g.createRadialGradient(-4, -5, 1, 0, 0, 12);
  for (const [t, c] of [
    [0, '#fff'],
    [0.25, tint(88)],
    [0.64, tint(53, 1, -17)],
    [0.8, tint(38)],
    [0.92, tint(93)],
    [1, tint(57)],
  ]) {
    core.addColorStop(t, c);
  }
  spot(g, 0, 0, 12, core);
  for (let i = 0; i < 42; i++) spot(g, rand() * 14 - 7, rand() * 14 - 7, rand(), '#fffff4aa');
}

function highlight(g, body, tint) {
  g.strokeStyle = tint(89);
  g.lineWidth = 2.2;
  g.stroke(body);
  g.strokeStyle = '#fffefa';
  g.lineWidth = 2.8;
  g.beginPath();
  g.moveTo(-27, -16);
  g.quadraticCurveTo(-8, -24, 18, -22);
  g.stroke();
}

function cell(hue, variant) {
  const key = tileIndex(hue, variant);
  const h = hues[key % hues.length];
  if (sprites.has(key)) return sprites.get(key);
  const rand = random(943 + key);
  const tint = (l, a = 1, shift = 0) => 'hsla(' + (h + shift) + ',78%,' + l + '%,' + a + ')';
  const g = surface(224, 112);
  g.translate(144, 56);
  g.lineCap = 'round';
  g.scale(1, [1, 0.83, 1.15][variant]);
  glow(g, 0, 0, 51, tint(50, 0.25));

  drawFlagella(g, tint);
  g.save();
  const body = membrane(g, tint);
  granules(g, tint, rand);
  nucleus(g, tint, rand);
  g.restore();
  highlight(g, body, tint);
  const x = (key % 10) * 224,
    y = Math.floor(key / 10) * 112;
  atlas.drawImage(g.canvas, x, y);
  small.drawImage(g.canvas, x / 2, y / 2, 112, 56);
  const tile = { x, y };
  sprites.set(key, tile);
  return tile;
}

export function paintCell(g, organism, x, y, length, angle) {
  const tile = cell(organism.hue, organism.id % 3);
  const k = length < 52 ? 0.5 : 1;
  const scale = length / 118;
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.drawImage(
    k === 1 ? atlas.canvas : small.canvas,
    tile.x * k,
    tile.y * k,
    224 * k,
    112 * k,
    -144 * scale,
    -56 * scale,
    224 * scale,
    112 * scale,
  );
  g.restore();
}

function plantBud() {
  const g = surface(64, 64);
  glow(g, 32, 32, 32, '#8eff14a6');
  for (const [x, y, r] of [
    [22, 36, 10],
    [40, 37, 8],
    [32, 22, 12],
  ]) {
    const gel = g.createRadialGradient(x - r * 0.35, y - r * 0.5, 0, x, y, r);
    gel.addColorStop(0, '#f1ff97');
    gel.addColorStop(0.4, '#a2ed2e');
    gel.addColorStop(1, '#306308');
    spot(g, x, y, r, gel);
  }
  return g.canvas;
}
export const bud = plantBud();
