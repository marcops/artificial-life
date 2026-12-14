import { clamp } from '../simulation/rules.js';

const FOLLOW_ZOOM = 2.4;
const MAX_ZOOM = 4;

export class Camera {
  constructor(size) {
    this.size = size;
    this.center();
  }

  center() {
    this.cx = this.size / 2;
    this.cy = this.size / 2;
    this.zoom = 1;
    this.following = false;
  }

  follow() {
    this.following = true;
    this.zoom = FOLLOW_ZOOM;
  }

  project(width, height, bottom, target) {
    const padding = Math.min(32, width * 0.045);
    const sx = ((width - 2 * padding) * this.zoom) / this.size;
    const sy = (Math.max(1, height - padding - bottom) * this.zoom) / this.size;
    const edge = this.size / (2 * this.zoom);
    const focus = this.following ? target : null;
    this.cx = clamp(focus?.x ?? this.cx, edge, this.size - edge);
    this.cy = clamp(focus?.y ?? this.cy, edge, this.size - edge);
    const x = width / 2 - sx * this.cx;
    const y = (height + padding - bottom) / 2 - sy * this.cy;
    return { x, y, sx, sy };
  }

  pan(origin, dx, dy, projection) {
    if (this.zoom === 1) return;
    this.following = false;
    this.cx = origin.cx - dx / projection.sx;
    this.cy = origin.cy - dy / projection.sy;
  }

  zoomAt(x, y, delta, projection) {
    const old = this.zoom;
    this.zoom = clamp(old * Math.exp(-delta * 0.002), 1, MAX_ZOOM);
    if (this.zoom === 1) return this.center();
    if (this.following) return;
    // Keep the world point beneath the mouse fixed until the view hits an edge.
    const factor = 1 - old / this.zoom;
    this.cx += ((x - projection.x) / projection.sx - this.cx) * factor;
    this.cy += ((y - projection.y) / projection.sy - this.cy) * factor;
  }
}
