import { byId, format } from './dom.js';
import { describe } from './records.js';
import { HistoryRange, nearestIndex } from './range.js';
import { drawHistory, metrics } from './history-plot.js';

const dialog = byId('historyView');
const canvas = byId('historyPlot');
const slider = byId('panHistory');
const measure = byId('measure');
let range, events, time, drag, lastWindow;

function readout() {
  const point = range.selected;
  const labels = [];
  byId('sampleStep').textContent = 'Step ' + format(point.t);
  for (const key of Object.keys(metrics)) {
    const value = point[key];
    const label = value === undefined ? '–' : format(value) + (key === 'diversity' ? '%' : '');
    byId('sample-' + key).textContent = label;
    labels.push(metrics[key][0] + ' ' + label);
  }
  byId('prevSample').disabled = !range.index;
  byId('nextSample').disabled = range.index === range.points.length - 1;
  canvas.setAttribute('aria-label', 'Step ' + format(point.t) + ', ' + labels.join(', '));
}

function eventButton(event) {
  const item = document.createElement('button');
  const step = document.createElement('small');
  step.textContent = 'Step ' + format(event.t);
  item.append(step, describe(event));
  item.title = 'Inspect the closest sample';
  item.onclick = () => {
    range.select(nearestIndex(range.points, event.t));
    render();
  };
  return item;
}

function controls(visible) {
  const { start, end, first, last, span, total } = range;
  byId('rangeText').textContent = 'Steps ' + format(start) + ' – ' + format(end);
  byId('historyZoom').textContent = format(Math.round((10 * total) / (span || 1)) / 10 || 1) + '×';
  slider.min = first;
  slider.max = last - span;
  slider.value = start;
  slider.disabled = span === total;
  byId('zoomIn').disabled = span <= range.minimum;
  byId('zoomOut').disabled = span === total;
  const list = byId('historyEvents');
  list.replaceChildren(...visible.map(eventButton));
  if (!visible.length) list.textContent = 'No recent timeline events in this interval.';
}

function render() {
  if (!dialog.open || !range) return;
  const visible = events.filter((e) => e.t >= range.start && e.t <= range.end);
  time = drawHistory(canvas, range, measure.value, visible);
  const key = range.start + '/' + range.end;
  if (key !== lastWindow) controls(visible);
  lastWindow = key;
  readout();
}

function zoom(factor, t) {
  range.zoom(factor, t);
  render();
}

function inspect(px) {
  const index = nearestIndex(range.points, time(px));
  if (range.index === index) return;
  range.index = index;
  range.keepVisible();
  render();
}

function bindPointer() {
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(e.deltaY < 0 ? 0.75 : 4 / 3, time(e.offsetX));
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.offsetX, start: range.start, id: e.pointerId };
    inspect(e.offsetX);
  };
  canvas.onpointermove = (e) => {
    if (!drag) return inspect(e.offsetX);
    if (drag.id !== e.pointerId || Math.abs(drag.x - e.offsetX) < 3) return;
    range.pan(drag.start + time(drag.x) - time(e.offsetX));
    render();
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
}

function bindNavigation() {
  byId('zoomIn').onclick = () => zoom(0.5);
  byId('zoomOut').onclick = () => zoom(2);
  byId('fitHistory').onclick = () => {
    range.fit();
    render();
  };
  slider.oninput = () => {
    range.pan(slider.valueAsNumber);
    render();
  };
  measure.onchange = render;
  byId('prevSample').onclick = () => {
    range.select(range.index - 1);
    render();
  };
  byId('nextSample').onclick = () => {
    range.select(range.index + 1);
    render();
  };
  dialog.onkeydown = (e) => {
    if (e.target === slider || e.target === measure) return;
    if (e.key === 'ArrowLeft') byId('prevSample').click();
    if (e.key === 'ArrowRight') byId('nextSample').click();
    if (e.key === '+' || e.key === '=') zoom(0.5);
    if (e.key === '-') zoom(2);
  };
}

export function showHistory(data) {
  range = new HistoryRange(data.points);
  events = data.events.reverse();
  byId('missingHistory').hidden = data.points[0].pop !== undefined;
  byId('historyEvents').style.height = Math.min(115, events.length * 38) + 'px';
  lastWindow = drag = null;
  dialog.showModal();
  dialog.scrollTop = 0;
  render();
}

export function bindHistory(send) {
  for (const [key, [label, color]] of Object.entries(metrics)) {
    const card = document.createElement('span');
    const value = document.createElement('b');
    value.id = 'sample-' + key;
    card.style.setProperty('--color', color);
    card.append(label, value);
    byId('sampleValues').append(card);
  }
  byId('graph').onclick = () => byId('openHistory').click();
  byId('openHistory').onclick = () => send('history', true);
  byId('closeHistory').onclick = () => dialog.close();
  dialog.onclose = () => {
    range = events = drag = null;
    send('history', null);
  };
  bindPointer();
  bindNavigation();
  new ResizeObserver(render).observe(canvas);
}
