# ADR-349 breakdown — RAC 기반 페이지 컴포넌트 10개 추가·확장

[ADR-349 본문](../349-page-component-interactions.md)

## 현재 근거와 착수 조건

설계 기준은 로컬 HEAD `ae5026272c`, 설치 RAC `1.22.1`, 라이브러리 계약 107이다. 비교분석의 수치는 UI SDK beta와 당시 Builder 스냅샷을 설명하는 자료다. 이 설계에서는 현재 등록 및 조립 경로를 대조했다. 브라우저 조립, 저장 fixture 및 성능 기준선은 각 구현 게이트에서 실행한다.

- [팔레트](../../../apps/builder/src/builder/panels/components/paletteItems.ts)에 Nav, ActionMenu, Toolbar, TextField, TokenField, SearchField, Autocomplete, ListBox, FileUpload가 있다. [팔레트 삽입](../../../apps/builder/src/builder/catalogRuntime/paletteInsert.ts)에서 원본 ID와 기존 삽입 명령을 확인한다.
- [DOM binding](../../../packages/shared/src/catalog/runtime/domBinding.runtime.ts)의 Autocomplete는 자식에게 필터·virtual focus를 전달하는 RAC context다. [Builder CommandPalette](../../../apps/builder/src/builder/components/overlay/CommandPalette.tsx)와 [ADR-195](../completed/195-command-palette-execution-registry.md)는 조작 참고 자료다. 페이지 항목의 실행은 기존 페이지 이벤트·액션 경로에 연결한다.
- [ColorPicker DOM renderer](../../../packages/shared/src/catalog/runtime/delegatedDom.runtime.ts)는 현재 marker·style·variant가 붙은 div를 그린다. 설치본 ColorPicker의 color context를 연결할 때 이 시각 호스트와 스타일 전달 위치를 대조한다.
- [TokenField](../../../packages/shared/src/catalog/runtime/tokenField.components.tsx)는 RAC TokenFieldValue를 유지하고 값을 문자열로 전달한다. TokenInput은 contenteditable이다. [기존 D1 예외](../../../.claude/rules/ssot-d1-exceptions.md)는 required·invalid·오류 연결에 한정된다.
- [ADR-201](../completed/201-large-file-upload-engine-component-server-contract.md)과 [업로드 엔진 진입점](../../../packages/upload-engine/src/index.ts)은 파일 큐 및 전송 계약을 제공한다. 크롭은 큐 앞의 입력 처리로 둔다.

## 가족별 설계

### 신규 등록

| 항목            | 작성 트리·상태 소유자                                                                                                                             | 첫 범위와 수용 조건                                                                                                                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Carousel        | Carousel 아래 편집 가능한 Slide 자리와 RAC Button 이전·다음 부품. DOM scrollport가 현재 위치를 소유한다. 슬라이드 ID·순서는 문서 자식에서 읽는다  | 가로 scroll snap과 버튼·터치 탐색. 빈 트리, 한 장, 처음·끝의 버튼 상태, RTL, 내부 링크 focus, 재정렬 후 새 순서를 확인한다. Canvas에서 화면 밖 Slide도 Layers에서 선택·편집할 수 있어야 한다              |
| Navigation Menu | Nav 기반 재사용 원본. Disclosure의 trigger slot과 패널 아래 Link. 펼침은 RAC Disclosure 또는 DisclosureGroup이 소유한다                           | 클릭과 키보드 열기·닫기, Tab 링크 탐색, 현재 링크와 좁은 화면을 확인한다. 패널 닫힘 시 숨긴 링크가 Tab 순서에 남지 않아야 한다                                                                            |
| OTP Input       | 독립 타입의 작성 트리에 실제 RAC TextField와 Input 한 개, Label·Description·FieldError. 분할 칸은 단일 값을 투영하는 장식이다                     | 코드 문자열은 앞자리 0을 유지한다. 숫자 코드 입력, 붙여넣기, 길이 제한과 검증, native form name·제출·reset, `one-time-code` 속성을 확인한다. 명시된 플랫폼에서 실제 자동 완성 결과를 별도 기록한다        |
| Command         | 페이지 삽입 원본. DialogTrigger·Dialog 계열 아래 Autocomplete와 SearchField 및 액션 목록. 검색은 Autocomplete, 닫힘·복귀는 Dialog 계열이 소유한다 | ListBoxItem의 단일 action 연결을 우선 검증하고, 같은 공개 조합에서 동작하는 MenuItem도 대조한다. 검색·빈 결과·Enter 및 클릭 한 번 실행·Escape·재열기·트리거 복귀를 확인한다                               |
| Image Cropper   | 독립 타입 원본. 파일 입력과 이미지 미리보기, RAC Slider·Button을 조립한다. 선택한 파일·확대·이동·적용은 인스턴스의 런타임 세션이 소유한다         | 비율 선택과 가로·세로 위치·확대, 적용·취소를 키보드로 완료한다. 디코드된 이미지 좌표에서 크롭을 계산하고 결과 File 한 개만 기존 업로드 큐에 넘긴다. 취소·디코드 실패·재선택은 이전 작업의 출력을 폐기한다 |

### 기존 기능 확장

| 항목           | 작성 트리·상태 소유자                                                                                                             | 첫 범위와 수용 조건                                                                                                                                                                                                 |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Password Input | TextField 설정 기반 삽입 변형. 동일 Input과 RAC Button을 유지하고 표시 상태는 해당 인스턴스가 소유한다                            | Input type만 전환해 값·name·자동 완성·검증 연결을 유지한다. 버튼은 제출 없이 동작하며 접근 가능한 이름은 현재 실행할 동작을 나타낸다. reset·재열기·여러 인스턴스도 확인한다                                         |
| Color Picker   | 기존 ColorPicker 루트에 RAC color context. 원본의 ColorArea·ColorSlider·ColorField·ColorSwatchPicker가 부모 색상 하나를 읽고 쓴다 | 독립 색 도구는 각자 동작한다. context에 연결된 자식에는 충돌하는 자식별 controlled/default 값 전달을 피한다. 각 도구의 변경이 나머지에 도달하고 중첩 Picker·독립 도구·기존 ColorPicker 저장본과 격리되는지 확인한다 |
| Trigger Menu   | TokenField의 입력 동작을 선택적으로 확장한다. RAC TokenFieldValue와 공개 선택·편집 계약을 기준으로 현재 후보 범위를 추적한다      | `@`·`#`의 현재 caret 구간만 후보로 교체한다. 한글 IME 확정 전, caret 이동·드래그 선택·외부 값 변경·Escape·연속 토큰을 검증한다. 후보 열림부터 확정까지 포커스와 값 손실이 없어야 한다                               |
| Menubar        | Toolbar와 ActionMenu의 삽입 조합. Toolbar가 닫힌 트리거 탐색, Menu가 열린 메뉴 내부 탐색을 소유한다                               | Tab 진입·화살표 탐색·열기·Escape와 트리거 복귀를 확인한다. 열린 메뉴 간 화살표 전환은 설치 RAC 조합의 검증 대상이다. 제공하는 의미와 동작이 일치하는지 이름·역할·focus 순서로 검증한다                              |
| Scroll Area    | Frame의 overflow 경로에 선택적 가장자리 표시·끝 추적. 각 scrollport의 위치와 관찰 수명은 런타임이 소유한다                        | 콘텐츠 증가 직전 끝에 있었다면 끝에 맞춘다. 위쪽을 읽는 중이면 추적 때문에 위치가 바뀌지 않는다. 사용자 스크롤, 크기 변경, 중첩 영역, 키보드, unmount·재열기를 확인한다                                             |

### 설계 검토와 G0에서 남은 동작

- **Command** — 같은 Dialog에서 포인터와 키보드가 동일 페이지 액션을 정확히 한 번 실행하는 최소 예제를 만든다. 실행 직전 안정된 항목 키를 읽고 dispatch한다. 실행 대상을 이동시키는 액션에서는 유지된 트리거와 사라진 트리거의 focus 결과를 각각 기록한다.
- **Navigation Menu·OTP** — 허용 wrapper 안에서 trigger context가 유지되는지, 그리고 단일 input의 접근성 트리·FormData·코드 길이 검증이 의도와 같은지 확인한다.
- **Trigger Menu** — 설치본 공개 API로 선택 범위 조회와 수정, 후보 키 입력, RAC TokenFieldValue 갱신이 함께 가능한지 확인한다. 후보를 연 뒤 외부 갱신·IME·caret 이동이 오면 기존 범위를 폐기하거나 다시 계산한다. commit 전 값과 범위를 재확인한다.
- **Menubar** — 열린 Menu가 방향키를 처리하는 동안 Toolbar가 해당 키를 받을 수 있는지 확인한다. 실패하면 Toolbar·ActionMenu 조합에서 검증된 동작과 열린 메뉴 전환 요구를 설계 검토에 올린다. 토론 전에는 menubar 역할을 추가하지 않는다.
- **D1 예외 후보** — 기존 공개 조합으로 필수 동작이 불가능하면 필요한 역할·속성·키와 적용 위치, 지원되는 제한안, DOM 검증을 남기고 해당 범위 결정 후 진행한다. Trigger Menu의 기존 예외는 후보 입력 처리를 승인한 근거로 사용하지 않는다.

## 변경 경로와 계약

| 경계           | 현재 진입점                                                                                                                                       | 검증할 계약                                                                                                                                                                                                             |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 타입과 노출    | `catalog/bindings`, `componentCatalog.ts`, `document/codeCatalogLibrary.ts`, Builder 기본 props 및 `paletteItems.ts`                              | 신규 타입의 definition ID, 기본값 및 팔레트 노출을 맞춘다. 재사용 조합에는 새 runtime 타입이 필요한지 G0에서 확인한다                                                                                                   |
| 원본·중첩·명령 | `document/generated/reusableOriginLibrary.ts`, `domain/componentTraits.ts`, `catalog/nesting/requiredParts.ts`, `catalogRuntime/paletteInsert.ts` | 작성 트리 순서, owner/required parts, named template slot과 RAC context slot을 구분한다. 삽입·이동·삭제는 기존 `workspace.execute` 경로에서 검증한다                                                                    |
| DOM·상태·액션  | `domBinding.runtime.ts`, `delegatedDom.runtime.ts`, `catalogPreviewInteractions.ts`, 페이지 이벤트 연결                                           | 등록된 작성 자식을 RAC context 아래 순서대로 렌더한다. 각 인스턴스의 방문자 상태는 런타임에 두고 작성 값을 바꾸지 않는다. 값·slot·상태 주소는 기존 해석기를 사용한다                                                    |
| Canvas·시각    | `catalogRuntime/canvasBinding.ts`, `buildCatalogShapes.ts`, `componentRulesTable.ts`, 생성 CSS                                                    | 기본 및 작성 표시 상태를 활성 rule과 토큰으로 그린다. 열린 overlay·focus·live scroll 같은 방문자 상태는 실제 DOM에서 확인한다. 동일 작성 상태의 Canvas↔DOM은 별도로 대조한다                                            |
| 저장·문서      | `document/types.ts`, `resolution/address.ts`, `document/validation.ts`, `runtime/storage.ts`                                                      | ID와 기존 주소 보존을 먼저 시도한다. 신규 등록 및 구조 변경별 contract 증분 적용 여부를 구조 감사로 판정한다. contract가 오르면 기존 정책에 따른 이전 개발 프로젝트의 명시적 거부와 새 버전 저장·재열기를 각각 검증한다 |

Cropping은 이미지의 실제 픽셀 크기와 미리보기 배율을 분리한다. 고정 비율과 원본 경계를 만족하는 정수 픽셀 영역을 검증하고, 출력은 실제 인코딩 MIME과 이름을 일치시킨다. 적용 요청은 선택 파일과 크롭 상태의 스냅샷을 사용한다. 새 파일·취소·unmount 이후의 결과와 중복 클릭은 큐에 추가할 수 없도록 작업 세대를 확인한다. Preview와 Publish의 파일 선택·재선택·전송까지 확인하며 업로드 엔진은 기존 lazy 연결을 사용한다.

## Phase와 통과 증거

| Phase            | 범위                                                                                                       | Gate와 종료 증거                                                                                                                                             |
| ---------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0. 착수 검증     | 열 가족의 정의·팔레트·DOM·Canvas·Publish 소비 경로 목록. 설치 RAC 1.22.1 최소 조합과 기존 구조·성능 기준선 | G0. 사례별 사용한 공개 API, 성공한 조작, 막힌 키·focus·폼·액션을 기록한다. 가족에 영향 없는 Phase는 독립 착수할 수 있다                                      |
| 1. 팔레트와 폼   | Carousel, Navigation Menu, OTP Input, Password Input, Color Picker                                         | G1·G2. 삽입·편집·재열기 및 기존 버전 표본 검증. 폼 submit/reset, 색상 동기화, 터치·키보드 탐색                                                               |
| 2. 검색과 키보드 | Command, Trigger Menu, Menubar                                                                             | G1·G3. 액션 카운트, focus 이동·복귀, 커서 구간과 결과 문자열, IME 조합 및 닫힌·열린 메뉴 상태를 기록한다                                                     |
| 3. 파일과 스크롤 | Image Cropper, Scroll Area                                                                                 | G1·G4. 알려진 이미지의 크롭 좌표·출력 픽셀·파일 수, 실패·취소·재선택 경합, 하단 추적 전후 scroll 위치를 확인한다                                             |
| 4. 통합 검증     | 실제 Builder와 Preview·Publish의 열 가족 정상 경로·회귀 경로                                               | G5. 가족별 Vitest·타입 검사·preflight, Canvas↔DOM 상태 비교, 동일 시나리오 frame time p50/p95/p99 및 초기 로드, Publish 크기 기록, 별도 평가자 브라우저 증거 |

Phase별 변경 파일 실측은 G0 inventory에 기록한다. 기존 원본 변경이 발생하면 Layers·Canvas·DOM·Properties·저장·명령을 [구조 변경 감사](../../../.agents/skills/composition-patterns/rules/domain-structure-change-audit.md)로 확인한다. 모든 Gate는 실행 시점의 테스트 및 로컬 run ledger에 결과를 남긴다. 현재 상태는 설계 Proposed다.
