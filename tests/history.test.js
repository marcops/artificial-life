import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step } from '../src/simulation/world.js';
import { HISTORY_LIMIT, SAMPLE_INTERVAL } from '../src/simulation/rules.js';
import { recordHistory, fullHistory } from '../src/simulation/history.js';
import { HistoryRange, nearestIndex } from '../src/ui/range.js';
import { unpack, pack } from '../src/storage/format.js';

test('recent points stay detailed and older points stay bounded across a save', () => {
  const w = createWorld(1, 10);
  for (let i = 1; i <= 10000; i++) {
    w.t = i * SAMPLE_INTERVAL;
    recordHistory(w);
  }
  assert.equal(w.history.length, HISTORY_LIMIT);
  assert.ok(w.earlier.length < HISTORY_LIMIT);
  const points = fullHistory(w);
  assert.equal(points[0].t, 0);
  assert.equal(points.at(-1).t, w.t);
  assert.equal(points.at(-2).t, w.t - SAMPLE_INTERVAL);
  assert.ok(points.every((p, i) => !i || points[i - 1].t < p.t));
  assert.deepEqual(fullHistory(unpack(JSON.parse(JSON.stringify(pack(w))))), points);
  w.earlier[1].t = 0;
  assert.throws(() => unpack(pack(w)));
});

test('history adds a live endpoint between samples without modifying stored history', () => {
  const w = createWorld(1, 10);
  assert.equal(fullHistory(w).length, 1);
  step(w);
  assert.equal(fullHistory(w).at(-1).t, 1);
  assert.equal(w.history.length, 1);
  w.history[0].diversity = 101;
  assert.throws(() => unpack(pack(w)));
});

test('zoom anchors to a step, pan stays in bounds, and fit restores the entire timeline', () => {
  const points = [0, 400, 800, 850, 900, 950, 1000].map((t) => ({ t }));
  const r = new HistoryRange(points);
  assert.equal(nearestIndex(points, 803), 2);
  r.zoom(0.5, 800);
  assert.deepEqual([r.start, r.end, r.selected.t], [400, 900, 800]);
  r.zoom(0.01, 850);
  assert.equal(r.span, 100);
  r.pan(200);
  assert.ok(r.selected.t >= r.start && r.selected.t <= r.end);
  r.pan(2000);
  assert.equal(r.end, 1000);
  r.select(0);
  assert.equal(r.start, 0);
  r.select(100);
  assert.equal(r.selected.t, 1000);
  r.fit();
  assert.deepEqual([r.start, r.end], [0, 1000]);
});

test('zoom and pan handle a single point and a history starting after step zero', () => {
  for (const points of [[{ t: 0 }], [{ t: 950 }, { t: 1000 }, { t: 1050 }, { t: 1100 }]]) {
    const r = new HistoryRange(points);
    r.zoom(0.5);
    r.pan(-1000);
    assert.equal(r.start, points[0].t);
    r.zoom(40);
    assert.equal(r.end, points.at(-1).t);
  }
});
