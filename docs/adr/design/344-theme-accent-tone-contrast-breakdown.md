# ADR-344 설계 상세 — Accent 원색과 Tone별 역할 대비

[ADR-344 본문](../344-theme-accent-tone-contrast.md) · Proposed · 2026-12-12

## 1. 현행 기준선과 경계

조사 기준은 `e0254b4ad8`이다. [ADR-302](../completed/302-theme-color-two-axis-spectrum-ladders.md)의 2축 생성기와 [ADR-227](../completed/227-multi-theme-token-set-collection.md)의 테마 소유권을 사용한다. 이번 변경은 그 위에서 신규 프로젝트의 D3 정책을 선택한다. 저장 필드는 기존 프리셋의 선택적 확장이며 선행 의존 방향과 소유 도메인은 그대로다. 완료된 ADR의 잔여 작업을 분리하는 절차는 없다.

### Palette

다음은 사용자에게 제시한 [Pantone Coated 공개 HEX 표](https://github.com/brettapeters/pantones/blob/master/pantone-coated.json) 기반 후보이다. 제품은 승인된 sRGB 값과 기존 tint ID만 사용한다. 번호는 대조용이며 공식 인쇄 데이터나 런타임 의존성이 아니다. 사용자 결정 1에서 확정한다.

| tint      | 참고 번호 | 선택 원색 | 현행 Light 채움 | 현행 Dark 채움 |
| --------- | --------- | --------- | --------------- | -------------- |
| red       | 1797 C    | `#CB333B` | `#CB3A40`       | `#CF4145`      |
| orange    | 158 C     | `#E87722` | `#B75700`       | `#AF5300`      |
| yellow    | 7408 C    | `#F6BE00` | `#8F6E00`       | `#886800`      |
| green     | 340 C     | `#00965E` | `#008351`       | `#007D4D`      |
| turquoise | 7716 C    | `#00968F` | `#007F79`       | `#007974`      |
| cyan      | 313 C     | `#0092BC` | `#007CA0`       | `#007597`      |
| blue      | 285 C     | `#0072CE` | `#1073CC`       | `#006DC5`      |
| indigo    | 2725 C    | `#685BC7` | `#7064CD`       | `#6A5DCA`      |
| purple    | 7442 C    | `#963CBD` | `#9E49C4`       | `#A24FC8`      |
| pink      | 219 C     | `#DA1884` | `#D61F82`       | `#D1007C`      |

**측정 방법.** 현행 생성 모듈을 로드하고 `createThemeDefinition`으로 만든 테마에 각 원색을 `color.accent` 사용자 토큰으로 주입했다. `NEUTRAL_PRESETS` 9개와 기본 글꼴로 `resolveThemeSnapshot`을 호출해 양 모드의 최종 색을 읽었다. 표의 뒤 두 열은 Neutral에서의 **현행** `accent-fill`이다. Dark Blue에서 `accent`는 `#1D78D0`이고 버튼은 `#006DC5`다. 앞서 본 패널 견본이나 일반 `accent`를 버튼의 실측값으로 쓰지 않는다.

- 180건에서 resolver 경고 0건, 휴지 채움과 원색의 HEX 일치 0건. Light에서 같은 원색의 `accent-fill`은 Tone 9종에 걸쳐 하나였다. 이 결과는 시각적 결함이나 모든 역할의 대비 통과를 뜻하지 않는다.
- 같은 스냅샷에서 원색과 배경 5개 각각의 `contrastRatio` 최솟값 ≥ 3, 전경 대비 ≥ 4.5를 동시에 검사했다. 흰 글자만 허용하면 Light 45 + Dark 27, 흑백 선택 시 Light 72 + Dark 72가 통과한다. 나머지는 Light Orange·Yellow, Dark Indigo·Purple이다. **144/180은 휴지 상태의 이론상 후보 수**다. 새 알고리즘의 결과나 전체 상태의 합격 수가 아니다.
- Neutral에서 Yellow 원색은 흰 글자 1.71, 검정 글자 12.28, Light 바탕 최솟값 1.61, Dark 최솟값 9.31이다. Dark에서 검정 글자와 원색을 우선하고 Light에서는 경계 대비를 위해 보정한다.
- 경계 입력 `#8C8CBB`의 Light 다섯 배경 최솟값은 Mist 2.997808, Mauve 3.005237이다. 표시용 반올림 전 값으로 각각 거부·허용해야 한다. 같은 색을 모든 Tone에서 다르게 만드는 검사는 두지 않는다.

### 코드 근거

아래 경로의 `catalog/`는 `packages/shared/src/catalog/`, `panels/`는 `apps/builder/src/builder/panels/` 기준이다.

| 위험 | 현재 경로                                                                                                                                                                                                                                                                                                                                         | 설계에 미치는 영향                                                                                               |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| R1   | [프로젝트 생성](../../../apps/builder/src/builder/catalogRuntime/project.ts#L56) · [프리셋 검증](../../../packages/shared/src/catalog/document/validation.ts#L2264) · [가상 테마와 투영](../../../packages/shared/src/catalog/runtime/theme.ts#L83)                                                                                               | 기존과 신규가 모두 빈 themeIds로 시작한다. 검증기는 알 수 없는 키를 거절하고 읽기 모델은 필드를 개별 복사한다.   |
| R2   | [Button](../../../packages/shared/src/catalog/generated/componentRulesTable.ts#L837) · [강조 선택](../../../packages/shared/src/catalog/generated/componentRulesTable.ts#L1184) · [달력](../../../packages/shared/src/catalog/generated/componentRulesTable.ts#L428) · [흰 전경](../../../packages/rendering/src/primitives/colorAliases.ts#L467) | 버튼, Badge, 선택 행, 달력의 invalid와 체크 표시가 전경을 공유한다. 전역 반전은 금지한다.                        |
| R2   | [기존 보정](../../../packages/shared/src/catalog/runtime/ladderGenerate.ts#L389) · [추천 팔레트](../../../packages/shared/src/catalog/runtime/paletteRoles.ts#L110) · [기존 키 전파](../../../packages/shared/src/catalog/runtime/resolveThemeSnapshot.ts#L471)                                                                                   | 현행 보정 뒤에 선택색·표면·전경이 바뀐다. 최종 맵에서 다시 검사해야 한다.                                        |
| R3   | [로드 조건](../../../packages/shared/src/catalog/runtime/themeLadders.ts#L66) · [Blue 예외](../../../packages/shared/src/catalog/runtime/resolveThemeSnapshot.ts#L179) · [설치 키](../../../packages/shared/src/catalog/runtime/theme.ts#L178) · [Preview 구독](../../../packages/shared/src/catalog/runtime/catalogPreviewSession.ts#L749)       | 현행 Blue·Neutral은 모듈 없이 Spectrum으로 완결된다. 새 모델에서 같은 예외를 타면 처음부터 잘못된 색으로 남는다. |

## 2. 저장 계약과 입력 선택

### 필드 하나, 마이그레이션 없음

| 상황             | 저장 및 읽기 결과                                                                                                                                                                                                                                                            |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 기존 실제 테마   | `ThemeEntry.preset.colorModel` 부재는 ADR-302이다. 이름·Tone·Accent·모드 수정, 복제·재저장 후에도 부재를 유지한다.                                                                                                                                                           |
| 기존 무테마 문서 | 기존 가상 테마를 표시한다. 첫 편집과 가상 테마 복제로 실체화할 때도 기존 정책이다. Undo는 원래 빈 목록을 복원한다.                                                                                                                                                           |
| 새 프로젝트      | Dashboard → `createCatalogProject` → `newCatalogProjectDocument`에서 유효한 project:theme ID의 Default 항목 하나를 넣고 `themeIds`와 `activeThemeId`를 연결한다. revision 0, 빈 tokenIds, 기존 기본 preset + `colorModel: "adaptive-v1"`. 초기 생성은 History 편집이 아니다. |
| 테마 복제·전환   | `duplicateTheme`는 원본의 모델과 토큰을 복사한다. 활성 테마의 필드로만 판단한다. 신규 테마의 첫 편집 Undo는 생성 시 Default를 남긴다. 마지막 테마 삭제를 막는 기존 패널 동작을 유지한다.                                                                                     |
| 유효하지 않은 값 | 저장 키가 있다면 문자열 `adaptive-v1`만 허용한다. null·오타·미지원 버전을 기존 모델로 간주하지 않는다. 문서와 별도 테마 읽기 경계에서 거절한다.                                                                                                                              |

선택 필드를 필수 `presetValues` 순회에 넣지 않는다. `catalogThemeDefinition`, `ThemeSnapshot`, 컬렉션 검사·복사, 패널의 preset 변환을 모두 대조한다. 모델은 생성·복제 정보다. 일반 patch로 바꾸거나 지우는 입력은 거절한다. 프로젝트 나이·이름·revision·색상값으로 추론하지 않는다. 전환 UI, 변환 명령, 로드시 재저장, 문서 일괄 변환이 없다.

현행 문서 형식과 라이브러리 원본 ID를 유지한다. 변경 전 지원하던 문서를 새 리더가 그대로 읽어야 한다. 라이브러리 토큰 추가가 기존 참조의 ID·값·유효성에 영향을 주는지 G1에서 검사한다. 일괄 contract 변경으로 기존 문서를 거절해 해결할 수 없다. 구버전의 엄격한 필드 검사는 새 문서를 거부하므로 Builder·Preview·Publish 리더를 먼저 맞춘다. 중단 시 새 쓰기만 끄고 이미 만들어진 문서를 읽는 기능은 남긴다.

### 기준색의 정본

- `adaptive-v1`은 shared의 버전별 표 하나에서 tint로 원색을 가져온다. 승인 후 해당 버전의 표를 덮어쓰지 않는다. `TINT_PRESETS`와 패널의 L=0.55 미리보기는 기존 모델에만 남긴다. 새 Blue도 원본 HEX에서 시작한다.
- 동일 키는 테마 토큰이 루트 토큰보다 우선한다. 유효한 `color.accent`가 있으면 Custom, 없으면 해당 모델의 tint이다. 현행 `normalizeThemeRgbHex`처럼 3·6·8자리 입력은 불투명 6자리로 정규화한다. 잘못된 상위 우선값은 경고 후 해당 tint로 간다. 무채색은 채도 0으로 처리한다.
- 루트에 원색이 있으면 지역 토큰 제거 시 그 값이 다시 보인다. 루트를 몰래 수정하거나 다른 테마의 색을 바꾸지 않는다. 새 모델에서 이 경우 프리셋 클릭은 해당 HEX를 지역 Custom으로 명시하고 재설정 시 상속을 표시한다. 일반적인 프리셋 전환은 지역 HEX 제거와 tint 변경을 한 명령으로 처리한다. 패널과 resolver가 동일한 해석을 쓴다.
- 원색·tint가 바뀌면 기존 명령의 추천 팔레트 해제 규칙을 유지한다. Tone·모드 변경은 선택한 5색을 보존하고 적용값만 다시 계산한다. 견본·추천 Tone·추천 팔레트 첫 칸은 원색, 적용 예시는 최종 역할 값을 사용한다. Tone 견본은 현행 Light 500단이다.

## 3. 역할 계산 계약

### 한 번의 스냅샷 해석

1. 기존 모델은 현재 계산과 경고를 유지한다. 새 모델은 `themeNeedsLadders`와 resolver가 같은 판정으로 Blue·Neutral까지 생성 모듈을 요청한다. 로드 대기 키와 완료 키를 구분하고 구독 시점이 늦어도 최신 정의로 재적용한다. 대기 seed는 저장·내보내기·검증의 최종값으로 쓰지 않는다. 오류는 대기 또는 실패로 노출한다.
2. Light·Dark 각각에 대해 Tone 13단과 층 순서, Light의 페이지 색온도, status·named의 기존 매핑을 유지한다. 16단 Accent 척도는 기존 색상각·채도 기반으로 생성하고 `--tint-N`, `--tone-N`은 계속 이 척도에서 낸다. 새 역할 계산에는 원본 HEX와 L을 별도로 넘긴다. 보정한 역할을 척도에 역으로 쓰지 않는다.
3. 루트와 테마 델타를 합쳐 명시 역할과 잠금 범위를 먼저 구한다. 같은 역할에서 직접 키 우선, 기존 `legacyColorRoles`의 전파는 직접 키가 없을 때만 적용한다. `focus.ring-color`의 기존 우선권도 유지한다. `color.accent`는 입력이다. 최종 페이지·층 토큰을 확정하고 역할 계산에 전달한다.
4. 아래 표의 역할을 결정한다. 추천 팔레트 적용 시 확정된 전경을 기준으로 `neutral-surface`와 `accent-subtle`을 만들고, 선택 표식에는 팔레트 3번째 색을 출발색으로 쓴다. 직접 고정된 면은 처음부터 제약에 포함한다. 팔레트가 생성한 면에 맞춰 다시 원색을 바꾸는 순환은 두지 않는다. 조건을 만족하지 못하는 자동 면은 해당 면을 보정한다.
5. 모든 명시값과 전파 결과를 보존한 최종 맵에서 색상쌍을 검사한다. DOM 변수 생성 전과 Skia 설치에 같은 맵을 쓴다. 생성기 중간 경고를 최종 통과로 해석하지 않는다. 명시 델타로 풀 수 없는 경우 모델·모드·역할·상대 역할·측정값 또는 측정 불가 사유를 snapshot 경고로 남기고 편집 패널에서 확인할 수 있게 한다.

### 역할과 상태

기본 배경 집합은 `page-background`, `base`, `layer-1`, `layer-2`, `elevated`이다. 역할 하나에 모드당 결과 하나를 둔다. 그림자·사진·사용자가 개별 지정한 노드의 배경, 투명 합성의 실제 픽셀은 이 집합 밖이다. `pasteboard`는 기존 부채 검사와 구분해 새 Accent 글자가 쓰이는 경우 검사한다.

| 역할                                       | 출발색과 제약                                                                                                                                                    |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `accent-fill` · `accent-fill-hover`        | 원색과 5개 배경 ≥ 3. 같은 `on-accent-fill`과 각 상태 ≥ 4.5. Button·LinkButton의 accent 채움, ActionButton·ToggleButton의 선택 + 강조 가지에 적용한다.            |
| `on-accent-fill`                           | 새 모델에서 흑백 공동 선택. 기존 모델은 항상 최종 `on-accent`를 따른다. 새 모델은 직접 지정한 전용 전경, 명시 `on-accent`, 자동 선택 순이다.                     |
| `accent`와 선택 행·Badge                   | 바깥 대비 ≥ 3과 공유 `on-accent` 글자 ≥ 4.5를 함께 만족시킨다. 전용 버튼 전경을 가져오지 않는다.                                                                 |
| `accent-content`와 hover                   | 링크·글자가 놓이는 층과 실제 조합 면에 ≥ 4.5. 선과 공유하면 글자 기준을 따른다.                                                                                  |
| `selection-accent` 및 hover · `focus-ring` | 표식과 안쪽 면 ≥ 3, 활성 면·포커스와 필요한 인접 배경 ≥ 3. 추천 팔레트의 표식도 양쪽을 동시에 검사한다.                                                          |
| 은은한 면·기타                             | `accent-subtle`은 기존 단계 또는 추천색에서 출발해 위에 놓인 글자 ≥ 4.5. primary·negative·disabled·outline·그라데이션·status·차트의 기존 역할 소유권은 유지한다. |

`buttonPaint`의 hover·pressed·focus-visible은 기존처럼 같은 상호작용 값을 쓴다. 새 pressed 토큰을 추가하지 않는다. `buttonStaticPaint`의 colored 채움도 같은 전경과 짝을 이룬다. static outline·disabled와 ActionButton의 overlay 분기는 기존 우선순위를 유지한다. 선택·hover·disabled 조합은 실제 최종 paint 분기로 검사한다.

### 후보 선택과 실패

- 비교 단위는 8비트 sRGB로 확정한 HEX이다. 원색은 변환 없이 첫 후보에 넣는다. 나머지는 OKLCH에서 h를 고정하고 L을 조정한다. 현재 `oklchToHexInGamut` 방식으로 필요한 만큼만 C를 줄인다. `contrastRatio`의 반올림 전 값으로 판정한다.
- 같은 배경 집합과 전경에 대해 허용 상대 휘도 구간을 먼저 교차한다. 배경 휘도 Y와 기준 r에 대해 후보 휘도는 `(Y + 0.05) / r − 0.05` 이하 또는 `r × (Y + 0.05) − 0.05` 이상이다. [0, 1] 밖을 제거한다. 전경 선택마다 기본·hover가 함께 가능한지 검사한다.
- 원색과 다른 상태 후보가 필요하면 L = 0…1을 1/400 간격으로 양방향 탐색한다. 중복 HEX를 제거하고 허용 경계 주변은 최대 12회 이분 탐색해 실제 HEX로 재검사한다. 후보별 배경 휘도는 재사용한다. 상태 후보 열을 미리 정렬해 휴지 × hover 전수 곱을 피한다.
- 휴지 상태 원색 일치 → 휴지의 원색 대비 OKLab 거리 최소 → 같은 전경으로 구분되는 hover의 목표 명도 차 0.06에 가까운 값 → 최저 글자 대비가 높은 조합 → 흰 전경 → HEX 사전순으로 결정한다. hover는 기본과 다른 HEX 및 OKLab 거리 ≥ 0.02를 통과 조건으로 두고 같은 거리면 Light에서 어둡게, Dark에서 밝게 한다. 이는 상태 식별을 위한 제품 기준이며 WCAG 수치가 아니다. 상태까지 풀리지 않으면 다음 휴지 후보를 검사한다.
- 극단·무채색 입력에도 명도가 증가하는 방향과 감소하는 방향을 모두 검사한다. 해가 없으면 영향을 받은 역할 묶음만 같은 Tone의 기존 보정값으로 되돌리고 명시값을 재적용한 뒤 실패를 기록한다. 명시 충돌, 비 HEX·알파 등 판정 불가, 순수 자동 생성 실패를 분리한다. 자동 실패는 fallback이 보여도 G2·G3에서 실패다.

## 4. 구현 순서와 파일 경계

`shared/`는 `packages/shared/src/`, `rendering/`은 `packages/rendering/src/`, `builder/`는 `apps/builder/src/builder/` 기준이다. 파일명은 변경 후보이며 새 생성기와 테스트의 이름은 제안이다. 구현 전 같은 담당자가 실패 조건을 먼저 고정하고 해당 변경으로 통과시킨다.

| 단계            | 주요 변경 후보                                                                                                                                                                                                                                                       | 완료 조건                                                                                                      |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 0 · 기준선      | 아래 기존 테스트와 실제 문서 표본, `catalog/__tests__/adr344Theme.test.ts`                                                                                                                                                                                           | G0. 현재 역할값·CSS 변수·지원 문서·편집 동작을 고정하고 실패 조건 확인                                         |
| 1 · 읽기와 저장 | `catalog/document/{types,validation}.ts`, `catalog/commands/project.ts`, `shared/types/catalog-style.types.ts`, `shared/theme/themesCollection.ts`, `catalog/runtime/theme.ts`, `panels/themes/catalog/catalogThemesHost.ts`                                         | G1. 필드가 있는 fixture와 기존 문서를 왕복한다. 실제 생성 기본값은 아직 바꾸지 않는다.                         |
| 2 · 생성        | `catalog/runtime/{themeLadders,resolveThemeSnapshot,ladderGenerate,paletteRoles,accentContrast,oklchToHex}.ts`, 새 `accentPresets.ts`와 `adaptiveAccent.ts`                                                                                                          | 사용자 결정 1~3 확정 후 G2. 표와 입력 해석은 패널도 공유하고 탐색 코드는 lazy 모듈에 둔다.                     |
| 3 · 역할과 UI   | `rendering/primitives/colorAliases.ts`, `rendering/tokens/tokenResolver.ts`, `catalog/generated/componentRulesTable.ts`, `panels/themes/{ThemesPanel,ThemeListSection,ThemeTokensSection}.tsx`, `themesHostContext.ts`, `recommendedTone.ts`, `suggestedPalettes.ts` | G3. 전경 역할과 소비자를 같이 연결한다. 패널의 선택·추천·적용·진단과 최종 맵을 대조한다.                       |
| 4 · 새 프로젝트 | `builder/catalogRuntime/project.ts`, Dashboard 생성 경로, `builder/catalogRuntime/__tests__/phase4eTheme.test.tsx`                                                                                                                                                   | G1 신규 생성 재확인. 독립된 기존 무테마 fixture를 유지하고 신규 문서에서만 실제 Default 테마를 생성한다.       |
| 5 · 동작과 비용 | `builder/catalogRuntime/builderTheme.ts`, `builder/main/CatalogBuilderCore.tsx`, `catalog/runtime/{themeMaps,catalogPreviewSession}.ts`, `apps/builder/src/preview/catalog/catalogPreviewApp.ts`, `apps/publish/src/{App.tsx,catalogSession.ts}`                     | 소비 경로는 우선 검증하고 불일치가 재현되면 수정한다. G4·G5 후 사용자 가시 변화와 제약을 CHANGELOG에 기록한다. |

단계 1~4의 불완전한 조합으로 새 프로젝트를 배포하지 않는다. 기존 테마에서 새 역할의 seed는 기존 전경과 같은 흰색이고, 명시값이 있으면 최종 `on-accent`에 맞춘다. alias 표에 Composition 전용 역할의 출처와 기본값을 선언하고 `{color.on-accent-fill}`을 `--fg-on-accent-fill`로 연결한다. 기존 Spectrum oracle 값은 바꾸지 않는다. `pnpm build:specs`와 `pnpm -F @composition/rendering validate:sync`로 생성한다. generated CSS·생성 색상표를 직접 수정하지 않는다.

## 5. 검증 계약

### G0 · G1 — 기존 문서와 신규 생성

- 기존 무테마, Blue·Neutral, 나머지 89개 preset, root·theme Custom, 추천 팔레트, 명시 배경·전경 편집, 혼합 모델 컬렉션을 별도 표본으로 고정한다. 예전 문서 fixture를 새 생성 함수로 다시 만들지 않는다. 기존 역할 HEX·CSS 변수·paint와 생성된 문서의 키 부재를 비교한다. 신규 전용 역할 추가 외의 차이는 실패다.
- 새 문서 하나에 Default 항목 한 개, 올바른 참조, revision 0, 초기 Undo 항목 0개를 검사한다. `updateTheme`, `setThemeToken`, `duplicateTheme`, 활성 전환과 이름 변경, Undo/Redo, 저장 후 재로드, 로컬 Publish 읽기를 검증한다. 같은 tint의 기존·신규 테마 사이에서도 설치 키가 달라야 한다.
- `workspace.execute`의 한 트랜잭션에서 변경 → commit → Canvas·DOM → 저장 대기열 → History → 구독자 → Autosave → Preview delta 순서를 유지한다. 무변경 클릭은 revision을 올리지 않는다. 별도 저장소·전환 플래그를 만들지 않는다.

### G2 · G3 — 수치와 역할 검증

| 집합      | 입력과 관찰                                                                                                                                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 기본 180  | 10색 × 9 Tone × 2모드. 원색·최종 역할·최저 대비·전경·조정 사유를 함께 남긴다. 유효 원색 보존은 독립적으로 원색을 고정한 상태에서 양쪽 전경과 허용 hover를 시험해 판정한다.                                         |
| 추천 720  | 각 조합에서 실제 패널의 4가지 추천을 생성하고 각각 적용한다. 선택 전후의 차트 8개·컨트롤·표식·글자·배경을 비교하고 팔레트가 `accent-fill`을 가리지 않음을 확인한다.                                                |
| Custom    | 프리셋 HEX 직접 입력과 프리셋 출력의 동등성, 흰색·검정·무채색·근접 회색·RGB 극단·3/8자리·잘못된 입력을 포함한다. `#8C8CBB`의 Mist/Mauve 경계와 Yellow의 두 모드를 고정한다. 입력 순서를 바꿔도 같은 결과여야 한다. |
| 명시 토큰 | root와 theme의 같은 키, `base`와 `page-background`, 직접 hover와 전파, `on-accent`와 전용 전경, `focus.ring-color` 충돌, 알파·비 HEX를 검사한다. 값 보존과 경고를 확인한다.                                        |
| 상태      | Button·LinkButton, ActionButton·ToggleButton 강조 선택, Badge, Link, ListBoxItem, Table Row, 선택·invalid 달력, Checkbox·Radio, 포커스. 공유 전경 누출·선택 해제·disabled·static 분기를 포함한다.                  |

- `catalog/__tests__/`의 `adr302SpectrumOracle.static.test.ts`, `adr302TwoAxis.static.test.ts`, `adr302ThemeLadders.test.ts`, `adr302HubRules.test.ts`, `paletteControlRoles.test.ts`, `chartPaletteDistinct.test.ts`, `catalogTokenExists.static.test.ts`, `themeCssVarsCoverSkia.static.test.ts`를 유지한다. 기존의 비상수 Light ≠ Dark 검사는 기존 모델에 남기고 새 모델은 제약을 만족하는 동일값을 허용한다.
- `adr302RulePairs.ts`에서 얻은 쌍과 상태별 실제 paint를 모두 본다. 기존 부채 목록을 늘리지 않는다. 새 정책의 변경 대상은 기존 dark 체크 표시 hover 예외까지 검사한다. 기존 무관한 부채는 변경 전후를 따로 기록한다. 명시값이 없는 경우 진단 0, 입력 고정으로 풀 수 없는 경우 정확한 쌍을 포함한 진단이 있어야 한다.
- 승인된 수치와 분기만 검증 기준으로 고정한다. 현행 기준선의 144건으로 새 결과를 미리 단정하지 않는다. 후보 검색·팔레트 적용 이후 검사에서 `NaN` 또는 누락된 색상쌍은 통과시키지 않는다.

### G4 · G5 — 실제 사용과 성능

1. 새 프로젝트를 열어 초기 Blue, Yellow + Neutral, Orange + Stone, Custom 경계색 + Mist/Mauve를 바꾼다. 추천 적용·해제, 토큰 재정의·복원, Undo/Redo, 복제·전환·재로드를 실행한다. 같은 세션에서 기존 프로젝트로 돌아가 스타일이 남지 않는지 본다.
2. 최초 로드 지연, 완료 후 구독, 로드 중 다른 테마 선택, 시스템 모드 변경과 페이지 색상 모드 재정의, Publish 세션 교체를 포함한다. 최종 CSS 변수와 Skia 토큰을 양 모드 전수 대조한다. 대표 상태는 Canvas와 Preview·로컬 Publish에서 버튼·선택 표식·링크를 관찰한다. 동일 sRGB 조건의 불투명 내부 픽셀은 채널당 차이 1 이하, 계산 색상은 HEX 동일을 요구한다. 글자 가장자리의 안티앨리어싱은 측정에서 제외한다.
3. 변경 전후 같은 기기·문서·캐시 조건으로 최초 로드, 연속 테마 전환, 무관한 편집 중 계산 횟수, 프레임 p50/p95/p99를 기록한다. 첫 로드와 전환은 구분한다. 설치 키가 유지되는 프레임에서 추가 탐색 0회, 초기 로드 3초 미만, p95 16.67ms 이하와 `pnpm gate:perf-ratchet`을 확인한다.
4. 관련 패키지별 Vitest, `pnpm run codex:typecheck`, `pnpm run codex:preflight`와 해당 시각 회귀 검사를 실행한다. 단계별 표본·재현 절차·한계를 기록한다. 실제 실행 뒤 본문에 Live Exercise를 남긴다.

설계 시 실행한 것은 §1의 현행 resolver와 수치 비교다. 새 모델의 구현·브라우저 동작·성능·배포 검증은 아직 수행하지 않았다.
