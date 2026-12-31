// 그림 설명 창(전 게임 공용). 새로운 것이 처음 나오는 단계에서 한 번 띄우고, 화면 아무 곳이나 누르면 닫힌다
// helpCard(부모, { title, panels: [{ mark: 'o' | 'x' | '1' | '2', sky: 배경 그림 주소, svg: 428×360 안의 SVG, cap }], onClose(never) })
// never는 '다시 보지 않기'를 체크했는지. 체크하기 전에는 그 단계에 들어올 때마다 띄운다(같은 단계 다시 하기에는 안 띄움)
if (!document.querySelector('link[data-help]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('help.css', import.meta.url).href; l.dataset.help = 1; document.head.append(l); }
const MARK = { o: '○', x: '×', 1: '①', 2: '②' };
export function helpCard(host, { title, panels, onClose }) {
  const box = document.createElement('div'); box.className = 'help';
  box.innerHTML = `<div class="help-card" role="dialog" aria-label="설명"><h3>${title}</h3><div class="help-two">${panels.map(p => `<figure class="${p.mark === 'x' ? 'no' : 'ok'}"><div style="background-image:url(${p.sky})"><svg viewBox="0 0 428 360" aria-hidden="true">${p.svg}</svg><b${p.mark === 'o' || p.mark === 'x' ? '' : ' class="num"'}>${MARK[p.mark]}</b></div><figcaption>${p.cap}</figcaption></figure>`).join('')}</div><div class="help-foot"><label><input type="checkbox">다시 보지 않기</label><button type="button">시작</button></div></div>`;
  const never = box.querySelector('input');
  box.onclick = () => { box.remove(); onClose?.(never.checked); };
  box.querySelector('label').onclick = e => e.stopPropagation();
  host.append(box); return box;
}
