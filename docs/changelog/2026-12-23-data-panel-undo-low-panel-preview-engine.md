## [API 주소 실행 취소 · 좁고 낮은 데이터 패널 · 계산 엔진 없는 Preview] - 2026-12-23

### Fixed

- API 편집기의 주소 칸이 실행 취소를 따라옵니다. 전에는 취소한 주소가 칸에 남아, 눌렀다 나가기만 해도 다시 저장됐습니다. 인증 탭의 칸도 같습니다.
- 매개변수 · 헤더의 이름을 치자마자 지우면 지운 것도 저장됩니다. 전에는 앞 글자의 저장만 남을 수 있었습니다.
- 데이터 패널이 낮아도 가져오기 미리보기의 「취소」 · 「가져오기」 버튼이 보입니다. 열 목록이 먼저 줄어 스크롤됩니다. 패널의 최소 높이는 160 에서 320 으로 늘었습니다.
- 데이터 패널이 좁으면 변수 표가 가로로 스크롤됩니다. 전에는 이름과 기본값 열이 거의 보이지 않았습니다.
- 계산 엔진을 받지 못해도 Preview 가 화면을 보이고 편집을 따라갑니다. 계산 값과, 계산 열로 모으는 집계는 0 이 아니라 빈칸입니다.
- 위치: `apps/builder/src/builder/panels/datatable/hooks/useSavedDraft.ts` · `packages/shared/src/catalog/preview/receiver.ts` · `packages/shared/src/collections/rollupCells.ts`
