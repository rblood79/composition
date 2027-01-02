## [목록에 없는 값은 새로 저장되지 않는다] - 2027-01-02

### Changed

- **선택지가 정해진 속성 (ADR-359 Phase 3)**: AI · Code 보기 · 명령으로 목록 밖 값 (예: 버튼 `size="XXL"`) 을 쓰면 안내와 함께 거절한다. 이미 파일에 있는 값은 그대로 열리고 남는다. 언어 · 시간대 · 링크 창 이름 · 아바타 크기는 목록 밖 값도 쓸 수 있다.
  - 위치: `apps/builder/src/builder/catalogRuntime/newValueCheck.ts`
