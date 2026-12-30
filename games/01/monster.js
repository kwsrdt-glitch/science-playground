// 몬스터 그리기 (임시 그림: 제미나이 그림이 오면 바꾼다). 가운데가 (0,0), 너비 54 · 높이 52
const SKIN = [['#b58cf0', '#7d4fc9', '#54308f'], ['#7fd6a0', '#3a9f68', '#22693f'], ['#ff9f8a', '#e2604c', '#9c3426']];
export function monster(g, i, { out, scared, tease, t = 0, look }) {
  const [hi, mid, line] = SKIN[i % 3], hop = tease ? -Math.abs(Math.sin(t * 9)) * 7 : 0, puff = out ? 1 : 1 + Math.sin(t * 2.4) * .02;
  g.save(); g.translate(0, hop); g.scale(2 - puff, puff); g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = line; g.lineWidth = 3;
  g.fillStyle = '#fff1d0'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 9, -20); g.quadraticCurveTo(s * 14, -30, s * 21, -32); g.quadraticCurveTo(s * 23, -22, s * 19, -13); g.closePath(); g.fill(); g.stroke(); }
  const c = g.createRadialGradient(-8, -12, 3, 0, 2, 34); c.addColorStop(0, hi); c.addColorStop(1, mid); g.fillStyle = c;
  g.beginPath(); g.moveTo(-26, 16); g.bezierCurveTo(-30, -12, -18, -25, 0, -25); g.bezierCurveTo(18, -25, 30, -12, 26, 16); g.quadraticCurveTo(26, 25, 17, 25); g.lineTo(-17, 25); g.quadraticCurveTo(-26, 25, -26, 16); g.fill(); g.stroke();
  g.fillStyle = '#ffffff40'; g.beginPath(); g.ellipse(-12, -15, 7, 4, -.6, 0, 7); g.fill();
  const wide = out || scared, blink = !wide && t % 3.3 < .12, r = wide ? 9 : 7.5;
  for (const s of [-1, 1]) {
    const x = s * 10, y = -5;
    if (blink || tease && !wide) { g.lineWidth = 2.6; g.beginPath(); g.arc(x, y + 3, 5.5, Math.PI, 0); g.stroke(); continue; }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.lineWidth = 1.6; g.stroke();
    const a = look ?? Math.PI, d = out ? 0 : 3; g.fillStyle = '#2a2340'; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, wide ? 2.6 : 3.8, 0, 7); g.fill();
    if (!wide) { g.lineWidth = 3; g.beginPath(); g.moveTo(x - s * 7, y - 6); g.lineTo(x + s * 7, y - 10); g.stroke(); }
  }
  g.fillStyle = '#4a1f36';
  if (out) { g.beginPath(); g.ellipse(0, 13, 8, 9, 0, 0, 7); g.fill(); g.fillStyle = '#ff8fa0'; g.beginPath(); g.ellipse(0, 18, 5, 3.5, 0, 0, 7); g.fill(); }
  else if (scared) { g.lineWidth = 2.6; g.beginPath(); g.moveTo(-8, 13); for (let k = 0; k < 4; k++) g.lineTo(-4 + k * 4, k % 2 ? 13 : 10); g.stroke(); }
  else { g.beginPath(); g.moveTo(-11, 8); g.quadraticCurveTo(0, tease ? 24 : 18, 11, 8); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-7, 9); g.lineTo(-3, 9); g.lineTo(-5, 13); g.closePath(); g.moveTo(3, 9); g.lineTo(7, 9); g.lineTo(5, 13); g.closePath(); g.fill(); }
  g.restore();
}
