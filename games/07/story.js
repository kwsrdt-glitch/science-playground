// 시작 장면. 새로 알려 줄 것이 있는 단계에만 둔다. show: shoot 손가락 시범, goal 만들 것 비추기, queue 남은 공 비추기, mix 합치기 비추기, look 별 비추기
export const STORY = {
  'f-first': [
    { show: 'goal', text: '별 안에 <b>헬륨(He)</b> 1개가 있으면 성공이에요', small: '왼쪽 "만들 것"에 무엇이 몇 개 필요한지 늘 보여요' },
    { show: 'shoot', text: '별 둘레를 <b>누른 채</b> 자리를 맞추고, 손을 떼요', small: '공이 별의 가운데로 끌려가요' },
    { show: 'mix', text: '<b>짝이 맞는 공</b>끼리 닿으면 합쳐져요', small: '무엇과 무엇이 합쳐지는지는 오른쪽에 늘 보여요' },
    { show: 'queue', text: '공을 <b>아낄수록</b> 별을 더 받아요', small: '<i>★</i>이 붙은 공 두 개를 모두 남기면 별 세 개예요' },
  ],
  'f-chain': [{ show: 'shoot', text: '합쳐진 공이 또 짝을 만나면 <b>이어서</b> 합쳐져요', small: '수소 둘이 헬륨이 되고, 헬륨 둘이 탄소가 돼요' }],
  'f-keep': [
    { show: 'goal', text: '헬륨과 탄소가 <b>함께</b> 있어야 해요', small: '만들었어도 없어지면 안 돼요' },
    { show: 'mix', text: '그런데 헬륨은 탄소와 닿으면 <b>산소</b>가 돼 버려요', small: '합쳐지면 안 되는 공은 서로 떼어 놓으세요' },
    { show: 'look', of: 5, text: '<b>철(Fe)</b>은 어떤 공과도 합쳐지지 않아요', small: '벽처럼 쓸 수 있어요' },
  ],
  'f-big': [{ show: 'queue', text: '이번에는 <b>공 하나</b>로 잇달아 터뜨려 보세요', small: '어디에 넣으면 가장 많이 이어질지 먼저 살펴보세요' }],
  'f-twin': [{ show: 'shoot', text: '별이 <b>두 개</b>예요. 어느 별에 넣을지 골라요', small: '두 별에 있는 공을 모두 합쳐서 세요' }],
  'f-light': [{ show: 'shoot', text: '<b>빛</b>에 맞은 공은 한 단계 <b>가벼운 원소</b>로 쪼개져요', small: '철은 규소로, 규소는 산소로, 산소는 탄소로 바뀌어요' }],
  'f-swap': [{ show: 'queue', swap: 1, text: '지금 공과 다음 공을 <b>바꿔</b> 넣을 수 있어요', small: '오른쪽 "바꾸기"를 눌러요. 몇 번이든 바꿔도 돼요' }],
  'f-shrink': [{ show: 'shoot', text: '공을 넣을 때마다 <b>별이 줄어들어요</b>', small: '공이 별 밖으로 나가면 실패예요. 합치면 자리가 줄어요' }],
  'f-hot': [
    { show: 'look', hot: 1, text: '무거운 산소는 <b>뜨거운 가운데</b>에서만 합쳐져요', small: '산소 둘이 밝은 곳에서 만나면 규소가 돼요' },
    { show: 'goal', text: '탄소 하나는 <b>그대로 남겨야</b> 해요', small: '가장자리에서 만난 산소는 합쳐지지 않아요' },
  ],
  'f-spin': [{ show: 'shoot', text: '이 별은 <b>돌고 있어요</b>. 공이 휘어서 들어가요', small: '점선이 공이 가는 길이에요' }],
  'f-block': [{ show: 'look', block: 1, text: '<b>행성</b>이 가린 곳에는 공을 넣을 수 없어요', small: '남은 자리로만 넣어야 해요' }],
  'f-clean': [{ show: 'goal', text: '이번에는 <b>남김없이</b> 합쳐야 해요', small: '수소, 헬륨, 탄소가 하나도 남지 않고 산소가 있으면 성공이에요' }],
  'f-nova': [{ show: 'goal', text: '철이 <b>3개</b> 모이면 별이 버티지 못하고 터져요', small: '별이 점점 줄어들어요. 공이 넘치기 전에 만드세요' }],
};
