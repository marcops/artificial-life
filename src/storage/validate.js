export function check(valid) {
  if (!valid) throw new Error('Invalid or incompatible save file.');
}

export const number = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
export const integer = (value, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(value) && number(value, min, max);
export const list = (items, min, max = min) => Array.isArray(items) && integer(items.length, min, max);
