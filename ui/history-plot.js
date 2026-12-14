import { format } from './dom.js';
import { clamp } from '../simulation/rules.js';

export const metrics = {
  gen_max: ['Highest gen.', '#91fac0'],
  gen: ['Average gen.', '#bca2ff'],
  pop: ['Population', '#84dcff'],
  living: ['Living species', '#ffc083'],
  diversity: ['Diversity', '#f7a4d5'],
};

function prepare(canvas) {
  const ratio = Math.min(2, devicePixelRatio);
  const w = Math.round(canvas.clientWidth * ratio),
    h = Math.round(canvas.clientHeight * ratio);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  ctx.font = '12px system-ui';
  return ctx;
}

function scale(canvas, range, values, percent) {
  const width = canvas.clientWidth,
    height = canvas.clientHeight;
  const ctx = prepare(canvas);
  const low = Math.max(0, Math.floor(Math.min(...values) - 1));
  const tick = Math.max(1, Math.ceil((Math.max(...values) - low) / 4));
  const left = ctx.measureText(format(low + 4 * tick) + (percent ? '%' : '')).width + 12;
  const length = width - left - 7;
  const bottom = height - 26;
  return {
    ctx,
    left,
    bottom,
    width,
    low,
    tick,
    percent,
    length,
    x: (t) => left + (length * (t - range.start)) / Math.max(1, range.span),
    y: (v) => bottom - ((bottom - 10) * (v - low)) / (4 * tick),
    time: (px) => range.start + clamp((px - left) / length, 0, 1) * range.span,
  };
}

function axes({ ctx, left, bottom, width, low, tick, y, x, percent, length }, range) {
  ctx.textAlign = 'right';
  for (let i = 0; i < 5; i++) {
    const v = low + i * tick;
    ctx.fillStyle = '#334643';
    ctx.fillRect(left, y(v), width - left - 6, 1);
    ctx.fillStyle = '#bdd4ce';
    ctx.fillText(format(v) + (percent ? '%' : ''), left - 9, y(v) + 4);
  }
  const spacing = ctx.measureText(format(range.end)).width + 36;
  const ticks = Math.max(1, Math.min(range.span, Math.floor(length / spacing)));
  for (let i = 0; i <= ticks; i++) {
    const t = range.start + Math.round((range.span * i) / ticks);
    ctx.textAlign = i === 0 ? 'left' : i === ticks ? 'right' : 'center';
    ctx.fillText(format(t), x(t), bottom + 21);
    if (!range.span) break;
  }
}

function series({ ctx, x, y }, points, key, selected) {
  const color = metrics[key][1];
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const point of points) ctx.lineTo(x(point.t), y(point[key]));
  ctx.stroke();
  if (selected[key] === undefined && points.length !== 1) return;
  const focus = selected[key] === undefined ? points[0] : selected;
  ctx.beginPath();
  ctx.arc(x(focus.t), y(focus[key]), 4, 0, Math.PI * 2);
  ctx.fill();
}

function markers({ ctx, x, bottom }, range, events) {
  ctx.fillStyle = '#c9ebe5aa';
  ctx.fillRect(x(range.selected.t), 6, 1, bottom - 5);
  ctx.fillStyle = '#ffd276';
  for (const event of events) ctx.fillRect(x(event.t) - 1, bottom - 6, 2, 7);
}

export function drawHistory(canvas, range, metric, events) {
  const keys = metric === 'gen_max' ? ['gen_max', 'gen'] : [metric];
  const visible = range.points.filter(
    (p) => p.t >= range.start && p.t <= range.end && p[metric] !== undefined,
  );
  const values = visible.flatMap((p) => keys.map((key) => p[key]));
  const grid = scale(canvas, range, values.length ? values : [0], metric === 'diversity');
  axes(grid, range);
  markers(grid, range, events);
  if (!visible.length) {
    grid.ctx.textAlign = 'center';
    grid.ctx.fillText('No samples in this interval', grid.width / 2, grid.bottom / 2);
  } else {
    for (const key of keys) series(grid, visible, key, range.selected);
  }
  return grid.time;
}
