// 내진 탑 단계. 점은 칸 번호 [가로, 세로(땅 0)], w·h 점이 놓이는 넓이와 높이, feet 땅에 닿을 수 있는 가로 번호, rooms 몬스터 방의 왼쪽 아래 점
// bars 쓸 수 있는 막대, save 이만큼 남기면 별, parts 부품(pad 고무 받침, tmd 흔들추), tm 추 무게, lim 이보다 세게 떨리면 몬스터가 놀람
// built 이미 지어져 있어 뺄 수 없는 막대(개수에 넣지 않음)
// gap 막대를 못 놓는 칸(버스 자리), span 두 건물 사이(이 번호와 다음 번호 사이는 다리만), walls·bridges 벽·다리 개수, goal 무너뜨려야 하는 빈 창고의 점
// tries 지진을 몇 번 안에 맞혀야 하는지. 별은 한 번 3개, 두 번 2개, 세 번 1개. 세 번 놓치거나 성공하면 vars의 다음 건물로 바뀐다(찍어서 맞히거나 답을 알고 다시 하는 꼼수 막기)
// q [본진, 여진]: A 크기·f 빠르기(1초에 몇 번), B·g 섞인 잔떨림, T 시간. best 점검용 별 3개 풀이
const tower = (x, h) => Array.from({ length: h }, (_, y) => [[x, y, x, y + 1], [x + 1, y, x + 1, y + 1], ...(y ? [[x, y, x + 1, y]] : [])]).flat();
const brace = (x, h, bad) => Array.from({ length: h }, (_, y) => [...(y % 2 ? [x + 1, y, x, y + 1] : [x, y, x + 1, y + 1]), ...(y === bad ? ['bad'] : [])]), NONE = { A: 0, f: 1, T: .1 };
// 9단계: 속이 상한 막대가 bad층에 있다. 13단계: 왼쪽이 빈 창고, 오른쪽이 옆집(b는 대각선을 넣은 건물)
const sick = bad => ({ built: [...tower(1, 4), ...brace(1, 4, bad)] });
const pair = (A, [h, b], [H, B]) => ({ built: [...tower(0, h), ...(b ? brace(0, h) : []), ...tower(3, H), ...(B ? brace(3, H) : [])], rooms: [[0, h], [3, H]], goal: [0, h], q: [{ A, f: 1, T: 4.5 }, NONE] });
export const LEVELS = [
  { no: 1, id: 't1', n: '첫 탑', z: 0, w: 3, h: 2, feet: [1, 2], rooms: [[1, 2]], bars: 8, save: 2, q: [{ A: .202, f: 1.14, T: 4.5 }, { A: .2, f: 1.209, T: 3.5 }], tip: '점에서 점으로 끌면 막대가 놓여요', problem: '옆으로 흔드는 힘에 네모 틀이 찌그러지는 문제', force: '힘의 분산, 관성', how: '대각선 막대로 삼각형을 만들어 힘을 나눔' },
  { no: 3, id: 't3', n: '꼭 필요한 곳', z: 0, w: 3, h: 4, feet: [1, 2], rooms: [[1, 4]], bars: 16, save: 5, q: [{ A: .082, f: .759, B: .127, g: .321, T: 4.5 }, { A: .093, f: .798, T: 3.5 }], tip: '꼭 필요한 곳에만 막대를 넣어 아끼세요', problem: '높은 탑의 아래층에 힘이 몰려 무너지는 문제', force: '힘의 분산, 공진', how: '힘이 몰리는 곳에 대각선을 넣고 나머지 막대를 아낌' },
  { no: 6, id: 't6', n: '빈 1층', z: 1, w: 3, h: 4, feet: [0, 1, 2, 3], rooms: [[1, 4]], gap: [[1, 0]], built: tower(1, 4), bars: 6, save: 1, q: [{ A: .113, f: 1.083, T: 4.5 }, { A: .118, f: 1.433, T: 3.5 }], tip: '버스 자리인 1층 가운데는 비워 두세요', problem: '1층이 비어 있는 건물의 아래층이 먼저 꺾이는 문제', force: '힘의 분산, 관성', how: '건물 바깥에 비스듬한 버팀 막대를 대어 빈 1층을 받침' },
  { no: 7, id: 't7', n: '고무 받침', z: 1, w: 3, h: 3, feet: [1, 2], rooms: [[1, 3]], bars: 12, save: 3, lim: 2.084, parts: ['pad'], q: [{ A: .081, f: 2.549, B: .017, g: 4.189, T: 4.5 }, { A: .259, f: 1.215, T: 3.5 }], tip: '몬스터가 놀라지 않게 덜 흔들리게 하세요', problem: '빠른 흔들림이 건물 위까지 전해지는 문제', force: '관성, 면진', how: '바닥에 고무 받침을 깔아 전해지는 흔들림을 줄임' },
  { no: 9, id: 't9', n: '범인 찾기', z: 1, w: 3, h: 4, feet: [1, 2], rooms: [[1, 4]], bars: 0, save: 0, walls: 1, tries: 3, vars: [2, 0, 3, 1].map(sick), q: [{ A: .069, f: 1.266, T: 4.5 }, NONE], tip: '속이 상한 층을 찾아 벽을 하나만 세우세요', problem: '겉은 멀쩡하지만 한 층이 약해진 건물이 무너지는 문제', force: '힘의 분산, 관성', how: '건물을 밀어 보고 가장 많이 기우는 층을 찾아 내진벽으로 보강함' },
  { no: 11, id: 't11', n: '흔들추', z: 2, w: 3, h: 5, feet: [1, 2], rooms: [[1, 5]], built: tower(1, 5), bars: 2, save: 1, parts: ['tmd'], tm: 2.428, q: [{ A: .133, f: .728, T: 4.5 }, { A: .135, f: 1.733, T: 3.5 }], tip: '이미 지은 건물이에요. 추를 달고 줄 길이를 맞추세요', problem: '높은 건물이 지진의 빠르기와 맞아 크게 흔들리는 문제', force: '공진, 제진, 관성', how: '추의 줄 길이를 바꿔 건물과 반대로 흔들리게 함' },
  { no: 13, id: 't13', n: '거꾸로', z: 2, w: 4, h: 5, feet: [0, 1, 3, 4], bars: 0, save: 0, tries: 3, vars: [pair(.07, [3, 0], [4, 1]), pair(.09, [4, 0], [2, 0]), pair(.055, [2, 0], [4, 1])], tip: '지진의 빠르기를 골라 빈 창고만 무너뜨리세요', problem: '같은 지진에도 건물마다 흔들리는 정도가 다른 까닭을 찾는 문제', force: '공진, 관성', how: '건물마다 흔들리는 빠르기를 견주어 창고에만 맞는 지진 빠르기를 찾음' },
  { no: 18, id: 't18', n: '건물 잇기', z: 3, w: 3, h: 5, feet: [0, 1, 2, 3], rooms: [[0, 5], [2, 3]], span: 1, built: [...tower(0, 5), ...tower(2, 3)], bars: 2, save: 1, bridges: 1, q: [{ A: .095, f: 1.298, T: 4.5 }, { A: .109, f: 1.231, T: 3.5 }], tip: '다리로 두 집을 이어 서로 붙잡게 하세요', problem: '흔들리는 빠르기가 다른 두 건물이 따로 무너지는 문제', force: '공진, 힘의 분산', how: '두 건물을 다리로 이어 서로 흔들림을 붙잡게 함' },
];
// 학번 홀짝에 따라 좌우를 뒤집는다(옆자리 탑을 그대로 따라 지을 수 없게). 지진도 함께 뒤집으므로 난이도는 똑같다
export const mirror = l => ({ ...l, ...flip(l), dir: -1, ...(l.gap && { gap: l.gap.map(([x, y]) => [l.w - x - 1, y]) }), ...(l.span != null && { span: l.w - l.span - 1 }), ...(l.vars && { vars: l.vars.map(v => flip({ ...v, w: l.w })) }) });
const flip = l => ({ ...l, ...(l.built && { built: l.built.map(b => [l.w - b[0], b[1], l.w - b[2], ...b.slice(3)]) }), ...(l.feet && { feet: l.feet.map(x => l.w - x) }), ...(l.rooms && { rooms: l.rooms.map(([x, y, m]) => [l.w - x - 1, y, m]) }), ...(l.goal && { goal: [l.w - l.goal[0] - 1, l.goal[1]] }) });
// 건물이 바뀌는 단계에서 k번째 건물
export const vary = (l, k) => l.vars ? { ...l, ...l.vars[k % l.vars.length], vars: null, k: k % l.vars.length } : l;
