// 그림과 꾸밈 파일 받기. 교실 와이파이가 끊기면 두 번 더 받아 보고, 그래도 안 되면 그림은 간단한 모양으로 대신해 게임이 멈추지 않게 한다
const wait = t => new Promise(ok => setTimeout(ok, 600 * t));
const pic = (src, art) => new Promise(ok => { const i = new Image(); let t = 0; i.onload = () => ok(i); i.onerror = async () => { if (++t < 3) { await wait(t); i.src = `${src}?${t}`; } else if (t === 3) i.src = svg(...art); else ok(i); }; i.src = src; });
const svg = (w, h, body) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`);
// art(이름) 은 [너비, 높이, svg 안쪽] 을 준다
export const loadPics = async (names, url, art) => Object.fromEntries(await Promise.all(names.map(async n => [n, await pic(url(n), art(n))])));
// 얼굴: 눈 두 개와 입(웃음, 일자, 놀람)
export const face = (c, mouth = 'flat') => `<circle cx="50" cy="50" r="44" fill="${c}"/><path d="M34 38v10M66 38v10${{ joy: 'M34 64q16 16 32 0', flat: 'M34 68h32', wow: 'M50 64v8' }[mouth]}" stroke="#1d3350" stroke-width="7" stroke-linecap="round" fill="none"/>`;
export async function loadCss(url, key) {
  for (let t = 0; t < 3; t++) { if (document.querySelector(`link[data-${key}]`)) return; if (t) await wait(t); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = url + (t ? '?' + t : ''); l.dataset[key] = 1; if (await new Promise(ok => { l.onload = () => ok(true); l.onerror = () => ok(false); document.head.append(l); })) return; l.remove(); }
  throw new Error(url); // 꾸밈 없이 열면 단추가 흩어지므로 게임을 열지 않는다
}
