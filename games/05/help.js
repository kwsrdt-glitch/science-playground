// ? 를 눌렀을 때 나오는 ○× 그림 설명. 428×360 안에 그린다
const u = (img, n, x, y, w, t = '') => { const i = img[n], h = w * i.naturalHeight / i.naturalWidth; return `<image href="${i.src}" x="${x - w / 2}" y="${y - h}" width="${w}" height="${h}" ${t}/>`; };
const wire = (d, lit) => `<path d="${d}" fill="none" stroke="#2c2350" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${lit ? '#ffcf4d' : '#e2664a'}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
const glow = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffe27a" opacity=".35"/><circle cx="${x}" cy="${y}" r="${r * .7}" fill="#ffe27a" opacity=".35"/>`;
const room = (x, y, w, h, lit) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${lit ? '#ffe7a6' : '#3b3768'}" stroke="#2c2350" stroke-width="6"/>`;
const ball = (x, y, s, r = 26) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${['#8d93ad', '#f7c34a', '#fff0a0'][s]}" stroke="#2c2350" stroke-width="5"/>`;
export const help = (img, sky) => ({
  ...Object.fromEntries(['q-first', 'q-and', 'q-or', 'q-each', 'q-boss', 'q-always', 'q-exit', 'q-share'].map(k => [k, { title: '길이 전지로 돌아와야 불이 켜져요', panels: [
    { mark: 'o', sky: sky.village, svg: glow(214, 110, 95) + wire('M150 300H80V190H150M278 300H348V190H278', 1) + u(img, 'bulb-on', 214, 205, 92) + u(img, 'battery', 214, 335, 124), cap: '나가는 길과 돌아오는 길이 모두 있어요' },
    { mark: 'x', sky: sky.village, svg: wire('M150 300H80V190H150') + u(img, 'bulb-off', 214, 205, 92) + u(img, 'battery', 214, 335, 124), cap: '돌아오는 길이 없어 켜지지 않아요' }] }])),
  ...Object.fromEntries(['q-both', 'q-baby', 'q-thief', 'q-later', 'q-off', 'q-sleep', 'q-two', 'q-shift', 'q-rob2', 'q-park'].map(k => [k, { title: '이어진 모양에 따라 밝기가 달라요', panels: [
    { mark: '1', sky: sky.village, svg: wire('M40 190V300H388V190Z', 1) + glow(130, 120, 40) + glow(298, 120, 40) + `<g opacity=".65">${u(img, 'bulb-on', 130, 205, 80)}${u(img, 'bulb-on', 298, 205, 80)}</g>` + u(img, 'battery', 214, 335, 124), cap: '한 줄로 이으면 둘 다 어두워요' },
    { mark: '2', sky: sky.village, svg: wire('M214 320H40V110H388V320ZM40 215H388', 1) + glow(214, 50, 62) + glow(214, 155, 62) + u(img, 'bulb-on', 214, 118, 66) + u(img, 'bulb-on', 214, 223, 66) + u(img, 'battery', 214, 352, 112), cap: '길을 따로 만들면 둘 다 밝아요' }] }])),
  ...Object.fromEntries(['q-fork', 'q-stair', 'q-forkboss'].map(k => [k, { title: '갈림 스위치는 길을 바꿔요', panels: [0, 1].map(on => ({ mark: String(on + 1), sky: sky.village, svg: wire('M30 210H150', 1) + wire('M278 150H398', !on) + wire('M278 270H398', on) + `<rect x="130" y="110" width="168" height="200" rx="24" fill="#e4e8f0" stroke="#2c2350" stroke-width="7"/><circle cx="262" cy="150" r="13" fill="${on ? '#8f98ad' : '#ffcf4d'}" stroke="#2c2350" stroke-width="5"/><circle cx="262" cy="270" r="13" fill="${on ? '#ffcf4d' : '#8f98ad'}" stroke="#2c2350" stroke-width="5"/><path d="M168 210L262 ${on ? 270 : 150}" stroke="#2c2350" stroke-width="28" stroke-linecap="round"/><path d="M168 210L262 ${on ? 270 : 150}" stroke="#e2453c" stroke-width="16" stroke-linecap="round"/>`, cap: on ? '누르면 아래쪽 길로 이어져요' : '안 누르면 위쪽 길로 이어져요' })) }])),
  'c-night': { title: '걸어갈 방만 켜 두세요', panels: [
    { mark: 'o', sky: sky.village, svg: room(10, 130, 130, 170, 0) + room(149, 130, 130, 170, 1) + room(288, 130, 130, 170, 1) + u(img, 'joy', 214, 292, 88), cap: '지나온 방을 끄면 전지가 천천히 닳아요' },
    { mark: 'x', sky: sky.village, svg: room(10, 130, 130, 170, 1) + room(149, 130, 130, 170, 1) + room(288, 130, 130, 170, 0) + u(img, 'scared', 214, 292, 74), cap: '다음 방이 어두우면 멈춰요' }] },
  'c-herd': { title: '불이 켜지면 어두운 옆방으로 달아나요', panels: [
    { mark: 'o', sky: sky.village, svg: room(20, 120, 185, 170, 1) + room(223, 120, 185, 170, 0) + u(img, 'imp-run', 300, 280, 104) + `<path d="M120 205h70M172 185l20 20-20 20" fill="none" stroke="#f5a92e" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`, cap: '어두운 옆방이 있으면 그리로 가요' },
    { mark: 'x', sky: sky.village, svg: room(20, 120, 185, 170, 1) + room(223, 120, 185, 170, 1) + u(img, 'imp', 112, 280, 96), cap: '옆방이 모두 밝으면 그대로 있어요' }] },
  'c-box': { title: '전구를 빼면 이어진 모양을 알 수 있어요', panels: [
    { mark: '1', sky: sky.room, svg: wire('M30 180H398') + ball(110, 180, 0) + `<circle cx="214" cy="180" r="26" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="9 8"/>` + ball(318, 180, 0), cap: '한 줄이면 하나만 빼도 모두 꺼져요' },
    { mark: '2', sky: sky.room, svg: wire('M30 180H110V110H318V180H398', 1) + wire('M110 180V250H318V180') + ball(214, 110, 2) + `<circle cx="214" cy="250" r="26" fill="#6a6f95" stroke="#fff" stroke-width="5" stroke-dasharray="9 8"/>`, cap: '갈래가 다르면 다른 쪽은 켜져 있어요' }] },
});
