# ADR-004 · Preview iframe과 메시지 경계

**Status** Accepted · 2024-01-01

## 결정

Builder와 사용자 페이지가 서로 다른 문서에서 스타일과 테마를 적용하도록 iframe을 사용한다. [Builder 측 프레임](../../../apps/builder/src/builder/workspace/canvas/catalog/CatalogPreviewFrame.tsx)은 같은 출처의 `preview.html?catalog=1&compare=1`을 연다. 이 분리만으로 임의 코드를 안전하게 실행할 수 있다고 가정하지 않는다.

## 동기화

1. [Preview 진입점](../../../apps/builder/src/preview/catalog/catalogPreviewApp.ts)이 수신기를 설치하고 부모 창에 `PREVIEW_READY`를 보낸다. Builder는 보낸 창이 해당 iframe의 `contentWindow`인지, 출처가 현재 페이지와 일치하는지 확인한다.
2. [Builder 채널](../../../apps/builder/src/builder/catalogRuntime/previewChannel.ts)이 준비된 디자인 시스템, 현재 문서 스냅샷과 뷰를 보낸다. Preview도 부모 창과 출처를 검사한다.
3. 이후 편집에는 `CATALOG_DELTA`로 변경·삭제 항목을 묶어서 전달한다. 뷰만 바뀌면 `CATALOG_VIEW`를 보낸다. 프로젝트가 바뀌거나 스냅샷을 다시 요청하면 `CATALOG_SNAPSHOT`을 보낸다.
4. Preview에서 선택한 항목은 `CATALOG_SELECT`로 Builder에 전달한다. [실행 세션](../../../packages/shared/src/catalog/runtime/catalogPreviewSession.ts)이 화면을 위해 보유한 상태와 Builder의 편집 이력은 분리된다.

[Publish가 프로젝트를 여는 경로](../../../apps/publish/src/openProject.ts)는 프로젝트 파일을 직접 읽어 시작한다.

[정리 전 원문](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/completed/004-preview-isolation.md)
