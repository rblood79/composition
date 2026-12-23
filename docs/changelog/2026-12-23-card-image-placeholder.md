## [Card 이미지 자리 색] - 2026-12-23

### Fixed

- Card 미리보기 영역의 이미지가 비어 있을 때 Preview 와 배포 화면에서도 회색 자리가 보입니다. 전에는 Canvas 만 회색이고 Preview 는 Card 바탕이 그대로 비쳤습니다. S2 `Image` 의 바탕 (`gray-100`) 과 같습니다.
- 위치: `packages/shared/src/catalog/runtime/domBinding.runtime.ts`
