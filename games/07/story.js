// 시작 장면. show: look 욕조, pool 물, dig 흙 파기 시범(답이 아닌 곳), rock 바위, hot·cold 돌에 닿은 물이 바뀌는 모습, crack 틈, star 별
export const STORY = {
  'w-flow': [
    { show: 'look', text: '몬스터의 <b>욕조에 물이 없어요</b>', small: '물은 땅속에 갇혀 있어요. 물이 들어가야 씻을 수 있어요' },
    { show: 'dig', text: '손가락으로 <b>흙을 긁으면</b> 길이 생겨요', small: '파낸 흙은 되돌릴 수 없지만 처음부터 다시 할 수 있어요' },
    { show: 'rock', text: '<b>바위</b>는 팔 수 없어요', small: '바위를 돌아서 가는 길을 찾아야 해요' },
    { show: 'look', text: '동그란 물 표시가 다 차면 <b>성공</b>이에요', small: '물이 별에 닿으면 별을 얻어요. 별은 세 개예요' },
  ],
  'w-up': [
    { show: 'look', text: '이번 욕조는 <b>물보다 높은 곳</b>에 있어요', small: '물은 위로 흐르지 못해요' },
    { show: 'hot', text: '<b>뜨거운 돌</b>에 닿은 물은 수증기가 돼요', small: '수증기는 위로 올라가요' },
    { show: 'cold', text: '<b>찬 돌</b>에 닿은 수증기는 다시 물이 돼요', small: '물이 되면 다시 아래로 흘러요' },
    { show: 'star', text: '<b>별로 보낸 물</b>은 욕조로 돌아오지 않아요', small: '욕조가 다 차면 끝나요. 물을 언제 얼마나 별로 보낼지 생각해 보세요' },
  ],
  'w-mud': [
    { show: 'pool', text: '이번 물은 <b>흙탕물</b>이에요', small: '흙탕물이 욕조에 들어가면 실패예요' },
    { show: 'hot', text: '흙탕물이 끓으면 <b>흙은 남고</b> 수증기만 올라가요', small: '수증기가 식으면 깨끗한 물이 돼요' },
  ],
  'w-ice': [
    { show: 'crack', text: '돌 사이에 <b>틈</b>이 있어요', small: '틈으로 빠진 물은 다시 쓸 수 없어요' },
    { show: 'ice', text: '<b>찬 돌</b>에 닿은 물은 얼음이 돼요', small: '얼음은 흐르지 않아요. 깨끗한 물은 넉넉하지 않으니 아껴 쓰세요' },
  ],
};
