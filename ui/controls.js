import { byId, format } from './dom.js';
import { BASE_RATE } from '../playback.js';
import { CYCLE } from '../simulation/climate.js';

const speeds = document.querySelectorAll('[data-speed]');
let sample;

export function status(text) {
  byId('state').textContent = text;
  byId('state').classList.toggle('live', text === 'Live');
}

function updateLabels() {
  byId('countValue').textContent = byId('count').value;
  byId('mutationValue').textContent = Number(byId('mutation').value).toFixed(2);
}

function showSettings({ mutation, learning, allowExtinction }) {
  byId('mutation').value = mutation;
  byId('learning').checked = learning;
  byId('allowExtinction').checked = allowExtinction;
  updateLabels();
}

export function initializeControls(config) {
  byId('base').textContent = BASE_RATE;
  byId('count').value = config.n_start;
  showSettings(config);
}

function showPlayback({ paused, speed, stats }) {
  const extinct = !stats.pop;
  status(extinct ? 'Extinct' : paused ? 'Paused' : 'Live');
  byId('extinct').hidden = !extinct;
  byId('follow').hidden = extinct;
  byId('pause').disabled = extinct;
  byId('allowExtinction').disabled = extinct;
  if (extinct) byId('lastStep').textContent = 'The last organism died at step ' + format(stats.t) + '.';
  const icon = paused ? 'M6 3l15 9-15 9z' : 'M5 4h5v16H5zm9 0h5v16h-5z';
  byId('playIcon').setAttribute('d', icon);
  const label = paused ? 'Resume' : 'Pause';
  byId('pause').title = label + ' (Space)';
  byId('pause').setAttribute('aria-label', label);
  for (const button of speeds) {
    button.disabled = extinct;
    button.setAttribute('aria-pressed', Number(button.dataset.speed) === speed);
  }
  byId('rate').hidden = true;
}

function showWeather({ climate, stats }) {
  const weather = byId('weather');
  weather.hidden = !climate || !stats.pop;
  if (weather.hidden) return;
  const names = {
    drought: 'Drought',
    bloom: 'Plant bloom',
    shortage: 'Food shortage',
    cold: 'Cold snap',
    heat: 'Heat wave',
  };
  const left = climate.start + climate.duration - (stats.t % CYCLE);
  weather.dataset.type = climate.type;
  weather.textContent = names[climate.type] + ' · ' + format(left) + ' steps left';
}

export function updateControls(frame, previous) {
  const now = performance.now();
  const { stats, speed, paused } = frame;
  showWeather(frame);
  if (
    previous?.stats.learning !== stats.learning ||
    previous?.stats.mutation !== stats.mutation ||
    previous?.stats.allowExtinction !== stats.allowExtinction
  ) {
    showSettings(stats);
  }
  // Resuming a hidden tab or closing a history view sends the same step again.
  if (speed !== previous?.speed || paused !== previous?.paused || stats.t === previous?.stats.t) {
    showPlayback(frame);
    sample = { now, step: stats.t };
  }
  if (paused || speed <= 1 || now - sample.now < 1500) return;
  const actual = ((stats.t - sample.step) * 1000) / (now - sample.now) / BASE_RATE;
  byId('rate').textContent = 'Actual speed ' + format(Math.round(actual * 10) / 10) + '×';
  byId('rate').hidden = actual > speed * 0.93;
  sample = { now, step: stats.t };
}

function handleSpace(event) {
  if (event.code === 'Space' && !event.repeat && !event.target.closest('button,input,dialog')) {
    event.preventDefault();
    byId('pause').click();
  }
}

export function bindControls({ send, follow, locate, showStats, isPaused }) {
  byId('pause').onclick = () => send('pause', !isPaused());
  for (const button of speeds) button.onclick = () => send('speed', Number(button.dataset.speed));
  byId('follow').onclick = follow;
  byId('locate').onclick = locate;
  byId('explain').onclick = () => byId('evolutionHelp').showModal();
  byId('options').onclick = () => {
    showStats();
    byId('settings').showModal();
  };
  byId('count').oninput = updateLabels;
  byId('mutation').oninput = updateLabels;
  byId('mutation').onchange = (event) => send('mutation', Number(event.target.value));
  byId('learning').onchange = (event) => send('learning', event.target.checked);
  byId('allowExtinction').onchange = (event) => send('allowExtinction', event.target.checked);
  byId('startOver').onclick = () => byId('reset').click();
  byId('reset').onclick = () => {
    byId('initialPop').textContent = byId('count').value;
    byId('restart').returnValue = '';
    byId('restart').showModal();
  };
  byId('restart').onclose = () => {
    if (byId('restart').returnValue === 'reset') send('reset', Number(byId('count').value));
  };
  window.addEventListener('keydown', handleSpace);
}
