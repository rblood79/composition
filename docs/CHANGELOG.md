# Changelog

All notable changes to composition will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
엔트리는 버전이 아니라 주제 · 날짜 단위다 (SemVer 미적용 — `.claude/rules/changelog.md`).

> 이전 기록은 git 이력에 있다.

> **새 항목은 [`docs/changelog/`](changelog/README.md) 에 파일로 쓴다** (항목당 `YYYY-MM-DD-<slug>.md` 하나 — 읽기 `pnpm docs:changelog`). 이 파일은 2026-12-15 까지의 보관본이다 — 여기에는 더 쓰지 않는다.

## [폴더 가져오기 거절 뒤 덮어쓰기 · AI 키 주소 결속 — ADR-346 설계 리뷰 h2 · h5 선행 수리] - 2026-12-15

### Fixed

- 「폴더 내용으로 열기」가 거절돼도 다음 자동 저장이 그 폴더 세대를 덮던 것 — 읽기만으로 연결 기록을 `synced`로 확정해, 적용이 `UNSUPPORTED_PROJECT_FORMAT` 등으로 실패한 뒤에도 일반 저장이 폴더의 원본 세대를 지웠다. 이제 폴더 읽기는 연결 기록을 바꾸지 않고, 문서 적용이 성공한 뒤에만 그 세대를 확정한다. 적용 중에는 자동 저장 · 「덮어쓰기」도 멈춘다. 실패하면 기존 충돌 · 비움 상태와 폴더 바이트가 그대로다 (`projectDirectoryLink.ts` `beginApply` · `commitRead`).
- AI 키가 endpoint 주소를 바꿔도 그대로 따라가던 것 — 키를 키 이름만으로 찾아, 포트만 바꿔도 같은 `Bearer` 가 새 주소로 갔다. 키는 입력한 endpoint 의 origin (스킴 · 호스트 · 포트) 에 결속되고, 다른 origin 에는 붙지 않는다. AI 요청은 redirect 를 따라가지 않는다 (`redirect: "error"`).

### Changed

- 이미 입력해 둔 AI 키는 한 번 다시 입력해야 한다 — origin 없이 저장된 옛 값 (브라우저 저장 opt-in 포함) 은 어느 주소에도 붙지 않는다 (개발 단계 — 변환 코드 없음). endpoint 주소를 바꾸면 설정 패널이 「키를 다시 입력」 안내를 보인다.
- `byokKeyStore` 의 `setByokKey` · `getByokKey` 가 origin 을 필수 인자로 받는다 (`keyOrigin(baseUrl)`).

## [ADR-345 Implemented — 디자인 시스템 한 벌] - 2026-12-15

### Added

- **디자인 시스템 한 벌 (ADR-345, Implemented)**: 테마가 기본 Spectrum 2 외의 한 벌 (토큰 표 + type 단위 rule) 을 가리키면 크기 · 모서리 · 여백 · 테두리가 그 한 벌 값으로 바뀌고 Canvas · Preview · Publish 가 같은 모양이다. 내장 shadcn/ui, 프로젝트에 저장하는 한 벌 (패널 편집 · JSON 가져오기 · 에이전트 명령), 다른 디자인 시스템을 같은 형식으로 옮기는 skill `design-system` 이 들어왔다. 색은 테마의 accent · tone, DOM 구조 (D1) 와 prop 이름 (D2) 은 그대로다. 생성기는 Preview · Publish 번들에 없고, 기본 한 벌만 쓰는 프로젝트는 처음 로드 비용이 늘지 않는다.
  - 한 벌 전환의 비용은 같은 문서 · 조건의 테마 전환의 1.0 ~ 1.2 배 (600 노드 · CPU 4× 에서 render p95 78 대 68 ~ 74 ms).
  - 단계별 변경은 위 Phase 1 ~ 4 항목, 설계 · 근거는 [ADR-345](adr/completed/345-design-system-set-d3-values-and-shape.md).

## [ADR-345 Phase 4 닫힘 — 프로젝트에 저장되는 디자인 시스템 한 벌] - 2026-12-15

### Added

- **프로젝트에 저장되는 디자인 시스템 한 벌 (ADR-345 Phase 4, contract 105)**: 테마 패널 「Design systems」 에서 내장 한 벌 (Spectrum 2 · shadcn/ui) 을 프로젝트로 가져와 이름을 붙이고 토큰 값 (모서리 · 높이 · 아이콘 · 여백 · 테두리 · 글자 단계 — 42칸) 을 고칠 수 있다. 「Style」 에서 그 한 벌을 고르면 Canvas 와 Preview 가 같은 모양이 된다. 추가 · 값 편집 · 삭제는 각각 Undo 한 단계이고 (삭제하면 그 한 벌을 쓰던 테마는 같은 단계에서 기본으로), 프로젝트를 다시 열면 한 벌이 따라온다. 다른 곳에서 만든 한 벌은 JSON 가져오기 또는 에이전트 명령 `designSystem.import` (실행 전 확인) 로 넣는다 — 값 검사 (대비 · 출력 · 필수 별칭) 를 통과하지 못하면 아무것도 저장하지 않고 이유를 안내한다.
  - 프로젝트 파일 (v2) 이 활성 테마의 한 벌 (`designSystem`: 저장형 + revision + 생성 CSS) 을 싣고, Publish 가 읽어 같은 모양으로 그린다. Preview · Publish 번들에는 생성기가 없다. 프로젝트 가져오기는 저장된 한 벌을 값 검사한다 (거절 시 `INVALID_DESIGN_SYSTEM`).
  - 위치: `catalog/commands/designSystems.ts` · `catalog/designSystem/revision.ts` · `catalogRuntime/storedDesignSystemOps.ts` · `catalogRuntime/designSystem.ts` (`syncStoredDesignSystems` · `prepareCandidateDesignSystem` · `publishedDesignSystemFor`) · `panels/themes/ThemeDesignSystemsSection.tsx` · `services/agent/designSystemAgentCommands.ts` · 회귀 `designSystems.test.ts` · `adr345Stored*.test.ts` · `adr345StoredParity.browser.test.ts`

### Changed

- 문서 계약 버전 104 → 105 (`designSystem` entry · `ProjectEntry.designSystemIds`). 옛 문서는 열리지 않는다 (개발 단계 — 마이그레이션 코드 없음).

### Fixed

- 저장된 한 벌의 값을 고친 뒤 Undo · Redo · 삭제를 해도 Canvas 와 Preview 가 그대로이던 것 (테마 재평가 대상에 한 벌 항목이 빠져 있었다).
- 값 편집을 준비하는 동안 다른 편집이 들어오면 그 편집이 되돌려질 수 있던 것 — 후보는 등록소 밖에서 준비하고, 저장 직전에 문서 내용이 그대로인지 다시 본다 (그 사이 Undo · 삭제가 있었으면 쓰지 않는다).

## [Interactive Grid] - 2026-12-15

### Fixed

- InteractiveGrid는 누르거나 드래그하는 동안 현재 모양을 유지하며 정지하고, 버튼을 놓은 뒤 일반 마우스 이동에서 다시 반응합니다.

- Hero가 Dashboard·Builder와 같은 사용자 테마 설정을 읽고 Light/Dark/Auto 변경을 따라갑니다.

### Added

- 홈 Hero에서 Dots, Lines, Mesh를 선택하고 Strength를 0~100으로 조절할 수 있습니다. 모드·강도는 사용자 설정으로 저장되어 Dashboard와 Builder에도 적용됩니다. 세 화면의 배경은 같은 좌표 변형과 복원 계산을 사용합니다. Builder는 팬·줌과 정밀 편집 중에 기존 정적 격자를 유지합니다. 모션 감소 설정을 켜면 선택한 패턴이 움직이지 않습니다.

## [ADR-345 Phase 3 닫힘 — shadcn/ui 한 벌과 Themes 「스타일」 선택] - 2026-12-15

### Added

- **첫 내장 디자인 시스템 한 벌 shadcn/ui (ADR-345 Phase 3)**: 테마 패널 「스타일」 에서 「Design system」 으로 고르면 Button 가족 · 입력칸 · Badge · Card · Switch · Tab 의 크기 · 모서리 · 여백 · 테두리가 shadcn/ui (Vega) 값으로 바뀌고 Canvas 와 Preview 가 같은 모양이다. 색은 그대로 테마의 accent · tone 이다. 다른 테마를 활성화하거나 프로젝트를 다시 열어도 그 한 벌이 따라온다 (처음 쓸 때 준비).
  - 값의 출처는 shadcn registry 원본 파일을 저장소에 그대로 둔 fixture 이고, 한 벌이 그 값과 같은지 게이트 (`adr345ShadcnSet.test.ts`) 가 대조한다. fixture 갱신은 `scripts/design-system/refresh-shadcn-source.mjs` 하나.
  - 새 한 벌을 만드는 절차는 skill `design-system` (출처 fixture → 토큰 이름 → type 단위 rule → 검증기 → Components 페이지 대조), 이 절차만으로 만든 3 type 표본이 검증기를 통과한다.
  - 위치: `catalog/designSystem/shadcn/` · `catalog/designSystem/authoring.ts` · `catalogRuntime/designSystem.ts` (`ensureBuiltInDesignSystem`) · `panels/themes/` · 회귀 `adr345ShadcnParity.browser.test.ts` · `adr345ShadcnSet.test.ts` · `adr345ThemesHost.test.tsx`

### Changed

- 입력칸 (`Input`) 을 한 벌이 교체할 수 있게 했다 — 막고 있던 `ColorPicker.css` 의 쓰이지 않는 중첩 규칙을 지웠다 (화면 변화 없음).
- Switch 의 트랙 테두리 굵기를 rule (`indicator.trackBorderWidth`) 이 정한다. 기본 한 벌은 그대로 (두꺼운 테두리 · 화면 변화 0), Canvas 와 생성 CSS 가 같은 값을 읽는다.

### Fixed

- **한 벌의 Switch 표시기 크기가 Preview 에 반영되지 않던 것**과 **테두리가 Canvas 와 Preview 에서 달랐던 것** (rule 의 크기 상수와 sizes 가 따로 있었다).
- **내장 한 벌을 가리키는 테마를 새로 연 세션에서 활성화하면 한 벌이 적용되지 않던 것**, 그리고 한 벌 선택을 기다리는 동안 다른 선택이 오면 늦은 응답이 덮어쓰던 것.

## [ADR-345 Phase 2 닫힘 — 디자인 시스템 한 벌을 세션 안에서 바꾼다 · 수동 CSS 를 rule 로] - 2026-12-15

### Changed

- **디자인 시스템 한 벌 전환이 Canvas 와 Preview 에 같이 닿는다 (ADR-345 Phase 2 · 2a ~ 2f)**: 한 벌을 등록하면 (검사 · 묶음 CSS · library) 테마 `designSystem` 칸 → 세션 안 교체 · Undo 로 오가고, 교체 type 의 수동 CSS 선언은 rule 로 옮겼다 (Button 가족 · field 루트 · Checkbox · Radio · Switch · Badge · Tabs 가족). 수동 시트는 카탈로그 노드가 없는 곳만 칠한다. Canvas 의 값 복사 (Tab 막대 두께 · 모서리 · 선택 글자색 등) 는 활성 rule 읽기로 바뀌었다. 기본 한 벌의 화면은 같다 (DOM 덤프 차이 0).
  - 위치: `catalog/designSystem/` · `runtime/designSystem{Install,Css.dom}.ts` · `components/styles/*.css` (범위 좁힘) · `document/manualBoxRules.ts` · 회귀 `adr345DesignSystemParity.browser.test.ts` · `adr345FreedTypes.test.ts` · `adr345Css.test.ts`

### Fixed

- **교체한 Button 이 `paddingY` 를 길이 (0 포함) 로 쓰면 library 가 만들어지지 않던 것**: 중앙 정렬 판독이 답하지 않는 자리를 값 없는 key 로 실어 검증이 거절했다. 쓴 길이를 그대로 싣는다 (`codeCatalogLibrary.ts` · `adr345StatedPadding.test.ts`).
- **rule 의 `containerStyles.flexGrow` 를 Canvas 가 버리던 것**: Canvas 상자 키 목록에 없어 세로 Tabs 의 TabPanel 폭이 0 으로 접힐 수 있었다 (`resolveCatalogRuleCanvasBox.ts`).
- **비활성이면서 선택된 Tab 의 글자색이 Canvas 에서만 달랐던 것**: 선택 색 복사가 비활성 색을 덮었다 — DOM 과 같다.

## [ADR-345 Phase 2 · 2e (1) — 한 벌의 그림자 · 모서리 · 행간 · 탭 간격이 두 화면에 닿는다] - 2026-12-14

### Changed

- **한 벌의 그림자가 Preview 에 닿는다 (ADR-345 Phase 2 · 2e)**: 한 벌이 자기 그림자 (`tokens.shadows`) 를 가지면 테마 snapshot 이 `--shadow-*` 를 모드별로 내고 (기본 한 벌과 다른 키만 — 정적 시트가 기본 값을 갖는다), Canvas 는 같은 값을 `{shadow.*}` 로 읽는다. 검증기가 한 벌의 그림자를 더는 거절하지 않는다 (V11 해제). 한 벌을 기본으로 돌리면 정적 기본값으로 돌아온다 (live: Preview 루트 `--shadow-md` 가 한 벌 값 ↔ 기본값).
  - 위치: `runtime/resolveThemeSnapshot.ts` · `designSystem/{tokenDependencies,validate}.ts` · 회귀 `adr345ShadowReach.test.ts` · `adr345TokenDependencies.static.test.ts`

### Fixed

- **Canvas 가 DOM 이 읽는 모서리 · 행간 토큰을 그릴 때 읽는다**: GridList 구역 머리의 모서리 · 테두리 (`{radius.lg}` · `{border.width.hairline}`) 와 GridListItem 이미지 모서리 (`{radius.sm}`) 가 숫자 8 · 0.5 · 4 로 굳어 있어, 테마 Radius 배율이 DOM 에만 닿았고 기본 테마에서도 구역 머리 모서리가 DOM 10 · Canvas 8 이었다. 항목 · 구역 머리의 줄 높이 고정 1.5 는 상속 (`line-height: inherit`) 으로 — 테마 기본 행간 변경이 두 화면에 같이 닿는다. EventCalendar 목록 보기는 숫자 표 대신 설치된 토큰을 그릴 때 읽는다. Step · Timeline 표식 테두리의 `|| 2` 는 토큰 값 0 을 2 로 바꾸던 것을 고쳤다.
- **TabList · Tab 의 간격 · 높이가 rule 한 곳을 읽는다**: Canvas 가 라벨 숨김 · 밀도 · 세로 방향의 간격 · 여백 · 최소 높이를 숫자로 다시 적고 있었다 (터치 배율을 놓침). 축을 등록해 rule 의 `containerVariants` 를 읽는다 — 값은 기본 테마에서 같고, 터치 기기와 한 벌의 spacing 변경이 Canvas 에도 닿는다.
  - 위치: `document/{manualBoxRules,rulePartRules}.ts` (`padding-inline` 컴파일 추가) · `rule/eventCalendarMetrics.ts` `eventCalendarList` · `catalogRuntime/{eventCalendarShapes,ruleShapes}.ts` · 회귀 `adr345RadiusLineReach.test.ts`

## [ADR-345 Phase 2 진행 — 테마가 디자인 시스템 한 벌을 가리킨다 (contract 104)] - 2026-12-14

### Changed

- **테마 preset 의 `designSystem` 칸 (ADR-345 Phase 2 · 2d)**: 테마가 디자인 시스템 한 벌의 id 를 가리킨다 — 없으면 기본 한 벌 (`spectrum2`). `updateTheme` 으로 바꾸고 Undo 로 돌아오며, Canvas 와 Preview 가 같이 그 한 벌로 바뀐다 (라이브러리 · 토큰 · 묶음 CSS 를 한 곳에서 교체 — 2c). 이 Builder 가 준비하지 않은 한 벌은 명령이 이유와 함께 거절한다 (`UNKNOWN_DESIGN_SYSTEM` · `DESIGN_SYSTEM_NOT_PREPARED`). 저장된 테마가 이 Builder 에 없는 한 벌을 가리키면 기본 한 벌로 열고 안내하며, 색 · 모드 수정과 복제는 그대로 된다. Publish 는 한 벌이 사이트와 함께 실릴 때까지 (Phase 4) 기본 한 벌로 그리고 경고를 남긴다. 고르는 화면은 Phase 3 — 지금은 사용자에게 보이는 바뀐 화면이 없다.
  - **Why**: 문서 검증은 모양만 본다 — Preview 는 한 벌을 받기 전에 문서를 검증하고 Publish 는 한 벌을 받지 않아, 모르는 id 를 문서 단계에서 거절하면 정상 문서가 열리지 않는다.
  - 위치: `catalog/document/{types,validation}.ts` · `commands/project.ts` `withThemeDesignSystem` · `designSystem/registry.ts` `designSystemAvailability` · `runtime/theme.ts` · `runtime/designSystemInstall.ts` · `catalogRuntime/designSystem.ts` · `main/CatalogBuilderCore.tsx` · 회귀 `adr345ThemeDesignSystemField.test.ts` · `adr345SessionSwap.test.tsx` · `adr345DesignSystemPrepare.test.ts`
- **contract 103 → 104** — 테마 preset 의 닫힌 키 목록에 `designSystem`. 옛 103 문서는 변환 없이 거절한다 (지금 저장된 프로젝트는 열리지 않는다 — 개발 단계 정책).

## [「더 보기」 반복 요청 — 같은 쪽을 다시 묻지 않음 · 엔드포인트 편집기 안내] - 2026-12-14

### Fixed

- **Preview 목록의 「더 보기」 가 같은 쪽을 끝없이 다시 요청하지 않는다**: 응답의 다음 cursor 경로 (`cursorPath`) 는 있는데 요청에 그 cursor 를 실을 자리가 없는 GET 엔드포인트에서, 목록 끝이 보일 때마다 첫 쪽 요청이 다시 나갔다 (live 실측 4초에 239회). 이제 그 자리가 없거나 서버가 이미 받은 cursor 를 다시 주면 「더 보기」 가 멈추고 콘솔에 이유를 한 번 남긴다. 목록이 첫 쪽만 갖고 있다는 사실은 그대로라, 전체 행이 필요한 보기는 첫 쪽을 전체로 읽지 않고 실패 사유 (`cursorUnsendable`) 를 남긴다. 보기마다 따로 읽는 목록 (ADR-325 결정 6) 도 같다 — 서버가 cursor 를 돌려 쓰면 (2 → 3 → 2) 한 번씩만 묻는다.
  - **Why**: 세션은 응답이 준 cursor 를 「다음 쪽이 있다」 로 들고 있었는데, 그 cursor 가 요청에 들어가는지는 보지 않았다 (요청 키의 `#cursor` 표시는 실제로 보내는 요청과 다르다). 서버가 같은 cursor 를 되돌리는 경우도 Chart 전체 읽기만 막고 있었다.
  - 위치: `catalogPreviewSession.ts` `loadMore` · `loadMoreView` · `cursorUnsendable` (`cursorHasPlace` — 실제로 보내는 쿼리 · body 를 cursor 있을 때와 없을 때 비교) · 회귀 `loadMoreSameRequest.test.tsx` · live `apps/builder/scripts/load-more-same-request-live.mjs`

### Added

- **엔드포인트 편집기가 cursor 를 보낼 자리가 없음을 알린다**: Params 탭의 「Next page cursor path」 아래에 안내와 「Add cursor parameter」 (쿼리에 `cursor={{ cursor }}`) 가 나온다. 쿼리가 `{{ cursor }}` 를 읽거나, 쪽 번호 형식 (`suffix` + `pageSize`) 이거나, 마지막 Send 의 다음 cursor 가 주소 (URL) 이면 나오지 않는다. body 를 보내는 method 의 `body` 형식은 보기의 요청이 body 로 쪽을 실으므로 「보기 없는 목록」 만 멈춘다고 알린다.
  - **Why**: Preview 에서 멈추기만 하면 목록이 조용히 첫 쪽에서 끝난다. 정의의 모순은 정의하는 곳에서 고칠 수 있어야 한다.
  - 위치: `ApiEndpointEditor.tsx` `ResponsePathRow` · shared `endpointCursorUnplaced` (`executeCollectionEndpoint.ts`) · 회귀 `ApiEndpointEditor.test.tsx`

## [ADR-345 디자인 시스템 한 벌 — Phase 1 기본 한 벌에 이름 붙이기] - 2026-12-14

### Changed

- **기본 디자인 시스템 한 벌 `spectrum2` · 활성 한 벌 읽기 (ADR-345 Phase 1 — 화면 변화 없음)**: 실행 중 rule 표를 읽는 21 파일과 모듈을 불러올 때 값을 굳혀 두던 4 곳이 활성 한 벌 (`activeComponentRulesTable()`) 을 거친다. spacing 이 테마 설치 경로에 들어가고 (Canvas 토큰 맵 · DOM `--spacing-*`), 테마의 치수 출발값이 한 벌의 토큰 표에서 나온다. 생성 CSS 입력은 표를 인자로 받는다.
  - **Why**: 두 번째 한 벌 (Phase 2) 을 받으려면 rule · 토큰을 읽는 모든 곳이 한 곳을 거쳐야 한다. 직접 읽거나 미리 복사해 둔 값은 한 벌을 바꿔도 기본값으로 남는다.
  - 위치: `packages/shared/src/catalog/designSystem/` · `runtime/{themeMaps,resolveThemeSnapshot,radiusScaleToSkia}.ts` · `document/manualBoxRules.ts` · `packages/rendering/scripts/generate-css.ts` · 게이트 `codex:design-system` (`adr345RuleReadGate` · `adr345SharedRoot` · `adr345TokenDependencies` · `adr345ConditionConsumers`)

### Fixed

- **radius preset 이 디자인 시스템 한 벌의 모서리 표를 키운다 (ADR-345 Phase 1)**: preset 배율이 한 벌의 radius 가 아니라 코드의 기본값 사본을 키우고 있었다. 지금 화면에는 차이가 없고 (기본 한 벌의 값이 같다), 다른 한 벌의 모서리가 덮이던 길을 막는다.
  - **Why**: 테마 seed 가 세 곳 (`CODE_VALUES` · `SEED_*` · `RADIUS_BASE_PX`) 에 따로 있었다 (G0 확인 3).
  - 위치: `runtime/radiusScaleToSkia.ts` `resolveRadiusTokens(scale, base)` · 회귀 `adr345TokenDependencies.static.test.ts`

## [ADR-345 디자인 시스템 한 벌 — Phase 0 목록 · 측정] - 2026-12-14

### Changed

- **ADR-345 Accepted · Phase 0 (G0) 닫힘**: 기본 (S2) 외의 디자인 시스템 한 벌을 받기 전에, 지금 D3 값이 두 소비자에게 닿는 길을 재고 목록으로 만들었다. 코드 변경은 없다 (문서만).
  - **Why**: 한 벌을 바꾸면 rule 표 · 토큰 · 수동 CSS · Canvas 의 숫자가 함께 바뀌어야 한다. 어디가 굳어 있고 어디가 따로 움직이는지 모르면 Phase 1 의 「동작 변경 0」 을 판정할 수 없다.
  - 측정 (headless Chrome · DPR 1 · CPU 1× / 4×): 브라우저 CSS 생성 162 type 8.7 / 31.7 ms · 라이브러리 구성 43 / 164 ms · 600 노드 테마 전환 render span p95 1× 14 ~ 19 / 4× 57 ~ 72 ms (G5 대조군).
  - 확인: CSS 우선순위는 import 순서 (생성 · 수동 sheet 가 같은 layer) · 세션 라이브러리 교체 경로 있음 · Canvas 하드코딩 71 건 · spacing 은 Canvas 와 DOM 모두 토큰 설치 경로 없음 · 수동 CSS 대응표 필수 6 쌍 · 조건 검사 키 623.
  - 위치: [ADR-345](adr/completed/345-design-system-set-d3-values-and-shape.md) Status · [breakdown §2.12](adr/design/345-design-system-set-d3-values-and-shape-breakdown.md#212-g0-결과-2026-12-14)

### Known limitations

- 지금도 Canvas 와 Preview 가 갈릴 수 있는 경로를 찾았다 (코드 판정). 테마 base font size 를 바꾸면 DOM spacing 만 변하고 (S2 처럼 rem 인 DOM 이 맞는 쪽 — Canvas 수리는 따로), radius preset 이 `md` 가 아니거나 `base-line-height` 델타가 있으면 Canvas 의 고정 숫자가 DOM 과 갈린다 (Phase 1 에서 맞춘다). 의심했던 GridList 루트 모서리는 화면에서 둘 다 10 으로 확인돼 비대칭이 아니었다.

## [데이터 온톨로지 점검 후속 — 파생 값 계산 신뢰성] - 2026-12-14

### Fixed

- **관련 행 집계가 필드의 집계 제약을 지킨다 (ADR-341 결정 1)**: 입력 필드가 집계를 막았거나 식별자이면 합 · 평균 · 중앙값 · 최소 · 최대 칸이 비고, 행 단위 수량은 그 부모가 모은 행의 단위가 하나일 때만 접는다 (단위가 섞였거나 빈 단위가 있거나 모은 행이 없으면 빈 칸). 선택지 필드의 최소 · 최대와 개수는 그대로다. 연결 패널이 비운 칸 수를 알리고, 열 편집기는 거절되는 집계를 고를 수 없게 하며, Code 보기도 같은 규칙으로 나온다.
  - **Why**: 관련 행 집계만 공용 집계 판정을 거치지 않아 2 kg + 3 L 이 5 로, 집계를 막은 코드 필드의 합이 숫자로 나왔다 (`docs/explanation/research/DATA_ONTOLOGY_2026-12.md` §먼저 고칠 세 가지 1). 모은 행이 없는 부모의 행 단위 수량 합도 0 대신 빈 칸이다 (단위를 판정할 재료가 없다 — Table 합계 행과 같은 규칙).
  - 위치: `collections/rollupCells.ts` · `collections/view/evaluate.ts` `viewRunSchema` · `codeView/generate.ts` `rollupCode` · `panels/datatable/grid/fieldLimit.ts` `rollupFnsFor` · 회귀 `adr343Rollup` · `adr343CodeView` · `adr343Phase5Panel` · live `apps/builder/scripts/data-ontology-fixes-live.mjs`
- **아직 오지 않은 한계 기준을 「정상」 으로 읽지 않는다 (ADR-343 결정 8 보강)**: 주의 · 조치 단계를 다른 표에서 읽는데 그 표가 아직 오지 않았으면 등급 칸이 비고 (초과이거나 읽은 조치 단계에 닿았으면 그 등급), 잔여 · 사용률은 그대로 계산한다. 일부만 온 표는 받은 행에 그 기준이 있으면 읽고, 없으면 「확인 불가」 다. Preview 는 API 표의 첫 응답 전을 「읽는 중」 으로 넘겨, 그동안 그 표를 읽는 참조 셀 · 관련 행 집계도 0 · 「대상 없음」 대신 빈 값이다.
  - **Why**: 읽는 중인 대상의 단계가 「단계 없음」 과 같은 `undefined` 로 합쳐져 Canvas · 따로 읽는 목록에서 「정상」 이 나왔고, Preview 는 첫 응답 전의 API 표를 빈 표로 읽어 「확인 불가」 를 잠깐 보였다 (분석 문서 §먼저 고칠 세 가지 2).
  - 위치: `collections/limitLevel.ts` (`LIMIT_TARGET_PENDING`) · `collections/limitCells.ts` `limitReaderOf` · `catalogPreviewSession.ts` `awaitingFirstAnswer` · 회귀 `adr343LimitPending` · `adr343LimitAwaiting` · live 같은 스크립트 f2
- **서버가 따로 보낸 행도 파생 값을 같은 길로 읽는다 (ADR-342 §4.3 · ADR-343 결정 6 · 8)**: 부모별로 받은 자식 행 · 고정 행 · 서버 묶음 행이 표의 행과 같이 관련 행 집계 · 한계 등급 · 잔여 · 사용률을 갖는다. API 행에 서버가 준 한계 파생 값은 집계처럼 그대로 쓴다 (전체 조회 · 지연 조회 · 부모의 「가장 급한 등급」 이 같은 값).
  - **Why**: 따로 도착한 행은 참조 · 식만 거쳐 자식 행의 파생 칸이 비었고, 한계 파생만 서버 값을 버리고 다시 계산해 조회 방식마다 값이 달랐다 (분석 문서 §먼저 고칠 세 가지 3).
  - 위치: `catalog/runtime/dataBinding.ts` (`rollupRowsReader` · `limitRowsReader` · `arrivedRows`) · `collections/limitCells.ts` `withLimitCells` (`serverFirst`) · `collections/view/evaluate.ts` `viewRunReferences` · 회귀 `adr343ArrivedDerived` · live 같은 스크립트 f3
- **Meter 색이 행의 등급 칸을 따른다 (ADR-343 결정 8)**: 값 필드에 연결된 Meter 의 색은 그 행의 등급 칸 값 — API 행이면 서버가 준 등급, 아니면 여기서 계산한 등급 — 에서 온다. 서버 등급이 빈 값 · 「확인 불가」 면 정의에서 색을 주지 않는다 (요소 자신의 값). 최소 · 최대는 그대로 한계 선언에서 읽는다.
  - **Why**: 등급 칸은 서버 값을 쓰는데 Meter 는 한계를 다시 계산해, 서버 등급 action 인 행이 칸은 「조치」, Meter 는 notice 색으로 갈렸다.
  - 위치: `collections/limitElements.ts` `limitDerivedProps` · `limitPropsOf` · 회귀 `adr343MeterServedGrade` · live 같은 스크립트 f4
- **같은 API 표를 다른 요소도 읽어도 계층 Tree · Table 이 부모별로 묻는다 (ADR-342 §4.3 · ADR-325 결정 6, 사용자 결정 2026-12-14)**: 서버가 부모별 자식을 주는 표를 일반 목록 · 다른 계층의 Tree 가 함께 읽으면, 계층의 맨 위 요청은 그 Tree · Table 의 보기 목록이 되고 펼친 부모의 자식도 그대로 받는다. 다른 목록은 표의 자기 로드를 읽고, 그 로드가 모든 행을 다 받으면 계층은 그 행으로 여기서 만든다. 한 표의 두 계층 Tree 도 각자 자기 맨 위를 묻는다.
  - **Why**: 다른 바인딩이 있으면 계층을 전량 로드로 돌렸는데, 「전체 행 수」 를 주지 않는 API 에서는 그 로드가 거절돼 Tree 와 같은 표의 목록이 둘 다 「Couldn't load the data」 였고, Builder 가 읽는 endpoint 에서는 세션이 요청하지 않아 Tree 가 맨 위 행만으로 계층을 만들어 펼침 버튼이 없었다.
  - 위치: `catalog/runtime/tableStateQuery.ts` `treeSliceServable` (`treeSharedCollection` 제거) · `catalogTableController.ts` · `catalogPreviewSession.ts` (`withServedChildren` · `viewListOf` 계층 필드 비교) · 회귀 `adr342TreeBesideList` · live 같은 스크립트 f5
- **같은 API 표를 다른 목록도 읽어도 Table 의 고정 행 · 서버 묶음이 보인다 (ADR-315 Phase 5 증분 5g · ADR-325 결정 6)**: 서버가 고정 행과 묶음을 답하는 표를 GridList 같은 다른 목록이 함께 읽어도, Table 은 고정한 행을 맨 위 · 아래에 두고, 서버가 준 묶음 행과 펼친 묶음의 행을 보인다. 묶음의 다음 쪽이 오면 그 안의 펼친 묶음 행도 요청한다.
  - **Why**: 다른 목록이 있으면 Table 의 표 상태는 자기 보기 목록으로 따로 요청되는데, 고정 행 답과 묶음 답은 Table 혼자일 때만 붙었다. 그래서 고정한 행이 표에서 사라지고, 서버의 묶음 행이 일반 행으로 그려졌으며, 펼친 묶음의 행은 요청되지 않았다.
  - 위치: `catalogPreviewSession.ts` (`withServedGroups` · `withServedPins` · `syncGroupRows` 가 보기 목록의 묶음 행을 읽음 · `loadMoreView`) · 회귀 `adr315ServedBesideList` · live `apps/builder/scripts/served-beside-list-live.mjs`

### Known limitations

- Preview 는 Builder 가 실행하지 않았거나 실패한 API 표를 「첫 응답 전」 과 구분하지 못한다 — 그 표를 읽는 등급 · 집계 · 참조 셀은 「확인 불가」 대신 빈 값으로 남는다 (세션이 직접 읽다 실패한 표는 그대로 「확인 불가」).
- 관련 행 집계의 결과 단위 (단위가 하나일 때 「5 kg」) 는 아직 셀에 싣지 않는다 — 숫자만 낸다.

## [ADR-343 관계 조회 · 기간 조건 · 파생 필드 수정] - 2026-12-14

### Fixed

- 관련 목록에서 대소문자가 다른 참조 키를 구분한다. 묶음 응답에서 전체 개수가 누락되면 다시 조회하고, 한 요청이라도 실패하면 부분 결과 대신 모든 목록에 오류를 표시한다.
- 기준일을 직접 입력하고 Undo로 되돌릴 수 있다. 길이가 0이거나 뒤집힌 조회 구간은 어떤 행과도 겹치지 않는다. 서버로 보낼 수 없는 기간·파생 필드 조건은 전량 로드 후 적용한다.
- 관련 행 집계와 Code 보기에서 ‘또는’ 조건의 범위를 유지한다. 선택지에 없는 값은 최소·최대에서 빼고 연결 패널에 제외 건수를 알린다. 자식 조회가 빈 결과로 끝나면 개수가 0으로 갱신된다.
- 한계의 대상 참조가 비면 ‘확인 불가’로 표시하고, 다른 파생값을 한계로 읽는 사용률은 열 순서와 관계없이 계산한다.
- **보기 하나 · 다시 읽기 실패 표시**: 보기 하나의 요청이 실패하거나 다시 읽기(`reload`)가 실패해 목록이 비면 「No results」 대신 오류 안내를 표시한다. 행 수 한도를 넘어 거절된 보기도 같다.
  - **Why**: 오류 안내는 묶음 조회 실패에만 붙었고, 오류 상태(`loadingState: "error"`)의 나머지 경로는 빈 결과와 같은 화면이었다.
  - 위치: `catalogPreviewSession.ts` `boundRows` (보기 실패 반환 · 마지막 반환) · 회귀 `adr343OneOfBatch` · `loadingState` 테스트

## [ADR-343 Implemented — 관계 읽기 · 한계 표시 마무리] - 2026-12-14

### Added

- 계산한 값의 「참고」 표지 — 집계 · 한계 파생 열은 Data 패널 열 머리글과 필드 피커에 「참고」 가 붙고, API 가 채운 표에서는 실행 화면의 Table 열 머리글에도 붙는다 (열 편집기 스위치로 끈다).
- Code 보기가 경로 값 · 바깥 항목 값 · 기간 · 상대 날짜 · 집계 필드 · 한계 등급 · Meter / ProgressBar 의 한계를 코드로 보여 준다 (읽기 전용).
- API 가 채운 표의 반복 행 관련 목록 (엔진 행마다 자기 부품) 이 바깥 행들의 key 를 한 요청 (`oneOf`) 으로 묶어 읽는다 — 조각이 하나라도 실패하면 값 없음, 서버가 못 받는 형식은 행마다 요청.

### Fixed

- 자정이 지나도 서버가 기준일로 답한 목록이 다시 요청되지 않던 것.
- 식 엔진이 뜨기 전에 읽은 한계 · 집계 셀이 세션 내내 빈 채 남던 것.
- 반복 행의 관련 목록이 `!row` 값을 풀지 않고 자식 표 전체를 한 번 불러오던 것 (서버가 쪽을 끊으면 잘림).
- Code 보기의 상대 날짜가 정의 없는 함수를 부르고 단위를 무시하던 것.

### Known limitations

- Chart 「한계에서 채우기」 · 서버가 준 행의 한계 셀 · Canvas Meter live · 묶음 요청의 실제 서버 확인은 후속.

## [ADR-343 Phase 5 — 한계 · 등급 · Meter] - 2026-12-13

### Added

- 숫자 필드에 「한계」 를 달 수 있다 — Data 패널 열 편집기의 「Limit」 에서 천장 (필수) · 바닥 · 방향 (누적 / 잔여) · 주의 단계 · 조치 단계를 정한다. 값은 숫자이거나 같은 표의 숫자 필드, 참조가 가리키는 표의 숫자 필드 (모델마다 다른 수명).
- 「Create grade field」 가 등급 필드 (정상 · 주의 · 조치 · 확인 불가 · 초과) 와, 고르면 잔여 · 사용률 필드를 한 번에 만든다 (Undo 한 번). 이 필드들은 읽을 때 계산되고 저장 · 편집 대상이 아니다.
- Meter · ProgressBar 의 값에 필드를 쓰면 최대 · 최소 (Meter 는 색까지 — 정상 · 주의 · 조치 / 초과) 가 그 행의 한계에서 온다. 직접 쓴 값이 이긴다.
- 관련 행 집계가 자식의 등급 · 사용률 · 잔여를 접을 수 있다 (등급은 가장 급한 · 가장 낮은 등급 · 서로 다른 등급 수 · 첫 · 마지막). 집계 편집기에 조건 한 줄 · 정렬이 생겼다.
- 집계 · 한계 필드가 서로를 읽는 순환은 경로와 함께 거절한다 (`DERIVED_CYCLE`). 한계 · 집계 거절은 이유가 평문으로 안내된다.
- API 가 채운 컬렉션은 서버가 준 집계 값이 그대로 보인다 (변환한 표본 행은 계속 다시 계산).

### Changed

- 한계를 읽을 수 없거나 (대상 값 없음 · 천장 ≤ 바닥) 정상으로 보이는 대신 「확인 불가」 로 표시한다.
- Chart 측정값이 참조를 건넌 필드면 기본 집계 「합계」 를 거절한다 (직접 고른 합계는 허용).

### Known limitations

- Chart 「한계에서 채우기」 · 서버가 준 행의 한계 셀 · Chart 의 참조 값 합 완전 차단은 후속. Canvas 의 Meter 는 live 확인 전.

## [ADR-343 Phase 4 — 관련 행 집계] - 2026-12-13

### Added

- 필드를 「관련 행 집계」 로 만들 수 있다 — Data 패널 열 편집기의 「Related rows」 에서 어느 표의 어느 참조 필드를 모을지 (예: Mounts 의 engine → 엔진의 부품 수) · 집계 (개수 · 합계 · 평균 · 중앙값 · 최소 · 최대 · 서로 다른 값 수 · 첫 값 · 마지막 값) · 입력 필드 · 「현재 유효 행만」 을 고른다. 셀은 읽을 때 계산되고 저장 · 가져오기 · 내보내기 · 직접 편집 대상이 아니다 (수식과 같은 파생 필드 — 열 머리에 계산 표시).
- 집계는 조건 (`where`) · 정렬 · 기간을 문서 · 명령으로 받는다 (열 편집기 입력은 후속).
- 문서 검증이 집계의 대상 표 · 참조 필드 · 입력 필드 · 기간을 확인하고, 집계 속 집계는 거절한다.

### Changed

- 자식 표가 아직 다 오지 않았으면 집계 칸은 센 값 대신 빈 칸이다. 참조를 건너 읽은 값의 합 · 평균 · 중앙값도 부풀지 않도록 계산하지 않고 비운다.
- 「써도 되는 필드」 를 묻던 곳 (가져오기 · 내보내기 · 일정 만들기 · 일정 편집 · 서버 전송 판정) 이 수식과 집계를 한 판정으로 본다.

### Known limitations

- 열 편집기의 조건 · 정렬 입력 · 「참고」 표지 · 서버가 준 행의 집계 · Chart 합계의 참조 값 부풀림은 후속.

## [ADR-343 Phase 3 — 기간과 「현재 유효만」] - 2026-12-13

### Added

- 컬렉션에 기간을 선언할 수 있다 — Data 패널 표 설정 (⚙) 의 「기간」 에서 시작 · 종료 두 필드를 한 기간으로 고른다 (종료일 포함 · 날짜만 · 서버 기준일 선택). 목록의 「검색 · 필터」 에 「현재 유효만」 이 생겨, 지금 유효한 행만 (장착 중인 부품 · 보증 기간 안의 항목) 보인다. 기준일을 지금 대신 날짜 · 변수 (DatePicker 값) · 경로 값 · 바깥 항목의 필드로 바꿀 수 있고, 기간이 겹치는 행 (`overlaps`) 도 조건으로 쓸 수 있다.
- 날짜 조건에 「앞으로 N 일 · 주 · 개월 · 년 안」 (`withinNext` — 「30 일 안에 도래」) 이 생겼다. 보기에 적은 상대 날짜 (`@today` 등) 도 이제 날짜로 풀린다.
- 서버가 기간을 걸러 주게 선언할 수 있다 — JSON body 서버는 보는 사람의 시간대와 함께 (`periodTimeZone` 선언), 파라미터 서버는 서버 기준일 하나를 기준 시각 인자로. 보낼 수 없으면 「이 기기의 시각 기준」 으로 여기서 판정한다 (안내 `PERIOD`).

### Fixed

- 보기의 결과가 날짜가 바뀌어도 그대로 남던 것을 고쳤다 — 보기는 한 시계 (세션 기준 시각) 를 읽고, 날짜가 넘어가면 열린 화면도 새로 읽는다. 「최근 N 개월 · 년」 은 이제 달력으로 센다 (이전에는 30 · 365 일 고정이라 결과가 며칠 달랐다).

### Known limitations

- 필터 바의 기간 칸 · 서버 시각 보정 · 수식 `today()` 의 세션 기준 시각은 후속.

## [ADR-343 Phase 2 — 관련 항목 목록] - 2026-12-13

### Added

- 표 연결 (Data source) 선택지에 「관련 항목」 묶음이 생겼다. 엔진 상세 페이지나 엔진 목록의 행 안에서 목록을 고르면, 엔진을 가리키는 참조가 있는 표 (부품 · 장착 이력 …) 가 「관련 항목」 으로 나오고, 하나를 고르면 연결과 「이 엔진의 것만」 조건이 한 번에 걸린다 (Undo 한 번, 조건은 「검색 · 필터」 에서 고치거나 지울 수 있다).
- 참조 열에 「반대쪽 이름」 (`reference.inverseLabel`) 을 적을 수 있다 — 부품 표의 「장착 엔진」 을 엔진에서는 「장착 부품」 으로 부른다. 비우면 참조하는 표의 이름 (같은 표에서 참조가 둘 이상이면 「표 이름 · 필드 라벨」).
- 엔진 목록의 행마다 관련 목록이 있어도 자식 표는 한 번만 훑는다 (참조 값 색인 — 100 행 × 부품 1,000 건에서 조건 판정 100,000 → 3,000 미만).

### Changed

- 참조 필드는 한 칸에 값 하나다 — 배열 필드 안의 참조는 문서 검증이 거절한다 (`REFERENCE_NESTED`). 여러 key 를 담은 배열은 조건 (`containsAny` · `oneOf`) 으로 읽는다.

### Known limitations

- API collection 위의 반복 행 관련 목록은 바깥 행마다 요청이 하나다 (key 묶음 한 번 요청은 후속).

## [ADR-343 Phase 1 — 보기 조건 값이 경로 값과 바깥 항목을 읽는다] - 2026-12-13

### Added

- 목록 보기의 조건 값에 `!params.<이름>` (보이는 경로의 `:이름` 값) 과 `!row.<필드 id>` (목록을 감싸는 항목의 필드 — 가장 가까운 반복 행, 없으면 상세 페이지의 항목) 를 쓸 수 있다. 엔진 상세 페이지의 「이 엔진의 부품」 목록이나, 엔진 목록의 행마다 자기 부품을 보이는 중첩 목록을 보기 조건 하나로 만든다. 조건 패널의 「값 출처」 에서 경로 값 · 이 항목의 필드를 고른다 (직접 입력도 그대로).
- Canvas 에는 경로가 없으므로 상세 페이지로 선언된 페이지는 표본 항목 (첫 행) 으로 거른다. 상세 페이지가 아니면 그 조건을 건너뛴다 (질의가 `sampled.skipped` 로 알린다). 규칙 값에도 `!params.<이름>` 을 쓸 수 있고 `!row` 는 규칙에서 읽지 않는다.
- 개발 도구: live 하니스 `apps/builder/scripts/adr343-live.mjs` (Phase 별 절).

## [ADR-342 완료 검수 — 계층 조회와 집계, Spring 연동] - 2026-12-13

### Fixed

- 계층을 전부 읽을 때 중복 키, 잘린 응답, 반복 커서를 감지하고 1,000번째 요청에서 멈춘다. 행 키가 `all`이어도 그 행의 자식을 조회한다.
- 표와 Tree에서 다른 부모의 자식이 섞이면 해당 가지에 오류를 표시한다. 서버 오류 후 다시 펼쳐 재시도할 수 있고 새로고침하면 삭제된 자식이 사라진다.
- 단위를 확인할 수 없는 대용량 표에서도 행을 유지한다. 목록 필터가 서버 상한을 넘으면 모든 페이지를 읽어 일치하는 행만 합산한다.
- OpenAPI를 가져올 때 선택한 행 경로를 유지한다. Spring 프리셋을 나중에 적용해도 빈 쪽·정렬 인자를 중복 전송하지 않으며, 응답이 짧아도 서버가 다음 쪽을 알리면 계속 읽는다.

## [ADR-342 Implemented — 계층 표의 합계 · 자식 지연 조회 · Spring 조회 형식] - 2026-12-13

### Added

- 대량 부품 구조 (수만 행 · 깊이 수 단계) 를 서버와 나눠 읽는 계층 표 · Tree 가 완성됐다 (Phase 0 ~ 6). 합계 행은 기본으로 맨 아래 단계만 더하고, 빈 부모 칸에는 하위 집계를 「≈」 참고로 보일 수 있으며, 맨 위 단계만 묻고 펼칠 때 그 부모의 자식을 받는다. 조건 · 검색 · 합계 · 단위를 서버가 맞은 행과 그 조상 단위로 답하게 선언할 수 있고, Spring Data · Querydsl · 전자정부 · JSON body 서버 종류 프리셋을 고르면 조회 형식이 채워진다. 한 표에서 계층을 바꿔 볼 수 있다. 선언이 없는 endpoint 의 요청은 그대로이고, 서버가 못 답하는 경우는 한도 안 전량 로드 후 표에서 계산 (한도를 넘으면 부분 결과 대신 거절) 한다.
- 개발 도구: 한 번에 도는 live 하니스 `apps/builder/scripts/adr342-live.mjs`.

### Known limitations

- 같은 Table 을 한 페이지에 두 번 놓고 한쪽만 계층을 바꾸면 둘째도 첫째의 계층으로 그려진다. `ancestorKeys` 역할 · Tree 의 계층 바꾸기는 후속.

## [ADR-342 Phase 5 — Tree · 여러 계층] - 2026-12-13

### Added

- Tree 도 큰 계층을 서버와 나눠 읽는다 — 부모 필드가 있는 Tree 는 맨 위 단계만 묻고, 행을 펼칠 때 그 부모의 자식을 받는다 (자식 유무 필드가 있으면 펼침 표시도 미리 낸다). 한 표에서 계층을 바꿔 본다: Table 의 「Hierarchies」 (Collection 구획 — 부모 필드 · 하위 항목 있음 필드 · 이름) 에 계층 후보를 적고, 규칙의 Do 「Tree by」 로 바꾼다. 펼친 행과 서버 답은 계층마다 따로 남고, 목록에 없는 계층은 받지 않는다.

### Fixed

- 쪽을 나누는 endpoint 에 연결한 Tree 가 첫 쪽만 그리던 문제 — 한도 안에서는 모든 쪽을 읽고, 넘으면 부분 결과 대신 거절한다.
- FilterBar 범위에 든 Tree 가 범위 조건을 요청에 싣지 못하던 문제 (판독 수리) — 서버 자식 조회가 아닌 Tree 는 이전과 같은 요청이고, 서버 자식 조회인 Tree 는 범위 조건이 있으면 한도 안 전량 로드로 읽는다.
- 같은 요청 글자로 다른 계층을 읽을 때 앞 계층의 행을 맨 위로 받던 경로 — 다시 읽는다.

## [ADR-342 Phase 4 — 계층 표의 서버 필터 · 합계 · 단위] - 2026-12-13

### Added

- 큰 계층 표가 조건 · 검색 · 합계 행 · 묶음 합을 서버에 맡길 수 있다. Data 패널의 조회 형식에서 「조건에 맞은 행과 그 조상을 단계마다 답함」 (`treeFilter`), 「합계 · 묶음 집계의 계층 범위 읽기」 (`treeAggregates` — 잎 · 맨 위 범위가 요청에 실린다), 「수량의 단위 보조 집계 답하기」 (`unitStates`) 를 켜고 응답 경로에 합계 행 (`totalsPath`) · 서버 시각 (`serverTimePath`) 을 적는다. 검색한 계층 표는 맞은 행과 그 조상만 보이고 (펼침은 그대로), 합계 행은 잎만 더한 서버 값이며 (부모의 값이 겹쳐 더해지지 않음), 수량의 단위가 서버의 보조 집계로 증명돼야 「7 kg」 으로 보이고 아니면 「단위 확인 불가」 · 「Mixed units」. 30,000 행 계층에서 조건을 건 맨 위 2 행 · 펼친 자식 2 행 · 합계 10 으로, 서버가 보낸 행은 4 개.
- `valueCount` 집계 (비어 있지 않은 값의 수 — 단위 보조 집계용), 요청의 기준 시각 파라미터 자리 (`asOfParam`).

### Changed

- 선언이 없는 endpoint 는 그대로다: 조건 · 합계 · 단위 쌍 수량이 걸린 계층 표는 전량 로드 뒤 여기서 계산한다. 같은 collection 을 다른 목록이 함께 읽을 때 `totalsPath` 합계는 그 표의 행을 답한 요청의 것이다.

### Fixed

- 서버가 묶음을 답하는 parentId 계층 표에서 묶음 행이 보이지 않던 문제와, 그 표의 서버 합계에서 단위 · 숫자 형식이 빠지던 문제.

## [ADR-342 Phase 3 — 계층 표의 자식 지연 조회] - 2026-12-13

### Added

- 계층 데이터 (부모 ID 필드) 를 연결한 Table 이 큰 계층을 전부 받지 않는다: 처음에는 맨 위 단계만 묻고, 부모를 펼칠 때 그 부모의 자식만 받는다 (30,000 행 · 깊이 5 계층에서 실행 내내 서버가 보낸 행 58). 서버 선언 방식 셋 — 요청 본문의 `childrenOf`, 부모 파라미터 (`childParentParams`, 계층마다), 주소 템플릿 (`childTemplateField` 와 `{{ parentKey }}`) — 과 맨 위 단계 표식 (`childTopParam` · `childTopValue`), 서버가 전체 단계를 한 번에 주는 `wholeTree`, 전체 행 수 경로 `treeCountPath`. Data 패널의 조회 형식 칸과 Table 의 「자식 있음」 역할 (`hasChildren`) 로 고른다. 한 부모의 자식은 끝까지 이어 받는다.
- 서버가 계층을 부모별로 답하지 못하면 (자식 유무 필드 없음 · 선언 없는 계층 · 같은 collection 을 다른 바인딩이 함께 읽음 · 검색 · 열 필터 · 합계) 전량 로드로 두고, 맨 위부터 단계별로 모은 뒤 전체 행 수와 대조한다. 어긋나거나 (순환 · 고아) 수를 주지 않거나 요청이 1,000 개를 넘거나 맨 위 표식이 행 key 와 겹치거나 `{{ parentKey }}` 템플릿이 계층 선언 없이 쓰이면 보기를 조용히 줄이지 않고 사유와 함께 거절한다.

### Changed

- 서버 계층의 검색 · 열 필터 · 합계는 Phase 4 까지 전량 로드로 처리한다. 선언이 없는 endpoint 의 요청 글자는 바뀌지 않는다.

## [ADR-342 Phase 2 — 서버 종류 프리셋 · 조회 형식 설정 · 가져오기 제안] - 2026-12-13

### Added

- Data 패널의 API 편집기에 「Server kind」: json-server · Spring Data (`Pageable`) · Spring + Querydsl · eGovFrame · JSON body 를 고르면 쪽 · 크기 · 정렬 파라미터 이름, 쪽 번호 시작 (Spring 0 · 전자정부 1), 정렬 모양, 목록 상한 (Spring 100 · JSON body 1,000), 응답 경로 (`content` · `totalElements` · `last`) 가 한 번에 채워진다. 필터 비교는 채우지 않는다 — 평범한 `findAll(Pageable)` 서버는 필드 조건을 무시해 보기가 거른 행이 섞여 오기 때문이고, Querydsl · 전자정부의 검색은 제안 스위치로 작성자가 켠다.
- 조회 형식 설정: 정렬 모양 (`sort=필드,방향` 을 정렬마다 · 정렬 안 보냄), 쪽 번호 시작, 점 경로 (`team.name`) 로 참조 필드 조건, 목록 값을 한 파라미터 (`a,b`) 로, 목록 상한 (넘으면 서버에 보내지 않고 전부 불러와 이 화면에서 거름), 응답의 마지막 쪽 표시 (`last` · `hasNext`) 로 마지막 쪽 뒤 요청을 멈춤. 설정이 없는 endpoint 의 요청은 한 글자도 바뀌지 않는다.
- 스키마 가져오기: Spring · 전자정부 모양의 응답 · 쿼리를 보고 서버 종류를 제안하고, 받으면 스키마가 보여 준 응답 경로 (`page.totalElements` 등) 로 endpoint 를 만든다.

### Fixed

- Code 보기가 endpoint 의 정렬 모양 · 목록 모양을 따른다 (Spring 은 `sort=필드,방향`, 전자정부는 정렬 코드 없음).
- 서버 종류를 바꿔도 이전 종류의 응답 경로 (`content` 등) 가 남아 행이 비던 문제.

## [ADR-342 Phase 1 — 계층 표의 합계 범위 · 부모 행 하위 집계 · 묶음의 대상] - 2026-12-13

### Changed

- 계층 데이터 (부모 ID 필드 · 자식 배열 필드) 를 연결한 Table 의 합계 행이 기본으로 **맨 아래 단계의 행만** 더한다 (전에는 모든 단계를 더해 부모 칸에 자식의 합이 이미 든 데이터는 겹쳐 더해졌다). 검색 · 필터가 걸리면 조건에 맞은 행만 더하고, 맞은 후손 때문에 길로만 남은 부모 행은 더하지 않는다. Table 과 Column 의 「합계 대상」 (맨 아래 단계만 · 맨 위 단계만 · 모든 단계) 으로 바꾼다 — 모든 단계를 고르면 전과 같은 숫자다.
- 계층 데이터를 묶으면 (Column 「Grouped」) 묶음이 모든 단계의 행을 센다. 전에는 부모 ID 필드 표에서 묶기가 적용되지 않았고, 자식 배열 필드 표에서는 맨 위 행만 묶음에 들어갔다. 묶음 행의 집계도 「합계 대상」 을 따른다.

### Added

- Table 「빈 부모 칸에 하위 집계」: 켜면 집계 종류가 있는 열의 비어 있는 부모 행 칸에 그 가지의 집계를 「≈ 100」 처럼 낮은 글자색으로 보인다. 서버가 준 값 · 작성한 값이 있는 칸은 그대로이고, 정렬 · 필터 · 칸 복사 · 편집은 저장된 빈 값을 읽는다.

## [ADR-341 Implemented — 필드 의미 정의 · OpenAPI enum 가져오기 · AI 도구 · Code 보기] - 2026-12-13

### Fixed

- Chart에서 여러 범주를 묶을 때 단위가 섞이거나 빠진 수량을 합산해 표시하던 문제를 고쳤다. 범주와 계열은 선택지 라벨과 순서를 따르며 숫자 형식이 자동이면 필드 형식을 적용한다.
- Table에서 선택지 라벨로 행을 검색할 수 있다. 감사 열은 편집을 켤 수 없고, 이미 만들어 둔 편집 양식에서도 감사 값을 바꿀 수 없다.

### Added

- OpenAPI `enum` 가져오기: 글자 · 숫자 속성의 `enum` 이 스키마 가져오기 미리보기에서 「선택지」 로 기본 선택된다 (값은 문서 순서, 라벨은 `x-enum-descriptions` → `x-enum-varnames`, 등급은 단어표가 제안). 값 둘의 `Y` / `N` 은 참 · 거짓 후보가 먼저, 100 개가 넘거나 값 종류가 섞이거나 날짜 형식인 `enum` 은 선택지로 만들지 않고 가져오지 않은 것에 적는다. 미리보기에서 「일반 글자」 를 고르면 선택지가 빠진다.
- AI 도구: `get_collection` 이 필드의 선택지 · 숫자 형식 · 단위 · 기본 집계 · 역할 · 표시 범위와 표의 제목 필드를 싣는다. 표 생성 spec 이 선택지 · 숫자 형식 · 일련번호 역할을 받고, 샘플 행은 선택지 안의 값만 쓴다. AI 를 끈 상태에서도 정의의 모든 기능이 동작한다.
- Code 보기: 선택지에 연결한 목록은 그 필드의 선택지를 배열로 쓰고 비활성 선택지의 항목은 `isDisabled` 를 가진다.

### Changed

- ADR-341 Implemented — 데이터 필드의 의미 (선택지 · 숫자 형식 · 단위 · 기본 집계 · 역할 · 표시 범위 · 표의 제목 필드) 를 Data 패널에서 한 번 정하면 Table · 목록 · Select · Chart · 필터 · 상세 페이지 · 편집 칸 · Code 보기가 같은 라벨 · 색 · 형식 · 순서로 읽는다 (Phase 1 ~ 6). 선언이 없는 표는 그대로다.

### Fixed

- 영어 「Text」 와 한국어 표기가 어긋난 Column 「칸 표시」 의 글자 항목을 「텍스트」 로 맞췄다.

## [ADR-341 Phase 5 — 선택지 정렬 · 후보 값 · 편집 칸 · 표시 범위] - 2026-12-13

### Added

- 선택지 필드는 글자순이 아니라 선택지 순서로 정렬 · 묶인다 (선택지에 없는 값은 뒤, 빈 값은 맨 뒤 — 묶은 열을 정렬하면 그 정렬의 방향을 따른다). 열 필터 · 필터 바의 후보 값은 선택지 전부 (순서 · 라벨 · 사용 중지 표식, 쓰이지 않는 선택지는 수 0).
- 편집 칸 (Editable) 의 입력이 필드를 따른다: 선택지 = 선택지에 연결된 Select (사용 중지된 지금 값은 보이되 새로 고를 수 없다), 숫자 = NumberField, 나머지 = TextField. 붙여넣기 · 채우기는 붙인 글자를 값 → 라벨 순으로 선택지로 바꾸고, 두 선택지를 가리키거나 없는 글자 · 사용 중지된 선택지 · 감사 열은 건너뛰고 수로 알린다.
- Select · ComboBox · RadioGroup · CheckboxGroup · ListBox · TagGroup 의 연결 패널에 「행 = 선택지 필드」 — 그 필드의 선택지가 항목이 된다 (`DataBindingRef.options`).
- Column 의 「칸 표시」 (글자 · 상태 표시등 · 배지) — 상태 표시등 · 배지는 선택지의 색 · 등급을 읽는다. 빠른 연결은 필드의 표시 범위를 따라 열을 만든다 (숨김 = 열 없음, 상세에만 · 감사 = 숨은 열, 등급 · 색이 있는 선택지 = 상태 표시등), 새 상세 행은 상세에만 필드를 글자로 갖는다.
- 필터 바의 기본 필드는 필터 후보만 (숨김 · 감사 필드 제외) — 패널에서 켜면 따로 저장된다. 선언 없는 표는 모든 필드 그대로.

## [ADR-341 Phase 4 — 숫자 형식 · 단위 · 집계 · Chart] - 2026-12-13

### Added

- 표의 묶음 행 · 합계 행이 필드의 뜻을 따른다: Column 의 「Group aggregate」 가 비면 필드의 기본 집계를 쓰고, 숫자 필드의 형식 · 단위가 집계값에도 붙는다 (「3.3 kg」). 같은 행의 단위 필드와 짝인 수량은 묶음의 단위가 하나라고 증명될 때만 수 + 단위를 보이고, 단위가 둘 이상이면 「Mixed units」, 증명할 수 없으면 「Unit unknown」 — 틀린 합계를 보이지 않는다. 집계를 막은 필드 · 코드형 글자는 「Blocked by field」. 선택지 필드의 최소 · 최대는 선택지 순서를 따른다. 서버가 답한 묶음 · 합계도 같은 판정을 거친다 (단위 동반 집계가 없으면 「Unit unknown」).
- 값이 필드 하나인 NumberField · LabeledValue 는 자기 형식이 비면 필드의 숫자 형식을 쓴다.
- Chart 묶음 집계에 중앙값이 추가됐다. 측정값 필드의 기본 집계 (합 · 평균 · 중앙값 · 최소 · 최대) 를 Chart 가 쓰고, 집계를 막은 필드 · 단위가 섞인 칸 · 한 칸에 두 행이 접히는 경우는 그리지 않고 설정 오류로 알린다 (다른 칸에 한 행씩이면 그대로 그린다).

### Changed

- 필드 선언이 없는 표 · Chart 는 그대로다 (집계값 · 합 모두 이전과 같다).

## [ADR-341 Phase 3 — 선택지 라벨 · 행마다 상태 색] - 2026-12-13

### Added

- 목록 · 표의 행 템플릿에서 글자로 쓴 `{필드}` 가 필드의 뜻대로 보인다: 선택지는 라벨, 형식 · 단위가 있는 숫자는 「1,234.6 kg」 처럼, 참조 필드는 대상 행의 제목. 값 · 링크 · 그림 주소와 저장 · 요청 · 조건은 저장값 그대로다. `{필드.value}` 로 글자 자리에 저장값을, `{필드.label}` 로 값 자리에 라벨을 쓸 수 있다.
- Badge · StatusLight 의 Variant 를 데이터에 연결할 수 있다 — 행마다 그 선택지의 색 (또는 등급) 으로 칠해지고, Design 패널은 「From data: 필드」 로 보인다. 「항목 필드」 에서 Badge · StatusLight 글자를 선택지 필드로 고르면 색도 함께 이어진다. Gantt · EventCalendar 의 색 역할도 선택지 필드의 색을 읽는다.
- 선택지에 없는 값은 그대로 · 중립 색으로 보이고, 데이터 연결 패널이 그런 값의 수를 알린다.

### Changed

- 참조 필드를 글자 자리에 그대로 쓴 `{참조}` 가 이제 대상 행의 제목을 보인다 (전에는 key 값).

## [ADR-341 Phase 2 — 표의 제목 필드] - 2026-12-13

### Changed

- 표의 이름 (제목 필드) 을 한 규칙으로 정한다: Data 패널에서 정한 제목 필드, 없으면 `title` → `name` → `label`, 그것도 없으면 key 가 아닌 첫 글자 필드 (형식 · 선택지 · 코드형 제외). 상세 페이지 제목 · Breadcrumbs · Data 격자의 참조 칸 · 참조 고르기 입력이 같은 이름을 쓴다. Data 격자의 참조 칸은 전에는 대상 표의 첫 글자 필드였다 (ADR-338) — 이제 이 규칙이라 `name` 같은 필드가 있으면 그것을 보인다.
- 객체 · 배열 필드와 연결된 목록의 항목은 제목 필드를 정한 경우에만 그 필드로 이름이 바뀐다 (정하지 않으면 지금 그대로). 필드 편집기에서 추정이 고른 필드는 「Title field · Auto」 로 보인다.

## [ADR-341 Phase 1 — 데이터 필드 의미 정의: 저장 · 편집] - 2026-12-13

### Added

- Data 패널의 필드 편집기에서 필드의 뜻을 정한다: 타입 목록의 「Choice」 (선택지 — 고르면 지금 행의 값으로 만든다, 필드당 100 개), 선택지마다 값 · 라벨 · 등급 (단어로 제안) · 색 (S2 이름 색) · 비활성 · 순서, 「참조 표로 만들기」, 숫자 형식 · 단위 (고정 글자 또는 같은 행의 단위 필드) · 기본 집계 (「수 집계 막기」 포함), 역할 (코드형 글자 · 감사 열) · 보이는 곳 · 필터 후보, 표의 제목 필드 · 객체 필드의 제목 필드. 선택지 값을 고치면 작성한 행의 값도 같은 명령에서 바뀐다. 라벨이 다른 선택지의 값과 겹치면 쓰지 않고 알린다. 아직 표 · 목록 · 차트는 이 정의를 읽지 않는다 (ADR-341 Phase 2 부터).
- 문서 contract 103 — 옛 102 프로젝트는 열리지 않는다 (개발 단계, 변환 없음). AI 데이터 제안 경로가 새 속성을 지우지 않는다. Code 보기의 데이터 파일이 새 속성을 보이고 Apply 로 되돌린다 (하위 필드 id 도 지킨다).

## [ADR-341 Phase 0 — 데이터 필드 의미 정의: 착수 전 확인] - 2026-12-13

### Added

- ADR-341 을 Accepted 로 올리고 Phase 0 (G0) 을 닫았다. 화면 변화 없음. 소비자 · 편집 경로를 지금 코드와 다시 대조하고, 변경 전 기준선 (선언 없는 10,000 행 표의 정렬 · 묶기 · 후보 값 비용 — `collections/view/__tests__/adr341FieldMeaning.bench.test.ts` · G3 ratchet) 을 남겼다. 사용자 결정 1 · 4 · 5 · 13 확정 — 선택지는 글자 · 숫자 필드의 `options` 속성 · 필드당 100 개 · 색은 S2 이름 색 19 · 라벨과 값이 겹치는 선택지는 선언 때 거절.

## [ADR-344 후속 — 편집·테마 전환 비용 수리] - 2026-12-13

### Changed

- 테마 전환 때 전체 문서를 새로 해석하면서 레이아웃 입력이 완전히 같으면 현재 geometry를 재사용한다. 레이아웃·환경 변경과 실패한 전환은 기존 재계산·롤백을 유지한다.
- Properties의 중복 삽입·선택 조회와 빈 Data/Content 구획, 값이 있는 HTML ID의 불필요한 이름 검색을 줄였다. Layers의 RAC 선택 상태, 입력 draft와 Undo 동작은 보존한다.
- 테마·정의·token·wrapper·locale의 반복 계산과 spacing overlay의 paint 대여를 줄이고, 같은 콘텐츠의 낮은 배율 snapshot을 기존 품질 조건 안에서 재사용한다. 새 내부 entry ID는 128bit 난수를 22자로 저장한다.
- Canvas pan·줌으로 화면이 그대로인 경우 GPU 제출을 생략한다. 100%, 200%, 화면 맞춤 명령은 첫 프레임부터 목표 배율로 그린다.
- Canvas가 완전히 투명한 상자의 빈 그리기 결과를 재사용한다. 테마 전환에서는 같은 스타일 정의를 반복해서 해석하는 비용을 줄였다.
- Layers에서 선택을 바꾸거나 스크롤할 때 화면에 표시되지 않는 들여쓰기 가이드의 상태 갱신을 제거했다. 들여쓰기 너비와 선택 표시의 전후 픽셀을 비교해 확인했다.
- 스크롤바가 보일 때 같은 class를 다시 쓰지 않고, 같은 카메라와 콘텐츠에서 이미 완성된 snapshot을 다시 그리던 cleanup을 줄였다. 성능 하니스는 실제 viewport session의 마지막 입력까지 관측한다. G5의 기존 상한을 적용한 결과는 ADR-344의 검증 기록에 남겼다.

## [ADR-344 수리 — 최종 테마 대비 경고] - 2026-12-13

### Fixed

- 새 색 모델에서 명시 토큰·기존 키 전파·포커스 재정의를 반영한 최종 색상쌍의 대비를 검사한다. 고정한 색은 보존하고, 미달 또는 판정 불가 값에는 모드·역할 쌍·측정값과 원인을 Themes 패널에 표시한다 (ADR-344 Phase 3 후속, 위치: `catalog/runtime/resolveThemeSnapshot.ts`, `adaptiveContrast.ts`).
  - Why: 생성기 중간값의 경고만 읽어, 흰 배경에 흰 링크를 명시해도 경고 없이 남았다.
- Preview·Publish의 폐기한 세션이 수식·테마 모듈·OS 색상 변경의 전역 구독을 해제한다. 프로젝트를 교체한 뒤 이전 세션이 옛 테마를 전역 CSS에 다시 설치하던 문제를 고쳤다.
- 성능 게이트는 다른 지표에 잡음이 있어도 같은 값으로 반복 재현된 상한 초과를 차단한다. 테마 전환 측정은 활성 테마의 색 모델을 유지하고, 측정한 서버·번들의 소스 정보를 기록한다. 기존 성능 상한은 유지한다.

## [Card Content gap 8px] - 2026-12-13

### Changed

- 모든 Card 계열의 Content gap을 크기·밀도와 관계없이 8px로 고정했다. AssetCard의 grid 가로 간격도 8px로 맞췄다. Canvas와 Preview에 함께 반영된다.

## [Card Content padding 16px] - 2026-12-13

### Changed

- Card·UserCard·ProductCard의 Content 상·하단 padding을 크기·밀도와 관계없이 16px로 고정했다. 마지막 구획이 Content인 AssetCard·CollectionCard는 상단만 16px로 적용하고 하단 0px를 유지한다. Canvas와 Preview에 함께 반영된다.

## [Card Footer paddingTop 제거] - 2026-12-13

### Fixed

- Card의 Footer에 크기·밀도별로 자동 적용되던 `paddingTop`을 제거했다. Canvas와 Preview에 함께 반영된다.

## [Card Preview margin 제거] - 2026-12-13

### Fixed

- Library의 Card Preview에 크기·밀도별로 자동 적용되던 음수 margin을 제거했다. Canvas와 Preview 모두 카드의 padding 안에 Preview를 배치한다.

## [ADR-344 Implemented — 새 프로젝트의 색] - 2026-12-13

### Changed

- **새 프로젝트의 색이 선택한 Accent 원색에서 시작한다** (ADR-344, 사용자 결정 2026-12-12): 새 프로젝트는 Blue · Neutral 의 `adaptive-v1` Default 테마를 가지고, 사용자가 고른 Accent 는 원색을 유지한 채 선택한 Tone 의 배경에 대비가 모자란 곳만 명도가 조정된다. 버튼 채움 위 글자는 흰색 · 검정을 자동으로 고른다 (밝은 Yellow 는 검정 글자). 승인된 10색을 Themes 패널 견본으로 고를 수 있다. 이미 있는 프로젝트의 테마와 색은 변하지 않는다 (ADR-302 방식 유지, 마이그레이션 없음).
- **기존 프로젝트의 달력 선택 칸 색이 바뀐다** (사용자 결정 「S2와 같게 맞춤」): Calendar · RangeCalendar 의 선택 · 시작 · 끝 칸이 버튼과 같은 역할의 색을 쓴다 (Dark 에서 한 단 · hover · 선택 + invalid 가 달라진다).

## [ADR-344 Phase 5 — 동작 · 비용 확인] - 2026-12-13

### Changed

- **새 색 모델의 비용과 동작을 확인했다** (ADR-344): 기본 조합의 첫 화면은 색 생성기를 불러오지 않고, 테마를 바꾼 편집만 한 번 계산한다 (무관한 편집 · Undo · Redo 는 0 — 테스트로 고정). 새 프로젝트의 첫 로드는 변경 전과 차이가 없다 (중앙값 782.5 → 789.0 ms, 개발 서버). 다크 모드 · system 전환 · 페이지 색상 모드 재정의가 Builder 와 Publish 에서 같은 값으로 나온다. 사용자가 볼 화면 변화는 없다.

## [ADR-344 Phase 4 — 새 프로젝트의 Default 테마] - 2026-12-13

### Changed

- **새로 만드는 프로젝트의 색이 Accent 원색에서 시작한다** (ADR-344): 새 프로젝트는 `adaptive-v1` 색 모델의 Default 테마 (Blue · Neutral · 모서리 md · Light) 를 처음부터 가진다. 버튼 채움이 승인된 Blue 원색 `#0072ce` 이고, Accent 를 바꾸면 배경에 맞춰 명도만 조정된 색 위에 흑백 글자가 올라간다 (예: Yellow 의 Button · 선택된 ToggleButton 은 검정 글자). 이미 있는 프로젝트와 가져온 옛 파일은 지금 그대로다 — 테마가 없으면 기존 방식 (ADR-302) 으로 열린다.

## [ADR-344 Phase 3 — 채움 위 전경 · 달력 선택 칸 · Themes 패널] - 2026-12-13

### Changed

- **기존 프로젝트의 달력 선택 칸 색이 바뀐다** (사용자 결정 2026-12-12 「S2와 같게 맞춤」 — ADR-344 Decision 4): Calendar 의 선택 날짜 · RangeCalendar 의 시작 · 끝 칸이 버튼과 같은 단의 역할 (`accent-fill` · hover · pressed · focus-visible 은 `accent-fill-hover` · 글자 `on-accent-fill`, 선택 + invalid 는 `negative-fill` 계열 + `on-negative`) 을 쓴다. 기본 조합에서 Dark 선택 칸 `#4069fd` → `#345bf8`, hover Light `#3254d5` → `#274dea` · Dark `#3659d7` → `#2549e5`, Dark 선택 + invalid `#fc432e` → `#cd2e1d` (흰 글자 대비 3.51 → 5.24). Light 선택 칸 · Light invalid 는 그대로다. 선택 칸 위의 오늘 표시는 그 칸의 글자 역할을 따른다.

### Added

- 채움 위 전경 역할 `on-accent-fill` (`--fg-on-accent-fill`): 기존 테마는 `on-accent` 와 같은 흰색이고, `adaptive-v1` 테마는 흑백 중에서 고른다 (Green · Turquoise · Cyan 의 Light 등은 검정). 색 델타에서 직접 지정할 수 있다. Button · LinkButton · ActionButton · ToggleButton 의 채움 위 글자도 이 역할을 읽는다 (기존 테마는 값이 그대로).
- Themes 패널 (`adaptive-v1` 테마만): 색 견본이 승인된 10색 원색이고 색 이름과 HEX 를 풍선으로 보인다. 색 토큰은 자동값과 같은 값도 저장해 잠그고 (목록에서 지워야 풀린다), 입력 칸이 보이는 기본값은 그 테마의 해석된 자동값이다. 루트에 Accent 가 있어도 프리셋을 누르면 그 원색이 이 테마에 적용된다. 대비를 맞출 수 없는 경우 경고를 Colors 구획에 표시한다.

### Fixed

- `adaptive-v1` 테마에서 추천 팔레트를 적용하면 Dark 의 `layer-2` 위 선택 표식 (Checkbox · Radio) 이 대비 3 아래 (One Material 2.79) 였다. 새 모델은 기본 배경 다섯 모두에 맞춘다 (기존 테마의 출력은 그대로).

## [ADR-344 Phase 2 — Accent 원색 보존 생성기] - 2026-12-13

### Added

- `adaptive-v1` 색 모델의 생성기를 추가했다 (ADR-344): 승인된 10색 원색표와, Tone 의 5개 배경 대비 3 · 글자 대비 4.5 를 만족하도록 채움 명도만 옮기고 흑백 전경을 고르는 탐색. 10색 × 9 Tone × 2모드 중 원색이 그대로 남는 조합은 144/180 이다. 기본 조합 (Blue · Neutral) 은 생성 모듈 없이 쓰는 생성 seed 를 갖는다. 기존 테마와 프로젝트의 색은 바뀌지 않는다 (기준선 90조합 고정본과 같음). 새 프로젝트가 이 모델을 쓰는 것은 이후 단계다.

## [ADR-344 Phase 1 — 테마 색 모델 필드] - 2026-12-12

### Changed

- 테마 프리셋에 선택 필드 `colorModel` (`adaptive-v1`) 을 추가했다 (Accent 원색 보존 · Tone별 대비 정책의 저장 경계 — ADR-344). 기존 테마와 프로젝트는 필드가 없고 어떤 경로로도 얻지 않는다. 필드가 있는 테마는 복제 · 수정 · 재로드 뒤에도 남고, 일반 편집으로 바꾸거나 지울 수 없으며, 마지막 `adaptive-v1` 테마의 삭제는 거절된다. 새 프로젝트의 기본 테마와 색 계산은 이번에 바뀌지 않았다 (이후 Phase).

## [Code 보기 theme.css Tone 9종] - 2026-12-12

### Fixed

- Code 보기의 `theme.css` 가 Mist · Mauve · Olive · Taupe Tone 의 테마가 하나라도 있으면 그 파일의 어떤 편집 (이름 바꾸기 포함) 도 「어휘 밖」 으로 거절하던 문제를 고쳤다. 파서의 Tone 목록이 문서의 9종이 아니라 5종이었다 — 이제 문서 목록에서 파생한다 (ADR-344 설계 리뷰에서 발견).

## [Gantt 툴바 한 줄 유지] - 2026-12-12

### Fixed

- 새로 놓은 Gantt 의 툴바 컨트롤이 Gantt 폭이 좁을 때 두 줄로 내려가던 문제를 고쳤다. 툴바 원본이 `flex-wrap: nowrap` 을 작성값으로 가진다 (이미 놓은 Gantt 는 Layout 에서 Wrap 을 nowrap 으로 바꾸면 된다).

## [액션바 화면 안 고정] - 2026-12-12

### Fixed

- 선택한 요소의 크기 표시 (너비 × 높이) 가 resize 핸들을 끄는 동안 사라졌다가 놓으면 다시 나타나던 문제를 고쳤다. 드래그 중에도 실시간으로 다시 배치된 박스 아래에 표시가 남는다.
- page · 컴포넌트를 선택하면 뜨는 액션바가 page 를 화면 밖으로 밀면 같이 밀려나 보이지 않던 문제를 고쳤다. 자동 위치 (page 하단 중앙) 도 수동 위치처럼 바 전체가 브라우저 상하좌우 안에 남도록 자른다. 바와 overlay 크기는 `ResizeObserver` 가 잰 값을 써서 카메라 프레임마다 레이아웃을 읽지 않는다.

### Changed

- 액션바의 자동 위치가 바 위층의 열린 패널 · 헤더 · 레일 밑에 깔리지 않도록 겹치면 가장자리에서 멈추고, 빈 곳이 없으면 헤더 아래로 내려간다. 수동으로 끈 위치는 그대로다. 장애물 사각형은 캐시하고 패널 배치가 바뀔 때만 다시 잰다 (pan 중 레이아웃 읽기 0). 브라우저 가장자리와의 간격은 패널과 같은 `--panel-workspace-gap` (4px) 이다 — 수동 위치의 제한에도 같은 값을 쓴다.

## [랜딩 · 파티클 배경 제거] - 2026-12-12

### Removed

- three.js 파티클 배경 (모래 · 곡선 · 매트릭스 · 코드 · 아트 · 연기) 과 `ParticleButton` 을 지우고 `three` · `@types/three` 의존성을 뺐다. 랜딩 · 로그인 · 대시보드는 단색 배경이며, 랜딩의 효과 · 테마 토글과 Start 버튼 아래 아이콘 버튼 9개도 없앴다. 랜딩 테마는 저장된 값, 없으면 시스템 설정을 따른다.

### Changed

- 랜딩 light · dark 에서 제목 · 로고 글자가 배경과 같은 색이던 문제를 고쳤다. Start App 버튼은 공용 `Button` (accent · XL) 이다.
- 대시보드 검색 · 새 프로젝트 이름 입력을 raw `input` 에서 RAC `SearchField` · `TextField` 로 바꿨다.

## [팝오버 스타일 스코프] - 2026-12-12

### Changed

- 패널 안과 팝오버 (Fill · Color · 그림자) 의 컨트롤 모양이 어긋나던 원인을 구조로 정리했다. 컨트롤 규칙의 조상을 `.section` 단독에서 `:is(.section, [data-field-surface])` 로 넓혀 팝오버 루트가 `section` 클래스를 흉내 내지 않고 속성만 단다. indicator 복원 규칙은 portal 로 뜬 overlay 까지 닿게 하고 팝오버별 복사본 2곳을 지웠다. 팝오버 폭 228px 는 `--field-popover-width` 한 곳이다. 팝오버 루트에 `section` 클래스를 다시 달거나 `components/property` 규칙이 `.section` 만 조상으로 쓰면 정적 게이트가 막는다.

## [입력칸 자동 높이] - 2026-12-12

### Changed

- AI 패널 입력창과 데이터 표 입력칸 (문자열 · JSON) 의 자동 높이를 스크립트 계산에서 CSS `field-sizing: content` 로 바꿨다. 글이 길어지면 지금처럼 자라고 (AI 입력창 72~160px · 표 입력칸 최대 160px), 지원하지 않는 브라우저 (Firefox 152 미만) 에서는 자라지 않고 스크롤된다.

## [한글 입력 Enter 확정] - 2026-12-12

### Fixed

- 한글 · 일본어 · 중국어 입력 중 Enter 로 글자를 확정할 때 입력이 같이 커밋되거나 전송되던 문제를 고쳤다. AI 패널 전송, 이름 바꾸기, 속성 · 단위 · 줌 · 변수 · 데이터 표 입력칸 등 27곳이 조합 중 Enter 는 입력기에 맡기고 확정 뒤 Enter 부터 동작한다 (Safari 포함).

## [속성 패널 재분류] - 2026-12-12

### Changed

- 일정 달력 속성 패널도 간트와 같은 어법으로 맞췄다. 영어로 남아 있던 라벨 (하루 시작 · 하루 끝 · 칸 길이 · 끌기 간격 · 보이는 날 수 · 하루 일정 줄 수 · 주말 표시 · 일정 목록 함께) 을 한국어로 번역하고, 숫자 칸 단위 (일 · 시 · 분) 도 언어에 따라 바뀐다.
- 간트 속성 패널을 시안대로 맞췄다. 숨길 기능은 「동작」으로, 시작 날짜가 시간축 보기 맨 위로, 처음 확대는 숫자 칸 (×) 으로, 모양은 크기 → 밀도 → 손잡이 모양 → 막대 라벨 → 격자선 → 목록 폭 순서로 선다. 영어로 남아 있던 간트 라벨과 옵션 (시간 단위 · 겹치는 일정 · 막대 라벨 · 숨길 기능 16종 등) 과 시간대 · 한 주의 시작 · 달력 체계 라벨을 한국어로 번역하고, 시간대 · 언어 · 지역 · 달력 체계 · 한 주의 시작 선택은 반폭으로 한 줄에 둘이 선다.
- 모든 컴포넌트의 속성 패널 구획을 콘텐츠 → 모양 → 데이터 → 값 → 선택 → 팝업 → 검증 · 폼 → 동작 → 형식 · 지역 한 순서로 통일했다. 표(정렬 · 검색, 행 · 열 편집), 간트(시간축 보기, 일정 규칙), 일정 달력(달력 보기)은 전용 구획을 갖는다.
- 방향 · 선택 날짜 위치 · 타임라인 위치 · 격자선 · 모서리 · 밀도 · 오버플로가 아이콘 버튼으로, 일정 달력의 날 수 · 시각 · 분과 Badge 값이 입력칸으로, 동시 업로드 수가 1·2·3 버튼으로, Slider 채움 시작점이 슬라이더로 바뀌었다.
- 오류 표시 · 검증 규칙 추가 · 뒤집기 · 유사 검색 · 링크 대상 · 여러 항목 펼침 · 빈 선택 금지가 칸 오른쪽 액션으로, 「내용 추가」 와 팝업 열림이 구획 머리로 옮겨졌다. 「기본값으로」 가 생기면 ⋮ 메뉴 하나로 합쳐진다.

## [Layout preset 재구성] - 2026-12-12

### Added

- App frame 에 「App Shell + Sub nav」 — 아이콘 · 이름 rail, 부메뉴 카드, 본문 세 열. 부메뉴 카드의 SideNav 는 Pages 에 연결돼 있고 휴대폰 폭에서는 카드가 숨는다.
- Content area 8종 — Single · Index · Dashboard · Supporting pane · List-detail · Feed · Settings · Centered.

### Changed

- Content area 프리셋 사이의 간격(gap)을 비웠다 (영역이 맞닿는다).

### Removed

- Basic 그룹 (Fullscreen · 2-Row · 3-Row) 과 Content area 의 Horizontal · Vertical · Grid.

## [차트 속성 패널 정리] - 2026-12-12

### Changed

- 속성 패널의 중복 코드를 합쳤다 — 차트 칸의 전용 컨트롤은 렌더러 prop (`customEditors` · `onPreview`) 으로 넘기고, 차트 계산 · 모서리 칸 · px 칸을 공용으로 모았다.
- 숫자 칸의 단위 글자는 다른 칸의 단위 표시와 같은 모양이다 (영어 화면 「CH」).
- 프리셋 · 축 메뉴의 선택 상태가 화면 읽기 도구에도 전달된다.

## [차트 속성 패널 후속 — 점 자리 · 프리셋 드래그] - 2026-12-11

### Added

- 「점 표시」 에서 처음 · 끝 점을 함께 켤 수 있다 (없음 · 전체 · 처음 · 끝 · 처음과 끝 — 선 · 영역 · 원형 영역).
- 차트의 간격 · 모서리 칸도 라벨을 끌면 프리셋 값에서 걸리고 (Style 탭과 같음), 끄는 동안 Canvas 에 보인다.

### Changed

- 「기준값」 칸 이름을 「색 나눔 값」 으로 바꾸고 빈 칸에 0 을 보인다. 영문 구획 제목은 「Reference & Notes」 로 줄였다.
- 축 위치 옆의 메뉴 버튼 아이콘을 ⋮ 로 바꿨다.

### Fixed

- 영어 화면에서 「Label Max Length」 의 단위가 「자」 로 보였다.
- 설명이 붙은 선택 목록 항목의 이름이 다른 항목보다 크게 보였다.

## [차트 속성 패널 개편] - 2026-12-11

### Changed

- 차트의 속성 패널을 일곱 구획 (차트 · 데이터 · 라벨 · 범례 · 축 · 격자 · 색 · 효과 · 기준선 · 주석 · 동작) 으로 묶었다. 그 종류에 없는 구획은 「해당 없음」 으로 보이고, 처음에는 차트 · 데이터만 펼쳐진다.
- 길이는 px 칸 (XS ~ XL 단계), 위치 · 정렬 · 선 모양은 아이콘, 켜고 끄는 값은 칩으로 고른다. 프리셋 · 반대쪽 축 · 범례로 숨기기 · 최소 · 최대값 되돌리기는 칸 옆 버튼이다.
- 기준선 · 주석 · 레이어는 구획 머리줄의 「+」 메뉴로 더하고 개수가 함께 보인다.
- 차트 종류 목록이 「바로 바꿀 수 있는 차트」 와 「다른 데이터가 필요한 차트」 (필요한 데이터 이름 표시) 로 나뉜다.
- 영어로 보이던 차트의 칸 · 선택지 · 차트 이름을 한국어로 바꿨다.

### Added

- 막대 모서리를 네 방향 따로 정할 수 있다 (Canvas · Preview · Publish).
- 슬라이더를 끄는 동안 Canvas 에 바로 보이고, 놓을 때 한 번만 저장한다.
- 최소 · 최대값 빈 칸에 지금 축의 끝이 보이고, 적용되지 않는 값은 안내한다 (선 · 영역 · 막대).

### Fixed

- 화면보다 긴 팝업 목록의 아래 항목에 스크롤로 닿을 수 없었다.

## [App frame preset 이 margin 을 쓰지 않는다] - 2026-12-12

### Changed

- App header · App shell 두 preset 의 본문 카드에서 좌우 margin 16 을 뺐다. 카드가 옆 영역 · 화면 끝에 붙는다. 이미 만든 레이아웃의 값은 그대로다.

## [Visibility 를 켜도 요소에 display 값이 남지 않는다] - 2026-12-12

### Changed

- Visibility 켜기는 `visibility` 만 저장한다. 켠 폭에서는 `display: none` (컴포넌트의 것과 직접 적은 것 모두) 을 풀고, 다른 폭에 적힌 `display` 값 (없으면 기본값) 으로 그린다. 켰다 꺼도 `display` override 가 남지 않는다.

## [Responsive 의 Visibility 를 세 폭 모두에서] - 2026-12-11

### Changed

- Visibility 의 Desktop 칸이 열렸다. 큰 폭의 값은 아래 폭으로 이어지고 폭마다 다시 켜고 끌 수 있다. 컴포넌트가 기본으로 숨긴 부품 (App header 의 mobile 메뉴 버튼 등) 도 켜면 나타난다.
- Visibility 로 숨긴 요소는 Builder 에서 선택이 풀리지 않고 남아 (Canvas 에는 요소도 선택 테두리 · 크기 라벨 · 핸들도 안 그림) 같은 자리에서 다시 켤 수 있다. Preview · Publish 에는 나오지 않는다.

## [Canvas 가 숨긴 요소를 그리지 않는다] - 2026-12-11

### Fixed

- 화면 폭에 따라 숨는 요소 (`display: none`) 가 Canvas 에 남아 겹쳐 보였다. App header · App shell 의 헤더에서 desktop · tablet 의 햄버거 버튼이 로고에, mobile 의 검색창과 New 버튼이 다른 동작 위에 겹치던 것이 사라진다. 겹침은 Canvas 만의 문제였다.
- App shell 두 preset 의 mobile 헤더에서 동작 버튼이 가운데로 밀려 있던 것을 오른쪽 끝에 둔다 (Canvas · Preview). 이미 만든 레이아웃에도 적용된다.

## [색 고르기 팝오버를 패널과 같은 모양으로] - 2026-12-11

### Changed

- 색을 고르는 모든 팝오버가 오른쪽 패널처럼 Color · Theme · Document 절로 나뉘고, 견본 격자와 입력 행은 맨 오른쪽 한 칸을 액션 자리로 둔다. Theme · Document 는 접을 수 있고, 창이 낮으면 팝오버 안에서 스크롤한다.
- 색 · Fill · Effect · 아이콘 · 글꼴 팝오버의 폭이 패널과 같은 228 이다 (전에는 233).

## [ADR-340 Phase 4 — App frame 의 키보드 이동 (ADR-340 Implemented)] - 2026-12-11

### Added

- 레이아웃을 적용한 화면에서 첫 Tab 에 「본문으로 건너뛰기」 링크가 나오고, F6 / Shift + F6 으로 헤더 · 사이드 · 본문 · 보조 영역을 오간다. 그 폭에서 숨은 영역은 건너뛴다. 대상은 레이아웃의 영역뿐이다.

## [ADR-340 Phase 3 — Content area 레이아웃 4종] - 2026-12-11

### Added

- Layouts 의 preset 에 Content area 묶음 (Single · Horizontal · Vertical · Grid) 이 생겼다. 본문 영역에 적용하면 간격 16 · 모서리 16 의 카드로 나뉘고, Vertical 의 옆 카드는 240, Grid 는 2+4 / 3+3 / 6 (mobile 한 열) 이다. 다른 preset 으로 바꾸면 직접 고친 색 · 간격은 남는다.

## [ADR-340 Phase 2 — App frame 헤더의 동작과 mobile 메뉴] - 2026-12-11

### Added

- App frame 헤더 오른쪽에 검색 아이콘 · 주요 버튼 · 추가 작업 메뉴, 구분선 뒤에 도움말 · 알림 · 계정이 있고 각각 메뉴나 팝오버가 열린다 (안의 글자는 예시). 두 메뉴의 항목은 놓은 헤더의 것이라 바로 고치고 더할 수 있다.
- mobile 에서는 헤더의 메뉴 버튼이 왼쪽에서 페이지 목록을 연다. 사이드와 같은 항목이고 페이지를 추가하면 따라온다. 화면이 넓어지면 닫힌다.
- App Header 레이아웃의 헤더 메뉴가 최상위 페이지 목록을 보인다.

## [ADR-340 Phase 1 — App frame 헤더와 본문 카드] - 2026-12-11

### Changed

- App frame 레이아웃 3종의 헤더가 링크 막대가 아니라 56px 헤더다 (로고 · 제품 이름, App Header 는 이름 옆 메뉴, App Shell 은 가운데 검색). App Shell 은 페이지 링크가 사이드 한 곳에만 있다.
- 틀은 옅은 배경이고 본문은 모서리 16 의 카드다 (좌우 여백 16, mobile 0). 긴 본문을 스크롤해도 헤더와 사이드가 화면에 남는다.
- 예전에 적용한 App frame 레이아웃은 모양이 그대로이고 「적용됨」 표시만 사라진다. 다시 적용하면 새 모양이 된다.

## [Publish — 자동으로 붙던 페이지 메뉴와 감싸는 상자 제거] - 2026-12-11

### Removed

- 페이지가 둘 이상이면 왼쪽에 자동으로 붙던 페이지 메뉴 (`nav.page-nav`) 가 없다. 페이지 이동은 문서에 넣은 Link · Nav · SideNav · Breadcrumbs 가 맡는다.
- 페이지를 감싸던 상자 3겹 (`.publish-app` · `.publish-layout` · `.publish-content`) 과 늘 있던 숨은 파일 입력이 없다. 페이지가 `#root` 바로 아래에 놓이고, 긴 페이지는 안쪽 상자가 아니라 문서가 스크롤한다 (Preview 와 같다).

## [ADR-339 — 제목 연결 없는 부모 페이지의 Breadcrumb 링크] - 2026-12-11

### Fixed

- 항목 제목을 연결하지 않은 상세 페이지도 하위 페이지의 Breadcrumb 링크가 현재 주소의 항목을 가리킨다. 항목을 이동하거나 `/` 같은 예약문자가 포함된 주소에서도 부모 링크가 갱신된다.

## [ADR-339 Implemented — 상세 페이지의 탭 제목 · Item key 고르기] - 2026-12-11

### Added

- 상세 페이지의 브라우저 탭 제목이 그 글의 제목이다. 페이지 Title 을 적으면 그것이 먼저다.
- Form 의 Item key 를 적는 대신 「이 페이지의 항목」 을 고를 수 있다.
- Code 보기가 상세 페이지의 항목을 보인다 (경로의 `handle` · 페이지의 `<title>`).

## [ADR-339 Phase 3 — 중간의 글 항목] - 2026-12-11

### Changed

- 글 아래 페이지 (`/blog/:id/comments`) 의 Breadcrumbs 에 중간의 글 항목이 들어간다 (「홈 › 블로그 › 글 제목 › 댓글」). 누르면 그 글이 열린다. 예전에는 `:이름` 페이지가 빠졌다. 메뉴 (Nav · SideNav) 는 그대로 뺀다.

## [ADR-339 Phase 2 — 상세 페이지의 Breadcrumbs 에 글 제목] - 2026-12-11

### Added

- 상세 페이지 (`/blog/:id`) 의 Breadcrumbs 마지막 항목이 페이지 이름 대신 그 페이지가 보여 주는 글의 제목이다. 주소가 바뀌거나 글을 고치면 따라 바뀐다. 불러오는 동안이거나 글이 없으면 페이지 이름이고, 빌더 Canvas 는 표의 첫 글 제목을 보인다.
- 예전에 Pages 에 연결해 상세 페이지를 거르는 조건이 남은 Breadcrumbs 는 Data source 에 안내가 뜬다.

## [ADR-339 Phase 1 — 상세 페이지의 「Page item」 설정] - 2026-12-11

### Added

- 경로에 `:이름` 이 있는 페이지의 Page Settings 에 「Page item」 (Data source · Title field) 이 생겼다. 비워 두면 그 페이지에서 `{{ params.… }}` 로 한 행을 보여 주는 연결에서 자동으로 찾고, 찾은 답을 칸에 보인다. 이 답을 Breadcrumbs 와 탭 제목이 읽는 것은 다음 단계다.

## [ADR-339 Phase 0 — 상세 페이지의 항목 제목: 착수 전 확인] - 2026-12-11

- 사용자에게 보이는 변화는 아직 없다. 상세 페이지의 Breadcrumbs · 탭 제목이 글 제목을 읽는 작업의 전제를 시험으로 고정했다 (`adr339PageItemTitle.test.tsx` — 현재 항목에는 링크가 없고, 템플릿 endpoint 는 그 표를 읽는 요소가 없어도 한 건을 조회한다).

## [ColorSwatchPicker 기본 색] - 2026-12-11

### Changed

- ColorSwatchPicker 를 놓으면 원색 6 칸이 아니라 Adobe Spectrum 12 색 (Chart 시리즈와 같은 팔레트) 이 나온다. 항목을 더하면 이 12 색 중 안 쓰는 색부터 들어간다. 이미 놓아 둔 picker 의 색은 그대로다.

## [빌더의 색 고르기] - 2026-12-10

### Changed

- 글자로만 적던 색 칸에 견본이 생겼다 — 누르면 다른 곳과 같은 색 피커가 열린다: ColorSwatch · ColorSwatchPicker 항목의 색, ColorField · ColorSwatchPicker 의 값, ColorArea · ColorSlider · ColorWheel 의 기본 색. EventCalendar 일정의 색은 색 이름 견본과 사용자 지정 중에서 고른다. 글자 입력 (CSS 색 · 변수) 은 그대로 된다.
- 컴포넌트의 색 값 칸 (ColorSwatch 등) 은 다른 색 입력과 같은 모양이다 — 20 견본 뒤에 `#` 없는 대문자 색 코드, 빈 값은 체크무늬.
- 색 입력 (테두리 · 그림자 · Site 의 Theme color · 테마 토큰 재정의) 은 한 가지로 동작한다 — 견본을 누르면 색 피커, 색 코드는 칸에 바로 적는다. 색이 아닌 글자는 저장하지 않는다.
- 색 피커가 저장할 수 있는 것만 보인다. 투명도를 쓰지 않는 자리 (Site 의 Theme color · 사용자 Accent · 테마 토큰) 에는 투명도 칸이, 테마 색을 쓸 수 없는 자리 (앞의 셋 · 컴포넌트의 색 값 · 그림자 · Mesh 그라데이션) 에는 Theme 팔레트가 없다.
- Chart 의 색 목록이 Variant 처럼 견본 격자로 나오고, 다른 항목이 쓰는 색에는 빗금이 있다. 견본은 Theme 패널 · 색 피커 · Variant · Chart 가 모두 추천 팔레트와 같은 모양이고, 선택하면 ✓ 가 붙는다.
- Design 패널의 Fill 행에서 눈 토글이 칸 안으로, 제거 「−」 가 오른쪽 칸으로 자리를 바꿨다.
- Design 패널의 그림자 행에서 제거 「−」 가 Opacity · Blur 와 같은 오른쪽 칸으로, inset 토글이 칸 안으로 자리를 바꿨다. 그림자 토큰 이름 칩의 높이는 글꼴의 「Theme」 칩과 같은 20 이다.
- 패널에서 투명한 색은 체크무늬 위에 보인다 — 색 견본, 색 피커의 투명도 막대, 그라데이션 막대와 정지점. 단색 Fill 행의 견본 · 색 코드에도 투명도가 나온다.

### Fixed

- Site 의 Theme color 에서 테마 색을 골라도 아무 일이 없던 문제.
- ColorSwatch 의 색이나 ColorSwatchPicker 의 값에 색 이름 · 변수처럼 컴포넌트가 읽지 못하는 글자를 넣으면 화면이 그려지지 않던 문제. 값이 없을 때처럼 그린다 (`white` · `black` · `gray` · `transparent` 는 그 색으로).
- 값이 없는 ColorSwatchPicker 에 검정 견본이 있으면 Preview 만 선택 표시를 하던 문제. Canvas 도 같이 표시한다.
- Gantt 작업의 색이 CSS 색 이름이면 작업 편집 대화상자가 열리지 않던 문제.
- ColorSwatchPicker 견본 항목의 색을 바꾸면 Preview 의 화면이 비던 문제.
- 그림자 편집 팝오버의 안쪽 여백이 없어 입력칸이 가장자리에 붙던 문제.
- 그림자 · Fill 행의 포커스 테두리가 칸 안쪽에 그려지던 문제. 다른 입력처럼 칸 전체를 두른다.
- 패널에서 키보드로 이동하면 입력 칸의 포커스 테두리 안에 안쪽 버튼의 테두리가 또 그려지던 문제. 테두리는 하나만 그리고, 칸 안의 어느 버튼에 있는지는 옅은 바탕으로 보인다.
- 키보드 포커스가 보이지 않던 곳: 데이터 표의 열 타입 · 열 메뉴 · 행 열기 버튼, 행, 열 폭 손잡이와 색 피커의 손잡이.

## [한국어 Gantt 의 막대 · 작업 편집 대화상자] - 2026-12-10

### Fixed

- 사이트 언어가 한국어면 데이터를 연결하지 않은 Gantt (샘플 작업) 에 막대가 하나도 그려지지 않던 문제. 열을 제목 글자로 찾고 있었다. 이미 놓아 둔 Gantt 는 지우고 다시 놓아야 한다.
- 작업 편집 대화상자를 「Open」 으로 열면 Canvas 에서 제목 · 날짜 · 진행률이 비어 있던 문제.

## [일정 · 작업 편집기의 시작일 · 종료일] - 2026-12-10

### Changed

- 일정 달력과 Gantt 의 편집 대화상자에서 기간 칸 하나를 「시작일」 · 「종료일」 날짜 선택기 두 칸으로 나눴다. 시각이 붙은 기간이 칸 밖으로 넘치던 문제가 없어진다. 「종일」 이 꺼져 있으면 시 · 분까지 입력한다 — 칸에 직접 쓰거나 달력 팝업 아래의 시각 칸에서. 종료가 시작보다 빠르면 저장되지 않는다.
- 이미 잠금을 풀어 고친 편집기 사본은 옛 기간 칸을 그대로 갖는다.

### Fixed

- 편집 대화상자를 「Open」 으로 저장하면 Canvas 의 「종일」 스위치가 값이 꺼져 있어도 켜진 모양이던 문제.

## [Chart Mono 팔레트의 회색 구분] - 2026-12-10

### Fixed

- Chart 의 「Mono」 팔레트에서 5 번과 6 번이 같은 회색이라 (다크에서는 6 번과 7 번이 거의 같은 색) 항목이 6 개 이상이면 구분되지 않던 문제. 6 번을 다른 밝기로 바꿨다.

## [Chart 색 견본 · 범주별 색] - 2026-12-10

### Added

- Pie, 시리즈가 하나인 Radial, 「Color By: Category」 막대에서 조각 · 막대마다 색을 고를 수 있다 (Series 구획). 고른 색은 정렬하거나 일부를 숨겨도 그 항목을 따라간다.

### Changed

- Chart 색이 8 개에서 12 개로 늘었다 (Adobe Spectrum 차트 색상표). 앞 여덟 색은 그대로라 항목이 8 개 이하인 Chart 는 바뀌지 않고, 9 번째 항목부터 앞 색을 되풀이하는 대신 새 색을 쓴다. 「Mono」 도 12 단계다.
- Chart 의 Series · Layers 색 목록에 실제 색 견본이 나온다. 고른 팔레트와 테마의 색 그대로이고, 이름은 「Series 3」 대신 「Color 3」 이다.
- 색 목록에서 다른 시리즈 · 조각 · 레이어가 쓰는 색은 고를 수 없다 (열두 색이 모두 쓰이면 고를 수 있고, 서로 바뀐다). 데이터가 늘어 새로 생긴 항목도 이미 정한 색을 피한다 — 항목이 색보다 많을 때만 겹친다.

## [레이아웃 분할창 크기 기억 · 컴포넌트 안의 일정 편집기] - 2026-12-10

### Fixed

- 게시한 앱에서 레이아웃 분할창 (「Remember sizes」) 의 크기를 여러 페이지에서 바꾸면, 새로고침 뒤 마지막에 정한 크기 대신 먼저 연 페이지의 옛 크기로 돌아가던 문제.
- 로컬 컴포넌트나 페이지 레이아웃 안의 일정 달력에서 편집 대화상자를 「Open」 으로 저장하면 새 일정의 시작 값이 채워지지 않던 문제.

## [공개 SelectBoxGroup 의 가로 배치] - 2026-12-10

### Fixed

- 내보낸 코드의 `SelectBoxGroup orientation="horizontal"` 이 세로 그룹의 좁은 열 (170px) 로 배치되던 문제. 가로 열 폭 (최대 368px) 과 가로 방향 키보드 이동이 Preview 와 같다.

## [레이아웃 · 컴포넌트 안의 표] - 2026-12-10

### Fixed

- 레이아웃이나 로컬 컴포넌트 안에 둔 표에서 열 선택 메뉴가 열 대신 「Menu Item 1」 만 보이던 문제. 열 숨김 · 정렬 같은 표 상태가 일반 페이지의 표처럼 적용된다 (Canvas · Preview).

## [레이아웃 컴포넌트의 상태 유지] - 2026-12-10

### Changed

- 레이아웃에 둔 컴포넌트의 상태 (펼침 · 선택 · 입력값 등) 가 같은 레이아웃을 쓰는 페이지로 이동해도 남는다. 열린 팝업 · 대화상자, 폼 오류, 표의 정렬 · 검색, 「Rows per page」 는 전처럼 페이지마다 새로 시작한다.

## [레이아웃 SideNav 펼침 유지] - 2026-12-10

### Fixed

- 레이아웃에 둔 SideNav 에서 펼친 트리의 하위 메뉴를 눌러 이동하면 트리가 다시 닫히던 문제 (Preview · Publish). 펼친 항목과 SideNavPanel 의 접힘이 같은 레이아웃을 쓰는 페이지 사이에서 유지된다.

## [SideNav 눌림 효과 제거] - 2026-12-10

### Changed

- Preview · Publish 에서 SideNav 의 항목을 눌러도 행이 줄어들지 않는다. 버튼 계열의 눌림 효과는 그대로다.

## [Breadcrumbs 위치 표시 · Pages 표 보완] - 2026-12-10

### Added

- **부모 페이지의 이름 · 경로를 바로 읽는다**: Pages 에 연결한 목록 · 표 · 필터에서 `parentId › name` · `parentId › route` 를 고를 수 있다. 저장된 열은 그대로이고 읽을 때만 페이지 참조로 본다.

### Fixed

- 상세 페이지 (`/blog/:id`) 의 Breadcrumbs 에 현재 페이지가 빠지던 문제 — 이제 「Home › Blog › Article」 까지 나온다. 현재 페이지보다 위에 있는 `:id` 페이지는 열 주소를 정할 수 없어 전처럼 나오지 않는다. 이 수정 전에 놓은 Breadcrumbs 는 Data source 의 필터 `isDynamic = false` 를 지우면 같은 결과가 된다.
- 페이지가 100 개를 넘으면 그 뒤 페이지가 Breadcrumbs 에서 빠지던 문제.
- Preview · Publish 의 규칙 · 표 편집이 Pages 행의 이름 · 경로 · 부모 같은 시스템 열을 바꾸던 문제 — 거절하고 이유를 알린다. 사용자가 더한 열은 전처럼 고칠 수 있다.

### Performance

- Breadcrumbs 가 페이지마다 전체 페이지의 항목을 만들지 않고 자기 경로의 항목만 만든다 — 100 페이지에 하나씩 있을 때 페이지 편집 한 번의 읽기 5.2 ~ 6.2 → 1.6 ~ 1.9 ms.

- 위치: `catalog/runtime/compositionRoot.ts` `breadcrumbTrail` · `catalog/runtime/dataBinding.ts` · `catalog/document/pagesSystem.ts` · `catalog/runtime/catalogPreviewSession.ts` · `collections/pageField.ts` · `catalogRuntime/dataBindingCommand.ts`

### Tests

- 단위 `adr337PagesNavigation` · `adr337PagesPreview` · `adr337PagesSystem`, live `apps/builder/scripts/adr337-g3-live.mjs` 38/38.

## [ADR-338 — 참조 열을 따라 읽기] - 2026-12-10

### Added

- **참조 대상의 값을 목록에서 바로 읽는다**: 참조 열이 있는 표에 연결한 목록 · Table · Chart 가 대상 행의 값을 자기 값처럼 쓴다 (`{team.name}`). 글자 칸의 필드 고르기 · Chart 의 축 · 규칙의 「값 고르기」 에 `team › name` 이 보인다. 한 단계이고, 값은 저장하지 않는다 — 대상 행을 고치면 목록이 바로 따라온다. 고른 것은 필드 id 로 저장돼 두 표의 열 이름을 바꿔도 이어진다.
- **대상이 없는 행의 안내**: 참조하는 행이 지워졌으면 목록의 행은 남고 그 값만 빈다. Design 패널 Data source 아래에 그런 행의 수가 보인다 (「Page」 열은 전처럼 행이 빠진다). Data 패널 격자의 참조 칸은 key 대신 대상 행의 이름을 보이고, 없으면 「대상 없음」.
- **참조하는 API 표도 함께 불러온다**: Preview · Publish 에서 목록이 참조하는 표가 여러 쪽이면 끝까지 불러온다 (1만 행까지). 대상 표를 같은 화면에서 검색하거나 묶어도 참조 값은 그대로다.

### Changed

- 「참조 값 표시」 가 대상 표에 따로 연결한 Text 대신 그 행의 값을 바로 읽는 Text 를 만든다. 전에 만든 Text 는 그대로 같은 값을 보인다.
- 열 타입 「참조」 의 대상 목록에 Pages 가 나오지 않는다 — 페이지를 가리키는 열은 「Page」 타입으로 만든다. 이미 Pages 를 고른 참조 열은 그대로 보이고 그대로 읽힌다.
- Table 에서 참조를 따라 읽는 열도 필터 · 묶기 · 타입별 정렬이 된다. 열 메뉴는 칸에 보이는 값으로 거르고, 보기 조건과 필터 바는 전처럼 참조 대상의 값으로 거른다. 서버가 쪽을 나누는 Table 은 그 열로 정렬 · 합계 · 묶을 때 전체 행을 불러와 묶음 · 합계까지 함께 계산하고 (1만 행까지), 검색은 표 자신의 열만 찾는다 (찾을 자신의 열이 없으면 참조 열을 찾는다).

### Fixed

- 「참조 값 표시」 에서 「Page」 열의 이름 · 경로를 고르면 아무 일도 없던 문제.
- 필터 바에 참조 열의 하위 필드가 나오지 않던 문제 (참조 대상을 저장된 id 그대로 찾아 빗나갔다).
- Code 보기가 저장된 필드 토큰을 `{#…}` 글자 그대로 내보내고, 참조 조건의 key 필드를 필드 id 로 쓰던 문제.
- 서버가 준 고정 행 · 묶음의 하위 행 · 중첩 자식 행에 「Page」 열의 이름 · 경로가 붙지 않던 문제.

### Performance

- 행 사본과 원본 행을 잇는 전역 `WeakMap` 을 사본의 비공개 필드로 바꿨다 — 10,000 행 읽기의 p95 를 만들던 GC 가 없어졌다 (참조 열 2 × 필드 10: 증분 p95 25 ~ 30 → 7 ~ 9 ms).

- 위치: `collections/fieldReference.ts` · `collections/referenceCells.ts` · `collections/view/cellReading.ts` · `catalog/runtime/dataBinding.ts` · `rendering/src/data/fieldIdIndex.ts` · `interactions/valueRef.ts` · `codeView/generate.ts`

### Tests

- 단위 `adr338ReferenceCells` · `adr338OneReference.static` · `adr338ItemReference` · `adr338Reference` · `adr338FilterBar`, `adr338ServerRows`, live `apps/builder/scripts/adr338-live.mjs` 18/18 · `adr338-server-live.mjs` 9/9 · ADR-337 회귀 33/33.

## [ADR-337 Implemented — 필드 타입 「Page」 · 여러 메뉴] - 2026-12-10

### Added

- **필드 타입 「Page」**: Data 패널의 열 타입에 「Page」 가 생겼다 (값 = 프로젝트의 페이지 하나, 사용자 결정 4). 칸에는 페이지 이름이 보이고, 고치면 행 양식이 페이지 고르기를 연다. 지운 페이지를 가리키는 칸은 「Missing page」.
- **상단 메뉴 · 바닥 메뉴**: 일반 표에 「Page」 열을 두고 Nav · SideNav · Breadcrumbs 를 그 표에 연결하면, 항목이 그 페이지의 경로 · 이름을 읽는다 (`{page.route}` · `{page.name}` — 열 이름을 바꿔도 이어짐). 페이지 이름 · 경로를 바꾸면 메뉴가 바로 따라온다. 표의 행 순서 · 일부 페이지만 · 사용자 열 (아이콘 등) 로 메뉴마다 다르게 만든다.
  - 지운 페이지를 가리키는 행은 목록에서 빠지고, Design 패널 Data source 아래에 「지워진 페이지를 가리키는 행 N 개는 목록에서 빠졌다」 가 보인다 (조용히 빈 링크가 되지 않음).
  - 보기 조건 · 정렬은 그 페이지의 이름 · 경로로도 고를 수 있다 (`[page, name]`).
  - 첫 「Page」 열을 만들면 같은 걸음에서 Pages collection 이 생긴다 (되돌리기 한 번).
- **Nav · SideNav 의 Data source 칸**: Design 패널 Collection 절에서 연결할 표를 고르고 볼 수 있다 (전에는 연결 명령으로만).

### Changed

- **Pages 표의 부모 칸**: 페이지 이름으로 보이고, 고치면 행 양식의 페이지 고르기. 선택지는 Page Settings 의 부모 고르기와 같다 (자기 · 하위 페이지와 깊이 제한에 걸리는 페이지 제외, Home 은 고를 수 있음).
  - 위치: `collections/pageField.ts` `withPageCells` · `catalog/runtime/dataBinding.ts` `pageCellsTable` · `collections/view/evaluate.ts` `viewRunSchema` · `catalogRuntime/catalogDataStore.ts` · `catalogRuntime/dataBindingCommand.ts` `pageTemplatesOf` · `panels/datatable/grid/*` · `components/property/CollectionBinding.tsx` · ADR-337 Phase 5

### Tests

- live `apps/builder/scripts/adr337-g3-live.mjs` 31/31 — 「Page」 열 메뉴 6 항목 (Canvas · Preview 링크 · 지운 페이지 제외 · 이름 변경 따라감 · Design 「대상 없음」 · 격자 칸 이름 · 행 양식에서 페이지 골라 저장).

## [Data 프리셋 — 계층 참조와 컴포넌트 연결] - 2026-12-10

### Fixed

- Categories·Components 프리셋의 부모 ID가 같은 표에 실제 존재하는 앞선 행을 참조하도록 수정했습니다. Tree·SideNav·Cascader에서 계층으로 사용할 수 있습니다.
- Create & connect 시 스키마의 부모/자식 필드와 일정 시작·종료·제목 필드를 컴포넌트 역할에 연결합니다. 필드 이름과 타입이 맞을 때만 연결하며, 일반 상태 문자열을 색상으로 해석하지 않습니다.
- Nav에 프리셋을 연결하면 기본 “Link” 반복 대신 각 행의 이름을 표시합니다. 사용자가 지정한 필드 템플릿은 유지합니다.
- Gantt의 연결 확인과 변경 감지가 실제 바인딩을 저장하는 내부 Table을 읽도록 수정했습니다. 기존 작업·시간축 열은 유지합니다.

## [ADR-337 Phase 4 — Data 패널의 Pages 표] - 2026-12-10

### Changed

- **Data 패널에서 Pages 표의 이름 · 경로 · 부모 칸을 고치면 그 페이지가 바뀐다**: 칸 편집이 같은 step 의 페이지 명령 (`updatePage`) 이 되어 Navigator · Canvas · Preview 가 같이 따라오고, 되돌리기 한 번에 돌아간다. 부모 칸을 비우면 맨 위 페이지. 이미 쓰인 경로 · Home 의 경로 · 부모는 이유 문구로 거절.
- **칸 편집도 페이지 편집기의 규칙을 따른다**: 경로는 Page Settings 와 같이 앞 `/` 를 붙이고 영문 · 숫자 · 하이픈 · `:param` 만, 이름은 앞뒤 공백을 지우고 빈 이름은 거절, 부모는 Page Settings 가 고르게 하는 페이지만 (자기 · 하위 · 깊이 5 초과 제외).
- **나머지 시스템 열은 읽기 전용**: `id` · order · depth · isHome · isDynamic · ancestors 칸은 편집기가 열리지 않는다. 시스템 열 머리에 편집 · 이름 바꾸기 · 삭제가 없다 (정렬 · 이름 복사 · 고정은 남음).
- **Pages 표에는 행 추가 · 삭제 · CSV 가져오기가 없다**: 행은 프로젝트의 페이지라 Navigator 에서 페이지를 더하고 지운다 — 표 위 안내 한 줄. Insert ▾ 는 열 추가만, 선택한 행은 복사 · 내보내기만.
- **잠금 표식**: Data 패널 목록의 Pages 행과 표 머리글에 자물쇠, 목록 행의 설정 · 삭제 버튼 없음, 표 이름은 고정 (사용자 결정 2).
  - 위치: `document/pagesSystem.ts` `pagesSystemStoredRows` · `pagesSystemFieldOf` · `catalogRuntime/catalogDataStore.ts` `pagesEditCommands` · `panels/datatable/grid/DataGrid.*` · `catalogRuntime/operationNotice.ts` · ADR-337 Phase 4

### Tests

- live `apps/builder/scripts/adr337-g3-live.mjs` 25/25 — Data 패널 6 항목 추가 (잠금 · 읽기 전용 열 · Insert ▾ · 이름 칸 → 페이지 이름 · Canvas Breadcrumbs 따라감 · depth 칸 편집 없음 · 선택 행 Delete 없음).

## [ADR-337 Phase 4 — 놓을 때 Pages 에 연결 · 경로 param 페이지 기본 제외] - 2026-12-09

### Changed

- **Breadcrumbs · SideNav 를 놓으면 Pages 에 연결된 채로**: Components 패널 · 레이아웃 preset (Dashboard 의 Breadcrumbs) 이 표본 항목 대신 페이지 목록을 보인다 (사용자 결정 3). Data source 를 비우면 지금처럼 손으로 적는 항목. SideNavPanel 의 SideNav 도 연결된 채.
- **원본 안 목록에 데이터를 연결할 수 있다**: SideNavPanel 의 SideNav · Autocomplete 의 ListBox 가 원본에 고정된 자리라 Data source 로 연결할 수 없던 것을, 놓으면 소유하는 slot 내용 (`Content`) 으로 바꿨다 (RAC · S2 에서 이 목록은 사용자가 넣는 children). Autocomplete 는 이제 부품만 받는 host 가 아니라 안에 다른 요소도 넣을 수 있다 (사용자 결정 2026-12-10). 이미 놓인 것은 그대로 그려진다.
  - **Why**: binding 은 소유 노드에만 저장된다. 원본 안 반복 collection 은 slot 안 · picker owner · runtime 목록 중 하나여야 한다는 게이트 (`adr337OriginCollections.static.test.ts`) 가 재발을 막는다.
- **경로 param 페이지 (`/posts/:id`) 는 처음 연결할 때 기본 보기가 거른다** (`isDynamic = false` 조건 하나 — 지울 수 있다, 사용자 결정 1).
  - 위치: `catalogRuntime/dataBindingCommand.ts` `catalogPagesNavPlacement` · `pagesDefaultView` · `paletteInsert.ts` · `layoutPreset.ts` · ADR-337 Phase 4

### Tests

- live `apps/builder/scripts/adr337-g3-live.mjs` 16/16 — Canvas · Preview · Publish 의 항목 · 순서 · 현재 페이지 표시 · 화살표 열고 닫기 · 페이지 명령 · page error 0.

## [ADR-337 Phase 3 — Breadcrumbs · SideNav · Nav 를 Pages 에 연결] - 2026-12-09

### Added

- **SideNav · Nav 가 데이터 행을 반복한다**: SideNav 는 연결한 collection 의 행마다 항목을 두고 `parentId` 로 하위 항목을 중첩한다 (Tree 와 같은 방식). Nav 는 행마다 Link 하나. Breadcrumbs · SideNav · Nav 를 Pages 에 연결하면 항목의 URL 이 페이지 경로 (`{route}`), 글자가 페이지 이름이 된다 — 하위 페이지가 있는 페이지 행도 URL 을 유지한다 (사용자 결정 5).
- **Breadcrumbs + Pages = 현재 페이지의 경로**: Home 부터 그 Breadcrumbs 가 놓인 페이지까지 (Canvas · Preview · Publish 같은 판정).
  - 위치: `catalog/document/collectionItems.ts` · `catalogRuntime/dataBindingCommand.ts` `pagesRowTemplateProps` · `runtime/compositionRoot.ts` `breadcrumbTrail` · ADR-337 Phase 3

### Fixed

- **Pages 표가 페이지 편집을 따라감**: 페이지 이름 · 경로 · 부모를 바꾼 뒤 Data 패널의 Pages 표가 옛 값이었고, 그 상태에서 사용자 열을 고치면 「페이지 값 변경」 으로 거절됐다. Home 아래에 둔 페이지의 `depth` 가 0 이던 것도 1 로.
  - **Why**: Data store 투영이 데이터 · 프로젝트 entry 변경만 다시 읽었다 (페이지 편집은 page entry 하나만 바꾼다). depth 를 Home 을 붙인 조상 목록 길이로 셌다.
  - 위치: `catalogRuntime/catalogDataStore.ts` · `document/pagesSystem.ts` · ADR-337 판독 Round 3

### Changed

- 연결한 목록 항목의 `textValue` 도 행 값을 읽는다 (`{field}`) — 표본 글자가 행마다 남지 않는다. Data 패널에서 Pages 행을 옮기면 `PAGES_ROW_ORDER` 로 거절 (순서는 페이지 목록 하나).

## [ADR-337 Phase 1 · 2 — Pages 시스템 collection 의 행 원본 · 단일 소스 규칙] - 2026-12-09

### Added

- **Pages 시스템 collection**: 프로젝트의 라우트 페이지가 collection 「Pages」 의 행이다 — `id` · `name` · `route` · `parentId` · `order` · `depth` · `isHome` · `isDynamic` · `ancestors` 는 읽는 시점에 `PageEntry` · `pageIds` 에서 만든다 (저장하지 않는다). 사용자가 더한 열의 값만 페이지 id 를 key 로 저장된다. 문서에는 표식 entry 하나 (`CollectionEntry.system: "pages"`, id `data:collection:pages`) 이고, 처음 연결하거나 사용자 열을 쓰는 명령이 그 step 에서 만든다 (변환 코드 없음 · contract 무변경).
  - Canvas · Data store (`fromCollectionEntry`), Preview · Publish 세션 (`catalogRuntimeData`), Code 보기 데이터 파일이 같은 투영 `pagesSystemRows` 를 읽는다. 같은 페이지 값이면 같은 행 배열 (페이지의 노드 편집은 행을 바꾸지 않는다).
  - 페이지 명령 (추가 · 이름 · 경로 · 부모 · 순서 · 삭제 · undo/redo) 한 step 에서 연결 노드의 행과 세션 collection 이 따라간다.
  - 위치: `packages/shared/src/catalog/document/pagesSystem.ts` · ADR-337 Phase 1 · 2

### Changed

- **단일 소스 규칙의 거절** (ADR-337 Decision 3): 저장 행이 페이지가 아님 `PAGES_ROW_ADD` · 시스템 값 저장 `PAGES_SYSTEM_CELL` · 시스템 열 이름 · 정의 변경 `PAGES_COLUMN_RESERVED` · 둘째 표식 · 삭제 · `useMockData` 끄기 · key 필드 변경 · 모아서 저장 · endpoint 채움 `PAGES_SYSTEM_COLLECTION`. 정본은 문서 검증 (entry · 교차) 하나이고 Data store 왕복은 되쓰기에서 시스템 셀을 벗긴다. 페이지 삭제는 그 행의 사용자 값을 같은 명령에서 지운다. Preview · Publish 규칙의 행 추가 · 삭제 · 이동은 보고하고 적용하지 않는다.
  - **Why**: 같은 값을 PageEntry 와 행 두 곳에 두면 한쪽이 낡는다 (ADR-248 원본 하나).
  - 위치: `document/validation.ts` · `document/graph.ts` `validatePagesSystem` · `commands/project.ts` `removePage` · `catalogRuntime/catalogDataStore.ts` `toPagesEntry` · `runtime/catalogPreviewSession.ts`

### Tests

- `adr337PagesSystem` (규칙별 거절 7 · 원복 RED 4) · `adr337PagesCommands` (페이지 명령 7 종 · 원복 RED 3) · `adr337PagesPreview` (세션 delta · 거절 · 원복 RED) · 정적 게이트 `adr337PagesProjection` (CollectionEntry 행을 읽는 파일 목록 고정 · 투영 호출 · 검증 배선).

### Performance

- 100 페이지 · 연결 3 (Breadcrumbs · Tree · ListBox) 에서 페이지 이름 편집 exec p95 85.7 ~ 95.0 ms — 변경 전 mock 행 편집 대조군 75.7 ~ 82.9 ms · 변경 전 페이지 편집 79.4 ~ 87.2 ms 와 같은 등급 (headless Chrome · throttle 없음). 둘 다 60 Hz 밖인 것은 이전부터의 root 재생성 비용.

## [App frame layout preset] - 2026-12-09

### Added

- Layouts 탭의 preset 에 「App frame」 묶음 3 개 (header · app-shell · app-shell + end 섹션) — 슬롯이 Nav · SideNavPanel instance 로 서고 사이드 폭 200.
- layout 안 콘텐츠 영역 (슬롯) 을 골라 그 안에 preset 을 다시 적용할 수 있다 — 슬롯 안에는 콘텐츠용 preset 5 개만 나오고, 이미 `main` 이 있으면 안쪽 `main` 은 `section` 이 된다. 페이지 내용은 가장 안쪽 슬롯에 채워진다.
- App frame 의 `nav` 슬롯 SideNavPanel 은 Tablet 폭 (768 이상 1280 미만) 에서 접히고 (42) 옆 영역이 따라 넓어진다. 접기 버튼이나 직접 지정한 접힘 값이 우선하며 Properties 에 안내가 뜬다. mobile 에서는 숨는다.
- SideNavPanel 의 높이 기본값을 S2 대로 100% 로 맞췄다 — 높이가 있는 Frame (예: Dashboard 의 `nav`) 안에 넣으면 내용만큼이 아니라 칸을 채운다.
- Left Sidebar preset 의 사이드바 슬롯 이름을 `aside` 에서 `nav` 로 바꿨다 (App Shell · Holy Grail · Dashboard 의 왼쪽 메뉴와 같다).
- Dashboard preset 의 슬롯 이름을 `header` · `nav` · `main` 으로 맞추고 (App Shell · Holy Grail 과 같다), 왼쪽 열을 `auto` 로 바꿔 `nav` 에 넣은 SideNavPanel 을 접으면 열도 줄어 본문이 넓어진다.
- Dashboard preset 의 배치를 shadcn 사이드바 구성으로 바꿨다 — 왼쪽 메뉴 (`nav`) 가 전체 높이를 차지하고 `header` · `main` 은 그 오른쪽에 쌓인다. Dashboard preset 을 적용하면 `header` 에 접기 Button (icon-only · aria-label 「Toggle sidebar」) 과 그 옆 Breadcrumbs 가, `nav` 에 SideNavPanel 이 처음부터 들어가고, Button 의 onPress 가 그 패널의 Toggle collapsed 에 연결된다 (shadcn 의 SidebarTrigger 와 같은 구성). preset 이 슬롯 안 노드 (`content`) 와 이벤트 (`wires`) 를 가질 수 있다. 페이지가 `header` · `nav` 슬롯을 직접 채우면 그 자리의 기본 내용은 대체된다.
- SideNavItem 원본의 기본 URL (`/item`) 을 없앴고 샘플의 부모 항목 (Guides) 도 URL 없이 둔다 — 자식이 있고 URL 이 없는 행은 행 전체를 누르면 열고 닫힌다 (RAC `NavigationTreeItem`, shadcn 과 같다). URL 을 둔 항목은 지금처럼 이동하고 우측 chevron 으로만 연다. 새로 놓는 SideNavPanel · SideNav 부터 적용되고, 이미 놓은 항목은 URL 칸을 비우면 된다 (원본에서 온 값이어도 `href` 를 비우면 기본값으로 돌아가지 않고 빈 URL 로 남는다).
- Tablet 폭에서 접힌 패널의 prop · style 을 편집해도 접힘이 유지된다 (편집 직후 펼쳐지던 증분 갱신 결함 수리). ADR-304 Implemented.
  - 위치: `catalogRuntime/layoutPreset.ts` · `packages/shared/src/catalog/runtime/sideNav.ts` · ADR-304

## [Layouts 탭의 layout 선택] - 2026-12-09

### Changed

- Navigator 의 Layouts 탭을 누르면 layout 하나가 바로 열리고 body 가 선택된다 (Pages 탭처럼) — 지금 page 에 적용한 layout, 없으면 목록의 첫 layout. layout 이 없으면 목록만 보인다.
- Components 탭을 누르면 첫 항목인 Library 가 바로 열린다.
- 프로젝트를 열면 (대시보드 · 새로고침) 지금 page 의 body 가 선택된 채 시작한다.
- Design 패널 Apply layout 의 「Edit layout」 연필 버튼으로 layout 을 열 때도 body 가 선택된다.
- Pages 탭을 누를 때 선택한 요소가 없으면 지금 page 의 body 가 선택된다 (layout 편집에서 돌아온 경우 포함).
- layout 편집 중 Canvas 위에 뜨던 「레이아웃 편집: 이름 · 완료」 바를 없앴다 — page 화면으로는 Navigator 의 Pages 탭으로 돌아간다.
  - 위치: `panels/navigator/catalog/CatalogNavigatorPanel.tsx` · `catalogRuntime/openLayout.ts`

## [page 설정 정리] - 2026-12-09

### Changed

- Design 패널의 page 설정에서 「Layout」 · 「Nested routes」 section 을 「Page」 하나로 합쳤다 — Route · Parent page 다음에 Apply layout · Content slot.
- Design 패널 page 의 Apply layout: 「Edit layout」 이 셀렉트 오른쪽 연필 아이콘 버튼 (위에 「Edit」 라벨) 이 됐고 「Remove layout」 버튼은 없어졌다 — layout 해제는 셀렉트에서 「No Layout」 을 고른다.

### Fixed

- **body 를 컴포넌트로 만들 수 있던 것**: page · layout 의 body 를 고르면 Component section 이 없고, 우클릭 메뉴 · 단축키 · AI 명령의 「Create component」 도 body 에서는 동작하지 않는다.
- **layout 을 적용한 page 의 slot 에 빈 Component section 이 보이던 것** — 보여 줄 것도 만들 것도 없는 위치에는 section 을 두지 않는다.
  - **Why**: page 의 root 가 body 에서 컴포넌트 instance 로 바뀌었다. page 를 재사용하는 틀은 layout 이다.
  - 위치: `commands/components.ts` `createComponent` · `catalogRuntime/componentActions.ts` `catalogIsBody`

## [layout slot 의 HTML 태그] - 2026-12-09

### Changed

- Layout preset 과 새 layout 의 slot 이름이 HTML 태그 이름이 되고, slot 이 그 태그를 갖는다 — `header` · `nav` · `main` · `aside` · `section` · `footer`. 전에는 `content` · `sidebar` · `navigation` · `widgets` · `feed` · `list` · `detail` 같은 이름에 태그는 모두 `div` 였다. page 내용은 `main` slot, 없으면 `content` slot 에 들어간다 (List-Detail 은 목록 쪽이 아니라 상세 쪽).
- Layout 에서 Slot 스위치 · AI 로 직접 만든 frame slot 도 태그 이름을 받는다 — frame 에 고른 태그가 있으면 그 이름, `div` 면 `main` (이미 `main` 이 있으면 `section`) 이고 태그도 같이 바뀐다. 컴포넌트의 slot 은 전처럼 `content` 다.
- 이미 만든 layout 의 slot 이름과 태그는 그대로다. 태그는 Design 패널의 HTML tag 에서 바꿀 수 있다.

### Fixed

- **layout 의 preset 을 교체하면 그 layout 을 쓰는 page 의 내용이 지워지던 것**: 같은 이름의 slot 으로 옮기고, 그 이름이 없으면 새 본문 slot (`main`) 으로 옮긴다. Undo 한 번으로 되돌아간다.
  - **Why**: page 의 내용은 layout 의 slot 에 채워져 있는데, slot 을 지우면 채운 내용도 함께 지워진다. 교체가 옮기기 전에 옛 slot 을 지웠다.
  - 위치: `commands/project.ts` `moveLayoutContent` · `catalogRuntime/layoutPreset.ts`

- 「적용됨」 표시가 있는 layout preset 을 눌러도 기존 slot 처리 확인 창이 열린다. 전에는 눌러도 아무 일이 없었다.
  - **Why**: 표시는 slot 이름과 표시 방식으로 추정한다 — 이름이 같은 2-Row · Feed 는 slot 의 표시 방식을 바꾸면 다른 preset 에 표시가 붙어 그 preset 을 적용할 수 없었다.
  - 위치: `LayoutPresetSelector/index.tsx`

## [layout 을 적용한 page 의 Code 보기] - 2026-12-09

### Fixed

- layout 을 적용한 page 의 Code 보기가 빈 `<></>` 로 나오던 문제를 고쳤습니다. content slot 의 내용이 page 파일에 나오고 (다른 slot 의 내용은 `<Slot name>`), 코드에서 고치거나 더한 요소도 그 slot 에 적용됩니다.
- layout 이 Code 보기의 파일 목록에 `src/components/<이름>.tsx` (와 `.css`) 로 나옵니다 — `App.tsx` 가 가져오던 파일이 없었습니다. page 내용이 들어가는 자리는 `<Outlet />` 이고, 파일에서 layout 을 고치면 그 layout 을 쓰는 모든 page 에 적용됩니다.

## [endpoint 주소 변경 · 경로 값 · 글꼴 병합 정리] - 2026-12-09

### Changed

- endpoint 의 주소가 바뀌는 정의 변경은 저장돼 있던 인증 header · query · body 값을 새 주소로 옮기지 않습니다. 직접 입력해 저장한 값은 그대로입니다. AI 제안 확인 창에 이전 주소와 새 주소를 함께 보입니다.
- AI 데이터 제안은 `replace_rows` (행 전체 교체) 를 쓸 수 없습니다.
- 프로젝트를 가져올 때 글꼴은 이 브라우저의 목록에 더합니다 (같은 글꼴은 설치돼 있던 것을 유지). 같은 이름 · 굵기 · 모양이 이미 있거나 한도를 넘어 빠진 글꼴이 있으면 알립니다.

### Fixed

- endpoint 경로의 `{{ params.… }}` 값은 경로 한 칸에만 들어갑니다. `.` · `..` 값은 요청하지 않습니다.
- 점이 든 필드 이름으로 묶기 (group by) 를 할 때 특수한 이름 (`__proto__` 등) 은 중첩 객체를 만들지 않습니다.

## [비밀 값의 주소 고정 · 가져온 글꼴 값 검사 · 폴더 연결의 파일 보호] - 2026-12-08

### Changed

- API endpoint 의 Auth 비밀 값은 저장할 때의 주소 (origin) 로만 보냅니다. 주소가 다르면 실행하지 않고 다시 저장하라고 알립니다. 비밀 값을 싣는 요청은 redirect 를 따라가지 않습니다. **이전에 저장한 비밀 값은 Auth 탭에서 한 번 다시 저장해야 합니다.**

### Fixed

- 폴더 연결: 폴더에 원래 있던 `assets/` · `parts/` · `manifests/` 의 다른 파일을 지우지 않습니다. 다른 도구의 `manifest.json` 이 있으면 덮어쓰지 않고 충돌로 알립니다.
- 프로젝트 파일의 글꼴 정보는 글꼴에 쓸 수 있는 값만 CSS 로 만듭니다. 형태가 맞지 않는 항목은 건너뜁니다.

## [EventCalendar 그날 목록 — 연 일정을 지운 뒤 Escape 가 듣지 않던 것] - 2026-12-08

### Fixed

- **EventCalendar 월 보기에서 그날 목록으로 연 일정을 지우면 목록이 남고 Escape 로 닫히지 않던 것**: 편집기가 닫힐 때 focus 를 돌려줄 목록 행이 지워져 focus 가 body 로 빠졌다 (마지막 일정뿐 아니라 어느 일정이든). 목록에서 연 일정이 그날에서 사라지면 (삭제 · 다른 날로 이동) 목록도 함께 닫아, focus 가 목록을 열기 전 자리 (키보드면 그 날짜 칸) 로 돌아간다. 제자리 편집 뒤에는 목록을 그대로 둔다.
  - 위치: `packages/shared/src/catalog/runtime/eventCalendar.components.tsx` (`Month`)
  - 회귀: `adr323EventCalendarWindow.test.tsx` 「그날 목록에서 연 일정이 그날에서 사라지면 …」 (수정을 되돌리면 실패)
  - live (`event-calendar-daylist-live.mjs`, Publish 7/7): 제자리 편집 · 지우기 3번 (중간 · 둘째 · 마지막) 뒤 Escape 만으로 대화상자 0, 키보드로 지우면 focus 가 날짜 칸. `adr336-g5-live.mjs` 21/21 — 이제 Escape 로 닫히지 않는 목록이 남으면 실패한다.

## [ADR-336 Implemented — Gantt · EventCalendar 공용 일정 층] - 2026-12-08

### Changed

- **ADR-336 Implemented (Phase 5)**: Gantt 와 EventCalendar 가 머리줄 원본 · 기간 계산과 제목 · Canvas 머리 글자 · 머리줄 명령 · 편집 대화상자 틀 · 날짜 변환 · 쓰기 핵심을 한 벌로 쓴다 (`schedule*` 모듈). 사용자에게 보이는 변화는 Phase 1 · 2 · 4 의 사용자 결정 (머리줄 순서 · 척도별 제목과 주의 첫 요일 · 종일 Switch 와 기간 선택기) 뿐이다.
  - 위치: 파일 지도 `.claude/skills/composition-patterns/reference/catalog-subparts-details.md` 「일정 공용 층」 · 본문 `docs/adr/completed/336-schedule-shared-layer-gantt-event-calendar.md`
  - live (`adr336-g5-live.mjs`, 21/21): Canvas 머리줄 · root Size, Publish 에서 두 루트의 머리줄 · 달력 편집 만들기 · 고치기 · 지우기 · Gantt 막대 끌기, page error 0.

## [ADR-336 Phase 4 — 일정 편집기의 종일 스위치 · 기간 선택기 하나 · 쓰기 핵심 한 벌] - 2026-12-08

### Changed

- **두 일정 편집기의 날짜 입력이 같은 모양이다 (ADR-336 Phase 4 · 사용자 결정 5)**: EventCalendar 편집기의 종일 Checkbox · 시작 · 끝 칸이 종일 Switch 와 기간 DateRangePicker 하나로 바뀌고 (끝 역할이 없으면 날짜 하나), Gantt 작업 편집기에도 같은 Switch 가 생겼다. Switch 를 켜면 날짜만, 끄면 시각까지 고른다. 하루 단위 기간은 마지막 날까지로 보인다 (저장은 다음 날 — 그대로).
  - 기간에서 움직이지 않은 쪽 끝은 원래 값을 둬서, 다른 편집자가 그사이 바꾼 끝을 덮지 않는다.
  - 위치: `runtime/scheduleDraftDates.ts` · `eventEditorOrigin.components.tsx` · `ganttTaskEditorOrigin.components.tsx` · `document/eventEditorOrigins.ts` · `ganttDialogOrigins.ts` · Canvas 대화상자 표본 `resolution/dialogSample.ts`
  - 편집기 template 자리가 바뀌었다 (EventCalendar `start` · `end` → `date` · `period`, `allDay` 는 Switch). 이미 놓은 편집기의 그 자리 override 는 옮기지 않는다 (개발 단계 — 변환 코드 없음).
- **일정 쓰기 · 편집 대화상자 틀을 한 벌로 (ADR-336 Phase 4)**: 두 루트의 저장 · 만들기 · 반복 회차 예외 행이 같은 쓰기 핵심 (`commitScheduleWrite` — 늘 전부 아니면 전무) 을, 두 편집기 원본이 같은 틀 builder (`document/scheduleDialogFrame.ts`) 를, 편집 surface 판정 · 열림이 같은 함수 (`runtime/scheduleDialogSurface.ts` · `openScheduleDialog`) 를 쓴다. 화면 변화 없음 (template · 대화상자 DOM 기준선 차이 0).

### Fixed

- **Canvas 의 Gantt 편집기 표본이 하루 단위 기간의 끝을 하루 늦게 보이던 것**: 저장 값 (다음 날) 을 그대로 보였다 — Preview 는 마지막 날.
  - **Why**: 두 쪽이 끝 변환을 따로 했다. 이제 `schedulePeriodEnd` 하나.

### Tests

- 쓰기 핵심의 원복 RED 3 변이 (부분 쓰기 · 재판정 생략 · 예외 행 생략) 가 모두 실패하도록 Gantt 저장 시험 2 추가 (`adr323GanttTable` — 연결이 바뀐 폼 · 반복 회차 예외 행). 대화상자 DOM 기준선 `adr336DialogBaseline`. live `adr336-p4-live.mjs` 10/10.

## [ADR-336 Phase 3 — 일정 머리줄 명령 한 모양 · slot helper 하나] - 2026-12-08

### Changed

- **Gantt · EventCalendar 머리줄의 명령이 한 모양이다**: 오늘 · 이전 · 다음 · 단위 고르기 · 날짜로 (`ScheduleHeaderCommand` — `runtime/scheduleHeaderCommand.ts`) 를 두 루트가 같이 받고 자기 상태 자리에 쓴다 (Gantt = 표 상태, EventCalendar = 기준 날짜 · 보기). 루트가 머리 부품에 주는 RAC slot 표도 helper 하나 (`scheduleSlotTable` · `scheduleButtonSlots` · `scheduleUnitSlot`). Gantt 의 규칙 「척도 바꾸기」 · 「날짜로 이동」 도 같은 명령을 쓴다 — 규칙 이름 · 인자 무변경.
  - 화면 변화 없음. live (`adr336-p3-live.mjs`, 9/9): Preview 에서 두 루트의 다음 · 이전 · 단위 → 일 · 오늘.
  - 위치: `runtime/scheduleHeaderCommand.ts` (신규) · `ganttNavigationState.ts` · `ganttNavigation.components.tsx` · `catalogTableController.ts` · `components/Gantt.tsx` · `components/EventCalendar.tsx`

## [ADR-336 Phase 2 — Gantt 기간 제목 = 척도의 구간 · 주의 첫 요일 · 일정 기간 계산 한 벌] - 2026-12-08

### Added

- **Gantt 「First day of week」** (사용자 결정 2): EventCalendar 와 같은 속성 (`firstDayOfWeek` — 비우면 사이트 언어의 관습). 주 척도의 구간 · 제목 · 축 눈금 · 분기 축의 주 끝 · 실행 중 이전 · 다음이 그 요일을 따른다. Code 보기의 `Gantt` 컴포넌트도 같은 prop.

### Changed

- **Gantt 머리줄의 기간 제목이 척도의 구간이다** (사용자 결정 1): 일 「2026. 11. 25.」 · 주 「2026. 11. 22. ~ 2026. 11. 28.」 · 월 「2026년 11월」 · 분기 「2026년 10월~12월」 · 년 「2026년」 (en 은 「Nov 25, 2026」 · 「Nov 22 – 28, 2026」 · 「November 2026」 · 「Oct – Dec 2026」 · 「2026」). 전에는 척도와 무관하게 축 가운데의 월 · 년이었다. 제목은 축 가운데가 든 그 척도의 구간 — 이전 · 다음 버튼이 한 칸씩 옮기는 그 구간이고 가로 이동도 따라간다. 새로 놓는 Gantt 의 제목 폭은 최소 128 (전에는 128 고정 — 주 범위가 들어가게). 이미 놓은 Gantt 는 128 그대로라 주 범위가 두 줄로 감싼다 (Canvas · Preview 같음).
- **기간 계산 · 제목 한 벌**: 「날짜 + 단위 → 구간 · 앞뒤 이동」 과 「구간 → 제목」 을 `runtime/schedulePeriod.ts` 하나가 하고 Gantt (`tableTimelineDates.ts`) 와 EventCalendar (`eventCalendar.ts`) 가 읽는다 — 두 컴포넌트의 옛 결과는 기준선 168 값과 같다 (G2). 각자 남는 것: 달력의 월 격자 (앞뒤 주 채움) · 달력의 월 이동 (월 첫날부터) · Gantt 분기 축의 주 끝.
- **Canvas 머리 글자의 기구 하나**: Gantt 의 기간 제목 · 척도 값 글자도 EventCalendar 처럼 record 를 읽을 때 파생한다 (`runtime/scheduleHeaderText.ts` — presence). resolver 의 Gantt 툴바 투영은 글자를 쓰지 않고 숨김 · 버튼 이름 · 실행 중 척도 연결만 한다. 실행 중 제목 (scene `periodLabel`) 도 같은 함수 (`ganttAxisTitle`).

### Fixed

- **Preview 의 Gantt 기간 제목이 lazy 제어기가 오기 전 비던 틈**: 제목 요소가 RAC slot 의 실행 값이 오기 전에는 record 의 파생 제목을 보인다 (`domBinding.components.tsx` — 시험 `adr336ScheduleHeading`, 원복 RED 확인).
  - live (`adr336-p2-live.mjs`, 14/14): Canvas 주 · 월 · 일 제목 · 척도 값 글자 · 제목 상자와 다음 버튼 · First day of week 월요일 → 23 ~ 29 (새로고침 없이) · Design 패널 칸 · Compare Mode Preview 같은 제목 · 다음 → 다음 주 · 달력 월 제목 그대로, page error 0.
  - 위치: `runtime/schedulePeriod.ts` · `runtime/scheduleHeaderText.ts` (신규) · `tableTimelineDates.ts` · `tableTimelineScene.ts` · `tableTimelineColumn.components.tsx` · `eventCalendar.ts` · `presence.ts` · `ganttGroup.ts` · `tableTimelineSource.ts` · `domBinding.components.tsx` · `bindings/Gantt.binding.ts` · `ganttOrigins.ts` · `components/Gantt.tsx`

## [ADR-336 Phase 0 · 1 — 일정 머리줄 한 벌 · 부품 순서 하나] - 2026-12-08

### Changed

- **새로 놓는 Gantt 머리줄의 순서가 EventCalendar 와 같다 — 오늘 · 기간 (이전 · 제목 · 다음) · 척도 Select · − · + · 작업 추가** (사용자 결정 3, 2026-12-08). 전에는 척도 Select 가 기간 앞이었다. 이미 놓은 Gantt 는 옛 순서 그대로다 (부품을 소유 — 변환 코드 없음).
- **두 머리줄의 부품을 한 builder 가 낸다**: 오늘 · Calendar 머리 · 단위 Select 를 `document/scheduleNav.ts` `scheduleHeaderParts` 하나가 만들고, 두 원본은 차이 (id 접두어 · 부품 key · Select slot 과 항목 · 제목 폭) 만 준다. 머리줄 공통 문구 (오늘 · 이전 · 다음 기간 · 단위 이름) 도 표 하나 (`scheduleNavWords`). template id 는 그대로다 (G1 — 생성 template 102 개를 기준선 fixture 와 대조, 차이 = Gantt 툴바의 children 순서 하나).
- **일정 툴바 판정 · 표식 하나**: resolver 의 `isGanttToolbar` · `isEventCalendarToolbar` 와 표식 `catalogGanttNavigation` · `catalogEventCalendarNavigation` 을 `scheduleToolbarRoot` 와 `catalogScheduleNavigation` (값 = 루트 type) 하나로, size 를 받는 type 목록도 하나 (`SCHEDULE_NAV_SIZED` — Toolbar 의 것 + Select · ToggleButtonGroup · ToggleButton). 세로 툴바 정렬도 두 루트에 같이.
  - **Why**: 두 컴포넌트가 같은 머리줄을 두 벌의 코드로 내 12-08 EventCalendar 머리줄 수정이 Gantt 의 것을 처음부터 다시 구현했다 (ADR-336).
  - 기준선 (G0): `adr336ScheduleBaseline.test.ts` + fixture — template 노드 102 · Gantt 기간 60 · Gantt 제목 60 · EventCalendar 기간 48 (단위 × 주 시작 × 경계 날짜 6). 다음 Phase 의 공용 기간 모듈이 이 값과 같아야 한다.
  - live (`adr336-p1-live.mjs`, 15/15): 새 Gantt · EventCalendar 의 Canvas 머리줄 순서 · 표식 · 이름 · root Size L → Select · toggle 까지 L · Size 지우기 → M, Compare Mode Preview 의 같은 순서 · 이름, page error 0.
  - 위치: `document/scheduleNav.ts` (신규) · `resolution/scheduleToolbar.ts` (신규) · `ganttOrigins.ts` · `eventCalendarOrigins.ts` · `ganttNavLabels.ts` · `sizePropagation.ts` · `resolver.ts` · `ganttGroup.ts` · `components/EventCalendar.tsx`

## [GitHub Pages 데모 = 라이선스 활성화 없이 진입] - 2026-12-08

### Fixed

- **GitHub Pages 데모가 라이선스 활성화 화면에서 멈추던 문제**: 배포 빌드 (`deploy.yml`) 에 `VITE_DEMO_MODE=true` 를 주고, 데모 빌드는 저장된 라이선스가 없으면 고정 데모 인증 (`DEMO_AUTH`, `license_key` = `DEMO`) 으로 통과한다. `/signin` 은 `/dashboard` 로 넘기고 대시보드의 로그아웃 버튼은 숨긴다. 로컬 · 폐쇄망 빌드는 그대로 라이선스를 검증한다.
  - **Why**: 토큰 파일 `apps/builder/public/license` 는 gitignore 라 CI 빌드에 없어 Pages 방문자는 들어갈 수 없었다.
  - 위치: `auth/license/localAuth.ts` (`isDemoBuild` · `DEMO_AUTH`) · `main.tsx` · `dashboard/index.tsx` · `.github/workflows/deploy.yml`

## [EventCalendar 머리줄 = Gantt 툴바와 같은 부품 — Toolbar · Calendar 머리 · 보기 Select] - 2026-12-08

### Changed

- **EventCalendar 머리줄이 frame 이 아니라 Gantt 툴바와 같은 RAC `Toolbar` (S2 `ActionButtonGroup`) 이다**: 오늘 · 일정 만들기는 ActionButton, 기간은 Gantt 와 같은 Calendar 머리 (`CalendarHeader > CalendarMonth > 이전 + CalendarHeading + 다음` — 이전 · 다음은 quiet icon-only ActionButton), 기간 (Month · Week · Day · Several days) 은 Gantt 척도와 같은 Select, 표시 (달력 · 목록) 와 「자원별」 은 따로 전환한다. 이름은 사이트 언어의 「Calendar navigation」 · 「달력 탐색」, 방향키로 버튼 사이를 옮긴다.
  - **Why**: Gantt 툴바는 2026-12-04 에 RAC Toolbar + ActionButton + Select 로 바뀌었는데 EventCalendar 는 frame + Button + ToggleButtonGroup 으로 남아 두 일정 컴포넌트의 머리줄이 달랐다 (사용자 지적 · 요청 2026-12-08).
  - **보기 = 기간 + 표시 + 자원별 (사용자 결정 2026-12-08)**: 옛 보기 목록의 Resources (하루를 자원별 열로) 와 Agenda (한 달 목록) 는 기간이 아니라 열 나누기 · 표시 방식이라 Select 에서 뺐다. 목록은 고른 기간을 따른다 (주 목록 · 일 목록 — 전에는 늘 한 달), 「자원별」 은 Day 격자에서만 켜진다 (다른 기간 · 목록에서는 비활성 — Canvas 도 같은 판정). 보기 값은 세 컨트롤을 합친 하나 (`month` · … · `resource` · `agenda` · `agenda-week` · `agenda-day` · `agenda-days` — `eventCalendarComposeView` · `eventCalendarViewParts`) 이고 달력 · Canvas · 규칙 Do 「보기 바꾸기」 가 같은 값을 읽고 쓴다 (`eventCalendarSelectedView`). Canvas 의 값 글자 · 기간 제목은 DOM 과 같은 달력 모델 제목 (주 보기면 「Nov 22 – 28, 2026」 — 전에는 Canvas 만 늘 달 이름이었다).
  - 크기: 머리줄은 자기 크기를 적지 않아 달력과 같은 M 이고 (옛 머리줄은 S 버튼), 달력 root 에 Size 를 쓰면 머리줄 버튼 · 보기 Select 가 그 크기를 따른다 — Gantt root Size 와 같은 규칙 (`scheduleWrittenProp`, root 값이 그대로인 M 쓰기도). Design 패널은 머리줄 Size 를 「EventCalendar 가 정함」 으로 보인다.
  - 이미 놓은 EventCalendar 는 옛 머리줄 그대로다 (부품을 소유 — 마이그레이션 없음). 새로 놓으면 새 구조.
  - 위치: `eventCalendarOrigins.ts` · `components/EventCalendar.tsx` (SelectContext `view` slot · Code 보기 import) · `eventCalendarSource.ts` · `presence.ts` · `resolver.ts` · `sizePropagation.ts` (`CATALOG_SCHEDULE_ROOT_TYPES`) · `compositionRoot.ts` · `catalogPreviewSession.ts` · `catalogPreviewInteractions.ts` · `eventCalendar.components.tsx` · `domBinding.components.tsx` (달력 밖 `CalendarHeading` 의 `title` slot)

### Fixed

- **ActionButton 의 연결 해제 (Detach) 가 오류로 막히던 문제**: count Badge 값이 비어 있는 ActionButton (팔레트 ActionButton · Gantt 의 「Today」 …) 을 detach 하면 `PROP_TYPE_MISMATCH` 로 실패했다.
  - **Why**: 사본에 숫자 prop `Badge.value` 의 미채움 `{badge}` 가 글자로 남아 타입 검사에 걸렸다. 글자가 아닌 prop (number · boolean) 의 미채움 `{key}` 는 사본에서 뺀다 — 값 없음 = RAC 기본값, Badge 는 값이 없으면 그리지 않는다. `{icon}` 같은 글자 prop 은 그대로.
  - 위치: `commands/materialize.ts` `withoutUnboundTyped`

## [ADR-335 공개 render props 동작 수리] - 2026-12-08

### Fixed

- StepList의 함수형 children으로 만든 단계가 controlled·uncontrolled 상태와 연결되며, 현재 단계 표시·선택 이동·비활성 단계 처리가 동작한다.
- FilterBar·FilterChip·Cascader·EventCalendar·EventCalendarView에서 공개 render callback으로 지정한 루트와 속성·ref를 적용한다.

## [ADR-335 Implemented — RAC 에 없어 추가한 컴포넌트 17 가족이 RAC 모양 컴포넌트 · D1 예외 규칙 경로] - 2026-12-08

### Changed

- **ADR-335 종결 (Phase 4 · G4)**: Timeline · Pagination · Rating · StepList · Nav · Resizable · Icon · Illustration · MeterValue · ProgressBarValue · Cascader · FilterBar · EventCalendar · FileUpload · Toast · Gantt · Chart 가 `components/<파일>.tsx` 의 RAC 모양 컴포넌트 (`<이름>Props` · `<이름>Context` · 상태 · 동작 hook · render props) 다 — 정적 검사 `adr335RacAnatomy` 의 남은 대상 0. 17 가족을 Builder 에 놓고 값을 바꿔 Canvas · Preview · Publish 에 닿는지, 키 조작은 Preview · Publish 에서 확인했다 (`apps/builder/scripts/adr335-g4-live.mjs`, page error 0).
- D1 예외 규칙 (`.claude/rules/ssot-d1-exceptions.md`) 이 옮겨 간 예외 코드 (`components/Cascader.tsx` · `components/Chart.tsx`) 와 일정 · 공정 끌기 (`runtime/scheduleDrag.ts`) 를 고칠 때도 로드된다.

## [테마 Tone 9종과 Light 페이지 배경] - 2026-12-08

### Changed

- Themes 패널에서 Accent 또는 Tone을 바꾸면 Tone 아래의 Suggested palettes에 5색 조합 네 가지가 표시된다. 각 조합의 첫 칸은 선택한 Accent이고, 뒤 네 칸은 Tone을 반영해 Composition 색상표에서 고른다. 각 팔레트의 다섯 색은 Accent·Tone과 같은 격자로 배치된다. 오른쪽 열은 사용자 지정 Accent 버튼과 같은 28×28px 영역을 쓰고, 그 중앙에 견본과 같은 20×20px 체크박스를 둔다. 미선택 상자는 공통 체크박스 테두리를 사용하고, Light에서는 흰색, Dark에서는 바깥보다 밝은 회색으로 채운다. 선택하면 Light에서는 흰색, Dark에서는 어두운 색의 체크 표시가 선 굵기 1로 나타난다. 체크박스를 누르면 Light·Dark 테마의 기본 버튼·보조 버튼·선택 필드 배경, 입력 테두리, 체크·라디오 선택 표시와 차트 범주색에 즉시 적용된다. 선택한 다섯 색은 테마에 저장되고 Tone을 바꿔도 유지되며, 체크를 해제하면 기본 조합으로 돌아간다.

- Themes 패널에서 Accent와 색상각이 가장 가까운 Tone의 오른쪽 위에 현재 Accent 색의 사각 점을 표시한다. 무채색에 가까운 Accent에는 Neutral을 추천하며, ✓는 사용자가 선택한 Tone에 표시한다.
- Themes 패널의 Tone 9종은 Slate부터 Neutral을 거쳐 Taupe까지 차가운 색에서 따뜻한 색 순으로 표시한다. Accent와 Tone 스와치는 패널 너비에 맞춰 줄바꿈한다.
- Light 테마에서 Neutral의 페이지 바탕은 순백이고, 나머지 여덟 Tone은 페이지 바탕에 각자의 색온도를 옅게 입힌다. 기본 카드·팝오버는 흰색이다.

## [ADR-335 Phase 3 끝 — Gantt · Chart 를 RAC 모양 컴포넌트로 · 끌기 낭독 · ko 기본 이름 · Chart Home · End] - 2026-12-08

### Changed

- **Gantt 가 RAC 모양 컴포넌트 (`components/Gantt.tsx`) 로 그려진다** (ADR-335 Phase 3): `GanttProps` · `GanttContext` · `GanttStateContext` · `useGanttState` (척도 · 기간 이름 · 툴바 동작) · `useGantt` (부품의 RAC slot) · render props. 루트가 RAC `Provider` 로 툴바 · 달력 머리줄 부품에 slot 을 준다 — 부품마다 두던 감싸개가 없어졌다. 실행 중 보기는 시간축 controller 가 store 에 쓰고 컴포넌트가 읽는다. 막대 · 끌기는 Table 시간축 열의 lazy chunk 그대로. 나가는 DOM 은 같다 (DOM 대조 13 fixture).
  - 위치: `components/Gantt.tsx` · `components/ganttSlotNames.ts` · `catalog/runtime/domBinding.runtime.ts` (`bindings.gantt`) · `ganttSlots.ts` (`ganttViewStore`) · `ganttNavigation.components.tsx` · `racSlot.ts`
- **Chart 가 RAC 모양 컴포넌트 (`components/Chart.tsx`) 로 그려진다** (사용자 결정 3 — 루트와 표식 선택까지): `ChartProps` · `ChartContext` · `ChartStateContext` · `useChartState` (표식 선택 · 숨긴 범례) · `useChart` (루트 이름 · 알림 줄) · render props. `components/Chart.ts` · `Chart.components.tsx` 는 지웠다 (사용자 승인 — 같은 이름의 `.tsx` 하나로). 그림 (Recharts · family host) 은 lazy 그대로, DOM 은 같다 (10 fixture).

### Fixed

- **Gantt 의 행 순서 키보드 끌기가 놓을 자리를 행 이름으로 말한다** (전에는 「Insert after 」 — 이름이 비었다): RAC 는 행 머리글 칸의 `textValue` 를 읽는데 칸의 자식이 부품이라 비어 있었다. Table 칸이 자기 글자를 `textValue` 로 준다.
- **Gantt 부모 (요약) 행의 이름이 자식처럼 날짜만 말한다** (전에는 「Dec 7, 2026, 12:00 AM」).
- **ko 사이트의 Gantt 열 머리글 · 척도 Select · Table · Chart 기본 이름이 한국어다** (작업 · 일정 · 시작 · 종료 · 「척도」 · 「표」 · 「막대 차트」 …).
- **Chart 그림 영역에서 Home · End 가 처음 · 끝 표식으로 간다** (RAC ListBox 처럼 — Chart D1 예외의 키 목록에 더함, 사용자 결정).

## [원본의 기본 글자가 사이트 언어를 따른다 — 놓은 원본의 소유 노드 · textsOf (contract 102)] - 2026-12-07

### Fixed

- **놓은 원본의 기본 글자가 사이트 언어를 바꾸면 바로 따라 바뀐다** (사용자 결정 2026-12-07 — 「바꾼 것은 남고, 안 바꾼 것은 언어를 따른다」): 영어 사이트에 EventCalendar · Pagination · StepList · Stepper · Timeline · FilterBar · Gantt 를 놓은 뒤 사이트 언어를 ko 로 바꾸면 Today · Month · Previous · Step 1 · Order placed … 가 「오늘 · 월 · 이전 · 단계 1 · 주문 접수」 로 바뀐다 (Canvas · Preview · Publish). 한 번이라도 고친 글자는 사용자의 글자라 그대로 남고, Reset 하면 다시 언어를 따른다. 복제 · 복사 · 붙여넣기 · 분리한 노드도 손대지 않은 글자는 계속 따른다 — 글자를 `{label}` 로 안쪽 Text 에 넘기는 컴포넌트를 분리해도 (툴바의 Today Button 분리) 그 Text 가 따르고, 그 Text 를 고치면 고친 글자가 남는다. 「+」 로 만든 항목의 글자 (「단계 4」 · Gantt 새 행 제목) 는 만들 때의 언어 그대로다.
  - **Why**: 놓을 때 원본 template 의 글자를 그날의 사이트 언어로 소유 노드에 적어 두어 (`materialize.ts` `readTemplate`), 노드가 어느 library 글자에서 왔는지 잃었다. 잠금 해제 사본만 비워 두고 읽을 때 언어별 글자로 채우고 있었다 (`catalogCopyProps`).
  - 소유 노드가 자기 library 노드 (`NodeEntry.textsOf`) 를 갖고 번역이 있는 글자를 비워 둔다 — 같은 `catalogCopyProps` 가 resolver · 패널 값 · Code 보기에서 사이트 언어로 채운다. 글자가 다른 prop 에서 온 곳 (분리한 Button 의 안쪽 Text `children` ← Button `label`) 은 `textsOf` 가 prop → library 글자 표다. Code 보기는 보이는 글자를 쓰고, 바꾸지 않은 줄을 다시 읽어도 아무것도 쓰지 않는다.
  - 문서 contract 101 → 102 — 옛 101 문서는 열리지 않는다 (변환 없음). 이미 놓인 글자는 옛 문서에서 고정된 그대로다.
  - 위치: `catalog/document/templateLocalizedProps.ts` · `commands/materialize.ts` · `commands/context.ts` · `commands/structure.ts` `copyNodes` · `resolution/resolver.ts` · `resolution/fieldSource.ts` · `codeView/generate.ts` · `document/types.ts` · `document/validation.ts`
- **ko 사이트의 SearchField · Cascader 검색 칸이 「검색」 · 「검색...」 이다** (전에는 「Search」 · 「Search...」): SearchField 원본의 `localizedProps`. 다른 원본 안에 놓인 원본 (Cascader 의 검색 칸) 은 원본 정의의 기본값을 binding 으로 받아, 원본 루트의 번역이 거기까지 닿게 했다 — 정의 기본값도 그 루트의 번역을 읽는다 (잠금 해제한 원본도 library 노드의 번역). 분리한 SearchField 도 손대지 않은 라벨 · placeholder 가 언어를 따른다. Library 에서 원본에 쓴 기본값 (placeholder 등) 은 사용자 글자라 번역으로 바뀌지 않고, 분리한 뒤에도 남는다 (전에는 분리하면 원본 정의의 기본값으로 돌아갔다).
  - 위치: `templateLocalizedProps.ts` `catalogDefinitionTextLinks` · `catalogDefinitionDefaults` · `resolver.ts` · `fieldSource.ts` · `materialize.ts` `instanceBindingTexts` · `reusableOriginLibrary.ts` (SearchField)

## [ADR-335 Phase 2 끝 — Cascader 를 RAC 모양 컴포넌트로 · 화살표 키 · 고대비 picker 경계 · ko 기본 문구] - 2026-12-07

### Changed

- **Cascader · CascaderList · CascaderItem 이 RAC 모양 컴포넌트 (`components/Cascader.tsx`) 로 그려진다** (ADR-335 Phase 2 — 2 묶음 마지막 가족): `CascaderProps` (`value` · `defaultValue` · `onChange` · `selectionMode` — RAC Select 의 이름) · `CascaderContext` · `CascaderStateContext` · `useCascaderState` (값 · 열림 · 폼 검증 · 단계별 불러오기 `cascaderLevels`) · `useCascader` (react-aria `useField` · `useMenuTrigger` · `useOverlayTrigger` 와 폼 값 input — ADR-322 의 닫힌 D1 예외가 이 hook 한 곳). 안쪽 Context 여섯을 `CascaderStateContext` 하나로 합쳤다. 열린 목록 (검색 · 단계 목록) 은 lazy chunk 그대로.
- **닫힌 picker 버튼이 고대비 (forced colors) 에서 테두리를 그린다** (Cascader · Select): S2 `Picker.tsx` 처럼 forced colors 에서만 2px 테두리 — 바탕 칠이 사라져 경계가 없었다.
  - 위치: `componentRulesTable.ts` Button `borderWidth` 의 `forcedColors` 가지 · 생성 `Button.css` · `LinkButton.css`

### Fixed

- **Cascader 의 닫힌 버튼이 ↓ · ↑ 로 열린다** (drill · tree 모드 — columns 와 기준 Select 는 원래 열렸다): react-aria `useMenuTrigger` 의 키 처리를 쓰고 이름은 대화상자 trigger 의 것.
  - 위치: `components/Cascader.tsx` `useCascader`
- **Cascader (drill · `level` 검색) 의 검색 칸에서 ↓ 로 결과에 가고 Enter 로 고른다**: 검색어가 있으면 그 단계의 맞는 항목이 RAC `Menu` 로 검색에 붙는다 — 하위가 있는 항목은 Enter 로 그 단계에 들어간다. 검색어가 없으면 단계 목록 (`GridList`) 그대로.
  - **Why**: 설치본 RAC 1.22.1 `GridList` 는 `Autocomplete` 의 가상 focus 를 받지 않아 Tab 으로만 목록에 갔다 (columns · deep · tree 는 Menu 라 원래 됐다).
  - 위치: `catalog/runtime/cascaderPanel.components.tsx` `CascaderDrillBody`
- **ko 사이트에 놓은 Cascader · Select 의 기본 문구가 「옵션 선택...」 이다** (전에는 「Choose an option...」): 원본의 `localizedProps`. 라벨도 플레이스홀더도 없는 버튼의 이름도 사이트 언어 (「옵션 선택」).
  - 위치: `cascaderOrigins.ts` · `reusableOriginLibrary.ts` (Select) · `components/Cascader.tsx`
- **Cascader 에 작성한 HTML id · class 가 Preview · Publish 에 반영된다**: 필드가 RAC `Provider` 요소를 내놓아 `withHtmlId` 가 그것에 얹었다.

## [ADR-335 Phase 2 진행 — EventCalendar 를 RAC 모양 컴포넌트로 · 날짜 목록 이름 · Code 보기 연결 일정 · 고대비 버튼] - 2026-12-07

### Changed

- **EventCalendar · EventCalendarView · EventCalendarEvent 가 RAC 모양 컴포넌트 (`components/EventCalendar.tsx`) 로 그려진다** (ADR-335 Phase 2): `EventCalendarProps` · `EventCalendarContext` · `EventCalendarStateContext` · `useEventCalendarState` (달력 모델 `eventCalendarScene`) · `useEventCalendar` (머리줄 RAC slot — 이전 · 다음 · 오늘 · 만들기 · 제목 · 보기 그룹) · `useEventCalendarEvent`. 날짜 · 일정을 그리는 부분 (월 격자 · 시간 격자와 끌기 · 일정 목록 · 날짜 목록 · 편집기) 은 전처럼 lazy chunk 다 (변경 전 · 후 대조 11 입력).
- **고대비 (forced colors) 에서 Button · ToggleButton · ActionButton 이 S2 처럼 스스로 칠한다** (ADR-335 Phase 2 — 기준 컴포넌트 쪽 수리): variant 가 있는 Button 은 ButtonText 바탕 (hover Highlight · disabled GrayText · outline 은 ButtonFace), 선택된 ToggleButton · ActionButton 은 Highlight, focus ring 은 Highlight. picker 의 trigger · SearchField 부품 · 필드 버튼과 variant 없는 Button (Calendar 이전 · 다음 등) 은 전처럼 브라우저 색이다.
  - **Why**: 테두리 없는 fill 버튼이 고대비에서 경계가 사라지고 (EventCalendar · Calendar 의 이전 · 다음), 선택된 보기 버튼이 다른 버튼과 같아 보였다 — S2 `Button.tsx` · `ActionButton.tsx` 는 `forcedColorAdjust: 'none'` + 시스템 색으로 그린다.
  - 위치: `componentRulesTable.ts` Button · ToggleButton · ActionButton paint 트리 · 생성 `Button.css` · `LinkButton.css` · `ToggleButton.css` · `ActionButton.css`

### Fixed

- **EventCalendar 의 날짜 목록 대화상자 이름이 사이트 언어의 날짜다** (「2026-12-31」 → 「Thursday, December 31, 2026」 · 「2026년 12월 31일 목요일」): 일정 목록의 날짜 머리와 같은 글자.
  - **Why**: 대화상자 · 목록 이름에 ISO 날짜 글자를 그대로 넘겼다.
  - 위치: `catalog/runtime/eventCalendar.components.tsx` · `eventCalendarScene.ts` `dayTitle`
- **EventCalendar 에 작성한 HTML id · class 가 Preview · Publish 에 반영된다**: FilterBar 와 같은 원인 — lazy 루트의 `Suspense` 에 얹혀 버려졌다. 바로 그려지는 host 하나 (`LazyRootHost`) 를 FilterBar · FilterChip · EventCalendar · EventCalendarView 가 같이 쓴다.
  - 위치: `catalog/runtime/delegatedDom.runtime.ts`
- **Code 보기에서 연결된 EventCalendar 의 일정이 행을 읽는다**: 원본 표본 날짜 (`start="2026-11-23"` · `end`) 대신 날짜 축 역할의 필드 (`start={item.from}` · `end` · `allDay` · `color` · `resource`) 와 제목.
  - **Why**: resolver 의 `applyCalendarRow` 와 달리 생성 코드는 표본 리터럴을 그대로 썼다.
  - 위치: `codeView/generate.ts` `calendarRowAttributes`

## [ADR-335 Phase 2 진행 — FilterBar 를 RAC 모양 컴포넌트로 · 작성한 HTML id · class 반영] - 2026-12-07

### Changed

- **FilterBar · FilterChip 이 RAC 모양 컴포넌트 (`components/FilterBar.tsx`) 로 그려진다** (ADR-335 Phase 2): `FilterBarProps` · `FilterChipProps` · `FilterBarContext` · `FilterChipContext` · `useFilterBarState` · `useFilterBar` · `useFilterChip`. DOM 은 RAC `Toolbar` · `Group` 그대로이고 실행 부분 (칩 편집 · 메뉴 · 값 대화상자 · 편집기) 은 전처럼 lazy chunk 다 (변경 전 · 후 대조 9 입력).

### Fixed

- **FilterBar · FilterChip 에 작성한 HTML id · class · 이름이 Preview · Publish 에 반영된다**: lazy 루트의 `Suspense` 에 얹혀 버려지던 값이 이제 막대 · 칩 요소에 닿는다.
  - **Why**: runtime 이 lazy 루트의 `Suspense` 를 바로 내놓아 `withHtmlId` 가 id · class 를 `Suspense` 에 얹었다 — 이제 바로 그려지는 host (`LazyRootHost`) 가 받아 루트 props 로 넘긴다.
  - 위치: `catalog/runtime/delegatedDom.runtime.ts` `filterBarDom`

## [ADR-335 Phase 2 진행 — Toast 를 RAC 모양 컴포넌트로 · 고대비 상자 윤곽] - 2026-12-07

### Changed

- **놓은 Toast 가 RAC 모양 컴포넌트 (`components/Toast.tsx` 의 `Toast`) 로 그려진다** (ADR-335 Phase 2): `ToastProps` · `ToastContext` · `useToastNode`. Preview · Publish 의 DOM 은 그대로다 (변경 전 · 후 대조 6 입력).
  - 앱 toast 큐의 Context 이름이 `ToastContext` → **`ToastQueueContext`** 로 바뀌었다 (`useToast` 는 그대로). `ToastContext` 는 이제 놓은 Toast 의 props Context 다.

### Fixed

- **고대비 (forced colors) 에서 Toast 상자의 경계가 보인다**: variant 칠과 그림자가 사라져 상자가 페이지 바탕에 녹았다 — 가는 CanvasText 윤곽을 둔다.
  - 위치: `componentRulesTable.ts` Toast `rootSelectors` · 생성 `Toast.css`

## [ADR-335 Phase 2 착수 — FileUpload 를 RAC 모양 컴포넌트로 · Field 제외] - 2026-12-07

### Changed

- **FileUpload 가 RAC 모양 컴포넌트 (`components/FileUpload.tsx`) 로 그려진다** (ADR-335 Phase 2 — 2 묶음 첫 가족): 공개 `FileUploadProps` (render props · slot) · `FileUploadContext` · `useFileUploadState`. Preview · Publish 의 DOM 은 그대로다 (변경 전 · 후 대조 5 입력 — `data-rac` 만). 엔진 · active 분기의 lazy 경계 (ADR-201 HC1) 는 그대로.
  - DropZone · FileTrigger 가 읽는 유입 Context 의 이름이 `FileUploadContext` → **`FileUploadStateContext`** 로 바뀌었다 (`@composition/shared` — 값은 같다). `FileUploadContext` 는 이제 FileUpload 의 props Context 다.
  - 위치: `components/FileUpload.tsx` (옛 `FileUpload.ts` · `FileUpload.components.tsx` 를 합침) · `upload/fileUploadContext.ts`
- **Field 는 ADR-335 대상에서 뺐다** (사용자 답): 값을 받을 길이 없는 type 이라 (늘 「Field: -」) 옮기지 않고, type 을 둘지는 별도 작업으로 남긴다.

### Fixed

- **FileUpload 에 작성한 class 가 기본 class 를 두 번 붙이지 않는다** (`react-aria-FileUpload react-aria-FileUpload mine` → `react-aria-FileUpload mine`).

## [ADR-335 Phase 1 끝 — 1 묶음 (Nav · Pagination · Rating · 정적 leaf · StepList · Resizable · Timeline) 종료 조건 · 번들] - 2026-12-07

### Changed

- **1 묶음 일곱 가족이 RAC 모양 컴포넌트 (`components/<파일>.tsx`) 로 그려진다** (ADR-335 Phase 1). 각 가족의 빈칸 (완성도 표) 을 채웠고, 사용자 답 7(b) 대로 고대비 (forced colors) · 움직임 줄이기를 닫는 조건으로 확인했다.
- **번들 — 묶음 합계를 사용자 결정 5 의 값 안으로**: catalog DOM runtime chunk (`delegatedDom.runtime` closure) 가 기준 (`b1fa9dbff`) 보다 +5,397 B gzip 으로 상한 (+5 KB) 을 넘었다. catalog 의 Resizable Group 은 자식이 record 라 공개 사용의 Panel 상태 · 크기 기억 코드를 쓰지 않으므로, runtime 이 그것이 없는 `ResizablePanelGroupOfRecords` 를 부른다 → +4,729 B. 초기 JS 는 Preview 198,904 B (0) · Publish 273,754 B (−1).
  - 위치: `components/Resizable.tsx` · `catalog/runtime/delegatedDom.runtime.ts`

### Fixed

- **고대비에서 Slider 의 트랙 · 채움이 보인다** (기준 컴포넌트 쪽 — ADR-335 사용자 답 7(b)): S2 `upperTrack` · `filledTrack` 대로 트랙 `ButtonFace` + `ButtonText` 가는 윤곽, 채움 `Highlight` (disabled `GrayText`).
  - **Why**: 트랙 · 채움이 바탕색뿐이라 forced colors 가 페이지 바탕 (Canvas) 으로 바꿔 사라졌다.
  - 위치: `componentRulesTable.ts` SliderTrackBar · SliderFill (paint 트리의 `forcedColors` 가지 + `rootSelectors`) · 생성 `SliderTrackBar.css` · `SliderFill.css`
- **Resizable pill 손잡이가 움직임 줄이기 설정 변경을 바로 따른다**: 페이지가 열린 채 OS 설정을 바꾸면 손잡이가 다시 그려질 때까지 0.3s transition 이 남았다.
  - **Why**: `useResizableHandle` 이 설정을 렌더 때 한 번 읽고 구독하지 않았다 — 공용 `usePrefersReducedMotion` (구독) 으로.

## [ADR-335 Phase 1 진행 — Timeline 빈칸 (날짜 언어 · 빈 상태 · Code 보기 · 고대비)] - 2026-12-07

### Added

- **Timeline 에 빈 상태가 있다**: 항목이 없으면 (연결된 행 0 · 항목을 모두 지움) 다른 목록처럼 「No results」 를 보인다. 원본이 빈 상태를 기본으로 갖고, 그때 목록은 `div` 라 낭독기가 빈 목록을 읽지 않는다. contract 101 — 옛 100 문서는 열리지 않는다.

### Changed

- **Timeline 의 날짜가 사이트 언어로 보인다** (en 「November 24, 2026」 · ko 「2026년 11월 24일」) — Canvas · Preview · Publish 같은 글자, `time` 의 값은 작성한 날짜 그대로.

### Fixed

- **Code 보기에서 연결된 Timeline 의 항목이 행을 읽는다** — 전에는 팔레트 표본의 날짜 · 상태를 그대로 썼다. 가져다 쓴 `TimelineItem` 이 제목 · 날짜 · 설명을 그린다. 목록은 다른 목록처럼 행을 `items` 로 받는다 (`<Timeline items={history}>{item => …}</Timeline>`).
- **고대비 (forced colors) 에서 Timeline 의 표식 · 선이 보인다** — 사라지던 것을 시스템 색으로 그린다.

## [ADR-335 Phase 1 진행 — Resizable 을 RAC 모양 컴포넌트로] - 2026-12-07

### Changed

- **ResizablePanelGroup · ResizablePanel · ResizableHandle 이 `components/Resizable.tsx` 의 컴포넌트로 그려진다**: 각 `<이름>Context` · `useResizablePanelsState` (Panel 마다 몫 · 접힘 — 크기 식 `resizablePanels.ts` 하나) · `useRenderProps` (기본 class `react-aria-<이름>`). 실행 중 손잡이의 동작 (D1 예외 — 속성 · 키 · 끌기) 은 `useResizableHandle` 한 곳으로 모였고 전처럼 lazy chunk 다. Code 보기로 가져다 쓴 `<ResizablePanelGroup>` 는 혼자서 Panel 크기를 바꾸고 접고 (`onSizeChange` · `onCollapsedChange`), `rememberSizes` 와 `id` 가 있으면 그 브라우저에 크기를 남긴다. Preview · Publish 의 DOM 은 그대로다 (변경 전 · 후 대조 16 입력 — 차이는 `data-rac` 뿐).

### Fixed

- **고대비 (forced colors) 에서 Resizable 의 손잡이 선 · pill 이 보인다** — Panel 사이 선이 사라지던 것을 시스템 글자 색으로 그린다 (끌 수 없는 손잡이는 GrayText, 누른 pill 은 강조 색).

## [ADR-335 Phase 1 진행 — StepList 를 RAC 모양 컴포넌트로 · 화살표 이동] - 2026-12-07

### Changed

- **Stepper · StepList · Step · StepPanel 이 `components/StepList.tsx` 의 컴포넌트로 그려진다**: 각 `<이름>Context` · `useStepListState` (지금 단계 · 마친 단계 — 제어 · 비제어, 상태 규칙 `stepListState.ts` 하나) · `useStepList` (목록 이름 · 키) · `useStep` (단계 Link) · `useRenderProps` (기본 class `react-aria-<이름>`). Code 보기로 가져다 쓴 `<StepList>` 는 혼자서 단계를 옮기고, `<Stepper>` 의 `<StepPanel itemId>` 는 지금 단계의 것만 보인다. Preview · Publish 의 DOM 은 그대로다 (변경 전 · 후 대조 14 입력).
- **D1 예외 목록에 「StepList 키 이동」 을 더했다** (사용자 결정 2026-12-07) — `useStepList` 한 곳만, 속성은 쓰지 않는다.

### Added

- **StepList 를 Tabs 처럼 키보드로 다룬다**: Tab 한 번으로 목록에 들어오면 지금 단계에 focus, ← → (세로 목록은 ↑ ↓) · Home · End 로 갈 수 있는 단계 사이를 옮기고 (끝에서 처음으로), Tab 한 번으로 나간다. 키는 focus 만 옮긴다 — 단계 이동은 Enter (누르기).

### Fixed

- **고대비 (forced colors) 에서 StepList 의 단계 표식 · 선이 보인다** — 사라지던 것을 시스템 색으로 그린다 (지금 · 마친 단계는 강조 색으로 채운 원).
- **StepList 에 작성한 HTML id · class 와 Step 에 작성한 class 가 Preview · Publish 에 나온다** (전에는 요소에 닿지 않았다).

## [ADR-335 Phase 1 진행 — 정적 leaf (Icon · Illustration · MeterValue · ProgressBarValue) 를 RAC 모양 컴포넌트로] - 2026-12-07

### Changed

- **Icon · Illustration · MeterValue · ProgressBarValue 가 자기 이름의 컴포넌트 파일 (`components/<이름>.tsx`) 로 그려진다** — 각 `<이름>Context` (RAC `useContextProps`) · `useRenderProps` (기본 class `react-aria-Icon` · `react-aria-Illustration` · `value`). Preview · Publish 의 DOM 은 그대로다 (변경 전 · 후 대조 17 입력 — 차이 0). Code 보기로 가져다 쓴 `<Icon>` · `<Illustration />` 은 Context 로 크기 · class 를 받을 수 있다.

## [ADR-335 Phase 1 진행 — Rating 을 RAC 모양 컴포넌트로] - 2026-12-07

### Changed

- **Rating 이 `components/Rating.tsx` 의 컴포넌트로 그려진다**: `Rating` · `RatingContext` · `useRatingState` (값 — 유효값 함수 `catalogRatingValue` 하나, 제어 · 비제어) · `useRating` (이름 · 표시 전용의 읽히는 값) · `useRenderProps` (기본 class `react-aria-Rating`). 실행 중 RAC `Slider` · `Meter` 는 전처럼 lazy chunk 이고, 별 다섯은 Rating 이 그린다. Code 보기로 가져다 쓴 `<Rating defaultValue>` 는 혼자서 값을 바꾸고 별이 따라간다. Preview · Publish 의 DOM 은 별의 `aria-hidden` 말고 그대로다 (변경 전 · 후 대조 14 입력).

### Fixed

- **Rating 의 별이 접근성 트리에 이름 없는 그림 다섯으로 나오지 않는다** — 별은 장식이고 값은 Slider (입력) · Meter (표시 전용 — 「3.5 of 5 stars」 · 「5점 만점에 3.5점」) 가 말한다.

## [ADR-335 Phase 1 진행 — Pagination 을 RAC 모양 컴포넌트로 (contract 100)] - 2026-12-07

### Changed

- **Pagination 이 `components/Pagination.tsx` 의 컴포넌트로 그려진다** (옛 `currentPage` · `onPageChange` 컴포넌트를 바꿈): `PaginationContext` · `usePaginationState` · `usePagination` · `useRenderProps` (기본 class `react-aria-Pagination`). 이전 · 다음 · 쪽 번호 버튼은 Pagination 의 RAC `ButtonContext` 에서 `slot` (`previous` · `next` · `page-<n>` · `page-first` · `page-last`) 으로 press 와 disabled 를 받는다 — 클릭 위치를 거슬러 버튼을 찾던 방식은 지웠다. 버튼에 `slot` 속성이 생긴 것 말고 Preview · Publish 의 DOM 은 그대로다 (변경 전 · 후 대조 22 입력).
- **contract 99 → 100** — Pagination 원본의 이전 · 다음 버튼에 `slot`, 문구에 ko. 옛 99 문서는 변환 없이 거절한다.

### Fixed

- **1 쪽의 Previous · 마지막 쪽의 Next 가 disabled 다** (눌러도 아무 일이 없던 버튼이 누를 수 있게 보였다).
- **Pagination 의 문구가 사이트 언어를 따른다** — ko 에서 이전 · 다음 · 「페이지」 묶음 · 「페이지당 행 수」 · landmark 「페이지 탐색」.
- **페이지에서 목록보다 앞에 놓인 Pagination 이 첫 화면에 쪽 번호를 보인다** — 쪽을 한 번 바꿔야 번호가 나타나던 것 (데이터가 바뀌어 쪽 수가 달라질 때도 따라간다).

## [ADR-335 Phase 1 진행 — Nav 를 RAC 모양 컴포넌트로] - 2026-12-07

### Changed

- **Nav 가 `components/Nav.tsx` 의 컴포넌트로 그려진다** (ADR-335 Phase 1, 사용자 결정 6 · 7(c) · 7(d) 답 뒤 첫 가족): `Nav` · `NavContext` (RAC `useContextProps`) · `useRenderProps` (기본 class `react-aria-Nav`, `data-rac`) · route 를 Link 로 넘기는 `NavRouteContext`. Preview · Publish 의 DOM 은 그대로다 (변경 전 · 후 대조 5 입력 — 차이는 `data-rac` 하나).

### Fixed

- **Nav 의 기본 이름이 사이트 언어를 따른다** — 이름을 적지 않은 Nav (팔레트 원본 그대로) 가 영어 「Navigation」 고정이던 것을 ko 에서 「내비게이션」 으로 (`useNav`). 작성한 이름은 그대로다.
- **Code 보기로 가져다 쓴 Nav 코드가 타입 검사를 지나고 선언대로 동작한다** — 공개 `Link` 에 S2 `isStandalone` (`data-standalone`), `<Nav selectedRoute>` 의 그 경로 `Link` 가 현재 항목 (`aria-current="page"`), `<Nav size>` 가 자기 `data-size` 와 크기를 적지 않은 Link 에, `render` 가 RAC 처럼 요소를 바꾼다 (Timeline · TimelineItem 도).

## [ADR-335 Phase 0 끝 — 재측정 · 성능 기준선 · 완성도 표 초안 · 사용자 결정] - 2026-12-07

### Tests

- **ADR-335 Phase 0 의 측정 도구 셋** (사용자 결정 1 · 2 · 4 · 5 · 7(a · b) 답으로 Phase 0 을 닫았다 — 다음은 Phase 1):
  - `apps/builder/scripts/adr335-inventory.mjs` — breakdown §2 표 (가족마다 줄 · Context · `useContextProps` · 직접 적은 role · aria · `DELEGATED` 줄 · 동적 import) 를 작업 트리에서 다시 잰다. 묶음을 시작할 때 그 행을 이 스크립트로 다시 잰다.
  - `apps/builder/scripts/adr335-perf-baseline.mjs` — production perf dist 의 Preview 창에서 EventCalendar (일정 600 · 보기 전환 · 달 이동 · 주 보기 일정 끌기) · Chart (막대 600 행 · hover · 표식 선택 · 범례 토글) · Gantt (작업 1,000 · 세로 · 가로 스크롤 · 막대 끌기) 의 프레임 p95 · long task 합. 조작이 실제로 일어났는지 (제목 · 툴팁이 가리킨 범주 수 · 선택 수 · 범례 `aria-pressed` · scrollTop · 보이는 막대의 위치 · 끈 일정의 시각 · 끈 막대의 위치) 를 결과에 같이 적는다. G2 · G3 의 변경 전 · 후 대조가 이 스크립트를 쓴다.
  - `apps/builder/scripts/adr335-completeness-live.mjs` — 완성도 표 (React Spectrum 개념) 의 실제 조작: 접근성 트리 · Tab · 화살표 키 · hover · press · 글자 대비 · forced colors · 움직임 줄이기 · 사이트 언어 ko · 데이터 연결 · Code 보기. Timeline 과 1 묶음 가족 · 기준 컴포넌트 12 의 초안이 breakdown §10 에 있다 — 찾은 빈칸: Timeline (forced colors 에서 표식 · 선이 사라짐 · 날짜가 ISO 글자 · 빈 목록 문구 없음 · 연결된 항목의 Code 보기가 template 리터럴), Pagination (1 쪽에서 Previous 가 disabled 아님 · ko 에서 Previous · Next 영어), Rating (별 `img` 5 개가 이름 없이 트리에), StepList · Resizable (forced colors).
  - 사용자 결정 (본문 「사용자 결정」 답): S2 유래 컴포넌트는 범위 밖 · hook 은 Code 보기에 드러내지 않음 · 세 묶음 순서 · 묶음마다 Preview · Publish 초기 JS +1 KB · DOM runtime +5 KB 이하 · forced colors · 움직임 줄이기를 닫는 조건에 (기준 컴포넌트 Slider 트랙도 같이).

## [ADR-335 Phase 0 1차 — Timeline 을 RAC 모양 컴포넌트로 · 변경 전 · 후 DOM 대조 하니스] - 2026-12-06

### Changed

- **Timeline · TimelineItem 이 RAC 모양 독립 컴포넌트가 됐다** (ADR-335 Accepted · Phase 0 시제품): `packages/shared/src/components/Timeline.tsx` — 각 부품의 `Props` 타입 · `<Name>Context` (`useContextProps`) · `useRenderProps` (기본 class · render props, `data-rac`). 상태 · 동작이 없는 목록이라 상태 hook · 동작 hook 은 없다. 표식 · 연결선의 자리와 칠은 Canvas 와 같은 순수 모델 (`catalogTimelineChromeDom`) 에서 오고, catalog runtime 은 목록에 조회 함수 (`TimelineItemChromeContext`) 만 준다 — 항목은 runtime 이 돌려주는 요소 그대로라 규칙 handler · HTML id · 작성 class 가 닿는다. Code 보기의 `@composition/components/Timeline` 이 이 파일 (`Text` 포함) 이다. Preview · Publish DOM 은 `data-rac=""` 외에 그대로다.
  - 테스트: 변경 전 · 후 DOM 대조 (`adr335DomCompare.browser.test.ts` — 8 입력, 기준선은 시작 커밋 e15973d78 에서 뜸) · 그린 뒤 항목 하나의 상태를 바꾸면 그 `li` · 표식이 따라감 · 구조 정적 검사 (`adr335RacAnatomy.static.test.ts`, 남은 가족 17) · 공개 `TimelineItem` 의 `status` prop. 번들 측정 스크립트에 `--family <이름>=<표식>` (Preview 처음 +2 B · Timeline lazy chunk 그대로). live: 새 프로젝트에 팔레트 Timeline 을 놓고 Publish 에서 항목 3 · 표식 3 · 연결선 2 · 상태 낱말 · 작성 class 확인.

## [Gantt 목록 경계 손잡이 — Line | Pill · 경계 전체에서 끌기] - 2026-12-06

### Added

- **Gantt 의 Design 패널에 「Handle: Line | Pill」 (`handleVariant`) — 목록 (Task) 과 시간축 경계 손잡이 모양** (사용자 「Gantt 에도 Line | Pill」 · 「경계 전체」): 전에는 머리글 칸 끝 12px 에서만 끌 수 있었고 평소엔 보이지 않았다 (S2 Table 열 크기 조절 — 머리글 hover 때만 선). 이제 경계 전체 (머리글 위 ~ 표의 보이는 아래) 를 잡아 끈다. Line 은 hover · 누름 때 선 (끌기 중 2px informative), Pill 은 경계의 본문 가운데 막대 — 휴지 4 × 24 gray-400 · hover 4 × 40 · 누르는 순간 6 × 48 accent (Resizable 과 같은 값, `resizableChrome.ts` `RESIZABLE_PILL`).
  - 손잡이는 RAC `ColumnResizer` 하나 그대로다 (포인터 · 키 · 너비 상태 `columnWidths` · 「Remember state」) — 새 포인터 코드 · D1 예외 추가 없음. 목록 Column 의 글자 잘림 (`overflow: hidden`) 과 가상 표의 크기 측정 (`scrollHeight` — 안에 두면 표가 커졌다) 밖에 두려고 React portal 로 Gantt 루트의 상자 (`.gantt-list-resizer`, `tableOperationsDom.components.tsx` `CatalogResizerOutside`) 에 그린다 — 위치 · 높이는 목록 Column 과 표 상자에서 잰다. 잡는 영역은 목록 쪽 12px (경계 바로 오른쪽은 막대 시작 손잡이).
  - 모양 선택자는 `catalogGanttResizerSelectors` 가 만들어 Gantt rule 의 `rootSelectors` → 생성 `Gantt.css` (Gantt 요소의 `data-handle-variant` — 규칙 Do 의 실행 값 포함). Canvas 는 Table 의 시간축 view (`tableTimelineView` 의 `handleVariant` — 바꾸면 셀이 다시 그려진다) 를 읽어 시간축 본문 셀이 경계 pill 휴지 모양을 본문 가운데에 자기 행 높이만큼 그린다 (`canvasBinding.ts` `ganttHandlePlace` · `tableTimelineShapes.ts`).
  - 테스트: `ganttHandleVariant` (Preview `data-handle-variant` · 경계 상자의 resizer 하나, 시간축 view · Canvas 본문 셀 pill, 생성 시트 — 구현을 되돌리면 2 FAIL). live (`gantt-handle-variant-live.mjs` Chrome · WebKit 각 6/6): Pill 휴지 4 × 24 · resizer 가 경계 전체 · 본문 hover 4 × 40 · 누름 6 × 48 accent · 본문 끌기 +40, 경계 오른쪽 3px 은 시간축, 키보드 (Enter → → Enter) +20, Line 쉴 때 숨김 · hover 표시 · 본문 끌기 +30, 표 높이 그대로, 페이지 오류 0. Canvas 도 Pill 로 바꾼 즉시 본문 가운데 경계에 막대.

## [Resizable 손잡이 — Handle 에 남은 pill · grip 이 Group 의 Line 을 가리지 않음] - 2026-12-06

### Fixed

- **Group 에서 「Handle: Line」 을 골라도 손잡이가 Pill 처럼 보이던 것** (사용자 「기본에서 둘 다 Pill」): Handle 에 예전에 직접 쓴 Variant: Pill · With handle 이 Group 값보다 이겼는데, 그 두 칸은 이제 패널에 없어 보이지도 지워지지도 않았다. 모양은 Group 의 `handleVariant` (값이 없어도 Line) 가 정하고, Handle 문서에 남은 `variant` · `withHandle` 은 읽지 않는다 — 규칙 Do 가 Handle 에 쓴 실행 값만 그 손잡이에서 이긴다 (`resizablePanels.ts` `catalogResizableHandleLookOf`). 규칙 Do 의 현재 값 (토글) 도 그려진 값에서 시작한다 (`catalogStateSourceValue` — 남은 grip 은 꺼진 것이라 첫 토글이 켠다). 문서 이전 코드는 없다 (개발 단계).
  - 테스트: `resizableGroupHandleStyle` 「Group 에 쓴 Line · Pill 이 Handle 에 남은 옛 pill · grip 을 이긴다」 · 「Do 토글의 현재 값 = 그려진 값」 (둘 다 수정 전 RED) · Handle 문서 값을 그리지 않는 기대로 2건 갱신. live (`adr318-g4-live.mjs` Chrome 5/5): Group Pill 손잡이 휴지 4 × 24 gray-400 · hover 4 × 40 · 누름 6 × 48, Handle 에 pill · grip 이 남은 Group (기본 Line) 은 `data-variant` line · grip 없음 · `::before` 없음, Canvas 도 선만, 페이지 오류 0.

## [Disclosure 제목 버튼에 쓴 줄 높이가 S2 처럼 제목 · 여백에 닿음] - 2026-12-06

### Fixed

- **Disclosure 제목 버튼 (trigger) 에 줄 높이를 쓰면 제목이 그 줄을 따르고 위아래 여백이 줄어 행 높이는 그대로다** (미뤄 둔 목록 · 사용자 「S2처럼 맞추는것이 근본적인 문제 해결」): S2 `Disclosure.tsx` `buttonStyles` 는 제목 span 이 버튼의 줄을 물려받고 여백이 `centerPadding()` = (minHeight − 위아래 테두리 − 1lh) / 2 다. 전에는 제목 Text 가 rule 의 줄 (20) 을 자기 값으로 가져 버튼 줄을 무시했고, 여백은 rule 글자의 줄로 고정이었다 — 그래서 버튼 줄을 써도 화면이 바뀌지 않았고, 제목에 쓴 줄과 함께는 행이 커졌다.
  - 제목 Text 의 part rule 줄 높이가 `inherit` 다 (`rulePartRules.ts` — 시트의 `inherit` 와 같은 뜻: Button rule 이 준 글자 줄 (`buttonChildScaleRules`) 을 지우고 부모 줄을 물려받는다, resolver `applyRuleVisual`). 글자 크기는 크기 단계 토큰 그대로 (DOM 은 기기 변수).
  - 여백: rule 이 S2 식 길이 ref (`{length.<높이>/2+typography.<글자>--line-height*-1/2}`) 로 쓴 여백이고 버튼 줄이 그 토큰 줄과 다를 때 — Canvas 는 (minHeight − 글자 × 줄 − 테두리) / 2 (0 아래로 안 감), DOM 은 `calc((<minHeight 식> - 1lh - 0px) / 2)` (터치에서도 버튼 줄을 따른다) — `runtime/lineCenterPadding.ts` 하나를 `catalogBoxModel` 과 DOM inline 이 읽는다. 직접 쓴 여백이 이기고, 줄을 쓰지 않은 버튼은 전과 같다 (시트의 여백 변수). 식과 px 는 같은 최소 높이에서 읽는다 — 직접 쓴 px 최소 높이 (`sizing.minHeight`) 가 먼저, 아니면 rule 의 것 (밀도의 `-compact` · `-spacious` — 값이 그 ref 일 때만 식, 아니면 px). rule 과 같은 32 를 직접 써도 여백이 같고, 최소 높이 0 을 쓰면 rule 줄에서도 여백 0 이다 (S2 `(0 − 1lh) / 2` — Codex 종료 리뷰 두 번). part rule 의 `inherit` 는 라이브러리 part rule 검증에서만 받는다.
  - 테스트: `disclosureTriggerLine` (쓰지 않음 · 줄 26 · 줄 40 · 직접 쓴 여백 · 모바일 층 · compact (행 24 — 여백 0) · XL (행 48, 줄 30 — 여백 9) — 여백 helper · 제목 rule 각각 원복 RED 3) · `s2RemainingContracts` 의 XL 제목 줄 = 물려받은 1.2. live (Chrome, `d3-disclosure-trigger-line-live.mjs` 8/8): M — 쓰지 않음 32 · 여백 6 · 제목 20 (터치 보기 40 · 여백 8 · 제목 24), 줄 26 은 데스크톱 행 32 (Canvas = Preview) · 여백 3 · 제목 26, Preview 터치 보기 행 40 · 제목 줄 30.875 (1.625 × 19) · 여백 4.5625, 줄 40 은 여백 0 · 행 40 (Canvas = Preview), 지우면 처음과 같음, 페이지 오류 0 (여백 helper 를 끄면 줄 26 에서 행 38 로 FAIL).

## [Resizable 손잡이 — Group 에서 Line | Pill · pill 은 누르는 순간 · grip 은 reui 막대] - 2026-12-06

### Changed

- **손잡이 모양을 ResizablePanelGroup 의 Design 패널에서 고른다 — Handle: Line | Pill** (사용자 「Group 에 두기」 · 「Line | Pill 하나로」): 전에는 각 ResizableHandle (1px 구분선) 에만 있어 Group 을 고른 상태에서는 보이지 않았고 선을 집기도 어려웠다. Group 의 `handleVariant` 가 그 Group 의 모든 손잡이에 닿는다 — Handle record 의 파생 값 (`_resizableHandleVariant`, `resizablePanels.ts` `catalogResizableHandleDerived`) 을 Canvas 도형이, 같은 규칙 (`catalogResizableHandleLookOf`) 을 DOM 이 실행 값과 함께 읽고, Group 을 바꾸면 손잡이가 다시 해석된다 (orientation 과 같은 길 · DOM 은 Group 을 구독 — `watchesChildren`).
  - **pill 이 쉴 때 gray-400 (`--border-hover`)**: 전에는 `--border` (gray-300) 라 선 (gray-200) 과 거의 같아 Line 과 Pill 이 구분되지 않았다 (사용자 지적). hover 는 같은 색으로 길어지고 (24 → 40), 누르면 accent 6 × 48.
  - **Group 에 With handle 칸 없음** — 진한 pill 이 쉴 때 그 막대라 grip 과 역할이 겹친다. Handle 의 `variant` · `withHandle` 은 패널에서 숨기고 코드 보기 · 이미 쓴 문서 · 그 규칙의 Do 용으로 받는다: 새 계약 필드 `keepsCapabilities` (`catalog/types.ts`) 가 `editorHidden` prop 의 유도 Do 를 남긴다 (`referenceCapabilities.ts`). 작성돼 있으면 그 손잡이만 — `withHandle` 은 값 그대로, `variant` 는 `pill` 일 때만 (`line` 은 모든 record 에 실리는 정의 기본값이라 작성값과 구별되지 않는다). 규칙의 Do 가 쓴 실행 값은 `line` 도 이기고, Do 의 현재 값 (토글) 은 그려진 값이다 (`catalogResizableHandleStateProps` — DOM · Preview `getElement` 가 같이 읽는다).
  - 패널 라벨은 전용 i18n 키 (`properties.handleVariant` 「Handle」 · 「손잡이 모양」, `properties.lineHandle` 「Line」 · 「선」) — 맨 「Line」 은 Chart 종류 라벨 (`chart.lineChart` 「Line chart」) 로 번역돼 칸이 잘렸다.
  - 테스트: `resizableGroupHandleStyle` (실제 root — Group 값 → Canvas 도형 · DOM `data-variant`, Handle 의 작성 grip · pill, 되돌리기, Preview 실행 값 (Group · Handle 의 Do), Do 등록표 (Handle 의 기존 Do · Group `setHandleVariant`), Do 현재 값 · 명시 `line` — 단계마다 구현 전 RED) · `resizableHandlePressGrip` 「pill 휴지 gray-400」 · `adr318ResizablePanels` 파생 값. live (Chrome): Group 을 고르고 패널 「Handle: Line | Pill」 에서 Pill → Group props 저장, Handle 파생 pill, Canvas 진한 막대 · Preview `data-variant` pill, Group 패널에 With handle 없음, 페이지 오류 0.
- **pill 손잡이가 누르는 순간 누름 모양 (6 × 48 accent) 이다** (reui 대조 · 사용자 「진행」): 전에는 끌기가 시작되는 첫 이동에서야 바뀌어, 누르고 가만히 있으면 hover 모양 (4 × 40) 이었다. reui 의 pill (`active:`) · react-resizable-panels (`data-separator="active"`) 는 pointerdown 순간이다. 손잡이가 pointerdown 부터 `data-pressed` 를 내고 (손잡이 밖에서 놓아도 window 의 그 pointer 의 pointerup · pointercancel 이 지운다 — 멀티터치의 다른 손가락은 지우지 않는다, 비활성이면 없음) pill 의 누름 선택자가 그것을 읽는다 (`resizableChrome.ts`). 끌기 (`data-resizing` · 문서 커서) 는 그대로 첫 이동부터.
- **`withHandle` grip = reui 의 지금 모양 — 선 가운데 4 × 24 막대, glyph 없음, 색은 선보다 두 단 진한 gray-400 (`--border-hover`)** (사용자 「grip 변경」): 전에는 12 × 16 상자 (`--border`) 안 grip glyph — 옛 shadcn 모양이었다. reui 는 막대를 선과 같은 색으로 칠하는데, 그렇게 두니 선 위에서 막대가 구분되지 않았다 (사용자 「기존의 panel 구분선만 보인다」) — 선 gray-200 보다 진하게 둔다. 세로 Group 에서는 24 × 4 로 눕는다. 모서리는 전처럼 테마 Radius sm 단 (막대 폭의 절반이 상한이라 둥근 막대). DOM 막대는 배경이 아니라 2px 테두리로 채운다 — 강제 색상 모드에서 배경은 페이지 색이 되지만 테두리는 CanvasText 로 그려져 막대가 보인다 (종전 glyph 처럼). Canvas 도형 (`ruleShapes.ts`) 과 DOM (`span.resizable-grip`, 생성 시트) 이 `RESIZABLE_GRIP` 하나를 읽는다.
  - 테스트: `resizableHandlePressGrip` (pointerdown → `data-pressed` · 밖에서 놓음 · 다른 pointer · 같은 손잡이의 둘째 손가락은 유지 · pointercancel · 비활성, pill 누름 선택자, grip Canvas 도형 · DOM 규칙 (테두리 채움) — 구현을 되돌리면 FAIL) · `adr318HandleChrome` 갱신. live (`adr318-g4-live.mjs` Chrome · WebKit 각 5/5): pill 휴지 4 × 24 · hover 4 × 40 · 누르고 움직이기 전 6 × 48 accent · 끌기 6 × 48 · 놓으면 hover, grip 4 × 24 · 선 가운데 · svg 없음 · 색 `rgb(198, 198, 198)` (선 `rgb(225, 225, 225)`) — 4배 캡처에서 Canvas · Preview 모두 선 위의 진한 막대, 강제 색상 모드 (Chrome) grip `rgb(0, 0, 0)` · 페이지 `rgb(255, 255, 255)`, focus ring · 비활성 · 페이지 오류 0.

## [breakpoint 마다 단위가 다른 크기 (폭 · 높이 · 최소 · 최대) 는 뒤 층이 이김] - 2026-12-06

### Fixed

- **기본 breakpoint 와 모바일에 단위가 다른 값을 쓴 크기가 모바일에서 모바일 값이다** (미뤄 둔 목록, 사용자 「진행」 · 폭 · 높이 · 최소 크기는 「넓혀서」): Styles 패널은 px 를 `sizing` 에, 그 밖을 `layout` (최대 — `60%`) · `visual` (폭 · 높이 · 최소 — `100%` · `fit-content`) 에 쓴다. 두 필드가 층마다 따로 합쳐져 한쪽이 늘 이겼다 — 최대는 `layout` 값 (기본 `60%` 가 모바일 px 를 가림), 폭 · 높이 · 최소는 px (기본 300px 가 모바일 `100%` 를 가림).
  - resolver 가 쓰기의 순서 (노드 기본 → breakpoint 층, template → 그 층 → instance → 자리 patch → 그 층) 에서 마지막에 쓴 필드를 남기고 앞의 다른 필드 값을 지운다 (`resolver.ts` `dropShadowedSize`) — Canvas (`containerTracks` · `styleOf`) 와 DOM inline 이 남은 하나를 읽는다. 한 쓰기에 둘이 같이 있으면 전과 같은 순서 (최대는 `layout` 값, 폭 · 높이는 px). 값이 `null` 인 px 쓰기는 지우기라 세지 않고, 이긴 필드의 값이 `null` 이면 다른 필드 값을 지우지 않는다 — 뒤 층에서 px 를 지우면 앞의 `50%` 로 돌아간다. Styles 패널도 층을 다 합친 뒤 같은 판정을 해 그 `50%` 를 보인다 (Codex 종료 리뷰 두 번). Styles 패널의 breakpoint 값 (`responsiveFields.ts` `catalogFieldsAt`) 도 같은 규칙이다 — 기본 px · 모바일 `60%` 를 모바일에서 보면 전에는 그려진 60% 대신 300px 를 보였다.
  - 테스트: `maxSizeBreakpointLayers` (page 의 frame · 놓은 Button × 최대 · 폭 · 높이 × 두 방향, Canvas 엔진 입력 = DOM inline · Styles 패널 breakpoint 값 — 원복 RED 6). live (Chrome, `d3-max-width-layers-live.mjs` 7/7): 폭 100% frame — 최대 기본 px 300 · 모바일 60% 는 모바일 234 · 데스크톱 300, 최대 기본 60% · 모바일 300 은 모바일 300 (종전 234) · 데스크톱 1152, 폭 기본 300px · 모바일 100% 는 모바일 390 (종전 300) · 데스크톱 300, 모든 경우 Canvas 엔진 입력 · Preview inline · 폭이 같음, 페이지 오류 0 (resolver 를 되돌리면 두 모바일 경우가 FAIL).

## [글자 크기와 다른 단계의 줄 높이 토큰이 터치에서 그 토큰의 줄] - 2026-12-06

### Fixed

- **글자 크기와 다른 단계의 줄 높이 토큰 (예: 글자 text-sm · 줄 text-lg) 이 Preview · Publish 터치에서 그 토큰의 터치 줄 높이다** (Codex 종료 리뷰 · 사용자 「진행」): 줄 높이는 비율 (줄 px ÷ 글자 px) 로 쓰이는데, 터치에서는 글자와 줄 토큰이 서로 다른 배율로 바뀌어 데스크톱 비율을 그대로 두면 어긋났다 — text-sm 글자 · text-lg 줄이 터치에서 26.71px (맞는 값 26px). 글자 크기가 토큰이 아닌 px 이어도 같다.
  - DOM 은 데스크톱 비율과 터치 비율 둘을 정확한 분수로 적고 기기 표시 (`--catalog-token-size-device-touch` — 데스크톱 0 · 터치 1) 로 고르는 숫자를 쓴다 (`deviceTypography.ts` `catalogDeviceLineTokenRatioCss`) — Canvas 기록과 같은 비율 숫자 형이다. 터치 값은 테마 해석기가 터치 변수를 만든 같은 표 (`snapshot.device.touch.typography` — `installThemeMaps` 가 같이 설치) 에서 읽는다. 같은 단계의 줄 (`var(--…--line-height)`) · 직접 쓴 줄 숫자 (`keepLine`) 는 전과 같다.
  - 테스트: `deviceLineTokenRatio` (모든 글자 단계 × 줄 단계에서 식의 데스크톱 값 = 기록 비율 · 터치 값 = 테마 터치 변수의 L ÷ F — 기본 테마와 text-sm · text-lg 줄을 고친 테마, px 글자, 테마 없음) · `actionButtonAvatarBadge` 「a written line-height token of another step」 (원복 RED). live (Chrome, `d3-line-token-touch-live.mjs` 4/4): Text 글자 text-sm · 줄 text-lg 토큰 — 데스크톱 14 · 22px · Canvas 높이 = Preview = 22, Preview 터치 보기 17 · 26px, 기기 표시 0 · 1, 페이지 오류 0 (연결을 되돌리면 터치 26.71px 로 FAIL).

## [날짜 입력 조각의 focus 바탕이 S2 크기] - 2026-12-06

### Changed

- **DateField · TimeField · DatePicker · DateRangePicker 의 날짜 조각 (`DateSegment`) 여백 = S2 `dateSegment` (가로 2 · 구두점 0 · 위아래 2)**: 전에는 위아래 0 이라 키보드로 고른 조각의 바탕이 글자 줄 높이에 딱 붙었다. 이제 위아래 2 씩 큰 바탕이고 상자 · 글자 자리는 그대로다.
  - S2 의 조각은 block 안의 inline span 이라 위아래 padding 이 줄 자리를 늘리지 않는다. 여기 조각은 DateInput (inline-flex) 의 flex item 이라 같은 padding 이 DateInput 을 4 키운다 — `margin-block: -2px` 로 자리를 그대로 둔다 (DateInput rule 의 `.react-aria-DateSegment` delegation). Canvas 는 가로 여백만 읽고 focus 를 그리지 않는다.
  - 테스트: `d3S2Alignment.static` 「DateSegment 여백」 (S2 설치본의 `dateSegment` 와 rule — 수정 전 RED). live (Chrome, `d3-date-segment-padding-live.mjs` 6/6): S · M · XL 에서 상자 높이 Canvas = Preview = 24 · 32 · 48, DateInput 높이 Canvas = Preview (16 · 18 · 22), 조각 = 줄 높이 + 4, 구두점 `2px 0`, focus 한 조각의 바탕이 상자 안, 페이지 오류 0 (`margin-block` 을 빼면 DateInput 이 Preview 에서만 4 커져 FAIL).

## [RangeCalendar 기간 안 날짜 hover 색이 테마 역할 색] - 2026-12-06

### Changed

- **RangeCalendar 에서 고른 기간 안 날짜에 마우스를 올린 바탕 = `--chart-accent-4` (invalid 는 `--negative-subtle`)** (사용자 결정 「가까운 단계로」): S2 `cellInnerStyles` 는 `blue-500` · invalid `negative-300` 인데 테마에 그 단의 역할이 없어, 가장 가까운 역할 (accent 400 · negative 200/300) 을 쓴다. 종전에는 `color-mix(accent-subtle 50%, accent)` — 상태 칠을 두 번째 파생식으로 만들고 있었다. light · dark 가 테마 사다리를 따른다.
  - invalid 기간은 hover 바탕이 띠 (`--negative-subtle`) 와 같아 보이는 변화가 없다 (종전에도 투명) — 더 진한 negative 역할 (800 ~) 위에서는 글자 대비가 모자란다.
  - Canvas 는 hover 상태를 그리지 않는다 (휴지 상태만) — 바뀐 곳은 Preview · Publish.
  - 테스트: `d3S2Alignment.static` 「RangeCalendar 기간 안 날짜 hover」 (S2 설치본의 `blue-500` · `negative-300` 과 rule 조건 트리 — 수정 전 RED). live (Chrome, `d3-range-calendar-hover-live.mjs` 5/5): 기간 12-08 ~ 12-12 의 가운데 날짜 hover — light `rgb(172, 207, 253)` · dark `rgb(18, 45, 154)` = 그 모드의 `--chart-accent-4`, invalid = `--negative-subtle`, 페이지 오류 0.

## [Library 잠금 해제 중 놓은 컴포넌트가 slot 내용을 소유함] - 2026-12-06

### Fixed

- **Library 잠금을 푼 동안 팔레트로 놓은 컴포넌트도 slot 내용 (Card 제목 · 설명 · 버튼, Tabs 의 탭 · 패널, Select · Menu 항목, Table · Gantt 의 행 …) 을 자기 노드로 갖는다** — 잠금 상태와 같다 (slot 이 있는 49종 전부). 전에는 원본 사본의 내용을 그대로 비춰 그려, 놓은 컴포넌트의 항목을 따로 고칠 수 없었고 Gantt 의 표본 날짜도 놓은 날로 옮겨지지 않았다. 잠금을 푼 원본에서 고친 내용 (제목 글자 등) 이 놓을 때 복사된다.
  - **Why**: 잠금을 풀면 원본의 template 이 프로젝트 사본 (`project:node:…`) 이 되는데 (`originFork.ts` `forkedCatalogLibrary`), slot 자리를 찾는 `materialize.ts` `librarySlotAddresses` 가 library template 만 찾아 사본의 루트에서 빈 목록을 냈다. 이제 사본 노드도 같은 규칙으로 걷는다 — 선언된 slot · 항목을 담은 자리, 중첩 원본의 slot 채움 (사본에서는 그 노드의 `fillSlot`), `{prop}` 에 묶인 slot 은 template 자리로 둔다.
  - 팔레트의 Slot 을 놓으면 「놓을 곳 없음」 대신 예외가 났다 (Gantt Start date 를 읽는 `readDefinitionProp` 를 모든 항목에서 불렀다 — `22e4e8a3b`). Gantt 에서만 읽는다.
  - **잠금을 푼 원본의 글자도 사이트 언어로 보인다** (Timeline · StepList · Stepper · FilterBar · Gantt · EventCalendar 의 한국어 표본 글자): 잠금을 풀 때 만드는 사본 (`originFork.ts` `symbolicCopy`) 은 Library 의 영어 글자를 적고 언어별 글자 (`localizedProps`) 는 없어, 한국어 사이트에서 잠금 해제한 원본이 영어로 보이고 거기서 놓은 컴포넌트도 영어를 저장했다 (Codex 종료 리뷰). 이제 사본은 언어별 글자가 있는 prop 을 적지 않고 비워 둔다 — 비어 있으면 Library 글자를 사이트 언어로 보이고 (`templateLocalizedProps.ts` `catalogCopyProps` — resolver · 패널 값 `fieldSource` (출처 = 원본 글자, Reset 대상) · 놓을 때 복사 `materialize.ts` 가 같이 읽는다), 값이 있으면 사용자가 적은 글자다. 한국어 사이트에서 영어 표본 글자 (`Order placed`) 를 그대로 적어도 적은 대로 보이고, 다시 잠글 때 고친 사본으로 남는다. 잠그거나 풀어도 글자가 바뀌지 않고, 잠금을 푼 뒤 사이트 언어를 바꿔도 따라간다. 사본 노드를 복제 · 복사 · 분리하면 비워 둔 글자를 사이트 언어로 적어 옮기고 (`catalogCopiedEntry` — 새 id 는 Library 노드를 가리키지 않고, 분리한 노드의 안쪽 `{label}` 도 그 글자를 읽는다 — `materialize.ts` `instanceBindings` · `detachInto`), Code 보기는 잠긴 원본처럼 영어로 쓴다 (`codeViewLibraryReader` — 손대지 않은 줄을 적용해도 편집이 아니다). 이 변경 전에 저장된 사본 (영어가 적힌) 은 고친 사본으로 남고 영어로 보인다 — 변환 코드 없음. (사본 글자가 영어와 같으면 Library 글자로 보던 중간 판은 사용자가 같은 영어를 적은 경우와 구별하지 못해 되돌렸다 — Codex 종료 리뷰.)
  - 다시 잠가도 (`lockOrigins` — 고치지 않은 사본은 library 로, 놓은 노드의 주소도 같이) 잠금 해제 중 저장한 프로젝트를 다시 열어도 놓은 내용은 그대로다.
  - 테스트: `unlockedOriginSlotOwnership` (팔레트 전체 잠금 · 해제 소유 · 글자 비교 en · ko, 고친 원본 제목 복사, 다시 잠그기 · 다시 열기, 잠그기 · 풀기에 보이는 글자 불변 · 사이트 언어 따라감 ko·ko · en→ko · ko→en · zh-Hant-TW→fr-CA, 영어 사본을 한국어 표본 글자로 고친 편집이 다시 잠가도 남음, 한국어 사이트에서 적은 영어 표본 글자가 그대로 보이고 다시 잠가도 남음 · 패널 출처, 복제 · 복사 · 분리가 한국어 글자를 옮김) · `adr296Component` 「an unlocked origin's file writes the library's texts」 · `phase4ePalette` 「a Gantt placed while the Library is unlocked owns the origin's rows」 (원복 RED: slot 3 · 언어 4 · 비워 두기 · 복제 · Code 보기 · 분리 각 1). live (Chrome, `unlocked-origin-slots-live.mjs` 10/10): 잠금 해제 중 놓은 Card · Tabs · Select · Menu · Gantt 의 소유 slot (3 · 1 · 1 · 1 · 9), 고친 원본 제목이 놓은 Card 에 복사, 놓은 Card 제목을 고쳐도 원본 · 다른 Card 는 그대로, Canvas 글자 · Gantt 표본이 놓은 날 (12-06) 부터, Publish 에 두 Card 제목 · 탭 · Gantt 행, 다시 잠근 뒤 소유 slot 수 그대로 · 사라진 노드를 가리키는 주소 0, 한국어 사이트에서 잠금 · 해제 중 놓은 Timeline · StepList · Gantt 글자 동일 · 사본이 「주문 접수」로 보임 · 놓은 Timeline 이 잠금 · 해제 · 다시 잠금에서 같은 글자 · 다시 잠그면 사본 제거, Library 페이지에서 사본 라벨이 비어 있고 「주문 접수」로 보임 · 복제본에 「주문 접수」가 적힘 · 「Order placed」를 적으면 Canvas 가 그 글자를 그리고 다시 잠가도 남음 · Reset 하면 다시 「주문 접수」 · 다시 잠그면 사본 제거 · 사본의 첫 TimelineItem 을 분리해도 제목 · 안쪽 글자가 「주문 접수」 그대로 (`Event` 0), 페이지 오류 0.

## [EventCalendar 일정 칩 · Resizable 손잡이 · Gantt 막대 모서리가 테마 Radius 를 따름] - 2026-12-06

### Changed

- **EventCalendar 일정 칩 · ResizableHandle 손잡이 (`withHandle`) · Gantt 작업 막대의 모서리 = 테마 Radius 의 `sm` 단** (사용자 결정): 전에는 4px 고정이라 테마 Radius 를 바꿔도 그대로였다. 기본 테마에서는 같은 4px, Radius lg 에서 6px 이다. S2 에 대응 부품이 없는 그리기 모서리라 Slider 굵은 트랙처럼 `sm` 단에 둔다.
  - 한 곳 (`rule/themeRadius.ts`) 에서 DOM 은 `var(--catalog-token-radius-sm)` (생성 시트 · Gantt 막대 inline), Canvas 는 설치된 테마의 `{radius.sm}` px 를 읽는다 — 세 metrics 상수 (`EVENT_CALENDAR_CHIP.radius` · `RESIZABLE_GRIP.radius` · `GANTT_METRICS.taskRadius`) 는 px 대신 단 이름이다.
  - 테스트: `themeRadiusSmCorners` (Canvas 값 = 테마 sm · 생성 시트 · Canvas 손잡이 lg 6 — 원복 RED 2) · `componentRulesTable.static` (radius `4px` 리터럴 0). live (Chrome, `d3-theme-radius-sm-live.mjs` 4/4): 놓은 EventCalendar · Gantt · Resizable (grip) 의 실제 record 로 Canvas shape 함수 (`eventCalendarShapes` · `tableTimelineShapes` 의 작업 막대 · `catalogResizableHandleShapes`) 와 Preview 계산값을 잼 — 기본 테마에서 모두 4, 테마 Radius lg 에서 Canvas 6 · Preview 6px, 페이지 오류 0 (`tableTimelineShapes.ts` 만 되돌리면 Gantt 막대가 FAIL).

## [좁은 Canvas 의 가로 SelectBox · Link hover 밑줄 · Toast 닫기 · Tag 지우기 버튼을 S2 로] - 2026-12-06

### Fixed

- **좁은 그룹의 가로 SelectBox 가 Canvas 에서도 그룹 안에 선다** (D3 미뤄 둔 항목): 폭 300 그룹에서 Canvas 만 상자가 368 로 넘쳤다 (Preview 는 300).
  - **Why**: S2 의 화면 상한 `min(100%, …)` 를 Canvas 입력에서 지우고 있었다 — 엔진의 grid 트랙 파서가 `minmax()` 를 모든 쉼표에서 나누고 안의 `min()` 을 읽지 못한다고 보고 우회했다. 엔진 (`grid.rs` `parse_minmax` · `parse_single_track_value`) 이 최상위 쉼표로 나누고 `min()` · `max()` · `clamp()` · `calc()` 를 컨테이너 기준으로 푼다 (크기의 `min()` 은 원래 풀었다). 그래서 Canvas 입력이 상한을 그대로 둔다 (`engineLength.ts` · `rulePartRules.ts` 최대 폭 · `validation.ts` 의 `min(<px|%>, <px|%>)`). 트랙 파서는 컨테이너만 알므로 px · % · 숫자로 된 식만 풀고, `vw` · `em` 같은 단위가 든 식은 전처럼 둔다 (기본 1920 화면으로 잘못 풀지 않게 — Codex 종료 리뷰).

### Changed

- **Link hover 밑줄이 S2 처럼 기본 두께 · 위치다** (D3 4단계 근거 미확인 항목 — S2 `Link.tsx` 는 `textDecoration` 만): 전에는 hover 에서 두께 2px (공용 `Link.css`, 생성 블록은 1.5px) · 글자에서 4px 아래로 밑줄이 옮겨 갔다.
- **Toast 닫기 버튼의 hover · 누름 바탕이 S2 `CloseButton` static 색 `transparent-overlay-200` (흰색 14%) 이고 keyboard focus 에도 그린다** (전 흰색 10%, hover · 누름만).
- **Tag 지우기 버튼의 focus 테두리가 S2 `ClearButton` 처럼 안쪽 4px 이다** (전 바깥 2px — 규칙의 `-1px` 은 옛 공용 컴포넌트의 class 에 걸려 catalog Tag 의 `Button[slot=remove]` 에 닿지 않았다).
  - 테스트: engine `test_minmax_css_function_arguments` · `selectBoxGroupS2` 「300 wide group」 · `deviceTrackCss` · `componentRulesTable.static` 「Toast 닫기」 · 「Tag 지우기」 · 「Link hover」 (원복 RED 각 1). live (Chrome, Compare Mode, `d3-deferred-live.mjs`): 폭 300 그룹 Canvas · Preview 상자 300 · Link hover 두께 auto · Toast 시트 규칙 · Tag 지우기 버튼 keyboard focus outline −4px — 6/6.
- **S2 와 다르지만 고치지 않은 것**: RangeCalendar 범위 hover 색 (S2 `blue-500` · `negative-300` — 테마에 그 색 단이 없다), 날짜 segment 위아래 여백 2 (DOM 입력 상자만 커져 Canvas 와 갈린다 — 상자 모델 확인 필요), Table 상자 최소 높이 40 (S2 0 — 높이 400 인 원본에서는 보이지 않고, 공용 `Table.css` 는 Gantt 작업 영역).

## [SearchField 지우기 버튼 원 · 가로 그룹 줄바꿈 · 배지 줄 높이를 S2 로] - 2026-12-06

### Changed

- **SearchField 의 지우기 버튼이 모든 크기에서 원이다** (D3 작은 값 차이 — S2 `ClearButton.tsx` `borderRadius: 'full'`): 전에는 다른 field 버튼처럼 크기 모서리 (7 · 8 · 9 · 10) 였다. 파생 `fieldButton` 이 SearchField 의 버튼에서 `full` 이고 (`presence.ts` `FIELD_BUTTON_FULL_OWNERS`), Button 규칙의 `[data-field-button="full"]` 블록이 Canvas · Preview 에 같은 `{radius.full}` 을 준다.
- **가로 CheckboxGroup · RadioGroup 이 좁으면 항목을 다음 줄로 넘긴다** (S2 `CheckboxGroup.tsx` · `RadioGroup.tsx` 가로 `flexWrap: 'wrap'`): 줄 사이는 세로 항목 간격 (`--field-gap` — control 높이 − 항목 글자 줄, M 14 · 터치 18), 항목 사이는 16 그대로. 전에는 한 줄로 넘쳤다. Canvas 는 그룹 규칙의 같은 블록을 읽는다 (`rulePartRules.ts` `itemsWrapperPartRules` — `flexWrap` · 행 · 열 간격 따로).
- **ActionButton 개수 배지의 줄 높이가 터치에서도 배지 높이다** (S2 `NotificationBadge` `lineHeight` = 높이): Preview inline 줄 높이가 데스크톱 글자의 비율 (S `12 / 11`) · 데스크톱에서만 같은 글자 줄 변수 (XL) 여서 터치 배지 (15 · 22.5) 와 1px 미만 어긋났다. 이제 배지 높이와 같은 기기 식을 쓴다 (`actionBadge.ts` `catalogActionBadgeLineCss`). Styles 에서 적은 줄 높이는 규칙 값과 같은 숫자여도 그대로 둔다 (`catalogHasExplicitVisual` — Codex 종료 리뷰).
- **Styles 에 적은 줄 높이 비율이 토큰 비율과 같아도 터치에서 그 비율이다** (모든 컴포넌트): 전에는 Preview 가 글자 크기 토큰과 같은 비율의 줄 높이를 그 토큰의 터치 줄 변수로 바꿔, 작성한 비율 대신 토큰의 터치 줄을 썼다 (M 14px 글자 · 비율 18/14 → 터치 22 대신 17 × 18/14 = 21.86 이어야 함).
  - **Why**: `catalogDeviceTypographyCss` 가 값만 비교해 토큰에서 온 줄과 작성한 줄을 가르지 않았다. 이제 문서가 기록한 줄 (`catalogHasExplicitVisualAt` — 기본 층과 지금 breakpoint 가 거치는 tablet · mobile 층, 원본 template 은 줄 높이를 적지 않는다) 은 그대로 둔다 — Styles 에서 고른 줄 높이 **토큰**은 그 토큰의 것이라 규칙의 줄처럼 터치 변수를 따른다 (`keepLine` — `deviceTypography.ts` · `domBinding.runtime.ts` 두 경로, control 여백 식도 같은 줄). 규칙의 줄은 전처럼 터치 변수 (Codex 종료 리뷰).
  - 테스트: `s2ButtonPill` 「SearchField's clear button … circle」 · `adr251ItemsNode` 「horizontal in 60px wraps」 (가로 · 라벨 옆 L · XL 은 폭 300 에서도 넘김) · `actionButtonAvatarBadge` 「badge's line is its height」 · 「a line the Styles panel wrote stays」 · 「a written line ratio equal to the token's stays」 · `componentRulesTable.static` (원복 RED 4 · 8 · 3 · 1 · 3). live (Chrome, Compare Mode, `d3-small-delta-live.mjs`): 지우기 버튼 Canvas 9999 = Preview 32 × 28 원, 두 그룹 폭 80 에서 둘째 항목 다음 줄 · 줄 사이 14 (Canvas = Preview) · 터치 18, 배지 S · M · L · XL 줄 높이 = 높이 (데스크톱 12 · 14 · 16 · 18, 터치 15 · 16 · 20 · 22.5), ActionButton 글자에 적은 비율 1.2857 이 터치 17px 에서 줄 21.86 · mobile 층에만 적은 비율이 mobile Preview 에서 그 비율 · 적은 `text-sm` 줄 토큰이 터치에서 22 — 12/12.

## [SelectBox · LabeledValue · ActionButton 배지 치수가 터치 배율을 따름] - 2026-12-06

### Changed

- **SelectBox 의 크기 (세로 170 정사각 · 최소 144, 가로 폭 368 · 최소 188 · 80 · 최대 480 · 240) 와 SelectBoxGroup 의 격자 칸 폭, LabeledValue 의 값 기본 폭 (S 192 · M 208 · L 224 · XL 240), ActionButton 개수 배지 (높이 S 12 · M 글자 줄 · L 16 · XL 18, 모서리 = 높이 / 2, 두 자리 여백) 가 터치 기기에서 S2 처럼 × 1.25 로 커진다** (D3 3단계 — 고정 px → S2 배율 형, 3단계 마지막 묶음): 데스크톱 값은 그대로. 안쪽 여백 (S2 간격 단계) 은 그대로. 가로 SelectBox 와 그 격자 칸은 S2 처럼 `min(100%, …)` 로 좁은 화면을 넘지 않고, 배지 자리 (버튼 · 아이콘 줄 · 배지 높이의 식) 도 터치 버튼 · 배지를 따라간다 (Codex 종료 리뷰).
  - **Why**: S2 `SelectBoxGroup.tsx` 의 크기 · `--select-box-group-width`, `fieldInput()` 의 `--defaultWidth`, `NotificationBadge.tsx` 높이는 sizing 숫자인데 px 고정값으로 적혀 있었다.
  - 값은 `scaledLengthRef` · 배지는 `badgeLength` (`selectionComposites.ts` · `componentRulesTable.ts` · `actionBadge.ts`). 문자열 안의 길이 ref (격자 칸 `minmax(<ref>, <ref>)`) · `contain-intrinsic-width` 의 ref 는 엔진이 읽는 데스크톱 px 로 바꾸고 (`rulePartRules.ts` · `ruleDefinition.ts`), DOM 이 방향별 블록의 격자 칸을 inline 으로 쓸 때는 규칙의 기기 식으로 (`deviceTypography.ts` `catalogDeviceTrackCss` — 없으면 터치에서 상자 212.5 가 칸 170 을 넘쳤다), 배지 모서리는 부품 반지름의 길이 ref 를 DOM 이 기기 식으로 쓴다 (`catalogDeviceControlCss`). 배지 자리는 길이 ref 식 하나 (`actionBadge.ts` `badgeLayoutRefs`) 를 엔진은 px 로 (HEAD 와 같은 값), DOM 은 기기 식으로. 엔진이 못 읽는 S2 화면 상한 `min(100%, …)` 은 엔진에 데스크톱 px 로 (`engineLength.ts`), 작성한 격자 · 최대 크기는 기기 식으로 바꾸지 않는다. Styles 에서 쓴 최대 폭 · 높이 (`sizing` px) 가 규칙의 최대값을 이긴다 — 전에는 Canvas 엔진 입력 (`containerTracks`) 과 Preview inline 모두 규칙 값이 먼저라 가로 SelectBox · ActionBar 에서 무시됐다. 작성 layout 값 (breakpoint 의 `60%` 처럼 px 가 아닌 값) 은 그보다 먼저다 (Codex 종료 리뷰 두 번, 원복 RED 3).
  - 테스트: `deviceTrackCss` · `actionButtonAvatarBadge` 「배지 모서리 = 기기 식」 · 라이브러리 (격자 칸 · 기본 폭) — 다섯 변경 각각 원복 RED. `g3SheetCanvasSameValue` · `CSSGenerator.compositionPaint` (시트 식). Canvas 대조 (HEAD 판 ↔ 지금, SelectBox · SelectBoxGroup · LabeledValue · ActionButton · Badge 등 902 record) 차이 0. live (Chrome, `d3-scaled-selectbox-badge-live.mjs`): 데스크톱 Canvas = Preview, 터치 SelectBox 212.5 · 460 · 칸 212.5 · 460, 값 폭 240 ~ 300, 배지 15 · 16 · 20 · 22.5 와 모서리 = 높이 / 2, 배지 중심 = S2 자리, 폭 360 화면 터치에서 가로 SelectBox 가 화면 안 (17/17). 수정 셋 (배지 자리 · 작성값 건너뛰기 · 100% 상한) 도 각각 원복 RED.

## [Gantt · Calendar 속성 — 놓은 날이 Start date, 「Unavailable dates」 라벨 통일, 「+ Date」 · 「+ Period」] - 2026-12-06

### Changed

- **팔레트에서 page 에 놓은 Gantt 의 Start date 가 놓은 날 (로컬 날짜) 이다** (사용자 「start date 값: 컴퍼넌트를 page에 등록하는 날로 변경」): 종전에는 원본의 고정일 (2026-11-23).
  - 표본 작업 행의 날짜도 같은 날수만큼 옮겨 첫 화면에 막대가 보인다 (원본이 지금 보이는 Start date — `readDefinitionProp`, 없으면 `ganttOrigins.ts` `GANTT_SAMPLE_START` — 에서 놓은 날까지, 같은 삽입 명령 안 · Undo 한 번). Library 잠금을 푼 동안 놓은 Gantt 도 같다 (아래 「잠금 해제 중 놓은 컴포넌트」). **Why**: Start date 만 오늘로 바꾸면 표본 작업 (11-23 ~ 28) 이 첫 주 밖이라 빈 일정이 보였다 (Codex 종료 리뷰).
  - 팔레트 삽입만 읽는다 (`paletteInsert.ts` `catalogPlacementProps` · `catalogPlacementCommand`) — Library 표본 · Code 보기의 `<Gantt />` 는 원본의 고정일 그대로 (날마다 바뀌지 않게).
- **Gantt 의 「Non-working days」 를 Calendar 와 같은 「Unavailable dates」 로** (사용자 「label 통일해야하지않나」): 같은 값 · 같은 필드 (`UNAVAILABLE_DATES_PROP`) 라 라벨도 같게 — Parts 목록의 같은 항목 (`ganttLabels.ts` `weekends`) 도 「Unavailable dates」 · 「고를 수 없는 날짜 표시」.
- **「Unavailable dates」 의 추가 버튼이 「+ Date」 · 「+ Period」** (사용자 「"Add" 텍스트 제거」 — Gantt · Calendar 같은 필드): 보이는 글자에서 「Add」 를 빼고 접근 이름은 「Add date」 · 「Add period」 그대로 (`UnavailableDatesField.tsx`).
  - 테스트: `phase4ePalette` 「a Gantt starts at the day it is placed」 (Start date · 표본 첫날 = 놓은 날 · 기간 5 일 유지) · 「… placed while the Library is unlocked still starts at the placed day」 · `ganttNonWorkingDays` (Gantt 라벨 = Calendar 라벨) · `UnavailableDatesField` (버튼 글자) — 각각 원복 RED. live (Chrome, 새 검증 프로젝트): 놓은 Gantt 의 Start date 12/06/2026 · 첫 화면에 표본 막대 (Project brief 12/6 ~), Gantt · Calendar 모두 「Unavailable dates」 · 「+ Date」 · 「+ Period」.
- **Gantt 본문 층의 고정 행 규칙이 고정 행이 있는 표에만 `:has()` 를 건다** (ADR-315 Phase 7 게이트 `tablePinnedHasScope`): `Table.css` 의 행 상자 규칙을 `[data-pinned-rows]` 로 나눴다 — 동작 무변경 (Preview: 행 상자 `z-index: auto` · `contain: size style` 유지).

## [Modal · Sheet 폭 · Menu 팝오버 · ActionBar 최대 폭이 터치 배율을 따름] - 2026-12-06

### Changed

- **Modal 의 크기별 폭 (S 400 · M 480 · L 640 · XL 960) · Sheet 폭 480 · Menu 와 하위 메뉴 팝오버의 최대 폭 320 · ActionBar 최대 폭 960 이 터치 기기에서 S2 처럼 × 1.25 로 커진다** (D3 3단계 — 고정 px → S2 배율 형): 데스크톱 값은 그대로. Menu 팝오버는 S2 Popover 처럼 화면 폭 − 24 도 넘지 않는다 (좁은 휴대폰에서 화면 밖으로 나가지 않게 — Codex 종료 리뷰). 목록 팝오버의 최대 높이 300 은 S2 값이 아니라 그대로 둔다.
  - **Why**: S2 `Modal.tsx` `width` · `menu` `maxWidth: { isPopover: 320 }` · `actionBarStyles` `maxWidth: 960` 은 sizing 숫자인데 px 고정값으로 적혀 있었다.
  - 값은 `scaledLengthRef` (`componentRulesTable.ts` · `selectionComposites.ts`). 정의 layout 의 최대 크기에 온 길이 ref 는 엔진이 읽는 데스크톱 px 로 바꾸고 (`ruleDefinition.ts` `typedCanvasBox`) 생성 시트가 기기 식을 쓴다. 목록 안 ActionBar 의 DOM 최대 폭도 기기 식 (`actionBarContainer.ts` `CATALOG_ACTION_BAR_MAX_WIDTH_CSS`).
  - 테스트: `codeCatalogLibrary` 「ActionBar 최대 폭 = 데스크톱 px」 · `s2D3ActionBar` (목록 안 막대의 DOM 최대 폭 — 각각 원복 RED) · `s2Sheet` (시트 식). Canvas 대조 (HEAD 판 ↔ 지금, ActionBar · Modal · Sheet · Menu · Dialog · Popover · CardView · Table · Tree 등 3,420 record) 차이 0. live (Chrome, `d3-scaled-overlay-live.mjs`): 데스크톱 = 종전 값, 터치 Modal 500 · 600 · 800 · 1200 · Sheet 600 · 팝오버 최대 400 · ActionBar 최대 1200, Canvas 데스크톱 숫자, 연 Dialog 에 inline px 폭 없음 (8/8) · 폭 360 화면 터치에서 팝오버 최대 336 (9/9).

## [Card — 폭 · ProductCard 썸네일이 터치 배율을 따름] - 2026-12-06

### Changed

- **Card 의 크기별 폭 (XS 112 · S 192 · M 240 · L 320 · XL 400) 과 ProductCard 썸네일 (24 · 36 · 40 · 44 · 56) 이 터치 기기에서 S2 처럼 × 1.25 로 커지고, 썸네일이 미리보기 위로 올라오는 길이도 커진 썸네일의 절반이다** (D3 3단계 — 고정 px → S2 배율 형): 데스크톱 값은 그대로. 안쪽 여백 (S2 간격 단계) 은 그대로.
  - **Why**: S2 `Card.tsx` 의 `width` · 썸네일 `size` 는 sizing 숫자 (터치 × `--s2-scale`) 인데 px 고정값으로 적혀 있었다.
  - 값은 `scaledLengthRef` (`componentRulesTable.ts`). 겹침 (S2 `calc(self(height) / -2)`) 은 썸네일 높이의 길이 ref 를 같이 넘겨 (`presence.ts` `_cardOverlapRef`) DOM 이 기기 변수 위의 식으로 쓰고 (`domBinding.runtime.ts`), 엔진 입력은 데스크톱 숫자 그대로.
  - 테스트: `s2CardPresets` (ProductCard 겹침 — presence · DOM 각각 원복 RED). Canvas 대조 (HEAD 판 ↔ 지금, Card · CardView · CardPreview · Image · Avatar · Content · Footer 1,041 record) 차이 0. live (Chrome, `d3-scaled-card-live.mjs`): 5 크기 모두 데스크톱 Canvas = Preview, 터치에서 폭 · 썸네일 × 1.25 · 겹침 = 썸네일 / 2 (11/11).

## [Gantt — 오늘 선 · 격자를 표 본문이 한 번 그림, ReUI 처럼 옅어지는 오늘 선과 머리글 점] - 2026-12-06

### Changed

- **본문의 오늘 선과 격자 (주말 음영 · 눈금) 를 행마다 그리지 않고 표 본문 상자가 한 번 그린다** (사용자 「role="presentation" dom 요소에 ::after 로 세로 라인을 그리게 되면 1개로 전체 높이 만큼 그릴수있지않을까?」 · ReUI Gantt 의 `gantt-timeline-backdrop` 확인).
  - **Why**: 오늘 선 · 격자가 행의 칸 배경이었고, 행 사이 1px 를 메우는 띠가 보이는 행마다 하나씩 있었다.
  - RAC Table 의 본문 상자 (가상 스크롤의 내용 — 모든 행 높이의 합, 「더 보기」 · 「페이지」 는 `tbody`) 의 `::after` 한 층이 오늘 선 (맨 위) 과 격자를 시간축 상자 안에 그린다 (`Table.css` `[data-gantt-body]`). 값은 머리글의 시간축이 Table 의 CSS 변수로 준다 — 축의 상자 (측정한 왼쪽 끝 · 폭 — Task 열을 끄는 동안 매 프레임, 뒤에 Start · End 열이 보여도 축 안) · 층 (`tableTimelineColumn.components.tsx` `useGanttBodyLayers`). 행 사이 띠 (`data-gantt-line-reach`) 와 칸 배경은 없어졌다 — 행마다의 장식 요소 0 개. 빗금은 본문 위에서부터 끊김 없이 이어진다.
  - 층은 행의 칠 (줄무늬 · hover · 선택 · `both` 의 행 선) 위, 칸 (막대 · 연결선 · 묶음 행의 칸 선) 과 고정 Task 칸 아래다 — ReUI 와 같은 순서, Canvas (칸이 행 다음에 그린다) 와 같은 결과. 그러려고 Gantt 본문의 가상 행 상자는 쌓임 맥락을 만들지 않는다 (RAC 행 상자의 `z-index: 0` · layout containment 와 Row 의 `transform` 을 Gantt 본문에서만 해제 — size containment 는 남김, 고정한 행은 제외 — 스크롤되는 행과 그 행들의 고정 칸 위에 남는다). 시간축 칸과 그 상자는 바탕을 칠하지 않는다 (고정 열이 있는 표는 모든 상자가 행 바탕을 이어받는다 — 줄무늬가 층을 덮었다, Codex 종료 리뷰). Canvas 는 칸마다 같은 선의 자기 구간을 행 선 픽셀까지 그린다 (본문 안 위치 · 높이 — `canvasBinding.ts` `ganttBodyPlace`, 빗금 무늬도 본문 위에서부터).
- **오늘 선이 위에서 아래로 옅어지고 (accent 80 % → 45 % → 15 %), 머리글 아래에 6px 점이 선다** (사용자 「ReUI 의 색 처리는 가져와 (우리는 accent 컬러로)」 · 「머리글에는 따로 6px 점도 추가」). 값은 `rule/tableTimeline.ts` `GANTT_TODAY` 하나를 두 consumer 가 읽는다. 머리글의 선은 그대로 진하다.
- **Gantt 행의 hover · pressed 바탕이 반투명** (사용자 「Gantt 행 배경 반투명」): S2 `TableView.tsx` `rowBackgroundColor` 의 `colorMix(gray-25, gray-900, 7 · 10)` 을 덧칠 그대로 (`componentRulesTable.ts` `GANTT_ROW_STATE`) — 바탕 위에서는 S2 와 같은 색. 선택 행은 Table 의 accent 그대로 (Canvas 의 Row 규칙이 같은 색).
  - 테스트: `adr323GanttTable` 「오늘 선 · 격자는 표 본문 상자가 한 번 그리고, 행에는 요소도 배경도 없다」 (본문 상자가 하나인지 — RAC 구조가 바뀌면 실패) · G3 「표 본문 상자가 오늘 선 · 격자를 …」 (`Table.css` — 축 상자 · 층 순서 · 행 상자의 쌓임 해제 (고정 행 제외) · 고정 열 표의 줄무늬 행에서 시간축 칸 투명 · hover 7 % · pressed 10 % · 선택 불투명) · 「「더 보기」 · 「페이지」 의 표 (tbody) 도 …」 · G3 Gantt parity (머리글 점 · 본문 선 x · 격자 층) — 원복 RED 6 묶음. live (Chrome): Canvas · Preview 모두 옅어지는 선 · 점 · 끊김 없는 빗금, Task 열을 끄는 동안 본문 선 = 머리글 선 (457.6 → 524.7px), Preview 의 시간축 칸 → 본문 상자 사이 쌓임 맥락은 칸 상자 (z 1) 하나 · 층 z 0 · 폭 = 축 폭.
  - 옅어지는 정도는 목록 전체 높이 기준이라, Canvas (표본 행) 와 Preview (모든 행) 의 행 수가 다르면 같은 행에서 진하기가 다르다 (설계된 비대칭). 고정한 행 (`data-pinned-row`) 은 스크롤되는 행 · 층 위에 남아 그 행에서는 층을 덮는다.

## [Disclosure — 제목 행 높이 · 여백이 터치 배율을 따름] - 2026-12-05

### Changed

- **Disclosure 제목 행 (trigger) 의 높이 · 좌우 여백 · 위아래 여백 · 아이콘 간격이 터치 기기에서 S2 처럼 × 1.25 로 커진다** (D3 3단계 — 고정 px → S2 배율 형): 데스크톱 값은 그대로 (S 24 · M 32 · L 40 · XL 48, compact · spacious 포함).
  - **Why**: 크기 × 밀도별 높이 (S2 `minHeight` — sizing 숫자) 와 그 높이에서 나오는 여백 (`minHeight × 3/8 − 1px` · `centerPadding()` = (높이 − 제목 줄) / 2) 이 px 고정값으로 적혀 있었다.
  - 값은 S2 식 그대로의 길이 ref (`componentRulesTable.ts` `disclosureTriggerVariables`) — 생성 CSS 는 기기 변수 위의 식, Canvas 는 데스크톱 숫자. 부품 규칙의 `padding` 축약형도 칸마다 길이 ref 를 유지하고 (`rulePartRules.ts`), 라이브러리가 부품의 위아래 여백 ref 를 토큰 값으로 받는다 (`codeCatalogLibrary.ts`).
  - 테스트: `codeCatalogLibrary` 「Disclosure trigger 의 높이 기준 여백은 토큰 값」 (축약형 · 라이브러리 각각 원복 RED) · `disclosureQuietDensity` (크기 × 밀도 9 · 시트 식). Canvas 대조 (HEAD 판 ↔ 지금, 전체 컴포넌트 30,512 record) 차이 0. live (Chrome, `d3-scaled-disclosure-live.mjs`): 4 크기 × 3 밀도 모두 데스크톱 Canvas = Preview, 터치에서 높이 · 여백 · 간격 = S2 식 × 1.25 (13/13).

## [Gantt — 루트의 Size · Density 가 툴바와 표에 닿음] - 2026-12-05

### Fixed

- **Gantt 를 고르고 Size · Density 를 바꿔도 툴바 버튼 · Time scale Select · 표가 그대로이던 것** (Canvas · Preview 둘 다 M · regular).
  - **Why**: ADR-334 는 「size · density — 루트의 값이 툴바와 표로 내려간다」 로 정했지만 연결이 없었다. 크기 전달은 가까운 구조 부모를 owner 로 찾는데, 놓인 Gantt 는 원본 instance 라 그 context 가 접혀 있어 걸음에서 빠졌다.
  - 루트에 **적은** Size · Density 만 툴바 (와 그 안 버튼 · Select) 의 Size · Density, 표의 Density 가 된다 (`resolver.ts` `ganttWrittenProp` — 놓인 노드 · 분리한 Gantt · 컴포넌트 instance · 컴포넌트 원본 (분리한 Gantt 로 만든 것 포함) 의 작성 키, Library 원본의 기본값은 세지 않는다). 적지 않으면 툴바 자기 값 그대로. Size 는 표 글자를 바꾸지 않는다 (S2 Table 에 크기 축이 없다).
  - 루트가 정한 동안 Design 패널의 툴바 · 표에는 그 칸이 나오지 않는다 (`ownerDecidedProps.ts` — record 의 내부 값 `catalogGanttDecided`, DOM 속성으로 나가지 않음).
  - 테스트: `adr323GanttTable` 「Gantt 루트에 적은 Size · Density …」 · 「분리한 Gantt 에 적은 Size · Density 도 …」 (Codex 종료 리뷰) · 「컴포넌트로 만든 Gantt 의 instance 에 적은 Size 도 툴바에 닿는다」 (원복 RED — resolver · template 경로 · 패널 각각) · G3 Gantt parity 9. live (Chrome): 루트 XL · compact → Canvas 툴바 record XL · compact · ActionButton 6 개 XL, Preview 툴바 버튼 7 개 48px · 18px · `data-density=compact` · 새 속성 0 · 콘솔 경고 0, 툴바 선택 시 Size · Density 칸 없음 → 루트 값 지우면 다시 나옴.
  - 남은 차이 (이번 변경 전부터): compact 표의 행 높이가 Canvas 33 · Preview 41 — 표에 직접 compact 를 적어도 같다.

## [Gantt — 머리글 둘째 줄 칸은 보기 끝에서도 단위 폭 그대로] - 2026-12-05

### Changed

- **머리글 둘째 줄 (day · time) 의 처음 · 마지막 칸이 보기 끝에 걸려도 다른 칸과 같은 폭이고, 보기 끝에서 잘린다** (사용자 「헤더 두번째줄 칸 day, time 표시되는 셀 left, right 마지막 셀 width 가 다른 셀처럼 고정으로 하면 어떨까」 → 「시작해」 — ReUI Gantt 와 같다): 전에는 보이는 부분만큼 좁아져 글자가 짧은 형태 (`25`) 로 바뀌거나 사라졌다. 이제 글자는 칸 전체의 가운데에 있고 가로로 옮기면 칸과 함께 밀려 나간다. 첫째 줄 (주 · 월) 과 세로 눈금선 · 음영은 그대로.
  - **Why**: 축이 모든 눈금을 보기 (0 ~ 1) 로 잘라 냈다 — 글자 상자도 잘린 폭이었다.
  - 눈금에 칸 전체 범위 (`tick.cell` — `tableTimelineDates.ts`) 를 더하고 글자 상자만 그것을 쓴다. DOM 은 칸이 넘치는 부분을 시간축 영역이 자르고 (보기 시작에 걸린 칸의 선은 줄의 inset 그림자), Canvas 는 그 줄의 글자를 칸 상자로 자르는 `container` (`clip`) 안에 둔다 — `container` 도형의 `clip` 을 렌더 변환이 읽는다 (`specShapeConverter.ts`, 전에는 무시).
  - 테스트: `ganttScheduleTracks` 「보기 끝에 걸린 둘째 줄 칸은 단위 폭 그대로」 · `specShapeConverter.containerClip` (각 원복 RED) · G3 Gantt parity 9. live (Chrome): Preview 를 가로로 밀어 처음 · 마지막 칸이 잘린 상태에서 칸 8 개 모두 228px, Canvas (Initial zoom 0.75 로 잠시 바꿔 끝 칸을 자른 뒤 되돌림) 의 끝 칸이 Gantt 경계에서 잘림.

## [Gantt — 오늘 선을 행마다의 요소 대신 칸 배경의 한 층으로] - 2026-12-05

### Fixed

- **오늘 선이 행마다 요소 하나씩 생기고, 행 사이 1px 에서 끊겨 흰 점처럼 보이던 것** (사용자 「day line 이 셀마다 생성하는것은 비효율 적이지 않나? task가 늘어날수록 day line 늘어나며 grid lines:vertical 일때도 … 가운데 흰 dot 처럼 보이게 된다」): 이제 본문 칸의 오늘 선은 칸 배경의 맨 위 층이다 (주말 · 눈금과 같은 방식 — 행이 늘어도 요소가 늘지 않는다). 머리글의 오늘 선 요소 하나만 남는다.
  - **Why**: 오늘 선은 행의 칸마다 그리는 `span` 이었고 칸 상자 안에서 끝났다 — 행 사이 1px (보이지 않는 행 선 자리) 에는 그려지지 않았다.
  - 행 사이 1px 띠 (`[data-gantt-line-reach]`) 가 오늘 선을 건네준다: `vertical` · `none` 은 칸 배경 전체, `both` 는 오늘 선만 (`ganttTodayBackground` — 나머지 행 선은 보인다). Canvas 는 본문 칸의 오늘 선이 아래 1px 까지, 그리고 눈금 · 묶음 행의 선 위, 의존선과 막대 아래 (DOM 의 배경 층이 칸의 요소 아래이고 띠가 행 선 위인 것과 같은 순서 — Codex 종료 리뷰 두 번) (`tableTimelineShapes.ts`).
  - 위치: `runtime/ganttTrackBackground.ts` · `tableTimelineColumn.components.tsx` · builder `tableTimelineShapes.ts`.
  - 테스트: `adr323GanttTable` 「오늘 선은 칸 배경의 한 층이고, 행 사이 1px 를 건너 한 줄로 이어진다」 (세 값 × 요소 수 · 배경 층 · 띠 · Canvas 높이 — 원복 RED) · 「묶음 Gantt 의 Canvas 묶음 행」 (오늘 선이 칸의 행 선 위 — 원복 RED) · G3 Gantt parity 9 (본문 칸은 배경 층 위치 · 의존선보다 아래인 순서로 대조 — 원복 RED). live (Chrome Publish, 7행): 오늘 선 요소 1 (머리글) · 배경 층 7 · 띠 7, 화면에서 한 줄.

## [Gantt — 오늘 선을 하루 안의 지금 시각 자리에] - 2026-12-05

### Changed

- **Week · Month · Quarter 보기에서도 오늘 선이 그날 칸 안의 현재 시각 자리에 선다** (사용자 「reui.io/components/gantt 처럼 today 를 하루 범위내 시간 계산해서 위치를 표시」): 전에는 Day 보기만 현재 시각이고 나머지는 그날 0시 (칸 왼쪽 끝) 였다.
  - **Why**: 오늘 선 자리를 보기 단위로 갈라 하루 단위 보기는 날의 시작을 썼다 — ReUI Gantt 는 모든 보기에서 지금 시각이다.
  - 위치: `tableTimelineScene.ts` — 오늘 선 = 축 위의 지금 시각, 장면 캐시는 모든 보기에서 분 단위 (`Laid.minute`). Canvas · DOM 이 같은 장면 값을 그린다.
  - 테스트: `ganttScheduleTracks` 「오늘 선은 모든 보기에서 하루 안의 지금 시각 자리다」 (Week · Month, 원복 RED) · G3 Gantt parity 9. live (Chrome Publish, 19:32): 오늘 선이 12/5 칸의 0.814 자리 (지금 시각 비율 0.814).

## [Table — 열 크기 조절 중 커서가 머리글 위에서 기본으로 돌아가던 것] - 2026-12-05

### Fixed

- **Gantt Task 열 (와 모든 Table 열) 경계를 끄는 중 포인터가 손잡이를 벗어나 머리글 줄 위로 가면 커서가 기본으로 돌아갔다가 손잡이가 따라오면 좌우 커서로 바뀌던 것** (사용자 보고, Preview · Publish).
  - **Why**: RAC `ColumnResizer` 는 마우스로 끄는 동안 화면 전체를 덮는 커서 막 (`body` 의 고정 `div`) 을 띄우는데 z-index 가 없어, z-index 가 있는 고정 머리글 칸이 그 위에 섰다 — 머리글 줄에서는 칸의 커서 (auto) 가 보였다.
  - 그 막을 맨 위에 둔다 (`Table.css` — `body > [data-testid="cursor-overlay"]`).
  - 테스트: `columnResizerCursorOverlay.static.test.ts` (원복 RED). live (Chrome Publish): 끄는 중 머리글 · 본문 · 표 바깥 다섯 점 모두 맨 위가 커서 막 (`col-resize`) — 전에는 머리글 줄 두 점이 칸 (`auto` · `default`).

## [catalog — Tab · SideNav 치수가 터치 기기에서 S2 처럼 1.25 배] - 2026-12-05

### Changed

- **Tab 과 SideNav 의 S2 sizing 값이 터치 기기에서 1.25 배로 커진다** (D3 3단계 — 고정 px → S2 배율 형 `scaled`). 데스크톱 값은 그대로다.
  - Tab: 높이 48 · compact 32, 세로 최소 높이 48 · 32, 아이콘만 있는 탭의 좌우 여백 6.
  - SideNav: 최소 폭 160 · 들여쓰기 16 · 행 최소 높이 32 · 행 첫 칸 12 · 현재 표시 막대 2 × 18 · 펼침 버튼 32 · 접힌 패널 폭 42 · 헤더 시작 여백 6.
  - **Why**: S2 는 sizing 숫자를 `--s2-scale` (터치 1.25) 로 키우는데 rule 이 px 를 적어 터치에서 S2 보다 작았다. S2 spacing (행 사이 6 · 끝 여백 4 · 헤더 아래 8) 은 고정 값이라 그대로 둔다.
  - 배율 형이 정의의 상자 값까지 닿게 했다 (사용자 결정 「정의 layout 이 배율 형을 받게 확장」): rule 상자의 `{length.…}` 를 정의 visual 의 토큰으로 옮기고 (`typedCanvasBox`), manual 조건 규칙 visual 도 같게 (`ruleDefinition.ts`), 생성 CSS 의 사용자 정의 속성 (`--indent`) 도 식으로 (`CSSGenerator`), Canvas 의 SideNav 배치 (`runtime/sideNav.ts`) 는 데스크톱 숫자로 읽는다.
  - 테스트: `componentRulesTable.static.test.ts` · `d3S2Alignment` · `codeCatalogLibrary.test.ts` 「manual 조건의 S2 sizing 숫자는 토큰 값」 · `adr300SideNav.test.ts` 「Canvas 현재 경로 막대 2 × 18」 (원복 RED — px 로 읽으면 0 이 돼 막대가 사라졌다, Codex 종료 리뷰). Canvas 대조 (Tab 133 · SideNav 727 record, 데스크톱) 차이 0. live (`d3-scaled-step3-live.mjs`, Compare Mode — Preview 뿌리 `data-catalog-touch`): Tab 다섯 경우 · SideNav 최소 폭 · 헤더 · 행 높이 · 행 시작 · 들여쓴 행 · 접힌 폭이 데스크톱 그대로 (Canvas = Preview) · 터치 × 1.25, 현재 경로 막대 Canvas = DOM 2 × 18 — 11/11.

## [catalog — Slider 굵은 트랙 · 끌기 손잡이 모서리가 테마 Radius 를 따름] - 2026-12-05

### Changed

- **Slider 굵은 트랙 (막대 · 채움) 과 GridList · Table 끌기 손잡이의 focus 모서리가 테마 Radius 배율을 따른다** (S2 `'sm'` — 기본 4, Large 6 · Extra large 8). 전에는 어느 테마에서도 4px 고정이었다.
  - **Why**: S2 (`Slider.tsx` `thick: 'sm'` · `dnd-utils.tsx` `dragButton` `borderRadius: 'sm'`) 는 radius 단계인데 rule 과 DOM inline 이 px 를 적었다.
  - SegmentedControl 선택 표시 테두리 (S2 `borderWidth: 2`) 는 테마 테두리 축 `{border.width.thick}` 으로 — Canvas part 와 DOM 이 같은 이름을 읽는다 (기본 값 2 그대로).
  - S2 에 없는 컴포넌트의 4px (ResizableHandle grip · EventCalendar 일정 칩) 은 그대로 — 일정 칩은 Gantt 막대와 같은 모양이라 함께 정한다.
  - 테스트: `componentRulesTable.static.test.ts` 「radius `4px` 은 S2 대응이 없는 자리뿐」 · 「SegmentedControl 선택 표시 테두리」 (원복 RED 2) · `codeCatalogLibrary.test.ts` 「part 의 테두리 폭 단계는 토큰 값」 (원복 RED — 토큰 글자 그대로면 Canvas 가 기본 1 로 그렸다). live (`d3-radius-leftover-live.mjs`, Compare Mode): Radius md · lg · xl 에서 Slider 굵은 트랙 bar · fill 4 · 6 · 8 Canvas = Preview · 끌기 손잡이 focus 4 · 6 · 8 · SegmentedControl 테두리 2 — 10/10.

## [catalog — CheckboxGroup · RadioGroup 항목 간격 · SideNav 여백 · 세로 Tab 높이를 S2 값으로] - 2026-12-05

### Changed

- **CheckboxGroup · RadioGroup 항목 사이 간격이 S2 식을 따른다** (사용자 결정 「S2 식으로」): 세로 = control 높이 − 항목 글자 줄 (S 8 · M 14 · L 20 · XL 26 — 전에는 8 · 12 · 16 · 12), 가로 = 크기와 무관하게 16 (전에는 세로와 같은 값).
  - **Why**: 값이 S2 (`CheckboxGroup.tsx` · `RadioGroup.tsx` 의 `--field-gap` = `calc(var(--field-height) - 1lh)` · `columnGap: 16`) 가 아니라 옛 spec 의 크기별 고정값이었고, XL 은 변수가 없어 M 값이 남았다. `1lh` 는 한 단계 큰 그룹 글자가 아니라 항목 (Checkbox · Radio) 글자의 줄로 둔다.
  - 값은 length ref 하나 (`{length.size.height.<S>*1/1+typography.<항목 글자>--line-height*-1/1}`) 를 Canvas (`rulePartRules` 항목 묶음) 와 생성 CSS 가 같이 읽는다 — 터치 기기 값도 같은 식.
- **SideNav 행 아이콘 뒤 간격 8 → 6 (S2 `text-to-visual`, 터치 8/17 em) · SideNavHeader 시작 여백 12 → 6 (S2 `edge-to-text` = 높이 16 × 3/8)** (사용자 결정 「작은 차이 전부 S2」). Canvas 의 행 부품 배치 (`runtime/sideNav.ts`) 가 length ref 를 읽는다.
- **세로 Tab 최소 높이 regular 48** (사용자 결정 「S2 값으로」): Canvas 는 이미 48 이었고 Preview · Publish 는 최소 높이가 없었다 (compact 32 는 그대로).
  - 테스트: `componentRulesTable.static.test.ts` 「4단계 3번 묶음」 (원복 RED 5) · builder `adr251ItemsNode` · `drawnBoxModel` · `phase4e11PreviewFollow` · `s2MenuTagGroupParts` (원복 RED 28 + 1). live (`d3-s2-delta-c-live.mjs`, Compare Mode): 두 그룹 × S · M · L · XL × 세로 · 가로 항목 간격 Canvas = Preview · SideNav 아이콘 뒤 6 · 헤더 6 · Tab 높이 가로 48 · 세로 48 · 32 — 11/11.

## [catalog — field 버튼의 크기별 모서리 · SegmentedControl 선택 표시가 테마 Radius 를 따름] - 2026-12-05

### Changed

- **NumberField 증감 · ComboBox · DatePicker · DateRangePicker 버튼의 모서리가 크기를 따른다** (사용자 결정 「작은 차이 전부 S2」 — D3 리터럴 4단계 2번 묶음): S2 `controlBorderRadius('sm')` 대로 S · M 4, L · XL 5 (× 테마 Radius 배율). 전에는 원본 template 에 적힌 M 값 4 가 모든 크기에서 이겼다.
  - 위치: 파생 `fieldButton` 이 그 field 의 버튼이면 `sm-<크기>` (`presence.ts` `FIELD_BUTTON_SM_OWNERS`) → Button 규칙 `field-button` 의 `sm-*` 블록 (`componentRulesTable.ts` `FIELD_BUTTON_SM_CORNERS`). template 3 자리 (NumberField 증감 2 · FieldButton) 의 작성 모서리를 지웠다. S2 에 XS 가 없어 XS 는 S 단 (4). field 밖에 혼자 놓인 FieldButton (Library 샘플 · 놓은 것) 도 FieldButton 원본을 접은 record 라 `sm-<크기>` — pill 이 아니다. Library 잠금을 풀어 원본이 사본 id 가 되어도 같다 (`catalogPartSource` 로 원본 id 를 비교 — Codex 종료 리뷰 두 번).
- **SegmentedControl 선택 표시 모서리가 테마 Radius 를 따른다**: 10 고정 → `{radius.lg}` (S2 `borderRadius: 'lg'`). 바깥 상자 (`{radius.md}`) 와 같이 움직인다 — Medium 은 그대로 10.
  - 위치: `rule/segmentedControl.ts` (Canvas part) · SegmentedControlItem 규칙의 DOM 블록 `var(--radius-lg)`. part rule 의 `visual.radius` 토큰을 library 가 토큰 참조로 바꾼다 (`codeCatalogLibrary.ts`).
  - 테스트: `componentRulesTable.static.test.ts` 2 · `s2ButtonPill` L · XL 5 · 혼자 놓인 FieldButton 잠금 · 해제 (원복 RED 2 + 8 + 4 + 4). Canvas 대조: 10 종류 × 변형 11 (레코드 4,951) 에서 차이는 네 field 버튼의 L · XL 4 → 5 뿐. live (Chrome): `d3-s2-delta-b-live.mjs` 15/15 (Radius Medium · Large × 크기 S ~ XL 의 버튼 3 곳, Radius 다섯 단계의 선택 표시 — Canvas = Preview, 혼자 놓은 FieldButton 이 Library 잠금 해제 앞뒤 4, Library 샘플 4), `control-radius-theme-live.mjs` 7/7 · `control-radius-panel-live.mjs` 4/4.

## [catalog — S2 와 달랐던 작은 값 · focus 표시를 S2 로] - 2026-12-05

### Changed

- **사용자 컴포넌트의 작은 값 차이를 S2 설치본 값으로 맞췄다** (사용자 결정 「작은 차이 전부 S2」 — D3 리터럴 4단계):
  - focus ring 이 accent 색이던 16곳 (Calendar 칸 · GridList · ListBoxItem · Table 의 표 · 행 · 칸 · 열 · drag 손잡이 · TagGroup · Tree 의 목록 · 항목 · drag 손잡이, drop target 테두리 포함) → focus-ring 색 · 폭 변수 (S2 `focusRing()` — drop target 의 S2 `blue-800` 은 기본 테마의 focus-ring 단).
  - Calendar 칸 focus 위치: 늘 바깥 2 → 기본 안쪽 2, 선택한 칸만 바깥 2 (S2 `Calendar.tsx:207`).
  - focus 위치: Table 루트 −1 → 바깥 2 (S2 `focusRing()`), Tree 루트 −1 → 안쪽 2 (S2 `TreeView.tsx:195` `outlineOffset: -2`).
  - Tree 항목 hover · 누름: 투명 위 글자색 8 · 12% → `gray-25` 에 `gray-900` 7% 를 섞은 색 (S2 `rowBackgroundColor` `colorMix('gray-25', 'gray-900', 7)`).
  - Card footer 간격 4 → 8 (S2 `Card.tsx:368`), DateRangePicker 대시 좌우 여백 4 → 2 (S2 `paddingX: 2`). Card 내용 간격 4 · 8 은 값 그대로 spacing 변수 이름으로.
  - 테스트: `componentRulesTable.static.test.ts` 「S2 값으로 맞춘 자리」 · focus ring 게이트 (원복 RED 6). Canvas 대조: 바꾼 15 종류 × 변형 11 레코드 5,391 에서 차이는 DateRangePicker 대시 (Canvas 폭이 DOM 과 같이 줄어듦) 뿐. live (Chrome, `d3-s2-delta-a-live.mjs`): focus 색 · 폭 · 위치, Tree hover, Card footer 8, 대시 2 (Canvas 10.59 = DOM 10.59) 8/8.

## [Gantt — 쉬는 날을 Calendar 의 「Unavailable dates」 칸으로] - 2026-12-05

### Breaking Changes

- **Gantt 의 `holidays` prop 을 없애고 `nonWorkingDays` 를 `{weekdays, dates}` 값으로 바꿨다** — 전에 글자 (`"0,6"` · `"2026-12-25, …"`) 로 저장한 Gantt 는 옮기지 않는다 (마이그레이션 코드 없음 — 그 값이 든 문서는 prop 검사에서 거절된다).

### Changed

- **Gantt Value 섹션의 「Non-working weekdays (0=Sun, 6=Sat)」 · 「Holidays (YYYY-MM-DD, comma separated)」 두 글자 칸 → 「Non-working days」 한 칸** (사용자 「value section은 calendar 의 value section과 중복 내용들이 많은데 공통화해서 사용해도 되지않나」 → 「진행」): Calendar 의 「Unavailable dates」 와 같은 값 (`CatalogUnavailableDates` — 요일 · 날짜 · 기간) 과 같은 편집기 (요일 단추 · 날짜 · 기간 추가).
  - **Why**: 두 컴포넌트가 「요일 + 날짜 목록」 을 각자 다른 모양으로 받았다 — Gantt 는 번호와 쉼표로 직접 쳐야 했다.
  - 일정 계산은 그 값 하나를 읽는다 (`tableTimelineSource.ts` `ganttNonWorkingDays` — 요일이 없으면 기본 주말). 기간은 날짜로 펼치지 않고 비교한다 (`tableTimelineDates.ts` `ganttHolidayThrough` — 음영 · 작업일 유지 이동이 기간 하나를 한 번에 건넌다). 처음에는 기간을 하루씩 펼쳐 수백 년 기간 하나로 그리기가 멈췄다 (Codex 종료 리뷰). 9999-12-31 까지 쉬는 날이라 남은 작업일이 없거나 끝날 (마지막 날의 다음 날) 이 9999-12-31 을 넘으면 이동을 거절한다 (전에는 휴일 안 9999-01-03 에 놓이거나 끝이 시작보다 앞섰다 — `ganttDropPolicy.ts` `workingDayMove`, Codex 종료 리뷰). binding `Gantt.binding.ts` 는 `UNAVAILABLE_DATES_PROP` 에 이름만 바꿔 쓴다.
  - 테스트: `ganttNonWorkingDays` · `ganttScheduleTracks` 「휴일 기간은 날짜를 펼치지 않는다」 (원복 RED). live (Chrome): 칸에서 수요일 · 12/5 를 고르면 Canvas · Preview 의 음영이 수요일 · 12/5 로 바뀌고 주말 음영은 빠진다. 2026-11-26 ~ 2900-12-31 기간 하나를 넣어도 명령 76 ms 에 그려진다.

## [Gantt — Parts 칸의 넣기 목록이 Gantt 와 이어지는 부품만] - 2026-12-05

### Fixed

- **Gantt 를 고르면 Design 패널 Parts 칸이 Library 전체 (Chart · Calendar … 104 개) 를 넣기 목록으로 보이던 것** (사용자 질문 「parts(slot) 는 전체 컴퍼넌트가 모두 추가되게 되어있는데 gantt에 slot 기능이 필요한것인가?」 → 「목록만 좁힘」): 이제 Toolbar 와 Gantt 루트의 RAC context 가 slot 이름으로 잇는 부품 — Heading · Button · ActionButton · Select — 다섯만 나온다.
  - **Why**: `Parts` slot 은 남긴다 — 놓은 Gantt 가 Toolbar · Table · 작업 편집기를 자기 노드로 갖는 것이 이 slot 이고 (`ownSlotContents`), ADR-334 가 툴바 부품을 Gantt 안 어디로든 옮기고 작성자가 둔 Button 도 slot 이름으로 동작하게 정했다. 그 자리는 자유 내용이라 목록이 Library 전체였다.
  - 목록 = 그 host 의 자기 그릇 (`SLOT_LINKED_PART_HOSTS` — `catalogRuntime/slots.ts`) + 루트가 주는 context 의 소비 type (`catalogRacSlotLinkedTypes` — `runtime/racSlot.ts`, Properties slot 예측 · Preview 가 읽는 같은 slot 표). Layers 끌어 넣기는 전처럼 열려 있다.
  - 테스트: `adr256SlotInsertOptions` 「a Gantt's Parts slot lists …」 (놓은 Gantt 의 소유 부품 3 · 목록 5 · 다섯 모두 들어감 — 원복 RED). live (Chrome): Gantt 선택 → Parts 목록 Toolbar · Heading · Button · ActionButton · Select.

## [Gantt — 「Grid lines」 가 가로줄 (행 구분선) 까지 정한다] - 2026-12-05

### Fixed

- **「Grid lines」 를 `none` · `vertical` 로 두어도 가로줄이 늘 그려지던 것** (사용자 지적 — Canvas · Preview 둘 다): 이제 가로줄은 `both` 에서만, 작업 목록과 시간축에 한 줄로 보인다. 세로 눈금은 전처럼 `vertical` · `both`. 행 높이는 세 값 모두 41px 로 같다 (사용자 「ReUI 의 Gantt 는 가로줄이 있을 때나 없을 때나 높이가 동일」).
  - **Why**: 행 구분선은 Table 의 행 선이라 Gantt 의 Grid lines 값을 읽지 않았고, `both` 는 시간축 칸이 자기 바닥선을 한 번 더 그려 시간축에서만 두 줄 (Canvas 의 진한 선) 이었다.
  - 열 투영이 Grid lines 를 읽어 (`ganttRowLinesShown` — `runtime/ganttTrackBackground.ts`) `both` 가 아닌 행에 `_rowLine: clear` 를 붙이고, Row 규칙의 `row-line` 블록이 행 선을 투명하게 한다 — 1px 자리는 남는다 (`componentRulesTable.ts` Row · 파생 `rowLine` — `presence.ts` · `rulePartRules.ts` · `derivedVariantProps.ts` · `libraryVisual.ts`). Canvas 의 묶음 행처럼 칸이 선을 그리는 행은 칸의 `merge-line: clear` — 고정 경계 칸은 끝 선을 테두리 색 하나로 그리므로 (변마다 색이 없다) 아래 선 폭 0 (`none`), 행 높이는 다른 칸의 1px 이 지킨다 (Codex 종료 리뷰 지적). 시간축 칸의 자기 바닥선은 지웠다 (DOM `ganttTrackBackground.ts` · Canvas `tableTimelineShapes.ts`). 실행 중 보기 쓰기 (표 상태 `timeline.timelineLines`) 도 같은 투영을 지난다.
  - 투명한 선 자리에 흰 줄이 보이던 것 (사용자 지적): 시간축의 주말 음영 · 눈금이 그 1px 까지 이어진다 — Canvas 는 칸의 음영 · 눈금이 1px 아래로, DOM 은 아래 행이 1px 띠 (`[data-gantt-line-reach]`) 로 윗 행의 선 자리를 칠한다 (칸은 자르지 않는다). 아래로 넘치지 않는 것은 RAC 가 행을 `scrollHeight` 로 재기 때문이다 (아래로 넘치면 41 → 42). 막대가 든 트랙은 제 자리 그대로라 막대 위치는 Canvas 와 같다.
  - 테스트: `adr323GanttTable` 「Gantt 「Grid lines」」 (세 값 × Canvas · Preview 의 행 선 색 · 높이 · 칸 선 · 눈금 · 1px 띠 + 실행 중 쓰기 + Canvas 묶음 행의 칸 선 — 원복 RED: 투영 · 규칙 · 파생 · 투명 색 · 띠 · 칸 overflow · Canvas 확장 · 바닥선 각각). live (Chrome, 값마다 Preview 새로 열기): 행 30 · 막대 끌기 뒤 30, 행 높이 41 · 41 · 41, 행 선 색 투명 · `--border` · 투명, 주말 · 눈금 열에 흰 픽셀 0, 막대는 행 안 10px (세 값 같음), Canvas 행 41. G3 Gantt · Timeline parity 29.

## [D3 control 모서리 — 테마 Radius 배율을 따른다] - 2026-12-05

### Changed

- **field 상자 · field 버튼 · NumberField 증감 · ActionButton · ToggleButton · Badge · ToggleButtonGroup · Checkbox 상자의 모서리가 테마 Radius (None · Small · Medium · Large · Extra large) 를 따른다** (사용자 결정 「2단계 모서리 값이 테마의 Radius 배율을 따르게」): 전에는 S2 control 모서리 (7 · 8 · 9 · 10, XS 6, Checkbox · 증감 버튼 4 · 5) 를 rule 과 원본 template 에 숫자로 적어, 테마 Radius 를 바꿔도 이 자리만 그대로였다. 이제 `{radius.control-<s>}` · `{radius.control-sm-<s>}` 토큰이고, 값은 S2 식 `round(8 · 4 × 1.125^단계)` × 테마 배율 (반 올림) — Medium 은 전과 같다.
  - **Why**: 같은 컴포넌트의 다른 radius 단 (`{radius.sm}` · `{radius.full}`) 은 배율을 받는데 control 모서리만 숫자 리터럴이었다.
  - Canvas 의 var 파서 (`rulePaint.ts` · `codeCatalogLibrary.ts`) 가 하이픈 든 radius 이름 (`--radius-control-m`) 을 읽는다. 테마 편집 목록에는 control 키를 내지 않는다 (S2 식의 파생 값).
  - 위치: `rendering/primitives/radius.ts` (`controlRadiusToken` · `controlRadiusVar` · `CONTROL_RADIUS_KEYS`) · `componentRulesTable.ts` (40 자리 + field 버튼 · ActionButton XS · ToggleButtonGroup · Checkbox) · `reusableOriginLibrary.ts` (NumberField 증감 2 · FieldButton) · `rulePartRules.ts` (Checkbox 상자 토큰 풀기) · 생성 CSS 20 개.
  - 테스트: `componentRulesTable.static` 「control 모서리 = 토큰」 (rule · template, 배율 sm 7 → 4 · 9 → 5, lg 10 → 15, none 0 — 원복 RED 16) · `d3S2Alignment.static` (토큰 표 = S2 `controlBorderRadius` default · sm). live (`control-radius-theme-live.mjs` — Canvas 는 painter 가 받는 node data): Radius Medium → Small → Large → Extra large → None → Medium 마다 TextField 상자 · NumberField 상자 · 증감 버튼 · Select 버튼 · ComboBox 버튼 · Checkbox · ActionButton · ToggleButtonGroup 8 자리의 Canvas = Preview = 기대값 7/7, 페이지 오류 0.
  - 남은 것: SegmentedControl 의 선택 표시는 10 고정이다 (묶음 바탕은 전부터 `{radius.md}` 로 배율을 따른다 — 이번 변경 전부터 있던 차이).

## [Gantt — 작업 목록과 시간축 경계선이 머리글과 본문에서 같은 자리] - 2026-12-05

### Fixed

- **Task 머리글 칸과 그 아래 목록 칸의 세로 경계선이 1px 어긋나던 것** (사용자 지적 — Canvas · Preview 둘 다): 본문의 선은 고정한 작업 칸의 끝 선 (칸의 마지막 픽셀) 인데, 머리글의 선은 시간축 첫 눈금의 시작 선 (다음 열의 첫 픽셀) 이었다. 전에는 지운 손잡이 (`a838146dc`) 가 머리글 끝 선을 그렸다.
  - **Why**: 목록 머리글은 칸 자신의 선을 지우고 (2026-12-04 `gantt-list-header`) 손잡이에 끝 선을 맡겼는데, 손잡이를 RAC ColumnResizer 로 바꾸며 그 선이 사라져 머리글에는 다음 열의 눈금 선만 남았다.
  - 이제 시작 쪽 고정 경계 열 (본문 칸이 끝 선을 그리는 열 — 기본은 Task) 의 머리글 이름 칸이 끝 선을 그리고 (DOM `[data-gantt-list-header]` · Canvas `ruleShapes.ts`), 시간축이 그 열 바로 뒤일 때만 축 시작 (x 0) 의 머리글 눈금이 선을 그리지 않는다 (열 투영 `tableColumns.ts` 의 `catalogGanttAxisAfterEdge` → DOM `tableTimelineColumn.components.tsx` · Canvas `tableTimelineShapes.ts`). Start · End 를 표시해도 그 둘 사이에 머리글만의 선이 없고, Task 고정을 풀면 축 시작 눈금 선이 돌아온다.
  - 테스트: `adr323GanttTable` 「Gantt 목록 · 시간축 경계선」 (기본 · Start · End 표시 · Task 고정 해제 — 원복 RED: 파일 4개 각각, 조건 4개 각각). live: Preview 머리글 · 본문 선 모두 x 200 (전 201 · 200), Canvas 76% 머리글 226–227 → 225–226 = 본문. G3 Gantt parity 9.

## [D3 static 색 — 하드코딩 리터럴을 상수 토큰으로] - 2026-12-05

### Changed

- **staticColor (흰 · 검정 바탕 위) 칠이 S2 `transparent-overlay-N` 과 같은 상수 토큰을 쓴다**: 규칙 표의 `#000000` · `#ffffff` 110 · 110 곳과 `rgb(… / α)` 리터럴을 `{color.white}` · `{color.black}` · `{color.static-<white|black>-<100|200|300|400|800|900>}` 로 바꿨다. α 는 S2 설치본 `transparent-white-N` 값 하나 (`S2_STATIC_OVERLAY_ALPHA`) 에서 읽는다 — Canvas (`skiaPrimitives` 의 원호 · Meter · ProgressBar `staticAlpha`) 와 DOM (생성 CSS · 수동 `ProgressBar.css` · `ProgressCircle`) 이 같은 표를 본다. 화면 결과는 같다 (α 8bit 반올림 차이만).
  - **Why**: 같은 α 를 규칙 표 · Skia primitive · 컴포넌트 세 곳이 각자 숫자로 적고 있었고, S2 와의 대조 게이트가 없었다.
  - 테마: static 토큰은 테마 색이 아니다 — 테마 편집 목록에 나오지 않고, 테마 델타로 바꾸려 하면 경고를 내고 무시한다 (Canvas 와 Preview 가 다른 색을 그리지 않도록 — Codex 종료 리뷰 지적).
  - 위치: `rendering/primitives/colorAliases.ts` (α 표 · 토큰) · `tokenResolver.ts` · `componentRulesTable.ts` · `runtime/resolveThemeSnapshot.ts` · `panels/themes/themeTokenEditor.ts` · 생성 CSS 17 개.
  - 테스트: `componentRulesTable.static` (staticColor 가지의 hex · rgb 리터럴 0) · `d3S2Alignment.static` (S2 `transparent-white-N` α 대조) · `resolveThemeSnapshot` (static 델타 무시) · `themeTokenEditor` (목록에 static 0). live: LinkButton 5/5 · Separator 4/4, Meter · ProgressBar · ToggleButtonGroup · ProgressCircle 의 남은 실패는 HEAD 와 같다.

## [Gantt — 작업 목록 너비 조절을 RAC ColumnResizer 로] - 2026-12-05

### Changed

- **Gantt 의 Task | Schedule 경계 손잡이가 Table 의 열 크기 조절이다** (사용자 결정 「RAC 레퍼런스에 ColumnResizer 가 있으면 그것을 사용」): 직접 만든 손잡이 (`role="separator"` 버튼 — 숫자 · 모양 · ARIA 를 코드에 적었고 D1 예외 목록에 없었다) 를 지우고, Gantt 원본의 Task 열이 S2 `allowsResizing` 을 갖는다 — 일반 Table 과 같은 RAC `ResizableTableContainer` · `ColumnResizer`.
  - Task 머리글은 S2 `ColumnWithMenu` 모양이다 (「Task ⋮」 — 메뉴의 「Resize column」 이 키보드로 너비를 바꾸는 길). Gantt 원본의 데이터 열 (Task · Start · End) 은 Table 의 Column 원본 instance 다 (전에는 맨 Column — 메뉴가 붙는 열의 글자 여백이 0 이었다).
  - 너비: 시작 = Gantt 의 「List width」 (없으면 열의 200), 최소 = 120 (List width 칸의 최소와 같다 — 전 손잡이는 80), 끈 뒤의 너비는 Table 상태 `columnWidths` (다른 Table 열과 같이 기억). 표 상태 `timeline.treeWidth` 는 없다.
  - 없어진 것: 손잡이 더블클릭으로 기본 너비 되돌리기 (RAC 에 없다).
  - **contract 98 → 99**: 이미 놓은 Gantt 는 열을 맨 Column 으로 갖고 있어 너비를 조절할 수 없게 되므로 옛 98 문서는 변환 없이 거절한다 (Codex 종료 리뷰 지적 — 저장소 관례대로).
  - Canvas: Task 머리글의 이름 상자가 Gantt 의 높은 머리글 가운데에 선다 (DOM 의 `[data-gantt-list-header]` 와 같은 자리 — `compositionRoot.ts`).
  - 위치: `document/ganttOrigins.ts` (열 정의) · `resolution/tableColumns.ts` (List width → 열 width) · 삭제 `runtime/ganttSplitter.components.tsx`.
  - 테스트: `adr323GanttTable` (작업 열 = Table 열 크기 조절 · List width · `columnWidths`, 원복 RED) · `ganttFitContentHeight` +머리글 가운데 (원복 RED 15.5 ≠ 32). live: Canvas 머리글 가운데 · List width 320, Preview 끌기 320 → 400 · 메뉴 「Resize column」 + 화살표 · 최소 120 · 척도 · 기간 이동 22/22, 1,000 행 스크롤 4/4, `adr334-gantt-lordhowe-live` 6/6, G3 Gantt parity 9. Code 보기: `<Column … allowsResizing={true} minWidth={120}>Task</Column>`.

## [Gantt — 목록 너비 · 보기 값 쓰기] - 2026-12-05

### Fixed

- **Gantt 의 「List width」 (`defaultTreeWidth`) 가 Canvas 와 Preview · Publish 의 작업 열 너비가 된다**: 전에는 값을 바꿔도 작업 열이 Column 작성값 (200) 그대로였고, Preview 의 splitter 만 그 값을 알렸다 (`aria-valuenow` 320 · 실제 열 200 — 끌기가 실제 너비에서 시작해 80 px 끌면 240 이 아니라 120). 이제 열 너비 = splitter 로 끈 값, 없으면 List width.
  - **Why**: 작업 열 머리글의 `width` 가 실행 중 표 상태 (`state.timeline.treeWidth` — splitter 를 끌어야 생김) 만 읽었다. 기본값은 축의 view 에만 실렸다. 이제 view 의 `treeWidth` (상태 → 기본값) 를 읽는다 (`resolution/tableColumns.ts`).
  - 테스트: `adr323GanttTable` +1 (Canvas · Preview 열 320, splitter 260 이 이김 — 원복 RED).

### Changed

- **Gantt 의 보기 값 쓰기 (splitter 끌기 · 척도 · 이전 / 다음 기간) 가 작업 목록을 다시 만들지 않는다**: 축을 작업 · 설정 (`catalogTimelineSource`) 과 view (`catalogTimelineView`) 두 prop 으로 나눴다 — 1,000 행 Preview 에서 splitter 끌기 20 번의 작업 JSON 다시 쓰기 20 회 → 0 회, 척도 · 기간 이동 각 1 → 0 (같은 스크립트로 HEAD 대조 · 프레임 시간은 재지 않음). 읽는 곳은 `catalogTimelineSourceOf` · `catalogTimelineTasksOf` (record 마다 parse 하나 · 새 props 는 같은 글자의 최근 parse 에서). Canvas 는 view 가 바뀌어도 시간축 부품을 다시 그린다 (`canvasBinding.ts`).
  - 테스트: `adr323GanttTable` +1 (view 세 번 쓰기 — 작업 글자 0, 원복 RED 3) · `ganttScheduleTracks` +1 (Gantt 10 개를 다시 그려도 같은 scene, 원복 RED). live: Canvas 척도 · 목록 너비 다시 그리기 (원복 RED — view 비교를 빼면 툴바 띠만) · Preview splitter · 척도 · 기간 15/15 · `adr334-gantt-lordhowe-live` 6/6.

## [Code 보기 — 부품 import 를 S2 방식으로] - 2026-12-05

### Changed

- **Code 보기가 부품을 그것을 담은 컴포넌트의 파일에서 가져온다** (사용자 결정 「모든 컴포넌트에 적용」 — S2 방식): 팔레트 Gantt 를 놓은 페이지의 import 가 부품마다 14 줄 남짓이던 것이 `import {ActionButton, Cell, Column, Gantt, Row, Select, Table, Toolbar, …} from '@composition/components/Gantt'` 한 줄이 된다. S2 의 컴포넌트 파일이 자기 구성의 부품을 함께 내보내는 것과 같은 규칙이다 (`s2/Dialog` = Dialog · DialogTrigger · Heading · Content · ButtonGroup · Button …, `s2/TableView` = … · Collection). Dialog · Accordion · TagGroup 도 같다. S2 가 자기 이름만 내보내는 모듈 (`s2/Form` · `s2/TextField` · `s2/DatePicker` … — 설치본에서 읽은 41 개, 생성 표 `CODE_VIEW_SOLE_FILES`) 은 원본 부품을 내보내지 않는다 (사용자 결정 「S2 와 동일하게 Form 만」) — Form 안의 TextField 는 `@composition/components/TextField` 에서, ButtonGroup 안의 Button 은 `s2/ButtonGroup` 처럼 ButtonGroup 파일에서.
  - 파일이 내보내는 것 = 파일 표의 자기 부품 + 그 컴포넌트의 원본이 놓는 컴포넌트 (안쪽 원본 포함 — Library template 에서 읽는다, 손 목록 없음) + 목록 컴포넌트가 있으면 RAC `Collection` (RAC 공개 모듈이 다시 내보내는 파일 — 생성 표 `CODE_VIEW_COLLECTION_FILES`).
  - 부품은 그것을 담은 **가장 바깥** 컴포넌트 중 그것을 내보내는 파일에서 (S2 문서의 FullscreenDialog 예제와 같다). 원본이 놓지 않는 컴포넌트 (사용자가 넣은 것) 는 자기 파일. 한 이름이 두 파일에서 오면 코드가 컴파일되지 않으므로, 모든 사용처가 같은 파일을 고를 수 있을 때만 그 파일이고 아니면 자기 파일이다 (페이지의 Button 과 Gantt 안 Button → `@composition/components/Button`).
  - 컴포넌트 파일 (Library 원본 `node_modules/@composition/library/<Name>.tsx` · 사용자 컴포넌트 `src/components/<Name>.tsx`) 은 그대로다 — 그 파일은 컴포넌트를 정의하는 쪽이라 부품을 모두 자기 파일에서 가져온다 (S2 `src/Picker.tsx` 가 Text 를 `./Content` 에서 가져오는 것처럼). 테스트 `adr296Component` +1 (Table · Gantt 원본 파일의 모든 import 가 자기 파일, 원복 RED).
  - 위치: `packages/shared/src/codeView/files/componentExports.ts` (새) · `generate.ts` (사용처별 후보 → 이름마다 한 파일) · `apps/builder/scripts/gen-code-view-component-files.mjs` (Collection 파일).
  - 테스트: `adr334GanttCodeView` +3 (Gantt 한 줄 · 이름 충돌 + strict 왕복 · Form 줄은 Form 만 — 변이 RED) · `accordion` 2 · golden 1 (`plants`, import 줄만 바뀜) · 생성 표 대조 +1. 원복 RED 3 + 충돌 판정 변이 RED 1. live: 새 `code-view-s2-imports-live.mjs` 8/8 (Gantt · Dialog · 페이지 Button) · `code-view-component-imports-live.mjs` 통과 (TagGroup 줄 기대값에 IllustratedMessage — 빈 상태 부품).

## [Canvas — 작업 추가의 Parent task 목록] - 2026-12-05

### Fixed

- **Gantt 작업 추가 대화상자의 「Parent task」 를 Open 하면 Canvas 가 Preview 와 같은 목록을 그 칸 아래에 그린다**: 전에는 Select 원본의 표본 (Aardvark · Cat · Dog · Kangaroo) 이 대화상자 왼쪽 바깥에 떴고, 칸은 「Choose an option…」 였다. 이제 「Top level」 + 부모가 될 수 있는 작업 (DOM 의 `GanttAddTaskOrigin` 과 같은 판정 `canParentGanttTask`) 이고 칸은 「Top level」 이다. 부모가 될 작업이 없으면 (연결에 부모 필드가 없거나 쓸 수 없으면) DOM 처럼 칸을 숨긴다.
  - **Why 1 (위치)**: 목록 자리의 기준이 되는 칸의 화면 좌표를 조상 상자의 위치를 더해 구하는데, 열린 Modal 에서 멈출 때 Modal 의 부모 기준 위치 (툴바의 trigger 기준) 를 화면 좌표처럼 더했다 — trigger 가 툴바에서 오른쪽에 있는 만큼 (≈458) 목록이 왼쪽으로 갔다. 열린 overlay 는 자기 배치값 (화면 좌표) 을 쓴다 (`compositionRoot.ts`).
  - **Why 2 (항목)**: 작업 추가 표본이 Parent 칸을 투영하지 않았다 (`dialogSample.ts` — 이제 장면에서 목록을 만들어 가장 안쪽 ListBox 의 첫 항목을 틀로 쓰고, 칸 글자도 고른 항목). 그리고 Select 를 열 때의 가지 친 재해석은 DialogTrigger 의 자식이 Modal 경로만 남아 작업 추가 trigger 로 알아보지 못했다 (`ganttGroup.ts` `ganttAddTaskNode` — DialogTrigger 면 문서의 자식으로 확인).
  - 테스트: `adr334GanttDialogOpen` +3 (목록 · 부모 필드 없는 연결의 숨김 · 위치 — Canvas 장면 경계 대조), 원복 RED 5. live: Builder Canvas 화면 · Publish `adr334-gantt-publish-live.mjs` 8/8.

## [Code 보기 — 고정 부품이 코드에 나오던 것] - 2026-12-05

### Fixed

- **Gantt · EventCalendar 의 Code 보기에 원본이 실행하는 대화상자가 나오지 않는다**: 팔레트 Gantt 를 놓으면 페이지 코드 끝에 작업 편집기가 `<Modal><Slot name="button-group/Buttons">…` (버튼만) 로, 작업 추가 버튼 안에 Form 전체와 「Parent task」 Select 원본의 표본 항목 (Aardvark · Cat …) 이 나왔다. 이제 `<DialogTrigger><ActionButton slot="addTask" /><Modal isDismissable /></DialogTrigger>` 까지만 쓴다.
  - **Why**: 고정 부품 (ADR-332 — 편집기 · 작업 추가 Form) 을 거르는 검사가 원본 template 자리를 쓰는 길에만 있었다. 놓은 Gantt 는 부품을 소유 노드 (루트 `Parts` slot 채움) 로 갖는데, 그 노드는 `fixedPartOf` 를 달고도 노드 children 경로로 쓰였다.
  - 위치: `packages/shared/src/codeView/generate.ts` (소유 노드 목록에 `codeViewRuntimePart`).
  - 테스트: `adr334GanttCodeView` +2 (Gantt · EventCalendar, 원복 RED 2) · live `adr334-gantt-live.mjs` 25/25 (Code 보기 검사 +1).

## [ADR-334 Implemented — Gantt Code 보기 왕복 · Publish live · ADR-323 결정 5 대체] - 2026-12-05

### Changed

- **ADR-334 Implemented** (Phase 5 · G5): Gantt 는 전용 type `Gantt` (`Gantt > Toolbar + Table`) 이고 ADR-323 의 결정 5 (Group + GanttNav · GanttView 형제) 를 대체했다 — ADR-323 본문에 「Superseded by ADR-334」. 동작 변경은 Phase 1 ~ 4 에서 끝났고 Phase 5 는 확인 · 문서다. 번들 (`15e234456` 대비, 334 누적): Preview +43 B · Builder JS gzip +76 B — 사용자 결정 5 (순증 ≤ 0 B) 를 넘은 두 값은 사용자가 받아들였다 (12-04 · 12-05).

### Tests

- `adr334GanttCodeView` (3) — Code 보기의 팔레트 Gantt 가 `import {Gantt} from '@composition/components/Gantt'` 와 루트 속성을 단 `<Gantt>` 안의 `<Toolbar>` · `<Table>` 이고 (`<Group>` 0 · 시간축 `Column` 은 `columnKind` 뿐), 전체 붙여넣기 왕복이 거절 0 · 명령 0 · strict 같은 코드, 코드의 When 편집이 규칙 trigger 한 step (Undo 한 번) · Gantt 에 없는 When 은 거절. 원복 RED 1.
- live `adr334-gantt-publish-live.mjs` (새, 8/8) — Builder 에서 놓고 Property 패널의 「Data source」 · 역할 칸으로 연결한 Gantt (저장은 안쪽 Table) 를 Publish 에서 열어 척도 Select · 막대 끌기 · 행 끌기 · 작업 추가. `adr334-gantt-live.mjs` 24/24.

## [ADR-334 Phase 4 — Gantt 척도 · 기간 상태 주소 · 세로 스크롤] - 2026-12-05

### Added

- **Gantt 의 척도 · 기간을 규칙으로 읽고 쓴다**: Gantt 루트에 이름 붙인 상태 (척도 · 기준 날짜), When 「척도가 바뀔 때」 · 「기간이 바뀔 때」, Do 「척도 바꾸기」 · 「날짜로 이동」 · 「오늘로 이동」이 생겼다 (EventCalendar 와 같은 모양). 보기 값은 안쪽 Table 의 상태에 그대로 두고 (「Remember state」 열쇠 그대로), 주소만 Gantt 다. When 은 사용자가 툴바 · 시간축에서 바꿀 때만 실행된다 — 규칙의 Do 는 When 을 다시 부르지 않는다.

### Fixed

- **Do 가 바꾼 Gantt 보기를 이름 붙인 상태가 따른다**: Table 상태로 보내는 값 (`TABLE_COLUMN_STATE_PROPS`) 은 상태 변수 반영 (`mirrorRuntimeProps`) 을 빠뜨리고 있었다.

### Performance

- **Gantt 세로 스크롤이 일반 Table 과 같은 범위다**: 5,000 행 (선행 작업 있음) dev p95 1x 66.6 → 33.4 ~ 50.1 ms (Table 33.4) · 4x 383.3 → 183.4 ~ 200 ms (Table 183.3). prod 1,000 행 1x 50 → 16.8 ms (Table 16.8) · 4x 200 → 100 ms (Table 66.7 — 막대 칸이 있는 새 행의 style 계산이 남는다).
  - **Why**: 시간축이 행 창 안의 작업만 읽어 창이 옮길 때마다 Table record 가 바뀌었고 (머리글 · 툴바 목록까지 다시 풀림), 창 이동이 Gantt 툴바까지 다시 풀었다. 이제 축은 보이는 모든 행을 읽고 (그 목록 단위로 기억), 창 이동은 Table 만 다시 풀고, 가로 이동 · 확대 · 창 이동의 막대 배치는 그리는 행 (100 행 블록) 과 의존선 상대만 한다 — 모든 행을 배치하면 가로 이동 프레임이 늘었다 (수리 중 측정). 창 밖 의존선 상대를 record 에 싣던 경로는 지웠다.
  - 놓을 때 한 번의 축 재계산이 모든 행을 읽어 막대 끌기의 long task 합이 8 ~ 11 % 늘었다 (prod 1,000 행 4x, p95 같음).
  - 위치: `resolution/resolver.ts` `ganttAxisRows` · `resolution/tableColumns.ts` `TIMELINE_SOURCES` · `runtime/compositionRoot.ts` `outermostRegions` · `runtime/tableTimelineScene.ts` `drawnSource` · `runtime/useGanttScene.ts` `drawnRows`
- 리셋 뒤 첫 확대 · 이동이 열을 다시 투영하지 않는다 (100 회 0 회).
- 번들 (`4960768a3` 대비, gzip): Builder JS +0 · Preview 0 · Publish 0.

### Tests

- `adr323GanttTable` — 보기 상태 없이 확대 · 이동 100 회 투영 0 · 루트 주소 (이름 붙인 상태 · When · Do) · 200 행 창 이동에 Table record · 축 유지와 region = Table · 트리 Gantt 의 창과 접힌 요약 · scene 의 그리는 창 · 창 밖 자식까지 읽는 요약 구간 · 상단 고정 행이 있어도 창 위 선행 작업은 위 (`ganttScheduleTracks`). 등록 게이트 셋에 Gantt 행. 원복 RED 9 · G3 Gantt · Timeline 29. live `adr334-gantt-state-live.mjs` 4/4 · `adr334-gantt-lordhowe-live.mjs` 6/6 (새) · `adr334-gantt-live.mjs` 24/24 · `adr332-open-live.mjs`.

## [ADR-334 Phase 1 ~ 3 — Gantt 를 전용 type 으로 · 루트 속성 · RAC slot 툴바] - 2026-12-04

### Breaking Changes

- **Gantt 의 문서 구조 (ADR-334, contract 98)**: 팔레트의 Gantt 가 `<Group><Toolbar/><Table/></Group>` 묶음이 아니라 type `Gantt` 하나다. 원본 셋 (묶음 · 툴바 · 보기) 은 Gantt 원본 하나로 합쳤다. 시간축 `Column` 의 Gantt 속성 14 개는 지웠고 Gantt 루트로 옮겼다. 옛 구조로 저장한 Gantt 는 옮기지 않는다 (마이그레이션 코드 0).

### Changed

- **루트가 속성을 갖는다**: Design 패널에서 Gantt 를 고르면 척도 · 날짜 · 확대 시작값 (`defaultScale` · `defaultDate` · `defaultZoom`) 과 기능 스위치 묶음 칸이 보인다. 데이터 연결은 Gantt 패널에 보이고 저장은 안쪽 Table 에 한다. 작업 편집기와 「일정 변경」 When 도 루트 것이다.
- **툴바는 RAC slot 으로 이어진다**: Gantt 루트가 `ButtonContext` · `HeadingContext` · `SelectContext` 를 Table 밖 부품에 준다 (`runtime/ganttSlots.ts`). 이전 · 다음 기간 · 확대 · 축소 · 척도 Select · 기간 머리 · 작업 추가를 툴바 밖으로 옮기거나 지워도 나머지가 동작한다. 툴바 부품의 「지울 수 없음」 (`fixedPart`) 은 걷었다.
- **Code 보기**: 페이지 코드가 `<Gantt>` 로 나온다.

### Fixed

- **「zoomControl」 숨김이 Canvas 에서도 적용된다**: 전에는 Preview · Publish 만 확대 · 축소 버튼을 숨겼다. 이제 resolver 가 숨겨 두 화면이 같다.
- **저장된 Open 대화상자 (ADR-332 × 334)**: 놓은 Gantt 에서 작업 추가 대화상자를 Open 으로 저장하면 Canvas 에 새 작업 표본이 보인다. 작업 추가나 편집기 하나만 다시 풀려도 표본이 남는다 (잠긴 원본 · Unlock 한 원본 · 옮긴 작업 추가 버튼).
  - **Why**: 작업 추가 버튼을 원본 template id 로 찾았고, 다시 풀린 노드에는 자식 · Table 이 빠져 있었다. 이제 버튼의 `addTask` slot 으로 찾고, 자식이 없으면 작성된 자식을, Table 이 없으면 그려진 record 를 읽는다.
  - 위치: `resolution/ganttGroup.ts` `ganttAddTaskNode` · `resolution/dialogProjection.ts` · `resolution/dialogSample.ts` · `resolution/resolver.ts`

### Performance

- 번들 (`15e234456` 대비): Builder JS +76 B · Preview JS −2 B · Preview CSS +45 B (`Gantt.css`, 사용자 결정 5 판단으로 수용).

### Tests

- `adr334GanttDialogOpen` (저장된 Open — 네 경우) · `adr334GanttIdentity.static` (옛 Gantt id 실행 분기 0 — 문자열 id 포함) · 334 구조로 고친 `adr332TableSlots` · `adr301Expansion` · `codeCatalogLibrary`. G3 Gantt · Timeline 패리티 29 · live `adr334-gantt-live.mjs` 24/24 · `adr332-open-live.mjs`.

## [ADR-332 후속 수정 — 잠금 해제 원본 · 열 필터 라벨 · Cascader 연결 · Code 보기] - 2026-12-04

### Fixed

- **잠금 해제한 원본의 대화상자 (ADR-332)**: Gantt 작업 추가 · 열 필터 · 달력 하루 목록이 잠금을 푼 원본에서도 Canvas 표본과 Preview · Publish 대화상자로 열린다.
  - **Why**: 판정이 record 의 `sourceId` 를 원래 template id 글자와 비교했다. 잠금 해제한 원본의 record 는 사본 id (`project:node:…`) 라 맞지 않았다. 이제 `catalogPartSource` 로 되돌린 id 를 비교한다.
  - 위치: `resolution/resolver.ts` · `resolution/dialogProjection.ts` · `resolution/dialogSample.ts` · `runtime/delegatedDom.runtime.ts`
- **열 필터 「사이」 의 첫 칸 라벨 (ADR-332)**: 다시 「From」 (한국어 「시작」) 으로 보인다. Canvas 와 Preview · Publish 가 같은 판정을 쓰고, 작성자가 바꾼 라벨은 그대로 둔다.
  - **Why**: DOM 은 Label 부품을 `ruleId === "Label"` 로 찾았는데, 그 record 에는 `ruleId` 가 없어 치환이 실행되지 않았다. Canvas 표본에는 치환이 아예 없었다.
  - 위치: `runtime/columnFilterStrings.ts` `filterRangeStartLabel` · `runtime/columnFilterOrigin.components.tsx` · `resolution/dialogSample.ts`
- **Cascader 데이터 연결 (ADR-332)**: 연결하면 데이터 행이 다시 그려진다. 「기존 항목 N개」 선택과 연결 해제도 실제 목록 항목을 기준으로 한다.
  - **Why**: 팝오버의 고정 로딩 · 재시도 행이 행 항목으로 잡혀, 목록의 항목까지 내려가지 못했다. 이제 원본의 고정 부품 (`fixedPart`) 은 행 항목이 아니다.
  - 위치: `commands/rowTemplate.ts` `catalogRowItemGroups`
- **Table 의 Code 보기 (ADR-332)**: 새로 놓은 Table 이 다시 `<TableHeader>` · `<TableBody>` · `<TableFooter>` 구조로 나온다. 표의 메뉴 · 필터 · 셀 편집기 부품은 사용자 코드에 쓰지 않는다.
  - **Why**: Table 원본 루트에 붙은 고정 부품 때문에 펼침 조건이 깨져 `<Slot>` 형태로 떨어졌고, 메뉴의 `<MenuItem>` 채움도 코드에 들어갔다.
  - 위치: `codeView/files/overrides.ts` `codeViewRuntimePart` · `codeView/generate.ts`

### Tests

- ADR-332 이후 낡은 기대값 갱신: 정의 · template 개수 (`codeCatalogLibrary`), 원본 부품 props 의 RAC 이름 (`adr320D1ChipLine`), 숨은 record 제외 (`adr320FilterBar`), 대화상자 버튼 (`adr276ButtonOrigin`), Cascader 상태 행 (`adr326Review1` · `adr322CascaderWiring`), 손 조립 Table 의 열 메뉴 부품 (`adr257TableOperations`), 코드에 쓰지 않는 문서 필드 `fixedPartOf` (`fieldCoverage` 스냅샷).

## [ADR-332 완료 · 간트·달력·표 대화상자와 조건 편집기] - 2026-12-04

- 간트 작업 추가·수정과 달력 일정의 열린 내용을 Library에서 편집할 수 있다. 일반 시간축 표에서도 작업 편집기가 같은 부품을 사용한다.
- 열 필터는 큰 후보 목록에서 화면에 보이는 행을 그린다. 200개 후보로 최종 측정한 첫 열기 중앙값은 Chrome 1× 90.6 ms, 4× 423.2 ms, WebKit 166 ms였다.
- Builder에서 저장한 Open 상태가 Preview와 Publish에서도 같은 대상으로 열린다. 9개 상태의 좌표 차이는 최대 0.43 CSS px였다.
- 값 존재 여부만 확인하는 열 필터는 서버에 후보를 요청하지 않는다. 조건 편집기는 열 때 불러오고 여러 조건 행과 필드 검색이 원본 부품의 위치를 공유한다.
- 조건 편집기에서 필드를 검색하거나 중첩 메뉴를 열어도 편집을 이어갈 수 있다. 같은 필드의 조건을 개별적으로 이동·수정·삭제할 수 있다.
- 표의 열·행 메뉴와 셀 편집기가 Library 원본을 사용한다. 셀 편집을 취소하고 다시 열면 저장된 값이 보인다.

## [표 열 필터와 조건 편집기 원본 전환 진행] - 2026-12-04

- 열 필터에서 음수·소수·날짜·한쪽이 빈 범위를 적용하고 다시 열 수 있다. FilterBar의 값 편집기도 같은 원본을 사용한다. 저장된 필터, 비교 메뉴와 조건 편집기의 행·동작을 문서 부품에 연결했다. ADR-332 G5 진행 중이며 열기 성능은 기능 완료 뒤 최적화한다.

## [달력 일정 대화상자 원본] - 2026-12-04

- EventCalendar의 제목·자원·종일·날짜와 동작 버튼을 Library 원본에서 편집할 수 있다. 읽기 전용 일정에서는 상세와 닫기를 제공한다. Chrome 4×에서 일정 생성 창의 열기 시간 중앙값이 401.3 ms에서 177.7 ms로 줄었다.

## [Gantt 작업 추가·편집 대화상자 원본] - 2026-12-04

- GanttNav의 작업 추가와 시간축 Table·GanttView의 편집 필드를 Library 원본으로 등록했다. 색상이 같아도 의미가 다른 색상 선택값을 구분한다. 문서 계약은 97이며, 96 문서는 열기 단계에서 거절한다.
- Chrome·WebKit에서 Enter로 작업을 저장하고 빈 칸에서 새 일정을 만드는 동작을 확인했다. 기간 달력에서 Tab을 누르면 이전 달 버튼으로 이동한다.

## [Gantt 툴바 필수 부품 편집] - 2026-12-04

- Gantt 툴바의 버튼과 기간 단위·제목은 가시성, 글자, 스타일을 편집할 수 있다. 작업 추가와 기간 탐색이 사라지지 않도록 Layers와 문서 명령에서 해당 부품 삭제를 막았다. 원본의 잠금을 풀어도 같은 제한을 적용한다.

## [Builder 비교 모드의 대화상자 편집과 Modal 안의 TextField 간격] - 2026-12-04

- Builder 비교 모드에서 열린 대화상자가 Design 패널로 옮긴 포커스를 다시 가져가던 문제를 고쳤다. Chrome과 WebKit에서 숨은 필드 라벨을 편집·저장하고 비교 창 안에서 Tab으로 이동하는 동작을 확인했다.
- Modal 안에 배치한 팔레트 TextField의 간격을 Dialog·Form 레이아웃에서 정하도록 했다. Publish에서만 더해지던 하단 여백 8px을 제거해 같은 문서의 Canvas와 모달 높이가 일치한다.

## [Code 보기 — 컴포넌트를 파일마다 `@composition/components/<파일>` 에서 import] - 2026-12-04

### Changed

- **Code 보기의 컴포넌트 import 가 컴포넌트 파일마다 한 줄이 됐다** (사용자 결정 「@composition/components/<파일>」): Code 보기가 `import {Tag, TagGroup} from '@composition/components/TagGroup'` 처럼 파일마다 한 줄로 쓰고, hook · type · `Collection` 만 지금처럼 `react-aria-components…` 에서 가져온다. 전에는 RAC 에 없는 컴포넌트 (Badge · Timeline · Rating · Description …) 까지 `react-aria-components` 에서 가져온다고 썼고, S2 보충 컴포넌트 몇 개만 `@composition/shared/components` 였다. Accordion 은 `DisclosureGroup as Accordion` 별칭 없이 `Accordion` 이다.
  - 파일 묶음은 손 목록이 아니라 생성 표다 — RAC 예제 starter 의 묶음은 읽지 않는다 (권위 없음 — `ssot-hierarchy.md` §1 D1) (`packages/shared/src/codeView/generated/componentFiles.ts` — `apps/builder/scripts/gen-code-view-component-files.mjs`): 설치된 RAC 의 공개 모듈 (Tag → TagGroup · Row → Table · TimeField 는 자기 파일) → 설치된 S2 의 소스 파일 (CardPreview → Card · UnavailableMenuItemTrigger → Menu) → catalog binding 파일 (TimelineItem → Timeline) → 자기 이름. RAC · S2 를 올려 묶음이 바뀌면 `componentFiles.test.ts` 가 막는다.
  - 위치: `packages/shared/src/codeView/generate.ts` (`CODE_VIEW_COMPONENTS_MODULE` · `codeViewComponentModule` — `CODE_VIEW_SHARED_COMPONENTS` 삭제). Code 보기 golden 7 개를 다시 만들었다.
- **Library 원본 파일이 자기 이름의 컴포넌트를 별칭으로 가져온다** (사용자 결정 「Components<이름>」): `node_modules/@composition/library/ActionButton.tsx` 가 `import {ActionButton} …` 와 `export function ActionButton` 으로 같은 이름을 두 번 선언하던 것을 `import {ActionButton as ComponentsActionButton} from '@composition/components/ActionButton'` + `<ComponentsActionButton …>` 로 쓴다 — S2 소스의 `Button as RACButton` 과 같은 규칙 (별칭 앞머리 = 가져온 모듈). 자식 구조 · prop 은 그대로이고, 원본 이름과 같은 자손 (Popover 원본 안의 `<Popover>` 등 5종) 도 같은 별칭이다. 사용자 컴포넌트 파일 · 페이지 파일에도 같은 규칙이 적용되고, 역편집은 별칭을 원래 type 으로 읽는다. 별칭이 프로젝트의 이름 (그 파일이 놓을 수 있는 사용자 컴포넌트 `ComponentsButton` 등) 과 겹치면 번호를 붙이고 (`ComponentsButton2`), 역편집은 별칭을 규칙으로 추측하지 않고 그 파일의 import 줄에서 읽는다.
  - 위치: `packages/shared/src/codeView/files/names.ts` (`codeViewComponentsAlias` · `codeViewComponentsAliases` · `codeViewComponentsTagType`) · `generate.ts` (`ownTag`) · `inverse/parse.ts` · `apps/builder/src/builder/catalogRuntime/codeViewEdit.ts` (identity unit type)

## [ADR-331 — 카메라 이동 후 picture 교체 실험 종결] - 2026-12-04

- 66페이지 성능 하니스에 도착 후 idle의 빈자리와 실제 기록 수를 남긴다. 동일 입력 2회 모두 일반 채우기로 405개를 기록했고, 거리 교체로 준비 가능한 후속 기록은 0/215건이었다. [G0 측정 기록](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/design/331-warm-picture-camera-distance-replacement-breakdown.md#g0-판정-2026-12-04)

## [Gantt — 툴바 정리 · GanttNav 속성 적용] - 2026-12-04

### Changed

- **Gantt 툴바 (GanttNav) 에서 메뉴 (⋯) 와 일정 만들기 버튼을 지웠다** (사용자 요청 「menu, edit task 삭제」 — edit task = 「Edit task」 폼을 여는 일정 만들기 버튼). 메뉴가 하던 막대 이름 위치 · 격자선 · 기능 켜기 · 되돌리기는 실행 화면에서 없어졌다. 기간 이동 · 확대의 키보드 대안은 툴바의 이전 · 다음 기간 버튼과 −·+ 버튼이다 (`.claude/rules/ssot-d1-exceptions.md` · ADR-323 breakdown §사용자 결정 8 에 덧붙임).
- **Today · −·+ · Add task 가 S2 ActionButton** 이다 — palette Toolbar 처럼 GanttNav 의 Size · Density · Quiet · Static color · Disabled 를 S2 action group 으로 받는다. −·+ 는 크기의 icon-only 정사각 (M 에서 좌우 7px = 32 − 18 글리프).
- **library contract 95 → 96** — GanttNav 원본의 자리가 바뀌었다 (메뉴 · 만들기 · 이전 · 다음 기간의 Icon 자리 삭제, 버튼이 ActionButton instance). 옛 95 문서는 열리지 않는다 (변환 없음 — Codex 종료 리뷰: 이전 · 다음 아이콘을 편집해 저장한 95 문서가 같은 버전에서 로드 검증에 실패했다).
  - 위치: `packages/shared/src/catalog/document/ganttOrigins.ts` · `runtime/ganttNavigation.components.tsx` · `runtime/tableTimelineControls.components.tsx` · `runtime/ganttSlot.components.tsx`

### Fixed

- **GanttNav 의 Size · Density · Quiet 등 속성이 Preview 에 닿지 않던 문제** (사용자 보고): DOM 이 RAC Toolbar 를 그룹 값 없이 그렸다 — S2 `ActionButtonGroup` 으로 그린다 (`domBinding.runtime.ts`). Orientation 도 닿는다.
- **GanttNav 의 Size 를 바꿔도 Time scale Select · −·+ 가 M 으로 남던 문제** (사용자 보고): Select 는 Toolbar 의 size 전파 대상이 아니었고, −·+ 는 작성한 좌우 7px 가 S 에서 폭을 30 으로 붙잡았다. GanttNav 가 Select 도 크기 잡는다 (`sizePropagation.ts` `catalogSizedChildTypes` — resolver · 증분 계획 · Design 패널의 「owner 가 정한 size」 가 같은 답을 읽는다). GanttNav 의 size 쓰기는 Gantt 묶음을 다시 해석한다 (`compositionRoot.ts` `writesGanttNavSize` — Select 만 다시 해석하면 묶음 투영이 쓰는 값 글자 「Week」 가 비었다). Select 는 이름 폭만큼 (`fit-content`, 최소 90) — 아래 Fit content Select 수정과 함께 XL 에서 「Week」 가 잘리지 않는다 (Canvas · Preview 103).
- **GanttNav 를 vertical 로 바꾸면 −·+ 가 Gantt 폭 (1920) 의 정사각이 되어 차트를 아래로 밀던 문제** (Codex 종료 리뷰): vertical GanttNav 는 버튼 폭만큼 (`fit-content` — resolver 가 record 를 해석할 때마다 정한다, 다른 속성 편집 · 다시 열기에도 유지. 작성한 폭 — 원본 기본값 · instance · path patch · breakpoint 층, `100%` 도 — 은 그대로) 이고, vertical action group 안의 icon-only 버튼은 S2 `btnStyles` 처럼 그룹 폭 · control 높이다 — 정사각 (`aspect-ratio: 1`) 을 그 자리에서 뺐다 (`boxModel.ts` · ActionButton rule 의 vertical 그룹 선택자). palette Toolbar 의 vertical icon-only 버튼도 같다. live (Canvas · Preview 같음): GanttNav 200 × 230, 버튼 200 × 32 (전에는 1920 × 1920) — Density · Quiet 편집과 다시 연 뒤에도 폭 200.
- **이전 · 다음 기간 버튼이 GanttNav 의 Size 를 따른다** (사용자 답 2026-12-04): S2 `CalendarButton` 처럼 quiet icon-only ActionButton 이다 — 크기 · quiet · static color 는 GanttNav 에서 받고, 배치는 Calendar 머리줄이 하므로 vertical · compact 에서도 정사각이다 (`presence.ts` — 머리줄 안 버튼은 그룹의 orientation · density 를 받지 않는다 · `sizePropagation.ts` 가 CalendarHeader · CalendarMonth 를 건넌다). 기간 제목은 폭 128 고정이라 달 이름이 바뀌어도 다음 버튼이 움직이지 않는다. −·+ 의 좌우 여백은 M 에서 7px (크기마다 S2 정사각 — S 4 · L 10 · XL 13).
- **Fit content Select 가 Canvas 에서 값 글자 폭을 잃던 문제** (사용자 답 「버그라면 고쳐」): Canvas 가 SelectValue 를 높이만 재서 엔진에 폭을 주지 않았다 — Select 가 여백 · chevron 폭 (palette Select XL 58, Preview 274) 이었다. SelectValue 는 trigger 안 한 줄 `span` 이라 글자 폭이 min · max-content 다 (Chrome 실측 min-content = max-content = 274) — 그 값을 엔진에 준다 (`compositionRoot.ts` `styleOf`). 폭을 준 Select 는 그대로 말줄임 (`overflow: hidden` — 자동 최소 0). live: palette Select XL Fit content Canvas 274 = Preview 274, 값 216 = 216.
- **Gantt 를 놓으면 console 에 「A PressResponder was rendered without a pressable child」 경고가 계속 나던 문제** (사용자 보고): RAC Select 가 항목을 모으려 숨은 트리에 trigger 를 한 번 더 그릴 때 PressResponder 가 감싼 사본 (RAC Button = null) 이 경고했다. 열림 표시 · 누르기 상태를 RAC Button 의 props 로 준다 (`packages/shared/src/components/Button.tsx`).
- **Gantt 작업 대화상자 (Add task · 막대를 눌러 여는 편집) · EventCalendar 일정 대화상자 · Table 열 필터 대화상자의 부품이 palette 컴포넌트와 다르게 그려지던 문제** (사용자 보고 「add task popover 의 컴포넌트들이 부모와 다른 스타일」): RAC 부품을 catalog 속성 없이 그려 생성 시트의 기본값이 나왔다 — Parent task Select 가 chevron 없는 검은 pill, 버튼 모두 primary, 라벨 500 · 진한 색, 목록 여백 두 겹 (Popover 8 + ListBox 8), 체크 없는 항목. 공용 부품 (`runtime/dialogParts.components.tsx`) 이 palette 의 DOM 과 같은 class · `data-*` 를 단다 — Select 는 secondary picker trigger + chevron · Popover 여백 0 · 항목 M + accent 체크 자리, TextField · NumberField · 날짜 칸은 M 상자, 라벨은 FieldLabel 의 muted 400, 동작은 오른쪽 끝 한 줄 (닫기 secondary · 저장 accent · 일정 삭제 negative). Color 행도 다른 라벨처럼 14 · muted. EventCalendar 의 「종일」 은 palette Checkbox 와 같은 `CheckboxField > CheckboxButton > 표시 상자` 이고, 열 필터는 값 목록도 M. 대화상자는 GanttNav 크기와 무관하게 M (S2 Dialog). live (Chrome Preview): Add task · 편집 · Create event · 열 필터 대화상자의 trigger · 라벨 · 입력 · 목록 항목 (체크 x+12 · 글자 x+32 · accent 색) 이 같은 화면의 palette Select · TextField 와 같다.
- 테스트: `adr323GanttTable.test.tsx` 「Gantt task dialogs — catalog parts」 (먼저 실패 확인 → 수정 뒤 통과) · `adr323EventCalendarWindow.test.tsx` 「편집 폼의 부품은 palette …」 · `adr315Columns.test.tsx` 「Filter… opens its dialog」 · 「GanttNav 의 Toolbar 속성」 (원복 RED: Select 크기 전파 없음 · 증분 계획이 Select 를 다시 해석하지 않음 → trigger M, 묶음 재해석 없음 → 값 글자 빈 문자열) · `pickerTriggerPressResponder.test.tsx` (경고 0 · 누르기 상태) · `selectValueFitContent.test.ts` (Fit content Select = 값 글자 폭 · 폭을 준 Select 는 말줄임). 이전 · 다음 기간 버튼 L 40 × 40 단언 추가.
- live (Chrome, Builder Canvas · Preview): Size S · M · L · XL 마다 Today 24 · 32 · 40 · 48 높이, Time scale Select 24 · 32 · 40 · 48 (글자 12 · 14 · 16 · 18, 폭 90), −·+ 와 이전 · 다음 기간 버튼 24 · 32 · 40 · 48 정사각 (글리프 16 · 18 · 20 · 22), 기간 머리줄 184 · 200 · 216 · 232, Time scale 90 · 90 · 90 · 103 — 두 consumer 같음. vertical 에서 이전 · 다음 32 × 32. PressResponder 경고 0.

## [Gantt — 목록 머리글이 머리글 높이 전체] - 2026-12-04

### Changed

- **Gantt 작업 목록 머리글 (「Task」)** (사용자 요청): 이름이 머리글 위쪽 절반이 아니라 머리글 높이 전체의 가운데에 놓이고, 아래 선은 그 이름 칸이 머리글 바닥에 그린다. 열 머리글 칸 자신은 선이 없다 — Table 머리글의 아래 선과 고정한 작업 열의 끝 선을 지운다 (가운데 선 · 이중 선이 없어진다).
  - 위치: Column rule `gantt-list-header` 블록 (테두리 0) + 파생 값 `ganttListHeader` (`presence.ts` · `derivedVariantProps.ts` · `rulePartRules.ts` · `libraryVisual.ts` — 고정 열 끝 선 · Table part 값보다 이긴다, DOM inline · 엔진 입력 · Canvas 칠이 같이 읽는다) · DOM `[data-gantt-list-header]` 높이 100% (`domBinding.runtime.ts`) · Canvas 이름 · 선 자리 (`ruleShapes.ts`).
  - 테스트: `adr323GanttTable.test.tsx` 「Gantt 목록 머리글」 (원복 RED: 파생 값 없음 → 칸 테두리 1px · 이름 칸 50% · 작성한 테두리 3px 이 0 으로 덮임). 그 칸에 직접 쓴 테두리 폭은 그대로 이긴다 — 한 변 (오른쪽 · 아래 3 → 3px) 도, 네 변 한 번에 (Border width 3 → 네 변 3px, Table 머리글의 변 값보다도) 도 · 좁은 breakpoint 층에만 쓴 폭 · Styles 끌기 미리보기도 (판정은 문서 base 층이 아니라 그려지는 record 값 — Table 머리글 part 값이 아닌 변 값은 작성값). live Chrome · WebKit Preview: 머리글 64 · 이름 칸 64 · 칸 테두리 0 0 0 0, Canvas 엔진 입력 테두리 0 · 「Task」 가운데.

## [Gantt — 작업 행 순서 · 묶음 바꾸기를 RAC 끌기로] - 2026-12-03

### Changed

- **Gantt 작업 행 끌기 = RAC `useDragAndDrop`** (사용자 요청 — Navigator 의 Pages · Layers 처럼): 직접 만든 포인터 끌기 (grip 에서 `elementFromPoint` · 움직인 방향으로 앞뒤 판정) 와 키보드용 `useDrag` · `useDrop` 두 경로를 표 하나의 RAC 끌기로 바꿨다. 마우스는 작업 이름 칸에서 행을 끌고, 키보드는 작업 이름 칸의 grip (`Button slot="drag"`) 에서 Enter · 화살표 · Enter 로 끈다. 행 사이에 놓을 자리 선이 보이고, 묶음 행 위에 놓으면 그 묶음의 마지막 작업이 된다 (새 동작 — 예: Project brief 를 Design 위에 놓기). 끌 때 따라오는 그림은 행 전체 (시간축 포함) 가 아니라 작업 이름 카드 하나다 (S2 TableView 기본 drag 미리보기 — 사용자 요청). Escape 는 취소. 막대 · 양 끝 · 진행률 · 빈 시간 영역에서 시작한 끌기는 행을 끌지 않고, 막대 끌기는 바뀌지 않았다. 작성자 끌기 규칙이 있는 Gantt 는 S2 drag 열의 버튼 하나가 행의 끌기 버튼이다 (grip 은 그리지 않는다).
  - 위치: `packages/shared/src/catalog/runtime/ganttRowDragAndDrop.components.tsx` (표의 hook — 작성자의 끌기 규칙도 같이 실행) · `ganttRowMove.ts` (`ganttDropMove` — 놓을 자리 → 행 이동, 자기 · 자기 하위 · 묶음 아닌 행 위는 이동 없음) · `ganttTreeRow.components.tsx` (grip) · `resolution/tableTimelineSource.ts` (`into` 이동 — 닫힌 묶음에 넣으면 숨긴 채 요약에만) · `runtime/tableState.ts` (`GanttRowMove.into`) · `components/styles/Table.css` (끌기 미리보기 · S2 drag 열의 `all: unset` 이 grip 을 덮지 않게).

### Fixed

- **행의 첫 마우스 끌기가 시작되지 않던 문제** (구현 중 live 에서 발견): 칸을 누르면 RAC 가 다음 프레임에 칸 안 첫 버튼 (grip) 으로 focus 를 옮기고 (`useGridCell` focusMode `child`), 그 focus 이동 때문에 Chrome 이 그 누르기의 native 끌기를 시작하지 않았다. 행을 누르는 동안 grip 을 RAC 의 focus 이동에서 뺀다 (`data-react-aria-prevent-focus`, 키로는 그대로 닿는다).
- **Gantt 행의 키보드 focus 테두리가 아래 선만 보이던 문제** (사용자 요청 2026-12-04): 행의 outline 이 고정 작업 칸 · 시간축 칸 밑에 그려져 칸이 가렸다. Gantt 행에서는 같은 2px 선을 행의 두 칠 층 (고정 칸 · 스크롤 칸) 위에 그린다 (`Table.css` — 위 · 아래는 둘 다, 시작은 첫 층, 끝은 마지막 층). 일반 Table 행은 그대로. live Chrome · WebKit: 변경 전 아래 선 하나 → 네 변.
- **드롭 뒤 행 아래 선이 남던 문제** (사용자 보고): RAC 는 드롭 직후 키보드 modality 를 켜 드롭된 행에 focus 테두리를 띄우는데, Gantt 행에서는 칸이 그 테두리를 가려 아래 선 하나만 남았다. 마우스로 놓았을 때만 RAC 다음에 pointer modality 로 되돌린다. 키보드 끌기는 focus 표시를 그대로 둔다.
- 테스트: `adr323GanttTable.test.tsx` 「Gantt 행 끌기 — RAC useDragAndDrop」 9 (샘플 Planning → Design 아래 · Design 위에 놓기 · Escape · 막대에서 시작한 끌기 · 누르는 동안 grip 제외 · 작성자 끌기 규칙 · 연결한 tree · customKey · children Gantt 의 key). 원복 RED: hook 없음 6 · `into` 무시 1 · 시간축 막기 1 · grip 제외 1 · drag 열 grip 1 실패. `ganttRowMove.test.ts` 4 (끌기 중 가상 스크롤 창이 옮겨 가도 행 key → 작업 key 를 다시 찾음 — 원복 RED) · `tableState.test.ts` Remember state `into` (원복 RED) · `ganttHierarchyMove.property.test.ts` (`into` 추가).
- live (Chrome · WebKit Preview, `.agent/runs/20261203-gantt-perf/live-reorder.mjs`): 마우스 — 페이지 첫 누르기로 Planning 을 끌어 옮김 · Project brief 를 Design 위에 놓아 Design 의 마지막 작업 · 끌기 그림 = 200 × 42 작업 카드 (시간축 없음) · 드롭 뒤 focus 테두리 0 (원복하면 Design 행에 남음, grip 제외를 원복하면 두 끌기 모두 무반응). 키보드 — Planning ↓4 · Project brief 를 Design 위에 · Escape 무변경 · 드롭 뒤 focus 표시 유지. 막대 끌기는 날짜만 바뀌고 행 끌기 0. 성능: 변경 전 · 후 prod dist 교대 2 쌍 — 세로 스크롤 · 가로 이동 · 막대 끌기 p95 16.7 ~ 16.8 ms 로 같음.

## [Gantt — 기본 크기 = 부모 폭 · Fit content 높이] - 2026-12-03

### Changed

- **새로 놓는 Gantt 의 기본 크기** (사용자 요청): 720 × 320 고정에서 Width 100 % (부모 폭) · Height Fit content (툴바 + 표 내용 높이) 로. 연결한 작업이 많으면 Gantt 가 그만큼 길어지고, 표 안 스크롤이 필요하면 Height 를 숫자로 둔다. 원본 template 값이라 이미 놓은 Gantt 중 크기를 쓰지 않은 것도 같이 바뀐다.
  - 위치: `packages/shared/src/catalog/document/ganttOrigins.ts` · 테스트 `catalogRuntime/__tests__/ganttFitContentHeight.test.ts` (기본 폭 = 부모 내용 폭 — 원래 template 에서 720 으로 실패). live: 새로 놓은 Gantt 가 1920 × 383 (빈 표본).
- **가상 스크롤 목록의 Canvas 높이가 Preview 와 달라 아래 요소가 어긋나던 문제** (Codex 종료 리뷰): Builder 는 행 표본만 그리고 나머지 영역을 DOM 이 까는 행 수만큼 비워 두는데 (ADR-157), 그 행 수를 「더 보기」 창 (100) 으로 읽었다 — 가상 스크롤 목록은 Preview 가 모든 행 높이를 깐다. Gantt 표는 `rowDisplay` 없이도 가상 스크롤이라 (`catalogRowDisplay`) 200 행 Gantt 가 Canvas 4,196 · Preview 8,296 이었다 → 둘 다 8,296 (400 행 16,496 = 16,496). 직접 가상 스크롤로 둔 Table 도 같다.
  - 위치: `apps/builder/src/builder/catalogRuntime/catalogDataRead.ts` `catalogBuilderBoundRows` · 테스트 `adr310BuilderPages.test.ts` 「a virtual-scrolled list's Canvas rows are every row」 (원복 시 100 으로 실패)

## [Gantt — 세로 스크롤 행의 요소를 줄이고 막대를 놓을 때 바뀐 행만 다시 계산한다] - 2026-12-03

### Fixed

- **Gantt 막대를 끌어 놓을 때의 멈춤** (사용자 보고 — 「ReUI · 우리 다른 표보다 부드럽지 않다」): Preview 에서 행 하나를 고칠 때마다 (막대 끌기 · 편집 저장 · collection 「수정 · 추가 · 삭제」 Do) 페이지의 모든 바운드 목록을, 그 창의 모든 행까지 다시 해석했다. 이제 그 collection 을 읽는 목록만 (저장 · 폐기 · 다시 읽기와 같은 범위) 다시 읽고, 같은 자리 · 같은 데이터인 행은 record 를 그대로 둔다. 200행 Gantt 에서 한 행 수정 뒤 다시 해석되는 행 record 60 → 1. production 빌드 · 950행 Gantt + 같은 collection 의 가상 Table 측정: 놓기의 긴 작업 4x CPU 419 → 233 · 237 ms, 1x 127 → 90 · 92 ms (두 번 측정).
  - **Why**: 세션 `edit` 가 `refreshRows()` 를 collection 없이 불렀고, 행 다시 읽기 (`rows`) 는 창 이동 · 재정렬과 달리 남는 행을 지키지 않았다.
  - 위치: `runtime/catalogPreviewSession.ts` `edit` · `runtime/compositionRoot.ts` (`refreshRows(ids, "values")` · `catalogChangedRowKeys`). 테스트 `adr323GanttTable.test.tsx` 「작업 한 행을 고치면 그 collection 을 읽는 목록만…」 · 「…창의 다른 행 record 는 그대로 둔다」 (수정 전 60행으로 실패) · `adr315GroupRows.test.tsx` 「a row edit in a virtual grouped Table…」 (묶음 합계는 따라가고 다른 행은 유지). 병합 열이 있는 표는 바뀐 행의 이웃도 다시 계산한다 — 편집이 표의 마지막 병합 쌍을 풀면 아래 칸 값이 계속 숨겨지던 것을 같이 막음 (`tableCellMerge.ts` 목록 표시 `merging` → resolver `runRowsOf`, 테스트 `adr315CellMerge.test.tsx` 「an edit that ends the table's only run…」, live: 200행 가상 Table 에서 p3 의 Type 을 고치면 p4 의 T2 가 다시 보임 — 수정을 되돌리면 숨은 채). live: 200행 평면 · 트리 Gantt 에서 막대를 놓으면 그 막대만 바뀌고 옆 막대는 같은 DOM 요소로 남으며, 트리의 부모 요약 시작일이 따라간다
- **Gantt 세로 스크롤 때 행마다 그리던 장식 요소**: 본문 시간축 칸의 주말 음영 · 작은 눈금 · 행 구분선 (행마다 9개 요소) 을 칸 배경 한 겹으로 그린다 — 행당 요소 33 → 24. 행 창이 움직일 때 툴바 컨트롤을 다시 그리지 않는다 (창 이동 1회에 6 → 0). 세로 스크롤의 체감 시간 차이는 측정 오차 안이었다 — 남은 차이는 공용 행 창 이동 (resolver) · RAC 가상 목록의 행 측정 비용이다.
  - 위치: `runtime/ganttTrackBackground.ts` · `tableTimelineColumn.components.tsx` · `ganttNavigation.components.tsx`. 테스트 `adr323GanttTable.test.tsx` 「본문 칸은 주말·눈금·행 구분선을 요소 없이 그린다」 · 「행 창이 움직여도 툴바 컨트롤은 다시 그리지 않는다」, G3 `adr323GanttParity` 9 (배경 층의 위치 · 크기를 Canvas 도형과 대조 — 좌표식을 바꾸면 실패)

## [Gantt — 시간축 가로 이동 · 확대가 표를 다시 계산하지 않는다] - 2026-12-03

### Fixed

- **Gantt 의 가로 이동 (wheel · 머리글 끌기) · Ctrl/Cmd wheel 확대가 끊기던 문제** (사용자 보고 — 「ReUI · 우리 다른 표보다 부드럽지 않다」): wheel 한 번마다 표 전체를 다시 계산했다 (열 투영 → 표 resolve, 가로 이동 profile 1,057 ms 중 1,033 ms). 이제 시간축 위치 (`offset` · `zoom`) 만 바뀐 쓰기는 표 상태에 남기고 시간축 칸 · 기간 글자만 다시 그린다. 열 투영은 막대 글자 · 눈금선 · 숨김 같은 표시 설정이 바뀔 때, 그리고 하루 축이 30분 시계 변경일에 들어가 열 최소 폭이 바뀔 때만 한다. wheel 은 한 프레임에 한 번 쓰고, 툴바는 기간 글자가 바뀔 때만 다시 그린다. Preview 950행, dev 서버 측정 (가로 이동): p95 프레임 1x 50 → 16.7 ms · 4x 233 → 33 ms, 긴 작업 1x 28건 1.7 s → 1건 0.1 s · 4x 40건 9.7 s → 1건 0.07 s. 세로 스크롤 · 막대 끌기 저장은 이번 변경 범위 밖이다.
  - **Why**: 시간축 위치가 열 숨김 · 순서와 같은 열 상태로 처리돼 (`CATALOG_TABLE_COLUMN_SLICES` 의 `timeline`) resolver 가 위치를 담은 시간축 글자를 표 record 에 다시 실었다.
  - 위치: `runtime/catalogTableController.ts` (`timelineViewOnly` · `subscribeTimelineView`) · `tableState.ts` (`catalogTimelineViewOnly`) · `tableTimelineDates.ts` (`ganttTimelineTrackShifts`) · `tableTimelineScene.ts` (view 덮어 그리기 · 캐시) · `useGanttScene.ts` · `tableTimelineColumn` · `ganttNavigation` · `ganttSplitter` (이동한 위치를 지키며 쓰기) · `tableTimelineEditing.ts` `ganttSceneNow` (저장 · 삭제 · 일정 만들기 · 작업 추가가 그려진 위치의 scene 으로 판정 — 이동으로 새로 보인 막대의 편집이 거절되던 것을 같이 막음). 테스트 `adr323GanttTable.test.tsx` 「가로 이동 · 확대는 표 열을 다시 투영하지 않고…」 (수정 전 투영 2회로 실패) · 「가로 이동으로 보이게 된 막대도 편집을 저장하고…」 (수정 전 저장 거절로 실패) · `adr323GanttTimeAxis.test.ts` (30분 시계 변경일 · scene 캐시 — 원복 시 실패)

## [Gantt — Height 「Fit content」 가 표 내용 높이를 따른다] - 2026-12-03

### Fixed

- **Gantt 의 Height 를 Fit content 로 두면 표가 40px 로 접히던 문제** (사용자 보고): 묶음이 툴바 + 40 (70px) 이 되고 표 내용은 밖으로 넘쳤다 — Canvas · Preview 둘 다. 표 자리를 basis auto (grow · shrink 1) 로 바꿔 고정 높이에서는 그대로 남은 칸을 채우고 (320 → 표 290, 600 → 570), Fit content 에서는 툴바 + 표 내용 높이 (383) 가 된다. 원본 template 값이라 이미 놓은 Gantt (툴바 + 표 묶음) 에도 그대로 적용된다 (저장 뒤 다시 읽기 포함).
  - **Why**: Gantt 원본의 표 자리가 `flex-basis: 0` 이었고 표는 `overflow: auto` 라 내용 최소 높이가 없다 — 높이를 정하지 않은 묶음에서 min-height 40 까지 줄었다.
  - 위치: `packages/shared/src/catalog/document/ganttOrigins.ts` · 테스트 `catalogRuntime/__tests__/ganttFitContentHeight.test.ts` (엔진 geometry + DOM flex-basis · 다시 읽기 · Undo — 원래 template 에서 실패). Gantt Canvas ↔ DOM parity 게이트 9 통과

## [요소 선택의 패널 비용 — ADR-330 Implemented] - 2026-12-03

### Changed

- ADR-330 을 닫았다 (Phase 3). production 빌드 전 · 후 전환 8 종에서 패널 카운터가 같고 JS 호출 총합은 −0.1 ~ −1.4% (1 회씩 — 단정하지 않음), wall-clock 은 지표마다 방향이 갈려 체감 속도는 확인하지 않았다. Builder 첫 번들 1,742,179 B (상한 1,745,000 안). Design 구획 유지 · Layers 패널 몫은 측정 기록으로 남는다.

## [요소 선택의 패널 비용 — 액션 바 버튼 유지 (ADR-330 Phase 2)] - 2026-12-03

### Performance

- **선택이 바뀌어도 액션 바 버튼을 다시 그리지 않는다**: 버튼 구성이 같으면 앞 버튼을 그대로 두고, 누르면 그 순간의 선택으로 실행한다 (`catalogRuntime/actionBar.ts` `stableActionBarModel`). 정렬 popover 도 memo. 개발 서버 22 페이지 선택 31 회에서 React 렌더 9,718 · 9,783 → 8,979 · 8,962 (−8.2%). JS 호출 총합 (V8) 은 측정 노이즈 폭 안이라 체감 속도는 확인하지 않았다.
- perf ratchet: 선택 부류 7 개의 React 렌더 상한 (등급 B) 을 낮췄다.

### Tests

- 액션 바: P → Q 뒤 Duplicate 가 Q 를 복제 · {P, Q} → {Q, R} 뒤 Group 이 Q · R 을 묶음 · undo 1 회 복귀 (렌더 테스트, 그린 명령으로 되돌리면 실패) · 같은 버튼 유지 · 누르는 순간 실행 (단위). live 스크립트 `apps/builder/scripts/adr330-action-bar-live.mjs` (⋯ Delete 포함).

## [Component 절 Overrides — 목록 대신 「N changed」 메뉴] - 2026-12-03

### Changed

- **Design 패널 Property 탭 · Component 절의 Overrides**: 재정의 항목을 절 안에 줄줄이 쌓지 않고, Select 모양 칸 하나 (「3 changed」) 로 보인다. 누르면 메뉴가 열린다 (Figma 의 Reset 메뉴와 같은 모양).
  - 메뉴 첫 묶음은 「Reset all changes」 · 「Push changes to component」 (원래 목록 위에 있던 두 버튼), 그다음은 자리별 묶음 — 머리글 = 자리 이름 (instance 자신은 컴포넌트 이름), 항목 = 그 자리의 바뀐 값. 항목을 누르면 그 값 하나가 되돌아가고 토스트 undo 로 복원된다 (동작은 그전 목록과 같다).
  - **Why**: 항목 수에 상한이 없어 재정의가 많은 instance 에서 아래 절이 밀려 내려갔고, 행마다 버튼을 그려 선택 비용이 늘었다. 이제 요소를 고를 때는 개수만 세고 (`catalogInstanceOverrideCount` — 행 객체 · 자리 이름 · 정의 읽기 없음), 행은 메뉴를 열 때만 만든다.
  - RAC `MenuTrigger` + `Menu` 다 (항목은 고를 값이 아니라 실행하는 동작 — Select · ListBox 가 아니다). 칸 모양은 Slot 넣기 칸과 같은 팝오버 trigger 정의, 메뉴 행은 빌더 메뉴 28 행. Builder initial JS gzip 1,741,476 B (상한 1,745,000 안).
  - 위치: `panels/properties/catalog/catalogOverrideRows.ts` (행 · 개수) · `CatalogOverridesMenu.tsx` · `.css` · `CatalogComponentSection.tsx`
- **패널 고르기 메뉴 · 팝오버 칸 — 빌더 Select · ComboBox 와 같은 행 칠 · 커서 · focus 링** (사용자 보고 · 「맞춰」 2026-12-03):
  - 메뉴 3 (행 `⋮` 메뉴 — Effect 추가 · Chart 행 · 격자 「Insert ▾」 등, 데이터 필드 고르기, Component 절 Overrides): RAC 의 focus 항목 하나만 `--bg-muted` (누름 `--bg-emphasis`) · 링 없음 · 손 커서. **Why**: 행 칠 규칙이 없어 hover 가 focus 링으로만 보였고 커서가 `auto` 라 글자 위에서 입력 커서였다. hover 행까지 칠하면 hover 행을 둔 채 방향키를 누를 때 두 행이 칠해진다 — RAC MenuItem 은 마우스 hover 때만 focus 를 옮긴다 (`useMenuItem` onHoverStart). 강제 색상 모드 (Windows 고대비) 는 배경 칠을 지우므로 그때는 focus 항목을 시스템 강조색 (`Highlight` · `HighlightText`) 으로 그린다 — Overrides 행의 「Reset」 보조색도 강조 글자색을 따른다 (그 색은 layer 밖 `CatalogOverridesMenu.css` 가 주므로 되돌림도 거기).
  - 팝오버 칸 4 (아이콘 · 글꼴 · Slot 넣기 · Overrides): 팝오버가 열린 동안 칸의 focus 링이 남는다 (`aria-expanded="true"` — Select 의 `[data-open]` 보강과 같은 자리). **Why**: focus 가 팝오버 (portal) 로 가서 칸의 `:focus-within` 을 잃었다.
  - 위치: `builder-popup-list.css` (메뉴 행 — 팝업 목록 정본에 함께) · `form-controls.css` (칸 링) · 게이트 `builderPopupList.static.test.ts` (f) · (g)
- **Component 절 접힘 유지**: 접은 Component 절이 다른 요소를 골라도 · 다시 열어도 접힌 채로 남는다 (다른 패널 절과 같은 저장 접힘 — 절 id `component`).
  - **Why**: 이 절은 id 없이 자기 상태로 접혀서 선택이 바뀌어 절이 다시 그려질 때마다 펼쳐졌다.

### Tests

- `catalogOverrideRows.test.ts` — 루트 Fill · 자리 patch · 숨김 · 상태 · breakpoint (visual · sizing · layout) · replace 가 다 있는 instance 에서 개수 = 메뉴 행 수 (원복 RED 4건: replace · 상태 · breakpoint visual · layout 중 하나를 세지 않으면 어긋남). `phase4e8Chrome.test.tsx` — 접은 Component 절이 다른 요소에서도 접힘 (id 를 빼면 실패) · 닫힌 칸은 항목 0 · 「N changed」 → 메뉴 항목 Reset · Reset all · Push · 자리 머리글.
- live `apps/builder/scripts/panel-popover-ring-live.mjs` 8/8 — 아이콘 · 글꼴 · Slot 넣기 칸이 열린 동안 링 · Add effect 메뉴의 칠한 행 하나 (hover 뒤 방향키에도) · 강제 색상 모드에서 방향키로 옮긴 항목 = 시스템 강조색 · 그 모드의 Overrides 「Reset」 글자 = 강조 글자색 (cascade) · 필드 고르기 메뉴는 그 화면에 연결 목록이 필요해 builder 문서의 cascade 만 (메뉴 class · 상태 속성 그대로의 요소).
- live `apps/builder/scripts/adr262-override-push-reset-live.mjs` 20/20 — Overrides 칸 「3 changed」 · 메뉴 묶음 · 항목 하나 Reset (→ 「2 changed」) · 토스트 undo · Push (다른 instance 확인 대화상자 · Canvas = Preview) · Reset all · Canvas 오른쪽 클릭 메뉴 · 숨김 행 · 긴 목록 (16 항목 — 팝오버가 화면 안에서 스크롤, End 로 마지막 항목) · Component 절 접힘 (다른 요소 선택 · reload 뒤) · 열린 동안 칸 링 · 칠한 행 하나 (hover 뒤 방향키에도 Enter 대상 하나) · 손 커서. 스크립트 fixture 를 ADR-279 (원본 자리에 instance) 에 맞췄고, Canvas 오른쪽 클릭은 Compare Mode 의 Canvas 쪽 절반을 누른다 (왼쪽 절반은 CSS 층). `adr261-instance-property-live.mjs` 의 fixture 도 같이 맞췄다 — 그 스크립트는 1a 단계에서 따로 낡아 있다.

## [Collection 필드 key 변경 — Object 이름 열] - 2026-12-03

### Fixed

- **필드 key 를 바꾸면 다른 열이 사라지던 문제**: Collection 필드 key 를 바꿀 때 행에 `__proto__` 열이 있으면 그 열이 행의 prototype 으로 들어가 사라졌고, 행에 없는 `constructor` 를 옛 key 로 바꾸면 이미 있는 대상 열이 지워졌다. 이제 행이 가진 key 만 보고 모든 열을 일반 열로 옮긴다 (`schemaMigration.ts` `renameRowKey`). 속성 테스트 (`schemaMigration.property.test.ts`) 가 찾았다.

## [main 단위 테스트 정리 — 실패 68 건 해소] - 2026-12-03

### Fixed

- **Components 탭의 Library 페이지가 열리지 않던 문제**: Table 카드의 「Types」 줄이 팔레트의 Gantt 변형 (`schedulePreset: "gantt"`) 을 Table instance 로 그려, Table 이 받지 않는 prop 이라 문서 검증에서 막혔다 (12-01 부터). 이제 팔레트가 실제로 넣는 Gantt 그룹 원본을 그린다 — 팔레트 넣기와 카드가 같은 함수 (`paletteInsert.ts` `catalogPaletteItemDefinition`) 를 읽는다.
- **Interactions 패널의 EventCalendar · Gantt When 이름**: 보기 · 일정 · 빈 시간 · 기간 · 작업 일정의 When 8 개가 i18n 키 그대로 보였다. 한국어 · 영어 이름을 넣었다.
- EventCalendar 의 오늘 열 제목 글자색이 `--accent` (칠 역할) 였다 — 글자 역할 `--accent-content` 로 (ADR-290, DOM · Canvas 둘 다).
- Chart 작성 안내가 같은 collection 에 묶인 다른 Table 을 아직 안 읽은 페이지에서 찾지 못할 수 있었다 — `recordsOfNode` (그 페이지를 먼저 채운다, ADR-307) 로 읽는다.
- 일정 편집의 필드 찾기를 `resolveField` 로 (ADR-152 — id 로 저장된 필드도 찾는다).

### Changed

- **Breaking**: library contract 94 → 95. Gantt 표 원본에 다른 컬렉션 원본처럼 기본 빈 상태 (IllustratedMessage — 「folder-open」) 를 넣었다 (사용자 결정 2026-12-03). 94 로 저장한 프로젝트는 열리지 않는다 (변환 없음).
- 단위 테스트 기본 시간 상한 5 초 → 30 초 (builder · shared · rendering). 4 core 클라우드 컨테이너에서 무거운 jsdom 통합 테스트가 한 건에 5 ~ 20 초라 부하에 따라 시간 초과가 났고, 초과한 테스트의 비동기 작업이 다음 테스트를 오염시켜 빈 목록 같은 가짜 실패를 냈다 (main 실패의 약 40 건).

### Tests

- 오늘 들어온 의도된 변경 (Gantt 그룹 정의 · EventCalendar 등록 · Chart 레이어 프리셋 줄 · 버튼 수 · 상태 규칙 수 · Calendar 시트 선택자 · 불변식 수정 F3) 을 못 따라간 테스트 기대값을 갱신했다. 낡은 테스트를 건너뛰거나 지운 것은 없다.
- 새 테스트: EventCalendar 주 보기의 빈 시간을 누르면 `onSlotSelect` 규칙이 돈다 (원복 RED 확인).

## [요소 선택의 패널 비용 — Design 구획 유지는 측정 기록 (ADR-330 Phase 1)] - 2026-12-03

### Notes

- **동작 변경 없음 — 시도한 변경을 측정 뒤 되돌렸다** (사용자 결정 2026-12-03 「올리지 않고 기록만」). Design 패널의 Property 구획을 요소가 아니라 자리 · type 으로 유지하면 구획 mount 는 같은 타입 전환에서 64 → 35 로 줄지만, JS 호출 수 (V8) 는 6,060,257 → 6,055,787 로 그대로였고 넓게 옮겨 고르기에서는 React 렌더가 약 5% 늘었다 — 유지된 구획이 새 요소의 값으로 다시 그려진다. 기록: ADR-330 breakdown §5.2. 다음 단계 (Layers · 액션 바) 의 판정은 V8 호출 총합과 React 렌더 수로 한다.

## [요소 선택의 패널 비용 — 측정 기준선 (ADR-330 Phase 0)] - 2026-12-03

### Added

- **패널 카운터 3**: 요소를 고를 때 Design 패널 구획 (`Section`) 이 새로 만들어진 수 · Layers 패널 commit 수 · 캔버스 액션 바 commit 수를 센다 (`catalogRuntime/panelCounters.ts` → 문서 층 카운터 `panelSectionMounts` · `layersPanelRenders` · `actionBarRenders`). 개발 · 테스트 · 하니스 빌드에서만 세고 일반 production 빌드에서는 아무것도 하지 않는다. 동작 변경 없음.
- **성능 ratchet 필수 키**: 등록된 필수 카운트가 측정 결과에 없으면 0 으로 읽지 않고 「측정 누락」 으로 push 를 막는다 (`perf-ratchet-gate.mjs` `grades.required`). production 빌드 보고 · 진단 선택열은 기준 등록에서 거부한다. 새 명령 `--rebaseline` (모든 run 을 한 번에 다시 잡고 오른 값 · 승인자 · 사유를 `rebaselines` 에 남긴다).
- **하니스 진단 옵션**: `perf-baseline.mjs --select-order same-type|cross-type|deselect` · `--design-tab layout|style|text` (ratchet 키 아님). commit probe 진단 스크립트 `perf-commit-probe.js` · `perf-commit-probe-summary.mjs`.
- ratchet 새 run `60:many-pages22` (선택 · 다중 선택 편집).

### Changed

- **ratchet 기준을 지금 main 값으로 다시 잡았다** (사용자 결정 2026-12-03): 11-26 기준은 recorder 해시가 달라 게이트가 측정 전에 멈췄고, main 코드가 seed 60 의 등급 A 37 키를 이미 넘어 있었다. 13 run 을 다시 재고 오른 A 189 키를 `apps/builder/perf/ratchet.json` `rebaselines[0]` 에 남겼다. 진단 채널 `reactRenderTop` 은 판정에서 뺐다.

### Tests

- `perf-ratchet-gate.test.mjs` 29 (새 3 — 필수 키 올림 · 제거 · 실측 0, 등록 거부, 기준 다시 잡기 · 원복 RED 포함) · `panelCounters.test.tsx`. 실측 (production 하니스 빌드, 22 페이지): Section mount 같은 타입 64 · 다른 타입 165 · 해제 90 · Style 탭 4 · 다중 선택 10 — 34 페이지 (노드 5,108) 도 같은 값. Design 시제품 같은 타입 64 → 35. 기록: ADR-330 breakdown §5.

## [Chart 강조 칸 — 규칙 · 항목 고르기 목록] - 2026-12-03

### Changed

- **Chart 「Highlight」 칸**: 쉼표로 적는 글자 칸이 고르기 목록으로 바뀌었다 (사용자 결정 2026-12-03 「모드 선택과 항목 고르기」). 「Rule」 구역 (Default · None · Largest · Smallest · First item · Last item) 과 「Items」 구역 (그 Chart 의 항목 이름) 에서 고른다.
  - 항목 이름은 그리는 경로가 강조 이름을 맞춰 보는 곳에서 기록한 것이라 목록과 그림이 갈리지 않는다 (범주 · 시리즈 · 단계 · 잎 · 날짜 — 종류마다 다르다). waterfall 은 늘 강조색인 합계 막대를 뺀다. 값이 모두 같으면 Largest · Smallest 를 내지 않는다.
  - None 은 혼자만 남고, 강조를 하나만 그리는 종류 (funnel · treemap · heatmap …) 는 새로 고른 항목 하나로 바뀐다. Default = 값 없음 (종류의 기본 강조). 저장 모양 (`highlight: string[]`) 은 그대로 — contract 변경 없음.
  - 항목 목록은 목록을 열 때만 계산한다 (scene 한 번 — 다른 칸 편집마다 계산하지 않는다). 칸은 지연 chunk 다 (Builder initial +392 B gzip → 1,740,709 B). Builder initial 상한을 1,740,000 → 1,745,000 B 로 다시 승인했다 (사용자 2026-12-03 — 앞 커밋에서 이미 초과, ADR-201 재승인 절).
  - 항목은 Canvas 가 그리는 record 의 props · 행으로 잰다 (`chartHighlightInput`) — 연결된 Chart 는 보기의 조건 · 정렬 · 묶기를 지난 행, 컴포넌트 instance 안 Chart 는 template 노드의 연결로 그린 행. 패널 계약 값을 읽으면 보기가 거른 항목이 목록에 남고, instance 안 자리는 계약에 연결이 없어 (`catalogTargetBinding` — node 대상만) template 표본 항목이 나왔다 (Codex 판독 2026-12-03 두 건).
  - 위치: `packages/rendering/src/chart/highlightOptions.ts` (`chartHighlightCandidates`) · `highlight.ts` (`captureHighlightCandidates`) · `apps/builder/.../properties/ChartHighlightField.tsx` · `useChartPropertyExtras.tsx`

### Tests

- `highlightOptions.test.ts` — 강조를 읽는 37 종류마다 (팔레트로 놓은 새 Chart 의 표본) 항목이 하나 이상이고, 항목 · Largest 가 그림을 실제로 바꾼다. `ChartHighlightField.test.ts` — 고르기 → 저장 값 규칙. live `apps/builder/scripts/chart-highlight-field-live.mjs` 9/9 (bar · funnel · gauge, Canvas · Publish 칠, 연결 + 보기 — 원복 RED: 수정을 빼면 보기가 거른 범주가 목록에 남는다, 컴포넌트 instance 안 연결된 Chart — 같은 원복 RED: template 표본 단계가 나온다).

## [요소 선택 — Layers 패널의 두 번째 갱신 제거] - 2026-12-03

### Changed

- Canvas 에서 요소를 고르면 Layers 가 그 행을 펼치는데, 펼친 행이 layout effect 를 거쳐 한 commit 늦게 와서 선택마다 패널이 두 번 그려졌다. 이제 선택과 같은 commit 에 온다 (`CatalogLayerTreeStore.snapshotWith`). 실측 (production 빌드, 22 페이지 fixture, 선택 구간 `--fixed-inputs --call-counts`): V8 호출 6,533,949 → 5,723,308 (−12.4%), React commit 130 → 112, 다시 그린 컴포넌트 20,824 → 18,478. 화면에 보이는 행은 같다.

## [builder 단위 테스트 — jsdom 을 worker 마다 한 번] - 2026-12-03

### Changed

- `pnpm -F @composition/builder test` 가 jsdom 을 테스트 파일마다 새로 만들지 않고 worker 마다 한 번 만든다 (`unit` project `pool: "vmThreads"` — 파일별 격리는 vm context 가 유지). 4 core 컨테이너 실측 (1,274 파일 · 10,788 테스트): 1,569 s → 913 s. 실패 목록은 그전과 같다 (부하 때 시간 초과로 실패하던 `adr310Pages` · `adr315GroupWindow` 는 통과로 바뀜).
- vm context 에서 돌지 않는 11 파일은 `unit-forks` project (그전 방식) 로 돈다 — 목록은 `vitest.config.ts` 의 `UNIT_FORKS_ONLY`. vm 에서만 실패하는 새 테스트는 그 목록에 더한다. `src/test/vmRealm.ts` 가 vm context 의 `crypto.subtle` · `structuredClone` 을 브라우저와 맞춘다.

## [Chart 격자선 — 「Grid lines」 None · Dashed · Solid 한 칸] - 2026-12-03

### Changed

- Chart 의 「Show grid」 스위치가 「Grid lines」 칸 (None · Dashed · Solid) 으로 바뀌었다 (prop `showGrid` → `gridLine`, 사용자 결정 2026-12-03). 모든 격자 경로 (공용 축 · 범주 family 의 값 축 · radar 고리 · funnel 단계 경계선 · candlestick) 가 같은 값을 읽는다 — 그전에는 점선이 bar · line · area · scatter 에만 적용되고 waterfall · histogram · lollipop · pareto · marimekko · radar · candlestick 은 늘 실선이었다.
- 격자가 켜져 있던 종류의 기본값은 Dashed (그 일곱 종류는 실선 → 점선), funnel 단계 경계선만 Solid. 새 Chart 의 binding 기본값은 None.
- **Breaking**: library contract 93 → 94. `showGrid` 를 가진 옛 문서는 열리지 않는다 (변환 없음).

## [ADR-328 — Chart 레이어의 결측값·대용량 데이터·범위 선택] - 2026-12-03

### Fixed

- Lollipop은 2만 행에 점 레이어 8개를 추가해도 표시 예산 안에서 그린다. 같은 범주의 둘째 행에만 있는 값 열도 읽는다.
- Box는 기본 측정값이 비어도 목표값을 해당 범주에 표시한다. 상자 통계와 표본 수는 실제 기본 측정값으로 계산한다.
- Candlestick은 점 레이어를 더한 뒤에도 봉 구간을 드래그해서 선택하거나 확대할 수 있다.
- Code 보기는 이동평균·추세의 잘못된 계산 설정을 저장 전에 거절한다. 이전 문서에 저장된 설정은 열어서 수정할 수 있다.

## [불변식 탐색 반례 수정 — undo · 큰 정수 key · waterfall 열 · 다시 열면 사라지는 값 · override 색인 · 다시 열리지 않는 문서] - 2026-12-03

암묵적 불변식 판정 (`packages/shared/src/catalog/__tests__/invariants/README.md`) 에서 나온 반례 열셋 (F1 ~ F13) 을 모두 고쳤다. I1 (거부된 transaction 은 아무것도 바꾸지 않는다) · I2 · I3 (undo · redo) · I4 (증분 색인 = 처음부터 만든 색인) · I6 (`revertCommit`) · I7 (합친 history) 는 경계 탐색에서 증명으로 올렸고, I5 (커밋된 문서는 다시 열린다) 는 다른 entry 를 읽는 검사를 모두 감사했다.

### Fixed

- `constructor` · `toString` 처럼 `Object.prototype` 이름의 prop · style 키를 지우는 편집의 undo 가 거부되어 그 뒤 undo 가 모두 막히던 것 — transaction 이 이전 값을 own 키로만 읽는다. `__proto__` 키는 거부한다 (F1).
- `bigInt` 값 표현 필드에 JSON 으로 들어온 `"007"` 이 그대로 저장되고 (글자 진입은 `"7"`), 그 값을 보내는 요청이 `SyntaxError` 로 실패하던 것 — 두 진입 모두 `"7"` 로 저장하고, 이미 저장된 값도 정규형으로 보낸다 (F4).
- waterfall CardView · GridList 에서 열 높이 차가 1px 근처일 때 Preview 가 Canvas 와 다른 열에 카드를 놓던 것 — DOM 배치도 엔진처럼 f32 로 더한다 (F5).
- 한 transaction 안에서 잘못된 값을 쓴 뒤 다른 op 가 덮어쓰면 커밋은 되는데 그 undo 가 거부되던 것 — 중간 값도 커밋 전에 검증해 transaction 을 거부한다 (F2).
- Table Cell 의 Width 를 Design 패널에서 쓰면 그 세션에는 보이다가 다시 열면 사라지던 것 — 다시 열 때 바뀌거나 사라지는 값 (Cell · Column 의 Styles 폭, TextField `type: number`, toggle 의 옛 `variant` 등) 은 쓸 때 `LOAD_REWRITES_VALUE` 로 거부하고, Cell 의 Width · Min W · Max W 칸은 꺼진다 (Cell 폭은 Column 의 것). Canvas 크기 손잡이는 Cell 의 높이만 쓴다 (F3).
- 한 transaction 이 library 정의의 override 를 다른 override 로 넘기면 (두 override 가 target 을 맞바꾸거나, 새 override 를 옛것을 지우기 전에 쓰면) 그 정의가 다시 열 때까지 project 기본값 없이 그려지던 것 — 색인 갱신이 옛 override 를 모두 지운 뒤 새것을 넣는다 (F6). 지금 명령은 이 순서를 내지 않아 실제 화면 재현은 없다.
  - **Why**: `graph.ts` `replace` 가 entry 마다 지우기 · 넣기를 번갈아 해서, 먼저 처리된 새 주인을 뒤 entry 의 지우기가 지웠다.
- 컴포넌트 입력 변수 (Design ▸ State) 의 타입을 바꾸면 instance 가 넘긴 옛 타입 값이 남아, 저장한 프로젝트가 다시 열리지 않던 것 — 타입 변경이 그 값과 맞지 않으면 거부된다. 바깥 컴포넌트의 instance 가 안쪽 컴포넌트 자리에 넘긴 값도 같다 (F10 · F12).
  - **Why**: 값은 정의의 속성을 거쳐 변수에 닿아 (두 단계) 변수를 바꾸는 step 이 그 instance 를 다시 검사하지 않았다. 이제 변수 · 정의의 속성이 바뀌면 instance 와, 그 instance 를 주소로 가리키는 entry 를 다시 검사한다 (`graph.ts` `validateStructuralDelta`).
- 필터 막대가 거르는 목록 하나를 다른 collection 에 연결하면 커밋되고 프로젝트가 다시 열리지 않던 것 — 연결이 거부된다 (F8, Chromium 에서 재현 · 확인).
  - **Why**: 막대의 「한 collection」 검사는 구조 step 에서만 돌았는데 연결 변경 (`setNodeBinding`) 은 구조 step 이 아니다. 이제 모든 step 이 그 step 이 쓴 entry 를 거르는 막대를 다시 검사한다 (`validateFilterScopeDelta`).
- 빈 `layout` · `responsive` · breakpoint 층 · override 의 빈 state 아래 값을 쓰고 undo 하면 그 빈 그릇이 돌아오지 않던 것 (보이는 것은 같다) — 그런 쓰기는 record 전체로 되돌린다 (F7).
- op 를 직접 만드는 경로 (Code 보기 · AI · 동기화) 에서만 닿던 세 가지 — 정의의 event 속성을 지운 뒤 남은 `property:` 규칙 · `emit` Do (F9), 연결 하나로 「모아서 저장」 collection 에 편집을 바로 보내는 규칙을 남기는 것 (F11), 해제한 Library 원본 사본의 노드를 그 binding (`"{isQuiet}"`) 과 함께 사본 밖으로 옮기는 것 (F13) — 을 커밋 때 거부한다. 각 명령 (속성 삭제 · 연결 · 이동) 은 이미 막고 있었다.
  - **Why**: 셋 다 검사가 다른 entry 를 두 단계 건너 읽는데, 그쪽이 바뀌는 step 이 검사를 다시 돌리지 않았다. 옮긴 subtree 를 걷는 검사는 capability 대상 검사와 합쳐, 시작점이 page 소유자까지 넓어졌다 (`transaction.ts`).

## [type-check 를 TypeScript 7 증분 검사로 · Layers 행 재렌더] - 2026-12-03

### Changed

- `pnpm type-check` (Stop hook 과 같은 명령) 의 컴파일러를 TypeScript 7 (Go 네이티브) 증분 검사로 바꿨다 — `scripts/tsc-native.mjs`, 루트 devDependency `typescript-native` (`npm:typescript@7.0.2`). 라이브러리 `typescript` 5.9 는 그대로다 (static test · 스크립트 · typescript-eslint 가 컴파일러 API 를 쓴다). 같은 4 core 컨테이너 비교: 전체 강제 실행 130 s → 32 s (기록 파일 있으면 8.5 s), shared 편집 뒤 113 s → 18 s, builder 편집 뒤 81 s → 5 ~ 10 s.
- builder type-check 는 컴파일러가 「error TS」 없이 실패하면 막는다 (전에는 검사 0 건이 PASS 로 보일 수 있었다).
- 요소 선택 때 Layers 의 보이는 행이 전부 다시 렌더되던 것 — 행이 들여쓰기 안내선 배열을 매번 새로 만들어 `memo` 가 듣지 않았다. 안내선은 값으로 비교한다 (`sameLayerItemProps`). 66 장 문서 선택 30 회: production V8 호출 7.15 M → 6.58 M (−8 %), dev React 렌더 12,632 → 10,858. 4x CPU 선택 지연은 측정 폭 안이다 (체감 미확인).
- TypeScript 7 이 새로 잡은 것: `RechartsChart` pie 조각 shape 의 union 추론 (분기로 나눠 같은 동작), `sample-data` 의 `@types/node` (7 은 `types` 기본값이 빈 목록).

## [ADR-328 Implemented · Phase 5 — Chart 레이어: 패널 · 프리셋 · Code 보기] - 2026-12-03

ADR-328 (Chart 레이어 — 한 좌표계에 여러 종류의 표식을 겹친다) 의 Phase 0 ~ 5 가 닫혀 Implemented. 본문은 [completed/328](adr/completed/328-chart-layers-shared-coordinate-marks.md).

### Added

- Design 패널 Chart 의 Series 구획에 「Layers」: 「Add layer」 로 레이어를 더하고 (8 개까지) 행마다 종류 · 값 필드 · 이름 · 색 · 축 · 아래 값 필드 · 계산과 그 종류의 옵션을 고친다. 행 메뉴로 위 · 아래 · 삭제.
- 프리셋 둘 — Bar 의 「Bar + line」 · Radial Bar 의 「Radial HUD」. 다른 프리셋을 고르면 레이어가 지워진다. Library 의 Chart 카드에 두 프리셋 표본.
- Code 보기에서 `layers` 를 배열로 읽고 쓴다. 어휘 밖 키 · 종류는 거절한다.
- Data 패널의 필드 사용처가 레이어의 값 필드 · 아래 값 필드를 센다.
- 연결 (보기) 을 바꿔 레이어의 열이 없어지면 그 칸만 비우고 패널이 「Choose a value field」 로 다시 고르게 한다 (다른 열을 대신 고르지 않는다).

### Fixed

- 묶고 합친 보기에 연결한 Chart 의 패널 열 선택지 (Category · Value · Series · 레이어 값 필드) 가 보기 결과가 아니라 컬렉션 필드로 나와, 고른 열이 그려지지 않던 것.
- Radial Area 의 「Line Width」 칸이 3 을 보이는데 그림은 2 로 그리던 것 (기준값을 2 로).
- 범례에서 base 시리즈를 숨기면 레이어 값이 행 상한 (20,000) 밖의 행까지 더하던 것, 한 범주의 행이 아주 많을 때 (약 1 만) 숨기면 Chart 가 그려지지 않던 것.
- 범주 필드를 적지 않은 Chart (기본 열 `category`) 에서 선 · 면 · 막대 레이어를 골라도 규칙의 `!item` 이 비던 것.
- 행 상한 (20,000) 을 넘는 원천에서 레이어를 고르면 규칙의 `!item` 값이 툴팁과 달랐던 것 (상한 밖 행까지 더했다).

## [ADR-328 Phase 4 — Chart 레이어: 범위 띠 · 계산 선 · family · radar base] - 2026-12-03

### Added

- 면 레이어가 두 값 사이를 칠한다 (범위 띠 — `valueLow`). 값 축은 두 값의 범위만 넣는다.
- 선 레이어가 값 대신 이동 평균 · 추세를 그린다 (`derive`). 전체 범주에서 계산하므로 범주 창을 옮겨도 선이 그대로다. 계산 선은 고를 수 없다 (행의 값이 아니다).
- Lollipop · Waterfall · Candlestick · Box 위에 선 · 점 레이어를 얹는다. Radar 위에 면 · 점 레이어를 얹는다 (Preview · Publish 도 같은 그림).
- Pareto · Dumbbell 은 레이어를 받지 않는다 (진단 `layers.unsupportedBase`).

### Fixed

- 레이어의 「Dot Position」 이 base 종류로 판정돼 막대 위 선 레이어에서 무시되던 것.
- Lollipop 에서 같은 범주의 행이 여럿일 때 선 레이어가 첫 행의 값만 읽고 점 레이어의 선택이 다른 행을 가리키던 것.

## [ADR-328 Phase 3 — Chart 레이어: 직교 묶음 (Preview · Publish · 선택)] - 2026-12-03

### Added

- 레이어가 있는 Bar · Line · Area · Scatter 가 Preview · Publish 에서 Canvas 와 같은 그림으로 나온다 (hover 툴팁 · 범례 숨김 · 범주 창 Slider 포함). 창을 끝까지 옮기면 base 와 레이어가 같은 범주를 그린다.
- 레이어 표식을 고를 수 있다: 점 레이어의 점은 그 행, 선 · 면 · 막대 레이어는 그 범주. 규칙의 `!item` 은 점이면 원본 행, 범주 레이어면 범주 열과 그 값을 준다. Table 행 선택 (원본 행 key) 을 Chart 의 선택으로 넘기면 그 행의 점이 고른 것으로 칠해진다.

### Fixed

- 막대 안에 놓인 선 레이어의 점을 눌러도 막대가 골라지던 것 — 위에 그린 점이 먼저다 (낮은 막대는 점 둘레 4px 밖이면 막대).
- 원본 행 key 로 고른 점을 다시 눌러도 해제되지 않던 것 (극좌표 포함).

## [ADR-328 Phase 2 — Chart 레이어: 직교 묶음 (Canvas)] - 2026-12-03

### Added

- Chart 의 `layers` 를 Bar · Line · Area · Scatter 가 받는다: 막대 위의 선 · 선 위의 막대 · 면 위의 점처럼 같은 범주 축 · 값 축에 다른 표식을 겹친다. 값 축은 base 와 레이어 값을 모두 담고, 막대 레이어가 있으면 선 · 면도 칸 가운데에 놓인다. 시간 · 수 축 위의 막대는 가장 가까운 두 점 사이의 90 % 폭이다.
- 레이어의 `axis: "secondary"` — 단위가 다른 값을 반대 변의 둘째 값 축에 자기 눈금으로 그린다 (하나). 100 % 누적 막대 · 면 위의 레이어는 늘 둘째 값 축에 그린다.
- 레이어는 base 의 범주 창 · 구간 집계를 따르고, 범례 · 툴팁 줄 · 숨김에 base 시리즈 뒤로 나온다. base 시리즈를 숨겨도 레이어 값은 그대로다.

### Changed

- 레이어를 받지 않는 종류에 `layers` 가 있으면 어느 종류든 진단 (`layers.unsupportedBase`) 이 나온다.

## [ADR-328 Phase 1 — Chart 레이어: 극좌표 묶음] - 2026-12-03

### Added

- Chart 의 `layers` (최대 8 개): Radial Column · Radial Area · Radial Scatter 위에 같은 묶음의 다른 표식을 겹친다 — 레이어마다 종류 · 값 필드 · 이름 · 색 · 반지름 띠 (`radius` — 안쪽 · 바깥 %) 와 그 종류의 모양 옵션. 레이어는 Chart 의 행을 같이 읽고 범례 · 툴팁 · 범례 토글에 시리즈 하나로 나온다 (선택 연동은 뒤 Phase). 패널의 「Layers」 컨트롤은 뒤 Phase — 지금은 문서 명령으로만 쓴다.
- 레이어의 값 필드는 `#필드 id` 로 가리킬 수 있고 (필드 이름을 바꿔도 따라간다), Data 패널의 필드 사용처에 나온다. 데이터 원천을 바꾸면 새 원천에 없는 레이어 값 필드는 비워 둔다.
- 레이어 진단: 모양이 틀린 항목 · 받지 않는 종류 · 중복 id · 값 필드 없음 · 9 번째부터 · 점이 예산을 넘으면 고르게 솎은 수.

### Changed

- 문서 contract 92 → 93 (Chart `layers` — 값 종류 `chartLayers`).
- 레이어가 있는 Chart 에서는 겹친 표식 중 맨 위에 그려진 것이 hover · 선택 대상이다 (레이어 없는 Chart 는 그대로).

## [EventCalendar 일정 띠 · 시각 표시 · 모양 정리] - 2026-12-03

### Changed

- 여러 날 일정은 월 보기의 주 행과 주 · 일 보기의 종일 행에서 이어진 띠 하나로 그린다 (전에는 칸마다 끊겨 제목이 반복됐다).
- 일정은 Gantt 작업 막대와 같은 모양 (일정 색의 옅은 칠 · 둥근 모서리 · 굵은 이름) 으로 그리고, 색 이름은 Gantt 막대와 같은 Badge 색 이름을 쓴다.
- 월 일정에 시작 시각 (자리가 있을 때), 시간 격자 일정에 시각 범위 (둘째 줄) 를 표시하고, 넘친 일정은 「+N more」 로 적는다.
- 월 보기의 요일 머리 · 날짜 숫자는 Calendar 와 같은 모양이다 — 가운데 정렬, 오늘은 숫자 아래 점. 주말 칸에 옅은 바탕을 둔다.
- 주 · 일 보기: 눈금 글자와 가로선을 정시마다 두고 (칸 길이와 무관), 열 제목을 「Mon 23」 형식으로 바꿨다. 종일 행에 이름을 붙였다.
- 일정 목록은 GridList 의 행 모양 그대로다 — 이름 아래 시각, 앞에 일정 색 점.
- 머리줄 순서를 오늘 · 이전 · 다음 · 기간 제목 · 보기 전환 · 일정 만들기로 바꾸고 버튼을 Gantt 탐색 도구와 같은 모양 (secondary · S) 으로 맞췄다. 새로 놓는 EventCalendar 의 기본 크기는 880 × 640 이다.

### Fixed

- EventCalendar 머리줄의 이전 · 다음 버튼이 Preview · Publish 에서만 variant · size 없이 그려지던 것 (Canvas 와 다름).

## [Gantt 막대 · 탐색 도구 모양 정리] - 2026-12-03

### Changed

- Gantt 작업 막대의 모서리를 둥글게 하고 높이를 20px로 키웠다. 진행률이 100% 미만이면 진행 구간 끝에 선을 그리고, 막대 이름은 12px로 표시한다.
- 좁은 막대의 이름은 막대 뒤에 표시한다. 뒤쪽 자리가 막대 안보다 좁으면 (시간축 끝에 붙은 막대) 안쪽에 둔다. 설정 메뉴에서 안쪽·바깥쪽·자동을 고를 수 있으며 기본값은 자동이다.
- 요약 막대는 양 끝에 표시를 두고 뒤에 진행률(%)을 적는다.
- 시간축 눈금 글자를 12px 보통 굵기의 옅은 색으로 바꿨다. 일 보기의 시간 눈금 최소 폭은 42px이다.
- 화면 밖 일정으로 이동하는 버튼을 가장자리의 20px 원형 버튼으로 바꿨다.
- 탐색 도구의 년월을 Calendar 헤더와 같은 모양(이전·제목·다음)으로 바꿨다. 년월을 눌러 여는 날짜 선택 달력은 없앴다. 기간 이동은 이전·다음·오늘 버튼과 설정 메뉴로 한다. 탐색 도구의 부품이 바뀌어 이전 버전(contract 92)으로 저장한 프로젝트는 열리지 않는다.
- Canvas와 Preview·Publish가 같은 치수로 그린다.

### Fixed

- Gantt의 시간축 열을 다른 유형으로 바꾸면 Compare mode의 Preview 탐색 도구에 이전 년월이 남던 문제를 고쳤다. 되돌리면 년월이 다시 표시된다.
- 시간축 열이 없는 Gantt에서도 이전·다음·확대·축소·설정 버튼의 이름(보조기기용)이 유지된다.

## [Chart 전체 읽기와 표식 선택 수정] - 2026-12-03

### Fixed

- 총건수가 없는 번호 페이지 API도 정확히 10,000행이면 Chart에 표시한다. 값 열을 범례에서 숨기면 Chart 규칙의 `!item` 조회에서도 빠지고, 다시 표시하면 복원된다.
- CSS로 크기를 조절한 Chart에서도 클릭한 막대와 실행되는 항목이 일치한다.

## [Gantt 가상 행, 리소스 일정과 계획 기준선] - 2026-12-02

- Gantt 작업 편집에서 달력 하나로 작업 기간을 선택한다. 날짜 단위 작업은 마지막 날까지 포함해 표시하며, 마일스톤은 날짜 하나로 편집하고 종료일을 추가할 수 있다.

- Gantt 시간축을 가로로 스크롤해 막대 일부만 보일 때도 작업 이름을 보이는 막대의 왼쪽에 맞춘다.
- Gantt 작업 막대의 시작일·종료일·진행률 조절 영역에 마우스를 올리면 해당 핸들 하나만 표시한다. 핸들의 너비는 2px이며 막대의 높이와 작업 색상을 따른다.
- Gantt 작업 및 일정의 추가·수정 폼에 Badge 색상 25개를 격자로 표시한다. 색상 견본을 클릭하거나 방향키로 선택할 수 있다. 기본 막대는 회색이며, 진행률은 선택한 색의 진한 톤으로 표시한다. Collection에서는 매핑된 색상 필드에 선택을 저장한다.
- Gantt의 주말·휴무일은 날짜 헤더에 옅은 단색으로, 본문에는 135° 사선으로 표시한다.
- Gantt 오른쪽 시간축에서는 자식 없는 행의 일정을 편집할 수 있다. 첫 자식을 추가하면 부모의 막대는 읽기 전용 요약으로 바뀌고, 마지막 자식을 제거하면 부모의 일정을 다시 편집할 수 있다.
- Preview와 Publish에서 Gantt 상단의 **작업 추가**로 Planning과 같은 단계의 작업을 만들거나 상위 작업을 선택해 하위 작업을 추가할 수 있다. CMS에 연결하면 Collection의 생성·저장 설정을 따른다. 새 부모와 자식을 함께 저장할 때 행별 API에는 부모를 먼저 보내고, 서버가 부여한 키로 자식을 연결한다.
- Gantt의 기본 작업 목록에서 Planning과 Design 그룹을 펼치거나 접을 수 있다. Builder에서는 작업 아래에 행을 추가해 하위 작업 목록을 만들 수 있다. 그룹을 접어도 요약 막대에는 하위 작업의 기간과 진행률이 반영된다.
- Gantt 헤더를 두 행으로 나눴다. 위에는 작업 목록 제목과 기간을, 아래에는 시간축 눈금을 표시한다. 주 보기에서는 날짜와 요일이 작업 막대 위의 개별 칸에 정렬된다.

- Gantt의 오늘·보기·기간 이동·확대·일정 추가를 표 위의 탐색 도구로 옮겼다. 표를 스크롤해도 탐색 도구는 제자리에 있고, 같은 페이지의 Gantt마다 독립적으로 동작한다.
- Canvas의 GanttNav에서 오늘 버튼, 보기 Select, 기간 헤더와 각 아이콘을 개별 선택하고 편집할 수 있다. 날짜 선택은 공용 Calendar를 사용한다. 작업 목록의 기본 행 선택은 꺼져 있으며, Table에서 체크박스 선택을 켜면 전용 열에 표시된다.
- Gantt를 삽입하면 가상화된 작업 목록과 시간축이 열린다. 목록 너비를 방향키나 포인터로 바꾸고, 행을 선택하거나 순서를 바꿀 수 있다.
- 같은 리소스의 일정은 한 행에 표시하고 겹치는 막대에는 별도 레인을 배정한다. 빈 구간에서 일정을 만들고, 다른 리소스로 옮기거나 편집 폼에서 삭제할 수 있다.
- 계획 대비 실적, 위반된 의존선, 반복 일정의 개별 회차, 휴무일과 겹침 정책을 지원한다. 시간축 메뉴에서 막대 이름 위치와 격자선을 바꿀 수 있다. [ADR-323 Gantt 설계](./adr/design/323-timeline-event-calendar-gantt-breakdown.md#55-gantt--table-의-시간축-열-phase-6--7)

## [ADR-323 Gantt 시간축을 ReUI 달력 보기로 변경] - 2026-12-02

- 일·주·월·분기·년을 선택하면 기준 날짜가 속한 기간의 눈금과 작업을 함께 표시한다. 일 보기에는 시각, 주·월에는 날짜, 분기에는 주, 년에는 월이 표시된다.
- 일 보기의 시간 눈금은 최대 축소에서도 `11:30`처럼 시와 분을 모두 표시한다. 좁은 표에서는 시간축을 가로로 탐색할 수 있다.
- 일 보기에서는 날짜만 있던 작업도 15분씩 편집할 수 있고, 주~년 보기에서는 하루씩 이동하거나 양 끝을 조절할 수 있다. 1월 29–31일의 이틀 작업을 2월 28일로 옮기면 끝은 3월 2일(미포함)이다.
- 시간축에서 가로로 스크롤해 가까운 날짜를 보고, 메뉴에서 이전·다음 기간 또는 오늘로 이동할 수 있다. [ADR-323 시간축 명세](./adr/design/323-timeline-event-calendar-gantt-breakdown.md#55-gantt--table-의-시간축-열-phase-6--7)

## [ADR-323 일정 편집과 Gantt 요약·진행률 수정] - 2026-12-02

### Fixed

- EventCalendar와 Gantt에서 표시 값이 다른 행의 id와 같아도 선택한 일정·작업만 수정한다. 일정 제목만 저장하면 폼을 열어 둔 사이에 바뀐 예약 시간이 보존된다.
- 편집 가능한 일정의 폼에서 키보드로 자원을 변경하거나 기존 일정을 삭제할 수 있다.
- EventCalendar의 달력 머리와 격자 사이에 지정한 8px 간격이 Preview와 Publish에도 적용된다.
- Gantt 부모를 접어도 자식 전체의 기간을 요약 막대에 표시한다. 일부만 보이는 작업의 진행률 손잡이는 전체 작업 기간을 기준으로 움직인다. [ADR-323 구현 리뷰](./adr/reviews/323.md)

## [ADR-327 Implemented — Phase 6: Chart · Table 의 Design 패널 안내 · 실행 알림 번역] - 2026-12-02

실행해 봐야 알 수 있던 Chart · Table 의 상태를 Builder 의 Design 패널이 미리 알려 준다 (ADR-327 Phase 6). 이것으로 ADR-327 (Chart 상호작용 표면 — Phase 0 ~ 6) 이 Implemented 다 — [본문](./adr/completed/327-chart-interaction-surface-selection-state.md).

- 선택을 켠 Chart 의 Collection 절: key 열 값이 겹쳐 여러 행이 함께 선택될 때, key 열이 없어 행 번호가 key 일 때, 같은 데이터의 Table 과 key 열이 달라 선택 key 를 나눠 쓸 수 없을 때 (두 열 이름과 함께) 안내가 나온다.
- 데이터를 읽는 Chart 의 Collection 절: endpoint 가 전체 수도 쪽도 알리지 않아 실행 때 일부만 그려질 수 있을 때, 행이 1만을 넘어 그릴 수 없을 때 안내가 나온다.
- FilterBar 범위에 든 Table 의 State 절: 검색 열 중 데이터 필드가 아닌 열 · 역할 이름 열이 있어 검색이 Table 에만 남을 때 그 열 이름을 알려 준다 (검색이 있는 Table 만).
- 실행 화면의 Chart 알림 네 가지 (「행이 너무 많아 그릴 수 없습니다」 · 「모든 행을 불러오지 못했습니다」 · 「모든 행을 불러오는 중…」 · 「데이터의 일부만 표시될 수 있습니다」) 가 방문자 언어 (en · ko) 로 나온다. 전에는 영어만.
- Design 패널의 「Selected Marks」 칸이 한국어 (「선택한 표식」) 로 나온다.
- 첫 화면 번들: 데이터 연결 코드가 실행 저장소 전체를 끌어오던 것을 떼어 Builder 첫 화면이 4.7 KB 줄었다. 그래도 1,735,334 B 로 상한 1,705,000 B 를 넘어 (reaviz 새 종류 · ADR-327 · Gantt 가 쌓인 값) 상한을 1,740,000 B 로 재승인했다 (사용자 결정 2026-12-02).

## [ADR-327 Phase 5 — FilterBar 범위 안 Table 검색을 Chart 도 따른다] - 2026-12-02

FilterBar 범위에 든 Table 의 검색 칸으로 찾으면 같은 범위의 Chart · 다른 목록도 그 검색으로 좁혀진다 (ADR-327 Phase 5, 사용자 결정 5).

- 검색 열은 Table 의 검색 열 (「Searchable」) 그대로이고, Table 의 「Search match」 가 유사 (fuzzy) 면 Chart 도 같은 행을 찾는다. 찾은 순서로 다시 줄 세우는 것은 Table 만 — Chart 는 원래 순서.
- 검색은 Table 검색 칸에만 보인다: FilterBar 칩이 아니고, 적용 조건 수 · 「필터 변경」 에 세지 않으며, 「지우기」 · 프리셋 · 규칙의 필터 Do 가 검색을 지우지 않는다. 한 범위에 Table 이 둘이면 검색 하나를 같이 쓴다.
- 검색은 주소와 브라우저 기억에 남지 않는다 — 다시 열면 검색 없이 시작한다 (전에는 남았다).
- 범위의 다른 목록이 그 검색을 읽을 수 없으면 (예: 묶은 보기 Chart) Table 만 검색한다. Table 의 검색 열 중 데이터 필드가 아닌 열이나 역할 이름 열 (label · description · icon · value) 이 있을 때도 같다 — Chart 는 Table 이 아니라 collection 을 직접 읽기 때문이다. 범위 밖 Table 은 전과 같다.
- 서버 데이터에서 검색을 칠 때 요청은 마지막 글자로 한 번만 나간다.
- 확인: live `apps/builder/scripts/adr327-p5-live.mjs` 8/8 · 원복 RED. [ADR-327 Phase 5 기록](./adr/design/327-chart-interaction-surface-selection-state-breakdown.md#phase-5-2026-12-02-g5-닫힘)

## [ADR-327 Phase 4 — Chart 범례 토글 · 시리즈 숨김 · 강조 Do] - 2026-12-02

Chart 의 범례로 시리즈를 숨기고, 규칙으로 숨김 · 강조를 바꾸게 했다 (ADR-327 Phase 4).

### Added

- **범례 토글 (`Legend toggle`, Behavior)**: 켜면 범례 항목마다 RAC `ToggleButton` — 누르면 그 시리즈 (pie 는 조각) 가 숨고 범례에는 흐리게 남는다. 다시 누르면 보인다. 「기타」 묶음 · 값 열 범례는 누를 수 없다.
  - 위치: `packages/shared/src/components/chart/legendToggles.tsx` · `Chart.components.tsx`
- **Design 칸 「Hidden series」**: 처음 숨길 범례 항목을 고른다 (`defaultHiddenSeries`). Canvas 와 Publish 가 같은 그림이다.
- **Interactions**: Chart When 「On hidden series change」 (`!event.keys`) · Do 「Hide series」 · 「Show series」 · 「Show all series」 (값 = 대상 Chart 의 범례 항목에서 고름 — 범례가 없는 대상 (sonar · bump) 은 글자 칸) · 「Highlight」 (항목 이름 또는 max · min · first · last) · 「Clear highlight」.
  - 위치: `packages/shared/src/interactions/concepts/chart.ts` · `componentInteractionSpecs.ts`

### Changed

- **family 종류의 시리즈 숨김**: marimekko · stream · skyline · radialArea · radialScatter · radialColumn 도 숨긴 시리즈를 그리지 않는다 (Phase 2 는 Recharts 종류만 걸렀다).
  - 위치: `packages/rendering/src/chart/families/category/*` · `hiddenSeries.ts`

### Notes

- 저장 계약 92. 범례 토글을 켜지 않은 Chart 는 그대로다.
- 확인: live `apps/builder/scripts/adr327-p4-live.mjs` 10/10 (마우스 토글 · When · Do 셋 · 강조 · pie · marimekko · Design 칸 → Publish · skyline 모두 숨김 · Interactions 값 칸) · 원복 RED 5/5. [ADR-327 Phase 4 기록](./adr/design/327-chart-interaction-surface-selection-state-breakdown.md#phase-4-2026-12-02-g4-닫힘)

## [ADR-327 Phase 3 — Chart 표식 선택 · 실행 (listbox)] - 2026-12-02

Chart 의 표식을 고르고 실행하는 규칙을 Table 과 같은 RAC 규칙으로 열었다 (ADR-327 Phase 3, 사용자 결정 4 = listbox · 한 줄 순서).

### Added

- Chart 의 「Selection mode」 (None · Single · Multiple) · 「Disallow empty selection」 칸 (Behavior) — 선택을 켜면 Collection 의 「Key」 칸이 보인다. 표식을 누르거나 Space 로 고르고 Esc 로 지운다. 고른 것 밖은 neutral 로 칠한다.
- Interactions 의 Chart When — 「On selection change」 · 「On item action」. 값 고르기의 「Selected item」 은 그 Chart 가 그린 항목의 필드 (histogram 은 binStart · binEnd · count). 실행만 있는 Chart 는 누르기 · Enter 가 실행이고 툴팁을 꺼도 된다. Meter · Gauge 처럼 대상이 하나인 Chart 의 항목 = 모든 행을 합친 값.
- 누르기는 그린 막대 · 조각 · 점과 주 버튼만이다 (범주 띠의 빈 자리 · 오른쪽 버튼은 아무것도 하지 않는다).
- 선택 · 실행을 켠 Chart 의 그림 영역은 `role="listbox"` — 방향키는 범주 → 시리즈 순서로 표식 하나씩, 가리킨 · 고른 표식을 보조기기가 읽는다 (「Mon, b 6」 · 순번).

### Notes

- 저장 계약 91. 선택 · 실행을 켜지 않은 Chart 는 그대로다. 중복 key 경고 (`rows.duplicateKey`) 는 아직 화면에 표시하지 않는다 (Phase 6).
- 확인: live `apps/builder/scripts/adr327-p3-live.mjs` 13/13 (Chart → 변수 → Table 거르기 · Table → 변수 → Chart · `idKey` · `fieldMap.value` Table · 중복 key · 숨김 기본값 · histogram · Meter · 접근성 트리 · 빈 띠 · 오른쪽 버튼 · 페이지 이동) · 패널 값 고르기 · 칸 표시 (chrome-devtools-mcp). VoiceOver 청취는 ADR 최종 완료 때 (사용자 결정). [ADR-327 Phase 3 기록](./adr/design/327-chart-interaction-surface-selection-state-breakdown.md#phase-3-2026-12-02-g3-닫힘)

## [ADR-327 Phase 2 — Chart 대상 통일 · 선택 칠 · 시리즈 숨김 (두 consumer 대칭)] - 2026-12-02

Chart 의 hover · 선택 · 숨김을 Canvas 와 Preview · Publish 가 같은 scene 에서 읽게 했다 (ADR-327 Phase 2, 사용자 결정 3 = neutral).

### Changed

- 막대 · 선 · 면 · 산점도 · pie · radar · radial 의 hover · 방향키 · 툴팁 대상을 scene 이 낸다 — Recharts 툴팁 대신 family 와 같은 공용 대상 hook. 막대 밝기 · 배경 막대는 가리킨 범주만 다시 그린다. 의도한 차이: 대상이 없는 Chart (툴팁 · 선택 · 동기화 모두 꺼짐) 는 Tab 자리가 없고, radar 안내선은 점선이다.
- 선택 (`selectedKeys` · `defaultSelectedKeys`) 이 있으면 고른 표식 밖을 neutral 로 칠한다 — 범주 × 시리즈 칸 단위, family 37 종류 포함 (sankey 흐름 · chord 띠 · word cloud 낱말 · bump 선 …). 선택이 있으면 작성한 강조는 꺼진다. 선택을 켜지 않은 Chart 는 그대로다.
- 시리즈 숨김 (`hiddenSeries` · `defaultHiddenSeries`) — 범례 항목 (시리즈 또는 pie · 범주색의 범주) 을 그림에서 빼고 값 축 · 누적 · 창 · 집계를 다시 푼다. 범례는 흐리게 남고, 모두 숨기면 「No data」.

### Notes

- 선택 · 숨김 기본값을 Builder 에서 켜는 칸은 아직 없다 (Chart binding — Phase 3 · 4). family 종류의 숨김은 Phase 4 (범례 토글과 함께, 사용자 결정 2026-12-02).
- 확인: 두 consumer parity 8 (선택 · 100% 누적 하나 남김 · 열 모드 빈 칸 · 집계 bucket 경계 · radial · pie 범주 · 모두 숨김 · family) · 선택 변경 frame p95 2.9 ms (산점도 1,000 점 — 대조군 1.2 ms, 불리한 경우 최대 p95 10.3 ms) · live `apps/builder/scripts/adr327-p2a-live.mjs` 7/7 · `adr327-p2e-live.mjs` 5/5. [ADR-327 Phase 2 기록](./adr/design/327-chart-interaction-surface-selection-state-breakdown.md#phase-2-2026-12-02-g2-닫힘)

## [ADR-327 Phase 1 — Chart 의 데이터 경로: 범위 조건 · 모든 쪽 · 행 key · `!item`] - 2026-12-02

Chart 가 읽는 행을 같은 화면의 Table · 원천과 맞췄다 (ADR-327 Phase 1, 사용자 결정 2 = 권장안).

### Fixed

- **FilterBar 범위에 든 Chart 가 조건을 건너뛰던 것** (R10 · F4): 로컬 행을 읽는 Chart 도 범위의 조건을 적용한다. 범위가 Table 을 「User 2」 하나로 좁히면 같은 범위의 Chart 도 그 행 하나만 그린다 (전에는 6 행 그대로). 지금 FilterBar 를 쓰는 화면의 Chart 그림이 바뀐다 — ADR-320 이 뜻한 동작이다. 정렬과 fuzzy 순위는 Chart 에 적용하지 않는다 (행 순서는 Chart 의 역할이 정한다).
- **쪽으로 나뉘는 API 의 Chart 가 첫 쪽만 그리던 것** (F11): Chart 는 자기 조회의 모든 쪽을 읽는다 — 보기 없는 Chart (5 행 중 2 → 5), 서버가 묶어 두 쪽으로 답한 보기 (도시 1 → 2), 다른 목록과 다른 보기를 읽는 Chart (자기 보기 목록의 모든 쪽). 로컬 상한 (10,000 행) 을 넘으면 그 Chart 만 비우고 「Too many rows to chart」 를 알린다 — 같은 collection 의 다른 목록 (Table · ListBox) 은 첫 쪽과 「더 보기」 를 그대로 갖는다.
- **끝을 알 수 없는 응답** (total 도 쪽 선언도 없음): 받은 행을 그리고 「May show part of the data」 를 Chart 오른쪽 아래에 알린다 (`role="status"`). 전에는 받은 2 행의 합 (21) 을 전체 (34) 처럼 그렸다. Builder 패널의 안내는 Phase 6.
- **Chart 의 알림 넷** (`role="status"`, 오른쪽 아래): 상한 초과 「Too many rows to chart」 · 쪽을 받지 못함 「Could not load every row」 (「더 보기」 로 그 쪽이 오면 나머지를 다시 읽는다) · 남은 쪽을 읽는 중 「Loading every row…」 (부분 합을 완성처럼 그리지 않는다) · 끝 모름 「May show part of the data」.
- **쪽 번호 endpoint (`suffix` · Page size) 를 보기 없이 읽는 목록이 첫 쪽만 반복 요청하던 것**: 첫 쪽부터 쪽 번호와 크기 (`_page=1&_limit=N`) 를 싣는다 — 서버 기본 크기가 더 작아도 다음 쪽 판정이 맞다. Chart 와 Table · ListBox 의 「더 보기」 둘 다 (「더 보기」 가 다음 쪽을 묻지 않던 것도 같이). 마지막 쪽이 꽉 차 다음 번호가 생겨도 total 에 닿으면 끝이다.
  - Why: 보기가 없으면 요청에 쪽 정보를 싣는 길이 없었고, 「더 보기」 는 cursor 선언만 쪽으로 셌다.
- **API 첫 요청이 실패하거나 아직 오지 않은 동안의 Chart**: 실패하면 Builder 의 표본 행을 조회 결과처럼 그리지 않고 「Could not load every row」 를 알린다. 표본 행이 상한을 넘으면 「Too many rows to chart」. 같은 계산 필드 보기를 다른 목록과 읽다 상한을 넘으면 「May show part」 가 아니라 「Too many rows」.
- **실패한 쪽이 「더 보기」 로 온 뒤에도 Chart 가 「Could not load every row」 로 남던 것** (마지막 쪽 · 나뉜 보기 목록): 실패를 지우고 나머지를 다시 읽는다. 이미 첫 쪽이 있는 보기에 연결한 Chart 는 남은 쪽을 받는 동안 「Loading every row…」.
- **같은 cursor 를 다시 내는 서버**: 같은 쪽을 두 번 받아 행 수가 total 에 닿아도 완성으로 그리지 않는다 (서울을 두 번 그리던 것) — 「Could not load every row」. 「더 보기」 로 같은 쪽이 다시 와도 거부는 그대로다 (재시도로 푸는 것은 받지 못한 쪽이 아직 거치지 않은 cursor 와 함께 왔을 때뿐 — 첫 쪽부터 거친 cursor 를 기억한다).
  - Why: 반복 쪽의 행도 행 수에 들어가, total 에 닿은 것만으로는 완성을 알 수 없다.
- 묶은 보기를 읽는 Chart 의 행 key 가 응답 순서 (`row-1`) 이던 것 → 묶음 열 값 — 묶은 뒤 거르기 · 정렬하는 보기를 이어 붙이거나 참조 경로 (`team.name`) 로 묶어도. 시리즈를 비운 단일 시리즈 Chart 의 `!item` 이 비던 것. 점을 하나도 그리지 못한 지도의 `!item` 에 그 행이 들어가던 것.

### Added

- **Chart 행 key** (`idKey` — React Spectrum Charts 이름, 패널 칸은 Phase 3): 행 하나가 표식인 Chart 의 key 는 key 열의 값 그대로 — 비면 Table 과 같은 순서 (collection 의 key 필드 → `id` · `key` · `value` → 행 번호). 같은 값의 행은 key 를 같이 쓰고, key 열을 고른 Chart 는 경고 `rows.duplicateKey` 를 낸다. Table 의 key 는 바뀌지 않는다.
- **표식의 key · 항목** (`packages/rendering/src/chart/selection.ts`): 형태마다 행 · 묶음 · 계산 · 대상 하나로 key 와 항목 (`!item`) 을 정한다 (breakdown §3). 규칙의 `!item` 은 Chart 가 그린 표식의 항목이다 — 묶은 범주는 키 열 + 더한 값, histogram 구간은 시작 · 끝 · 개수, 대상이 하나인 gauge · meter 의 `onAction` 은 합친 행. 선택을 켠 Chart 만 scene 대상에 선택 key 를 싣는다 (켜지 않은 Chart 의 scene 은 그대로).
- 테스트 · 확인: 원복 RED 36/36 (범위 조건 · key · 전체 읽기 넷 · 판독 수리 11 · 종료 판독 수리 5 · 수리 검증 14) · 단위 표 fixture 147 · Chart browser · live `apps/builder/scripts/adr327-p1-live.mjs` 6/6 (Publish — 범위 Chart = Table 의 2 행 · 쪽 endpoint 5 행 요청 3 · 끝 모름 2 행 + 알림 · page error 0 · 쪽 번호 endpoint 첫 요청 `_limit=2` · 실패 endpoint 알림).

## [Chart Calendar 월 보기 — reaviz `CalendarHeatmap` `view="month"`] - 2026-12-02

사용자 「기본값과 옵션까지 둘다」 의 마지막 단계 (D7). D1 ~ D7 이 모두 반영됐다.

### Added

- **Calendar Heatmap 「Calendar View」 칸** (`calendarView`: Year · Month, 프리셋 「Month」): 월 보기는 해 보기와 같은 칸 배치 (주 = 열 · 요일 = 행) 에 가장 이른 날의 달 하나를 둔다. 요일 이름은 없고, 위에 달 이름 하나 (「January」) 가 있다 (reaviz 처럼).
  - 다르게 둔 것: 주 수는 그 달을 덮는 만큼 (4 ~ 6). reaviz 는 5 주 고정이라 6 주에 걸치는 달 (일요일 시작의 2025-03) 의 30 · 31 일이 빠진다. 앞뒤 달의 날은 그리지도 가리키지도 않는다 (reaviz 는 같은 주 칸이면 이웃 달 값도 칠한다). 색 단계는 그 달 값으로 잰다. 「Week Start」 를 따른다 (reaviz 는 일요일 고정). 달 이름은 해 보기처럼 위 줄에 둔다 (reaviz 는 아래 축).
  - 프리셋이 서로 배타가 되도록 `calendarView: "year"` 를 종류 기본값에 둔다. 키가 없는 저장 차트는 Year (「Sunday Start」) 로 읽는다.
  - 위치: `families/matrix/grid.ts` (`calendarModel` · `calendarScene`) · `authoring.ts` (프리셋 · `getChartPresetId`) · `types.ts` · `Chart.binding.ts`

## [Chart Radial Bar 새 종류 — reaviz `RadialBarChart` (`radialColumn`)] - 2026-12-02

사용자 「기본값과 옵션까지 둘다」 의 6단계 (D6) — 범주 = 원 둘레 칸, 값 = 안 반지름에서 바깥으로 뻗는 막대. 기존 `radial` (Recharts `RadialBar` — 범주 = 고리, 값 = 호 길이) 과 축이 반대라 새 종류다.

### Added

- **Radial Bar Chart** (팔레트 · 종류 칸 「Radial Bar」, chartType `radialColumn`): reaviz 기본을 그대로 옮겼다.
  - 막대는 폭이 일정한 바큇살 (안 호 길이 = 바깥 호 길이), 안 반지름 기본 10px · 반지름은 넓이 비례, 칠은 막대 상자의 세로 gradient (0.3 → 80 % 1), 축은 radial area 와 같은 점선 고리 · 눈금 · 이름.
  - 가리키면 그 칸의 막대가 밝아지고 값 끝까지의 안내 막대가 격자 색 0.2 로 뒤에 보인다 (reaviz `RadialGuideBar`).
  - 칸 각도는 각도 범위 안 band (reaviz 기본 축 `type: 'value'` → `scaleBand`), 이름은 칸의 시작. 끝이 시작보다 작으면 (180 → 0) d3 처럼 칸이 반시계로 놓인다. 시리즈 필드를 주면 grouped — 한 바퀴면 칸을 범주 각도 가운데로 옮겨 시리즈 수로 나눈다.
  - 옵션: `curvedBars` (새 prop — 고리 조각, d3 `padAngle` 0.01) · `shapeGradient` · `guideBar` (이 종류만 기본 켬 — 코드 `!== false` + binding `defaultWhen`) · `innerRadius` · `startAngle` · `endAngle` · `referenceLines` (값 반지름의 원) · 프리셋 「Curved」.
  - **Fixed (Codex 종료 판독)**: 시작 180 · 끝 0 처럼 거꾸로 범위면 칸 폭이 음수가 되어 둥근 막대가 사라지고 가리킴 부채꼴이 거꾸로라 맞지 않았다 — 칸은 늘 [작은 각, 큰 각], 자리는 d3 `scaleBand` 처럼 칸의 작은 쪽 끝. 시작 360 · 끝 0 은 한 바퀴로 자르며 방향을 잃어 시계 방향이 됐다 — 부호를 지켜 반시계.
  - 다르게 둔 것: curved 막대도 시리즈 수로 나눈다 (reaviz 는 나누지 않아 겹친다). 한 바퀴가 아닌 grouped 는 칸을 옮기지 않는다 (reaviz 식이면 첫 묶음이 반 칸으로 줄고 끝 묶음 앞에 빈 칸이 생긴다). 범례는 reaviz 처럼 기본 끔, 켜면 시리즈마다.
  - 위치: `families/category/radial.ts` (`radialColumnWindows` · `radialColumnPath` · `radialColumnScene`) · `authoring.ts` · `types.ts` (`ChartTarget.guideBar.opacity`) · `Chart.binding.ts` · `FamilySceneHost.tsx` · `paletteItems.ts`

### Tests

- `reavizD6.test.ts` 17 (칸 각도 · 범위 안 · 겹침 없음 · 거꾸로 범위 · 바큇살 · 고리 조각 path 리터럴 · scene · Skia) · `chartFamilyHover.browser.test.tsx` (안내 막대 0.2 = scene path · 밝힘 · 끄면 없음) · 목록 테스트 (인벤토리 · 역할 · 범례 · 팔레트 · 칸 조건). 원복 RED 7/7. live `chart-reaviz-d6-live.mjs` 9/9 (팔레트로 심기 → 패널 → Canvas · Publish · hover · 옵션 · 거꾸로 범위 · grouped · Pie → Radial → Radial Bar 왕복).

## [Chart 기준선을 둔 차트를 Pie 로 바꿔도 설정 오류가 아님 — `referenceLines.unsupportedChartType` 경고 · 쉼] - 2026-12-02

### Fixed

- **값 축 기준선이 있는 차트를 Pie 등으로 바꾸면 「Check chart settings」**: 기준선을 그리지 않는 종류는 이제 경고만 남기고 기준선을 쉬게 한다 — 차트는 그대로 그리고, 기준선 값은 보존돼 Bar · Line 으로 돌아오면 다시 그린다.
  - **Why**: 종류 변경은 `chartType` 만 바꾸고 다른 값을 보존하는데, 지원 밖 종류의 기준선이 오류 (ADR-217) 라 차트 전체가 설정 오류가 됐다. x 세로선 (5단계 D5a) 과 같은 원칙으로 맞춘다.
  - 위치: `packages/rendering/src/chart/presentation.ts` (`referenceLines` 읽기)

### Tests

- `adr217ReferenceLine.test.ts` (pie = 경고 · 선 0 · scene 그림) · `adr217ReferenceLine.browser.test.tsx` (원형 그림 · 진단 상태 없음 · 기준선 없음) — 수정을 되돌리면 둘 다 실패. live `chart-reaviz-d5a-live.mjs` 11 번 (y · x 선을 둔 차트 → Pie).

## [Chart sunburst · bubble gradient · sankey 노드 0.9 · word cloud 여백 — reaviz `SunburstArc` · `Bubble` `gradient` · `SankeyNode` `opacity` · `WordCloud` `padding`] - 2026-12-02

사용자 「기본값과 옵션까지 둘다」 의 5단계 넷째 묶음 (D5d) — D5 의 마지막.

### Added

- **Gradient Fill** (sunburst · bubble — reaviz `SunburstArc` · `Bubble` `gradient={<Gradient />}`, 기본 꺼짐): 모양마다 자기 상자의 세로 gradient (아래 0.3 → 80 % 1 — reaviz `objectBoundingBox`, sunburst 는 조각의 상자). 강조 밖 흐리기는 stop 에 곱하고, 칠 위 글자는 그 자리 gradient 불투명도로 검정 · 흰색을 고른다.
- **Word Spacing** (word cloud — reaviz `WordCloud` `padding`, 기본 3 · 0 ~ 20): 낱말 상자 둘레 여백.

### Changed

- **sankey 노드 불투명도 0.9, 가리키면 1** (reaviz `SankeyNode` `opacity` — 그전 1): 노드를 가리키면 그 노드와 흐름으로 이어진 노드, 흐름을 가리키면 양 끝 노드가 1 (reaviz `onNodeActive` · `onLinkActive` 와 같은 노드들 — 흐린 것은 그전처럼 0.3). Canvas 는 hover 가 없어 0.9. 저장된 차트도 바뀐다 (사용자 결정 — 값 없는 저장 차트의 그림 변화 수용).
- RectMark `activeFillOpacity` — 가리킨 대상이 mark 의 `focus` 목록에 있을 때의 칠 불투명도 (DOM `renderMark`).
- 위치: `packages/rendering/src/chart/families/network/tree.ts` (`sectorBounds`) · `bubble.ts` · `links.ts` (`SANKEY_NODE_OPACITY`) · `wordCloud.ts` · `marks/gradientStops.ts` (`shapeFillGradient` · `gradientAlphaAt`) · `types.ts` · `authoring.ts` · `packages/shared/src/components/chart/svgDecorations.tsx` · `catalog/bindings/Chart.binding.ts`.

### Tests

- `reavizD5d.test.ts` 10 · `chartSankeyFocus.browser.test.tsx` (쉬면 0.9 · 가리킨 노드 1 · 흐린 노드 0.9) · `chartFamilyHover.browser.test.tsx` (sunburst · bubble DOM gradient = scene) · `chartVisibleWhen.test.ts` (칸 조건 · Word Spacing 기준값 3 · family 오라클 후보 2) · `adr306FamilyProps.test.ts` 키 2.
- 확인: 원복 RED 14 / 14, 복원 바이트 대조, headed Chrome `apps/builder/scripts/chart-reaviz-d5d-live.mjs` 7/7 (두 번) — Components 패널로 Sunburst · Bubble · Sankey · Word Cloud 를 넣고, 「Gradient Fill」 칩 (꺼짐) 을 누르면 문서 true, 「Word Spacing」 3 에 10 을 치면 문서 10, Canvas 화면, Publish 에서 sunburst 9 · bubble 10 모양이 아래 → 위 0.3 → 1 gradient, sankey 노드 0.9 · 가리킨 노드와 이웃 1, word cloud 낱말 18, page error 0.

## [Chart 선 gradient · 값 0 구간 끊기 — reaviz `Line` `gradient` · `showZeroStroke`] - 2026-12-02

사용자 「기본값과 옵션까지 둘다」 의 5단계 셋째 묶음 (D5c).

### Added

- **Line Gradient** (line · area 의 선 — reaviz `Line` `gradient` 에 `<Gradient />` 기본, 기본 꺼짐): 선 색을 세로로 아래 0.3 → 80 % 지점 1. 선 상자 기준이고, 납작한 선 (값이 모두 같아 높이 0) 은 그림 영역 높이를 쓴다 — reaviz 는 그 선을 그리지 못한다 (SVG `objectBoundingBox`).
- **Line Through Zeros** (line · 누적 아닌 area 의 선 — reaviz `Line` `showZeroStroke`, 기본 켜짐): 끄면 그 점 · 앞 점 · 뒤 점이 모두 0 인 점에서 선을 끊는다 (`calculateShowStroke` 그대로 — 0 이 둘 이어지면 잇고 셋이면 끊는다). 면 채우기 · 점은 그대로, 값 없는 칸을 잇는 「Connect Gaps」 를 켜도 0 구간은 끊긴다. 누적 면은 읽지 않는다 (점마다 제 값이 아니라 쌓인 윗선이다).

### Changed

- **Publish 의 선 · 면이 scene path 를 그리는 경우 하나 추가** — Recharts 는 선 gradient · 0 구간 끊기를 못 그려, 둘 중 하나가 켜지면 나눠 칠한 시리즈 (예측 · 손익 색) 와 같은 길로 scene 과 같은 builder 의 path 를 그린다 (`seriesOwnStroke`). Recharts 선 · 면은 숨고 툴팁 · 점은 그대로. 그 path 는 누적 면이면 누적 모양이다 (DOM 이 만들 때도 차트의 누적 방식).
- **gradient stop 상수를 한 모듈로** (`marks/gradientStops.ts` — 면 · 막대 · 선이 같이 쓴다).
- Skia: PathShape `strokeGradient` → 선 paint 의 linear gradient shader (`nodeRendererShapes.ts`), 면은 위 경계선 shape 에만.
- 위치: `packages/rendering/src/chart/marks/line.ts` (`zeroStrokeRuns`) · `area.ts` · `gradientStops.ts` · `seriesDecor.ts` · `computeChartScene.ts` · `renderers/skiaPrimitives.ts` · `types/shape.types.ts` · `chart/types.ts` · `authoring.ts` · `packages/shared/src/components/chart/svgDecorations.tsx` · `catalog/bindings/Chart.binding.ts` · `apps/builder/src/builder/workspace/canvas/skia/` (`nodeRendererShapes.ts` · `nodeRendererTypes.ts` · `specShapeConverter.ts`).

### Fixed

- **Area 의 선 gradient 가 면 상자 (바닥선 포함) 기준이라 값이 몰린 면 (90 ~ 100) 의 선 전체가 진했다**.
  - **Why**: reaviz `Line` 의 gradient 는 선 path 자기 상자다 — 이제 위 경계선 점의 상자 (`lineStrokeGradient`). Codex 종료 판독 2026-12-02.

### Tests

- `reavizD5c.test.ts` 9 · `chartEffects.browser.test.tsx` (DOM path d · gradient = scene, Recharts 선 숨김 · 점 8, 누적 면 path = scene) · `nodeRendererPath.integration.test.ts` (CanvasKit — 세로선 아래가 옅다) · `chartVisibleWhen.test.ts` (두 칸은 line · area 만, Line Through Zeros 기준값 켬).
- 확인: 원복 RED 15 / 15, 복원 바이트 대조, rendering 2,429 · 차트 브라우저 1,167 · 패널 · i18n · Skia 821 · headed Chrome `apps/builder/scripts/chart-reaviz-d5c-live.mjs` 8/8 — Components 패널로 Line · Area 를 넣고, Design 패널의 「Line Gradient」 · 「Line Through Zeros」 (켜짐) 칩, 칩을 눌러 끄면 문서 false, Canvas 화면 (0 셋 구간이 비고 둘은 이어짐 · 아래로 옅어지는 선 · 점 그대로), Publish 에서 선 path 둘로 끊김 · gradient 0.3 → 1 · Recharts 선 숨김 · 점 8, 면은 채우기 한 덩어리 · 위 경계선 둘, 값 90 ~ 100 면의 선 gradient 가 선의 위 · 아래 끝에 맞음, page error 0.

## [Chart 번짐 세기 · 자리 · 불투명도 — reaviz `Glow` `blur` · `x` · `y` · `opacity`] - 2026-12-02

사용자 「기본값과 옵션까지 둘다」 의 5단계 둘째 묶음 (D5b).

### Added

- **Glow Blur · Glow X · Glow Y · Glow Opacity (%)** (reaviz `Glow` — 기본 5 · 0 · 0 · 100): Glow 를 켜면 서는 네 칸. 번짐을 받는 모든 종류 (막대 · 선 · 면 · 산점도 · funnel · sparkline · bubble · venn · family 막대) 가 같이 읽는다. Blur 0 이면 번짐 없음 (reaviz 와 같다). 비우면 그전 그림 그대로.

### Changed

- **번짐 값은 차트 하나에 한 벌** — 마크의 `glow` 는 켜짐만 싣고, 세기 · 자리 · 불투명도는 `chartGlow(props)` 하나를 Skia (`chartScene` → PathShape `glow` `{ sigma, dx, dy, opacity }` → `ImageFilter` 흐림 · `MakeOffset` · 색 행렬 alpha) 와 DOM (`ChartGlowContext` → `ChartGlowDefs` 의 `feDropShadow` `stdDeviation` · `dx` · `dy` · `flood-opacity`) 이 같이 읽는다. filter 영역 · 노드 extent 는 3σ + 자리 이동만큼 넓다 (`chartGlowPad`).
- 위치: `packages/rendering/src/chart/marks/effects.ts` · `renderers/skiaPrimitives.ts` · `types/shape.types.ts` · `chart/authoring.ts` (`GLOW_OPTIONS`) · `chart/types.ts` · `packages/shared/src/components/chart/svgDecorations.tsx` · `RechartsChart.tsx` · `catalog/bindings/Chart.binding.ts` · `apps/builder/src/builder/workspace/canvas/skia/nodeRendererShapes.ts` · `nodeRendererTypes.ts`.

### Tests

- `chartEffects.test.ts` 2 (shape 의 번짐 값 · extent, `chartGlow` 기본 · 자르기) · `nodeRendererPath.integration.test.ts` (CanvasKit 픽셀 — 아래로 옮기면 아래가 진하고 50 % 면 alpha 반쯤, σ 0 이면 없음) · `chartEffects.browser.test.tsx` (Recharts 막대 · 선 · family pareto 의 `feDropShadow` 값 · 영역) · `chartVisibleWhen.test.ts` (네 칸은 번짐을 읽는 종류에서 켰을 때만) · `adr306FamilyProps.test.ts` 키 4.
- 확인: 원복 RED 12 / 12, 복원 바이트 대조, rendering 2,420 · headed Chrome `apps/builder/scripts/chart-reaviz-d5b-live.mjs` 7/7 — Components 패널로 Bar · Bubble 을 넣고, Glow 를 켜기 전엔 네 칸 없음 · 켜면 5 · 0 · 0 · 100, Glow Y 에 6 을 치면 문서 6, Canvas 화면, Publish 에서 막대 `feDropShadow` σ 8 · dy 6 · 0.5 · bubble σ 3 · dx 4 · 1, page error 0.

## [Chart 기준선 두께 · scatter x 세로선 — reaviz `LinearValueMarker` · `RadialValueMarker` `thickness` · `direction`] - 2026-12-02

사용자 「기본값과 옵션까지 둘다」 의 5단계 첫 묶음 (D5a).

### Added

- **기준선 Thickness** (reaviz `thickness`, 기본 1 · 1 ~ 10): 기준선 행마다 두께 칸. 직교 선 · radar 원 · radial 방사선 · Radial Area · Scatter 원이 같은 두께로 그린다. 비우면 그전처럼 1 (저장 문서에 키를 남기지 않는다).
- **scatter 의 x 세로선 — Axis 「X (vertical line)」** (reaviz `LinearValueMarker` `direction: "vertical"`): scatter 기준선 행에만 Axis 칸이 서고, X 를 고르면 그 x 값 자리의 세로선 (가로 방향 scatter 면 가로선). 값이 범위 밖이면 숫자 x 축 범위를 넓히고 값 축 범위에는 들어가지 않는다. 시간 x 축이거나 scatter 가 아닌 종류면 그리지 않고 경고만 낸다 — 종류 변경은 값을 보존하므로 x 선을 둔 scatter 를 Line 으로 바꿔도 차트는 그대로 그리고, 그 행에는 Axis 칸이 남아 Y 로 되돌릴 수 있다 (scatter 로 돌아오면 다시 그린다).
- **사분면 세로 기준 = 첫 x 세로선** (없으면 그전처럼 x 평균). 사분면 가로 기준은 x 선을 건너뛴 첫 값 축 기준선 — 그전에는 배열의 첫 항목이라 x 선이 앞이면 x 값을 y 로 읽었다.

### Changed

- **기준선 항목 풀기를 한 함수로** (`resolveReferenceLineItem`) — 직교 (`resolveChartPresentation`) 와 원형 family (`radialReferenceLines`) 가 같은 검사 · 기본값을 쓴다 (그전에는 두 벌).
- 위치: `packages/rendering/src/chart/presentation.ts` · `marks/referenceLine.ts` · `series.ts` (`referenceXValues` · `referenceXAt` · `firstReferenceValue`) · `model.ts` · `computeChartScene.ts` · `families/category/radial.ts` · `types.ts` · `packages/shared/src/components/chart/RechartsChart.tsx` · `apps/builder/src/builder/panels/properties/ChartReferenceLineControls.tsx` · `apps/builder/src/i18n/`.

### Fixed

- **x 선만 둔 scatter 를 Pie (기준선을 받지 않는 종류) 로 바꾸면 차트 전체가 「Check chart settings」** 가 됐다.
  - **Why**: 종류 검사 (`referenceLines.unsupportedChartType`) 가 x 선을 쉬게 하기 전에 배열 전체로 오류를 냈다 — 이제 x 선은 그 검사에서 빠진다. 값 축 선을 둔 차트를 Pie 로 바꾸면 그전처럼 오류다 (D5 전부터의 동작). Codex 종료 판독 2026-12-02.

### Tests

- `reavizD5a.test.ts` 10 · `adr217ReferenceLine.browser.test.tsx` (scatter x 선 · 두께 DOM = scene) · `chartReferenceLineD5a.test.tsx` 3 (두께 칸 · 축 칸은 scatter 만 · 쉬는 x 선 행에는 남는다).
- 확인: 원복 RED 18 / 18, 복원 바이트 대조, rendering 2,418 · 패널 · i18n 392 · headed Chrome `apps/builder/scripts/chart-reaviz-d5a-live.mjs` 10/10 — Components 패널로 Scatter · Bar 를 넣고, 「Add reference line」 행에 Thickness (1) · Axis (Y) 칸, Thickness 에 3 을 치면 문서 두께 3, Bar 행은 Thickness 만, Canvas 화면 (x 2 의 굵은 세로선 「Mid」 · y 5 의 가는 선), Publish 에서 scatter 세로선 3px + 「Mid」 + 가로선 1px · bar 기준선 4px + 「Base」, x 선을 둔 scatter 를 Line 으로 바꾸면 새 Publish 가 선을 그리고 (설정 오류 아님) 패널 행에 Axis 칸 (X) 이 남는다, x 선만 남긴 채 Pie 로 바꾸면 새 Publish 가 원을 그린다, page error 0.

## [Chart gauge 자유 각도 · 여러 게이지 · 아래 이름표 — reaviz `RadialGauge` `startAngle` · `endAngle` · data 배열 · `RadialGaugeLabel`] - 2026-12-01

사용자 「기본값과 옵션까지 둘다」 의 4단계 넷째 묶음 (D4d) — D4 의 마지막.

### Added

- **gauge 모양 Custom Angle** — Start · End Angle 칸 (radial 과 같은 칸, 도) 으로 호를 정한다 (reaviz `startAngle` · `endAngle`). 끝이 시작보다 작거나 같으면 한 바퀴를 더한다 (240° → 120° = 아래가 열린 240° 호, 같으면 한 바퀴). 호 (와 가운데 숫자) 가 상자에 가장 크게 들어가는 반지름 · 중심 (270° → 90° = Semicircle 과 같은 기하, 0° → 360° = Ring 과 같은 기하), 한 바퀴가 아니면 끝 글자 min · max. 각도 칸은 Custom Angle 일 때만 보인다.
- **gauge Category 역할 (선택) — 범주마다 게이지 하나** (reaviz `RadialGauge` 의 data 배열 · `RadialGaugeSeries`): 같은 범주의 행은 합하고, 게이지는 한 줄에 나란히 — 칸이 50px 보다 좁으면 줄을 늘린다 (`minGaugeWidth`), 칸 여백 20 (`padding`, 칸의 ¼ 까지). 범주 이름은 칸 아래 끝 (`RadialGaugeLabel`), 툴팁 제목도 범주. 게이지는 24 개까지 (넘으면 진단). 범주가 없으면 그전대로 모든 행을 합한 게이지 하나 (사용자 결정 4 — `wholeWithoutKey`).

### Changed

- **게이지가 여럿이면 가운데 설명 (Center Label) 을 싣지 않는다** — 범주 이름이 아래에 붙어 같은 설명을 게이지마다 겹쳐 싣지 않는다. 게이지 하나 (범주 하나 · 범주 없음) 는 그대로 가운데 설명, 아래 이름표 없음 (reaviz 는 하나여도 이름을 붙인다).
- **새 gauge 표본의 이름 열이 `label` 에서 `category` 로** — gauge 가 범주 역할을 읽어 표본 열이 역할 기본 이름이 됐다 (표본은 한 행 — 그림은 그대로).
- **저장된 gauge 도 바뀔 수 있다** — Category 는 선택 역할이라 원천에 `category` 열이 있으면 비워 둬도 그 열을 읽는다. 그런 데이터에 연결된 gauge 는 범주마다 게이지로 나뉜다 (전에는 모든 행 합 하나). 하나로 되돌리려면 Collection 의 Category 를 해제한다. 표본 행 그대로인 gauge (열 `label`) 는 그대로 하나다.

### Fixed

- **범주별 게이지에서 첫 범주의 값이 비어도 뒤 범주는 그린다** — 값이 빈 범주만 빠지고, 모두 비면 빈 화면.
  - **Why** (Codex 종료 판독 2026-12-01): 첫 행으로 검증 · 빈 값을 함께 판정해, 첫 범주가 비면 뒤의 유효한 범주까지 「No data」 가 됐다.
- **게이지 24 개 한도는 그리는 게이지 수로 센다** — 빈 범주는 한도를 차지하지 않는다.
  - **Why** (Codex 종료 판독 2026-12-01): 한도를 행 번호로 세어, 앞에 빈 범주가 24 개 넘게 있으면 뒤의 값이 있어도 「No data」 였다.

- 위치: `packages/rendering/src/chart/families/kpi.ts` (`gaugeAngles` · `gaugeCustomGeometry` · `gaugeCells` · `drawGauge`) · `roles.ts` (gauge 형태 · `wholeWithoutKey`) · `families/rowPolicy.ts` · `types.ts` (`ChartShape` `custom`) · `authoring.ts` · `Chart.binding.ts`.

### Tests

- `reavizD4d.test.ts` 10 · `adr312RowPolicy.test.ts` (범주 없음 합 · 범주마다 합) · `adr312Inventory.test.ts` · `adr312Roles.test.ts` · `withVisibleOptions.test.ts` 기대값 갱신.
- 확인: 원복 RED 14 / 14 + 1 / 1 (처음 GREEN 하나 — 범주 열이 없는 행의 분기 — 는 테스트를 보강해 RED), 복원 바이트 대조, rendering 2,406 · 차트 브라우저 · 패널 · i18n 1,573 · shared 224 · preflight FAIL 0 · headed Chrome `apps/builder/scripts/chart-reaviz-d4d-live.mjs` 8/8 — Components 패널로 Gauge 를 넣고, Design 패널 Collection 에 Category, Ring 이면 Start Angle 숨김 · Custom Angle 이면 보임, 240° → 120° + 범주 셋 행, Canvas 화면 (게이지 셋 · 아래 이름), Publish 에서 트랙 셋 · 숫자 72 · 45 · 88 · 이름 North · South · West 가 각 게이지 아래 왼쪽부터 · 끝 글자 0 · 100 셋씩, 첫 값 호를 가리키면 툴팁 North (가운데 설명 반복 없음), page error 0.

## [Chart Radial Area · Radial Scatter 옵션 — reaviz `RadialAreaChart` · `RadialScatterPlot` 각도 · 안 반지름 · 면 · 선 · 점 · 기준선] - 2026-12-01

사용자 「기본값과 옵션까지 둘다」 의 4단계 셋째 묶음 (D4c).

### Added

- **Radial Area — Start · End Angle** (기존 radial 칸 — reaviz `startAngle` · `endAngle`): 한 바퀴면 그전처럼 범주 칸 시작 (`scaleBand([0, 2π])` — 시작 각도를 읽지 않는 reaviz 그대로), 아니면 양 끝 범주가 두 각도 위 (`scalePoint`, 하나면 가운데). 툴팁 칸 폭도 이웃 간격.
- **Radial Area · Scatter — Inner Radius (%)** (기존 radar 칸 — reaviz `innerRadius`): 값 반지름의 시작이 바깥 반지름의 그 %. 비면 그전처럼 거의 중심 (0.1px).
- **Radial Area — Fill Shape · Show Outline · Line Width · Show Dots (Dot Position)** (reaviz `RadialAreaSeries` 의 `area` · `line` · `symbols`, `RadialLine` `strokeWidth` 기본 2): 면만 · 선만 · 점 (반지름 3 — 전부 · 첫 · 끝). reaviz 기본 hover 점은 옮기지 않았다.
- **Radial Area · Scatter — 기준선** (reaviz `valueMarkers` → Reference Lines): 값 반지름의 원 (데이터와 같은 넓이 비례), 이름표는 원 안쪽 12 시 아래 (radar 기준선과 같은 자리), 값이 범위 밖이면 범위를 넓힌다 (radar 와 같은 규칙 — reaviz 는 넓히지 않는다). 패널의 「Add reference line」 이 family 종류 중 이 둘에도 나온다.
- **Radial Scatter — Dot Radius** (reaviz `RadialScatterPoint` `size`, 기본 3).

### Changed

- **radar 의 「Fill Area (radar)」 칸 이름을 「Fill Shape」 로** (radial area 도 쓴다). 칩 글자를 「Area」 로 두면 번역 표의 차트 종류 「Area chart」 로 보인다 — 선 끄기 칸도 같은 이유로 「Show Outline」 (칩 「Outline」).
- **Chart 전달 prop 목록에서 중복 제거** — 시리즈 종류의 `referenceLines` 를 family 도 옵션으로 읽게 되어 두 목록에 같이 있었다 (`Chart.binding.ts` `propPassthrough`).
- 위치: `packages/rendering/src/chart/families/category/radial.ts` (`radialAngles` · `radialInner` · `radialReferenceLines`) · `presentation.ts` (`CHART_REFERENCE_LINE_TYPES_SUPPORTED`) · `authoring.ts` · `types.ts` · `Chart.binding.ts` · `apps/builder/src/builder/panels/properties/useChartPropertyExtras.tsx` · `apps/builder/src/i18n/`.

### Tests

- `reavizD4c.test.ts` 10 · `phase4ePropertySections.test.tsx` (radial area 는 기준선 컨트롤, gauge 는 없음) · 패널 오라클 후보 6 키 + `innerRadius` 대체값 40.
- 확인: 원복 RED 16 / 16 + 패널 2 / 2, 복원 바이트 대조, rendering 2,395 · 차트 브라우저 · 패널 · i18n 1,554 · shared 224 · preflight FAIL 0 · headed Chrome `apps/builder/scripts/chart-reaviz-d4c-live.mjs` 8/8 — Components 패널로 Radial Area · Radial Scatter 를 넣고, Design 패널에 각도 · 안 반지름 · 선 두께 · 「Dots」 · 「Outline」 · 「Shape」 칩 · 「Add reference line」 (scatter 는 안 반지름 · 점 크기 · 기준선), Canvas 화면 (반원 · 칠 없는 선 · 점 · Goal 원), Publish 에서 범주 이름이 원 가운데 높이 아래 반원 · 4px 선 칠 없음 · 점 48 · Goal 기준선, scatter 점 지름 12 · 가장 안쪽 점이 반지름 40 % 밖 · SLA 기준선, page error 0.

## [Chart Venn 영역 글자 · 전체 표시 · 빗금 · hover 흐리기 · 고정 모양 배치 — reaviz `VennLabel` · `VennArc` · `starEuler`] - 2026-12-01

사용자 「기본값과 옵션까지 둘다」 의 4단계 둘째 묶음 (D4b) — reaviz 16.2.2 전수 대조의 Venn 항목.

### Added

- **Venn Area Label (Value · Set Names)** — 영역 글자 종류 (reaviz `VennLabel` `labelType` — key = 「A | B」, value = 크기). 기본은 그전대로 값 (reaviz 기본은 이름). 이름은 그 영역 첫 원의 반지름 폭에서 이름 사이로 줄을 바꾸고 (최대 3 줄, 넘치면 말줄임), 「|」 는 앞 이름 끝에 붙는다 (reaviz 는 공백마다 끊어 「|」 가 혼자 줄이 될 수 있다).
- **Venn All Labels** — 작은 영역에도 글자 (reaviz `showAll`, pie 와 같은 「All Labels」 칸). 끄면 비례 배치는 글자 자리 여유가 글자 반 크기 이상인 영역만, 고정 배치는 큰 호가 있는 영역만 (reaviz 규칙).
- **Venn Fill Pattern · Glow** — 빗금 · 번짐 (reaviz `VennArc` `mask` · `glow`, bubble 과 같은 칸).
- **Venn Layout (By Size · Fixed Shapes)** — Fixed 는 reaviz `type: "starEuler"`: 크기와 무관한 집합 1 ~ 5 개 틀 (원 · 넷부터 45° 타원 — upsetjs `chartjs-chart-venn` 모양, `vennShapes.ts`) 을 상자에 맞춰 가운데에 두고, 집합은 크기 큰 순으로 틀 자리에, 모든 영역 (없는 영역은 값 0) 에 툴팁 · 글자 자리가 있다. 집합이 다섯을 넘으면 큰 다섯만 (진단). reaviz 는 영역 조각을 영역마다 다른 색으로 칠하고, 우리는 비례 배치와 같이 집합 모양을 집합 색으로 반투명하게 겹친다. 고정 배치의 영역 글자는 줄을 바꾸지 않는다 (reaviz 도 폭이 없어 한 줄).

### Changed

- **Venn hover 때 나머지 흐리기** (reaviz `VennSeries` — 늘 켜짐이라 칸 없음): 가리킨 대상의 집합이 든 원과, 가리킨 집합을 모두 품은 영역 글자만 남고 나머지는 0.3 (sankey · chord 와 같은 `Mark.focus`). reaviz 는 영역 조각이라 교집합을 가리키면 두 집합의 나머지 조각도 흐리지만, 우리 원은 교집합을 덮고 있어 흐리면 교집합이 사라진다 — 그래서 원은 남긴다.
- 위치: `packages/rendering/src/chart/families/network/venn.ts` (`vennFixedScene` · `vennShapePath` · `vennLabelMarks`) · `vennShapes.ts` · `authoring.ts` · `types.ts` · `Chart.binding.ts`.

### Tests

- `reavizD4b.test.ts` 12 · `chartFamilyHover.browser.test.tsx` Venn 2 (비례 · 고정 — 「Chat」 을 가리키면 흐리고 벗어나면 돌아온다) · 패널 오라클 후보 2 키.
- 확인: 원복 RED 14 / 14 + 줄바꿈 3 / 3 (처음 GREEN 둘 — 고정 모양 흐리기 · 「|」 붙이기 — 은 테스트를 보강해 RED), 복원 바이트 대조, rendering 2,385 · 차트 브라우저 · 패널 1,533 · shared 224 · preflight FAIL 0 · headed Chrome `apps/builder/scripts/chart-reaviz-d4b-live.mjs` 8/8 — Components 패널로 Venn 을 넣고 Design 패널에 Venn Layout · Area Label · All Labels · Fill Pattern · Glow, Fixed Shapes + Set Names + Stripes + All Labels, Canvas 화면 (같은 크기 원 셋 · 빗금 · 영역 이름), Publish 에서 같은 크기 모양 셋 · 영역 글자 「Email | Chat」 … · pattern 칠, 「Chat」 을 가리키면 흐린 요소 (0.3) · 벗어나면 0, page error 0.

## [Chart Bar List 이름 · 값 자리 · 길이 기준과 pie 틈 반지름 — reaviz `BarListSeries` · `PieArcSeries` `padRadius`] - 2026-12-01

사용자 「기본값과 옵션까지 둘다」 의 4단계 첫 묶음 (D4a) — reaviz 16.2.2 전수 대조의 Bar List 자리 · 퍼센트와 pie `padRadius` 를 넣었다.

### Added

- **Bar List Name Position (Top · Start · End · Bottom · None)** — 항목 이름 자리 (reaviz `BarListSeries` `labelPosition`, 기본 Top). Start · End 는 막대와 같은 줄의 칸, Bottom 은 막대 아래 줄.
- **Bar List Value Position (Start · End · Bottom)** — 「Show Value Labels」 를 켰을 때 값 글자 자리 (reaviz `valuePosition`, 기본 End = 막대 오른쪽 50px 칸 — 그전 자리 그대로). 칸 폭은 reaviz CSS 의 grid 를 옮겼다: 이름 Start + 값 End = 2 : 2 : 1, 이름 End + 값 Start = 50px · 1 : 1, 나머지 값 칸 50px. reaviz 가 정하지 않은 조합 (이름 · 값이 같은 쪽 등) 은 같은 칸 순서 규칙을 이어 쓴다.
- **Bar List Bar Length (Relative to Max · Value as Percent)** — reaviz `BarList` `type`. Percent 면 값이 곧 막대 % — 100 을 넘는 값은 칸 끝에서 멈춘다 (reaviz 는 칸 밖까지 그린다).
- **pie · donut Gap Radius** — 조각 틈의 반지름 px (reaviz `PieArcSeries` `padRadius`, 0 ~ 1000). 0 보다 크면 조각 각도는 틈 없이 나누고 조각 변을 `반지름 × sin(틈 각도 / 2)` 만큼 안으로 밀어 바깥 · 안쪽 틈 너비가 같다 (나란한 틈). 비거나 0 이면 그전처럼 각도 틈. 「Gap Angle」 이 0 이면 칸이 숨는다.

### Changed

- **pie 조각 path 를 d3-shape `arc` 와 같게 그리는 함수 `d3ArcPath`** (틈 · 틈 반지름 · 모서리 — d3-shape 3.2.0 `arc.js` · d3-path 3.1.0 `path.js` 를 옮김). 차트 런타임은 d3 를 import 하지 않는다 (ADR-216 HC3 정적 가드) — d3-shape 는 `packages/rendering` 의 devDependency 로 테스트 대조에만 쓴다 (d3-time 과 같은 자리).
- 위치: `packages/rendering/src/chart/families/category/barList.ts` (`barListItemLayout` · `barListLength`) · `marks/pie.ts` (`paddedSlicePath`) · `marks/d3Arc.ts` · `authoring.ts` · `packages/shared/src/components/chart/RechartsChart.tsx` (조각 shape · Recharts 틈 0) · `Chart.binding.ts`.

### Tests

- `reavizD4a.test.ts` 15 — Bar List 칸 조합 · scene (이름 Start · None, 값 Bottom, Percent, 히트 높이) · pie 틈 반지름 (나란한 틈 · 각도 합 360) · `d3ArcPath` = d3-shape `arc` 1,080 조합 (명령 같고 좌표 ±0.01). `reavizSeriesProps.browser.test.tsx` — DOM 조각 path = scene (틈 반지름 + 모서리). 패널 오라클 후보 4 키.
- 확인: 원복 RED 13 / 13 + d3 이식 뒤 pie 7 / 7 (복원 바이트 대조), rendering 2,373 · 차트 브라우저 · 패널 391 · shared 224 · preflight FAIL 0 · headed Chrome `apps/builder/scripts/chart-reaviz-d4a-live.mjs` 9/9 — Components 패널로 Bar List · Pie 를 넣고, Design 패널에 Bar Length · Name Position (Value Position 은 값 글자를 켜야 보임), Pie 는 Gap Angle 0 이면 Gap Radius 숨김 · 4 면 보임, Publish 에서 Bar List 이름이 막대 왼쪽 같은 줄 · 값이 오른쪽, Percent 막대가 칸 끝에서 멈춤, donut 조각 사이 틈이 바깥 · 안쪽 모두 10.47 px (= 2 × 150 × sin 2°), 항목 hover 툴팁, page error 0.

## [Chart waterfall 가로 방향 — reaviz `Bar` `layout` · Orientation 칸] - 2026-12-01

사용자 「기본값과 옵션까지 둘다」 의 3단계 넷째 묶음 (D3d) — reaviz 16.2.2 전수 대조 항목 13 의 waterfall `layout` 을 넣었다.

### Added

- **waterfall Orientation (Vertical · Horizontal)** — 가로면 단계가 위에서 아래로, 값 축은 아래, 단계 이름은 왼쪽 열 (lollipop 가로와 같은 자리). 증가는 오른쪽 · 감소는 왼쪽으로, 연결선은 앞 단계의 끝 값에서 세로 점선, 값 글자 Top 은 끝 밖 (증가 오른쪽 · 감소 왼쪽) · Center · Bottom (출발 쪽 안), 최소 길이 · 배경 막대 (줄의 값 축 전체) 는 세로와 같은 규칙. 기본값에 넣지 않아 저장본 · 새 차트 모두 세로다.

### Fixed

- **음수 합계 막대의 값 글자** — 합계 막대도 값의 부호로 방향을 본다: 음수 합계 글자는 막대 끝 밖 (세로 아래 · 가로 왼쪽).
  - **Why** (Codex 종료 판독 2026-12-01): 합계는 늘 「위로」 로 봐 음수 합계 글자가 0 쪽 (막대 시작) 에 붙었다 — 세로는 D3 전부터, 가로는 그 판정을 그대로 옮겨 같았다.
- **세로 waterfall 의 아래로 가는 막대 (감소 · 음수 합계) 가 값 축 최솟값에 닿으면 값 글자를 막대 끝 안쪽으로** (막대가 글자보다 낮으면 막대 위) — 시리즈 막대 값 글자 (`barValueLabel`) 의 안으로 뒤집기와 같은 규칙.
  - **Why** (Codex 종료 판독 2026-12-01): 끝 밖 글자가 그림 바닥 아래 범주 이름 줄에 놓여 이름과 1.6 px 차이로 겹쳤다 (감소 막대는 D3 전부터).
- **좁은 가로 waterfall** — 끝 밖 값 글자 자리는 값 축 폭의 40 % 까지, 그래도 글자가 차트 오른쪽 · 이름 열을 넘으면 막대 끝 안쪽 (막대가 좁으면 경계에 붙임), 값 축이 글자보다 좁으면 그 글자는 내지 않는다 (툴팁에 남음 — 세로의 좁은 칸과 같다) (`waterfallHorizontalScene`).
  - **Why** (Codex 종료 판독 2026-12-01): 폭 100 ~ 120 에서 양쪽 글자 자리가 값 축보다 넓어 범위가 뒤집혔고 최소 길이로 늘린 합계 막대가 차트 밖으로 나갔다. 첫 수리 (글자 자리 ¼) 는 그전에 들어가던 글자를 밖으로 밀었다. 폭 60 ~ 400 훑기 — 막대 14,490 · 끝 밖 글자 전부 차트 · 이름 열 안.
- **family 가로 값 축 (waterfall 가로 · lollipop 가로 · spread 종류) 의 눈금 글자가 겹치면 솎는다** (격자선은 그대로 — `valueAxisX`): 양 끝 눈금을 먼저 두고 (서로 겹치면 처음 하나), 그 사이에서 이웃과 떨어진 것만 — 이웃 글자 사이 0.5 자 (시리즈 막대 축의 솎기 `clampedStride` 와 같은 규칙. 글자 폭은 어림이라 여유 없이 붙이면 통화 기호 같은 실제 글자가 겹쳤다 — 폭 98 가로 lollipop 의 통화 눈금 약 4.5px).
  - **Why** (Codex 종료 판독 2026-12-01): 가로 waterfall 의 값 글자 자리로 값 축이 좁아져도 눈금 수가 그대로라 「0」 · 「2,000」 이 포개졌다. 첫 수리 (앞에서부터 고르기) 는 가운데 글자가 끝 글자를 밀어냈다. 폭 60 ~ 400 훑기 (waterfall · lollipop) 에서 겹침 0, 양 끝 유지는 단위 검사.
- **waterfall 최소 길이 (`barMinHeight`) 로 늘린 끝은 그림 영역 안까지** (세로 위 · 아래, 가로는 끝 밖 값 글자 자리를 뺀 값 축 범위) — 늘린 막대 · 글자가 범주 이름 줄 · 이름 열 · 차트 밖으로 나가지 않는다.
  - **Why** (Codex 종료 판독 2026-12-01): 값 축 최솟값 근처의 감소 막대를 100 px 로 늘리면 그림 바닥 밖 72 px 까지 내려가 이름과 겹쳤다.
- 위치: `packages/rendering/src/chart/families/category/bars.ts` (`waterfallHorizontalScene`) · `authoring.ts`.
- 확인: 원복 RED 6 / 6 (rendering 5 · 패널 1), 복원 바이트 대조 · family scene 20 · 패널 오라클 · headed Chrome `apps/builder/scripts/chart-reaviz-d3d-live.mjs` 7/7 — Components 패널로 Waterfall 을 넣고 Design 패널에 「Orientation」, Horizontal + 값 글자, Canvas 화면, Publish 에서 막대가 위 → 아래 같은 높이 · 가로로 긴 막대, 연결선 5 개 세로 점선, 막대를 가리키면 툴팁 (Increase · Cumulative), page error 0.

## [Chart family 막대 종류의 공용 Bar 옵션 — pareto · waterfall · histogram · marimekko] - 2026-12-01

사용자 「기본값과 옵션까지 둘다」 의 3단계 셋째 묶음 (D3c) — reaviz 16.2.2 전수 대조 항목 13 (family 종류에 공용 Bar 옵션 없음 — reaviz 는 `HistogramBarSeries` · `MarimekkoBarSeries` 도 같은 `Bar` 를 쓴다). 막대 사각형을 그리는 family 네 종류에 넣었다 (lollipop 은 사각형 막대가 없어 대상이 아니다).

### Added

- **Bar Radius · Bar Min Height · Fill Pattern · Glow · Guide Bar** — pareto · waterfall · histogram (막대 모양일 때만 — 점 · 계단 모양은 읽지 않고 패널도 숨김) · marimekko (최소 길이 제외 — 칸이 비율이다). 값이 없으면 그전 그림이다.
  - 모서리는 네 귀퉁이 모두 (시리즈 막대 `barRectPath` 와 같다 — 그전 pareto · waterfall · histogram 은 값 쪽 두 귀퉁이 코드). marimekko 의 둥근 칸은 히트도 같은 둥근 path (모서리 밖은 이웃 칸).
  - 최소 길이: pareto · histogram 은 바닥에서, waterfall 은 출발 값 (`start`) 에서 값 쪽으로 늘린다. histogram 의 0 개 구간도 최소 길이가 있으면 그린다 (시리즈 막대의 값 0 과 같다).
  - 배경 막대 (reaviz `GuideBar`): 가리킨 막대 자리의 값 축 전체를 격자 색 0.15 로 그림 아래에 (`ChartTarget.guideBar` → family host 가 그림 층 앞 형제로) — 시리즈 막대와 같은 칠.
- **Bar Padding (%)** — pareto · waterfall 의 범주 틈 (기본 10 %). histogram 은 구간이 값 축에 붙어 있어 읽지 않는다.
- **Value Label Position** — waterfall 값 글자 (Top = 그전 · Center · Bottom = 출발 쪽 안).
- **marimekko Bar Gap · Range Line Width · Range Line Position** — 열 사이 px (reaviz `MarimekkoBarSeries` `padding` — 기본 10, 패널 기준값도 10, 남은 `stackType` 으로 숨지 않는다), 칸 위 끝 선 두께 (기본 3) · 자리.
- 위치: `packages/rendering/src/chart/families/category/common.ts` (`familyBarStyle` · `familyGuideBar`) · `families/category/bars.ts` (pareto · waterfall) · `families/category/blocks.ts` (marimekko) · `families/distribution/histogram.ts` · `authoring.ts` (`FAMILY_BAR_OPTIONS`) · `types.ts` (`ChartTarget.guideBar`) · `packages/shared/src/catalog/bindings/Chart.binding.ts` (`barShaped`) · `packages/shared/src/components/chart/FamilySceneHost.tsx`.
- 확인: 원복 RED 15 / 15 (rendering 12 · 패널 2 · 차트 브라우저 1 — 처음 「효과」 변이는 동등 변이로 잘못 만들어 다시 잼, marimekko Bar Gap 은 직접 검사를 더한 뒤), 복원 바이트 대조 · family scene 15 · 차트 브라우저 890 (네 종류 hover 배경 막대 — 경로 · 0.15 · 그림 층 앞) · 패널 오라클 67 · headed Chrome `apps/builder/scripts/chart-reaviz-d3c-live.mjs` 7/7 — Components 패널로 Pareto · Marimekko 를 넣고 Design 패널에 Bar Radius · Bar Padding (%) · Guide Bar · Fill Pattern (Pareto) · Bar Gap (Marimekko), Canvas 에 빗금 Pareto 막대 · 붙은 Marimekko 열 (화면), Publish 에서 Pareto 막대 path 가 둥근 모서리 · 빗금 mask, 막대를 가리키면 배경 막대 하나 (0.15), Marimekko 열 사이 0, page error 0.

## [Chart 막대 목표 표시 — reaviz `BarTargetMarker` · Goal 역할] - 2026-12-01

사용자 「기본값과 옵션까지 둘다」 의 3단계 둘째 묶음 (D3b) — reaviz 16.2.2 전수 대조의 막대 누락 항목 10 (`Bar` `targetMarker` · `BarTargetMarker` — 데이터의 `target`) 을 막대 차트에 넣었다.

### Added

- **막대의 Goal 칸 (데이터 역할 `goalField`)** — 고른 열의 값이 그 막대의 목표다. 목표 자리에 막대 폭의 2 px 선 (기준선 색 — reaviz 는 흰색 고정), 값 끝 ↔ 목표 사이 막대 가운데 1 px 띠 (못 미치면 negative · 넘거나 같으면 positive — bullet 과 같은 뜻, 같으면 띠 없음). 값 축은 목표까지 넓어지고, 툴팁은 시리즈 줄 뒤에 「Target」 (시리즈가 여럿이면 「이름 · Target」) 줄을 낸다.
  - 나란히 막대만 그린다 (누적 칸에는 목표 뜻이 없다). 형태는 group 만 — columns 는 값 열마다 목표 열을 짝지을 칸이 없다. 막대는 radar 와 나눠 쓰던 역할 형태에서 갈라졌다 (`roles.ts` `BAR_FORMS`).
  - ADR-312 Decision 8 그대로 값이 없으면 기본 열 이름 `goal` 을 읽는다 — 원천에 그 열이 있을 때만 (선택 역할). 막대 표본 행에는 그 열이 없어 새 차트는 그대로다.
- **많은 범주를 합칠 때도 목표가 남는다** — 구간 집계는 값과 같은 통계로 (sum · mean …), 「기타」 범주는 더해서 (`budget.ts` `aggregateBuckets` · `groupOthers`). 누적 막대는 목표를 그리지 않으므로 툴팁의 목표 줄도 없다 (`seriesGoalEntry` 가 쌓기 모드를 받는다).
  - **Why** (Codex 종료 판독 2026-12-01): 집계가 보조 값을 통째로 버려 합친 막대의 목표가 사라졌고, scene 툴팁은 누적에서도 목표 줄을 냈다.
- **범례 항목을 가리키면 다른 시리즈의 목표선 · 차이 띠도 흐려진다** — 목표 mark 에 그 막대와 같은 색 번호 (`RectMark.colorKey` · `LineMark.colorKey` — DOM 만 읽는다) 를 싣고 DOM 장식 층이 그 번호로 감싼다.
- 위치: `packages/rendering/src/chart/roles.ts` · `series.ts` (`SeriesExtras.goal`) · `layout.ts` (`chartValueTicks` 목표 포함) · `marks/seriesExtras.ts` (`barTargetMarks` — scene · DOM 이 같이 부르는 보강 마크) · `tooltip.ts` (`seriesGoalEntry`) · `packages/shared/src/components/chart/RechartsChart.tsx` (툴팁 줄).
- 확인: 원복 RED 11 / 11 (rendering 10 · 차트 브라우저 1) + 범례 흐리기는 고치기 전 실패 확인, 복원 바이트 대조 · 차트 브라우저 (목표선 · 차이 띠 DOM = scene 세로 · 가로, 툴팁 목표 줄, 범례 hover 흐리기 넷 · 넷) · headed Chrome `apps/builder/scripts/chart-reaviz-d3b-live.mjs` 7/7 — Components 패널로 Bar 를 넣고 goal 열을 주자 Design 패널에 「Goal」, Canvas 에 막대마다 목표선 · 차이 띠 (화면), Publish 에서 목표선 6 개가 막대 폭 · 목표 값 자리, 같은 값 하나를 뺀 차이 띠 5 개, 툴팁 「A · Target」 · 「B · Target」, page error 0.

## [Chart 막대 값 축 범위 · 묶음 사이 px · 값 끝 선 두께 · 자리 — reaviz `domain` · `groupPadding` · `RangeLines`] - 2026-12-01

사용자 「기본값과 옵션까지 둘다」 의 3단계 첫 묶음 (D3a) — reaviz 16.2.2 전수 대조의 막대 누락 항목 6 (`LinearAxis` `domain`) · 8 (`BarSeries` `groupPadding`) · 9 (`RangeLines` `position` · `strokeWidth`) 을 막대 차트에 넣었다.

### Added

- **막대의 Min value · Max value** — line · area 에 있던 값 축 범위 칸을 막대도 읽는다. 데이터를 자르는 값은 무시하고 (line 과 같다), 0 이 범위 밖이면 막대는 가까운 축 끝에서 선다 (Recharts `getBaseValueOfBar` 와 같은 바닥선 — `chartBarBase`). 하한은 나란히 막대만 (누적은 칸이 0 에서 쌓인다), 상한은 100 % 누적이 아닐 때만 — 패널도 그때만 보인다.
- **Group Gap (px)** — 나란히 막대에 시리즈가 둘 이상이면 묶음 사이를 그 px 로 둔다 (reaviz 다중 시리즈의 `groupPadding` — 칸 비율이 아니라 px, 양 끝은 반씩). 값이 없으면 Bar Padding (%) 그대로라 저장된 차트는 달라지지 않는다 (reaviz 기본 16 은 넣지 않았다 — 넣으면 다중 시리즈에서 Bar Padding 이 읽히지 않는 칸이 된다).
- **Range Line Width (1 ~ 10) · Range Line Position (Top · Bottom)** — 값 끝 선이 켜졌을 때 (누적은 기본으로 켜짐) 두께와 자리. Bottom = 바닥선 쪽 끝 (reaviz 는 음수 막대에서 bottom 도 먼 끝으로 바꾸지만 여기서는 늘 바닥선 쪽).

### Changed

- **값 끝 선은 막대 안쪽 띠** — reaviz `RangeLines` 처럼 두께 `min(두께, 막대 길이)` 의 띠가 막대 끝 안쪽에 놓인다. 누적 막대 · marimekko 의 기본 선도 같다.
  - **Why**: 그전에는 끝 변 위 가운데 stroke 라 누적 3px 선이 막대 밖으로 1.5px 나가 이웃 칸 · 축선과 겹쳤다.
- 위치: `packages/rendering/src/chart/marks/bar.ts` (`chartBarStyle` · `barRangeLine` · `chartBarBase` · `chartBarPadding`) · `scales.ts` (`bandScale` px 틈) · `layout.ts` (`chartValueTicks`) · `families/category/blocks.ts` · `authoring.ts` · `types.ts` · `packages/shared/src/components/chart/RechartsChart.tsx` · `packages/shared/src/catalog/bindings/Chart.binding.ts`.
- 확인: 원복 RED 16 중 15 RED (남은 1 = DOM 바닥선 — gradient · 끝 선 방향 판정에만 쓰여 0 이 축 밖이면 클램프한 끝과 같은 쪽이라 결과가 같은 동등 변이), 복원 바이트 대조 · rendering 2,288 · 차트 브라우저 882 (DOM 막대 · 끝 선 path · 두께 = scene 네 경우 추가) · chart parity 217 (경우 추가) · 패널 오라클 67 · type-check · headed Chrome `apps/builder/scripts/chart-reaviz-d3a-live.mjs` 7/7 — Components 패널로 Bar 를 넣고 Design 패널에 Min value · Max value · Group Gap (누적이면 Min value · Group Gap 숨김), Range Lines 를 켜야 두께 · 자리 칸, Canvas 가 50 부터 그린 막대 (화면), Publish 에서 눈금 50 ~ 120 (0 없음) · 모든 막대가 같은 바닥 · 묶음 사이 24px · 끝 선 4px 가 막대 아래 끝 안쪽 (가운데 = 바닥 − 2), page error 0.

## [Chart 보조 축 — reaviz `secondaryAxis` · Secondary Axis 칸 (반대쪽 같은 축)] - 2026-12-01

사용자 「기본값과 옵션까지 둘다」 의 2단계 셋째 묶음 (D2c) — reaviz 16.2.2 `BarChart` · `AreaChart` · `ScatterPlot` 의 `secondaryAxis` (story 「Top + Bottom Axis」 · 「Left + Right Axis」) 를 공용 직교 축 (bar · line · area · scatter) 에 넣었다.

### Added

- **Secondary Axis (None · X · Y · Both)** — 같은 scale 의 축을 반대쪽 변에 하나 더 그린다: X = 가로 축 (아래면 위에, 위면 아래에), Y = 세로 축 (왼쪽이면 오른쪽에). 눈금 · 솎기 · 말줄임 · 글자 회전 (D2b — 위 보조 축 글자는 위 왼쪽으로) 은 주 축과 같고, 격자 (선 · 줄무늬) 는 주 축만 깐다. 축 자리가 Center 면 반대쪽이 없어 그리지 않는다. 「Show Axis」 를 켰을 때만 보인다.
  - reaviz 의 `secondaryAxis` 는 따로 만든 scale 의 축 (story 는 「Before · After」 · 「Low · High」 같은 이름 축) 을 받는 칸이다 — 노코드 칸으로는 같은 scale 의 거울 축으로 옮겼다 (다른 값 축 · 이름 축은 범위 밖).

### Changed

- **축 여백은 변마다** — 보조 축이 놓이는 변도 같은 여백을 잡고, 값 라벨 영역 (`chartValueLabelBox`) 은 보조 위 · 오른쪽 축도 그 변의 축으로 본다 (라벨이 축 글자 자리로 나가면 막대 안으로).
- **좁아서 두 변 여백이 그림 영역을 남기지 못하면 보조 축을 빼고 다시 잡는다** — 축 입력은 layout 이 정한 옵션 (`ChartLayout.axisOptions`) 을 받는다 (scene · DOM 둘 다).
  - **Why** (크기 훑기): 240 폭 가로 막대 · 18 자 범주에서 양쪽 범주 여백 (각 123) 이 폭을 넘어 축 여백이 하나도 잡히지 않았고, 모든 축 글자가 상자 밖으로 나갔다.
- 위치: `packages/rendering/src/chart/axes.ts` (`buildAxes` 보조 축 · `AxisOptions.secondary`) · `layout.ts` (`carveAxes` — 변마다 여백 · 보조 축 빼기) · `types.ts` (`AxisScene.secondary`) · `authoring.ts` · `computeChartScene.ts` · `packages/shared/src/components/chart/RechartsChart.tsx` · `packages/shared/src/catalog/bindings/Chart.binding.ts`.
- 확인: 원복 RED 10 / 10 (rendering 9 · 차트 브라우저 1), 복원 바이트 대조 · 크기 훑기 (폭 240 ~ 1400 × 글자 3 ~ 40 자 × 방향 × 자리 · 회전 160 경우 — 모든 축 글자와 그림 영역이 상자 안) · rendering 2,274 · 차트 브라우저 878 · chart parity (보조 축 두 경우 추가) · 패널 · Skia 794 · type-check · `codex:preflight` 0 · headed Chrome `apps/builder/scripts/chart-reaviz-secondary-live.mjs` 7/7 — Components 패널로 Bar 를 넣고 Design 패널에 「Secondary Axis」 (Show Axis 를 끄면 숨음), Both 로 Canvas 에 위 X · 오른쪽 Y 축이 그려짐 (화면), Publish 에서 축선 넷, 위 X 축 글자 = 아래 글자 (위 축선 위), 오른쪽 Y 축 글자 = 왼쪽 글자 (시작 정렬), 모든 축 글자가 상자 안, page error 0. D2b live (`chart-reaviz-rotation-live.mjs`) 도 여백 정리 뒤 다시 7/7.

## [Chart X 눈금 글자 회전 — reaviz `rotation` · Label Rotation 칸 · Skia 글자 회전] - 2026-12-01

사용자 「기본값과 옵션까지 둘다」 의 2단계 둘째 묶음 (D2b) — reaviz 16.2.2 `LinearAxisTickSeries` 의 자동 회전 (`LinearXAxis` 기본 `rotation: true`) 과 `LinearAxisTickLabel` `rotation` 옵션을 공용 직교 축의 범주 X 축 (bar · line · area 세로 방향) 에 넣었다.

### Added

- **긴 범주 글자가 돈다** — reaviz 식 그대로: X 눈금 수를 75 px 당 하나로 줄이고 (`getMaxTicks` · `reduceTicks`), 칸 = `floor(축 길이 / 줄인 수)` 에 가장 넓은 글자 × cos(각도) 가 들어갈 때까지 -30° 씩 (90° 까지) 돌린다. 짧은 글자는 그대로 (D2a 의 솎기). 글자는 오른쪽 끝 · 가운데 줄이 눈금 자리이고 아래 축은 아래 왼쪽, 위 축 (X Axis Position Top) 은 위 왼쪽으로 돈다.
- **Label Rotation (Auto · None · 30° · 45° · 60° · 90°)** — reaviz `rotation` (true · false · 숫자). None 은 돌리지 않고 솎기만, 각도는 짧은 글자도 그만큼. 세로 방향 · 범주 축 · 축을 켰을 때만 보인다 (가로 막대의 X 는 값 축, 시간축은 돌리지 않는다).
- **Canvas (Skia) 글자 회전** — `TextMark.angle` 을 DOM 은 `rotate(angle x y)`, Skia 는 같은 점에서 문단을 돌려 그린다 (`TextShape.rotate` → 노드 `text.rotate` → `renderText` 의 `save · rotate`). 노드 `transform` 은 쓰지 않는다 — 부분 다시 그리기가 꺼진다 (`hasSparseDamageUnsafePaint`).

### Changed

- **ADR-194 breakdown §2 · §7 의 「회전 없음 · 텍스트 회전 v1 비스코프」 를 뒤집는다** — 그때 막은 이유 (Skia shape 에 글자 회전이 없음) 를 위 Skia 경로로 풀었다.
- **돌린 글자의 자리는 layout 이 잡는다** — 각도는 `resolveChartLayout` 이 한 번 정해 (`ChartLayout.tickAngle`) 축 (`buildAxes` `tickAngle`, scene · DOM 둘 다 필수 인자) 이 그대로 읽는다. 아래 여백 = 눈금 + 0.4 자 + 줄 × cos + 가장 넓은 글자 × sin, 왼쪽으로 뻗는 글자만큼 옆 여백을 더 잡는다 (축이 줄면 눈금 자리도 옮겨 가는 식을 풀어서). 여백이 바뀌면 값 눈금을 한 번 더 내고 멈춘다 (축 길이 → 각도 → 여백 → 눈금 한 방향).
- **돈 글자끼리는 나란한 띠** — 이웃 간격 × sin(각도) 가 1.2 줄이 될 때까지 솎는다. reaviz 는 75 px 간격으로만 솎고 (`reduceTicks`) 돈 글자끼리 겹치는지는 보지 않는다.
- **창 (ADR-211 — 범주가 넘쳐 트랙을 단 차트) 은 옆 여백을 가장 넓은 글자로 잡는다** — Preview · Publish 에서 창을 옮기면 어느 범주든 첫 자리에 온다.
  - **Why** (반증 1 건): 앞 60 개는 짧고 뒤 60 개는 긴 120 범주 막대에서 창을 60 으로 옮기면 첫 글자 「Region number 60…」 이 상자 왼쪽 밖으로 14 px 나갔다 — 여백을 입력 자리 (긴 이름은 축 가운데) 로 잡았다.
- 범위 밖: 시간축 · 산점도 x (숫자) 축 — 눈금 수가 축 길이로 정해져 글자가 칸에 들어간다 (시간축 두 줄 글자는 돌리지 않는다). Y 축 · 가로 막대 — reaviz `LinearYAxis` 도 `rotation: false`.
- 위치: `packages/rendering/src/chart/layout.ts` (`chartTickAngle` · `rotatedLabelOverhang`) · `axes.ts` (돌린 범주 축) · `computeChartScene.ts` (`toSkiaTextGeometry` 의 돌린 글자 상자 — 앵커 왼쪽에 글자보다 넓은 폭, 줄바꿈 방지) · `renderers/skiaPrimitives.ts` · `types/shape.types.ts` · `types.ts` · `authoring.ts` · `apps/builder/src/builder/workspace/canvas/skia/{specShapeConverter.ts, nodeRendererText.ts, nodeRendererTypes.ts}` · `packages/shared/src/components/chart/{RechartsChart.tsx, svgDecorations.tsx}` · `packages/shared/src/catalog/bindings/Chart.binding.ts`.
- 확인: 원복 RED 20 / 20 (rendering 13 · parity 4 · 차트 브라우저 1 · 패널 표시 1 — 시간축 · 산점도 제외 가드 둘은 처음에 GREEN 이라 「여백이 None 과 같다」 단언을 더해 RED), 복원 바이트 대조 · 크기 훑기 (폭 240 ~ 1400 × 범주 3 · 8 · 20 × 글자 3 ~ 40 자 × 자리 (가운데 포함) · 범례 · 고른 각도 9 조합 — 810 경우 — 돈 상자가 차트 안 · 축선 너머로 안 넘음 · 겹침 없음. 범주 축 기본 조합 180 경우 중 78 경우가 돈다) · rendering 2,265 · 차트 브라우저 877 · chart parity 193 · Skia 425 · 패널 표시 67 · type-check · headed Chrome `apps/builder/scripts/chart-reaviz-rotation-live.mjs` 7/7 — Components 패널로 Bar 둘을 넣고 Design 패널에 「Label Rotation」 (가로 방향이면 숨음), 30 범주 긴 이름으로 Canvas 가 X 글자를 돌려 그림 (화면 확인), Publish 는 -90° (`rotate(-90 x y)` · 오른쪽 끝 정렬 · 줄인 글자 `<title>`) · 돈 상자가 차트 안 · 축선 아래 · 겹침 없음, None 차트는 돌지 않음, page error 0. Canvas 는 데스크톱 페이지 (1920) 폭이라 Publish 창 (1400) 과 각도가 다를 수 있다 — 같은 크기의 두 leg 는 parity 가 같다고 잰다. shared catalog 의 `propSectionConsistency` · `fieldSource` (Gantt · EventCalendar) 와 builder `libraryChartSamples` (시간 초과 · `schedulePreset` 검증) 실패와 `d2S2Alignment` 의 Column 키 10 개 (ADR-323) 는 HEAD 에서도 같다 (임시 worktree 대조).

## [Chart reaviz 축 · 격자 옵션 — 범주 글자 말줄임 · 축선 / 눈금선 / 눈금 글자 · 축 자리 · 격자 방향 · 줄무늬 · 눈금 간격] - 2026-12-01

### Added

사용자 「기본값과 옵션까지 둘다」 의 2단계 첫 묶음 (D2a) — reaviz 16.2.2 `LinearAxis` · `LinearAxisTickSeries` · `GridlineSeries` 의 옵션을 공용 직교 축을 쓰는 bar · line · area · scatter 에 넣었다. 패널 칸 9 개 (Design · appearance).

- **Axis Line · Tick Lines · Tick Labels** — 축선 · 눈금선 · 눈금 글자를 따로 끈다 (reaviz `axisLine={null}` · `tickSeries line / label={null}`). 「Show Axis」 를 끄면 셋 다 꺼진다. 눈금선을 끄면 글자가 눈금 길이만큼 축에 붙고, 글자를 끄면 그 여백도 없다.
- **X Axis Position (Bottom · Top · Center) · Y Axis Position (Left · Right · Center)** — reaviz `LinearAxis` `position`. 위 · 오른쪽이면 축 여백이 그쪽으로 옮겨 가고 글자는 그림 바깥에 놓인다 (reaviz 는 위 축의 글자 자리를 따로 정해야 한다 — 여기서는 바깥으로 정했다). Center 는 그림 가운데에 축을 두고 여백을 잡지 않는다. 가로 막대에서도 X = 가로 축 (값), Y = 세로 축 (범주) 이다. 선 끝 이름표 (`endLabels`) 는 오른쪽 축 글자 바깥에 놓인다.
- **Grid Direction (All · X · Y)** — reaviz `Gridline` `direction`: X = 가로 축 눈금의 세로선, Y = 세로 축 눈금의 가로선. 「Show Grid」 를 켜야 보인다.
- **Grid Stripes** (bar 만) — 범주 칸 하나 걸러 (0 · 2 · 4 …) 막대 칸 폭의 띠 (reaviz `GridStripe`). 칠은 reaviz 고정 색 (#393c3e) 대신 중립 역할 색 8 % (테마 두 축 결정). 「Show Grid」 와 따로 켠다.
- **Tick Spacing** — 값 축 눈금 하나당 px (reaviz `tickSize`, 0 = 기본 세로 30 · 가로 75).
- **Label Max Length** — 범주 눈금 글자 최대 글자 수 (reaviz `ellipsisLength`, 기본 18 · 0 = 줄이지 않음). 산점도에는 없다 — 산점도 x 는 늘 숫자 · 시간 축이라 줄일 범주 글자가 없다 (패널 표시 오라클이 「보이는데 그림이 안 바뀜」 으로 잡았다).

### Changed

- **긴 범주 이름이 18 자로 줄어든다** (reaviz `ellipsize` 0.7.0 그대로 — 17 자 안의 마지막 공백 · `-` 에서 끊고 「…」, 끊을 자리가 없으면 17 자). 저장된 차트도 바뀐다. 전체 이름은 Publish 의 글자 `<title>` 에 남는다. 숫자 · 시간 눈금은 줄이지 않는다 — reaviz 는 모든 눈금을 줄이지만 숫자를 자르면 다른 값이 된다 (`5e-17` 축의 두 눈금이 같은 글자가 됐다). 가로 막대의 왼쪽 여백 · 솎기 간격도 줄인 글자 폭으로 잰다.
- **막대 범주 글자가 차트 상자 밖으로 나가지 않는다** — 좁은 차트의 첫 · 끝 범주 글자를 상자 안으로 밀고, 민 글자가 이웃과 겹치면 솎는 간격을 늘린다.
  - **Why**: 크기 훑기 (폭 240 ~ 1400 · 이름 3 ~ 40 자 · 축 자리 조합) 에서 폭 240 · 18 자 이름의 첫 글자가 상자 왼쪽 밖에서 잘렸다 (그전에도 긴 이름이면 같았다). 점 band (선 · 면) 는 그전처럼 그림 영역 안으로 민다.
- **위 · 오른쪽 축이면 값 라벨이 그 축 글자 자리로 나가지 않는다** — 값 라벨이 놓일 영역 (`chartValueLabelBox`) 의 위 · 오른쪽 끝이 그 변에 축이 있으면 그림 영역이다. 넘는 라벨은 막대 안으로 뒤집힌다.
  - **Why** (Codex 종료 판독): 가로 막대 + 오른쪽 Y 축에서 「Sales」 축 글자와 값 「100」 이 같은 높이에 겹쳤고, 세로 막대 + 위 X 축에서도 같았다 — 영역이 축 여백을 몰랐다. 첫 수리는 여백 크기로 판정해, 좁아서 여백을 잡지 못한 차트 (240 폭 · 긴 범주) 에서는 축이 오른쪽에 그려지는데도 겹쳤다 (수리 검증 판독) — 여백이 아니라 그 변에 축이 있는지 (`ChartLayout.axisSides`) 로 본다.
- **말줄임은 보이는 글자 (grapheme) 로 센다** — reaviz `ellipsize` 는 UTF-16 단위라 `1234567890123456🚀Q4` 가 이모지 반쪽 (`…6�…`) 이 됐다 (Codex 종료 판독). 영문 · 한글은 reaviz 와 같은 결과다.

- 위치: `packages/rendering/src/chart/axes.ts` (`resolveAxisOptions` · `ellipsizeTick` · 축 자리 `axisPlace` · `clampedStride`) · `layout.ts` (네 변 축 여백 `axisGutters` · `chartTickCount` 간격) · `marks/seriesExtras.ts` (`axisRight`) · `types.ts` · `authoring.ts` (`AXIS_OPTIONS`) · `computeChartScene.ts` · `packages/shared/src/components/chart/{RechartsChart.tsx, svgDecorations.tsx}` · `packages/shared/src/catalog/bindings/Chart.binding.ts`. 축 옵션 · 끝 이름표 여백은 scene 과 DOM 이 따로 만드는 입력이라 필수 인자로 두었다 (한쪽이 빠뜨리면 컴파일이 막는다).
- 범위 밖: waterfall · histogram 같은 family 종류의 축은 따로 그리는 코드라 이번 옵션이 닿지 않는다. 눈금 글자 회전 (D2b) · 반대쪽 보조 축 (D2c) 은 다음 묶음.
- 확인: 원복 RED 22 / 22 (rendering 16 + 판독 수리 4 · 차트 브라우저 1 — `<title>` · 패널 오라클 1 — 산점도 Label Max Length), 복원 바이트 대조 · rendering chart 1,433 · 차트 브라우저 876 · 패널 141 (새 9 키를 패널 표시 오라클에 넣음) · shared catalog 446 · type-check · headed Chrome `apps/builder/scripts/chart-reaviz-axes-live.mjs` 10/10 — Components 패널로 Bar · Line 을 넣고 Design 패널에 새 칸 9 개 (line 에는 Grid Stripes 없음), Publish 에서 긴 이름 「Quarterly revenue…」 + `<title>`, X 축선이 막대 위 · 글자는 그 위, Y 축선이 막대 오른쪽 · 글자는 그 오른쪽, 축 끝까지 닿는 막대의 값 라벨도 위 축선 아래, 눈금선 0, 격자 가로선만 + 띠 2, 선 끝 이름표 두 개가 오른쪽 축 글자 바깥 · 상자 안, Canvas 화면도 같은 배치, page error 0. builder 의 `d2S2Alignment` 실패 (Column 키 10 — ADR-323) 는 HEAD 에서도 같은 10 개로 실패한다 (임시 worktree 대조).

## [Chart reaviz 기본값 맞추기 — 점 · radar · gauge · sankey · treemap · calendar · sparkline · 배경 막대 · 라벨 여백 · 범례 줄 간격] - 2026-12-01

### Changed

사용자 「기본값과 옵션까지 둘다」 의 1단계 — reaviz 16.2.2 원본과 다르던 기본값을 원본 값으로 바꿨다. 값을 따로 적지 않은 차트는 저장된 것도 바뀐다 (마이그레이션 없음). 새 차트가 저장하는 값만 바꾼 행은 따로 적었다.

- **선 · 면의 점** = 반지름 4 + 흰 고리 1px · 불투명도 0.5 (reaviz `PointSeries` — 그전 3.2 · 테두리 없음). 새 칠 역할 `halo` (`{color.white}`, 생성 CSS `--chart-paint-halo`) 와 path mark `strokeOpacity` 를 Canvas (`strokeAlpha`) · DOM (`stroke-opacity`) 이 같이 읽는다. 산점도 값 라벨의 점 둘레 간격도 같은 반지름 4 를 쓴다.
- **radar 값 = 넓이 비례 반지름** (reaviz `getRadialYScale` — 반지름² 이 값에 선형, 그전 선형): 값 25 / 100 이 반지름 절반에 놓인다. 기준선 원도 같은 축척. DOM 은 Recharts 선형 축에 같은 자리 값을 넘긴다 (`radarLinearValue` — 다각형 · 점 · 값 글자 · animation 이 따라온다). **격자 고리 = 반지름 5 등분** (reaviz `RadialAxisArcSeries count={5}`) — 「Grid Rings」 0 (auto) 이 그전 값 눈금 자리에서 5 등분으로. 고리에는 값 글자가 없다.
- **gauge 기본 모양 = Ring (한 바퀴)** (reaviz `RadialGauge` 0 ~ 2π — 그전 Arc 240°): 모양 값이 없는 gauge 도 Ring. Arc 는 프리셋으로 남는다. Ring 은 끝 값 글자 (min · max) 가 없으므로 그때 「Show Value Labels」 칸을 숨긴다.
- **Sankey** 노드 폭 15 · 같은 열 간격 10 · 이름 안쪽 (reaviz `Sankey` — 그전 10 · 14 · 바깥). 폭 · 간격은 새 차트가 저장하는 값이고, 저장값이 없을 때의 값도 같다.
- **Treemap** 칸 사이 5 · 묶음 머리글 30 · 묶음 안 여백 5 (reaviz `TreeMap` — 그전 2 · 글자 1.5 줄 · 0). 맨 바깥 (뿌리) 에는 머리글 · 여백을 두지 않는다 — reaviz 는 뿌리에도 30 을 비운다.
- **Calendar** 칸 간격 = 칸 자리의 30 % · 모서리 2 · 0 · 빈 날은 칠하지 않음 (reaviz `CalendarHeatmap` `padding={0.3}` · `emptyColor="transparent"` — 그전 2.5px · 2.5 · 옅은 칠). 간격 칸은 px 「Cell Gap」 에서 % 「Cell Padding」 으로 바뀌었다. 그전에 px 값을 저장한 calendar 도 % 간격으로 그린다 (0px 로 칸을 붙인 차트 포함 — 붙이려면 Cell Padding 0). `cellGap` 은 저장된 문서가 열리도록 받는 키로만 남고 패널 칸은 없다 (사용자 결정 — px 값을 계속 읽으면 패널에서 그 값을 지울 길이 없어 % 칸을 쓸 수 없었다).
- **Sparkline** 선 두께 = 선 모양 2 · 면 모양 3 (그전 1.8). 면 모양은 빗금 + 바닥 10 % 지점 0 → 80 % 지점 1 gradient 가 기본 (reaviz `AreaSparklineChart` — 그전 단색 0.3 → 1). 「Fill Pattern」 Solid 로 끈다. 그래서 「Fill Pattern」 의 binding 기본값 (Solid) 을 없앴다 — 모든 종류의 해석 props 에 들어가 sparkline 이 기본인지 고른 것인지 가를 수 없었다.
- **배경 막대 (Guide Bar)** = 가리킨 범주에만 · 불투명도 0.15 (reaviz `GuideBar` `active` — 그전 늘 · 0.35). hover 가 없는 Canvas 에는 그리지 않는다.
- **pie · donut 새 차트** = 바깥 이름표 켜짐 · 조각 이름 (reaviz `PieArcLabel` — key). 새 차트만 (`initial`) — 이름표 켜기 · 내용의 기본값은 모든 차트가 같이 써서 저장된 pie 는 그대로 꺼져 있다.
- **막대 끝 밖 값 라벨 ↔ 막대 5** (reaviz `BarLabel` `padding` — 그전 2 · 3) · **범례 줄 사이 16** (reaviz `.entry { padding: 8px }` 위아래 합 — 그전 6).
- **pareto · waterfall 막대** 모서리 0 · 범주 틈 10 % (reaviz `Bar` `rx` 0 · `BarSeries` `padding` 0.1 — 그전 4 · 28 · 34 %). **histogram** 모서리 0 (구간 사이 1px 은 reaviz 와 같았다).

- 위치: `packages/rendering/src/chart/marks/dots.ts` (`withDotHalo`) · `paint.ts` · `types.ts` · `polar.ts` (`radiusScale` `area` · `radarLinearValue`) · `polarAxes.ts` · `marks/referenceLine.ts` · `legend.ts` · `marks/bar.ts` · `computeChartScene.ts` · `authoring.ts` · `families/{kpi.ts, network/links.ts, network/tree.ts, matrix/grid.ts, category/lines.ts, category/bars.ts, category/common.ts, distribution/histogram.ts}` · `renderers/skiaPrimitives.ts` · `packages/shared/src/components/chart/{RechartsChart.tsx, svgDecorations.tsx}` · `packages/shared/src/catalog/bindings/Chart.binding.ts` · `componentRulesTable.ts` (Chart `paint.halo`) · 생성 `Chart.css`
- 확인: 원복 RED 30 / 30 (rendering · 패널 · family 전달 목록) + DOM 원복 RED 3 / 3 (점 고리 · radar 선형 축 값 · 배경 막대 `isActive` — 차트 브라우저 1 · 20 · 1 실패), 복원 바이트 대조 · rendering 2,232 · 차트 브라우저 875 · 패널 367 · type-check · headed Chrome `apps/builder/scripts/chart-reaviz-defaults-live.mjs` 13/13 — Components 패널로 열한 차트를 넣고 Canvas 화면 + Publish 에서 선 점 (r 4 · 흰 고리 1px · 0.5) · radar 격자 고리 5 · 새 pie 의 바깥 이름표 = 조각 이름 + 이름표가 켜진 채 조각 hover 밝기 · 새 gauge Ring (트랙 상자 가로 = 세로, 끝 값 글자 없음) · sankey 노드 폭 15 · treemap 칸 사이 5 · calendar 빈 날 칠 0 · sparkline 빗금 + 선 3 · 배경 막대 평소 0 → 막대 hover 때 그 범주 0.15 · pareto / waterfall 모서리 0 · page error 0. shared catalog 의 기존 실패 2 (Column · EventCalendar 칸 분류 · Gantt 템플릿) 는 HEAD 에서도 같다.

## [스킬 지침 블라인드 비교] - 2026-12-01

### Infrastructure

- `codex:skills:compare`로 기존 지침과 수정 지침을 같은 결함본·수리본에 적용하고, 익명 응답의 재현 근거를 기록한 뒤 탐지와 오탐을 비교할 수 있다. Stop 직후 재전송 사례와 실행 절차를 포함한다.

## [Chart reaviz utils 대조 — 값 눈금 수 · 이름 줄바꿈 · 연속 색 범례 · 숫자 세기] - 2026-12-01

### Changed

- **값 축 눈금 수가 축 길이를 따른다** (bar · line · area · scatter — reaviz `getMaxTicks`: 세로 축 30px · 가로 축 75px 마다 하나, 그전 고정 5): 높은 차트는 눈금이 늘고 낮은 차트 · 가로 막대는 준다. 산점도의 x 축도 같은 식. 수는 목표값이라 실제 눈금은 1 · 2 · 5 단계로 맞춘 결과다 (240 높이 → 6 개, 790 높이 → 31 개). 원형 (radar · radial) 과 family 종류의 축은 그대로다. 값 범위 끝도 그 단계로 맞추므로 축 끝 값이 달라질 수 있다 (가로 막대 320 폭: 0 ~ 120 → 0 ~ 150).
- **Treemap 칸 이름 · 가로 Funnel 단계 이름이 단어 사이에서 줄을 바꾼다** (reaviz `wrapText` — 그전 한 줄 말줄임): 칸 · 열에 들어가는 줄 수까지 쌓고 넘치면 마지막 줄만 말줄임한다 (reaviz 는 글자를 다 뺀다). treemap 비율 줄 · funnel 전환율 줄은 이름 아래로 밀린다. funnel 「Bottom」 은 마지막 이름 줄이 그 자리라 위로 쌓는다. 세로 funnel 은 줄 폭이 차트 전체라 그대로다.
- **Heatmap 범례 = 색 단계를 잇는 gradient 띠 하나** (reaviz `SequentialLegend` — 그전 끊어진 견본 4 칸): 세로 (왼쪽 · 오른쪽) 는 폭 25 · 범례 자리 높이 전체, 가로 (위 · 아래) 는 자리 폭 전체, 모서리 2. 양 끝 글자는 색 범위의 최솟값 · 최댓값 (그전 「Low」 · 「High」 — 「Legend Labels」 를 적으면 그 이름). 최댓값은 칸 색이 실제로 닿는 상한 (24 칸 이상이면 95 번째 백분위) 이다.
- **새 Gauge 의 숫자 세기 = 1 초** (reaviz `Count` `duration` 1 — 그전 0.6 초): 세기는 「Animation Duration」 을 따르므로 새 gauge 의 그 값만 1000 ms 로 싣는다. 저장된 gauge 는 저장값 그대로다 (마이그레이션 없음 — 패널에서 바꾼다).

### Fixed

- **작은 소수 값 차트에서 막대가 잘리거나 사라지던 것** (bar · line · area · scatter · radar · radial 의 값 축):
  - **Why**: 눈금 값 · 축 끝을 늘 소수 둘째 자리로 반올림했다 (`r2`). 단계가 0.01 보다 잘면 끝 값이 깎였다 — 값 0.053 · 눈금 23 개는 상한 0.054 → 0.05 (막대가 그림 위로 44px), 값이 0.005 아래 · 1e-7 · 1e-16 은 범위 [0, 0] (막대 높이 0 — 눈금 수 5 고정이던 때부터). 눈금을 정수 × 단계 (1 보다 작은 단계는 정수 ÷ 분모 — d3 `ticks` 와 같은 식) 로 내서 반올림 자체를 없앴다: 값의 크기 (1e-16 ~ 1e15 + 2) 와 무관하고, 단계가 0.01 이상이면 결과는 그전과 같다. 반복은 눈금 개수로 돌고, 배수 번호가 2⁵³ 을 넘는 범위 (1e15 과 1e15 + 0.5 — double 이 그 간격의 눈금을 담지 못한다) 는 양 끝 둘만 낸다.
  - 축 글자 · 그 축의 값 글자 (값 라벨 · 툴팁, 형식 「Auto」) 의 소수 자리는 **최종 눈금**의 단계를 따른다 — 0.052 와 0.054 가 둘 다 「0.05」, 1e-7 이 「0」 이 되지 않는다. 집계 · others 로 눈금을 다시 내면 글자 자리도 그 눈금으로 다시 정하고 (1 과 0.0001 을 최솟값으로 묶은 축이 전부 「0」 이던 것), 글자가 길어지면 세로 값 축의 왼쪽 여백도 그 폭으로 다시 잡는다 (글자가 상자 왼쪽 밖으로 나가지 않는다). 산점도 x 축은 자기 눈금의 자리.
  - 위치: `packages/rendering/src/chart/scales.ts` (`niceTicks` · `tickFractionDigits` · `formatTick`) · `layout.ts` (`chartNumberText` · `valueTickWidth`) · `model.ts` · `axes.ts` (Codex 종료 판독 여섯 번 — 첫째는 눈금 수 변경으로 드러난 것, 나머지는 기존 결함과 고치는 중간 판의 빈틈)

- 위치: `packages/rendering/src/chart/layout.ts` (`chartTickCount`) · `model.ts` · `families/shapes.ts` (`wrapWords`) · `families/network/tree.ts` · `families/category/bars.ts` · `families/matrix/grid.ts` (`bandLegend`) · `types.ts` (gradient stop `paint`) · `authoring.ts` (gauge `initial`) · `renderers/skiaPrimitives.ts` · `packages/shared/src/components/chart/svgDecorations.tsx`
- 확인: 원복 RED 16 + 4 · 변이 RED 3 + 3 + 3 (소스만 HEAD 로 — rendering 15 + DOM 1, 반올림만 되돌려 소수 값 4, 자리 상한 · 집계 글자 · 유효 숫자 · 여백 · 배수 번호 변이 9 · 복원 바이트 대조 · 크기 1e-300 ~ 1e300 × 눈금 수 1 ~ 200 훑기) · rendering 2,227 · 차트 브라우저 875 · type-check · headed Chrome `apps/builder/scripts/chart-reaviz-utils-live.mjs` 14/14 — Components 패널로 열 차트를 넣고 Canvas 화면 + Publish 에서 가로 막대 눈금 (창 1400 → 16 개 · 520 → 7 개) · 세로 눈금 간격 · 좁은 창의 treemap / funnel 두 줄 이름 · heatmap 띠 (stop 색 넷 · 폭 25 · 글자 40 / 1) · gauge 세기 시간 (771 ms 에 마지막 글자 = 1 초의 81 %) · 소수 값 막대 넷 (0.053 → 눈금 0 ~ 0.054 · 0.005 아래 → 0 ~ 0.0042 · 1e-7 → 0 ~ 0.0000001 · 400 행 최솟값 집계 → 0 ~ 0.0001: 막대가 모두 그려지고 맨 위 눈금 아래, 축 글자가 서로 다르고 차트 상자 안)

## [Funnel — 방향 (가로 · 세로) 과 모양 (Area · Layered) 분리] - 2026-12-01

### Changed

- **세로 깔때기 = Area 를 세로로 돌린 역삼각형** (사용자 「디자인 스타일이 일관성이 없다」 → 「area 를 그대로 역삼각형으로 방향 바꾸는 것이 더 간단」): 그전 Shape 「Bar」 (회색 막대 + 금속 같은 가운데 gradient + 단계 사이 이음 + 가장 낮은 전환 단계만 파랑 + 오른쪽 전환율 열) 를 없애고, 가로 깔때기와 같은 그리기 함수 하나 (`funnelFlowScene`) 가 흐름 축만 바꿔 그린다. 칠 · 흐름 gradient · 경계선 · 값 (두 배) · 이름 · 「62% vs. previous」 · 강조 규칙이 두 방향에서 같다.
- **방향과 모양을 따로 고른다** (사용자 「layered 도 분리해서 양쪽 다」): 방향 = funnel 의 「Direction」 칸 (`funnelOrientation` — 새 차트 기본 Horizontal, 프리셋 「Vertical」 — lollipop 과 같은 방식), 모양 = Area · Layered. 세로 Layered 도 된다. Curve · Grid · Value labels · Label position 칸은 모든 조합에서 보인다 (Bar 일 때 숨기던 예외 삭제). 세로의 Label position 은 단계 줄 안 위 · 가운데 · 아래 (글자는 가로 가운데).
- 방향 값이 없는 저장본은 모양으로 정한다 — Area · Layered 는 가로 그대로, 그전 막대 깔때기 (모양 값 없음 · Bar) 는 세로 깔때기 (마이그레이션 없음). 공용 `Orientation` 칸을 쓰지 않는 이유: 그 칸의 binding 기본 Vertical 이 모든 차트의 해석 props 에 들어가 방향 없이 저장된 가로 깔때기가 세로로 바뀌었다 (Codex 종료 판독). 그전 막대 깔때기는 Value labels 값이 없어 두 배 값 글자 없이 그려진다 — 켜면 보인다.

### Fixed

- **Funnel `highlight` 가 단계를 고르지 않으면 (`none` · 없는 이름) 모든 단계가 0.35 로 흐려지던 것** — 고른 단계가 없으면 흐리지 않는다 (Codex 종료 판독).
- **방향 값 없는 세로 funnel 에서 Shape 만 바꿔도 가로로 눕던 것** — Shape 를 쓸 때 차트마다 지금 그려진 방향을 같이 저장한다 (`pinFunnelOrientation`, 그리기와 같은 판정 `chartFunnelOrientation` — 다중 선택은 차트마다 읽어 다른 차트의 저장된 방향을 덮지 않는다). 세로 Label Position 은 줄이 낮으면 위 · 아래 여백을 줄여 Top ≤ Middle ≤ Bottom 순서를 지킨다 (Codex 종료 판독).
- 세로 깔때기의 글자 — 줄이 낮으면 이름 + 「값 · 전환율」 한 줄로 (전환율이 사라지지 않는다), 두 배 값 글자는 폭이 들어갈 때만 (큰 값이 차트 밖으로 넘치지 않는다) (Codex 종료 판독 — 고치는 중간 판의 결함).

- 위치: `packages/rendering/src/chart/families/category/bars.ts` (`funnelFlowScene`) · `types.ts` (`funnelOrientation`) · `authoring.ts` (funnel descriptor) · `packages/shared/src/catalog/bindings/Chart.binding.ts`
- 확인: 원복 RED 5 + 변이 RED 4 (방향 판정 · 세로 글자 자리 · 낮은 줄 여백 — 나머지 지킴 테스트 3 은 중간 판 결함이라 HEAD 에서 GREEN) · rendering 2,195 · 차트 브라우저 874 · 패널 367 · type-check · headed Chrome 에서 가로 · 세로 × Area · Layered 넷을 넣고 Canvas · Publish 화면 대조 + 방향 값 없는 세로 funnel 의 Design 패널 Shape 를 Layered 로 눌러 세로 유지 (저장 `funnelOrientation: vertical`) · 그 funnel 과 가로로 저장된 funnel 을 같이 골라 Shape 를 바꿔도 각자 방향 유지.

## [Chart reaviz 새 종류 판독 수리 — Radial · Sonar · Venn · Word Cloud · Meter · 누적 막대 · 프리셋] - 2026-12-01

### Fixed

- **Radial Area 툴팁이 늘 첫 범주 (00:00)**:
  - **Why**: 고리 히트 각도를 도 단위로 실었는데 `ChartTarget.arc` · `FamilySceneHost` 판정은 라디안이라, 첫 칸 `[-7.5, 7.5]` 가 한 바퀴 전체를 덮었다. 그리기 각도는 그대로 두고 실을 때 라디안으로 바꾼다.
  - 위치: `families/category/radial.ts`
- **행마다 범주 · 시리즈가 다른 표에서 Radial Area · Sonar 가 N × N 격자를 만듦** (400 행 → 경로 670 만 자):
  - **Why**: `seriesTable` 이 모든 시리즈를 밀집 배열로 펼친 뒤에 버렸다. 펼치기 전에 자른다 — Radial Area 는 점 예산 (`pointBudget`) 안의 시리즈 + 원 둘레에 맞춘 범주 구간 평균 + `budget.tooManySeries`, Sonar 는 두 시리즈만.
  - 위치: `families/category/lines.ts` (`seriesTable` · `SeriesTableLimit`) · `radial.ts` · `sonar.ts`
  - 수리 검증 (Codex): 범주는 펼치기 전에 희소 값에서 구간 평균으로 묶고, 시리즈 예산은 묶은 뒤 범주 수로 나누며, 잘라야 하면 값이 있는 시리즈를 먼저 남긴다 (빈 앞 시리즈가 값을 밀어내던 것 — Radial Area 만, Sonar 는 자리 순서 그대로 첫 두 시리즈). 묶은 구간의 툴팁 제목은 「h0 – h1 (avg)」 (평균을 첫 범주의 값처럼 보이던 것). No data 판정은 그릴 시리즈의 값으로.
  - 구간 평균은 범주 순서로 더한다 — 같은 데이터의 행 순서만 바꿔도 부동소수 합이 달라져 툴팁 값이 0.03 / 0.02 로 갈리던 것 (Stream 도 같은 `seriesTable` 묶음을 쓴다).
- **Radial Area · Radial Scatter — 긴 범주 이름 하나가 차트 전체를 지움**: 원은 이름 없이 들어가는 반지름의 절반을 늘 남기고, 넘는 이름은 남는 폭에 맞춰 줄인다 (`fitText`).
- **Radial Area · Sonar — 값이 전부 결측이면 No data** (0 면 · 빈 막대를 그리지 않는다). **Sonar** — 한쪽 시리즈의 최댓값이 0 이면 그쪽 범위를 0 에서 끝낸다 (`bottom || 1` 이 없는 범위를 만들어 위 막대가 2.73 px 이던 것).
- **Venn**:
  - 넷 이상 배치에서 교집합 없는 쌍을 정확히 닿는 거리로 끌어당겨 없는 교집합이 생기던 것 — 닿는 거리보다 가까울 때만 벌점 (venn.js `lossFunction` 과 같다).
  - 셋 이상의 교집합 (`A|B|C`) 이 두 집합 겹침에 반영되지 않던 것 — 그 안의 두 집합 교집합을 적어도 그 크기로.
  - 「A|B」 · 「B & A」 를 한 영역으로 합친다 (값 합 · 행 목록 하나 — 같은 자리에 값 둘 · 대상 둘이던 것).
  - 배치에 공통 영역이 없는 교집합 (`A=B=C=100 · A|B|C=1`) 의 값 · 툴팁이 사라지던 것 — 그 원들에 가장 가까운 자리에 두고 진단 `venn.areaApproximate`. 교집합 히트 원은 다른 영역의 값 자리까지 거리의 반을 넘지 않는다 (하한 없음 — 덮으면 「2」 위에서 「1」 의 툴팁이 떴다). 같은 자리 (반 px 안) 의 교집합 둘은 툴팁 하나에 두 값으로 합친다.
  - 교집합 값 위를 가리키면 단일 집합 툴팁이 뜨던 것 — 교집합 대상도 채운 모양으로 집합 뒤에 싣는다 (히트는 뒤 대상이 이긴다).
  - 위치: `families/network/venn.ts`
- **누적 막대 최소 길이 — DOM 의 음수 칸이 0 선을 넘어 양수 쪽으로 늘던 것**: Recharts 에 [0 쪽, 먼 쪽] 순서로 넘긴다 (`stackRangeEdges` — `minPointSize` 가 그 순서로 방향을 정한다). 위치: `shared/components/chart/RechartsChart.tsx`
- **누적 막대 값 끝 선 — 길이 0 칸에 Canvas 만 3 px 선**: 값 0 인 칸 (최소 길이도 없을 때) 은 선도 없다 (DOM `plainBarShape` 와 같게). 판정은 반올림한 상자가 아니라 반올림 전 길이 (Recharts 와 같은 `value(to) − value(from)`) 로 — 0.0002 px 막대엔 선이 있고, 부동소수로 시작 = 끝인 칸 (10¹⁶ 위의 1) 엔 없다. 위치: `marks/bar.ts`
- **Map · Meter 프리셋**: 기본 프리셋에 `projection: "mercator"` · `columns: 10` 을 싣는다 — Natural Earth · Fine 이 Default 로 판정되고 Default 를 다시 골라도 값이 돌아오지 않던 것. 위치: `authoring.ts`
- **Meter**:
  - `columns: 1` · 좁은 범위에서 칸 0 · 툴팁 NaN — d3-array `ticks` 의 한 눈금 재시도 (count < 2 면 × 2) + 범위 시작 한 칸.
  - 누적 Bar 에서 바꾸면 Bar Gap 칸이 숨던 것 — 쌓기 조건은 막대에만 (`Chart.binding.ts`).
  - 툴팁 제목이 표본 문구 「Storage used」 로 고정되던 것 — 표본 props 에서 `centerLabel` 을 빼고 제목 = 연결한 값 필드 이름 (다른 종류에서 남은 `dimension` 도 읽지 않는다).
- **Word Cloud**:
  - Share 분모 = 유효한 모든 행 (상위 200 개 합이던 것 — 값 1,000 + 값 10 × 999 에서 33.4 % → 9.1 %).
  - 충돌 상자 폭이 한글 · CJK 를 1em 으로 잰다 (새 `approxTextWidthWide` — 0.55em 하나로 재 겹치거나 잘리던 것).
- **Word Cloud · Bar List — 강조 둘 이상이면 모두 강조** (`highlightSet` — 하나만 남던 것).

### Changed

- **Radial Scatter · Venn — 큰 표 계산**: 범주 · 집합 번호를 수집 때 Map · Set 으로 기록 (행마다 `indexOf` · `includes` 를 다시 훑던 것).
- **live 하니스 인증 — 다른 주소에 세션을 옮기지 않는다**: `chart-reaviz-*-live.mjs` 4 개가 `perf-baseline.mjs` `loadStorageState` 를 쓴다 (프로토콜 · 호스트가 같은 주소의 포트만 바꾼다). 「Canvas draws」 기록은 픽셀을 판정하지 않으므로 「Canvas captured … pixels not judged」 로 이름을 바로잡았다.

### Tests

- `reavizReviewFixes.test.ts` 26 (수리 검증 6 + 그 회귀 5 — 변이 RED 10/10) · `reavizSeriesProps.browser.test.tsx` 2 (누적 음수 칸 상자 · 길이 0 칸 끝 선 — DOM = scene) · `chartVisibleWhen.test.ts` 1 (meter Bar Gap). 원복 RED 18/18.
- live `chart-reaviz-review-fixes-live.mjs` 7/7 (Map Natural Earth → Preset 「Natural Earth」 · 누적이 남은 Meter 의 Bar Gap 칸 · Publish Radial Area 18 시 hover → 「18:00」 · Venn 교집합 값 hover → 「Email ∩ Chat 35」 · Meter 제목 = 값 필드 · page error 0). `chart-reaviz-new-types-live.mjs` 5/5 · `chart-reaviz-map-live.mjs` 5/5 재실행.

## [Chart Map — reaviz Map · MapMarker 이식 (world-atlas 110m · mercator · natural earth)] - 2026-12-01

### Added

- **새 차트 종류 Map** (geo family — reaviz `Map` · `MapMarker`, 사용자 「3. 새 종류 추가」 의 마지막 종류):
  - 나라 = world-atlas 2.0.2 `countries-110m` (reaviz story 와 같은 파일) 의 모든 나라, 남극 제외 (reaviz `renderCountry`), 칠 하나 = 격자 칠 역할 (`--chart-grid` · Skia `grid`).
  - 투영 = 새 prop `projection` (Mercator 기본 · Natural Earth — reaviz `projection`): d3 `fitSize` + `center([0, 35])` 를 옮겼다. mercator 는 위도 ±85.0511 에서 자르고, 날짜변경선을 넘는 고리 (Fiji · Russia) 는 그 선에서 둘로 나눈다 (d3 `clipAntimeridian` 과 같은 결과).
  - 행 = 표시점 (`Longitude` · `Latitude` · 이름 `labelField`) — 반지름 = `dotRadius` (기본 3 — reaviz `MapMarker` `size`), 첫 팔레트 색, 툴팁 = 이름 · 경도 · 위도. 범위 밖 좌표는 빼고 진단 (`values.excluded`).
  - 지도 데이터 (gzip 약 41 KB) 는 geo chunk 에만 든다 — 첫 화면 번들과 다른 family chunk 밖. 해석 · 자르기는 처음 한 번, 크기마다 하는 일은 선형 투영뿐.
  - 위치: `packages/rendering/src/chart/families/geo/` (`world.ts` · `projection.ts` · `index.ts`)
- 팔레트 「Map」 (`Earth` 아이콘) · 종류 칸 · 프리셋 (Mercator · Natural Earth) · 패널 칸 Projection · Dot Radius.

### Changed

- reaviz 와 다르게 둔 것: 표시점이 차례로 커지며 나타나는 animation (`delay: index × 0.3`) 은 두지 않는다 (Canvas · DOM 같은 그림). d3 의 큰 원 재표본은 이 데이터 (점 사이 9° 이하) 에서 점을 더하지 않아 두지 않았다 — 결과가 reaviz 와 같다 (아래 Tests).
- 의존성: `world-atlas@^2.0.2` (rendering devDependency — 사용자가 직접 설치). 설치 때 pnpm 이 lockfile 에서 react 19.2.8 사본 하나와 vitest snapshot 의 esbuild 판을 이미 있는 판으로 합쳤다.

### Tests

- `reavizMap.test.ts` — reaviz story 스냅샷 (500 × 350) 대조: 표시점 cx · cy 3 개 (1e-6), 나라 둘레 상자 · Fiji 세 고리 · Russia 14 고리 · Brazil 첫 점 (두 투영, 0.01 px). scene · 진단 · 지연 chunk 로드.
- `adr306GeoHost.browser.test.tsx` — DOM host = scene (path `d` · 표시점 자리 · 색, 두 상자 × 두 투영) · 표시점 hover 툴팁. 차등 오라클에 `projection` · geo family.
- 원복 RED 8/8. live `chart-reaviz-map-live.mjs` 5/5 (팔레트로 Map 넣기 · 종류 칸 · Projection → Natural Earth · Canvas · Publish 나라 path + 표시점 7 · hover 「Seoul」 · page error 0).

### Infrastructure

- **번들**: Builder 첫 화면 JS gzip 1,703,286 B (Map 몫 +276) — 같은 날 사용자 재승인한 상한 1,705,000 안 (`adr201-bundle-gate` pass). 위 「새 종류 7」 엔트리의 「상한은 올리지 않았다 · Map BLOCKED」 는 이 엔트리와 상한 재승인 커밋으로 풀렸다.

## [Chart 새 종류 7 — reaviz 에만 있던 Bar List · Meter · Sonar · Radial Area · Radial Scatter · Venn · Word Cloud] - 2026-12-01

### Added

- **새 차트 종류 7** (사용자 「3. 새 종류 추가」 — 모두 family 종류: scene 하나를 Canvas · Publish 가 같이 그린다, 계산 · 표본은 지연 로드 chunk):
  - **Bar List** (category — reaviz `BarList`): 이름 줄 + 가로 막대 (두께 5 · 칸 10 · 줄 사이 3 · 항목 아래 5), 길이 = 값 / 가장 큰 값의 반올림 %, 기본 큰 값부터, 항목마다 팔레트 색, 값 칸은 `showValueLabels` (오른쪽 50px). 막대는 DOM 에서 0 부터 자란다 (`RectMark.grow`). 위치: `families/category/barList.ts`.
  - **Meter** (kpi — reaviz `Meter`): `scaleLinear().ticks(columns)` 의 눈금마다 칸 하나 (기본 10 → 11 칸), 눈금 ≤ 값이면 켜짐, 칸 사이 15 · 높이 32. 값 모델은 gauge 와 같다 (`valueMin` · `valueMax`). 위치: `families/meter.ts`.
  - **Sonar** (category — reaviz `SonarChart`): 첫 시리즈는 위 · 둘째는 아래로 갈라지는 1px 막대 (최소 1px), 한 색, 가운데 쪽이 옅은 gradient, 축 · 격자 없음. 위치: `families/category/sonar.ts`.
  - **Radial Area · Radial Scatter** (category — reaviz `RadialAreaChart` · `RadialScatterPlot`): 원 둘레 = 범주 band, 반지름 = 넓이 비례 (`getRadialYScale` 의 √), 축 = 점선 고리 13 · 안쪽 10px 눈금 · 바깥 15px 이름 (12 개까지). 면 = 닫힌 cardinal 곡선 (Linear · Step 프리셋은 꺾은선 — reaviz 는 smooth · linear 둘) + 선 2 + 둥근 gradient (radar 와 같은 값), 점 = 반지름 3. 범례는 원형 차트 규칙 (좌우 범례에도 가로 가운데, 위 · 아래 범례와 16px). 위치: `families/category/radial.ts`.
  - **Venn** (network — reaviz `VennDiagram`): 원 넓이 ∝ 집합 크기, 두 원 거리 = 겹친 넓이가 교집합 크기와 같은 거리 (venn.js `circleOverlap` · 이분 탐색), 셋까지는 거리로 바로 · 넷 이상은 결정적 경사 하강. 칠 = gradient × 0.6 · 테두리 3, 바깥 이름 · 영역 값. 행의 집합 이름은 「A|B」 (`&` · `∩` · `,` 도). 위치: `families/network/venn.ts`.
  - **Word Cloud** (network — reaviz `WordCloud`): 글자 크기 12 ~ 50 비례, 큰 낱말부터 가운데에서 아르키메데스 나선 (d3-cloud) 으로 상자가 겹치지 않는 자리, 낱말마다 팔레트 색 (새 `TextMark.fillSeries` — Skia 시리즈 토큰 · DOM `--chart-series-N`). 놓아 보는 낱말은 큰 값 200 개까지 (동기 계산이라 큰 표에서 Canvas 를 멈추지 않게 — 나머지는 진단). 위치: `families/network/wordCloud.ts`.
- 팔레트 · 종류 칸 · 표본 행 · 역할 표 (`roles.ts`) · 시리즈 표 (`seriesItems.ts` — Radial Area · Radial Scatter) · descriptor 프리셋. 강조 (`highlight`) 칸은 강조할 항목이 있는 종류만 (meter · sonar · radial scatter · venn 제외).

### Changed

- reaviz 와 다르게 둔 것 (Canvas · DOM 이 같은 그림을 내야 해서): 무작위 없음 (venn.js 재시작 · d3-cloud 시작점 · 나선 방향), Word Cloud 는 글자 상자 충돌 · 회전 없음 (Canvas 글자 shape 에 회전이 없다 — reaviz `rotations={0}` 과 같다), Venn 은 영역 조각 대신 반투명 원 (`euler` 모양), Radial 이름은 돌리지 않고 각도별 정렬.

### Tests

- `reavizNewTypes.test.ts` (scene 15 — Word Cloud 5,000 행은 큰 값 200 낱말만 놓아 본다 · 진단), DOM host = scene 대조에 새 종류 (category · kpi · network host), Skia · DOM 의 글자 팔레트 색 대조, 차등 오라클 (meter `barGap` 등), 목록 테스트 (36 → 43 항목 · 표본 열 · 범례 자리 · palette).
- 원복 RED 12/12. live `chart-reaviz-new-types-live.mjs` 5/5 (팔레트로 7 종 넣기 · 종류 칸 · Canvas · Publish 요소 수).

### Infrastructure

- **번들** (일반 `vite build` + `adr209-bundle-closure`): Builder 첫 화면 JS gzip 1,703,109 B — HEAD `c25d3889f` 1,701,109 B 대비 +2,000 (대부분 새 팔레트 아이콘 7). 상한 1,687,000 은 이미 그 전부터 넘었다 — `314dd9869` 1,698,745 B (+11,745 초과), `c25d3889f` 가 +2,364. 상한은 올리지 않았다 (사용자 결정 필요 — 아이콘을 기존 것으로 바꾸면 이번 몫 대부분이 빠진다).
- **Map 은 BLOCKED**: reaviz `Map` 은 world-atlas 지리 데이터가 필요한데 패키지 설치가 권한으로 막혔다. 지리 모양을 지어 넣지 않았다.

## [Chart reaviz 프로퍼티 2번 묶음 — treemap 머리글 · 여백 · sankey 흐름 · 노드 순서 · 원형 모든 이름표 · 막대 최소 길이] - 2026-12-01

### Added

- **treemap `tilePaddingTop` · `tilePaddingOuter`** (reaviz `TreeMap` `paddingTop` · `paddingOuter` — 사용자 「추천 순서대로」 2번 묶음): 묶음 머리글 높이 (비우면 글자 1.5 줄 — 그전 그림, 글자보다 낮게 주면 머리글 이름을 쓰지 않는다) · 묶음 안쪽 여백 (기본 0). 위치: `families/network/tree.ts` `treemapLayout`.
- **sankey `linkOpacity` · `nodeSort`** (reaviz `SankeyLink` `opacity` · `Sankey` `nodeSort`): 흐름 칠 불투명도 % (기본 32 — 그전 값, 강조 흐름은 +23) · 열 안 노드 순서 Auto (이완하며 위치 순 — 그전) · Data Order (처음 나온 순서 고정 — d3-sankey `nodeSort(null)`) · Largest First (큰 값부터 고정). 위치: `families/network/flow.ts` `sankeyPlace` `order`.
- **pie `displayAllLabels`** (reaviz `PieArcSeries`): 6° 미만 조각에도 바깥 이름표 (자리가 없으면 여전히 뺀다). 값 이름표를 켰을 때만 보이는 칸. scene · DOM 이 같은 `chartPieShape` → `pieOutsideLabels` 를 부른다.
- **bar `barMinHeight`** (reaviz `Bar` `minHeight` = Recharts `minPointSize`, 0 ~ 100 px): 짧은 막대를 최소 길이로 — 양수 · 0 은 값 쪽, 음수는 반대쪽으로, 바닥선 쪽 끝은 그대로 (Recharts `Bar.js` 의 계산을 옮긴 `applyBarMinLength`, DOM 은 `minPointSize`).
- 이번 묶음에서 뺀 것 (사용자가 고른 순서 밖): calendar `view: month` · radial `curved: false`.

### Tests

- `reavizRound2.test.ts` (scene 7) · `reavizSeriesProps.browser.test.tsx` 막대 최소 길이 DOM 상자 = scene (작은 양수 · 음수), 원형 작은 조각 이름표 DOM = scene. 차등 오라클 후보 `barMinHeight` · `linkOpacity` · `tilePaddingTop` · `tilePaddingOuter` — `displayAllLabels` · `nodeSort` 는 오라클 표본에서 그림이 갈리지 않아 (작은 조각 없음 · 세 순서가 같음) 전용 행으로 잰다.
- 원복 RED 13/13. live `chart-reaviz-round2-live.mjs` 5/5.

## [Chart reaviz 기본 그리기 대조 — 누적 막대 · marimekko · heatmap · 점 자리] - 2026-12-01

### Changed

- **누적 막대 칸 · 값 끝 선** (사용자 「추천 순서대로」 1번 묶음 — reaviz `StackedBarSeries` · `StackedNormalizedBarSeries`):
  - 누적 · 100 % 누적 막대의 칸 칠이 칸마다 바닥선 쪽 끝 5 % 0.1 → 90 % 0.7 gradient (그전 = 나란히 막대와 같은 0.3 → 80 % 1). 값 끝 선 (`rangeLines`, 3px) 은 값이 없으면 누적일 때 켜져 그린다 — 패널 기준값도 같은 조건 (`defaultWhen`), 끄면 `false` 가 저장된다.
  - 위치: `marks/bar.ts` `barFillGradient` · `stackedBarGradient` · `chartBarStyle` (scene · Recharts 막대 shape 공용), `Chart.binding.ts` `rangeLines`.
- **marimekko** (reaviz `MarimekkoBarSeries`): 열 사이 틈 3 → 10 px, 칸 사이 1px 틈 없이 누적 막대와 같은 칸 gradient + 칸 위 값 끝 선 3px. 끝 선은 marimekko 에도 「Range Lines」 칸으로 끈다. 위치: `families/category/blocks.ts`.
- **heatmap 칸 간격 10 → 30 %** (reaviz `Heatmap` 이 기본 series 에 주는 `padding 0.3`): 8차 (2026-11-30) 의 10 % 는 `HeatmapSeries` 자체 기본값이라 차트로 쓸 때의 그림과 달랐다 — 그 값을 대체한다. calendar 는 자기 px 간격 (`cellGap`) 을 그대로 둔다. 위치: `families/matrix/grid.ts` `HEATMAP_CELL_PADDING`.

### Added

- **선 · 면 점 자리 `dotPosition`** (All · First · Last — reaviz `PointSeries` `show`): 점을 켰을 때만 보이는 칸. 값 있는 점 중 첫 · 끝 하나만 그린다. reaviz 의 `hover` 는 우리 「점 끄기 + 가리킨 점」 과 같아 값으로 두지 않았다.
  - Canvas 는 scene (`marks/dots.ts` `dotsAt`), Publish 는 Recharts 점 층의 나머지 점을 CSS 로 숨긴다 (`ChartDotPositionStyle` — 객체 점은 점마다 고를 수 없고 함수 점은 축 끝 점을 반쪽으로 자른다).

### Tests

- `reavizDefaults.test.ts` (scene) · `reavizSeriesProps.browser.test.tsx` 누적 막대 gradient · 끝 선, 점 자리 DOM = scene, 차등 오라클 후보 (`rangeLines` 둘 · `dotPosition` · marimekko `rangeLines`), 그전 기본을 잰 테스트 5 곳 갱신 (누적 막대 2 · heatmap 2 · marimekko Skia 대조) · DOM host 대조 2 곳 (marimekko gradient 칸 = path, Recharts spike 는 끝 선 끔).
- `adr306FamilyProps.test.ts` 의 family prop 목록에 앞 엔트리의 reaviz prop 18 개를 넣었다 (앞 엔트리가 갱신하지 않아 실패하던 것).
- 원복 RED 8/8 (gradient · 끝 선 기본 · 열 틈 · heatmap 간격 · 점 자리 scene · DOM 숨김 · DOM 쌓기 모드 · marimekko 끝 선). live `chart-reaviz-defaults-live.mjs` 5/5.

## [Chart 프로퍼티 — 종류에 안 맞는 칸 정리 · 누락된 reaviz prop 추가] - 2026-12-01

### Fixed

- **scatter 의 축 · 격자 칸과 누적 값** (사용자 「각 차트에 맞지 않는 옵션 제거」):
  - **Why**: 36 종 전부에서 보이는 칸을 하나씩 바꿔 그림이 바뀌는지 잰 감사 (`chartVisibleWhen.test.ts` 의 차등 오라클에 scatter 를 넣고 후보 prop 을 넓힘) 에서 실제 결함은 scatter 둘이었다. 축 · 격자를 그리는데 「Show Axis」 · 「Show Grid」 칸이 없어 끌 수 없었고, 막대에서 바꿔 온 `stackType` 이 숨은 채 값 축만 누적 범위로 늘렸다.
  - 칸 두 개를 scatter 에도 보이고, scatter 는 `stackType` 을 읽지 않는다 (line · radar 와 같다 — `layout.ts` · `runtimeData.ts`).
  - 나머지 「보이는데 안 읽힘」 후보는 표본 탓 (box `includeZero` — 표본 최솟값 58 이라 nice 바닥이 이미 0 · waterfall `startTotal` · candlestick `valueMax`) 이거나 전용 컨트롤이 family 에 내지 않는 칸 (예산 · 시간축 · 기준선) 이었다.

### Added

- **reaviz 프로퍼티 대응 — family 6 종** (그리기는 scene 하나 — Canvas · Publish 공용):
  - gauge `cornerRadius` (reaviz `RadialGaugeArc`) — 트랙 · 값 호 모서리. 둥근 조각 path 는 Recharts `Sector` 의 `getSectorWithCorner` 기하를 옮긴 `roundedSlicePath` (`marks/pie.ts`).
  - sparkline `curve` (reaviz `interpolation`, 기본 monotone) · `fillPattern` (`AreaSparklineChart` 빗금) · `glow`.
  - heatmap `cellPadding` (% — reaviz `HeatmapSeries` `padding`, 기본 10) · heatmap · calendar `cellRadius` (reaviz `HeatmapCell` `rx`, 기본 2 · 2.5).
  - sankey `nodeAlign` (justify · left · center · right — reaviz `justification`, d3-sankey 정의) · `nodeLabelPosition` (outside · inside — reaviz `labelPosition`).
  - treemap `tilePadding` (px — reaviz `paddingInner`, 기본 2) · `tileLabelAlign` (start · middle · end — reaviz `TreeMapLabel` `placement`).
- **reaviz 프로퍼티 대응 — 시리즈 종류** (scene 과 Recharts DOM 이 같은 함수를 부른다):
  - bar `barRadius` (reaviz `Bar` `rx` · `ry`) · `barPadding` (% — `BarSeries` `padding`, 기본 10) · `barGap` (나란히 막대 사이 px) · `guideBar` (`GuideBar` — 막대 자리 전체 배경) · `rangeLines` (값 끝 선 — 나란히 1px · 누적 3px) · `valueLabelPosition` (top · center · bottom — `BarLabel` `position`). 위치: `marks/bar.ts` `chartBarStyle` · `chartBarSlots` · `barRectPath` · `barRangeLinePath`, DOM 은 막대 shape · `Bar` `background` · `barGap`.
  - pie `padAngle` (Recharts `paddingAngle` 과 같은 분배) · `cornerRadius` · `explode` (조각 바깥 반지름 ∝ 값 — reaviz `PieArcSeries`). DOM 조각은 Recharts 각도로 scene 과 같은 `roundedSlicePath` 를 그린다.
  - line · area `lineWidth` (reaviz `Line` `strokeWidth` — rule `chart.lineWidth` 대신), scatter `dotRadius` (reaviz `ScatterPoint` `size` — beeswarm 과 같은 키) · `glow`. 두 consumer 가 `withChartPropMetrics` 로 metrics 에 싣는다.
  - 새 prop 은 binding 기본값 없이 종류별 `??` · 패널 기준값 `defaultWhen` (여러 종류가 나눠 쓰는 키의 기본값이 다른 종류 그림에 새지 않게). pie 와 나눠 쓰는 chord 틈 칸 이름은 「Gap Angle (deg)」.
- **대응하지 않은 reaviz 프로퍼티**: 색 (`colorScheme` · `emptyColor` — 테마 두 축 결정) · 글자 크기 · 서체 · `format` · gradient 끄기 · animation · tooltip · cursor, 원본이 고정한 것 (radar 축 · sunburst 틈), 같은 것이 이미 있는 것 (radial 트랙 = `RadialGuideBar` · radar 고리 · sankey 노드 폭 · 간격 · gauge 범위), 우리 종류에 없는 것 (radial 직선 막대 `curved` · calendar `view: month` · Sonar · Venn · Word Cloud · Map).

### Changed

- **reaviz `Heatmap` 기본 칸 틈**: reaviz `Heatmap` 이 기본 series 에 주는 값은 `padding={0.3}` 이다. 8 차 (2026-11-30) 에 맞춘 10 % 는 `HeatmapSeries` 자체 기본값이라 그대로 두고, `cellPadding` 으로 고를 수 있게 했다.
- **저장된 sparkline 의 곡선**: sparkline 이 `curve` 를 읽게 되어, 그전 저장본 (생성 때 `curve: linear` 가 실렸다) 은 직선으로 그린다 — 그전에는 값과 상관없이 늘 monotone 이었다. 새 차트의 monotone 은 새로 만들 때만 싣는 값 (`initial`) 이라 저장본의 프리셋 표시는 「Custom」 으로 바뀌지 않는다. 문서 이전 코드는 두지 않는다.

### Tests

- 원복 RED 19 (scatter 칸 · 누적, sankey 정렬 · 이름표, treemap 틈 · 글자, gauge 모서리, heatmap 틈 · 모서리, sparkline 곡선 · 효과, bar 모서리 · 글자 자리, pie 틈, DOM 배경 막대 · pie shape · 선 두께 · 묶음 틈 · 끝 선) 전부 실패 확인 뒤 복원.
- `reavizSeriesProps.test.ts` (12) · `reavizSeriesProps.browser.test.tsx` (5 — Recharts DOM path = scene path) · family 테스트 · 차등 오라클 후보 확장.
- 회귀: rendering 2,040 · chart 브라우저 773 · 패널 generic 131 통과, type-check 통과. builder unit 의 실패 (ADR-323 Column · `schedulePreset` 검증 · capability) 는 차트 밖 경로 — HEAD 대조는 하지 않았다.
- live (`chart-reaviz-props-live.mjs`, 2026-12-01) 5/5: Components 패널로 9 종을 넣고 종류마다 새 칸이 보이고 다른 종류의 칸은 없음 (scatter Axis · Grid 포함) → 값 넣기 → Canvas → Publish DOM (막대 둥근 모서리 · 배경 막대 8 · 끝 선 8, pie 둥근 조각, 선 두께 1.5, 산점도 번짐, gauge 둥근 호, treemap 가운데 글자, heatmap 둥근 칸, sparkline 빗금 · 번짐) · page error 0.

## [Chart bubble · funnel — reaviz BubbleChart · FunnelChart 로 옮김 (그림 · 프로퍼티)] - 2026-12-01

### Changed

- **bubble = 원 채우기 (reaviz `BubbleChart`)** (사용자 「bubble 이 scatter 와 같다 — reaviz 로」):
  - **Why**: 그전 bubble 은 scatter 의 프리셋 행 (점 크기 필드) 이라 산점도와 같은 그림이었다.
  - 새 종류 `bubble` (network family). 항목 하나 = 원 하나이고 넓이가 값에 비례한다. 축 없이 그림 영역에 원을 서로 닿게 채운다 (틈 3px).
  - 배치는 d3-hierarchy 3.1.2 `pack` 을 옮겼다 (`families/network/pack.ts`, ISC). 결정적 난수 (`lcg`) 까지 옮겨 Canvas 와 DOM 이 같은 배치를 그린다. 원본과 대조한 좌표 · 반지름 차이는 3e-14.
  - 칠: 항목마다 팔레트 색. 원 안에는 이름 (단어 사이 줄바꿈 — reaviz `BubbleLabel` `wrap`) 과 들어가면 값을, 칠 위 대비 글자색으로 쓴다.
  - 놓는 순서: 기본은 데이터 순서 (reaviz 의 정렬은 객체끼리 빼 NaN 이라 실제로 데이터 순서다). 「Largest First」 프리셋 · `sort` 로 바꿀 수 있다.
  - 지원: `highlight` (고른 항목 밖 0.35) · hover 강조 · 히트 = 그린 원.
  - 이미 저장된 bubble 차트는 scatter 그대로다 (문서 이전 없음).
- **funnel 기본 = 가로 깔때기 (reaviz `FunnelChart`)**:
  - 단계가 왼쪽 → 오른쪽 같은 폭의 열이다. 면은 가운데 가로축에 대칭이고, 열 왼끝 높이 = 그 단계 값 (범위 [−max, max] nice), 마지막 열은 평평하다.
  - 칠: 팔레트 색 + 가로 gradient (1 → 80 % 지점 0.5). 열 경계마다 세로선 2px.
  - 글자: 열마다 값 (글자 두 배) 위 · 이름 아래, `showRates` 면 그 아래 전환율 한 줄.
  - reaviz 와 다른 것:
    - 면을 열마다 조각으로 낸다 (같은 gradient 상자라 한 면으로 보인다) — 가리킨 단계 조각만 밝아지고 히트 = 그 조각. 11-30 에 뺀 funnel Area 강조를 이렇게 살렸다.
    - `highlight` 를 주면 그 단계 밖이 0.35 다. 지정이 없으면 강조하지 않는다.
  - 막대 모양 (ztd) 은 프리셋 「Bar」 로 남는다. `shape: "bar"` 로 저장된 차트는 막대 그대로이고, 11-30 의 세로 「Area」 는 이 가로 깔때기로 바뀐다.
- **reaviz 프로퍼티 → 우리 prop** (사용자 「프로퍼티도 같이 마이그레이션」):
  - funnel:
    - `FunnelArc.interpolation` (smooth · linear · step) → `curve` (monotone · linear · step, 기본 monotone).
    - `variant: "layered"` → `shape: "layered"` (프리셋 「Layered」) — 높이 1 · ¾ · ½ 의 깔때기 셋을 가운데에 겹친다 (팔레트 첫 세 색, 같은 열 조각이 같이 밝아지고 히트 = 바깥 층).
    - `FunnelAxis` 의 경계선 → `showGrid` · `FunnelAxisLabel.showValue` → `showValueLabels` (막대 모양도 값 줄을 따른다).
    - `FunnelAxisLabel.position` (top · middle · bottom) → 새 prop `stageLabelPosition` (기본 middle). field 의 `labelPosition` (Top · Side) 과 뜻이 달라 이름을 갈랐다.
    - `glow` → `glow` (막대 모양 포함).
  - bubble: `Bubble` 의 `mask` (빗금) · `glow` → `fillPattern` · `glow`. 빗금 원의 글자는 바탕 글자색이다 (칠이 대부분 비어 있다).
  - 옮기지 않은 것: 색 체계 (`colorScheme` — 「테마 색은 accent · tone 두 축」 결정, 팔레트 prop 이 맡는다), 글자 크기 · 여백 (테마 토큰), `labelVisibility: always` (들어가지 않는 글자는 말줄임 · 생략), `format` (함수 prop), gradient 끄기.
- **패널 「Show Grid」 칸을 격자를 그리는 family 9 종에도** (lollipop · pareto · waterfall · marimekko · histogram · box · beeswarm · ridgeline · candlestick):
  - **Why**: 차등 오라클 (`chartVisibleWhen.test.ts`) 후보에 `showGrid` 가 없어, 값을 바꾸면 그림이 달라지는데 칸이 없는 9 종을 놓치고 있었다. 후보에 넣자 9 종이 RED 였다.
- **옅은 칠 위 글자색** (`TextMark.inkAlpha`):
  - 깔때기 열 글자는 gradient 로 옅어진 칠 위에 있다. 두 consumer 가 그 자리 불투명도를 칠 알파에 곱해 바탕과 합성한 색으로 검정 · 흰색을 고른다.
  - 판정은 줄마다 그 줄이 덮는 가로 구간의 실제 칠 높이로 한다. 한 층 안에 다 들면 그 층 칠 위 글자색, 칠 가장자리 · 층 경계에 걸치면 바탕 글자색.
  - **Why** (검토 지적): 처음에는 열 전체의 최소 높이로 판정해, 값이 줄어드는 열의 왼쪽 (높은 자리) 글자가 칠 위인데 바탕 글자색이었다 (Cart 열 전환율 줄 = 청록 위 회색).
- **Codex 판독 (2026-12-01) 수리**:
  - 선 없는 칠 (bubble 원 · funnel 조각) 의 `glow` · 빗금이 Preview · Publish 에서 빠졌다.
    - **Why**: DOM path mark 는 번짐을 선에만, 빗금을 gradient 칠에만 걸었다. Skia 는 칠에도 건다.
    - 이제 선이 없으면 칠에 번짐을, 단색 칠에도 빗금을 건다 (`svgDecorations.tsx` `GradientPathMark`).
  - 저장된 막대 funnel 의 값 줄이 사라졌다.
    - **Why**: 막대 모양이 `showValueLabels` 를 읽게 했는데, 그전에 저장된 funnel 에는 그 값이 없어 binding 기본 false 가 들어왔다.
    - 막대 모양은 다시 읽지 않는다 (값 줄은 단계 줄 높이로만).
    - 같은 이유로 11-30 ~ 12-01 에 「Area」 로 저장된 funnel 은 값 글자 · 경계선이 꺼지고 직선으로 그려진다. 새 깔때기 기본값은 descriptor 가 싣는다 (문서 이전 없음).
  - 막대 funnel 에서 「Value labels」 를 꺼도 값이 보였다 (판독 둘째).
    - **Why**: 막대가 읽지 않는 깔때기 전용 칸이 패널에 그대로 보였다.
    - 이제 funnel 의 Value labels · Curve · Grid · Label position 칸은 깔때기 모양 (`area` · `layered`) 일 때만 보인다 (`Chart.binding.ts` `exceptFunnelBar`). Glow 는 두 모양 모두 읽어 남는다.
- 위치:
  - `packages/rendering/src/chart/families/network/{pack.ts,bubble.ts,index.ts}`
  - `families/category/bars.ts` (`funnelAreaScene`)
  - `types.ts` (`ChartShape` `layered` · `stageLabelPosition` · `TextMark.inkAlpha`) · `authoring.ts` · `roles.ts`
  - `Chart.binding.ts`
  - `useChartInks.ts` · `svgDecorations.tsx` · `FamilySceneHost.tsx`
  - `skiaPrimitives.ts` · `shape.types.ts` · `specShapeConverter.ts`
- 검증:
  - 단위:
    - `network.test.ts` bubble 4건 (겹침 0 · 상자 안 · 넓이 비 · 결정성 · scene · 빗금 · glow · 줄바꿈).
    - `category.test.ts` funnel 8건 (프로퍼티 6 종 · layered 글자색 포함).
    - `specShapeConverterInk` inkAlpha 1건 · `chartInk.browser` inkAlpha 1건.
    - `chartVisibleWhen` 54건 — 후보에 `stageLabelPosition` · `showGrid` · `glow` · `fillPattern` · `layered` 추가, 막대 모양 칸 숨김 1건.
  - hover 55건: sweep 에 funnel 깔때기 · funnel Bar · bubble 추가. 맨 위 그림 · 칠 밖 대상 없음 1건 · 선 없는 칠의 glow · 빗금 DOM 1건.
  - 원복 RED 7가지가 모두 실패했다: funnel 히트 path · funnel 조각 강조 · bubble 히트 path · 줄 구간 글자색 판정 · DOM 칠 번짐 · 빗금 · 막대 값 줄 · 막대 모양의 깔때기 전용 칸 숨김.
  - 통과한 회귀: rendering 2,017건 · 차트 브라우저 1,016건 (chart + chart-a11y) · `chartParity` 183건 · type-check.
  - builder unit 의 Column · EventCalendar 5건 실패는 ADR-323 (`94c8fe573`) 영역이다. HEAD 대조는 하지 않았다 — 실패한 테스트가 이 변경의 파일을 읽지 않아 무관으로 판정했다.
  - live `chart-bubble-funnel-live.mjs` (Components 패널에서 넣기 → Canvas · Properties · Publish 창) — 9/9, page error 0. 다섯 번 돌려 한 번 3단계 (bubble hover) 가 어긋났다 (스크롤 직후 포인터 타이밍으로 보임, 뒤 두 번 PASS):
    - 넣은 차트 = bubble (정렬 none) · funnel (모양 area), 표본 행으로 Canvas 에 그려진다. 셋째 funnel 은 `layered` · `step` · `top`.
    - Properties: funnel 에 Label position · Curve · Grid · Value labels · Glow, Bar 로 바꾸면 Glow 만 남음, bubble 에 Fill Pattern · Glow · Sort 칸.
    - bubble 원 10 · 겹침 0. 가장 큰 원을 가리키면 그 원만 밝아지고, 모서리 빈자리는 대상 없음.
    - funnel 열 조각 4 · 같은 gradient · 세로선 3 (2px) · 값 22px = 이름 11px × 2. 둘째 열을 가리키면 그 조각만 밝아지고, 얇은 마지막 열 위는 대상 없음.
    - 두 funnel 의 글자 22줄 모두 양옆 화면 픽셀과 대비 4.5 이상.
    - glow 를 켠 bubble 원 10 · 겹친 funnel 조각 12 모두 번짐 filter, 끈 funnel 은 0.
  - 확인 안 한 것: Library 의 Chart 카드 (140 × 78 칸) — 단위의 작은 크기 표본 검사 (160 × 48) 만 했다.

## [Chart hover 히트 — 화면에 보이는 선 · 점이 맞는다 (남은 LOW 수리)] - 2026-12-01

### Fixed

- **slope · parallel: 거의 포갠 두 선 · 교차점에서 보이는 선이 맞는다** (사용자 「기록만 한 것 고쳐」):
  - **Why**: 선 판정이 굵기 사다리 (3 → 5 → 8px) 였다. 두 선이 1.5px 안이면 둘 다 3px 에 걸려 뒤 대상이 이겼다.
    - 재현: parallel line-0 위를 가리켰는데 line-5 가 맞음.
    - 교차점에서는 위에 그린 강조 선 대신 아래 선이 맞을 수 있었다.
  - 이제 선분까지의 실제 거리로 판정한다:
    - 포인터가 여러 선의 그린 굵기 (`ChartTarget.strokeWidth`) 안이면 위에 그린 선 (`z`) 이 맞는다.
    - slope 는 양 끝 점 (`dotR`) 도 그 선의 그림으로 본다 (Codex 판독 셋째). 두 항목의 끝점이 포개지면 위에 그린 점의 항목이 맞는다.
      - 전에는 아래 항목의 선이 더 가까워 그 항목이 맞았다 (item-1 ← 보이는 점 item-0).
    - 그렇지 않으면 판정 굵기 안에서 가장 가까운 선이 맞는다.
- **beeswarm: 촘촘한 묶음의 겹친 점 안을 가리키면 위에 그린 점이 맞는다**:
  - **Why**: 가장 가까운 가운데로만 골랐다. 퍼질 폭 상한에 걸린 묶음 (600 점에서 86 쌍 겹침) 에서 아래 점이 맞았다 (재현 3/3).
  - 이제 그린 반지름 (`ChartTarget.dotR`) 안인 점이 있으면 그중 나중에 그린 점이 맞는다.
- 위치:
  - `FamilySceneHost.tsx` `hitTarget` · `lineDistance`
  - `types.ts` (`strokeWidth` · `dotR` · `z`)
  - `families/{category/lines.ts,matrix/parallel.ts,distribution/spread.ts}`
- 검증:
  - `chartFamilyHover.browser.test.tsx` 51건 — 새 4건은 고치기 전 RED.
  - 원복 RED 3가지 (선 덮음 · 점 덮음 · 끝 점 덮음) 모두 실패.
  - 통과한 회귀: 차트 브라우저 995건 · rendering 1,997건 · type-check.
  - live `chart-hover-lines-live.mjs` 9/9, page error 0 — 4b 단계 = slope 교차점에서 포인터 아래 맨 위 요소가 밝아진 선.

## [Chart hover 나머지 — 선 · 점 종류 강조 · 열 안내선 · 값 라벨 범례 흐리기 (reaviz 대조)] - 2026-12-01

### Added

- **남은 family 차트도 가리킨 그림이 밝아진다** (사용자 「1, 2 진행」 — 11-30 의 15 종류 다음):
  - 선 mark 도 강조를 싣는다 (`LineMark.brighten`) — 막대선 · 수염 · 심지 · 연결선이 그림과 같이 밝아진다.
  - 대상:
    - dumbbell 줄 (연결선 · 두 점), candlestick 봉 (거래량 · 심지 · 몸통), box 묶음 (상자 · 수염 · 끝선 · 중앙값 · 바이올린 · 이상값)
    - beeswarm 점, ridgeline 줄 (면 · 윤곽 · 중앙값 눈금), slope 항목 (선 · 두 점), parallel 선, bump 열의 점들
    - sparkline 막대 모양, lollipop 막대선 (전에는 점만), gauge `ticks` 의 켜진 눈금 (전에는 툴팁만)
- **선 · 흐름 종류의 열을 가리키면 점선 안내선** (`ChartTarget.guide`):
  - 대상: sparkline 선 · 면 모양, stream, bump.
  - 이 종류는 범주 열을 가리켜서 밝힐 그림 하나가 없다 — stream 층은 열 전체에 걸친다.
  - Recharts 선 · 면 차트의 hover 안내선 (`CHART_MARK_LINE` — `4 4` · 1px · 둥근 끝 · 축 색) 과 같은 모양이다.
  - DOM 만 그린다 (상호작용 층). Canvas 에는 hover 가 없다.
- **범례를 가리키면 다른 색의 값 라벨도 흐려진다** (2번):
  - 대상: bar (범주색 포함) · line · area · radar · radial · scatter 값 라벨, pie 바깥 이름표 (선 · 글자) · 누적 링 라벨.
  - **Why**: Recharts 3 는 `LabelList` 를 시리즈 층 밖 z 층 (`recharts-zIndex-layer_*`) 에 그린다. 그래서 층에 단 흐리기 표시가 라벨에 닿지 않았다.
  - 고친 방법: 라벨마다 색 번호로 감싼다 (`keyedNode`).
  - pie 이름표는 scene 이 조각 색 번호를 싣는다 (`TextMark.colorKey` · `PathMark.colorKey`).
  - family 차트에는 시리즈에 속한 값 글자가 없다 (전수 확인 — marimekko · skyline 글자는 열 · 전체 기준).

### Changed

- **가리키는 영역 = 그린 모양** (11-30 판독 규칙을 새 종류에도):
  - slope · parallel: 히트 = 그린 선 (`ChartTarget.stroke` 8px · 둥근 끝 — `isPointInStroke`).
    - 전에는 선 가운데 점 둘레만 잡혔다.
    - 그래서 선 끝은 안 잡히고, 다른 선의 가운데 근처를 가리키면 그 선이 맞았다.
    - 여러 선이 맞으면 더 가는 굵기 (3 → 5 → 8px) 에서 맞은 선이 이긴다 (Codex 판독).
      - 붙은 두 선에서 한 선 위를 가리켜도, 판정 굵기가 겹친 다른 선 (뒤 대상) 이 맞았다.
  - sparkline 막대: 히트 띠 = 그 막대가 맡은 묶음 전체 (Codex 판독).
    - 점이 그림 폭 / 2 보다 많으면 묶음마다 막대 하나를 그린다.
    - 그런데 띠는 대표 점 자리 한 칸이었다. 그래서 묶음 가운데에 그린 막대의 가운데를 가리키면 아무것도 잡히지 않았다 (900 점에서 6/6).
  - beeswarm: 기준점 = 점 가운데.
    - 전에는 점 위끝이었다. 그래서 점 아래쪽을 가리키면 아래 이웃 점이 맞았다.
    - 점끼리 겹치지 않으면 점 안의 자리는 늘 그 점이 맞는다 (표본 165 점 겹침 0).
    - 남은 것 (LOW): 퍼질 폭 상한에 걸린 촘촘한 묶음은 점이 겹친다 (한 묶음 600 점에서 86 쌍). 겹친 자리에서는 가운데가 가까운 점이 맞으며, 위에 그려진 점과 다를 수 있다.
  - slope · parallel 남은 것 (LOW — 판독 둘째에 같은 부류가 다시 나와 미룸, 판독 종료 규칙):
    - 두 선의 거리가 1.5px 안이면 둘 다 가장 가는 판정 굵기 (3px) 에 걸린다. 그때는 뒤 대상이 이긴다.
      - 재현: parallel 표본에서 line-0 위를 가리켰는데 line-5 가 맞음.
      - 그런 자리는 그린 선 (1.3 ~ 2.8px) 끼리 거의 포개진 곳이다.
      - 고칠 방법: 선분까지의 실제 거리가 가장 가까운 선을 고른다.
    - 강조 선은 나중에 그린다. 그래서 그 선과 교차하는 바로 그 자리에서는 아래에 그려진 선이 맞을 수 있다.
  - ridgeline: 히트 = 줄 띠 + 그린 면.
    - 봉우리는 윗 줄 띠까지 솟는데, 전에는 그 자리를 가리키면 윗 줄이 맞았다.
- **제외 — funnel 「Area」 모양은 툴팁만 뜬다**:
  - 면이 하나라 단계 하나만 밝힐 수 없다.
  - 겹쳐 그린 단계 사본은 gradient 를 두 번 칠한다.
- 위치:
  - `packages/rendering/src/chart/types.ts` (`LineMark.brighten` · `ChartTarget.stroke` · `guide` · `colorKey`)
  - `families/{category/lines.ts,category/bars.ts,distribution/spread.ts,matrix/price.ts,matrix/parallel.ts,kpi.ts,shapes.ts}`
  - `marks/{pie.ts,pieLabels.ts}`
  - `packages/shared/src/components/chart/{svgDecorations.tsx,FamilySceneHost.tsx,chartInteraction.tsx,RechartsChart.tsx}`
- 검증:
  - `chartFamilyHover.browser.test.tsx` 47건:
    - 26 종류 · 모양 sweep.
    - 열 안내선 4건.
    - 밝아진 선이 포인터 아래 맨 위 요소인지 3건.
    - slope · parallel 선 ¼ 자리, beeswarm 점 아래쪽, ridgeline 솟은 봉우리.
    - Codex 판독 3건 — 고치기 전 RED:
      - slope · parallel: 붙은 선 위를 가리켰는데 다른 선이 맞음 (item-0 → item-2, line-0 → line-5).
      - 묶은 sparkline 막대 가운데: 6/6 빗나감.
  - `chartLegendFocus.browser.test.tsx` 29건: 값 라벨 9 경우 + pie 이름표 선.
  - 원복 RED 5가지가 모두 실패했다: 선 히트 · beeswarm 기준점 · ridgeline 면 히트 · 선 강조 표시 · 안내선. 값 라벨 10건은 고치기 전 RED.
  - 통과한 회귀:
    - rendering 1,997건
    - 차트 브라우저 991건 (chart + chart-a11y)
      - `chartHoverDesign` 「막대 차트 둘」 이 전체 실행에서만 실패했다 (2회 중 2회 — 지난 엔트리의 한 번 실패와 같은 테스트).
      - 원인: 키보드로 첫 차트를 가리키는 검사인데, 앞 파일이 남긴 포인터가 둘째 차트 위에 있으면 Recharts 가 그 차트를 밝힌다.
      - 테스트가 포인터를 차트 밖으로 옮기고 시작하게 했다. 그 뒤 전체 실행 2/2 통과.
    - `chartParity` 183건
    - type-check
  - live `chart-hover-lines-live.mjs` (Publish 창) — 8/8, page error 0:
    - dumbbell 연결선 → 강조 3 · 포인터 아래 `line`
    - candlestick 봉 → 심지 · 몸통
    - slope 선 ¼ 자리 → 그 항목 강조 3
    - stream 열 → 안내선 `4 4` · 1 · round, 벗어나면 없음
    - ridgeline 윗 줄로 솟은 봉우리 → `ridge-1`
    - bar 범례 둘째 항목 → 다른 시리즈 라벨 8개 0.3 · 자기 4개 1
