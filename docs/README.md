# Composition 개발 문서

처음 설치할 때는 [시작하기](../README.md#quick-start) 순서대로 저장소 루트에서 `pnpm install`, `pnpm wasm:build:engine`, `pnpm dev`를 실행합니다. 패키지별 역할은 [저장소 구성](../README.md#project-structure)에서 확인할 수 있습니다.

누구를 위해 어떤 화면을 만드는지, 무엇을 하지 않는지는 [제품 정의](PRODUCT.md)에 있습니다. 예시와 우선순위를 정하기 전에 먼저 읽습니다.

## 무엇을 바꾸려 하나요?

| 작업                         | 먼저 볼 코드                                                                                                                                               | 확인할 계약과 예시                                                                                                                          |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 페이지·노드 편집, 선택, Undo | [편집 진입점](../apps/builder/src/builder/catalogRuntime/workspace.ts) · [문서 그래프](../packages/shared/src/catalog/document/graph.ts)                   | [상태 관리](../.claude/rules/state-management.md) · [편집과 저장](#편집과-저장)                                                             |
| 프로젝트 열기·저장·내보내기  | [저장소](../packages/shared/src/catalog/runtime/storage.ts) · [파일과 폴더 교환](../packages/shared/src/catalog/runtime/exchange.ts)                       | [단계별 열기](adr/completed/307-staged-document-open-page-shells.md) · [Publish](#preview와-publish)                                        |
| 컴포넌트 구조와 속성         | [컴포넌트 바인딩](../packages/shared/src/catalog/bindings/) · [속성 출처](../packages/shared/src/catalog/document/d2Provenance.ts)                         | [DOM·속성·시각 규칙](../.claude/rules/ssot-hierarchy.md) · [부품별 소유 관계](../.claude/rules/catalog-subparts.md)                         |
| 테마와 스타일                | [시각 규칙 표](../packages/shared/src/catalog/generated/componentRulesTable.ts) · [디자인 시스템](../packages/shared/src/catalog/designSystem/)            | [수정 위치와 CSS 생성](reference/STYLING.md) · [토큰 참조](adr/completed/298-node-token-reference-panel-token-first.md)                     |
| 레이아웃과 Canvas            | [Rust 엔진](../packages/engine/src/) · [Canvas 진입점](../apps/builder/src/builder/workspace/canvas/catalog/CatalogCanvas.tsx)                             | [레이아웃 입력](../.claude/rules/layout-engine.md) · [Canvas 렌더링](../.claude/rules/canvas-rendering.md)                                  |
| 데이터·표·상호작용           | [컬렉션 실행 상태](../packages/shared/src/catalog/runtime/collectionStore.ts) · [Builder 연결](../apps/builder/src/builder/catalogRuntime/interactions.ts) | [샘플 데이터](reference/DATATABLE_PRESETS.md) · [데이터와 동작](../.claude/rules/data-interaction.md)                                       |
| 파일 업로드                  | [업로드 엔진](../packages/upload-engine/) · [Spring 예제](../examples/upload-server-spring/README.md)                                                      | [서버 계약과 오류 처리](reference/upload/server-contract.md)                                                                                |
| AI 패널                      | [Builder 명령 연결](../apps/builder/src/builder/catalogRuntime/aiHost.ts)                                                                                  | [로컬 엔드포인트 설정](reference/AI_LOCAL_ENDPOINT.md) · [명령 실행 방식](adr/completed/202-builder-ai-compiler-first-command-execution.md) |

## 편집과 저장

편집할 문서의 원본은 `CatalogGraph`입니다. 페이지 순서는 `ProjectEntry.pageIds`, 자식 순서는 `PageEntry.children`과 `NodeEntry.children`에 있습니다. 선택·호버·편집 범위는 [세션](../apps/builder/src/builder/catalogRuntime/session.ts)이 관리합니다. 패널에 보이는 [읽기 모델](../apps/builder/src/builder/catalogRuntime/readModel.ts)은 이 두 상태에서 파생됩니다.

예를 들어 패널에서 값 하나를 바꿀 때는 다음 순서로 확인합니다.

1. 패널이 [편집 명령](../packages/shared/src/catalog/commands/)을 만들어 `workspace.execute`에 전달합니다. [공용 런타임](../packages/shared/src/catalog/runtime/controller.ts)이 [트랜잭션](../packages/shared/src/catalog/transactions/transaction.ts)을 적용하고 영향을 받는 항목을 계산합니다.
2. [렌더링 입력을 갱신하는 단계](../packages/shared/src/catalog/runtime/compositionRoot.ts)에서 실패하면 그래프와 등록된 소비자의 상태를 되돌립니다. 이 변경은 저장 대기열과 History에 들어가지 않습니다.
3. 성공하면 변경한 항목과 삭제한 ID를 저장 대기열에 넣고 History와 구독자에 알립니다. 이때 구독자에서 발생한 오류는 이미 반영한 편집을 취소하지 않습니다.
4. [자동 저장](../apps/builder/src/builder/catalogRuntime/autosave.ts)은 기본적으로 마이크로태스크에서 대기열을 처리합니다. 다시 열었을 때만 값이 사라지면 저장 상태, IndexedDB의 리비전, 로드한 항목과 읽기 모델 순서로 비교합니다.

컬렉션 스키마·샘플 행·엔드포인트·프로젝트 변수 정의는 [문서 항목](../packages/shared/src/catalog/document/types.ts)입니다. API에서 받아 온 행과 편집 중인 값은 [컬렉션 실행 상태](adr/completed/325-collection-runtime-store-three-layers.md)에서 확인합니다.

## Preview와 Publish

- **Preview**는 Builder 안의 iframe입니다. [송신부](../apps/builder/src/builder/catalogRuntime/previewChannel.ts)가 준비 신호나 재동기화 요청을 받으면 `CATALOG_SNAPSHOT`을 보내고, 이후 바뀐 항목을 `CATALOG_DELTA`로 묶어 보냅니다. [수신부](../apps/builder/src/preview/catalog/catalogPreviewApp.ts)는 메시지의 origin과 보낸 창을 검사합니다. Builder와 Preview는 [DOM 컴포넌트 전체](../packages/shared/src/catalog/runtime/domFullInstall.ts)를 설치합니다.
- **Publish**는 [프로젝트 파일](../apps/publish/src/catalogProject.ts)을 읽어 [독립 세션](../apps/publish/src/catalogSession.ts)을 만듭니다. [열기 코드](../apps/publish/src/openProject.ts)에서 문서가 요구하는 정의·기능·DOM 컴포넌트 묶음을 선택합니다. [범위 계산과 복구](../packages/shared/src/catalog/scope/scopedLoad.ts) 및 [설계 결정](adr/completed/353-publish-document-scoped-install.md)에 전체 설치를 쓰는 조건이 있습니다.

Canvas와 DOM의 모양이 다르면 같은 문서·화면 크기·테마·상태에서 비교합니다. DOM 구조와 접근성은 설치한 React Aria Components, 속성은 Spectrum S2와 확장 계약, 시각 값은 catalog와 테마가 결정합니다.

## 검증과 기록

엔진과 브라우저 동작 비교는 [parity](../apps/builder/tests/parity/), Canvas와 DOM의 시각 비교는 [adr248-g3](../apps/builder/tests/adr248-g3/)에 있습니다. [문서 관리 방법](reference/DOCUMENT_STRUCTURE.md)에 검사 명령과 자료별 갱신 기준을 정리했습니다.

- [ADR 현황과 결정 목록](adr/README.md) · [상태 변경](adr/log/README.md) · [리뷰 기록](adr/reviews/README.md)
- [연구와 측정 결과](explanation/research/README.md) · [변경 이력 읽기](changelog/README.md) · [이전 변경 이력](CHANGELOG.md)
