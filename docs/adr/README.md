# ADR 현황과 설계 결정

[개발 문서](../README.md) · [상태 변경 메모](log/README.md) · [검토 기록](reviews/README.md) · [작성 규칙](../../.claude/rules/adr-writing.md)

## 현황

현재 진행하거나 검토할 결정은 **8건**이다. [완료 목록](#완료-adr)에는 289건, [대체·폐기 기록](#대체와-폐기)에는 9건이 있다. 번호가 겹치는 문서는 파일 단위로 센다. 적용 범위가 바뀐 결정은 아래의 후속 문서와 함께 읽는다.

| 분야              | 지금 적용하는 기준                                                                                                                                                                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 문서·상태·저장    | [CatalogGraph와 명령](completed/248-unified-catalog-document.md) · [문서에 포함되는 데이터](completed/286-catalog-single-source-data-site-settings.md) · [단계별 열기](completed/307-staged-document-open-page-shells.md)                           |
| 컴포넌트와 스타일 | [세 영역의 책임](completed/063-ssot-chain-charter.md) · [CSS 분리](completed/305-builder-chrome-component-css-separation.md) · [디자인 시스템](completed/345-design-system-set-d3-values-and-shape.md)                                              |
| Canvas와 배치     | [Skia](completed/900-unified-skia-rendering-engine.md) · [Rust 레이아웃](completed/916-unified-rust-engine.md) · [프레임 예약](react-skia-zustand-frame-performance-design.md) · [패널 배치](completed/354-panel-clusters-share-room-no-overlap.md) |
| 데이터와 상호작용 | [실행 상태](completed/325-collection-runtime-store-three-layers.md) · [관계와 계층](completed/351-hierarchy-relation-kind-declared-on-collection.md) · [상호작용](completed/280-interactions-rac-surface-registry-controlled-runtime.md)            |
| Preview와 배포    | [iframe 동기화](completed/004-preview-isolation.md) · [Publish 설치 범위](completed/353-publish-document-scoped-install.md) · [납품 묶음](completed/356-static-delivery-bundle-export.md)                                                           |

## 지금 열려 있는 것

### 진행 중 / 미구현 (Proposed / Accepted / In Progress)

#### [359](359-composition-owned-component-contract-state-design.md) — 컴포넌트 계약의 소유와 상태 디자인

- **상태** In Progress (2027-01-01). Phase 1 에서 문서를 읽고 쓰는 길을 고쳐 G9 를 통과했다 ([기록](design/359-composition-owned-component-contract-state-design-breakdown.md#16-phase-1-기록-2027-01-01)). Phase 2 에서 원본 기본값의 상속 · 직접 지정 · 초기화를 맞춰 G10 을 통과했다 ([기록](design/359-composition-owned-component-contract-state-design-breakdown.md#17-phase-2-기록-2027-01-02)). Phase 3 · 4 도 끝났다 (G1 · G11 · G2 · G3, [Phase 4 기록](design/359-composition-owned-component-contract-state-design-breakdown.md#19-phase-4-기록-2027-01-02)). 다음은 Phase 5 이다. Phase 0 은 집계 · 실패 표본 · 성능과 실제 Builder 의 기준을 고정했다 ([기록](design/359-composition-owned-component-contract-state-design-breakdown.md#15-phase-0-기록-2027-01-01)). 사용자 결정 1 · 5 · 7 을 확정해 G0 을 닫았다. Phase 3 (2027-01-02) 에서 정의를 설치본 이름에서 분리하고 닫힌 선택지의 새 쓰기를 검사해 G1 · G11 을 통과했다.
- **범위** [상세 설계](design/359-composition-owned-component-contract-state-design-breakdown.md#12-phase)는 9단계다. 문서 판독·상속을 먼저 보호하고 정의·슬롯·상태·이벤트를 실행 구현과 분리한다. Phase 5가 끝나면 한 번 멈출 수 있다. 이어 Library 상태 편집, 갱신 최적화, Properties·AI 공통 조회를 검증한다.

#### [358](358-builder-agent-api-one-contract.md) — Builder Agent API 한 벌

- **상태** Proposed (2027-01-01). 사용자 결정은 0건이다. Round 1~3의 지적 31건을 설계에 반영했다. Round 3은 인증 원문 분리, 이력 명령의 대상과 결과, 실행 가능 여부의 판정을 보완했다. 구현은 시작하지 않았다.
- **범위** 요소 · 명령 · 데이터로 갈린 AI 의 길 위에 조회 · 설명 · 지금 되는 동작 · 실행 · 구독의 계약 한 벌을 둔다. 동작과 컴포넌트의 설명은 기존 정본에서 파생한다. Builder 밖으로는 열지 않는다. Phase 7개. [상세 설계](design/358-builder-agent-api-one-contract-breakdown.md) · [검토 기록](reviews/358.md)

#### [357](357-ai-panel-tool-contract-execution-honesty.md) — AI 패널의 도구 계약과 완료 확인

- **상태** Proposed (2026-12-31). 사용자 결정 두 건은 확정했다. Round 3에서 남은 세 건을 설계와 G1·G2에 반영했다. ADR-358 Round 3의 공통 실행 규칙도 반영했다. 구현은 시작하지 않았다.
- **범위** AI 가 쓰는 색 · 요소 참조 · 생성 결과 · 표 연결을 문서 명령과 한 계약으로 맞추고, 완료를 실행 기록으로 판정한다. 도구 설명과 대화 길이를 줄여 첫 대기를 줄인다. Phase 6개. [상세 설계](design/357-ai-panel-tool-contract-execution-honesty-breakdown.md) · [검토 기록](reviews/357.md)

#### [346](346-one-source-three-targets-platform-adapter.md) — 웹·Chrome 확장·Electron의 공통 실행 경계

- **상태** Accepted. 리뷰 2회 이후 구현 전이다. 대상 순서와 앱 식별자 원칙을 정했으며 도메인은 패키징 전에 확정한다.
- **범위** 공용 어댑터와 대상별 빌드, 폴더 소유권과 창·요청 권한을 다룬다. [상세 설계](design/346-one-source-three-targets-platform-adapter-breakdown.md) · [검토 기록](reviews/346.md)

#### [333](333-figma-import-catalog-conversion.md) — Figma 디자인 가져오기

- **상태** Proposed. 기존 설계는 폐기했다. 새 설계는 리뷰 2회와 사용자 결정 6건을 반영했다.
- **범위** 디자인 해독과 컴포넌트 대응, 레이아웃 조립, 변환 결과 보고와 플러그인을 다룬다. [상세 설계](design/333-figma-import-catalog-conversion-breakdown.md) · [검토 기록](reviews/333.md)

#### [329](329-component-blocks-recipe-insert.md) — Components 패널에서 Blocks 삽입

- **상태** Proposed. 개정안에 리뷰 3·4회차 지적을 반영했다. 개정 전 승인과 개정 후 검증을 구분한다.
- **범위** 기존 컴포넌트와 명령으로 블록을 조립하고 복사·붙여넣기와 데이터 연결을 검증한다. [상세 설계](design/329-component-blocks-recipe-insert-breakdown.md) · [검토 기록](reviews/329.md)

#### [311](311-catalog-anatomy-svg-asset-previews.md) — 컴포넌트 구조를 보여 주는 SVG 미리보기

- **상태** Accepted. G0 를 닫았고 ([카드 시안 4차](design/311-anatomy-cards-v4.html) 확정) Phase 1 (장면 경계 · SVG 출력기 · 픽셀 비교기 · 부품 이름) 을 구현했다. 화면에 보이는 카드는 Phase 4 다.
- **범위** 컴포넌트 구조와 실제 모양을 연결하고 자산 종류별 버전과 배포 이력을 관리한다. [상세 설계](design/311-catalog-anatomy-svg-asset-previews-breakdown.md) · [검토 기록](reviews/311.md) · [항목 전수표](design/311-catalog-anatomy-svg-asset-previews-inventory.md)

#### [245](245-ai-panel-on-device-model-path.md) — AI 패널의 기기 내 모델

- **상태** Proposed. 2026-10-16 사용자 결정으로 보류 중이다. [현재 로컬 엔드포인트](../reference/AI_LOCAL_ENDPOINT.md)는 별도로 설정한다.
- **범위** 기기 내 모델이 필요한지 한국어 명령과 응답 지연으로 먼저 판단한다. [상세 설계](design/245-ai-on-device-breakdown.md) · [검토 기록](reviews/245.md)

### 권장 착수 순서

사용자가 2027-01-01 에 정한 순서다. 출시가 급하지 않아 컴포넌트 계약 (359) 을 먼저 고친다. 나머지 대부분이 그 계약을 읽기 때문이다. 311 은 Phase 1 까지 끝났고 나머지는 359 의 Phase 4 뒤에 잇는다. [제품 정의](../PRODUCT.md#첫-출시)의 첫 출시 조건에 드는 것은 없다.

| 순위 | ADR                                                                         | 착수 전에 확인할 사항                                                                                                                           |
| ---- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | [359](359-composition-owned-component-contract-state-design.md) Phase 0 ~ 5 | 설계 리뷰는 Round 4 에서 끝났다. Phase 0 ~ 4 는 끝났다 (G0 · G9 · G10 · G1 · G11 · G2 · G3 통과). 남은 것은 Phase 5 이고 그 뒤에서 한 번 멈춘다 |
| 2    | [357](357-ai-panel-tool-contract-execution-honesty.md)                      | 359 와 편집 계약 · 명령 파일이 겹쳐 그 뒤에 한다. Phase 0 기준선과 임시 문서를 먼저 확인한다                                                    |
| 3    | [358](358-builder-agent-api-one-contract.md) Phase 0 ~ 2 (읽는 면)          | 357 과 나란히 시작할 수 있다. 359 의 Phase 8 보다 먼저 해야 359 의 G6 이 두 조회를 대조할 수 있다                                               |
| 4    | [329](329-component-blocks-recipe-insert.md)                                | 개정안 리뷰의 미해결 항목과 남은 사용자 결정. 357 · 358 과 병행할 수 있다                                                                       |
| 5    | [311](311-catalog-anatomy-svg-asset-previews.md) Phase 2 ~ 6                | 359 의 Phase 4 가 같은 그리기 파일을 고친 뒤에 잇는다. Phase 2 는 구조 가이드 · 치수 · 상태 쌍이다. 357 · 358 과 병행할 수 있다                 |
| 6    | [359](359-composition-owned-component-contract-state-design.md) Phase 6 ~ 8 | 사용자 결정 3 은 Phase 6 앞에서 정한다                                                                                                          |
| 7    | [358](358-builder-agent-api-one-contract.md) Phase 3 ~ 6 (쓰는 면)          | 357 의 G1 · G2 · G3 뒤다                                                                                                                        |
| 8    | [346](346-one-source-three-targets-platform-adapter.md)                     | Phase 0 조사와 대상별 권한 및 저장 방식                                                                                                         |
| 9    | [333](333-figma-import-catalog-conversion.md)                               | 해독기 출처, 가져오기 위치, 테마 기본값, 플러그인 배포                                                                                          |

### 부분 완료와 보류

- [019 아이콘](completed/019-icon-system.md)의 추가 라이브러리와 [025 색상](completed/025-s2-named-color-palette.md)의 전용 편집 UI는 후속 범위다.
- [344 테마](completed/344-theme-accent-tone-contrast.md)는 Implemented로 전환했지만 성능 기준 G5는 충족하지 못했다. 조건과 측정 결과는 본문에 남아 있다.
- [162 가상화 목록](completed/162-gridlist-template-subtree-projection.md)의 창 교체 비용과 [246 프레임 하니스](completed/246-deterministic-count-ratchet-and-begin-frame-harness.md)의 120Hz 측정 조건은 기존 결과를 인용할 때 함께 확인한다.

## 완료 ADR

`completed/`에 둔 Implemented와 Accepted 결정을 모았다. 상태는 당시의 의사결정과 실행 기록을 가리킨다. ADR-029의 두 결정은 제목으로 구분한다. [023 속성 조사표](completed/023-s2-props-audit-report.md)는 당시 비교 자료다.

| ADR                                                                                | 결정                                                                                                                | 본문 상태   | 기록일     |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------- | ---------- |
| [923](completed/923-layout-vocabulary-closure.md)                                  | display 이원 계약                                                                                                   | Implemented | 2026-09-03 |
| [922](completed/922-photoshop-style-panel-layout-coordinator.md)                   | Photoshop식 패널 레이아웃 코디네이터 전환                                                                           | Implemented | 2026-08-18 |
| [916](completed/916-unified-rust-engine.md)                                        | Rust 레이아웃 엔진 통합                                                                                             | Implemented | 2026-07-06 |
| [915](completed/915-catalog-prop-parity-restoration.md)                            | catalog binding.accepts prop parity 복원 (ADR-912 후속)                                                             | Implemented | 2026-07-16 |
| [914](completed/914-component-entry-universe-collapse.md)                          | Component Entry Universe Collapse                                                                                   | Implemented | 2026-06-22 |
| [913](completed/913-catalog-reference-rebuild.md)                                  | catalog 컴포넌트 레퍼런스 기준 재구축                                                                               | Implemented | 2026-06-22 |
| [912](completed/912-rac-pencil-rebuild-cutover.md)                                 | 컴포넌트 등록과 catalog 전환                                                                                        | Implemented | 2026-06-18 |
| [909](completed/909-style-ssot-contract.md)                                        | 스타일 저장과 개별 속성 정규화                                                                                      | Implemented | 2026-04-24 |
| [907](completed/907-collection-container-style-pipeline.md)                        | Collection/self-render 컨테이너 style pipeline 전수화                                                               | Implemented | 2026-04-24 |
| [905](completed/905-fill-noncanonical-background-payload-policy.md)                | Fill 비정형 background payload 정책                                                                                 | Implemented | 2026-04-24 |
| [904](completed/904-fill-ssot-preview-publish-adapter.md)                          | Fill SSOT + Preview/Publish 어댑터 전환                                                                             | Implemented | 2026-04-24 |
| [903](completed/903-ref-descendants-slot-composition-format-migration-plan.md)     | 원본·인스턴스와 슬롯의 이전 교환 형식                                                                               | Implemented | 2026-04-26 |
| [902](completed/902-workspace-dot-background-layer.md)                             | Workspace Dot Background Layer                                                                                      | Implemented | 2026-04-25 |
| [900](completed/900-unified-skia-rendering-engine.md)                              | CanvasKit과 Skia 렌더링 통합                                                                                        | Accepted    | 2026-04-07 |
| [356](completed/356-static-delivery-bundle-export.md)                              | 게시 화면을 서버 없는 정적 묶음으로 납품                                                                            | Implemented | 2026-12-31 |
| [355](completed/355-sample-data-business-models.md)                                | 샘플 데이터를 하나의 업무 세계로                                                                                    | Implemented | 2027-01-01 |
| [354](completed/354-panel-clusters-share-room-no-overlap.md)                       | 창 크기에 맞춘 패널 묶음 배치                                                                                       | Implemented | 2026-12-25 |
| [353](completed/353-publish-document-scoped-install.md)                            | Publish가 문서에 필요한 정의·기능·DOM만 설치                                                                        | Implemented | 2026-12-26 |
| [352](completed/352-chart-presentation-interaction-data.md)                        | 차트 표현 · 상호작용 · 데이터 확장                                                                                  | Implemented | 2026-12-31 |
| [351](completed/351-hierarchy-relation-kind-declared-on-collection.md)             | 계층 관계 종류                                                                                                      | Implemented | 2026-12-22 |
| [350](completed/350-data-check-view-project-wide-violations-unverified.md)         | 데이터 점검                                                                                                         | Implemented | 2026-12-22 |
| [349](completed/349-page-component-interactions.md)                                | RAC 기반 페이지 컴포넌트 10개 추가·확장                                                                             | Implemented | 2026-12-18 |
| [348](completed/348-design-system-validator-rules-to-source.md)                    | 디자인 시스템 한 벌 검증기의 보정 규칙을 원천으로                                                                   | Implemented | 2026-12-16 |
| [347](completed/347-reference-key-uniqueness-limit-unit-compatibility.md)          | 참조 대상 key 의 고유성과 한계 비교의 단위 호환                                                                     | Implemented | 2026-12-16 |
| [345](completed/345-design-system-set-d3-values-and-shape.md)                      | 여러 디자인 시스템의 토큰과 규칙 교체                                                                               | Implemented | 2026-12-15 |
| [344](completed/344-theme-accent-tone-contrast.md)                                 | Accent와 Tone에 따른 테마 색상 (G5 미충족)                                                                          | Implemented | 2026-12-13 |
| [343](completed/343-relation-read-reverse-list-period-rollup-limit.md)             | 관계 읽기 — 관련 항목 목록 · 기간 있는 관계 · 관련 행 집계 · 한계 표시                                              | Implemented | 2026-12-14 |
| [342](completed/342-hierarchy-totals-lazy-children-spring-query-presets.md)        | 계층 표의 합계 · 자식 지연 조회 · Spring 조회 형식                                                                  | Implemented | 2026-12-13 |
| [341](completed/341-data-field-semantics-title-choice-format.md)                   | 데이터 필드 의미 정의                                                                                               | Implemented | 2026-12-13 |
| [340](completed/340-app-frame-preset-header-content-area-mobile-nav.md)            | App frame preset 완성                                                                                               | Implemented | 2026-12-11 |
| [339](completed/339-page-item-title-breadcrumbs-tab-title.md)                      | 상세 페이지의 항목 제목                                                                                             | Implemented | 2026-12-11 |
| [338](completed/338-reference-field-path-read.md)                                  | 참조 열을 따라 읽기                                                                                                 | Implemented | 2026-12-10 |
| [337](completed/337-pages-system-collection-navigation-binding.md)                 | Pages 시스템 collection                                                                                             | Implemented | 2026-12-10 |
| [336](completed/336-schedule-shared-layer-gantt-event-calendar.md)                 | Gantt · EventCalendar 공용 일정 층                                                                                  | Implemented | 2026-12-08 |
| [335](completed/335-composition-components-rac-anatomy.md)                         | RAC 에 없어 추가한 컴포넌트를 RAC 구조로                                                                            | Implemented | 2026-12-08 |
| [334](completed/334-gantt-root-type-context.md)                                    | Gantt 를 전용 type 으로                                                                                             | Implemented | 2026-12-05 |
| [332](completed/332-runtime-dialogs-as-origin-nodes.md)                            | 실행 중 대화상자를 원본 노드로                                                                                      | Implemented | 2026-12-04 |
| [330](completed/330-selection-panel-update-cost.md)                                | 요소 선택 1회의 패널 갱신 비용                                                                                      | Implemented | 2026-12-03 |
| [328](completed/328-chart-layers-shared-coordinate-marks.md)                       | Chart 레이어                                                                                                        | Implemented | 2026-12-03 |
| [327](completed/327-chart-interaction-surface-selection-state.md)                  | Chart 상호작용 표면                                                                                                 | Implemented | 2026-12-02 |
| [326](completed/326-cascader-open-content-nodes.md)                                | Cascader 열린 목록을 원본 노드로                                                                                    | Implemented | 2026-11-29 |
| [325](completed/325-collection-runtime-store-three-layers.md)                      | Collection 실행 저장소 — 행 · 조회 결과 · 미저장 변경 세 층                                                         | Implemented | 2026-11-27 |
| [324](completed/324-collection-manual-batch-save.md)                               | Collection에서 편집한 필드의 수동 서버 저장                                                                         | Implemented | 2026-11-27 |
| [323](completed/323-timeline-event-calendar-gantt.md)                              | Timeline · Event Calendar · Gantt                                                                                   | Implemented | 2026-11-29 |
| [322](completed/322-cascader-hierarchical-picker.md)                               | Cascader 컴포넌트                                                                                                   | Implemented | 2026-11-27 |
| [321](completed/321-steplist-rating-components.md)                                 | StepList · Rating 컴포넌트                                                                                          | Implemented | 2026-11-27 |
| [320](completed/320-filter-bar-runtime-condition-builder.md)                       | 필터 바 컴포넌트                                                                                                    | Implemented | 2026-11-27 |
| [319](completed/319-canvas-resize-preview-paint-reuse-rewrap-batching.md)          | Canvas 크기 미리보기 비용                                                                                           | Implemented | 2026-11-26 |
| [318](completed/318-resizable-split-panels.md)                                     | Resizable 분할창 컴포넌트                                                                                           | Implemented | 2026-11-26 |
| [317](completed/317-table-editing-grid-paste-fill-status.md)                       | Table 편집 격자                                                                                                     | Implemented | 2026-11-26 |
| [316](completed/316-frame-element-type-section-removal.md)                         | frame 의 HTML 요소 칸                                                                                               | Implemented | 2026-11-24 |
| [315](completed/315-table-data-grid-state-model.md)                                | Table 을 data grid 로                                                                                               | Implemented | 2026-11-26 |
| [314](completed/314-skeleton-s2-wrapper.md)                                        | Skeleton 을 S2 래퍼로                                                                                               | Implemented | 2026-11-18 |
| [313](completed/313-external-data-intake-standard.md)                              | 외부 데이터 가져오기 표준                                                                                           | Implemented | 2026-11-21 |
| [312](completed/312-chart-data-format-standard.md)                                 | 차트 데이터 역할과 형식                                                                                             | Implemented | 2026-11-17 |
| [310](completed/310-collection-item-repeat-marker.md)                              | 컬렉션의 반복 항목과 데이터 연결                                                                                    | Implemented | 2026-11-15 |
| [309](completed/309-date-value-authoring.md)                                       | 날짜 · 시각 값을 문서가 저장한다                                                                                    | Implemented | 2026-11-12 |
| [308](completed/308-group-owned-selection-item-ids.md)                             | 선택은 그룹이 저장한다                                                                                              | Implemented | 2026-11-12 |
| [307](completed/307-staged-document-open-page-shells.md)                           | 페이지별 문서 열기                                                                                                  | Implemented | 2026-11-11 |
| [306](completed/306-chart-36-types-recharts-size-removal.md)                       | Recharts 기반 차트 구성과 크기                                                                                      | Implemented | 2026-11-16 |
| [305](completed/305-builder-chrome-component-css-separation.md)                    | 빌더 chrome 과 사용자 컴포넌트 CSS 완전 분리                                                                        | Implemented | 2026-11-10 |
| [304](completed/304-app-frame-layout-presets.md)                                   | Spectrum App frame 을 Navigator Layouts 로                                                                          | Implemented | 2026-12-09 |
| [303](completed/303-container-layer-assignment-elevation.md)                       | 컨테이너 배경 층 배정과 떠 있는 요소의 그림자 · 테두리                                                              | Implemented | 2026-11-08 |
| [302](completed/302-theme-color-two-axis-spectrum-ladders.md)                      | 테마 색 토큰을 accent · tone 두 축의 Spectrum 사다리에서 결정한다                                                   | Implemented | 2026-11-08 |
| [301](completed/301-code-view-library-instance-expansion.md)                       | 코드 보기의 trigger 조립형 Library instance 펼치기                                                                  | Implemented | 2026-11-08 |
| [300](completed/300-sidenav-navigation-tree.md)                                    | SideNav 가족                                                                                                        | Implemented | 2026-11-03 |
| [299](completed/299-text-range-formatting-runs.md)                                 | 글자 범위 서식                                                                                                      | Implemented | 2026-11-02 |
| [298](completed/298-node-token-reference-panel-token-first.md)                     | 노드 값의 토큰 참조 저장                                                                                            | Implemented | 2026-11-02 |
| [297](completed/297-rule-state-condition-tree-single-priority.md)                  | catalog rule 상태 표현을 조건 트리 하나로                                                                           | Implemented | 2026-11-02 |
| [296](completed/296-code-view-project-file-tree-projection.md)                     | 코드 보기 투영 수리 + 프로젝트 가상 파일 트리                                                                       | Implemented | 2026-11-01 |
| [295](completed/295-d3-token-values-s2-style-macro-scale.md)                       | 시각 토큰과 기기별 크기 기준                                                                                        | Implemented | 2026-10-31 |
| [294](completed/294-component-event-variable-properties.md)                        | 사용자 컴포넌트의 event · variable property                                                                         | Implemented | 2026-10-30 |
| [293](completed/293-theme-color-single-source-resolver-to-dom.md)                  | 테마 색 토큰 단일 생성 — resolver 가 두 렌더러에 같은 값을 싣는다                                                   | Implemented | 2026-10-30 |
| [292](completed/292-variable-editing-two-shapes-date-type-common-field-types.md)   | 변수 편집 두 모양 · date 타입 · 표 열 타입을 변수와 같은 공통 타입으로                                              | Implemented | 2026-10-29 |
| [291](completed/291-data-query-vocabulary-computed-fields.md)                      | 데이터 층 조회 · 어휘                                                                                               | Implemented | 2026-10-29 |
| [290](completed/290-theme-accent-contrast-target-lightness.md)                     | Theme Accent 를 목표 대비로 정하기                                                                                  | Implemented | 2026-10-30 |
| [289](completed/289-data-grid-row-form-column-editor-selection-actions.md)         | 데이터 격자의 행 · 열 입력 양식                                                                                     | Implemented | 2026-10-29 |
| [288](completed/288-data-panel-single-surface-column-popover-variable-table.md)    | 데이터 패널 하나로                                                                                                  | Implemented | 2026-10-29 |
| [287](completed/287-interactions-do-from-reference-api.md)                         | Interactions 의 Do 를 레퍼런스 API 표에서 유도                                                                      | Implemented | 2026-10-28 |
| [286](completed/286-catalog-single-source-data-site-settings.md)                   | 데이터 정의와 사이트 설정을 문서에 통합                                                                             | Implemented | 2026-10-29 |
| [285](completed/285-code-view-closed-vocabulary-round-trip.md)                     | code view 역변환                                                                                                    | Implemented | 2026-10-27 |
| [284](completed/284-data-view-filter-sort-group-query.md)                          | 데이터 보기                                                                                                         | Implemented | 2026-10-27 |
| [283](completed/283-interaction-capability-target-ref-picker.md)                   | Interactions capability 대상 참조                                                                                   | Implemented | 2026-10-27 |
| [282](completed/282-library-origin-unlock-fork-and-reset.md)                       | Library page 원본 잠금 해제                                                                                         | Implemented | 2026-10-27 |
| [281](completed/281-interactions-panel-vocabulary-inheritance-form-destination.md) | Interactions 응용                                                                                                   | Implemented | 2026-10-27 |
| [280](completed/280-interactions-rac-surface-registry-controlled-runtime.md)       | Interactions base                                                                                                   | Implemented | 2026-10-27 |
| [279](completed/279-component-origin-on-local-page.md)                             | Create component                                                                                                    | Implemented | 2026-10-27 |
| [278](completed/278-overlay-body-slot-local-component.md)                          | 오버레이 본체 = slot                                                                                                | Implemented | 2026-10-27 |
| [277](completed/277-table-tableview-merge.md)                                      | Table · TableView 통합 — 표는 하나 (RAC Table)                                                                      | Implemented | 2026-10-21 |
| [276](completed/276-button-text-child-iconbutton-merge.md)                         | Button 글자를 Text 자식으로 통합 · IconButton 통합                                                                  | Implemented | 2026-10-27 |
| [275](completed/275-position-section-figma-rules-framer-fields-layout-insets.md)   | Position 절                                                                                                         | Implemented | 2026-10-27 |
| [274](completed/274-page-grid-auto-columns-from-screen-width.md)                   | 페이지 grid auto 열 수 = 모니터 폭 · 기준 배율                                                                      | Implemented | 2026-10-18 |
| [273](completed/273-canvas-memory-budget-overscan-device-px-resource-cache.md)     | Canvas 메모리 예산                                                                                                  | Implemented | 2026-10-18 |
| [272](completed/272-bounded-spatial-query-and-warmup-work-range.md)                | 작업 범위 제한                                                                                                      | Implemented | 2026-10-18 |
| [271](completed/271-zoomed-out-lod-skip-small-elements-text-line-boxes.md)         | 축소 개요 LOD                                                                                                       | Implemented | 2026-10-18 |
| [270](completed/270-image-load-path-partial-update-off-thread-decode.md)           | 이미지 로드 경로                                                                                                    | Implemented | 2026-10-18 |
| [269](completed/269-render-command-property-node-separation.md)                    | 그리기 명령의 transform · clip · scroll 문맥을 property node 로 분리                                                | Implemented | 2026-10-17 |
| [268](completed/268-flex-row-definite-content-size-suggestion.md)                  | flex row definite item 의 min-content 측정 복원                                                                     | Implemented | 2026-10-17 |
| [267](completed/267-sticky-fixed-position-canvas-engine.md)                        | position sticky · fixed 의 Canvas 지원                                                                              | Implemented | 2026-10-17 |
| [266](completed/266-draw-cache-thrash-real-document-zoom-edit.md)                  | 실사용 문서 줌 · 편집의 그리기 캐시 thrash                                                                          | Implemented | 2026-10-17 |
| [265](completed/265-document-layer-edit-select-cost.md)                            | 편집 · 선택 전환의 문서 층 비용                                                                                     | Implemented | 2026-10-16 |
| [264](completed/264-moved-subtree-translate-page-grid-rebind.md)                   | 이동만 한 서브트리의 patch 축소 · 줌 page grid 재바인드 제거                                                        | Implemented | 2026-10-16 |
| [263](completed/263-render-command-patch-execute-cost.md)                          | 그리기 명령 패치·실행 비용 축소                                                                                     | Implemented | 2026-10-16 |
| [262](completed/262-instance-override-push-and-reset-all.md)                       | instance override 정리                                                                                              | Implemented | 2026-10-15 |
| [261](completed/261-component-api-swap-slot-suggestions-properties.md)             | 컴포넌트 API                                                                                                        | Implemented | 2026-10-15 |
| [260](completed/260-component-origin-in-place.md)                                  | Create component의 원본 위치 (ADR-279에서 일부 변경)                                                                | Implemented | 2026-10-14 |
| [259](completed/259-s2-contextual-help-prefix-item-links.md)                       | S2 field 도움말 (contextualHelp) · 입력 앞 글자 (prefix) · 항목 링크 (href · hideLinkOutIcon)                       | Implemented | 2026-10-13 |
| [258](completed/258-color-controls-canvas-gradient.md)                             | Color 조작기 (ColorArea · ColorSlider · ColorWheel) 의 Canvas 그라데이션 · thumb + S2 채널 · 색 공간 prop           | Implemented | 2026-10-12 |
| [257](completed/257-table-column-tracks.md)                                        | Table 열 배치                                                                                                       | Implemented | 2026-10-12 |
| [256](completed/256-rac-composition-level.md)                                      | RAC 수준의 조립                                                                                                     | Implemented | 2026-10-12 |
| [255](completed/255-overlay-origins-with-trigger.md)                               | Popover와 Tooltip 원본에 트리거 조합                                                                                | Implemented | 2026-10-07 |
| [254](completed/254-base-part-chain.md)                                            | 제목·설명 부품에 Heading과 Description 원본 재사용                                                                  | Implemented | 2026-10-07 |
| [253](completed/253-base-ui-origin-reuse.md)                                       | 기본 UI 원본의 재사용                                                                                               | Implemented | 2026-10-07 |
| [252](completed/252-design-panel-merge.md)                                         | Properties · Styles 패널을 Design 패널 하나로 통합                                                                  | Implemented | 2026-10-04 |
| [251](completed/251-radio-checkbox-items-node-restore.md)                          | RadioGroup · CheckboxGroup 항목 묶음을 문서 노드로 복원 (RadioItems · CheckboxItems)                                | Implemented | 2026-10-03 |
| [250](completed/250-preview-expansion-runtime-state.md)                            | Preview 의 펼침 조작 — 문서 역기록 대신 Preview 실행 상태로                                                         | Implemented | 2026-10-03 |
| [249](completed/249-builder-main-menu.md)                                          | 빌더 전체 메뉴 개편 — 검색 · 계층 · 비활성 표시 (Framer 메뉴 어법)                                                  | Implemented | 2026-09-29 |
| [248](completed/248-unified-catalog-document.md)                                   | 통합 catalog 문서와 편집 경로                                                                                       | Implemented | 2026-10-05 |
| [247](completed/247-cold-entry-static-shell.md)                                    | cold entry 정적 셸                                                                                                  | Implemented | 2026-09-27 |
| [246](completed/246-deterministic-count-ratchet-and-begin-frame-harness.md)        | 결정적 카운트 ratchet 게이트 + 120Hz begin-frame 결정적 프레임 하니스                                               | Implemented | 2026-09-27 |
| [244](completed/244-canvaskit-wasm-early-fetch-and-service-worker-cache.md)        | 초기 로드                                                                                                           | Implemented | 2026-10-06 |
| [243](completed/243-interaction-responsiveness-long-task-yield.md)                 | 상호작용 응답성                                                                                                     | Implemented | 2026-09-28 |
| [242](completed/242-offscreen-panel-lazy-loading.md)                               | 초기 화면 밖 패널 lazy 분리                                                                                         | Implemented | 2026-09-26 |
| [241](completed/241-table-column-row-origins.md)                                   | Table 열 · 행 origin                                                                                                | Implemented | 2026-09-25 |
| [240](completed/240-named-regions-free-content-slots.md)                           | 이름 영역 · 자유 내용 slot                                                                                          | Implemented | 2026-09-24 |
| [239](completed/239-tree-submenu-swatch-item-origins.md)                           | Tree · Menu 하위 메뉴 · ColorSwatchPicker 항목 origin                                                               | Implemented | 2026-09-25 |
| [238](completed/238-collection-item-slots-sections-picker-items.md)                | 목록 항목 안 slot · Section 층 · Select/ComboBox 항목 origin                                                        | Implemented | 2026-09-24 |
| [237](completed/237-origin-instance-slot-extension.md)                             | origin · instance · slot 적용 확장                                                                                  | Implemented | 2026-09-24 |
| [236](completed/236-builder-domain-rules-consolidation.md)                         | 빌더 도메인 규칙 정리                                                                                               | Implemented | 2026-09-25 |
| [235](completed/235-local-project-storage-v2-asset-store-directory-format.md)      | 로컬 프로젝트 저장 v2                                                                                               | Implemented | 2026-09-26 |
| [234](completed/234-variant-instances-and-slot-filled-collections.md)              | 상태 변형 = origin 의 instance · 목록 = slot 을 채운 instance 자식                                                  | Implemented | 2026-09-23 |
| [233](completed/233-tab-item-template-and-radio-origin.md)                         | Tabs 의 Tab 항목 템플릿 origin + Radio origin                                                                       | Implemented | 2026-09-23 |
| [232](completed/232-page-placement-as-layout-derivation.md)                        | 페이지 배치는 페이지 컨테이너의 레이아웃 파생값이다                                                                 | Implemented | 2026-09-22 |
| [231](completed/231-components-page-breakpoint-neutral-frame.md)                   | Components 페이지의 breakpoint 중립                                                                                 | Implemented | 2026-09-22 |
| [230](completed/230-base-element-state-variant-origins.md)                         | 기본 요소의 상태별 origin 분해                                                                                      | Implemented | 2026-09-22 |
| [229](completed/229-collection-item-template-and-nested-origin-instances.md)       | TagGroup item template origin + 저작 조합층의 origin 안 instance                                                    | Implemented | 2026-09-21 |
| [228](completed/228-palette-wide-reusable-origins.md)                              | 팔레트 전 항목 reusable origin                                                                                      | Implemented | 2026-09-21 |
| [227](completed/227-multi-theme-token-set-collection.md)                           | 다중 테마 — 문서 소유 토큰 세트 컬렉션 + 활성 전환 + 테마 소유 축 확장                                              | Implemented | 2026-09-22 |
| [226](completed/226-page-header-zoom-lod.md)                                       | 페이지 헤더 DOM 층 줌 LOD — 제스처 중 프레임 집합 동결 + 헤더 폭 티어                                               | Implemented | 2026-09-19 |
| [225](completed/225-reusable-layout-vocabulary-alignment.md)                       | 재사용 레이아웃 어휘 정렬 — Frames 기능 표면을 Layouts로 통일                                                       | Implemented | 2026-09-19 |
| [224](completed/224-intent-based-size-authoring.md)                                | 의도 기반 크기 편집 — Fill 한 번으로 채우기, 가중치는 선택 조정                                                     | Implemented | 2026-09-19 |
| [223](completed/223-generated-css-default-archetype-neutralization.md)             | 생성 CSS archetype 미지정 기본값 중립화                                                                             | Implemented | 2026-09-18 |
| [222](completed/222-canvas-padding-gap-direct-manipulation.md)                     | 캔버스 Padding·Gap 직접 편집                                                                                        | Implemented | 2026-09-17 |
| [221](completed/221-canvas-page-header-dom-layer.md)                               | 캔버스 페이지 헤더 DOM 층 이관 — 제스처 게이트 + 단일 drag 추종                                                     | Implemented | 2026-09-17 |
| [220](completed/220-sample-data-package-and-rename.md)                             | 샘플 데이터 엔진 패키지화                                                                                           | Implemented | 2026-09-16 |
| [219](completed/219-border-geometry-per-corner-radius-per-side-width.md)           | Border 기하 채널                                                                                                    | Implemented | 2026-09-14 |
| [218](completed/218-collection-runtime-data-persistence-execution-policy.md)       | collection 런타임 데이터 영속 · 실행 정책                                                                           | Implemented | 2026-09-13 |
| [217](completed/217-chart-reference-line-scatter.md)                               | Chart 기준선 (ReferenceLine) · 산점도 (Scatter)                                                                     | Implemented | 2026-09-12 |
| [216](completed/216-chart-time-axis-format-window.md)                              | Chart 확장 — 시간축 · 지시자 형식 · 가변 창                                                                         | Implemented | 2026-09-12 |
| [215](completed/215-chart-series-palette.md)                                       | Chart 시리즈 팔레트                                                                                                 | Implemented | 2026-09-11 |
| [214](completed/214-variables-owner-model-runtime-state.md)                        | Variables 소유자 모델 — 프로젝트 · 페이지 · 요소 상태와 소비 경로                                                   | Implemented | 2026-09-14 |
| [213](completed/213-data-tool-contract-propose-review-apply.md)                    | 데이터 tool 계약                                                                                                    | Implemented | 2026-09-12 |
| [212](completed/212-data-panel-editor-redesign.md)                                 | Data 패널 편집기 재설계                                                                                             | Implemented | 2026-09-12 |
| [211](completed/211-chart-display-budget-pixel-fit-window-decimation.md)           | 차트 표시 예산 — 픽셀 폭 기준 마크 수와 창·축약 계약                                                                | Implemented | 2026-09-11 |
| [210](completed/210-chart-multi-field-series-presentation.md)                      | 차트의 다중 수치 컬럼 매핑과 시리즈 표시 계약                                                                       | Implemented | 2026-09-10 |
| [209](completed/209-chart-authoring-canvas-recharts-runtime.md)                    | 차트별 편집 경험과 Canvas·Recharts 런타임 분리                                                                      | Implemented | 2026-09-10 |
| [208](completed/208-radar-radial-grid-controls.md)                                 | radar/radial 제어 prop 과 차트 종류별 조건부 노출                                                                   | Implemented | 2026-09-09 |
| [207](completed/207-polar-chart-radar-radial.md)                                   | 극좌표 차트                                                                                                         | Implemented | 2026-09-08 |
| [206](completed/206-engine-stretched-definite-propagation-grid-implicit-tracks.md) | 엔진 늘어난 크기 definite 전파 + grid 암묵 트랙 준수                                                                | Implemented | 2026-09-07 |
| [205](completed/205-text-visual-axis-computed-seam.md)                             | 텍스트 시각 축 computed 단일 seam — letterSpacing 결선                                                              | Implemented | 2026-09-05 |
| [204](completed/204-virtualized-collection-min-content-floor.md)                   | 가상화 collection 의 min-content floor                                                                              | Implemented | 2026-09-04 |
| [203](completed/203-selection-fanout-layer-tree-virtualized-rows.md)               | 선택 변경 fan-out 제거                                                                                              | Implemented | 2026-09-06 |
| [202](completed/202-builder-ai-compiler-first-command-execution.md)                | Builder AI compiler-first 명령 실행                                                                                 | Implemented | 2026-09-16 |
| [201](completed/201-large-file-upload-engine-component-server-contract.md)         | 대용량 파일 업로드                                                                                                  | Implemented | 2026-09-17 |
| [200](completed/200-command-label-locale-resolution.md)                            | 명령·메뉴 라벨 locale 해소                                                                                          | Implemented | 2026-08-30 |
| [199](completed/199-component-semantics-action-registry.md)                        | 컴포넌트 시맨틱 액션 레지스트리 + 투영 불변식                                                                       | Implemented | 2026-08-30 |
| [196](completed/196-agent-command-surface.md)                                      | command registry 의 agent 호출 표면                                                                                 | Implemented | 2026-08-28 |
| [195](completed/195-command-palette-execution-registry.md)                         | 명령 팔레트 실행 경로                                                                                               | Implemented | 2026-08-27 |
| [194](completed/194-chart-component-headless-geometry.md)                          | 차트 컴포넌트                                                                                                       | Implemented | 2026-09-08 |
| [193](completed/193-theme-aware-semantic-palette-map.md)                           | 테마별 semantic·named hue 팔레트 단계 매핑 단일 원천화                                                              | Implemented | 2026-08-27 |
| [192](completed/192-contextual-action-bar.md)                                      | Contextual Action Bar                                                                                               | Implemented | 2026-08-27 |
| [191](completed/191-tailwind-theme-single-source-palette.md)                       | Tailwind v4 theme.css 단일 원천 팔레트 파생                                                                         | Implemented | 2026-08-26 |
| [190](completed/190-commit-descriptor-emitter-expansion.md)                        | commit descriptor emitter 확장                                                                                      | Implemented | 2026-08-24 |
| [189](completed/189-commit-lane-incremental-record.md)                             | 커밋 레인 record 증분화 — dirty-root 서브트리 재기록                                                                | Implemented | 2026-08-24 |
| [188](completed/188-targeted-layout-and-skia-subtree-patching.md)                  | 타깃 레이아웃 입력과 Skia 서브트리 패치                                                                             | Implemented | 2026-08-22 |
| [187](completed/187-editor-presentation-transaction-and-typed-invalidation.md)     | 에디터 프레젠테이션 트랜잭션과 타입 기반 무효화                                                                     | Implemented | 2026-08-24 |
| [186](completed/186-photoshop-default-zone-panel-placement.md)                     | Photoshop 기본 및 Pencil 9-zone 패널 배치 정책                                                                      | Implemented | 2026-08-19 |
| [185](completed/185-history-coverage-contract.md)                                  | history coverage 계약 — mutation 의 undo 기록 의무화                                                                | Implemented | 2026-08-15 |
| [184](completed/184-canonical-mutation-runner.md)                                  | canonical mutation 순서 러너 — 신규 경로의 구조적 순서 보증                                                         | Implemented | 2026-08-15 |
| [183](completed/183-layout-explain-channel.md)                                     | 레이아웃 explain 디버그 채널 — 엔진 판정 트레이스                                                                   | Implemented | 2026-08-15 |
| [182](completed/182-builder-context-menu.md)                                       | 빌더 우클릭 컨텍스트 메뉴 — 대상별 통합 컨텍스트 메뉴 시스템                                                        | Implemented | 2026-08-16 |
| [181](completed/181-ruler-manual-guides.md)                                        | 눈금자(Ruler) + 수동 가이드                                                                                         | Implemented | 2026-08-14 |
| [180](completed/180-history-snapshots.md)                                          | 히스토리 스냅샷 — 선형 truncation 생존 복원 지점                                                                    | Implemented | 2026-08-13 |
| [179](completed/179-snap-alignment-guides.md)                                      | 캔버스 스냅·정렬 가이드 — 페이지 축 우선, absolute 요소 확장                                                        | Implemented | 2026-08-12 |
| [178](completed/178-multi-select-move.md)                                          | 캔버스 다중 선택 이동 — 요소·페이지 멀티 드래그 + 이동 modifier                                                     | Implemented | 2026-08-12 |
| [176](completed/176-canvas-authoring-gesture-and-page-position-optimization.md)    | Canvas authoring gesture 및 page position 렌더링 최적화                                                             | Implemented | 2026-08-01 |
| [175](completed/175-viewport-interaction-scheduling.md)                            | 캔버스 뷰포트 상호작용 스케줄링 계약                                                                                | Implemented | 2026-07-31 |
| [174](completed/174-paragraph-retained-lifetime.md)                                | Paragraph 수명 retained 전환 — 전역 LRU 폐지와 안전 폐기                                                            | Implemented | 2026-07-31 |
| [171](completed/171-catalog-layout-delivery-unification.md)                        | catalog 레이아웃 값의 소비자 비대칭 해소                                                                            | Implemented | 2026-08-26 |
| [170](completed/170-engine-basic-axis-conformance-sweep.md)                        | 엔진 기본 축 전수 정합 격자                                                                                         | Implemented | 2026-07-28 |
| [169](completed/169-container-intrinsic-sizing-propagation.md)                     | 컨테이너 intrinsic 크기 산출 (min/max-content)                                                                      | Implemented | 2026-07-27 |
| [168](completed/168-frame-preset-responsive-restructure.md)                        | Frame Preset 반응형 재구성                                                                                          | Implemented | 2026-07-26 |
| [166](completed/166-shadow-token-theme-aware-ssot.md)                              | 그림자 토큰 theme-aware 승격 + 값 언어 TokenRef 통일 + 스케일 Spectrum 재정의                                       | Implemented | 2026-07-25 |
| [165](completed/165-intrinsic-sizing-measure-contract.md)                          | 레이아웃 intrinsic sizing 측정 계약                                                                                 | Implemented | 2026-07-25 |
| [164](completed/164-engine-ts-compensation-absorption.md)                          | 레이아웃 TS 보정 레이어의 엔진 흡수                                                                                 | Implemented | 2026-07-25 |
| [163](completed/163-builder-panel-structure-standardization.md)                    | 빌더 패널 표준 구조화 — 레퍼런스 기반 전 패널 DOM/클래스/CSS 정본 통일                                              | Implemented | 2026-07-25 |
| [162](completed/162-gridlist-template-subtree-projection.md)                       | 데이터 바인딩 GridList 카드 = 항목 origin instance (임의 자식 + 행별 {field})                                       | Implemented | 2026-09-27 |
| [161](completed/161-gridlist-ref-composite-parity.md)                              | GridList ref 기반 재사용 composite 전환                                                                             | Implemented | 2026-07-23 |
| [160](completed/160-collection-projection-metric-ssot.md)                          | collection projection 행 텍스트 측정 SSOT 단일화                                                                    | Implemented | 2026-07-22 |
| [159](completed/159-collection-field-template-binding.md)                          | Collection 필드 템플릿 바인딩                                                                                       | Implemented | 2026-07-24 |
| [158](completed/158-interactions-rules-capability-registry.md)                     | Interactions 재설계                                                                                                 | Implemented | 2026-08-16 |
| [157](completed/157-collection-builder-display-policy.md)                          | Data-bound Collection 빌더 표시 정책                                                                                | Implemented | 2026-08-26 |
| [156](completed/156-engine-css-parity-alignment-margin.md)                         | engine CSS 정합 복구                                                                                                | Implemented | 2026-07-18 |
| [155](completed/155-hidden-panel-selection-fanout-gating.md)                       | 숨은 패널 selection fan-out 차단 — 패널 활성 gating                                                                 | Implemented | 2026-07-17 |
| [154](completed/154-responsive-breakpoint-authoring.md)                            | 반응형 Breakpoint 저작 배선                                                                                         | Implemented | 2026-07-19 |
| [153](completed/153-render-optimization-measurement-first-adoption.md)             | 유사 빌더 렌더링 최적화 도입 — 측정 보강 우선 + Picture 캐시 단계 도입                                              | Implemented | 2026-07-28 |
| [152](completed/152-data-panel-collection-binding-integration.md)                  | Data 패널 ↔ Collections ↔ 컴포넌트 Collection 바인딩 통합                                                           | Implemented | 2026-09-11 |
| [151](completed/151-builder-residual-parity-defect-remediation.md)                 | 빌더 잔여 CSS↔Skia 발산·잠재 결함 일소 전략                                                                         | Implemented | 2026-07-17 |
| [150](completed/150-rac-pencil-residual-interaction-execution.md)                  | 데이터 바인딩 목록의 Canvas 정합                                                                                    | Implemented | 2026-09-27 |
| [149](completed/149-events-panel-canonical-simplification.md)                      | Events 패널과 Interactions 패널의 전환                                                                              | Implemented | 2026-07-19 |
| [148](completed/148-reusable-slot-system-unification.md)                           | Reusable·Slot 시스템 단일화                                                                                         | Implemented | 2026-07-17 |
| [146](completed/146-listboxitem-ref-template-row-projection.md)                    | ListBoxItem Ref Template and Row Projection                                                                         | Implemented | 2026-05-28 |
| [145](completed/145-listbox-template-element-single-component-proof.md)            | ListBox Template Element SSOT                                                                                       | Implemented | 2026-05-27 |
| [143](completed/143-canonical-token-field-realignment.md)                          | Canonical 시각 토큰 필드 정명 + theme/token SSOT 재정렬                                                             | Implemented | 2026-05-19 |
| [142](completed/142-starter-spec-component-system-cutover.md)                      | RAC primitive 바인딩과 catalog 전환                                                                                 | Implemented | 2026-06-02 |
| [140](completed/140-press-scale-micro-interaction.md)                              | react-aria-starter press-scale micro-interaction 도입                                                               | Implemented | 2026-05-17 |
| [139](completed/139-component-registration-symmetry-gate.md)                       | 컴포넌트 등록·대칭 build-time gate                                                                                  | Implemented | 2026-05-17 |
| [138](completed/138-component-palette-reusable.md)                                 | 컴포넌트 패널 복합 컴포넌트 reusable origin-instance 부착                                                           | Implemented | 2026-05-18 |
| [137](completed/137-selection-consumer-contract.md)                                | 선택 소비자 계약                                                                                                    | Implemented | 2026-05-15 |
| [136](completed/136-scene-projection-version-ssot-hardening.md)                    | Scene Projection Version SSOT Hardening                                                                             | Implemented | 2026-05-15 |
| [135](completed/135-page-frame-projection-interaction-boundary.md)                 | Page-Frame Projection Interaction Boundary                                                                          | Implemented | 2026-05-14 |
| [134](completed/134-ai-assistant-llm-infrastructure-unification.md)                | AI Assistant 차세대 아키텍처 — LLM 인프라 + 도구/UI 통합                                                            | Implemented | 2026-08-29 |
| [132](completed/132-usecollectiondata-useasynclist-alignment.md)                   | useCollectionData useAsyncList 정합 + collections sink 통일 (+ data_tables → collections rename + Transformer 제거) | Implemented | 2026-05-13 |
| [131](completed/131-events-data-actions-first-class-collections.md)                | events/data/actions 일급 컴포넌트 루트 컬렉션                                                                       | Implemented | 2026-05-13 |
| [130](completed/130-layer3-canonical-vocabulary-alignment.md)                      | Layer 3 Canonical Vocabulary 정렬                                                                                   | Implemented | 2026-05-13 |
| [128](completed/128-cloud-backend-decommission.md)                                 | Cloud backend decommission                                                                                          | Implemented | 2026-05-12 |
| [122](completed/122-canonical-only-runtime-legacy-mirror-removal.md)               | 이전 문서 미러 제거                                                                                                 | Implemented | 2026-05-09 |
| [118](completed/118-children-array-order-ssot.md)                                  | 자식 배열이 요소 순서를 결정                                                                                        | Implemented | 2026-05-07 |
| [117](completed/117-canvaskit-pathbuilder-upgrade.md)                              | CanvasKit PathBuilder 전환 및 0.42.0 업그레이드                                                                     | Implemented | 2026-08-28 |
| [116](completed/116-canonical-document-ssot-transition.md)                         | 이전 문서 모델과 확장 필드 경계                                                                                     | Implemented | 2026-05-02 |
| [115](completed/115-remove-designkit-system.md)                                    | DesignKit 시스템 제거 — Theme/Variable 시스템과 중복 해소                                                           | Implemented | 2026-04-27 |
| [112](completed/112-editing-semantics-ui-5elements.md)                             | Editing Semantics UI 6요소                                                                                          | Implemented | 2026-04-30 |
| [111](completed/111-layout-frameset-pencil-redesign.md)                            | Layout/Slot Frameset 완전 재설계 — pencil app 호환                                                                  | Implemented | 2026-05-02 |
| [110](completed/110-canonical-themes-variables-land-plan.md)                       | Canonical Document themes / variables 필드 Land Plan                                                                | Implemented | 2026-04-27 |
| [108](completed/108-container-runtime-derived-styles.md)                           | containerVariants consumer 확장                                                                                     | Implemented | 2026-04-23 |
| [107](completed/107-preview-publish-root-symmetry.md)                              | Preview/Publish :root + body 대칭 복구 via shared-tokens                                                            | Implemented | 2026-04-22 |
| [104](completed/104-card-naming-rsp-alignment.md)                                  | Card 시리즈 네이밍 RSP/S2 정합 감사                                                                                 | Implemented | 2026-04-21 |
| [103](completed/103-checkbox-radio-items-justification.md)                         | CheckboxItems / RadioItems 정당화                                                                                   | Implemented | 2026-04-21 |
| [102](completed/102-select-icon-justification.md)                                  | SelectIcon 정당화                                                                                                   | Implemented | 2026-04-21 |
| [101](completed/101-combobox-child-naming-rsp-alignment.md)                        | ComboBox 자식 네이밍 RSP 정합                                                                                       | Implemented | 2026-04-21 |
| [100](completed/100-select-child-naming-rsp-alignment.md)                          | Select 자식 네이밍 RSP 정합                                                                                         | Implemented | 2026-04-21 |
| [099](completed/099-collection-section-expansion.md)                               | Collection Section/Header 확장                                                                                      | Implemented | 2026-04-21 |
| [098](completed/098-rsp-naming-audit-charter.md)                                   | RSP 네이밍 정합 감사 Charter                                                                                        | Implemented | 2026-04-21 |
| [097](completed/097-taggroup-items-ssot-hybrid.md)                                 | TagGroup items SSOT + TagList Hybrid Container (ADR-093-A1)                                                         | Implemented | 2026-04-21 |
| [081](completed/081-tokenref-build-time-drift-assertion.md)                        | TokenRef resolved-value build-time drift assertion                                                                  | Implemented | 2026-04-20 |
| [076](completed/076-listbox-items-ssot-hybrid.md)                                  | ListBox items SSOT + containerStyles 하이브리드 해체 (ListBoxItem 듀얼 모드 보존)                                   | Implemented | 2026-04-18 |
| [075](completed/075-render-longtask-fanout-decomposition.md)                       | Render longtask fan-out 해체                                                                                        | Implemented | 2026-04-18 |
| [074](completed/074-canvas-input-pipeline-decomposition.md)                        | 캔버스 입력 파이프라인 SSOT 재편 (pointerdown→render.frame 체감 최적화)                                             | Implemented | 2026-04-18 |
| [073](completed/073-select-combobox-items-ssot.md)                                 | Select/ComboBox items SSOT + renderMenu wiring 정리                                                                 | Implemented | 2026-04-18 |
| [072](completed/072-hasChildren-convention-shell-only-tags.md)                     | _hasChildren 컨벤션 SSOT + Shell-only 컨테이너 태그 재분류                                                          | Implemented | 2026-04-18 |
| [069](completed/069-input-frame-violation-mitigation.md)                           | 입력·프레임 Violation 완화                                                                                          | Implemented | 2026-04-17 |
| [067](completed/067-style-panel-skia-native-read-path.md)                          | 스타일 패널 Skia-native Read Path 전환 (Jotai 제거)                                                                 | Implemented | 2026-04-15 |
| [066](completed/066-tabs-items-ssot-migration.md)                                  | Tabs items SSOT 전환                                                                                                | Implemented | 2026-04-15 |
| [065](completed/065-panel-component-removal.md)                                    | Panel 컴포넌트 제거 — SSOT D2 위반 해소                                                                             | Implemented | 2026-04-15 |
| [063](completed/063-ssot-chain-charter.md)                                         | DOM·속성·시각 규칙의 책임 분리                                                                                      | Accepted    | 2026-04-21 |
| [056](completed/056-base-typography-ssot.md)                                       | 프로젝트 레벨 Base Typography 단일 정본                                                                             | Implemented | 2026-04-22 |
| [055](completed/055-event-registry-ssot.md)                                        | 이벤트 레지스트리 SSOT 통합                                                                                         | Implemented | 2026-04-06 |
| [053](completed/053-s2-props-coverage-expansion.md)                                | S2 Props 커버리지 확장                                                                                              | Implemented | 2026-04-05 |
| [052](completed/052-s2-props-api-alignment.md)                                     | S2 Props API 정합성 마이그레이션                                                                                    | Implemented | 2026-04-05 |
| [050](completed/050-container-overflow-property.md)                                | Container Overflow 프로퍼티                                                                                         | Implemented | 2026-04-03 |
| [049](completed/049-canvas-drag-drop-pencil-parity.md)                             | Pencil 패턴 기반 Canvas Drag & Drop 정합성                                                                          | Accepted    | 2026-04-01 |
| [048](completed/048-declarative-props-propagation.md)                              | S2 Context 기반 선언적 Props Propagation                                                                            | Accepted    | 2026-03-27 |
| [047](completed/047-s2-popover-overlay-alignment.md)                               | S2 Popover/Overlay CSS 정합성 정렬                                                                                  | Implemented | 2026-03-26 |
| [046](completed/046-s2-contract-expansion-form-colorfield-tabs.md)                 | S2 계약 확장 — Form, ColorField, Tabs                                                                               | Implemented | 2026-03-29 |
| [045](completed/045-s2-property-editor-alignment.md)                               | S2 Property Editor 프로퍼티 정합성 정렬                                                                             | Implemented | 2026-03-29 |
| [044](completed/044-project-renaming-xstudio-to-composition.md)                    | 프로젝트 이름을 xstudio에서 composition으로 변경                                                                    | Implemented | 2026-04-07 |
| [043](completed/043-selection-drag-alignment.md)                                   | Selection Drag Alignment - Pencil 패턴 기반 선택 이동 정렬                                                          | Implemented | 2026-03-30 |
| [033](completed/033-css-property-ssot-consolidation.md)                            | CSS 속성 SSOT 통합 — 구조 속성 변수화 + 재선언 제거                                                                 | Implemented | 2026-03-11 |
| [031](completed/031-card-s2-migration.md)                                          | Card 컴포넌트 React Spectrum S2 마이그레이션                                                                        | Accepted    | 2026-03-09 |
| [030](completed/030-s2-spectrum-only-components.md)                                | React Spectrum S2 전용 컴포넌트 WebGL 마이그레이션                                                                  | Implemented | 2026-03-07 |
| [029](completed/029-text-edit-overlay-improvements.md)                             | Text Edit Overlay UX 개선                                                                                           | Accepted    | 2026-03-08 |
| [029](completed/029-builder-css-dead-code-cleanup.md)                              | Builder CSS Dead Code 정리                                                                                          | Implemented | 2026-03-07 |
| [028](completed/028-builder-css-scope-isolation.md)                                | Builder CSS 스코프 격리                                                                                             | Implemented | 2026-03-07 |
| [027](completed/027-inline-text-editing.md)                                        | Canvas Inline Text Editing (WebGL 위 텍스트 직접 편집)                                                              | Implemented | 2026-09-20 |
| [026](completed/026-responsive-constraint-ui.md)                                   | Responsive Constraint UI                                                                                            | Implemented | 2026-05-13 |
| [025](completed/025-s2-named-color-palette.md)                                     | 이름이 있는 색상 토큰                                                                                               | Accepted    | 2026-03-08 |
| [023](completed/023-s2-component-variant-props.md)                                 | 컴포넌트 Variant Props S2 전환                                                                                      | Accepted    | 2026-03-05 |
| [022](completed/022-s2-color-token-migration.md)                                   | React Spectrum S2 색상 토큰 체계 전환                                                                               | Accepted    | 2026-03-05 |
| [021](completed/021-theme-system-redesign.md)                                      | 테마 시스템 개편 — Tint + Tailwind 기반 인라인 테마 패널                                                            | Accepted    | 2026-03-09 |
| [019](completed/019-icon-system.md)                                                | 아이콘 선택과 표시                                                                                                  | Implemented | 2026-03-08 |
| [018](completed/018-component-css-restructure.md)                                  | 컴포넌트 CSS 구조 재작성 — react-aria-starter 패턴 기반                                                             | Implemented | 2026-03-07 |
| [017](completed/017-css-override-ssot.md)                                          | React-Aria CSS Override SSOT                                                                                        | Implemented | 2026-03-04 |
| [014](completed/014-fonts.md)                                                      | FONTS 실행 계획서                                                                                                   | Implemented | 2026-03-05 |
| [013](completed/013-quick-connect-data-binding.md)                                 | Quick Connect — 기존 Data 생성 흐름의 생성 후 자동 연결                                                             | Implemented | 2026-09-17 |
| [006](completed/006-child-composition-remaining.md)                                | Child Composition Pattern — 전환 완료 보고서                                                                        | Implemented | 2026-02-24 |
| [005](completed/005-css-text-wrapping.md)                                          | CSS 텍스트 래핑 속성 체계적 지원                                                                                    | Implemented | 2026-03-03 |
| [004](completed/004-preview-isolation.md)                                          | Preview iframe과 메시지 경계                                                                                        | Accepted    | 2024-01    |
| [002](completed/002-styling-approach.md)                                           | Builder와 사용자 페이지의 스타일 분리                                                                               | Accepted    | 2024-01    |
| [001](completed/001-state-management.md)                                           | Builder 화면 상태와 Zustand                                                                                         | Accepted    | 2024-01    |

## 대체와 폐기

기존 알고리즘을 다시 검토할 때 참고할 실패 사례와 다른 문서·코드가 인용하는 전환 근거다. Superseded는 후속 결정이 적용된 범위를, Deprecated는 채택을 철회한 이유를 본문에서 확인한다.

| ADR                                                              | 결정                                  | 본문 상태  | 기록일     |
| ---------------------------------------------------------------- | ------------------------------------- | ---------- | ---------- |
| [331](completed/331-warm-picture-camera-distance-replacement.md) | 미리 기록 picture 의 카메라 거리 교체 | Deprecated | 2026-12-04 |
| [198](completed/198-d3-renderer-pixel-parity-gate.md)            | 시각 정합성 검사를 ADR-248 G3로 이전  | Superseded | 2026-10-07 |
| [197](completed/197-builder-chrome-state-icon-morph.md)          | Builder chrome 상태 아이콘 morph      | Deprecated | 2026-08-30 |
| [173](completed/173-gesture-raster-deferral.md)                  | 제스처 중 래스터 지연 롤백            | Deprecated | 2026-07-30 |
| [172](completed/172-pan-path-derived-cost.md)                    | 팬 경로 최적화 롤백                   | Deprecated | 2026-07-30 |
| [051](completed/051-pretext-text-measurement-integration.md)     | Canvas 2D 텍스트 측정                 | Superseded | 2026-04-08 |
| [041](completed/041-spec-driven-property-editor.md)              | 속성 편집기의 자동 생성 범위          | Superseded | 2026-10-07 |
| [036](completed/036-spec-first-single-source.md)                 | 컴포넌트별 spec에서 catalog로 전환    | Superseded | 2026-07-08 |
| [003](completed/003-canvas-rendering.md)                         | PixiJS에서 Skia로 전환                | Superseded | 2026-02-05 |

## ADR 작성 가이드라인

- 새 설계는 [작성 규칙](../../.claude/rules/adr-writing.md)을 따르고 여러 단계의 계획과 검증은 [상세 설계](design/)에 둔다. 리뷰는 [스키마와 기록 도구](reviews/README.md)를 사용한다.
- 상태가 바뀌면 본문, 진행 목록, 착수 순서와 완료 표를 맞추고 [상태 메모](log/README.md)를 추가한다. 이 페이지에 날짜별 메모를 쌓지 않는다.
- 이전 문서나 코드 주석에서 번호만 인용한 설계는 [이전 대시보드](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/README.md)와 [2026년 9월 이전 메모](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/archive/README-notes-2026-09.md)에서 확인할 수 있다.
