import { W, H, LEVELS } from './levels.js';
import { createSim, step, cut, pop, blow, STEP } from './sim.js';
import { CARDS } from './help.js';
import { helpCard } from '../../shared/help.js';

const here = p => new URL(p, import.meta.url).href;
const NAMES = ['mon-idle', 'mon-open', 'mon-eat', 'mon-happy', 'mon-sad', 'mon-white', 'candy', 'star', 'pin', 'pin-ring', 'rope', 'balloon', 'bag', 'bag-flat', 'spikes', 'block', 'box0', 'box1'];
// 사탕만 먹으면 통과. 점수는 먹은 별 수에 따라(25단계 × 40점 = 1000점)
const POINTS = [10, 16, 26, 40];
const STAR = 'M50 6c3 0 5 2 6 5l8 20 22 2c7 1 9 7 4 11L74 58l5 22c2 7-4 11-10 7L50 76 31 87c-6 4-12 0-10-7l5-22L10 44c-5-4-3-10 4-11l22-2 8-20c1-3 3-5 6-5z';
const starSvg = () => `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${STAR}"/></svg>`;
const starRow = cls => { const r = el('div', cls); for (let i = 0; i < 3; i++) { const x = el('i'); x.innerHTML = starSvg(); r.append(x); } return r; };
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };

export async function mount(root, ctx) {
  if (!document.querySelector('link[data-g1]')) { const l = el('link'); l.rel = 'stylesheet'; l.href = here('game.css'); l.dataset.g1 = 1; document.head.append(l); }
  const img = {};
  await Promise.all(NAMES.map(n => new Promise(ok => { const i = img[n] = new Image(); i.onload = i.onerror = ok; i.src = here(`img/${n}.webp`); })));

  const num = () => LEVELS.indexOf(level) + 1, solved = l => !!ctx.data.stages[l.id]?.ok;
  let level = LEVELS.find(l => !solved(l)) || LEVELS[0], map = null;
  const box = el('div', 'g1'), cv = el('canvas'), g = cv.getContext('2d');
  const back = el('button', 'back'); back.onclick = () => openMap(); back.setAttribute('aria-label', '단계 고르기');
  // 소리: 기본은 끔
  let sound = ctx.store.get('sound', false), ac;
  const tone = (f, at = 0, dur = .15, wave = 'triangle', vol = .15) => { if (!sound) return; try { ac ||= new AudioContext(); const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain();
    o.type = wave; o.frequency.value = f; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur); } catch {} };
  const speaker = el('button', 'ico');
  const icon = () => { speaker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h3.5L12 5v14l-4.5-4H4z${sound ? 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`; speaker.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기'); };
  speaker.onclick = () => { sound = !sound; ctx.store.set('sound', sound); icon(); tone(660); }; icon();
  const hud = starRow('got');
  // 그림 설명 창: 처음 한 번 저절로, 그 뒤에는 물음표로. 창이 떠 있으면 게임이 멈춘다
  let helper = null;
  const ask = el('button', 'ico ask', '?'); ask.setAttribute('aria-label', '설명 보기');
  const closeHelp = () => { helper?.remove(); helper = null; };
  // 창이 두 장인 단계는 장마다 '다시 보지 않기'를 따로 기억한다
  const key = i => 'help-' + level.id + (i ? '-' + i : '');
  const showHelp = list => { const [i, ...rest] = list; helper = helpCard(box, { ...CARDS[level.id][i], onClose: never => { helper = null; if (never) ctx.store.set(key(i), 'off'); if (rest.length) showHelp(rest); } }); };
  const cardsOf = () => (CARDS[level.id] || []).map((_, i) => i);
  // 도중에 멈춰 놓고 생각하는 꼼수를 막으려고 단계를 처음부터 다시 시작한다
  ask.onclick = () => { restart(); showHelp(cardsOf()); };
  box.append(cv, el('div', 'top', back, ask, speaker), hud);
  root.append(box);

  // 화면에 맞춤. 저사양 태블릿을 위해 픽셀 수는 1.5배까지만
  let scale = 1, ratio = 1;
  const fit = () => { scale = Math.min(box.clientWidth / W, box.clientHeight / H) || 1; ratio = Math.min(devicePixelRatio || 1, 1.5);
    cv.style.width = W * scale + 'px'; cv.style.height = H * scale + 'px'; cv.width = W * scale * ratio; cv.height = H * scale * ratio; };
  addEventListener('resize', fit); fit();

  let idle = 0, sim, sparks, trail, endAt, end, saved, spent, leaves, last = 0, acc = 0, raf, dead = false;
  const theme = () => (num() - 1) / 5 % 2 | 0;
  const tried = () => ctx.data.stages[level.id]?.c || 0;

  // 단계 고르기. 앞 단계를 깨야 다음이 열린다
  function openMap() {
    if (sim) save('quit'); saved = true; finger = null; closeHelp();
    map?.remove();
    const info = l => ctx.data.stages[l?.id] || { b: 0, sc: 0, c: 0 }, all = Array.from({ length: 25 }, (_, i) => LEVELS[i]);
    const next = all.findIndex(l => l && !info(l).ok), sum = LEVELS.reduce((a, l) => a + info(l).b, 0), total = LEVELS.reduce((a, l) => a + info(l).sc, 0);
    const out = el('button', '', '← 나가기'); out.onclick = () => ctx.exit();
    const head = el('header', '', out, el('b', '', '줄 끊기 퍼즐'), el('span', '', `★ ${sum} / 75 · 총 ${Math.min(1000, total)}점`));
    // 아직 안 만든 단계는 잠김. 앞 단계를 깨야 다음이 열린다
    const cards = all.map((l, i) => {
      const lock = !l || (!ctx.teacher && i > 0 && !solved(LEVELS[i - 1])), x = info(l);
      const card = el('button', `k${i / 5 | 0} ${lock ? 'lock' : i === next ? 'next' : ''}`, el('b', '', String(i + 1)));
      if (lock) card.append(el('i', 'key'));
      else {
        const st = el('span', 'st', el('u', '', '★'.repeat(x.b)), '★'.repeat(3 - x.b)); card.append(st);
        if (x.c) card.append(el('strong', '', `${x.sc}점`), el('small', '', `${x.c}번 도전`)); else card.append(el('small', '', i === next ? '시작' : '도전 전'));
        card.onclick = () => { level = l; map.remove(); map = null; restart(true); };
      }
      card.disabled = lock; card.setAttribute('aria-label', (i + 1) + '단계' + (lock ? ' 잠김' : '')); return card;
    });
    map = el('div', 'map', head, el('div', 'cards', ...cards)); box.append(map);
  }

  // 다시 할수록 2점씩 깎이고 절반까지만 내려간다
  const scoreOf = (st, n) => Math.max(POINTS[st] / 2, POINTS[st] - 2 * (n - 1));
  let pts = 0;
  // 끊은 판만 기록한다. 중간에 나가거나 다시 하면 '중단'으로 남는다
  function save(result) {
    if (saved || !(sim.cuts || sim.moves)) return; saved = true;
    const won = result === 'win', st = sim.got, n = tried() + 1;
    pts = won ? scoreOf(st, n) : 0;
    const line = [num() + '단계', won || ctx.data.stages[level.id]?.ok ? '해결' : '미해결', n + '번', level.problem, level.force, won ? level.how : '', '', '', '', '', '', ''].join(' | ');
    ctx.record({ s: level.id, r: result, st, sc: pts, d: Math.round(spent), l: leaves, sh: `끊기 ${sim.cuts}, 바람 ${sim.moves || 0}, 별 ${sim.got}` }, {}, [line]);
  }
  // enter: 단계에 새로 들어올 때만 설명 창을 띄운다(다시 하기에는 안 띄움)
  function restart(enter) {
    if (sim) save('quit');
    end?.remove(); end = null; sim = createSim(level); sparks = []; trail = []; endAt = 0; saved = false; spent = 0; leaves = 0; back.textContent = num() + '단계'; box.style.background = theme() ? '#d6e2e7' : '#ecd0a8';
    closeHelp(); ask.hidden = !CARDS[level.id]; const show = enter ? cardsOf().filter(i => ctx.store.get(key(i), 0) !== 'off') : []; if (show.length) showHelp(show);
  }
  function finish() {
    const stars = el('div', 'stars'); for (let i = 0; i < sim.got; i++) stars.append(el('i', '', '★')); stars.append('★'.repeat(3 - sim.got));
    const next = LEVELS[num()], out = el('button', '', '단계 고르기'), again = el('button', next ? '' : 'main', '다시'), go = next && el('button', 'main', '다음');
    out.onclick = () => openMap(); again.onclick = () => restart();
    if (go) go.onclick = () => { level = next; restart(true); };
    end = el('div', 'end', stars, el('h2', '', '성공!'), el('p', '', tried() > 1 ? `${pts}점 · ${tried()}번째 도전` : `${pts}점`), el('div', 'btns', out, again, ...(go ? [go] : [])));
    [523, 659, 784, 1047].slice(0, sim.got + 1).forEach((f, i) => tone(f, i * .1, .22));
    box.append(end);
  }

  // 손가락으로 긋기
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale]; };
  let finger = null;
  const tap = (x, y) => { const i = sim.winds.findIndex(w => Math.hypot(w.x - x, w.y - y) < 80); if (i >= 0) blow(sim, i); else pop(sim, x, y); };
  cv.onpointerdown = e => { finger = { id: e.pointerId, p: at(e), from: at(e) }; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (finger?.id !== e.pointerId) return; const p = at(e); trail.push([...finger.p, ...p, performance.now()]); cut(sim, ...finger.p, ...p); finger.p = p; };
  cv.onpointerup = e => { if (finger?.id === e.pointerId && !map) { const p = at(e); if (Math.hypot(p[0] - finger.from[0], p[1] - finger.from[1]) < 24) tap(...p); } finger = null; };
  cv.onpointercancel = () => finger = null;

  const hidden = () => { if (document.hidden) { finger = null; if (sim.state === 'play') leaves++; } else last = 0; };
  document.addEventListener('visibilitychange', hidden);
  // 새로고침으로 도전 횟수를 안 남기려는 것을 막는다
  const quit = () => { if (sim) save('quit'); };
  addEventListener('pagehide', quit);

  const draw = (name, x, y, h, turn = 0, sy = 1) => { const i = img[name], w = h * i.width / i.height; g.save(); g.translate(x, y); g.rotate(turn); g.scale(1, sy); g.drawImage(i, -w / 2, -h / 2, w, h); g.restore(); };
  const peg = (x, y) => draw('pin', x, y + 8, 38);
  function paint(t) {
    g.setTransform(scale * ratio, 0, 0, scale * ratio, 0, 0);
    g.drawImage(img['box' + theme()], 0, 0, W, H);
    const c = sim.candy, [mx, my] = level.monster;
    for (const [x, y, w, h] of level.walls || []) { const n = Math.max(1, Math.round(h / w)); for (let i = 0; i < n; i++) g.drawImage(img.block, x - 2, y + h / n * i, w + 4, h / n + 1); }
    for (const [x, y, w, down] of level.spikes || []) { const n = Math.max(1, Math.round(w / 130)); g.save(); g.translate(x, y); if (down) g.scale(1, -1); for (let i = 0; i < n; i++) g.drawImage(img.spikes, w / n * i, -33, w / n + 1, 40); g.restore(); }
    // 걸리는 고리: 점선 안에 들어오면 줄이 걸린다
    for (const q of sim.rings) {
      if (!q.used) { g.save(); g.globalAlpha = .75; g.strokeStyle = '#e07b1f'; g.lineWidth = 4; g.lineCap = 'round'; g.setLineDash([3, 15]); g.lineDashOffset = -t / 90; g.beginPath(); g.arc(q.x, q.y, q.r, 0, 7); g.stroke(); g.restore(); }
    }
    for (const w of sim.winds) {
      const k = sim.time - w.at, on = k < .35;
      g.save(); g.translate(w.x, w.y); g.scale(w.dir, 1); g.drawImage(on ? img['bag-flat'] : img.bag, -46, on ? -16 : -36, 92, on ? 45 : 73);
      if (on) { g.strokeStyle = '#7fb4cf'; g.lineWidth = 6; g.lineCap = 'round'; g.globalAlpha = 1 - k / .35; for (const dy of [-34, 0, 34]) { const s = 70 + k * 900; g.beginPath(); g.moveTo(s, dy); g.lineTo(s + 70, dy); g.stroke(); } }
      g.restore();
    }
    g.fillStyle = '#a9744a'; g.beginPath(); g.roundRect(mx - 62, my + 62, 124, 14, 7); g.fill();
    const near = Math.hypot(c.x - mx, c.y - my) < 190;
    const face = sim.state === 'win' ? (sim.time - endAt < .7 ? 'mon-eat' : 'mon-happy') : sim.state === 'fail' ? 'mon-sad' : near ? 'mon-open' : 'mon-idle';
    const breath = 1 + Math.sin(t / 420) * (face === 'mon-eat' ? .06 : .015);
    // 기다릴 때는 눈으로 사탕을 따라본다
    draw(face === 'mon-idle' ? 'mon-white' : face, mx, my + 2 - (breath - 1) * 60, 126, 0, breath);
    if (face === 'mon-idle') { const a = Math.atan2(c.y - my + 25, c.x - mx); for (const dx of [-20.5, 20.5]) { const ex = mx + dx + Math.cos(a) * 3.6, ey = my - 22 - (breath - 1) * 100 + Math.sin(a) * 3.6; g.fillStyle = '#231d52'; g.beginPath(); g.arc(ex, ey, 6, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ex - 2, ey - 2, 1.9, 0, 7); g.fill(); } }
    // 고무줄
    g.strokeStyle = '#e0668c'; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round';
    for (const b of sim.bands) {
      g.beginPath(); g.moveTo(...b.a); if (b.on) g.lineTo(c.x, c.y + 20);
      else if (sim.time - b.hit < .2) g.lineTo((b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2 + 22);
      g.lineTo(...b.b); g.stroke(); peg(...b.a); peg(...b.b);
    }
    // 줄
    for (const l of sim.links) {
      const a = l.fade === undefined ? 1 : 1 - (sim.time - l.fade - .5) * 2;
      if (l.cut || a <= 0) continue;
      const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, len = Math.hypot(dx, dy), i = img.rope;
      g.save(); g.globalAlpha = Math.min(1, a); g.translate(l.a.x, l.a.y); g.rotate(Math.atan2(dy, dx)); g.drawImage(i, 40, 0, 40, i.height, -2, -5, len + 4, 10); g.restore();
    }
    for (const r of level.ropes) peg(...r.pin);
    for (const q of sim.rings) draw('pin-ring', q.x, q.y + 14, 54);
    for (const s of sim.stars) if (!s.got) draw('star', s.x, s.y + Math.sin(t / 380 + s.y) * 3, 50);
    if (sim.state !== 'win') draw('candy', c.x, c.y, 56, Math.max(-.5, Math.min(.5, (c.x - c.px) * .08)));
    for (const b of sim.bubbles) if (!b.used) draw('balloon', b.x, b.y + Math.sin(t / 500 + b.x) * 3, 100);
    if (sim.balloon && sim.state !== 'win') draw('balloon', c.x, c.y - 70, 96);
    for (const p of sparks) { g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, 7 * p.life + 2, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    [...hud.children].forEach((x, i) => x.classList.toggle('on', i < sim.got));
    g.lineCap = 'round'; g.strokeStyle = '#fff';
    trail = trail.filter(s => performance.now() - s[4] < 140);
    for (const [x1, y1, x2, y2, born] of trail) { g.lineWidth = 9 * (1 - (performance.now() - born) / 140); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  }
  const burst = (x, y, color, n) => { for (let i = 0; i < n; i++) { const a = i / n * 7, v = 120 + Math.random() * 220; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color }); } };

  function frame(t) {
    if (dead) return; raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, last ? (t - last) / 1000 : 0); last = t;
    for (acc += helper ? 0 : dt; acc >= STEP; acc -= STEP) step(sim);
    if (sim.state === 'play' && !map && !helper) spent += dt;
    for (const e of sim.events.splice(0)) {
      if (e.t === 'pop') { burst(e.x, e.y, '#4fa9de', 10); tone(520, 0, .07, 'square', .1); }
      if (e.t === 'boing') tone(300, 0, .18, 'sine', .2);
      if (e.t === 'ring') { burst(e.x, e.y, '#f08c2e', 6); tone(700, 0, .08); tone(930, .07, .1); }
      if (e.t === 'blow') tone(170, 0, .22, 'sawtooth', .06);
      if (e.t === 'ride') tone(600, 0, .15);
      if (e.t === 'star') { burst(e.x, e.y, '#f5a623', 6); tone(880 + sim.got * 180, 0, .2); }
      if (e.t === 'cut') { burst(e.x, e.y, '#c9945a', 4); tone(240, 0, .08, 'square', .08); }
      if (e.t === 'eat') { tone(392, 0, .12); tone(330, .12, .12); endAt = sim.time; burst(...level.monster, '#ff8fab', 8); save('win'); }
      if (e.t === 'miss') { endAt = sim.time; save('fail'); }
    }
    // 더 할 수 있는 것이 없는 채 오래 멈춰 있으면 처음부터
    if (sim.state === 'play' && !map && !sim.balloon && sim.ropes.every(r => r.cutAt !== undefined)) { idle += dt; if (idle > 6) restart(); } else idle = 0;
    for (const p of sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; p.life -= dt * 1.8; }
    sparks = sparks.filter(p => p.life > 0);
    if (sim.state === 'win' && sim.time - endAt > 1.5 && !end) finish();
    if (sim.state === 'fail' && sim.time - endAt > 1) restart();
    paint(t);
  }
  restart(); openMap(); raf = requestAnimationFrame(frame);   // 들어오면 단계 고르기부터

  return { unmount() { save('quit'); dead = true; cancelAnimationFrame(raf); removeEventListener('resize', fit); document.removeEventListener('visibilitychange', hidden); removeEventListener('pagehide', quit); } };
}
