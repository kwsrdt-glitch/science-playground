// ? 를 눌렀을 때 나오는 그림 설명. 428×360 안에 그린다
import { MASS, SYM, RAD } from './rules.js';
export const INK = ['#3c3350', '#1d4468', '#ffffff', '#ffffff', '#5a3d08', '#ffffff'];
const F = ['H', 'He', 'C', 'O', 'Si', 'Fe'];
export const help = img => {
  const b = (t, x, y, k = 1.7, f = '') => { const r = RAD[t] * k; return `<image href="${img[F[t] + f].src}" x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}"/><text x="${x}" y="${y - r * .24}" text-anchor="middle" font-size="${r * .68}" font-weight="800" font-family="Arial, sans-serif" fill="${INK[t]}">${MASS[t]}<tspan dx="2" font-size="${r * .42}">${SYM[t]}</tspan></text>`; };
  const s = (x, y, r) => `<image href="${img.star.src}" x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}"/>`, big = s(214, 180, 168), w = (x, y, t, z = 44) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${z}" fill="#fff" font-family="Gowun Dodum, system-ui">${t}</text>`;
  const way = d => `<path d="${d}" fill="none" stroke="#ffe2b0" stroke-width="7" stroke-linecap="round" stroke-dasharray="2 17"/>`, ring = (x, y) => `<image href="${img.ring.src}" x="${x - 74}" y="${y - 82}" width="148" height="164"/>`, ray = (x, y) => `<circle cx="${x}" cy="${y}" r="30" fill="#fff7c4" opacity=".35"/><circle cx="${x}" cy="${y}" r="17" fill="#fffbe0"/>`;
  const P = (title, a, ca, c, cb, m = ['o', 'x']) => ({ title, panels: [{ mark: m[0], sky: img['bg-space'].src, svg: a, cap: ca }, { mark: m[1], sky: img['bg-space'].src, svg: c, cap: cb }] });
  const ring2 = (r, c) => `<circle cx="214" cy="180" r="${r}" fill="none" stroke="${c}" stroke-width="5" stroke-dasharray="12 9"/>`, planet = (x, y, k = 70) => `<image href="${img.planet.src}" x="${x - k / 2}" y="${y - k / 3}" width="${k}" height="${k * .64}"/>`, arrow = (x, y, a, c) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M-30 0H14M2 -13L18 0L2 13" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
  const four = b(0, 192, 160, 1.5) + b(0, 236, 160, 1.5) + b(0, 192, 204, 1.5) + b(0, 236, 204, 1.5);
  return {
    base: P('별이 줄면 수소를 넣고, 부풀면 기다리세요', s(214, 180, 104) + ring2(74, '#ff6a5a') + four + arrow(70, 180, 0, '#9fc4ff') + arrow(358, 180, 180, '#9fc4ff'), '많이 줄었으면 수소 4개를 모아 터뜨려요', s(214, 180, 166) + b(1, 214, 180, 1.5) + planet(384, 60) + arrow(50, 180, 180, '#ffb35a'), '부풀었는데 또 넣으면 행성을 삼켜요'),
    planet: P('행성이 가까우면 조금씩 부풀리세요', s(214, 180, 112) + ring2(74, '#ff6a5a') + b(0, 192, 180, 1.5) + b(0, 236, 180, 1.5) + b(0, 214, 142, 1.5) + planet(376, 70), '수소 3개를 모아 두고, 줄면 하나를 더 넣어요', s(214, 180, 160) + planet(364, 74), '잇달아 터뜨리면 금방 행성에 닿아요'),
    squeeze: P('별이 작을수록 가운데가 뜨거워요', s(214, 180, 104) + ring2(128, '#ffd257') + b(1, 190, 166, 1.5) + b(1, 244, 166, 1.5) + b(1, 217, 212, 1.5), '노란 선 안에서는 헬륨 3개가 탄소가 돼요', s(214, 180, 164) + ring2(128, '#ffd257') + b(1, 190, 166, 1.5) + b(1, 244, 166, 1.5) + b(1, 217, 212, 1.5), '별이 크면 식어서 모여도 안 합쳐져요'),
    nova: P('꺼지기 바로 전이 가장 뜨거워요', s(214, 180, 118) + ring2(132, '#8fe0ff') + ring2(80, '#ff6a5a') + b(3, 176, 180, 1.4) + b(3, 250, 180, 1.4), '하늘색 선 안에서 산소와 규소가 합쳐져요', s(214, 180, 100) + ring2(80, '#ff6a5a') + b(5, 168, 180, 1.3) + b(5, 260, 180, 1.3), '무거운 공은 별을 거의 못 부풀려요. 수소를 챙기세요'),
  };
};
