import { LEVELS, mirror, vary } from './levels.js';
import { Sim, DT, SUB, C, TMD, key, joined, allowed, hooks, result, count } from './sim.js';
import { helpCard } from '../../shared/help.js';
import { scenes } from './help.js';

const here = p => new URL(p, import.meta.url).href;
const NAMES = ['bar', 'bar2', 'joint', 'pad', 'pad2', 'ball', 'ring', 'stone', 'chips', 'room', 'sit', 'worry', 'scared', 'cheer', 'dizzy', 'sad', 'sleep', 'fat', 'sky0', 'sky1', 'sky2', 'sky3', 'wall', 'bridge', 'barn', 'bus'];
const POINTS = [0, 16, 26, 40], LINE = [.14, .15, .14, .14]; // 배경 그림에서 땅 윗선까지의 높이
const STAR = 'M50 6c3 0 5 2 6 5l8 20 22 2c7 1 9 7 4 11L74 58l5 22c2 7-4 11-10 7L50 76 31 87c-6 4-12 0-10-7l5-22L10 44c-5-4-3-10 4-11l22-2 8-20c1-3 3-5 6-5z';
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const pic = (n, w) => { const i = el('img'); i.src = here(`img/${n}.webp`); i.alt = ''; i.draggable = false; if (w) i.style.width = w + 'px'; return i; };
const css = (path, k) => new Promise(ok => { if (document.querySelector(`link[data-${k}]`)) return ok(); const l = el('link'); l.rel = 'stylesheet'; l.href = here(path); l.dataset[k] = 1; l.onload = l.onerror = ok; document.head.append(l); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), copy = d => JSON.parse(JSON.stringify(d));
const same = (a, b) => key(a[0], a[1]) === key(b[0], b[1]) && key(a[2], a[3]) === key(b[2], b[3]) || key(a[0], a[1]) === key(b[2], b[3]) && key(a[2], a[3]) === key(b[0], b[1]);
const bridge = d => d.bars.find(b => b[4] === 'bridge'), slant = d => d.bars.filter(b => b[0] !== b[2] && b[1] !== b[3]).length, rope = i => .45 + i * .25; // 추의 줄 길이(칸)

export async function mount(root, ctx) {
  await css('../01/game.css', 'g1'); await css('game.css', 'g3');
  const img = {}; await Promise.all(NAMES.map(n => new Promise(ok => { const i = img[n] = new Image(); i.onload = i.onerror = ok; i.src = here(`img/${n}.webp`); })));
  const ALL = !ctx.teacher && +String(ctx.seed || '').slice(-1) % 2 ? LEVELS.map(mirror) : LEVELS;
  let base = ALL.find(l => !ctx.data.stages[l.id]?.ok) || ALL[0], level = base, map = null, end = null, card = null, dead = false, raf;
  const box = el('div', 'g1 g3'), cv = el('canvas'), g = cv.getContext('2d');
  const back = el('button', 'back'); back.onclick = () => openMap(); back.setAttribute('aria-label', '단계 고르기');

  // 소리: 기본은 끔
  let sound = ctx.store.get('sound', false), ac, rumble;
  const tone = (f, at = 0, dur = .15, wave = 'triangle', vol = .15, to) => { if (!sound) return; try { ac ||= new AudioContext(); const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain();
    o.type = wave; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur); } catch {} };
  const roar = on => { if (!sound && !rumble) return; try { ac ||= new AudioContext();
    if (!rumble) { const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(), f = ac.createBiquadFilter(); rumble = ac.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 130; rumble.gain.value = 0; s.connect(f).connect(rumble).connect(ac.destination); s.start(); }
    rumble.gain.setTargetAtTime(on && sound ? .55 : 0, ac.currentTime, .08); } catch {} };
  const speaker = el('button', 'ico');
  const icon = () => { speaker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h3.5L12 5v14l-4.5-4H4z${sound ? 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`; speaker.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기'); };
  speaker.onclick = () => { sound = !sound; ctx.store.set('sound', sound); icon(); tone(660); }; icon();

  const hud = el('div', 'got'); for (let i = 0; i < 3; i++) { const x = el('i'); x.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${STAR}"/></svg>`; hud.append(x); }
  const tip = el('span'), hint = el('div', 'hint', tip), whyText = el('span'), why = el('div', 'why', whyText), wave = el('button', 'wave'); wave.setAttribute('aria-label', '탑을 밀어 보기');
  const help = scenes(img), ask = el('button', 'ico q', '?'); ask.setAttribute('aria-label', '설명 다시 보기'); ask.hidden = true;
  const closeHelp = () => { card?.remove(); card = null; };
  const showHelp = () => { closeHelp(); card = helpCard(box, { ...help[level.no](), onClose: never => { if (never) ctx.store.set('help-' + level.id, 'off'); card = null; } }); };
  ask.onclick = () => { if (map || end || phase !== 'build') return; showHelp(); };

  // 아래 부품: 막대, 고무 받침, 추, 지우개, 되돌리기
  const left = el('b'), save = el('small'), tools = {
    bar: el('button', 'part', pic('bar', 74), left, save), pad: el('button', 'part', pic('pad', 62)), tmd: el('button', 'part', pic('ball', 36)), wall: el('button', 'part', pic('wall', 36)), bridge: el('button', 'part', pic('bridge', 78)), erase: el('button', 'tool', pic('erase')), undo: el('button', 'tool', pic('undo')) };
  for (const [k, n] of Object.entries({ bar: '막대', pad: '고무 받침 깔기', tmd: '흔들추', wall: '벽', bridge: '다리', erase: '지우개', undo: '되돌리기' })) tools[k].setAttribute('aria-label', n);
  left.style.fontWeight = 400; const speed = el('input'), fast = el('label', 'speed', el('span', '', '느리게'), speed, el('span', '', '빠르게')), tray = el('div', 'tray', fast, ...Object.values(tools)), go = el('button', 'go', pic('quake')); go.setAttribute('aria-label', '지진 일으키기');
  Object.assign(speed, { type: 'range', min: 5, max: 25, step: 1 }); speed.setAttribute('aria-label', '지진의 빠르기'); speed.oninput = () => { if (phase !== 'build') return; design.f = speed.value / 10; ctx.store.set('tower-' + level.id, design); drawWave(); why.hidden = true; };
  let tool = 'bar';
  const pick = t => { tool = t; for (const k of ['bar', 'tmd', 'wall', 'bridge', 'erase']) tools[k].classList.toggle('on', k === t); };
  tools.bar.onclick = () => pick('bar'); tools.erase.onclick = () => pick(tool === 'erase' ? level.bars ? 'bar' : 'wall' : 'erase');
  tools.wall.onclick = () => { pick('wall'); say('벽을 세울 칸을 누르세요'); }; tools.bridge.onclick = () => { pick('bridge'); say('두 집 사이에서 다리를 놓을 높이를 누르세요'); };
  tools.tmd.onclick = () => { pick('tmd'); say(design.tmd ? '추를 위아래로 끌어 줄 길이를 바꾸세요' : '추를 달 가로 막대나 방 바닥을 누르세요'); };
  tools.pad.onclick = () => { edit(() => { design.pad = design.pad ? 0 : 1; }); tone(design.pad ? 220 : 160, 0, .15, 'sine', .25); };
  tools.undo.onclick = () => { if (!past.length) return; design = past.pop(); changed(); tone(300, 0, .08); };
  go.onclick = () => begin(); wave.onclick = () => shove();
  box.append(cv, el('div', 'top', back, speaker, ask), hud, hint, why, wave, tray, go); root.append(box);

  // 저사양 태블릿을 위해 픽셀 수는 1.5배까지만
  let ratio = 1, vw = 1, vh = 1, S = 100, X0 = 0, Y0 = 0, sky = null;
  const fit = () => { vw = box.clientWidth || 1; vh = box.clientHeight || 1; ratio = Math.min(devicePixelRatio || 1, 1.5); cv.width = vw * ratio; cv.height = vh * ratio;
    const im = img['sky' + level.z], k = Math.max(vw * 1.08 / im.width, vh / im.height); sky = { w: im.width * k, h: im.height * k }; Y0 = vh - LINE[level.z] * sky.h;
    const rows = Math.max(...level.rooms.map(r => r[1] + 1)) + .2; S = Math.min((Y0 - Math.max(56, vh * .15)) / rows, vh * .19, vw / (level.w + 1)); X0 = vw / 2 - level.w / 2 * S; };
  addEventListener('resize', fit);

  let design, past, phase, sim, acc = 0, last = 0, clock = 0, jig = 0, jigDir = 1, press = null, probe = null, weak = -1, bits, puffs, slow, stop = 0, leaves = 0, told, saved, before = null, push = null, shown = 0;
  const say = t => { tip.textContent = t; hint.hidden = !t; };
  const fixed = () => level.built?.length || 0, used = () => count(level, design), blank = () => ({ bars: copy(level.built || []), pad: 0, tmd: null, ...(level.goal && { f: .5 }) });
  const quake = () => level.goal ? { ...level, q: [{ ...level.q[0], f: design.f }, level.q[1]] } : level; // 거꾸로 단계는 학생이 지진의 빠르기를 고른다
  // 찾기 단계(tries): 이번 건물에서 지진을 몇 번 일으켰는지 기기에 남긴다(새로고침으로 되돌릴 수 없게). 건물의 차례는 학번에 따라 다르게 시작
  const START = ctx.teacher ? 0 : Math.floor(+String(ctx.seed || '').slice(-2) / 2) || 0, turn = () => ctx.store.get('turn-' + base.id, { k: START, n: 0 });
  const swap = () => { ctx.store.set('turn-' + base.id, { k: turn().k + 1, n: 0 }); level = vary(base, turn().k); design = blank(); past = []; };

  function enter(l = base) { // 지은 탑은 기기에 남아 있어 새로고침해도 이어서 고친다
    base = l; if (l.tries && turn().n >= l.tries) ctx.store.set('turn-' + l.id, { k: turn().k + 1, n: 0 }); level = vary(l, turn().k); map?.remove(); map = null; end?.remove(); end = null; design = ctx.store.get('tower-' + level.id, null) || blank(); if (used() > level.bars || JSON.stringify(design.bars.slice(0, fixed())) !== JSON.stringify(level.built || [])) design = blank(); past = []; weak = -1; before = ctx.store.get('fail-' + level.id, null);
    back.textContent = level.no + '단계'; for (const k of ['pad', 'tmd']) { tools[k].hidden = !level.parts?.includes(k); tools[k].style.display = level.parts?.includes(k) ? '' : 'none'; }
    const show = (e, on) => { e.hidden = !on; e.style.display = on ? '' : 'none'; }; show(tools.bar, level.bars); show(tools.wall, level.walls); show(tools.bridge, level.bridges); show(tools.erase, !level.goal); show(tools.undo, !level.goal); show(fast, level.goal); box.classList.toggle('big', !!level.goal); if (level.goal) speed.value = design.f * 10;
    ask.hidden = !help[level.no]; pick(level.bars ? 'bar' : level.walls ? 'wall' : ''); fit(); drawWave(); build(); say(level.tip); why.hidden = true;
    if (help[level.no] && ctx.store.get('help-' + level.id, 0) !== 'off') showHelp();
  }
  function build() { phase = 'build'; sim = null; shown = level.tries ? turn().n : 0; bits = []; puffs = []; slow = 1; stop = 0; press = null; roar(false); box.classList.remove('shake'); changed(true); }
  const edit = f => { past.push(copy(design)); if (past.length > 200) past.shift(); f(); changed(); };
  function changed(keep) { // 탑이 바뀔 때마다 가만히 세워 두고 무게를 얼마나 받는지 재어 색으로 보여 준다
    if (push) { push = null; drawWave(); }
    if (!keep) { if (weak >= 0) say(''); weak = -1; why.hidden = true; ctx.store.set('tower-' + level.id, design); }
    const j = joined(level, design.bars); if (design.tmd && !hooks(level, design.bars).some(h => h[0] === design.tmd[0] && h[1] === design.tmd[1])) design.tmd = null;
    probe = { ok: j.ok, loose: new Set(j.loose), heat: [] }; if (j.ok && !design.bars.some((_, i) => probe.loose.has(i))) { const s = new Sim(level, design, { quiet: true }); while (s.t < 1.5) s.step(); probe.heat = s.bars.map(b => b.now); probe.sim = s; probe.bad = s.fell || Math.max(...probe.heat) > .92; }
    const n = level.bars - used(); left.textContent = n; save.textContent = `${level.save}개 남기면 ★`; save.classList.toggle('ok', n >= level.save); tools.pad.classList.toggle('on', !!design.pad); tools.undo.style.opacity = past.length ? 1 : .45; go.style.opacity = j.ok ? '' : .55;
  }
  const spots = () => { const s = new Set(); for (const b of design.bars) { s.add(key(b[0], b[1])); s.add(key(b[2], b[3])); } for (const [x, y] of level.rooms) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) s.add(key(x + a, y + b)); for (const x of level.feet) s.delete(key(x, 0)); return s; };

  // 짓기: 점에서 점으로 끈다. 손을 떼지 않고 여러 점을 지나가면 막대가 이어진다
  const P = (x, y) => [X0 + x * S, Y0 - y * S];
  const dotAt = (px, py, r) => { let b = null, m = r * S; for (let x = 0; x <= level.w; x++) for (let y = 0; y <= level.h; y++) { if (!y && !level.feet.includes(x)) continue; const [a, c] = P(x, y), d = Math.hypot(a - px, c - py); if (d < m) { m = d; b = [x, y]; } } return b; };
  const barAt = (px, py) => { let b = -1, m = Math.max(16, S * .16); design.bars.forEach((e, i) => { if (i < fixed()) return; if (e[4] === 'wall') { const [a, c] = P(Math.min(e[0], e[2]), e[1]); if (px > a && px < a + S && py < c && py > c - S && m > 15) { m = 15; b = i; } return; } const [x, y] = P(e[0], e[1]), [X, Y] = P(e[2], e[3]), l = (X - x) ** 2 + (Y - y) ** 2, t = clamp(((px - x) * (X - x) + (py - y) * (Y - y)) / l, 0, 1), d = Math.hypot(x + (X - x) * t - px, y + (Y - y) * t - py); if (d < m) { m = d; b = i; } }); return b; };
  const wipe = (x, y) => { const i = barAt(x, y); if (i >= 0) { edit(() => design.bars.splice(i, 1)); tone(240, 0, .1, 'triangle', .15, 140); nudge(.5); } };
  const nudge = v => { jig = Math.min(1.4, jig + v); jigDir = -jigDir; };
  function reach(px, py) {
    const to = dotAt(px, py, .34); if (!to || !press.from || to.join() === press.from.join()) return; const b = [...press.from, ...to];
    if (level.gap?.some(([p, q]) => b[0] !== b[2] && b[1] !== b[3] && Math.min(b[0], b[2]) === p && Math.min(b[1], b[3]) === q)) { say('버스 자리에는 막대를 놓을 수 없어요'); return; }
    if (design.bars.some(e => same(e, b))) { press.from = to; return; }
    if (!allowed(level, ...b)) return; if (used() >= level.bars) { say('막대를 다 썼어요. 지우개로 덜어 내세요'); tone(150, 0, .12, 'square', .06); press.from = null; return; }
    edit(() => design.bars.push(b)); press.from = to; press.hit = true; nudge(1); tone(330 + to[1] * 60, 0, .09, 'triangle', .2); say('');
  }
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.onpointerdown = e => { if (map || end || card) return; e.preventDefault(); if (phase === 'crash') { if (stop > .7) retry(); return; } if (phase !== 'build' || press) return;
    const [x, y] = at(e); try { cv.setPointerCapture(e.pointerId); } catch {} press = { id: e.pointerId, x, y, from: null };
    if (design.tmd) { const [a, b] = P(design.tmd[0] + .5, design.tmd[1]); if (Math.hypot(a - x, b + rope(design.tmd[2]) * S - y) < Math.max(26, S * .3) && tool !== 'erase') { press.ball = true; past.push(copy(design)); return; } }
    if (tool === 'erase') return wipe(x, y);
    // 벽은 두 기둥 사이 칸에, 다리는 두 집 사이에. 정해진 수를 넘으면 먼저 놓은 것이 옮겨 온다
    const place = (b, max) => { const old = design.bars.findIndex((e, i) => i >= fixed() && e[4] === b[4] && same(e, b)); edit(() => { if (old >= 0) { design.bars.splice(old, 1); return; } if (design.bars.filter(e => e[4] === b[4]).length >= max) design.bars.splice(design.bars.findIndex(e => e[4] === b[4]), 1); design.bars.push(b); }); nudge(.8); tone(old >= 0 ? 160 : 260, 0, .14, 'triangle', .25); };
    if (tool === 'wall') { const X = Math.floor((x - X0) / S), Y = Math.floor((Y0 - y) / S), on = a => design.bars.some(b => b[0] === a && b[2] === a && Math.min(b[1], b[3]) === Y); if (on(X) && on(X + 1)) place([X, Y, X + 1, Y + 1, 'wall'], level.walls); else say('기둥과 기둥 사이의 칸을 누르세요'); return; }
    if (tool === 'bridge') { const X = level.span, Y = Math.round((Y0 - y) / S), on = a => design.bars.some(b => b[0] === a && b[1] === Y || b[2] === a && b[3] === Y); if (x > P(X, 0)[0] - S * .4 && x < P(X + 1, 0)[0] + S * .4 && Y > 0 && on(X) && on(X + 1)) place([X, Y, X + 1, Y, 'bridge'], level.bridges); else say('두 집 사이에서, 양쪽에 마디가 있는 높이를 누르세요'); return; }
    if (tool === 'tmd') { const d = hooks(level, design.bars).map(h => { const [a, b] = P(h[0] + .5, h[1]); return [Math.hypot(a - x, b - y), h]; }).filter(h => h[0] < S * .6).sort((a, b) => a[0] - b[0])[0]?.[1]; if (d) { edit(() => { design.tmd = [...d, design.tmd ? design.tmd[2] : 0]; }); nudge(.6); tone(520, 0, .1); say('추를 위아래로 끌어 줄 길이를 바꾸세요'); } else say('2층보다 높은 가로 막대나 방 바닥에 달 수 있어요'); return; }
    press.from = dotAt(x, y, .5); };
  cv.onpointermove = e => { if (!press || press.id !== e.pointerId) return; const [x, y] = at(e);
    if (press.ball) { const i = clamp(Math.round(((y - P(0, design.tmd[1])[1]) / S - .45) / .25), 0, TMD.length - 1); if (i !== design.tmd[2]) { design.tmd[2] = i; press.moved = true; tone(700 - i * 60, 0, .05); } return; }
    const n = Math.ceil(Math.hypot(x - press.x, y - press.y) / (S * .12)) || 1; for (let i = 1; i <= n; i++) { const a = press.x + (x - press.x) * i / n, b = press.y + (y - press.y) * i / n; if (tool === 'erase') wipe(a, b); else if (press.from) reach(a, b); } press.x = x; press.y = y; };
  const lift = e => { if (!press || e.pointerId !== press.id) return; if (press.ball) { if (!press.moved) past.pop(); changed(); } press = null; };
  cv.onpointerup = cv.onpointercancel = cv.onlostpointercapture = lift; cv.oncontextmenu = e => e.preventDefault();

  // 밀어 보기: 지은 탑을 살짝 밀어 흔들리는 물결을 지진 물결 위에 겹쳐 보여 준다. 버틸지는 알려 주지 않는다
  function shove() {
    if (map || end || card || phase !== 'build' || press) return; if (!probe.ok) { say('땅에서 방의 양쪽 아래까지 막대로 이어 주세요'); return; }
    const s = new Sim(level, design, { quiet: true }), r = level.rooms[0], r2 = level.rooms[1], top = s.id[key(r[0], r[1])], top2 = r2 && s.id[key(r2[0], r2[1])]; while (s.t < 1.5) s.step(); const rest = s.N.map(n => n.x), hang = s.T?.x; for (const n of s.N) if (!n.fix) n.vx += .03 * n.gy;
    const f = []; let m = 1e-6, m2 = 1e-6; for (let i = 0; i <= 180; i++) { f.push({ n: s.N.map((n, j) => (n.x - rest[j]) / C), T: s.T ? (s.T.x - hang) / C : 0 }); m = Math.max(m, Math.abs(f[i].n[top])); if (r2) m2 = Math.max(m2, Math.abs(f[i].n[top2])); for (let k = 0; k < SUB; k++) s.step(); }
    push = { f, k: (level.walls ? .34 : .2) / Math.max(m, r2 ? m2 : 0), id: s.id, t: 0, top, top2, w: 17 / m, w2: 17 / m2 }; drawWave(); say(level.goal ? '주황은 빈 창고, 하늘색은 옆집의 물결이에요' : level.walls ? '어느 층이 가장 많이 기우는지 보세요' : r2 ? '주황은 큰 집, 하늘색은 작은 집의 물결이에요' : design.tmd ? '물결이 빨리 잦아들수록 덜 흔들려요' : '물결이 지진과 비슷할수록 크게 흔들려요'); tone(140, 0, .2, 'sine', .25, 80);
  }

  // 지진
  function begin() {
    if (map || end || card || phase !== 'build' || press) return;
    if (!probe.ok) { say('땅에서 방의 양쪽 아래까지 막대로 이어 주세요'); tone(150, 0, .15, 'square', .06); return; }
    push = null; drawWave(); phase = 'quake'; weak = -1; why.hidden = true; say(''); if (level.tries) { const u = turn(); ctx.store.set('turn-' + base.id, { k: u.k, n: u.n + 1 }); shown = u.n + 1; } sim = new Sim(quake(), design); acc = 0; told = 0; saved = false; slow = 1; stop = 0; jig = 0; bits = []; puffs = []; box.classList.add('shake'); tone(90, 0, .4, 'sine', .3, 50);
  }
  function retry() { if (phase !== 'crash') return; if (level.tries && turn().n >= level.tries) { swap(); weak = -1; enter(); closeHelp(); say('건물이 바뀌었어요. 다시 살펴보세요'); return; } build(); if (level.tries) { say(`지진은 ${level.tries - turn().n}번 남았어요`); return; } const t = weak >= 0 ? '금이 간 막대가 가장 먼저 부러졌어요' : ''; if (t) say(t); }
  const spark = (n, x, y, w, life, o = {}) => puffs.push({ n, x, y, w, life, max: life, vx: 0, vy: 0, a: 0, va: 0, ...o });
  const spot = i => { const b = sim.bars[i], A = sim.N[b.a], B = sim.N[b.b]; return [(A.x + B.x) / 2 / C, (A.y + B.y) / 2 / C, Math.atan2(B.y - A.y, B.x - A.x), A, B]; };
  function events() {
    for (const e of sim.ev.splice(0)) {
      if (e[0] === 'crack') { const [x, y] = spot(e[1]); tone(900, 0, .06, 'square', .08, 300); spark('chips', x, y, .35, .5, { vy: 1.5, grav: 1 }); if (!told) { told = 1; slow = .3; } }
      if (e[0] === 'break') { const [x, y, a, A, B] = spot(e[1]); tone(190, 0, .22, 'sawtooth', .2, 60); for (const s of [-1, 1]) bits.push({ x: x + Math.cos(a) * s * .25, y: y + Math.sin(a) * s * .25, a: -a, va: s * 3, vx: (A.vx + B.vx) / 2 / C * .6 + s * .6, vy: 1, s }); if (!told) { told = 1; slow = .3; } }
      if (e[0] === 'down') { tone(120, 0, .6, 'sawtooth', .22, 40); say('창고가 무너졌어요!'); }
      if (e[0] === 'pass' && level.q[1].A) { [523, 659, 784].forEach((f, i) => tone(f, i * .1, .18)); say('버텼어요! 여진이 와요'); }
      if (e[0] === 'faint') tone(700, 0, .7, 'sine', .15, 160); if (e[0] === 'fell') tone(120, 0, .6, 'sawtooth', .22, 40);
    }
  }
  function verdict() { // 본진에 무너지면 어디가 먼저 약했는지 남기고, 여진에 무너지면 통과는 그대로
    const r = result(level, design, sim, turn().n); weak = level.tries || sim.first === null ? -1 : sim.first; record(r);
    if (sim.pass) return; phase = 'crash'; const b = design.bars[weak];
    whyText.textContent = level.goal ? sim.stood ? '창고가 버텼어요. 물결을 다시 견주어 보세요' : sim.down ? '옆집까지 무너졌어요' : '옆집이 무너졌어요. 물결을 다시 견주어 보세요' : level.walls ? design.bars.length > fixed() ? '다른 층이 먼저 꺾였어요. 밀어 보며 가장 많이 기우는 층을 찾으세요' : '벽을 세우지 않아 약한 층이 꺾였어요' : sim.faint ? '너무 세게 떨려서 몬스터가 놀랐어요' : !b ? '탑이 기울어 쓰러졌어요' : b[0] === b[2] ? '기둥이 먼저 꺾였어요. 그 층을 도와주세요' : b[1] === b[3] ? '가로 막대가 먼저 꺾였어요' : '대각선 막대가 먼저 부러졌어요'; why.hidden = false; say('');
  }
  const about = d => level.goal ? `지진 빠르기 1초에 ${d.f}번` : level.walls ? (d.bars.length > fixed() ? `${d.bars.at(-1)[1] + 1}층에 벽` : '벽 없음') : `${fixed() ? '보강 ' : ''}막대 ${count(level, d)}개(대각선 ${slant(d)}개)${bridge(d) ? `, ${bridge(d)[1]}층 높이에 다리` : ''}${d.pad ? ', 고무 받침' : ''}${d.tmd ? `, 흔들추 줄 길이 ${d.tmd[2] + 1}` : ''}`;
  // 생활기록부 자료는 실제로 한 일만: 성공한 탑에 쓴 방법과, 실패한 탑에서 바꾼 것
  const way = d => level.tries || level.gap ? level.how : [bridge(d) && '두 건물을 다리로 이어 서로 흔들림을 붙잡게 함', slant(d) && `대각선 막대 ${slant(d)}개로 삼각형을 만들어 힘을 나눔`, d.pad && '바닥에 고무 받침을 깔아 흔들림을 덜 전함', d.tmd && '흔들추를 달아 흔들림을 줄임'].filter(Boolean).join(', ') || '네모 틀만으로 버팀';
  function change(d, b) {
    if (!b) return ''; if (level.goal) return b.f === d.f ? '' : `지진의 빠르기를 1초에 ${b.f}번에서 ${d.f}번으로 바꿈`; if (level.walls) { const f = e => e.bars.length > fixed() ? e.bars.at(-1)[1] + 1 : 0; return !f(b) ? '벽을 세움' : f(b) === f(d) ? '' : `벽의 자리를 ${f(b)}층에서 ${f(d)}층으로 옮김`; }
    const c = [], n = bridge(b), m = bridge(d); if (m && !n) c.push('두 집을 다리로 이음'); if (m && n && m[1] !== n[1]) c.push(`다리를 ${n[1]}층에서 ${m[1]}층으로 옮김`); const x = slant(b), y = slant(d); if (y !== x) c.push(`대각선 막대를 ${x}개에서 ${y}개로 ${y > x ? '늘림' : '줄임'}`); if (d.pad && !b.pad) c.push('고무 받침을 더함'); if (d.tmd && !b.tmd) c.push('흔들추를 더함'); if (d.tmd && b.tmd && d.tmd[2] !== b.tmd[2]) c.push(`추의 줄 길이를 ${b.tmd[2] + 1}번에서 ${d.tmd[2] + 1}번으로 바꿈`); if (!c.length && d.bars.some(e => !b.bars.some(f => same(e, f)))) c.push('막대의 자리를 옮김'); return c.join(', ');
  }
  function record(r) {
    if (saved || ctx.replay) return; saved = true; const won = r[0], st = r[0] + r[1] + r[2], n = (ctx.data.stages[level.id]?.c || 0) + 1, did = ctx.store.get('did', {});
    if (won) { if (!did[level.id] || st > did[level.id].st) did[level.id] = { st, t: way(design), c: change(design, before) }; ctx.store.set('did', did); } else { before = copy(design); ctx.store.set('fail-' + level.id, before); }
    // 서버는 마지막에 받은 정리 글만 남기므로, 해 본 단계를 모두 다시 보낸다
    const line = (l, c, ok) => [l.no + '단계', ok ? '해결' : '미해결', c + '번', l.problem, l.force, ok ? did[l.id]?.t || l.how : '', '', '', ok ? did[l.id]?.c || '' : '', ''].join(' | ');
    const facts = ALL.filter(l => l === base || ctx.data.stages[l.id]?.c).map(l => { const x = ctx.data.stages[l.id]; return l === base ? line(l, n, won || x?.ok) : line(l, x.c, x.ok); });
    ctx.record({ s: level.id, r: won ? 'win' : 'fail', st, sc: POINTS[st], d: Math.round(clock), l: leaves, sh: about(design) + (won ? level.tries ? `, ${turn().n}번 만에 맞힘` : sim.calm ? ', 여진까지 버팀' : ', 여진에 무너짐' : sim.faint ? ', 흔들림이 커서 실패' : ', 무너짐') }, {}, facts); leaves = 0; clock = 0;
  }

  function openMap() {
    closeHelp(); ask.hidden = true; press = null; if (phase && phase !== 'build') build(); map?.remove(); end?.remove(); end = null;
    const info = l => ctx.data.stages[l?.id] || { b: 0, sc: 0, c: 0 }, all = Array.from({ length: 25 }, (_, i) => ALL.find(l => l.no === i + 1));
    const next = ALL.find(l => !info(l).ok), sum = ALL.reduce((a, l) => a + info(l).b, 0), total = ALL.reduce((a, l) => a + info(l).sc, 0), out = el('button', '', '← 나가기'); out.onclick = () => ctx.exit();
    const cards = all.map((l, i) => { const k = ALL.indexOf(l), lock = !l || (!ctx.teacher && k > 0 && !info(ALL[k - 1]).ok), x = info(l), c = el('button', `k${i / 5 | 0} ${lock ? 'lock' : l === next ? 'next' : ''}`, el('b', '', String(i + 1)));
      if (lock) c.append(el('i', 'key')); else { c.append(el('span', 'st', el('u', '', '★'.repeat(x.b)), '★'.repeat(3 - x.b))); if (x.c) c.append(el('strong', '', `${x.sc}점`), el('small', '', `${x.c}번 도전`)); else c.append(el('small', '', l === next ? '시작' : '도전 전')); c.onclick = () => enter(l); }
      c.disabled = lock; c.setAttribute('aria-label', (i + 1) + '단계' + (lock ? ' 잠김' : '')); return c; });
    map = el('div', 'map', el('header', '', out, el('b', '', '내진 탑 쌓기'), el('span', '', `★ ${sum} / 75 · 총 ${Math.min(1000, total)}점`)), el('div', 'cards', ...cards)); box.append(map);
  }
  const swapLater = () => ctx.store.set('turn-' + base.id, { k: turn().k + 1, n: 0 }); // 맞힌 건물의 답으로 별을 다시 받지 못하게
  function finish() {
    const r = result(level, design, sim, turn().n), n = r[0] + r[1] + r[2], stars = el('div', 'stars'); for (let i = 0; i < n; i++) stars.append(el('i', '', '★')); stars.append('★'.repeat(3 - n));
    const next = ALL[ALL.indexOf(base) + 1], out = el('button', '', '단계 고르기'), again = el('button', next ? '' : 'main', level.tries ? '다른 건물로' : '더 고치기'), ahead = next && el('button', 'main', '다음');
    out.onclick = () => openMap(); again.onclick = () => { if (level.tries) { enter(); closeHelp(); return; } end.remove(); end = null; build(); say(r[2] ? '' : '여진까지 버티게 고쳐 보세요'); }; if (ahead) ahead.onclick = () => enter(next);
    if (level.tries) swapLater(); const miss = level.tries ? [n < 3 && '지진 한 번 만에 맞히면 별 세 개'].filter(Boolean).join('') : [!r[1] && `막대 ${level.save}개를 남기면 별 하나 더`, !r[2] && '여진까지 버티면 별 하나 더'].filter(Boolean).join(' · ');
    end = el('div', 'end', stars, el('h2', '', n === 3 ? '완벽해요!' : level.goal ? '창고만 무너뜨렸어요!' : '몬스터를 지켰어요!'), el('p', '', `${POINTS[n]}점`), ...(miss ? [el('small', '', miss)] : []), el('div', 'btns', out, again, ...(ahead ? [ahead] : []))); box.append(end);
  }

  // 왼쪽 아래: 이번 지진의 흔들림 모양(흰색). 촘촘하면 빠르고, 높으면 세다. 밀어 보면 탑의 흔들림(주황)이 겹친다
  function drawWave() { const q = quake().q[0], v = t => q.A * Math.sin(6.2832 * q.f * t) + (q.B || 0) * 2 * Math.sin(6.2832 * (q.g || 0) * t), k = Math.min(110, 18 / (q.A + 2 * (q.B || 0)));
    const line = (f, c, w) => { let d = ''; for (let i = 0; i <= 150; i++) d += `${i ? 'L' : 'M'}${(3 + i * 1.23).toFixed(1)} ${(22 - f(i / 50)).toFixed(1)}`; return `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`; };
    wave.innerHTML = `<svg viewBox="0 0 190 44" aria-hidden="true">${line(t => v(t) * k, '#fff', 4)}${push ? line(t => push.f[Math.round(t * 60)].n[push.top] * push.w, '#ffb52e', 4) + (push.top2 != null ? line(t => push.f[Math.round(t * 60)].n[push.top2] * push.w2 * .8, '#6fd0ff', 3) : '') : ''}</svg><span>밀어 보기</span>`; }

  function stamp(n, x, y, w, a = 0, alpha = 1) { const i = img[n], h = w * i.height / i.width; g.save(); g.globalAlpha *= alpha; g.translate(x, y); g.rotate(a); g.drawImage(i, -w / 2, -h / 2, w, h); g.restore(); }
  // 막대: 양 끝은 그대로 두고 가운데만 늘인다. 힘을 많이 받으면 붉어진다
  const hot = new Map(); const tint = (name, k) => { const id = name + k; if (!hot.has(id)) { const i = img[name], c = el('canvas'); c.width = i.width; c.height = i.height; const q = c.getContext('2d'); q.drawImage(i, 0, 0); if (k) { q.globalCompositeOperation = 'source-atop'; q.fillStyle = k < 0 ? 'rgba(70,96,128,.5)' : `rgba(226,52,36,${k * .085})`; q.fillRect(0, 0, c.width, c.height); } hot.set(id, c); } return hot.get(id); };
  function beam(a, b, heat = 0, alpha = 1, name = 'bar', old = 0) { const im = tint(name, old ? -1 : Math.round(clamp((heat - .45) / .55, 0, 1) * 8)), l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = S * .165, e = 20, w = e * t / im.height, L = l + t * .7;
    g.save(); g.globalAlpha *= alpha; g.translate(a[0], a[1]); g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); g.translate(-t * .35, -t / 2); g.drawImage(im, 0, 0, e, im.height, 0, 0, w, t); g.drawImage(im, e, 0, im.width - 2 * e, im.height, w - .5, 0, L - 2 * w + 1, t); g.drawImage(im, im.width - e, 0, e, im.height, L - w, 0, w, t); g.restore(); }

  function draw(now) {
    const q = phase !== 'build' && sim, T = now / 1000, m = q ? sim.wave(sim.t) / C * S : 0; g.setTransform(ratio, 0, 0, ratio, 0, 0); const hudN = level.tries ? shown : 0;
    const jy = q && sim.shaking >= 0 && !(sim.fell && phase === 'crash' && stop > 1) ? Math.sin(T * 61) * Math.min(3, Math.abs(m) * .12 + .6) : 0;
    g.drawImage(img['sky' + level.z], (vw - sky.w) / 2 + clamp(m, -(sky.w - vw) / 2, (sky.w - vw) / 2), vh - sky.h + jy, sky.w, sky.h + 4);
    // 마디의 자리: 지진 중에는 계산 그대로, 짓는 중에는 제자리에서 조금 휘청
    const soft = 1 / (1 + slant(design) * .8), jx = Math.sin(now / 1000 * 11) * jig * soft * .05 * jigDir + (probe.ok ? Math.sin(T * 1.7) * .006 * soft : 0), ps = phase === 'build' && probe.ok && probe.sim, sh = push && push.f[Math.min(180, Math.round(push.t * 60))];
    const pos = (x, y) => { const s = q ? sim : ps, i = s ? s.id[key(x, y)] : null, n = i != null && s.N[i]; if (q && n) return [X0 + n.x / C * S, Y0 - n.y / C * S + jy]; const d = n ? [clamp(n.x / C - x, -.25, .25), clamp(n.y / C - y, -.25, .25)] : [0, 0]; if (sh && push.id[key(x, y)] != null) d[0] += sh.n[push.id[key(x, y)]] * push.k; return [X0 + (x + d[0] + jx * y) * S, Y0 - (y + d[1]) * S]; };
    // 놓을 수 있는 점
    if (phase === 'build' && used() < level.bars) { g.fillStyle = '#3a5375'; for (let x = 0; x <= level.w; x++) for (let y = 1; y <= level.h; y++) { const on = press?.from && Math.max(Math.abs(x - press.from[0]), Math.abs(y - press.from[1])) === 1 && allowed(level, ...press.from, x, y); g.globalAlpha = on ? .75 : .28; g.beginPath(); g.arc(...P(x, y), on ? 7 : 5, 0, 7); g.fill(); } g.globalAlpha = 1; }
    const lift = design.pad ? S * .17 : 0;
    for (const x of level.feet) { const [fx] = P(x, 0), [nx, ny] = pos(x, 0); stamp('stone', fx + m, Y0 + S * .13 + lift + jy, S * .5); if (design.pad) { const sl = clamp((nx - fx - m) / (S * .3), -1, 1); if (Math.abs(sl) > .3) { g.save(); g.translate((nx + fx + m) / 2, ny + S * .06); g.scale(Math.sign(sl), 1); stamp('pad2', 0, 0, S * .5); g.restore(); } else stamp('pad', (nx + fx + m) / 2, ny + S * .06, S * .46); } }
    if (level.gap) for (const [x, y] of level.gap) { const w = S * .8, h = w * img.bus.height / img.bus.width, [a, b] = P(x + .5, y); g.drawImage(img.bus, a - w / 2 + m, b - h + S * .05 + jy + Math.abs(Math.sin(T * 3)) * 1.5, w, h); }
    // 벽: 칸 모양대로 기울여 그린다
    design.bars.forEach((b, i) => { if (b[4] !== 'wall') return; const s = q && sim.bars[i]; if (s?.dead) return; const a = pos(b[0], b[1]), c = pos(b[2], b[1]), d = pos(b[0], b[3]), e = S * .05; g.save(); g.transform((c[0] - a[0]) / S, (c[1] - a[1]) / S, (a[0] - d[0]) / S, (a[1] - d[1]) / S, d[0], d[1]); g.drawImage(img.wall, e, e, S - e * 2, S - e * 2); if (s && s.now > .5) { g.globalAlpha = Math.min(.35, s.now - .5); g.fillStyle = '#e23424'; g.fillRect(e, e, S - e * 2, S - e * 2); } g.restore(); });
    design.bars.forEach((b, i) => { const s = q && sim.bars[i]; if (s?.dead || b[4] === 'wall') return; if (b[4] === 'bridge') { const a = pos(b[0], b[1]), c = pos(b[2], b[3]), w = Math.hypot(c[0] - a[0], c[1] - a[1]), h = S * .36; g.save(); g.translate(a[0], a[1]); g.rotate(Math.atan2(c[1] - a[1], c[0] - a[0])); g.drawImage(img.bridge, 0, -h * .82, w, h); g.restore(); return; } beam(pos(b[0], b[1]), pos(b[2], b[3]), s ? s.now : probe.heat[i] || 0, probe.loose.has(i) && !q ? .5 : 1, s ? s.ha || s.hb ? 'bar2' : 'bar' : i === weak ? 'bar2' : 'bar', level.bars && i < fixed() && !(s ? s.now > .5 : (probe.heat[i] || 0) > .5)); });
    if (phase === 'build' && weak >= 0 && design.bars[weak]) { const b = design.bars[weak], a = pos(b[0], b[1]), c = pos(b[2], b[3]); g.strokeStyle = '#e2452f'; g.lineWidth = 4; g.globalAlpha = .55 + Math.sin(T * 5) * .35; g.beginPath(); g.arc((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, S * .27, 0, 7); g.stroke(); g.globalAlpha = 1; }
    if (phase === 'build' && tool === 'bridge' && !bridge(design)) for (let y = 1; y <= level.h; y++) { const on = a => design.bars.some(b => b[0] === a && b[1] === y || b[2] === a && b[3] === y); if (!on(level.span) || !on(level.span + 1)) continue; const a = P(level.span, y), c = P(level.span + 1, y); g.strokeStyle = '#f5a92e'; g.lineWidth = 4; g.globalAlpha = .55; g.setLineDash([8, 9]); g.beginPath(); g.moveTo(a[0] + S * .18, a[1]); g.lineTo(c[0] - S * .18, c[1]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    if (press?.from && tool === 'bar' && used() < level.bars) { const a = pos(...press.from), d = Math.hypot(press.x - a[0], press.y - a[1]); if (d > 8) { const k = Math.min(1, S * 1.42 / d); beam(a, [a[0] + (press.x - a[0]) * k, a[1] + (press.y - a[1]) * k], 0, .5); } g.strokeStyle = '#f5a92e'; g.lineWidth = 4; g.beginPath(); g.arc(a[0], a[1], S * .19, 0, 7); g.stroke(); }
    for (const [x, y, w] of level.rooms) { const a = pos(x, y), b = pos(x + 1, y), c = pos(x + 1, y + 1), d = pos(x, y + 1), cx = (a[0] + b[0] + c[0] + d[0]) / 4, cy = (a[1] + b[1] + c[1] + d[1]) / 4, turn = Math.atan2(b[1] - a[1], b[0] - a[0]), jolt = q && sim.shaking >= 0;
      if (level.goal?.[0] === x && level.goal[1] === y) { const w = S * 1.3, h = w * img.barn.height / img.barn.width; g.save(); g.translate(cx, cy); g.rotate(turn); g.drawImage(img.barn, -w / 2, S * .56 - h, w, h); g.restore(); continue; }
      const face = q ? sim.faint ? 'dizzy' : sim.fell ? 'sad' : sim.done || sim.pass && sim.shaking < 0 ? 'cheer' : sim.t > 1.3 ? 'scared' : 'worry' : !design.bars.length ? 'sleep' : probe.bad ? 'worry' : 'sit', fw = S * ({ sleep: .74, scared: .8, cheer: .76, dizzy: .72 }[face] || .66), im = img[w > 3 ? 'fat' : face], fh = fw * im.height / im.width, hop = face === 'cheer' ? Math.abs(Math.sin(T * 8)) * S * .06 : 0;
      g.save(); g.globalAlpha = !q && !probe.ok ? .85 : 1; g.translate(cx, cy); g.rotate(turn); g.drawImage(img.room, -S * .56, -S * .56, S * 1.12, S * 1.12); g.drawImage(im, -fw / 2 + (jolt ? Math.sin(T * 40) * S * .012 : 0), S * .47 - fh - hop, fw, fh);
      if (level.lim && q && sim.scare > .02 && !(sim.fell && !sim.faint)) { const r = S * .8; g.fillStyle = '#ffffffc8'; g.beginPath(); g.roundRect(-r / 2, -S * .78, r, S * .13, S * .07); g.fill(); g.fillStyle = sim.scare > .6 ? '#e2452f' : '#f5a92e'; g.beginPath(); g.roundRect(-r / 2 + 2, -S * .78 + 2, Math.max(S * .09, (r - 4) * sim.scare), S * .13 - 4, S * .06); g.fill(); } g.restore(); }
    const seen = new Set([...spots(), ...level.feet.map(x => key(x, 0))]); if (level.goal) for (const a of [0, 1]) seen.delete(key(level.goal[0] + a, level.goal[1] + 1)); for (const k of seen) { const [x, y] = k.split(',').map(Number); stamp('joint', ...pos(x, y), S * .21); }
    if (design.tmd) { const [x, y, i] = design.tmd, e0 = pos(x, y), e1 = pos(x + 1, y), a = [(e0[0] + e1[0]) / 2, (e0[1] + e1[1]) / 2], len = rope(i) * S, off = sh ? clamp((sh.T - (sh.n[push.id[key(x, y)]] + sh.n[push.id[key(x + 1, y)]]) / 2) * push.k * S, -len * .8, len * .8) : q && sim.T ? clamp((sim.T.x - (sim.N[sim.T.a].x + sim.N[sim.T.b].x) / 2) / C * S * 1.5, -len * .8, len * .8) : Math.sin(T * 2 * Math.PI * TMD[i]) * len * .22, h = Math.sqrt(len * len - off * off), bx = a[0] + off, by = a[1] + h, w = S * .36;
      g.strokeStyle = '#4a3b35'; g.lineWidth = Math.max(2.5, S * .035); g.beginPath(); g.moveTo(...a); g.lineTo(bx, by - w * .45); g.stroke(); stamp('joint', ...a, S * .21); stamp('ball', bx, by, w, -Math.asin(off / len) * .7);
      if (phase === 'build' && (tool === 'tmd' || press?.ball)) { g.strokeStyle = '#f5a92e'; g.lineWidth = 4; g.beginPath(); g.arc(bx, by, w * .78, 0, 7); g.stroke(); } }
    for (const b of bits) { const [x, y] = [X0 + b.x * S, Y0 - b.y * S]; g.save(); g.translate(x, y); g.rotate(b.a); const im = img.bar2, w = S * .5, t = S * .165; g.drawImage(im, b.s < 0 ? 0 : im.width / 2, 0, im.width / 2, im.height, -w / 2, -t / 2, w, t); g.restore(); }
    for (const p of puffs) { const a = clamp(p.life / p.max * 1.5, 0, 1); if (p.n === 'dust') { g.fillStyle = '#b79f83'; g.globalAlpha = a * .45; g.beginPath(); g.arc(X0 + p.x * S, Y0 - p.y * S, p.w * S * (1.6 - a * .8), 0, 7); g.fill(); g.globalAlpha = 1; } else stamp(p.n, X0 + p.x * S, Y0 - p.y * S, p.w * S, p.a, a); }
    const r = level.tries ? q && phase === 'quake' || end ? [1, +(hudN < 3), +(hudN < 2)] : [1, +(hudN < 2), +(hudN < 1)] : q ? [+!!sim.pass, +(sim.pass && level.bars - used() >= level.save), +(sim.done && !!sim.calm)] : [0, 0, 0]; [...hud.children].forEach((x, i) => x.classList.toggle('on', !!r[i]));
  }

  function frame(t) {
    if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(.05, last ? (t - last) / 1000 : 0); last = t; if (map) return; jig *= Math.exp(-dt * 3.2);
    if (phase === 'build' && !end && !card) clock += dt; if (push && (push.t += dt) > 3.2) push.t = 3; 
    if (phase !== 'build' && !end) { if (phase === 'quake') clock += dt; slow = Math.min(1, slow + dt * 1.1); if (sim.fell || sim.done) stop += dt;
      if (stop < 3) { for (acc += dt * slow; acc >= DT; acc -= DT) sim.step(); events(); }
      for (const b of bits) { b.vy -= 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; if (b.y < .06) { b.y = .06; b.vy *= -.25; b.vx *= .6; b.va *= .4; } }
      // 땅에 떨어진 마디에서 먼지
      if (sim.fell) for (const n of sim.N) if (!n.fix && n.y < .05 && !n.hit) { n.hit = 1; spark('dust', n.x / C, .05, .2, .7, { vx: (Math.random() - .5) * 2, vy: .5 }); tone(70 + Math.random() * 40, 0, .12, 'sine', .22); }
      if (sim.shaking >= 0 && stop < 1.2 && Math.random() < dt * 14) spark('dust', level.w * (Math.random() * 1.6 - .3), 0, .07, .6, { vy: .5 + Math.random() * .4 }); roar(sim.shaking >= 0 && stop < 1.2);
      if (sim.shaking === 1 && hint.hidden === false && sim.pass) say(''); if (sim.done && !saved) verdict(); if (phase === 'quake' && sim.done && stop > (sim.calm ? 1.1 : 2)) { roar(false); finish(); } if (phase === 'crash' && stop > 3.2) retry(); }
    for (const p of puffs) { p.life -= dt; if (p.grav) p.vy -= 6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } puffs = puffs.filter(p => p.life > 0); draw(t);
  }
  // 꼼수 막기: 지진 중에 화면을 내리면 멈춰서 살펴볼 수 없게 그 지진은 처음부터 다시 한다. 짓는 동안은 생각하는 시간이라 막지 않는다
  const hidden = () => { last = 0; if (!document.hidden) return; press = null; if (phase === 'quake' && !sim.done) { leaves++; build(); say('화면을 벗어나 지진을 처음부터 다시 해요'); } };
  document.addEventListener('visibilitychange', hidden);
  design = blank(); past = []; fit(); build(); openMap(); raf = requestAnimationFrame(frame);
  return { unmount() { dead = true; roar(false); cancelAnimationFrame(raf); removeEventListener('resize', fit); document.removeEventListener('visibilitychange', hidden); try { ac?.close(); } catch {} },
    ...(ctx.test ? { peek: () => sim, set: d => edit(() => { design = copy(d); }), at: (x, y) => P(x, y), state: () => ({ phase, level: level.no, used: used(), end: !!end, map: !!map, card: !!card, design: copy(design), weak, S }) } : {}) };
}
