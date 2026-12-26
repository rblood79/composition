# ADR-003 · PixiJS 렌더러 교체

**Status** Superseded · [ADR-900](900-unified-skia-rendering-engine.md)

과거에는 PixiJS가 일부 이벤트와 히트 테스트를 담당하는 중간 단계가 있었다. 이 경로는 제거됐다.

- [CatalogCanvas](../../../apps/builder/src/builder/workspace/canvas/catalog/CatalogCanvas.tsx)가 CanvasKit과 Skia로 편집 화면을 그린다. [프레임 스케줄러](../../../apps/builder/src/builder/workspace/canvas/skia/frameScheduler.ts)가 다시 그릴 시점을 조정한다.
- 레이아웃은 [Rust 엔진](../../../packages/engine/src/)과 [WASM 연결부](../../../apps/builder/src/builder/workspace/canvas/wasm-bindings/layoutBridge.ts), 위치 조회는 [공간 인덱스](../../../apps/builder/src/builder/workspace/canvas/wasm-bindings/spatialIndex.ts)에서 확인한다.
- [포인터·선택 처리](../../../.claude/rules/canvas-interaction.md)와 [화면 갱신 규칙](../../../.claude/rules/canvas-rendering.md)에 구현 경계가 정리돼 있다.

[정리 전 원문](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/completed/003-canvas-rendering.md)
