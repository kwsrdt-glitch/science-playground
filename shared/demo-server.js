// 체험판: 진짜 서버 코드(server/Code.gs)를 브라우저 안의 가짜 구글 시트 위에서 그대로 돌린다.
const KEY = 'pg-demo-sheets-2';
export async function demoServer(load, anyone) {
  const src = await load();
  let db = {}; try { db = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
  const read = () => { try { db = JSON.parse(localStorage.getItem(KEY)) || db; } catch {} };
  const wrap = n => ({
    appendRow(r) { db[n].push([...r]); save(); }, setFrozenRows() {}, getLastRow: () => db[n].length,
    getDataRange: () => ({ getValues: () => db[n].map(r => [...r]) }), deleteRow(i) { db[n].splice(i - 1, 1); save(); },
    getRange: (r, c, h) => ({ setValues(v) { for (let i = 0; i < h; i++) db[n][r - 1 + i] = [...v[i]]; save(); } }),
  });
  const cache = {};
  const g = {
    SpreadsheetApp: { getActive: () => ({ getSheetByName: n => db[n] ? wrap(n) : null, insertSheet: n => (db[n] = [], wrap(n)) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k], put: (k, v) => { cache[k] = v; setTimeout(() => delete cache[k], 60000)?.unref?.(); }, remove: k => delete cache[k] }) },
    Utilities: {
      DigestAlgorithm: {}, Charset: {}, getUuid: () => Array.from({ length: 4 }, () => Math.random().toString(16).slice(2, 10)).join('-'),
      computeDigest: (a, s) => { let h = 5381; for (const c of s) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return [h]; }, base64Encode: a => String(a[0]),
      formatDate: d => new Date(d - -9 * 3600e3).toISOString().slice(0, 19).replace('T', ' '),
    },
    Session: { getActiveUser: () => ({ getEmail: () => 'demo' }), getEffectiveUser: () => ({ getEmail: () => 'demo' }) },
    ContentService: { MimeType: {}, createTextOutput: t => ({ t, setMimeType() { return this; } }) }, HtmlService: {},
  };
  const m = new Function(...Object.keys(g), src + '\nreturn { doPost, admin };')(...Object.values(g));
  if (!db['학생']) { m.admin('roster', { text: '10101 홍길동\n10102 김하늘\n10103 이바다' }); m.admin('open', { game: 1, on: true }); }
  return { post: q => {
    read();
    // 진짜 서버는 3시간 뒤 저절로 닫히지만, 체험판은 시간이 지나면 다시 연다 (관리자 화면에서 직접 닫은 것은 0이라 그대로 둔다)
    if (anyone) for (const [no, until] of (db['차시'] || []).slice(1)) if (Number(until) > 0 && Number(until) < Date.now()) m.admin('open', { game: no, on: true });
    // 체험판에서는 아무 학번과 이름이나 명단에 넣어 준다 (진짜 서버는 선생님 명단만 통과)
    if (anyone && q.op === 'login' && /^\S+$/.test(q.id) && q.name && !db['학생'].some(r => String(r[0]) === q.id && r[1] === q.name)) m.admin('roster', { text: q.id + ' ' + q.name });
    return JSON.parse(m.doPost({ postData: { contents: JSON.stringify(q) } }).t); }, admin: (op, a) => { read(); return m.admin(op, a); } };
}
