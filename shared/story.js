// 시작 장면(전 게임 공용). 실제 게임 화면 위에 한 장면에 한 문장씩 보여 준다. 단추로만 넘어가고 언제든 이전 장면으로 돌아간다
// storyCard(부모, { scenes: [{ text, small }], onStep(번호), onEnd() }) → { close() }
if (!document.querySelector('link[data-story]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('story.css', import.meta.url).href; l.dataset.story = 1; document.head.append(l); }
export function storyCard(host, { scenes, onStep, onEnd }) {
  const box = document.createElement('div'); box.className = 'story'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '시작 장면');
  box.innerHTML = '<div class="dots"></div><div class="side"><button type="button" class="jump">건너뛰기</button><button type="button" class="before">이전</button></div><div class="say"><p></p><small></small></div><button type="button" class="main"></button>';
  const q = s => box.querySelector(s); let k = 0;
  const show = () => { const s = scenes[k]; q('p').innerHTML = s.text; q('small').innerHTML = s.small || ''; q('small').hidden = !s.small; q('.dots').innerHTML = scenes.length > 1 ? scenes.map((_, i) => `<i${i === k ? ' class="on"' : ''}></i>`).join('') : '';
    q('.main').textContent = k === scenes.length - 1 ? '시작' : '다음'; q('.jump').hidden = k > 0 || scenes.length < 2; q('.before').hidden = !k; onStep?.(k); };
  const end = () => { box.remove(); onEnd?.(); };
  q('.main').onclick = () => { if (k === scenes.length - 1) return end(); k++; show(); }; q('.before').onclick = () => { k--; show(); }; q('.jump').onclick = end;
  host.append(box); show(); return { close: () => box.remove() };
}
// 손가락 그림: 눌러야 할 자리를 가리킨다
export function finger(host) { const f = document.createElement('div'); f.className = 'finger'; f.textContent = '👆'; f.hidden = true; host.append(f); return { at(x, y, down) { f.hidden = false; f.style.left = x + 'px'; f.style.top = y + 'px'; f.classList.toggle('down', !!down); }, hide() { f.hidden = true; } }; }
