/**
 * 과학 놀이터 서버 (구글 시트에 붙이는 Apps Script)
 * - 학생 화면은 doPost 로만 들어온다. 배포 1: 실행 "나", 액세스 "모든 사용자"
 * - 관리자 화면은 doGet 으로 열린다. 배포 2: 실행 "나", 액세스 "나만"
 *   관리자 = 이 시트의 주인. 계정 주소를 코드에 적지 않고 구글이 확인한 로그인으로만 판단한다.
 * - 새 차시 게임을 추가해도 이 파일은 바꾸지 않아도 된다.
 */
const OPEN_HOURS = 3;        // 열어 둔 차시가 저절로 닫히는 시간
const SHEETS = {
  학생: ['학번', '이름', '비밀번호', '접속키', '마지막접속', '개별허용', '입장', '가입'],
  차시: ['차시', '닫힘시각'],
  진행: ['키', '학번', '차시', '총점', '별', '도전', '시간(초)', '화면이탈', '확인필요', '문장', '자료', '갱신'],
  기록: ['시각', '학번', '이름', '차시', '단계', '결과', '별', '점수', '시간(초)', '화면이탈', '과정'],
};

function doGet() {
  if (!isAdmin_()) return ContentService.createTextOutput('과학 놀이터 서버가 켜져 있습니다.');
  return HtmlService.createHtmlOutputFromFile('Admin').setTitle('과학 놀이터 관리자')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function doPost(e) {
  let out;
  try {
    const q = JSON.parse(e.postData.contents);
    const f = { login: login_, home: home_, enter: enter_, sync: sync_, rank: rank_, changePw: changePw_ }[q.op];
    out = f ? f(q) : { err: 'op' };
  } catch (x) { out = { err: 'server', msg: String(x && x.message || x) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// ── 시트 읽고 쓰기 ──
function sheet_(name) {
  const ss = SpreadsheetApp.getActive();
  let s = ss.getSheetByName(name);
  if (!s) { s = ss.insertSheet(name); s.appendRow(SHEETS[name]); s.setFrozenRows(1); }
  return s;
}
function rows_(name) {
  const s = sheet_(name), v = s.getDataRange().getValues(), h = SHEETS[name];
  return v.slice(1).map((r, i) => { const o = { _row: i + 2 }; h.forEach((k, j) => { o[k] = r[j]; }); return o; });
}
function put_(name, o) {
  const v = [SHEETS[name].map(k => o[k] === undefined ? '' : o[k])], s = sheet_(name);
  if (o._row) s.getRange(o._row, 1, 1, v[0].length).setValues(v); else s.appendRow(v[0]);
}
const text_ = (v, n) => String(v == null ? '' : v).slice(0, n || 200).replace(/^[=+\-@]/, "'$&"); // 수식으로 실행되지 않게
const num_ = (v, lo, hi) => Math.min(hi, Math.max(lo, Number(v) || 0));
const json_ = (s, d) => { try { return JSON.parse(s) || d; } catch (x) { return d; } };
function locked_(f) {
  const l = LockService.getScriptLock(); l.waitLock(25000);
  try { return f(); } finally { l.releaseLock(); }
}

// ── 학생 ──
const hash_ = (salt, pw) => salt + ':' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + pw, Utilities.Charset.UTF_8));
const student_ = id => rows_('학생').find(r => String(r['학번']) === String(id));
function auth_(q) {
  const s = student_(q.id);
  return s && q.token && s['접속키'] === q.token ? s : null; // 나중에 접속한 기기만 인정
}
// 처음 온 학번은 그 자리에서 가입한다. 장난 가입을 줄이려고 차시가 열려 있을 때만 받는다
function login_(q) {
  const id = String(q.id || '').trim(), name = String(q.name || '').replace(/\s/g, ''), pw = String(q.pw || '');
  if (!id || !name || pw.length < 4) return { err: 'input' };
  if (!/^\d{4,8}$/.test(id) || !/^[가-힣A-Za-z]{2,10}$/.test(name)) return { err: 'form' };
  const cache = CacheService.getScriptCache(), key = 'try' + id, tries = Number(cache.get(key)) || 0;
  if (tries >= 5) return { err: 'wait' };
  return locked_(() => {
    let s = student_(id);
    if (s && String(s['이름']).replace(/\s/g, '') !== name) { cache.put(key, String(tries + 1), 60); return { err: 'who' }; }
    if (!s && !rows_('차시').some(r => Number(r['닫힘시각']) > Date.now())) return { err: 'nojoin' };
    if (!s || !s['비밀번호']) { // 가입이나 초기화 뒤 첫 로그인: 한 번 더 확인하고 그 비밀번호로 정한다
      if (q.pw2 !== pw) return { err: 'new' };
      s = s || { 학번: id, 이름: name, 가입: new Date() };
      s['비밀번호'] = newHash_(pw);
    } else if (!samePw_(s, pw)) { cache.put(key, String(tries + 1), 60); return { err: 'pw' }; }
    s['접속키'] = Utilities.getUuid(); s['마지막접속'] = new Date();
    put_('학생', s); cache.remove(key);
    return Object.assign({ token: s['접속키'], name: s['이름'] }, homeOf_(s));
  });
}
const newHash_ = pw => hash_(Utilities.getUuid().slice(0, 8), pw);
const samePw_ = (s, pw) => hash_(String(s['비밀번호']).split(':')[0], pw) === s['비밀번호'];
// 학생이 직접 바꾸기: 지금 비밀번호를 알아야 한다
function changePw_(q) {
  return locked_(() => {
    const s = auth_(q); if (!s) return { err: 'token' };
    const cache = CacheService.getScriptCache(), key = 'try' + s['학번'], tries = Number(cache.get(key)) || 0;
    if (tries >= 5) return { err: 'wait' };
    if (!samePw_(s, String(q.pw || ''))) { cache.put(key, String(tries + 1), 60); return { err: 'pw' }; }
    const next = String(q.newPw || ''); if (next.length < 4) return { err: 'input' };
    s['비밀번호'] = newHash_(next); put_('학생', s);
    return { ok: 1 };
  });
}
function openUntil_(s, game) {
  const g = rows_('차시').find(r => Number(r['차시']) === Number(game));
  return Math.max(Number(g && g['닫힘시각']) || 0, Number(json_(s['개별허용'], {})[game]) || 0);
}
const isOpen_ = (s, game) => openUntil_(s, game) > Date.now();
function homeOf_(s) {
  const mine = json_(s['개별허용'], {}), open = {}, score = {}, now = Date.now();
  rows_('차시').forEach(r => { if (Number(r['닫힘시각']) > now) open[r['차시']] = 1; });
  Object.keys(mine).forEach(k => { if (mine[k] > now) open[k] = 1; });
  rows_('진행').forEach(r => { if (String(r['학번']) === String(s['학번'])) score[r['차시']] = { total: r['총점'], stars: r['별'] }; });
  return { open, score };
}
function home_(q) { const s = auth_(q); return s ? homeOf_(s) : { err: 'token' }; }
const progress_ = (id, game) => rows_('진행').find(r => r['키'] === id + '|' + game);

function enter_(q) {
  return locked_(() => {
    const s = auth_(q); if (!s) return { err: 'token' };
    if (!isOpen_(s, q.game)) return { err: 'closed' };
    const e = json_(s['입장'], {}); e[q.game] = Date.now(); s['입장'] = JSON.stringify(e); put_('학생', s);
    const p = progress_(s['학번'], q.game);
    return { data: json_(p && p['자료'], {}) };
  });
}
// 단계가 끝날 때마다 모아서 받는다. 같은 기록이 두 번 와도 한 번만 반영한다.
function sync_(q) {
  let s = auth_(q); if (!s) return { err: 'token' };
  const open = isOpen_(s, q.game), ev = (q.events || []).slice(0, 200);
  if (!ev.length) return open ? { ok: 1 } : { err: 'closed' };
  const came = Number(json_(s['입장'], {})[q.game]) || 0;
  locked_(() => {
    const id = String(s['학번']), p = progress_(id, q.game) || { 키: id + '|' + q.game, 학번: id, 차시: q.game };
    const d = json_(p['자료'], {}); d.stages = d.stages || {}; d.seq = d.seq || {};
    const dev = String(q.dev).slice(0, 12), log = [];
    ev.forEach(e => {
      if (!(e.n > (d.seq[dev] || 0))) return;
      d.seq[dev] = e.n;
      if (!(e.t > came - 6 * 3600e3 && e.t < came + 6 * 3600e3)) return; // 선생님이 열었을 때 들어와서 한 기록만 받는다
      const g = d.stages[text_(e.s, 12)] = d.stages[text_(e.s, 12)] || { b: 0, sc: 0, c: 0, f: 0, ok: 0 };
      const stars = num_(e.st, 0, 3), score = num_(e.sc, 0, 100);
      if (e.r !== 'skip') { if (!g.c) g.first = score; g.c++; }
      if (e.r === 'fail') g.f++;
      if (e.r === 'win' || e.r === 'skip') g.ok = 1;
      g.b = Math.max(g.b, stars); g.sc = Math.max(g.sc, score);
      p['시간(초)'] = (Number(p['시간(초)']) || 0) + num_(e.d, 0, 3600);
      p['화면이탈'] = (Number(p['화면이탈']) || 0) + num_(e.l, 0, 99);
      if (e.r === 'win' && (!e.sh || e.d < 1)) p['확인필요'] = (Number(p['확인필요']) || 0) + 1;
      log.push([new Date(num_(e.t, 0, Date.now())), id, s['이름'], q.game, text_(e.s, 12), text_(e.r, 8), stars, score, num_(e.d, 0, 3600), num_(e.l, 0, 99), text_(e.sh, 600)]);
    });
    if (!log.length) { p['자료'] = JSON.stringify(d); if (p._row) put_('진행', p); return; }
    d.stats = q.stats || d.stats || {};
    const all = Object.keys(d.stages).map(k => d.stages[k]), sum = k => all.reduce((a, g) => a + g[k], 0);
    p['총점'] = Math.min(1000, sum('sc')); p['별'] = sum('b'); p['도전'] = sum('c');
    p['문장'] = text_((q.facts || []).slice(0, 40).map(x => String(x).slice(0, 500)).join('\n'), 20000);
    p['자료'] = JSON.stringify(d).slice(0, 45000); p['갱신'] = new Date();
    put_('진행', p);
    const r = sheet_('기록'); r.getRange(r.getLastRow() + 1, 1, log.length, log[0].length).setValues(log);
  });
  return open ? { ok: 1 } : { ok: 1, err: 'closed' };
}
function rank_(q) {
  const s = auth_(q); if (!s) return { err: 'token' };
  const names = {}; rows_('학생').forEach(r => { names[r['학번']] = r['이름']; });
  const list = rows_('진행').filter(r => Number(r['차시']) === Number(q.game))
    .map(r => ({ id: String(r['학번']), v: (json_(r['자료'], {}).stages || {})[q.stage] })).filter(x => x.v && x.v.c)
    .map(x => ({ id: x.id, name: names[x.id], v: x.v.sc })).sort((a, b) => b.v - a.v);
  const at = list.findIndex(x => x.id === String(s['학번'])), place = i => list.findIndex(x => x.v === list[i].v) + 1;
  return { top: list.slice(0, 5).map((x, i) => ({ place: place(i), name: x.name, v: x.v })), me: at < 0 ? 0 : place(at), of: list.length };
}

// ── 관리자 ──
// 고른 줄을 아래부터 지운다. 이어진 줄은 한 번에 지운다
function drop_(name, rows) {
  if (!rows.length) return;
  const s = sheet_(name); s.insertRowAfter(s.getMaxRows()); // 고정 줄 말고 다 지우면 시트가 거부하므로 빈 줄을 하나 둔다
  for (let i = rows.length - 1; i >= 0;) { let j = i; while (j > 0 && rows[j - 1] === rows[j] - 1) j--; s.deleteRows(rows[j], i - j + 1); i = j - 1; }
}
function isAdmin_() {
  const a = Session.getActiveUser().getEmail();
  return !!a && a === Session.getEffectiveUser().getEmail();
}
function admin(op, a) {
  if (!isAdmin_()) throw new Error('관리자만 쓸 수 있습니다.');
  a = a || {};
  if (op === 'state') return adminState_();
  if (op === 'export') return JSON.stringify({ log: rows_('기록').filter(r => Number(r['차시']) === Number(a.game)).map(r => SHEETS['기록'].map(k => r[k] instanceof Date ? Utilities.formatDate(r[k], 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss') : r[k])) });
  locked_(() => {
    if (op === 'open') {
      const r = rows_('차시').find(x => Number(x['차시']) === Number(a.game)) || { 차시: a.game };
      r['닫힘시각'] = a.on ? Date.now() + OPEN_HOURS * 3600e3 : 0; put_('차시', r);
      if (!a.on) rows_('학생').forEach(s => { const m = json_(s['개별허용'], {}); if (m[a.game]) { delete m[a.game]; s['개별허용'] = JSON.stringify(m); put_('학생', s); } });
    }
    const s = a.id && student_(a.id);
    if (s && op === 'resetPw') { s['비밀번호'] = ''; s['접속키'] = ''; put_('학생', s); CacheService.getScriptCache().remove('try' + a.id); }
    if (s && op === 'allow') { const m = json_(s['개별허용'], {}); if (a.on) m[a.game] = Date.now() + 24 * 3600e3; else delete m[a.game]; s['개별허용'] = JSON.stringify(m); put_('학생', s); }
    // 회원 삭제는 계정과 기록을 함께 지운다
    if (op === 'remove') {
      const ids = {}; (a.ids || []).forEach(i => { ids[i] = 1; });
      const hit = r => a.all === true || ids[String(r['학번'])];
      ['학생', '진행', '기록'].forEach(n => drop_(n, rows_(n).filter(hit).map(r => r._row)));
    }
    if (op === 'clear') { const p = progress_(a.id, a.game); if (p) sheet_('진행').deleteRow(p._row); }
  });
  return adminState_();
}
function adminState_() {
  const now = Date.now(), open = {};
  rows_('차시').forEach(r => { if (Number(r['닫힘시각']) > now) open[r['차시']] = Number(r['닫힘시각']); });
  return JSON.stringify({
    open,
    students: rows_('학생').map(s => ({ id: String(s['학번']), name: s['이름'], pw: !!s['비밀번호'], allow: json_(s['개별허용'], {}), came: json_(s['입장'], {}), joined: s['가입'] ? new Date(s['가입']).getTime() : 0, seen: s['마지막접속'] ? new Date(s['마지막접속']).getTime() : 0 })).sort((a, b) => a.id < b.id ? -1 : 1),
    progress: rows_('진행').map(p => { const d = json_(p['자료'], {}); return { id: String(p['학번']), game: Number(p['차시']), total: p['총점'], stars: p['별'], tries: p['도전'], sec: p['시간(초)'], leave: p['화면이탈'], check: p['확인필요'], facts: p['문장'], stages: d.stages || {}, at: p['갱신'] ? new Date(p['갱신']).getTime() : 0 }; }),
  });
}
