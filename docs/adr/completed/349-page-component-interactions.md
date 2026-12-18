# ADR-349: RAC 기반 페이지 컴포넌트 10개 추가·확장

## Status

Implemented — 2026-12-18 (Accepted — 2026-12-17)

사용자 요청: /create-adr (2026-12-17, 붙여넣은 데스크톱 인수인계)

> 앞서 정리한 UI SDK 컴포넌트 10개의 구현계획을 바탕으로 `/create-adr`를 진행해. 로컬 저장소의 최신 코드와 ADR 규칙을 확인하고, 신규 등록 5개와 기존 기능 확장 5개의 범위, RAC 조립 계약, 단계별 검증 기준을 ADR과 breakdown에 정리해. 구현은 설계 검토 후 진행하자.

범위는 앞선 비교분석에서 고른 10개와 기존 RAC 기반 등록·확장 방식이다. 2026-12-17 사용자 요청 `/goal ADR-349`로 착수한다. [설계 리뷰](../reviews/349.md)에서 HIGH 3건을 수리했고 미결 리뷰 항목은 0건이다. 개별 조합의 실행 범위는 G0에서 확인한다.

> 2026-12-17 — [설계 리뷰 Round 1](../reviews/349.md)의 HIGH 3건을 반영했다. 크롭 세션과 업로드 큐의 소유권, 공유 색상의 선택적 활성화, 작성 래퍼를 지나는 RAC 색상 context 전달을 Decision과 breakdown에 명시했다. 동작 검증은 G1·G2·G4에서 실행한다.

> 2026-12-17 — G0에서 설치 RAC 조합과 기존 프로젝트 기준선을 측정했다. Phase 1의 다섯 가족은 실제 Builder·Preview에서 구현자와 독립 평가자가 조작했다. 이후 사용자 답 「ui-sdk.dev 레퍼런스 패턴대로」로 열린 Menubar 전환 범위를 확정해 G3를 검증했다. [실행 기록](../design/349-page-component-interactions-breakdown.md#실행-기록)

> 2026-12-17 — G5의 Canvas 연속 pan·줌은 macOS WindowServer의 표시 시각을 기준으로 후보와 기준선 모두 p95 16.67ms를 확인했다. 모바일 WebKit에서는 Publish의 OTP 폼 제출과 리셋을 확인했다. 실제 SMS 수신 후 기기의 자동완성 제안 검증이 남았다. [통합 검증](../design/349-page-component-interactions-breakdown.md#phase-4--통합-검증-중-2026-12-17)

> 2026-12-18 — 신규 등록 5개의 속성과 실행 동작을 UI SDK 예제와 API 표에 대조해 보완했다. [속성·동작 대조 및 지원 범위](../design/349-page-component-interactions-breakdown.md#신규-컴포넌트-속성과-동작-보완-2026-12-18)

> 2026-12-18 — Implemented 승격. 검사 항목은 Builder 타입 검사, 관련 Vitest 77건, D1·D2·D3 대조 게이트다. Menubar·Navigation Menu의 D1 예외는 `ssot-d1-exceptions.md`의 닫힌 목록에 전문을 올렸고, 대조 게이트 `adr349D1Exception.static.test.ts`가 직접 쓰는 role·ARIA·키·핸들러를 목록과 맞춘다. 실기기 OTP SMS 자동완성은 LOW deferred다 — 모바일 WebKit의 폼 제출·리셋·`one-time-code` 속성은 확인했고, 기기 수신 경로는 실기기 확인 시 breakdown에 기록한다.

> 2026-12-18 — Password Input은 별도 원본이 아니라 TextField의 `type="password"` 설정으로 합쳤다 (사용자 결정 「근본안」). 보기·숨기기 버튼은 TextField 원본의 `bindingMaps`로 나타나고 팔레트 항목은 TextField의 시작점이다. [결정 표](../design/349-page-component-interactions-breakdown.md)

## Context

Composition 페이지 팔레트에는 Nav, Autocomplete, SearchField, ListBox, TextField, TokenField, Toolbar, ActionMenu, FileUpload가 있다. ColorPicker는 카탈로그에 있지만 현재 DOM 렌더러가 일반 컨테이너를 만든다. 비교 대상의 조작을 제공하려면 기존 부품을 묶어 바로 삽입할 수 있게 하고, 단일 상태 또는 파일 처리 경계가 필요한 곳은 해당 가족을 확장해야 한다. 근거는 [UI SDK 컴포넌트 목록](https://ui-sdk.dev/docs/react/components), [팔레트 순서](../../../apps/builder/src/builder/panels/components/paletteItems.ts), [ColorPicker 렌더러](../../../packages/shared/src/catalog/runtime/delegatedDom.runtime.ts)다.

- **D1**은 설치 RAC의 DOM·폼·focus·키보드 계약을 따른다. 브라우저 스크롤과 크롭 좌표 계산, 액션 디스패치는 제품 동작이며 RAC 부품에 연결한다. 추가 역할·ARIA·키 제어가 필요한 경우 해당 동작은 D1 예외 결정 대상이다.
- **D2**는 기존 카탈로그 binding과 S2/RAC 권위 순서를 따른다. 작성 속성, 원본 정의, 런타임 상태의 타입과 소유자를 명시한다.
- **D3**은 활성 component rules와 theme/token이 정본이다. 동일 작성 상태를 Canvas와 Preview·Publish가 각자 소비한다.
- 작성은 CatalogGraph 명령과 기존 저장 경로를 거친다. 새 프로젝트 형식이나 전역 명령 체계를 추가하지 않는다. 기존 ID와 원본 주소를 보존하고, 구조 변경이 필요한 경우 현재 라이브러리 계약 정책을 적용한다.
- 구현 측정은 동일 문서·뷰포트·DPR에서 기존 조작과 비교한다. Canvas 60 Hz floor(p95), 초기 로드 3초 미만이 기준이다. Publish 산출물 크기 변화는 가족별 추가 비용을 확인할 수 있게 기록한다.

## Alternatives Considered

| 대안                                  | 기술                                                                                                      | 성능                                                     | 유지보수                                                    | 마이그레이션                                                              |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------- |
| A. UI SDK 런타임 채택                 | HIGH — RAC와 별도 상호작용 모델의 DOM·포커스·폼 경계를 통합해야 한다                                      | MEDIUM — 프리뷰의 상호작용 의존성과 초기화가 늘어난다    | HIGH — 두 런타임의 이벤트와 대응표를 관리한다               | HIGH — 작성 트리와 UI SDK 부품 모델을 연결해야 한다                       |
| B. 기존 구조에 RAC 조합과 가족별 확장 | MEDIUM — 선택·입력·오버레이를 합칠 때 상태 소유자를 검증해야 한다                                         | MEDIUM — 이미지 디코드·재인코딩, 스크롤 관찰 비용이 있다 | MEDIUM — 기존 binding·원본·대상별 소비 경로를 함께 수정한다 | LOW — 주소 보존과 추가형 기본값을 우선하며 기존 계약 변경은 별도 검증한다 |
| C. 기존 부품의 삽입 조합만 제공       | HIGH — 단일 OTP 입력, 정확한 크롭 파일, 색상 동기화, 커서 구간 교체를 현재 삽입 조합만으로 보장할 수 없다 | LOW — 기존 실행 경로를 사용한다                          | LOW — 조합 정의 중심이다                                    | LOW — 기존 원본을 그대로 참조한다                                         |

UI SDK는 자체 behavior와 부품 조립을 제공한다. Adobe의 Command 예제는 RAC Autocomplete와 Dialog, Menu 조합을 제시하며, 페이지 액션 연결은 로컬 카탈로그에서 따로 검증해야 한다. [UI SDK 저장소](https://github.com/vercel-labs/ui) · [Adobe Autocomplete](https://react-aria.adobe.com/Autocomplete)

### Risk Threshold Check

| 대안 | HIGH 이상                  | 판정                                                     |
| ---- | -------------------------- | -------------------------------------------------------- |
| A    | 기술·유지보수·마이그레이션 | 중복 런타임과 구조 매핑 비용이 크다                      |
| B    | 대안 비교 단계에서 없음    | 가족별 동작을 설치 RAC 및 타겟 계약으로 선검증할 수 있다 |
| C    | 기술                       | 승인 대상의 상태·파일 처리에 필요한 실행 경로가 빠진다   |

A의 통합 지점은 `domBinding.runtime.ts`, `delegatedDom.runtime.ts`, `catalogRuntime/canvasBinding.ts`다. C의 한계는 `reusableOriginLibrary.ts`의 트리 정의, `tokenField.components.tsx`의 값 소유자, `packages/upload-engine/src/index.ts`의 파일 처리 계약에 각각 걸린다. B가 HIGH 위험을 낮추는 대안이므로 추가 대안 탐색을 종료한다.

## Decision

대안 B를 채택한다. Carousel·OTP Input·Image Cropper는 독립 타입 후보로 두고, Navigation Menu·Command는 삽입 가능한 재사용 원본으로 추가한다. Password Input·Color Picker·Trigger Menu·Menubar·Scroll Area는 현재 가족의 기능을 확장한다. RAC 조립 결과가 사용 시나리오를 충족하는지 확인한 뒤 각 가족의 등록·동작 구현으로 넘어간다.

- **Image Cropper**는 FileUpload의 직접 입력 부품으로 배치한다. Cropper 세션이 원본 선택과 크롭을 소유하고, FileUpload 인스턴스가 적용된 결과 File의 큐와 전송을 소유한다. 팔레트 원본은 이 조합을 삽입한다.
- **Color Picker**는 공유 모드를 명시한 인스턴스에서 루트의 초기 색과 RAC의 방문자 상태를 사용한다. 일반 삽입은 공유 모드로 제공하고, 모드가 없는 작성본은 자식별 색상을 읽는다. 허용된 작성 래퍼의 상속 플래그와 가장 가까운 Picker의 색상·변경 콜백을 함께 전달한다.

A는 두 상호작용 모델의 유지 비용 때문에 기각한다. C는 원본 조립만으로는 런타임 값·선택·업로드 계약을 충족하지 못해 기각한다. B의 잔존 위험은 기능 단위 조립 검증, 기존 문서·주소 검증, 세 타겟 확인으로 관리한다. 자동 재생·무한 반복, Command 하위 페이지·명령 그룹, 슬래시 명령, 크롭 손잡이 드래그는 첫 범위 밖이다. Navigation Menu는 레퍼런스 비교 후 사용자 수정 요청으로 방향, 호버·클릭 전용, 외부 클릭·키보드 닫힘, 중첩과 패널 배치를 범위에 포함한다. Menubar는 사용자 결정에 따라 UI SDK의 탭 진입·열린 메뉴 전환·포커스 복귀·포인터 전환 패턴을 적용한다.

> 구현 상세 — [ADR-349 breakdown](../design/349-page-component-interactions-breakdown.md)

## Risks

| ID  | 위험                                                                                                                                                                                                      | 심각도 | 대응        |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------- |
| R1  | TokenField 조합 또는 Menubar 조합에서 키·포커스 소유권이 겹친다. `tokenField.components.tsx`, `actionMenu.ts`, `domBinding.runtime.ts`에서 연결 지점을 확인한다.                                          | HIGH   | G0 및 G3    |
| R2  | 원본 변경으로 주소·slot·override가 끊긴다. `reusableOriginLibrary.ts`, `resolution/address.ts`, `runtime/storage.ts`에서 저장 경로를 확인한다.                                                            | HIGH   | G1          |
| R3  | 원본 선택이나 취소된 결과가 큐에 들어가거나 큐 활성화 때 입력 면이 사라진다. `intakeAdapters.tsx`, `delegatedDom.runtime.ts`, `FileUpload.runtime.ts`, `FileUpload.tsx`를 대조한다.                       | HIGH   | G4          |
| R4  | ColorPicker의 공유 모드가 기존 자식별 색상을 덮거나 프레임 Provider가 공유 값과 콜백을 가린다. `ColorPicker.binding.ts`, `s2PropAlignment.ts`, `providerContexts.ts`, `domBinding.runtime.ts`를 대조한다. | HIGH   | G1·G2 및 G5 |

## Gates

| Gate | 시점                     | 통과 조건                                                                                                                              | 실패 시 대안                                                                  |
| ---- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| G0   | 대상 가족 구현 전        | 설치 RAC 조합 예제에서 breakdown의 키·focus·폼·액션 연결 결과와 미지원 목록을 기록                                                     | 기존 계약으로 재조립. 첫 범위 조정이나 D1 예외가 필요하면 해당 결정만 올린다  |
| G1   | 등록·원본 변경 병합 전   | 실제 Builder 삽입·Layers·명령·Undo/Redo·저장/재열기, 기존 주소·독립 색상 보존, 공유 모드·초기 색 저장 검사 통과                        | 추가 원본과 비활성 기본값으로 보존하고 현행 버전 정책의 수용 조건을 다시 확인 |
| G2   | 팔레트·폼 단계 완료 전   | Carousel 탐색, Navigation Menu 링크, OTP·Password 폼, 작성 래퍼 안팎의 색상 동기화와 중첩 Picker 격리 검증                             | 색상 소유자·상속 플래그 합성 수정 후 브라우저 행 재실행                       |
| G3   | 검색·키보드 단계 완료 전 | Command 단일 액션 실행, TokenField IME·범위 교체, Menubar 포커스·메뉴 전환 결과 검증                                                   | G0에 기록된 조합 경계와 실패 상태를 대조                                      |
| G4   | 파일·스크롤 단계 완료 전 | Preview·Publish에서 원본·취소·무효화된 작업의 큐 유입 0건, 유효한 적용마다 결과 File 1개, 활성 큐 중 재선택과 중첩 스크롤·끝 추적 검증 | 선택 입력과 큐 연결, 작업 무효화, 스크롤 위치 보존 경로를 수리                |
| G5   | 최종 병합·Implemented 전 | 기존 preflight, 종속 테스트, 독립 평가자의 실제 Builder↔Preview·Publish 검증과 성능 기준선 대조                                        | 실패 가족을 다시 검증하고 승격 보류                                           |

## Consequences

### Positive

- 페이지 작성자는 신규 조합을 팔레트로 삽입하고 기존 명령과 원본 편집 흐름을 사용한다.
- 입력·선택·focus는 RAC 부품에서 읽으며, Canvas와 DOM은 같은 작성 계약을 사용한다.

### Negative

- 설치 RAC가 합성에 필요한 공개 계약을 제공하는지 먼저 확인해야 한다. 특히 TokenField와 열린 Menubar 전환의 결과에 따라 좁은 결정이 남을 수 있다.
- 세 타겟의 각 소비 경로, 기존 원본 주소, 페이지 세션과 비동기 파일의 수명까지 검증 범위에 포함한다.

### Live Exercise

2026-12-17, Playwright의 격리 Chrome에서 실제 Builder와 Preview를 조작하고, 내보낸 프로젝트를 독립 production Publish에서 열었다. Carousel 화면 밖 슬라이드 편집, Disclosure 링크·키보드, OTP·Password 폼 제출과 리셋, ColorPicker 공유·중첩 상태, Command 단일 실행 및 포커스 복귀, Trigger Menu 한글 IME·현재 구간 교체, Image Cropper 결과 파일 전송, 중첩 Scroll Area의 하단 추적과 위치 보존을 구현자 및 독립 평가자가 확인했다. 별도 Menubar 검증에서 RTL·세로·하위 메뉴, 열린 최상위 메뉴 간 전환, Escape·Tab·Shift+Tab 복귀·이탈, 포인터 전환을 확인했다. 신규 production Publish에서 같은 문서로 전환과 복귀를 다시 확인했다. Navigation Menu 후속은 독립 Builder·Preview와 새 Publish에서 가로·세로 배치, 호버·클릭 전용, 중첩 Escape 순서와 포커스, 이전 v2 ZIP의 링크를 확인했다. 동일 문서의 연속 pan·줌은 WindowServer에서 화면 픽셀 변화를 측정했고 후보 p95 16.67ms였다. OTP는 Builder에서 폼에 넣어 저장하고 v2 ZIP으로 내보낸 뒤 프로덕션 Publish를 모바일 WebKit으로 열었다. `001234`의 여섯 칸 표시, 제출값 보존과 리셋을 확인했다. 실기기의 SMS 자동완성 제안은 대기 중이다. 2026-12-18에는 같은 예제의 375px 화면에서 패널을 화면 안으로 배치하고, 공용 Viewport의 위치·크기 전환과 모션 감소, 스크롤로 마지막 링크에 도달하는 경로를 확인했다. [Phase별 검증 결과](../design/349-page-component-interactions-breakdown.md#실행-기록)

2026-12-18 후속 독립 검증에서 Builder Properties로 Command와 Navigation Menu를 편집하고 저장·재열기 후 Preview에서 검색 키워드·실행 후 열림 유지와 패널 정렬·경계 여백을 확인했다. Carousel의 페이지 표시 버튼과 포커스, OTP의 8칸·클립보드·칸 교체, Image Cropper의 투명 PNG 전송도 실제 Preview에서 각각 확인했다. [신규 등록 5개 검증](../design/349-page-component-interactions-breakdown.md#신규-컴포넌트-속성과-동작-보완-2026-12-18)
