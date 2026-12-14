import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_RATE, SPEEDS, MAX_FPS, frameTiming, nextDelay } from '../src/playback.js';

test('each speed schedules the requested steps without exceeding the frame cap', () => {
  for (const speed of SPEEDS) {
    const frames = Math.min(MAX_FPS, BASE_RATE * speed);
    let steps = 0,
      credit = 0;
    for (let i = 0; i < frames; i++) {
      const timing = frameTiming(speed, credit);
      steps += timing.steps;
      credit = timing.remainder;
    }
    assert.equal(steps, BASE_RATE * speed);
    assert.equal(credit, 0);
  }
});

test('busy frames still leave a rest interval', () => {
  const timing = frameTiming(40, 0);
  assert.equal(nextDelay(timing, 5), 45);
  assert.equal(nextDelay(timing, 100), 30);
});
