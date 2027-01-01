// 내진 탑 설명 창의 장면. 게임에 쓰는 그림을 그대로 놓는다
const here = n => new URL(`img/${n}.webp`, import.meta.url).href, RED = '#e2452f';
export function scenes(img) {
  const I = (n, x, y, w, r = 0) => { const h = w * img[n].height / img[n].width; return `<image href="${here(n)}" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" transform="rotate(${r} ${x} ${y})"/>`; };
  const bar = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) + 12; return `<image href="${here('bar')}" x="${-l / 2}" y="-9" width="${l}" height="18" preserveAspectRatio="none" transform="translate(${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}) rotate(${Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI})"/>`; };
  const A = (d, c) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
  const sway = (x, y, c, w = 22) => A(`M${x - w} ${y}h${w * 2}M${x - w + 11} ${y - 11}l-11 11l11 11M${x + w - 11} ${y - 11}l11 11l-11 11`, c);
  // 탑: 왼쪽 아래 (x, y), 한 칸 s, 층 n, 위로 갈수록 밀림 lean, 대각선 층 d
  const tower = (x, y, s, n, lean, d, face, pad) => { const P = (i, j) => [x + i * s + lean * j, y - j * s + Math.abs(lean) * j * .12]; let o = I('stone', x, y + 10, 46) + I('stone', x + s, y + 10, 46); if (pad) o = I('stone', x, y + 24, 46) + I('stone', x + s, y + 24, 46) + I('pad', x, y + 6, 54) + I('pad', x + s, y + 6, 54);
    for (let j = 0; j < n; j++) { if (d) o += j % 2 ? bar(P(0, j), P(1, j + 1)) : bar(P(1, j), P(0, j + 1)); o += bar(P(0, j), P(0, j + 1)) + bar(P(1, j), P(1, j + 1)); if (j < n - 1) o += bar(P(0, j + 1), P(1, j + 1)); }
    const a = P(0, n), b = P(1, n), r = s + 12; o += I('room', (a[0] + b[0]) / 2, a[1] - r / 2 + 6, r) + I(face, (a[0] + b[0]) / 2, a[1] - r * .4, r * .62); for (let j = 0; j <= n; j++) o += I('joint', ...P(0, j), 20) + I('joint', ...P(1, j), 20); return o; };
  const hang = (x, y, len, a) => { const r = a * Math.PI / 180, X = x + Math.sin(r) * len, Y = y + Math.cos(r) * len; return `<path d="M${x} ${y}L${X} ${Y}" stroke="#4a3b35" stroke-width="5"/>` + I('ball', X, Y + 14, 52, -a) + I('joint', x, y, 26); };
  // 지진 물결(흰색)과 탑 물결(주황)
  const two = (a, b) => { const w = (f, c) => { let d = ''; for (let i = 0; i <= 80; i++) d += `${i ? 'L' : 'M'}${124 + i * 2.25} ${(52 - Math.sin(i / 80 * 6.2832 * 2 * f) * 17).toFixed(1)}`; return `<path d="${d}" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`; }; return '<rect x="110" y="22" width="208" height="60" rx="14" fill="#3a5375"/>' + w(b, '#fff') + w(a, '#ffb52e'); };
  const S = (z, title, a, b) => ({ title, panels: [a, b].map(([mark, svg, cap]) => ({ mark, sky: here('sky' + z), svg, cap })) });
  const frame = (P, n, br) => { let o = ''; for (let j = 0; j < n; j++) { if (br(j)) o += bar(P(0, j), P(1, j + 1)); o += bar(P(0, j), P(0, j + 1)) + bar(P(1, j), P(1, j + 1)); if (j < n - 1) o += bar(P(0, j + 1), P(1, j + 1)); } return o; };
  const head = (P, n, s, face) => { const a = P(0, n), b = P(1, n), r = s + 12; let o = I('room', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - r / 2 + 6, r) + I(face, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - r * .4, r * .62); for (let j = 0; j <= n; j++) o += I('joint', ...P(0, j), 20) + I('joint', ...P(1, j), 20); return o; };
  const barn = (x, y, w) => I('barn', x, y - w * .4, w);
  // 6단계: 버스가 선 빈 1층. 바깥 버팀대가 있거나(0) 1층만 꺾이거나(lean)
  const base6 = l => { const s = 84, P = (i, j) => [172 + i * s + (j ? l : 0), 300 - j * s + (j ? l * .15 : 0)]; return I('bus', 214, 272, 66) + (l ? '' : I('stone', 88, 310, 46) + I('stone', 340, 310, 46) + bar([88, 300], P(0, 1)) + bar([340, 300], P(1, 1)) + I('joint', 88, 300, 20) + I('joint', 340, 300, 20)) + I('stone', 172, 310, 46) + I('stone', 256, 310, 46) + frame(P, 2, j => j) + head(P, 2, s, l ? 'scared' : 'cheer'); };
  // 9단계: 2층만 많이 기운 건물(0), 그 층에 벽(1)
  const sick = w => { const s = 70, P = (i, j) => [178 + i * s + (!w && j > 1 ? 26 : 0), 312 - j * s]; return I('stone', 178, 322, 42) + I('stone', 248, 322, 42) + frame(P, 3, () => 1) + (w ? I('wall', 213, 207, 62) : '') + head(P, 3, s, w ? 'cheer' : 'worry'); };
  // 18단계: 키가 다른 두 집
  const duo = l => { const s = 62, A = (i, j) => [110 + i * s - l * j * 9, 318 - j * s], B = (i, j) => [256 + i * s + l * j * 12, 318 - j * s], f = l ? 'scared' : 'cheer'; return [110, 172, 256, 318].map(x => I('stone', x, 327, 38)).join('') + frame(A, 3, () => 0) + frame(B, 2, () => 0) + (l ? '' : I('bridge', 214, 185, 84)) + head(A, 3, s, f) + head(B, 2, s, f); };
  return {
    1: () => S(0, '지진에서 몬스터를 지키세요', ['o', tower(174, 296, 84, 2, 0, 1, 'cheer'), '세모를 만들면 버텨요'], ['x', tower(150, 296, 84, 2, 26, 0, 'scared') , '네모만 쌓으면 찌그러져요']),
    3: () => S(0, '밀어 보고 지진 물결과 견주세요', ['o', tower(174, 306, 74, 2, 0, 1, 'cheer') + two(2.5, 1), '물결이 서로 다르면 덜 흔들려요'], ['x', tower(156, 306, 74, 2, 22, 0, 'scared') + two(1.1, 1), '물결이 비슷하면 크게 흔들려요']),
    6: () => S(1, '빈 1층을 받쳐 주세요', ['o', base6(0) , '바깥에서 비스듬히 받쳐요'], ['x', base6(30), '아래가 비면 1층부터 꺾여요']),
    7: () => S(1, '고무 받침을 깔아 보세요', ['o', tower(174, 282, 84, 2, 0, 0, 'cheer', 1), '땅이 흔들려도 덜 전해져요'], ['x', tower(174, 296, 84, 2, 0, 1, 'scared') + sway(100, 130, RED) + sway(334, 130, RED), '받침이 없으면 몬스터가 놀라요']),
    9: () => S(1, '약한 층을 찾아 벽을 세우세요', ['1', sick(0) + sway(112, 130, '#f5a92e'), '밀어 보면 약한 층이 가장 많이 기울어요'], ['2', sick(1), '그 층에 벽을 세우고 지진을 일으키세요']),
    11: () => S(2, '흔들추의 줄 길이를 맞추세요', ['1', hang(214, 70, 78, 24) + hang(214, 70, 78, -24), '줄이 짧으면 빨리 흔들려요'], ['2', hang(214, 50, 190, 15) + hang(214, 50, 190, -15), '줄이 길면 천천히 흔들려요']),
    13: () => S(2, '빈 창고만 무너뜨리세요', ['1', two(1.07, 1) + barn(214, 300, 130), '지진 물결을 창고 물결에 맞추세요'], ['x', tower(164, 300, 84, 1, 22, 1, 'scared'), '옆집까지 무너지면 안 돼요']),
    18: () => S(3, '두 집을 다리로 이으세요', ['o', duo(0), '서로 붙잡아 덜 흔들려요'], ['x', duo(1), '따로 서면 저마다 크게 흔들려요']),
  };
}
