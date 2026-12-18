# ADR-349 breakdown — RAC 기반 페이지 컴포넌트 10개 추가·확장

[ADR-349 본문](../completed/349-page-component-interactions.md)

## 현재 근거와 착수 조건

설계 기준은 로컬 HEAD `ae5026272c`, 설치 RAC `1.22.1`, 라이브러리 계약 107이다. 비교분석의 수치는 UI SDK beta와 당시 Builder 스냅샷을 설명하는 자료다. 이 설계에서는 현재 등록 및 조립 경로를 대조했다. 브라우저 조립, 저장 fixture 및 성능 기준선은 각 구현 게이트에서 실행한다.

- [팔레트](../../../apps/builder/src/builder/panels/components/paletteItems.ts)에 Nav, ActionMenu, Toolbar, TextField, TokenField, SearchField, Autocomplete, ListBox, FileUpload가 있다. [팔레트 삽입](../../../apps/builder/src/builder/catalogRuntime/paletteInsert.ts)에서 원본 ID와 기존 삽입 명령을 확인한다.
- [DOM binding](../../../packages/shared/src/catalog/runtime/domBinding.runtime.ts)의 Autocomplete는 자식에게 필터·virtual focus를 전달하는 RAC context다. [Builder CommandPalette](../../../apps/builder/src/builder/components/overlay/CommandPalette.tsx)와 [ADR-195](../completed/195-command-palette-execution-registry.md)는 조작 참고 자료다. 페이지 항목의 실행은 기존 페이지 이벤트·액션 경로에 연결한다.
- [ColorPicker DOM renderer](../../../packages/shared/src/catalog/runtime/delegatedDom.runtime.ts)는 현재 marker·style·variant가 붙은 div를 그린다. 설치본 ColorPicker의 color context를 연결할 때 이 시각 호스트와 스타일 전달 위치를 대조한다.
- [TokenField](../../../packages/shared/src/catalog/runtime/tokenField.components.tsx)는 RAC TokenFieldValue를 유지하고 값을 문자열로 전달한다. TokenInput은 contenteditable이다. [기존 D1 예외](../../../.claude/rules/ssot-d1-exceptions.md)는 required·invalid·오류 연결에 한정된다.
- [ADR-201](../completed/201-large-file-upload-engine-component-server-contract.md)과 [업로드 엔진 진입점](../../../packages/upload-engine/src/index.ts)은 파일 큐 및 전송 계약을 제공한다. 크롭은 큐 앞의 입력 처리로 둔다.

## 가족별 설계

### 신규 등록

| 항목            | 작성 트리·상태 소유자                                                                                                                                                                  | 첫 범위와 수용 조건                                                                                                                                                                                |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Carousel        | Carousel 아래 편집 가능한 Slide 자리와 RAC Button 이전·다음 부품. DOM scrollport가 현재 위치를 소유한다. 슬라이드 ID·순서는 문서 자식에서 읽는다                                       | 가로 scroll snap과 버튼·터치 탐색. 빈 트리, 한 장, 처음·끝의 버튼 상태, RTL, 내부 링크 focus, 재정렬 후 새 순서를 확인한다. Canvas에서 화면 밖 Slide도 Layers에서 선택·편집할 수 있어야 한다       |
| Navigation Menu | 기존 Nav·Disclosure·Link 주소를 사용하는 재사용 원본. 메뉴 루트는 활성 패널 하나를 소유하고 방향·열기 모드를 작성한다.                                                                 | 방향별 키·패널 배치, 클릭 전용·호버 전환, Escape·이탈·선택 닫힘, 중첩과 저장·재열기, 기존 프로젝트 링크·주소를 확인한다.                                                                           |
| OTP Input       | 독립 타입의 작성 트리에 실제 RAC TextField와 Input 한 개, Label·Description·FieldError. 분할 칸은 단일 값을 투영하는 장식이다                                                          | 코드 문자열은 앞자리 0을 유지한다. 숫자 코드 입력, 붙여넣기, 길이 제한과 검증, native form name·제출·reset, `one-time-code` 속성을 확인한다. 명시된 플랫폼에서 실제 자동 완성 결과를 별도 기록한다 |
| Command         | 페이지 삽입 원본. DialogTrigger·Dialog 계열 아래 Autocomplete와 SearchField 및 액션 목록. 검색은 Autocomplete, 닫힘·복귀는 Dialog 계열이 소유한다                                      | ListBoxItem의 단일 action 연결을 우선 검증하고, 같은 공개 조합에서 동작하는 MenuItem도 대조한다. 검색·빈 결과·Enter 및 클릭 한 번 실행·Escape·재열기·트리거 복귀를 확인한다                        |
| Image Cropper   | 팔레트 원본은 FileUpload 아래에 독립 타입 Image Cropper를 직접 배치한다. Cropper 세션은 RAC 파일 선택·미리보기·Slider·Button과 작업 상태를 소유한다. FileUpload는 큐와 전송을 소유한다 | 비율·위치·확대·적용·취소를 키보드로 조작한다. 활성 큐에서도 입력 면을 유지하고 유효한 적용마다 결과 File 한 개를 전달한다                                                                          |

### 기존 기능 확장

| 항목           | 작성 트리·상태 소유자                                                                                                                                                                                                                                                                                                                                                                               | 첫 범위와 수용 조건                                                                                                                                                                    |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Password Input | TextField의 `type="password"` 설정이다 (2026-12-18 별도 원본을 없애고 합침 — 사용자 결정 「근본안」). TextField 원본의 보기·숨기기 Button은 `bindingMaps.passwordToggle`(`type`이 password일 때만)로 나타나고, 팔레트의 Password input은 TextField에 `type`·라벨·`autoComplete`를 미리 정한 시작점(`creationVariants`)이다. 동일 Input과 RAC Button을 유지하고 표시 상태는 해당 인스턴스가 소유한다 | Input type만 전환해 값·name·자동 완성·검증 연결을 유지한다. 버튼은 제출 없이 동작하며 접근 가능한 이름은 현재 실행할 동작을 나타낸다. reset·재열기·여러 인스턴스도 확인한다            |
| Color Picker   | 기존 ColorPicker에 명시적 공유 모드를 추가한다. 새 팔레트 원본은 루트 초기 색을 쓰며 각 공유 인스턴스의 RAC Picker가 방문자 색을 소유한다                                                                                                                                                                                                                                                           | 기존 작성본의 자식별 색상, 공유 모드의 양방향 동기화, 프레임 상속, 중첩 Picker 격리를 확인한다                                                                                         |
| Trigger Menu   | TokenField의 입력 동작을 선택적으로 확장한다. RAC TokenFieldValue와 공개 선택·편집 계약을 기준으로 현재 후보 범위를 추적한다                                                                                                                                                                                                                                                                        | `@`·`#`의 현재 caret 구간만 후보로 교체한다. 한글 IME 확정 전, caret 이동·드래그 선택·외부 값 변경·Escape·연속 토큰을 검증한다. 후보 열림부터 확정까지 포커스와 값 손실이 없어야 한다  |
| Menubar        | Toolbar와 ActionMenu의 삽입 조합. Toolbar가 닫힌 트리거 탐색, Menu가 열린 메뉴 내부 탐색을 소유한다                                                                                                                                                                                                                                                                                                 | Tab 진입·화살표 탐색·열기·Escape와 트리거 복귀를 확인한다. 열린 메뉴 간 화살표 전환은 설치 RAC 조합의 검증 대상이다. 제공하는 의미와 동작이 일치하는지 이름·역할·focus 순서로 검증한다 |
| Scroll Area    | Frame의 overflow 경로에 선택적 가장자리 표시·끝 추적. 각 scrollport의 위치와 관찰 수명은 런타임이 소유한다                                                                                                                                                                                                                                                                                          | 콘텐츠 증가 직전 끝에 있었다면 끝에 맞춘다. 위쪽을 읽는 중이면 추적 때문에 위치가 바뀌지 않는다. 사용자 스크롤, 크기 변경, 중첩 영역, 키보드, unmount·재열기를 확인한다                |

### ColorPicker의 초기 색과 상속

1. 공유 모드는 새 삽입 원본이 ColorPicker 루트에 명시하는 작성값이다. 모드의 기본 해석은 독립이다. 기존 원본 ID·주소로 이미 배치한 인스턴스가 새 원본의 공유 설정을 상속하지 않도록 별도 삽입 원본에 설정을 둔다. 동일 버전으로 열리는 기존 작성본은 기존 자식의 값과 주소를 읽는다. 구조 변경으로 계약을 올리면 G1에서 일반 정책에 따른 이전 버전 거부와 새 버전의 독립 모드 fixture를 각각 검사한다.
2. 공유 모드의 초기 색은 루트의 `defaultValue`에 저장하는 유효한 색 문자열이다. 새 원본은 모드와 초기 색을 함께 가진다. 공유 모드에서만 ColorPicker의 `defaultValue`를 보존하도록 `s2PropAlignment.ts`의 기존 제거 규칙을 갱신한다. Canvas는 같은 초기 색을 읽고 Preview·Publish는 이를 RAC 상태의 초기값으로 사용한다. 방문자 변경은 해당 RAC 인스턴스 안에서 끝난다. 공유 모드로 변환할 때는 초기 색을 명시적으로 입력하고 적용한다. 독립 모드용 자식 작성값과 override는 보존해 Undo와 독립 모드 복귀에서 다시 읽는다.
3. ColorArea·ColorSlider·ColorField·ColorSwatchPicker는 가장 가까운 공유 Picker의 RAC 상태에서 값과 변경 콜백을 함께 받는다. 수신부가 `ColorPickerStateContext`의 `color`·`setColor`를 현재 상속 플래그와 합성해 해당 부품의 RAC context를 다시 제공한다. 이에 따라 프레임이 부품별 context를 플래그만 있는 값으로 제공해도 Picker 상태가 유지된다. 공유 부품의 색상 값과 Picker 변경 콜백은 이 context 한 경로로 전달한다. 직접 자식에도 같은 경로를 써서 RAC가 context와 직접 prop의 콜백을 합칠 때 동일한 setter를 두 번 호출하는 일을 막는다. 중첩 공유 Picker는 자기 상태를 제공하고, 중첩 독립 Picker는 바깥 Picker의 상태와 색 관련 RAC context를 차단하되 현재 상속 플래그를 전달한다. Picker 바깥의 색 도구는 자체 값을 사용한다.
4. G1은 ColorArea가 빨강, ColorSlider가 파랑인 독립 모드 저장본의 재열기 및 공유 모드의 초기 색 저장·Undo를 확인한다. G2는 직접 자식과 프레임 아래 자식의 양방향 변경을 확인하고, 자식의 단일 색상 변경 이벤트마다 Picker 콜백이 한 번 호출되는지 검증한다. 프레임에 `isDisabled=false`를 명시한 경우 렌더·색 변경이 되고, `true`이면 같은 색을 표시하며 조작이 차단되어야 한다. 중첩 공유·독립 Picker 및 바깥 도구가 서로의 값을 변경하지 않는지 Preview와 Publish에서 확인한다.

### Image Cropper의 파일 선택과 큐

1. Image Cropper의 작성 owner는 FileUpload 직계 부모다. 팔레트 원본은 `FileUpload > Image Cropper`를 삽입하고, 구조 검증은 owner 밖 배치와 이동을 막는다. FileUpload는 `FILE_UPLOAD_INPUT_CHILD_TYPES`에서 Cropper를 입력 면으로 분류하고 idle·active 양쪽에서 같은 입력 면의 identity를 유지한다. Cropper는 이 부모의 intake와 비활성 상태를 읽는다.
2. Cropper가 소유하는 RAC FileTrigger의 `onSelect`는 원본을 로컬 세션으로 전달한다. 카탈로그의 `FileTriggerIntake`는 선택과 동시에 `addFiles`를 호출하므로 Cropper의 원본 선택에는 사용하지 않는다. Cropper의 `addFiles` 호출은 성공한 적용 결과 한 곳에서만 발생한다. FileUpload의 endpoint·큐 정책·lazy 엔진이 결과 File의 전송을 담당한다.
3. 적용 요청은 원본 픽셀 좌표와 크롭 상태를 스냅샷하고 같은 선택에 대한 중복 클릭을 합친다. 인코딩이 끝나면 현재 작업 세대와 owner의 활성 상태를 확인하고 작업을 소비한 뒤 결과 File 하나를 큐에 넣는다. 새 파일 선택, 적용 전 취소, 언마운트 또는 owner 교체는 이전 작업을 무효화한다. 큐 전달 이후의 취소는 기존 FileUpload 큐 동작을 따른다. 크롭 계산은 미리보기 배율과 원본 픽셀 크기를 구분하고 원본 경계·정수 픽셀 영역·비율, 결과 MIME과 이름을 검증한다.
4. G4는 Preview와 Publish에서 `autoProceed=true`와 로컬 전송 대역을 사용한다. 선택 직후 및 적용 전 취소·디코드 실패·이전 작업 무효화 시 해당 작업의 큐 유입과 전송은 각각 0건이어야 한다. 유효한 적용마다 원본은 0건, 결과 파일은 1개여야 한다. 파일 선택부터 전송까지 결과 픽셀과 논리 파일 수를 검증하며 청크 요청 수는 별도로 기록한다. 첫 파일이 활성 큐에 있는 동안 재선택해도 입력 면이 유지되고 두 번째 유효한 결과만 추가되는지 확인한다.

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

## Phase와 통과 증거

| Phase            | 범위                                                                                                       | Gate와 종료 증거                                                                                                                                             |
| ---------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0. 착수 검증     | 열 가족의 정의·팔레트·DOM·Canvas·Publish 소비 경로 목록. 설치 RAC 1.22.1 최소 조합과 기존 구조·성능 기준선 | G0. 사례별 사용한 공개 API, 성공한 조작, 막힌 키·focus·폼·액션을 기록한다. 가족에 영향 없는 Phase는 독립 착수할 수 있다                                      |
| 1. 팔레트와 폼   | Carousel, Navigation Menu, OTP Input, Password Input, Color Picker                                         | G1·G2. 삽입·편집·재열기 및 기존 버전 표본 검증. 폼 submit/reset, 색상 동기화, 터치·키보드 탐색                                                               |
| 2. 검색과 키보드 | Command, Trigger Menu, Menubar                                                                             | G1·G3. 액션 카운트, focus 이동·복귀, 커서 구간과 결과 문자열, IME 조합 및 닫힌·열린 메뉴 상태를 기록한다                                                     |
| 3. 파일과 스크롤 | Image Cropper, Scroll Area                                                                                 | G1·G4. 알려진 이미지의 크롭 좌표·출력 픽셀·파일 수, 실패·취소·재선택 경합, 하단 추적 전후 scroll 위치를 확인한다                                             |
| 4. 통합 검증     | 실제 Builder와 Preview·Publish의 열 가족 정상 경로·회귀 경로                                               | G5. 가족별 Vitest·타입 검사·preflight, Canvas↔DOM 상태 비교, 동일 시나리오 frame time p50/p95/p99 및 초기 로드, Publish 크기 기록, 별도 평가자 브라우저 증거 |

Phase별 변경 파일 실측은 G0 inventory에 기록한다. 기존 원본 변경이 발생하면 Layers·Canvas·DOM·Properties·저장·명령을 [구조 변경 감사](../../../.agents/skills/composition-patterns/rules/domain-structure-change-audit.md)로 확인한다. 모든 Gate는 실행 시점의 테스트 및 로컬 run ledger에 결과를 남긴다. 설계 리뷰 HIGH 3건 수리 후 2026-12-17 사용자 요청으로 착수했다.

## 실행 기록

### G0 · 설치 RAC 조합과 기준선 (2026-12-17)

- HEAD `6b1b2f13d5`에서 저장 schema 1, 라이브러리 계약 107과 기존 팔레트·렌더러를 대조했다. Builder 18건과 Publish 등록 1건을 실행했다. 새 작성 트리는 별도 origin ID를 쓰며 기존 주소를 유지한다.
- Chromium 최소 조합에서 가로 LTR·RTL 스냅 및 터치 스와이프, Disclosure의 닫힌 링크 Tab 제외, OTP 단일 폼 입력과 앞자리 0·길이·제출·리셋, Password 같은 Input의 표시 전환, ColorPicker의 상속·콜백 한 번·중첩 격리를 확인했다. 원본 선택과 크롭한 PNG 전달을 나눠, 취소·디코드 실패 0건과 적용 픽셀을 확인했다. 중첩 네이티브 스크롤의 하단 추적과 중간 위치 보존을 확인했다.
- Command의 두 RAC 목록 조합에서 Enter·클릭 각각 한 번 실행과 포커스 복귀를 확인했다. RAC SearchField는 검색어가 있으면 첫 Escape로 지우고 다음 Escape로 닫는다. Trigger Menu는 한글 IME 확정 전 후보 숨김과 확정 후 범위 교체를 확인했다. 입력 직후 빠른 방향키에서 RAC 범위와 DOM caret이 서로 달랐으므로 commit 직전 양쪽 범위를 대조한다.
- 열린 ActionMenu에서 좌우 화살표는 RAC Toolbar에 도달하지 않았다. 닫힌 트리거 이동과 Escape 복귀는 확인했다. 열린 메뉴의 범위 결정이 남아 있어 해당 G0 행을 보류하고, 독립 작업을 진행한다.
- 고정 대조군은 폼 60개·2페이지, headed Chrome 1440×900/DPR 1이다. 새 브라우저 context 5회 초기 로드 중앙값 700.3ms, 최대 792.5ms. pan/zoom/select/edit의 RAF callback 간격 p95는 17.6/17.7/37.6/17.7ms였다. 독립 production Publish에서 Builder의 v2 ZIP을 열어 TextField를 렌더했다. ZIP 11,074 B, 초기 JS·CSS·WASM 77개 파일별 gzip 합 1,271,052 B였다. 이 수치는 신규 기능 도입 전 비교 근거로 기록한다.
- 증거 run `20261217-210756-adr-349-g0-rac`의 `forms.log`, `file-scroll.log`, `keyboard-findings.md`, `inventory.md`와 성능 run `2026-12-17-adr349-g0-perf`의 `summary.md`를 사용한다.

### Phase 1 · 팔레트와 폼 (2026-12-17)

Carousel, Navigation Menu, OTP Input, Password Input, Color Picker를 기존 작성 경로에 연결했다. Carousel의 오프스크린 슬라이드를 Layers에서 선택하고 편집 후 재열기를 확인했다. Navigation Menu는 링크 경로 및 Undo/Redo 주소 보존을 확인했다. OTP는 6자리 숫자의 단일 입력을 여섯 칸에 투영한다. ColorPicker와 Password Input은 기존 작성 인스턴스가 쓰는 원본 주소를 보존한다.

독립 브라우저 평가 `adr349-independent`에서 Carousel 스냅·화면 밖 Layers 선택 및 Canvas↔DOM 치수, Navigation Menu의 Enter·Tab·Space 및 현재 링크, OTP·Password의 FormData와 reset, 직접 및 프레임 아래 색상 동기화·비활성·중첩 독립/공유 상태를 확인했다. SMS 자동 완성은 Chromium의 `one-time-code` 속성과 실제 붙여넣기까지 확인했으며 기기 수신 경로는 실행하지 않았다. 통합 게이트 G5에서 열 가족을 함께 다시 확인한다.

### Phase 2 · 검색과 키보드 (2026-12-17)

Command는 기존 페이지의 메뉴 항목 액션을 실행하고 RAC 오버레이 상태로 닫는다. 독립 Builder·Preview에서 검색·빈 결과, Escape로 검색어 지우기·닫기, Enter·클릭 각각 한 번 실행을 확인했다. 재열 때 기존 Autocomplete 검색어를 유지한다. 실행 뒤 유지된 트리거는 포커스를 돌려받고, 페이지 이동으로 없어지면 브라우저 focus가 BODY에 남는다. 증거 `adr349-independent/retry/command-fresh-cache.log`.

Trigger Menu는 기존 TokenField에서 `@`·`#` 후보를 선택적으로 작성하게 한다. 독립 Builder·Preview에서 저장·재열기, 문장 중간의 현재 구간만 포인터로 교체, 실제 한글 IME 확정 전 후보 숨김과 확정 후 키보드 입력, Escape 시 원문·포커스 유지를 확인했다. RAC Autocomplete의 virtual focus가 보내는 합성 blur는 입력의 실제 포커스 생명주기에서 제외했다. 증거 `adr349-independent/trigger/trusted-focus-ready.log`.

Menubar 팔레트의 공통 Toolbar·ActionMenu 원본은 실제 Builder에 삽입했다. Preview에서 Tab 진입, 닫힌 트리거 간 좌우 이동, ArrowDown으로 메뉴 진입, Escape로 트리거 복귀를 확인했다. 열린 메뉴의 오른쪽 키는 현재 메뉴 항목에 머문다. 열린 상태의 좌우 전환은 G0 범위 결정에 남겼다.

### Phase 3 · 파일과 스크롤 (2026-12-17)

Image Cropper는 FileUpload 직계 입력 면에 원본 선택과 세션을 둔다. 로컬 입력 상한은 PNG·JPEG·WebP, 파일당 16 MiB, 최대 16.8 MP, 한 변 최대 8,192px로 두어 디코딩과 인코딩 비용을 제한한다. 독립 Builder와 Preview iframe·Publish popup 검증에서 취소·인코딩 경합·원본 선택 요청 0건, 유효한 결과 PNG 4개를 로컬 TUS로 보냈다. 로컬 수신기가 파일별 2×2 크기와 예상 픽셀을 확인했다. 첫 PATCH가 대기하는 동안 입력 DOM을 유지해 재선택했다. JPEG·WebP는 헤더 경로를 검증했다. 증거 `adr349-independent/crop/browser-results.json`.

Scroll Area는 기존 overflow를 사용하는 Frame에 세로 가장자리 표시와 하단 추적을 각각 켤 수 있게 했다. 독립 Builder·Preview에서 안쪽 Frame을 End 키로 하단까지 이동한 뒤 콘텐츠를 숨기고 복구했다. 안쪽은 280→80→280px로 끝을 따라갔고, 중간을 읽는 바깥 Frame은 60px를 유지했다. Home·End에서 반대편 가장자리 표시와 조작 독립성을 확인했다. 증거 `adr349-independent/retry/scroll-area-retry2.json`.

### Phase 4 · 통합 검증 중 (2026-12-17)

- 실제 Builder에서 열 가족의 삽입 경로로 2페이지 문서를 작성하고 v2 ZIP을 내보냈다. 저장·재열기 후 루트 10개의 주소를 확인했다. 별도 production Publish는 같은 ZIP에서 Carousel 이동, Navigation Menu 펼침·닫힘, OTP와 Password 입력, ColorPicker 양방향 조작, Command 검색·닫기, Trigger Menu 토큰 적용, Menubar의 닫힌 트리거 탐색, Image Cropper 입력 면, Scroll Area의 End 키를 실행했다. 페이지 오류는 0건이다. 증거 `20261217-210756-adr-349-g0-rac`의 `mixed-builder.json`, `mixed-publish.json`. Builder 첫 개발 로드에서 Vite 의존성 캐시 갱신 중 CanvasKit 요청 한 번이 실패한 뒤 프로젝트가 열렸다.
- G0의 60개 필드·2페이지 저장본으로 production headed Chrome A→B→B→A 재측정했다. 새 브라우저 context 6회씩의 ready 중앙값은 707.0→693.7ms, 최대 730.3→716.6ms였다. 선택 조작의 callback p95/p99는 39.0/47.3→38.8/44.7ms였다. 25ms를 넘는 rAF timestamp 간격은 기준 A에서 8·5회, 후보 B에서 1·6회였다. 이전 후보에서 관찰한 tail 차이가 같은 방향으로 재현되지는 않았다. 마지막 Button 중첩 분류 수리는 이 Builder 빌드 이후 반영됐다. 이 결과로 화면 프레젠테이션의 60Hz p95 충족을 직접 판정할 수 없다.
- 마지막 중첩 수리를 포함한 production Publish에 변경 전과 같은 ZIP을 로드했다. 전체 JS·CSS·WASM gzip 합은 1,693,016→1,704,317 B, 초기 요청은 1,271,052→1,282,328 B였다. 증거 `2026-12-17-adr349-g5-perf/artifacts/final-recheck/summary.md`.
- 사용자 결정 이후 별도 production Publish에서 동일 v2 ZIP으로 열린 Menubar 전환과 Escape 복귀를 재검증했고 페이지 오류는 0건이었다.
- G0 저장본의 연속 pan과 줌을 기준선 `6b1b2f13d5` 및 Menubar 포함 후보에서 A→B→B→A로 비교했다. 내장 디스플레이의 WindowServer `SCStreamFrameInfo.displayTime`에서 활성 조작 중 중앙 Canvas 픽셀이 바뀐 프레임을 읽었다. headed Chrome 159, 1440×900, DPR 1, CPU 1×의 pan과 줌 후보 p50/p95는 각각 16.67/16.67ms였다. 후보 p99는 pan 16.67ms, 줌 33.33ms였고 기준선 p95도 같았다.
- 기본 ±30 줌은 180개 입력에서 카메라가 배율 0.1과 5에 도달했고, 179개 인접 카메라 상태 중 26개가 같았다. 이 시나리오의 화면 변화 간격 p95는 기준선·후보 모두 약 50ms였다. 같은 시작 배율에서 ±4로 바꿔 네 번 모두 0.577–1.229 범위에서 배율이 계속 바뀌는 대조를 확인했다. 위 줌의 60Hz 판정은 이 대조 결과다. 선택·편집은 입력 사이에 대기가 있는 작업으로, 위 rAF 대조 기록을 적용한다. 증거 `2026-12-17-adr349-g5-perf/artifacts/presentation/`의 `paired-summary.json`, `bounded-summary.json`, `capture-method.md`.
- Menubar를 포함한 후보의 새 브라우저 context 6회 초기 ready 중앙값은 699.8ms, 최대 719.5ms였다. 기준선의 699.4ms·711.6ms와 함께 모두 3초 미만이었다. 같은 v2 ZIP의 최신 Publish 전체 JS·CSS·WASM gzip 합은 1,693,016→1,706,641 B, 초기 요청 gzip 합은 1,271,052→1,284,638 B였다. Publish 페이지 오류는 0건이었다. 증거 `presentation/ready-*/console.log`, `presentation/publish-menubar-latest.log`.
- Builder에서 Form 아래에 필수 OtpInput `name=code`를 배치해 저장하고 다시 연 다음 v2 ZIP을 내보냈다. 프로덕션 Publish를 모바일 WebKit으로 열어 필수 빈값 거절, `001234`를 입력했을 때 여섯 칸 표시, 네이티브 제출 이벤트의 FormData 값과 리셋을 확인했다. 제출 이벤트에서 전송을 막았고 페이지 오류는 없었다. 실제 SMS 수신 후 운영체제의 제안으로 값이 채워지는 검증이 남아 ADR은 Accepted로 유지한다. 증거 `presentation/otp-webkit.md`, `presentation/otp-fixture-results.json`.

### Menubar 결정

2026-12-17 사용자 답 「ui-sdk.dev 레퍼런스 패턴대로」를 적용한다. Tab 정지점 하나와 마지막 트리거 복귀, 방향키로 열린 형제 메뉴에 바로 이동, Escape로 현재 트리거 복귀, Tab·Shift+Tab으로 메뉴 밖 이동, 열린 동안 포인터로 형제 트리거 전환을 지원한다. 가로·세로 배치에서 키 역할을 구분하고 RTL에서는 가로 방향을 뒤집는다. 기존 Toolbar와 ActionMenu의 작성 주소로 배치하며, Menubar 원본에서만 이 조작을 연결한다. D1 예외는 루트 `role=menubar`, 최상위 트리거의 `role=menuitem`과 이동식 `tabindex`, 형제 메뉴 전환 키·포인터, 포털에서 Tab 이탈 시 포커스 복원으로 한정한다. 열린 상태는 RAC MenuTrigger API를 사용한다. 하위 메뉴와 항목의 DOM, 탐색·액션은 기존 RAC를 소비한다. [UI SDK React Menubar](https://ui-sdk.dev/docs/react/components/menubar)

독립 Builder·Preview 검사에서 열린 Content→Edit로 이동해 첫 항목에 포커스하고 Escape로 Edit 트리거에 돌아왔다. 하위 메뉴의 확장·복귀, Tab과 Shift+Tab으로 앞뒤 버튼에 이동, 세로 배치, RTL 및 순환 끄기를 확인했다. 열린 메뉴에서 형제 트리거를 잠시 가로질러 기존 메뉴에 도달하면 해당 메뉴를 유지하며, 형제에 머물면 전환한다. 전환 대기는 120ms이며, 비활성 형제 트리거에서는 이전 메뉴만 닫힌다. 기존 페이지 액션의 `isOpen` 요청도 같은 조정 경로를 사용한다. 증거 `adr349-menubar-reference/artifacts/summary.md` 및 `20261217-210756-adr-349-g0-rac/artifacts/mixed-menubar-publish.json`.

**D1 예외 닫힌 목록** (`.claude/rules/ssot-d1-exceptions.md` 가 가리키는 전문 — 게이트 `adr349D1Exception.static.test.ts` 가 이 절과 구현을 대조한다): 설치본 RAC Toolbar 는 포털 안 키 이벤트를 받지 못해 열린 ActionMenu 사이 좌우 전환이 없다. 그래서 Menubar 원본의 `CatalogMenubar` (`runtime/menubar.components.tsx`) 만 직접 다룬다 — (1) 속성: 루트 `role="menubar"` · `aria-disabled` (작성 `isDisabled` 일 때만), 최상위 트리거 Button 의 `role="menuitem"` (ref 로 붙이고 해제하면 원래 값으로 복원) · 이동식 `tabindex` (Tab 정지점 하나만 0, 나머지 −1, 해제하면 복원), (2) 키 (트리거 또는 열린 메뉴 안 focus 일 때): 방향 화살표 (가로 = 좌우 · RTL 은 뒤집음, 세로 = 상하) 로 형제 트리거 이동 — 메뉴가 열려 있으면 그 메뉴로 전환 · 세로 배치의 안쪽 방향 (열기 · 트리거 복귀) · Home · End · 글자 한 개 (트리거 이름 앞글자로 이동) · 열린 메뉴 안 Tab · Shift + Tab (메뉴 밖 다음 · 이전 tabbable 로 focus 를 옮기고 닫기). Alt · Ctrl · Meta · IME 조합 중에는 건드리지 않고, 비활성이면 Tab 밖의 키를 막는다. 열린 메뉴 안의 Escape · 항목 이동 · 하위 메뉴 키는 RAC 것이다, (3) 포인터: 열린 동안 형제 트리거에 120 ms 머물면 전환 (`pointerover` · `pointerout`, 터치 제외) · 바깥 상호작용으로 닫기 (`useInteractOutside`) · 전환으로 연 메뉴 트리거의 첫 `pointerdown` · `click` 흡수. 열림 상태는 RAC `MenuTrigger` 의 `isOpen` · `onOpenChange` 로만 바꾼다. 그대로 두는 것: 메뉴 · 항목 · 하위 메뉴의 DOM · ARIA · 키 (RAC), Menubar 원본 밖의 Toolbar · ActionMenu. 이 목록을 넘는 구현은 규칙 위반이다 — 대조 게이트 `adr349D1Exception.static.test.ts`. RAC 가 열린 메뉴 간 전환을 내면 이 예외를 지우고 RAC 것을 쓴다.

### Navigation Menu 결정

공식 UI SDK의 첫 예제와 Vertical·Click Only·Nested를 현재 삽입 원본에 대조했다. 기존 원본의 `Home + Explore`와 인라인 Disclosure는 패널이 열릴 때 뒤 콘텐츠를 60px 밀었고 Escape·외부 클릭 및 방향키 탐색이 없었다. 사용자 수정 요청으로 가로·세로, 호버·클릭 전용, 중첩, 패널 배치를 구현 범위에 넣는다. [UI SDK Navigation Menu](https://ui-sdk.dev/docs/react/components/navigation-menu)

새 삽입은 두 섹션과 독립 링크로 구성한다. 패널 하나를 활성화하고 열린 트리거 아래 또는 옆에 배치한다. 기존 원본·트리거·링크의 저장 주소와 이미 삽입한 트리는 보존한다. 메뉴 루트의 작성 속성은 방향, 호버 열기, 여닫는 지연, 선택 시 닫기, 처음 열 항목의 ID, 패널 위치와 간격이다. 링크별 선택 닫기는 루트 값을 재정의할 수 있다.

D1 예외는 Navigation Menu 원본의 상위 항목 방향키, 패널 링크 방향키, Escape의 닫힘과 포커스 복귀, 이탈 시의 닫힘, 호버·클릭 전환과 중첩 내비게이션 랜드마크에 한정한다. RAC Disclosure가 트리거·패널 DOM과 ARIA를 제공하고 링크는 RAC Link를 소비한다. 중첩 메뉴는 부모 패널 안에서만 활성화되고 Escape는 가장 안쪽 열린 패널부터 닫는다. Canvas 및 DOM에 공유하는 레이아웃 기록이 활성 패널을 트리거 아래나 옆에 배치한다.

같은 Builder 문서를 저장·재열기한 뒤 독립 평가자가 Preview에서 가로·세로 탐색, 아래·옆 패널 위치와 뒤 콘텐츠 위치 보존, 호버·클릭 전용, 바깥 클릭과 중첩 Escape 두 단계를 확인했다. 안쪽 링크가 포커스를 가진 채 바깥 형제로 호버하면 새 트리거에 먼저 포커스해 패널 전환을 마친다. Builder Rust 배치와 DOM 양쪽 입력에서 방향과 작성 간격을 비교했다. 새 프로덕션 Publish에서 내보낸 가로·세로 ZIP을 확인했으며 기존 v2 ZIP의 첫 항목과 원본 링크도 키보드로 열고 닫았다. 페이지 오류는 0건이다. 증거 `adr349-navigation-fix/artifacts/independent-recheck.json`, `publish-horizontal.json`, `publish-vertical.json`, `legacy-horizontal.json`.

2026-12-18 후속으로 실제 브라우저의 표시 영역에서 패널이 공간이 남는 쪽으로 뒤집히고 화면 안으로 이동하도록 수정했다. 넘치는 내용은 패널 안에서 스크롤한다. 하나의 장식 Viewport가 활성 패널에 작성된 배경·테두리를 그리며 위치·크기를 전환한다. 링크와 트리거는 RAC의 DOM 순서에 남는다. 모션 감소 설정은 Viewport와 콘텐츠를 바로 갱신한다. Canvas는 정적 작성 위치를 표시하고, 실행 화면은 실제 visual viewport와 scroll을 사용해 경계를 보정한다.

공식 첫 예제 구조를 가진 기존 v2 ZIP으로 Preview·Publish에서 375px의 세 패널과 메뉴 높이 y=471.44px 조건을 재검증했다. Components 패널은 x=40–367px, y=8–463.44px로 위에 열렸고 마지막 링크까지 스크롤할 수 있었다. 독립 평가자가 형제 전환 중 한 Viewport의 위치·크기 중간값과 모션 감소 설정을 확인했다. 증거 `adr349-navigation-edge/artifacts/summary.md`.

**D1 예외 닫힌 목록** (`.claude/rules/ssot-d1-exceptions.md` 가 가리키는 전문 — 게이트 `adr349D1Exception.static.test.ts` 가 이 절과 구현을 대조한다): 트리거 · 패널의 DOM 과 ARIA 는 RAC Disclosure, 링크는 RAC Link 가 낸다. 그 위에서 Navigation Menu 원본의 `CatalogNavigationMenu` (`runtime/navigationMenu.components.tsx`) 만 직접 다룬다 — (1) 속성: 패널 배경을 그리는 장식 Viewport 요소 하나의 `aria-hidden="true"` (role · 그 밖의 aria 는 쓰지 않는다), 중첩 메뉴는 `nav` 랜드마크 대신 `div` 로 그리고 `aria-label` · `aria-labelledby` 를 뺀다 (랜드마크 중복 방지), (2) 키 (메뉴 안 focus 일 때, 입력 요소 안 키는 건드리지 않는다): 상위 항목 사이 방향 화살표 (가로 = 좌우 · RTL 은 뒤집음, 세로 = 상하) · 열기 방향 키 (가로 = 아래, 세로 = 앞쪽 — 패널 첫 링크로 focus) · 패널 링크 사이 위 · 아래 · Home · End · Escape (가장 안쪽 열린 패널을 닫고 트리거로 focus 복귀), (3) 포인터 · focus: 호버 열기 (`openOnHover`, 마우스만 · `delay` · `closeDelay`) · 활성 패널이 있을 때 형제 트리거로 전환 (패널 안 focus 를 가졌으면 새 트리거로 먼저 옮긴다) · 바깥 상호작용 · focus 이탈로 닫기 (`useInteractOutside` · blur) · 링크 클릭 시 닫기 (`closeOnSelect` · 링크별 override, 수정키 · 가운데 · 오른쪽 클릭 제외). 활성 항목은 메뉴 루트가 하나만 가지며 Disclosure 의 열림 값으로 넘긴다. 그대로 두는 것: 트리거 · 링크의 DOM · ARIA 와 Enter · Space 동작 (RAC). 이 목록을 넘는 구현은 규칙 위반이다 — 대조 게이트 `adr349D1Exception.static.test.ts`. RAC 가 Navigation Menu 를 내면 이 예외를 지우고 RAC 것을 쓴다.

### 신규 컴포넌트 속성과 동작 보완 (2026-12-18)

ADR-349 팔레트의 신규 등록 5개를 UI SDK React API 표와 예제에 대조했다. 저장되는 설정은 Properties에서 편집할 수 있고, Preview와 Publish는 같은 catalog runtime에서 읽는다. 기존 재사용 원본과 인스턴스 주소를 유지한다.

| 신규 등록                                                                                 | Builder에서 작성할 수 있게 보완한 설정과 동작                                                                                                                                                                                                                                                                    | 현재 지원 범위 밖에 남은 레퍼런스 기능                                                                                             |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| [Carousel](https://ui-sdk.dev/docs/react/components/carousel#api-reference)               | 가로·세로, 시작·가운데·끝 정렬, 초기 페이지, 페이지당 개수·자동 맞춤, 반복, 드래그 허용·자유 스크롤·스냅 건너뛰기, 자동 재생·간격, 비활성, 페이지 표시 버튼과 직접 이동, 스크롤 진행률 막대. 키보드·이전/다음은 반복 설정을 따르고 자동 재생은 포커스·호버·화면 이탈·모션 감소에 맞춰 멈춘다.                    | 터치·휠에서 이음새 없는 반복, 독립 썸네일·탭 목록·자동 재생 카운트다운, React controller 및 change 콜백.                           |
| [Navigation Menu](https://ui-sdk.dev/docs/react/components/navigation-menu#api-reference) | 기존 가로·세로, 호버·클릭, 여닫는 지연, 중첩, 초기 열린 항목, 루트·링크의 선택 시 닫기에 위·앞 배치를 추가했다. 시작·가운데·끝 정렬, 정렬 위치 오프셋, 화면 가장자리 여백을 작성한다. Canvas에는 정적 배치 방향과 기본 간격이 표시된다. 동적 정렬과 화면 경계 보정은 Preview·Publish가 실제 DOM 크기로 계산한다. | 외부 앵커·컨테이너·화살표·호버 표시기 부품, 숨긴 패널을 브라우저 내 찾기에 포함하는 기능, React 제어 상태·콜백과 사용자 렌더 함수. |
| [OTP Input](https://ui-sdk.dev/docs/react/components/otp-input#api-reference)             | 코드 1–16칸, 숫자·영문·영숫자·사용자 지정 문자 집합, 키보드 모드, 자동완성, 외부 폼 ID, 정렬·자동 포커스. Canvas와 DOM은 칸 수와 폭 계산을 공유한다. 네이티브 단일 입력에서 붙여넣기·중간 칸 교체·FormData·reset이 작동한다.                                                                                     | React 완료 콜백·controller·커스텀 슬롯 함수. 기존 입력 이벤트와 폼 제출을 사용할 수 있다. 실기기의 OS SMS 자동완성은 미확인.       |
| [Command](https://ui-sdk.dev/docs/react/components/command#api-reference)                 | 초기 검색어, 포함·접두어·퍼지·필터 끄기, 항목 검색 키워드, 자동 강조, 방향키 순환, 액션 후 닫기를 작성한다. RAC가 액션과 포커스를 처리한다. 닫기 설정을 끄면 액션 후에도 같은 대화상자에 머무른다.                                                                                                               | 페이지 전환 스택, 후보 로딩 대기·전역 단축키, React 제어 검색·강조 상태 및 콜백.                                                   |
| [Image Cropper](https://ui-sdk.dev/docs/react/components/image-cropper#api-reference)     | 프레임·선택 상자, 프리셋·사용자 비율, 사각·원형, 초기 X/Y·확대, 최대 확대, 최소 너비·높이, 비활성, 이동·확대·선택 상자 조절·회전·반전. 원형은 투명 영역을 포함해 PNG로 저장하고, 기존 문서의 직계 자식은 자체 설정이 없을 때 루트 설정을 따른다.                                                                 | 외부 URL·JS 원본 공급, React controller 및 crop 콜백. FileUpload에서 로컬 원본을 선택하고 잘라낸 결과만 전송한다.                  |

검증 기록은 `adr349-component-properties/artifacts/`, `adr349-carousel-props/`, `adr349-otp-properties/`, `20261218-cropper-properties/artifacts/`에 저장한다.

독립 Chrome에서 Command와 Navigation Menu를 팔레트에 삽입하고 Properties로 편집한 뒤 Builder를 다시 열어 저장값을 확인했다. Command는 `ali`로 별칭 결과를 찾고 액션 뒤 열린 상태를 유지했다. Navigation Menu는 1440px 창에서 트리거 위 9px의 중앙 정렬에 31px을 더해 표시했고, 300px 창에서 오른쪽 여백이 23px이었다. Carousel은 페이지 표시 버튼으로 이동한 후 해당 버튼에 포커스와 현재 페이지 표시가 유지됐다. OTP의 실제 클립보드 붙여넣기와 셋째 칸 교체, Image Cropper의 두 Preview 표면 각각에서 투명 PNG 결과 한 건 전송을 확인했다. 컴포넌트 실행 오류는 없었다.

10가족이 있는 새 Builder 문서를 저장·재열기하고 v2 ZIP으로 내보냈다. 독립 production Publish에서 세로 Carousel과 페이지 표시, Navigation Menu 여백 28px, OTP 8칸의 영숫자 입력, Command 별칭 검색과 열린 상태 유지, Image Cropper의 원형 선택 상자 설정을 확인했다. 같은 빌드에서 이전 Navigation Menu 예제 ZIP은 375px 패널 경계·스크롤, 호버 전환·키보드 탐색을 확인했다. 두 Publish 실행의 스크립트 오류는 0건이었다.

Carousel의 이전·다음 버튼이 스크롤 위치를 중간 프레임 없이 바꾸던 문제를 수정했다. 공유 이동 경로에서 브라우저의 부드러운 스크롤을 명시하며 초기 페이지와 모션 감소 모드에는 즉시 이동을 지정한다. 실제 Builder에 삽입한 가로 Carousel의 Preview에서 0→1,440px로 이동하는 사이의 프레임과 이전·페이지 버튼의 중간 프레임을 확인했다. 모션 감소 모드의 이전 버튼은 2,880→1,440px로 한 번에 이동했다. 증거 `adr349-carousel-button-motion/artifacts/`.

독립 평가자는 Builder Properties에서 세로 방향으로 바꾼 후 Preview의 이전·다음 버튼 각각에서 중간 스크롤 좌표 9개를 관찰했다. 모션 감소를 켜면 중간 좌표 없이 이동했다. 같은 세로 설정을 가진 v2 ZIP을 프로덕션 Publish에서 열어 다음 버튼의 0→160px 이동과 중간 좌표를 확인했다.

Carousel의 Page Indicators와 Auto Play를 옵션에 따라 나타나는 원본 부품으로 만들었다. 기존 인스턴스가 저장한 Parts 슬롯에서도 트랙과 이동 버튼의 주소를 보존하고 이 두 부품을 투영한다. Navigator는 옵션 값에 따라 자식이 달라지는 원본을 구독한다. 숫자 버튼은 Page Indicators 그룹의 Canvas와 DOM이 같은 페이지 계산과 작은 Button 규칙을 사용해 그린다.

실제 Builder에서 옵션을 켜고 두 레이어를 각각 선택했다. 두 컨트롤은 Preview에서도 동일한 문서 주소를 썼고, 재생/일시 정지와 3페이지 직접 이동이 작동했다. 60px 너비에서 Canvas와 Preview가 각각 80px 높이의 세 줄로 같은 번호를 표시했다. 이전 v2 ZIP을 프로덕션 Publish에 열었을 때 기존 Indicator 옵션으로 같은 그룹이 나타나고 마지막 페이지로 이동했다. 증거 `adr349-carousel-controls/artifacts/`.

Carousel을 ADR-310 컬렉션 경로에 연결했다. 루트의 Data source는 Track의 CarouselSlide 반복 템플릿으로 흐른다. 컬렉션 연결에서 고정 항목을 유지하거나 첫 항목을 행 템플릿으로 사용할 수 있고, 비어 있는 Track에는 새 템플릿이 생긴다.

Page Indicators는 Page Indicator 버튼 템플릿을 한 번 작성한다. Canvas 레이아웃과 Preview 스크롤 영역은 각자의 치수에서 같은 방식으로 페이지 수를 구하고, 계산한 수를 resolver의 반복 행으로 전달한다. 버튼 위치·치수·외곽선은 일반 Button 규칙을 적용한다. Navigator는 반복 템플릿을 한 줄로 표시한다. 첫 페이지의 작성 주소와 이전 저장 문서의 Track 주소를 보존한다. 기존 원본 주소가 없는 일부 분리 문서는 실행 화면의 호환 컨트롤을 사용할 수 있다.

실제 Builder에서 Carousel의 Data source를 두 행에 연결해 같은 슬라이드 템플릿에서 각 라벨이 표시되고, Preview에서 페이지 버튼 두 개와 직접 이동이 동작함을 확인했다. 독립 검증에서는 Page Indicator 템플릿의 너비를 42px로 바꾸어 60px Canvas와 Preview에서 세 버튼이 모두 Y=0·28·56px에 배치되는 것을 확인했다. 2장씩 묶자 Navigator 배지가 즉시 ×2로 갱신됐고 재열기 뒤에도 주소와 스타일이 유지됐다. 이전 v2 ZIP을 연 프로덕션 Publish에서도 세 반복 버튼으로 마지막 페이지에 이동했다. 증거 `adr349-carousel-collection/artifacts/`.

Carousel의 Progress 옵션은 기존 ProgressBar·Track·Fill을 작성 부품으로 열어 준다. Canvas는 실측 스냅 위치와 시작 페이지를 사용하고, Preview·Publish는 현재 스크롤 위치를 첫·마지막 스냅 위치 사이의 진행률로 표시한다. 스크롤이 멈추면 접근성 값도 갱신한다.

실제 Builder에서 세로 Carousel의 두 번째 장을 시작점으로 지정했을 때 Canvas와 Preview의 768px Track에서 Fill이 384px로 일치했다. Preview에서 다음 버튼의 중간 프레임과 100% 도달, 모션 감소 모드에서 이전 버튼으로 0% 복귀를 확인했다. 독립 검증에서는 Canvas와 Navigator의 Progress·Track·Fill 선택, 가로 버튼 이동과 드래그 중 Fill 갱신을 확인했다. 프로덕션 Publish에서 기존 v2 ZIP은 Progress를 숨겼고, 같은 ZIP의 Carousel에서 옵션을 켜자 마지막 페이지까지 0→100%로 표시했다. 증거 `adr349-carousel-progress/artifacts/`.
