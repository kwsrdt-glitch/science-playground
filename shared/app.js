import { call, store, Box, DEMO } from './api.js';
import { ADMIN_URL } from './config.js';
import { GAMES } from './games.js';
import * as teacher from './teacher.js';
const $ = i => document.getElementById(i);
const show = id => { for (const p of ['login', 'home', 'game']) $(p).hidden = p !== id; $('turn').className = id === 'game' ? 'on' : ''; };
let me = null, box = null, game = null, home = { open: {}, score: {} };
if (ADMIN_URL) $('adm').href = ADMIN_URL;

const ERR = {
  input: '학번·이름·비밀번호(4자리 이상) 입력', who: '이미 있는 학번 · 이름 확인', form: '학번은 숫자, 이름은 글자로 입력', nojoin: '처음 가입은 수업 시간에만 가능', pw: '비밀번호 오류',
  wait: '여러 번 틀림 · 1분 뒤 다시', closed: '닫힌 게임', token: '다른 기기에서 로그인됨', offline: '인터넷 연결 확인',
};
$('f').onsubmit = async e => {
  e.preventDefault(); $('go').disabled = true; $('msg').textContent = '';
  const q = { id: $('sid').value.trim(), name: $('sname').value.trim(), pw: $('spw').value };
  if (!$('spw2').hidden) q.pw2 = $('spw2').value;
  try {
    const r = await call('login', q);
    if (r.err === 'new') {
      const again = !$('spw2').hidden && q.pw2; $('spw2').hidden = false; $('spw2').value = ''; $('spw2').focus();
      $('msg').textContent = again ? '비밀번호 불일치' : '첫 로그인 · 비밀번호 한 번 더';
    } else if (r.err) $('msg').textContent = ERR[r.err] || '다시 시도';
    else {
      me = { id: q.id, token: r.token }; me.name = r.name; store.set('me', me); home = r;
      $('spw').value = $('spw2').value = ''; $('spw2').hidden = true; drawHome();
    }
  } catch { $('msg').textContent = '연결 실패 · 와이파이 확인'; }
  $('go').disabled = false;
};
$('sid').oninput = () => { $('spw2').hidden = true; };
function logout(why) { if (me?.teacher) teacher.signOut(); me = null; store.set('me', null); $('msg').textContent = why || ''; show('login'); }
$('out').onclick = () => logout();
$('pwbtn').onclick = () => { $('pwf').reset(); $('pwmsg').textContent = ''; $('pwd').showModal(); };
$('pwx').onclick = () => $('pwd').close();
$('pwf').onsubmit = async e => {
  e.preventDefault(); const [pw, newPw, again] = [...$('pwf').querySelectorAll('input')].map(i => i.value), say = t => { $('pwmsg').textContent = t; };
  if (newPw !== again) return say('새 비밀번호 불일치');
  try {
    const r = await call('changePw', { ...user(), pw, newPw });
    if (r.err === 'token') { $('pwd').close(); return logout(ERR.token); }
    if (r.err) return say(ERR[r.err] || '다시 시도');
    $('pwd').close(); $('note').textContent = '비밀번호 변경 완료';
  } catch { say('연결 실패 · 와이파이 확인'); }
};
// 관리자 로그인: 선생님 구글 계정만. 모든 게임과 단계가 열리고 기록은 남기지 않는다
$('adm').onclick = async e => {
  e.preventDefault(); $('msg').textContent = '확인 중…';
  try {
    await teacher.signIn();
    me = { id: 'teacher', name: '선생님', teacher: true }; home = { open: Object.fromEntries(GAMES.map(g => [g.no, true])), score: {} };
    $('msg').textContent = ''; drawHome();
  } catch (x) { $('msg').textContent = x.code ? '로그인 취소 · 다시 누르기' : x.message; }
};
const user = () => ({ id: me.id, token: me.token });

function drawHome(note = '') {
  const s = home.score, sum = Object.values(s).reduce((a, x) => a + (Number(x.total) || 0), 0);
  $('pwbtn').hidden = !!me.teacher;
  $('who').textContent = me.teacher ? '선생님 · 모든 단계 열림' : `${me.id} ${me.name} · 총점 ${sum}점`;
  if (me.teacher) { const a = document.createElement('a'); a.href = ADMIN_URL || 'admin.html'; a.textContent = '관리 화면'; $('who').append(' · ', a); }
  $('grid').replaceChildren(...GAMES.map(g => {
    const b = document.createElement('button'), on = home.open[g.no] && g.ready, sc = s[g.no];
    const add = (t, x, c) => { const n = document.createElement(t); n.textContent = x; if (c) n.className = c; b.append(n); return n; };
    // 위: 색 머리띠(번호·제목·개념) / 아래: 별·점수·단추
    const head = add('span', '', 'head'), no = document.createElement('span'), name = document.createElement('span'), title = document.createElement('b'), about = document.createElement('small');
    no.className = 'no'; no.textContent = g.no; title.textContent = g.title; about.textContent = g.about; name.append(title, about); head.append(no, name);
    const body = add('span', '', 'body'), put = (t, x, c) => { const n = add(t, x, c); body.append(n); return n; };
    if (on && g.stars) {
      const n = put('span', '', 'sc'), max = document.createElement('small'); max.textContent = ` / ${g.stars}`; n.append(`★ ${sc?.stars || 0}`, max);
      const bar = put('span', '', 'bar'), fill = document.createElement('i'); fill.style.width = `${Math.min(100, (sc?.stars || 0) / g.stars * 100)}%`; bar.append(fill);
      put('span', `${sc?.total || 0}점`, 'pt');
    }
    const st = put('em', on ? (sc ? '이어하기' : '시작하기') : home.open[g.no] ? '준비 중' : '');
    if (!on && !home.open[g.no]) { st.className = 'key'; st.setAttribute('aria-label', '잠김'); }
    b.className = `${g.area}${on ? ' open' : ''}`; b.disabled = !on; b.onclick = () => enter(g); return b;
  }));
  $('note').textContent = note || (DEMO && !me.teacher ? '체험판' : ''); show('home');
}
async function refresh(note) {
  if (me.teacher) return drawHome(note);
  try { const r = await call('home', user()); if (r.err) return logout(ERR[r.err]); home = r; drawHome(note); } catch { drawHome(note || '연결 불안정'); }
}
let lastHome = 0;
setInterval(() => { if (me && !$('home').hidden && !document.hidden && Date.now() - lastHome > 20000) { lastHome = Date.now(); refresh($('note').textContent); } }, 5000);

async function enter(g) {
  if (game) return; game = g; $('note').textContent = '여는 중…';
  try { if (matchMedia('(pointer: coarse)').matches) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch {}
  try {
    if (me.teacher) return await play(g, { stages: {}, stats: {} }, () => {}, async () => ({ top: [], me: 0, of: 0 }));
    const u = user(), old = new Box(u, g.no, () => {});
    if (old.q.ev.length) await old.send(true); // 지난번에 못 보낸 기록부터
    old.close();
    const r = await call('enter', { ...u, game: g.no });
    if (r.err) { game = null; return r.err === 'token' ? logout(ERR.token) : refresh(ERR[r.err]); }
    const mine = box = new Box(u, g.no, why => leave(why));
    // 아직 전송되지 않은 기록이 남았으면 화면에도 반영
    const data = { stages: {}, stats: {}, ...r.data }; for (const e of box.q.ev) apply(data, e); if (box.q.ev.length && box.q.stats) data.stats = box.q.stats;
    // e: {s 단계, r win|fail|quit|skip, st 별, sc 점수, d 걸린 초, l 화면이탈, sh 과정}
    await play(g, data, (e, stats, facts) => mine.add(e, { stats, facts }),
      async stage => { for (let i = 0; i < 2 && mine.q.ev.length; i++) await mine.send(true); return call('rank', { ...user(), game: g.no, stage }); });
  } catch (x) { console.error(x); leave(); $('note').textContent = '연결 실패 · 다시 누르기'; }
}
async function play(g, data, send, rank) {
  const mod = await import(new URL('../' + g.path, import.meta.url));
  const root = $('game'); root.replaceChildren(); show('game');
  game.play = await mod.mount(root, {
    demo: DEMO, teacher: !!me.teacher, seed: me.id, data, rank, exit: () => leave(),
    store: { get: (k, d) => store.get(`g${g.no}-${me.id}-${k}`, d), set: (k, v) => store.set(`g${g.no}-${me.id}-${k}`, v) },
    record(e, stats, facts) { apply(data, e); data.stats = stats; send(e, stats, facts); },
  });
}
// 서버의 sync_ 와 같은 규칙
function apply(d, e) {
  const g = d.stages[e.s] ||= { b: 0, sc: 0, c: 0, f: 0, ok: 0 };
  if (e.r !== 'skip') { if (!g.c) g.first = e.sc; g.c++; }
  if (e.r === 'fail') g.f++; if (e.r === 'win' || e.r === 'skip') g.ok = 1;
  g.b = Math.max(g.b, e.st); g.sc = Math.max(g.sc, e.sc);
}
async function leave(why) {
  const g = game, b = box; game = box = null;
  if (g?.play) g.play.unmount();
  $('game').replaceChildren();
  if (why === 'token') return logout(ERR.token);
  show('home'); $('note').textContent = '저장 중…';
  if (b) { b.onStop = () => {}; b.dead = false; if (b.q.ev.length) await b.send(true); b.close(); }
  refresh(ERR[why]);
}
// 게임 중에도 1분마다 '아직 열려 있는지' 확인
setInterval(() => { if (box && !box.dead && Date.now() - box.lastSend > 55000) box.send(true); }, 10000);
addEventListener('online', () => box?.send(true));
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());

me = store.get('me', null);
if (me) { show('home'); refresh(); } else show('login');
