export const CYCLE = 4000;
const seasons = [
  { type: 'drought', start: 600, duration: 350, growth: 0.15 },
  { type: 'bloom', start: 1700, duration: 400, growth: 1.9 },
  { type: 'shortage', start: 3000, duration: 200, growth: 0 },
];

export function climate(t) {
  const phase = t % CYCLE;
  return seasons.find(({ start, duration }) => phase >= start && phase < start + duration);
}
