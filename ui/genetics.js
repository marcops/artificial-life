import { byId, format } from './dom.js';
import { TRAITS, diet } from '../simulation/traits.js';
import { tag } from '../render/target.js';
import { paintHolder } from './records.js';

const tree = byId('tree');
let selected, population, relatives, focus;
const label = (key) => key[0].toUpperCase() + key.slice(1);
const percent = (value) => Math.round(value * 100) + '%';

export function fillTable(id, traits, reference) {
  const table = byId(id);
  for (const [i, key] of TRAITS.entries()) {
    const row = table.rows[i] ?? table.insertRow();
    const values = [label(key), percent(traits[key]), reference ? percent(reference[key]) : '–'];
    values.forEach((value, j) => {
      const cell = row.cells[j] ?? row.insertCell();
      if (cell.textContent !== value) cell.textContent = value;
    });
  }
}

function showComparison() {
  const panel = byId('genetics');
  if (panel.hidden || !selected) return;
  const average = {};
  for (const key of TRAITS) {
    average[key] = population.reduce((sum, row) => sum + row[9][key], 0) / population.length;
  }
  fillTable('comparison', selected.traits, average);
}

export function updateGenetics(body, frame) {
  selected = body;
  population = frame.orgs;
  byId('traitsToggle').disabled = !body;
  byId('treeToggle').disabled = !body && frame.stats.deaths === 0;
  if (!body) {
    byId('genetics').hidden = true;
    byId('traitsToggle').setAttribute('aria-expanded', 'false');
  }
  showComparison();
}

function card(node, title, interactive = true) {
  const item = document.createElement(interactive ? 'button' : 'div');
  item.className = 'relative';
  const picture = document.createElement('canvas');
  picture.width = 144;
  picture.height = 96;
  paintHolder(picture, node);
  const info = document.createElement('span');
  const name = document.createElement('strong');
  name.textContent = title + ' ' + tag(node.id);
  const state = node.died == null ? 'Living' : 'Died';
  info.append(name, 'Gen ' + format(node.gen) + ' · ' + diet(node.traits) + ' · ' + state);
  item.append(picture, info);
  if (interactive) item.onclick = () => explore(node);
  return item;
}

function explore(node) {
  focus = node;
  const parent = relatives.get(node.parent);
  const unavailable = node.gen === 0 ? 'Founder' : 'Parent outside saved history';
  byId('parentNode').replaceChildren(parent ? card(parent, 'Parent') : unavailable);
  byId('treeFocus').replaceChildren(card(node, 'Organism', false));
  const children = [...relatives.values()].filter((item) => item.parent === node.id);
  const branches = children.map((item) => card(item, 'Child'));
  if (node.offspring > children.length) branches.push('Some offspring are outside saved history');
  if (!branches.length) branches.push('No offspring');
  byId('children').replaceChildren(...branches);
  byId('children').scrollTop = 0;
  const end = node.died == null ? '' : ' · Died at ' + format(node.died);
  byId('treeDates').textContent =
    'Born at step ' + format(node.born) + end + ' · Family ' + tag(node.founder);
  byId('treeFollow').hidden = node.died != null;
  fillTable('inheritance', node.traits, parent?.traits);
  tree.scrollTop = 0;
}

export function showTree(data) {
  relatives = new Map(data.relatives.map((node) => [node.id, node]));
  explore(relatives.get(data.id) ?? data.relatives.at(-1));
  tree.showModal();
}

function bindGroups(locate, selectedId) {
  for (const group of ['Grazer', 'Omnivore', 'Predator', 'Ill']) {
    byId('find' + group).onclick = () => {
      const members = population?.filter((row) =>
        group === 'Ill' ? row[10] > 0 : diet(row[9]) === group,
      );
      if (!members?.length) return;
      const index = members.findIndex(([id]) => id === selectedId());
      locate(members[(index + 1) % members.length][0]);
    };
  }
}

export function bindGenetics(send, locate, selectedId) {
  bindGroups(locate, selectedId);
  byId('traitsToggle').onclick = () => {
    const panel = byId('genetics');
    panel.hidden = !panel.hidden;
    byId('traitsToggle').setAttribute('aria-expanded', !panel.hidden);
    showComparison();
  };
  byId('treeToggle').onclick = () => send('tree', selectedId() ?? 0);
  byId('closeTree').onclick = () => tree.close();
  byId('treeFollow').onclick = () => {
    locate(focus.id);
    tree.close();
  };
  tree.onclose = () => {
    relatives = focus = null;
    send('tree', null);
  };
}
