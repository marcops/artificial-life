import { bud, paintCell, speciesHue } from './sprites.js';
import { environment } from './background.js';
import { renderer } from './webgl.js';
import { tag, reticle } from './target.js';
import { interpolateFrom, closestToCenter, hitTest } from './positions.js';
import { clamp } from '../simulation/rules.js';
import { Camera } from './camera.js';
import { MAX_FPS } from '../playback.js';
import { hunter, omnivore } from '../simulation/traits.js';

const FRAME_MS = 1000 / MAX_FPS;
const layer = document.getElementById('sprites');
let gpu = renderer(layer);
layer.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  gpu = null;
  draw();
});
layer.addEventListener('webglcontextrestored', () => {
  gpu = renderer(layer);
  draw();
});

const canvas = document.getElementById('life');
const water = document.getElementById('water').getContext('2d', { alpha: false });
const g = canvas.getContext('2d');
const overview = document.getElementById('overview');
let width, height, bottom;
let camera, projection, rocks;
let selected, notify, drag;
let animation, start, duration;
let bodies = new Map(),
  plants = [];

export function reset(world, onSelect) {
  clearTimeout(animation);
  notify = onSelect;
  camera = new Camera(world.size);
  drag = null;
  rocks = world.rocks;
  selected = null;
  bodies.clear();
  plants = [];
  projection = null;
  resize();
}

export const selectedId = () => selected;

function resize() {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  bottom = height - document.querySelector('.time').offsetTop + Math.min(32, width * 0.045);
  const dpr = Math.min(1.5, devicePixelRatio, Math.sqrt(2000000 / (width * height)));
  layer.width = Math.round(width * dpr);
  layer.height = Math.round(height * dpr);
  for (const ctx of [g, water]) {
    ctx.canvas.width = Math.round(width * dpr);
    ctx.canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  projection = null;
  draw();
}
new ResizeObserver(resize).observe(canvas);

function updateView(target) {
  const next = camera.project(width, height, bottom, target);
  if (
    projection &&
    next.x === projection.x &&
    next.y === projection.y &&
    next.sx === projection.sx &&
    next.sy === projection.sy
  ) {
    return;
  }
  projection = next;
  overview.hidden = camera.zoom === 1;
  environment(water, width, height, rocks, projection);
}

export function update(frame, baseRate) {
  const next = interpolateFrom(bodies, frame.orgs);
  const first = !bodies.size;
  bodies = next;
  plants = frame.plants;

  if (selected == null) selected = closestToCenter(bodies, camera.size);
  if (camera.following && !bodies.has(selected)) camera.center();
  start = performance.now();
  duration = first || frame.paused ? 0 : 1000 / (frame.speed * baseRate);
  clearTimeout(animation);
  animate(start);
  notify(bodies.get(selected), camera.following);
}

function animate(now) {
  const fraction = duration <= FRAME_MS ? 1 : Math.min(1, (now - start + FRAME_MS) / duration);
  for (const b of bodies.values()) {
    b.x = b.ox + b.dx * fraction;
    b.y = b.oy + b.dy * fraction;
    b.angle = b.oa + b.da * fraction;
  }
  draw();
  if (fraction < 1) animation = setTimeout(() => animate(performance.now()), FRAME_MS);
}

let speciesColors = false;

export function colorBySpecies(value) {
  speciesColors = value;
  refresh();
}

function drawBody(b) {
  b.hue = speciesColors ? speciesHue(b.species) : b.inheritedHue;
  if (gpu) gpu.add(b.px, b.py, b.length, b);
  else paintCell(g, b, b.px, b.py, b.length, b.angle);
  if (b.illness) {
    g.beginPath();
    g.arc(b.px, b.py, b.length * 0.59, 0, Math.PI * 2);
    g.strokeStyle = '#d9a6ff';
    g.lineWidth = 1.4;
    g.stroke();
  }
  if (hunter(b.traits) || omnivore(b.traits)) markDiet(b);
}

function markDiet(b) {
  g.save();
  g.translate(b.px, b.py);
  g.rotate(b.angle);
  g.beginPath();
  const r = b.length * 0.5;
  if (hunter(b.traits)) {
    g.moveTo(r, -r * 0.27);
    g.lineTo(r * 1.33, 0);
    g.lineTo(r, r * 0.27);
    g.lineWidth = clamp(r * 0.12, 1.8, 4);
    g.strokeStyle = '#ff826a';
    g.stroke();
  } else {
    const side = clamp(r * 0.3, 3.5, 9);
    g.translate(r * 1.12, 0);
    g.rotate(Math.PI / 4 - b.angle);
    g.fillStyle = '#ffd276';
    g.fillRect(-side / 2, -side / 2, side, side);
  }
  g.restore();
}

function drawPlants(base) {
  const { x, y, sx, sy } = projection;
  const d = base * 0.45;
  for (let i = 0; i < plants.length; i += 2) {
    const px = x + plants[i] * sx,
      py = y + plants[i + 1] * sy;
    if (px >= -d && px < width + d && py >= -d && py < height + d) {
      if (gpu) gpu.add(px, py, d);
      else g.drawImage(bud, px - d / 2, py - d / 2, d, d);
    }
  }
}

function drawOrganisms(target, base) {
  const { x, y, sx, sy } = projection;
  for (const b of bodies.values()) {
    b.px = x + b.x * sx;
    b.py = y + b.y * sy;
    b.length = base * (0.55 + b.energy * 0.009) * b.traits.size;
    if (b !== target && b.px > -base && b.py > -base && b.px < width + base && b.py < height + base) {
      drawBody(b);
    }
  }
  if (target) {
    const b = target;
    b.length *= 1.55;
    drawBody(b);
    reticle(g, b.px, b.py, b.length * 0.68 + 5, tag(b.id), width);
  }
}

function draw() {
  if (!camera || !width || !height || document.hidden) return;
  const target = bodies.get(selected);
  updateView(target);
  const base =
    clamp((Math.sqrt(projection.sx * projection.sy) / camera.zoom) * 4.4, 19, 54) * camera.zoom;
  g.clearRect(0, 0, width, height);
  drawPlants(base);
  drawOrganisms(target, base);
  gpu?.draw(width, height);
}

function refresh() {
  if (!bodies.size) return;
  draw();
  notify(bodies.get(selected), camera.following);
}

export function locate(id) {
  if (!bodies.has(id)) return;
  selected = id;
  camera.follow();
  refresh();
}

export function follow() {
  if (!bodies.size) return;
  if (camera.following) camera.center();
  else if (bodies.has(selected)) camera.follow();
  else selected = bodies.keys().next().value;
  refresh();
}
overview.onclick = () => {
  camera.center();
  refresh();
};
canvas.onpointerdown = (e) => {
  if (!projection) return;
  canvas.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, cx: camera.cx, cy: camera.cy, moved: false };
};
canvas.onpointermove = (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (Math.hypot(dx, dy) > 5) drag.moved = true;
  if (drag.moved && camera.zoom > 1) {
    camera.pan(drag, dx, dy, projection);
    refresh();
  }
};
canvas.onpointercancel = () => {
  drag = null;
};
canvas.onpointerup = (e) => {
  if (!drag) return;
  const moved = drag.moved;
  drag = null;
  if (moved) return;

  selected = hitTest(bodies, e.offsetX, e.offsetY) ?? selected;
  refresh();
};
canvas.onwheel = (e) => {
  if (!projection) return;
  e.preventDefault();
  camera.zoomAt(e.offsetX, e.offsetY, e.deltaY, projection);
  refresh();
};
canvas.onkeydown = (e) => {
  if (!bodies.size || !['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
  e.preventDefault();
  const ids = [...bodies.keys()];
  selected = ids[(ids.indexOf(selected) + (e.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length];
  refresh();
};
