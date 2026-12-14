import { byId, format } from './dom.js';
import { HISTORY_LIMIT, MIN_AGE } from '../simulation/rules.js';

const chart = byId('graph');
const ctx = chart.getContext('2d');
let samples = [];

export function resetChart(history) {
  samples = history;
  byId('openHistory').disabled = false;
  plot();
}

export function recordSample(sample) {
  if (!sample || samples.at(-1)?.t === sample.t) return;
  samples.push(sample);
  if (samples.length > HISTORY_LIMIT) samples.shift();
  plot();
}

function scaleChart(width, height) {
  const ratio = Math.min(2, devicePixelRatio);
  chart.width = width * ratio;
  chart.height = height * ratio;
  ctx.scale(ratio, ratio);
  ctx.font = '11px system-ui';
  ctx.fillStyle = '#c2d3d0';
  const low = samples[0].t;
  const high = Math.max(low + 200, samples.at(-1).t);
  const tick = Math.max(1, Math.ceil(Math.max(...samples.map((point) => point.gen_max)) / 4));
  const left = ctx.measureText(format(tick * 4)).width + 9;
  return {
    low,
    high,
    tick,
    left,
    width,
    height,
    x: (t) => left + ((width - left - 5) * (t - low)) / (high - low),
    y: (value) => 9 + (height - 32) * (1 - value / (tick * 4)),
  };
}

function drawAxes({ tick, low, high, x, y, width, height, left }) {
  ctx.textAlign = 'right';
  for (let i = 0; i < 5; i++) {
    ctx.fillText(format(tick * i), left - 7, y(tick * i) + 4);
    ctx.fillStyle = '#334643';
    ctx.fillRect(left, y(tick * i), width - left - 5, 1);
    ctx.fillStyle = '#c2d3d0';
  }
  const marks = Math.max(2, Math.floor((width - left) / 68));
  for (let i = 0; i <= marks; i++) {
    const t = Math.round(low + ((high - low) * i) / marks);
    ctx.textAlign = i === 0 ? 'left' : i === marks ? 'right' : 'center';
    ctx.fillText(format(t), x(t), height - 3);
  }
}

function drawSeries({ x, y }, key, color) {
  ctx.beginPath();
  ctx.lineWidth = 2;
  ctx.strokeStyle = color;
  let previous = samples[0][key];
  for (const sample of samples) {
    if (key === 'gen_max') ctx.lineTo(x(sample.t), y(previous));
    ctx.lineTo(x(sample.t), y(sample[key]));
    previous = sample[key];
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x(samples.at(-1).t), y(previous), 3, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function plot() {
  const latest = samples.at(-1);
  if (!latest || !chart.clientWidth || !chart.clientHeight) return;
  const scale = scaleChart(chart.clientWidth, chart.clientHeight);
  drawAxes(scale);
  drawSeries(scale, 'gen_max', '#91fac0');
  drawSeries(scale, 'gen', '#bca2ff');
  if (latest.t <= MIN_AGE && latest.gen_max === 0) {
    ctx.textAlign = 'center';
    ctx.font = '13px system-ui';
    ctx.fillStyle = '#b9ccca';
    const { x, y, low, high, tick } = scale;
    ctx.fillText('Births can begin after step ' + format(MIN_AGE), x((low + high) / 2), y(tick * 2) - 6);
  }
  chart.setAttribute(
    'aria-label',
    'Highest generation ' + latest.gen_max + ', average ' + format(latest.gen),
  );
}
new ResizeObserver(plot).observe(chart);
