import { LEVELS } from './levels.js';
import { Sim, DT, R, ROPE } from './sim.js';
import { helpCard } from '../../shared/help.js';
import { scenes } from './help.js';
import { storyCard, finger } from '../../shared/story.js';
import { STORY } from './story.js';

const here = p => new URL(p, import.meta.url).href;
const NAMES = ['ship', 'ship-scared', 'ship-happy', 'ship-sad', 'ship-landed', 'dizzy', 'fire1', 'fire2', 'dust', 'boom', 'pad', 'pad2', 'padfly', 'flag', 'can', 'crate', 'guest', 'star', 'btn', 'btn2', 'vent', 'door', 'icicle', 'rock', 'iceb', 'soil0', 'soil1', 'soil2', 'soil3', 'sky0', 'sky1', 'sky2', 'sky3', 'bit1', 'bit2', 'bit3', 'bit4', 'bit5', 'bit6'];
const POINTS = [10, 16, 26, 40], EDGE = ['#56526c', '#8c3e28', '#6ea0b9', '#543e30'];
const WHY = { fast: '너무 빨리 내려왔어요. 닿기 전에 분사하세요', side: '옆으로 움직이며 닿아서 넘어졌어요', tilt: '기울어진 채 닿아서 넘어졌어요', rock: '바위에 부딪혔어요', meteor: '운석에 맞았어요', icicle: '고드름에 맞았어요' };
const STAR = 'M50 6c3 0 5 2 6 5l8 20 22 2c7 1 9 7 4 11L74 58l5 22c2 7-4 11-10 7L50 76 31 87c-6 4-12 0-10-7l5-22L10 44c-5-4-3-10 4-11l22-2 8-20c1-3 3-5 6-5z';
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const pic = n => { const i = el('img'); i.src = here(`img/${n}.webp`); i.alt = ''; i.draggable = false; return i; };
const css = (path, key) => new Promise(ok => { if (document.querySelector(`link[data-${key}]`)) return ok(); const l = el('link'); l.rel = 'stylesheet'; l.href = here(path); l.dataset[key] = 1; l.onload = l.onerror = ok; document.head.append(l); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export async function mount(root, ctx) {
  await css('../01/game.css', 'g1'); await css('game.css', 'g2');
  const img = {};
  await Promise.all(NAMES.map(n => new Promise(ok => { const i = img[n] = new Image(); i.onload = i.onerror = ok; i.src = here(`img/${n}.webp`); })));

  let level = LEVELS.find(l => !ctx.data.stages[l.id]?.ok) || LEVELS[0], map = null, end = null, dead = false, raf;
  const box = el('div', 'g1 g2'), cv = el('canvas'), g = cv.getContext('2d');
  const back = el('button', 'back'); back.onclick = () => openMap(); back.setAttribute('aria-label', '단계 고르기');

  // 소리: 기본은 끔
  let sound = ctx.store.get('sound', false), ac, engine;
  const tone = (f, at = 0, dur = .15, wave = 'triangle', vol = .15, to) => { if (!sound) return; try { ac ||= new AudioContext(); const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain();
    o.type = wave; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur); } catch {} };
  const roar = on => { if (!sound && !engine) return; try { ac ||= new AudioContext();
    if (!engine) { const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(), f = ac.createBiquadFilter(); engine = ac.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 420; engine.gain.value = 0; s.connect(f).connect(engine).connect(ac.destination); s.start(); }
    engine.gain.setTargetAtTime(on && sound ? .22 : 0, ac.currentTime, .04); } catch {} };
  const speaker = el('button', 'ico');
  const icon = () => { speaker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h3.5L12 5v14l-4.5-4H4z${sound ? 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`; speaker.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기'); };
  speaker.onclick = () => { sound = !sound; ctx.store.set('sound', sound); icon(); tone(660); }; icon();

  const hud = el('div', 'got'); for (let i = 0; i < 3; i++) { const x = el('i'); x.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${STAR}"/></svg>`; hud.append(x); }
  const gauge = el('u'), fuel = el('div', 'fuel', pic('can'), el('em', '', '연료'), el('div', '', gauge));
  const tip = el('span'), hint = el('div', 'hint', tip), whyText = el('span'), why = el('div', 'why', whyText);

  // 조작: 손가락마다 어느 단추를 누르는지 따로 기억해 기울이기와 분사를 함께 누를 수 있다. 손을 떼면 바로 멈춘다
  const held = new Map(), keys = new Set(), pads = {};
  const PADS = [['left', '왼쪽으로 기울이기'], ['right', '오른쪽으로 기울이기'], ['burn', '분사']];
  const press = k => keys.has(k) || [...held.values()].includes(k);
  const light = () => { for (const [k] of PADS) pads[k].classList.toggle('on', press(k)); };
  const release = () => { held.clear(); keys.clear(); light(); };
  for (const [k, name] of PADS) { const b = pads[k] = el('button', `pad ${k}`, pic(k)); b.setAttribute('aria-label', name);
    b.onpointerdown = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} held.set(e.pointerId, k); light(); begin(); };
    // 왼손 엄지를 떼지 않고 밀어서 좌우를 바꿀 수 있다
    b.onpointermove = e => { if (!held.has(e.pointerId) || k === 'burn') return; const a = pads.left.getBoundingClientRect(), c = pads.right.getBoundingClientRect(), to = e.clientX < (a.right + c.left) / 2 ? 'left' : 'right'; if (held.get(e.pointerId) !== to) { held.set(e.pointerId, to); light(); } };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = e => { held.delete(e.pointerId); light(); }; b.oncontextmenu = e => e.preventDefault(); }
  const KEY = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'burn', ' ': 'burn' };
  const down = e => { const k = KEY[e.key]; if (!k || map || end || card) return; e.preventDefault(); if (e.repeat) return; keys.add(k); light(); begin(); }, up = e => { keys.delete(KEY[e.key]); light(); };
  addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', release);
  // 그림 설명: 새로운 것이 처음 나오는 단계에서 한 번. 날다가 물음표를 누르면 처음부터 다시 해서 시간 벌기를 막는다
  const help = scenes(img), ask = el('button', 'ico q', '?'); let card = null; ask.setAttribute('aria-label', '설명 다시 보기'); ask.hidden = true;
  const closeHelp = () => { card?.remove(); card = null; };
  const showHelp = () => { closeHelp(); release(); card = helpCard(box, { ...help[level.no](), onClose: never => { if (never) ctx.store.set('help-' + level.id, 'off'); card = null; } }); };
  // 시작 장면: 단계를 처음 열 때 한 번. 날기 전에만 나오고, ? 에서 다시 볼 수 있다. 날다가 누르면 처음부터라 시간을 벌 수 없다
  let story = null; const hand = finger(box);
  const shut = () => { story?.card.close(); story = null; hand.hide(); box.classList.remove('telling'); thrust = false; light(); };
  const startStory = () => { shut(); closeHelp(); release(); restart(); const S = STORY[level.no]; story = { f: '', t: 0 }; box.classList.add('telling');
    story.card = storyCard(box, { scenes: S.map(([, text, small]) => ({ text, small })), onStep: k => { // 가리키는 것이 화면 위쪽인 장면(6·21단계 둘째)은 글 상자를 아래에 놓는다
      box.querySelector('.story').classList.toggle('low', k === 1 && (level.no === 6 || level.no === 21));
      sim = new Sim(level); thrust = false; hand.hide(); light(); story.f = S[k][0]; story.t = 0; }, onEnd: () => { ctx.store.set('intro-' + level.id, 1); shut(); restart(); } }); };
  const enterLevel = () => { restart(); if (!ctx.data.stages[level.id]?.ok && !ctx.store.get('intro-' + level.id, 0)) startStory(); };
  // 단추 시범: 불꽃만, 또는 기울인 뒤 불꽃
  function act() { const k = story.f; if (k !== 'burn' && k !== 'tilt') return; const t = story.t += DT, turn = k === 'tilt' && t > .7 && t < .95, fire = k === 'burn' ? t > .8 && t < 2 : t > 1.4 && t < 2.6, on = turn || k === 'tilt' && t < 1.1 ? 'right' : 'burn', r = pads[on].getBoundingClientRect(), b = box.getBoundingClientRect();
    sim.step(turn ? 1 : 0, fire); sim.ev.length = 0; thrust = fire; pads.right.classList.toggle('on', turn); pads.burn.classList.toggle('on', fire); hand.at(r.left - b.left + r.width / 2, r.top - b.top + r.height * .35, turn || fire); if (t > 3.4 || sim.dead) { sim = new Sim(level); story.t = 0; } }
  const spotOf = f => { const l = level, rect = d => [d.x + d.w / 2, d.y + d.h / 2], P = i => { const o = sim.pad(i); return [o.x, o.y]; }; return f === 'flag' ? P(goalPad()) : f === 'guest' ? P(l.pax[0][0]) : f === 'can' ? l.cans[0] : f === 'wind' ? rect(l.wind[0]) : f === 'crate' ? l.crate : f === 'drop' ? l.drop : f === 'btn' ? [l.btn[0].x, l.btn[0].y] : f === 'door' ? rect(l.doors[0]) : f === 'ice' ? rect(l.ice[0]) : f === 'icicle' ? l.icicles[0] : f === 'planet' ? [l.planets[0].x, l.planets[0].y] : f === 'meteor' ? sim.meteor(0) : f === 'flip' ? rect(l.flip[0]) : [sim.x, sim.y]; };
  const goalPad = () => { const a = level.pads.map((p, i) => i).filter(i => level.pads[i].goal); return a.find(i => !level.pads[i].star) ?? a[0]; };
  // 지금 할 일과 그 자리. 화면 밖에 있으면 가장자리에 화살표로 알려 준다
  function aim() { const s = sim, l = level, P = i => { const o = s.pad(i); return [o.x, o.y - 30]; };
    if (s.cr && s.cr.s !== 'done') return s.cr.s === 'hook' ? { p: l.drop, im: 'crate', t: l.btn ? '상자를 단추 위에 내려놓으세요' : '상자를 노란 자리에 내려놓으세요' } : { p: [s.cr.x, s.cr.y], im: 'crate', t: '상자에 가까이 가세요' };
    if (s.pax.includes(1)) return { p: P(goalPad()), im: 'flag', t: '손님을 깃발에 내려 주세요' }; const i = s.pax.indexOf(0); if (i >= 0) return { p: P(l.pax[i][0]), im: 'guest', t: '손님이 있는 곳에 내리세요' };
    const b = l.pads.findIndex(p => p.btn != null && !l.btn[p.btn].hold && !s.latch[p.btn]); if (b >= 0) return { p: P(b), im: 'btn', t: '단추에 내려 문을 여세요' }; return { p: P(goalPad()), im: 'flag', t: '깃발에 살살 내리세요' }; }
  ask.onclick = () => { if (map || end || crash) return; if (story) return; if (started) restart(); if (!help[level.no]) return startStory(); showHelp(); card.querySelector('label').remove(); card.querySelector('button').textContent = '닫기'; const a = el('button', 'again', '처음 장면 다시 보기'); a.onclick = e => { e.stopPropagation(); startStory(); }; card.querySelector('.help-foot').prepend(a); };
  box.append(cv, el('div', 'top', back, speaker, ask), fuel, hud, hint, why, ...PADS.map(([k]) => pads[k])); root.append(box);

  // 저사양 태블릿을 위해 픽셀 수는 1.5배까지만. 세로 1200이 화면에 다 들어오게 맞춘다
  let ratio = 1, base = 1, vw = 1, vh = 1;
  const fit = () => { vw = box.clientWidth || 1; vh = box.clientHeight || 1; ratio = Math.min(devicePixelRatio || 1, 1.5); cv.width = vw * ratio; cv.height = vh * ratio; base = vh / 1200; };
  const W = () => (level.size || [2000])[0], H = () => (level.size || [0, 1200])[1];
  addEventListener('resize', fit);

  let sim, started, acc = 0, last = 0, spent, leaves = 0, saved, track, ghost, land, bits, puffs, face, cam, shake, crash, endAt, warn, squash, frameNo, thrust = false, doors = [], dry = 0;

  // 땅은 단계가 시작될 때 한 번만 그려 두고 계속 쓴다. 부서진 자리도 여기에 그려 넣는다
  function ground() {
    const pad = 400, py = 200, c = el('canvas'); c.width = W() + pad * 2; c.height = H() + py * 2; const k = c.getContext('2d'); k.translate(pad, py);
    const line = (p, fill) => { k.beginPath(); p.forEach(([x, y], i) => i ? k.lineTo(x, y) : k.moveTo(x, y)); k.closePath(); fill(); };
    k.fillStyle = k.createPattern(img['soil' + level.z], 'repeat'); if (level.open) { k.fillRect(-pad, -py, c.width, c.height); k.globalCompositeOperation = 'destination-out'; line(level.open, () => k.fill()); }
    k.globalCompositeOperation = 'source-over'; k.fillStyle = k.createPattern(img['soil' + level.z], 'repeat');
    for (const r of level.rocks || []) line(r, () => k.fill());
    k.strokeStyle = EDGE[level.z]; k.lineWidth = 7; k.lineJoin = 'round'; if (level.open) line(level.open, () => k.stroke()); for (const r of level.rocks || []) line(r, () => k.stroke());
    for (const q of level.planets || []) if (!q.w) planet(k, q, 0);
    land = { c, k, pad, py }; for (const w of wrecks()) scar(w);
  }
  function planet(k, q, turn) { k.save(); k.translate(q.x, q.y); k.rotate(turn); k.beginPath(); k.arc(0, 0, q.r, 0, 7); k.fillStyle = k.createPattern(img.soil3, 'repeat'); k.fill(); k.strokeStyle = EDGE[3]; k.lineWidth = 7; k.stroke(); k.restore(); }
  // 내 잔해: 단계마다 최근 12번까지 남는다(이 기기에만)
  const wrecks = () => ctx.store.get('wreck-' + level.id, []);
  function scar({ x, y, p, hole }) {
    const { k } = land;
    if (hole) { k.save(); k.globalCompositeOperation = 'source-atop'; const q = k.createRadialGradient(x, y, 4, x, y, 62); q.addColorStop(0, '#2b2330b0'); q.addColorStop(.55, '#2b233066'); q.addColorStop(1, '#2b233000'); k.fillStyle = q; k.beginPath(); k.arc(x, y, 62, 0, 7); k.fill(); k.restore(); }
    for (const [n, bx, by, a] of p || []) stamp(k, 'bit' + n, bx, by, 34, a);
  }
  const stamp = (k, name, x, y, w, turn = 0, alpha = 1) => { const i = img[name], h = w * i.height / i.width; k.save(); k.globalAlpha *= alpha; k.translate(x, y); k.rotate(turn); k.drawImage(i, -w / 2, -h / 2, w, h); k.restore(); };

  function restart() {
    if (sim) save('quit'); if (crash) settle();
    end?.remove(); end = null; sim = new Sim(level); started = false; saved = false; spent = 0; track = []; ghost = ctx.store.get('ghost-' + level.id, null)?.t; bits = []; puffs = []; face = 'ship'; shake = 0; crash = null; endAt = 0; warn = 0; squash = 0; dry = 0; frameNo = 0; thrust = false; roar(false); release();
    back.textContent = level.no + '단계'; ask.hidden = false; why.hidden = true; fit(); ground(); cam = null;
    doors = (level.doors || []).map(() => 0); say(''); draw(0);
  }
  // 안내 줄: 날기 전에는 이 단계에서 할 일, 나는 동안에는 지금 할 일. 그때그때 나오는 말은 잠깐만 보인다
  let note = '', noteT = 0, shown = ''; const say = t => { note = t; noteT = performance.now(); showTip(); };
  const showTip = () => { const t = story || map || end || crash || endAt ? '' : note && performance.now() - noteT < 2200 ? note : started ? aim().t : level.tip + '|'; box.classList.toggle('idle', !started && !story && !map); if (t === shown) return; shown = t; hint.hidden = !t; tip.replaceChildren(t.replace('|', ''), ...(t.endsWith('|') ? [el('small', '', '아무 단추나 누르면 출발해요')] : [])); };
  function begin() {
    if (map || end || card || story) return;
    if (crash) { if (crash.t > .6) restart(); return; }
    if (!started) { started = true; say(''); acc = 0; }
  }
  const tried = () => ctx.data.stages[level.id]?.c || 0;
  function save(result) {
    if (saved || !started || spent < .5) return; saved = true;
    const won = result === 'win', st = won ? sim.got() : 0, n = tried() + 1;
    // 서버는 마지막에 받은 정리 글만 남기므로, 해 본 단계를 모두 다시 보낸다
    const line = (l, c, ok) => [l.no + '단계', ok ? '해결' : '미해결', c + '번', l.problem, l.force, ok ? l.how : '', '', '', '', '', '', ''].join(' | ');
    const facts = LEVELS.filter(l => l === level || ctx.data.stages[l.id]?.c).map(l => { const x = ctx.data.stages[l.id]; return l === level ? line(l, n, won || x?.ok) : line(l, x.c, x.ok); });
    ctx.record({ s: level.id, r: result, st, sc: won ? POINTS[st] : 0, d: Math.round(spent), l: leaves, sh: `분사 ${sim.used.toFixed(1)}초, 별 ${st}${sim.dead ? ', ' + (WHY[sim.dead] || '') : ''}` }, {}, facts); leaves = 0;
  }

  function openMap() {
    closeHelp(); shut(); ask.hidden = true;
    if (sim) save('quit'); if (crash) { settle(); crash = null; } // 부서지는 중에 단계를 고르면 멈춰 버리던 것
    started = false; release(); roar(false); map?.remove(); end?.remove(); end = null;
    const info = l => ctx.data.stages[l?.id] || { b: 0, sc: 0, c: 0 }, all = Array.from({ length: 25 }, (_, i) => LEVELS.find(l => l.no === i + 1));
    const next = LEVELS.find(l => !info(l).ok), sum = LEVELS.reduce((a, l) => a + info(l).b, 0), total = LEVELS.reduce((a, l) => a + info(l).sc, 0);
    const out = el('button', '', '← 나가기'); out.onclick = () => ctx.exit();
    const cards = all.map((l, i) => {
      const at = LEVELS.indexOf(l), lock = !l || (!ctx.teacher && at > 0 && !info(LEVELS[at - 1]).ok), x = info(l), card = el('button', `k${i / 5 | 0} ${lock ? 'lock' : l === next ? 'next' : ''}`, el('b', '', String(i + 1)));
      if (lock) card.append(el('i', 'key'));
      else { card.append(el('span', 'st', el('u', '', '★'.repeat(x.b)), '★'.repeat(3 - x.b))); if (x.c) card.append(el('strong', '', `${x.sc}점`), el('small', '', `${x.c}번 도전`)); else card.append(el('small', '', l === next ? '시작' : '도전 전')); card.onclick = () => { level = l; map.remove(); map = null; sim = null; enterLevel(); }; }
      card.disabled = lock; card.setAttribute('aria-label', (i + 1) + '단계' + (lock ? ' 잠김' : '')); return card;
    });
    map = el('div', 'map', el('header', '', out, el('b', '', '달 착륙'), el('span', '', `★ ${sum} / 75 · 총 ${Math.min(1000, total)}점`)), el('div', 'cards', ...cards)); box.append(map);
  }
  function finish() {
    const n = sim.got(), stars = el('div', 'stars'); for (let i = 0; i < n; i++) stars.append(el('i', '', '★')); stars.append('★'.repeat(3 - n));
    const next = LEVELS[LEVELS.indexOf(level) + 1], out = el('button', '', '단계 고르기'), again = el('button', next ? '' : 'main', '다시'), go = next && el('button', 'main', '다음');
    out.onclick = () => openMap(); again.onclick = () => restart(); if (go) go.onclick = () => { level = next; sim = null; enterLevel(); };
    end = el('div', 'end', stars, el('h2', '', '착륙 성공!'), el('p', '', `${POINTS[n]}점`), el('div', 'btns', out, again, ...(go ? [go] : []))); box.append(end); release();
  }

  // 부서질 때: 조각이 튀고 몬스터가 튕겨 나온다
  const puff = (n, x, y, w, life, o = {}) => puffs.push({ n, x, y, w, life, max: life, vx: 0, vy: 0, grow: 1, ...o });
  function explode() {
    crash = { t: 0, x: sim.x, y: sim.y }; roar(false); shake = 1; tone(140, 0, .5, 'sawtooth', .22, 40); tone(700, .12, .5, 'sine', .12, 180);
    puff('boom', sim.x, sim.y, 210, .55, { grow: 1.5 });
    for (let i = 1; i <= 6; i++) { const a = -Math.PI * (i - .5) / 6; bits.push({ n: i, x: sim.x + Math.cos(a) * 20, y: sim.y + Math.sin(a) * 20, vx: Math.cos(a) * 260 + sim.vx * .3, vy: Math.sin(a) * 260 - 60, a: 0, va: (i % 2 ? 1 : -1) * 6, w: 34 }); }
    bits.push({ n: 0, x: sim.x, y: sim.y - 20, vx: sim.x > W() / 2 ? -90 : 90, vy: -330, a: 0, va: 5, w: 74 });
    whyText.textContent = sim.fuel <= 0 ? '연료가 다 떨어졌어요' : WHY[sim.dead] || '부서졌어요'; why.hidden = false; save('fail');
  }
  function settle() { // 조각이 멈춘 자리를 기억해 다음 도전 때도 보이게
    const S = sim.solids(), hole = sim.hit(crash.x, crash.y, 60, S);
    for (const b of bits) for (let i = 0; b.n && !b.rest && i < 300; i++) { const [gx, gy] = sim.grav(b.x, b.y), m = Math.hypot(gx, gy) || 1; if (sim.hit(b.x + gx / m * 5, b.y + gy / m * 5, 11, S)) b.rest = true; else { b.x += gx / m * 5; b.y += gy / m * 5; } }
    if (level.planets?.some(q => q.w)) bits = bits.filter(b => level.planets.every(q => !q.w || Math.hypot(b.x - q.x, b.y - q.y) > q.r + 30));
    const p = bits.filter(b => b.n && b.rest).map(b => [b.n, Math.round(b.x), Math.round(b.y), +b.a.toFixed(2)]);
    ctx.store.set('wreck-' + level.id, [...wrecks(), { x: Math.round(crash.x + clamp(sim.vx, -1, 1) * 10), y: Math.round(crash.y + 42), p, hole }].slice(-12));
  }

  function tick() { // 1/60초
    frameNo++; if (story) return act();
    if (crash) { crash.t += DT; for (const b of bits) if (!b.rest) { const [gx, gy] = sim.grav(b.x, b.y), m = level.open ? 520 / (Math.hypot(gx, gy) || 1) : 2; b.vx += gx * m * DT; b.vy += gy * m * DT; const x = b.x + b.vx * DT, y = b.y + b.vy * DT, r = b.n ? 11 : 30;
      if (sim.hit(x, y, r, bits.S ||= sim.solids()) ) { if (Math.hypot(b.vx, b.vy) < 95) b.rest = true; b.vy *= -.38; b.vx *= .6; b.va *= .5; } else { b.x = x; b.y = y; b.a += b.va * DT; } }
      if (crash.t > 1.9 && !map) restart(); return; }
    if (!started || endAt) { if (endAt) endAt += DT; return; }
    spent += DT; const auto = ctx.test?.next?.(sim), fire = thrust = (auto ? auto[1] : press('burn')) && sim.fuel > 0; sim.step(auto ? auto[0] : (press('right') ? 1 : 0) - (press('left') ? 1 : 0), fire); roar(fire && sim.on < 0);
    if (frameNo % 6 === 1) track.push([Math.round(sim.x), Math.round(sim.y), +sim.a.toFixed(2)]);
    for (const e of sim.ev.splice(0)) {
      if (e[0] === 'star') { for (let i = 0; i < 6; i++) puff('star', e[1], e[2], 26, .5, { vx: Math.cos(i * 1.05) * 190, vy: Math.sin(i * 1.05) * 190, grow: .3 }); tone(880, 0, .12); tone(1175, .09, .2); }
      if (e[0] === 'land') { squash = 1; for (const s of [-1, 1]) puff('dust', e[1] + Math.cos(sim.a) * s * 40 + Math.sin(sim.a) * 14, e[2] + Math.sin(sim.a) * s * 40 - Math.cos(sim.a) * 14, 70, .6, { vx: Math.cos(sim.a) * s * 90, vy: Math.sin(sim.a) * s * 90, grow: 1.7 }); tone(150, 0, .16, 'sine', .25); const left = sim.pax.includes(1) ? '' : sim.todo(); if (level.pads[sim.on]?.goal && left) say(left === 'crate' ? '상자부터 옮기세요' : '손님부터 태우세요'); }
      if (e[0] === 'off') say(''); if (e[0] === 'board') { say('손님이 탔어요'); tone(660, 0, .1); tone(880, .1, .12); } if (e[0] === 'leave') tone(988, 0, .2);
      if (e[0] === 'hook') { say(''); tone(420, 0, .1, 'square', .08); } if (e[0] === 'drop') { puff('dust', e[1], e[2] + 14, 100, .6, { grow: 1.5 }); tone(330, 0, .15); tone(495, .12, .2); }
      if (e[0] === 'can') { tone(520, 0, .1); tone(780, .08, .14); for (let i = 0; i < 5; i++) puff('star', e[1], e[2], 18, .4, { vx: Math.cos(i * 1.26) * 150, vy: Math.sin(i * 1.26) * 150, grow: .3 }); }
      if (e[0] === 'btn') tone(260, 0, .12, 'square', .1);
      if (e[0] === 'drip' && frameNo % 6 === 0) puff('dust', e[1], e[2], 40, .5, { vy: -60, grow: 1.8 });
      if (e[0] === 'melt') { tone(1300, 0, .3, 'sine', .12, 500); for (let i = -2; i <= 2; i++) puff('dust', e[1] + i * 34, e[2], 70, .7, { vy: -50, grow: 1.7 }); }
      if (e[0] === 'crack') tone(1500, 0, .06, 'square', .05); if (e[0] === 'shatter') { tone(900, 0, .2, 'triangle', .14, 300); for (const s of [-1, 0, 1]) puff('icicle', e[1] + s * 20, e[2], 34, .5, { vx: s * 130, vy: -120, grow: .4 }); }
      if (e[0] === 'win') { endAt = DT; roar(false); [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .11, .22));
        const score = sim.got() * 1000 - spent, old = ctx.store.get('ghost-' + level.id, null); if (!old || score > old.v) ctx.store.set('ghost-' + level.id, { v: score, t: track }); save('win'); }
    }
    // 연료 없이 멈춰 있거나 떠다니기만 하면 기다리지 않고 끝낸다
    dry = sim.fuel > 0 ? 0 : dry + DT; if (sim.dead || !sim.win && dry && (sim.on >= 0 ? sim.rest > 2.6 : dry > 14)) return explode();
    // 땅 가까이에서 분사하면 먼지
    if (fire && frameNo % 5 === 0 && sim.on < 0) { const fx = sim.x - Math.sin(sim.a) * 120, fy = sim.y + Math.cos(sim.a) * 120; if (sim.hit(fx, fy, 6) && !(level.ice || []).some((d, i) => sim.ice[i] > 0 && fx > d.x - 20 && fx < d.x + d.w + 20 && fy > d.y - 20 && fy < d.y + d.h + 20)) puff('dust', fx, fy - 6, 34, .5, { vx: (Math.random() - .5) * 260, grow: 2 }); }
    if (sim.fuel < 2 && sim.fuel > 0 && sim.on < 0 && (warn -= DT) < 0) { warn = .5; tone(990, 0, .07, 'square', .06); }
  }

  // 가장 가까운 착륙장과 내릴 때 견딜 빠르기인지
  const near = () => { let b = null, m = 1e9; level.pads.forEach((p, i) => { const q = sim.pad(i), d = Math.hypot(q.x + Math.sin(q.n) * R - sim.x, q.y - Math.cos(q.n) * R - sim.y); if (d < m && i !== sim.on) { m = d; b = q; } }); return [b, m]; };
  const midX = (x, w) => w > W() ? W() / 2 : clamp(x, w / 2, W() - w / 2); // 화면이 더 넓으면(휴대폰) 가운데에 두고 양옆은 벽
  function draw(dt) {
    const s = sim, [np, nd] = near(), rel = np ? [s.vx - np.vx, s.vy - np.vy] : [s.vx, s.vy], fast = Math.hypot(...rel), nn = np?.n || 0, sink = rel[1] * Math.cos(nn) - rel[0] * Math.sin(nn), slip = Math.abs(rel[0] * Math.cos(nn) + rel[1] * Math.sin(nn)), lean = Math.abs(Math.atan2(Math.sin(s.a - nn), Math.cos(s.a - nn)));
    // 착륙장에 다가가면 화면이 서서히 커진다
    const zoom = story ? 1.25 : started && !crash && s.on < 0 && nd < 330 ? 1.32 : endAt ? 1.4 : 1, k0 = base * zoom; cam ||= { x: s.x, y: s.y, k: base }; const e = 1 - Math.exp(-dt * 3);
    cam.k += (k0 - cam.k) * e; const w = vw / cam.k, h = vh / cam.k, tx = midX(s.x + clamp(s.vx, -250, 250) * .5, w), ty = zoom > 1 || H() > 1300 ? clamp(s.y + 40 + (H() > 1300 ? clamp(s.vy, -300, 400) * .7 : 0), h / 2, H() + 170 - h / 2) : clamp(s.y + 40, h / 2, H() + 170 - h / 2); const f = story ? 1 - Math.exp(-dt * 3.5) : started ? 1 - Math.exp(-dt * 5) : 1, sp = story && spotOf(story.f);
    cam.x += ((sp ? midX(sp[0], w) : tx) - cam.x) * f; cam.y += ((sp ? clamp(sp[1] - h * .1, h / 2 - 170, H() + 170 - h / 2) : ty) - cam.y) * f; shake = Math.max(0, shake - dt * 2.4); const jx = shake * shake * (Math.random() - .5) * 40, jy = shake * shake * (Math.random() - .5) * 40;
    const X = midX(cam.x, w) - w / 2 + jx, Y = cam.y - h / 2 + jy, q = cam.k * ratio;
    g.setTransform(ratio, 0, 0, ratio, 0, 0); const sky = img['sky' + level.z], sk = Math.max(vw * 1.12 / sky.width, vh / sky.height); g.drawImage(sky, -(sky.width * sk - vw) * clamp(X / Math.max(1, W() - w), 0, 1), vh - sky.height * sk, sky.width * sk, sky.height * sk);
    g.setTransform(q, 0, 0, q, -X * q, -Y * q);
    const cx = clamp(X + land.pad, 0, land.c.width - 1), cy = clamp(Y + land.py, 0, land.c.height - 1), cw = Math.min(w, land.c.width - cx), ch = Math.min(h, land.c.height - cy); g.drawImage(land.c, cx, cy, cw, ch, cx - land.pad, cy - land.py, cw, ch);
    const T = performance.now() / 1000;
    for (const z of level.flip || []) { g.fillStyle = '#7a5ce033'; g.fillRect(z.x, z.y, z.w, z.h); g.strokeStyle = '#ffffff70'; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (let x = z.x + 100; x < z.x + z.w - 40; x += 210) for (let y = 0; y < z.h; y += 200) { const v = z.y + 30 + (y - T * 70 % 200 + 200) % (z.h - 60); g.moveTo(x - 20, v + 18); g.lineTo(x, v); g.lineTo(x + 20, v + 18); } g.stroke(); }
    for (const z of level.wind || []) { g.strokeStyle = '#ffffffb0'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); const up = !!z.ay, L = up ? z.h : z.w, C = up ? z.w : z.h; for (let i = 0; i < C / 44; i++) { const c = 22 + i * 44, d = (T * 330 + i * 977) % L, a = Math.min(90, L - d); const [x, y] = up ? [z.x + c, z.ay < 0 ? z.y + z.h - d : z.y + d] : [z.ax < 0 ? z.x + z.w - d : z.x + d, z.y + c]; g.moveTo(x, y); up ? g.lineTo(x, y + (z.ay < 0 ? -a : a)) : g.lineTo(x + (z.ax < 0 ? -a : a), y); } g.stroke(); }
    for (const q of level.planets || []) if (q.w) planet(g, q, q.w * s.t);
    for (const [x, y] of level.vents || []) stamp(g, 'vent', x, y - 50, 150);
    level.pads.forEach((p, i) => { const o = s.pad(i); g.save(); g.translate(o.x, o.y); g.rotate(o.n);
      if (p.btn != null) { const on = s.latch[p.btn], im = img[on ? 'btn2' : 'btn'], h = 122 * im.height / im.width; g.drawImage(im, -61, 4 - (on ? 14 : 22), 122, h); }
      else { const n = p.mv ? 'padfly' : p.w < 150 ? 'pad2' : 'pad', im = img[n], ph = p.w * im.height / im.width, pw = p.mv ? p.w * 1.25 : p.w; g.drawImage(im, -pw / 2, p.mv ? -ph * .08 : -2, pw, p.mv ? pw * im.height / im.width : ph);
        if (p.ice) { g.save(); g.beginPath(); g.roundRect(-p.w / 2 + 4, -7, p.w - 8, 15, 7); g.clip(); g.drawImage(img.iceb, -p.w / 2, -30, p.w, 60); g.restore(); } }
      if (p.goal) { g.globalAlpha = s.todo() ? .35 : 1; stamp(g, 'flag', p.w * .42, -38, 66); g.globalAlpha = 1; }
      // 별이 달린 위험한 착륙장: 여기에 내리면 별 하나 더
      if (p.star) stamp(g, 'star', 0, 22, 46 + Math.sin(T * 4) * 4);
      let k = 0; (level.pax || []).forEach(([from], j) => { if (from === i && s.pax[j] === 0) stamp(g, 'guest', -52, -38 - Math.abs(Math.sin(T * 5)) * 5, 62); else if (s.pax[j] === 2 && s.on === i) stamp(g, 'guest', -p.w / 2 - 6 - 40 * k++, -38 - Math.abs(Math.sin(T * 9 + j)) * 16, 62); });
      g.restore(); });
    (level.btn || []).forEach((b, i) => { if (b.hold) { const on = s.btnOn(i), im = img[on ? 'btn2' : 'btn'], h = 150 * im.height / im.width; g.drawImage(im, b.x - 75, b.y - h + 12, 150, h); } });
    (level.doors || []).forEach((d, i) => { const to = s.btnOn(d.b) ? 1 : 0; if (doors[i] === 1 - to && dt) tone(to ? 200 : 260, 0, .4, 'sawtooth', .07, to ? 320 : 150); doors[i] = to > doors[i] ? Math.min(1, doors[i] + dt * 2.5) : Math.max(to, doors[i] - dt * 2.5);
      const w = d.w * (1 - doors[i]); if (w < 4) return; const n = Math.max(1, Math.round(d.w / 74)), u = d.w / n; g.save(); g.beginPath(); g.rect(d.x, d.y - 4, d.w, d.h + 8); g.clip(); for (let k = 0; k < n; k++) { g.save(); g.translate(d.x + d.w - w + u * (k + .5), d.y + d.h / 2); g.rotate(Math.PI / 2); g.drawImage(img.door, -d.h / 2 - 2, -u / 2 - 1, d.h + 4, u + 2); g.restore(); } g.restore(); });
    (level.ice || []).forEach((d, i) => { const m = s.ice[i] / 1.2; if (m <= 0) return; g.save(); g.globalAlpha = .45 + m * .55; const tall = d.h > d.w, x = d.x + (tall ? d.w * (1 - m) * .3 : 0), y = d.y + (tall ? 0 : d.h * (1 - m) * .5), w = tall ? d.w * (.4 + m * .6) : d.w, h = tall ? d.h : d.h * (.5 + m * .5); g.beginPath(); g.roundRect(x, y, w, h, 10); g.clip(); for (let a = 0; a < w; a += 200) for (let b = 0; b < h; b += 200) g.drawImage(img.iceb, x + a, y + b, 200, 200); g.restore(); g.strokeStyle = '#5c9fc4'; g.lineWidth = 6; g.beginPath(); g.roundRect(x, y, w, h, 10); g.stroke(); });
    for (const q of s.icic) if (q.s < 3) { const j = q.s === 1 ? Math.sin(T * 90) * 4 : 0; g.save(); g.translate(q.x + j, q.y + 34); g.scale(1, -1); g.drawImage(img.icicle, -42, -46, 84, 92); g.restore(); }
    (level.meteors || []).forEach((m, i) => { const [x, y] = s.meteor(i); g.strokeStyle = '#ffffff38'; g.lineWidth = 4; g.setLineDash([4, 16]); g.lineCap = 'round'; g.beginPath(); if (m.orb) g.arc(m.x, m.y, m.orb, 0, 7); else { g.moveTo(m.x, m.y - m.dy); g.lineTo(m.x, m.y + m.dy); } g.stroke(); g.setLineDash([]); stamp(g, 'rock', x, y, m.r * 2 + 6, T * .6 * (i % 2 ? -1 : 1)); });
    (level.cans || []).forEach(([x, y, f], i) => { if (!s.cans[i]) stamp(g, 'can', x, y + Math.sin(T * 2.4 + i) * 5, f > 3 ? 74 : 48); });
    if (level.drop) { const [x, y, dw] = level.drop; if (!level.btn) { g.fillStyle = '#f7bd45'; g.beginPath(); g.roundRect(x - dw / 2, y - 3, dw, 13, 6); g.fill(); } if (s.cr.s !== 'done') stamp(g, 'crate', x, y - 50 + Math.sin(T * 3) * 5, 76, 0, .32); }
    level.stars.forEach(([x, y], i) => { if (!s.stars[i]) stamp(g, 'star', x, y + Math.sin(T * 2.6 + i) * 5, 62); });
    if (ghost && started && !endAt && !crash) { const n = spent * 10, a = ghost[Math.min(ghost.length - 1, n | 0)], b = ghost[Math.min(ghost.length - 1, (n | 0) + 1)], z = n % 1; ship('ship', a[0] + (b[0] - a[0]) * z, a[1] + (b[1] - a[1]) * z, a[2], .27); }
    if (s.cr) { const c = s.cr; if (c.s === 'hook') { g.strokeStyle = '#4a3b35'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(s.x - Math.sin(s.a) * 34, s.y + Math.cos(s.a) * 34); g.lineTo(c.x, c.y - 50); g.stroke(); } stamp(g, 'crate', c.x, c.y - 18, 76, c.s === 'hook' ? clamp((s.x - c.x) / ROPE, -.6, .6) : 0); }
    for (const p of puffs) { const t = 1 - p.life / p.max; stamp(g, p.n, p.x, p.y, p.w * (1 + (p.grow - 1) * t), 0, Math.min(1, p.life / p.max * 1.6)); }
    if (!crash) {
      const danger = s.on < 0 && started && nd < 420 && (sink > 118 || slip > 63 && nd < 200 || lean > .3 && nd < 130);
      face = endAt ? 'ship-happy' : s.on >= 0 ? 'ship-landed' : s.fuel < 2 ? 'ship-sad' : danger || fast > 330 ? 'ship-scared' : 'ship';
      if (thrust && s.on < 0) { const big = frameNo % 8 < 4, a = s.a, L = 52; g.save(); g.translate(s.x - Math.sin(a) * L, s.y + Math.cos(a) * L); g.rotate(a + Math.PI); const im = img[big ? 'fire2' : 'fire1'], fw = big ? 52 : 44, fh = fw * im.height / im.width * 1.25; g.drawImage(im, -fw / 2, -fh + 8, fw, fh); g.restore(); }
      const dance = endAt ? Math.sin(endAt * 13) * .13 : 0, hop = endAt ? Math.abs(Math.sin(endAt * 6.5)) * 16 : 0; ship(face, s.x, s.y - hop, s.a + dance, 1, 1 - squash * .16);
    }
    for (const b of bits) stamp(g, b.n ? 'bit' + b.n : 'dizzy', b.x, b.y, b.w, b.a);
    if (sp && !['ship', 'burn', 'tilt', 'wind', 'flip'].includes(story.f)) { g.strokeStyle = '#f5a92e'; g.lineWidth = 8; g.beginPath(); g.arc(sp[0], sp[1] - (story.f === 'flag' ? 20 : 0), 92 + Math.sin(T * 5) * 6, 0, 7); g.stroke(); }
    if (!story && !crash && !endAt) { const a = aim(), px = (a.p[0] - X) * cam.k, py = (a.p[1] - Y) * cam.k; if (px < 10 || px > vw - 10 || py < 10 || py > vh - 10) { const x = clamp(px, 46, vw - 46), y = clamp(py, 92, vh * .62), d = Math.atan2(py - y, px - x); g.setTransform(ratio, 0, 0, ratio, 0, 0); g.save(); g.translate(x, y); g.fillStyle = '#ffffffe8'; g.beginPath(); g.arc(0, 0, 25, 0, 7); g.fill(); g.rotate(d); g.fillStyle = '#f08c00'; const o = 27 + Math.sin(T * 5) * 2; g.beginPath(); g.moveTo(o + 13, 0); g.lineTo(o, -9); g.lineTo(o, 9); g.fill(); g.rotate(-d); stamp(g, a.im, 0, 0, a.im === 'flag' ? 27 : 34); g.restore(); } }
    const n = endAt ? s.got() : s.stars.filter(Boolean).length; [...hud.children].forEach((x, i) => x.classList.toggle('on', i < n)); const total = level.fuel + (level.cans || []).reduce((a, c) => a + c[2], 0); gauge.style.width = clamp(s.fuel / total * 100, 0, 100) + '%'; fuel.classList.toggle('low', s.fuel < 2);
  }
  const ship = (n, x, y, a, alpha = 1, sq = 1) => { const im = img[n], w = n === 'ship-landed' ? 124 : 118, h = w * im.height / im.width; g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(a); g.translate(0, R + 3); g.scale(2 - sq, sq); g.drawImage(im, -w / 2, -h, w, h); g.restore(); };

  function frame(t) {
    if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(.05, last ? (t - last) / 1000 : 0); last = t; if (map) return;
    for (acc += dt; acc >= DT; acc -= DT) tick();
    squash = Math.max(0, squash - dt * 5); for (const p of puffs) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; } puffs = puffs.filter(p => p.life > 0);
    if (endAt > 1.7 && !end) finish(); showTip(); draw(dt);
  }
  // 꼼수 막기: 날다가 화면을 내리면 멈춰서 생각할 시간을 벌 수 없게 그 도전은 처음부터 다시 한다
  const hidden = () => { if (!story) release(); last = 0; if (document.hidden && started && !crash && !endAt && !map) { leaves++; restart(); } };
  document.addEventListener('visibilitychange', hidden);
  restart(); openMap(); raf = requestAnimationFrame(frame);

  return { unmount() { save('quit'); dead = true; roar(false); cancelAnimationFrame(raf); removeEventListener('resize', fit); removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', release); document.removeEventListener('visibilitychange', hidden); try { ac?.close(); } catch {} },
    ...(ctx.test ? { peek: () => sim, begin, state: () => ({ started, crash: !!crash, endAt, end: !!end, level: level.no, story: story?.f, tip: hint.hidden ? '' : tip.innerText, ghost: !!ghost, wrecks: wrecks().length }) } : {}) };
}
