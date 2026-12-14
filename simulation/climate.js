export const CYCLE = 4000;
export const TEMPERATURE = 22;
const seasons = [
  { type: 'drought', start: 600, duration: 350, growth: 0.15 },
  { type: 'cold', start: 1100, duration: 250, temperature: 8, motion: 0.68, growth: 0.6 },
  { type: 'bloom', start: 1700, duration: 400, growth: 1.9 },
  { type: 'heat', start: 2350, duration: 300, temperature: 38, cost: 1.45, growth: 0.55 },
  { type: 'shortage', start: 3000, duration: 200, growth: 0 },
];

export function climate(t) {
  const phase = t % CYCLE;
  return seasons.find(({ start, duration }) => phase >= start && phase < start + duration);
}
