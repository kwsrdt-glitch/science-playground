import { LEVELS, CUT } from './levels.js';
import { W, H, R, BIG, WR, SL, DT, RING, shoot, flip, fresh, where } from './rules.js';
import { STORY } from './story.js';
import { help } from './help.js';
import { storyCard, finger } from '../../shared/story.js';
import { helpCard } from '../../shared/help.js';
import { loadCss, loadPics, face } from '../../shared/pics.js';

const here = p => new URL(p, import.meta.url).href;
const FACES = ['rest', 'fly', 'wow', 'dizzy', 'joy'], NAMES = [...FACES.flatMap(f => ['p-' + f, 'm-' + f]), 'bulb-off', 'bulb-on', 'sling', 'cat-sleep', 'cat-peek', 'cat-wake', 'bg-town-off'];
const BY = .4; // 전구 그림에서 유리알 가운데의 높이
const POINTS = [0, 16, 26, 40], ARROWS = 3, EXTRA = 260, TALL = 105; // TALL: 위아래로 넓어지는 한도(네모난 화면은 위아래에 테두리가 생긴다). EXTRA: 아주 긴 화면에서 마당이 양옆으로 넓어지는 한도
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => 1 - (1 - clamp(t, 0, 1)) ** 3, mix = (a, b, t) => a + (b - a) * t;

// 그림을 끝내 못 받았을 때의 모양: [너비, 높이, svg]
const spare = n => {
  if (n.startsWith('bg')) return [1920, 1080, '<path fill="#93a4cc" d="M0 0h1920v1080H0z"/>'];
  if (n.startsWith('bulb')) return [205, 300, `<circle cx="102" cy="104" r="92" fill="${n === 'bulb-on' ? '#fff3b8' : '#c9d0dd'}" stroke="#55627f" stroke-width="8"/><path d="M62 196h80v98H62z" fill="#7c8db8"/>`];
  if (n === 'sling') return [210, 300, '<path d="M30 20q0 130 75 130t75-130M105 150v140" fill="none" stroke="#a8743f" stroke-width="30" stroke-linecap="round"/>'];
  if (n.startsWith('cat')) return [300, 225, `<path d="M40 215V60l60 40h100l60-40v155z" fill="#e0a25a"/><path d="${n === 'cat-sleep' ? 'M100 150h30M170 150h30' : 'M115 138v24M185 138v24'}" stroke="#1d3350" stroke-width="12" stroke-linecap="round"/>`];
  return [208, 236, `<g transform="translate(0 28) scale(2.08)">${face(n[0] === 'p' ? '#ef4b4b' : '#4b7bef', n.endsWith('joy') ? 'joy' : n.endsWith('wow') || n.endsWith('dizzy') ? 'wow' : 'flat')}</g>`];
};

export async function mount(root, ctx) {
  await loadCss(here('../01/game.css'), 'g1'); await loadCss(here('game.css'), 'g8');
  const img = await loadPics(NAMES, n => here(`img/${n}.webp`), spare);
  // 색 전구: 회색 전구에 색과 +·− 표시를 입힌다. bulbs[색][켜짐]
  const dye = (c, v) => { const i = img[v ? 'bulb-on' : 'bulb-off'], w = i.naturalWidth || 84, h = i.naturalHeight || 100, e = el('canvas'), q = e.getContext('2d'); e.width = w; e.height = h; if (i.naturalWidth) q.drawImage(i, 0, 0); if (!c) return e;
    q.globalCompositeOperation = 'source-atop'; q.globalAlpha = v ? .42 : .6; q.fillStyle = c > 0 ? '#f0383c' : '#2f86ee'; q.fillRect(0, 0, w, h * .68); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.lineCap = 'round'; const x = w / 2, y = h * BY, a = w * .17; q.beginPath(); q.moveTo(x - a, y); q.lineTo(x + a, y); if (c > 0) { q.moveTo(x, y - a); q.lineTo(x, y + a); } for (const [lw, col] of [[.2, c > 0 ? '#8d1418' : '#123f86'], [.1, '#fff']]) { q.lineWidth = w * lw; q.strokeStyle = col; q.stroke(); } return e; };
  const bulbs = Object.fromEntries([0, 1, -1].map(c => [c, [0, 1].map(v => dye(c, v))])), icons = Object.fromEntries([0, 1, -1].map(c => [c, bulbs[c].map((e, v) => c ? e.toDataURL() : img[v ? 'bulb-on' : 'bulb-off'].src)]));
  const side = !ctx.teacher && (+String(ctx.seed || '').slice(-1) || 0) % 2, ALL = LEVELS.map(l => side ? flip(l) : l); // 학번 홀짝으로 위아래와 +·− 가 뒤집힌 판을 받는다
  const sign = s => (side ? -s : s) > 0 ? '+전하' : '−전하', tok = (t, tag = 1) => t.replace(/\{([+-])\}/g, (_, c) => { const s = c === '+' ? 1 : -1, n = sign(s); return tag ? `<b class="${n[0] === '+' ? 'plus' : 'minus'}">${n}</b>` : n; });
  const info = l => ctx.data.stages[l?.id] || { b: 0, sc: 0, c: 0 }, wins = l => Math.max(0, (info(l).c || 0) - (info(l).f || 0));
  let level = ALL[0], map = null, end = null, card = null, tale = null, dead = false, raf, last = 0, T = 0, clock = 0, leaves = 0, got = 0, wake = 0;
  /* phase: aim(겨누기) fly(쏜 것을 보여 주는 중) spot(왜 안 됐는지 비추기) over(끝 화면) intro(시작 장면) */
  let phase = 'aim', st = fresh(level), used = 0, pick = 1, pull = null, run = null, lit = level.lamps.map(() => 0), result = null, spotT = 0, note = '', noteT = -9, noteL = 2.8, shots = 0, demo = null, trail = {}, sparks = [], words = [], shake = 0, reveal = [], town = 0, begun = false;
  const box = el('div', 'g1 g8'), cv = el('canvas'), g = cv.getContext('2d');

  // 소리: 기본은 끔
  let sound = ctx.store.get('sound', false), ac;
  const tone = (f, at = 0, dur = .15, wave = 'triangle', vol = .15, to) => { if (!sound) return; try { ac ||= new AudioContext(); const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain(); o.type = wave; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur); } catch {} };
  const yay = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .1, .22, 'triangle', .18));
  const speaker = el('button', 'ico'), icon = () => { speaker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h3.5L12 5v14l-4.5-4H4z${sound ? 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`; speaker.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기'); };
  speaker.onclick = () => { sound = !sound; ctx.store.set('sound', sound); icon(); tone(660); }; icon();

  // 위쪽: 지금 할 일 한 줄과 켜야 할 전구. 아래쪽: 처음부터, 전하 고르기, 남은 발수와 지금 받을 수 있는 별
  const tip = el('span', 'tip'), goal = el('div', 'goal'), hint = el('div', 'hint', el('div', '', tip, goal)), say = (t, long = 2.8) => { if (t) closeTips(); note = t; noteT = T; noteL = long; };
  const back = el('button', 'back'), ask = el('button', 'ico ask', '?'), lamp = el('button', 'ico lamp'); back.onclick = () => openMap(); back.setAttribute('aria-label', '단계 고르기'); ask.setAttribute('aria-label', '설명 다시 보기');
  lamp.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5h6M10 20.5h4M9 17.5c0-2.2-3-3.6-3-7.5a6 6 0 0 1 12 0c0 3.9-3 5.3-3 7.5"/></svg>'; lamp.setAttribute('aria-label', '힌트 보기');
  const redo = el('button', '', '처음부터'), tools = el('div', 'tools', redo), face = s => { const b = el('button', 'pick ' + (s > 0 ? 'p' : 'm')); b.innerHTML = `<span><img src="${img[(s > 0 ? 'p' : 'm') + '-rest'].src}" alt=""><svg viewBox="-50 -50 100 100" aria-hidden="true"><path d="M-16 -23H16${s > 0 ? 'M0 -39V-7' : ''}"/></svg></span><small>${s > 0 ? '+전하' : '−전하'}</small>`; b.onclick = () => { if (phase !== 'aim' || !live()) return; drop(); if (!has(s)) return say(`${s > 0 ? '+전하' : '−전하'}는 다 썼어요`); pick = s; ctx.store.set('pick-' + level.id, s); tone(s > 0 ? 620 : 420, 0, .08); }; return b; };
  const pb = face(1), mb = face(-1), left = el('em'), worth = el('div', 'worth'), tray = el('div', 'tray', pb, mb, el('div', 'info', left, worth));
  box.append(cv, el('div', 'top', back, speaker, ask, lamp), hint, tools, tray); root.append(box); const hand = finger(box);

  /* 자리: k 한 칸 크기, (OX, OY) 마당의 왼쪽 위 */
  let ratio = 1, sharp = 1.5, vw = 1, vh = 1, k = 1, OX = 0, OY = 0, ex = 0, ey = 0, small = false, off = null, on = null;
  const X = x => OX + x * k, Y = y => OY + y * k;
  const fit = () => {
    vw = box.clientWidth || 1; vh = box.clientHeight || 1; small = vh < 500; ratio = Math.min(devicePixelRatio || 1, sharp); const w = Math.round(vw * ratio), h = Math.round(vh * ratio); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const b = small ? 6 : 11; k = Math.min((vw - b * 2) / W, (vh - b * 2) / H); ex = Math.min(EXTRA, Math.round(((vw - b * 2) / k - W) / 2)); ey = Math.min(TALL, Math.round(((vh - b * 2) / k - H) / 2)); OX = (vw - W * k) / 2; OY = (vh - H * k) / 2 + (phase === 'intro' && small ? 22 : 0); off = paint(0); on = paint(1); };
  const yard = a => ({ ...a, ex, ey, q: a.q.map(c => { const d = c.big ? BIG : R; return { ...c, x: clamp(c.x, d - ex, W + ex - d), y: clamp(c.y, d - ey, H + ey - d) }; }) }); // 화면 모양에 맞춘 마당에서 쏜다
  const full = () => small ? 105 : 150, stretch = () => Math.min(200, full() / k); // 끝까지 당기는 손가락 거리(화면)와 그때 새총이 늘어나는 길이(마당). 새총이 안쪽에 있어 손이 화면 밖으로 나가지 않는다
  // 마당은 화면을 여백 없이 채운다. 둘레와 안쪽 돌담은 모두 곧고 매끈하다. 그려진 면이 곧 튕기는 면이다
  function paint(lit) { const c = el('canvas'); c.width = cv.width; c.height = cv.height; const q = c.getContext('2d'); q.scale(ratio, ratio); q.fillStyle = '#93a4cc'; q.fillRect(0, 0, vw, vh);
    const x = X(-ex), y = Y(-ey), w = (W + ex * 2) * k, h = (H + ey * 2) * k, o = small ? 2 : 3, box = (d, r, col) => { q.beginPath(); q.roundRect(x - d, y - d, w + d * 2, h + d * 2, r); q.fillStyle = col; q.fill(); }; box(o + (small ? 2 : 4), 6, '#b4c2e2'); box(o, 4, '#141e3c');
    const f = q.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, w * .6); f.addColorStop(0, lit ? '#6b6a62' : '#3c4865'); f.addColorStop(1, lit ? '#4c4f5c' : '#2e3852'); q.fillStyle = f; q.fillRect(x, y, w, h);
    q.save(); q.beginPath(); q.rect(x, y, w, h); q.clip(); q.strokeStyle = lit ? '#ffe2a016' : '#ffffff0b'; q.lineWidth = Math.max(1, 2.5 * k); q.beginPath(); const s = 80 * k, x0 = X(-320), y0 = Y(-320); for (let j = 0; j < 18; j++) { q.moveTo(x, y0 + j * s); q.lineTo(x + w, y0 + j * s); for (let m = 0; m < 14; m++) { const a = x0 + (m * 2 + j % 2) * s; q.moveTo(a, y0 + j * s); q.lineTo(a, y0 + (j + 1) * s); } } q.stroke(); q.restore(); return c; }
  function stone(v) { const line = (d, lw, col) => { g.beginPath(); g.moveTo(X(v[0]), Y(v[1]) + d); g.lineTo(X(v[2]), Y(v[3]) + d); g.lineWidth = lw; g.strokeStyle = col; g.stroke(); }; g.save(); g.beginPath(); g.rect(X(-ex), Y(-ey), (W + ex * 2) * k, (H + ey * 2) * k); g.clip(); g.lineCap = 'round'; line(6 * k, WR * 2 * k, '#0a112870'); line(0, WR * 2 * k, '#141e3c'); line(0, (WR * 2 - 8) * k, '#93a4cc'); line(0, (WR * 2 - 24) * k, '#b4c2e2'); g.restore(); }
  addEventListener('resize', fit);
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const light = (r, c) => { const s = el('canvas'); s.width = s.height = 128; const q = s.getContext('2d'), a = q.createRadialGradient(64, 64, 0, 64, 64, 64); a.addColorStop(0, c + 'b0'); a.addColorStop(.45, c + '48'); a.addColorStop(1, c + '00'); q.fillStyle = a; q.fillRect(0, 0, 128, 128); return s; }, GLOW = light(0, '#ffdf7a'), FLASH = light(0, '#ffffff');

  /* 발사: 놓는 순간 끝까지 계산해 저장하고, 그다음에 보여 준다(새로고침해도 결과는 그대로) */
  // 새 판: 전하를 옮기는 단계는 옮겨 둔 자리 그대로, 개수가 정해진 단계는 개수를 다시 채워서
  let spot = null; const put = (q, to) => !level.place || !to ? q : q.map((c, i) => { const t = to[level.place.findIndex(z => z.i === i)]; return t ? { ...c, x: t[0], y: t[1] } : c; }), deal = () => { const f = fresh(level), q = put(f.q, spot); return { ...f, q, ...(level.ammo ? { ammo: [...level.ammo] } : {}) }; };
  const has = s => !st.ammo || st.ammo[s > 0 ? 0 : 1] > 0, model = () => { const f = deal(); return yard({ ...f, q: put(f.q, level.place?.map(z => z.to)) }); };
  // 힌트 2·3 으로 보여 줄 발. 마지막 발은 스스로 찾게 두고, 앞 발이 본보기와 비슷하게 되었을 때만 다음 발을 보여 준다
  const next = () => { const n = level.once ? 0 : used; if (n && n >= level.par - 1) return null; let a = n ? yard(st) : model(); const rest = level.sol.slice(n), from = a; for (const [x, p, s, ph] of rest) { const o = shoot(ph !== undefined ? { ...a, ph } : a, x, p, s); if (o.cat) return null; if (!o.left) return { sol: level.sol[n], from, n }; a = o.st; } return n ? null : { sol: level.sol[0], from, n }; };
  const canWin = n => n <= level.par ? 3 : n === level.par + 1 ? 2 : 1;
  const sig = l => l.q.map(c => [c.x, c.y]).join(); // 배치가 바뀐 단계의 쏘던 판은 이어 하지 않는다
  const keep = () => ctx.store.set('run-' + level.id, used ? { q: st.q, g: sig(level), on: st.lamps.map(l => l[2]), used, ...(st.ammo ? { ammo: st.ammo } : {}) } : null);
  function fire(ang, pow) {
    if (phase !== 'aim' || used >= level.max) return; if (!has(pick)) return say(`${pick > 0 ? '+전하' : '−전하'}는 다 썼어요. 다른 전하를 고르세요`, 4); if (st.ammo) st = { ...st, ammo: st.ammo.map((n, i) => i === (pick > 0 ? 0 : 1) ? n - 1 : n) }; const rec = { f: [], ev: [] }, before = used, o = shoot(yard(st), ang, pow, pick, rec); used++; shots++; begun = true; note = ''; closeTips(); ctx.store.set('mv-' + level.id, shots); ctx.store.set('begun-' + level.id, 1);
    const done = !o.left && !o.cat; result = { win: done, cat: o.cat, out: !done && (o.cat || used >= level.max), left: o.left, again: !done && !o.cat && level.once && used < level.max, st: canWin(used), lit: o.lit, lamps: o.st.lamps };
    trail[before] = rec.f.filter((_, i) => i % 7 === 0).map(F => F.find(c => c[5])).filter(Boolean).map(c => [c[1], c[2]]); run = { rec, i: 0, e: 0, hold: 0, got: 0, t: 0, end: done ? rec.ev.findLast(v => v[1] === 'lamp')[0] : 0, from: st };
    if (done) { record('win', result.st); ctx.store.set('run-' + level.id, null); } else if (result.out) { record('fail'); ctx.store.set('run-' + level.id, null); } else { st = level.once ? { ...deal(), ...(o.st.ph !== undefined ? { ph: o.st.ph } : {}) } : o.st; keep(); if (!has(pick)) pick = -pick; }
    if (done || result.out) st = o.st; phase = 'fly'; tone(180, 0, .18, 'sine', .25, 620);
  }
  function burst(x, y, c, n, v) { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random(), s = v * (.4 + Math.random() * .6); sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, c, l: .5 + Math.random() * .4, r: 4 + Math.random() * 6 }); } }
  function event([, kind, x, y, n], quiet) {
    if (demo && (kind === 'lamp' || kind === 'no' || kind === 'wait')) { if (kind === 'lamp') { (demo.lit ||= {})[n] = T; burst(x, y, '#ffe27a', 16, 420); } return; } // 예시 판의 전구는 따로 센다
    if (kind === 'lamp') { lit[n] = 1; reveal[n] = T; if (quiet) return; run.got++; burst(x, y, '#ffe27a', 16, 420); tone(700 + run.got * 130, 0, .16); tone(1050 + run.got * 195, .07, .25); if (run.got > 1) words.push({ x, y: y - 74, t: 0, s: `한 발에 ${run.got}개!` }); }
    if (quiet) return; if (kind === 'no') { const c = st.lamps[n]?.[3]; tone(190, 0, .12, 'square', .08, 120); if (c) say(`${c > 0 ? '+' : '−'} 전구는 ${c > 0 ? '+전하' : '−전하'}가 닿아야 켜져요`, 2.4); } if (kind === 'wait') { const i = lit.findIndex(v => !v) + 1; tone(190, 0, .12, 'square', .08, 120); say(`${i}번 전구부터 켜야 해요`, 2.4); }
    if (kind === 'boom') { burst(x, y, '#ff8a82', 11, 620); burst(x, y, '#7db8ff', 11, 620); sparks.push({ x, y, ring: 1, t: 0, l: .45 }); shake = 1; run.hold = .07; tone(150, 0, .35, 'sawtooth', .2, 45); tone(900, 0, .08, 'square', .08, 200); }
    if (kind === 'ring') { burst(x, y, '#ff8a82', 7, 300); burst(x, y, '#7db8ff', 7, 300); tone(500, 0, .12, 'sine', .16, 1000); } if (kind === 'hit') tone(260, 0, .06, 'sine', .14); if (kind === 'wall') { burst(x, y, '#e8c596', 5, 200); tone(160, 0, .06, 'sine', .12); } if (kind === 'cat') { shake = .8; tone(700, 0, .3, 'sawtooth', .12, 300); }
  }
  function play(dt) { const r = run; r.t += dt; if (r.hold > 0) { r.hold -= dt; return; } r.i += dt / DT; while (r.e < r.rec.ev.length && r.rec.ev[r.e][0] <= r.i) event(r.rec.ev[r.e++], r.demo); return r.i >= r.rec.f.length - 1; }
  function settle() { // 다 보여 준 뒤
    const r = result; if (r.win) { if (run.t < (run.stop ||= run.t + 1.9)) return; run = null; phase = 'over'; return finish(); }
    run = null; if (r.out) { phase = 'spot'; spotT = 0; tone(300, 0, .3, 'sine', .15, 140); return; }
    phase = 'aim'; wake = T + .2; if (r.again) { lit = st.lamps.map(() => 0); say(`${level.lamps.length - r.left}개 켰어요. 한 발로 모두 켜야 해서 판이 처음으로 돌아갔어요`, 5); }
  }

  /* 그리기 */
  const pic = (n, x, y, w, rot = 0, a = 1, fx) => { const i = img[n] || n, iw = i.naturalWidth || i.width; if (!iw) return; const h = w * (i.naturalHeight || i.height) / iw; g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (fx) g.scale(-1, 1); g.globalAlpha *= a; g.drawImage(i, -w / 2, -h / 2, w, h); g.restore(); };
  const word = (t, x, y, size, c = '#fff', edge) => { g.font = `${size}px 'Gowun Dodum', system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (edge) { g.lineWidth = size * .22; g.lineJoin = 'round'; g.strokeStyle = edge; g.strokeText(t, x, y); } g.fillStyle = c; g.fillText(t, x, y); };
  const glow = (s, x, y, r, a = 1) => { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(s, x - r, y - r, r * 2, r * 2); g.restore(); };
  const ring = (x, y, r, c, lw, a = 1) => { g.save(); g.globalAlpha = a; g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); g.restore(); };
  function charge(x, y, s, f, r = R, tilt = 0, a = 1) { const w = r * 2 * k, n = (s > 0 ? 'p-' : 'm-') + f, i = img[n]; g.save(); g.translate(X(x), Y(y)); if (tilt) g.rotate(tilt); g.globalAlpha = a; if (i?.naturalWidth) g.drawImage(i, -w * .515, -w * .69, w * 1.03, w * 1.03 * i.naturalHeight / i.naturalWidth); else { g.beginPath(); g.arc(0, 0, w / 2, 0, 7); g.fillStyle = s > 0 ? '#ef4b4b' : '#4b93e0'; g.fill(); }
    g.beginPath(); g.moveTo(-w * .15, -w * .24); g.lineTo(w * .15, -w * .24); if (s > 0) { g.moveTo(0, -w * .39); g.lineTo(0, -w * .09); } g.strokeStyle = '#fff'; g.lineWidth = w * .1; g.lineCap = 'round'; g.stroke(); g.restore(); }
  const dots = (pts, c, r, a0, a1) => pts.forEach(([x, y], i) => { g.globalAlpha = mix(a0, a1, i / Math.max(1, pts.length - 1)); g.beginPath(); g.arc(X(x), Y(y), Math.max(1.3, r * k), 0, 7); g.fillStyle = c; g.fill(); g.globalAlpha = 1; });
  // 둘 사이의 힘: 밀어내면 바깥쪽 화살표, 끌어당기면 안쪽 화살표
  function forces(F) { g.save(); g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = Math.max(1.5, 5 * k); for (let n = 0; n < F.length; n++) for (let j = n + 1; j < F.length; j++) { const a = F[n], b = F[j]; if (a[4] + b[4] < 20) continue; const dx = b[1] - a[1], dy = b[2] - a[2], d = Math.hypot(dx, dy); if (d > 300 || d < 80) continue; const ux = dx / d, uy = dy / d, same = a[3] === b[3]; g.globalAlpha = .75 * (1 - d / 300) + .1;
    for (const [c, m] of [[a, -1], [b, 1]]) { const r = (c[6] ? BIG : R) + 18, dir = same ? m : -m, px = c[1] + ux * (same ? m : -m) * r, py = c[2] + uy * (same ? m : -m) * r, s = 13 + 3 * Math.sin(T * 14); g.beginPath(); for (const q of [0, 14]) { const ex = px + ux * dir * (s + q), ey = py + uy * dir * (s + q); g.moveTo(X(ex - ux * dir * 12 - uy * 12), Y(ey - uy * dir * 12 + ux * 12)); g.lineTo(X(ex), Y(ey)); g.lineTo(X(ex - ux * dir * 12 + uy * 12), Y(ey - uy * dir * 12 - ux * 12)); } g.stroke(); } } g.restore(); }
  function sling(p, s) { // p: [x, y] 당긴 전하의 자리, 없으면 빈 새총
    const tips = [[SL[0] - 33, SL[1] - 30], [SL[0] + 35, SL[1] - 30]], line = (a, b) => { g.beginPath(); g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(b[0]), Y(b[1])); g.stroke(); }; g.lineCap = 'round'; g.lineWidth = Math.max(3, 11 * k); const hold = p && [p[0] - (p[2] || 0) * 22, p[1] - (p[3] || 0) * 22]; g.strokeStyle = '#7a3b2a'; if (hold) line(tips[1], hold); else line(...tips);
    const i = img.sling; if (i?.naturalWidth) { const h = 205 * k, w = h * i.naturalWidth / i.naturalHeight; g.drawImage(i, X(SL[0]) - w / 2, Y(SL[1] - 52), w, h); } if (p) { g.strokeStyle = '#8d4633'; g.lineWidth = Math.max(3, 11 * k); line(tips[0], hold); charge(p[0], p[1], s, p[4] || 'rest'); } }
  // 겨눌 때, 건드려질 전하가 처음 움직일 쪽
  function arrow([x, y, a, r]) { const c = Math.cos(a), z = Math.sin(a), d = r + 14 + 4 * Math.sin(T * 7), P = (u, v) => [X(x + c * u - z * v), Y(y + z * u + c * v)]; g.save(); g.lineCap = g.lineJoin = 'round'; for (const [lw, col] of [[15, '#16223f'], [7, '#fff']]) { g.strokeStyle = col; g.lineWidth = Math.max(lw > 9 ? 5 : 2.2, lw * k); g.beginPath(); g.moveTo(...P(d, 0)); g.lineTo(...P(d + 42, 0)); g.moveTo(...P(d + 26, -14)); g.lineTo(...P(d + 42, 0)); g.lineTo(...P(d + 26, 14)); g.stroke(); } g.restore(); }
  const arrows = () => level.no <= ARROWS || seen > 0; // 처음 몇 단계만 그냥 보이고, 그 뒤로는 힌트 1을 봐야 보인다
  let path = null; // 겨눌 때 보여 주는 앞길(아주 짧게)
  const aimOf = () => { if (!pull) return null; const dx = pull.x0 - pull.x, dy = pull.y0 - pull.y, d = Math.hypot(dx, dy); if (d < 18) return null; const a = Math.atan2(dy, dx); return Math.abs(a) > 1.5 ? null : { a, p: clamp((d - 18) / (full() - 18), 0, 1) }; };
  // 박힌 전하 밑의 쇠판, 오가는 길, 고리, 옮길 수 있는 칸
  const plate = (x, y) => { const q = 47 * k; g.save(); g.translate(X(x), Y(y)); g.beginPath(); g.roundRect(-q, -q, q * 2, q * 2, 15 * k); g.fillStyle = '#55617f'; g.fill(); g.strokeStyle = '#141e3c'; g.lineWidth = Math.max(1.5, 5 * k); g.stroke(); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.arc(a * q * .76, b * q * .76, Math.max(1.6, 6 * k), 0, 7); g.fillStyle = '#c9d3ea'; g.fill(); } g.restore(); };
  const rail = c => { const [a, b] = [-1, 1].map(u => [X(c.x + c.rail[0] * u), Y(c.y + c.rail[1] * u)]); g.save(); g.lineCap = 'round'; for (const [w, col] of [[26, '#141e3c'], [16, '#55617f']]) { g.strokeStyle = col; g.lineWidth = w * k; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } g.setLineDash([2 * k, 18 * k]); g.strokeStyle = '#c9d3ea'; g.lineWidth = Math.max(2, 6 * k); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.restore(); };
  const hoop = ([x, y], i) => { const a = T * .7 + i, q = RING * k; g.save(); g.translate(X(x), Y(y)); g.beginPath(); g.arc(0, 0, q, 0, 7); g.fillStyle = '#ffffff14'; g.fill(); g.strokeStyle = '#141e3c'; g.lineWidth = 19 * k; g.stroke(); g.lineWidth = 11 * k; for (const [u, col] of [[0, '#ef5b5b'], [Math.PI, '#4b93e0']]) { g.beginPath(); g.arc(0, 0, q, a + u, a + u + Math.PI); g.strokeStyle = col; g.stroke(); } g.rotate(a); g.fillStyle = '#fff'; for (const u of [0, Math.PI]) { g.save(); g.rotate(u); g.translate(q, 0); g.beginPath(); g.moveTo(-9 * k, -6 * k); g.lineTo(9 * k, -6 * k); g.lineTo(0, 11 * k); g.fill(); g.restore(); } g.restore(); };
  const zone = a => { g.save(); g.beginPath(); g.roundRect(X(a.x0 - 42), Y(a.y0 - 42), (a.x1 - a.x0 + 84) * k, (a.y1 - a.y0 + 84) * k, 26 * k); g.fillStyle = hold ? '#ffd76630' : '#ffd7661c'; g.fill(); g.setLineDash([14 * k, 11 * k]); g.lineDashOffset = -T * 14 * k; g.strokeStyle = '#ffd766'; g.lineWidth = Math.max(1.6, 4 * k); g.stroke(); g.restore(); };
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); if (off) g.drawImage(off, 0, 0); g.setTransform(ratio, 0, 0, ratio, 0, 0); shake = Math.max(0, shake - .05); if (shake) g.translate(Math.sin(T * 90) * 7 * shake * k, Math.cos(T * 77) * 7 * shake * k);
    const B = demo?.st || (run ? run.from : st), L = B.lamps, all = !demo && lit.length && lit.every(Boolean);
    const want = demo ? 0 : all ? 1 : lit.filter(Boolean).length / lit.length * .6; town += (want - town) * .05; if (town > .01) { g.globalAlpha = town; g.drawImage(on, 0, 0, vw, vh); g.globalAlpha = 1; }
    B.walls.forEach(stone); if (level.place && (demo ? demo.show === 'place' : (!used || level.once) && phase === 'aim')) level.place.forEach(zone); for (const c of B.q) if (c.rail) rail(c); else if (c.fix) plate(c.x, c.y); (B.rings || []).forEach(hoop);
    const F = run && run.rec.f.length ? run.rec.f[clamp(Math.floor(run.i), 0, run.rec.f.length - 1)] : null;
    B.cats.forEach((c, i) => { const woke = result?.cat && (phase === 'spot' || phase === 'over' || run && run.rec.ev.some(v => v[1] === 'cat' && v[0] <= run.i && v[4] === i)), close = F && F.some(q => q[4] > 30 && Math.hypot(q[1] - c[0], q[2] - c[1]) < 190); pic(woke ? 'cat-wake' : close ? 'cat-peek' : 'cat-sleep', X(c[0]), Y(c[1]) - (woke ? Math.abs(Math.sin(T * 12)) * 10 * k : 0), 128 * k); if (!woke && !close) for (let z = 0; z < 2; z++) { const u = (T * .5 + z * .5 + i * .3) % 1; g.globalAlpha = Math.sin(u * 3.14); word('z', X(c[0] + 46 + u * 26), Y(c[1] - 40 - u * 46), (20 + u * 16) * Math.max(k, .5)); g.globalAlpha = 1; } });
    L.forEach((l, i) => { const v = demo ? demo.lit?.[i] : lit[i], x = X(l[0]), y = Y(l[1]), pop = v ? 1 + .35 * Math.max(0, 1 - (T - (reveal[i] ?? -9)) * 3) : 1; if (v) glow(GLOW, x, y, 190 * k, .8 + .1 * Math.sin(T * 3)); pic(bulbs[l[3] || 0][v ? 1 : 0], x, y + 16 * k, 84 * k * pop); if (B.order && !demo?.st?.plain) { const bx = x + 34 * k, by = y - 30 * k, br = Math.max(9, 21 * k); g.beginPath(); g.arc(bx, by, br, 0, 7); const turn = !v && L.every((_, j) => j >= i || (demo ? 0 : lit[j])); g.fillStyle = v || turn ? '#ffd766' : '#e8eefc'; g.fill(); g.strokeStyle = '#141e3c'; g.lineWidth = Math.max(1.5, 4 * k); g.stroke(); word(String(i + 1), bx, by + 1, br * 1.4, '#141e3c'); } });
    if (!F && phase === 'aim' && trail[used] && !demo) dots(trail[used], '#fff', 4.5, .34, .2);
    if (phase === 'aim' && seen > 1 && !demo) { if (!guide || guide.used !== used) { const m = next(); guide = { used, m }; if (m) { const rec = { f: [], ev: [] }, ph = m.sol[3]; shoot({ ...m.from, ...(ph !== undefined ? { ph } : {}) }, ...m.sol.slice(0, 3), rec); guide.pts = rec.f.filter((_, i) => i % 9 === 4).map(f => f.find(c => c[5])).filter(Boolean).map(c => [c[1], c[2]]); } }
      if (guide.m) { const [a, , s, ph] = guide.m.sol, c = Math.cos(a), z = Math.sin(a), to = [...(used && !level.once ? [] : level.place?.map(z => z.to) || []), ...(ph !== undefined ? B.q.filter(c => c.rail).map(c => where(c, ph)) : [])]; for (const t of to) ring(X(t[0]), Y(t[1]), (44 + 4 * Math.sin(T * 4)) * k, '#fff', Math.max(2, 6 * k));
        if (seen > 2) dots(guide.pts, '#fff', 7, .9, .5); else { g.save(); g.setLineDash([10 * k, 12 * k]); g.strokeStyle = '#fff'; g.globalAlpha = .8; g.lineWidth = Math.max(2, 6 * k); g.beginPath(); g.moveTo(X(SL[0] + c * 70), Y(SL[1] + z * 70)); g.lineTo(X(SL[0] + c * 300), Y(SL[1] + z * 300)); g.stroke(); g.restore(); } if (!pull) charge(SL[0] + c * 92, SL[1] + z * 92, s, 'rest', 22, 0, .95); } }
    if (F) { sling(demo?.pulled || null, demo?.s); const u = run.i % 1, N = run.rec.f[Math.min(run.rec.f.length - 1, Math.floor(run.i) + 1)]; forces(F); for (const c of F) { const n = N.find(z => z[0] === c[0]) || c, sp = c[4], joy = phase === 'fly' && result?.win && run.i >= run.end; charge(mix(c[1], n[1], u), mix(c[2], n[2], u), c[3], joy ? 'joy' : result?.cat && run.i > run.rec.f.length - 3 ? 'dizzy' : sp > 260 || c[5] && sp > 90 ? 'fly' : sp > 24 ? 'wow' : 'rest', c[6] ? BIG : R, clamp(sp / 2600, 0, .22) * Math.sin(T * 13 + c[0])); } }
    else { const m = aimOf(), spot = phase === 'spot' || phase === 'over'; for (const c of B.q) charge(...where(c, B.ph), c.s, spot ? result?.win ? 'joy' : 'dizzy' : 'rest', c.big ? BIG : R);
      if (demo?.pulled) sling(demo.pulled, demo.s); else if (spot || demo && demo.show !== 'look' && demo.show !== 'cat' && demo.show !== 'big' && !MARK[demo.show]) sling(null); else {
        if (m) { const c = Math.cos(m.a), s = Math.sin(m.a), d = 24 + (stretch() - 24) * m.p; if (!path || st.ph !== undefined || path.a !== m.a || path.p !== m.p || path.s !== pick) { const rec = { f: [], ev: [] }; shoot(yard(st), m.a, m.p, pick, rec, 62); const go = st.q.map(c => { const n = rec.f.at(-1)?.find(z => z[0] === c.id); return n && !c.fix && Math.hypot(n[1] - c.x, n[2] - c.y) > 3 ? [c.x, c.y, Math.atan2(n[2] - c.y, n[1] - c.x), c.big ? BIG : R] : null; }).filter(Boolean); path = { a: m.a, p: m.p, s: pick, go, pts: rec.f.slice(0, 44).filter((_, i) => i % 5 === 4).map(f => f.find(q => q[5])).filter(Boolean).map(q => [q[1], q[2]]) }; } dots(path.pts, '#fff', 9, 1, .25); if (arrows()) path.go.forEach(arrow); sling([SL[0] - c * d, SL[1] - s * d, c, s, 'fly'], pick); word(`세기 ${Math.round(m.p * 100)}`, clamp(X(SL[0]), 46, vw), Y(SL[1] - 120), Math.max(14, 30 * k), '#fff', '#16223f'); }
        else { if (phase === 'aim' && !begun && !pull) ring(X(SL[0]), Y(SL[1]), (52 + 5 * Math.sin(T * 4)) * k, '#ffd766', Math.max(2, 5 * k), .6 + .3 * Math.sin(T * 4)); sling([SL[0], SL[1]], pick); } } }
    if (demo) overlay();
    sparks = sparks.filter(s => s.t < s.l); for (const s of sparks) { const u = s.t / s.l; if (s.ring) { glow(FLASH, X(s.x), Y(s.y), 250 * k * (.4 + u), 1 - u); ring(X(s.x), Y(s.y), (40 + 200 * ease(u)) * k, '#fff', 12 * k * (1 - u) + 1, 1 - u); } else { g.globalAlpha = 1 - u; g.beginPath(); g.arc(X(s.x), Y(s.y), s.r * k, 0, 7); g.fillStyle = s.c; g.fill(); g.globalAlpha = 1; } }
    words = words.filter(w => w.t < 1.6); for (const w of words) { g.globalAlpha = Math.min(1, (1.6 - w.t) * 2.5); word(w.s, clamp(X(w.x), 90, vw - 90), Math.max(Y(-ey) + 70 * Math.max(k, .5), Y(w.y - 40 * ease(w.t))), Math.max(20, 46 * k) * (1 + .4 * Math.max(0, 1 - w.t * 5)), '#ffe27a', '#16223f'); g.globalAlpha = 1; }
    if (phase === 'spot') { const u = ease(spotT / .4), P = new Path2D(); P.rect(-50, -50, vw + 100, vh + 100); for (const c of result.cat ? B.cats.filter((c, i) => i === result.who) : B.lamps.filter((_, i) => !lit[i])) { const r = (100 + 400 * (1 - u)) * k; P.moveTo(X(c[0]) + r, Y(c[1])); P.arc(X(c[0]), Y(c[1]), r, 0, 7); } g.fillStyle = `rgba(8,13,32,${.72 * u})`; g.fill(P, 'evenodd'); }
  }
  const MARK = { look: l => l.lamps, cat: l => l.cats, big: l => l.q.filter(q => q.big).map(q => [q.x, q.y]), fix: l => l.q.filter(q => q.fix && !q.rail).map(q => [q.x, q.y]), ring: l => l.rings, rail: l => l.q.filter(q => q.rail).map(q => where(q, st.ph)), place: l => l.place.map(z => [l.q[z.i].x, l.q[z.i].y]), rooms: l => l.lamps };
  function overlay() { const p = MARK[demo.show]?.(level) || []; for (const c of p) ring(X(c[0]), Y(c[1]), (76 + 6 * Math.sin(demo.t * 4)) * k, '#ffd766', Math.max(2.5, 7 * k)); if (demo.st && demo.st !== st) { const w = small ? 44 : 64, h = small ? 20 : 30, x = vw - w - 20, y = vh - h - 18; g.fillStyle = '#ffffffd8'; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); word('예시', x + w / 2, y + h / 2 + 1, small ? 12 : 18, '#3a5375'); } }

  /* 위아래 글과 단추: 바뀔 때만 고친다 */
  function todo() {
    if (phase === 'fly') return run?.got ? '불이 켜졌어요' : '전하가 움직이고 있어요'; if (phase !== 'aim') return '';
    if (pull) return aimOf() ? '손을 떼면 날아가요' : Math.hypot(pull.x - pull.x0, pull.y - pull.y0) < 18 ? '왼쪽으로 당기세요. 이대로 떼면 안 쏴요' : '왼쪽으로 당겨야 날아가요';
    if (hold) return '노란 칸 안에서 놓을 자리를 정하세요'; if (level.place) return spot && spot.every(Boolean) ? '다 옮겼으면 새총을 당기세요' : spot?.some(Boolean) ? '다른 노란 칸의 전하도 옮겨 보세요' : '노란 칸 안의 전하를 끌어서 옮기세요'; if (level.order && lit.length) { const n = lit.findIndex(v => !v) + 1; if (n) return `${n}번 전구를 켤 차례예요`; } if (!used) return level.once ? '한 발로 전구를 모두 켜세요' : '전하를 골라 새총을 당기세요'; const n = level.lamps.length - lit.filter(Boolean).length; return level.once ? '한 발로 전구를 모두 켜세요' : `전구 ${n}개가 남았어요`;
  }
  const star = '★';
  function sync() {
    const now = lit.map(v => v ? 1 : 0).join(''), key = level.id + now; if (goal.dataset.k !== key) { goal.dataset.k = key; goal.replaceChildren(...level.lamps.map((_, i) => { const e = el('img', lit[i] ? 'on' : ''); e.src = icons[st.lamps[i]?.[3] || 0][lit[i] ? 1 : 0]; e.alt = ''; return e; })); }
    const t = tale || map || end ? '' : note && T - noteT < noteL && !pull ? note : todo(); if (tip.textContent !== t) tip.textContent = t; tip.hidden = !t; const rest = level.max - used, a = `${rest}발 남음`, n = phase === 'fly' ? canWin(used) : rest ? canWin(used + 1) : 0, w = `${n}`; if (left.textContent !== a) left.textContent = a; if (worth.dataset.n !== w) { worth.dataset.n = w; worth.replaceChildren('지금 다 켜면 ', el('u', '', star.repeat(n)), el('s', '', star.repeat(3 - n))); }
    pb.classList.toggle('on', pick > 0); mb.classList.toggle('on', pick < 0); for (const [b, i] of [[pb, 0], [mb, 1]]) { const t = st.ammo && small ? `${i ? '−' : '+'} ${st.ammo[i]}개` : (i ? '−전하' : '+전하') + (st.ammo ? ` ${st.ammo[i]}개` : ''), e = b.lastChild; if (e.textContent !== t) e.textContent = t; b.classList.toggle('none', !!st.ammo && !st.ammo[i]); b.classList.toggle('many', !!st.ammo); } const call = phase === 'aim' && !begun && !pull; tray.classList.toggle('call', call); tray.classList.toggle('busy', phase !== 'aim'); box.classList.toggle('away', phase === 'fly' || !!aimOf()); redo.disabled = phase !== 'aim' || !used;
  }

  // 힌트: 쏘기 전에도 볼 수 있다. 한 번 누르면 무엇을 보여 주는지 나오고, 그것을 한 번 더 눌러야 열린다. 본 힌트는 모두 전구 아래 창에 남아 언제든 다시 볼 수 있다. 위쪽 안내 줄에는 힌트를 띄우지 않는다
  let seen = 0, tips = null, guide = null; const closeTips = () => { tips?.remove(); tips = null; box.classList.remove('tipping'); }, hintsOf = id => Math.max(ctx.store.get('hint-' + id, 0), ctx.data.stats?.h?.[id] || 0);
  const tell = n => { if (n > 1 && used && !level.once) { const sight = n > 2 ? '흰 점' : '흰 선'; return !next() ? `'처음부터'를 누르면 ${sight}이 다시 보여요` : n > 2 ? '이번 발도 흰 점을 따라가게 쏘세요' : '이번 발의 전하와 방향을 흰 선이 알려 줘요'; } return tok(level.hints[n - 1], 0); };
  // 맨 위 띠에 한 번에 하나만. 번호를 누르면 그 힌트만 보인다. 띠가 떠 있어도 쏠 수 있다
  function showTips(k = Math.max(seen, 1)) {
    closeTips(); const born = performance.now(), kind = ['별은 안 깎여요', level.no <= ARROWS ? '첫 발을 쏠 방향' : level.place ? '전하를 놓을 자리와 쏠 방향' : level.sol[0].length > 3 ? '쏠 때와 방향' : '첫 발에 고를 전하와 방향', '첫 발이 가는 길'][k - 1], tabs = [1, 2, 3].map(i => { const b = el('button', `no${i === k ? ' on' : ''}`, String(i)); b.disabled = i > seen + 1; b.setAttribute('aria-label', `힌트 ${i}`); b.onclick = () => { drop(); showTips(i); }; return b; });
    const go = k > seen && el('button', 'see', `힌트 ${k} 보기 (-${CUT[k] - CUT[seen]}점)`); if (go) go.onclick = () => { if (performance.now() - born < 450 || phase !== 'aim') return; drop(); seen = k; ctx.store.set('hint-' + level.id, seen); showTips(k); };
    tips = el('div', 'tips', el('b', '', '힌트'), ...tabs, go ? el('div', '', el('p', '', kind), go) : el('p', '', tell(k))); box.append(tips); box.classList.add('tipping');
    const a = box.getBoundingClientRect(), b = back.getBoundingClientRect(), c = lamp.getBoundingClientRect(); tips.style.left = b.right - a.left + 10 + 'px'; tips.style.right = a.right - c.left + 8 + 'px';
  }
  lamp.onclick = () => { drop(); if (tips) return closeTips(); if (phase === 'aim' && !end && !card && !tale) showTips(); };
  const price = (pt, n) => Math.max(5, Math.max(pt / 2, pt - 2 * n) - CUT[seen]); // 다시 할 때마다 2점씩 절반까지, 힌트는 본 만큼

  // r: win 모두 켬, fail 발수를 다 씀·고양이를 깨움·쏜 뒤에 처음부터 함
  function record(r, stars) {
    const won = r === 'win', key = 'time-' + level.id; ctx.store.set(key, ctx.store.get(key, 0) + Math.round(clock)); if (won) got = price(POINTS[stars], info(level).c || 0); if (ctx.replay) { clock = 0; return; }
    const did = ctx.store.get('did', {}); for (const [i, v] of Object.entries(ctx.data.stats?.w || {})) if (!did[i] || v[0] > did[i][0]) did[i] = v; // 다른 태블릿에서 한 것
    if (won && (!did[level.id] || stars > did[level.id][0])) did[level.id] = [stars, `${level.way} (별 ${stars}개${seen ? `, 힌트 ${seen}개 봄` : ''})`, `${used}발로 전구 ${level.lamps.length}개를 켬`]; ctx.store.set('did', did);
    const row = l => { const mine = l === level, ok = info(l).ok || mine && won, d = did[l.id]; return [l.no + '단계', ok ? '해결' : '미해결', (info(l).c || 0) + (mine ? 1 : 0) + '번', l.problem, l.about, ok ? d?.[1] || l.way : '', '', '', '', d?.[2] || (mine ? `${used}발 쏘아 봄` : ''), ''].join(' | '); };
    ctx.record({ s: level.id, r, st: won ? stars : 0, sc: won ? got : 0, d: Math.round(clock), l: leaves, sh: (won ? `${used}발로 켬, 별 ${stars}개` : result?.cat ? `${used}발째 고양이를 깨움` : `${used}발 쏘고 못 켬`) + (seen ? `, 힌트 ${seen}개 봄` : '') }, { h: Object.fromEntries(ALL.map(l => [l.id, hintsOf(l.id)]).filter(x => x[1])), w: did }, ALL.filter(l => l === level || info(l).c).map(row)); leaves = 0; clock = 0;
  }
  function restart() { end?.remove(); end = null; st = deal(); used = 0; if (!has(pick)) pick = -pick; lit = st.lamps.map(() => 0); reveal = []; run = null; result = null; sparks = []; words = []; phase = 'aim'; begun = true; pull = null; id = null; wake = T + .4; say(''); ctx.store.set('run-' + level.id, null); }
  redo.onclick = () => { drop(); if (phase !== 'aim' || !used || end || card || tale || map) return; result = null; record('fail'); restart(); tone(200, 0, .15); };
  function finish() {
    const r = result, row = el('div', 'stars'), next = ALL[ALL.indexOf(level) + 1], out = el('button', '', '단계 고르기'), again = el('button', r.win && next ? '' : 'main', r.win ? r.st < 3 ? '별 더 모으기' : '다시' : '다시 하기'), ahead = r.win && next && el('button', 'main', '다음'); closeTips();
    if (r.win) { for (let i = 0; i < r.st; i++) row.append(el('i', '', star)); row.append(star.repeat(3 - r.st)); } out.onclick = () => { restart(); openMap(); }; again.onclick = restart; if (ahead) ahead.onclick = () => { restart(); enter(next); };
    const why = r.cat ? '고양이가 깼어요' : `전구 ${r.left}개를 못 켰어요`, more = r.win ? r.st < 3 ? `${used}발로 켰어요. ${level.par}발로 켜면 별 3개예요` : level.once || used === 1 ? '한 발로 모두 켰어요' : `${used}발로 모두 켰어요` : r.cat ? '고양이를 비켜 가는 길을 찾아보세요' : level.once ? '한 발로 모두 켜야 해요' : `${level.max}발을 모두 썼어요`;
    end = el('div', r.win ? 'end' : 'end lose', ...(r.win ? [row] : []), el('h2', '', r.win ? r.st === 3 ? '완벽해요!' : '성공!' : why), ...(r.win ? [el('p', '', `${got}점${seen ? ` (힌트 ${seen}개 봄)` : ''}`)] : []), el('small', '', more), el('div', 'btns', out, again, ...(ahead ? [ahead] : []))); box.append(end); if (r.win) yay();
  }
  function enter(l = level) {
    stopTale(); level = l; map?.remove(); map = null; end?.remove(); end = null; clock = 0; seen = hintsOf(l.id); shots = ctx.store.get('mv-' + l.id, 0); begun = !!ctx.store.get('begun-' + l.id, 0); closeTips(); back.replaceChildren(`${l.no}단계`); ask.hidden = lamp.hidden = false; say(''); phase = 'aim'; spot = null; if (l.place) { const a = ctx.store.get('place-' + l.id, null); if (Array.isArray(a) && a.length === l.place.length) spot = l.place.map((z, j) => Array.isArray(a[j]) && a[j].every(Number.isFinite) ? [clamp(a[j][0], z.x0, z.x1), clamp(a[j][1], z.y0, z.y1)] : null); } hold = null; st = deal(); used = 0; pull = run = result = guide = path = null; trail = {}; sparks = []; words = []; reveal = []; pick = ctx.store.get('pick-' + l.id, side ? -1 : 1) < 0 ? -1 : 1;
    const s = ctx.store.get('run-' + l.id, null); if (s && s.g === sig(l) && s.used > 0 && s.used < l.max && Array.isArray(s.q) && s.on?.length === l.lamps.length) { used = s.used; st = { ...st, ...(l.ammo && s.ammo?.length === 2 ? { ammo: s.ammo } : {}), ...(l.once ? {} : { q: s.q }), lamps: st.lamps.map((a, i) => [a[0], a[1], s.on[i] ? 1 : 0, a[3]]) }; } // 새로고침해도 쏘던 판이 그대로 이어진다
    if (!has(pick)) pick = -pick; lit = st.lamps.map(a => a[2]); fit(); guide = null; wake = T + .4; if (!ctx.store.get('intro-' + l.id, 0)) startTale();
  }

  /* 시작 장면 */
  function startTale() {
    if (!STORY[level.id]) return; closeHelp(); closeTips(); drop(); box.classList.add('telling'); const scenes = STORY[level.id].map(s => ({ ...s, text: tok(s.text), small: tok(s.small) }));
    tale = storyCard(box, { scenes, onStep(i) { phase = 'intro'; run = null; hand.hide(); sparks = []; const c = STORY[level.id][i]; demo = { ...c, t: 0 }; if (c.show === 'board' || c.show === 'pull') { const b = { q: c.q || [], lamps: c.lamps || [[-999, 320]], walls: c.walls || [], cats: [], ...(c.rings ? { rings: c.rings } : {}), sol: [c.a || [-.2, .6, 1]] }, f = side ? flip(b) : b; demo.st = fresh(f); demo.sol = f.sol[0]; demo.s = demo.sol[2]; demo.finger = c.show === 'pull'; } box.classList.toggle('showtray', c.show === 'pull'); fit(); }, onEnd() { stopTale(); ctx.store.set('intro-' + level.id, 1); phase = 'aim'; fit(); wake = T + .4; } }); fit();
  }
  function stopTale() { if (!tale) return; tale.close(); tale = null; demo = null; run = null; sparks = []; hand.hide(); box.classList.remove('telling', 'showtray'); }
  function demoStep(dt) { demo.t += dt; if (!demo.sol) return; const [a, p, s] = demo.sol, t = demo.t, c = Math.cos(a), z = Math.sin(a), d = stretch() * p * ease((t - .5) / .9);
    if (t < 1.7) { run = null; demo.pulled = [SL[0] - c * d, SL[1] - z * d, c, z, d > 5 ? 'fly' : 'rest']; if (demo.finger) hand.at(X(demo.pulled[0]), Y(demo.pulled[1]), t > .4); } else { demo.pulled = null; if (!run) { if (demo.done) { if (t > demo.done + 1) { demo.t = 0; demo.done = 0; demo.lit = null; } return; } const rec = { f: [], ev: [] }; shoot(yard(demo.st), a, p, s, rec); run = { rec, i: 0, e: 0, hold: 0, got: 0, t: 0, end: 0, from: demo.st }; } hand.hide(); if (run.i < 330) { play(dt); if (run.i >= run.rec.f.length - 1) run.i = 330; } else if (!demo.done) demo.done = t; else if (t > demo.done + .9) { demo.t = 0; demo.done = 0; demo.lit = null; run = null; } } }
  let closeHelp = () => { card?.remove(); card = null; };
  function showHelp() {
    closeHelp(); const l = level, a = el('div', 'aim'), again = el('button', 'again', '처음 장면 다시 보기'); const h = help(img, l.help, side); h.panels.forEach(p => { p.sky = img['bg-town-off'].src; }); card = helpCard(box, { ...h, onClose: () => { card = null; wake = T + .4; } }); card.querySelector('label').remove(); card.querySelector('button').textContent = '닫기';
    a.innerHTML = `<p><b>목표</b>${l.aim}</p><div><span><i>★★★</i>${l.par}발${l.once ? '째' : ''}</span><span><i>★★</i>${l.par + 1}발${l.once ? '째' : ''}</span>${l.max > l.par + 1 ? `<span><i>★</i>${l.par + 2}발${l.once ? '째' : ''}</span>` : ''}</div>`; card.firstChild.prepend(a); card.querySelector('.help-foot').prepend(again); again.onclick = e => { e.stopPropagation(); startTale(); };
  }
  ask.onclick = () => { drop(); if (!map && !end && !tale && phase === 'aim') showHelp(); };

  /* 당기기: 화면 어디를 잡고 당겨도 된다. 첫 손가락만 받고, 단추를 누르면 당기던 것은 놓는다(쏘지 않음) */
  let id = null; const live = () => !map && !end && !card && !tale && T >= wake, drop = () => { pull = null; id = null; path = null; hold = null; };
  // 전하 옮기기: 쏘기 전에 노란 칸 안에서만. 옮긴 자리는 저장된다
  let hold = null; const slide = (x, y) => { const z = level.place[hold.j]; spot ||= level.place.map(() => null); spot[hold.j] = [Math.round(clamp((x - OX) / k + hold.dx, z.x0, z.x1)), Math.round(clamp((y - OY) / k + hold.dy, z.y0, z.y1))]; st = { ...st, q: put(st.q, spot) }; path = null; };
  cv.onpointerdown = e => { if (phase === 'spot' && spotT > .5) { spotT = 9; return; } if (!live() || phase !== 'aim' || id !== null) return; const [x, y] = at(e); id = e.pointerId; note = ''; const near = (level.place || []).map((z, j) => ({ j, c: st.q[z.i], d: Math.hypot(x - X(st.q[z.i].x), y - Y(st.q[z.i].y)) })).sort((a, b) => a.d - b.d)[0], c = near?.c; if (c && near.d < Math.max(34, 62 * k)) hold = { j: near.j, dx: c.x - (x - OX) / k, dy: c.y - (y - OY) / k }; else pull = { x0: x, y0: y, x, y }; try { cv.setPointerCapture(id); } catch {} };
  cv.onpointermove = e => { if (e.pointerId !== id) return; if (hold) return slide(...at(e)); if (!pull) return; [pull.x, pull.y] = at(e); };
  cv.onpointerup = e => { if (e.pointerId !== id) return; if (hold) { slide(...at(e)); ctx.store.set('place-' + level.id, spot); tone(520, 0, .08); return drop(); } if (pull) [pull.x, pull.y] = at(e); const m = aimOf(), far = pull && Math.hypot(pull.x - pull.x0, pull.y - pull.y0) >= 18, [x, y] = at(e), out = x < 10 || y < 6 || x > vw - 10 || y > vh - 6; drop(); if (out) say('손이 화면 밖으로 나가서 쏘지 않았어요. 다시 당기세요', 4); else if (m) fire(m.a, m.p); else say(far ? '새총은 왼쪽으로 당겨야 해요' : '조금 더 당겼다 놓으세요'); };
  cv.onpointercancel = e => { if (e.pointerId === id) drop(); };

  function openMap() {
    drop(); closeHelp(); closeTips(); stopTale(); if (run || phase === 'spot') { const over = result?.win || result?.out; run = null; if (over) restart(); } phase = 'aim'; if (end) restart(); ask.hidden = lamp.hidden = true; map?.remove();
    const next = ALL.find(l => !info(l).ok), sum = ALL.reduce((a, l) => a + info(l).b, 0), total = ALL.reduce((a, l) => a + info(l).sc, 0), out = el('button', '', '← 나가기'); out.onclick = () => ctx.exit();
    const cards = ALL.map((l, i) => { const lock = !ctx.teacher && i > 0 && !info(ALL[i - 1]).ok, x = info(l), c = el('button', `k${i % 5} ${lock ? 'lock' : l === next ? 'next' : ''}`, el('b', '', String(l.no))), s = ctx.store.get('time-' + l.id, 0); if (lock) c.append(el('i', 'key')); else { c.append(el('span', 'st', el('u', '', star.repeat(x.b)), star.repeat(3 - x.b))); if (wins(l)) c.append(el('strong', '', `${x.sc}점`), el('small', '', `${wins(l)}번 성공${ctx.trial ? ` · 걸린 시간 ${s >= 60 ? (s / 60 | 0) + '분 ' : ''}${s % 60}초` : ''}`)); else c.append(el('small', '', x.c ? '도전 중' : l === next ? '시작' : '도전 전')); c.onclick = () => enter(l); } c.disabled = lock; c.setAttribute('aria-label', `${l.no}단계${lock ? ' 잠김' : ''}`); return c; });
    map = el('div', 'map', el('header', '', out, el('b', '', '전하 새총'), el('span', '', `★ ${sum} / ${ALL.length * 3} · 총 ${Math.min(1000, total)}점`)), el('div', 'cards', ...cards)); box.append(map);
  }
  let slow = 0, count = 0;
  function frame(t) { if (dead) return; raf = requestAnimationFrame(frame); const gap = last ? (t - last) / 1000 : 0, dt = Math.min(.05, gap); last = t; T += dt; if (map) { sync(); return; }
    if (gap && gap < .5) { slow += gap; if (++count === 90) { if (slow / 90 > .026 && sharp > 1) { sharp = 1; fit(); } slow = count = 0; } } // 느린 태블릿에서는 그리는 점을 줄인다
    for (const s of sparks) { s.t += dt; if (!s.ring) { s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= .95; s.vy *= .95; } } for (const w of words) w.t += dt;
    if (phase === 'aim' && !card) clock += dt; if (st.ph !== undefined && phase === 'aim' && !card) st.ph += dt; if (demo) demoStep(dt); else if (phase === 'fly' && run) { if (play(dt)) { if (result.cat) result.who = run.rec.ev.find(v => v[1] === 'cat')?.[4]; settle(); } } else if (phase === 'spot') { spotT += dt; if (spotT > 1.9) { phase = 'over'; finish(); } } draw(); sync(); }
  const hidden = () => { last = 0; if (document.hidden) { leaves++; drop(); } };
  document.addEventListener('visibilitychange', hidden);
  fit(); openMap(); raf = requestAnimationFrame(frame);
  return { unmount() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', fit); document.removeEventListener('visibilitychange', hidden); try { ac?.close(); } catch {} },
    ...(ctx.test ? { state: () => ({ phase, no: level.no, map: !!map, end: end?.innerText, tale: !!tale, tip: tip.textContent, used, shots, seen, got, pick, lit: lit.map(v => v ? 1 : 0), n: st.q.length, ammo: st.ammo, ph: st.ph, spot, xy: (x, y) => [X(x), Y(y)], k, small, level, result }), full } : {}) };
}
