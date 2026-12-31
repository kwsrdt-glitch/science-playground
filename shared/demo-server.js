// 체험판: 진짜 서버 코드(server/Code.gs)를 브라우저 안의 가짜 구글 시트 위에서 그대로 돌린다.
const KEY = 'pg-demo-sheets-3';
export async function demoServer(load, anyone) {
  const src = await load();
  let db = {}; try { db = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
  const read = () => { try { db = JSON.parse(localStorage.getItem(KEY)) || db; } catch {} };
  const wrap = n => ({
    appendRow(r) { db[n].push([...r]); save(); }, setFrozenRows() {}, getLastRow: () => db[n].length,
    getDataRange: () => ({ getValues: () => db[n].map(r => [...r]) }), deleteRow(i) { db[n].splice(i - 1, 1); save(); },
    deleteRows(i, c) { db[n].splice(i - 1, c); save(); }, insertRowAfter() {}, getMaxRows: () => db[n].length,
    getRange: (r, c, h) => ({ setValues(v) { for (let i = 0; i < h; i++) db[n][r - 1 + i] = [...v[i]]; save(); } }),
  });
  const cache = {};
  // 체험판은 구글에 물을 수 없어서, 화면이 보낸 {uid, name} 을 그대로 믿는다
  const fetch_ = (url, o) => {
    const token = o.payload ? JSON.parse(o.payload).idToken : o.headers.Authorization.slice(7);
    let a = null; try { a = JSON.parse(token); } catch {}
    const body = o.payload ? { users: a ? [{ localId: a.uid, email: a.uid + '@dscience.app' }] : [] } : { fields: { name: { stringValue: a?.name }, blocked: { booleanValue: !!a?.blocked } } };
    return { getResponseCode: () => a ? 200 : 400, getContentText: () => JSON.stringify(body) };
  };
  const g = {
    UrlFetchApp: { fetch: fetch_ },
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
  if (!db['차시']) m.admin('open', { game: 1, on: true });
  return { post: q => {
    read();
    // 진짜 서버는 3시간 뒤 저절로 닫히지만, 체험판은 시간이 지나면 다시 연다 (관리자 화면에서 직접 닫은 것은 0이라 그대로 둔다)
    if (anyone) for (const [no, until] of (db['차시'] || []).slice(1)) if (Number(until) > 0 && Number(until) < Date.now()) m.admin('open', { game: no, on: true });
    return JSON.parse(m.doPost({ postData: { contents: JSON.stringify(q) } }).t); }, admin: (op, a) => { read(); return m.admin(op, a); } };
}
