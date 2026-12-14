import { clamp, SAMPLE_INTERVAL } from '../simulation/rules.js';

export function nearestIndex(points, t) {
  let lo = 0,
    hi = points.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (points[mid].t < t) lo = mid + 1;
    else hi = mid;
  }
  return lo && t - points[lo - 1].t <= points[lo].t - t ? lo - 1 : lo;
}

export class HistoryRange {
  constructor(points) {
    this.points = points;
    this.first = points[0].t;
    this.last = points.at(-1).t;
    this.total = this.last - this.first;
    this.fit();
  }

  fit() {
    this.start = this.first;
    this.span = this.total;
    this.index = this.points.length - 1;
  }

  get end() {
    return this.start + this.span;
  }

  get selected() {
    return this.points[this.index];
  }

  select(index) {
    this.index = clamp(index, 0, this.points.length - 1);
    const t = this.selected.t;
    this.start = clamp(this.start, t - this.span, t);
  }

  pan(start) {
    const offset = this.selected.t - this.start;
    this.start = clamp(Math.round(start), this.first, this.last - this.span);
    this.index = nearestIndex(this.points, this.start + offset);
    this.keepVisible();
  }

  keepVisible() {
    if (this.selected.t < this.start && this.points[this.index + 1]?.t <= this.end) this.index++;
    if (this.selected.t > this.end && this.points[this.index - 1]?.t >= this.start) this.index--;
    // Snap to a stored point if the interval falls in a gap in older history.
    this.select(this.index);
  }

  zoom(factor, t = this.selected.t) {
    if (!this.total) return;
    const span = clamp(Math.round(this.span * factor), this.minimum, this.total);
    const next = t - ((t - this.start) * span) / this.span;
    this.span = span;
    this.start = clamp(Math.round(next), this.first, this.last - span);
    this.index = nearestIndex(this.points, t);
    this.keepVisible();
  }

  get minimum() {
    return Math.min(this.total, 2 * SAMPLE_INTERVAL);
  }
}
