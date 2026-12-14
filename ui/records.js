import { speciesName } from './names.js';
import { byId, format } from './dom.js';
import { paintCell } from '../render/sprites.js';
import { tag } from '../render/target.js';
import { DIETS } from '../simulation/traits.js';

const labels = {
  oldest: 'Oldest organism',
  offspring: 'Most offspring',
  food: 'Most food collected',
  family: 'Most descendants',
};
const holders = new Map();
let current, events, active;

function createHolder(key, label, locate) {
  const row = byId('holder').content.firstElementChild.cloneNode(true);
  row.id = key;
  row.querySelector('strong').textContent = label;
  byId('holders').append(row);
  const follow = row.querySelector('button');
  follow.onclick = () => locate(current.records[key].id);
  return {
    value: row.querySelector('b'),
    detail: row.lastElementChild,
    name: row.querySelector('span'),
    step: row.querySelector('small'),
    canvas: row.querySelector('canvas'),
    died: follow.nextElementSibling,
    follow,
  };
}

function toggle(panel) {
  active = active === panel ? null : panel;
  for (const id of ['records', 'timeline', 'biodiversity']) {
    byId(id).hidden = active !== id;
    byId(id + 'Toggle').setAttribute('aria-expanded', active === id);
  }
  if (active === 'records' && current) showHolders();
  if (active === 'timeline' && events) showEvents();
}

export function bindRecords(locate) {
  for (const [key, label] of Object.entries(labels)) {
    holders.set(key, createHolder(key, label, locate));
  }
  byId('biodiversityToggle').onclick = () => toggle('biodiversity');
  byId('recordsToggle').onclick = () => toggle('records');
  byId('timelineToggle').onclick = () => toggle('timeline');
}

export function paintHolder(canvas, item) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  paintCell(ctx, { id: item.id, hue: item.hue * 360 }, 81, 48, 96, -0.46);
}

function showHolder(key, row) {
  const item = current.records[key];
  const alive = item && current.orgs.some(([id]) => id === item.id);
  const signature = item ? [item.id, item.t, item.value, item.gen, item.hue, alive].join('/') : 'empty';
  if (signature === row.signature) return;
  row.signature = signature;
  row.detail.hidden = !item;
  row.value.textContent = item ? format(item.value) + (key === 'oldest' ? ' steps' : '') : '–';
  if (item) {
    if (row.item?.id !== item.id || row.item.hue !== item.hue) paintHolder(row.canvas, item);
    row.name.textContent = tag(item.id) + ' · Gen ' + format(item.gen);
    row.step.textContent = 'Step ' + format(item.t);
    row.follow.hidden = !alive;
    row.died.hidden = alive;
    row.follow.setAttribute('aria-label', 'Follow ' + tag(item.id) + ' · ' + labels[key]);
  }
  row.item = item;
}

function updateText(id, text) {
  const node = byId(id);
  if (node.textContent !== text) node.textContent = text;
}

function showRuns() {
  const table = byId('dietRuns');
  for (const [i, group] of DIETS.entries()) {
    const run = current.runs[group];
    const row = table.rows[i] ?? table.insertRow();
    [group, format(run.current), format(run.best)].forEach((value, j) => {
      const cell = row.cells[j] ?? row.insertCell();
      if (cell.textContent !== value) cell.textContent = value;
    });
  }
}

function showHolders() {
  showRuns();
  const { records } = current;
  const note = byId('trackingSince');
  if (note.hidden !== !records.since) note.hidden = !records.since;
  if (records.since) {
    updateText('trackingSince', 'Tracking from step ' + format(records.since) + ' in this older save.');
  }
  updateText('families', format(current.familyCount));
  for (const [key, row] of holders) showHolder(key, row);
  for (const key of ['high', 'low']) {
    updateText(key, format(records[key].value));
    updateText(key + 'Step', 'Step ' + format(records[key].t));
  }
}

const descriptions = {
  split: (_, parent, id) => speciesName(id) + ' branched from ' + speciesName(parent),
  lostSpecies: (_, __, id) => speciesName(id) + ' died out',
  start: (n) => 'Habitat started with ' + n + ' organisms',
  resume: (n) => 'Record tracking began with ' + n + ' organisms',
  generation: (n, id) => tag(id) + ' reached generation ' + n,
  births: (n) => n + ' births in the habitat',
  extinct: (n, id) =>
    tag(id) + '’s family died out after ' + n + (n === '1' ? ' descendant' : ' descendants'),
  lifespan: (n, id) => tag(id) + ' lived the full ' + n + ' steps',
  newcomers: (n) => n + (n === '1' ? ' newcomer joined' : ' newcomers joined'),
  hunt: (_, id, prey) => tag(id) + ' took the first bite from ' + tag(prey),
  predator: (_, id, parent) => 'Predator ' + tag(id) + ' was born to ' + tag(parent),
  omnivore: (_, id, parent) => 'Omnivore ' + tag(id) + ' was born to ' + tag(parent),
  grazerGone: (n) => 'Grazers disappeared after ' + n + ' steps',
  omnivoreGone: (n) => 'Omnivores disappeared after ' + n + ' steps',
  predatorGone: (n) => 'Predators disappeared after ' + n + ' steps',
  cold: (n) => 'A cold snap slowed movement for ' + n + ' steps',
  heat: (n) => 'A heat wave raised energy use for ' + n + ' steps',
  illness: (_, id) => 'Illness appeared in ' + tag(id),
  drought: (n) => 'Drought slowed plant growth for ' + n + ' steps',
  bloom: (n) => 'Plant bloom began for ' + n + ' steps',
  shortage: (n) => 'Plant growth stopped for ' + n + ' steps',
  end: () => 'The last organism died',
};

export function describe({ type, value, id }) {
  return descriptions[type](format(value), id, value);
}

function showEvents() {
  const rows = events.map((event) => {
    const row = document.createElement('li');
    const step = document.createElement('small');
    step.textContent = 'Step ' + format(event.t);
    row.append(step, describe(event));
    return row;
  });
  byId('events').replaceChildren(...rows.reverse());
}

export function updateRecords(frame) {
  current = frame;
  if (frame.timeline) {
    events = frame.timeline;
    if (active === 'timeline') showEvents();
  }
  if (active === 'records') showHolders();
}
