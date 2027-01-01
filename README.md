# 과학 놀이터

자유학기 주제선택 수업용 웹앱. 차시마다 다른 과학 게임을 하고, 기록은 Firebase 에 모은다.

| 위치 | 내용 |
|---|---|
| `index.html`, `shared/` | 로그인, 게임 선택, 기록 전송 |
| `shared/config.js` | 기록 서버 주소. 비어 있으면 체험판(기록이 그 기기에만 남음) |
| `games/NN/` | 차시별 게임 |
| `admin.html` | 관리자 화면. Apps Script에 `Admin`으로 붙여 넣는 파일이기도 하다 |
| `server/Code.gs` | 구글 시트에 붙이는 서버. 새 게임을 추가해도 바꿀 필요 없다 |

## 기록 저장
기록은 홈페이지(dscience 저장소)의 서버 함수 `api/playground.js`가 Firebase 에 모은다. 선생님은 관리자 화면에서 엑셀로 내려받는다.
학생은 홈페이지 계정으로 들어오고 처음 한 번 학번을 적는다. 비밀번호 초기화와 계정 삭제는 홈페이지에서 한다.
`server/Code.gs`(구글 시트용)는 더 쓰지 않는다. `shared/config.js` 의 API_URL 을 비우면 도는 체험판에서만 쓴다.

## 새 차시 추가
`games/NN/game.js`에서 `export async function mount(root, ctx)`를 만들고 `shared/games.js`에 `ready: true`로 표시한다.
`ctx.record({ s: 단계, r: 'win'|'fail'|'quit'|'skip', st: 별 0~3, sc: 점수, d: 초, l: 화면이탈, sh: 과정 }, stats, 정리배열)` (한 줄 = 단계·결과·문제 상황·관련 개념·방법 등을 ' | '로 이은 글)을 단계가 끝날 때 부르면 저장, 점수 합산, 엑셀까지 이어진다. 게임 총점은 1000점이 최고. `{ unmount() }`을 돌려준다.

## 점검
`node tools/check-server.mjs` 저장과 꼼수 규칙, `node tools/check-levels.mjs` 25단계가 풀리는지, 줄이 겹치지 않는지 확인한다(번호를 붙이면 그 단계만). 줄 끊기는 사탕만 먹으면 통과하고 점수는 별 수에 따라 10·16·26·40점이다.

## 배포
Vercel 프로젝트 science-playground 의 Production Branch 는 `claude/project-thread-8kvss5`. 이 브랜치에 push 하면 배포된다.

## 달 착륙(games/02, 2차시)
25단계. 착륙하면 통과, 점수는 별 수에 따라 10·16·26·40점. `node tools/check-lander.mjs` 가 정해진 연료로 별 3개까지 되는지 확인한다. `tools/trial/lander.html` 은 게임만 따로 해 보는 시험 화면이다.

## 다리 건설(games/03, 3차시)
25단계.
이음매에서 끌어 막대를 놓고, 버스·물탱크·쇠공·기차가 지나가거나 올라가도 버티게 짓는다. 놓는 자리는 정해 두지 않는다. 단계마다 놀이 방식이 다르다: 짓기, 고치기(`mode: 'add'`), 빼기(`cut`), 모양만 바꾸기(`move`), 쇠로 바꾸기(`swap`), 쇠공 달기(`ball`), 길도 직접 놓기(`own`), 무너뜨리기(`reverse`), 점프(`fly`), 쇠공 받기·굴리기(`bin`, `low`), 지진(`quake`).
별: 통과 하나, 아껴 지으면 하나(돈을 남기거나 막대를 덜 씀), 더 센 손님까지 버티면 하나. `sim.js` 가 무게 계산, `levels.js` 가 단계 자료, `help.js` 가 그림 설명 창, `hints.js` 가 힌트(본 수만큼 3·8·16점을 깎음)다. 돈 1은 화면에서 1만 원으로 보인다. 1~5단계는 조금씩 손을 떼는 연습이고, 처음 통과하면 막대가 받은 힘(파랑 당김, 빨강 눌림)을 잠깐 보여 준다. `node tools/check-bridge.mjs [단계 시작] [끝] [횟수]` 가 `tools/bridge-solutions.json` 의 본보기로 단계마다 별 3개가 되는지, 아무렇게나 지은 다리가 얼마나 통과하는지 잰다. 게임만 따로 해 볼 때는 `tools/trial/bridge.html` 을 맨 위 폴더에 두고 연다.
본 힌트 수는 기기와 `stats.h`(서버)에 함께 남긴다. 학번 끝자리가 홀수면 좌우가 뒤집혀 보인다.

## 감염병 막기(games/04, 4차시)
18단계. 앞 단계를 통과해야 다음이 열린다. 운은 쓰지 않아 같은 수에는 늘 같은 결과가 나온다.

`rules.js` 가 번지는 규칙(차례대로 두는 마을 `vac`, 미리 놓고 지켜보는 마을 `plan`, 첫 환자 찾기 `find`, 교실 `class`, 광장 `plaza`), `levels.js` 가 단계 자료, `story.js` 가 단계를 처음 열 때 나오는 시작 장면, `help.js` 가 ? 를 누르면 나오는 그림 설명 창이다. 별은 지킨 수로 정한다(`best` 셋, `two` 둘, `pass` 하나). `node tools/check-epidemic.mjs [단계…]` 가 단계마다 가장 좋은 답과 아무렇게나 했을 때의 통과율을 잰다. 게임만 따로 해 볼 때는 `tools/trial/epidemic.html` 을 맨 위 폴더에 두고 연다.

## 회로 연결(games/05, 5차시)
24단계(전선 잇기 21, 스페셜 3: 6 밤길 배웅, 13 심술쟁이 몰기, 20 상자 속 비밀). 동그라미끼리 끌어 전선을 잇고, 조건이 모두 맞는지 확인한다. 저항·전류·전압 같은 말과 계산은 쓰지 않고 전구는 꺼짐·어두움·밝음·터짐으로만 보인다.

`rules.js` 가 회로 계산, `levels.js` 가 단계 자료, `story.js` 가 시작 장면(시작 장면 카드는 공용 `shared/story.js`), `help.js` 가 그림 설명 창이다. 별은 확인을 몇 번 만에 맞혔는지로 정하고(1번 셋, 2번 둘, 그다음 하나), 꼭 필요한 것보다 더 쓴 전선은 한 가닥에 2점씩 깎는다. 학번에 따라 좌우와 번호가 바뀌므로 글 속의 번호는 꼭 `S1`, `B1` 로 적는다. `node tools/check-circuit.mjs [단계…]` 가 모든 잇는 방법을 따져 정답과 찍어서 맞을 확률을 잰다. 게임만 따로 해 볼 때는 `tools/trial/circuit.html` 을 맨 위 폴더에 두고 연다.
