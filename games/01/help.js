// 그림 설명 창 내용. 새로운 것이 처음 나오는 단계에만 (틀은 shared/help.js)
const src = n => new URL(`img/${n}.webp`, import.meta.url).href;
// 가운데 (x,y), 높이 h
const pic = (n, x, y, h, w = h) => `<image href="${src(n)}" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/>`;
const rope = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#b48a5a" stroke-width="9" stroke-linecap="round" fill="none"/>${pic('pin', x1, y1 + 8, 38)}`;
const arrow = (d, tip, c = '#2f9e5b') => `<g fill="none" stroke="${c}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/><path d="${tip}"/></g>`;
const down = (x, y, len) => arrow(`M${x} ${y}v${len}`, `M${x - 20} ${y + len - 22}l20 22 20-22`);
const tap = (x, y) => `<g fill="none" stroke="#e07b1f" stroke-width="7"><circle cx="${x}" cy="${y}" r="26"/><circle cx="${x}" cy="${y}" r="44" opacity=".45"/></g>`;
const swipe = (x, y) => `<path d="M${x - 55} ${y + 28}L${x + 55} ${y - 28}" stroke="#fff" stroke-width="12" stroke-linecap="round"/><path d="M${x - 55} ${y + 28}L${x + 55} ${y - 28}" stroke="#3a5375" stroke-width="4" stroke-dasharray="10 12" stroke-linecap="round"/>`;
// 손가락이 점선을 따라 줄을 긋는 모습을 되풀이한다
const hand = (x, y) => `<text x="0" y="0" font-size="64" text-anchor="middle" fill="#1d3350" font-family="'Noto Color Emoji','Apple Color Emoji',sans-serif">👆<animateMotion dur="2s" repeatCount="indefinite" calcMode="linear" keyPoints="0;0;1;1" keyTimes="0;.2;.6;1" path="M${x - 60} ${y + 88}L${x + 60} ${y + 32}"/></text>`;
const floor = y => `<rect x="0" y="${y}" width="428" height="${360 - y}" fill="#a9744a" opacity=".55"/>`;
const spikes = y => [0, 140, 280].map(x => `<image href="${src('spikes')}" x="${x}" y="${y}" width="148" height="40" preserveAspectRatio="none"/>`).join('');
const circle = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#e07b1f" stroke-width="5" stroke-dasharray="4 15" stroke-linecap="round"/>`;
const sky = src('box0');
const card = (title, ...panels) => ({ title, panels: panels.map(([mark, svg, cap]) => ({ mark, sky, svg, cap })) });

export const CARDS = {
  m1: [
    card('줄을 그어 끊고 사탕을 먹여 주세요',
      ['o', rope(214, 30, 214, 150) + swipe(214, 90) + hand(214, 90) + pic('candy', 214, 160, 64) + down(150, 160, 70) + pic('mon-open', 214, 285, 120), '손가락으로 줄을 그어요'],
      ['x', rope(70, 40, 120, 170) + pic('candy', 250, 250, 64) + down(330, 190, 70) + spikes(315), '가시에 닿으면 처음부터예요']),
    card('점선 안에 들어가면 줄이 걸려요',
      ['1', circle(214, 170, 120) + pic('pin-ring', 214, 180, 54) + pic('candy', 75, 90, 60) + arrow('M95 130Q110 200 140 230', 'M112 222l28 8-2-30'), '사탕이 점선 안으로 가면'],
      ['2', circle(214, 110, 120) + rope(214, 110, 320, 235) + pic('pin-ring', 214, 124, 54) + pic('candy', 326, 240, 60) + arrow('M300 290Q214 330 130 285', 'M150 318l-22-34 36-2'), '줄이 생겨 흔들려요'])],
  m4: [card('풍선은 눌러서 터뜨려요',
    ['1', pic('balloon', 214, 115, 130) + pic('candy', 214, 200, 64) + arrow('M320 240v-120', 'M300 142l20-22 20 22'), '풍선은 사탕을 위로 띄워요'],
    ['2', tap(214, 105) + pic('candy', 214, 200, 64) + down(214, 250, 70), '누르면 터지고 떨어져요'])],
  m5: [card('바람 주머니를 눌러 사탕을 밀어요',
    ['1', pic('bag', 90, 180, 110, 135) + tap(90, 180) + pic('candy', 300, 180, 64), '바람 주머니를 눌러요'],
    ['2', pic('bag-flat', 90, 195, 70, 135) + arrow('M170 150h60M175 185h80M170 220h60', '', '#5c9fc4') + pic('candy', 310, 180, 64) + arrow('M350 180h55', 'M385 160l22 20-22 20'), '바람이 사탕을 밀어요'])],
  m9: [card('방울에 닿으면 사탕이 떠올라요',
    ['1', pic('balloon', 214, 210, 140) + pic('candy', 214, 60, 60) + down(214, 100, 40), '떠 있는 방울에 닿으면'],
    ['2', pic('balloon', 214, 130, 140) + pic('candy', 214, 222, 60) + arrow('M340 250v-130', 'M320 142l20-22 20 22'), '위로 떠올라요. 누르면 터져요'])],
  m10: [card('고무줄에 닿으면 튕겨 나가요',
    ['1', `<path d="M70 250Q214 290 358 250" stroke="#e0668c" stroke-width="10" fill="none"/>` + pic('pin', 70, 258, 38) + pic('pin', 358, 258, 38) + pic('candy', 214, 242, 60) + down(214, 70, 100), '고무줄에 떨어지면'],
    ['2', `<path d="M70 250L358 250" stroke="#e0668c" stroke-width="10"/>` + pic('pin', 70, 258, 38) + pic('pin', 358, 258, 38) + pic('candy', 214, 90, 60) + arrow('M214 220v-75', 'M194 167l20-22 20 22'), '다시 튀어 올라요'])],
};
