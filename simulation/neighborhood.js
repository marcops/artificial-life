import { SIZE } from './rules.js';

// For small populations a direct scan costs less than filling the grids.
export const GRID_THRESHOLD = 150;

// Add each point to every cell it could reach. Queries read one bucket in
// original population order, preserving tie breaks and collision sums.
export class Neighborhood {
  constructor(radius, width = radius) {
    this.radius = radius;
    this.width = width;
    this.side = Math.ceil(SIZE / width);
    this.cells = Array.from({ length: this.side ** 2 }, () => []);
  }

  clear() {
    for (const cell of this.cells) {
      if (cell.length) cell.length = 0;
    }
  }

  add({ x, y }, value) {
    const { width, radius, side, cells } = this;
    const left = Math.max(0, Math.floor((x - radius) / width));
    const right = Math.min(side - 1, Math.floor((x + radius) / width));
    const top = Math.max(0, Math.floor((y - radius) / width));
    const bottom = Math.min(side - 1, Math.floor((y + radius) / width));
    for (let row = top; row <= bottom; row++) {
      for (let col = left; col <= right; col++) cells[row * side + col].push(value);
    }
  }

  around({ x, y }) {
    const col = Math.min(this.side - 1, Math.floor(x / this.width));
    const row = Math.min(this.side - 1, Math.floor(y / this.width));
    return this.cells[row * this.side + col];
  }
}
