// 고양이·왕관·보석과 새 장치 그리기. 모두 가운데가 (0,0)
let img; export const useThings = i => { img = i; };
export function cat(g, i, { out, saved, scared, t = 0 } = {}) { // 0 편안, 1 겁먹음, 2 웃음
  g.save(); g.translate(0, saved ? -Math.abs(Math.sin(t * 7)) * 9 : 0); g.drawImage(img[`cat${i % 3}${saved ? 2 : out || scared ? 1 : 0}`], -36, -28, 72, 52); g.restore();
}
export const crown = g => g.drawImage(img.crown, -23, -23, 46, 46);
export const gem = g => g.drawImage(img.gem, -24, -23, 48, 43);
export const icicle = (g, len) => g.drawImage(img.icicle, -25, -len / 3, 50, len);
export const snowball = (g, r) => g.drawImage(img.snow, -r * 1.04, -r * 1.04, r * 2.08, r * 2.08);
export const boulder = (g, r) => g.drawImage(img.boulder, -r * 1.04, -r * 1.04, r * 2.08, r * 2.08);
export const cart = g => g.drawImage(img.cart, -47, -49, 94, 75);
export function snowHill(g, [x0, y0, x1, y1], GY) {
  const c = g.createLinearGradient(0, y0, 0, GY); c.addColorStop(0, '#ffffff'); c.addColorStop(.25, '#e6f1fa'); c.addColorStop(1, '#b7d0e6'); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x1, GY); g.lineTo(x0, GY); g.fillStyle = c; g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0 + 6, y0 + 6); g.lineTo(x1 - 6, y1 + 6); g.stroke();
}
export const cushion = (g, { x, w, y }, GY) => g.drawImage(img.cushion, x - w / 2 - 34, y - 14, w + 68, GY - y + 18);
// 바구니: 뒤에 통째로 그리고, 아래쪽만 한 번 더 덮어 왕관이 안에 담겨 보이게
export function basket(g, { x, w, y, h }, front) {
  const W = w + 30, L = x - W / 2, T = y - h - 20, H = h + 26, draw = () => g.drawImage(img.basket, L, T, W, H);
  if (!front) return draw();
  g.save(); g.beginPath(); g.moveTo(L, T + H * .17); g.bezierCurveTo(L + W * .12, T + H * .48, L + W * .88, T + H * .48, L + W, T + H * .17); g.lineTo(L + W, T + H); g.lineTo(L, T + H); g.closePath(); g.clip(); draw(); g.restore();
}
export function ship(g, d, GY, plank) { // 선체, 물결
  const L = d.x - d.w / 2, R = d.x + d.w / 2, y = d.y, H = (GY + 8 - y) / .63;
  g.drawImage(img.ship, L - 80, y - H * .37, d.w + 180, H);
  g.fillStyle = '#4aa3d8b0'; g.beginPath(); g.moveTo(L - 90, GY + 8); for (let x = L - 90; x < R + 90; x += 40) g.quadraticCurveTo(x + 20, GY - 22, x + 40, GY - 8); g.lineTo(R + 120, GY + 8); g.fill();
  g.drawImage(plank, L, y, d.w, 22);
}
