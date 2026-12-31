# 낭인 도트 모션

3D 뼈대와 천 물리로 움직이고, 화면에는 도트로 찍는 캐릭터입니다. `index.html`을 열면 바로 조작할 수 있습니다.

- `src/rig.js` 뼈대·클립 재생·역운동학 / `src/cloth.js` 옷 물리 / `src/render.js` 도트 렌더러 / `src/ronin.js` 캐릭터 / `src/moves.js` 동작표
- `src/game.js` 전투 규칙과 한 판의 흐름 / `src/room.js` 폐사당(벽·기둥·화로·바닥 예고) / `src/boss.js` 철귀 / `src/foe.js` 망자 / `src/fx.js` 불꽃·핏방울 / `src/sfx.js` 효과음 / `src/hud.js` 숫자·체력
- `npm install && npm run build` → `index.html` 다시 만들기
- `node tools/export.mjs out` → 동작별 GIF, 8방향 스프라이트(`out/sprites`, 정보는 `ronin.json`), 시연 영상 (Playwright, ffmpeg 필요)
- `node tools/test.mjs` → 전투 규칙 점검, `node tools/fight.mjs` → 전투 영상 (`"room":1,"theme":"crypt"` 이면 사당 한 판)
- `node tools/bake.mjs <UAL1.glb> <UAL2.glb> src/motion.json` → 모션 팩에서 데이터 다시 뽑기

## 조작
WASD 이동, Shift 걷기, J 연속 베기, K 내려베기, L 발도, U 돌진, I 막기, 스페이스 구르기, 끌어서 회전, 휠로 거리. 폰에서는 조이스틱과 버튼.

## 철귀
베기는 막을 수 있고, 막으면 자세가 깎입니다. 붉은 원(내려찍기·도약)은 구르기로 벗어나고, 돌진은 기둥에 부딪히게 하면 4초 기절합니다. 생명력 절반에서 2단계: 더 빨라지고, 내려찍으면 충격파가 퍼지고, 망자를 부릅니다.

## 사용한 자료
- 모션과 기본 몸: [Universal Animation Library](https://opengameart.org/content/universal-animation-library), [Universal Animation Library 2](https://opengameart.org/content/universal-animation-library-2), Quaternius (CC0)
- [three.js](https://threejs.org) (MIT)
