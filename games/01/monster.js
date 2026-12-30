// 몬스터 그리기. 가운데가 (0,0), 물리 크기 너비 54 · 높이 52. 표정: 0 얄미움, 1 겁먹음, 2 놀람
let img; export const useMonsters = i => { img = i; };
export function monster(g, i, { out, scared, tease, t = 0 }) {
  const hop = tease ? -Math.abs(Math.sin(t * 9)) * 7 : 0, puff = out ? 1 : 1 + Math.sin(t * 2.4) * .02;
  g.save(); g.translate(0, 26 + hop); g.scale(2 - puff, puff); g.drawImage(img[`mon${i % 3}${out ? 2 : scared ? 1 : 0}`], -30, -59, 60, 59); g.restore();
}
