export const SPEEDS = [1, 2, 5, 10, 20, 40];
export const BASE_RATE = 5;
export const MAX_FPS = 20;
const WORK_FRACTION = 0.4;

export function frameTiming(speed, credit) {
  const rate = BASE_RATE * speed;
  const fps = Math.min(MAX_FPS, rate);
  const interval = 1000 / fps;
  return {
    steps: Math.floor((credit + rate) / fps),
    remainder: (credit + rate) % fps,
    budget: interval * WORK_FRACTION,
    interval,
  };
}

export function nextDelay({ interval, budget }, elapsed) {
  return Math.max(interval - budget, interval - elapsed);
}
