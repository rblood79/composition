# canvas-rendering.md — 사건 · 실측 기록 (Why)

> [canvas-rendering.md](../../../../rules/canvas-rendering.md) 의 규칙 항목에서 옮긴 사건 기록 (2026-12-03, 경로별 rule 자동 로드 크기 축소). 규칙 문장은 rule 에 그대로 있고, 각 항목 앞의 인용이 그 규칙의 첫머리다. 같은 증상을 디버깅할 때 · 규칙을 바꾸거나 예외를 판단할 때 읽는다.

## Canvas 렌더링 규칙

- 「Skeleton 로딩 글자의 Canvas 막대는 DOM 로딩 span 의 줄 상자를 따른다 — 높이 = span 자기 서체 content area (`measureFontBox`, 줄 baseline 기준), `pre` · `pre-wrap` 은 줄 끝 공백 포함, 말줄임은 host p …」 — **Why (2026-11-19):** 줄의 모든 글자 사각형을 합쳐 큰 RichText 구간에서 막대가 높아졌고, 공백 제외 · border box 끝으로 막대 폭이 DOM 과 갈렸다. Link 밑줄은 WebKit 만 막대 위에 그렸다 (Chromium · WebKit 실측).
- 「DOM pass 의 노드 props 에는 RAC context 가 합쳐져 있다 — 「작성값」 (`catalogAuthoredVisual`) 은 문서 record (`root.domInputs.get(id)`) 로 판정하고, 상위가 비활성화하는 Button (ButtonGroup · fi …」 — **Why (2026-11-09):** context `isDisabled` 로 규칙 disabled 칠이 휴지 `visual` 과 달라져 휴지 #292929 가 inline 에 실렸다 — disabled Select 가 Preview 진한 색 · Canvas 회색, ButtonGroup Save 는 Canvas 회색 바탕에 흰 글자.
- 「Portal·Sheet는 일반 fixed와 구분해 페이지 마지막에 그리며 hit-test도 같은 stream 순서를 쓴다. 모달 배경막의 pointer 영역과 본체 선택 테두리는 분리한다.」 — **Why (2026-11-06):** 열린 overlay 뒤에 Button을 추가하면 10개 계열에서 Button이 먼저 선택됐다. Dialog 배경막도 viewport 전체를 그리면서 본체 310×176만 hit에 등록해 뒤 요소로 클릭이 통과했다.
- 「rule 텍스트 leaf가 part rule의 `whiteSpace`를 받으면 지원 판정과 실제 text shape 전달을 함께 연결한다.」 — **Why (2026-11-08):** Library의 ProgressBarValue에 공용 `.value` 규칙의 `nowrap`이 해석됐지만 Canvas가 거부해 scene 전체가 멈췄다. ProgressBar·Meter의 텍스트 paint 및 DOM에 값을 전달하고 Library 전체 light·dark 바인딩과 편집·Undo로 검증한다.
- 「DOM 콘텐츠 래퍼를 Canvas 레이아웃 part로 표현하면 최소 폭도 같은 catalog selector에서 읽는다.」 — **Why (2026-11-08)** ToggleButtonGroup Justified의 버튼은 106px이었지만 Canvas 내부 Text는 308px로 남았다. 공용 truncate와 래퍼 최소 폭을 반영해 긴 Label을 가용 82px 안에 배치한다.
- 「Preview 전역 reset의 font smoothing은 실제 Publish stylesheet와 같은 값을 상속한다.」 — **Why (2026-11-07):** Preview만 `auto`, Publish는 `antialiased`여서 같은 400 굵기의 Label 획 농도가 갈렸다. Chromium 실측 회귀로 두 경로를 대조하며, 설정 정렬 뒤에도 남는 Canvas raster 실패는 별도로 유지한다.
- 「inline fragment의 baseline과 폭은 엔진 출력에서 paint까지 보존한다. CSS line-box 메트릭은 같은 typography의 실제 측정값을 캐시하며, 메트릭 없는 측정기의 …」 — **Why (2026-11-07):** CJK 14px/21px Label의 DOM baseline은 16.5px인데 정수 추정은 17px이었다. 실제 측정 전달로 TextField 픽셀 차이가 2475→1254로 줄었다. 화면은 Skia 직접 렌더를 유지하며 전체 raster gate는 아직 FAIL이다.
- 「Design의 typography 표시와 px 줄 높이 쓰기는 renderer와 같은 `derivedProps` 우선순위를 사용한다.」 — **Why (2026-11-06):** Label 본문의 실제 14px/21px 대신 자기 Text 기본값 16px/20px를 읽었고, 28px 입력을 16px로 나누면 실제 줄 높이가 24.5px가 된다. 13개 필드의 자식 편집·Undo/Redo·Reset으로 고정한다.
- 「FontMgr용 내부 family alias는 Paragraph 등록에만 사용한다. Typeface 저장소의 font box는 등록된 family와 weight/style로 조회한다.」 — **Why (2026-11-06):** CJK 내부 해시를 저장소 key로 조회해 로드된 face를 찾지 못했고, 14px 한글 서체의 ascent 16.842 대신 Pretendard의 12.25를 사용했다. 서로 다른 내부 이름과 굵기를 가진 실제 폰트의 ascent/descent로 회귀 검사한다.
- 「`currentColor` 테두리는 색상 파서 전에 해당 노드의 최종 글자색으로 해석한다.」 — **Why (2026-11-06):** Button의 native Canvas binding이 `negative + outline + static white`의 `currentColor`를 문맥 없는 파서에 넘겨 검정으로 그렸고, DOM은 흰 테두리를 표시했다. 순수 paint resolver뿐 아니라 실제 bound Skia node의 stroke 색까지 회귀 검사한다.
- 「CSS normal 서체 폭을 Canvas의 variable font 축에도 명시한다.」 — **Why (2026-11-06):** S2 Adobe Clean Spectrum VF는 fvar wdth 기본값62.5이고 CSS normal은100이다. wght만 넘기면 16px 문자열 폭이 DOM212.56px·Canvas153.85px로 갈렸다. 기본 서체의 측정·페인트가 같은 wdth100을 사용해야 한다.
- 「Picker 메뉴의 기본 폭은 owner context에서 계산하고 Popover의 명시적 저작 폭을 우선한다. Group의 저작 스타일도 DOM 제어 상자에 전달한다.」 — **Why (2026-11-06):** Select의 기본 `fit-content`가 `menuWidth=320`을 덮고, Canvas는 Popover의 340px 편집을 320px로 되돌렸으며 ComboBox Group의 240px 폭은 DOM에서 600px로 늘어났다. Chromium의 기본·quiet·편집·복원·Undo/Redo 폭으로 고정한다.
- 「RAC SelectValue가 목록 Text를 재사용하면 선택값 context에서 typography를 상속하고 목록 context의 inline 크기를 그대로 가져오지 않는다.」 — **Why (2026-11-06):** single·multiple의 단일 선택값이 S/L/XL에서도 14px에 고정됐지만, Text를 재사용하지 않는 다중 요약은 정상적으로 12/16/18px을 따랐다. size 편집과 Undo는 미선택·단일 값·요약 각각 검증한다.
- 「catalog 색상 토큰은 hex뿐 아니라 CSS `rgba()`도 전달한다. shape 변환은 기존 공용 색상 파서로 채널과 alpha를 보존하고 fillAlpha는 한 번만 곱한다.」 — **Why (2026-11-03)**: SheetBackdrop의 검정 50% 토큰이 Canvas에서 불투명 검정으로 그려졌다.
- 「catalog 기본 `boxShadow`도 Canvas 효과 변환에 전달하고 저작 값(`none` 포함)을 우선한다. CSS box-shadow는 border box 외곽에 그리며 filter dr …」 — **Why (2026-11-04)**: Sheet·Modal의 기본 3층 그림자가 저작 paint 변환에서 누락됐다. 전달 후에도 투명한 Modal의 내용 alpha에서 그림자를 만들어 실제 화면에는 보이지 않았다. 공용 resolver와 상자 외곽 렌더로 수정하고 투명 내부·외곽 픽셀을 검사한다.

## 0. 렌더링 버그 수정 원칙 (CLAUDE.md 에서 이관 2026-08-31)

- 「컨테이너 기본 모서리는 CSS와 Canvas가 함께 읽는 크기 규칙에 둔다. 래퍼가 data 속성을 생성하면 해당 prop을 넘기고, 균등 flex의 basis는 Hug 콘텐츠 계산을 보존한다.」 — **Why (2026-11-08)** SegmentedControl은 CSS 전용 모서리로 Canvas가 직각이었고, 래퍼가 `data-justified`를 지웠다. 엔진의 `0px` basis는 Hug 항목을 32px로 줄였다. 공용 크기 모서리·`isJustified` 전달·`0%` basis 후 실제 Hug 48.18px과 고정 폭 항목 218px이 양쪽에서 일치했다.
- 「배경 이미지는 box의 fill 층에서 border·inset shadow·content보다 먼저 그리며, 각 fill 층의 alpha를 독립 적용한다.」 — **Why (2026-11-02):** genai·premium Button의 gradient를 내부 자식으로 그리면 authored 4px 테두리를 덮었고, 같은 Paint의 반투명 단색 alpha를 다음 shader에 남기면 gradient alpha가 중복 곱해졌다 (CanvasKit 픽셀 회귀).
- 「말줄임은 같은 서체·문자열의 레이아웃 측정 폭과 실제 가용 폭을 비교하고, 문단 캐시도 같은 판정을 사용한다.」 — **Why (2026-11-08)** SegmentedControl Text의 기본 truncate가 빠져 있었고, 추가한 뒤에는 소수 폭에 꼭 맞는 Grid도 Skia 문단에서 잘렸다. 측정 캐시의 정확한 advance를 f32 레이아웃 폭과 같은 표현으로 비교해 긴 문장은 줄이고 들어가는 짧은 단어를 보존한다.
- 「RichText baseline은 해당 폭에서 측정한 첫 줄 metrics가 소유하고 rewrap 뒤 엔진 입력도 같이 갱신한다.」 — **Why (2026-11-02, ADR-299)**: 모든 run의 baseline 최댓값을 쓰면 둘째 줄만 48px인 글자가 첫 줄 16px의 baseline을 53으로 올렸다. 실제 DOM baseline은 17이며, 넓힘→재줄바꿈에서도 같은 값으로 복귀해야 한다.
- 「Canvas의 해석된 px 줄 높이를 편집기 CSS에 옮길 때 글자 크기로 나눈 단위 없는 비율로 복원한다.」 — **Why (2026-11-03, ADR-299)**: 고정 px를 PM span이 상속하면 Enter 뒤 64px·24px 구간에도 같은 줄 높이가 적용되어 Chromium·WebKit에서 약 10px 겹쳤다.
- 「실제 collection 선택 부품을 배치하면 옛 pseudo-glyph용 조상 padding·absolute icon 규칙에서 제외한다.」 — **Why (2026-11-06):** ListBoxItem의 새 선택 열에 CSS의 24px gutter가 남아 Canvas의 12px보다 12px 밀렸다. 체크↔라벨뿐 아니라 행 가장자리↔각 부품 좌표를 함께 검증한다.
- 「Picker Popover의 collision 여백은 트리거 폭을 보존할 수 있는 범위로 제한하고 위치·폭 상한에 함께 사용한다.」 — **Why (2026-11-05):** 부모 padding 0에서 전체 폭 Select와 고정 여백 12px이 충돌해 메뉴가 넘쳤고, 최소 폭만 제한하면 트리거보다 24px 좁아졌다. DOM과 Canvas 모두 실효 여백으로 배치하고 트리거·viewport 크기 변경을 반영해야 한다.

## 1. Skia 단일 렌더러 (ADR-900)

- 「grid 안내선·셀 교환은 `hidden` 또는 `display: none`인 자식을 배치 항목에서 제외한다.」 — **Why (2026-10-31):** Side 라벨의 CheckboxGroup·RadioGroup·SearchField에서 숨긴 Description·FieldError의 0 높이 상자를 포함해 실제 1행을 3행으로 계산하고 선택 영역 아래에 선 두 개를 그렸다.
- 「레이아웃 입력·편집 계산은 shared `layoutParticipation.ts`의 참여 판정을 사용한다. Grid·간격 표시는 조상의 표시 여부도 확인하고, 삭제·Hug 점유 계산과 숨긴 자식의 저작 Grid line 재매핑을 분리한다.」 — **Why (2026-10-31):** 숨긴 flex 자식이 가짜 간격 두 개를 만들고, 상위가 숨겨진 Grid에 셀 네 개가 남았으며, A/B/C 중 B를 숨긴 2열 Grid에서 2열 내용 삭제가 C 대신 B를 지웠다 (실제 엔진 회귀 재현).
- 「부분 갱신 영역은 device pixel 정수 경계로 바깥 정렬하고, clear·재렌더·standby 복사에 같은 AA 없는 clip을 쓴다. contributor 조회도 정렬된 영역을 scene 좌표로 역변환한다.」 — **Why (2026-10-30)**: 소수점 AA clip에서 clear와 SrcOver를 반복하면 불투명 경계 alpha가 255→191→171로 줄어 어두운 배경에 선택선 같은 잔상이 남았다 (실제 CanvasKit 재현).

## 2.6. Container style pipeline (ADR-907 Implemented)

- 「Canvas 글자 binding (`canvasBinding.ts` `bindings.text` — `textInset`) 의 글자 inset · 폭은 `catalogBoxModel` 의 변 padding + border 로 잡는다 — rule 의 `visual.paddingX` 를 직 …」 — **Why (2026-10-14)**: Button 에 네 변 padding 4 를 쓰면 배치 · DOM 은 상자를 줄이는데 글자만 `paddingX` 12 inset 에 24px 좁은 maxWidth 로 놓여 줄이 넘쳐 밖으로 나갔다 (사용자 Compare Mode 재현). Text · Label · Heading · Paragraph 는 inset 0 고정이라 padding-left 24 를 써도 글자가 상자 모서리에 붙었다.
- 「TextArea의 Prefix는 공통 FieldBox에서 첫 입력 줄에 정렬하고, Side Label 선택자는 Prefix Group 안의 입력도 인식한다.」 — **Why (2026-10-14)**: 한 줄용 center를 쓰면 rows=3에서 Prefix가 placeholder보다 20px 아래에 놓인다.
- 「Canvas 텍스트의 line-height는 자기 visual 다음 inheritedText를 읽고, 부모 변경 때 상속 leaf를 다시 계획한다. Canvas 검증은 상자 좌표와 글자 내부 여백을 …」 — **Why (2026-10-14)**: SelectValue는 버튼의 줄 높이를 상속한다. 측정에만 반영하면 상자는 중앙이어도 placeholder 글자가 어긋난다. 직접 형제 textarea만 찾는 CSS는 Prefix Group 삽입 후 매칭되지 않아 Side Label이 Canvas보다 22.5px 아래에 놓였다. Prefix Input의 paddingTop=0이 rule paint에서 누락되어 상자가 일치해도 placeholder에 기본 size 여백(S/M/L/XL: 2/4/8/12px)이 다시 붙었다.
- 「Canvas 증분 갱신은 엔진에 적용된 입력 snapshot (`getAppliedLayoutInput`) 전체를 비교한다. 형제 배치·줄바꿈 범위의 display/position 판정도 같은 입력 …」 — **Why (2026-10-14)**: Prefix Group은 기본 block에서 파생 flex로 바뀐다. 기본 상자로 판정하면 Prefix 텍스트 폭이 바뀌어도 Input의 Canvas 좌표가 남아 placeholder와 겹친다. box model·layout만 비교하면 한쪽 border와 Table의 파생 열 정보가 빠지고, 크기 변경만 따라가면 margin·grid 배치 뒤 형제가 과거 좌표에 남는다 (9개 재현).
- 「자기 타이포그래피를 Reset할 때도 현재 부모 체인에서 inheritedText를 다시 해석한다.」 — **Why (2026-10-14)**: Body를 Inter→Arial로 바꾼 뒤 Text의 Menlo를 Reset하면 상속 값이 비었지만, 재로드는 Arial이었다. 일곱 상속 키의 Reset/Undo/Redo를 fresh root와 비교한다.
- 「상속 Reset 검증은 해당 DOM 요소가 상속하는 키와 자체 CSS 기본값을 구분한다.」 — **Why (2026-10-14)**: Body 자간 4px에서 Text는 Reset 직후 DOM·Canvas 모두 4px였지만, 네이티브 ToggleButton은 normal을 복원한다. 텍스트를 담는 Body의 속성을 소비자가 거절하거나 ToggleButton 경계를 건너 상속하면 양쪽 결과가 달라진다.

## 9. 렌더 identity ↔ 편집 대상 분리 (ADR-248 catalog runtime — 2026-10-04 개정)

- 「증분 step 에서 「이 instance 의 template 이 바뀐 prop 을 묶는가」 는 노드 자신의 정의만이 아니라 record 가 접은 층 (`collapsedSourceIds`) 의 정의 전부로 판정한다 (`compositionRoot.ts` `bindingDependents …」 — **Why (2026-10-15)**: Create component 로 만든 TextField 컴포넌트의 instance 는 정의가 `accepts: {}`라 Label · Description · placeholder 쓰기가 Canvas · Preview 에 다음 구조 변경 뒤에야 반영됐다 (사용자 보고).`{label}` 을 묶는 composite 는 원본 (lib 컴포넌트 instance) 의 정의이고, record 는 그 층을 접어 가장 안쪽 primitive 정의를 든다.
- 「**root 에 붙인 구독은 root 교체를 따라간다**: breakpoint · 테마를 바꾸면 workspace 가 root 를 새로 만든다 (`workspace.subscribeRoot`). C …」 — **Why (2026-10-15)**: 미리보기 구독이 처음 root 에 남아, Tablet · Mobile 에서 Styles 드래그 (border · fill) 가 commit 전까지 그려지지 않았다 (사용자 보고).

## 10. 게이트/플래그 단일 registry (2026-08-15)

- 「**Why**: ADR-900 잔재 게이트 9개가 소비자 0건인 채 "토글할 수 있는 것" 으로 잘못 읽히며 수개월 잔존했고, 발견 수단이 수동 전수 스윕뿐이었다 …」 — **전수 스윕 기록 (2026-08-15, 커밋 `4da8ae0fc` · `67a7f085e` · `e3e47e490` · `126ef1cc6` · `32b65572b` · `334086843`)**: PixiJS 제거 (ADR-900) 뒤에도 PixiJS 존재를 전제한 판정이 남아, 에러 없이 늘 같은 값을 돌려줬다. 방향이 둘이다 — 상시 거짓 (당시 `ViewportController.isAttached()` · `appReady` · 빈 `elementRegistry` Map: 기능이 통째로 안 도는데 코드는 멀쩡하고 에러도 없다) 과 상시 참 (당시 `isUnifiedFlag()` 의 단락 평가: 표에 `false` 로 적힌 플래그 6개가 실제로는 참). 증상은 스크롤바 pan 추종 정지 · `panToPage` no-op, WebGL 컨텍스트 손실 알림이 한 번도 뜨지 않음 (리스너 등록 effect 의 유일한 재실행 신호가 상시 false 값이었다), 성능 계측 화면의 GPU 항목 상시 0 이었다.
- **진단 신호 (같은 스윕)**: 「가끔 안 된다」 가 아니라 「한 번도 안 된다」 인데 코드가 멀쩡해 보이면, 경로 중간의 boolean 게이트를 live 에서 직접 호출해 값을 찍는다 — 코드 독해는 「조건이 참일 때」 를 가정하게 된다.
- **판독자 0건을 grep 한 번으로 단정하지 않는다 (2026-08-15)**: `gpuMetrics.elementCount` 는 처음에 판독자 0건으로 봤지만 dev 프로파일러가 읽어 「요소 수: 0」 을 출력하고 있었다. 처방은 삭제가 아니라 실측 출처 배선이었다 (live 0 → 445, 커밋 `334086843`).
- **삭제 · 리네임이 가드를 죽인다 (2026-08-15, 2회)**: 파일 부재를 검사하던 정적 테스트가 디렉터리째 사라진 경로를 보며 영영 통과했고, flag 표에서 `false` 항목을 지우자 값 비교로 단락 평가 부재를 검증하던 테스트가 무력해졌다 (소스 텍스트 가드로 교체). 삭제 · 리네임 뒤에는 그 대상을 감시하던 테스트가 여전히 반응하는지 민감도로 확인한다.
- **이름이 같은 타입 (2026-08-15)**: 당시 `ComputedLayout` 이 둘이었다 — @pixi/layout 시대의 죽은 타입과 레이아웃 엔진 결과 타입. 이름만 보고 지우면 렌더 전체가 빠진다.
- 스윕 때 「의도된 보존」 으로 남긴 `canvas/gpu/` (GPUBackend · CanvasKitWebGLBackend) 는 `988e5177a` (2026-10-02, ADR-248 Phase 4e-9-1) 에서 삭제됐다.
