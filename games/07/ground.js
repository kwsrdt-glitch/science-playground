// 땅 그리기: 흙층, 굴 뒤쪽 벽돌 벽, 바위. 모두 코드로 그린다. 좌표는 판(960×540)이고 좌우로 L 부터 너비 Z 만큼 채운다
import { DIG } from './rules.js';
const rnd = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const wave = (x, k) => Math.sin(x * .011 + k * 2.1) * 9 + Math.sin(x * .027 + k * 4.7) * 4 + Math.sin(x * .071 + k) * 1.5;
export const INK = '#2a2238', RIM = '#f4bf86';
// 둘레를 조금씩 어긋나게 한 둥근 네모. r 모서리, amp 울퉁불퉁한 정도
export function lump(q, x, y, w, h, r, amp) {
  const P = [], k = Math.min(r, w / 2, h / 2), go = (x0, y0, x1, y1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 24)); for (let i = 0; i < n; i++) P.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]); };
  go(x + k, y, x + w - k, y); go(x + w - k, y, x + w, y + k); go(x + w, y + k, x + w, y + h - k); go(x + w, y + h - k, x + w - k, y + h); go(x + w - k, y + h, x + k, y + h); go(x + k, y + h, x, y + h - k); go(x, y + h - k, x, y + k); go(x, y + k, x + k, y);
  const Q = P.map(([a, b], i) => [a + (rnd(a + i, b) - .5) * 2 * amp, b + (rnd(b + i, a) - .5) * 2 * amp]), m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = Q.length; q.beginPath(); q.moveTo(...m(Q[n - 1], Q[0])); for (let i = 0; i < n; i++) q.quadraticCurveTo(...Q[i], ...m(Q[i], Q[(i + 1) % n])); q.closePath();
}
// 굴 뒤쪽 벽
export function wall(q, L, Z) {
  q.fillStyle = '#10272f'; q.fillRect(L, 80, Z, 480); const C = ['#1d434b', '#214b52', '#1a3c45', '#26545a', '#1f474e'];
  for (let j = 0, y = 84; y < 560; j++, y += 21) for (let i = Math.floor(L / 46) - 1, x; (x = i * 46 + (j % 2) * 23) < L + Z; i++) { const k = rnd(i, j), a = k * 3 - 1.5; q.fillStyle = C[k * 5 | 0]; q.beginPath(); q.roundRect(x + 2, y + 2 + a * .4, 42 - k * 3, 17, 3); q.fill(); q.fillStyle = '#ffffff10'; q.fillRect(x + 5, y + 3, 34, 2); if (k > .82) { q.strokeStyle = '#10272f'; q.lineWidth = 1.5; q.beginPath(); q.moveTo(x + 14, y + 3); q.lineTo(x + 19, y + 9); q.lineTo(x + 16, y + 17); q.stroke(); } }
}
// 흙: 물결 모양으로 나뉜 층, 자갈, 긁힌 자국
export function soilOf(q, L, Z) {
  const B = [[80, '#a8683c'], [158, '#bb7a46'], [262, '#a5633a'], [352, '#b87443'], [446, '#98582f']];
  B.forEach(([y, c], k) => { q.fillStyle = c; q.beginPath(); q.moveTo(L, 560); for (let x = L; x <= L + Z + 12; x += 12) q.lineTo(x, k ? y + wave(x, k) : 74); q.lineTo(L + Z + 12, 560); q.closePath(); q.fill(); if (k) { q.strokeStyle = '#6f3d1e55'; q.lineWidth = 3; q.beginPath(); for (let x = L; x <= L + Z + 12; x += 12) q[x === L ? 'moveTo' : 'lineTo'](x, y + wave(x, k)); q.stroke(); q.strokeStyle = '#ffd9a030'; q.beginPath(); for (let x = L; x <= L + Z + 12; x += 12) q[x === L ? 'moveTo' : 'lineTo'](x, y + 4 + wave(x, k)); q.stroke(); } });
  q.lineCap = q.lineJoin = 'round';
  for (let i = Math.floor(L / 30) - 1; i * 30 < L + Z; i++) for (let j = 0; j < 16; j++) { const k = rnd(i, j), x = i * 30 + rnd(j, i) * 30, y = 104 + j * 28 + rnd(i + 9, j) * 20, b = B.findLastIndex(([t], n) => !n || y > t + wave(x, n)), deep = b === 2 || b === 4;
    if (deep && k < .5) { const a = 4 + rnd(i, j + 40) * 9, h = a * (.6 + k * .5); q.save(); q.translate(x, y); q.rotate((k - .25) * 1.6); q.fillStyle = '#7d4522'; q.beginPath(); q.ellipse(0, 0, a, h, 0, 0, 7); q.fill(); q.fillStyle = '#8f5430'; q.beginPath(); q.ellipse(0, h * .18, a * .78, h * .7, 0, 0, 7); q.fill(); q.restore(); }
    else if (!deep && k < .34) { q.strokeStyle = '#8a4f2a80'; q.lineWidth = 2.4; q.beginPath(); q.moveTo(x, y); q.lineTo(x + 9 + k * 14, y - 4); q.lineTo(x + 20 + k * 20, y + 1); q.stroke(); q.strokeStyle = '#ffdca92e'; q.beginPath(); q.moveTo(x + 2, y + 3); q.lineTo(x + 10 + k * 14, y - 1); q.stroke(); } }
}
// 판 자리 하나. 울퉁불퉁한 반지름은 자리마다 늘 같다
export function groove(q, x0, y0, x1, y1, e = 0) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6)); q.globalCompositeOperation = 'destination-out'; q.fillStyle = '#000'; q.beginPath(); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n, r = DIG + .5 + e + Math.sin(x * .19 + y * .13) * 1.1 + Math.sin(x * .071 - y * .23) * 1.3; q.moveTo(x + r, y); q.arc(x, y, r, 0, 7); } q.fill(); q.globalCompositeOperation = 'source-over';
}
// 바위: mask(q) 가 그린 모양을 한 덩어리로 이어서 테두리, 윗면 빛, 아래 그늘, 구멍을 넣는다. sheet 는 빈 판을 만드는 함수
export function rockOf(sheet, mask, L, Z, px) {
  const m = sheet(); m.fillStyle = '#000'; mask(m); const shift = (q, dx, dy) => { q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.drawImage(m.canvas, dx * px, dy * px); q.restore(); };
  const tint = (c, f) => { const t = sheet(); f(t); t.globalCompositeOperation = 'source-in'; t.fillStyle = c; t.fillRect(L - 9, -99, Z + 18, 800); return t; }, put = (q, t) => { q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.drawImage(t.canvas, 0, 0); q.restore(); };
  const q = sheet(); put(q, tint(INK, t => { for (let i = 0; i < 16; i++) shift(t, Math.cos(i * .3927) * 3.6, Math.sin(i * .3927) * 3.6); }));
  const b = tint('#767a97', t => shift(t, 0, 0)); b.globalCompositeOperation = 'source-atop';
  for (let i = Math.floor(L / 44) - 1; i * 44 < L + Z; i++) for (let j = 0; j < 11; j++) { const k = rnd(i + 3, j + 5), x = i * 44 + rnd(j, i) * 44, y = 84 + j * 44 + rnd(i, j + 2) * 40; if (k < .5) { const r = 4 + k * 17; b.fillStyle = '#5d6180'; b.beginPath(); b.ellipse(x, y, r, r * .86, 0, 0, 7); b.fill(); b.fillStyle = '#686c8a'; b.beginPath(); b.ellipse(x + 1, y + r * .2, r * .78, r * .62, 0, 0, 7); b.fill(); } else if (k > .8) { b.strokeStyle = '#5d6180'; b.lineWidth = 2.5; b.beginPath(); b.moveTo(x, y); b.lineTo(x + 12, y + 7); b.lineTo(x + 9, y + 17); b.stroke(); } }
  const edge = (c, dy) => { const t = tint(c, t => { shift(t, 0, 0); t.globalCompositeOperation = 'destination-out'; shift(t, 0, dy); }); put(b, t); }; edge('#a3a8c4', 6); edge('#565a78', -6); put(q, b); return q;
}
// 뜨거운 돌, 찬 돌을 끼우는 쇠틀
export function frameOf(q, x, y, w, h) { q.beginPath(); q.roundRect(x - 5, y - 1, w + 10, h + 6, 7); q.fillStyle = '#4a4560'; q.fill(); q.strokeStyle = INK; q.lineWidth = 3.5; q.stroke(); for (const a of [x - .5, x + w + .5]) for (const b of [y + 5, y + h]) { q.beginPath(); q.arc(a, b, 2, 0, 7); q.fillStyle = '#b9b6cc'; q.fill(); } }
// 문과 단추: 같은 색끼리 이어진 장치다. 톱니가 돌며 미끄러진다. TINT 는 단추 차례대로 [바탕, 밝은 줄, 톱니]
export const TINT = [['#ffd23f', '#fff4b8', '#a06a12'], ['#ff8fb8', '#ffdbe8', '#a02a5c']];
export function lidOf(q, x, y, w, h, turn, [c, lit, deep]) {
  q.beginPath(); q.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 6); q.fillStyle = c; q.fill(); q.strokeStyle = INK; q.lineWidth = 3; q.stroke(); q.fillStyle = lit; q.fillRect(x + 7, y + 5, w - 14, 3);
  q.save(); q.translate(x + w / 2, y + h / 2 + 1); q.rotate(turn); q.fillStyle = deep; q.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? 8 : 11; q.lineTo(Math.cos(a - .12) * r, Math.sin(a - .12) * r); q.lineTo(Math.cos(a + .12) * r, Math.sin(a + .12) * r); } q.fill(); q.fillStyle = c; q.beginPath(); q.arc(0, 0, 4, 0, 7); q.fill(); q.restore(); }
export function railOf(q, x, y, w, h) { q.fillStyle = '#0c2028'; q.beginPath(); q.roundRect(x, y - 2, w, h + 4, 4); q.fill(); q.strokeStyle = INK; q.lineWidth = 3; q.stroke(); q.fillStyle = '#4a8a8c'; for (let a = x + 5; a < x + w - 5; a += 9) q.fillRect(a, y + h - 4, 5, 4); }
// 땅 위로 나온 굴뚝
export function potOf(q, x, w) { q.strokeStyle = INK; q.lineWidth = 3.5; q.fillStyle = '#9c5a4a'; q.beginPath(); q.roundRect(x - 9, 48, w + 18, 54, 5); q.fill(); q.stroke(); q.fillStyle = '#b9705c'; for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) q.fillRect(x - 5 + i * (w + 10) / 3 + (j % 2) * 4, 62 + j * 10, (w + 10) / 3 - 6, 6); q.fillStyle = '#c98672'; q.beginPath(); q.roundRect(x - 15, 40, w + 30, 15, 5); q.fill(); q.stroke(); }
