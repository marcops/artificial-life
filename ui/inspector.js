import { labelSpecies } from './names.js';
import { byId, format } from './dom.js';
import { paintHolder } from './records.js';
import { updateGenetics } from './genetics.js';
import { diet } from '../simulation/traits.js';
import { TEMPERATURE } from '../simulation/climate.js';
import { paintCell } from '../render/sprites.js';
import { tag } from '../render/target.js';
import { MAX_AGE } from '../simulation/rules.js';

const statsLabels = {
  bites: 'Bites',
  cases: 'Illness cases',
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
let selectedId = null,
  selectedHue;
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
  paintHolder(canvas, record);
}

function portrait(body, extinct) {
  const ctx = byId('portrait').getContext('2d');
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  if (body) paintCell(ctx, body, 132, 76, 166, -0.46);
  byId('selectedSpecies').hidden = !body;
  if (body) labelSpecies(byId('selectedSpecies'), body.species);
  if (extinct) {
    byId('name').textContent = 'No survivors';
    byId('generation').textContent = 'Explore the final family tree';
    return;
  }
  byId('name').textContent = body ? 'Organism ' + tag(body.id) : 'Organism died';
  byId('generation').textContent = body
    ? 'Generation ' + format(body.gen) + ' · ' + diet(body.traits)
    : 'Click another organism in the habitat';
}

function updateFollow(body, following) {
  const button = byId('follow');
  if (button.ariaPressed !== String(following)) button.setAttribute('aria-pressed', following);
  const label = button.querySelector('span');
  const action = !body ? 'Select another' : following ? 'Stop following' : 'Follow organism';
  if (label.textContent !== action) label.textContent = action;
}

function showConditions(body, { stats, climate }) {
  const grazers = stats.pop - stats.predators - stats.omnivores;
  byId('temperature').textContent = (climate?.temperature ?? TEMPERATURE) + ' °C';
  byId('grazers').textContent = format(grazers);
  byId('findGrazer').disabled = !grazers;
  byId('findOmnivore').disabled = !stats.omnivores;
  byId('findPredator').disabled = !stats.predators;
  byId('findIll').disabled = !stats.ill;
  byId('illnessStatus').hidden = !body?.illness;
  if (body?.illness) byId('illnessStatus').textContent = 'Ill · ' + format(body.illness) + ' steps left';
}

function updateMetrics(body, stats) {
  for (const key of ['age', 'energy', 'health']) {
    byId(key).value = body?.[key] ?? 0;
    const suffix = key === 'age' ? ' / ' + format(MAX_AGE) + ' steps' : '%';
    byId(key + 'Text').textContent = body ? format(body[key]) + suffix : '–';
  }
  byId('step').textContent = 'Step ' + format(stats.t);
  for (const key of ['pop', 'plants', 'gen_max', 'predators', 'omnivores', 'ill']) {
    byId(key).textContent = format(stats[key]);
  }
  byId('follow').disabled = !stats.pop;
  if (byId('settings').open) showExtras(stats);
}

export function inspect(body, following, frame) {
  const now = performance.now();
  const changed = selectedId !== body?.id || selectedHue !== body?.hue || frame.stats.pop === 0;
  if (changed) {
    portrait(body, frame.stats.pop === 0);
    selectedId = body?.id;
    selectedHue = body?.hue;
  }
  updateFollow(body, following);
  if (!changed && !frame.paused && now - lastUpdate < 180) return;
  lastUpdate = now;
  updateGenetics(body, frame);
  showConditions(body, frame);
  updateMetrics(body, frame.stats);
}
