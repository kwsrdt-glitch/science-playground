// 세대 진화 생존 단계 자료. 시험판에는 2·4·5·11단계만 있다. 번호는 계획서와 같다
// ph 철(차례대로, 25초씩): ground 땅빛, cold 추위, heat 더위, food 1초에 나는 먹이, small·large 1초에 오는 작은·큰 천적, name·icon 위쪽 표시, about 고르는 화면의 설명
// of 철 사이에 태어나는 새끼 셋(+ 생김, - 없어짐). sol 본보기로 고르는 번호. dare 셋째 별
// 고치면 node tools/check-evolve.mjs 로 다시 잰다
export const CUT = [0, 3, 8, 16];
const spring = { name: '봄', icon: 'i-spring', ground: 'green', about: '풀밭이에요' };
export const LEVELS = [
  { id: 'e-winter', no: 2, name: '첫 겨울', aim: '겨울이 끝날 때까지 살아남아요', problem: '추운 겨울이 오는 곳에서 끝까지 살아남기', about: '환경에 맞는 특징을 가진 생물이 살아남음', way: '겨울이 오기 전에 추위에 강한 특징을 준비함',
    dare: { text: '큰 몸 없이 겨울나기', ok: g => !g.ever.includes('big') }, sol: [1, 1, 0],
    hints: ['털은 지금 안 쓰여도 겨울에 꼭 필요해요', '겨울 전에 털을 얻을 기회는 첫 번째뿐이에요', '털, 긴 다리, 흰 몸 차례로 골라 보세요'],
    ph: [{ ...spring, small: .5 }, { ground: 'green', name: '천적 떼', icon: 's1', about: '작은 천적이 많이 와요', small: .9, large: .07 }, { ground: 'white', name: '겨울', icon: 'i-cold', cold: 1, about: '추우면 배가 두 배 넘게 빨리 고파요', small: .6, large: .08 }, { ground: 'white', name: '한겨울', icon: 'i-cold', cold: 1, about: '먹이는 줄고 큰 천적이 늘어요', small: .7, large: .11, food: .95 }],
    of: [['+legs', '+fur', '+thorn'], ['+big', '+legs', '+white'], ['+white', '+green', '+eyes']] },
  { id: 'e-herd', no: 4, name: '떼를 먹이로', aim: '열매가 사라져도 살아남아요', problem: '먹이가 사라지고 작은 천적만 늘어나는 곳에서 살아남기', about: '몸집에 따라 먹을 수 있는 것이 달라짐', way: '큰 몸을 골라 작은 천적을 먹이로 삼음',
    dare: { text: '작은 천적 40마리 먹기', ok: g => g.prey >= 40 }, sol: [1, 2, 1],
    hints: ['열매가 사라지면 무엇을 먹을 수 있을지 생각하세요', '몸이 크면 작은 천적이 무서워하며 도망가요', '첫 번째는 긴 다리, 두 번째는 큰 몸을 고르고, 도망가는 떼를 쫓아가세요'],
    ph: [{ ...spring, small: .7 }, { ground: 'green', name: '천적 떼', icon: 's1', about: '작은 천적이 몰려오고 열매가 줄어요', small: 2, food: .45 }, { ground: 'green', name: '흉년', icon: 'i-dry', about: '열매가 거의 없어요', small: 2.5, food: .15 }, { ground: 'green', name: '더 큰 떼', icon: 's1', about: '열매는 없고 천적만 더 많아요', small: 3, food: .05 }],
    of: [['+green', '+legs', '+fur'], ['+thorn', '+eyes', '+big'], ['+eyes', '+white', '+legs']] },
  { id: 'e-hide', no: 5, name: '안 보이면 산다', aim: '큰 천적이 가득한 땅에서 살아남아요', problem: '땅빛이 바뀌는 곳에서 큰 천적을 피해 살아남기', about: '몸빛이 둘레와 비슷하면 천적의 눈에 잘 띄지 않음', way: '땅빛에 맞는 몸빛을 고르고 천적이 오면 가만히 숨음',
    dare: { text: '큰 천적에게 두 번까지만 물리기', ok: g => g.bit <= 2 }, sol: [0, 1, 2],
    hints: ['땅과 몸의 빛깔이 같으면 천적이 못 알아봐요', '위쪽 그림에서 다음 땅이 무슨 빛깔인지 보세요', '풀색 몸, 흰 몸, 모래색 몸 차례로 고르고, 천적이 오면 멈추세요'],
    ph: [{ ...spring, small: .4, large: .08, drain: 4 }, { ground: 'green', name: '풀밭', icon: 'b-walk', about: '큰 천적이 많아져요', large: .4, food: 1, drain: 4.1 }, { ground: 'white', name: '눈밭', icon: 'b-walk', about: '땅이 하얘져요. 춥지는 않아요', large: .5, food: 1, drain: 4.1 }, { ground: 'sand', name: '모래밭', icon: 'b-walk', about: '땅이 모래색이 돼요', large: 0.55, food: 1, drain: 4.1 }],
    of: [['+green', '+big', '+white'], ['+legs', '+white', '+thorn'], ['+eyes', '+thorn', '+sand']] },
  { id: 'e-bug', no: 11, kind: 'bug', name: '천적이 되어 보기', aim: '흰 벌레를 가장 많이 남겨요', problem: '천적이 되어 벌레를 잡으며 흰 벌레가 늘어나게 하기', about: '살아남은 생물을 닮은 새끼가 늘어남(자연 선택)', way: '눈에 잘 안 띄는 벌레를 찾아 잡아 흰 벌레가 살아남게 함',
    want: 'white', stars: [14, 18, 22], time: 20, hawk: 3.2, grounds: ['green', 'green', 'sand', 'sand'], first: ['white', 'white', 'white', 'white', 'white', ...Array(10).fill('green'), ...Array(9).fill('sand')],
    hints: ['잡은 벌레가 아니라 남은 벌레가 새끼를 낳아요', '눈에 잘 띄는 흰 벌레는 건드리지 마세요', '땅과 빛깔이 같은 벌레가 많이 숨어 있어요. 움직일 때를 노리세요'] },
];
