import { random, surface, glow, spot } from './drawing.js';
// Layer interpolated noise at different scales for water and porous stone.
function noise(seed) {
  const rand = random(seed);
  const data = Float32Array.from({ length: 256 * 256 }, rand);
  const sample = (x, y) => data[(x & 255) + ((y & 255) << 8)];
  return (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y);
    let u = x - i,
      v = y - j;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    return (
      (1 - v) * ((1 - u) * sample(i, j) + u * sample(i + 1, j)) +
      v * ((1 - u) * sample(i, j + 1) + u * sample(i + 1, j + 1))
    );
  };
}

function seabed() {
  const w = 640,
    h = 480;
  const g = surface(w, h),
    image = g.createImageData(w, h);
  const n = noise(303),
    rand = random(7);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = x / 82,
        b = y / 82;
      const cloud = n(a, b) + 0.6 * n(a * 3, b * 3) + 0.3 * n(a * 10, b * 10) + 0.14 * n(a * 32, b * 32);
      const v = cloud * cloud * cloud + rand() * 0.22;
      const i = (y * w + x) * 4;
      image.data[i] = 1 + v;
      image.data[i + 1] = 8 + v * 8;
      image.data[i + 2] = 10 + v * 9;
      image.data[i + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  drawParticles(g, rand);
  return g.canvas;
}

function drawParticles(g, rand) {
  const { width: w, height: h } = g.canvas;
  for (let i = 0; i < 2600; i++) {
    const x = rand() * w,
      y = rand() * h,
      r = 0.14 + rand() ** 5 * 1.35;
    g.globalAlpha = 0.12 + rand() * 0.48;
    glow(g, x, y, r * 3.6, i % 3 ? '#58cfff8a' : '#f29e488a');
    spot(g, x, y, r * 0.68, i % 3 ? '#bcefff' : '#ffe6b4');
  }
}

function heightMap(n, rand) {
  const height = new Float32Array(224 * 224);
  for (let y = 0; y < 224; y++) {
    for (let x = 0; x < 224; x++) {
      const r = Math.hypot(x - 112, y - 112);
      height[y * 224 + x] =
        Math.sqrt(Math.max(0, 10000 - r * r)) * 0.63 +
        25 * n(x / 51, y / 51) +
        10 * n(x / 16, y / 16) +
        6 * n(x / 6, y / 6) +
        4 * n(x / 2, y / 2) +
        rand() * 3;
    }
  }

  return height;
}

function stone(seed) {
  const g = surface(224, 224),
    n = noise(seed),
    rand = random(seed);
  const image = g.createImageData(224, 224);
  const height = heightMap(n, rand);
  for (let y = 1; y < 223; y++) {
    for (let x = 1; x < 223; x++) {
      const p = y * 224 + x,
        i = p * 4,
        r = Math.hypot(x - 112, y - 112);
      if (r > 84 + 20 * n(x / 32, y / 32) + 6 * rand()) continue;
      const rim = Math.max(0, (r - 72) / 26);
      const slope = height[p] - height[p - 225];
      const lit = Math.max(0.08, (243 - x - y) / 157);
      const v = Math.max(0, slope + 0.72) * (3 + lit * 18 + rim * lit * 11);
      const warm = n(x / 13, y / 13) > 0.68;
      image.data[i] = 4 + v * (warm ? 1.27 : 0.66);
      image.data[i + 1] = 12 + v;
      image.data[i + 2] = 14 + v * (warm ? 0.52 : 1.13);
      image.data[i + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  return g.canvas;
}
const floor = seabed();
const stones = [stone(12), stone(159), stone(462)];

export function environment(g, width, height, rocks, camera) {
  g.drawImage(floor, 0, 0, width, height);
  rocks.forEach(([x, y, r], i) => {
    const px = camera.x + x * camera.sx,
      py = camera.y + y * camera.sy;
    const rx = r * camera.sx,
      ry = r * camera.sy;
    glow(g, px + rx * 0.2, py + ry * 0.3, Math.max(rx, ry) * 1.65, '#000');
    g.drawImage(stones[i % 3], px - rx * 1.15, py - ry * 1.15, rx * 2.3, ry * 2.3);
  });
}
