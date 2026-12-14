import { bindSpecies, showSpecies, updateSpecies } from './ui/species.js';
import { bindHistory, showHistory } from './ui/history.js';
import * as habitat from './render/habitat.js';
import { inspect, resetInspector, showExtras, showRecord } from './ui/inspector.js';
import { bindControls, initializeControls, status, updateControls } from './ui/controls.js';
import { bindFiles, handleFileMessage } from './ui/files.js';
import { recordSample, resetChart } from './ui/chart.js';
import { bindRecords, updateRecords } from './ui/records.js';
import { bindGenetics, showTree } from './ui/genetics.js';
import { BASE_RATE } from './playback.js';

const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
let frame;

function send(cmd, value) {
  worker.postMessage({ cmd, value });
}

function initialize(world) {
  frame = null;
  initializeControls(world.config);
  resetInspector();
  resetChart(world.history);
  habitat.reset(world, (body, following) => inspect(body, following, frame));
}

function render(next) {
  updateControls(next, frame);
  showRecord(next.stats, frame?.stats);
  updateRecords(next);
  updateSpecies(next);
  frame = next;
  recordSample(frame.hist);
  habitat.update(frame, BASE_RATE);
}

worker.onerror = () => status('Could not start the simulation');
worker.onmessage = ({ data }) => {
  if (data.type === 'init') initialize(data);
  else if (data.type === 'frame') render(data);
  else if (data.type === 'tree') showTree(data);
  else if (data.type === 'species') showSpecies(data);
  else if (data.type === 'history') showHistory(data);
  else handleFileMessage(data);
};

bindFiles(send);
bindSpecies(send, habitat.locate, habitat.colorBySpecies);
bindHistory(send);
bindRecords(habitat.locate);
bindGenetics(send, habitat.locate, habitat.selectedId);
bindControls({
  send,
  follow: habitat.follow,
  locate: () => habitat.locate(frame?.stats.record?.id),
  showStats: () => showExtras(frame?.stats),
  isPaused: () => frame?.paused,
});

const syncVisibility = () => send('visible', !document.hidden);
document.addEventListener('visibilitychange', syncVisibility);
window.addEventListener('pagehide', () => send('visible', false));
window.addEventListener('pageshow', (event) => {
  if (event.persisted) syncVisibility();
});
syncVisibility();
