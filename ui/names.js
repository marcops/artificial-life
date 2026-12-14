import { speciesColor } from '../render/sprites.js';

const roots = 'Aqu Lum Vel Sol Ner Cor Mar Vitr Riv Aur Lun Flor Nov Cal Stell Vent'.split(' ');
const endings = 'alis ina ora aris ella ius ica ata era ensis osa aria atax ula ida ion'.split(' ');

export function speciesName(id) {
  const i = id - 1;
  const group = Math.floor(i / roots.length);
  const cycle = Math.floor(group / endings.length);
  return (
    roots[i % roots.length] + endings[(i + group) % endings.length] + (cycle ? ' ' + (cycle + 1) : '')
  );
}

export function labelSpecies(element, id) {
  element.style.setProperty('--color', speciesColor(id));
  element.dataset.species = id;
  element.textContent = speciesName(id);
}
