// 험지 주행: 짐을 끌어 싣고(load), 두 단추로 몬다(drive). 움직임 계산은 rules.js
import { LEVELS, CUT } from './levels.js';
import { Drive, rest, road, goods, weight, ready, STEP, R, BASE, BED } from './rules.js';
import { STORY } from './story.js';
import { storyCard, finger } from '../../shared/story.js';

const here = p => new URL(p, import.meta.url).href, star = '★', POINTS = [0, 16, 26, 40];
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const css = (path, k) => new Promise(ok => { if (document.querySelector(`link[data-${k}]`)) return ok(); const l = el('link'); l.rel = 'stylesheet'; l.href = here(path); l.dataset[k] = 1; l.onload = l.onerror = ok; document.head.append(l); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const NAMES = 'truck wheel crate stone ball tank sleep ice balloon fire plank sky sky1 sky2 flag dust soil soil1 soil2 face joy scared dizzy'.split(' ');
const PX = 124, AX = 162, AY = 362, START = 2.2; // 트럭 그림에서 1칸의 크기와 뒷바퀴 자리
const ART = { bag: 'stone', small: 'crate', float: 'crate' }, NAME = { stone: '돌', bag: '작은 돌', crate: '상자', ball: '쇠공', tank: '물통', sleep: '몬스터', ice: '얼음', float: '풍선 상자' };
const WHY = {
  spill: { i: ['짐을 쏟았어요', '미끄러운 오르막에서는 짐이 밀리지 않게 놓으세요'], g: ['짐을 쏟았어요', '가파른 길에서 세게 밟으면 짐이 뒤로 쏠려요'], b: ['짐을 쏟았어요', '울퉁불퉁한 길에서는 미리 속도를 줄이세요'], h: ['짐을 쏟았어요', '볼록한 길을 빠르게 넘으면 짐이 튀어 올라요'], s: ['짐을 쏟았어요', '모래에 들어가면 갑자기 느려져서 짐이 쏠려요'] },
  flew: ['풍선 상자가 날아갔어요', '위로 떠오르는 짐은 무거운 짐으로 눌러야 해요'],
  roof: ['짐이 천장에 걸렸어요', '짐을 더 낮게 싣거나 천천히 지나가세요'], woke: ['몬스터가 깼어요', '갑자기 빨라지거나 느려지고 덜컹거리면 깨요'], heavy: ['다리가 무너졌어요', '짐이 너무 무거워요. 무게를 더해 보고 짐을 줄이세요'], slow: ['널빤지와 함께 떨어졌어요', '다리에서는 빠르게 지나가야 해요'], skip: ['짐을 내리지 않고 지나쳤어요', '노란 칸 안에서 완전히 멈추면 짐이 내려져요'],
  back: ['앞바퀴가 들려 넘어갔어요', '무게가 뒤로 쏠릴수록 앞바퀴가 잘 들려요'], front: ['앞으로 넘어갔어요', '볼록한 길과 내리막에서는 미리 속도를 줄이세요'],
  hole: ['끊어진 길에 빠졌어요', '더 빠르게 달려야 건너뛸 수 있어요'], fuel: ['연료가 떨어졌어요', '헛바퀴를 돌리면 연료만 닳아요'], left: ['화면을 벗어나 멈췄어요', '다시 처음부터 몰아야 해요'],
};

export async function mount(root, ctx) {
  await css('../01/game.css', 'g1'); await css('game.css', 'g9');
  const img = {}; await Promise.all(NAMES.map(n => new Promise(ok => { const i = img[n] = new Image(); i.onload = i.onerror = ok; i.src = here(`img/${n}.webp`); })));
  const has = i => i?.naturalWidth > 0, ALL = LEVELS, info = l => ctx.data.stages[l?.id] || { b: 0, sc: 0, c: 0 }, wins = l => Math.max(0, (info(l).c || 0) - (info(l).f || 0));
  let level = ALL[0], track = road(level), cargo = goods(level), SPOT = [], wide = 11.6, lo = 0, hi = 1, map = null, tips = null, seen = 0, clock = 0, leaves = 0, got = 0, falls = [], given = null;
  let load = cargo.map(() => null), phase = 'load', drive = null, drag = null, end = null, tale = null, demo = null, acc = 0, last = 0, T = 0, dead = false, wake = 0, prev = [], cur = [], puffs = [], stuckT = 0, tip = '', tipT = -9, shake = 0, endT = 0, lastSpeed = 0;
  const keys = { gas: 0, brake: 0 }, held = new Map();
  const box = el('div', 'g1 g9'), cv = el('canvas'), q = cv.getContext('2d', { alpha: false });
  const back = el('button', 'back'), speaker = el('button', 'ico'), ask = el('button', 'ico ask', '?'), todo = el('div', 'todo'), go = el('button', 'go', '출발'), redo = el('button', 'redo', '짐 다시 싣기'), lamp = el('button', 'ico lamp');
  back.setAttribute('aria-label', '단계 고르기'); lamp.setAttribute('aria-label', '힌트 보기'); lamp.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5h6M10 20.5h4M9 17.5c0-2.2-3-3.6-3-7.5a6 6 0 0 1 12 0c0 3.9-3 5.3-3 7.5"/></svg>';
  ask.setAttribute('aria-label', '설명 다시 보기'); const pads = { brake: el('button', 'pad brake', '브레이크'), gas: el('button', 'pad gas', '가속'), boost: el('button', 'pad boost') };
  const fuel = el('div', 'fuel'); let bar, marks = [];
  const setLevel = l => { level = l; track = road(l); cargo = goods(l); load = cargo.map(() => null); falls = []; given = null; let x = 6.55; SPOT = cargo.map(c => { const v = x + c.w / 2; x += c.w + .28; return v; }); wide = Math.max(11.6, x + .2); const ys = track.runs.flatMap(r => r.pts.map(p => p[1])); lo = Math.min(...ys); hi = Math.max(...ys, lo + 1); back.replaceChildren(`${l.no}단계`); pads.brake.classList.toggle('broken', !!l.nobrake); pads.brake.textContent = l.nobrake ? '고장' : '브레이크';
    fuel.innerHTML = `<span>연료</span><i><u></u>${l.save.map((v, i) => `<s style="left:${v * 100}%"><b>${star.repeat(i + 2)}</b></s>`).join('')}</i>`; bar = fuel.querySelector('u'); marks = [...fuel.querySelectorAll('s')]; };
  box.append(cv, el('div', 'top', back, speaker, ask, lamp), todo, fuel, go, redo, pads.brake, pads.gas, pads.boost); root.append(box); const hand = finger(box);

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
  const bakeSky = () => { skyArt = null; const m = img[['sky', 'sky1', 'sky2'][level.look || 0]]; if (!has(m)) return; const s = Math.max(cv.height * 1.05 / m.naturalHeight, cv.width / m.naturalWidth), W = Math.round(m.naturalWidth * s), H = Math.round(m.naturalHeight * s), c = el('canvas'), g = c.getContext('2d', { alpha: false }); c.width = W * 2; c.height = cv.height; g.drawImage(m, 0, cv.height - H, W, H); g.translate(W * 2, 0); g.scale(-1, 1); g.drawImage(m, 0, cv.height - H, W, H); g.fillStyle = '#ffffff55'; g.fillRect(0, 0, W * 2, cv.height); skyArt = c; };
  const soil = () => { if (Math.abs(cam.k - soilK) > .5) { soilK = cam.k; const z = Math.max(64, Math.round(cam.k * dpr * 2.8)), c = el('canvas'), g = c.getContext('2d', { alpha: false }); c.width = c.height = z; const o = level.look || 0, m = img[['soil', 'soil1', 'soil2'][o]]; g.fillStyle = ['#a5764c', '#d9885c', '#a9cfe2'][o]; g.fillRect(0, 0, z, z); if (has(m)) { g.globalAlpha = .55; g.drawImage(m, 0, 0, z, z); } soilArt = q.createPattern(c, 'repeat'); } return soilArt; };
  const SX = x => (x - cam.x) * cam.k, SY = y => h - (y - cam.y) * cam.k;
  const aim = () => { // 지금 보여 줄 자리와 크기
    if (phase === 'load') { const kk = Math.min(w / wide, h / (small ? 7.7 : 7.4)); return { k: kk, x: .2 - Math.max(0, (w / kk - wide) / 2), y: -(small ? 1.75 : 1.9) }; }
    const kk = Math.min(w / 15.5, h / 8.6), p = cur[0] || { x: START, y: R }, sp = clamp(lastSpeed, 0, 8); return { k: kk, x: p.x + 1.4 + sp * .22 - w / kk * .44, y: p.y - h / kk * (small ? .46 : .42) };
  };
  const follow = dt => { const a = aim(); if (!cam.k) return Object.assign(cam, a); const t = 1 - Math.exp(-dt * 5); cam.k = mix(cam.k, a.k, t); cam.x = mix(cam.x, a.x, phase === 'load' ? t : 1 - Math.exp(-dt * 9)); cam.y = mix(cam.y, a.y, t); };

  // 짐 싣기
  const onCar = (i, l = load) => l[i] ? { x: START + l[i].x, y: R + l[i].y + cargo[i].h / 2 } : { x: SPOT[i], y: cargo[i].h / 2 };
  const settle = () => { const order = cargo.map((_, i) => i).filter(i => load[i]).sort((a, b) => load[a].y - load[b].y), next = cargo.map(() => null); for (const i of order) next[i] = rest(cargo, next, i, load[i].x); load = next; };
  const full = () => ready(level, load), busy = () => tale || end || map || performance.now() < wake;
  const keep = () => ctx.store.set('load-' + level.id, load);
  const paint = () => {
    const n = load.filter(Boolean).length, L = phase === 'load';
    todo.innerHTML = L ? level.need ? `실은 무게 <b>${weight(level, load)}kg</b> ${full() ? '괜찮으면 출발을 누르세요' : `· ${level.need}kg 이상 실으세요`}` : (n < cargo.length ? `짐을 끌어 짐칸에 놓으세요 <b>${n}/${cargo.length}</b>` : '짐 자리가 괜찮으면 출발을 누르세요') : tip; todo.hidden = !todo.innerHTML || !!tale || !!end; lamp.hidden = ask.hidden = !L || !!end || !!tale;
    go.hidden = !L || !full() || !!tale; redo.hidden = L || !!end || !!tale; fuel.hidden = L && !demo?.pedal; pads.gas.hidden = pads.brake.hidden = (L && !demo?.pedal) || !!end; pads.boost.hidden = pads.gas.hidden || !level.boost; { const n = drive ? drive.tank : level.boost; pads.boost.innerHTML = `부스터<small>${n ? n + '번' : '다 씀'}</small>`; pads.boost.classList.toggle('empty', !n); } box.classList.toggle('telling', !!tale);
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
  const pose = () => { const d = drive, f = b => { const p = b.getPosition(); return { x: p.x, y: p.y, a: b.getAngle() }; }; const a = [f(d.car), ...d.wheels.map(v => f(v.b))]; for (const v of d.boxes) a[3 + v.i] = f(v.b); return a; };
  // 점수: 다시 할 때마다 2점씩 절반까지, 힌트는 본 만큼 깎는다. 쏟거나 멈추거나 새로고침한 판도 도전 1번
  const hintsOf = id => Math.max(ctx.store.get('hint-' + id, 0), ctx.data.stats?.h?.[id] || 0), price = (pt, n) => Math.max(5, Math.max(pt / 2, pt - 2 * n) - CUT[seen]);
  const count = (r, st = 0) => {
    const won = r === 'win', key = 'time-' + level.id; ctx.store.set('live', 0); ctx.store.set(key, ctx.store.get(key, 0) + Math.round(clock)); if (won) got = price(POINTS[st], info(level).c || 0); if (ctx.replay) { clock = 0; return; }
    const did = ctx.store.get('did', {}), left = drive ? Math.round(drive.fuel / level.fuel * 100) : 0, why = drive?.state === 'fail' ? (WHY[drive.why] || WHY.spill.g)[0] : '몰다가 그만둠'; for (const [i, v] of Object.entries(ctx.data.stats?.w || {})) if (!did[i] || v[0] > did[i][0]) did[i] = v; // 다른 태블릿에서 한 것
    if (won && (!did[level.id] || st > did[level.id][0])) did[level.id] = [st, `${level.way} (별 ${st}개${seen ? `, 힌트 ${seen}개 봄` : ''})`, `연료 ${left}%를 남기고 도착함`]; ctx.store.set('did', did);
    const row = l => { const mine = l === level, ok = info(l).ok || mine && won, d = did[l.id]; return [l.no + '단계', ok ? '해결' : '미해결', (info(l).c || 0) + (mine ? 1 : 0) + '번', l.problem, l.about, ok ? d?.[1] || l.way : '', '', '', '', d?.[2] || (mine ? why : ''), ''].join(' | '); };
    ctx.record({ s: level.id, r, st: won ? st : 0, sc: won ? got : 0, d: Math.round(clock), l: leaves, sh: (won ? `연료 ${left}% 남기고 도착, 별 ${st}개` : why) + (seen ? `, 힌트 ${seen}개 봄` : '') }, { h: Object.fromEntries(ALL.map(l => [l.id, hintsOf(l.id)]).filter(x => x[1])), w: did }, ALL.filter(l => l === level || info(l).c).map(row)); leaves = 0; clock = 0;
  };
  const start = () => { if (!full() || busy() && phase === 'load') return; drag = null; closeTips(); falls = []; given = null; drive = new Drive(level, load); phase = 'drive'; prev = cur = pose(); acc = 0; puffs = []; stuckT = 0; tip = ''; end?.remove(); end = null; keys.gas = keys.brake = 0; held.clear(); ctx.store.set('live', level.id); tone(180, 0, .3, 'sawtooth', .08, 320); paint(); };
  const toLoad = () => { if (phase === 'drive' && drive.state === 'go') count('fail'); end?.remove(); end = null; phase = 'load'; drive = null; falls = []; given = null; keys.gas = keys.brake = 0; held.clear(); engine(0, 0); wake = performance.now() + 300; paint(); };
  go.onclick = start; redo.onclick = toLoad; back.onclick = () => openMap();
  for (const [name, b] of Object.entries(pads)) { b.onpointerdown = e => { e.preventDefault(); if (tale || end || map || phase !== 'drive') return; if (name === 'boost') { fire(); return; } try { b.setPointerCapture(e.pointerId); } catch {} held.set(e.pointerId, name); press(); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = e => { held.delete(e.pointerId); press(); }; b.oncontextmenu = e => e.preventDefault(); }
  const fire = () => { if (phase === 'drive' && drive.boost()) { tone(90, 0, .9, 'sawtooth', .16, 420); shake = .3; paint(); } };
  const press = () => { const v = [...held.values()]; keys.gas = +v.includes('gas'); keys.brake = +v.includes('brake'); for (const n in pads) pads[n].classList.toggle('on', !!keys[n]); };
  const onKey = e => { if ((e.key === ' ' || e.key === 'ArrowUp') && !e.repeat && e.type === 'keydown' && level.boost) { e.preventDefault(); fire(); return; } const n = { ArrowRight: 'gas', ArrowLeft: 'brake' }[e.key]; if (!n || e.repeat) return; if (e.type === 'keydown') held.set(e.key, n); else held.delete(e.key); press(); };
  addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  // 화면을 내리면 몰던 판은 도전 1번으로 세고 처음부터 (시간을 벌거나 위험한 순간을 피하지 못하게)
  const hide = () => { if (!document.hidden) return; leaves++; engine(0, 0); held.clear(); press(); if (phase === 'drive' && drive.state === 'go') { drive.state = 'fail'; drive.why = 'left'; finish(); } if (drag) { drag = null; paint(); } };
  document.addEventListener('visibilitychange', hide);

  function finish() {
    const win = drive.state === 'win', st = drive.stars(); count(win ? 'win' : 'fail', st); engine(0, 0); held.clear(); press(); tip = '';
    const stars = el('div', 'stars'); for (let i = 0; i < st; i++) stars.append(el('i', '', star)); stars.append(star.repeat(3 - st));
    const lost = drive.boxes.find(b => b.lost), zone = track.kind(lost ? drive.x + 1 : drive.x)?.t, why = drive.why === 'lost' ? WHY.spill[zone] || WHY.spill.g : WHY[drive.why];
    const left = Math.round(drive.fuel / level.fuel * 100), need = level.save.find(v => drive.fuel < level.fuel * v);
    const next = win && ALL[ALL.indexOf(level) + 1], safe = f => () => { if (performance.now() > wake) f(); }, btn = (t, f, c = '') => { const b = el('button', c, t); b.onclick = safe(f); return b; };
    end = el('div', win ? 'end' : 'end lose', ...(win ? [stars] : []), el('h2', '', win ? st === 3 ? '완벽해요!' : '도착!' : why[0]), ...(win ? [el('p', '', `${got}점${seen ? ` (힌트 ${seen}개 봄)` : ''}`)] : []), el('small', '', win ? `연료 ${left}% 남음` + (need ? ` · ${Math.round(need * 100)}% 넘게 남기면 별 하나 더` : '') : why[1]), el('div', 'btns', btn('단계 고르기', openMap), btn('짐 다시 싣기', toLoad), btn('다시 몰기', start, next ? '' : 'main'), ...(next ? [btn('다음', () => enter(next), 'main')] : [])));
    end.style.pointerEvents = 'none'; endT = .9; wake = performance.now() + 1400; if (win) [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .1, .22, 'triangle', .18)); else { tone(220, 0, .35, 'sawtooth', .12, 70); shake = .5; } paint();
  }

  // 힌트: 짐을 싣는 동안 맨 위 띠에 하나씩. 한 번 더 눌러야 열린다
  const closeTips = () => { tips?.remove(); tips = null; };
  function showTips(k = Math.max(seen, 1)) {
    closeTips(); const born = performance.now(), kind = ['별은 안 깎여요', '짐을 싣고 모는 방법', '짐을 놓을 자리'][k - 1], tabs = [1, 2, 3].map(i => { const b = el('button', `no${i === k ? ' on' : ''}`, String(i)); b.disabled = i > seen + 1; b.setAttribute('aria-label', `힌트 ${i}`); b.onclick = () => showTips(i); return b; });
    const see = k > seen && el('button', 'see', `힌트 ${k} 보기 (-${CUT[k] - CUT[seen]}점)`); if (see) see.onclick = () => { if (performance.now() - born < 450 || phase !== 'load') return; seen = k; ctx.store.set('hint-' + level.id, seen); showTips(k); };
    tips = el('div', 'tips', el('b', '', '힌트'), ...tabs, see ? el('div', '', el('p', '', kind), see) : el('p', '', k > 2 ? '흰 점선 자리에 같은 짐을 놓으세요. 이 자리로도 너무 빠르면 쏟아요' : level.hints[k - 1])); box.append(tips);
    const a = box.getBoundingClientRect(), b = back.getBoundingClientRect(), c = lamp.getBoundingClientRect(); tips.style.left = b.right - a.left + 10 + 'px'; tips.style.right = a.right - c.left + 8 + 'px';
  }
  lamp.onclick = () => { if (tips) return closeTips(); if (phase === 'load' && !busy()) showTips(); };

  // 시작 장면. 시범은 게임과 따로 그려서 실제로 실은 짐은 바뀌지 않는다
  const tell = () => { if (tale || end || map || phase !== 'load') return; drag = null; closeTips(); const scenes = STORY[level.id], id = level.id;
    tale = storyCard(box, { scenes, onStep(i) { const s = scenes[i].see; demo = { t: 0, map: s === 'map', drag: s === 'drag', pedal: s === 'pedal' }; box.querySelector('.story').classList.toggle('low', s !== 'pedal'); hand.hide(); paint(); }, onEnd() { stopTale(); wake = performance.now() + 400; ctx.store.set('told-' + id, 1); paint(); } }); paint(); };
  const stopTale = () => { tale?.close(); tale = demo = null; for (const n in pads) pads[n].classList.remove('on'); hand.hide(); };
  ask.onclick = tell;
  function enter(l) {
    map?.remove(); map = null; end?.remove(); end = null; stopTale(); closeTips(); phase = 'load'; drive = null; drag = null; setLevel(l); seen = hintsOf(l.id); clock = 0; tip = ''; cur = []; lastSpeed = 0;
    const old = ctx.store.get('load-' + l.id, null); if (Array.isArray(old) && old.length === cargo.length) { load = old.map(p => p && Number.isFinite(p.x) ? { x: p.x, y: +p.y || 0 } : null); settle(); }
    fit(); wake = performance.now() + 300; paint(); if (!ctx.store.get('told-' + l.id, 0)) tell();
  }
  function openMap() {
    if (phase === 'drive') toLoad(); stopTale(); closeTips(); end?.remove(); end = null; drag = null; map?.remove(); engine(0, 0);
    const next = ALL.find(l => !info(l).ok), sum = ALL.reduce((a, l) => a + info(l).b, 0), total = ALL.reduce((a, l) => a + info(l).sc, 0), out = el('button', '', '← 나가기'); out.onclick = () => ctx.exit();
    const cards = ALL.map((l, i) => { const lock = !ctx.teacher && i > 0 && !info(ALL[i - 1]).ok, x = info(l), c = el('button', `k${i % 5} ${lock ? 'lock' : l === next ? 'next' : ''}`, el('b', '', String(l.no))), s = ctx.store.get('time-' + l.id, 0); if (lock) c.append(el('i', 'key')); else { c.append(el('span', 'st', el('u', '', star.repeat(x.b)), star.repeat(3 - x.b))); if (wins(l)) c.append(el('strong', '', `${x.sc}점`), el('small', '', `${wins(l)}번 성공${ctx.trial ? ` · 걸린 시간 ${s >= 60 ? (s / 60 | 0) + '분 ' : ''}${s % 60}초` : ''}`)); else c.append(el('small', '', x.c ? '도전 중' : l === next ? '시작' : '도전 전')); c.onclick = () => enter(l); } c.disabled = lock; c.setAttribute('aria-label', `${l.no}단계${lock ? ' 잠김' : ''}`); return c; });
    map = el('div', 'map', el('header', '', out, el('b', '', '험지 주행'), el('span', '', `★ ${sum} / ${ALL.length * 3} · 총 ${Math.min(1000, total)}점`)), el('div', 'cards', ...cards)); box.append(map); paint();
  }

  /* 그리기 */
  const TOPS = [{ g: ['#7fb04f', '#5d8f3a'] }, { g: ['#e3aa68', '#b9763f'] }, { g: ['#9cc08e', '#6f9a6c'] }].map(o => ({ i: ['#d9f1fb', '#8fcbe6'], b: ['#b59672', '#8a6d4e'], s: ['#f3d98a', '#d9b45c'], ...o, h: o.g }));
  const sky = () => { if (!skyArt) { q.fillStyle = '#cfe8f5'; q.fillRect(0, 0, w, h); return; } q.save(); q.setTransform(1, 0, 0, 1, 0, 0); const W = skyArt.width, off = Math.round(((cam.x * cam.k * dpr * .12) % W + W) % W); q.drawImage(skyArt, -off, 0); if (W - off < cv.width) q.drawImage(skyArt, W - off, 0); q.restore(); };
  const ground = () => { const TOP = TOPS[level.look || 0];
    const l = cam.x - 1, r = cam.x + w / cam.k + 1, deep = h + 40; q.lineJoin = q.lineCap = 'round';
    // 흙: 끊어진 곳에서 나뉜다
    const parts = []; for (const s of track.runs) { const a = s.pts[0], p = parts.at(-1), z = p?.at(-1); if (z && Math.abs(z[0] - a[0]) < .01) p.push(...s.pts); else parts.push([...s.pts]); }
    for (const p of parts) { const v = p.filter((o, i) => o[0] > l - 1 && o[0] < r + 1); if (v.length < 2) continue; const path = () => { q.beginPath(); q.moveTo(SX(v[0][0]), deep); for (const o of v) q.lineTo(SX(o[0]), SY(o[1])); q.lineTo(SX(v.at(-1)[0]), deep); q.closePath(); }; path(); q.save(); q.setTransform(1, 0, 0, 1, Math.round(-cam.x * cam.k * dpr), Math.round((h + cam.y * cam.k) * dpr)); q.fillStyle = soil(); q.fill(); q.restore(); }
    for (const s of track.runs) { const v = s.pts.filter(o => o[0] > l && o[0] < r); if (v.length < 2) continue; const [c, d] = TOP[s.t], t = cam.k * (s.t === 'i' ? .24 : .2); q.lineCap = 'butt';
      for (const [col, wid, off] of [[d, t * 1.25, .62], [c, t, .5]]) { q.beginPath(); v.forEach((o, i) => q[i ? 'lineTo' : 'moveTo'](SX(o[0]), SY(o[1]) + t * off)); q.strokeStyle = col; q.lineWidth = wid; q.stroke(); }
      if (s.t === 'i') { q.strokeStyle = '#ffffff'; q.lineWidth = Math.max(1.5, t * .1); q.beginPath(); for (let i = 2; i < s.pts.length - 2; i += 5) { const a = s.pts[i], b = s.pts[i + 1]; if (a[0] < l || a[0] > r) continue; q.moveTo(SX(a[0]), SY(a[1]) + t * .35); q.lineTo(SX(b[0]), SY(b[1]) + t * .35); } q.stroke(); }
      if (s.t === 'b') { q.fillStyle = '#8a6d4e'; for (let i = 1; i < s.pts.length; i += 3) { const a = s.pts[i]; if (a[0] < l || a[0] > r) continue; q.beginPath(); q.ellipse(SX(a[0]), SY(a[1]) + t * .55, t * .2, t * .13, 0, 0, 7); q.fill(); } } }
    for (const pl of drive?.planks || track.planks) { if (pl.gone || pl.b < l || pl.a > r) continue; board(pl, 0, 0, pl.hit && pl.t === 'c' ? Math.sin(T * 60) * 2 : 0); }
    for (const o of falls) board(o.pl, o.t * o.t * 5, o.t * o.v, 0);
    for (const [a, b, c] of level.roof || []) { if (b < l || a > r) continue; q.beginPath(); const X1 = Math.max(a, l), X2 = Math.min(b, r), pts = []; for (let x = X1; x < X2; x += .5) pts.push([x, track.h(x) + c]); pts.push([X2, track.h(X2) + c]); q.moveTo(SX(X1), SY(pts[0][1] + 2.4)); for (const o of pts) q.lineTo(SX(o[0]), SY(o[1])); q.lineTo(SX(X2), SY(pts.at(-1)[1] + 2.4)); q.closePath(); q.save(); q.setTransform(1, 0, 0, 1, Math.round(-cam.x * cam.k * dpr), Math.round((h + cam.y * cam.k) * dpr)); q.fillStyle = soil(); q.fill(); q.fillStyle = '#3d2a1a59'; q.fill(); q.restore(); q.strokeStyle = '#4d3826'; q.lineWidth = Math.max(3, cam.k * .09); q.stroke(); }
    if (level.drop) { const d = level.drop, on = drive && !drive.given; q.strokeStyle = on ? '#ffc21f' : '#e9c86a'; q.lineWidth = cam.k * .17; q.lineCap = 'butt'; q.beginPath(); for (let x = d.x; x <= d.x + d.w; x += .5) q[x === d.x ? 'moveTo' : 'lineTo'](SX(x), SY(track.h(x)) + cam.k * .07); q.stroke(); q.lineCap = 'round'; if (on) { const f = small ? 15 : 24, t = `여기에 멈춰 ${NAME[cargo[d.i].k]} 내리기`; q.font = `${f}px 'Gowun Dodum', sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; const m = q.measureText(t).width + f * 1.4, cx = SX(d.x + d.w / 2), cy = SY(track.h(d.x + 3)) + cam.k * .62; q.fillStyle = '#fff6d8'; q.beginPath(); q.roundRect(cx - m / 2, cy - f * .85, m, f * 1.7, f * .6); q.fill(); q.fillStyle = '#7a4a00'; q.fillText(t, cx, cy + 1); } }
    if (given) boxAt(given.i, given.x, given.y, 0);
    const f = track.flag; if (f > l && f < r + 2 && has(img.flag)) { const s = cam.k * 1.9; q.drawImage(img.flag, SX(f) - s * .1, SY(track.h(f)) - s * .97, s * .815, s); }
  };
  const board = (pl, down, turn, jig) => { const x = (pl.a + pl.b) / 2, y = (pl.ya + pl.yb) / 2, W = (pl.b - pl.a) * cam.k * .985, H = cam.k * .3; q.save(); q.translate(SX(x), SY(y - down) + jig); q.rotate(turn - Math.atan2(pl.yb - pl.ya, pl.b - pl.a)); if (has(img.plank)) q.drawImage(img.plank, -W / 2, 0, W, H); else { q.fillStyle = '#c8955a'; q.fillRect(-W / 2, 0, W, H); } if (pl.t === 'c') { q.strokeStyle = '#5b3a1e'; q.lineWidth = Math.max(1.5, cam.k * .035); q.beginPath(); q.moveTo(-W * .1, H * .08); q.lineTo(W * .04, H * .45); q.lineTo(-W * .05, H * .62); q.lineTo(W * .08, H * .95); q.stroke(); } q.restore(); };
  const boxAt = (i, x, y, a, alpha = 1) => { const c = cargo[i], m = img[c.k] || img[ART[c.k]]; q.save(); q.translate(SX(x), SY(y)); q.rotate(-a); q.globalAlpha = alpha; const W = c.w * cam.k, H = c.h * cam.k; if (c.lift && has(img.balloon)) { const z = W * .62; q.strokeStyle = '#5d6b80'; q.lineWidth = Math.max(1, cam.k * .025); for (const u of [-.3, .3]) { q.beginPath(); q.moveTo(0, -H / 2); q.lineTo(W * u, -H / 2 - W * .5); q.stroke(); q.drawImage(img.balloon, W * u - z / 2, -H / 2 - W * .45 - z * 1.3, z, z * 1.32); } } if (has(m)) q.drawImage(m, -W / 2, -H / 2, W, H); else { q.fillStyle = c.m > 500 ? '#9b9a94' : '#c8955a'; q.fillRect(-W / 2, -H / 2, W, H); } q.restore(); };
  const label = (i, x, y) => { const s = cargo[i].lift ? '위로 뜸' : cargo[i].m + 'kg', f = small ? 12 : 17; q.font = `${f}px 'Gowun Dodum', sans-serif`; const t = q.measureText(s).width + 14; q.fillStyle = '#ffffffe6'; q.beginPath(); q.roundRect(SX(x) - t / 2, y, t, f * 1.5, f * .75); q.fill(); q.fillStyle = '#3a5375'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(s, SX(x), y + f * .8); };
  const truck = (car, ws, mood) => {
    const s = cam.k / PX; const W = (p, a) => { q.save(); q.translate(SX(p.x), SY(p.y)); q.rotate(-a); const z = cam.k * R * 2.13; if (has(img.wheel)) q.drawImage(img.wheel, -z / 2, -z / 2, z, z); else { q.fillStyle = '#4a4b57'; q.beginPath(); q.arc(0, 0, cam.k * R, 0, 7); q.fill(); } q.restore(); };
    q.save(); q.translate(SX(car.x), SY(car.y)); q.rotate(-car.a); q.scale(s, s); q.translate(-AX, -AY);
    if (has(img.truck)) q.drawImage(img.truck, 0, 0); else { q.fillStyle = '#6ba368'; q.fillRect(25, 268, 390, 40); q.fillRect(415, 110, 220, 240); }
    q.fillStyle = '#5c8f5c'; q.strokeStyle = '#33304a'; q.lineWidth = 4; q.beginPath(); q.roundRect(25, 255, 12, 30, 3); q.fill(); q.stroke(); // 짐칸 뒤쪽 턱
    const m = img[mood]; if (has(m)) { q.save(); q.beginPath(); q.moveTo(455, 141); q.lineTo(519, 141); q.lineTo(530, 205); q.lineTo(455, 205); q.closePath(); q.clip(); q.fillStyle = '#bfe0ee'; q.fillRect(450, 135, 90, 75); const z = m === img.scared || m === img.dizzy ? 128 : 92; q.drawImage(m, 487 - z / 2, 140, z, z * m.naturalHeight / m.naturalWidth); q.restore(); }
    if (drive?.burn > 0 && has(img.fire)) { const z = 190 * (.85 + .15 * Math.sin(T * 50)); q.save(); q.translate(22, 300); q.rotate(-Math.PI / 2); q.drawImage(img.fire, -z * .42, -z, z * .84, z); q.restore(); }
    q.restore(); ws.forEach(p => W(p, p.a)); if (level.front && phase === 'load') { const p = ws[1]; q.strokeStyle = '#f29a4a'; q.lineWidth = Math.max(3, cam.k * .07); q.beginPath(); q.arc(SX(p.x), SY(p.y), cam.k * R * 1.18, T * 2, T * 2 + 5); q.stroke(); }
  };
  // 위쪽 길 그림: 앞으로 갈 길 전체와 지금 자리
  const RANK = { x: ['끊어짐', '#b8472a', 0], w: ['약한 다리', '#b8472a', 0], c: ['무너지는 다리', '#b8472a', 0], roof: ['낮은 굴', '#6b4a8a', 1], drop: ['내리는 곳', '#9a6200', 1], s: ['모래', '#9a6f12', 2], i: ['미끄러움', '#2b7fa8', 3], up: ['가파름', '#45702a', 4], b: ['울퉁불퉁', '#7d5a33', 5], h: ['볼록', '#45702a', 6] };
  const signs = () => { const o = []; let x = 0; for (const [w, d, t] of level.road) { const k = RANK[t] ? t : d / w > .4 ? 'up' : '', p = o.at(-1); if (k) { if (p && p.k === k && x - p.b < 3) p.b = x + w; else o.push({ k, a: x, b: x + w }); } x += w; } for (const r of level.roof || []) o.push({ k: 'roof', a: r[0], b: r[1] }); if (level.drop) o.push({ k: 'drop', a: level.drop.x, b: level.drop.x + level.drop.w }); return o.sort((a, b) => RANK[a.k][2] - RANK[b.k][2]); };
  const strip = () => {
    const big = phase === 'load', L = big ? w * (small ? .2 : .1) : w * .28, W = big ? w * (small ? .6 : .8) : w * .44, ty = big ? (small ? 47 : 84) : (small ? 12 : 20), H = big ? h * (small ? .11 : .13) : h * .075, end = track.flag + 2, X = x => L + clamp(x, 0, end) / end * W, sy = Math.min(H / (hi - lo), W / end * (big ? 1.9 : 1.2)), Y = y => ty + H - (y - lo) * sy, pad = small ? 9 : 16, f = small ? 11 : 16, line = f * 1.25;
    const put = []; if (big) { q.font = `${f}px 'Gowun Dodum', sans-serif`; for (const g of signs()) { const t = RANK[g.k], m = q.measureText(t[0]).width / 2 + 5, x = clamp(X((g.a + g.b) / 2), L + m - pad, L + W + pad - m); for (const row of [0, 1]) if (!put.some(p => p.row === row && Math.abs(p.x - x) < p.m + m)) { put.push({ x, m, row, t }); break; } } } const rows = put.some(p => p.row) ? 2 : 1;
    q.fillStyle = '#ffffffd0'; q.beginPath(); q.roundRect(L - pad, ty - pad * .4, W + pad * 2, H + pad * 1.2 + (big ? rows * line : 0), pad); q.fill();
    q.lineCap = 'round'; q.lineJoin = 'round'; const wid = big ? (small ? 3.5 : 6) : (small ? 2.5 : 4); for (const s of track.runs) { q.beginPath(); s.pts.forEach((p, i) => { if (p[0] < 0 || p[0] > end) return; q[i && s.pts[i - 1][0] >= 0 ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1])); }); q.strokeStyle = { g: '#6d9c45', i: '#58b4dc', b: '#a07a4f', h: '#6d9c45', s: '#e0b94f' }[s.t]; q.lineWidth = wid; q.stroke(); }
    for (const o of track.holes) if (o.t !== 'x') { q.setLineDash([wid, wid * 1.6]); q.strokeStyle = '#b8472a'; q.beginPath(); q.moveTo(X(o[0]), Y(track.h(o[0]))); q.lineTo(X(o[1]), Y(track.h(o[1]))); q.stroke(); q.setLineDash([]); }
    for (const [a, b, c] of level.roof || []) { q.strokeStyle = '#6b4a8a'; q.beginPath(); for (let x = a; x <= b; x++) q[x === a ? 'moveTo' : 'lineTo'](X(x), Y(track.h(x)) - wid * 2.6); q.stroke(); } if (level.drop) { q.strokeStyle = '#ffc21f'; q.beginPath(); q.moveTo(X(level.drop.x), Y(track.h(level.drop.x))); q.lineTo(X(level.drop.x + level.drop.w), Y(track.h(level.drop.x + level.drop.w))); q.stroke(); }
    q.textAlign = 'center'; q.textBaseline = 'middle'; for (const p of put) { q.fillStyle = p.t[1]; q.fillText(p.t[0], p.x, ty + H + pad * .55 + line * (p.row + .5)); }
    if (has(img.flag)) { const s = big ? (small ? 17 : 30) : (small ? 12 : 20); q.drawImage(img.flag, X(track.flag), Y(track.h(track.flag)) - s, s * .815, s); }
    const c = cur[0] && phase !== 'load' ? cur[0] : { x: START, y: 0 }, r = small ? 4 : 7; q.fillStyle = '#b8472a'; q.strokeStyle = '#fff'; q.lineWidth = 2; q.beginPath(); q.arc(X(c.x + 1.4), Y(track.h(c.x + 1.4)) - r, r, 0, 7); q.fill(); q.stroke();
  };
  const draw = al => {
    q.setTransform(dpr, 0, 0, dpr, 0, 0); if (shake > .01) q.translate(Math.sin(T * 70) * shake * 9, Math.cos(T * 57) * shake * 7); sky(); ground(); if (phase === 'load') strip();
    if (phase === 'load') {
      truck({ x: START, y: R, a: 0 }, [{ x: START, y: R, a: 0 }, { x: START + BASE, y: R, a: 0 }], 'face');
      if (seen > 2 && !tale) level.sol.forEach((p, i) => { if (!p || load[i] && Math.abs(load[i].x - p.x) < .08 && Math.abs(load[i].y - p.y) < .1) return; const c = cargo[i]; boxAt(i, START + p.x, R + p.y + c.h / 2, 0, .28); q.strokeStyle = '#fff'; q.lineWidth = 3; q.setLineDash([8, 6]); q.beginPath(); q.roundRect(SX(START + p.x - c.w / 2), SY(R + p.y + c.h), c.w * cam.k, c.h * cam.k, 6); q.stroke(); q.setLineDash([]); });
      const s = spot(); if (drag && !s) { q.strokeStyle = '#f29a4a'; q.lineWidth = 4; q.setLineDash([10, 8]); q.beginPath(); q.moveTo(SX(START + BED.l), SY(R + BED.y) - 4); q.lineTo(SX(START + BED.r), SY(R + BED.y) - 4); q.stroke(); q.setLineDash([]); }
      if (s) { const c = cargo[drag.i]; q.fillStyle = '#f29a4a55'; q.strokeStyle = '#f29a4a'; q.lineWidth = 3; q.beginPath(); q.roundRect(SX(START + s.x - c.w / 2), SY(R + s.y + c.h), c.w * cam.k, c.h * cam.k, 6); q.fill(); q.stroke(); }
      cargo.forEach((c, i) => { if (drag?.i === i || demo?.drag && i === 1) return; const o = onCar(i); if (!load[i] && !tale) { q.strokeStyle = `rgba(242,154,74,${.45 + .35 * Math.sin(T * 4)})`; q.lineWidth = 7; q.beginPath(); q.roundRect(SX(o.x - c.w / 2) - 3, SY(o.y + c.h / 2) - 3, c.w * cam.k + 6, c.h * cam.k + 6, 8); q.stroke(); } boxAt(i, o.x, o.y, 0); if (!load[i]) label(i, o.x, SY(0) + cam.k * .12); });
      if (drag) { boxAt(drag.i, drag.x, drag.y, 0, .95); label(drag.i, drag.x, SY(drag.y + cargo[drag.i].h / 2) - (small ? 22 : 32)); }
      if (demo?.drag) { const t = demo.t % 3.2, u = clamp((t - .7) / 1.4, 0, 1), e = u * u * (3 - 2 * u), x = mix(SPOT[1], START + 1.5, e), y = mix(.4, R + BED.y + .4, e) + Math.sin(e * Math.PI) * 1.3, on = t > .5 && t < 2.3; boxAt(1, x, y, 0); hand.at(SX(x), SY(y), on); }
    } else {
      const P = cur.map((c, i) => { const p = prev[i] || c; return { x: mix(p.x, c.x, al), y: mix(p.y, c.y, al), a: mix(p.a, c.a, al) }; }), bad = drive.state === 'fail', fear = Math.abs(P[0].a - Math.atan2(track.h(P[0].x + BASE) - track.h(P[0].x), BASE)) > .16;
      for (let i = 0; i < cargo.length; i++) if (P[3 + i]) boxAt(i, P[3 + i].x, P[3 + i].y, P[3 + i].a); truck(P[0], [P[1], P[2]], drive.state === 'win' ? 'joy' : bad ? 'dizzy' : fear ? 'scared' : 'face');
      for (const p of puffs) { const s = cam.k * p.s * (.4 + p.t); q.globalAlpha = clamp(1 - p.t / p.l, 0, 1) * .75; if (p.ice) { q.fillStyle = '#fff'; q.beginPath(); q.arc(SX(p.x), SY(p.y), s * .22, 0, 7); q.fill(); } else if (has(img.dust)) q.drawImage(img.dust, SX(p.x) - s / 2, SY(p.y) - s * .3, s, s * .6); q.globalAlpha = 1; }
    }
    if (phase !== 'load') { q.setTransform(dpr, 0, 0, dpr, 0, 0); strip(); }
  };

  const tick = () => {
    const was = new Map(drive.boxes.map(b => [b, b.b.getLinearVelocity().y])), burning = drive.burn > 0; prev = cur; drive.step(keys.gas, keys.brake); cur = pose(); lastSpeed = mix(lastSpeed, drive.speed, .05);
    drive.boxes.forEach((b, i) => { const j = b.b.getLinearVelocity().y - was.get(b); if (j > 1.6) { shake = Math.max(shake, Math.min(.4, j * .06)); tone(140 + i * 20, 0, .07, 'square', .05); } });
    for (const [kind, i, at] of drive.events.splice(0)) { if (kind === 'plank') { falls.push({ pl: i, t: 0, v: (Math.sin(i.a * 7) || .5) * 2 }); tone(200, 0, .12, 'square', .07, 90); continue; } if (kind === 'give') { given = { i, x: at.x - .2, y: at.y, v: 0 }; tone(520, 0, .1); tone(780, .1, .15); paint(); continue; } tone(300, 0, .2, 'square', .1, 90); const p = cur[3 + i]; puffs.push({ x: p.x, y: p.y, t: 0, l: .7, s: 1.6, vx: 0, vy: 0 }); }
    const rw = cur[1], t = track.kind(rw.x)?.t;
    if (drive.slip > 2 && puffs.length < 24 && Math.round(drive.t * 60) % 4 === 0) puffs.push({ x: rw.x - .3, y: rw.y - .3, t: 0, l: .5, s: .7, vx: -1.6, vy: .9, ice: t === 'i' });
    else if (keys.brake && drive.speed > 3 && puffs.length < 24 && Math.round(drive.t * 60) % 6 === 0) puffs.push({ x: rw.x, y: rw.y - .35, t: 0, l: .5, s: .9, vx: .5, vy: .4, ice: t === 'i' });
    // 헛바퀴만 돌고 나아가지 못할 때 까닭을 알려 준다
    stuckT = keys.gas && drive.slip > 3 && drive.speed < .7 ? stuckT + STEP : Math.max(0, stuckT - STEP * .5); const now = stuckT > 1.4 ? `${level.front ? '앞' : '뒷'}바퀴가 헛돌아요. 짐 자리를 바꾸어 보세요` : ''; if (now !== tip && (now || stuckT <= 0)) { tip = now; paint(); }
    if (burning) { if (puffs.length < 30) puffs.push({ x: cur[0].x - 1.5, y: cur[0].y + .2, t: 0, l: .6, s: .9, vx: -2.5, vy: .5 }); }
    if (drive.state !== 'go' && !end) finish();
  };
  const frame = t => {
    if (dead) return; requestAnimationFrame(frame); let dt = clamp((t - last) / 1000, 0, .1); last = t;
    if (phase === 'drive' && !document.hidden) { slow = mix(slow, dt, .04); if (slow > .024 && sharp > 1) { sharp = sharp > 1.25 ? 1.25 : 1; slow = 0; const c = { ...cam }; fit(); cam = c; } } // 느린 기기에서는 선명도를 조금 낮춘다
    T += dt; shake *= Math.exp(-dt * 9);
    if (map) return; if (!tale && !end) clock += dt; for (const o of falls) o.t += dt; falls = falls.filter(o => o.t < 2); if (given) { given.v += dt * 10; given.y = Math.max(track.h(given.x) + cargo[given.i].h / 2, given.y - given.v * dt); }
    if (phase === 'drive' && !tale) { acc += dt; let n = 0; while (acc >= STEP && n++ < 6) { acc -= STEP; tick(); } if (n > 6) acc = 0; if (drive.state === 'go') { bar.style.width = drive.fuel / level.fuel * 100 + '%'; marks.forEach((m, i) => m.classList.toggle('gone', drive.fuel < level.fuel * level.save[i])); engine(50 + Math.abs(drive.wheels[0].b.getAngularVelocity()) * 5, keys.gas ? .07 : .03); } }
    for (const p of puffs) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; } puffs = puffs.filter(p => p.t < p.l);
    if (end && !end.isConnected) { endT -= dt; if (endT <= 0) { box.append(end); setTimeout(() => { if (end) end.style.pointerEvents = ''; }, 350); } }
    if (demo) { demo.t += dt; pads.gas.classList.toggle('on', !!demo.pedal && demo.t % 2.4 < 1); pads.brake.classList.toggle('on', !!demo.pedal && demo.t % 2.4 > 1.3 && demo.t % 2.4 < 2); if (demo.pedal) { bar.style.width = '100%'; } }
    follow(dt); draw(clamp(acc / STEP, 0, 1));
  };
  new ResizeObserver(fit).observe(box); fit();
  const live = ALL.find(l => l.id === ctx.store.get('live', 0)); if (live) { setLevel(live); seen = hintsOf(live.id); count('fail'); } // 몰다가 새로고침하면 그 판은 실패로 센다
  setLevel(level); openMap(); requestAnimationFrame(t => { last = t; frame(t); });
  return { enter: n => enter(ALL[n - 1]), get s() { return { no: level.no, map: !!map, seen, given: !!given, phase, load, state: drive?.state, why: drive?.why, x: drive?.x, v: drive?.speed, fuel: drive?.fuel, tale: !!tale, end: !!end?.isConnected, slip: drive?.slip }; }, at: i => { const o = onCar(i); return [SX(o.x), SY(o.y)]; }, bed: x => [SX(START + x), SY(R + BED.y + .6)], get drive() { return drive; }, keys, unmount() { dead = true; engine(0, 0); removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); document.removeEventListener('visibilitychange', hide); try { ac?.close(); } catch {} box.remove(); } };
}
