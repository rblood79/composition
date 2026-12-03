# 암묵적 불변식 — 판정 기록 (2026-12-02)

코드가 기대지만 어디에도 적거나 강제하지 않은 불변식을 골라, 하나씩 **증명 · 경계 탐색 · 반례** 중 하나로 판정했다. 이 폴더의 테스트가 그 판정을 고정한다.

- 성립한 불변식은 일반 `it` 이다. 깨지면 빨간색이 된다.
- 반례는 찾았을 때 `it.fails` 로 두고 (결함이 있는 동안 통과), 고친 뒤 `it` 으로 바꿨다 — F1 ~ F6 모두 고쳐서 지금은 `it.fails` 가 없다.
- 실행: `pnpm -F @composition/shared exec vitest run src/catalog/__tests__/invariants`
- 실패 재현: `INVARIANT_SEED=<seed>` (메시지에 seed 가 찍힌다) · 탐색 양 늘리기: `INVARIANT_SCALE=10`

## 판정 방법

| 표시      | 뜻                                                                               |
| --------- | -------------------------------------------------------------------------------- |
| 증명      | 입력 공간을 유한한 분할로 나눠 모든 칸을 실행했거나, 아래에 적은 논증이 성립한다 |
| 경계 탐색 | seed 고정 무작위 탐색 또는 깊이 1 전수. 찾지 못했다는 뜻이지 없다는 뜻은 아니다  |
| 반례      | 구체적인 입력으로 깨지는 것을 보였다 (`it.fails`)                                |

## 판정표

| ID  | 불변식                                                                                                         | 방법                                                                                                                                                                                                                                                                             | 결과                                                                                            |
| --- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| I1  | 거부된 transaction 은 문서 · revision · 색인을 바꾸지 않는다                                                   | **증명** (아래 「I1 의 증명」) + 경계 탐색 — 120 seed × 40 step (거부 사유 28종) + 깊이 1 구조 op 전수                                                                                                                                                                           | 성립                                                                                            |
| I2  | 커밋한 transaction 의 `inverse` 가 문서와 모든 색인을 되돌린다 (undo)                                          | 경계 탐색                                                                                                                                                                                                                                                                        | **반례 F1 · F2** → 둘 다 수정, 같은 entry 를 여러 번 쓰는 transaction 까지 넣은 생성기에서 성립 |
| I3  | undo 뒤 `forward` 가 커밋 상태를 되돌린다 (redo)                                                               | 경계 탐색                                                                                                                                                                                                                                                                        | 성립                                                                                            |
| I4  | 증분으로 고친 색인 (owner · definition · template · token · ref · collection) = 처음부터 만든 색인             | **증명** (아래 「I4 의 증명」) + 경계 탐색 + 깊이 1 전수. 증명을 쓰다 색인 하나 (library 정의 → override) 에서 반례를 찾았다                                                                                                                                                     | **반례 F6** → 수정 뒤 성립                                                                      |
| I5  | 커밋된 문서는 전체 로드 검증 (`new CatalogGraph`) 을 통과한다 — 증분 구조 검증이 전체 검증보다 약하지 않다     | 경계 탐색 + 깊이 1 전수                                                                                                                                                                                                                                                          | 성립                                                                                            |
| I6  | `revertCommit` 이 문서 · 색인 · revision 을 정확히 되돌린다                                                    | 경계 탐색                                                                                                                                                                                                                                                                        | 성립                                                                                            |
| I7  | 합친 history (`mergeHistory`) 의 forward 를 한 transaction 으로 돌려도 같은 문서, 합친 inverse 는 시작 문서로  | 경계 탐색 — 60 seed                                                                                                                                                                                                                                                              | 성립                                                                                            |
| L1  | 로드 마이그레이션은 멱등이다 — M(M(d)) = M(d)                                                                  | **증명** (S2 표): 규칙들이 갈리는 값은 `s2PropAlignment.ts` 에 적힌 literal 과 수의 범위뿐이라, 그 literal 전부 + 수 (0 · 1 · 2 · 3 · 1.5 · −1) + 불리언 · 객체 · mask 로 모든 갈래를 실행했다. 키 하나씩 전수 + 같은 표의 키를 동시에 쓴 값 쌍 전수. Column · Cell 은 경계 탐색 | 성립                                                                                            |
| L2  | 저장 → 다시 열기가 항등이다 (커밋된 값은 다시 열어도 같다)                                                     | 반례 탐색 — 실제 라이브러리로 3,024 조합. 수정 뒤 S2 표는 **증명** (L1 과 같은 유한 분할 전부: 거부되거나 다시 열어도 같다), Column · Cell 은 경계 탐색                                                                                                                          | **반례 F3** → 수정                                                                              |
| J1  | 큰 정수 JSON 읽기: 원문 훑기 경로 = reviver (`context.source`) 경로                                            | 경계 탐색 — 무작위 JSON 4,000 개 (이스케이프 · 지수 · 16 자리 이상 key 포함)                                                                                                                                                                                                     | 성립                                                                                            |
| J2  | `stringifyJsonLossless` 의 `JSON.rawJSON` 경로 = 대체 경로                                                     | 경계 탐색 — 2,000 개                                                                                                                                                                                                                                                             | 성립                                                                                            |
| J3  | 저장된 `bigInt` 값은 유효한 JSON 으로 나가 같은 값으로 돌아오고, JSON · 글자 두 진입 경로가 같은 값을 저장한다 | 반례                                                                                                                                                                                                                                                                             | **반례 F4** → 수정                                                                              |
| W1  | waterfall 의 열 선택이 DOM (`catalogWaterfallLanes`, f64) 과 엔진 (`masonry_lanes`, Rust f32) 에서 같다        | 정수 높이: **증명** (아래). 소수 높이: 컴파일한 Rust 함수와 차등 탐색 20,000 건                                                                                                                                                                                                  | 정수는 성립, 소수는 **반례 F5** → 수정                                                          |

### I1 의 증명 — 거부된 transaction 은 아무것도 바꾸지 않는다

`applyCatalogTransaction` 이 graph 를 바꾸는 호출은 `graph.commit` 하나이고 (`transaction.ts`), 그 앞의 graph 호출은 모두 읽기다 (`getEntry` · `ownerOf` · `referrersOf` · `instancesOf` · `libraryFor` · `validate*`). `library` getter 의 `forkedLibrary` 는 커밋된 table 의 memo 라 관찰되는 상태가 아니다. 모든 거부 (`throw`) 는 `commit` 호출 전에 일어난다. `commit` 안에서 던질 수 있는 곳은 record 복사 (`ownedRecord` 의 `structuredClone`) 인데, 복사를 전부 끝낸 뒤에야 table · 색인 · revision · history 를 쓴다. 그러므로 던지는 transaction 은 graph 의 어떤 필드도 바꾸지 않는다. 남는 가정: `replace` 와 `edgesOf` 는 검증을 통과한 record 에서 던지지 않는다 (Map · Set 연산과 순수 함수뿐이다).

### I4 의 증명 — 증분 색인 = 처음부터 만든 색인

색인 상태를 triple 집합 S(T) = ⋃ E(e) (e ∈ table T, E = `edgesOf`) 로 본다. `Map<key, Set<target>>` 의 `add` · `remove` (빈 key 정리 포함) 는 triple 집합의 원소 추가 · 제거와 정확히 같다.

1. **E 는 record 만의 함수다.** `edgesOf` 는 graph 를 읽지 않는다.
2. **서로 다른 entry 의 edge 는 겹치지 않는다.** owner edge 는 key = 그 entry 의 id, 나머지 edge 는 target = 그 entry 의 id 다. 그래서 triple 하나가 그것을 낸 entry 를 정한다: E(e) ∩ E(f) = ∅ (e ≠ f).
3. **`replace` 는 S 를 정확히 옮긴다.** 바뀐 id 집합 C 에 대해 O = ⋃ E(T(c)), N = ⋃ E(T′(c)) 를 만들고 O∖N 을 빼고 N∖O 를 더한다. 2 에 의해 S(T) = (S(T)∖O) ⊎ O 이고 S(T)∖O 는 바뀌지 않은 entry 의 edge 뿐이므로, 결과 = (S(T)∖O) ∪ N = S(T′). `sameOwnedChildren` 이 참인 entry 는 owner edge 를 양쪽에서 빼는데, 그 판정은 소유 자식 목록이 같을 때만 참이므로 빼는 집합이 양쪽에서 같다 (descendantOverrides 가 같은 객체면 `children` 만 비교 — 나머지 소유 자식이 같은 객체에서 나온다).
4. **`childToOwner` (함수 색인).** 검증이 자식마다 소유자를 하나로 강제한다 (`DUPLICATE_OWNERSHIP`). `replace` 는 모든 제거를 모든 추가 앞에 하므로, 자식이 A 에서 B 로 옮겨도 마지막 값은 B 다.
5. **override 색인 (library 정의 → override, 함수 색인).** 검증이 target 마다 override 를 하나로 강제한다. 4 와 같은 순서가 필요한데 수정 전에는 entry 마다 「지우고 넣기」 를 번갈아 해서 성립하지 않았다 — F6.

`commit` 과 `revertCommit` 은 둘 다 `replace` 를 지나므로 I6 의 색인 부분도 같은 증명으로 덮인다. 시험은 이 증명의 전제를 지키는지 본다 — 생성기가 이제 override 를 만들고 · 옮기고 · 지우며, 색인 비교에 override 조회를 넣었다.

W1 정수 경우의 증명: 입력이 모두 정수이고 열 높이 합이 2^24 미만이면 f32 · f64 의 모든 덧셈과 비교가 정확하다. 두 구현은 같은 연산을 같은 순서로 하므로 같은 열을 고른다. 테스트의 f32 이식 (`engineLanes`) 은 Rust 함수와 20,000 건에서 모두 같았다.

## 반례

### F1 — `Object.prototype` 이름의 키를 지우는 op 의 undo 가 던진다 (수정됨)

`transaction.ts` 의 patch 경로가 이전 값을 `prior[op.key]` 로 읽는다. 키가 `constructor` · `toString` · `hasOwnProperty` 같은 이름이면 상속된 함수를 이전 write 로 읽는다.

- `patchNodeProp { key: "constructor", write: remove }` 는 바뀌는 것이 없는데 커밋되고 (revision · History 한 줄), inverse 의 write 가 `Object` 함수다. 그 undo 는 `OBJECT_REQUIRED` 로 거부된다. `toString` 이면 `structuredClone` 이 `DataCloneError` 를 던진다.
- 같은 이유로 `__proto__` 에 값을 쓰면 props 의 prototype 이 바뀌고 키는 저장되지 않는다. 검증도 `accepts[key]` 를 같은 방식으로 읽어, 이런 키는 `PROP_NOT_ACCEPTED` 가 아니라 `PROP_TYPE_MISMATCH` 로 거부된다.
- 영향: undo 가 던지면 그 항목이 undo 스택 맨 위에 남아, 그 뒤의 undo 가 모두 막힌다. 패널은 이런 키를 쓰지 않는다 — 임의 키를 넘기는 경로 (Code 보기 · AI 편집) 에서만 닿는다. 실제 화면에서 재현하지는 않았다.
- 수정 (2026-12-02): patch op 는 이전 값을 own 키로만 읽고 (`transaction.ts` `ownWrite`), `__proto__` 키는 `UNKNOWN_FIELD` 로 거부한다. 검증의 `accepts` 조회도 own 키만 본다 (`graph.ts`). 무작위 탐색이 이제 이런 키를 늘 만든다.

### F2 — 같은 transaction 의 뒤 op 가 덮어쓴 앞 op 의 값이 inverse 에 남는다 (수정됨)

`put` 의 inverse 는 그 시점의 staged record 를 담는다. 앞 op (patch) 가 검증되지 않은 값을 stage 하고 뒤 `put` 이 덮어쓰면, 커밋 검증은 마지막 값만 보므로 통과하지만 inverse 의 `put` 에는 잘못된 중간 record 가 들어간다. `put` 은 stage 때 바로 검증하므로 undo 가 `VISUAL_VALUE_TYPE` 등으로 거부된다.

- 재현: `[patchNodeVisual color = 12, put (원래 노드)]` → 커밋 성공 → undo 거부.
- 영향: 명령이 만드는 op 는 보통 같은 노드를 두 번 쓰지 않아 실제 경로에서 재현하지 못했다. transaction 층의 보장 (「커밋한 것은 되돌릴 수 있다」) 이 깨진 것이다.
- 수정 (2026-12-02): inverse 에 넣는 `put` 의 record 가 이번 transaction 이 stage 한 것이면 그 자리에서 검증한다 (`transaction.ts` `inversePut`). 위 transaction 은 커밋 전에 `VISUAL_VALUE_TYPE` 으로 거부된다 — 잘못된 값은 중간에도 커밋되지 않는다. 무작위 탐색이 이제 같은 entry 를 여러 번 쓰는 transaction 을 늘 만든다 (생성기의 `knownHazards` 옵션 삭제). shared · builder 단위 시험에서 정상 명령이 거부된 것은 없었다.

### F3 — 검증이 받는 값을 로드 마이그레이션이 바꾼다 (저장 → 다시 열기 ≠ 항등, 수정됨)

`createCatalogGraph` 는 열 때마다 S2 마이그레이션과 Column · Cell 마이그레이션을 돈다. 그런데 transaction 검증은 그 마이그레이션이 바꾸는 값을 그대로 받는다. 편집한 세션에서는 값이 보이고, 다시 열면 바뀌거나 사라진다. 실제 라이브러리로 찾은 것:

| 값                                                                    | 다시 열면                                                                                                                                                     |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TextField `type: "number"`                                            | 사라진다                                                                                                                                                      |
| Checkbox · Switch · Radio · Tree `variant` (`emphasized` · `default`) | `isEmphasized` 로 바뀌거나 사라진다                                                                                                                           |
| Cell 의 Styles `width` (sizing · visual)                              | 사라진다 — Styles 패널이 Cell 의 width 를 그대로 쓴다                                                                                                         |
| Column 의 sizing · visual `width` · `minWidth`                        | Column 의 `width` prop 으로 옮겨간다 — 패널은 선택이 **모두** Column 일 때만 prop 으로 돌려 쓰므로, Column 과 다른 요소를 같이 골라 폭을 쓰면 여기에 해당한다 |

- 추가 (F3d): 마이그레이션 주석은 「export 한 문서는 graph 의 frozen record 이고 Publish 가 그것을 다시 연다」 를 전제로 한다. 위 값이 든 graph 의 `exportDocument()` 를 그대로 다시 열면 frozen 객체의 키를 지우다 `TypeError` 가 난다. 지금 호출처는 모두 JSON 을 거쳐 이 경로를 타지 않는 것을 확인했다 (snapshot · 파일 · preview · storage).
- 실제 화면 재현 (2026-12-02, Chromium): 새 프로젝트에 Table 을 넣고 Cell 을 골라 Design ▸ Layout 의 Width 에 180 을 쓰면 세션의 Cell 에 `sizing.width = 180` 이 저장되고, 다시 열면 사라졌다.
- 수정 (2026-12-02, 사용자 결정 「쓸 때 거부」): 커밋 검증이 각 entry 를 로드 마이그레이션에 넣어 보고, 바뀌는 값이 있으면 `LOAD_REWRITES_VALUE` 로 거부한다 (`s2PropAlignment.ts` `catalogEntryLoadRewrites`). Cell 은 Design 패널의 Width · Min W · Max W 칸을 끄고, Canvas 크기 손잡이는 Cell 의 높이만 쓴다. 이 검사가 Components 의 Library 페이지에서 하나를 더 찾았다 — Checkbox · Switch 카드가 `variant: "default"` 를 저장하고 있었고 다시 열면 지워졌다 (보이는 것은 같다). 카드는 이제 그 값을 로드가 읽는 S2 형태로 쓴다 (`componentsPage.ts` `variantProps`). 같은 화면에서 Width 칸이 꺼진 것과, 명령으로 직접 쓰면 거부되는 것을 확인했다.

### F4 — `bigInt` 필드의 `"007"` (수정됨)

JSON 진입 (`readEncoded`) 은 `/^-?\d+$/` 에 맞는 글자를 이미 정규 값으로 보고 그대로 저장한다. 글자 진입 (`readEncodedText`) 은 `BigInt` 로 정규화해 `"7"` 을 저장한다 — 같은 입력이 진입 경로에 따라 다른 값이 된다 (ADR-313 은 진입 경로가 같은 변환기를 지난다고 정한다). 저장된 `"007"` 이 나갈 때 `rawJsonNumber("007")` 은 유효하지 않은 JSON literal 이라, Node 24 · 최신 브라우저에서는 `JSON.rawJSON` 이 `SyntaxError` 를 던지고 그 밖에서는 잘못된 body 를 보낸다.

- 수정 (2026-12-02): `isCanonical` 은 `BigInt` 정규형만 정규 값으로 본다 — `"007"` 은 두 경로 모두 `"7"` 로 저장된다. 이미 `"007"` 로 저장된 값도 나갈 때 정규형 literal 로 쓴다 (`writeEncoded`).

### F5 — waterfall 열 선택이 Canvas 와 Preview 에서 갈린다 (1px 경계, 수정됨)

두 구현은 「1px 안의 동률은 왼쪽 열」 이라는 같은 규칙이지만, 엔진은 f32, DOM 은 f64 로 열 높이를 더한다. 높이 차가 정확히 1px 근처면 한쪽은 동률, 다른 쪽은 아니라고 본다. 무작위 20,000 건 중 3 건이 갈렸고, 줄인 예는 열 4 · 간격 16 · 카드 8 장 (높이 99.9 · 1.3 · 120.7 · 100) 에서 마지막 카드가 Canvas 는 2 열, Preview 는 3 열에 놓인다.

- 영향: 소수 높이 카드가 쌓인 CardView · GridList waterfall 에서 드물게 한 카드가 다른 열에 놓인다. 실제 화면에서 재현하지는 않았다.
- 수정 (2026-12-02): `catalogWaterfallLanes` 가 엔진처럼 f32 로 더한다 (`Math.fround`). 위 예에서 두 쪽 모두 2 열이다.

## 다루지 않은 것

레이아웃 엔진 (Rust) 의 배치 결과, Canvas 렌더, IndexedDB 저장의 revision 비교 · autosave 순서, Preview 동기화, 명령 (`commands/**`) 수준의 불변식은 이번에 판정하지 않았다. 마지막 것은 실제 라이브러리와 workspace 를 띄워야 해서 다음 단계로 남긴다. 「모든 암묵적 불변식」 은 열거할 수 없으므로, 여기 적은 것은 문서 모델 · 히스토리 · 로드 · 데이터 진입 · Canvas↔DOM 공유 규칙에서 고른 목록이다.

### F6 — 한 transaction 이 override 의 target 을 다른 override 로 넘기면 색인에서 빠진다 (수정됨)

I4 의 증명을 쓰다 찾았다. `graph.ts` `replace` 는 바뀐 entry 마다 「옛 override 의 target 지우기 → 새 override 의 target 넣기」 를 번갈아 했다. 새 주인이 먼저 처리되면 뒤 entry 의 지우기가 그것을 지운다.

- 재현 1: override o1 (→ text) · o2 (→ box) 가 있을 때 `[put o1 → box, put o2 → text]` → `getDefinitionOverride(box)` 가 없음 (처음부터 열면 o1).
- 재현 2: o1 (→ text) 이 있을 때 `[put o2 → text, remove o1]` → text 의 override 가 없음.
- 영향: 그 library 정의의 모든 instance 가 다시 열 때까지 project 기본값 (override 의 defaults · visual) 없이 그려진다. 지금 명령은 target 마다 기존 override 를 다시 쓰고 지울 때는 따로 지워서, 실제 화면에서 닿는 길은 찾지 못했다 — op 를 직접 만드는 경로 (Preview 동기화 · Code 보기 · AI) 가 이 순서를 내면 닿는다. 그래서 실제 화면 재현은 하지 않았다.
- 무작위 탐색이 놓친 이유: 생성기가 override 를 만들지 않았고 색인 비교에 override 조회가 없었다. 둘 다 넣자 수정 전 코드에서 seed 24 가 바로 깨졌다.
- 수정 (2026-12-03): 모든 옛 override 를 먼저 지운 뒤 새 것을 넣는다.
