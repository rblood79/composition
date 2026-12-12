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

### 전경색 선택의 결과 (사용자 결정 2)

위 측정을 프리셋별로 풀어 쓴 것이다. 원색의 흰 글자 · 검정 글자 대비는 Tone 과 무관하고, 바깥 대비 판정도 9 Tone 에서 같았다 (통과 수가 모두 9의 배수). 「원색 + 흰」 · 「원색 + 검정」 은 채움이 원색 그대로 남고 그 글자색으로 4.5 를 넘는 경우, 「보정」 은 채움 명도를 옮겨야 하는 경우다. 휴지 상태의 이론상 결과이며 hover 까지 풀면 달라질 수 있다.

| tint      | 흰 글자 | 검정 글자 | Light · 흑백 선택 (권장) | Light · 흰색 고정 | Dark · 흑백 선택 (권장) | Dark · 흰색 고정 |
| --------- | ------- | --------- | ------------------------ | ----------------- | ----------------------- | ---------------- |
| red       | 5.15    | 4.08      | 원색 + 흰                | 원색 + 흰         | 원색 + 흰               | 원색 + 흰        |
| orange    | 2.96    | 7.09      | 보정 (바깥 대비 미달)    | 보정              | 원색 + 검정             | 보정 (어둡게)    |
| yellow    | 1.71    | 12.28     | 보정 (바깥 대비 미달)    | 보정              | 원색 + 검정             | 보정 (어둡게)    |
| green     | 3.80    | 5.52      | 원색 + 검정              | 보정 (어둡게)     | 원색 + 검정             | 보정 (어둡게)    |
| turquoise | 3.65    | 5.76      | 원색 + 검정              | 보정 (어둡게)     | 원색 + 검정             | 보정 (어둡게)    |
| cyan      | 3.60    | 5.84      | 원색 + 검정              | 보정 (어둡게)     | 원색 + 검정             | 보정 (어둡게)    |
| blue      | 4.89    | 4.30      | 원색 + 흰                | 원색 + 흰         | 원색 + 흰               | 원색 + 흰        |
| indigo    | 5.37    | 3.91      | 원색 + 흰                | 원색 + 흰         | 보정 (바깥 대비 미달)   | 보정             |
| purple    | 5.71    | 3.68      | 원색 + 흰                | 원색 + 흰         | 보정 (바깥 대비 미달)   | 보정             |
| pink      | 4.72    | 4.44      | 원색 + 흰                | 원색 + 흰         | 원색 + 흰               | 원색 + 흰        |

- 흑백 선택이면 원색이 남는 조합은 144/180 이고, 그중 72 (Light 의 green · turquoise · cyan, Dark 의 orange · yellow · green · turquoise · cyan) 가 검정 글자다. 흰색 고정이면 이 72 가 「보정」 으로 넘어가 원색이 남는 조합은 72/180 이다.
- Dark 에서 흰 글자와 바깥 대비 3 을 같이 만족하는 채움의 상대 휘도는 약 0.147 ~ 0.183 이다 (9 Tone 의 가장 밝은 기본 배경 0.0156 ~ 0.0164 기준). 흰색 고정의 Dark 「보정」 은 모든 색이 이 좁은 띠로 모인다.
- 「바깥 대비 미달」 의 처리 (채움 보정 또는 원색 + 경계선) 는 사용자 결정 3 이다.
- **hover 까지 넣은 계산 (2026-12-12, 현행 배경 값 · 임시 실행)**: 채움의 hover 면에도 바깥 대비 3 · 같은 글자 4.5 · 휴지와 OKLab 거리 0.02 이상 (§3 「후보 선택과 실패」) 을 걸면, 위 표에서 바뀌는 것은 Dark 의 blue 하나다 — `#0072CE` + 흰 글자는 휴지는 통과하지만 조건에 맞는 hover 가 9 Tone 중 7 (Neutral 포함) 에서 없다 (Mauve · Stone 만 있음, 거리 0.021). 검정 글자는 4.30 이라 안 된다. 그래서 새 기본 조합 (Blue + Neutral) 의 Dark 버튼은 원색에서 조금 옮겨진다. 원색이 남는 조합은 흑백 선택 137/180 (Light 72 + Dark 65), 흰색 고정 65/180 이다. 나머지 「원색 + 흰」 · 「원색 + 검정」 칸은 hover 후보가 9 Tone 모두에 있다. hover 면에 바깥 대비를 요구하지 않으면 (글자 대비와 거리만) Dark blue 도 원색으로 남는다 — S2 자신은 Dark hover 에서 바깥 대비 2.40 이다. **사용자 결정 3 (2026-12-12) 이 이 쪽을 골랐다 — hover 에 바깥 대비를 요구하지 않는다 (원색 유지 144/180).**

### 코드 근거

아래 경로의 `catalog/`는 `packages/shared/src/catalog/`, `panels/`는 `apps/builder/src/builder/panels/` 기준이다.

| 위험 | 현재 경로                                                                                                                                                                                                                                                                                                                                                                    | 설계에 미치는 영향                                                                                                                                                                                                                                                                                                           |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1   | [프로젝트 생성](../../../apps/builder/src/builder/catalogRuntime/project.ts#L56) · [프리셋 검증](../../../packages/shared/src/catalog/document/validation.ts#L2264) · [가상 테마와 투영](../../../packages/shared/src/catalog/runtime/theme.ts#L83)                                                                                                                          | 기존과 신규가 모두 빈 themeIds로 시작한다. 검증기는 알 수 없는 키를 거절하고 읽기 모델은 필드를 개별 복사한다.                                                                                                                                                                                                               |
| R1   | [Code 보기 삭제 · 생성](../../../apps/builder/src/builder/catalogRuntime/codeViewStyles.ts#L1048) · [`theme.css` 생성](../../../packages/shared/src/codeView/files/theme.ts#L66) · [삭제 명령](../../../packages/shared/src/catalog/commands/project.ts#L931) · [패널의 마지막 테마 보호](../../../apps/builder/src/builder/panels/themes/catalog/catalogThemesHost.ts#L228) | Code 보기는 블록과 짝이 없는 테마를 지우고 새 블록을 4키 preset 으로 만든다. 테마 0개의 `theme.css` 는 빈 파일이라 블록을 모두 지운 편집이 왕복 비교를 통과한다. 삭제 명령은 0개를 허용하고 마지막 테마 보호는 패널에만 있다.                                                                                                |
| R2   | [Button](../../../packages/shared/src/catalog/generated/componentRulesTable.ts#L837) · [강조 선택](../../../packages/shared/src/catalog/generated/componentRulesTable.ts#L1184) · [달력](../../../packages/shared/src/catalog/generated/componentRulesTable.ts#L428) · [흰 전경](../../../packages/rendering/src/primitives/colorAliases.ts#L467)                            | 버튼, Badge, 선택 행, 달력의 invalid와 체크 표시가 전경을 공유한다. 전역 반전은 금지한다.                                                                                                                                                                                                                                    |
| R1   | [Code 보기 Tone 목록](../../../apps/builder/src/builder/catalogRuntime/codeViewStyles.ts#L900) · [문서의 9 Tone](../../../packages/shared/src/catalog/document/types.ts#L490)                                                                                                                                                                                                | Code 보기 파서의 Tone 목록이 5개 (slate · gray · zinc · neutral · stone) 다. `presetOf` 는 모든 블록에 돌므로 Mist · Mauve · Olive · Taupe 테마가 하나라도 있으면 `theme.css` 의 어떤 편집이든 `outsideVocabulary` 로 거절된다 (기존 문서에서도 재현 — Codex round 3). tint 10 · radius 5 · 모드 3 은 문서 검증 목록과 같다. |
| R2   | [달력 선택 칸 rule](../../../packages/shared/src/catalog/generated/componentRulesTable.ts#L428) · [수동 시트](../../../packages/shared/src/components/styles/RangeCalendar.css#L19) · [Canvas 달력 칠](../../../apps/builder/src/builder/catalogRuntime/ruleShapes.ts#L1235)                                                                                                 | 선택 칸이 `var(--accent)` · hover 는 검정 15% 혼합식 · 선택 + invalid 는 `var(--negative)` + 흰 글자다. rule 이 `{color.*}` 가 아니라 `var()` 글자라 쌍 목록 (`adr302RulePairs.ts`) 에 잡히지 않는다. Canvas 는 같은 rule 의 선택 · invalid 값을 읽는다.                                                                     |
| R2   | [패널 토큰 입력](../../../apps/builder/src/builder/panels/themes/themeTokenEditor.ts#L147) · [seed 값](../../../apps/builder/src/builder/panels/themes/themeTokenEditor.ts#L117) · [host 쓰기](../../../apps/builder/src/builder/panels/themes/catalog/catalogThemesHost.ts#L121)                                                                                            | 패널은 입력이 정적 Light seed 와 같으면 델타 삭제 (`entry: null`) 로 처리한다. 새 모델의 자동값은 테마마다 달라 이 비교가 뜻이 없고, 자동값과 같은 색으로 잠그려는 입력이 사라진다. Code 보기 토큰 경로는 축약하지 않는다.                                                                                                   |
| R2   | [기존 보정](../../../packages/shared/src/catalog/runtime/ladderGenerate.ts#L389) · [추천 팔레트](../../../packages/shared/src/catalog/runtime/paletteRoles.ts#L110) · [기존 키 전파](../../../packages/shared/src/catalog/runtime/resolveThemeSnapshot.ts#L471)                                                                                                              | 현행 보정 뒤에 선택색·표면·전경이 바뀐다. 최종 맵에서 다시 검사해야 한다.                                                                                                                                                                                                                                                    |
| R3   | [로드 조건](../../../packages/shared/src/catalog/runtime/themeLadders.ts#L66) · [Blue 예외](../../../packages/shared/src/catalog/runtime/resolveThemeSnapshot.ts#L179) · [설치 키](../../../packages/shared/src/catalog/runtime/theme.ts#L178) · [Preview 구독](../../../packages/shared/src/catalog/runtime/catalogPreviewSession.ts#L749)                                  | 현행 Blue·Neutral은 모듈 없이 Spectrum으로 완결된다. 새 모델이 Spectrum seed 를 그대로 타면 처음부터 잘못된 색으로 남는다.                                                                                                                                                                                                   |
| R3   | [사다리 출력](../../../packages/shared/src/catalog/runtime/resolveThemeSnapshot.ts#L284) · [Themes 패널](../../../apps/builder/src/builder/panels/themes/useToneLadders.ts#L20) · [Publish](../../../apps/publish/src/App.tsx#L209)                                                                                                                                          | `--tint-N` · `--tone-N` 은 역할과 별도로 생성 사다리에서 나오고 없으면 Spectrum 사다리다. Themes 패널은 견본용으로, Publish 는 문서를 읽기 전에 늘 생성 모듈을 요청한다.                                                                                                                                                     |

## 2. 저장 계약과 입력 선택

### 필드 하나, 마이그레이션 없음

| 상황             | 저장 및 읽기 결과                                                                                                                                                                                                                                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 기존 실제 테마   | `ThemeEntry.preset.colorModel` 부재는 ADR-302이다. 이름·Tone·Accent·모드 수정, 복제·재저장 후에도 부재를 유지한다.                                                                                                                                                                                                              |
| 기존 무테마 문서 | 기존 가상 테마를 표시한다. 첫 편집과 가상 테마 복제로 실체화할 때도 기존 정책이다. Undo는 원래 빈 목록을 복원한다.                                                                                                                                                                                                              |
| 새 프로젝트      | Dashboard → `createCatalogProject` → `newCatalogProjectDocument`에서 유효한 project:theme ID의 Default 항목 하나를 넣고 `themeIds`와 `activeThemeId`를 연결한다. revision 0, 빈 tokenIds, 기존 기본 preset + `colorModel: "adaptive-v1"`. 초기 생성은 History 편집이 아니다.                                                    |
| 테마 복제·전환   | `duplicateTheme`는 원본의 모델과 토큰을 복사한다. 활성 테마의 필드로만 판단한다. 신규 테마의 첫 편집 Undo는 생성 시 Default를 남긴다.                                                                                                                                                                                           |
| 원본 없는 생성   | Code 보기 `theme.css` 의 새 블록은 그 편집을 계획할 때의 활성 테마 모델을 잇는다 (`activeThemeId`, 없으면 첫 테마). 테마가 없는 기존 문서에서는 필드 없이 만든다. 패널의 「추가」 (활성 테마 복제) 와 같은 결과다. 이름으로도 자리로도 짝이 맞는 블록은 기존 테마의 수정이라 모델이 남는다 (`updateTheme` 은 preset 을 합친다). |
| 마지막 테마 삭제 | `removeTheme` 명령이 거절한다 — 지우면 테마가 0개가 되고 지우는 테마가 `adaptive-v1` 일 때. 패널의 기존 보호는 그대로 두고 명령이 같은 규칙을 갖는다. Code 보기에서 블록을 모두 지운 편집은 이 거절을 편집 거절 안내로 보인다. 기존 테마만 있는 프로젝트는 지금처럼 0개 (가상 테마) 로 돌아갈 수 있다.                          |
| 유효하지 않은 값 | 저장 키가 있다면 문자열 `adaptive-v1`만 허용한다. null·오타·미지원 버전을 기존 모델로 간주하지 않는다. 문서와 별도 테마 읽기 경계에서 거절한다.                                                                                                                                                                                 |

선택 필드를 필수 `presetValues` 순회에 넣지 않는다. `catalogThemeDefinition`, `ThemeSnapshot`, 컬렉션 검사·복사, 패널의 preset 변환을 모두 대조한다. 모델은 생성·복제 정보다. 일반 patch로 바꾸거나 지우는 입력은 거절한다. 프로젝트 나이·이름·revision·색상값으로 추론하지 않는다. 전환 UI, 변환 명령, 로드시 재저장, 문서 일괄 변환이 없다.

Code 보기 `theme.css` 는 모델을 쓰지 않는다 — 블록의 preset 속성은 지금의 `color-scheme` · `--theme-tint` · `--theme-neutral` · `--theme-radius` 그대로이고 기존 문서의 출력이 바뀌지 않는다. 코드로 모델을 고르거나 바꾸는 길을 열지 않는다 (전환 도구 없음과 같은 이유). 그래서 모델은 위 표의 두 규칙 (활성 테마를 잇기 · 마지막 테마 삭제 거절) 으로만 지켜진다. Code 보기의 필드 대응표 (`codeView/fieldCoverage.ts` `THEME_COVERAGE.preset` — 지금 「preset 의 4 키」) 에는 `colorModel` 이 코드에 없는 이유를 적는다 (문서 필드가 말없이 코드에서 빠지지 않게 하는 ADR-296 의 표다). 테마 목록을 쓰는 곳은 `createTheme` · `removeTheme` 명령과 새 문서 생성 셋뿐이다 (`themeIds` 쓰기 grep, 2026-12-12 — 테스트 fixture 제외).

현행 문서 형식과 라이브러리 원본 ID를 유지한다. 변경 전 지원하던 문서를 새 리더가 그대로 읽어야 한다. 라이브러리 토큰 추가가 기존 참조의 ID·값·유효성에 영향을 주는지 G1에서 검사한다. 일괄 contract 변경으로 기존 문서를 거절해 해결할 수 없다. 구버전의 엄격한 필드 검사는 새 문서를 거부하므로 Builder·Preview·Publish 리더를 먼저 맞춘다. 중단 시 새 쓰기만 끄고 이미 만들어진 문서를 읽는 기능은 남긴다.

### 기준색의 정본

- `adaptive-v1`은 shared의 버전별 표 하나에서 tint로 원색을 가져온다. 승인 후 해당 버전의 표를 덮어쓰지 않는다. `TINT_PRESETS`와 패널의 L=0.55 미리보기는 기존 모델에만 남긴다. 새 Blue도 원본 HEX에서 시작한다.
- 동일 키는 테마 토큰이 루트 토큰보다 우선한다. 유효한 `color.accent`가 있으면 Custom, 없으면 해당 모델의 tint이다. 현행 `normalizeThemeRgbHex`처럼 3·6·8자리 입력은 불투명 6자리로 정규화한다. 잘못된 상위 우선값은 경고 후 해당 tint로 간다. 무채색은 채도 0으로 처리한다.
- 루트에 원색이 있으면 지역 토큰 제거 시 그 값이 다시 보인다. 루트를 몰래 수정하거나 다른 테마의 색을 바꾸지 않는다. 새 모델에서 이 경우 프리셋 클릭은 해당 HEX를 지역 Custom으로 명시하고 재설정 시 상속을 표시한다. 일반적인 프리셋 전환은 지역 HEX 제거와 tint 변경을 한 명령으로 처리한다. 패널과 resolver가 동일한 해석을 쓴다.
- 원색·tint가 바뀌면 기존 명령의 추천 팔레트 해제 규칙을 유지한다. Tone·모드 변경은 선택한 5색을 보존하고 적용값만 다시 계산한다. 견본·추천 Tone·추천 팔레트 첫 칸은 원색, 적용 예시는 최종 역할 값을 사용한다. Tone 견본은 현행 Light 500단이다.

## 3. 역할 계산 계약

### 한 번의 스냅샷 해석

1. 기존 모델은 현재 계산과 경고를 유지한다. 새 모델은 `themeNeedsLadders`와 resolver가 같은 판정으로 Blue·Neutral까지 생성 모듈을 요청한다. 예외는 새 프로젝트의 기본 조합 하나다 — 기본 tint · Neutral 에 `color.accent` · 추천 팔레트 · 색 델타 (root 포함) 가 하나도 없으면 입력이 고정이므로, 생성기 결과 전체 — 역할 값 두 벌과 두 축 사다리 (Accent 16단 · Tone 13단, 모드별) — 를 생성 파일 (seed) 로 싣고 모듈 없이 완결한다 (기존 Blue · Neutral 의 Spectrum seed 와 같은 방식). 새 프로젝트를 처음 열 때 대기 seed 로 그렸다가 다시 칠하는 일이 없다. seed 는 생성기 출력과 같아야 하고 (G2 — 역할 HEX 만이 아니라 `cssVars` 전체) 손으로 고치지 않는다. 역할만 싣고 사다리를 빼면 `--tint-N` 이 Spectrum 값으로 남는다 — 현행 resolver 로 Spectrum 기본과 `#0072CE` 의 생성 사다리를 비교하면 두 모드 32개 중 31개가 다르다 (Light `--tint-900` `#3B63FB` ↔ `#1073CC`, Codex round 3). 생성기가 shared 의 lazy 모듈이라 seed 스크립트도 shared 에 둔다 — rendering 의 `build:specs` 사슬 (rendering 은 shared 를 읽지 못한다) 과 다른 스크립트다. 기본 tint 는 사용자 결정 1 이 정해진 뒤에 고정한다. 색 델타는 역할 계산의 입력 (배경 · 잠긴 역할) 이라 하나라도 있으면 모듈을 요청한다. 로드 대기 키와 완료 키를 구분하고 구독 시점이 늦어도 최신 정의로 재적용한다. 대기 seed는 저장·내보내기·검증의 최종값으로 쓰지 않는다. 오류는 대기 또는 실패로 노출한다.
2. Light·Dark 각각에 대해 Tone 13단과 층 순서, Light의 페이지 색온도, status·named의 기존 매핑을 유지한다. 16단 Accent 척도는 기존 색상각·채도 기반으로 생성하고 `--tint-N`, `--tone-N`은 계속 이 척도에서 낸다. 척도의 입력 (c, h) 는 프리셋이든 Custom 이든 같은 원색 HEX 에서 읽는다 — 같은 HEX 를 프리셋으로 고르거나 직접 입력해도 역할과 사다리가 같다 (seed 경로 포함). 새 역할 계산에는 원본 HEX와 L을 별도로 넘긴다. 보정한 역할을 척도에 역으로 쓰지 않는다.
3. 루트와 테마 델타를 합쳐 명시 역할과 잠금 범위를 먼저 구한다. 같은 역할에서 직접 키 우선, 기존 `legacyColorRoles`의 전파는 직접 키가 없을 때만 적용한다. `focus.ring-color`의 기존 우선권도 유지한다. `color.accent`는 입력이다. 최종 페이지·층 토큰을 확정하고 역할 계산에 전달한다. 새 모델에서 색 토큰은 값이 자동값이나 seed 와 같아도 「있음」 자체가 잠금이다. 그래서 `adaptive-v1` 테마의 패널 색 입력은 축약하지 않고 그대로 저장하며, 잠금은 토큰 목록의 삭제 (재설정) 로만 푼다. 패널이 보이는 기본값도 정적 seed 가 아니라 그 테마의 해석된 자동값이다. 기존 모델의 「seed 와 같으면 델타 삭제」 는 그대로 둔다. Code 보기는 지금도 쓴 값을 그대로 저장한다.
4. 아래 표의 역할을 결정한다. 추천 팔레트 적용 시 확정된 전경을 기준으로 `neutral-surface`와 `accent-subtle`을 만들고, 선택 표식에는 팔레트 3번째 색을 출발색으로 쓴다. 직접 고정된 면은 처음부터 제약에 포함한다. 팔레트가 생성한 면에 맞춰 다시 원색을 바꾸는 순환은 두지 않는다. 조건을 만족하지 못하는 자동 면은 해당 면을 보정한다.
5. 모든 명시값과 전파 결과를 보존한 최종 맵에서 색상쌍을 검사한다. DOM 변수 생성 전과 Skia 설치에 같은 맵을 쓴다. 생성기 중간 경고를 최종 통과로 해석하지 않는다. 명시 델타로 풀 수 없는 경우 모델·모드·역할·상대 역할·측정값 또는 측정 불가 사유를 snapshot 경고로 남기고 편집 패널에서 확인할 수 있게 한다.

### 역할과 상태

기본 배경 집합은 `page-background`, `base`, `layer-1`, `layer-2`, `elevated`이다. 역할 하나에 모드당 결과 하나를 둔다. 그림자·사진·사용자가 개별 지정한 노드의 배경, 투명 합성의 실제 픽셀은 이 집합 밖이다. `pasteboard`는 기존 부채 검사와 구분해 새 Accent 글자가 쓰이는 경우 검사한다.

| 역할                                                         | 출발색과 제약                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `accent-fill` · `accent-fill-hover`                          | 원색과 5개 배경 ≥ 3 — 휴지 면만 (사용자 결정 3, 2026-12-12: hover 면은 바깥 대비를 요구하지 않는다). 같은 `on-accent-fill`과 각 상태 ≥ 4.5, hover 는 휴지와 OKLab 거리 ≥ 0.02. Button·LinkButton의 accent 채움, ActionButton·ToggleButton의 선택 + 강조 가지, 달력의 선택 칸 (Calendar 선택 날짜 · RangeCalendar 범위 시작 · 끝) 에 적용한다. |
| `on-accent-fill`                                             | 새 모델에서 흑백 공동 선택. 기존 모델은 항상 최종 `on-accent`를 따른다. 새 모델은 직접 지정한 전용 전경, 명시 `on-accent`, 자동 선택 순이다.                                                                                                                                                                                                  |
| `accent` · `accent-hover` · `accent-pressed`와 선택 행·Badge | 바깥 대비 ≥ 3과 공유 `on-accent` 글자 ≥ 4.5를 함께 만족시킨다. hover · pressed 면은 `on-accent` 글자 ≥ 4.5 다 — 소비처는 ListBoxItem 의 선택 + pressed (`componentRulesTable.ts:8960` `var(--accent-pressed)`) 와 수동 시트 `RangeCalendar.css` (아래 「달력 선택 칸」 정렬 뒤에는 빠진다) 다. 전용 버튼 전경을 가져오지 않는다.              |
| `accent-content`와 hover                                     | 링크·글자가 놓이는 층과 실제 조합 면에 ≥ 4.5. 선과 공유하면 글자 기준을 따른다.                                                                                                                                                                                                                                                               |
| `selection-accent` 및 hover · `focus-ring`                   | 표식과 안쪽 면 ≥ 3, 활성 면·포커스와 필요한 인접 배경 ≥ 3. 추천 팔레트의 표식도 양쪽을 동시에 검사한다.                                                                                                                                                                                                                                       |
| 은은한 면·기타                                               | `accent-subtle`은 기존 단계 또는 추천색에서 출발해 위에 놓인 글자 ≥ 4.5. primary·negative·disabled·outline·그라데이션·status·차트의 기존 역할 소유권은 유지한다.                                                                                                                                                                              |

`buttonPaint`의 hover·pressed·focus-visible은 기존처럼 같은 상호작용 값을 쓴다. 새 pressed 토큰을 추가하지 않는다. `buttonStaticPaint`의 colored 채움도 같은 전경과 짝을 이룬다. static outline·disabled와 ActionButton의 overlay 분기는 기존 우선순위를 유지한다. 선택·hover·disabled 조합은 실제 최종 paint 분기로 검사한다.

### 달력 선택 칸 (사용자 결정 2026-12-12 「S2와 같게 맞춤」)

달력 선택 칸의 rule 은 두 모델이 같이 쓴다. 새 역할 값만 고쳐서는 닫히지 않으므로 rule 을 설치된 S2 `Calendar.tsx:239-247` (`cellInnerStyles` — 선택 칸 `accent-900 / 700`, hover · pressed · focus `accent-1000 / 600`, invalid `negative-900 / 700`, 그 hover `negative-1000 / 600`) 와 같은 단의 기존 역할로 바꾼다. 새 역할은 만들지 않는다. Calendar 의 선택 날짜와 RangeCalendar 의 범위 시작 · 끝 칸 (수동 시트 `RangeCalendar.css`) 이 대상이고, 선택 칸 위에 얹히는 오늘 표시도 같이 바꾼다. 범위 가운데 띠와 그 위의 오늘 표시 (`--accent`), 선택 안 한 칸은 그대로다.

| 상태                                                                            | 지금                                                                                                 | 바꾼 뒤                                                             |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| 선택 칸의 면                                                                    | `--accent`                                                                                           | `accent-fill`                                                       |
| 선택 + hover · pressed · focus-visible                                          | Calendar: `--accent` 85% + 검정 15% (혼합식, hover 만) · RangeCalendar 시작 · 끝: `--accent-pressed` | `accent-fill-hover` (S2 는 세 상태가 같은 단)                       |
| 선택 칸의 글자                                                                  | `--fg-on-accent`                                                                                     | `on-accent-fill`                                                    |
| 선택 + invalid 의 면                                                            | `--negative` (글자 역할)                                                                             | `negative-fill`                                                     |
| 선택 + invalid + hover                                                          | `--negative` 그대로 (invalid 규칙이 hover 뒤에 실린다)                                               | `negative-fill-hover`                                               |
| 선택 + invalid 의 글자                                                          | `--fg-on-accent`                                                                                     | `on-negative`                                                       |
| 선택 칸 위 오늘 표시 (`::after` — Calendar 선택 날짜 · RangeCalendar 시작 · 끝) | `--fg-on-accent`                                                                                     | 그 칸의 글자 역할 (`on-accent-fill`, invalid 면 위는 `on-negative`) |

- **기존 프로젝트도 바뀐다** (기본 preset · Neutral 실측, 현행 resolver): Light 선택 칸은 그대로 (`#3b63fb`), Dark 선택 칸 `#4069fd` → `#345bf8`, hover 는 혼합식 (Light `#3254d5` · Dark `#3659d7`) → `#274dea` · `#2549e5`, 선택 + invalid 는 Light 그대로 (`#d73220`) · Dark `#fc432e` → `#cd2e1d`. Dark 선택 + invalid 의 흰 글자 대비가 3.51 → 5.24 로 4.5 를 넘는다. 이것이 §5 「기존 paint 무변화」 의 유일한 예외다.
- 기존 모델에서 보장하는 것은 글자 대비 4.5 까지다 (네 면 × 흰 글자: Light 4.81 · 6.30 · 4.81 · 6.31, Dark 5.25 · 6.64 · 5.24 · 6.65). 바깥 대비 3 은 기존 모델에서 보장하지 않는다 — Spectrum 값 자체가 Dark hover 에서 2.40 이다. 새 모델은 위 역할 표대로 `accent-fill` 이 바깥 대비 3 까지, `accent-fill-hover` 는 글자 대비까지 만족한다 (사용자 결정 3). status 역할 (`negative-fill` 계열) 은 두 모델에서 값이 같고 이 ADR 이 바깥 대비를 보장하지 않는다.
- 새 모델에서 달력 선택 칸의 글자는 버튼과 같은 `on-accent-fill` 이다 — 사용자 결정 2 의 표가 달력 선택 칸에도 그대로 적용된다 (예: Green + Light 는 원색 + 검정 글자).
- Canvas 는 hover 를 그리지 않는다. 선택 · 선택 + invalid · 오늘 표시는 같은 rule 값을 읽으므로 (`catalogCalendarGridPaintProps` — 칸의 `background` 와 `::after` 의 `background`) rule 을 고치면 두 소비자가 같이 바뀐다. 고칠 곳은 넷이다 — `CALENDAR_CELL_STATE` (선택 칸의 면 · 글자), Calendar rule 의 `::after` (오늘 표시), RangeCalendar rule 의 `::after` (시작 · 끝 칸의 오늘 표시), 수동 시트 `RangeCalendar.css` (시작 · 끝 칸의 면 · 글자). 새 모델에서 검정 글자가 된 칸에 흰 오늘 표시가 남지 않게 넷을 같이 바꾼다.
- 같은 모양의 기존 미달이 하나 더 있다 — DateField 의 invalid 세그먼트 focus 가 `var(--negative)` 면 + 흰 글자다 (`componentRulesTable.ts:5693-5696`, Dark 3.51). Accent 와 무관한 status 쌍이라 이 ADR 에서 고치지 않고 G0 기준선에 기존 부채로 적는다.

### 후보 선택과 실패

- 비교 단위는 8비트 sRGB로 확정한 HEX이다. 원색은 변환 없이 첫 후보에 넣는다. 나머지는 OKLCH에서 h를 고정하고 L을 조정한다. 현재 `oklchToHexInGamut` 방식으로 필요한 만큼만 C를 줄인다. `contrastRatio`의 반올림 전 값으로 판정한다.
- 같은 배경 집합과 전경에 대해 허용 상대 휘도 구간을 먼저 교차한다. 배경 휘도 Y와 기준 r에 대해 후보 휘도는 `(Y + 0.05) / r − 0.05` 이하 또는 `r × (Y + 0.05) − 0.05` 이상이다. [0, 1] 밖을 제거한다. 전경 선택마다 기본·hover가 함께 가능한지 검사한다.
- 원색과 다른 상태 후보가 필요하면 L = 0…1을 1/400 간격으로 양방향 탐색한다. 중복 HEX를 제거하고 허용 경계 주변은 최대 12회 이분 탐색해 실제 HEX로 재검사한다. 후보별 배경 휘도는 재사용한다. 상태 후보 열을 미리 정렬해 휴지 × hover 전수 곱을 피한다.
- 휴지 상태 원색 일치 → 휴지의 원색 대비 OKLab 거리 최소 → 같은 전경으로 구분되는 hover의 목표 명도 차 0.06에 가까운 값 → 최저 글자 대비가 높은 조합 → 흰 전경 → HEX 사전순으로 결정한다. hover는 기본과 다른 HEX 및 OKLab 거리 ≥ 0.02를 통과 조건으로 두고 같은 거리면 Light에서 어둡게, Dark에서 밝게 한다. 이는 상태 식별을 위한 제품 기준이며 WCAG 수치가 아니다. 상태까지 풀리지 않으면 다음 휴지 후보를 검사한다.
- 극단·무채색 입력에도 명도가 증가하는 방향과 감소하는 방향을 모두 검사한다. 해가 없으면 영향을 받은 역할 묶음만 같은 Tone의 기존 보정값으로 되돌리고 명시값을 재적용한 뒤 실패를 기록한다. 명시 충돌, 비 HEX·알파 등 판정 불가, 순수 자동 생성 실패를 분리한다. 자동 실패는 fallback이 보여도 G2·G3에서 실패다.

## 4. 구현 순서와 파일 경계

`shared/`는 `packages/shared/src/`, `rendering/`은 `packages/rendering/src/`, `builder/`는 `apps/builder/src/builder/` 기준이다. 파일명은 변경 후보이며 새 생성기와 테스트의 이름은 제안이다. 구현 전 같은 담당자가 실패 조건을 먼저 고정하고 해당 변경으로 통과시킨다.

| 단계            | 주요 변경 후보                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | 완료 조건                                                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 · 기준선      | 아래 기존 테스트와 실제 문서 표본, `catalog/__tests__/adr344Theme.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                   | G0. 현재 역할값·CSS 변수·지원 문서·편집 동작을 고정하고 실패 조건 확인                                                                      |
| 1 · 읽기와 저장 | `catalog/document/{types,validation}.ts`, `catalog/commands/project.ts` (`removeTheme` 거절 포함), `shared/types/catalog-style.types.ts`, `shared/theme/themesCollection.ts`, `catalog/runtime/theme.ts`, `panels/themes/catalog/catalogThemesHost.ts`, `builder/catalogRuntime/{codeViewStyles,codeViewApply}.ts` (Tone 목록 = 문서의 `NEUTRAL_PRESETS` 포함), `shared/codeView/files/theme.ts` (출력 무변경 확인), `shared/codeView/fieldCoverage.ts`                                                      | G1. 필드가 있는 fixture와 기존 문서를 왕복한다. Code 보기의 추가 · 삭제 · 이름 변경이 모델을 지킨다. 실제 생성 기본값은 아직 바꾸지 않는다. |
| 2 · 생성        | `catalog/runtime/{themeLadders,resolveThemeSnapshot,ladderGenerate,paletteRoles,accentContrast,oklchToHex}.ts`, 새 `accentPresets.ts`와 `adaptiveAccent.ts`, 기본 조합의 생성 seed 파일과 그 생성 스크립트                                                                                                                                                                                                                                                                                                   | 사용자 결정 1~3 확정 후 G2. 표와 입력 해석은 패널도 공유하고 탐색 코드는 lazy 모듈에 둔다. seed 는 첫 화면 모듈이 읽는다.                   |
| 3 · 역할과 UI   | `rendering/primitives/colorAliases.ts`, `rendering/tokens/tokenResolver.ts`, `catalog/generated/componentRulesTable.ts`, `panels/themes/{ThemesPanel,ThemeListSection,ThemeTokensSection}.tsx`, `themesHostContext.ts`, `themeTokenEditor.ts`, `recommendedTone.ts`, `suggestedPalettes.ts`, 달력 선택 칸 — rule 의 `CALENDAR_CELL_STATE` · Calendar · RangeCalendar 의 `::after` 오늘 표시 · 수동 시트 `shared/components/styles/RangeCalendar.css` · `builder/catalogRuntime/ruleShapes.ts` (읽는 값 확인) | G3. 전경 역할과 소비자를 같이 연결한다. 패널의 선택·추천·적용·진단과 최종 맵을 대조한다.                                                    |
| 4 · 새 프로젝트 | `builder/catalogRuntime/project.ts`, Dashboard 생성 경로, `builder/catalogRuntime/__tests__/phase4eTheme.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                           | G1 신규 생성 재확인. 독립된 기존 무테마 fixture를 유지하고 신규 문서에서만 실제 Default 테마를 생성한다.                                    |
| 5 · 동작과 비용 | `builder/catalogRuntime/builderTheme.ts`, `builder/main/CatalogBuilderCore.tsx`, `catalog/runtime/{themeMaps,catalogPreviewSession}.ts`, `apps/builder/src/preview/catalog/catalogPreviewApp.ts`, `apps/publish/src/{App.tsx,catalogSession.ts}`                                                                                                                                                                                                                                                             | 소비 경로는 우선 검증하고 불일치가 재현되면 수정한다. G4·G5 후 사용자 가시 변화와 제약을 CHANGELOG에 기록한다.                              |

단계 1~4의 불완전한 조합으로 새 프로젝트를 배포하지 않는다. 기존 테마에서 새 역할의 seed는 기존 전경과 같은 흰색이고, 명시값이 있으면 최종 `on-accent`에 맞춘다. alias 표에 Composition 전용 역할의 출처와 기본값을 선언하고 `{color.on-accent-fill}`을 `--fg-on-accent-fill`로 연결한다. 기존 Spectrum oracle 값은 바꾸지 않는다. `pnpm build:specs`와 `pnpm -F @composition/rendering validate:sync`로 생성한다. generated CSS·생성 색상표를 직접 수정하지 않는다.

## 5. 검증 계약

### G0 · G1 — 기존 문서와 신규 생성

- 기존 무테마, Blue·Neutral, 나머지 89개 preset, root·theme Custom, 추천 팔레트, 명시 배경·전경 편집, 혼합 모델 컬렉션을 별도 표본으로 고정한다. 예전 문서 fixture를 새 생성 함수로 다시 만들지 않는다. 기존 역할 HEX·CSS 변수·paint와 생성된 문서의 키 부재를 비교한다. 신규 전용 역할 추가와 달력 선택 칸 (§3 「달력 선택 칸」 — 사용자 결정 2026-12-12) 외의 차이는 실패다. 달력 선택 칸은 변경 전후 값을 기준선에 같이 적는다.
- 새 문서 하나에 Default 항목 한 개, 올바른 참조, revision 0, 초기 Undo 항목 0개를 검사한다. `updateTheme`, `setThemeToken`, `duplicateTheme`, 활성 전환과 이름 변경, Undo/Redo, 저장 후 재로드, 로컬 Publish 읽기를 검증한다. 같은 tint의 기존·신규 테마 사이에서도 설치 키가 달라야 한다.
- Code 보기 `theme.css` 를 새 프로젝트와 기존 프로젝트에서 각각 편집한다. 새 프로젝트: 블록 이름 변경 · preset 속성 변경 · 토큰 추가 뒤에도 `colorModel` 이 남는다. 새 블록은 `adaptive-v1` 로 생긴다. 블록을 모두 지운 편집은 거절되고 문서 · History 가 바뀌지 않는다. 테마가 둘일 때 하나를 지우는 편집은 된다. 기존 프로젝트: 새 블록에 필드가 없고, 블록을 모두 지우면 지금처럼 테마 0개가 되며, `theme.css` 출력이 변경 전과 글자 단위로 같다. 패널 밖에서 `removeTheme` 을 직접 실행해도 같은 거절이 난다. 9 Tone 각각으로 만든 테마의 `theme.css` 에서 이름 변경 · preset 속성 변경 · 토큰 편집이 모두 저장된다 (지금은 Mist · Mauve · Olive · Taupe 에서 거절) — Code 보기의 preset 목록 넷 (tint · Tone · radius · 모드) 을 문서 검증 목록과 대조하는 검사를 둔다.
- `workspace.execute`의 한 트랜잭션에서 변경 → commit → Canvas·DOM → 저장 대기열 → History → 구독자 → Autosave → Preview delta 순서를 유지한다. 무변경 클릭은 revision을 올리지 않는다. 별도 저장소·전환 플래그를 만들지 않는다.

### G2 · G3 — 수치와 역할 검증

| 집합      | 입력과 관찰                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 기본 180  | 10색 × 9 Tone × 2모드. 원색·최종 역할·최저 대비·전경·조정 사유를 함께 남긴다. 유효 원색 보존은 독립적으로 원색을 고정한 상태에서 양쪽 전경과 허용 hover를 시험해 판정한다.                                                                                                                                                                                                                                                                                                                                                                                  |
| 추천 720  | 각 조합에서 실제 패널의 4가지 추천을 생성하고 각각 적용한다. 선택 전후의 차트 8개·컨트롤·표식·글자·배경을 비교하고 팔레트가 `accent-fill`을 가리지 않음을 확인한다.                                                                                                                                                                                                                                                                                                                                                                                         |
| Custom    | 프리셋 HEX 직접 입력과 프리셋 출력의 동등성, 흰색·검정·무채색·근접 회색·RGB 극단·3/8자리·잘못된 입력을 포함한다. `#8C8CBB`의 Mist/Mauve 경계와 Yellow의 두 모드를 고정한다. 입력 순서를 바꿔도 같은 결과여야 한다.                                                                                                                                                                                                                                                                                                                                          |
| 명시 토큰 | root와 theme의 같은 키, `base`와 `page-background`, 직접 hover와 전파, `on-accent`와 전용 전경, `focus.ring-color` 충돌, 알파·비 HEX를 검사한다. 값 보존과 경고를 확인한다. 패널 입력: `adaptive-v1` 테마에서 자동값 · seed 와 같은 색 (예: Green + Neutral 에 `color.on-accent` = `#ffffff`) 을 넣으면 토큰이 저장되고, Accent 를 바꾸고 다시 불러와도 그 값이 이긴다. 목록에서 지우면 자동값으로 돌아간다. 기존 테마에서는 seed 와 같은 입력이 지금처럼 저장되지 않는다.                                                                                  |
| 상태      | Button·LinkButton, ActionButton·ToggleButton 강조 선택, Badge, Link, ListBoxItem (선택 + pressed 의 `accent-pressed` 면 포함), Table Row, Tag 강조 선택, ToggleButtonGroup 선택, Tree 선택, 달력 선택 칸 (Calendar 선택 날짜 · RangeCalendar 범위 시작 · 끝 — 휴지 · hover · pressed · focus-visible · invalid · invalid + hover · 그 위의 오늘 표시, Canvas 는 휴지 · invalid · 오늘 표시), Checkbox·Radio, 포커스. 공유 전경 누출·선택 해제·disabled·static 분기를 포함한다. 달력 선택 칸은 두 모델 모두에서 글자 대비를, 새 모델에서 바깥 대비까지 본다. |

- `catalog/__tests__/`의 `adr302SpectrumOracle.static.test.ts`, `adr302TwoAxis.static.test.ts`, `adr302ThemeLadders.test.ts`, `adr302HubRules.test.ts`, `paletteControlRoles.test.ts`, `chartPaletteDistinct.test.ts`, `catalogTokenExists.static.test.ts`, `themeCssVarsCoverSkia.static.test.ts`를 유지한다. 기존의 비상수 Light ≠ Dark 검사는 기존 모델에 남기고 새 모델은 제약을 만족하는 동일값을 허용한다.
- `adr302RulePairs.ts`에서 얻은 쌍과 상태별 실제 paint를 모두 본다. 기존 부채 목록을 늘리지 않는다. 새 정책의 변경 대상은 기존 dark 체크 표시 hover 예외까지 검사한다. 기존 무관한 부채는 변경 전후를 따로 기록한다. 명시값이 없는 경우 진단 0, 입력 고정으로 풀 수 없는 경우 정확한 쌍을 포함한 진단이 있어야 한다.
- 승인된 수치와 분기만 검증 기준으로 고정한다. 현행 기준선의 144건으로 새 결과를 미리 단정하지 않는다. 후보 검색·팔레트 적용 이후 검사에서 `NaN` 또는 누락된 색상쌍은 통과시키지 않는다.
- 기본 조합의 seed 는 생성 모듈을 로드해 같은 입력으로 계산한 결과와 같아야 한다 — 비교 대상은 snapshot 의 `cssVars` 전체 (역할 · `--tint-N` 16단 · `--tone-N` 13단, 두 모드) 와 Skia 색 맵이다. 같은 원색을 프리셋으로 고른 테마와 `color.accent` 로 직접 넣은 테마도 `cssVars` 가 같아야 한다. 생성기나 기본 원색을 바꾸고 seed 를 다시 만들지 않으면 실패한다. `adr302RulePairs.ts` 의 쌍은 `{color.*}` 를 쓰는 rule 에서 나오므로 `var()` 글자로 적힌 rule 값 (달력 선택 칸) 과 수동 시트의 쌍 (`RangeCalendar.css`) 은 상태 집합에 따로 적는다.

### G4 · G5 — 실제 사용과 성능

1. 새 프로젝트를 열어 초기 Blue, Yellow + Neutral, Orange + Stone, Custom 경계색 + Mist/Mauve를 바꾼다. 추천 적용·해제, 토큰 재정의·복원, Undo/Redo, 복제·전환·재로드를 실행한다. 같은 세션에서 기존 프로젝트로 돌아가 스타일이 남지 않는지 본다.
2. 새 프로젝트의 첫 표시 (기본 조합 — Themes 패널을 열지 않은 Builder 와 Preview 에서 생성 모듈 요청 0, 대기 상태 없이 최종 색. Themes 패널은 견본용으로, Publish 는 문서를 읽기 전에 늘 모듈을 요청하므로 요청 횟수에는 패널 상태와 실행 대상을 같이 적는다), 최초 로드 지연, 완료 후 구독, 로드 중 다른 테마 선택, 시스템 모드 변경과 페이지 색상 모드 재정의, Publish 세션 교체를 포함한다. 최종 CSS 변수와 Skia 토큰을 양 모드 전수 대조한다. 대표 상태는 Canvas와 Preview·로컬 Publish에서 버튼·선택 표식·링크를 관찰한다. 동일 sRGB 조건의 불투명 내부 픽셀은 채널당 차이 1 이하, 계산 색상은 HEX 동일을 요구한다. 글자 가장자리의 안티앨리어싱은 측정에서 제외한다.
3. 변경 전후 같은 기기·문서·캐시 조건으로 최초 로드, 연속 테마 전환, 무관한 편집 중 계산 횟수, 프레임 p50/p95/p99를 기록한다. 첫 로드와 전환은 구분한다. 설치 키가 유지되는 프레임에서 추가 탐색 0회, 초기 로드 3초 미만, p95 16.67ms 이하와 `pnpm gate:perf-ratchet`을 확인한다.
4. 관련 패키지별 Vitest, `pnpm run codex:typecheck`, `pnpm run codex:preflight`와 해당 시각 회귀 검사를 실행한다. 단계별 표본·재현 절차·한계를 기록한다. 실제 실행 뒤 본문에 Live Exercise를 남긴다.

설계 시 실행한 것은 §1의 현행 resolver와 수치 비교다. 새 모델의 구현·브라우저 동작·성능·배포 검증은 아직 수행하지 않았다.

## 6. 실행 기록

### Phase 0 · 1 — 기준선 · 저장 경계 (2026-12-12)

**변경.**

- 기준선: `catalog/__tests__/adr344Baseline.test.ts` + 고정본 `fixtures/adr344-baseline.json` — 기존 모델 10 tint × 9 Tone (90조합) 의 Light · Dark 역할 9개 (`accent` · `accent-hover` · `accent-pressed` · `accent-fill` · `accent-fill-hover` · `accent-content` · `on-accent` · `selection-accent` · `accent-subtle`), `cssVars` 전체 해시, 경고를 HEAD (`f0fb6b383f`) 에서 한 번 쓴 값이다. 이후 단계마다 같아야 한다 (달력 선택 칸은 rule 값이라 이 표 밖). 다시 쓰려면 `ADR344_BASELINE_WRITE=1` — 새 생성 함수로 재생성하지 않는다.
- 저장: `ThemeColorModel` (`types/catalog-style.types.ts`, `THEME_COLOR_MODELS`) · 문서 `ThemePreset.colorModel?` · `validation.ts` (키가 있으면 `adaptive-v1` 만 — `INVALID_THEME_PRESET`) · `themesCollection.ts` (`isThemePreset` 검사 · `readLegacyThemeSnapshot` 통과, `setThemePreset` 은 모델을 지키고 patch 로 바꾸지 않음) · `runtime/theme.ts` `catalogThemeDefinition` 이 모델을 싣는다 · `commands/project.ts` — `updateTheme` 은 patch 에 `colorModel` 키가 있으면 `THEME_COLOR_MODEL_FIXED` 로 거절 (타입도 `Omit`), `removeTheme` 은 지우면 테마 0개가 되고 지우는 테마에 모델이 있으면 `LAST_ADAPTIVE_THEME` 로 거절, `duplicateTheme` 은 `structuredClone` 이라 모델을 복사한다 (변경 없음, 테스트로 고정).
- Code 보기: `codeViewStyles.ts` 새 블록은 활성 테마 (없으면 첫 테마) 의 모델을 잇는다 · `fieldCoverage.ts` 의 preset 대응표에 `colorModel` 이 코드에 없는 이유를 적었다. `theme.css` 출력은 바뀌지 않는다.
- m2 (Code 보기 Tone 9종, 기존 문서에서도 재현): `NEUTRALS` 를 문서의 `NEUTRAL_PRESETS` 에서 파생한다. 별도 변경으로 분리 가능 (파일: `codeViewStyles.ts` 의 NEUTRALS 한 줄 · `adr344CodeViewTone.test.tsx` 의 첫 `describe` · CHANGELOG 한 절).

**실행한 것.**

- 원복 RED: m2 — `NEUTRALS` 를 옛 5종으로 되돌리면 Mist · Mauve · Olive · Taupe 4건 실패, 수정하면 9/9 (원복 스크립트 + 바이트 복원 확인). 저장 경계 — 구현 전 8/8 실패, 구현 후 8/8 통과.
- 테스트: `adr344Storage` 8 · `adr344CodeViewTone` 13 (Tone 9종 × 이름 변경, 출력에 모델 없음 · 이름·프리셋 편집 뒤 모델 유지 · 새 블록 상속 (모델 있음 · 없음) · 마지막 모델 테마 삭제 거절 · 둘일 때 하나 삭제 · 기존 프로젝트 전부 삭제 = 0개) · 기준선 1. shared `catalog · theme · codeView` 2610 중 2609 통과, builder `themes · catalogRuntime · preview/catalog` 6688 중 6680 통과 (아래 실패 3건 제외).
- `pnpm -F @composition/builder type-check` PASS · `pnpm run codex:typecheck` 6/6 · `pnpm run codex:preflight` FAIL 0 · WARN 0.

**실패 3건 (이번 변경과 무관).** `adr336ScheduleBaseline` (Gantt 원본 template 105개 비교 — `e0254b4ad8` 이 툴바 원본에 `nowrap` 을 넣고 기준선을 갱신하지 않은 것으로 보임), `s2C1EnumValues` (`react-aria` 패치 설치본의 `useColorAreaGradient.mjs` 파일 없음 — node_modules 환경), `adr315CellSelection` (전체 실행에서만 실패, 단독 재실행 통과 — 시간 의존). 세 테스트는 이번에 바꾼 파일을 읽지 않는다 (`adr336ScheduleBaseline` 은 `reusableOriginLibrary` 의 Gantt 원본을 비교하고 `e0254b4ad8` 은 `ganttOrigins.ts` 만 바꿨다). HEAD 에서 직접 돌려 대조하는 것은 하지 못했다 (작업 트리 stash 는 권한 분류기가 막았다).

**Live Exercise (2026-12-12, Chrome DevTools MCP — 사용자의 로그인 세션에서 새 테스트 프로젝트 `zz-adr344-live` 를 만들어 확인하고 삭제함, 기존 프로젝트는 건드리지 않음).** UI 를 클릭한 것이 아니라 dev 전역 `__COMPOSITION_CATALOG__` 의 명령과 `codeViewApply` 모듈을 브라우저 안에서 실행했다 (같은 workspace · 같은 production 코드 경로).

- 새 프로젝트: 테마 0개 (가상 테마) — 생성 기본값 무변경.
- 같은 tint · Tone (Blue · Mist) 의 기존 테마 → `adaptive-v1` 테마 전환: 설치 키가 달라지고 (`themeKey` 비교), Phase 1 은 색 계산을 바꾸지 않으므로 Canvas 토큰 (`accent` · `accent-fill` 두 모드) 은 두 테마에서 같다 (`#3b63fb` · `#345bf8`).
- `updateTheme` 에 `colorModel` 키를 넣으면 거절, `duplicateTheme` 은 모델을 복사.
- 페이지 reload (IndexedDB 왕복) 뒤 세 테마의 `colorModel` 과 활성 테마가 그대로이고, 노출된 문서 전체가 `validateCatalogDocument` 를 통과 (Publish 가 읽는 같은 검증기 — 별도 Publish 세션을 열어 읽은 것은 아니다).
- m2 (기존 방식 테마, Mist 3개): Code 보기 `theme.css` 에서 블록 이름을 바꾸고 Apply → 거절 0, 적용됨, 이름만 바뀌고 `neutral: mist` · 모델 유지. 출력 텍스트에 `adaptive` 가 나오지 않는다. 블록을 모두 지우는 편집은 `commandRefused` 로 거절되고 revision 이 그대로다.
- 하지 않은 것: Themes 패널 · Code 편집기 UI 를 사람 손으로 조작하는 확인, 별도 Publish 세션에서의 읽기 (G1 「로컬 Publish 읽기」 — Phase 4 의 새 프로젝트 live 와 같이).

**G5 성능 기준선 (미측정).** 변경 전 대조군 (`pnpm perf:baseline` · 최초 로드 · 테마 전환 프레임) 은 아직 재지 않았다. Phase 1 은 `resolveThemeSnapshot` 의 계산 경로를 건드리지 않아 (필드 통과만) 대조군이 바뀌지 않았다 — Phase 2 착수 전 HEAD 기준으로 잰다.

**Phase 2 가 바꿀 입력의 기준선 (2026-12-12).** `adr344Baseline.test.ts` 의 둘째 표 (`fixtures/adr344-baseline-inputs.json`, 33건) — 무테마 가상 테마, 사용자 Custom HEX 6종 (`#8C8CBB` · `#F6BE00` · `#0072CE` · `#808080` · `#000000` · `#FFFFFF`) × Tone 4종 (Neutral · Mist · Mauve · Stone), root 토큰만 · root 를 테마 델타가 덮는 경우, 명시 `on-accent` · `base` 델타, 추천 팔레트 4종. resolver 를 고치기 전 HEAD 값이다. 아직 남은 것: G5 성능 대조군 (`pnpm perf:baseline` · 최초 로드 · 테마 전환 프레임) — Phase 2 의 첫 편집 전에 잰다.

**남은 것.** (사용자 결정 1 ~ 3 은 2026-12-12 확정 — ADR 본문) G5 대조군 → Phase 2 (생성기 · seed) → 3 (역할 · UI · 달력 선택 칸) → 4 (새 프로젝트) → 5 (동작 · 비용 · live).
