# ADR-344 설계 상세 — Accent 원색과 Tone별 역할 대비

[ADR-344 본문](../completed/344-theme-accent-tone-contrast.md) · Implemented · 2026-12-13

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

### Phase 2 — 생성기 · Accent 원색표 · 기본 조합 seed (2026-12-13)

**변경.** (경로는 `packages/shared/src/catalog/runtime/` 기준)

- `accentPresets.ts` (첫 화면 모듈) — 승인된 10색 표 `ADAPTIVE_ACCENT_V1` (결정 1) · `adaptiveAccentHex(tint)`. 알 수 없는 tint 는 Blue.
- `adaptiveAccent.ts` (lazy chunk) — `solveAccentFill`: 휴지 면 (5개 배경 ≥ 3 · 전경 ≥ 4.5) · hover (같은 전경 ≥ 4.5 · 휴지와 OKLab 거리 ≥ 0.02 · 다른 HEX · **바깥 대비 없음**, 결정 3) · 전경 흑백 선택 (결정 2). 후보는 원색 먼저 → hue · chroma 고정 L = 0…1 을 1/400 간격으로 훑고 통과 · 불통과 경계를 12회 이분 탐색 → 원색과의 OKLab 거리 순. hover 는 명도 차 0.06 에 가까운 값 → (같은 거리면 Light 어둡게 · Dark 밝게) → 최저 글자 대비 높은 쪽 → 흰 전경 → HEX. 명시한 채움 · hover · 전경은 잠그고 나머지만 맞춘다. 해가 없으면 사유를 돌려주고 호출자가 사다리 값을 그대로 둔 채 `ADR-344 대비 미달` 경고를 남긴다.
- `ladderGenerate.ts` — `buildThemeColors` 가 `adaptive` 입력 (원색 · 명시 배경 · 잠금) 을 받는다. 사다리의 (c, h) 는 호출자가 원색 HEX 에서 읽어 넘긴다 (프리셋이든 Custom 이든 같다). 명시 배경은 사다리 수리 · 후보 탐색보다 먼저 맵에 들어간다. 사다리 수리는 `accent-fill` · `accent-fill-hover` 를 건너뛴다 (`FOREGROUND_PAIRS` 의 `on-accent × accent-fill` 4.5 가 새 모델에서 Green 의 검정 전경 등을 거짓 경고로 만들거나 채움을 단 이동시키는 것을 막는다). 다른 역할 (`accent` · `accent-content` · `selection-accent` · `focus-ring` …) 은 기존 수리 그대로.
- `themeLadders.ts` — `themeNeedsLadders(preset, accentHex, hasColorTokens)` 와 `themeHasColorTokens`. 새 모델은 **기본 tint · Neutral · 팔레트 없음 · 색 델타 없음 · 사용자 원색 없음** 일 때만 모듈 없이 완결한다. Blue · Neutral 도 색 델타나 사용자 원색이 있으면 생성 모듈을 요청한다. 기존 모델의 판정은 그대로다. `theme.ts` 의 설치 키 대기 판정과 resolver 가 같은 함수를 부른다.
- `resolveThemeSnapshot.ts` — `colorModel === "adaptive-v1"` 분기: 원색 (`color.accent` 가 유효하면 그것 · 아니면 표의 HEX) → (c, h) → `buildThemeColors({ adaptive })`. 기본 조합은 생성 파일 `adaptiveDefaultSeed.generated.ts` 를 그대로 싣는다 (역할 두 벌 · Accent 16단 · Tone 13단 × 두 모드 · 전경). 명시 델타 중 배경 층 (`base` → `page-background` 전파 포함) · `accent-fill` · `accent-fill-hover` (`accent-hover` 전파 포함) · `on-accent` 를 델타 적용 전에 읽어 계산의 입력으로 넘긴다 (6자리 HEX 가 아니면 판정 불가로 입력에서 빼고 경고). 델타 적용 순서 자체는 그대로다 — 기존 모델의 출력은 기준선 fixture 로 고정돼 있다. 채움 위 전경은 `ResolvedThemeSnapshot.adaptiveOnAccentFill` (모드별) 로 둔다 — **역할 별칭 (`--fg-on-accent-fill`) 은 Phase 3** 이다. 별칭을 지금 넣으면 기존 모델의 `cssVars` 가 바뀌어 G0 기준선이 깨진다. 그때 seed 를 다시 만든다 (`pnpm -F @composition/shared generate:adaptive-seed`).
- `scripts/generate-adaptive-seed.ts` — seed 생성 (`--check` 지원). rendering 의 `build:specs` 사슬과 별개다 (rendering 은 shared 를 읽지 못한다).

**실행한 것.**

- `adr344Generator.test.ts` — 10색 × 9 Tone × 2모드 = 180 에서 제약 (5개 배경 ≥ 3 · 전경 ≥ 4.5 · hover ≥ 4.5 · 거리 ≥ 0.02 · 다른 HEX · NaN 없음) 과 **원색이 남는 칸이 표 (흑백 선택) 와 같은 144 칸이고 전경도 표와 같다** (기대값은 위 §1 표 — 설계 때 코드와 독립으로 잰 값), `#8C8CBB` Light Mist 보정 · Mauve 유지, 프리셋 = 같은 HEX 직접 입력 (10색 × 3 Tone · 3 · 8자리 정규화), 무채색 · 극단 5 × 3 Tone, 입력 순서, 명시 배경 양 극단 · 명시 `accent-fill` · 명시 `on-accent`, 추천 팔레트 4종 × 90 조합이 채움을 가리지 않음, 로드 판정.
- `adr344Seed.test.ts` — 생성 모듈을 부르기 전에 기본 조합이 대기 경고 없이 완결 · seed = 생성기 출력 전체 · seed 경로 = 같은 HEX 를 `color.accent` 로 넣은 생성 경로의 `cssVars` · 색 맵 전체 · 첫 화면 모듈이 lazy 모듈을 값으로 import 하지 않음.
- 기준선: `adr344Baseline` (90조합 + 입력 33건) 이 resolver 수정 뒤에도 그대로 통과한다 (기존 모델 무변화).
- 원복 RED (변이 + 복원 스크립트 · 바이트 복원 확인): 바깥 대비 3 → 2 로 바꾸면 40건 실패, resolver 가 명시 입력을 넘기지 않으면 2건 실패, seed 의 `accent-fill` 을 바꾸면 2건 실패. hover 최소 거리 0.02 → 0 은 **잡히지 않는다** — 180 조합에서 거리 조건이 실제로 막는 후보가 없다 (hover 는 명도 차 0.06 을 겨냥해 늘 0.02 를 넘는다). 조건은 안전 장치로 두고 LOW deferred.
- shared `catalog · theme · codeView` 2715 중 2714 통과 (실패 1 = Phase 1 에 적은 `adr336ScheduleBaseline`). `pnpm run codex:typecheck` 6/6.

**판독 1회 + 수리 검증 1회 (독립 reviewer).** HIGH 2건이 재현돼 수리했다 — (1) 명시 `accent-fill` 이 잠기면 전경과의 글자 대비 4.5 검사가 통째로 빠져, 흑백이 갈리는 중간 명도 (`#3366aa`) 에서 검정 (3.62) 을 고르고 경고도 없었다. 이제 잠겨도 전경 대비는 통과 조건이고, 해가 없으면 「명시값 충돌」 경고를 낸다. 잠긴 채움의 hover 후보는 잠긴 색의 hue 에서 뽑는다 (전엔 원색 hue 라 노란 채움 옆에 파란 hover 가 나왔다). (2) 풀 수 없을 때 채움 두 역할이 수리 전 사다리 값으로 남았다 (Dark red `#c72f38` 바깥 대비 2.95 ↔ 기존 보정값 `#cf4145` 3.41). 이제 그 두 역할만 기존 사다리 수리 결과로 돌아가고, 전경은 채움과 대비가 더 큰 흑백이다. 같이 고친 LOW: 실패 문구의 모드 중복 · 후보 캐시 상한 · seed 객체 참조 노출. 원복 RED 4종 (잠긴 채움 대비 검사 · hover hue · 기존 수리 복귀 · seed 참조) 이 각각 잡혔고 바이트 복원을 확인했다. 수리 뒤 shared 2721 중 2720 통과 (실패 1 = `adr336ScheduleBaseline`) · typecheck 6/6 · preflight FAIL 0 · WARN 0 · `generate:adaptive-seed --check` 통과 → HIGH 0, phase 닫힘 (실행자 선언).

**LOW deferred** (production 경로가 아직 없어 재현할 수 없거나 판단 사항): 무효 `accent-fill-hover` 의 `accent-hover` 대체 입력 · 3자리 배경 HEX 를 판정 불가로 뺌 (기존 모델도 raw 값을 맵에 넣는다) · `scripts/` 가 shared type-check 대상 밖 · Phase 3 연결 전 adaptive 버튼이 `on-accent` (흰색) 를 그림 (Phase 3 판독 수리에서 Button · LinkButton · ActionButton · ToggleButton 을 `on-accent-fill` 로 연결해 닫음) · 검정 원색의 Light hover `#010101` (계약은 통과 — 제품 판단) · hover 최소 거리 조건이 180 조합에서 막는 후보가 없음.

**Live (2026-12-13, Chrome DevTools MCP — 로그인된 세션에 임시 프로젝트 `zz-adr344-perf` 를 만들어 확인하고 삭제함).** UI 를 손으로 조작한 것이 아니라 dev 전역 `__COMPOSITION_CATALOG__` 의 명령 · `themeState.snapshot()` 을 실행했다.

- 기본 조합 `adaptive-v1` (Blue · Neutral) 테마가 활성인 프로젝트를 새로 열면 snapshot 이 경고 0 · `accent-fill` `#0072ce` (두 모드) · hover `#0061b0` · 전경 흰색 · `--tint-900` `#1073cc` (Spectrum 의 `#3b63fb` 가 아님) 다.
- Themes 패널이 사용자 레이아웃에 열려 있어 생성 모듈 (`ladderGenerate` · `adaptiveAccent` · `paletteRoles`) 요청이 패널 (`useToneLadders`) 쪽에서 났다 — 패널을 닫은 첫 표시의 「요청 0」 은 이 live 에서 **확인하지 못했다** (패널 배치를 바꾸지 않았다). 같은 조건을 단위로는 확인했다 (`themeLadderModule()` 없이 경고 0).
- 생성 경로 예: adaptive Orange + Stone 의 Light 채움 `#e17118` (원색 `#E87722` 보정), Yellow + Mist `#b48a00`, Green + Mauve `#00965e` (원색 유지).

**G5 대조군 (측정 조건: 사용자 Chrome · headed · DPR 2 · visibilityState visible · hasFocus true · 이 세션은 CPU throttle 을 따로 설정하지 않았다 (사용자 Chrome 의 기본 4x 설정 여부는 확인하지 않음) · Themes 패널 열림).** `pnpm perf:baseline` 은 저장된 세션이 만료돼 부팅하지 못했다 (`#new-project-name` 대기 시간 초과 — 하니스 인증 문제, 변경과 무관). 대신 같은 theme-switch 루프를 Chrome 에서 직접 돌렸다 (`setActiveTheme` × 40 + 2프레임 대기, 각 40회). **before** (HEAD `58a3eb7bfb`): 기존 하니스 쌍 (blue/gray ↔ red/gray) `workspace.execute` p50 2.4 · p95 4.0 · p99 12.6 ms, 2프레임 간격 p50 33.3 · p95 34.4 · p99 49.6 ms. 기존 Blue · Neutral ↔ Orange · Stone `execute` p50 1.7 · p95 2.0 · p99 8.0 ms, 2프레임 p50 33.3 · p95 36.8 · p99 45.4. **after** (Phase 2 작업 트리): 같은 기존 쌍 재측정 2.4 · 3.7 · 11.5 / 33.3 · 46.5 · 51.2, adaptive Blue · Neutral ↔ Orange · Stone 2.7 · 3.3 · 11.2 / 33.3 · 44.5 · 53.4, adaptive Yellow · Mist ↔ Green · Mauve 3.0 · 5.6 · 11.1 / 33.3 · 43.4 · 53.9. 같은 기존 쌍이 before 와 after 에서 p95 가 34.4 → 46.5 로 흔들려 p95 · p99 는 노이즈 폭이고, `execute` p50 · 프레임 p50 은 모두 같은 범위다 — **채널은 측정했으나 호출 횟수 카운트 · 첫 로드 지연 (3초 기준) · ratchet 은 측정하지 못했다.** 이 두 값은 하니스 인증을 복구한 뒤 (또는 Phase 4 에서 새 프로젝트로) 다시 잰다.

### Phase 3 — 전경 역할 · 달력 선택 칸 · Themes 패널 (2026-12-13)

**변경.**

- 역할 별칭: `colorAliases.ts` 에 `on-accent-fill` (상수 흰색 — 기존 모델의 기본) · `tokenResolver.ts` 에 `--fg-on-accent-fill`. 기존 모델은 최종 `on-accent` 와 같다 (resolver 의 `legacyColorRoles` 에 `on-accent → on-accent-fill` 전파를 더해 명시 `on-accent` 가 따라간다). `adaptive-v1` 은 생성기가 맵에 직접 쓴다 (`ladderGenerate.ts` — 흑백 선택). 명시 `color.on-accent-fill` 은 `color.on-accent` 보다 먼저 전경의 입력이다. Phase 2 의 `ResolvedThemeSnapshot.adaptiveOnAccentFill` 은 맵으로 옮겨 없앴다. seed 를 다시 만들었다 (`generate:adaptive-seed`).
- G0 기준선 해시: 새 변수 `--fg-on-accent-fill` 만 해시 입력에서 뺀다 (고정본 JSON 은 그대로 — 새 생성 함수로 다시 쓰지 않았다). 기존 모델에서 `on-accent-fill` = `on-accent` 인지는 90조합 + 명시 입력으로 따로 검사한다.
- 달력 선택 칸 (Decision 4, 사용자 결정 2026-12-12): 규칙 네 곳 — `CALENDAR_CELL_STATE` (면 `accent-fill` · hover · pressed · focus-visible `accent-fill-hover` · 글자 `on-accent-fill` · invalid `negative-fill` 계열 · `on-negative`), Calendar `::after`, RangeCalendar `::after`, 수동 시트 `RangeCalendar.css`. 수동 시트의 시작 · 끝 칸 칠은 `adr297ManualStateRatchet` (수동 시트의 selected · focus 규칙 수를 고정) 이 focus 규칙 추가를 막아, 시트에 남기지 않고 RangeCalendar rule 트리 (`isSelectionStart` · `isSelectionEnd`) 로 옮기고 시트의 상태 칠을 지웠다. Canvas (`ruleShapes.ts` · `skiaPrimitives.ts` `calendar_month_grid`) 는 선택 + invalid 의 글자 · 오늘 표시를 `_invalidText` · `_invalidTodayDot` 로 따로 읽는다 (새 모델의 검정 글자가 `negative-fill` 위에 남지 않게).
- 추천 팔레트 (기존 부채가 새 모델에 걸린 것): `paletteRoles.ts` 가 표식 · 차트 · 외곽선을 맞추는 바탕이 `page-background` · `base` · `layer-1` 셋뿐이라 Dark 에서 더 밝은 `layer-2` 위의 선택 표식이 3 아래였다 (One Material 의 `selection-accent` 2.79 — 기존 모델도 같은 수치). 기존 모델은 기준선 fixture 로 고정돼 바꾸지 않고, `adaptive-v1` 만 기본 배경 다섯 모두를 넘긴다.
- Themes 패널: `adaptive-v1` 테마는 견본이 승인된 10색 원색이고 (접근 이름 · 풍선 = 색 이름 + HEX) 추천 Tone · 팔레트 첫 칸도 원색에서 시작한다. 색 입력은 자동값 · seed 와 같아도 저장하고 (`parseThemeTokenInput` 의 `adaptive`), 기본값 표시는 그 테마의 해석된 자동값이다 (`host.useActiveThemeResolved`). 루트에 `color.accent` 가 있으면 프리셋 클릭이 그 프리셋의 원색을 이 테마의 Custom 으로 명시한다 (한 단계 · 루트 무변경). 대비 미달 경고 (`ADR-344 …`) 는 Colors 구획에 표시한다. 기존 모델의 패널은 변경 없음 (견본 L 0.55 · 풍선 없음 · seed 와 같으면 삭제).

**실행한 것.**

- 새 테스트: `adr344Roles` 10 (두 모델 · 두 모드의 `--fg-on-accent-fill`, 흑백 선택이 변수에 닿음, 직접 지정 `on-accent-fill` 이 먼저, 명시 `on-accent` 전파, 달력 선택 칸 여덟 상태의 면 · 글자 역할, 오늘 표시 · RangeCalendar 시작 · 끝, 기존 기본 조합의 변경 전후 값 — 아래 측정표와 같음, 두 모델 180 × 2모드 × 여덟 상태 글자 대비 ≥ 4.5, 새 모델 선택 칸 휴지 면 × 다섯 배경 ≥ 3) · `adr344Suggestions` 90 (패널의 실제 추천 4종을 10색 × 9 Tone 에 적용 — 채움 · hover · 전경 불변, 새 경고 0, 채움 대비, 표식 × 인접 배경 ≥ 3) · 기준선 1 (기존 모델 `on-accent-fill` = `on-accent`) · 호스트 4 · 패널 토큰 입력 3 · Skia 격자 3 · Canvas 칠 읽기 1.
- 달력 선택 칸 변경 전후 (기존 기본 조합 · 위 §3 표에서 가져온 변경 전 값): Light 선택 `#3b63fb` 그대로 · Dark `#4069fd` → `#345bf8` · hover Light `#3254d5` → `#274dea` · Dark `#3659d7` → `#2549e5` · invalid Light `#d73220` 그대로 · Dark `#fc432e` → `#cd2e1d`. 테스트가 변경 후 값을 고정한다.
- 원복 RED (변이 + 복원 스크립트 · 바이트 복원 확인) 9종 모두 잡힘: `on-accent-fill` 을 맵에 쓰지 않음 (48건) · `on-accent` 전파 제거 (2) · invalid hover 면 = 휴지 면 (1) · RangeCalendar 시작 · 끝 면 제거 (2) · Skia invalid 글자 = 선택 글자 (1) · CSS 변수 표에서 제거 (5) · 패널 입력이 `adaptive` 무시 (1) · 호스트의 루트 Accent 분기 제거 (1) · 팔레트 바탕 확장 제거 (78).
- `pnpm build:specs` · `pnpm -F @composition/rendering validate:sync` 통과 (생성 CSS Calendar · RangeCalendar 외 변화 0) · `generate:adaptive-seed --check` 통과 · `pnpm run codex:typecheck` 6/6.
- shared `catalog · theme · codeView` 2732 중 2731 통과 (실패 1 = Phase 1 에 적은 `adr336ScheduleBaseline`) · rendering 3234 중 3233 통과 (1 skip) · builder `themes · catalogRuntime · preview/catalog · i18n` 6807 중 6800 통과 (실패 1 = `s2C1EnumValues` — Phase 1 에 적은 node_modules 환경 문제. 중간에 `adr297ManualStateRatchet` 이 수동 시트의 focus 규칙 추가로 실패해 시트를 비우고 통과시켰다).

**Live (2026-12-13, Chrome DevTools MCP — 임시 프로젝트 `zz-adr344-p3` 를 만들어 확인하고 삭제함).** 새 모델 테마 (Green → Themes 패널 Yellow 견본을 실제로 누름) · Preview (비교 모드 iframe).

- 패널: 견본 10개의 접근 이름이 「색 이름 + HEX」 (`Red #CB333B` …) 이고 배경색이 승인된 원색과 같다. Green 선택에서 Yellow 를 누르면 snapshot 의 Light `accent-fill` `#00965e` → `#b48a00`, 전경 `#000000` 유지 (Phase 2 의 Yellow · Mist 와 같은 값), 경고 0.
- Preview: `--accent-fill` `#b48a00` · hover `#ca9c00` · `--fg-on-accent-fill` `#000000`. 실제 Calendar 노드의 선택 칸에 상태 속성을 붙여 계산된 색을 읽었다 — 휴지 `#b48a00` / 검정 글자 · hover · pressed · focus-visible `#ca9c00` · 선택 + invalid `#d73220` / 흰 글자 · invalid + hover `#b72818`. RangeCalendar 시작 · 끝은 같은 값, 범위 가운데 hover 는 띠 값 (`#dbcba5`) 으로 그대로.
- 확인하지 못한 것: (a) RangeCalendar 는 팔레트 삽입 (`pageContent` 등 host 가 더 필요) 으로 실제 노드를 만들지 못해 같은 선택자를 가진 합성 요소로 계산된 색을 읽었다 — 생성 CSS 의 cascade 는 증명하지만 RAC 가 붙이는 상태 속성의 실제 값은 아니다. (b) Canvas 가 그리는 달력 선택 칸의 픽셀은 Skia 단위 테스트와 `catalogCalendarGridPaintProps` 읽기 테스트로만 확인했다. (c) 패널 토큰 추가 칸의 기본값 표시는 키 `base` 에서만 봤다 (`#FFFFFF` — 자동값 = seed 라 정적 seed 와 구분되지 않는다. 구분은 `phase4eTheme` 호스트 테스트와 단위로 확인). (d) Dark 모드 · system 전환 · 로컬 Publish 읽기는 Phase 4 · 5.

**판독 · 수리 (2026-12-13, 독립 판독 1 + 수리 검증 1).** 판독이 merge 를 막는 결함 2건과 가설 1건을 냈고 셋 다 고쳤다 (기존 모델의 출력 변화는 없다는 판정 — `on-accent-fill` 과 `on-accent` 가 갈리는 경로 0, 달력 조건 트리 순서 · 패널의 기존 모델 동작 · `paletteRoles` 바탕 확장 모두 문제 없음).

- HIGH — Button 계열의 글자가 `on-accent-fill` 에 연결되지 않았다. 달력만 연결해서 같은 새 모델 테마의 Green Light (`#00965e`) 에서 달력은 검정, accent Button · 강조 선택 ToggleButton 은 흰 글자 (대비 3.80) 였다. 두 leaf (`BUTTON_VARIANTS_BASE.accent.text` · `ACTION_BUTTON_PAINT.color.isSelected.isEmphasized`) 를 `{color.on-accent-fill}` 로 바꿨다 — 영향은 Button · LinkButton · ActionButton · ToggleButton 생성 CSS 4개뿐이고 기존 모델은 `on-accent-fill` = `on-accent` 라 값이 같다. `accent-fill` 면 위가 아닌 `on-accent` 소비처 (Badge · ListBox · Tag · SegmentedControl 선택 등) 는 면이 `accent` 라서 그대로 둔다. 테스트: `adr344Roles` 에 네 rule 의 글자 leaf 검사 4 + Green Light 쌍 1, `adr297S2Paint` 의 기대값 갱신.
- MEDIUM — 루트에 Accent 가 있을 때 두 번째 프리셋 클릭이 지역 Custom 을 지워 루트 색이 다시 나왔다. 호스트의 루트 Accent 분기를 지역 토큰 유무와 상관없이 태우고, tint 와 지역 값이 이미 같으면 변경 없음 (`false`) 으로 돌린다. 테스트 1 추가 (같은 견본 → 변경 없음 · revision 유지, 다른 견본 → 지역 값 교체).
- 가설 (재현은 못 함) — `useActiveThemeResolved` 가 무관한 편집 step 마다 해석 (Node 에서 8.9 ms) 을 다시 하는 문제. memo 키를 `catalogThemeState(...).key` (활성 테마 · preset · 토큰 · 루트 토큰) 로 바꿔 같은 입력이면 해석하지 않는다.
- 원복 RED 2종 잡힘: Button leaf 를 `on-accent` 로 되돌림 (2건 — Button · LinkButton) · 호스트 분기에 지역 토큰 없음 조건 추가 (1건). 복원 확인됨.
- 수리 뒤: shared `catalog · theme · codeView` 2737 중 2736 통과 (실패 1 = `adr336ScheduleBaseline` — 일정 머리 순서 비교라 이번 변경과 무관해 보이나 HEAD 와 직접 대조하지는 않았다) · rendering 3234 중 3233 (1 skip) · builder `themes · catalogRuntime` 5008 중 5003 통과 (실패 `s2C1EnumValues` 1 · 환경 문제로 보이며 HEAD 대조 안 함) · `codex:typecheck` 6/6 · `build:specs` · `validate:sync` 통과.
- **LOW deferred** (production 재현 없음): 기존 모델의 「재정의 추가」 목록에도 `on-accent-fill` 키가 나온다 (직접 넣으면 `on-accent` 와 갈림) · `system` 모드 + OS 다크에서 입력 칸 기본값이 Light 자동값 (표시만) · unavailable + invalid 인 RangeCalendar 시작 · 끝의 focus-visible 이 S2 `negative-900/700` 대신 `negative-fill-hover`.
- 확인하지 못한 것: 수리한 Button 계열은 실제 Builder 에서 새 모델 Button 을 만들어 보지 않았다 (새 모델 프로젝트를 만들 경로는 Phase 4 — 생성 CSS 의 `--fg-on-accent-fill` 와 위 테스트로 확인). Phase 4 live 에서 Button · ToggleButton 을 같이 본다.
- Phase 3 닫힘 선언 (실행자): 수리 검증에서 HIGH 0.

**남은 것.** (사용자 결정 1 ~ 3 은 2026-12-12 확정 — ADR 본문) Phase 3 은 위 기록 → 4 (새 프로젝트 생성 — 기본 `adaptive-v1` Default 테마 · Publish 읽기 live) → 5 (동작 · 비용 · live · G5 호출 횟수 · 첫 로드 지연).

### Phase 4 — 새 프로젝트 생성 (2026-12-13)

**변경.**

- `builder/catalogRuntime/project.ts` `newCatalogProjectDocument`: 새 문서에 Default 테마 항목 하나 (id `project:theme:<uuid>` · 이름 `Default` · 빈 `tokenIds` · preset = 패널의 기본 프리셋 Blue · Neutral · md · light + `colorModel: "adaptive-v1"`) 를 넣고 `themeIds` · `activeThemeId` 를 잇는다. revision 0 이고 History 편집이 아니다 (초기 Undo 0). 프리셋 상수 `NEW_PROJECT_THEME_PRESET` 은 Dashboard 의 생성 경로가 테마 runtime 을 끌어오지 않도록 이 파일에 적었고, 패널의 기본 프리셋 (`CATALOG_DEFAULT_THEME_PRESET`) + 모델과 같음을 테스트가 고정한다. 선택 인자 `themeId` 는 테스트용이다.
- 문서를 처음 만드는 production 경로는 Dashboard 생성 하나뿐이다 (`dashboard/index.tsx` → `createCatalogProject`). 프로젝트 파일 가져오기와 History 스냅샷 복원은 문서를 통째로 바꾸므로 테마 없는 옛 파일은 테마 0개 (ADR-302) 로 열린다 — §2 「기존 무테마 문서」 행 그대로.
- 테스트 표본: 「새 프로젝트는 테마가 없다」 를 전제하던 기존 테스트 (`phase4eTheme` 5 · `adr296Vocabulary` theme.css 행 · `adr344CodeViewTone` G1 블록) 는 옛 모양을 손으로 만든다 — `support/olderProject.ts` `withoutThemes` (`adr296Harness` 의 `olderProject` 옵션). 새 생성 함수로 옛 표본을 다시 만들지 않는다 (G0).

**실행한 것.**

- 새 테스트: `adr344NewProject` 12 (문서 모양 · 프리셋 상수 동치 · 프로젝트별 테마 id · `createCatalogProject` 저장 → 재로드 → 프로젝트 파일 JSON 왕복 · 초기 History 0 · Blue 가 원본 HEX `#0072ce` 로 시작 (기존 프로젝트의 Blue 와 다름) · 기본 조합이 생성 모듈 없이 seed 로 완결 · 같은 tint 의 기존 · 신규 설치 키가 다름 · 옛 문서는 필드를 얻지 않음 · 수정 · 복제가 모델을 남기고 Undo 가 Default 를 남김 · 토큰 · 이름 · 활성 전환 · Undo/Redo · 마지막 테마 삭제를 명령이 거절하고 문서 · History 불변) + publish `adr344NewProjectRead` 1 (새 문서를 Publish 읽기 경계가 그대로 열고 같은 테마 상태).
- 원복 RED: `project.ts` 를 HEAD 판으로 돌리면 `adr344NewProject` 10 중 9 가 실패한다 (남은 1 은 옛 문서 표본 — 정상). 복원은 `cmp` 로 확인.
- `pnpm run codex:typecheck` 6/6 (builder 「no new violations」).
- builder `catalogRuntime · panels/themes · dashboard · canvas/catalog · datatable` 606 파일 중 실패 3 파일 → 위 표본 수리 뒤 `phase4eTheme` · `adr296Vocabulary` · `adr344CodeViewTone` 통과. 남은 실패: `adr319PreviewCost` (다른 세션의 Card Preview 배치 변경이 낸 snapshot 차이 — 내 `project.ts` 를 HEAD 로 돌려도 같은 1건이 실패해 이번 변경과 무관함을 대조했다) · `s2C1EnumValues` (Phase 1 에 적은 node_modules 환경 문제). `adr296Vocabulary` 파일의 unhandled rejection (「Vite module runner has been closed」 — theme.css 행의 lazy 사다리 chunk 가 테스트 종료 뒤에 로드) 은 HEAD 에서도 같다.

**Live (2026-12-13, Chrome DevTools MCP — 임시 프로젝트 `zz-adr344-p4` 를 Dashboard 의 「New project」 로 실제로 만들어 확인하고 삭제함. 사용자 프로젝트 · 탭은 건드리지 않았다).**

- 생성 직후: 문서 revision 0 · History undo 0 · `themeIds` 1개 · 활성 = 그 테마 · preset `{blue · neutral · md · light · colorModel: "adaptive-v1"}`.
- 이 프로젝트에 accent Button 과 강조 선택 ToggleButton 을 넣고 Builder 의 「Preview」 로 로컬 Publish 를 열었다. Blue: `--accent-fill` `#0072ce` · hover `#0061b0` · `--fg-on-accent-fill` `#ffffff`, 두 요소의 계산된 배경 `rgb(0,114,206)` · 글자 흰색. Canvas 쪽 (workspace 의 Button record) 도 채움 `#0072ce` · 글자 `#ffffff`.
- 테마 tint 를 Yellow 로 바꾸면 (`updateTheme` 명령 — 패널이 쓰는 같은 명령) Canvas Button 채움 `#b48a00` · 글자 `#000000`, 다시 연 로컬 Publish 의 `--accent-fill` `#b48a00` · hover `#ca9c00` · `--fg-on-accent-fill` `#000000`, Button · ToggleButton 모두 배경 `rgb(180,138,0)` · 글자 검정 — Phase 3 에서 못 본 수리한 Button 계열이 새 모델 노드에서 같은 글자색이다.
- 새로 고침 뒤에도 테마 1개 · Yellow · `colorModel` 이 남고 Canvas Button 값이 같다 (저장 → 재로드).
- 확인하지 못한 것: (a) Themes 패널 UI 를 눌러 바꾼 것이 아니라 같은 명령을 직접 실행했다 (패널은 Phase 3 live). (b) Canvas 픽셀은 읽지 않았고 record 의 색만 읽었다. (c) Dark 모드 · system 전환 · 시각 비교 하니스 (`adr248-g3`) · Figma · pencil import 내부. (d) 첫 화면에서 생성 모듈 요청이 0 인지의 네트워크 확인 · 첫 로드 지연 · G5 호출 횟수 — Phase 5.

**판독 · 수리 (2026-12-13, 독립 판독 1 + 수리 1).** 판독은 한 번 턴 한도에서 멈춰 보고서를 못 냈고 보고서만 내라고 한 번 더 요청해 받았다. merge 를 막는 이슈 0 — 생성 경로 · 「테마 0개」 가정 · 첫 표시의 lazy 사다리 회피 (`themeNeedsLadders` false → seed) · Undo (초기 테마는 revision 0 문서에 있고 History 단계가 아님) 모두 문제 없다는 판정. 판독자가 별도로 돌린 parity browser 6 파일 74 테스트도 통과했다.

- 수리: 판독이 지적한 G1 목록 중 새 프로젝트의 토큰 · 이름 변경 · 활성 전환 · Redo 테스트가 없던 것을 `adr344NewProject` 에 추가했다.
- **LOW deferred**: `adr296Vocabulary` 의 unhandled rejection (HEAD 에서도 있음 — 위) · perf 하니스가 새 프로젝트를 Dashboard 로 만들기 때문에 이제 adaptive 테마로 측정한다 (ratchet 기준선 변화는 Phase 5 재측정) · Figma · pencil import 내부 미확인.
- Phase 4 닫힘 선언 (실행자): HIGH 0.

**남은 것.** Phase 5 (동작 · 비용 · live · G5 호출 횟수 · 첫 로드 지연 · ratchet). 이 단계에서 `pnpm perf:baseline` 의 인증 복구가 필요하다.

## 7. Phase 5 — 동작 · 비용 (2026-12-13, 완료)

**변경.** `src` 동작 변경 0 — 새 테스트 1개뿐이다 (`catalogRuntime/__tests__/adr344G5Counts.test.ts`, 4 테스트). `resolveThemeSnapshot` 과 `ladderGenerate.buildThemeColors` 를 `vi.mock` 으로 감싸 호출 횟수를 센다 (시간이 아니라 결정적 횟수).

**호출 횟수 (G5, 단위).**

- 새 프로젝트의 기본 조합 열기: `buildThemeColors` 0 · `resolveThemeSnapshot` 1 (설치용 snapshot 한 번, seed 에서 읽음) · 생성 모듈 미로드 · 키에 `ladders-pending` 없음.
- 테마와 무관한 편집 (삽입 12 · Undo 4 · Redo 4): resolver · 생성기 증가 0.
- Yellow 로 전환한 한 step: `buildThemeColors` 1. 이어서 무관한 편집 20 회 증가 0. Undo 로 기본 조합으로 돌아오면 생성기 0 (seed).
- 복제 (활성): 생성기 0. 사본을 Orange + Stone 으로 바꾸면 1, 원본으로 활성 전환 0 (seed), 사본으로 다시 전환 1.
- 원복 RED (`red344p5.sh`, 절대 경로 trap 복원 · `cmp` RESTORED): (M1) `themeNeedsLadders` 가 기본 adaptive 조합에도 모듈을 요구 → 4 중 3 실패, (M2) 모든 step 에서 테마를 다시 계산하고 키가 매번 달라짐 → 4 중 3 실패.

**Live (2026-12-13, Chrome DevTools MCP, 임시 프로젝트 `zz-adr344-p5` — Dashboard 로 만들고 삭제. 사용자 프로젝트 · 탭 무변경). 개발 서버 (`pnpm dev`, 번들 안 된 모듈 · 캐시 무시 새로 고침) 에서 잰 값이라 배포 번들의 값이 아니다.**

- 새로 고침 뒤 네트워크: 리소스 타이밍 버퍼를 10,000 으로 늘려 2,296 건을 읽었다. `ladderGenerate` 요청 0, 로더 `themeLadders.ts` 1 · seed `adaptiveDefaultSeed.generated.ts` 1. 기본 조합 첫 화면은 생성 모듈을 요청하지 않는다 (Builder · Themes 패널을 열지 않은 상태).
- 비기본 (Yellow + Mist) 로 바꾸면 `ladderGenerate` 를 1 번 요청하고 키가 대기 → 로드 뒤 값으로 바뀐다. Builder 에서 `colors` 가 `#b48a00` (light) · `#f6be00` (dark).
- Builder 가 `workspace` 를 만들 때까지의 지연 (개발 서버 · 캐시 무시 · 새로 고침 3 회): 2.89 s · 2.65 s · 3.19 s. **3 초 기준과의 비교는 못 했다** — 개발 서버 값이고 같은 조건의 HEAD 대조 (기존 프로젝트 · 변경 전 커밋) 를 재지 않았다. 새 모듈 비용은 seed 하나 (소스 15.8 KB) 이고 생성기 (19.2 KB) 는 기본 조합에서 로드되지 않는다는 구조 근거만 있다.
- 다크 모드: `darkMode: dark` 에서 `colorMode` dark · 채움 `#f6be00`, `system` 으로 바꾸면 OS 가 light 일 때 light. 에뮬레이션으로 OS 를 dark 로 바꾸면 Builder 의 `colorMode` 가 dark 로 바뀐다.
- 로컬 Publish (Preview 버튼): `system` 모드에서 OS light → `--accent-fill` `#b48a00` · 전경 `#000000` · `--bg` `#ffffff`, OS dark 로 바꾸면 `#f6be00` · `#000000` · `#0e1213` 으로 바뀐다.
- 확인하지 못한 것: `pnpm perf:baseline` · `pnpm gate:perf-ratchet` (하니스 저장 세션이 만료 — 보호 파일이라 건드리지 않았다), 프레임 p50/p95/p99 의 변경 전후 (Phase 2 에 `workspace.execute` · 2프레임 간격만 직접 측정), `adr248-g3` 시각 비교, Publish 의 생성 모듈 요청 (리소스 버퍼 한도에 걸려 읽지 못함), 페이지 색상 모드 재정의, 배포 번들의 첫 로드.

**판독.** 동작 변경 0 (테스트만) 이라 별도 독립 판독은 열지 않았다 ([판독 루프 종결](../../../.claude/rules/review-loop-closure.md) §3).

**ratchet (2026-12-13, 인증 복구 뒤).** `perf:baseline` 하니스가 막힌 원인은 인증이 아니라 낡은 선택자였다 — 대시보드 입력이 RAC 로 바뀌며 (`032c5b5f6f`) `#new-project-name` 이 사라졌다. `perf-baseline.mjs` 한 줄 (`.project-create-input`, `bef739d8eb`) 을 고쳤다. 같은 낡은 id 를 쓰는 다른 하니스 파일은 손대지 않았다.

- `pnpm gate:perf-ratchet` (push 대상 `bef739d8eb` 를 전용 worktree 에서 15 시드 · 약 5.5분): 첫 실행 등급 A 초과 88 → 같은 조건 재실행에서 값이 일부 달라 **「측정 불가」** (게이트 규칙상 통과 · 기록). 즉 이 게이트는 이번에 ADR-344 가 깨끗하다는 판정을 내지 못했다.
- 그래서 ADR-344 때문인지 직접 대조했다 (Q3 대조군): 변경 전 `f0fb6b383f` (옛 문서 — 새 프로젝트에 테마 없음) 와 현재 `bef739d8eb` (새 프로젝트에 adaptive Default 테마) 를 같은 worktree · 같은 옵션 (`--lane frame --seed-count 60 --fixed-inputs --call-counts --classes select,edit`, 개발 서버 5179, 하니스 선택자만 같게 맞춤) 으로 각 2회 쟀다. `select` 206 · `edit` 208 개 결정적 카운트 (V8 함수 호출 수 · 문서 층 카운트 · 캐시 · DOM mutation) 에서 **두 커밋 사이 안정적인 차이 0**, 같은 커밋 두 번 사이의 달라진 키는 select 6 · edit 7 (비결정). `domMutations.attributes` select 490 · edit 96 이 양쪽에서 같다. ratchet 이 올렸다는 A 초과 (`select` `readModel.ts#read` 3420 → 3810 · `domMutations.attributes` 464 → 490 …) 는 변경 전 커밋에서도 이미 같은 값이라 ADR-344 이전 (기준선이 2026-12-03 이라 그 뒤 커밋들) 에서 생겼다.
- 한계: 잰 부류는 `select` · `edit` 만이고 시드 60 한 가지다 (`page-switch` · `panel-toggle` · `drag` · `select-spread` 와 다른 시드는 대조하지 않았다). ratchet 기준선 (`apps/builder/perf/ratchet.json`) 은 갱신하지 않았다 — 올리는 것은 승인자 · 사유 · 만료일이 필요하고 낮추는 `--update` 는 이 변경과 무관한 기록이다.

**첫 로드 변경 전후 (2026-12-13).** 변경 전 `f0fb6b383f` (개발 서버 5179, 전용 worktree) 와 현재 `bef739d8eb` (개발 서버 5173) 를 새 브라우저 컨텍스트 (HTTP 캐시 비움 · 헤드리스 Chrome · DPR 1 · CPU throttle 없음 · 서버의 모듈 변환 캐시는 데워진 상태) 에서 번갈아 6 회씩 쟀다. 각 표본은 격리 프로젝트를 Dashboard 로 만든 뒤 `about:blank` 에서 프로젝트 주소로 이동해 하니스의 ready 조건 (`waitReady`, settle 0) 까지의 시간이다. 변경 전 (ms) 782 · 765 · 783 · 764 · 816 · 783 (중앙값 782.5), 현재 785 · 782 · 828 · 789 · 799 · 789 (중앙값 789.0). 중앙값 차이 6.5 ms 는 한 쪽 안의 흩어짐 (±25 ms) 보다 작다 — 3 초 기준에 한참 못 미치고, 새 모델이 첫 로드를 늦춘다는 증거는 없다. 앞의 Chrome 직접 측정 2.65 ~ 3.19 s 는 모듈 변환이 데워지지 않은 개발 서버를 사용자 Chrome 에서 잰 값이라 이 표와 직접 비교하지 않는다. 한계: 개발 서버 값이라 배포 번들의 초기 로드는 아니다 (번들 비교는 `perf:build-dist` 가 필요해 하지 않았다) · 두 서버가 다른 worktree 에서 돈다 · 표본 6 회.

**`adr248-g3` 와 페이지 색상 모드 재정의 (2026-12-13).**

- `pnpm gate:g3-ratchet` (현재 작업 트리 · 실행 622 · 실패 106 · 기준선 104): 새 실패 1 — `adr335DomCompare` 의 `gantt — DOM 이 변경 전과 같다` (`default` 케이스의 DOM 문자열 불일치). 변경 전 `f0fb6b383f` 를 전용 worktree 에서 같은 파일 · 같은 `-t gantt` 로 돌려도 같은 케이스에서 같은 단언이 실패한다 (1 failed · 15 skipped). 즉 ADR-344 가 만든 실패가 아니라 그 전에 이미 있던 Gantt DOM 변화 (원인은 확인하지 않았다 — 12-12 의 Gantt 수정 `e0254b4ad8` 등이 의심되나 대조하지 않았다) 이므로 기준선에 넣지 않았고 Gantt 담당이 기준 DOM 을 다시 잡는다. 흔들림 1 (`adr295PaletteSymmetry` FilterBar@L) 은 다시 돌리면 통과. 시각 비교가 adaptive 로 바뀐 새 프로젝트를 직접 비교한 것은 아니다 — G3 의 fixture 는 자체 문서를 쓰므로 새 프로젝트 Default 테마의 Canvas · DOM 정합은 Phase 3 · 4 의 live 와 이 단계의 다크 · system live 가 맡는다.
- 페이지 루트 `colorScheme` (규칙이 정하는 런타임 값 — 패널에서 저작하지 않는다, ADR-281 Decision 6): `apps/publish/src/__tests__/adr344ColorScheme.test.tsx` 가 새 프로젝트의 adaptive Default 테마를 Publish 세션에 올려 `setColorScheme("dark")` · `("light")` 로 `data-theme` · `color-scheme` 이 따라 바뀌고, 나가는 CSS 의 `:root` 와 `[data-theme="dark"]` 블록 값이 스냅샷의 모드별 `accent-fill` · `on-accent-fill` · 바탕과 같음을 고정한다 (기본 Blue 채움은 두 모드에서 `#0072ce` 로 같고 바탕만 `#ffffff` ↔ `#111111`). 원복 RED: `setColorScheme` 의 `applyTheme` 호출을 지우면 `expected 'light' to be 'dark'` 로 실패, 복원은 `cmp` 로 확인. Builder Canvas 는 이 값을 그리지 않는다 (프로젝트 테마의 색 모드를 그린다 — `editorHidden`). 한계: jsdom 이라 cascade 계산이 아니라 나가는 CSS 와 선택 속성을 읽었고, 규칙을 실제로 저작해 Preview 에서 누르는 live 는 하지 않았다.

- Publish 의 생성 모듈 요청 (개발 서버 · 새 프로젝트 `zz-adr344-p5b` 를 Dashboard 로 만들어 Preview 버튼으로 연 로컬 Publish · 끝난 뒤 삭제): 네트워크 목록 (1000 건) 에서 `adaptiveDefaultSeed.generated.ts` 1 · `ladderGenerate.ts` 1 요청, light 모드로 `--accent-fill #0072ce` · `--fg-on-accent-fill #ffffff` · `--bg #ffffff` 에서 대기 상태 없이 끝났다. Publish 가 문서를 읽기 전에 늘 모듈을 요청하는 것은 설계대로 (위 G5 항목 2) 이고, Builder 첫 표시는 모듈 요청 0 이었다 (앞 live). 한계: 요청 목록이 1000 건 상한이라 그 밖은 읽지 못했고, 생성 모듈이 Publish 에서 몇 ms 걸렸는지는 재지 않았다.

**Phase 5 닫힘 (2026-12-13, 사용자 요청 「phase5 닫힘선언 해」).** 이 Phase 의 변경은 테스트 (`adr344G5Counts.test.ts` · `adr344ColorScheme.test.tsx`) · 하니스 선택자 한 줄 (`perf-baseline.mjs`) · 문서뿐이고 `src` 동작 변경이 0 이므로 판독 루프 종결 규칙 §3 에 따라 별도 판독 없이 실행자가 닫는다. 근거: 호출 횟수 고정 4 + 원복 RED 2 · 페이지 colorScheme 1 + 원복 RED · live (Builder 첫 표시 · 비기본 전환 · 다크 · system · 로컬 Publish) · ratchet 은 「측정 불가」 이나 변경 전후 `select` · `edit` 결정 횟수 차이 0 · 첫 로드 중앙값 782.5 → 789.0 ms · G3 새 실패 1 (Gantt DOM) 은 변경 전에도 실패.

- **LOW deferred (열림)**: (1) 하니스 약 231 파일이 낡은 `#new-project-name` 선택자를 쓴다 (이 Phase 는 `perf-baseline.mjs` 만 고침). (2) `adr296Vocabulary` 의 unhandled rejection (HEAD 에서도 있음). (3) Figma · pencil import 내부 미확인. (4) 배포 번들의 첫 로드 · `page-switch` · `panel-toggle` · `drag` 부류와 시드 60 외 대조 미실시. (5) ratchet 기준선의 A 초과 88 · G3 Gantt DOM 1 은 ADR-344 와 무관한 기존 항목 — 해당 변경의 담당이 정리한다. (6) Phase 2 · 3 의 LOW deferred (앞 절).
- **다음**: 전 Phase (0 ~ 5) 가 닫혔고 사용자 요청 「승격해」 로 2026-12-13 Implemented 로 올렸다 (본문 `### Live Exercise` 절 · `completed/` 이동 · README 표와 수 · CHANGELOG).

## 8. 후속 완료 검증 (2026-12-13)

사용자 요청 「남은 사항 완료해」에 따라 §6·§7의 미확인 항목을 추가 검증했다. **시각·동작과 범위별 통합 검증은 끝났고, 성능 결정과 G5 미충족만 남았다.** 아래 결과는 §7 당시의 미확인·기존 실패 설명을 보완하며, 기존 상태 승격 이력을 소급해 지우거나 성능 통과를 선언하지 않는다. 원본은 로컬 `.agent/runs/20261213-adr344-remaining/`에 보존한다. `docs/adr/evidence/`도 gitignore의 로컬 근거 영역이므로 강제 추가하지 않았다.

| 범위                            | 후속 판정                            | 근거                                                                                                                                                 |
| ------------------------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 가져오기와 생성 정책            | PASS · Figma/Pencil N/A              | 신규 11건과 기존 Builder 파일/생성 19건. 무테마·기존 모델·adaptive-v1의 JSON/폴더/실제 ZIP 왕복 및 rehome/replace 보존. 활성 외부 importer는 없음.   |
| 실제 Calendar·RangeCalendar     | 시각 28종 PASS · 후속 환경 감사 PASS | Canvas 픽셀과 실제 Preview/Publish RAC 상태 대조 1628개 단언 PASS. 원본 exit 1은 Publish favicon 404 분류 누락 1건이며 원본과 후속 감사를 분리 보존. |
| 지연 로드·규칙 scheme·세션 교체 | 동작 8건 PASS · 후속 환경 감사 PASS  | 실제 규칙 Button 클릭과 Publish 교체/OS 전환. pageerror/HMR 0, 시작/끝 source SHA 동일. favicon 404 원문과 별도 분류 보존.                           |
| G3                              | PASS · 새 실패 0                     | 실행 622, 실패 105, 기준선 104, FilterBar@L 흔들림 1은 재실행 통과. Gantt의 승인된 변경을 좁은 기대 변환으로 반영.                                   |
| HC2 판정 결함                   | 수리 PASS                            | 회귀 31건. 실제 보고의 반복 A 초과 32개가 다른 지표의 노이즈에 가려지지 않고 `block`.                                                                |
| 성능 G5                         | 미충족 · 결정 대기                   | 부분집합 기존 A 초과 31개와 전체 등록 run의 초과·재분류 후보를 구분. 원본 미변경, 프레임 기준 미달 잔존.                                             |
| 통합 검사                       | 타입·시험·격리 preflight PASS        | 타입 6/6, Node 51건, shared 22건. ADR-344 소유 18파일의 격리 scoped preflight exit 0. 전체 main의 다른 작업자 types.ts 포맷 실패는 보존.             |

### 저장 경계와 외부 importer의 범위

`adr344ImportBoundaries.test.ts`는 무테마·기존 모델·adaptive-v1 각각의 Catalog JSON/불변 폴더 왕복과 사용자 full JSON·실제 v2 ZIP의 읽기→rehome→replace를 실행했다. 테마 0개, 모델 필드 부재, 활성 테마와 원본 graph를 그대로 보존했다. pen/Figma JSON과 Catalog manifest 없는 `canvas.fig` ZIP은 거절했다. 기존 `adr344NewProject`·`phase4eProjectFiles`·`phase4dProjectFile` 19건은 새 Default가 adaptive-v1인 생성·저장/재로드와 기존 파일 경계를 확인했다. 이는 파일/명령 시험이며 UI 파일 선택을 시험했다고 표현하지 않는다.

활성 Builder 입력은 Catalog JSON/ZIP만 읽고 공용 `importCatalogProjectContent`에서 문서 검증 후 프로젝트 ID·이름만 바꾼다. 새 기본 테마는 `newCatalogProjectDocument`의 생성 경로에만 있다. Figma import의 ADR-333은 Proposed이고 외부 `.pen` 상호운용은 ADR-248 사용자 범위 정정으로 제품 요구사항에서 제외됐다. 따라서 §6·§7의 importer 내부 미확인은 **현재 제품 경로 없음(N/A)** 으로 닫는다. 새 importer 구현은 하지 않았다. 원본: `import/report.md`와 인접 실행 로그.

### 실제 달력 시각·상태

Blue/Neutral, Yellow/Mist, Green/Mauve, Orange/Stone, Custom `#8C8CBB`/Mist, Custom `#8C8CBB`/Mauve, 기존 Blue × light/dark × selected/invalid = 28종을 실제 Calendar·RangeCalendar에서 비교했다. Canvas 채움·글자·Today dot 픽셀과 Compare Preview·독립 Publish의 실제 RAC DOM/픽셀을 읽었고 hover·키보드 focus·mousedown을 발생시켰다. 조건은 headed Chrome·1440×1000·DPR 1·CPU 1×, Builder 5178·Publish 3018이다. 실행 cwd와 서버 sourceRoot(`.cache/adr344-live`)를 구분하고 resolver·adaptiveContrast·session의 시작/끝 SHA 동일을 기록했다.

설치된 RAC는 invalid RangeCalendar를 눌러 새 범위의 anchor를 만들 때 root invalid=true를 유지하면서 셀 invalid=false로 전이한다. 그래서 rest/hover/focus는 빨간색이고 새로운 범위를 시작한 pressed는 accent색이다. 단일 Calendar pressed는 invalid 셀을 유지한다. 하니스는 관측 색으로 기대값을 역산하지 않고 이 root/cell 전이를 별도 단언한다. D3 invalid 규칙은 완화하지 않았다.

`live/final2/results.json`은 28종·1628개 단언 PASS, 미분류 console 단언 1개 FAIL로 **원본 exit 1**이다. 후속 `console-audit.json`은 유일한 오류가 정확한 `http://localhost:3018/favicon.ico` 404임을 분류했고 pageerror 0·resource failure 0·sourceUnchanged=true를 확인했다. 시각과 후속 감사는 PASS지만 원본 exit를 PASS로 바꾸지 않았다. 실행 하니스와 결과를 보존하고 동일 시각 입력의 세 번째 반복은 하지 않았다. 현재 하니스는 Publish의 정확한 `/manifest.json`·`/favicon.ico` URL만 선택 브라우저 자산 404로 분류한다.

### 지연 로드·실제 scheme 규칙·Publish 교체

`scheme/run9`는 headed Chrome 격리 컨텍스트·1600×1000에서 8개 동작을 통과했다. CPU throttle은 별도로 설정하지 않았다. 시작/끝 SHA가 같고 pageerror/HMR은 0이다.

- 생성 모듈 응답 2건을 보류하고 Orange/Stone에서 Blue/Neutral로 바꾼 뒤 응답을 풀어 Builder·Preview 모두 최종 Blue `#0072ce`를 유지했다.
- 실제 Button에 production `darkScheme`/`lightScheme` interaction을 저작하고 Preview와 독립 Publish에서 클릭했다. Yellow/Mist의 채움은 light `#b48a00`·dark `#f6be00`, 글자는 검정, 페이지는 light `#f5f9fb`·dark `#0e1213`이었다.
- Publish 최초 문서는 실제 JSON 파일 선택기로 읽었다. 이후 교체는 App의 새 세션 생성→이전 세션 dispose 순서를 따르는 공개 세션 API로 실행했다. 교체 파일 선택 UI 검증은 아니다. system→fixed light 뒤 OS dark가 이전 테마를 복원하지 않았고, system→system Pink/Stone은 현재 테마로 OS를 따라 페이지 light `#faf8f6`·dark `#13110f`를 보였다.

이전 system 세션의 OS 구독이 dispose 뒤 새 세션의 전역 CSS를 덮는 결함을 재현해 `catalogPreviewSession`의 3종 구독 해제와 대기 콜백 차단으로 수리했다. 회귀 2건 RED→GREEN, Publish 8건·Preview 11건 인접 시험 PASS. run9 원본의 Publish favicon 404 한 건은 그대로 두고 `scheme/run9/console-audit.json`에서 정확한 URL의 선택 자산으로 분류했다. 실제 JavaScript console 오류는 0이다. 이후 하니스의 URL 분류만 고쳤고 재실행한 결과로 대체하지 않았다.

### G3와 HC2

Gantt는 승인된 `e0254b4ad8`의 toolbar `flexWrap: nowrap`만 동결 baseline의 유일한 root toolbar에 명시적으로 반영하는 기대 변환을 사용한다. 나머지 DOM은 그대로 비교하고 실제 computed direction/wrap도 단언한다. baseline 전체를 재생성하지 않았다. `g3-final.log`: 실행 622·실패 105·기준선 104, FilterBar@L 1건은 재실행 통과하여 새 실패 0이다.

HC2는 A 초과 목록 전체가 일치해야 block하던 결함 때문에 다른 지표의 흔들림이 안정적인 초과를 가렸다. 동일 path/value의 반복 초과가 하나라도 있으면 차단하도록 수리했다. 회귀 31건 PASS, 실제 보고는 각 33개 초과 중 32개가 반복되어 `unmeasurable`→`block`이다. 이 수리는 게이트 정확성의 통과이며 제품 성능 통과가 아니다.

seed 60의 select/edit/drag/select-spread에서 **31개 등록 A는 ADR 이전·현재의 반복 값이 같으면서 2026-12-03 상한을 초과**했다. DOM attribute 등록 A 2개는 비결정적이다. 안정적인 ADR-344 추가 증가는 없지만 기존 초과를 면제하지 않았다. 상한 인상·baseline 갱신·A/B 재분류는 하지 않았다. baseline의 옛 commit 객체는 로컬에 없어 당시 source 복원 비교는 아니며, 실제 before는 ADR 착수 전 `f0fb6b383f`다. 원본: `perf/{gate-mask-live,ratchet60-attribution}.json`, `perf/ratchet-attribution.md`.

이어 현재 등록된 **15개 run을 각각 2회(총 30회)** 측정해 baseline 재설정 후보를 만들고 적용하지 않았다. 이 측정은 concurrency 3의 precise-coverage 카운트 검증이며 wall-clock 지연 비교에 쓰지 않는다. 기존 baseline 기준 첫 표본의 A 초과는 전체 run에서 88개였고, 이 중 반복 안정적인 상향은 85개, 흔들리는 초과는 3개였다. 이는 앞의 seed 60 부분집합 31개와 범위가 다르므로 모든 88개가 ADR 착수 전에도 같았다고 확대하지 않는다.

| 재설정 제안의 전체 범위     |    개수 |
| --------------------------- | ------: |
| 기존 metric 변경            |     494 |
| 새로 관측해 추가하는 metric |     826 |
| 안정적인 A 상한 인상 / 인하 | 85 / 62 |
| A→B / B→A 재분류            | 4 / 171 |
| 기존 A 키 퇴출              |       7 |

후보는 같은 두 표본에 대해 PASS이며 기존 class별 required key를 보존했다. 이는 **후보의 내부 정합 확인**으로, 기존 baseline의 통과나 향후 독립 측정의 보장이 아니다. 기존 A가 관측되지 않은 7개는 퇴출 제안이지 해당 비용이 불가능해졌다는 증명이 아니다. 원본 baseline SHA는 `960c8494f2c7619bc39f343b5220759c1908591cd6159c15277c092ec0260cbd` 그대로이고 `executed: false`, `approvedBy: PENDING_USER_APPROVAL`이다. **단순히 “31개 상향”을 승인받았다고 이 후보 전체를 적용하면 안 된다.** 상한 인상·등급 변경·키 퇴출을 포함한 전체 제안의 별도 결정이 필요하다. 원본: `perf/rebaseline-candidate/{review.md,review.json}`와 인접 후보·30개 보고.

### 배포 번들 성능과 남은 기준

합성 seed 60/600은 규모 검증용이다. Mac Apple M4 Pro·Chrome 158 headless·ANGLE Metal·1440×900·DPR 1·visible, 동시 측정 1개로 before/current를 교대했다. 무거운 병렬 빌드·시험·브라우저 측정은 중지했고 유휴 Vite 2개는 남았다. select/edit/page-switch/panel-toggle/drag/select-spread/theme-switch 7부류를 CPU 1×에서 seed당 3쌍, 4× 스트레스에서 1쌍 측정했다.

| 측정                                                  | before p50/p95/p99 (ms)  | current/final p50/p95/p99 (ms) | 한계·판정                                                     |
| ----------------------------------------------------- | ------------------------ | ------------------------------ | ------------------------------------------------------------- |
| 배포 cold navigation ready 3쌍                        | 335.2 / 342.8 / 342.8    | 346.5 / 347.6 / 347.6          | HTTP 캐시 비움·새 컨텍스트. IndexedDB 문서 준비는 타이밍 밖.  |
| seed 600·CPU 1× theme-switch rAF 간격                 | 16.7 / 33.4 / 83.3       | 16.7 / 33.4 / 116.7            | 표시 cadence이며 renderer CPU 시간이 아니다.                  |
| seed 600·CPU 4× theme-switch rAF 간격                 | 33.3 / 249.9 / 616.6     | 33.3 / 183.4 / 633.3           | 스트레스 1쌍. 향상 확정 근거가 아니다.                        |
| seed 600·CPU 1× trace render span                     | 2.734 / 28.279 / 30.436  | 2.816 / 31.351 / 34.745        | Chrome AnimationFrame::Render. 두 arm 모두 p95 16.67ms 초과.  |
| 같은 trace의 refresh interval에 시작한 전체 task wall | 13.729 / 30.342 / 32.898 | 14.761 / 33.075 / 40.457       | 명령·React·layout·renderer 포함. renderer 단독 비용이 아니다. |

세션 수리를 포함한 final build cold navigation 3회는 359.0/369.8/349.0ms로 모두 3초 미만이다. browser process 시작 시간은 포함하지 않는다. trace는 seed 600·CPU 1×의 drag/select-spread/theme-switch 각 arm 1회로 오버헤드가 있다. Chrome render span은 이전 명령 task·GPU·scanout을 제외한다. `render.frame` 표본이 없어 rAF cadence로 renderer CPU floor 통과를 주장하지 않는다.

before는 `f0fb6b383fe8dd7a94304b039e58d59e28ebdf89`, current/final은 `306b243529aa9bfad7966e6701d70da0ede8b460` 기반 격리 worktree이며 dirty 변경을 별도 기록했다. final build ID는 `mxkrrmah-0466f700`, `perf/final-source.json`에서 resolver/adaptiveContrast/session SHA와 메인 소스 일치를 확인했다. 세부 분포와 정의는 `perf/production-summary.{md,json}`·`perf/trace-summary.{md,json}`에 있다.

진단용 CPU profile에서도 before/final 모두 테마 전환의 공통 `consumeStep → createRoot → flatten/buildLayout` 경로가 관측됐다. 20회 전환에 양쪽 모두 flatten 40회·loadInitial 20회·computeLayout 20회였다. 100µs sampling과 별도 `ugrep` 부하가 있었던 진단 표본이므로 `sampledMs` 가중치를 latency·회귀·성능 개선 수치로 비교하지 않는다. 색상만 다시 바인딩하는 최적화는 theme/layout 및 rollback 계약 변경을 요구하므로 앞서 수리한 HIGH 1건의 작은 수정 범위로 취급하지 않았다. 원본: `perf/theme-{before,final}-profile-summary.json`.

**후속 경로:** 시각·scheme 추가 실행 대기는 없다. 연속 테마 전환의 기존 프레임 기준 미달과 등록 A 초과에 대한 성능 결정이 남아 있다. 재설정 후보는 전체 범위의 승인 전까지 미적용으로 두며, 설령 승인되더라도 baseline 정비만으로 프레임 p95 조건이 충족되지는 않는다. 원인 수리·대조·게이트 확인 전까지 G5 미충족을 유지한다. 소유 18파일의 격리 scoped preflight는 `scoped-preflight.log`에서 exit 0으로 통과했다. HEAD `306b243529` snapshot의 제품 소스 3파일은 main과 같고, CHANGELOG는 다른 ADR-341 작업 블록을 제외한 소유 hunk만 구성했다. 전체 main preflight의 타 세션 `types.ts` 포맷 실패를 이 범위의 실패로 합치거나 해당 파일을 수정하지 않았다. §7의 다른 ADR/공용 하니스 LOW deferred는 이 작업에서 일괄 수정하지 않았다.

## 9. 기존 기준 유지 성능 수리 (2026-12-13)

사용자 결정은 **기존 기준을 유지하고 성능 최적화까지 진행**하는 것이다. §8의 재설정 후보는 적용하지 않았다. G5는 아직 미충족이다.

### 테마 전환과 편집 비용

테마를 전환할 때 새 root에서 문서 전체를 해석한다. 이전 엔진이 마지막으로 계산한 값과 새 layout 입력이 일치할 때만 geometry를 재사용한다. 비교 대상은 엔진 소유권, root와 전체 ID, 각 style의 JSON, 실제 자식 순서, viewport, DPR, definite-zero 조건이다. 조건이 다르거나 외부 callback이 이전 geometry를 읽으면 원래의 전체 계산을 실행한다. 실제 Rust 엔진에서 색상만 다른 테마 20회와 매번 문서를 편집한 뒤의 전환 20회 모두 전체 해석을 수행하면서 clear/build/compute는 20회에서 0회가 됐다. 실제 layout 변경, Undo/Redo, 실패 도중의 rollback은 독립 fresh root와 대조했다.

resolver는 한 번의 동기 해석에서 같은 정의와 토큰을 공유한다. record의 출력과 저작 token ref는 각각 유지한다. 같은 root에서 사용하는 시각 정의의 해석 결과는 graph, revision, 설치된 테마 세대, 모드가 바뀌면 다시 계산한다. 동일 형제·wrapper 반복 탐색을 제거하고, 실제로 viewport SheetOverlay가 locale를 사용할 때만 읽도록 했다. 실제 600노드 전환에서 시각 토큰 조회가 3,916→4회, Text 정의 조회가 54,301→1,502회로 줄었다. 일반 편집 16회에서 getEntry 686회(상한 718), graph 811회(1,187), current 843회(1,219), revision 350회(442)였다.

Accent 생성에서는 동일한 hue의 투영과 비교 색의 휘도를 재사용한다. 표준 6자리 HEX 원색이 휴지·hover 조건을 모두 만족하면 원래 선택 순서상 첫 결과가 확정되므로 나머지 휴지 후보를 탐색하지 않는다. 잠긴 값, 실패, 비표준 입력은 원래 선택 규칙을 따른다. 원본 447개 입력의 결과 해시가 같고, 원색을 선택한 실측에서 휴지 검사 414→1회, 거리 정렬 비교의 거리 계산 684→0회였다. 원본 색상, 대비 실패 원인, 동일 hue의 20회 gamut 탐색도 검증했다.

Properties의 선택 대상·삽입 컨트롤을 공유하고 빈 구획 생성을 줄였다. spacing overlay는 한 그리기 호출에 paint 두 개를 공유한다. 같은 드롭 판정의 자식 목록은 세 번에서 한 번으로 줄었다. 새 내부 entry ID는 128bit 난수·validator를 보존하는 22자 suffix로 저장한다. 기존 ID와 프로젝트 UUID는 유지한다. 같은 14 step·12 switch·16 op에서 직렬화량 7,322/6,924B가 원래 7,324/6,926B 상한 안으로 들어왔다.

### Canvas 검증

Canvas의 overflow 순회는 같은 root의 records Map을 공유한다. 이동된 페이지의 좌표는 원래 page-local 왕복 계산을 유지한다. 격리된 Builder에서 크기 축소, Undo, 실제 wheel 스크롤, root 교체, 축소와 음수 pan을 포함한 6상태를 전후 비교했다. 확인 영역의 픽셀 차이 0, geometry·hit·카메라·실제 입력·문서 내용 일치를 확인했다. 원본 전체 문서 12개와 캡처는 `perf/image-reads-live-final3/`에 있다.

스크롤바가 이미 보일 때 같은 class를 반복 작성하던 경로를 제거했다. 원래 pan 입력 180회에서 DOM 속성 변이는 1,082→724회(상한 1,078)였고, 마지막 입력 뒤 1초에 사라지는 기존 동작을 확인했다. 정확히 같은 camera·DPR·content의 native snapshot을 재사용하면 추가 cleanup 렌더를 생략한다. 실제 DPR 1·2에서 새로 그린 화면과 픽셀 차이 0, 대기 300ms 중 추가 제출 0을 확인했다. 등록 zoom-ladder 두 번에서 cleanup은 13→10회, main/overlay 제출은 각각 36→33회였다.

### 측정 결과와 남은 조건

600노드·2페이지에 미리 만든 서로 다른 테마 20개를 차례로 활성화하고, 이어 각 전환 전에 실제 문서 편집을 한 번씩 수행했다. before/after는 새 브라우저 컨텍스트에서 3쌍 교대했다. Chrome 158, 1440×900, CPU 1×, DPR 1, visible 조건이다. 외부 `ugrep` 부하는 기록했다. `AnimationFrame::Render`는 Chrome renderer가 소비한 경과 시간이며, 전체 task 시간은 각 RAF 구간에 시작한 RunTask의 전체 시간을 합산한다.

| 73개 파일 최종 통합 소스    | 수리 전 p95 3회 (ms)     | 수리 후 p95 3회 (ms)     | 16.67ms 판정 |
| --------------------------- | ------------------------ | ------------------------ | ------------ |
| cold 전환, renderer span    | 27.146 / 28.263 / 27.947 | 18.698 / 18.065 / 18.930 | 미충족       |
| 편집 후 전환, renderer span | 24.779 / 25.997 / 25.664 | 15.393 / 15.661 / 15.377 | 세 표본 충족 |
| cold 전환, 전체 task        | 30.856 / 33.243 / 30.860 | 20.950 / 19.804 / 20.042 | 미충족       |
| 편집 후 전환, 전체 task     | 25.046 / 26.285 / 25.943 | 16.309 / 16.070 / 17.065 | 한 표본 초과 |

같은 cold 20회 전환에 걸린 전체 task 시간은 610.93/627.90/622.80ms에서 419.28/418.47/422.94ms로 줄었다. 배포 번들의 초기 로드 3회는 388.9/373.6/354.9ms로 모두 3초 이내였다. 원본은 `perf/cold-switch-final73/{results,total-cost}.json`과 `perf/final73-load.log`에 있다. 별도 감사 브라우저와 시간이 겹친 중간 측정 `cold-switch-aggregate`는 시간 판정에서 제외했다. 측정기 자체의 영향을 살핀 별도 1쌍에서는 배포 기본 perf 기록을 유지하고 선택적 frame capture와 하니스 recorder를 끈 상태에서 cold renderer p95가 27.895→18.710ms였다. 이 대조에서도 기존 기준을 넘었다(`perf/final73-natural/results.json`).

등록 15개 run과 상한을 초과한 8개 run을 재실행했다. A 상한을 넘은 30개 중 **28개가 같은 값으로 재현돼 기존 게이트 판정은 BLOCK**이다. 사진 load-zoom의 main·overlay는 두 회 모두 초과했으나 값이 달라 28개에 포함되지 않았다. B 경고 28개, 필수 키·부류 누락 0, 런타임 오류 0, 측정 중 소스 변경 0이었다. 함수 계수는 모두 기존 상한 이내다. 이전 통합본에서 확정 초과였던 34개 중 스크롤바 DOM과 zoom-ladder cleanup·main·overlay 4개가 최종 소스에서 통과했다.

- `many-pages100`의 wheel 180회 중 21회는 clamp로 카메라가 움직이지 않는다. 나머지 159회에서 당시 renderer가 화면을 제출했다. 종전 하니스는 마지막 입력을 기록하기 전에 종료했다. 실제 session 종료와 추가 2 RAF까지 관측하면 hit+miss는 159회이며 기존 두 상한의 합은 108+50=158회다. 동일 camera의 중복 제출은 0회였다. 동등 조건에서 snapshot 재사용으로 더 비싼 miss는 52→38회로 줄었다. [측정 하니스](../../../apps/builder/scripts/perf-baseline.mjs)
- `many-pages66`은 cold 215→213회, warm 196→198회로 총 411회와 eviction 411회가 같다. warm 단독 상한 196은 여전히 초과한다. 다음 drag/edit 부류의 비용은 원본과 같았다.
- `scroll-boxes`의 스크롤바 수리 직후 속성 변이는 136회였다. 그중 7회는 CSS로 항상 숨긴 Layers 들여쓰기 가이드의 선택 상태를 갱신하는 쓰기였다. 들여쓰기 너비는 유지하고 숨긴 가이드와 그 상태 계산을 제거한 뒤, 새 프로젝트 두 개에서 각각 129회로 기존 상한을 충족했다. DPR 1·2에서 부모·자식·형제 행의 선택, 다중 선택, hover, pressed, focus를 전후 대조한 30쌍 모두 위치와 픽셀이 일치했다.

위 73파일 측정의 원본은 `perf/final73-registered-gate/{result.md,summary.json}`에 있다. 들여쓰기 수리를 포함한 77파일에서 등록 15개와 초과한 7개를 재검했다. 같은 값으로 재현된 A 초과는 27개, B 경고는 26개였다. 필수 계수 누락, 소스 변동, 런타임 오류는 0건이었다. 기존 기준선 SHA-256은 `960c8494f2c7619bc39f343b5220759c1908591cd6159c15277c092ec0260cbd`다. 근거는 `perf/hidden-indent/registered-gate/summary.json`과 `perf/hidden-indent/live/results.json`이다.

카메라가 움직인 횟수만으로 필요한 GPU 제출 횟수를 추론했던 이전 해석을 정정한다. 실제 Builder에서 직전 제출과 전체 RGBA를 대조한 결과, 일반 pan 180회 중 164회는 동일한 화면이었다. 37번째 이동에서 회색 상자의 오른쪽 경계가 나타나며 2,876픽셀이 바뀌었다. 별도의 일반 줌에서는 카메라가 바뀐 159회 중 129회가 직전과 동일한 투명 화면이었다. 서로 다른 위치에서도 같은 화면을 재사용할 수 있는지는 콘텐츠·오버레이와 snapshot의 유효 조건을 함께 확인해야 한다. 세 pan 시나리오의 `panFrames`와 거리 구간 계수만은 실제 카메라 이동을 직접 센다. 재생을 생략해도 180회가 집계되어 현재 상한 179회를 넘는다. 기존 상한과 입력은 유지한다. 근거는 `perf/pan-native-adjacent-summary.json`, `perf/zoom-native-adjacent-summary.json`, `perf/pan-input-contract-review.json`이다.

최종본에서 정적 Spectrum blue 모양을 모드별로 한 번만 풀고, 등록된 Tone 사다리는 호출자가 바꿔도 다른 호출에 영향을 주지 않는 사본을 돌려준다. 40번의 실제 전환 입력을 재생한 최종 색상 해시는 원본과 모두 같았다. 일반 Frame·Text에는 색상 상속 owner가 없을 때 불필요한 저작 색상 조회를 생략했다. SideNav·Tree owner의 상속 결과와 해제는 인접 회귀로 고정했다.

격리된 최종 소스에서 변경된 Vitest 31파일의 291개 검사와 `codex:preflight`가 통과했다. 실제 Calendar·RangeCalendar의 Canvas·Preview·Publish 28종, 1,630개 단언이 통과했다. 런타임·필수 리소스 오류 0, Publish의 선택적 `favicon.ico` 404 한 건이었다. 전체 G3 622개에서 기존 기준선 밖의 반복 실패는 0개였다. 첫 시도에서만 실패한 Gantt는 재실행에서 통과했다. ADR319의 별도 snapshot 실패는 착수 전 `306b` 제품 원문으로 재현한 diff 604줄과 정확히 같았다. 근거는 `live/final73/results.json`, `perf/final73-{preflight,g3}.log`, `perf/adr319-baseline306b/report.json`이다.

### 후속 수리 실측

- 600노드에서 정의가 실제로 읽는 prop이 바뀌었을 때만 파생 스타일을 다시 해석한다. 테마 20개 각각의 변경 직후와 비동기 사다리 준비 직후에 소비 레코드 602개·geometry·레이아웃 입력·CSS 변수·색·경고를 비교한 해시 40개가 일치했다. 비동기 준비가 있는 첫 전환의 시각 정의 해석은 3,612→4회, 이후 19회는 각각 1,806→2회였다. 비교 시점을 실제 준비 상태로 맞췄다. Calendar·RangeCalendar의 Canvas·Preview·Publish 28종과 1,630개 단언이 통과했다. 근거는 `perf/renderer-prop-reads/ready-output.json`과 `live/results.json`(같은 디렉터리)이다.
- 66페이지에서 이동 후 줌을 마치면 그릴 픽셀이 없는 단일 투명 상자도 매번 native picture를 생성했다. 빈 self paint를 기존 노드·크기 키로 보관하고 자식은 계속 그린다. 실제 CanvasKit `PictureRecorder.beginRecording` 호출과 등록 지표 모두 198→186회로 상한 196회를 충족했다. 같은 줌 중 cold 213회와 퇴거 411회, 뒤따른 drag·edit의 warm 2·10회도 확인했다. DPR 1·2에서 투명 부모와 불투명 자식의 색 변경·Undo·Redo 등 여덟 상태를 전후 대조해 달라진 픽셀은 0개였다. 근거는 `perf/warm-clear-box-cache/native-allocation-counts.json`과 `perf/warm-clear-box-cache/visual.json`이다.

### 기존 상한으로 검증한 통합 결과

서로 같은 화면만 GPU에서 다시 제출하지 않도록 했다. 콘텐츠 전체가 투명하다는 확인은 패딩을 포함해 실제로 실행한 명령을 기준으로 한다. 수평 이동은 실제 그리기 영역·오버레이·배율·정수 픽셀 이동이 모두 재사용을 허용할 때만 생략한다. 큰 좌표에서 Skia의 단정밀도 오차가 테두리 판정을 바꿀 수 있으면 다시 그린다. 실제 Builder에서 페이지 X가 67,108,864일 때 뷰포트가 3px에서 9px 안쪽으로 이동하자 테두리 32픽셀이 바뀌었고 자식 클릭도 올바른 대상을 선택했다.

- 일반 pan의 제출은 180→42회였다. 같은 입력의 DPR 2 등록에서는 180개 화면이 모두 달랐다. 별도의 동일 화면 비교에서 생략한 DPR 1의 138회와 DPR 2의 131회를 원래 렌더러로 강제 제출해 857,952,000픽셀에서 차이 0을 확인했다.
- 빈 화면 줌에서는 159→60회, 100페이지의 투명한 pan에서는 180→0회로 제출이 줄었다. 사용자가 100%, 200% 또는 화면 맞춤을 고른 단발 줌은 목표 화질을 첫 프레임에 그린다. 단계별 줌 왕복에서 제출은 33→23회로 줄었고 콘텐츠 캐시 miss는 20회였다.
- 600노드 테마 전환에서 레이아웃 입력이 일치할 때 스타일·자식 인덱스를 공유하고, 실제 쓰기가 일어나면 해당 root의 사본을 만든다. 엔진 입력 인계 21회에서 6개 Map과 1개 Set의 복제 순회는 0회였다. 세 root 중 어느 하나를 먼저 편집해도 나머지 값이 보존됐다. 글꼴 요청을 수집할 때는 family·weight·style만 읽으며 20개 테마의 즉시·준비 완료 상태에서 요청 결과가 같았다.

| 600노드, CPU 1×, production p95 |     기준 | 수리 전 3회 (ms)         | 통합 소스 3회 (ms)       |
| ------------------------------- | -------: | ------------------------ | ------------------------ |
| 첫 활성화, renderer             | 16.67 ms | 28.289 / 27.853 / 27.940 | 18.337 / 17.928 / 18.272 |
| 편집 후 활성화, renderer        | 16.67 ms | 24.569 / 26.190 / 25.819 | 14.162 / 14.156 / 14.066 |
| 첫 활성화, 전체 task            | 16.67 ms | 37.325 / 33.310 / 31.307 | 19.365 / 19.223 / 18.956 |
| 편집 후 활성화, 전체 task       | 16.67 ms | 24.868 / 26.512 / 26.125 | 15.964 / 15.663 / 15.676 |

초기 로드는 331.1 / 327.5 / 321.9ms였다. 105개 파일을 고정해 기존 등록 15개와 초과한 4개를 다시 실행했다. 같은 값으로 재현된 A 초과는 13개, B 경고 25개, 필수 키·실행 부류 누락 및 런타임 오류 0건이었다. 중간 통합에서 드래그·중첩 편집에 생겼던 명령 버퍼 Proxy 읽기는 실행 중인 reader를 재사용해 다시 0회로 만들었다.

남은 13개는 세 pan 등록의 입력 계수 6개(180/179), DPR 2 pan의 main·overlay·hit 3개(180/179, 180/179, 175/170), 사진 일반 zoom의 main·overlay 2개(각각 153/152), 사진 load-zoom의 main·overlay 2개(이번 두 회 각각 153/151)다. 사진 로딩 시점에 따른 값의 변동은 이전 측정에도 있다. 사진 일반 줌의 153개 화면은 모두 직전과 달랐다. 배율 상한에서 선명화를 앞당기는 실험은 즉시 역방향 입력 시 콘텐츠 기록을 1→2회로 늘려 제외했다. **기존 G5는 미충족이다.**

첫 활성화에서 서로 다른 테마 두 개의 레코드를 비교하면 602개 중 302개는 필드값이 모두 같고 300개는 글자색이 달라졌다. 다만 그리기 결과는 조상 상태·이미지 준비·폰트·오버레이에도 의존한다. 기존 경로에서 동일 Frame의 자체 paint 구성에 쓴 production 샘플은 전환당 약 0.13ms였다. 레코드 구성의 선택 필드와 `styleOf`의 임시 객체를 줄인 격리 실험은 일관된 프레임 개선이 없어 제품에 반영하지 않았다. 기존 상한을 변경하려면 입력 분포와 렌더 비용을 구분해 결정해야 한다.

제품 입력, 비교 기준, 원시 계수를 보존했다. 원본은 로컬 실행 기록의 `perf/verified-105/{source.json,registered-gate/summary.json,production/total-cost.json,load.json}`, `perf/pan-product-result.md`, `perf/zoom-empty-frame-evidence.json`, `perf/zoom-discrete-quality-evidence.json`, `perf/f32-page-border-live/result.json`에 있다.
