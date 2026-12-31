// 서버와 주고받는 부분. 게임은 이 파일을 직접 쓰지 않고 app.js 가 넘겨주는 ctx 만 쓴다.
import { API_URL } from './config.js';
import { idToken } from './teacher.js';
export const DEMO = !API_URL;
let demo;
export async function call(op, q = {}) {
  if (DEMO) {
    demo ||= import('./demo-server.js').then(m => m.demoServer(() => fetch(new URL('../server/Code.gs', import.meta.url)).then(r => r.text()), true));
    return (await demo).post({ op, ...q });
  }
  const c = new AbortController(), t = setTimeout(() => c.abort(), 30000);
  try { // 서버는 홈페이지 로그인 토큰으로 누구인지 확인한다
    const r = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, idToken: await idToken(), ...q }), signal: c.signal });
    const j = await r.json(); if (j.err === 'server') throw new Error(j.msg); return j;
  } finally { clearTimeout(t); }
}
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('pg-' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { v == null ? localStorage.removeItem('pg-' + k) : localStorage.setItem('pg-' + k, JSON.stringify(v)); } catch {} },
};
const DEV = store.get('dev') || Math.random().toString(36).slice(2, 10); store.set('dev', DEV);

// 한 게임의 기록 상자: 기기에 먼저 저장하고, 모아서 보내고, 끊기면 다시 보낸다.
export class Box {
  constructor(user, game, onStop) { Object.assign(this, { user, game, onStop, key: `box-${user.id}-${game}`, lastOk: Date.now(), lastSend: 0 }); this.q = store.get(this.key, { n: 0, ev: [] }); }
  add(e, extra) { this.q.ev.push({ n: ++this.q.n, t: Date.now(), ...e }); Object.assign(this.q, extra); store.set(this.key, this.q); this.send(); }
  send(now) {
    clearTimeout(this.timer);
    if (this.dead || this.busy) { this.again = true; return this.busy; }
    const wait = now ? 0 : Math.max(0, 15000 - (Date.now() - this.lastSend)); // 25명이 한꺼번에 보내지 않도록 간격을 둔다
    if (wait) { this.timer = setTimeout(() => this.send(true), wait); return; }
    return this.busy = this.flush().finally(() => { this.busy = null; if (this.again) { this.again = false; this.send(); } });
  }
  async flush() {
    this.lastSend = Date.now(); const ev = this.q.ev.slice(0, 200);
    try {
      const r = await call('sync', { ...this.user, game: this.game, dev: DEV, events: ev, stats: this.q.stats, facts: this.q.facts });
      this.lastOk = Date.now(); this.fails = 0;
      if (r.ok) { this.q.ev = this.q.ev.slice(ev.length); store.set(this.key, this.q); }
      if (r.err) this.stop(r.err);
    } catch {
      this.fails = (this.fails || 0) + 1;
      if (Date.now() - this.lastOk > 30 * 60e3) return this.stop('offline'); // 오래 끊기면 멈춤 (교실 밖 플레이 방지)
      if (!this.dead) this.timer = setTimeout(() => this.send(true), Math.min(60000, 4000 * 2 ** this.fails) * (.7 + Math.random() * .6));
    }
  }
  stop(why) { if (!this.dead) { this.close(); this.onStop(why); } }
  close() { this.dead = true; clearTimeout(this.timer); }
}
