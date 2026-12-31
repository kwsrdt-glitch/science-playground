// 달 착륙 설명 창의 장면. 게임에 쓰는 그림을 그대로 놓고 화살표만 덧그린다
const GREEN = '#35ad63', RED = '#e2452f';
const here = n => new URL(`img/${n}.webp`, import.meta.url).href;
let uid = 0;
export function scenes(img) {
  // 그림: 가운데 (x, y), 너비 w, 기울기 r
  const I = (n, x, y, w, r = 0) => { const h = w * img[n].height / img[n].width; return `<image href="${here(n)}" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" transform="rotate(${r} ${x} ${y})"/>`; };
  const fill = (z, shape) => { const id = 'hs' + ++uid; return `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" width="260" height="260"><image href="${here('soil' + z)}" width="260" height="260"/></pattern></defs><g fill="url(#${id})" stroke="${['#56526c', '#8c3e28', '#6ea0b9', '#543e30'][z]}" stroke-width="5">${shape}</g>`; };
  const G = (z, x, y, w, h) => fill(z, `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/>`);
  const P = (z, x, y, r) => fill(z, `<circle cx="${x}" cy="${y}" r="${r}"/>`);
  const A = (d, c = GREEN) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`;
  const down = (x, y, len, c) => A(`M${x} ${y}v${len}m-20 -20l20 22l20 -22`, c);
  const up = (x, y, len, c) => A(`M${x} ${y}v-${len}m-20 20l20 -22l20 22`, c);
  const right = (x, y, len, c) => A(`M${x} ${y}h${len}m-20 -20l22 20l-22 20`, c);
  // 착륙장과 그 아래 땅 (가운데 x, 윗면 y)
  const pad = (z, x, y, w = 196, flag = true, name = 'pad') => G(z, x - w / 2 + 6, y + 30, w - 12, 160) + I(name, x, y + w * img[name].height / img[name].width / 2 - 2, w) + (flag ? I('flag', x + w * .4, y - 34, 56) : '');
  const ice = (x, y) => `<image href="${here('iceb')}" x="${x - 92}" y="${y - 6}" width="184" height="16" preserveAspectRatio="none"/>`;
  const wind = (x, y) => Array.from({ length: 7 }, (_, i) => `<path d="M${x - 60 + i * 20} ${y - (i % 3) * 40}v-60" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`).join('');
  const purple = '<rect width="428" height="360" fill="#7a5ce0" opacity=".28"/>';
  const rope = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#4a3b35" stroke-width="5"/>`;
  const S = (z, title, a, b) => ({ title, panels: [a, b].map(([mark, svg, cap]) => ({ mark, sky: here('sky' + z), svg, cap })) });
  return {
    1: () => S(0, '깃발에 살살 착륙하세요',
      ['o', pad(0, 214, 270) + I('ship-happy', 200, 180, 130) + down(316, 110, 50), '천천히 내려오면 착륙해요'],
      ['x', pad(0, 214, 270) + I('ship-scared', 200, 140, 130) + down(316, 60, 160, RED), '너무 빠르면 부서져요']),
    4: () => S(0, '연료통을 먹으며 가세요',
      ['o', I('ship', 150, 190, 130, 22) + I('fire1', 126, 270, 44, 202) + I('can', 310, 130, 76) + A('M225 165L265 148m-30 -6l32 5l-18 27'), '닿으면 연료가 채워져요'],
      ['x', G(0, -20, 300, 470, 90) + I('ship-sad', 214, 150, 130, -12) + down(214, 235, 40, RED), '연료가 없으면 떨어져요']),
    5: () => S(0, '손님을 태워 깃발에 착륙하세요',
      ['1', I('padfly', 214, 282, 230) + I('guest', 160, 240, 66) + I('ship', 262, 204, 120) + A('M40 325H130M60 307l-20 18l20 18', '#fff') + A('M298 325H388M368 307l20 18l-20 18', '#fff'), '움직이는 곳의 손님을 태워요'],
      ['2', pad(0, 214, 270) + I('ship-happy', 200, 180, 130) + I('guest', 90, 238, 66), '깃발에 착륙하면 내려요']),
    7: () => S(1, '바람을 타고 올라가세요',
      ['o', I('vent', 200, 310, 150) + wind(200, 270) + I('ship-happy', 200, 130, 120) + up(330, 210, 110), '바람 위에서는 떠올라요'],
      ['x', G(1, -20, 310, 470, 80) + I('ship-sad', 214, 200, 120) + down(214, 262, 30, RED), '그냥 오르면 연료가 모자라요']),
    8: () => S(1, '상자를 옮긴 뒤 깃발로 가세요',
      ['1', G(1, -20, 312, 470, 80) + rope(214, 130, 214, 268) + I('ship', 214, 100, 116) + I('crate', 214, 284, 76), '가까이 가면 걸려요'],
      ['2', G(1, -20, 312, 470, 80) + '<rect x="144" y="304" width="140" height="16" rx="8" fill="#f7bd45"/>' + rope(214, 110, 214, 220) + I('ship', 214, 80, 116) + I('crate', 214, 238, 76) + down(322, 190, 80), '노란 자리에 내려놓아요']),
    11: () => S(2, '깃발에 착륙하세요. 얼음이라 미끄러워요',
      ['o', pad(2, 214, 260) + ice(214, 260) + I('ship-happy', 200, 195, 130) + down(214, 50, 62), '위에서 똑바로, 살살'],
      ['x', pad(2, 214, 260, 196, false) + ice(214, 260) + I('ship-scared', 322, 214, 130, 28) + A('M70 110L220 165m-30 -30l32 32l-44 6', RED), '옆으로 오면 미끄러져요']),
    12: () => S(2, '단추를 눌러 문을 여세요',
      ['1', G(2, -20, 300, 470, 90) + I('btn2', 214, 288, 130) + I('ship', 214, 208, 120) + down(214, 60, 60), '단추 위에 착륙해요'],
      ['2', G(2, -20, 196, 150, 46) + G(2, 298, 196, 150, 46) + `<g transform="translate(352 219) rotate(90)">${I('door', 0, 0, 40)}</g>` + I('ship-happy', 214, 130, 116) + down(214, 210, 100), '문이 열리면 지나가요']),
    14: () => S(2, '떨어지는 고드름을 조심하세요',
      ['o', G(2, -20, -40, 470, 80) + I('icicle', 300, 190, 70, 180) + down(300, 250, 50, '#fff') + I('ship', 115, 180, 116), '먼저 떨어뜨리고 지나가요'],
      ['x', G(2, -20, -40, 470, 80) + I('icicle', 214, 125, 70, 180) + I('ship-scared', 214, 225, 130), '바로 밑에 있으면 맞아요']),
    15: () => S(2, '불꽃으로 얼음을 녹이세요',
      ['1', `<image href="${here('iceb')}" x="94" y="262" width="240" height="70" preserveAspectRatio="none"/>` + G(2, -20, 262, 110, 70) + G(2, 338, 262, 110, 70) + I('ship', 214, 110, 120) + I('fire2', 214, 220, 60, 180), '불꽃을 얼음에 대요'],
      ['2', G(2, -20, 262, 110, 70) + G(2, 338, 262, 110, 70) + I('ship-happy', 214, 230, 116) + down(214, 80, 70), '녹으면 길이 열려요']),
    16: () => S(3, '별이 한가운데로 당겨요',
      ['o', P(3, 214, 70, 110) + I('pad', 214, 196, 150, 180) + I('ship-happy', 214, 262, 116, 180), '발을 별 쪽으로 착륙해요'],
      ['x', P(3, 214, 70, 110) + I('pad', 214, 196, 150, 180) + I('ship-scared', 214, 268, 116) + up(330, 300, 80, RED), '거꾸로 닿으면 부서져요']),
    18: () => S(3, '운석이 비킬 때 지나가세요',
      ['o', I('rock', 250, 90, 110) + up(350, 130, 70, '#fff') + I('ship-happy', 130, 260, 116, 70) + right(215, 262, 120), '비켜 가면 지나가요'],
      ['x', I('rock', 270, 190, 120) + I('ship-scared', 165, 190, 116, 70) + right(40, 290, 130, RED), '부딪히면 부서져요']),
    20: () => S(3, '착륙장이 별과 함께 돌아요',
      ['o', P(3, 214, 370, 160) + I('pad', 214, 207, 150) + I('ship-happy', 190, 130, 110) + right(280, 180, 90, '#fff') + right(250, 90, 90), '도는 쪽으로 따라가며 내려요'],
      ['x', P(3, 214, 370, 160) + I('pad', 214, 207, 150) + I('ship-scared', 290, 140, 110, -30) + right(60, 180, 90, '#fff') + A('M380 60L310 90m20 -30l-24 32l40 6', RED), '마주 오면 넘어져요']),
    21: () => S(0, '보라색에서는 위로 떨어져요',
      ['o', purple + G(0, -20, -60, 470, 90) + I('pad', 214, 46, 190, 180) + I('flag', 300, 98, 56, 180) + I('ship-happy', 214, 124, 120, 180) + up(214, 280, 60), '몸을 뒤집어 착륙해요'],
      ['x', purple + G(0, -20, -60, 470, 90) + I('ship-scared', 214, 120, 120) + up(214, 290, 80, RED), '그대로면 천장에 부딪혀요']),
  };
}
