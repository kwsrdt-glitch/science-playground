import { LEVELS } from './levels.js';
import { Sim, DT, MAT, MIN, key, len, spent, refuse, linked, stars as score } from './sim.js';
import { helpCard } from '../../shared/help.js';
import { scenes } from './help.js';

const here = p => new URL(p, import.meta.url).href;
const NAMES = ['bar', 'bar2', 'steel', 'rope', 'rope2', 'deck', 'joint', 'stone', 'soil', 'rock', 'wave', 'splash', 'bus', 'truck', 'cargo', 'tank', 'sit', 'worry', 'scared', 'cheer', 'sad', 'fat', 'walk', 'sky0', 'sky1', 'sky2', 'sky3'];
const POINTS = [0, 16, 26, 40], LINE = [.14, .15, .14, .14], KIND = { wood: 'bar', steel: 'steel', rope: 'rope' }, TITLE = { wood: '나무', steel: '쇠', rope: '줄' }, THICK = { wood: .17, steel: .19, rope: .11, road: .2 };
const STAR = 'M50 6c3 0 5 2 6 5l8 20 22 2c7 1 9 7 4 11L74 58l5 22c2 7-4 11-10 7L50 76 31 87c-6 4-12 0-10-7l5-22L10 44c-5-4-3-10 4-11l22-2 8-20c1-3 3-5 6-5z';
const NO = { short: '너무 짧아요', land: '땅속에는 놓을 수 없어요', clear: '배가 지나갈 자리예요', high: '더 높이는 놓을 수 없어요', twin: '이미 막대가 있는 자리예요', money: '돈이 모자라요. 지우개로 덜어 내세요' };
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const pic = (n, w) => { const i = el('img'); i.src = here(`img/${n}.webp`); i.alt = ''; i.draggable = false; if (w) i.style.width = w + 'px'; return i; };
const css = (path, k) => new Promise(ok => { if (document.querySelector(`link[data-${k}]`)) return ok(); const l = el('link'); l.rel = 'stylesheet'; l.href = here(path); l.dataset[k] = 1; l.onload = l.onerror = ok; document.head.append(l); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), copy = d => JSON.parse(JSON.stringify(d)), r2 = v => Math.round(v * 100) / 100;
const count = (d, m) => d.filter(b => b[4] === m).length, slant = d => d.filter(b => { const a = Math.abs(Math.atan2(b[3] - b[1], b[2] - b[0])) % (Math.PI / 2); return b[4] !== 'rope' && a > .15 && a < Math.PI / 2 - .15; }).length;

export async function mount(root, ctx) {
  await css('../01/game.css', 'g1'); await css('game.css', 'g3');
  const img = {}; await Promise.all(NAMES.map(n => new Promise(ok => { const i = img[n] = new Image(); i.onload = i.onerror = ok; i.src = here(`img/${n}.webp`); })));
  const ALL = LEVELS, flip = !ctx.teacher && +String(ctx.seed || '').slice(-1) % 2 ? -1 : 1; // 학번 홀짝으로 좌우가 뒤집혀 보인다(계산은 같음)
  let level = ALL.find(l => !ctx.data.stages[l.id]?.ok) || ALL[0], map = null, end = null, card = null, dead = false, raf;
  const box = el('div', 'g1 g3'), cv = el('canvas'), g = cv.getContext('2d');
  const back = el('button', 'back'); back.onclick = () => openMap(); back.setAttribute('aria-label', '단계 고르기');

  // 소리: 기본은 끔
  let sound = ctx.store.get('sound', false), ac;
  const tone = (f, at = 0, dur = .15, wave = 'triangle', vol = .15, to) => { if (!sound) return; try { ac ||= new AudioContext(); const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain();
    o.type = wave; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur); } catch {} };
  const speaker = el('button', 'ico');
  const icon = () => { speaker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h3.5L12 5v14l-4.5-4H4z${sound ? 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`; speaker.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기'); };
  speaker.onclick = () => { sound = !sound; ctx.store.set('sound', sound); icon(); tone(660); }; icon();

  const hud = el('div', 'got'); for (let i = 0; i < 3; i++) { const x = el('i'); x.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${STAR}"/></svg>`; hud.append(x); }
  const tip = el('span'), hint = el('div', 'hint', tip), whyText = el('span'), why = el('div', 'why', whyText);
  const help = scenes(img), ask = el('button', 'ico q', '?'); ask.setAttribute('aria-label', '설명 다시 보기'); ask.hidden = true;
  const closeHelp = () => { card?.remove(); card = null; };
  const showHelp = () => { closeHelp(); card = helpCard(box, { ...help[level.no](), onClose: never => { if (never) ctx.store.set('help-' + level.id, 'off'); card = null; } }); };
  ask.onclick = () => { if (map || end || phase !== 'build') return; showHelp(); };

  // 아래: 남은 돈, 재료(한 칸 값), 이음매 옮기기, 지우개, 되돌리기
  const left = el('b'), save = el('small'), coins = el('div', 'coins', pic('coin', 30), left, save), num = {}, tools = {};
  for (const m of ['wood', 'steel', 'rope']) { num[m] = el('small'); tools[m] = el('button', 'part', pic(KIND[m], 54), num[m]); tools[m].onclick = () => pick(m); }
  Object.assign(tools, { move: el('button', 'tool', pic('move')), erase: el('button', 'tool', pic('erase')), undo: el('button', 'tool', pic('undo')) });
  for (const [k, n] of Object.entries({ ...TITLE, move: '이음매 옮기기', erase: '지우개', undo: '되돌리기' })) tools[k].setAttribute('aria-label', n);
  const tray = el('div', 'tray', coins, ...Object.values(tools)), go = el('button', 'go', pic('go')); go.setAttribute('aria-label', '출발');
  let tool = 'wood';
  const pick = t => { tool = t; for (const k in tools) if (k !== 'undo') tools[k].classList.toggle('on', k === t); };
  tools.move.onclick = () => { pick(tool === 'move' ? level.mats[0] : 'move'); if (tool === 'move') say('이음매를 끌어 옮기세요'); }; tools.erase.onclick = () => { pick(tool === 'erase' ? level.mats[0] : 'erase'); if (tool === 'erase') say('지울 막대를 누르세요'); };
  tools.undo.onclick = () => { if (!past.length || phase !== 'build') return; bars = past.pop(); changed(); tone(300, 0, .08); };
  go.onclick = () => begin();
  box.append(cv, el('div', 'top', back, speaker, ask), hud, hint, why, tray, go); root.append(box);

  // 저사양 태블릿을 위해 픽셀 수는 1.5배까지만
  let ratio = 1, vw = 1, vh = 1, S = 100, X0 = 0, Y0 = 0, scene = null;
  const X = x => X0 + flip * x * S, Y = y => Y0 - y * S, P = (x, y) => [X(x), Y(y)];
  const fit = () => { vw = box.clientWidth || 1; vh = box.clientHeight || 1; ratio = Math.min(devicePixelRatio || 1, 1.5); cv.width = vw * ratio; cv.height = vh * ratio;
    const [a, b, c, d] = level.view, top = Math.max(50, vh * .1); S = Math.min(vw / (c - a), (vh - top) / (d - b)); X0 = vw / 2 - flip * (a + c) / 2 * S; Y0 = top + d * S + Math.max(0, (vh - top - (d - b) * S) * .35); paint(); };
  addEventListener('resize', fit);

  // 움직이지 않는 배경(하늘, 절벽, 물)은 한 번만 그려 둔다
  function paint() {
    scene = el('canvas'); scene.width = cv.width; scene.height = cv.height; const q = scene.getContext('2d'); q.scale(ratio, ratio);
    const im = img['sky' + level.z]; if (level.art) { const k = Math.max(vw / im.width, vh / (im.height * (1 - LINE[level.z] - .03))); q.drawImage(im, (vw - im.width * k) / 2, vh - im.height * (1 - LINE[level.z] - .03) * k, im.width * k, im.height * k); }
    else { const k = Math.max(vw / im.width, (Y0 + S * .12) / (im.height * (1 - LINE[level.z])), (vh - Y0) / (im.height * LINE[level.z])); q.drawImage(im, (vw - im.width * k) / 2, Y0 + S * .12 - im.height * (1 - LINE[level.z]) * k, im.width * k, im.height * k); }
    if (!level.art) { for (const a of level.anchors) q.drawImage(img.stone, X(a[0]) - S * .27, Y(0) - S * .07, S * .54, S * .54 * img.stone.height / img.stone.width); return; }
    const t = img[level.art], k = S * 2.5 / t.width, E = 183; // 그림에서 절벽 옆면의 자리
    const cliff = (face, topY, dir) => { q.save(); q.translate(face, topY); q.scale(dir, 1); const wide = dir > 0 ? face : vw - face, tall = vh - topY;
      for (let x = 0, i = 0; x < wide; i++) { const sx = 12, sw = i ? 150 : t.width - 12, dw = sw * k, px = i ? x + dw : (E - 12) * k; for (let y = -30 * k, j = 0; y < tall; j++) { const sy = j ? 78 : 0, sh = j ? 104 : 182; q.save(); q.translate(-px, y); const fx = i % 2, fy = j % 2; if (fx) { q.translate(dw, 0); q.scale(-1, 1); } if (fy) { q.translate(0, sh * k); q.scale(1, -1); } q.drawImage(t, sx, sy, sw, sh, -.7, -.7, dw + 1.4, sh * k + 1.4); q.restore(); y += sh * k; } x += i ? dw : (E - 12) * k; }
      q.restore(); };
    const h = level.land[0][3], up = h > 0 ? 0 : S * .1; cliff(X(0), Y(h) - up, flip); if (level.land[1]) cliff(X(level.x1), Y(0) - up, -flip);
    if (h > 0) { q.fillStyle = '#3b3f4a'; q.beginPath(); q.roundRect(Math.min(X(-2.1), X(.02)), Y(.95), 2.12 * S, 1.05 * S, flip > 0 ? [S * .42, 0, 0, 0] : [0, S * .42, 0, 0]); q.fill(); q.fillStyle = '#6b6f78'; q.fillRect(Math.min(X(-2.1), X(.02)), Y(0) - S * .1, 2.12 * S, S * .2); }
  }

  let bars = [], past = [], phase = 'build', sim, acc = 0, last = 0, clock = 0, jig = 0, press = null, probe = { heat: [], ok: false }, weak = -1, bits = [], puffs = [], slow = 1, stop = 0, leaves = 0, told, saved, before = null, dots = [], cheerT = 0;
  const say = t => { tip.textContent = t; hint.hidden = !t; };
  function enter(l = level) { // 지은 다리는 기기에 남아 있어 새로고침해도 이어서 고친다
    level = l; map?.remove(); map = null; end?.remove(); end = null; bars = ctx.store.get('bridge-' + l.id, null) || []; if (!Array.isArray(bars) || spent(bars) > l.money + .01 || bars.some((b, i) => !l.mats.includes(b[4]) || refuse(l, bars.slice(0, i), b))) bars = [];
    past = []; weak = -1; before = ctx.store.get('fail-' + l.id, null); back.textContent = l.no + '단계'; for (const m in KIND) tools[m].style.display = l.mats.includes(m) ? '' : 'none';
    ask.hidden = !help[l.no]; pick(l.mats[0]); fit(); build(); say(l.tip); why.hidden = true; if (help[l.no] && ctx.store.get('help-' + l.id, 0) !== 'off') showHelp();
  }
  function build() { phase = 'build'; sim = null; bits = []; puffs = []; slow = 1; stop = 0; press = null; box.classList.remove('shake'); changed(true); }
  const edit = f => { past.push(copy(bars)); if (past.length > 200) past.shift(); f(); changed(); };
  function changed(keep) { // 바뀔 때마다 가만히 세워 두고 제 무게를 버티는지 재어, 처지는 모습을 그대로 보여 준다
    if (!keep) { if (weak >= 0) say(''); weak = -1; why.hidden = true; ctx.store.set('bridge-' + level.id, bars); }
    const on = linked(level, bars), m = new Map(); for (const a of level.anchors) m.set(key(...a), { x: a[0], y: a[1], land: 1 }); for (const b of [...level.base, ...bars]) for (const i of [0, 2]) { const k = key(b[i], b[i + 1]); if (!m.has(k)) m.set(k, { x: b[i], y: b[i + 1], own: !level.base.includes(b) }); } dots = [...m.values()];
    probe = { loose: bars.map(b => !on(b)), heat: [], ok: false }; const s = new Sim(level, bars, { quiet: true }); while (s.t < 1.4 && s.sag < .3) s.step(); probe.ok = s.sag < .2; if (probe.ok) { probe.sim = s; probe.heat = s.bars.map(b => b.now); }
    const n = level.money - spent(bars); left.textContent = Math.floor(n + .001); save.textContent = `${level.save} 남기면 ★`; save.classList.toggle('ok', n >= level.save - 1e-6); tools.undo.style.opacity = past.length ? 1 : .45;
    for (const k of level.mats) { const mx = level.max?.[k]; num[k].textContent = mx ? `${mx - count(bars, k)}개` : `1칸 ${MAT[k].cost}`; }
  }

  // 짓기: 이음매에서 원하는 곳으로 끌어 놓는다. 가까운 이음매에는 저절로 붙고, 막대 중간에 닿으면 거기에 이음매가 생긴다
  const near = (x, y, r, f = () => 1) => { let b = null, m = r; for (const d of dots) { if (!f(d)) continue; const e = Math.hypot(d.x - x, d.y - y); if (e < m) { m = e; b = d; } } return b; };
  const grab = () => Math.max(.3, 22 / S);
  const barAt = (x, y, r, f = () => 1) => { let best = null, m = r; bars.forEach((b, i) => { if (!f(b)) return; const l = len(b), ux = (b[2] - b[0]) / l, uy = (b[3] - b[1]) / l, t = clamp((x - b[0]) * ux + (y - b[1]) * uy, 0, l), px = b[0] + ux * t, py = b[1] + uy * t, d = Math.hypot(px - x, py - y); if (d < m) { m = d; best = { i, t, l, x: r2(px), y: r2(py) }; } }); return best; };
  const midway = (x, y, r) => { const h = barAt(x, y, r, b => b[4] !== 'rope'); return h && h.t > MIN && h.l - h.t > MIN ? h : null; };
  const cut = (list, h) => { const b = list[h.i]; return [...list.slice(0, h.i), [b[0], b[1], h.x, h.y, b[4]], [h.x, h.y, b[2], b[3], b[4]], ...list.slice(h.i + 1)]; };
  function aim() { // 지금 손가락이 가리키는 막대. 손가락에 가리지 않게 끝을 조금 위에 둔다
    const f = press.from, d = Math.hypot(press.px - press.sx, press.py - press.sy), up = press.touch ? Math.min(46, d * .45) : 0; let x = flip * (press.px - X0) / S, y = (Y0 - press.py + up) / S;
    const m = MAT[tool], rest = (level.money - spent(bars)) / m.cost, max = Math.min(m.max, rest); let L = Math.hypot(x - f.x, y - f.y), hit = near(x, y, grab() * .8, e => e !== f && (e.x !== f.x || e.y !== f.y) && Math.hypot(e.x - f.x, e.y - f.y) <= max + .01), mid = null;
    if (hit) { x = hit.x; y = hit.y; } else { mid = midway(x, y, .16); if (mid && Math.hypot(mid.x - f.x, mid.y - f.y) <= max && Math.hypot(mid.x - f.x, mid.y - f.y) >= MIN && (!f.cut || f.cut.i !== mid.i)) { x = mid.x; y = mid.y; } else { mid = null; L = Math.hypot(x - f.x, y - f.y) || 1e-6; let a = Math.atan2(y - f.y, x - f.x); const q = Math.round(a / (Math.PI / 4)) * Math.PI / 4; if (Math.abs(a - q) < .07) a = q; L = Math.min(L, max); x = f.x + Math.cos(a) * L; y = f.y + Math.sin(a) * L; x = (x > f.x ? Math.floor : Math.ceil)(x * 20 + (x > f.x ? 1e-6 : -1e-6)) / 20; y = (y > f.y ? Math.floor : Math.ceil)(y * 20 + (y > f.y ? 1e-6 : -1e-6)) / 20; if (Math.abs(x - f.x) < .026) x = f.x; if (Math.abs(y - f.y) < .026) y = f.y; } }
    let base = bars; if (mid) base = cut(base, mid); if (f.cut) { const h = midway(f.x, f.y, .05); if (h) base = cut(base, h); }
    const b = [f.x, f.y, r2(x), r2(y), tool], bad = rest < MIN ? 'money' : refuse(level, base, b); return { b, bad, base, far: L };
  }
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, world = (x, y) => [flip * (x - X0) / S, (Y0 - y) / S];
  const wipe = (x, y) => { const h = barAt(x, y, Math.max(.16, 14 / S)); if (h) { edit(() => bars.splice(h.i, 1)); tone(240, 0, .1, 'triangle', .15, 140); jig = Math.min(1.4, jig + .5); } };
  cv.onpointerdown = e => { if (map || end || card) return; e.preventDefault(); if (phase === 'crash') { if (stop > .8) retry(); return; } if (phase !== 'build' || press) return;
    const [x, y] = at(e), [a, b] = world(x, y); try { cv.setPointerCapture(e.pointerId); } catch {} press = { id: e.pointerId, px: x, py: y, sx: x, sy: y, touch: e.pointerType !== 'mouse', from: null };
    if (tool === 'erase') return wipe(a, b);
    if (tool === 'move') { const d = near(a, b, grab() * 1.3, d => d.own && !d.land); if (d) { press.node = d; past.push(copy(bars)); } else say('직접 만든 이음매만 옮길 수 있어요'); return; }
    press.from = near(a, b, grab() * 1.25); if (!press.from) { const h = midway(a, b, grab()); if (h) press.from = { x: h.x, y: h.y, cut: h }; else say('동그란 이음매에서 끌어 주세요'); } };
  cv.onpointermove = e => { if (!press || press.id !== e.pointerId) return; const [x, y] = at(e);
    if (tool === 'erase') { const n = Math.ceil(Math.hypot(x - press.px, y - press.py) / 10) || 1; for (let i = 1; i <= n; i++) wipe(...world(press.px + (x - press.px) * i / n, press.py + (y - press.py) * i / n)); }
    press.px = x; press.py = y; if (press.node) shift(); };
  function shift() { // 이음매 옮기기: 붙은 막대가 모두 놓을 수 있는 자리일 때만 따라온다
    const d = press.node, [a, b] = world(press.px, press.py - (press.touch ? Math.min(40, Math.hypot(press.px - press.sx, press.py - press.sy) * .4) : 0)), x = Math.round(a * 20) / 20, y = Math.round(b * 20) / 20; if (x === d.x && y === d.y || dots.some(e => e !== d && Math.hypot(e.x - x, e.y - y) < .2)) return;
    const k = key(d.x, d.y), next = bars.map(e => { const c = [...e]; for (const i of [0, 2]) if (key(c[i], c[i + 1]) === k) { c[i] = x; c[i + 1] = y; } return c; }), mine = (e, i) => e.some((v, j) => v !== bars[i][j]);
    if (spent(next) > level.money + 1e-6 || next.some((e, i) => mine(e, i) && refuse(level.max ? { ...level, max: null } : level, next.filter((_, j) => j !== i), e))) return; bars = next; d.x = x; d.y = y; press.moved = 1; }
  const lift = e => { if (!press || e.pointerId !== press.id) return; const p = press;
    if (p.node) { press = null; if (!p.moved) past.pop(); changed(); return; }
    if (p.from && MAT[tool] && Math.hypot(p.px - p.sx, p.py - p.sy) > 14 && e.type === 'pointerup') { const t = aim(); press = null; if (t.bad) { say(t.bad === 'count' ? `${TITLE[tool]}은 ${level.max[tool]}개까지예요` : NO[t.bad] || ''); tone(150, 0, .12, 'square', .06); } else { edit(() => { bars = [...t.base, t.b]; }); jig = 1; tone(330 + t.b[3] * 60, 0, .09, 'triangle', .2); say(''); } }
    press = null; };
  cv.onpointerup = cv.onpointercancel = cv.onlostpointercapture = lift; cv.oncontextmenu = e => e.preventDefault();

  // 출발
  function begin() { if (map || end || card || phase !== 'build' || press) return; phase = 'run'; weak = -1; why.hidden = true; say(''); sim = new Sim(level, bars); acc = 0; told = 0; saved = false; slow = 1; stop = 0; jig = 0; bits = []; puffs = []; cheerT = 0; box.classList.add('shake'); tone(220, 0, .25, 'triangle', .2, 330); }
  function retry() { if (phase !== 'crash') return; build(); say(weak >= 0 ? '동그라미 친 막대가 가장 먼저 부러졌어요' : ''); }
  const spark = (n, x, y, w, life, o = {}) => puffs.push({ n, x, y, w, life, max: life, vx: 0, vy: 0, a: 0, ...o });
  function events() {
    for (const e of sim.ev.splice(0)) {
      if (e[0] === 'break') { const b = e[1], A = sim.N[b.a], B = sim.N[b.c], a = Math.atan2(B.y - A.y, B.x - A.x), x = (A.x + B.x) / 2, y = (A.y + B.y) / 2; tone(190, 0, .22, 'sawtooth', .2, 60); for (const s of [-1, 1]) bits.push({ t: b.type, L: b.L, x: x + Math.cos(a) * s * b.L / 4, y: y + Math.sin(a) * s * b.L / 4, a, va: -s * 2.2, vx: clamp((A.vx + B.vx) / 2, -2, 2) * .5 + s * .4, vy: clamp((A.vy + B.vy) / 2, -3, 1) * .6 + .6, s }); if (!told) { told = 1; slow = .25; } }
      if (e[0] === 'fail') tone(120, 0, .6, 'sawtooth', .22, 40);
      if (e[0] === 'splash') { if (level.sea != null) spark('splash', e[1], level.sea + .5, 1.9, .8); else spark('dust', e[1], e[2] + .1, .4, .8, { vy: .5 }); tone(90, 0, .35, 'sine', .3, 45); }
      if (e[0] === 'dust') { if (level.sea == null) spark('dust', e[1], e[2] + .1, .2, .6, { vx: (Math.random() - .5) * 2, vy: .5 }); else if (Math.random() < .4) spark('splash', e[1], level.sea + .2, .8, .6); }
      if (e[0] === 'pass') { [523, 659, 784].forEach((f, i) => tone(f, i * .1, .18)); say(level.goal ? '버텼어요! 물을 가득 채워 볼게요' : level.loads[1].who ? '버텼어요! 무거운 몬스터가 와요' : '건넜어요! 더 무거운 트럭이 와요'); cheerT = 1.6; }
    }
  }
  const because = () => { const f = sim.first; if (bars.length && !slant(bars) && !count(bars, 'rope')) return '네모만 있어서 찌그러졌어요. 비스듬한 막대로 세모를 만드세요'; if (!bars.length) return '길만으로는 버틸 수 없어요. 막대로 받쳐 주세요';
    return sim.fail === 'steep' && !f ? `길이 너무 기울어 ${level.loads[0].who ? '몬스터가' : '차가'} 미끄러졌어요. 처진 곳을 받쳐 주세요` : !f ? level.goal ? '세모가 모자라 옆으로 쓰러졌어요' : '길이 꺾여 내려앉았어요. 세모로 받쳐 주세요' : f.type === 'road' ? '길이 먼저 부러졌어요. 막대를 더해 힘을 나누세요' : f.type === 'rope' ? '줄이 먼저 끊어졌어요. 줄을 더 세우거나 밑에서 받쳐 주세요' : f.push ? f.L > 1.3 ? '긴 막대가 눌려 꺾였어요. 더 짧게 나누어 보세요' : '막대가 눌려 꺾였어요. 옆에 세모를 더해 힘을 나누세요' : '막대가 당겨져 끊어졌어요. 구조를 더 두껍게 지어 보세요'; };
  function verdict() { const r = score(level, bars, sim); weak = sim.first?.i ?? -1; record(r); if (sim.pass) return; phase = 'crash'; whyText.textContent = because(); why.hidden = false; say(''); }
  // 생활기록부 자료는 실제로 한 일만: 성공한 다리에 쓴 방법과, 실패한 다리에서 바꾼 것
  const about = d => `나무 ${count(d, 'wood')}개, 쇠 ${count(d, 'steel')}개, 줄 ${count(d, 'rope')}개(비스듬한 막대 ${slant(d)}개), 쓴 돈 ${Math.ceil(spent(d) - .001)}`;
  const way = d => [level.clear && '아래를 비우고 길 위쪽에 구조를 세움', slant(d) && `비스듬한 부재 ${slant(d)}개로 힘을 나눔`, count(d, 'rope') && `줄 ${count(d, 'rope')}개의 당기는 힘으로 지탱함`, count(d, 'steel') && `단단한 쇠 부재 ${count(d, 'steel')}개를 섞어 씀`].filter(Boolean).join(', ');
  function change(d, b) { if (!b) return ''; const c = [], n = (k, x, y) => x !== y && c.push(`${k}를 ${x}개에서 ${y}개로 ${y > x ? '늘림' : '줄임'}`); n('비스듬한 부재', slant(b), slant(d)); n('당기는 줄의 수', count(b, 'rope'), count(d, 'rope')); n('쇠 부재', count(b, 'steel'), count(d, 'steel')); const m = a => Math.max(0, ...a.filter(e => e[4] !== 'rope').map(len)); if (m(b) - m(d) > .25) c.push('긴 부재를 짧게 나눔'); if (!c.length && JSON.stringify(b) !== JSON.stringify(d)) c.push('부재의 자리와 모양을 바꿈'); return c.join(', '); }
  function record(r) {
    if (saved || ctx.replay) return; saved = true; const won = r[0], st = r[0] + r[1] + r[2], n = (ctx.data.stages[level.id]?.c || 0) + 1, did = ctx.store.get('did', {});
    if (won) { if (!did[level.id] || st > did[level.id].st) did[level.id] = { st, t: way(bars), c: change(bars, before) }; ctx.store.set('did', did); } else { before = copy(bars); ctx.store.set('fail-' + level.id, before); }
    // 서버는 마지막에 받은 정리 글만 남기므로, 해 본 단계를 모두 다시 보낸다
    const line = (l, c, ok) => [l.no + '단계', ok ? '해결' : '미해결', c + '번', l.problem, l.force, ok ? did[l.id]?.t || '' : '', '', '', ok ? did[l.id]?.c || '' : '', ''].join(' | ');
    const facts = ALL.filter(l => l === level || ctx.data.stages[l.id]?.c).map(l => { const x = ctx.data.stages[l.id]; return l === level ? line(l, n, won || x?.ok) : line(l, x.c, x.ok); });
    ctx.record({ s: level.id, r: won ? 'win' : 'fail', st, sc: POINTS[st], d: Math.round(clock), l: leaves, sh: about(bars) + (won ? sim.calm ? ', 1.5배 무게까지 버팀' : ', 1.5배 무게에 무너짐' : ', 무너짐') }, {}, facts); leaves = 0; clock = 0;
  }

  function openMap() {
    closeHelp(); ask.hidden = true; press = null; if (phase !== 'build') build(); map?.remove(); end?.remove(); end = null;
    const info = l => ctx.data.stages[l?.id] || { b: 0, sc: 0, c: 0 }, all = Array.from({ length: 25 }, (_, i) => ALL.find(l => l.no === i + 1));
    const next = ALL.find(l => !info(l).ok), sum = ALL.reduce((a, l) => a + info(l).b, 0), total = ALL.reduce((a, l) => a + info(l).sc, 0), out = el('button', '', '← 나가기'); out.onclick = () => ctx.exit();
    const cards = all.map((l, i) => { const k = ALL.indexOf(l), lock = !l || (!ctx.teacher && k > 0 && !info(ALL[k - 1]).ok), x = info(l), c = el('button', `k${i / 5 | 0} ${lock ? 'lock' : l === next ? 'next' : ''}`, el('b', '', String(i + 1)));
      if (lock) c.append(el('i', 'key')); else { c.append(el('span', 'st', el('u', '', '★'.repeat(x.b)), '★'.repeat(3 - x.b))); if (x.c) c.append(el('strong', '', `${x.sc}점`), el('small', '', `${x.c}번 도전`)); else c.append(el('small', '', l === next ? '시작' : '도전 전')); c.onclick = () => enter(l); }
      c.disabled = lock; c.setAttribute('aria-label', (i + 1) + '단계' + (lock ? ' 잠김' : '')); return c; });
    map = el('div', 'map', el('header', '', out, el('b', '', '다리 건설'), el('span', '', `★ ${sum} / 75 · 총 ${Math.min(1000, total)}점`)), el('div', 'cards', ...cards)); box.append(map);
  }
  function finish() {
    const r = score(level, bars, sim), n = r[0] + r[1] + r[2], row = el('div', 'stars'); for (let i = 0; i < n; i++) row.append(el('i', '', '★')); row.append('★'.repeat(3 - n));
    const next = ALL[ALL.indexOf(level) + 1], out = el('button', '', '단계 고르기'), again = el('button', next ? '' : 'main', '더 고치기'), ahead = next && el('button', 'main', '다음');
    out.onclick = () => openMap(); again.onclick = () => { end.remove(); end = null; const w = weak; build(); weak = r[2] ? -1 : w; say(r[2] ? '' : weak >= 0 ? '동그라미 친 막대가 가장 먼저 부러졌어요' : '무거운 손님까지 버티게 고쳐 보세요'); }; if (ahead) ahead.onclick = () => enter(next);
    const miss = [!r[1] && `돈을 ${level.save} 남기면 별 하나 더`, !r[2] && '무거운 손님까지 버티면 별 하나 더'].filter(Boolean).join(' · ');
    end = el('div', 'end', row, el('h2', '', n === 3 ? '완벽해요!' : '버텼어요!'), el('p', '', `${POINTS[n]}점`), ...(miss ? [el('small', '', miss)] : []), el('div', 'btns', out, again, ...(ahead ? [ahead] : []))); box.append(end);
  }

  function stamp(n, x, y, w, a = 0, alpha = 1, dir = 1) { const i = img[n], h = w * i.height / i.width; g.save(); g.globalAlpha *= alpha; g.translate(x, y); g.rotate(a); if (dir < 0) g.scale(-1, 1); g.drawImage(i, -w / 2, -h / 2, w, h); g.restore(); }
  // 막대: 양 끝은 그대로 두고 가운데만 늘인다(줄은 무늬를 되풀이). 힘을 많이 받으면 붉어진다
  const ART = { wood: ['bar', 20], steel: ['steel', 30], road: ['deck', 12], rope: ['rope', 50] }, hot = new Map();
  const tint = (name, k) => { const id = name + k; if (!hot.has(id)) { const i = img[name], c = el('canvas'); c.width = i.width; c.height = i.height; const q = c.getContext('2d'); q.drawImage(i, 0, 0); if (k) { q.globalCompositeOperation = 'source-atop'; q.fillStyle = k < 0 ? 'rgba(220,40,30,.55)' : `rgba(226,52,36,${k * .085})`; q.fillRect(0, 0, c.width, c.height); } hot.set(id, c); } return hot.get(id); };
  function beam(type, a, b, heat = 0, alpha = 1, bad = 0) { const [n, e] = ART[type], im = tint(n, bad ? -1 : Math.round(clamp((heat - .4) / .55, 0, 1) * 8)), l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = S * THICK[type], k = t / im.height, w = e * k, over = type === 'wood' || type === 'steel' ? t * .35 : 0, L = l + over * 2;
    g.save(); g.globalAlpha *= alpha; g.translate(a[0], a[1]); let r = Math.atan2(b[1] - a[1], b[0] - a[0]); g.rotate(r); if (Math.cos(r) < 0) { g.translate(l, 0); g.rotate(Math.PI); } g.translate(-over, -t / 2);
    if (type === 'rope') { const m = im.width - 2 * e, mw = m * k; for (let x = w; x < L - w - .5; x += mw) { const q = Math.min(mw, L - w - x); g.drawImage(im, e, 0, m * q / mw, im.height, x - .4, 0, q + .8, t); } if (L > w * 2) { g.drawImage(im, 0, 0, e, im.height, 0, 0, w, t); g.drawImage(im, im.width - e, 0, e, im.height, L - w, 0, w, t); } }
    else { g.drawImage(im, 0, 0, e, im.height, 0, 0, w, t); g.drawImage(im, e, 0, im.width - 2 * e, im.height, w - .5, 0, L - 2 * w + 1, t); g.drawImage(im, im.width - e, 0, e, im.height, L - w, 0, w, t); } g.restore(); }
  const ring = (x, y, r, c, w = 3.5) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };

  function car(q, w, T, i) { // 바퀴 자리로 차의 기울기를 정한다
    const up = S * THICK.road / 2;
    if (q.who) { q.who.forEach((n, j) => { const p = w[j], moving = phase === 'run' && Math.abs(p.vx) > .1, bad = sim?.fail, happy = sim?.pass && !bad, face = bad ? 'scared' : n === 'fat' ? 'fat' : moving ? 'walk' : happy || n === 'cheer' && !sim ? 'cheer' : n === 'walk' ? 'sit' : 'sit', im = img[face], h = S * ({ fat: .82, sit: .58 }[face] || .66), hop = moving ? Math.abs(Math.sin(T * 9 + j)) * S * .05 : happy ? Math.abs(Math.sin(T * 7 + j)) * S * .07 : 0; stamp(face, X(p.x), Y(p.y) - up - h / 2 - hop, h * im.width / im.height, 0, 1, flip); }); return; }
    const a = w[0], b = w.at(-1), im = img[q.img], W = q.w * S, H = W * im.height / im.width, r = Math.atan2(Y(a.y) - Y(b.y), X(a.x) - X(b.x)) + (flip < 0 ? Math.PI : 0), shake = phase === 'run' && !sim?.fail ? Math.sin(T * 30) * .6 : 0; g.save(); g.translate((X(a.x) + X(b.x)) / 2, (Y(a.y) + Y(b.y)) / 2 - up + shake); g.rotate(r); if (flip < 0) g.scale(-1, 1); g.drawImage(im, -W / 2, -H + 2, W, H); g.restore(); }

  function draw(now) {
    const T = now / 1000, q = phase !== 'build' && sim; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(scene, 0, 0); g.setTransform(ratio, 0, 0, ratio, 0, 0);
    const wob = jig * Math.sin(T * 24) * .03, ps = probe.ok && probe.sim;
    const pos = (x, y) => { const s = q || ps, i = s ? s.id[key(x, y)] : null, n = i != null && s.N[i]; return q && n ? P(n.x, n.y) : n ? P(n.x, n.y + (n.fix ? 0 : wob)) : P(x, y); };
    // 배와 물. 짓는 동안 비워 둘 자리를 보여 준다
    if (level.sea != null) { const sea = Y(level.sea), w = S * 3.7, h = w * img.cargo.height / img.cargo.width, bx = q ? 4 + Math.sin(Math.min(1, sim.t / 9) * Math.PI * 2) * 1.4 : 4; stamp('cargo', X(bx), sea - h / 2 + S * .16 + Math.sin(T * 1.6) * 2, w, Math.sin(T * 1.1) * .008, 1, flip); const a = Math.min(X(0), X(level.x1)), W = level.x1 * S; g.save(); g.beginPath(); g.rect(a, 0, W, vh); g.clip(); const tw = S * 1.5, th = tw * img.wave.height / img.wave.width, off = Math.sin(T * .5) * S * .2; g.fillStyle = '#5ba6cb'; g.fillRect(a, sea + th * .6, W, vh); for (let x = a - tw * 2 + off, i = 0; x < a + W + tw; x += tw, i++) { g.save(); g.translate(x + tw / 2, sea); if (i % 2) g.scale(-1, 1); g.drawImage(img.wave, -tw / 2 - .5, -th * .12, tw + 1, th); g.restore(); } g.restore(); }
    if (level.clear && !q) for (const [a, , c, d] of level.clear) { const l = Math.min(X(a), X(c)), on = press?.from; g.setLineDash([9, 8]); g.strokeStyle = on ? '#3a5375' : '#3a537588'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(l, Y(level.sea)); g.lineTo(l, Y(d)); g.lineTo(l + (c - a) * S, Y(d)); g.lineTo(l + (c - a) * S, Y(level.sea)); g.stroke(); g.setLineDash([]); }
    // 바람: 옆에서 미는 힘이 있다는 표시
    if (level.wind && q && sim.put > .1) { g.strokeStyle = '#ffffffb0'; g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const u = (T * .55 + i * .37) % 1.3 - .15, y = 3.9 - i * .62 + Math.sin(i * 9) * .2, x = -4 + u * 9; g.globalAlpha = .7 * Math.sin(clamp(u, 0, 1) * Math.PI); g.beginPath(); g.moveTo(X(x), Y(y)); g.quadraticCurveTo(X(x + .5), Y(y + .1), X(x + 1), Y(y)); g.stroke(); } g.globalAlpha = 1; }
    const order = { rope: 0, wood: 1, steel: 2 }, list = bars.map((b, i) => [b, i]).sort((a, b) => order[a[0][4]] - order[b[0][4]]);
    const one = (b, i, s) => { if (s?.dead) return; beam(b[4], pos(b[0], b[1]), pos(b[2], b[3]), s ? s.now : i >= 0 ? probe.heat[i] || 0 : 0, !q && i >= 0 && probe.loose[i] ? .55 : 1); };
    for (const [b, i] of list) one(b, i, q && sim.bars[i]); level.base.forEach((b, i) => one(b, -1, q && sim.base[i]));
    if (!q && weak >= 0 && bars[weak]) { const b = bars[weak], a = pos(b[0], b[1]), c = pos(b[2], b[3]); g.globalAlpha = .55 + Math.sin(T * 5) * .35; ring((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, S * .3, '#e2452f', 4); g.globalAlpha = 1; }
    for (const d of dots) { const p = pos(d.x, d.y); stamp('joint', ...p, S * .2); if (!q && d.land) ring(...p, S * .15 + (bars.length || press ? 0 : Math.sin(T * 4) * 2.5), '#f5a92e'); if (!q && tool === 'move' && d.own && !d.land) ring(...p, S * .15, '#4f8fd0'); }
    // 끄는 중인 막대
    if (press?.from && MAT[tool]) { const f = P(press.from.x, press.from.y), d = Math.hypot(press.px - press.sx, press.py - press.sy); ring(...f, S * .2, '#f5a92e', 4); if (d > 8) { const t = aim(), e = P(t.b[2], t.b[3]); g.globalAlpha = .28; g.setLineDash([5, 9]); ring(...f, Math.min(MAT[tool].max, (level.money - spent(bars)) / MAT[tool].cost) * S, '#3a5375', 2.5); g.setLineDash([]); g.globalAlpha = 1; beam(tool, f, e, 0, .8, t.bad); stamp('joint', ...e, S * .2); ring(...e, S * .17, t.bad ? '#e2452f' : near(t.b[2], t.b[3], .01) ? '#38a169' : '#f5a92e', 4); } }
    // 손님들
    if (level.goal) { const u = q ? clamp(sim.lt / 2, 0, 1) : 0, full = q ? sim.k > 0 ? clamp(sim.k > 1 ? 1 : sim.lt / 1.5, 0, 1) : 0 : 0, hover = q && (sim.k > 0 || u > .25) ? 0 : (q ? 1 - u * 4 : 1) * (S * .35 + Math.sin(T * 2) * 3); for (const [a, b] of [[0, 1], [2, 3]]) { const A = pos(...level.goal[a]), B = pos(...level.goal[b]), L = flip > 0 ? [A, B] : [B, A], w = S * 1.12 * (1 + full * .12), h = w * img.tank.height / img.tank.width; g.save(); g.translate((A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - hover); g.rotate(Math.atan2(L[1][1] - L[0][1], L[1][0] - L[0][0])); g.globalAlpha = q ? 1 : .8; g.drawImage(img.tank, -w / 2, -h - S * .05, w, h); g.restore(); } const f = q ? sim.fail ? 'sad' : sim.pass ? 'cheer' : 'worry' : 'sit', m = img[f], fw = S * .85; stamp(f, X(3.9), Y(0) + S * .06 - fw * m.height / m.width / 2, fw, 0, 1, flip); }
    else if (q) sim.cars.forEach((c, i) => car(c.q, c.w, T, i)); else { const l = level.loads[0], x = l.from ?? -1.3; car(l, l.axles.map(a => ({ x: x + a[0], y: 0, vx: 0 })), T, 0); }
    for (const b of bits) { const [n] = b.t === 'wood' ? ['bar2'] : b.t === 'rope' ? ['rope2'] : ART[b.t], im = img[n], w = b.L / 2 * S, t = S * THICK[b.t] * (b.t === 'rope' ? 1.6 : 1); g.save(); g.translate(X(b.x), Y(b.y)); g.rotate(-b.a * flip); g.drawImage(im, b.s * flip < 0 ? 0 : im.width / 2, 0, im.width / 2, im.height, -w / 2, -t / 2, w, t); g.restore(); }
    for (const p of puffs) { const a = clamp(p.life / p.max * 1.5, 0, 1); if (p.n === 'dust') { g.fillStyle = '#b79f83'; g.globalAlpha = a * .45; g.beginPath(); g.arc(X(p.x), Y(p.y), p.w * S * (1.6 - a * .8), 0, 7); g.fill(); g.globalAlpha = 1; } else stamp(p.n, X(p.x), Y(p.y), p.w * S * (1.15 - a * .3), 0, a); }
    const r = q ? [+!!sim.pass, +(sim.pass && level.money - spent(bars) >= level.save - 1e-6), +!!sim.calm] : [0, 0, 0]; [...hud.children].forEach((x, i) => x.classList.toggle('on', !!r[i]));
  }

  function frame(t) {
    if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(.05, last ? (t - last) / 1000 : 0); last = t; if (map) return; jig *= Math.exp(-dt * 4);
    if (!end && !card && phase !== 'crash') clock += dt;
    if (phase !== 'build' && !end) { slow = Math.min(1, slow + dt * .9); if (sim.fail || sim.done) stop += dt; if (!sim.done) { for (acc += dt * slow; acc >= DT; acc -= DT) sim.step(); events(); }
      for (const b of bits) { b.vy -= 9 * dt * slow; b.x += b.vx * dt * slow; b.y += b.vy * dt * slow; b.a += b.va * dt * slow; } bits = bits.filter(b => b.y > level.floor - 1.5);
      if (cheerT > 0 && (cheerT -= dt) <= 0) say(''); if (!saved && (sim.done || sim.fail && !sim.pass && stop > .7)) verdict();
      if (phase === 'run' && sim.done && stop > (sim.calm ? .8 : 2.4)) finish(); if (phase === 'crash' && stop > 4.2) retry(); }
    for (const p of puffs) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; } puffs = puffs.filter(p => p.life > 0); draw(t);
  }
  // 꼼수 막기: 시험 중에 화면을 내리면 멈춰서 살펴볼 수 없게 그 시험은 처음부터 다시 한다. 짓는 동안은 생각하는 시간이라 막지 않는다
  const hidden = () => { last = 0; if (!document.hidden) return; press = null; if (phase === 'run' && !sim.done) { leaves++; build(); say('화면을 벗어나 처음부터 다시 건너요'); } };
  document.addEventListener('visibilitychange', hidden);
  fit(); build(); openMap(); raf = requestAnimationFrame(frame);
  return { unmount() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', fit); document.removeEventListener('visibilitychange', hidden); try { ac?.close(); } catch {} },
    ...(ctx.test ? { peek: () => sim, set: d => edit(() => { bars = copy(d); }), at: (x, y) => P(x, y), state: () => ({ phase, level: level.no, end: !!end, map: !!map, card: !!card, bars: copy(bars), weak, S, money: level.money - spent(bars), tip: tip.textContent, why: why.hidden ? '' : whyText.textContent }) } : {}) };
}
