import { byId, format } from './dom.js';
import { labelSpecies, speciesName } from './names.js';
import { fillTable } from './genetics.js';
import { DIETS, TRAITS, diet } from '../simulation/traits.js';
import { tag } from '../render/target.js';

const dialog = byId('speciesTree');
let nodes, frame, member;

export function updateSpecies(next) {
  const info = next.biodiversity;
  const previous = frame?.biodiversity;
  frame = next;
  if (previous && Object.keys(info).every((key) => info[key] === previous[key])) return;
  byId('livingSpecies').textContent = format(info.living);
  byId('extinctSpecies').textContent = format(info.extinct);
  byId('diversity').textContent = info.diversity + '%';
  const leader = byId('dominant');
  leader.hidden = !info.dominant;
  if (info.dominant) {
    labelSpecies(leader, info.dominant);
    leader.append(' · ' + format(info.count));
  }
  byId('noSpecies').hidden = !!info.dominant;
  byId('speciesSince').hidden = info.since === 0;
  byId('speciesSince').textContent = 'Tracking from step ' + format(info.since);
  byId('openSpecies').disabled = !(info.living || info.extinct);
}

function branch(group) {
  const button = document.createElement('button');
  labelSpecies(button, group.id);
  const count = document.createElement('small');
  count.textContent = group.count ? format(group.count) + ' living' : 'Extinct · ' + format(group.died);
  button.append(count);
  button.onclick = () => explore(group);
  return button;
}

function showBranches(group) {
  const parent = nodes.get(group.parent);
  const origin = group.parent ? speciesName(group.parent) + ' · outside saved history' : 'Root species';
  byId('speciesParent').replaceChildren(parent ? branch(parent) : origin);
  const children = [...nodes.values()].filter((item) => item.parent === group.id);
  byId('speciesChildren').replaceChildren(
    ...(children.length ? children.map(branch) : ['No recorded branches']),
  );
  byId('speciesChildren').scrollTop = 0;
  labelSpecies(byId('speciesName'), group.id);
  byId('speciesSummary').textContent = format(group.count) + ' living · Peak ' + format(group.peak);
  const end = group.died === null ? '' : ' · Extinct at step ' + format(group.died);
  byId('speciesDates').textContent = 'First seen at step ' + format(group.born) + end;
}

function showTraits(group) {
  const rows = frame.orgs.filter((row) => row[11] === group.id);
  member = rows[0]?.[0];
  const average = {};
  for (const key of TRAITS) {
    average[key] = rows.reduce((sum, row) => sum + row[9][key], 0) / Math.max(1, rows.length);
  }
  const distribution = DIETS.map((key) => rows.filter((row) => diet(row[9]) === key).length);
  byId('speciesDiets').textContent = DIETS.map((key, i) => key + 's ' + distribution[i]).join(' · ');
  byId('speciesDiets').hidden = !member;
  byId('speciesFollow').hidden = !member;
  byId('speciesFollow').textContent = 'Follow ' + tag(member ?? 0);
  byId('firstMember').textContent = 'Founder ' + tag(group.founder);
  fillTable('speciesTraits', group.traits, member ? average : null);
}

function explore(group) {
  showBranches(group);
  showTraits(group);
  const selected = byId('speciesList').querySelector('[aria-current]');
  selected?.removeAttribute('aria-current');
  const current = byId('speciesList').querySelector('[data-species="' + group.id + '"]');
  current.setAttribute('aria-current', 'true');
  current.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  dialog.scrollTop = 0;
}

export function showSpecies(data) {
  nodes = new Map(data.nodes.map((item) => [item.id, item]));
  byId('speciesList').replaceChildren(...data.nodes.map(branch));
  dialog.showModal();
  explore(nodes.get(data.id) ?? data.nodes[0]);
}

export function bindSpecies(send, locate, colorBySpecies) {
  for (const key of ['selectedSpecies', 'dominant', 'openSpecies']) {
    const button = byId(key);
    button.onclick = () => send('species', Number(button.dataset.species ?? 0));
  }
  byId('speciesColors').onchange = (e) => colorBySpecies(e.target.checked);
  byId('closeSpecies').onclick = () => dialog.close();
  byId('speciesFollow').onclick = () => {
    locate(member);
    dialog.close();
  };
  dialog.onclose = () => {
    nodes = null;
    byId('speciesList').replaceChildren();
    send('species', null);
  };
}
