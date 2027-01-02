// 험지 주행 맛보기: 짐을 끌어 싣고(load), 두 단추로 몬다(drive). 움직임 계산은 rules.js
import { LEVELS } from './levels.js';
import { Drive, rest, road, STEP, R, BASE, BED } from './rules.js';
import { storyCard, finger } from '../../shared/story.js';

const here = p => new URL(p, import.meta.url).href, star = '★', POINTS = [0, 16, 26, 40];
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const css = (path, k) => new Promise(ok => { if (document.querySelector(`link[data-${k}]`)) return ok(); const l = el('link'); l.rel = 'stylesheet'; l.href = here(path); l.dataset[k] = 1; l.onload = l.onerror = ok; document.head.append(l); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const NAMES = 'truck wheel crate stone sky flag dust soil face joy scared dizzy'.split(' ');
const PX = 124, AX = 162, AY = 362, START = 2.2; // 트럭 그림에서 1칸의 크기와 뒷바퀴 자리
const SPOT = [7.35, 8.75, 9.85]; // 싣기 전에 짐이 놓여 있는 자리
const WHY = {
  spill: { i: ['짐을 쏟았어요', '미끄러운 오르막에서는 짐이 밀리지 않게 놓으세요'], g: ['짐을 쏟았어요', '가파른 길에서 세게 밟으면 짐이 뒤로 쏠려요'], b: ['짐을 쏟았어요', '울퉁불퉁한 길에서는 미리 속도를 줄이세요'], h: ['짐을 쏟았어요', '볼록한 길을 빠르게 넘으면 짐이 튀어 올라요'] },
  back: ['앞바퀴가 들려 넘어갔어요', '무게가 뒤로 쏠릴수록 앞바퀴가 잘 들려요'], front: ['앞으로 넘어갔어요', '볼록한 길과 내리막에서는 미리 속도를 줄이세요'],
  hole: ['끊어진 길에 빠졌어요', '더 빠르게 달려야 건너뛸 수 있어요'], fuel: ['연료가 떨어졌어요', '헛바퀴를 돌리면 연료만 닳아요'], left: ['화면을 벗어나 멈췄어요', '다시 처음부터 몰아야 해요'],
};
const SCENES = [
  { text: '짐 <b>세 개</b>를 모두 싣고 깃발까지 가요', small: '위쪽 그림이 앞으로 갈 길이에요. 어디가 미끄럽고 가파른지 미리 보세요', see: 'map' },
  { text: '짐을 <b>끌어서</b> 짐칸에 놓아요', small: '어디에 놓느냐에 따라 바퀴가 헛돌거나 앞이 들려요', see: 'drag' },
  { text: '오른쪽이 <b>가속</b>, 왼쪽이 <b>브레이크</b>예요', small: '짐을 하나라도 쏟으면 실패예요. 연료를 많이 남기면 <i>★</i>이 늘어요', see: 'pedal' },
];

export async function mount(root, ctx) {
  await css('../01/game.css', 'g1'); await css('game.css', 'g9');
  const img = {}; await Promise.all(NAMES.map(n => new Promise(ok => { const i = img[n] = new Image(); i.onload = i.onerror = ok; i.src = here(`img/${n}.webp`); })));
  const has = i => i?.naturalWidth > 0, level = LEVELS[0], track = road(level), cargo = level.cargo;
  let load = cargo.map(() => null), phase = 'load', drive = null, drag = null, end = null, tale = null, demo = null, acc = 0, last = 0, T = 0, dead = false, wake = 0, prev = [], cur = [], puffs = [], stuckT = 0, tip = '', tipT = -9, shake = 0, endT = 0, lastSpeed = 0;
  const keys = { gas: 0, brake: 0 }, held = new Map();
  const box = el('div', 'g1 g9'), cv = el('canvas'), q = cv.getContext('2d', { alpha: false });
  const back = el('button', 'back', '험지 주행'), speaker = el('button', 'ico'), ask = el('button', 'ico ask', '?'), todo = el('div', 'todo'), go = el('button', 'go', '출발'), redo = el('button', 'redo', '짐 다시 싣기');
  ask.setAttribute('aria-label', '설명 다시 보기'); const pads = { brake: el('button', 'pad brake', '브레이크'), gas: el('button', 'pad gas', '가속') };
  const fuel = el('div', 'fuel'); fuel.innerHTML = `<span>연료</span><i><u></u>${level.save.map((v, i) => `<s style="left:${v * 100}%"><b>${star.repeat(i + 2)}</b></s>`).join('')}</i>`; const bar = fuel.querySelector('u'), marks = [...fuel.querySelectorAll('s')];
  box.append(cv, el('div', 'top', back, speaker, ask), todo, fuel, go, redo, pads.brake, pads.gas); root.append(box); const hand = finger(box);

  // 소리: 기본은 끔. 엔진 소리는 바퀴 빠르기를 따라간다
  let sound = ctx.store.get('sound', false), ac, hum;
  const audio = () => { ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume(); return ac; };
  const tone = (f, at = 0, dur = .15, wave = 'triangle', vol = .15, to) => { if (!sound) return; try { const a = audio(), t = a.currentTime + at, o = a.createOscillator(), v = a.createGain(); o.type = wave; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(a.destination); o.start(t); o.stop(t + dur); } catch {} };
  const engine = (f, vol) => { try { if (!sound || vol <= 0) { if (hum) { hum.v.gain.setTargetAtTime(0, ac.currentTime, .05); } return; } const a = audio(); if (!hum) { const o = a.createOscillator(), l = a.createBiquadFilter(), v = a.createGain(); o.type = 'sawtooth'; l.type = 'lowpass'; l.frequency.value = 420; v.gain.value = 0; o.connect(l).connect(v).connect(a.destination); o.start(); hum = { o, v }; } hum.o.frequency.setTargetAtTime(f, a.currentTime, .06); hum.v.gain.setTargetAtTime(vol, a.currentTime, .06); } catch {} };
  const icon = () => { speaker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h3.5L12 5v14l-4.5-4H4z${sound ? 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`; speaker.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기'); };
  speaker.onclick = () => { sound = !sound; ctx.store.set('sound', sound); icon(); tone(660); if (!sound) engine(0, 0); }; icon();

  let w = 1, h = 1, dpr = 1, sharp = 1.5, small = false, cam = { x: 0, y: 0, k: 60 }, skyArt = null, soilArt = null, soilK = 0, slow = 0;
  const fit = () => { w = box.clientWidth || 1; h = box.clientHeight || 1; small = h <= 500; dpr = Math.min(window.devicePixelRatio || 1, sharp); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cam.k = 0; bakeSky(); soilK = 0; };
  // 하늘과 흙은 화면 크기에 맞게 한 번만 그려 두고 옮겨 붙인다 (태블릿에서 끊기지 않게)
  const bakeSky = () => { skyArt = null; const m = img.sky; if (!has(m)) return; const s = Math.max(cv.height * 1.05 / m.naturalHeight, cv.width / m.naturalWidth), W = Math.round(m.naturalWidth * s), H = Math.round(m.naturalHeight * s), c = el('canvas'), g = c.getContext('2d', { alpha: false }); c.width = W * 2; c.height = cv.height; g.drawImage(m, 0, cv.height - H, W, H); g.translate(W * 2, 0); g.scale(-1, 1); g.drawImage(m, 0, cv.height - H, W, H); g.fillStyle = '#ffffff55'; g.fillRect(0, 0, W * 2, cv.height); skyArt = c; };
  const soil = () => { if (Math.abs(cam.k - soilK) > .5) { soilK = cam.k; const z = Math.max(64, Math.round(cam.k * dpr * 2.8)), c = el('canvas'), g = c.getContext('2d', { alpha: false }); c.width = c.height = z; g.fillStyle = '#a5764c'; g.fillRect(0, 0, z, z); if (has(img.soil)) { g.globalAlpha = .55; g.drawImage(img.soil, 0, 0, z, z); } soilArt = q.createPattern(c, 'repeat'); } return soilArt; };
  const SX = x => (x - cam.x) * cam.k, SY = y => h - (y - cam.y) * cam.k;
  const aim = () => { // 지금 보여 줄 자리와 크기
    if (phase === 'load') { const kk = Math.min(w / 11.6, h / (small ? 7 : 7.4)); return { k: kk, x: .2 - Math.max(0, (w / kk - 11.6) / 2), y: -(small ? 1.75 : 1.9) }; }
    const kk = Math.min(w / 15.5, h / 8.6), p = cur[0] || { x: START, y: R }, sp = clamp(lastSpeed, 0, 8); return { k: kk, x: p.x + 1.4 + sp * .22 - w / kk * .44, y: p.y - h / kk * (small ? .46 : .42) };
  };
  const follow = dt => { const a = aim(); if (!cam.k) return Object.assign(cam, a); const t = 1 - Math.exp(-dt * 5); cam.k = mix(cam.k, a.k, t); cam.x = mix(cam.x, a.x, phase === 'load' ? t : 1 - Math.exp(-dt * 9)); cam.y = mix(cam.y, a.y, t); };

  // 짐 싣기
  const onCar = (i, l = load) => l[i] ? { x: START + l[i].x, y: R + l[i].y + cargo[i].h / 2 } : { x: SPOT[i], y: cargo[i].h / 2 };
  const settle = () => { const order = cargo.map((_, i) => i).filter(i => load[i]).sort((a, b) => load[a].y - load[b].y), next = cargo.map(() => null); for (const i of order) next[i] = rest(cargo, next, i, load[i].x); load = next; };
  const full = () => load.every(Boolean), busy = () => tale || end || performance.now() < wake;
  const keep = () => ctx.store.set('load', load);
  const paint = () => {
    const n = load.filter(Boolean).length, L = phase === 'load';
    todo.innerHTML = L ? (n < cargo.length ? `짐을 끌어 짐칸에 놓으세요 <b>${n}/${cargo.length}</b>` : '짐 자리가 괜찮으면 출발을 누르세요') : tip; todo.hidden = !todo.innerHTML || !!tale || !!end;
    go.hidden = !L || !full() || !!tale; redo.hidden = L || !!end || !!tale; fuel.hidden = L && !demo?.pedal; pads.gas.hidden = pads.brake.hidden = (L && !demo?.pedal) || !!end; box.classList.toggle('telling', !!tale);
  };
  const world = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / cam.k + cam.x, y: (h - (e.clientY - r.top)) / cam.k + cam.y }; };
  cv.onpointerdown = e => {
    if (phase !== 'load' || busy() || drag) return; const p = world(e); let best = -1, bd = 1e9;
    cargo.forEach((c, i) => { const o = onCar(i), dx = Math.max(0, Math.abs(p.x - o.x) - c.w / 2), dy = Math.max(0, Math.abs(p.y - o.y) - c.h / 2), d = Math.hypot(dx, dy) + Math.hypot(p.x - o.x, p.y - o.y) * .01; if (d < .4 && d < bd) { bd = d; best = i; } });
    if (best < 0) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {}
    const o = onCar(best); drag = { id: e.pointerId, i: best, x: o.x, y: o.y, dx: o.x - p.x, dy: o.y - p.y, up: e.pointerType === 'mouse' ? 0 : .35 }; load[best] = null; settle(); drag.y += drag.up; tone(420, 0, .07); paint();
  };
  const spot = () => { if (!drag) return null; const x = drag.x - START; return drag.y < BED.y - .3 || Math.abs(x) > 4 ? null : rest(cargo, load, drag.i, x); };
  cv.onpointermove = e => { if (!drag || e.pointerId !== drag.id) return; const p = world(e); drag.x = p.x + drag.dx; drag.y = p.y + drag.dy + drag.up; };
  const drop = e => { if (!drag || e.pointerId !== drag.id) return; const s = e.type === 'pointerup' ? spot() : null; if (s) { load[drag.i] = s; tone(cargo[drag.i].m > 500 ? 120 : 210, 0, .12, 'square', .1); if (cargo[drag.i].m > 500) shake = .25; } drag = null; keep(); paint(); };
  cv.onpointerup = cv.onpointercancel = drop;

  // 몰기
  const pose = () => { const d = drive, f = b => { const p = b.getPosition(); return { x: p.x, y: p.y, a: b.getAngle() }; }; return [f(d.car), ...d.wheels.map(v => f(v.b)), ...d.boxes.map(v => f(v.b))]; };
  const count = (r, st = 0) => { ctx.store.set('live', 0); ctx.record({ s: level.id, r, st, sc: POINTS[st] }); };
  const start = () => { if (!full() || busy() && phase === 'load') return; drag = null; drive = new Drive(level, load); phase = 'drive'; prev = cur = pose(); acc = 0; puffs = []; stuckT = 0; tip = ''; end?.remove(); end = null; keys.gas = keys.brake = 0; held.clear(); ctx.store.set('live', 1); tone(180, 0, .3, 'sawtooth', .08, 320); paint(); };
  const toLoad = () => { if (phase === 'drive' && drive.state === 'go') count('fail'); end?.remove(); end = null; phase = 'load'; drive = null; keys.gas = keys.brake = 0; held.clear(); engine(0, 0); wake = performance.now() + 300; paint(); };
  go.onclick = start; redo.onclick = toLoad; back.onclick = () => { if (phase === 'drive' && !tale) toLoad(); };
  for (const [name, b] of Object.entries(pads)) { b.onpointerdown = e => { e.preventDefault(); if (tale || end || phase !== 'drive') return; try { b.setPointerCapture(e.pointerId); } catch {} held.set(e.pointerId, name); press(); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = e => { held.delete(e.pointerId); press(); }; b.oncontextmenu = e => e.preventDefault(); }
  const press = () => { const v = [...held.values()]; keys.gas = +v.includes('gas'); keys.brake = +v.includes('brake'); for (const n in pads) pads[n].classList.toggle('on', !!keys[n]); };
  const onKey = e => { const n = { ArrowRight: 'gas', ArrowLeft: 'brake' }[e.key]; if (!n || e.repeat) return; if (e.type === 'keydown') held.set(e.key, n); else held.delete(e.key); press(); };
  addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  // 화면을 내리면 몰던 판은 도전 1번으로 세고 처음부터 (시간을 벌거나 위험한 순간을 피하지 못하게)
  const hide = () => { if (!document.hidden) return; engine(0, 0); held.clear(); press(); if (phase === 'drive' && drive.state === 'go') { drive.state = 'fail'; drive.why = 'left'; finish(); } if (drag) { drag = null; paint(); } };
  document.addEventListener('visibilitychange', hide);

  function finish() {
    const win = drive.state === 'win', st = drive.stars(); count(win ? 'win' : 'fail', st); engine(0, 0); held.clear(); press(); tip = '';
    const stars = el('div', 'stars'); for (let i = 0; i < st; i++) stars.append(el('i', '', star)); stars.append(star.repeat(3 - st));
    const lost = drive.boxes.find(b => b.lost), zone = track.kind(lost ? drive.x + 1 : drive.x)?.t, why = drive.why === 'lost' ? WHY.spill[zone] || WHY.spill.g : WHY[drive.why];
    const left = Math.round(drive.fuel / level.fuel * 100), need = level.save.find(v => drive.fuel < level.fuel * v);
    const again = el('button', win && st === 3 ? '' : 'main', win ? '다시 몰기' : '다시 몰기'), re = el('button', '', '짐 다시 싣기'); again.onclick = () => { if (performance.now() > wake) start(); }; re.onclick = () => { if (performance.now() > wake) toLoad(); };
    end = el('div', 'end', ...(win ? [stars] : []), el('h2', '', win ? '도착!' : why[0]), el('small', '', win ? `연료 ${left}% 남음` + (need ? ` · ${Math.round(need * 100)}% 넘게 남기면 별 하나 더` : '') : why[1]), el('div', 'btns', re, again));
    end.style.pointerEvents = 'none'; endT = .9; wake = performance.now() + 1400; if (win) [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .1, .22, 'triangle', .18)); else { tone(220, 0, .35, 'sawtooth', .12, 70); shake = .5; } paint();
  }

  // 시작 장면. 시범은 게임과 따로 그려서 실제로 실은 짐은 바뀌지 않는다
  const tell = () => { if (tale || end || phase === 'drive' && drive.state !== 'go') return; if (phase === 'drive') toLoad(); drag = null;
    tale = storyCard(box, { scenes: SCENES, onStep(i) { const s = SCENES[i].see; demo = { t: 0, map: s === 'map', drag: s === 'drag', pedal: s === 'pedal' }; box.querySelector('.story').classList.toggle('low', s !== 'pedal'); hand.hide(); paint(); }, onEnd() { tale = demo = null; for (const n in pads) pads[n].classList.remove('on'); hand.hide(); wake = performance.now() + 400; ctx.store.set('told', 1); paint(); } }); paint(); };
  ask.onclick = tell;

  /* 그리기 */
  const TOP = { g: ['#7fb04f', '#5d8f3a'], i: ['#d9f1fb', '#8fcbe6'], b: ['#b59672', '#8a6d4e'], h: ['#7fb04f', '#5d8f3a'] };
  const sky = () => { if (!skyArt) { q.fillStyle = '#cfe8f5'; q.fillRect(0, 0, w, h); return; } q.save(); q.setTransform(1, 0, 0, 1, 0, 0); const W = skyArt.width, off = Math.round(((cam.x * cam.k * dpr * .12) % W + W) % W); q.drawImage(skyArt, -off, 0); if (W - off < cv.width) q.drawImage(skyArt, W - off, 0); q.restore(); };
  const ground = () => {
    const l = cam.x - 1, r = cam.x + w / cam.k + 1, deep = h + 40; q.lineJoin = q.lineCap = 'round';
    // 흙: 끊어진 곳에서 나뉜다
    const parts = []; for (const s of track.runs) { const a = s.pts[0], p = parts.at(-1), z = p?.at(-1); if (z && Math.abs(z[0] - a[0]) < .01) p.push(...s.pts); else parts.push([...s.pts]); }
    for (const p of parts) { const v = p.filter((o, i) => o[0] > l - 1 && o[0] < r + 1); if (v.length < 2) continue; const path = () => { q.beginPath(); q.moveTo(SX(v[0][0]), deep); for (const o of v) q.lineTo(SX(o[0]), SY(o[1])); q.lineTo(SX(v.at(-1)[0]), deep); q.closePath(); }; path(); q.save(); q.setTransform(1, 0, 0, 1, Math.round(-cam.x * cam.k * dpr), Math.round((h + cam.y * cam.k) * dpr)); q.fillStyle = soil(); q.fill(); q.restore(); }
    for (const s of track.runs) { const v = s.pts.filter(o => o[0] > l && o[0] < r); if (v.length < 2) continue; const [c, d] = TOP[s.t], t = cam.k * (s.t === 'i' ? .24 : .2); q.lineCap = 'butt';
      for (const [col, wid, off] of [[d, t * 1.25, .62], [c, t, .5]]) { q.beginPath(); v.forEach((o, i) => q[i ? 'lineTo' : 'moveTo'](SX(o[0]), SY(o[1]) + t * off)); q.strokeStyle = col; q.lineWidth = wid; q.stroke(); }
      if (s.t === 'i') { q.strokeStyle = '#ffffff'; q.lineWidth = Math.max(1.5, t * .1); q.beginPath(); for (let i = 2; i < s.pts.length - 2; i += 5) { const a = s.pts[i], b = s.pts[i + 1]; if (a[0] < l || a[0] > r) continue; q.moveTo(SX(a[0]), SY(a[1]) + t * .35); q.lineTo(SX(b[0]), SY(b[1]) + t * .35); } q.stroke(); }
      if (s.t === 'b') { q.fillStyle = '#8a6d4e'; for (let i = 1; i < s.pts.length; i += 3) { const a = s.pts[i]; if (a[0] < l || a[0] > r) continue; q.beginPath(); q.ellipse(SX(a[0]), SY(a[1]) + t * .55, t * .2, t * .13, 0, 0, 7); q.fill(); } } }
    const f = track.flag; if (f > l && f < r + 2 && has(img.flag)) { const s = cam.k * 1.9; q.drawImage(img.flag, SX(f) - s * .1, SY(track.h(f)) - s * .97, s * .815, s); }
  };
  const boxAt = (i, x, y, a, alpha = 1) => { const c = cargo[i], m = img[c.k]; q.save(); q.translate(SX(x), SY(y)); q.rotate(-a); q.globalAlpha = alpha; const W = c.w * cam.k, H = c.h * cam.k; if (has(m)) q.drawImage(m, -W / 2, -H / 2, W, H); else { q.fillStyle = c.m > 500 ? '#9b9a94' : '#c8955a'; q.fillRect(-W / 2, -H / 2, W, H); } q.restore(); };
  const label = (i, x, y) => { const s = cargo[i].m + 'kg', f = small ? 12 : 17; q.font = `${f}px 'Gowun Dodum', sans-serif`; const t = q.measureText(s).width + 14; q.fillStyle = '#ffffffe6'; q.beginPath(); q.roundRect(SX(x) - t / 2, y, t, f * 1.5, f * .75); q.fill(); q.fillStyle = '#3a5375'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(s, SX(x), y + f * .8); };
  const truck = (car, ws, mood) => {
    const s = cam.k / PX; const W = (p, a) => { q.save(); q.translate(SX(p.x), SY(p.y)); q.rotate(-a); const z = cam.k * R * 2.13; if (has(img.wheel)) q.drawImage(img.wheel, -z / 2, -z / 2, z, z); else { q.fillStyle = '#4a4b57'; q.beginPath(); q.arc(0, 0, cam.k * R, 0, 7); q.fill(); } q.restore(); };
    q.save(); q.translate(SX(car.x), SY(car.y)); q.rotate(-car.a); q.scale(s, s); q.translate(-AX, -AY);
    if (has(img.truck)) q.drawImage(img.truck, 0, 0); else { q.fillStyle = '#6ba368'; q.fillRect(25, 268, 390, 40); q.fillRect(415, 110, 220, 240); }
    q.fillStyle = '#5c8f5c'; q.strokeStyle = '#33304a'; q.lineWidth = 4; q.beginPath(); q.roundRect(25, 255, 12, 30, 3); q.fill(); q.stroke(); // 짐칸 뒤쪽 턱
    const m = img[mood]; if (has(m)) { q.save(); q.beginPath(); q.moveTo(455, 141); q.lineTo(519, 141); q.lineTo(530, 205); q.lineTo(455, 205); q.closePath(); q.clip(); q.fillStyle = '#bfe0ee'; q.fillRect(450, 135, 90, 75); const z = m === img.scared || m === img.dizzy ? 128 : 92; q.drawImage(m, 487 - z / 2, 140, z, z * m.naturalHeight / m.naturalWidth); q.restore(); }
    q.restore(); ws.forEach(p => W(p, p.a));
  };
  // 위쪽 길 그림: 앞으로 갈 길 전체와 지금 자리
  const lo = Math.min(...track.runs.flatMap(s => s.pts.map(p => p[1]))), hi = Math.max(...track.runs.flatMap(s => s.pts.map(p => p[1])));
  const SIGN = [[1.5, '미끄러움', 'i'], [3, '가파름', 'g'], [5, '울퉁불퉁', 'b'], [9, '볼록', 'h'], [14, '끊어짐', 'x']];
  const strip = () => {
    const big = phase === 'load', L = big ? w * (small ? .2 : .1) : w * .28, W = big ? w * (small ? .6 : .8) : w * .44, ty = big ? (small ? 46 : 84) : (small ? 12 : 20), H = big ? h * (small ? .17 : .15) : h * .075, end = track.flag + 2, X = x => L + clamp(x, 0, end) / end * W, sy = Math.min(H / (hi - lo), W / end * (big ? 1.9 : 1.2)), Y = y => ty + H - (y - lo) * sy, pad = small ? 9 : 16;
    q.fillStyle = '#ffffffd0'; q.beginPath(); q.roundRect(L - pad, ty - pad * .4, W + pad * 2, H + pad * (big ? 2.6 : 1.2), pad); q.fill();
    q.lineCap = 'round'; q.lineJoin = 'round'; for (const s of track.runs) { q.beginPath(); s.pts.forEach((p, i) => { if (p[0] < 0 || p[0] > end) return; q[i && s.pts[i - 1][0] >= 0 ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1])); }); q.strokeStyle = { g: '#6d9c45', i: '#58b4dc', b: '#a07a4f', h: '#6d9c45' }[s.t]; q.lineWidth = big ? (small ? 3.5 : 6) : (small ? 2.5 : 4); q.stroke(); }
    if (big) { let x = 0; const at = level.road.map(r => { const o = x + r[0] / 2; x += r[0]; return o; }), f = small ? 11 : 16; q.font = `${f}px 'Gowun Dodum', sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; for (const [n, t, c] of SIGN) { const a = n % 1 ? (at[0] + at[1]) / 2 : at[n]; q.fillStyle = { i: '#2b7fa8', g: '#45702a', b: '#7d5a33', h: '#45702a', x: '#b8472a' }[c]; q.fillText(t, X(a), ty + H + pad * (small ? 1.2 : 1.15)); } }
    if (has(img.flag)) { const s = big ? (small ? 17 : 30) : (small ? 12 : 20); q.drawImage(img.flag, X(track.flag), Y(track.h(track.flag)) - s, s * .815, s); }
    const c = cur[0] || { x: START, y: 0 }, r = small ? 4 : 7; q.fillStyle = '#b8472a'; q.strokeStyle = '#fff'; q.lineWidth = 2; q.beginPath(); q.arc(X(c.x + 1.4), Y(track.h(c.x + 1.4)) - r, r, 0, 7); q.fill(); q.stroke();
  };
  const draw = al => {
    q.setTransform(dpr, 0, 0, dpr, 0, 0); if (shake > .01) q.translate(Math.sin(T * 70) * shake * 9, Math.cos(T * 57) * shake * 7); sky(); ground(); if (phase === 'load') strip();
    if (phase === 'load') {
      truck({ x: START, y: R, a: 0 }, [{ x: START, y: R, a: 0 }, { x: START + BASE, y: R, a: 0 }], 'face');
      const s = spot(); if (drag && !s) { q.strokeStyle = '#f29a4a'; q.lineWidth = 4; q.setLineDash([10, 8]); q.beginPath(); q.moveTo(SX(START + BED.l), SY(R + BED.y) - 4); q.lineTo(SX(START + BED.r), SY(R + BED.y) - 4); q.stroke(); q.setLineDash([]); }
      if (s) { const c = cargo[drag.i]; q.fillStyle = '#f29a4a55'; q.strokeStyle = '#f29a4a'; q.lineWidth = 3; q.beginPath(); q.roundRect(SX(START + s.x - c.w / 2), SY(R + s.y + c.h), c.w * cam.k, c.h * cam.k, 6); q.fill(); q.stroke(); }
      cargo.forEach((c, i) => { if (drag?.i === i || demo?.drag && i === 2) return; const o = onCar(i); if (!load[i] && !tale) { q.strokeStyle = `rgba(242,154,74,${.45 + .35 * Math.sin(T * 4)})`; q.lineWidth = 7; q.beginPath(); q.roundRect(SX(o.x - c.w / 2) - 3, SY(o.y + c.h / 2) - 3, c.w * cam.k + 6, c.h * cam.k + 6, 8); q.stroke(); } boxAt(i, o.x, o.y, 0); if (!load[i]) label(i, o.x, SY(0) + cam.k * .12); });
      if (drag) { boxAt(drag.i, drag.x, drag.y, 0, .95); label(drag.i, drag.x, SY(drag.y + cargo[drag.i].h / 2) - (small ? 22 : 32)); }
      if (demo?.drag) { const t = demo.t % 3.2, u = clamp((t - .7) / 1.4, 0, 1), e = u * u * (3 - 2 * u), x = mix(SPOT[2], START + 1.5, e), y = mix(.4, R + BED.y + .4, e) + Math.sin(e * Math.PI) * 1.3, on = t > .5 && t < 2.3; boxAt(2, x, y, 0); hand.at(SX(x), SY(y), on); }
    } else {
      const P = cur.map((c, i) => { const p = prev[i]; return { x: mix(p.x, c.x, al), y: mix(p.y, c.y, al), a: mix(p.a, c.a, al) }; }), bad = drive.state === 'fail', fear = Math.abs(P[0].a - Math.atan2(track.h(P[0].x + BASE) - track.h(P[0].x), BASE)) > .16;
      for (let i = 0; i < cargo.length; i++) boxAt(i, P[3 + i].x, P[3 + i].y, P[3 + i].a); truck(P[0], [P[1], P[2]], drive.state === 'win' ? 'joy' : bad ? 'dizzy' : fear ? 'scared' : 'face');
      for (const p of puffs) { const s = cam.k * p.s * (.4 + p.t); q.globalAlpha = clamp(1 - p.t / p.l, 0, 1) * .75; if (p.ice) { q.fillStyle = '#fff'; q.beginPath(); q.arc(SX(p.x), SY(p.y), s * .22, 0, 7); q.fill(); } else if (has(img.dust)) q.drawImage(img.dust, SX(p.x) - s / 2, SY(p.y) - s * .3, s, s * .6); q.globalAlpha = 1; }
    }
    if (phase !== 'load') { q.setTransform(dpr, 0, 0, dpr, 0, 0); strip(); }
  };

  const tick = () => {
    const was = drive.boxes.map(b => b.b.getLinearVelocity().y); prev = cur; drive.step(keys.gas, keys.brake); cur = pose(); lastSpeed = mix(lastSpeed, drive.speed, .05);
    drive.boxes.forEach((b, i) => { const j = b.b.getLinearVelocity().y - was[i]; if (j > 1.6) { shake = Math.max(shake, Math.min(.4, j * .06)); tone(140 + i * 20, 0, .07, 'square', .05); } });
    for (const [, i] of drive.events.splice(0)) { tone(300, 0, .2, 'square', .1, 90); const p = cur[3 + i]; puffs.push({ x: p.x, y: p.y, t: 0, l: .7, s: 1.6, vx: 0, vy: 0 }); }
    const rw = cur[1], t = track.kind(rw.x)?.t;
    if (drive.slip > 2 && puffs.length < 24 && Math.round(drive.t * 60) % 4 === 0) puffs.push({ x: rw.x - .3, y: rw.y - .3, t: 0, l: .5, s: .7, vx: -1.6, vy: .9, ice: t === 'i' });
    else if (keys.brake && drive.speed > 3 && puffs.length < 24 && Math.round(drive.t * 60) % 6 === 0) puffs.push({ x: rw.x, y: rw.y - .35, t: 0, l: .5, s: .9, vx: .5, vy: .4, ice: t === 'i' });
    // 헛바퀴만 돌고 나아가지 못할 때 까닭을 알려 준다
    stuckT = keys.gas && drive.slip > 3 && drive.speed < .7 ? stuckT + STEP : Math.max(0, stuckT - STEP * .5); const now = stuckT > 1.4 ? '뒷바퀴가 헛돌아요. 짐 자리를 바꾸어 보세요' : drive.back ? '뒤로 가는 중' : ''; if (now !== tip && (now || stuckT <= 0)) { tip = now; paint(); }
    if (drive.state !== 'go' && !end) finish();
  };
  const frame = t => {
    if (dead) return; requestAnimationFrame(frame); let dt = clamp((t - last) / 1000, 0, .1); last = t;
    if (phase === 'drive' && !document.hidden) { slow = mix(slow, dt, .04); if (slow > .024 && sharp > 1) { sharp = sharp > 1.25 ? 1.25 : 1; slow = 0; const c = { ...cam }; fit(); cam = c; } } // 느린 기기에서는 선명도를 조금 낮춘다
    T += dt; shake *= Math.exp(-dt * 9);
    if (phase === 'drive' && !tale) { acc += dt; let n = 0; while (acc >= STEP && n++ < 6) { acc -= STEP; tick(); } if (n > 6) acc = 0; if (drive.state === 'go') { bar.style.width = drive.fuel / level.fuel * 100 + '%'; marks.forEach((m, i) => m.classList.toggle('gone', drive.fuel < level.fuel * level.save[i])); engine(50 + Math.abs(drive.wheels[0].b.getAngularVelocity()) * 5, keys.gas ? .07 : .03); } }
    for (const p of puffs) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; } puffs = puffs.filter(p => p.t < p.l);
    if (end && !end.isConnected) { endT -= dt; if (endT <= 0) { box.append(end); setTimeout(() => { if (end) end.style.pointerEvents = ''; }, 350); } }
    if (demo) { demo.t += dt; pads.gas.classList.toggle('on', !!demo.pedal && demo.t % 2.4 < 1); pads.brake.classList.toggle('on', !!demo.pedal && demo.t % 2.4 > 1.3 && demo.t % 2.4 < 2); if (demo.pedal) { bar.style.width = '100%'; } }
    follow(dt); draw(clamp(acc / STEP, 0, 1));
  };
  new ResizeObserver(fit).observe(box); fit();
  const old = ctx.store.get('load', null); if (Array.isArray(old) && old.length === cargo.length) { load = old.map(p => p && Number.isFinite(p.x) ? { x: p.x, y: +p.y || 0 } : null); settle(); }
  if (ctx.store.get('live', 0)) count('fail'); // 몰다가 새로고침하면 그 판은 실패로 센다
  paint(); if (!ctx.store.get('told', 0)) tell(); requestAnimationFrame(t => { last = t; frame(t); });
  return { get s() { return { phase, load, state: drive?.state, why: drive?.why, x: drive?.x, v: drive?.speed, fuel: drive?.fuel, tale: !!tale, end: !!end?.isConnected, slip: drive?.slip }; }, at: i => { const o = onCar(i); return [SX(o.x), SY(o.y)]; }, bed: x => [SX(START + x), SY(R + BED.y + .6)], get drive() { return drive; }, keys, close() { dead = true; engine(0, 0); removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); document.removeEventListener('visibilitychange', hide); box.remove(); } };
}
