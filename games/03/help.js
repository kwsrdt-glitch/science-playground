// 다리 건설 설명 창의 장면. 게임에 쓰는 그림을 그대로 놓는다. 정답 모양은 보여 주지 않고 원리만 알려 준다
const here = n => new URL(`img/${n}.webp`, import.meta.url).href;
export function scenes(img) {
  const I = (n, x, y, w, r = 0) => { const h = w * img[n].height / img[n].width; return `<image href="${here(n)}" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" transform="rotate(${r} ${x} ${y})"/>`; };
  const on = (n, x, y, w, r = 0) => I(n, x, y - w * img[n].height / img[n].width / 2, w, r); // 바닥이 y에 닿게
  const bar = (a, b, n = 'bar', t = 18) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) + (n === 'bar' ? 12 : 0); return `<image href="${here(n)}" x="${-l / 2}" y="${-t / 2}" width="${l}" height="${t}" preserveAspectRatio="none" transform="translate(${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}) rotate(${Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI})"/>`; };
  const dot = (...p) => p.map(a => I('joint', ...a, 20)).join(''), line = (...p) => p.slice(1).map((b, i) => bar(p[i], b)).join('');
  const arrow = (x, y, d = 40) => `<path d="M${x} ${y}v${d}m-12 -13l12 13l12 -13" fill="none" stroke="#e2452f" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
  const land = (x, y, w, n, f) => `<svg x="${x}" y="${y}" width="${w}" height="${360 - y}" viewBox="0 0 ${w} ${360 - y}"><g ${f ? `transform="translate(${w} 0) scale(-1 1)"` : ''}><image href="${here(n)}" x="${w - 190}" y="0" width="200" height="${200 * img[n].height / img[n].width}"/><image href="${here(n)}" x="${w - 190}" y="0" width="200" height="${200 * img[n].height / img[n].width}" transform="translate(0 ${400 * img[n].height / img[n].width - 1}) scale(1 -1)"/></g></svg>`;
  const S = (z, title, a, b) => ({ title, panels: [a, b].map(([mark, svg, cap]) => ({ mark, sky: here('sky' + z), svg, cap })) });
  // 길 네 칸 밑에 세모(1) 또는 네모(0)
  const under = tri => { const y = tri ? [0, 0, 0, 0, 0] : [0, 30, 52, 30, 0], T = i => [94 + i * 60, 190 + y[i]], U = i => tri ? [124 + i * 60, 244] : [94 + i * 60 + (i - 2) * 4, 244 + y[i]]; let o = land(0, 182, 92, 'soil') + land(336, 182, 92, 'soil', 1);
    if (tri) for (let i = 0; i < 4; i++) o += line(T(i), U(i), T(i + 1)) + (i < 3 ? bar(U(i), U(i + 1)) : ''); else for (let i = 1; i < 4; i++) o += bar(T(i), U(i)) + (i < 3 ? bar(U(i), U(i + 1)) : '');
    for (let i = 0; i < 4; i++) o += bar(T(i), T(i + 1), 'deck', 20); for (let i = 0; i < 5; i++) o += dot(T(i)); for (let i = tri ? 0 : 1; i < 4; i++) o += dot(U(i)); return o + on('bus', 214, tri ? 182 : 234, 96); };
  // 좁은 두 자리 위의 물탱크 하나: 세모로 벌리거나, 네모로 쌓거나
  const tower = tri => { const d = tri ? 0 : 42, A = [188, 306], B = [240, 306], C = [164 + d, 206 + d * .2], D = [264 + d, 206 + d * .3], E = [214 + d * .5, 206], top = tri ? [[150, 110], [214, 110], [278, 110]] : [[188 + 74, 124], [240 + 74, 138]];
    let o = I('stone', A[0], 322, 48) + I('stone', B[0], 322, 48); if (tri) o += line(A, C, top[0], E, top[2], D, B, E, A) + line(C, E, D) + line(...top) + dot(A, B, C, D, E, ...top) + on('tank', 214, 102, 78); else { const P = [188 + 32, 214], Q = [240 + 32, 220]; o += line(A, P, top[0], top[1], Q, B) + bar(P, Q) + dot(A, B, P, Q, ...top) + on('tank', 290, 126, 78, 14); } return o; };
  const ledge = up => { const s = 62, T = i => [112 + i * s, 196]; let o = land(0, up ? 106 : 182, 112, 'rock'); if (up) o += bar([112, 120], T(3), 'rope', 12); else o += line([112, 300], [205, 246], T(3)) + bar([205, 246], T(1)) + dot([112, 300], [205, 246]); for (let i = 0; i < 4; i++) o += bar(T(i), T(i + 1), 'deck', 20); for (let i = 0; i < 5; i++) o += dot(T(i)); if (up) o += dot([112, 120]); return o + on('fat', T(3)[0], 186, 64) + arrow(T(3)[0] + 52, 120); };
  const ship = ok => { const T = i => [70 + i * 48, 190]; let o = `<rect x="52" y="312" width="324" height="60" fill="#5ba6cb"/>` + on('cargo', 214, 326, 170) + land(0, 182, 68, 'rock') + land(360, 182, 68, 'rock', 1); const P = [166, 92], Q = [262, 92];
    if (ok) o += line(T(0), [118, 122], P, Q, [310, 122], T(6)) + line([118, 122], T(1)) + line([310, 122], T(5)) + bar(P, T(2), 'rope', 11) + bar(Q, T(4), 'rope', 11) + bar(P, T(3), 'rope', 11) + bar(Q, T(3), 'rope', 11) + dot([118, 122], P, Q, [310, 122]); else o += line(T(1), [142, 240], [190, 240], [238, 240], [286, 240], T(5)) + line([142, 240], T(2), [190, 240], T(3), [238, 240], T(4), [286, 240]) + dot([142, 240], [190, 240], [238, 240], [286, 240]);
    for (let i = 0; i < 6; i++) o += bar(T(i), T(i + 1), 'deck', 18); for (let i = 0; i < 7; i++) o += dot(T(i)); return o; };
  return {
    1: () => S(0, '버스가 건널 다리를 지으세요', ['o', under(1), '세모로 이으면 버텨요'], ['x', under(0), '네모만 이으면 찌그러져요']),
    6: () => S(1, '높은 물탱크를 받쳐 주세요', ['o', tower(1), '세모로 벌려 올리면 버텨요'], ['x', tower(0), '네모만 쌓으면 옆으로 쓰러져요']),
    7: () => S(3, '전망대를 붙잡아 주세요', ['1', ledge(0), '나무로 밑에서 받칠 수 있어요'], ['2', ledge(1), '줄로 위에서 당길 수 있어요']),
    12: () => S(2, '배가 지나갈 자리를 비우세요', ['o', ship(1), '길 위쪽에 지으면 배가 지나가요'], ['x', ship(0), '배가 지나갈 자리는 막을 수 없어요']),
  };
}
