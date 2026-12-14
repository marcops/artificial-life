import { byId, format } from './dom.js';
import { paintCell } from '../render/sprites.js';
import { tag } from '../render/target.js';
import { MAX_AGE } from '../simulation/rules.js';

const statsLabels = {
  births: 'Births',
  deaths: 'Deaths',
  respawns: 'Random respawns',
  gen_avg: 'Average generation',
  energy_avg: 'Average energy',
  age_avg: 'Average age',
  food_rate: 'Food per organism per 1,000 steps',
  learned_avg: 'Mean weight change |Δw|',
  params: 'Parameters per network',
};
const detailFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });
const details = [];
let selectedId = null;
let lastUpdate = 0;

for (const [key, label] of Object.entries(statsLabels)) {
  const row = document.createElement('div');
  row.className = 'row';
  row.textContent = label;
  const value = document.createElement('b');
  value.id = key;
  row.append(value);
  byId('stats').append(row);
  details.push({ key, value });
}

export function showExtras(stats) {
  if (!stats) return;
  for (const { key, value } of details) value.textContent = detailFormat.format(stats[key]);
}

export function resetInspector() {
  selectedId = null;
  lastUpdate = 0;
  byId('age').max = MAX_AGE;
}

export function showRecord({ record, recordAlive }, previous) {
  if (record?.gen === previous?.record?.gen && recordAlive === previous?.recordAlive) return;
  const canvas = byId('recordPortrait');
  canvas.hidden = record?.id == null;
  byId('locate').hidden = !recordAlive;
  byId('recordDied').hidden = !record?.id || recordAlive;
  const title = record?.inferred ? 'Known peak' : 'Generation record';
  byId('recordTitle').textContent = record ? title + ' · ' + format(record.gen) : title;
  const info = byId('recordInfo');
  if (!record) {
    info.textContent = 'No offspring yet';
    return;
  }
  if (record.id === null) {
    info.textContent = 'Seen at step ' + format(record.t) + ' · ID unknown';
    return;
  }
  info.textContent = tag(record.id) + ' · Born at step ' + format(record.t);
  byId('locate').setAttribute('aria-label', 'Follow organism ' + tag(record.id));
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  paintCell(ctx, { id: record.id, hue: record.hue * 360 }, 81, 48, 96, -0.46);
}

function portrait(body) {
  const ctx = byId('portrait').getContext('2d');
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  if (body) paintCell(ctx, body, 132, 76, 166, -0.46);
  byId('name').textContent = body ? 'Organism ' + tag(body.id) : 'Organism died';
  byId('generation').textContent = body
    ? 'Generation ' + format(body.gen)
    : 'Click another organism in the habitat';
}

function updateFollow(body, following) {
  const button = byId('follow');
  if (button.ariaPressed !== String(following)) button.setAttribute('aria-pressed', following);
  const label = button.querySelector('span');
  const action = !body ? 'Select another' : following ? 'Stop following' : 'Follow organism';
  if (label.textContent !== action) label.textContent = action;
}

function updateMetrics(body, stats) {
  for (const key of ['age', 'energy', 'health']) {
    byId(key).value = body?.[key] ?? 0;
    const suffix = key === 'age' ? ' / ' + format(MAX_AGE) + ' steps' : '%';
    byId(key + 'Text').textContent = body ? format(body[key]) + suffix : '–';
  }
  byId('step').textContent = 'Step ' + format(stats.t);
  for (const key of ['pop', 'plants', 'gen_max']) byId(key).textContent = format(stats[key]);
  if (byId('settings').open) showExtras(stats);
}

export function inspect(body, following, frame) {
  const now = performance.now();
  const changed = selectedId !== body?.id;
  if (changed) {
    portrait(body);
    selectedId = body?.id;
  }
  updateFollow(body, following);
  if (!changed && !frame.paused && now - lastUpdate < 180) return;
  lastUpdate = now;
  updateMetrics(body, frame.stats);
}
