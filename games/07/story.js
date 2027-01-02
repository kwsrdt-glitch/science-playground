// 시작 장면. show: shoot 손가락 시범, size 별 크기를 from 에서 to 로 바꿔 보임, goal 왼쪽 칸, queue 오른쪽 칸, mix 합치는 방법
export const STORY = {
  's-stay': [
    { show: 'size', from: 105, to: 52, text: '별은 <b>중력</b> 때문에 계속 줄어들어요', small: '안쪽 빨간 선까지 줄면 별이 꺼져요' },
    { show: 'shoot', text: '별 둘레를 눌러 <b>수소</b>를 넣으세요', small: '누른 채 자리를 고르고 손을 떼면 들어가요' },
    { show: 'shoot', full: 1, text: '수소 <b>4개</b>가 모이면 터지면서 별이 부풀어요', small: '이것이 핵융합이에요. 공의 숫자는 무게예요. 1이 4개 모여 4가 돼요' },
    { show: 'size', from: 105, to: 149, text: '너무 부풀면 <b>행성을 삼켜요</b>', small: '줄면 넣고, 부풀면 기다리세요. 첫 공을 넣으면 시작해요' },
  ],
  's-planet': [{ show: 'size', from: 80, to: 122, text: '행성이 <b>훨씬 가까이</b> 있어요', small: '별이 빨리 줄다가 천천히 줄다가 해요. 크기를 보고 넣으세요' }],
  's-squeeze': [
    { show: 'mix', text: '탄소는 <b>뜨거울 때</b>만 만들어져요', small: '헬륨 3개가 모여 탄소가 돼요. 4가 3개면 12예요' },
    { show: 'size', from: 125, to: 78, text: '별은 <b>작아질수록 뜨거워져요</b>', small: '노란 선 안으로 줄 때까지 참으세요. 꺼지기 전에 수소로 살리세요' },
  ],
  's-nova': [
    { show: 'size', from: 100, to: 62, text: '산소와 규소는 <b>아주 뜨거울 때</b>만 합쳐져요', small: '하늘색 선 안, 꺼지기 바로 전이에요' },
    { show: 'mix', text: '무거운 공일수록 별을 <b>조금만</b> 밀어내요', small: '철은 전혀 못 밀어내요. 위험하면 수소로 살리세요' },
  ],
};
