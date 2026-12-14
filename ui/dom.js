export const byId = (id) => document.getElementById(id);
const numbers = new Intl.NumberFormat('en-US');
export const format = (value) => numbers.format(value);
