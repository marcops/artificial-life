import assert from 'node:assert/strict';
import test from 'node:test';
import { Camera } from '../src/render/camera.js';
import { hitTest, interpolateFrom } from '../src/render/positions.js';

test('zoom keeps the cursor over the same point in the world', () => {
  const camera = new Camera(100);
  const initial = camera.project(1000, 800, 100);
  camera.zoomAt(450, 380, -300, initial);
  const next = camera.project(1000, 800, 100);
  assert.ok(next.sx > initial.sx);
  assert.ok(Math.abs((450 - next.x) / next.sx - (450 - initial.x) / initial.sx) < 1e-10);
  assert.ok(Math.abs((380 - next.y) / next.sy - (380 - initial.y) / initial.sy) < 1e-10);
});

test('following respects world bounds and panning stops tracking', () => {
  const camera = new Camera(100);
  camera.follow();
  const projection = camera.project(800, 600, 80, { x: 0, y: 100 });
  assert.equal(camera.cx, 50 / camera.zoom);
  assert.equal(camera.cy, 100 - 50 / camera.zoom);
  camera.pan(camera, -10, 10, projection);
  assert.equal(camera.following, false);
  camera.center();
  assert.equal(camera.cx, 50);
  assert.equal(camera.zoom, 1);
});

test('hit testing picks the nearest visible body', () => {
  const bodies = new Map([
    [1, { id: 1, px: 25, py: 40, length: 20 }],
    [2, { id: 2, px: 30, py: 40, length: 20 }],
  ]);
  assert.equal(hitTest(bodies, 29, 39), 2);
  assert.equal(hitTest(bodies, 100, 100), null);
});

test('interpolation takes the short turn across zero', () => {
  const previous = new Map([[2, { x: 0, y: 1, angle: Math.PI * 2 - 0.1 }]]);
  const next = interpolateFrom(previous, [[2, 1, 1, 0.1, 80, 30, 90, 200, 2]]);
  assert.ok(Math.abs(next.get(2).da - 0.2) < 1e-10);
});
