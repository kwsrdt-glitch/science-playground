// 고양이·왕관·보석과 새 장치 그리기 (임시 그림: 제미나이 그림이 오면 바꾼다). 모두 가운데가 (0,0)
const path = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
const both = (g, fill, line, w = 3) => { g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = w; g.lineJoin = 'round'; g.stroke(); };
export function cat(g, i, { out, saved, scared, t = 0 } = {}) {
  const [hi, mid, line] = [['#ffd08a', '#f0a04b', '#9a5a1f'], ['#ffffff', '#d5d9e4', '#6b7288'], ['#a9acc0', '#757a94', '#3f4359']][i % 3];
  g.save(); g.translate(0, saved ? -Math.abs(Math.sin(t * 7)) * 9 : 0); g.lineCap = 'round';
  g.strokeStyle = mid; g.lineWidth = 7; g.beginPath(); g.moveTo(17, 18); g.quadraticCurveTo(34, 14 + Math.sin(t * 3) * 5, 25, -4); g.stroke();
  for (const s of [-1, 1]) { path(g, [[s * 21, -8], [s * 19, -27], [s * 5, -18]]); both(g, mid, line, 2.5); }
  const c = g.createRadialGradient(-7, -10, 2, 0, 0, 30); c.addColorStop(0, hi); c.addColorStop(1, mid);
  g.beginPath(); g.ellipse(0, 2, 24, 22, 0, 0, 7); both(g, c, line, 2.5);
  g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(0, 9, 11, 8, 0, 0, 7); g.fill();
  for (const s of [-1, 1]) { const x = s * 10; g.strokeStyle = g.fillStyle = '#2f2a3c'; g.lineWidth = 2.6; g.beginPath(); if (saved) { g.arc(x, 0, 4.5, Math.PI, 0); g.stroke(); } else if (out) { g.moveTo(x - 4, -5); g.lineTo(x + 4, 3); g.moveTo(x + 4, -5); g.lineTo(x - 4, 3); g.stroke(); } else { g.arc(x, -2, scared ? 5 : t % 3.6 < .12 ? 1 : 4, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 1.4, -3.6, 1.5, 0, 7); g.fill(); } }
  g.fillStyle = '#e8788a'; path(g, [[-3, 5], [3, 5], [0, 8.5]]); g.fill(); g.strokeStyle = '#2f2a3c'; g.lineWidth = 1.8; g.beginPath(); if (scared || out) g.arc(0, 14, 3, 0, 7); else { g.arc(-3.5, 9, 3.5, 0, Math.PI); g.moveTo(7, 9); g.arc(3.5, 9, 3.5, 0, Math.PI); } g.stroke();
  g.restore();
}
export function crown(g) {
  const c = g.createRadialGradient(-7, -8, 2, 0, 0, 23); c.addColorStop(0, '#fffbe0'); c.addColorStop(.5, '#ffd34e'); c.addColorStop(1, '#e39a1d');
  g.beginPath(); g.arc(0, 0, 21, 0, 7); both(g, c, '#a8690f', 2.5);
  path(g, [[-12, 9], [-14, -7], [-6, 0], [0, -12], [6, 0], [14, -7], [12, 9]]); both(g, '#fff4b8', '#a8690f', 2.5);
  g.fillStyle = '#e5484d'; g.beginPath(); g.arc(0, 4, 3.2, 0, 7); g.fill();
}
export function gem(g) {
  path(g, [[-20, -5], [-11, -19], [11, -19], [20, -5], [0, 19]]); const c = g.createLinearGradient(-18, -18, 14, 18); c.addColorStop(0, '#d9fbff'); c.addColorStop(.5, '#4cc9e8'); c.addColorStop(1, '#1c86c4'); both(g, c, '#155f92', 2.5);
  g.strokeStyle = '#ffffffc0'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(-20, -5); g.lineTo(20, -5); g.moveTo(-11, -19); g.lineTo(-6, -5); g.lineTo(0, 19); g.lineTo(6, -5); g.lineTo(11, -19); g.stroke();
}
export function icicle(g, len) {
  const a = -len / 3, b = len * 2 / 3, c = g.createLinearGradient(-20, 0, 20, 0); c.addColorStop(0, '#f4fcff'); c.addColorStop(.45, '#bfe8fa'); c.addColorStop(1, '#6fb9e2');
  path(g, [[-20, a], [20, a], [13, a + len * .4], [6, a + len * .7], [0, b], [-6, a + len * .66], [-14, a + len * .36]]); both(g, c, '#4b93c0', 2);
  g.strokeStyle = '#ffffffd0'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-10, a + 10); g.lineTo(-4, a + len * .55); g.stroke();
}
export function snowball(g, r) {
  const c = g.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r); c.addColorStop(0, '#ffffff'); c.addColorStop(.7, '#e9f3fb'); c.addColorStop(1, '#b4cfe4');
  g.beginPath(); g.arc(0, 0, r, 0, 7); both(g, c, '#8fb0ca', 2.5); g.strokeStyle = '#a9c5da'; g.lineWidth = 3; g.lineCap = 'round';
  for (const [x, y, q] of [[.4, .3, .3], [-.45, .35, .25], [.1, -.55, .28]]) { g.beginPath(); g.arc(x * r, y * r, q * r, .3, 2.2); g.stroke(); }
}
export function cart(g, iron, rock) {
  for (const x of [-22, 2, 24]) g.drawImage(rock, x - 17, -42 + Math.abs(x) * .18, 34, 32);
  path(g, [[-42, -22], [42, -22], [33, 14], [-33, 14]]); const c = g.createLinearGradient(0, -22, 0, 14); c.addColorStop(0, '#8b93a8'); c.addColorStop(1, '#4b5268'); both(g, c, '#2f3547', 3);
  g.strokeStyle = '#c3c9d8'; g.lineWidth = 3; g.beginPath(); g.moveTo(-39, -16); g.lineTo(39, -16); g.stroke();
  for (const x of [-20, 20]) { g.beginPath(); g.arc(x, 15, 10, 0, 7); both(g, '#d9a441', '#2f3547', 3.5); g.beginPath(); g.arc(x, 15, 3, 0, 7); g.fillStyle = '#2f3547'; g.fill(); }
}
export function snowHill(g, [x0, y0, x1, y1], GY) {
  const c = g.createLinearGradient(0, y0, 0, GY); c.addColorStop(0, '#ffffff'); c.addColorStop(.25, '#e6f1fa'); c.addColorStop(1, '#b7d0e6'); path(g, [[x0, y0], [x1, y1], [x1, GY], [x0, GY]]); g.fillStyle = c; g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0 + 6, y0 + 6); g.lineTo(x1 - 6, y1 + 6); g.stroke();
}
export function cushion(g, { x, w, y }, GY) {
  const h = GY - y, c = g.createLinearGradient(0, y, 0, GY); c.addColorStop(0, '#ffffff'); c.addColorStop(1, '#bdd5ea'); g.fillStyle = c; g.beginPath(); g.moveTo(x - w / 2 - 30, GY); g.bezierCurveTo(x - w / 2 - 8, y + h * .3, x - w / 2 + 6, y - 6, x - w / 4, y - 4); g.quadraticCurveTo(x, y - 14, x + w / 4, y - 4); g.bezierCurveTo(x + w / 2 - 6, y - 6, x + w / 2 + 8, y + h * .3, x + w / 2 + 30, GY); g.fill();
}
export function basket(g, { x, w, y, h }, front) {
  const L = x - w / 2, R = x + w / 2; if (!front) { g.fillStyle = '#7a4d2466'; path(g, [[L, y - h], [R, y - h], [R - 8, y], [L + 8, y]]); g.fill(); return; }
  path(g, [[L - 8, y - h], [R + 8, y - h], [R - 6, y + 2], [L + 6, y + 2]]); const c = g.createLinearGradient(0, y - h, 0, y); c.addColorStop(0, '#e0a860c8'); c.addColorStop(1, '#b87a3ce8'); both(g, c, '#7a4d24', 3);
  g.save(); g.clip(); g.strokeStyle = '#8c5a2a70'; g.lineWidth = 3; for (let i = L - h; i < R + h; i += 22) { g.beginPath(); g.moveTo(i, y); g.lineTo(i + h, y - h); g.moveTo(i, y - h); g.lineTo(i + h, y); g.stroke(); } g.restore();
  g.strokeStyle = '#f0c27c'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(L - 7, y - h); g.lineTo(R + 7, y - h); g.stroke();
}
export function ship(g, d, GY, plank) { // 선체, 물결
  const L = d.x - d.w / 2, R = d.x + d.w / 2, y = d.y, c = g.createLinearGradient(0, y, 0, GY); c.addColorStop(0, '#b9743a'); c.addColorStop(1, '#6e3d1c');
  g.beginPath(); g.moveTo(L - 6, y); g.lineTo(R + 70, y - 26); g.quadraticCurveTo(R + 20, GY + 10, R - 50, GY + 6); g.lineTo(L + 50, GY + 6); g.quadraticCurveTo(L + 4, GY - 20, L - 6, y); g.closePath(); both(g, c, '#4b2812', 3);
  g.strokeStyle = '#4b281260'; g.lineWidth = 3; for (const k of [.36, .68]) { g.beginPath(); g.moveTo(L + 12, y + (GY - y) * k); g.lineTo(R + 40 - 50 * k, y + (GY - y) * k); g.stroke(); }
  for (let x = L + 90; x < R - 30; x += 105) { g.beginPath(); g.arc(x, y + 48, 13, 0, 7); both(g, '#2f3a55', '#e0b060', 4); }
  g.fillStyle = '#4aa3d8b0'; g.beginPath(); g.moveTo(L - 50, GY + 8); for (let x = L - 50; x < R + 90; x += 40) g.quadraticCurveTo(x + 20, GY - 26, x + 40, GY - 10); g.lineTo(R + 110, GY + 8); g.fill();
  g.drawImage(plank, L, y, d.w, 22);
}
