import { LEVELS } from './levels.js';
import { Sim, DT, R, ROPE } from './sim.js';

const here = p => new URL(p, import.meta.url).href;
const NAMES = ['ship', 'ship-scared', 'ship-happy', 'ship-sad', 'ship-landed', 'dizzy', 'fire1', 'fire2', 'dust', 'boom', 'pad', 'pad2', 'padfly', 'flag', 'can', 'crate', 'guest', 'star', 'soil0', 'soil1', 'sky0', 'sky1', 'bit1', 'bit2', 'bit3', 'bit4', 'bit5', 'bit6'];
const POINTS = [10, 16, 26, 40], EDGE = ['#56526c', '#8c3e28'];
const WHY = { fast: '너무 빨랐음', side: '옆으로 밀림', tilt: '기울어짐', rock: '바위에 부딪힘', meteor: '운석에 맞음', icicle: '고드름에 맞음' };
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
  const gauge = el('u'), fuel = el('div', 'fuel', pic('can'), el('div', '', gauge));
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
  const down = e => { const k = KEY[e.key]; if (!k || map || end) return; e.preventDefault(); if (e.repeat) return; keys.add(k); light(); begin(); }, up = e => { keys.delete(KEY[e.key]); light(); };
  addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', release);
  box.append(cv, el('div', 'top', back, speaker), fuel, hud, hint, why, ...PADS.map(([k]) => pads[k])); root.append(box);

  // 저사양 태블릿을 위해 픽셀 수는 1.5배까지만. 세로 1200이 화면에 다 들어오게 맞춘다
  let ratio = 1, base = 1, vw = 1, vh = 1;
  const fit = () => { vw = box.clientWidth || 1; vh = box.clientHeight || 1; ratio = Math.min(devicePixelRatio || 1, 1.5); cv.width = vw * ratio; cv.height = vh * ratio; base = vh / 1200; };
  const W = () => (level.size || [2000])[0], H = () => (level.size || [0, 1200])[1];
  addEventListener('resize', fit);

  let sim, started, acc = 0, last = 0, spent, leaves = 0, saved, track, ghost, land, bits, puffs, face, cam, shake, crash, endAt, warn, squash, frameNo, thrust = false;

  // 땅은 단계가 시작될 때 한 번만 그려 두고 계속 쓴다. 부서진 자리도 여기에 그려 넣는다
  function ground() {
    const pad = 400, py = 200, c = el('canvas'); c.width = W() + pad * 2; c.height = H() + py * 2; const k = c.getContext('2d'); k.translate(pad, py);
    const line = (p, fill) => { k.beginPath(); p.forEach(([x, y], i) => i ? k.lineTo(x, y) : k.moveTo(x, y)); k.closePath(); fill(); };
    k.fillStyle = k.createPattern(img['soil' + level.z], 'repeat'); k.fillRect(-pad, -py, c.width, c.height);
    k.globalCompositeOperation = 'destination-out'; line(level.open, () => k.fill());
    k.globalCompositeOperation = 'source-over'; k.fillStyle = k.createPattern(img['soil' + level.z], 'repeat');
    for (const r of level.rocks || []) line(r, () => k.fill());
    k.strokeStyle = EDGE[level.z]; k.lineWidth = 7; k.lineJoin = 'round'; line(level.open, () => k.stroke()); for (const r of level.rocks || []) line(r, () => k.stroke());
    land = { c, k, pad, py }; for (const w of wrecks()) scar(w);
  }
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
    end?.remove(); end = null; sim = new Sim(level); started = false; saved = false; spent = 0; track = []; ghost = ctx.store.get('ghost-' + level.id, null)?.t; bits = []; puffs = []; face = 'ship'; shake = 0; crash = null; endAt = 0; warn = 0; squash = 0; frameNo = 0; thrust = false; roar(false); release();
    back.textContent = level.no + '단계'; why.hidden = true; fit(); ground(); cam = null;
    say(sim.on >= 0 ? '분사를 눌러 출발' : level.crate ? '짐 가까이 내려가면 걸림' : '단추를 누르면 시작'); draw(0);
  }
  const say = t => { tip.textContent = t; hint.hidden = !t; };
  function begin() {
    if (map || end) return;
    if (crash) { if (crash.t > .6) restart(); return; }
    if (!started) { started = true; say(''); acc = 0; }
  }
  const tried = () => ctx.data.stages[level.id]?.c || 0;
  function save(result) {
    if (saved || !started || spent < .5) return; saved = true;
    const won = result === 'win', st = won ? sim.got() : 0, n = tried() + 1;
    const line = [level.no + '단계', won || ctx.data.stages[level.id]?.ok ? '해결' : '미해결', n + '번', level.problem, level.force, won ? level.how : '', '', '', '', '', '', ''].join(' | ');
    ctx.record({ s: level.id, r: result, st, sc: won ? POINTS[st] : 0, d: Math.round(spent), l: leaves, sh: `분사 ${sim.used.toFixed(1)}초, 별 ${st}${sim.dead ? ', ' + (WHY[sim.dead] || '') : ''}` }, {}, [line]); leaves = 0;
  }

  function openMap() {
    if (sim) save('quit'); started = false; release(); roar(false); map?.remove(); end?.remove(); end = null;
    const info = l => ctx.data.stages[l?.id] || { b: 0, sc: 0, c: 0 }, all = Array.from({ length: 25 }, (_, i) => LEVELS.find(l => l.no === i + 1));
    const next = LEVELS.find(l => !info(l).ok), sum = LEVELS.reduce((a, l) => a + info(l).b, 0), total = LEVELS.reduce((a, l) => a + info(l).sc, 0);
    const out = el('button', '', '← 나가기'); out.onclick = () => ctx.exit();
    const cards = all.map((l, i) => {
      const at = LEVELS.indexOf(l), lock = !l || (!ctx.teacher && at > 0 && !info(LEVELS[at - 1]).ok), x = info(l), card = el('button', `k${i / 5 | 0} ${lock ? 'lock' : l === next ? 'next' : ''}`, el('b', '', String(i + 1)));
      if (lock) card.append(el('i', 'key'));
      else { card.append(el('span', 'st', el('u', '', '★'.repeat(x.b)), '★'.repeat(3 - x.b))); if (x.c) card.append(el('strong', '', `${x.sc}점`), el('small', '', `${x.c}번 도전`)); else card.append(el('small', '', l === next ? '시작' : '도전 전')); card.onclick = () => { level = l; map.remove(); map = null; sim = null; restart(); }; }
      card.disabled = lock; card.setAttribute('aria-label', (i + 1) + '단계' + (lock ? ' 잠김' : '')); return card;
    });
    map = el('div', 'map', el('header', '', out, el('b', '', '달 착륙'), el('span', '', `★ ${sum} / 75 · 총 ${Math.min(1000, total)}점`)), el('div', 'cards', ...cards)); box.append(map);
  }
  function finish() {
    const n = sim.got(), stars = el('div', 'stars'); for (let i = 0; i < n; i++) stars.append(el('i', '', '★')); stars.append('★'.repeat(3 - n));
    const next = LEVELS[LEVELS.indexOf(level) + 1], out = el('button', '', '단계 고르기'), again = el('button', next ? '' : 'main', '다시'), go = next && el('button', 'main', '다음');
    out.onclick = () => openMap(); again.onclick = () => restart(); if (go) go.onclick = () => { level = next; sim = null; restart(); };
    end = el('div', 'end', stars, el('h2', '', '착륙 성공!'), el('p', '', `${POINTS[n]}점`), el('div', 'btns', out, again, ...(go ? [go] : []))); box.append(end); release();
  }

  // 부서질 때: 조각이 튀고 몬스터가 튕겨 나온다
  const puff = (n, x, y, w, life, o = {}) => puffs.push({ n, x, y, w, life, max: life, vx: 0, vy: 0, grow: 1, ...o });
  function explode() {
    crash = { t: 0, x: sim.x, y: sim.y }; roar(false); shake = 1; tone(140, 0, .5, 'sawtooth', .22, 40); tone(700, .12, .5, 'sine', .12, 180);
    puff('boom', sim.x, sim.y, 210, .55, { grow: 1.5 });
    for (let i = 1; i <= 6; i++) { const a = -Math.PI * (i - .5) / 6; bits.push({ n: i, x: sim.x + Math.cos(a) * 20, y: sim.y + Math.sin(a) * 20, vx: Math.cos(a) * 260 + sim.vx * .3, vy: Math.sin(a) * 260 - 60, a: 0, va: (i % 2 ? 1 : -1) * 6, w: 34 }); }
    bits.push({ n: 0, x: sim.x, y: sim.y - 20, vx: sim.x > W() / 2 ? -90 : 90, vy: -330, a: 0, va: 5, w: 74 });
    whyText.textContent = sim.fuel <= 0 ? '연료가 다 떨어짐' : WHY[sim.dead] || '부서짐'; why.hidden = false; save('fail');
  }
  function settle() { // 조각이 멈춘 자리를 기억해 다음 도전 때도 보이게
    const S = sim.solids(), hole = sim.hit(crash.x, crash.y, 60, S);
    for (const b of bits) for (let i = 0; b.n && !b.rest && i < 300; i++) { if (sim.hit(b.x, b.y + 5, 11, S)) b.rest = true; else b.y += 5; }
    const p = bits.filter(b => b.n && b.rest).map(b => [b.n, Math.round(b.x), Math.round(b.y), +b.a.toFixed(2)]);
    ctx.store.set('wreck-' + level.id, [...wrecks(), { x: Math.round(crash.x + clamp(sim.vx, -1, 1) * 10), y: Math.round(crash.y + 42), p, hole }].slice(-12));
  }

  function tick() { // 1/60초
    frameNo++;
    if (crash) { crash.t += DT; for (const b of bits) if (!b.rest) { b.vy += 520 * DT; const x = b.x + b.vx * DT, y = b.y + b.vy * DT, r = b.n ? 11 : 30;
      if (sim.hit(x, y, r, bits.S ||= sim.solids()) ) { if (Math.abs(b.vy) < 90) b.rest = true; b.vy *= -.38; b.vx *= .6; b.va *= .5; } else { b.x = x; b.y = y; b.a += b.va * DT; } }
      if (crash.t > 1.9 && !map) restart(); return; }
    if (!started || endAt) { if (endAt) endAt += DT; return; }
    spent += DT; const auto = ctx.test?.next?.(sim), fire = thrust = (auto ? auto[1] : press('burn')) && sim.fuel > 0; sim.step(auto ? auto[0] : (press('right') ? 1 : 0) - (press('left') ? 1 : 0), fire); roar(fire && sim.on < 0);
    if (frameNo % 6 === 1) track.push([Math.round(sim.x), Math.round(sim.y), +sim.a.toFixed(2)]);
    for (const e of sim.ev.splice(0)) {
      if (e[0] === 'star') { for (let i = 0; i < 6; i++) puff('star', e[1], e[2], 26, .5, { vx: Math.cos(i * 1.05) * 190, vy: Math.sin(i * 1.05) * 190, grow: .3 }); tone(880, 0, .12); tone(1175, .09, .2); }
      if (e[0] === 'land') { squash = 1; for (const s of [-1, 1]) puff('dust', e[1] + s * 40, e[2] - 14, 70, .6, { vx: s * 90, grow: 1.7 }); tone(150, 0, .16, 'sine', .25); const left = sim.pax.includes(1) ? '' : sim.todo(); if (level.pads[sim.on]?.goal && left) say(left === 'crate' ? '짐부터 옮기기' : '손님부터 태우기'); }
      if (e[0] === 'off') say(''); if (e[0] === 'board') { say('손님 탐'); tone(660, 0, .1); tone(880, .1, .12); } if (e[0] === 'leave') tone(988, 0, .2);
      if (e[0] === 'hook') { say(''); tone(420, 0, .1, 'square', .08); } if (e[0] === 'drop') { puff('dust', e[1], e[2] + 14, 100, .6, { grow: 1.5 }); tone(330, 0, .15); tone(495, .12, .2); }
      if (e[0] === 'win') { endAt = DT; roar(false); [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .11, .22));
        const score = sim.got() * 1000 - spent, old = ctx.store.get('ghost-' + level.id, null); if (!old || score > old.v) ctx.store.set('ghost-' + level.id, { v: score, t: track }); save('win'); }
    }
    if (sim.dead) return explode();
    // 땅 가까이에서 분사하면 먼지
    if (fire && frameNo % 5 === 0 && sim.on < 0) { const fx = sim.x - Math.sin(sim.a) * 120, fy = sim.y + Math.cos(sim.a) * 120; if (sim.hit(fx, fy, 6)) puff('dust', fx, fy - 6, 34, .5, { vx: (Math.random() - .5) * 260, grow: 2 }); }
    if (sim.fuel < 2 && sim.fuel > 0 && sim.on < 0 && (warn -= DT) < 0) { warn = .5; tone(990, 0, .07, 'square', .06); }
  }

  // 가장 가까운 착륙장과 내릴 때 견딜 빠르기인지
  const near = () => { let b = null, m = 1e9; level.pads.forEach((p, i) => { const q = sim.pad(i), d = Math.hypot(q.x - sim.x, q.y - R - sim.y); if (d < m && i !== sim.on) { m = d; b = q; } }); return [b, m]; };
  const midX = (x, w) => w > W() ? W() / 2 : clamp(x, w / 2, W() - w / 2); // 화면이 더 넓으면(휴대폰) 가운데에 두고 양옆은 벽
  function draw(dt) {
    const s = sim, [np, nd] = near(), rel = np ? [s.vx - np.vx, s.vy - np.vy] : [s.vx, s.vy], fast = Math.hypot(...rel);
    // 착륙장에 다가가면 화면이 서서히 커진다
    const zoom = started && !crash && s.on < 0 && nd < 330 ? 1.32 : endAt ? 1.4 : 1, k0 = base * zoom; cam ||= { x: s.x, y: s.y, k: base }; const e = 1 - Math.exp(-dt * 3);
    cam.k += (k0 - cam.k) * e; const w = vw / cam.k, h = vh / cam.k, tx = midX(s.x + clamp(s.vx, -250, 250) * .5, w), ty = zoom > 1 ? clamp(s.y + 40, h / 2, H() + 120 - h / 2) : clamp(s.y, h / 2, Math.max(h / 2, H() - h / 2)); const f = started ? 1 - Math.exp(-dt * 5) : 1;
    cam.x += (tx - cam.x) * f; cam.y += (ty - cam.y) * f; shake = Math.max(0, shake - dt * 2.4); const jx = shake * shake * (Math.random() - .5) * 40, jy = shake * shake * (Math.random() - .5) * 40;
    const X = midX(cam.x, w) - w / 2 + jx, Y = cam.y - h / 2 + jy, q = cam.k * ratio;
    g.setTransform(ratio, 0, 0, ratio, 0, 0); const sky = img['sky' + level.z], sk = Math.max(vw * 1.12 / sky.width, vh / sky.height); g.drawImage(sky, -(sky.width * sk - vw) * clamp(X / Math.max(1, W() - w), 0, 1), vh - sky.height * sk, sky.width * sk, sky.height * sk);
    g.setTransform(q, 0, 0, q, -X * q, -Y * q);
    const cx = clamp(X + land.pad, 0, land.c.width - 1), cy = clamp(Y + land.py, 0, land.c.height - 1), cw = Math.min(w, land.c.width - cx), ch = Math.min(h, land.c.height - cy); g.drawImage(land.c, cx, cy, cw, ch, cx - land.pad, cy - land.py, cw, ch);
    const T = performance.now() / 1000;
    level.pads.forEach((p, i) => { const o = s.pad(i), n = p.mv ? 'padfly' : p.w < 150 ? 'pad2' : 'pad', im = img[n], ph = p.w * im.height / im.width * (p.mv ? .8 : 1), pw = p.mv ? p.w * 1.25 : p.w; g.drawImage(im, o.x - pw / 2, o.y - (p.mv ? ph * .1 : 2), pw, p.mv ? pw * im.height / im.width : ph);
      if (p.goal) { const ok = !s.todo(); g.globalAlpha = ok ? 1 : .35; stamp(g, 'flag', o.x + p.w * .42, o.y - 38, 66); g.globalAlpha = 1; }
      // 별이 달린 위험한 착륙장: 여기에 내리면 별 하나 더
      if (p.star) stamp(g, 'star', o.x, o.y + 22, 46 + Math.sin(T * 4) * 4); });
    (level.pax || []).forEach(([from, to], i) => { const st = s.pax[i]; if (st === 1) return; if (st === 0) { const o = s.pad(from); stamp(g, 'guest', o.x - 52, o.y - 38 - Math.abs(Math.sin(T * 5)) * 5, 62); } else if (s.on >= 0) { const o = s.pad(s.on); stamp(g, 'guest', o.x - level.pads[s.on].w / 2 - 6, o.y - 38 - Math.abs(Math.sin(T * 9)) * 16, 62); } });
    if (level.drop) { const [x, y, dw] = level.drop; g.fillStyle = '#f7bd45'; g.beginPath(); g.roundRect(x - dw / 2, y - 3, dw, 13, 6); g.fill(); if (s.cr.s !== 'done') stamp(g, 'crate', x, y - 50 + Math.sin(T * 3) * 5, 76, 0, .32); }
    level.stars.forEach(([x, y], i) => { if (!s.stars[i]) stamp(g, 'star', x, y + Math.sin(T * 2.6 + i) * 5, 62); });
    if (ghost && started && !endAt && !crash) { const n = spent * 10, a = ghost[Math.min(ghost.length - 1, n | 0)], b = ghost[Math.min(ghost.length - 1, (n | 0) + 1)], z = n % 1; ship('ship', a[0] + (b[0] - a[0]) * z, a[1] + (b[1] - a[1]) * z, a[2], .27); }
    if (s.cr) { const c = s.cr; if (c.s === 'hook') { g.strokeStyle = '#4a3b35'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(s.x - Math.sin(s.a) * 34, s.y + Math.cos(s.a) * 34); g.lineTo(c.x, c.y - 50); g.stroke(); } stamp(g, 'crate', c.x, c.y - 18, 76, c.s === 'hook' ? clamp((s.x - c.x) / ROPE, -.6, .6) : 0); }
    for (const p of puffs) { const t = 1 - p.life / p.max; stamp(g, p.n, p.x, p.y, p.w * (1 + (p.grow - 1) * t), 0, Math.min(1, p.life / p.max * 1.6)); }
    if (!crash) {
      const danger = s.on < 0 && started && nd < 420 && (rel[1] > 118 || Math.abs(rel[0]) > 63 && nd < 200 || Math.abs(s.a) > .3 && nd < 130);
      face = endAt ? 'ship-happy' : s.on >= 0 ? 'ship-landed' : s.fuel < 2 ? 'ship-sad' : danger || fast > 330 ? 'ship-scared' : 'ship';
      if (thrust && s.on < 0) { const big = frameNo % 8 < 4, a = s.a, L = 52; g.save(); g.translate(s.x - Math.sin(a) * L, s.y + Math.cos(a) * L); g.rotate(a + Math.PI); const im = img[big ? 'fire2' : 'fire1'], fw = big ? 52 : 44, fh = fw * im.height / im.width * 1.25; g.drawImage(im, -fw / 2, -fh + 8, fw, fh); g.restore(); }
      const dance = endAt ? Math.sin(endAt * 13) * .13 : 0, hop = endAt ? Math.abs(Math.sin(endAt * 6.5)) * 16 : 0; ship(face, s.x, s.y - hop, s.a + dance, 1, 1 - squash * .16);
      // 빠르기 화살표: 초록이면 이대로 내려도 되는 빠르기, 빨강이면 부서진다
      if (started && s.on < 0 && fast > 14) { const bad = rel[1] > 118 || Math.abs(rel[0]) > 63, a = Math.atan2(rel[1], rel[0]), len = 22 + Math.min(fast, 300) * .32, r0 = 82; g.save(); g.translate(s.x, s.y); g.rotate(a); g.lineCap = g.lineJoin = 'round'; for (const [c, lw] of [['#ffffffd0', 15], [bad ? '#e2452f' : '#35ad63', 8]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(r0, 0); g.lineTo(r0 + len, 0); g.moveTo(r0 + len - 15, -14); g.lineTo(r0 + len, 0); g.lineTo(r0 + len - 15, 14); g.stroke(); } g.restore(); }
    }
    for (const b of bits) stamp(g, b.n ? 'bit' + b.n : 'dizzy', b.x, b.y, b.w, b.a);
    const n = endAt ? s.got() : s.stars.filter(Boolean).length; [...hud.children].forEach((x, i) => x.classList.toggle('on', i < n)); const total = level.fuel + (level.cans || []).reduce((a, c) => a + c[2], 0); gauge.style.width = clamp(s.fuel / total * 100, 0, 100) + '%'; fuel.classList.toggle('low', s.fuel < 2);
  }
  const ship = (n, x, y, a, alpha = 1, sq = 1) => { const im = img[n], w = n === 'ship-landed' ? 124 : 118, h = w * im.height / im.width; g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(a); g.translate(0, R + 3); g.scale(2 - sq, sq); g.drawImage(im, -w / 2, -h, w, h); g.restore(); };

  function frame(t) {
    if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(.05, last ? (t - last) / 1000 : 0); last = t; if (map) return;
    for (acc += dt; acc >= DT; acc -= DT) tick();
    squash = Math.max(0, squash - dt * 5); for (const p of puffs) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; } puffs = puffs.filter(p => p.life > 0);
    if (endAt > 1.7 && !end) finish(); draw(dt);
  }
  // 꼼수 막기: 날다가 화면을 내리면 멈춰서 생각할 시간을 벌 수 없게 그 도전은 처음부터 다시 한다
  const hidden = () => { release(); last = 0; if (document.hidden && started && !crash && !endAt && !map) { leaves++; restart(); } };
  document.addEventListener('visibilitychange', hidden);
  restart(); openMap(); raf = requestAnimationFrame(frame);

  return { unmount() { save('quit'); dead = true; roar(false); cancelAnimationFrame(raf); removeEventListener('resize', fit); removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', release); document.removeEventListener('visibilitychange', hidden); try { ac?.close(); } catch {} },
    ...(ctx.test ? { peek: () => sim, begin, state: () => ({ started, crash: !!crash, endAt, end: !!end, level: level.no, ghost: !!ghost, wrecks: wrecks().length }) } : {}) };
}
