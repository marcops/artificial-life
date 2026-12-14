export const tag = (id) => '#' + String(id).padStart(3, '0');

export function reticle(g, x, y, r, label, width) {
  g.strokeStyle = '#fffff2';
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    g.moveTo(x + (r - 4) * dx, y + (r - 4) * dy);
    g.lineTo(x + (r + 4) * dx, y + (r + 4) * dy);
  }
  g.font = '600 13px system-ui';
  const w = g.measureText(label).width + 14;
  const dx = x + r + w + 10 > width ? -1 : 1,
    dy = y < r + 26 ? 1 : -1;
  const tx = x + dx * (r + 5),
    ty = y + dy * (r + 5);
  g.moveTo(x + dx * r * 0.707, y + dy * r * 0.707);
  g.lineTo(tx, ty);
  g.stroke();

  drawLabel(g, dx < 0 ? tx - w : tx, ty, w, label);
}

function drawLabel(g, left, ty, w, label) {
  g.beginPath();
  g.roundRect(left, ty - 11, w, 22, 5);
  g.fillStyle = '#061211eb';
  g.fill();
  g.stroke();
  g.fillStyle = '#fffef4';
  g.fillText(label, left + 7, ty + 4.5);
}
