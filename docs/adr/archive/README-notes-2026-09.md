# ADR 대시보드 서술 아카이브 (2026-09-09 이관)

> `docs/adr/README.md` 가 3.6MB (표 패딩 3.2MB · 실내용 395KB) 로 불어나 실무에서 읽히지 않았다.
> 대시보드는 **지금 열려 있는 것** 중심으로 줄이고, 아래 네 덩어리를 여기로 옮긴다.
> **내용은 삭제하지 않았다** — 표였던 것은 목록으로 폈고 (패딩만 사라짐), 문장은 원문 그대로다.
> 완료 ADR 의 정본은 각 `../completed/NNN-*.md` 본문이다.

---

## 1. 세션별 갱신 공지 (구 README 머리 blockquote)

시간 역순으로 쌓여 있던 "이번 세션에 무엇을 종결했는가" 기록이다.
사용자-가시 변경의 정본은 [CHANGELOG](../../CHANGELOG.md) 다.

# ADR (Architecture Decision Records) 관리 대시보드

> **ADR-203 Implemented (2026-09-06)**: LayerTree 한정 RAC `Virtualizer + ListLayout`, 단일 scroll owner, D1/ARIA/키보드/DnD/scroll parity, Properties id/type·field scalar 구독을 G0–G6으로 종결했다. 60/600 paired select p50 16.4–16.6ms, persistent 5k headless p50 16.0/16.2/16.2ms, headed p50 8.2ms, 실제 Canvas pointer 선택 PASS. callback gap을 presentation drop으로 읽던 G1은 RAF timestamp/callback delay percentile로 정정했다. 5k p95·할당·간헐 RAF tail은 후속 기준으로 보존한다.

> **ADR-193 Implemented**: 2026-08-27 — 테마별 semantic·named hue 팔레트 단계 매핑을 표 1개(`semanticPaletteMap`)로 단일 원천화했다 (Skia `colors.ts` + 생성 `semantic-palette.css` 대칭, dark 모드 11 probe Δ0, Badge gray 캔버스 복구; Phase 0~~3 / G0~~G4 당일 종결). **ADR-194 Implemented**: 2026-09-08 — 차트 컴포넌트 (bar/line/area/pie). 신규 런타임 의존 0, `packages/specs/src/chart/` 기하 함수가 SSOT 이고 Skia/SVG 두 consumer 가 좌표를 복사. Phase 0~~6 / G0~~G5 당일 종결.

> **2026-09-07 — ADR-206 Implemented (엔진 늘어난 크기 definite 전파 + grid 암묵 트랙 준수)**. Phase 0~~3 / G0~~G5 당일 종결 (`1d3fbb7cd` · `536b195fe` · `21abcc8ce`). ① `TreeNode.definite_h` per-solve 채널 (stretch (a) 커널 전 · (b) 커널 뒤 wrap/min-height · (c) column post-flexing · grid area · aspect `pct_base_h`, `mutation_gen` 캐시 소비자 게이트로 2^d 차단) — `percentSize` §ADR-206 positive 12 (baseline 11 RED) · `containerIntrinsic` K Δ40→0. ② ④ grid.rs `implicit_minor_count` + 명시 축 한계 해제 + `MAX_GRID_LINE` clamp (Chrome 실측 상한 10,000,000 — 의도된 편차 기록) + 셀 폴백 100 제거 + `grid-auto-*` 순환 + `expand_repeat_tokens` + `combine_grid_line` end-only — `gridImplicitTracks` 30/30 (baseline 9×2 RED) · 원복 RED A/B/C 4/18/4 · `shrinkToFitInline` 구 [잔존] flow:column 해소. parity 1,193 (기존 실패 2) · cargo 394 · bench depth 12 baseline 동일 · frame lane 600 idle p95 17.6 · live Chrome MCP 3 시나리오. Phase 0 확정: ① 도달 = 사용자 `%` 높이뿐 (N 0/M 269), ④ 잠복 (Track canonical 자식 0). 함정 2: `cargo fmt` 금지 (수작업 포맷 crate) · 텔레포트의 실채널은 `implicit_minor_count`. 완료 217→**218** / 미구현 12→**11**. 본문 `completed/`, breakdown `design/206-…-breakdown.md`, 리뷰 `reviews/206.md`.

> **2026-09-07 — ADR-206 Proposed (엔진 늘어난 크기 definite 전파 + grid 암묵 트랙 준수)**. Taffy 0.10→0.14 upstream 대조에서 Chrome 실측으로 확정한 엔진 결함 중 production 도달 3건 (①②④) — 사용자 결정 "B 만 ADR 1개, C 는 scope 밖" 후 `/create-adr` 직접 입력. 선행 A 묶음 (③ absolute used size min/max clamp · ⑤ 빈 block 상자 aspect-ratio 높이) 은 `0b1cecb4a` 로 같은 날 완료 (게이트 `absClampAspectLeaf.browser.test.ts` 12, baseline 11 RED, ledger §24).

> **현재 현황**: 완료 219 / 부분 완료 4 / 미구현 10 / 합계 233 — 2026-09-08 ADR-194 Implemented (차트 컴포넌트 — 외부 라이브러리 0 의 headless 기하 SSOT 를 Builder Skia 와 Preview/Publish SVG 가 좌표 복사로 공유. `PathShape` 신설로 lucide 에 잠겨 있던 `MakeFromSVGString` 경로 일반화, `ComponentRule.chart` 채널 신설로 시리즈 팔레트가 CSS 변수로 emit. Phase 0~~6 / G0~~G5 당일 종결 — live 11/11 이 단위 테스트가 못 본 결함 3건(텍스트 앵커 의미 차이 · base class 미부여 · accepts 미선언으로 DOM 만 데이터 소실)을 잡음. 번들 builder +6.71KB / publish +5.90KB gz, 200행×4시리즈 frame p95 Δ +0.2ms) · 2026-09-07 ADR-206 Implemented (엔진 definite 채널 + grid 암묵 트랙, Phase 0~3 당일 종결, frame lane 영향 0) · 2026-09-06 ADR-203 Implemented (LayerTree RAC window render + Properties field scalar 구독, 60/600 및 persistent 5k, headed, pointer G0-G6 종결, 5k tail 보존) · 2026-09-05 ADR-205 **Implemented** (텍스트 시각 축 computed 단일 seam — Styles 패널 letter-spacing 이 Preview 에만 반영되던 것을 D3 대칭 위반으로 확정. 리뷰 round 1 로 결손 3자리 정정 — 레이아웃 wrap/height leg · Skia 인라인(ADR-057 블록 13종 중 letterSpacing 만 부재) · 게이트 부재, 폭 leg 은 이미 결선. Skia scene build 에 ComputedStyle 0건이라 상속은 조건부 Phase 5. 대안 3종 HIGH 0, Risks R1~~R7 · G0~~G5. Phase 0~~3 당일 종결 — 격차표 코드 생성(속성 22개, 결손 3) → seam + 소비자 3곳 결선 → 집합·도달 2축 게이트 → live 3축(인라인 일치 · 대조군 일치 · 상속 R7 예상대로 불일치). G2 +2.0µs/텍스트, G3 98 PASS, G5 회귀 0. Phase 4·5 는 조건부 후속) · 2026-09-03 ADR-203 Accepted (`/execute-adr` 착수 — G0 기준선 live 기록, Phase 1 스파이크 미착수) · 2026-09-02 ADR-203 Proposed (선택 변경 fan-out 제거 — Phase 0 패널 A/B 로 Navigator 트리 단독 확정 (navigator 만 236.6 ms · properties 만 16.7 ms), root 개수 기준이라 가동된 적 없는 가상화 분기 + RAC Tree 전체 재렌더 → RAC `Virtualizer` + `ListLayout` 창 렌더 (D1 유지), 대안 4종 HIGH 0, Properties 는 조건부 Phase 4, Risks R1~~R7 · G0~~G6) · 2026-09-02 ADR-202 Proposed (Builder AI compiler-first 명령 실행 — direct 요청 provider/Agent 0회, catalog/factory/ADR-196 파생 typed IR + 합성 4분류 recipe + one-shot LLM/선택적 Agent fallback; ADR-134 D6~~D8 부분 대체 제안, 대안 5종 비교 HIGH 0, Risks R1~~R8 · G0~~G6) · 2026-09-02 ADR-201 Proposed (대용량 파일 업로드 — 독립 전송 엔진 `@composition/upload` + FileUpload compound + Spring 서버 계약; 사용자 확정 전제 4건 lock-in, 대안 5종 비교 HIGH 0, Risks R1~~R8 · G0~~G5) · 2026-08-30 ADR-200 Implemented (명령·메뉴 라벨 locale 해소 — 라벨 채널 4개가 전부 locale 미반응이던 것을 `label` → `labelKey` 로 바꿔 표시 계층에서 해소, 신규 키 118, 정적 게이트 3종, Phase 0~~5 당일 종결) · 2026-08-30 ADR-199 Implemented (컴포넌트 시맨틱 액션 레지스트리 + 투영 불변식 — 표면 노출 축 SSOT 신설, 정의 지점 라벨 2·순서 2·가용성 3·실행 4~~5 → 각 1, `resolveCanonicalRefElement` 의 `reusable` 결손(R7) 수리, 게이트 3종 · 번들 +809 B gz). 2026-08-28 ADR-196 Implemented (command registry 의 agent 호출 표면 — `COMMAND_META` 71 + allowlist 40 adapter + executor 승인·기록; Phase 0~~4 / G0~~G4 당일 종결, 초기 번들 +1.23KB gz) · 2026-08-28 ADR-117 Implemented (CanvasKit 0.42.0 PathBuilder 전환 — Phase 0~~4 / G0~~G5 종결, p95 baseline 대비 +0.0%, desktop/mobile G4 통과) · 2026-08-27 ADR-193 Implemented (테마별 semantic·named hue 팔레트 단계 매핑 단일 원천화 — 표 1개 → Skia colors.ts + 생성 semantic-palette.css, dark 모드 Skia↔CSS 11 probe Δ0, Badge gray 캔버스 복구; Phase 0~~3 / G0~~G4 당일 종결) · 2026-08-27 ADR-194 Accepted (review round 1 승인 — HIGH 1·MED 2·LOW 2 전부 fixed; 차트 컴포넌트 — 외부 라이브러리 5종 비교 후 headless 기하 SSOT + Skia `PathShape`/DOM SVG 대칭 consumer, 신규 의존 0) · 2026-08-27 ADR-193 Proposed (테마별 semantic 팔레트 단계 매핑 단일 원천화 — dark 모드 Skia↔CSS 대칭) · 2026-08-26 ADR-191 Implemented (Tailwind v4 theme.css 단일 원천 팔레트 파생 — Phase 0~~4 / G0~~G4 당일 종결, G2 live 3자 Δ≤1) · 2026-08-26 ADR-157 Implemented (data-bound collection 샘플+hatch 표시 정책, Phase 5 live 종결) · 2026-08-26 ADR-171 Implemented (catalog 레이아웃 전달 일원화, Phase 6 종결) — 2026-08-24 ADR-187 Implemented (Phase 0~~6/G0~~G8 종결) · 2026-08-24 ADR-189 Implemented (커밋 레인 record 증분화, Phase 0~~5/G0~~G5 종결) · 2026-08-22 ADR-188 Implemented (타깃 레이아웃 입력과 Skia 서브트리 패치, G0~~G6 종결) · 2026-08-19 ADR-186 Implemented (Photoshop 기본 activation과 Pencil 9-zone을 v3 production graph로 통합, persisted arbitrary XY 제거, G0~~G5 종결) · 2026-08-18 ADR-922 Implemented (Photoshop식 panel workspace Phase 0~~6/G0~~G6 종결: v2 coordinator 단일 state·layout·persistence, legacy host/runtime 제거, rollback compatibility reader 유지) · 2026-08-17 ADR-921 Proposed (RenderScene·Backend 통합 — OpenPencil derived scene/shared backend 구조를 목표로, 현행 CanvasKit을 실행·검증 oracle로 유지하는 contract-first hybrid) · 2026-08-16 ADR-182 Implemented (빌더 우클릭 컨텍스트 메뉴 — Phase 0~~5 종결: 단일 스키마+순수 빌더+RAC 렌더러 1개로 표면 4종 통합, `canvasActions` 공유 계층 추출, z-order 4종+`[`·`]` 단축키·cut ⌘X 소생, G2 live 4표면 실측) · 2026-08-15 ADR-185 Implemented (history coverage 계약 — 러너 history 스테이지 required union) · 2026-08-15 ADR-183 Implemented (레이아웃 explain 디버그 채널 — 당일 종결: 이벤트 7종 freeze → 엔진 trace 코어 G1 +1.57% → WASM 경계 → `window.__layoutExplain` G2 오진 3건 판별) · ADR-184 Implemented (canonical mutation 순서 러너 — review round 1 승인 후 Phase 0~~3 당일 종결: 인벤토리 15파일/26지점 G1 표현 가능률 100% → 러너 + 단위 8건 → 파일럿 `addElementsToStore` 전환 G2 live 실측 → 우회 차단 정적 가드 G3 RED 실측. 신규 mutation 은 `runCanonicalMutation` 경유가 유일 경로 — 기존 15파일 allowlist 고정) / 2026-08-14 ADR-181 Implemented (눈금자+수동 가이드, 리뷰→승격→Phase 0~~7 종결) / 2026-08-13 ADR-180 Implemented (히스토리 스냅샷, 당일 종결) / 2026-08-12 ADR-177·178·179 Implemented (당일 종결).

> **2026-09-06 — ADR-923 Phase 5 후속 착수 11: 착수 9 의 "미배선 3건" 철회 — sweep 오라클이 로드 채널 하나만 봤다** ([evidence §7](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-generated-css-reach.md#L62)) — Breadcrumb·DropZone·Skeleton 을 배선하려고 열었으나 셋 다 담당 CSS 가 **이미 로드된다**: 수동 `Breadcrumbs.css` (singular 규칙 7, `Breadcrumbs.tsx:11`) · 수동 `Skeleton.css:65` (`Skeleton.tsx:29`) · `generated/DropZone.css` **직접** (`DropZone.tsx:11`). 착수 9 의 sweep 은 `index.css` 문자열에서만 담당 규칙을 세어 **컴포넌트 모듈 import 채널**을 통째로 놓쳤다 — 하루 앞선 `generatedCssLoadInventory.static.test.ts` 머리말이 이미 유효 채널로 명시한 쪽이고, 두 ADR-923 산출물이 어긋나 있었다. 오라클을 마운트 후 `document.styleSheets` 기준으로 교체 (**중간 함정**: CSS Nesting 이후 평범한 `CSSStyleRule` 도 빈 `cssRules` 를 가져 "그룹이면 건너뛰기" 가 본문을 통째로 버렸다 — 수집 15,245 → 725,240). 세 건 `gap` → `covered`, `gap` 범주는 유지하되 0건. **배선은 하지 않는다** — 이미 도달하므로 중복 주입이고 Skeleton 은 값 충돌 (`--skeleton-bg` vs `--bg-inset`), 정적 인벤토리 게이트는 목록 파일이 로드되면 FAIL 하도록 설계돼 있다. 원복 RED 양방향 확인, 제품 코드 변경 0 (시각 변화 없음), parity 1110 PASS (기존 실패 2).

> **2026-09-04 — ADR-923 Phase 5 후속 착수 10: field 의 description 축 — Canvas 합성 노드 + 상속으로 떨어져 있던 글자 크기 수리 (사용자 판단)** ([evidence](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-field-description-axis.md)) — DOM 은 parent `description` prop 으로 한 줄을 self-compose 하는데 (14 컴포넌트) canonical 에 자식이 없고 `FIELD_VISIBLE_CHILD_TAGS` 에도 없어 Canvas 만 그 줄이 없었다 (TextField md DOM 83 vs Canvas 56). parent 가 텍스트 SSOT 이므로 layout 이 `__syndesc` **합성 노드**로 그린다 (synthetic Label 선례 — 문서 migration 0). 그 과정에서 **생성 CSS 결함**이 드러났다: delegation size 변수가 `.react-aria-FieldError` 자식에만 선언돼 `[slot="description"]` 의 `var()` 가 해소되지 않아 글자 크기가 상속값으로 떨어져 있었다 (DateField md 16 — 카탈로그 12). `CSSGenerator` 가 변수를 **parent scope** 로 emit 하도록 수리 (12 파일, selector 이동만; 변수명 충돌 0 전수 확인). 결과 5 field 가 root·상자·y 까지 일치. 게이트 `adr923FieldDescriptionAxis.browser.test.ts` 4 + 원복 RED 2.

> **2026-09-04 — ADR-923 Phase 5 후속 착수 9: 미import 생성 CSS 27 개의 DOM 도달을 live 로 분류 — 삭제 근거는 서지 않았다** ([evidence](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-generated-css-reach.md)) — "dead 생성물 93 vs import 66 정리" 로 착수했으나, 팔레트 전수 production preview 마운트로 세어 보니 갈래가 셋이다: `covered` 2 (FieldError 61 · Input 56 규칙 — base.css + delegation 담당) · **`gap` 3 (Breadcrumb dom 3 · DropZone 1 · Skeleton 1 — 클래스는 붙는데 담당 CSS 가 번들에 0 = 미배선 결함, 지우면 채널 상실)** · `unobserved` 22 (이 sweep 은 팔레트 기본 상태만 본다 — dead 라는 뜻이 아니다). 삭제·생성 skip 은 하지 않고 **분류를 게이트로 고정** (`adr923GeneratedCssReach.browser.test.ts` 4 — 새 미import 생성물은 셋 중 하나로 답해야 통과, unobserved 가 DOM 에 나타나면 RED). 미배선 3 건의 배선은 시각 변화를 만들어 별도 판단.

> **2026-09-04 — ADR-923 Phase 5 후속 착수 8: Slot 상자 높이 축을 `height` → `minHeight` 로 전환 (사용자 판단)** ([evidence](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-slot-placeholder-height.md#L39)) — Canvas 는 착수 3 부터 spec 값을 minHeight 로 **번역**해 주입했고 spec 만 `height` 라 선언과 소비 의미가 어긋나 있었다. `SizeSpec.height` 를 optional 로 열고 (축은 컴포넌트가 정한다) 생성 CSS 를 `min-height` 로 바꿨다 — 사용자-가시 semantic. **전환이 드러낸 것**: placeholder chrome (icon + 이름) 에 CSS 가 하나도 없어 자연 높이 74 가 종전 고정 60 을 넘어 상자 밖으로 넘치고 있었다 (HC2 rect 게이트가 `Δh 60 vs 74` 로 RED). chrome 배치를 spec `composition.externalStyles` 로 선언 (수동 CSS 아님) 해 한 줄로 눕히니 48 < 60 → 게이트 canvas 400×60 ↔ dom 400×60. 신규 게이트 `slotMinHeightAxis` 2 (spec 축 + 생성 CSS emit 동시 고정).

> **2026-09-04 — ADR-923 Phase 5 후속 착수 6·7 (사용자 판단 반영)** — (6) Select·ComboBox·SearchField 의 factory SelectValue 인라인 `{flex:1, textAlign:"left"}` 제거: 착수 4 로 style 축이 parent 소유가 된 뒤 두 표면 어디에도 닿지 않는 값이었다 (게이트는 "심어도 투영이 버린다" 를 술어로 고정). live 에서 구 인라인 Select 와 새 Select 의 값 상자 동일 (13,4.5,302×21). (7) catalog `TextArea.sizes[size].height` 64/80/120/160 **삭제** ([evidence §6](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-textarea-rows-height.md)) — 본체 높이 정본은 `rows × Input 줄 높이 + padding + border` 계약. dead 확인은 grep 이 아니라 **전 표면 변이 대조** (값을 641/801/1201/1601 로: parity 1090 · builder 5246 · shared 972 중 반응한 것은 그 값을 고정하던 테스트 하나뿐) — 테스트를 부재 계약으로 개정.

> **2026-09-04 — ADR-923 Phase 5 후속 착수 5: 3.6 fit-content 재측정의 텍스트 출처 (가설 1 + 반증 1)** ([evidence](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-fitcontent-remeasure-text-source.md)) — 자식 visit 은 propagation 을 적용한 표시 텍스트로 폭을 재는데 3.6 은 elementsMap 원본 텍스트로 다시 쟀다. 전수 게이트 첫 실행 RED 4 (GridListItem·ListBoxItem 의 Text/Description). 수리는 같은 registry 를 한 번 더 읽어 텍스트만 맞추는 것 (판정 3개를 `fitContentRemeasure.ts` 로 추출 — 게이트가 복사본 아닌 실제 판정을 부른다). **live: 3.6 이 읽는 텍스트는 `{label}` → `Name` 으로 바뀌었지만 최종 rect 는 양쪽 44/68 로 동일** — 3.6 의 폭 write 가 뒤 단계에 덮인다. 잘못된 중간 입력을 없앤 정합 수리이고 사용자-가시 동작 변경 0. 잔여 LOW deferred 2 (폭 write 미도달 경로 · `label → Text.children` 의 slot 미구분).

> **2026-09-04 — ADR-923 Phase 5 후속 착수 4: SelectValue 의 style 축만 D3 read-only sub-part (결정 지점 (3) 사용자 판정 A)** ([evidence](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-selectvalue-style-axis.md)) — DOM 렌더러는 자식의 `children`/`placeholder` 만 읽고 style 은 어디에서도 안 읽는데 (실측: junk 얹어도 14px·margin 0 불변) Canvas 는 자식 인라인을 먹어 21 → 318 로 부풀었다. shared `resolveSubpartStyleOwnerType` (style 축 전용, SelectTrigger hop) 을 Canvas read 경로 2곳 + Styles 패널이 쓰고, 텍스트 축 (Properties 패널·DOM) 은 자식에 남는다. 게이트에 SelectValue 상자 측정 추가 (종전 junk 통과는 공허). 곁가지: TailSwatch 팔레트 제거로 깨진 팔레트 전수 게이트 2개 동시 수리.

> **2026-09-04 — TailSwatch 팔레트 노출 제거 (사용자 판정: 제공하지 않는 dead 컴포넌트)** — ComponentFactory creator 가 없어 클릭해도 추가되지 않던 항목. catalog rule/binding/shared 컴포넌트 (builder 색상 picker 가 재사용) 는 유지, 파일 삭제는 별도 승인. 게이트 `paletteItems.test.ts`.

> **2026-09-04 — ADR-923 Phase 5 후속 착수 3: layout 모드 Slot placeholder 가 Canvas 에서 0 이었다 → spec sizes.height 를 minHeight 로 read-time 주입 (md 60)** ([evidence](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-slot-placeholder-height.md)) — Preview 는 layout 모드를 안 그려 정본은 잔존 spec Slot sizes (generated Slot.css `height: 60px`). 템플릿 Slot 인라인 (`minHeight 60` · `flex 1`) 과 같은 계약이라 minHeight. live: 팔레트 Slot 0 → 390×60, 템플릿 Slot 변화 0. TailSwatch 32↔74 는 factory creator 가 없어 사용자가 추가할 수 없는 dead 팔레트 항목 — 수리 대상 아님 (제품 판단). (관찰로 적었던 "layout 모드 frame body 가 Canvas 에서 column" 은 2026-09-04 오판정으로 철회 — responsive `flexDirection: { mobile: "column" }` 의 정상 동작. desktop 1920 에서 sidebar 250 · content x=250 row 확인.)

> **2026-09-03 — ADR-923 Phase 5 후속 착수 2: TextArea 본체 높이 — Canvas 가 `rows` 를 읽지 않았다 (Canvas 30 vs DOM 70)** ([evidence](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-textarea-rows-height.md)) — DOM 은 `<textarea rows>` (rows × line-height + padding + border), Canvas 는 한 줄 Input 30. implicit 이 catalog `Input.sizes[size]` 한 줄 상자에서 줄 높이를 빼 rows 줄을 쌓고 (md 3 = 70, lg 3 = 90), Skia 는 placeholder 를 위에 둔다 (explicit `verticalAlign: "top"` 이 실제 top — 종전 no-op). live rows 6/1 · lg 양쪽 일치. catalog `TextArea.sizes.height` 는 양쪽 다 안 읽는 dead 값 (기록).

> **2026-09-03 — ADR-923 Phase 5 후속 착수 1: "DOM 입력 컨트롤 content-box overflow 426/418" 은 production 격차가 아니라 gate 하니스 누락** ([evidence §7](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-subpart-extension.md)) — Preview 가 주입하는 전역 reset (`* { box-sizing: border-box }`) 을 browser gate DOM leg 이 안 실었다. live Preview TextField 342 = Input 342. reset 문자열을 `preview/baseStyles.ts` 로 옮겨 gate 6 파일이 production 과 같은 문자열을 싣고, 두 "기록" 테스트를 폭 게이트로 전환 (원복 RED 426/418 재현). 동작 변경 0.

> **2026-09-03 — ADR-923 Phase 5 후속 (Lane A, worktree 에이전트 → main merge): HC2 전환필요 5 → 0** ([evidence](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-hc2-conversion.md) · breakdown 후속 첫 항목 `[x]`). D3 commit 5 (컴포넌트 1 = commit 1, 각각 원복 RED): Skeleton catalog inline-flex → **block** (`Skeleton.css:65`) · Avatar inline-flex → **flex** (`renderAvatar` 인라인) · TailSwatch inline-flex → **block** (래퍼 div UA block — live 실측 확정, Canvas 0 → 400) · Slot `Slot.spec.ts` containerStyles **display:block 명시** (archetype 기본 inline-flex 누출 — DOM 73.47 → 400; production Slot 은 block body 자식이라 blockify 안 됨) · **StatusLight catalog 무변경** — HC2 의 "live flex" 는 shared `StatusLight.tsx` 직접 마운트 값이고 production 은 preview `rendererMap` `renderStatusLight` 인라인 inline-flex · publish plain div 라, DOM 측정 경로를 실경로로 고쳐 일치 (신규 `adr923PreviewLeg.ts`). 게이트 `adr923Hc2ConversionRect.browser.test.ts` 5 + HC2 분포 (일치 6 → 11 · 전환필요 5 → 0). 검증 (병합 후 재실행): type-check · specs 875 · shared 971 · browser HC2+rect+sub-part 15 · builder 5203 (에이전트) · full parity 1082 (기존 2). live (병합 후, block frame 300): Avatar `[0,0,32,32]` 가 줄을 차지해 Button 이 다음 줄 `[0,32,69,30]` · Skeleton `[0,62,300,20]` 부모 폭 · StatusLight `[0,82,75,24]` fit-content · 콘솔 0; TailSwatch·Slot 은 gate 만 (기록).

> **2026-09-03 — ADR-923 Phase 5 후속 (Lane B): SelectTrigger 래퍼 · 그룹 Label · picker DateInput 도 D3 read-only sub-part (결정 지점 (3) 사용자 판정 A × 2) + layout 투영 단일 함수** ([evidence](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-subpart-extension.md)). 사실: DOM 렌더러는 canonical SelectTrigger 를 SelectValue 손자를 찾는 경로로만 읽고 래퍼 상자는 delegation (`.react-aria-Group` / `.combobox-container` / `.searchfield-container` / Select `.react-aria-Button`) 이 그린다; 그룹 5 (CheckboxGroup·RadioGroup·Meter·ProgressBar·Slider) 는 delegation 없이 parent `label` 로 self-compose (자식 텍스트는 legacy 폴백뿐, Slider 는 그것도 없음); picker 는 `field > SelectTrigger > DateInput`. 수리: 토큰 표 배열화 + `SELF_COMPOSED_LABEL_PARENTS` + hop (SelectTrigger × DateInput 한정, owner = 조부모) · `readOnlySubpart.ts` 투영 함수 하나를 자식 visit · **implicitStyles 입력** (`cs.X ??` 기본값 실종 차단) · **3.6 delta 기준** (raw `children` 텍스트 재측정이 propagation 텍스트 폭을 덮던 것 — Meter Label 54 vs DOM 39) 이 같이 읽음 · picker 분기 SelectTrigger row 주입 (`fieldTriggerRowStyle` — Δ11 gate 로 field 분기와 helper 공유) · progressbar/meter Label 숫자 grid line 주입 · Skia owner hop · 패널 owner 안내. 게이트: `adr923WrapperSubpartProjection.browser.test.ts` 3 · bridge 후반 1. 원복 (t)~(z) 7 — 6 반응, (z) grid line 무반응 (순서 방어, LOW deferred). 검증: type-check · builder 5204 · shared 971 · full parity 1078 (기존 2). live: Select 래퍼 junk 후 `[0,26,342,30]` 불변 · Meter Label `[0,0,51,20]` 불변 · 패널 owner 안내 · 콘솔 0. 범위 밖: SelectValue 텍스트 축 · 래퍼 content-box overflow 418 > 400 · 3.6 raw 텍스트 재측정 일반 결함.

> **2026-09-03 — ADR-923 Phase 5 후속: field 자식 Label · Input · DateInput 도 D3 read-only sub-part (결정 지점 (3) 사용자 판정 A × 2) + layout 3.6 implicit 패치 delta** ([evidence §12](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-fielderror-state-projection.md)). 사실: Label delegation parent 11 · Input/DateInput parent 9 는 parent props self-compose (renderer 4 파일 Label 자식 읽기 0); Label rule sizes 가 11 parent 의 delegation 값과 전부 동일 (굵기 600 = rule textWeight) 이라 글자 갈림은 없고, 인라인 junk 를 얹으면 수리 전 Canvas root 704 (Label 318). 수리: `DELEGATED_SUBPART_CHILD_TOKENS` + `isDelegatedSubpartChild` (delegation `childSelector` 토큰 포함 — `:is(...)` 도) 로 FieldError·패널·overlay 통일 · layout 자식 visit 인라인 무시 (투영 display + FieldError fontSize + Input/DateInput width 100%) · **3.6 implicit 패치가 `{...cs, 주입}` 전체를 다시 덮어 junk 가 부활하던 것** (FieldError 는 implicit 이 안 건드려 무사) 을 sub-part 는 delta 키만 패치로 · Skia 동일 술어 · 패널 문구 일반화. 게이트: `adr923FieldSubpartProjection.browser.test.ts` 3 (junk == clean · baseline DOM 대조 · DOM 컨트롤 폭 overflow 426/418 > 400 기록) · bridge 확장 (node 11). 원복 (r) 토큰 제거 node 1 · browser 1 FAIL · (s) delta 제거 browser 1 FAIL. 범위 밖 기록: SelectTrigger 래퍼 · 그룹/Meter/ProgressBar/Slider Label · content-box overflow · TextArea 본체.

> **2026-09-03 — ADR-923 Phase 5 후속 잔여 2 완료: `styles/generated/*.css` 미import 전수 판정 — 실제 시각 공백 0, 인벤토리 게이트 고정** ([evidence §11](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-fielderror-state-projection.md)). 생성 93 · index.css import 66 (고유) · 모듈 import 2 (DropZone·FileTrigger) · **미로드 25** (index 이력에 한 번도 없음 — 처음부터 배선 안 됨). 판정: B 수동 CSS 가 같은 class 담당 5 (FieldError·Input·Skeleton·Toast·Breadcrumb) · C 컴포넌트가 catalog 를 런타임 인라인 소비 4 (Avatar·StatusLight·ProgressCircle·IllustratedMessage) · D DOM 이 class 를 방출하지 않음 10 (Meter/ProgressBar Track·Value · FormField · CalendarHeader · TailSwatch · Body · AvatarGroup · CardView) · **E container 인라인 채널 6** (Section·Nav·ButtonGroup·DialogFooter·DisclosureHeader·Image — ADR-907 Layer B, 로드하면 DOM 전용 스타일로 Canvas 와 갈리므로 미로드가 대칭 유지). 게이트 `generatedCssLoadInventory.static.test.ts` 4: 모든 생성 파일이 index · 모듈 import 문 · 명시 미로드 목록 중 정확히 한 곳 (새 파일 판정 강제 · 목록 파일 로드 차단 · 집계 고정). 후속 (기록만): 생성기 skip 으로 잉여 25 를 내지 않기 — 파일 삭제는 별도 승인.

> **2026-09-03 — ADR-923 Phase 5 후속 잔여 1 완료: canonical FieldError 자식 = D3 read-only sub-part (결정 지점 (3) 사용자 판정 A)** ([evidence §10](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-fielderror-state-projection.md) · [ssot-hierarchy](../../../.claude/rules/ssot-hierarchy.md)). 사실: Preview·publish (`FormRenderers.tsx` field 5) 는 parent props 만으로 self-compose 하고 canonical 자식을 읽지 않는다 — 자식 인라인 style 은 어떤 채널로도 DOM 미도달인데 Canvas 는 color·margin·padding·width 를 반영했고 Properties·Styles 패널은 쓰기를 허용했다. 판정: 자식은 canonical 에 남되 (Canvas 구조 정본, DatePicker 선례) 편집 surface 는 parent 로 귀속. 술어 `hasDelegatedChild` (`@composition/shared`) 하나를 layout·Skia (인라인 통째 무시, 투영 display + delegation fontSize 만; overlay margin 도 batch 기준) 와 Properties·Styles 패널 (`panels/delegatedSubpart.ts`, 안내만, ko/en) 이 같이 읽는다. 대안 B (RAC sub-part 로 style 운반) 는 D2 금지 패턴, C 는 symmetric consumer 위반. 옛 문서 인라인은 read 경로가 무시 → **잔여 3 (데이터 정리) 불필요**. Label/Input 은 별도 판정. 게이트: bridge `read-only sub-part` (node 10) · browser 옛 문서 케이스 +marginTop·padding·color (5) · 원복 (n) layout 1 FAIL (Canvas 39 vs DOM 21) · (o) Skia 1 FAIL. 검증: type-check · builder 5202 · focused 129 · full parity 1073 (기존 2 FAIL). live: 자식에 junk 주입 후 rect 87×21 @y62 · TextField 83 불변, 패널 안내 치환, 콘솔 0.

> **2026-09-03 — ADR-923 Phase 5 후속 목록 1번 (FieldError 상태 투영) 닫힘 — 실행자 선언 + 판독 루프 종결 규칙 명문화** ([evidence §9](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-fielderror-state-projection.md) · [reviews](../reviews/923.md)). 동작은 round 3 (`3ba137b1a`) 확정 (원복 RED 전량 · live 3회 · 게이트 13), round 4·5 는 동작 변경 0 인 게이트 보강. 사용자 지적으로 판독 루프의 커버리지 ratchet 을 확정 — ADR-923 본체 34 라운드 중 13~28 (16 라운드) 이 HIGH 0 에 `evidence-missing` 위주 (합계 31 vs correctness 11, 커밋 93 중 docs 50 > fix 29), FieldError 후속 4·5 도 동형. 규칙 `.claude/rules/review-loop-closure.md` (상시 로드): phase 당 판독 1 + 수리 검증 1 · HIGH 0 이면 실행자가 닫힘 선언 · production 재현 없는 커버리지 지적은 LOW deferred (가설 1 + 반증 1 로 응답) · 동작 변경 0 커밋은 축소 절차 · 판독 프롬프트 필수 문구. round 6 미개시. 잔여 3건 (편집 surface 위상 → generated CSS 미import 전수 → 옛 문서 정리) 은 별도 작업.

> **2026-09-03 — ADR-923 Phase 5 후속 Codex 판독 round 5 → MEDIUM 1 · LOW 1 수리** ([evidence §8](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-fielderror-state-projection.md)). fe4m1 — round 4 의 transport 테스트는 helper → inspector slice → batch 체인을 실제로 돌렸지만 transport 함수를 **직접 주입**해, 패널이 helper 반환값을 버리고 원본을 넘기는 변형에서도 3/3 PASS 였다 (판독 반례). 패널 콜백의 store 호출 흐름 전체를 `semanticUpdateDispatch.dispatchSemanticUpdateWithPropagation` 으로 뽑아 (`PropertiesPanel` 은 `actions: state` 로 넘기기만), 테스트가 **그 함수 자체**를 실제 slice 위에서 돌리고 (with-children · plain · 계약 대조), `typescript` AST 게이트가 패널 `handleSemanticUpdate` 본문의 dispatch 호출 1회 · `actions: state` · store 직접 호출 0 을 잠그며, 단일 호출자 게이트가 `toBatchPropsUpdates(` 의 production 호출자 = dispatch 하나를 고정한다. 판독 반례를 원복 (l) 로 재측정 — 동작 무변경 (`PropagationUpdate` 가 이미 플래그를 싣는다), drift 게이트만 1 FAIL; 실제 결함 형태 (m) 는 2 FAIL. fe4l1 — `toBatchPropsUpdates` 의 제네릭 캐스트를 `import type { BatchPropsUpdate }` 직접 반환으로 (역방향 import 없음). 원복 (a)~(m) 13종 재측정 (node 31). 검증: type-check · builder 5201 · focused 129 · full parity 1073 (기존 2 FAIL) · smoke 84. live: 패널 Invalid → dispatch 경유, 자식 style 3키 보존, Skia 87×21.

> **2026-09-03 — ADR-923 Phase 5 후속 Codex 판독 round 4 → MEDIUM 1 수리 (HIGH 0 · LOW 0)** ([evidence §7](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-fielderror-state-projection.md)). round 3 의 코드·수치·원복 (a)~(i) 는 전부 VERIFIED, 남은 건 게이트 하나였다. fe3m1 — 생산자 (`buildPropagationUpdates` 가 `mergeStyle` 을 붙인다) 와 최종 소비 helper (`applyBatchStylePatch` 가 병합한다) 는 각각 단위로 고정됐지만 **그 사이 구간** (Inspector 화면 매핑 → `updateSelectedPropertiesWithChildren` → `sanitizeInspectorProps` → `batchUpdateElementProps` → `sanitizePropsPatch`) 을 실행하는 테스트가 없어, 중간에서 플래그가 빠져도 세 건이 통과했다. 게다가 그 매핑은 `PropertiesPanel.tsx` 의 인라인 한 줄이라 화면 코드가 다시 쓰면 아무도 못 본다. 수리 두 겹 — 매핑을 `toBatchPropsUpdates` 단일 지점으로 뽑고 (인라인 재작성은 정적 게이트가 차단), `adr923PropagationTransport.test.ts` 3건이 canonical document 를 얹은 store 에서 실제 체인을 돌려 자식의 나머지 style (fill 파생 `backgroundColor` 포함) 이 store · canonical · history `nextProps` 세 곳에서 보존되는지 단언한다 (두 번째 테스트는 플래그를 뺀 매핑으로 통째 교체를 대조 고정). 원복 전량 재측정 (node 26 → 29): (a) 5 → **7**, (e) 1 → **2** 가 신설 게이트의 담당 범위, 신규 (j) 플래그 누락 · (k) Panel 인라인 재작성 각 1 FAIL. 검증: type-check · builder 5199 (657 파일) · focused 129 · full parity 1073 (기존 2 FAIL) · smoke 84. live: 패널 Invalid 스위치 ON → 자식 `display` 만 `block`, 저작한 `fontSize:13 · color · lineHeight:10` 보존, Error Message 입력 후 Skia 87×21 @y62 · TextField 83.

> **2026-09-03 — ADR-923 Phase 5 후속 Codex 판독 round 3 → HIGH 1 · MEDIUM 2 · LOW 1 전부 확증·수리** ([evidence §6](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-fielderror-state-projection.md)). fe2h1 인라인 `lineHeight` 도 fontSize 와 같은 소유권 — Typography 패널로 실제 작성 가능한 값이 DOM 에는 도달하지 않아 Canvas 만 갈린다 (probe `10px` → Canvas 10, Skia raw style 재소비 시 14×10 = **140**, DOM 21). Skia 는 sizeSpec 을 상속값으로 덮고 raw style 의 lineHeight 를 걷어내며, layout 은 **걷어내기만** 한다 (21px 명시 주입은 빈 FieldError 를 Canvas 21 vs DOM 0 으로 깨뜨려 철회 — DOM 은 내용 없으면 줄 상자 없음). fe2m1 보존을 생산자의 "현재 style 전체 복사" 로 하면 `sanitizePropsPatch` 가 fill 파생 키 (backgroundColor 등) 를 patch 로 보고 지운다 → patch 는 바꾸는 키만 + `PropagationUpdate.mergeStyle` 표시, 병합은 소비처 (`applyBatchStylePatch` · `applyFactoryPropagation`). 기본 교체 의미는 Inspector 의 style 키 삭제가 의존하므로 유지. fe2m2 원복 표 전량 재측정 — (f) factory 인라인 복원의 browser 5 PASS 가 정상 (read 경로가 흡수, 저작 재발은 정적 source 게이트가 유일 감시자), round 2 표는 (h) 도입 전 값이었다. fe2l1 §0 서술 동기화. 게이트 신설 3 (`applyBatchStylePatch` 3), 원복 (a)~(i) 9종 재측정. 검증: type-check · builder 5196 · focused 129 · full parity 1073 (기존 2 FAIL) · smoke 84. live: 자식에 `fontSize:12 · lineHeight:10 · color` 를 준 채로 Skia 89×21 ↔ publish 21, Inspector OFF/ON 후 그 style 보존.
>
> **2026-09-03 — ADR-923 Phase 5 후속 Codex 판독 round 2 → HIGH 3 · MEDIUM 1 · LOW 1 전부 확증·수리** ([evidence §5](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-fielderror-state-projection.md)). round 1 이 사실로 적은 전제 3개가 틀렸다 — feh1 factory·origin 6곳이 인라인 `fontSize:12` 를 심는데 신규 트리에서 그 값이 사라진 이유가 feh2 였고 (즉 feh2 를 고치면 되살아나 resolver 우회), feh2 `asStyle` patch 를 store 쓰기가 얕게 병합해 자식 style 전체가 `{display}` 로 갈리며, feh3 Skia 는 catalog rule 의 `lineHeight` 16 을 실제 소비 (layout 만 fs×1.5 fallback 으로 우연히 맞았다). **live 가 feh1 을 더 강한 형태로 확증** — publish 는 canonical FieldError 자식이 아니라 RAC 자체 FieldError 를 그린다 (`data-element-id` 없음, 자식의 color/width/fontSize 전부 DOM 미도달) → 옛 문서는 Canvas 만 12/18 로 갈린다 (publish 14/21). 처방은 문서 migration 이 아니라 read 경로에서 **delegation 이 인라인을 이기게** (저장 데이터 무변경). 수리: propagation patch 가 자식 현재 style 을 씨로 깔기 · factory·origin 인라인 6곳 삭제 · layout·Skia delegation 우선 · `resolveInheritedLineHeight` (root 1.5, `shared-tokens.css:23`) 로 Skia sizeSpec lineHeight 덮기. 게이트 신설 5 (bridge 3 · origin 1 · browser 2), 원복 RED (e)~(h) 재현. 검증: type-check · builder 5193 · focused 129 · full parity 1073 (기존 2 FAIL). live: 옛 문서 형태 Canvas 89×21 ↔ publish 21 (수리 전 76×18).
>
> **2026-09-03 — ADR-923 Phase 5 후속 FieldError 상태 투영 수리** ([evidence](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase5-followup-fielderror-state-projection.md)). parent `isInvalid`/`errorMessage` → FieldError `style.display`/`children` 을 propagationRegistry 규칙 (field 5 공통) 으로 투영 — Inspector 쓰기·layout read-time (자식 visit)·Skia 세 경로 동일 registry. 글자 크기는 parent rule delegation hint 변수 (`resolveDelegatedChildFontSize`, TextField·TextArea md 14 · 나머지 12) 를 layout·Skia 가 공통 소비. 5-심볼 체인 `isInvalid`·`errorMessage` 등재 (ADR-187 fixture 갱신). 게이트: bridge 6 · 브라우저 5 field × 4 상태 3 · HC2 `투영필요(후속)` 1 → 0 (`일치(outer)` 14). live: TextField Skia 56 → 83 / FieldError 21 ↔ publish 84 / 21 (Input 31 vs 30 기존 1px).
>
> **2026-09-03 — ADR-923 Implemented 승격 (display 이원 계약 — TS IFC 시뮬레이션 제거·엔진 outer/inner 직결, C′)**. Phase 6 완결 — 6a 명명 정리 · 6b capability matrix seed · 6c 문서 · Codex round 33 (MEDIUM 2 · LOW 3 수리 `ca0ceea87`) · round 34 (LOW 1 문서 동기화 fixed, 6a·6b 닫힘) · 6d G6 live 재실행 (Chrome MCP, 개명 후 main — Skia A @(0,40)·B @(69,40) / DOM A @(0,40)·B @(73.52,40), 패널 Direction row) → `completed/` 이동, README 카운트 210/16. 6a (`7f1cf963d`): Taffy 식별자 개명 — 파일 5 (`displayAdapter` · `flexStyleAdapter` · `blockStyleAdapter` · `gridStyleAdapter` · `persistentLayoutTree`) · 심볼 30종 (`Engine*` 타입 17 · `PersistentLayoutTree` · `toEngineDisplay` · `applyCommonEngineStyle` · `engineStyleToRecord` …) · 41 파일, 개명 파일 머리말 "style 어댑터 (값 변환만, 계산은 Rust 엔진)" 재작성, 실행 코드 변경 = 이름뿐 (type-check · layout 469 · builder 3772 · focused 122 · cargo PASS). 6b (`b48978fc1`): `layoutCapabilityMatrix.ts` — S4 `display:inline` declared-substitution · S7 `float` ignored · S8 `subgrid`·`dense` declared-substitution 을 Chrome 격차 케이스로 실측 고정 (gap {41.9, 19, 259.2, 2} · {0, 20, 0, 0} · {100, 20, 100, 0} · {100, 40, 0, 0}), seed 테스트가 표 수치 = 실측 + 격차 > 0 + policy 경계 대조를 단언, 원복 RED 5. **Codex round 33 (MEDIUM 2 · LOW 3 전부 fixed)** — r33m1 첫 S8 fixture 의 `gridColumn` shorthand 를 production 이 운반하지 않아 dense Δ0 은 우연 (longhand 격리 후 dense 미구현 확정) · r33m2 S4 policy 정정 + 범주 경계 정의 · r33l1~~l3 잔여 식별자·머리말·어휘. **Codex round 34 (HIGH 0 · MEDIUM 0 · LOW 1 fixed)** — r33m1·m2·l1~~l3 전부 VERIFIED (focused 125 · full parity 1068 · builder 5183 · cargo · smoke 84, 원복 (h)~(l) 재현), r34l1 문서 동기화 (breakdown 스키마 `oracles[]` · §8 S4 `declared-substitution` · evidence 머리말) fixed → 6d 진입. 6c: ADR-198 breakdown `catalog-state-paint` 종결 표기 · ADR-916 명명 잔재 각주 · evidence/923-phase6-naming-capability-seed.md. 잔여 6d: round 33 통과 후 G6 live 재실행 → `### Live Exercise` → Implemented + closure.
>
> **2026-09-03 — ADR-923 Codex 판독 round 32 통과 → Phase 5 닫힘 · Phase 6 진입 가 (사용자 확인 대기)**. r31m1 같은 상태 짝 VERIFIED (Canvas 는 parent props 만 변경 = Inspector 와 같은 top-level props 축, factory 기본값 = DOM 기본 캡처, Canvas 의 `isInvalid` 소비 0), 7 범주 분포 단언이 종전보다 강함, FieldError 상태 투영을 후속으로 분리한 판단 타당 (`FIELD_VISIBLE_CHILD_TAGS` field 가족 5 · r21m1 동형 · display 어휘 밖) → HC2 미판정 0 · display 후속 5 · 상태 투영 후속 1 을 Phase 5 종결 근거로 사용 가. 원복 (e) 2 · (f) 1 · (g) 2 FAIL 재현, focused 122 · full parity 1065 · layout 469 · builder 1817 · scene+styles 589 · shared 967 · specs 875 · cargo · type-check PASS. HIGH 0 · MEDIUM 0 · LOW 2 (전부 문서·주석, fixed): r32l1 요약·상태 표면 집계 drift (evidence §0/§1/§8 · breakdown · README) · r32l2 이전 계약 서술 5곳 + 같은 형태 sweep 6곳 (skills reference 4 · probe 머리말 · 테스트 머리말 2). evidence §12 · reviews Round 32. 다음: Phase 6 (명명 정리 · capability matrix seed · Implemented) 착수는 사용자 확인 후.
>
> **2026-09-02 — ADR-923 Codex 판독 round 31 → MEDIUM 1 · LOW 2 전부 확증·fixed (Phase 5 열림 유지, round 32 대기)**. r31m1: HC2 FieldError 행이 Canvas 기본 상태 (factory `display:none`) 와 DOM invalid 상태 (`span:block`) 를 비교해 "일치" 로 두었다 → 같은 production 상태 짝 (기본 · invalid) 을 양쪽에서 각각 캡처하는 게이트 (`fieldErrorStates`) 로 교체 — 기본 = 양쪽 상자 없음, invalid = Canvas `none` (Canvas 에 `isInvalid` 를 읽는 코드 0) ↔ DOM `span:block` 갈림 → 새 범주 `투영필요(후속)` (분포 2·6·13·2·4·5·1, 7 범주 전체 단언), 수리는 r21m1 TagGroup 슬롯 자식과 같은 형태로 별도 commit (breakdown Phase 5 후속) · r31l1 검증 집계를 focused 122 · full parity 1065 로 정정 · r31l2 stale 주석 9곳 (adapter 머리말 · ChromeDifferential 머리말 · display.rs · lib.rs · tree.rs · flex.rs 2 · seam · Q4) 현재 계약으로. 원복 RED (e) 2 · (f) 1 · (g) 2. evidence §5·§11 · reviews Round 31.
>
> **2026-09-02 — ADR-923 Phase 5 완료 (cutover — TS IFC 시뮬레이션 제거 · 엔진 display 직결, HIGH, Codex round 31 판독 대기)**. 사용자 착수 승인 후: catalog Button/ToggleButton `inline-flex` · `getElementDisplay → resolveDefaultDisplay` 배선 (의도된 diff 18 고정, `INLINE_BLOCK_TAGS` 삭제) · calendargrid `block` · S9 (`TaffyDisplay` CSS 8 값 통과, inline-flex 정규화·`toBatchDisplay` 삭제, seam 반전) · IFC 시뮬레이션 심볼 8 + fullTreeLayout §5.5 + TS blockify 삭제 · DC-6 cap 삭제 (ratchet 8 → 0, Chrome 게이트 11) · G0/HC1 PASS · Chrome 차등 69 production 경로 게이트 · HC2 판정표 33/33 (전환필요 후속 5) · `blockInlineProbe` block+Button Δ0 · G3 median p95 F 1.049 / B 1.025 · full parity 1062 · live (block 300 > 140×40 + Button 2 — Skia·DOM 같은 줄, 패널 Direction row). 코드·테스트는 다른 세션 sweep 커밋 `e2b657b0d`·`a1fd5e8fc` 에 실림 (evidence §10). 상세 evidence/923-phase5-cutover.md.
>
> **2026-09-02 — ADR-923 Codex 판독 round 30 통과 → Phase 4 닫힘 · Phase 5 착수 가 (사용자 승인 대기)**. 수리 76·77 VERIFIED, HIGH 0 · MEDIUM 0 · LOW 3 (전부 문서, fixed): r30l1 evidence 머리말 stale · r30l2 원복 RED (h) 기록이 ListBox/GridList 를 묶음 (재실측 19 → 18 행: ListBox 만 `> ref` 행, GridList 행 소실 — factory raw `overflow:auto` vs `implicitStyles` gridlist 분기의 type-keyed 주입 차이) · r30l3 Phase 5 ListBox/GridList Chrome 게이트에 flex §4.5 소비 문맥 명시 (`is_scroll_container` 는 §4.5 의 입력). Codex 판정: CalendarGrid 는 추가 측정 없이 `block` 전환 근거 충분. 상세 evidence/923-phase4-preparation.md §11 · reviews/923.md Round 30.
>
> **2026-09-02 — ADR-923 Codex 판독 round 29 → Phase 4 재닫힘 (실행 Claude · 판독 Codex, round 30 대기)**. MEDIUM 2 · LOW 3 전부 확증·fixed — r29m1: DC-6 인벤토리 입력이 수동 creator 목록 44 + catalog leaf 조합이라 production 생성 형태 (ToggleButtonGroup · Table · TableView · Calendar · RangeCalendar complex 5 는 어느 arm 에도 없고, Card · InlineAlert · Form · Toolbar 는 ref 인데 leaf) 를 못 덮음 → 팔레트 × creation facet (`useElementCreator` 가 소비하는 두 SSOT) 에서 파생하고 production hydration 과 같은 origin seed (`normalizeMainDocument`) 위에서 `resolveCanonicalRefTree` 로 해석, complex 는 `ComponentFactory.createComplexComponent` 진입점, facet 집합 65 고정 → overflow 도달 19 · **cap 실동작 8** (ListBox · GridList 가 ref 해석 후 처음 높이 cap 으로 드러남) · r29m2: calendargrid `handDisplay: block` 이 현재값 (inline-block) 과 DOM 후보값 두 뜻을 한 필드에 실어 Phase 5 배선 즉시 동작이 바뀔 자리 → `handDisplay` = 현재 값 (hand 7 전부, G5 가 `getElementDisplay` 오늘 값과 대조) · `domDisplay` = DOM 후보 분리 + CalendarGrid Q4 browser 게이트 3 (production 트리에서 부모 flex 두 표면 → outer display inert, 자유 배치는 엔진 직결에서만 갈리고 현 어댑터는 IFC 시뮬레이션이 같게 만듦, DOM 은 `<table>` + 부모 flex) · LOW 3 (수치 472/7 → 474/9 · CHANGELOG 엔트리가 다른 세션 커밋 `a996ccb67` 에 휩쓸림 — 이번 라운드 코드도 `5b229437c` 에 휩쓸림, 기록 · README 행 stale 꼬리 + 옛 영어 은어) 정정. 검증 layout 474 · builder 1814 · scene+styles 589 · shared 967 · specs 875 · 차등 97/97 · parity 1049 · type-check PASS · 원복 RED 5 조합. Phase 5 (cutover, HIGH) 착수는 round 30 판독 + 사용자 승인 후.
>
> **2026-09-02 — ADR-923 Phase 4 완료 (준비 · 동작 무변경, 실행 Claude · 판독 Codex round 29 대기)**. 사용자 착수 승인 후: G5 — `INLINE_BLOCK_TAGS` 24 를 `INLINE_BLOCK_TAG_CLASSIFICATION` (Phase 0 §B 그대로 AB 11 · B 6 · ? 7, display 원천 catalog 17 · hand 7) 으로 분류하고 측정 capability 를 명시 목록 `INTRINSIC_MEASURE_TAGS` 로 분리 (`needsWidth` 만 소비), 분리 전 커밋에서 캡처한 baseline 과 `enrichWithIntrinsicSize` 출력 diff **0** (124 entries) + 정적 결선 게이트 · G4 전반 — 패널 Direction·Alignment 가 `inline-flex` 를 flex 로 판정 (테스트 +4, live 확인) · `resolveDefaultDisplay(type)` 신설·미배선 (잔존 spec 3종은 `containerStyles` 가 없어 `block` — breakdown 사실 정정) · HC1 browser 게이트 (Button 부모 시각 inline-block ↔ 자식 도달 flex, `it.fails` 고정) · DC-6 overflow cap 인벤토리 (production 트리 127 을 wasm 직전 batch 에서 캡처 — 도달 18 · cap 실동작 6 = SelectValue 4 + 사용자 inline Button 2, Phase 5 제거 목록 등재). 검증 layout 472 · builder 1814 · scene+styles 589 · shared 967 · specs 875 · 차등 97/97 · parity 1045 · type-check PASS · 원복 RED 6 조합. Phase 5 (cutover, HIGH) 는 round 29 판독 + 사용자 승인 후.

> **2026-09-02 — ADR-923 Codex 판독 round 28 → Phase 3 닫힘 (실행 Claude · 판독 Codex)**. 수리 75 VERIFIED — selection mode/style × 소비처 4 × helper 2 의 source identity 누락 0 (소비처별 component 인자 고정 · mode/style 양성 + 같은 값 sibling 음성 · helper 수준), mutation 누출 0 (try/finally · 동기 callback · builder/shared 독립 실행 단위). 재실행 전부 일치 (layout 465 · shared 967 · builder 1814 · scene 153 · specs 875 · 차등 97/97 · parity 1042 · type-check · ADR validator 98/98), 원복 RED (a) 1+1 · (b) 2 · (c) 1+1 · (d) 3 기대 일치. 다른 기본값 축 (Table height — 같은 키·값 sibling 없음 · Badge/Select size — 동적 tag 단일 경로, helper 전 타입 객체 identity 고정) 은 후속 mutation-hardening 범위로 판정, Phase 4 차단 사유 아님. 이슈 HIGH 0 · MEDIUM 0 · LOW 1 (r28l1 README 집계 `수리 61` → 75, fixed). **Phase 3 닫힘 · Phase 4 진입 가** — Phase 4 착수는 사용자 승인 후.

> **2026-09-02 — ADR-923 Codex 판독 round 27 → Phase 3 재닫힘 (실행 Claude · 판독 Codex)**. MEDIUM 1 확증·수리 — r27m1: round 26 의 binding mutation 게이트가 `selectionMode` 에만 양성이라 `resolveBindingSelectionStyle` 이 GridList 대신 **같은 현재값(`checkbox`)의 CardView** 를 읽어도 17/17 · layout 463 · shared 965 통과 (값이 같은 sibling 은 boolean 동치로도 다른 값 음성 대조로도 못 가른다; 종전 Tree-style 음성은 mutation 안의 두 결과끼리 비교해 vacuous) → 수리 75 parity +2 (GridList style → highlight 양성 + CardView·Tree 음성, Skia Tree 양성/음성, 기준은 mutation 밖에서) + shared `defaultContractLookup` +2 (helper 수준 source identity — style 은 CardView, mode 는 ListBox). 원복 RED 4 조합 · 차등 97/97 · parity 1042 · layout 465 · builder 1814 · scene 153 · shared 967 · specs 875 · type-check PASS. Live (프로덕션 코드 변경 0): GridList `multiple` + style 부재 208·체크박스, `highlight` 명시 164. 판독: 수리 74 VERIFIED · singleton mutation 누출 0 · fallback 반전은 현 계약에서 동치. → Codex round 28 재판독 대기.

> **2026-09-02 — ADR-923 Codex 판독 round 26 → Phase 3 재닫힘 (실행 Claude · 판독 Codex)**. MEDIUM 1 + LOW 1 전부 확증·수리 — r26m1: 기능 게이트는 현재 값의 **boolean 동치**만 봐서 GridList 규칙에서 none·single 이 같은 false 로 접히고, 정적 게이트는 helper 호출 여부만 봐 layout `defaultSelectionMode` 를 Tree binding 으로 오결선해도 14/14 + layout 460 통과 → 수리 73 **binding mutation 게이트** 3 (테스트 안에서 binding default 를 바꾸고 복구 — GridList 소비처 3 은 GridList binding 만 따라가고 Tree binding 에 불변, Skia Tree 는 반대; 계약 "부재 = 그 타입의 binding 기본값" 을 값 우연과 무관하게 확인) + 정적 게이트를 파일별 component 리터럴 고정으로. r26l1 → 수리 74 evidence 문구 (ListBox factory 는 `single`). 원복 RED 4 조합 (4 소비처 오결선 각 3 fail) · 차등 97/97 · parity 1042 · layout 463 · builder 1814 · scene 153 · shared 965 · specs 875 · type-check PASS. Live (프로덕션 코드 변경 0): GridList 명시 `none` 164 · 키 제거 부재 164. 판독: 수리 71 VERIFIED (45건 키 갱신은 숨겨진 차이를 드러낸 것), `KNOWN_DIFFS` 후속 범위 판단 타당. → Codex round 27 재판독 대기.

> **2026-09-02 — ADR-923 Codex 판독 round 25 → Phase 3 재닫힘 (실행 Claude · 판독 Codex)**. MEDIUM 2 + LOW 3 전부 확증·수리 — r25m1: 기능 게이트가 양성 대조(multiple)와 기본값(none)만 보고 **제외돼야 할 유효 enum `single`** 을 음성 대조로 두지 않아 scene/virtualization `checkboxModes` 를 Tree 규칙으로 바꿔도 13/13 PASS → 수리 70 음성 대조 2 (`single` = none · `multiple`+`highlight` = none) 를 scene · virtualization · layout(신설) 에, Tree Skia 는 모드 집합 3 (`checkboxModes` 4 자리 전수). r25m2: Preview ratchet 키가 속성 차이만 담아 그 뒤의 내용·구조 변경(ProgressBar `valueLabel` BROKEN → 2/2 PASS)을 흡수 → 수리 71 서로 다른 속성을 걷어낸 나머지를 다시 비교해 갈리는 구간을 키에 포함 — 기존 Meter/ProgressBar 6건의 값 문구 차이(`0%` ↔ `75%`/`50%`)가 드러나 키 갱신(45건 그대로). LOW 3 → 수리 72 (잔여 수치 39 → 45 · helper 주석 · CHANGELOG 영향 범위: AI 생성은 complex factory 가 값을 기록). 원복 RED 4 조합 · 차등 97/97 · parity 1042 · layout 460 · builder 1814 · scene 153 · shared 965 · specs 875 · type-check PASS. Live: `single`+checkbox = Skia 164 · Preview 체크박스 0 (none 과 같음) · `multiple`+checkbox 208 · 체크박스 3 · `multiple`+highlight 164. 잔여 5축 45건은 판독의 축별 정본 판정(ListBox 렌더러 · Menu binding · labelAlign 시각 무차이 · value 는 content · 나머지 비-load-bearing)을 evidence 에 기록, 후속 scope. → Codex round 26 재판독 대기.

> **2026-09-02 — ADR-923 Codex 판독 round 24 → Phase 3 재닫힘 (실행 Claude · 판독 Codex)**. HIGH 1 + MEDIUM 2 전부 확증·수리 — r24m1: 계약의 근거(`toRacProps` 가 binding accepts default 를 채운다)가 **generic cutover 경로에서만** 성립했다. delegating 렌더러 타입(Tree·GridList·ListBox·TagGroup 등)은 `toRacProps` 를 거치지 않아 Preview 가 렌더러 리터럴을 쓰고, GridList·ListBox binding `selectionMode` default `single` 은 어느 표면에도 없던 값이었다(렌더러 `|| "none"` · RAC `none` · factory `"none"`) — Inspector 만 `contract.default` 를 현재값으로 표시해 패널 Single ↔ DOM none. 수리 67 선언 정정 + delegating 렌더러 5 자리·`selectionStyle` 소비처 4곳을 binding 경유로. 수리 68 게이트 축 2개(활성화 baseline · Preview 전수 동치 `renderToStaticMarkup`). r24m2 → 수리 69 정적 게이트를 기능 게이트 3(scene `buildCanvasSceneGraph` · virtualization `resolveVirtualizedCollectionWindows` · Skia `buildSpecNodeData`, 각 대조군)으로. r24h1 → CHANGELOG 엔트리. 원복 RED 3 조합 · 차등 97/97 · parity 1042 · layout 459 · builder 1814 · scene 153 · shared 965 · specs 875 · type-check PASS. Live: 부재 = 명시 `none`(Preview aria-selected 없음 / Skia 164), 대조군 multiple(체크박스 / 208). 잔여: 새 Preview 게이트가 처음 드러낸 축 5개 45건은 방향이 축마다 갈려 `KNOWN_DIFFS` baseline 고정. → Codex round 25 재판독 대기.
>
> **2026-09-02 — ADR-923 Codex 판독 round 23 → Phase 3 재닫힘 (실행 Claude · 판독 Codex)**. MEDIUM 1 확증·수리 + 같은 형태 sweep 1: r23m1 round 22 의 전수 기본값 동치 게이트가 **자식 없는 단일 노드**만 재서, 기본값을 자식·데이터가 있을 때만 소비하는 경로 (GridList `selectionMode` → 카드 선택 체크박스 높이) 를 검사하지 못했다 — 판독이 보인 mutation (`single → multiple`) 이 6 테스트를 그대로 통과했다 → fixture 를 타입마다 3 변형 (`bare` / 자식 2개 / `items` 2개) 으로 확장하니 같은 mutation 이 `GridList [items] 76 vs 98` 로 RED. 그 축을 따라가 `defaultSelectionMode` 를 네 소비처 (layout 카드 높이 · scene 카드 · virtualization stride · Skia Tree 체크박스) 가 각자 리터럴로 들고 있던 것을 shared `resolveBindingSelectionMode(type, fallback)` 로 통일했다 — cutover 경로의 Preview 는 `toRacProps` 가 채운 binding default 를 받으므로 (렌더러 destructure 기본값에 도달하지 않는다) 원천은 catalog binding 하나여야 한다 (GridList binding `single` vs 세 자리 `none`; 둘 다 `checkboxModes: ["multiple"]` 밖이라 시각 결과는 같았지만 binding 쪽만 바뀌면 조용히 갈린다). 게이트: 확장 전수 동치 2 · shared 계약 +2 · 정적 4 (리터럴 0) (`5678b377c`). 원복 RED 3 조합 · 차등 97/97 · parity 1042 · builder unit 1812 (+2 는 본 수리 밖 — 다른 세션의 canvas readiness 테스트) · layout 456 · shared 963 · specs 875 · type-check 0. Live: GridList (items 3) `selectionMode` 부재 164 = 164 · multiple 208 = 208 (체크박스 3) · single 164 = 164 — 수리는 시각 무변경 계약이고 live 가 그것을 확인한다.

> **2026-09-02 — ADR-923 Codex 판독 round 22 → Phase 3 재닫힘 (실행 Claude · 판독 Codex)**. MEDIUM 1 확증·수리 + 전수 sweep 2: r22m1 **prop 부재 기본값 계약** — `toRacProps` 는 props 에 키가 없으면 binding `accepts[key].default` 를 채워 컴포넌트에 넘기므로 prop 없는 Table 의 Preview 는 fixed × 400 = **402**, layout 은 자기 리터럴 300 → **302** 였다 (round 21 이 binding 다리를 놓으면서 layout fallback 을 정렬하지 않았고, factory 가 항상 `height: 400` 을 기록해 팔레트 경로가 결함을 가렸다 — canonical/import/AI 입력만 부재를 표현한다) → shared `resolveBindingPropDefault(type, key)` 단일 조회. 같은 형태를 catalog 전 타입으로 전수 대조해 2 축을 더 찾았다: layout `DEFAULT_SIZE_BY_TAG` 가 catalog `defaultSize` 와 별개 표 (Badge catalog sm · 표 md / Select catalog md · 표 sm — 생성 CSS base 규칙은 `defaultSize` 값으로 emit 되므로 prop 없는 DOM 은 catalog 기본 size) · catalog `sizes[size].borderWidth` 가 L3 size 축 미러에 없어 top-level `containerStyles` 없는 타입은 border 가 캔버스에 도달할 경로 자체가 없었다 (Badge DOM 20 vs layout 18). 게이트: **전수 동치 2** (prop 부재 = binding default 명시 / catalog defaultSize·defaultVariant 명시) + shared 조회 계약 6 + Chrome 실 CSS 오라클 Badge 1 (`6c2e1b388`). 원복 RED 3 조합 · 차등 97/97 · parity 1042 · builder unit 1810 · layout 452 · shared 961 · specs 875 · type-check 0. Live: factory 기록값을 store 에서 제거해 prop 부재 재현 — Table Skia 402 = Preview 402 · Badge Skia 22 = DOM 22 (sm).

> **2026-09-02 — ADR-923 Codex 판독 round 21 → Phase 3 재닫힘 (실행 Claude · 판독 Codex)**. MEDIUM 2·LOW 1 확증·수리 + live 후속 1: r21m1 round 20 이 발견된 3 종만 닫아 빈 내용 상자가 5 종 남음 → ToggleButtonGroup 자식 0 = **0×0** (종전 80×30) · Tabs items 0 = tab bar 0 + panel 없음 (item 없는 stale TabPanel 도 Preview 와 같이 제외) · TagGroup 슬롯 자식 (Label/Description/FieldError) 의 DOM 존재 조건은 **parent prop** (`{label && <Label>}`) — 빈 label 이 gap 4 를 만들었다 · GridList/Tree 는 RAC `data-empty` 상태 padding (16/24) 을 layout 채널로 (catalog base 규칙만 보던 자리) · Table 수동 CSS `min-height: 40px` 채널 · r21m2 Button 의 catalog `min-width` content 하한이 최종 폭과 다른 padding 원천 (padding:20 → layout 84 vs DOM 68 · padding:0+minWidth:0 → 44 vs 2) → `resolveLeafBoxEdges` 단일 원천 + 인라인 `minWidth` 는 엔진 적용 · r21l1 ADR-157 주석 정정. **live 후속**: Table `min-height` 만으로는 Preview 가 auto 에서도 402 — `Table.binding.ts` accepts 에 `heightMode`/`height` 선언이 없어 cutover 렌더러가 미전달 (Inspector·AI writer dead, layout 만 소비) → 선언 추가 (`1155ae702`). 원복 RED 4 조합 · 차등 97/97 · parity 1041 · builder unit 1810 · layout 446 · shared 955 · specs 875 · type-check 0. Live: 빈 8 조합 Skia = Preview DOM · Table 3 모드 (auto 40 · fixed 402 · height 240 → 242).

> **2026-09-02 — ADR-923 Codex 판독 round 20 → Phase 3 재닫힘 (실행 Claude · 판독 Codex)**. MEDIUM 2 확증·수리 + 같은 형태 sweep 2 + live 발견 3: r20m1 layout 이 빈 정적 ListBox/GridList 에 3 행/4 카드 sample fallback (110/164) 을 주입 (DOM rows [] · scene projection 없음) → 빈 집합 = padding + border · r20m2 빈 `<MenuButton>` 의 RAC Button 이 이름이 없고 호출자 `aria-label` 은 `MenuTrigger` (context provider) 로 가서 소실 → trigger Button 직접 + 둘 다 없고 글자도 없으면 i18n `menuTriggerLabel` (속성만, 화면·Skia 무변경) · sweep: `renderMenu` 가 factory `"aria-label": "Menu"` 를 전달하지 않음 · legacy `renderButton` aria 미전달 · **live 발견**: Menu trigger 빈 글자 DOM 68×10 vs Skia 106×30 — `deriveSizeConfig` 가 catalog `sizes.minWidth` 를 버려 글자 있는 버튼도 54 (DOM 68), 빈 글자는 `DEFAULT_WIDTH` 80 + 줄 상자 20 → button 가족 빈 글자 = minWidth × (padding + border), Chrome 실 CSS 오라클 `catalogComponentBox` Button 케이스 (`641763bfb`). 원복 RED 18 · 차등 97/97 · parity 1034 · builder unit 1810 · layout 431 · shared 953 · specs 875 · type-check 0. Live: ListBox `items: []` → Skia = Preview 366×10 · Menu 빈 글자 → aria-label 3 경로 + Skia 68×10 = DOM.

> **2026-09-01 — ADR-923 Codex 판독 round 18 → Phase 3 재닫힘 (실행 Claude · 판독 Codex)**. MEDIUM 3·LOW 1 전부 확증·수리 — 판독 3건을 같은 형태 sweep 으로: r18m1 Preview 가 텍스트 원천 계약의 빈 결과에 `|| "Section"` 류 기본 글자를 다시 붙여 사용자가 비운 헤더가 Skia 는 비고 Preview 는 "Section" → Preview 6 지점 + 레이아웃 측정 2 계약 그대로 (Skia 는 기본 글자 0); 확증 중 Disclosure parent `title` 에 registry 다리가 없어 Inspector Title 이 어느 표면에도 안 닿던 것 → `title → DisclosureHeader.children` (Card 동형) · r18m2 origin 시드 + 형태 migration 체인이 두 곳에 복제되고 전체 문서 교체 경계 (snapshot 복원 · undo/redo · 프로젝트 파일 가져오기 = `applySnapshotDocument`) 는 0 통과 → `normalizeMainDocument` 단일 소유 · r18m3 import adapter 변환 3 분기 + migration 단일 출구 + 분기별 기능 게이트 · r18l1 README 행 (`9bd23adf5`). 원복 RED 12 · 차등 97/97 · parity 1033 · builder unit 1810 · layout 417 · shared 939 · type-check 0. Live: Disclosure Title 편집 → Skia 반영, 비움 → Skia·Preview 동일 (Section 없음).

> **2026-09-01 — ADR-923 Codex 판독 round 17 → Phase 3 재닫힘 (실행 Claude · 판독 Codex)**. MEDIUM 3·LOW 2 전부 확증·수리 — 판독 3건을 같은 형태 sweep 으로: r17m1 Preview 의 composite label 읽기가 `||` 라 사용자가 비운 `""` 가 stale Label 자식으로 되살아남 (propagation engine 은 `undefined` 만 skip 하고 `""` 는 자식에 override → Skia·레이아웃과 갈림) → shared `resolvePropagatedText` (engine 과 같은 경계) 를 그룹 2 · child-first 4 (SearchField/ProgressBar/Meter/ComboBox) · Date* default-fallback 4 가 위임 (종전 원복 RED 6) · r17m2 형태 migration 4개가 hydration/persist-back 에 복제되고 external import 는 0 통과 → `applyCanonicalDocumentMigrations` 단일 체인 + 3 진입점 + 정적 결선 게이트 · r17m3 `renderDisclosure` 헤더 `children || title` 직접 reader → 계약 위임 · r17l1 sweep 게이트 20 가족 정확 집합 · r17l2 수치 정정 (`6e8d5ed39`). 차등 97/97 · parity 1033 · builder unit 1616 · shared 935 · type-check 0.

> **2026-09-01 — ADR-923 Codex 판독 round 16 → Phase 3 재닫힘 (label 축; 실행 Claude · 판독 Codex)**. MEDIUM 1 확증·수리: r16m1 composite parent `label` 은 텍스트 원천 계약 (노드 자기 텍스트) 이 아니라 **propagation registry 가 canonical Label 자식으로 잇는 별개 축** — ColorField 만 규칙이 없었고 (spec 시절부터 `size` 만) factory parent label 도 없어 Inspector/AI 의 label 이 Preview 에만 닿았다 (Preview "Changed Color" / Skia·레이아웃 "Color"). factory sweep 게이트 (Label 자식을 만드는 13 가족) 가 CheckboxGroup/RadioGroup 의 같은 누락을 추가 검출 → registry 3 가족 + ColorField factory label + Preview 그룹 라벨 parent 우선 + legacy migration (`89155edea`) + overlay 텍스트 편집의 자체 원천 순서를 계약에 위임 (수리 34). description/errorMessage 는 field 전 가족 Skia 미투영 (round 15 이전부터) — 범위 밖 — 사용자 결정 2026-09-01 (별도 작업). 차등 97/97 · parity 1033 · type-check 0.

> **2026-09-01 — ADR-923 Codex 판독 round 15 → Phase 3 재닫힘 (실행 Claude · 판독 Codex)**. MEDIUM 1 확증·수리 (세 표면 unit 게이트 — Skia/레이아웃/Preview 종전 순서 원복 시 RED 6/1/1; Chrome plain-DOM 하니스는 catalog box·비-텍스트 leaf 텍스트를 못 실어 pin 1 만): r15m1 writer 인벤토리가 **AI `create_element`/`update_element` 의 열린 props writer** 를 누락해 "label/title writer 0" 이 거짓 — AI Text `{label}` 은 저장 `{children: "Text", label: "AI Label"}` 이 되고 Skia (`label` 우선) 만 "AI Label" (Preview·레이아웃 "Text"; Button/Column 도 도달). root cause 는 consumer 별로 따로 든 원천 순서 → `@composition/specs` `textSource.ts` 타입별 계약 단일 모듈 (`resolveTextSourceText(type, props)` — 기본 `children` · 텍스트 leaf+FieldError `children → text` · ListBoxItem/GridListItem/Menu `label → children` · field leaf `placeholder`) 을 Skia·레이아웃·Preview 가 전부 위임, 계약 밖 키는 전 표면이 함께 무시. 차등 **69 케이스 + 게이트 28 = 97/97** · 대조군 18/51 · parity 1033 · layout unit 415 · specs 873 · shared 926 · type-check 0 · Live (Components/Home 렌더 불변, 콘솔 0). `04503eebd`. Phase 4 진입은 사용자 승인 후. 상세: [reviews/923.md](../reviews/923.md) Round 15 · [evidence](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase3-differential.md) 수리 32.

> **2026-09-01 — ADR-923 Codex 판독 round 14 → Phase 3 재닫힘 (실행 Claude · 판독 Codex)**. MEDIUM 2·LOW 2 전부 확증·수리 (Chrome 실측 게이트 3, 전부 첫 실행 RED): r14m1 cssResolver 가 cascade 키워드를 trim 없이 소문자화만 해 `" INHERIT "` 가 raw 로 남음 → trim + 소문자, `resolveTextLeafWhiteSpace` computed 우선 (Chrome 60 / 종전 40) · r14m2 round 13 의 binding-선언 기반 label/text 차단이 **Pencil import `props.text` writer** 와 collection item `label` 을 지움 → 철회, 텍스트 원천 SSOT 를 writer 인벤토리로 재정의 (`resolveTextLeafContent` children → text · Skia `label || children || text || placeholder` · Preview generic `text` fallback — import 문서 텍스트가 Preview 에서 비어 있던 비대칭도 해소) · r14l1/l2 문서. 차등 **69 케이스 + 게이트 27 = 96/96** · 대조군 18/51 · parity 1032 · layout unit 412 · specs 858 · type-check 0. Phase 4 진입은 사용자 승인 후. [evidence/923-phase3-differential.md](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase3-differential.md) · [reviews/923.md](../reviews/923.md) Round 14.

> **2026-09-01 — ADR-923 Codex 판독 round 13 → Phase 3 재닫힘 (실행 Claude · 판독 Codex)**. MEDIUM 2·LOW 4 전부 확증·수리 + r13l4 가 요청한 폭 축 게이트 #69 가 첫 실행에서 결함을 열어 함께 수리 (Chrome 실측 게이트 5 + 케이스 1): r13m1 inline `white-space: inherit`/`unset` 을 raw 로 소비해 computed(부모 pre) 를 버림 → `resolveTextLeafWhiteSpace` (Chrome 60 / 종전 40) · r13m2 텍스트 원천이 신호·측정·Skia·Preview 에서 달랐음 → binding content(`children`) 단일 SSOT (측정 5 지점 + Skia/측정/overlay `maskNonContentTextProps` + Preview Description 순서; Chrome flex box.x 10 / 종전 211) · #69 root min-width:250+max-width:100 에서 자식이 clamp 전 폭 300 으로 배치 (Chrome 250) → `compute_layout` 이 used 폭을 solve 전에 clamp · r13l1/l2/l3 문서 (body 경계 정정 · `+` · 세션 밖 커밋 `ea097ef68` 공시). 차등 **69 케이스 + 게이트 24 = 93/93** · 대조군 18/51 · cargo 371 · layout unit 411 · type-check 0. Phase 4 진입은 사용자 승인 후. [evidence/923-phase3-differential.md](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase3-differential.md) · [reviews/923.md](../reviews/923.md) Round 13.

> **2026-09-01 — ADR-923 Codex 판독 round 12 → Phase 3 재닫힘 (실행 Claude · 판독 Codex)**. HIGH 1·MEDIUM 2·LOW 4 전부 확증·수리 (Chrome 실측 7 케이스 + 게이트 5): r12h1 white-space 는 inherited property 인데 line box 신호가 inline style 만 읽음 → cssResolver computed 소비 (Chrome 부모 pre + 공백만 60 / 종전 40) · r12m1 percentage min-height 를 수평 ctx 로 풀어 바인딩 오판 → 세로 ctx (indefinite → 0, §10.7; Chrome 40 / 35) · r12m2 min/max clamp 가 min-then-max 라 min > max 에서 max 우선 → CSS max-then-min (`block.rs clamp_size` + root fixup + grid 트랙 sweep; Chrome 30 / 종전 10) · 과제 5 root 명시 height 의 clamp 생략 수리 · r12l3 `String(children)` 오염 → `extractFromValue` 규칙 · r12l1/l2 게이트 (flex 폭 — 프로덕션 Text 기본 width:100% 는 plain-DOM 대조군 밖이라 width:auto 격리 · height:0 abs containing block) · r12l4 Blink 소스 인용. 차등 **87/87** (68 케이스 + 게이트 19) · cargo 370 · parity 1023 · type-check 0. Phase 4 진입은 사용자 승인 후 ([reviews/923.md](../reviews/923.md) Round 12).

> **2026-09-01 — ADR-923 Codex 판독 round 11 → Phase 3 재닫힘 (실행 Claude · 판독 Codex)**. HIGH 1·MEDIUM 2·LOW 2 전부 확증·수리 (Chrome 실측 10 케이스 + 게이트 9): r11h1 공백만 있는 텍스트가 line box 로 오분류 → 신호를 raw nonempty 에서 **white-space 처리 후 내용** (`textLeafRendersContent`, CSS Text 3 §4.1.1 — normal/nowrap collapsible, pre-line 은 segment break 보존, pre 계열 보존, nbsp 내용) 으로 (Chrome `" "` 40 / 종전 60) · r11m1 부모 bottom adjoining 은 §8.3.1 **height auto** 조건 (height:50 b.y 50 / 종전 70 · height:0 은 auto 가 아님 0 / 20) — Codex 의 `min-height: 0` 조건은 self-collapsing 조건이라 Chrome 이 정정 (미바인딩 min-height:10 은 접힘 40), 대신 Blink 모델로 min/max-height **바인딩** 시 strut 미전파 확정 (min-height:30 → 30·45, max-height:10 → 25) · r11m2 baseline 영향 공시 정정 (payload 공급 ≠ 소비 — 어댑터 시뮬레이션 + `parse_align_items` stretch 폴백, Phase 5+S8 조건) · r11l1 원복 실측 · r11l2 주석 9곳. 차등 **75/75** (61 케이스 + 게이트 14) · cargo 369 · parity 1009 · type-check 0. Phase 4 진입은 사용자 승인 후 ([reviews/923.md](../reviews/923.md) Round 11).

> **2026-09-01 — ADR-923 Codex 판독 round 10 → Phase 3 재닫힘 (실행 Claude · 판독 Codex)**. HIGH 1·MEDIUM 3·LOW 3 전부 확증·수리 (Chrome 실측 9 케이스 + 게이트 3, RED 10): r10h1 텍스트 leaf 는 `height:0` 이어도 line box 가 있어 self-collapsing 이 아니다 (Chrome b.y 60 / pipeline 40) → 엔진은 `leafBaseline` 을 **line box 신호**로 읽고, TS `enrichWithIntrinsicSize` 의 early return 2곳 + `needsWidth` 결합이 block 부모 텍스트 leaf 의 스칼라 공급을 막던 것을 수리 (Phase 2 계약 gap 도 함께 닫힘) · r10m1 absolute 자식만 있는 컨테이너 — self-collapsing 판정을 leaf 경로로 이관, intake 는 플래그만 (`write_block_item` 규칙 제거, 단일 원천) · r10m2 adjoining margin 은 **집합** (최대 양수 + 최소 음수) — 이항 누적이 3+ 부호 혼합에서 결합 순서에 의존 (Chrome 20 / 엔진 35) → `MarginSet` 을 형제·관통·hoist 3층 경계에 (pos, neg) 로 운반, `FIELD_COUNT` 19→21 (golden 기대값 무변경) · r10m3 auto height 0 하한 (Chrome 2 / −8) + 인접: self-collapsing 근거를 in-flow bottom ≤ 0 에서 자식 코드 전수로 (Chrome 60 / 40). LOW 3 (원복 (c) 5건 · breakdown 대조군 수치 · bfc_flag 주석) 정정. 차등 **51 케이스 + 게이트 5 = 56/56** · 대조군 18/33 · cargo 368 · parity 990 · layout unit 401 · type-check 0 · Live 콘솔 0 ([reviews/923.md](../reviews/923.md)). Phase 4 진입은 사용자 승인 후.

> **2026-09-01 — ADR-923 Codex 판독 round 9 → Phase 3 재닫힘 (실행 Claude · 판독 Codex)**. HIGH 1 확증·수리: r9h1 flex item `overflow: clip` 이 §4.5 content floor 를 잃어 Chrome 80 / pipeline 60 (Style Panel 이 Clip 을 직접 노출) → overflow 판정 3곳(BFC·block baseline·flex §4.5)을 **단일 scroll-container 술어**로 통합 (scroll/auto/hidden 만 — css-flexbox-1 §4.5 non-scrollable · css-overflow-3 §3.1) + 양축 판정 (Chrome cross-hidden 60 확증) + 프로덕션 shorthand clip 게이트. MEDIUM 2: r9m2 block auto-height 꼬리 margin (empty 관통 30→10 · padding 포함 11→31) — root cause 2겹 = **self-collapsing box 의 intake 미분류** (`DISPLAY_EMPTY_BLOCK` 발행 주체 부재, cargo 단위에서만 생존) + 꼬리 chain 포함/탈출 미구분 → §8.3.1 분류 발행 + auto height 는 inFlowBottom 단독; 같은 모델의 인접 발산 5 (BFC 자식 자기 margin 합산·차단 제거 · line box margin 비참여) 함께 수리 · r9m1 "clip 실효 0" 공시 정정. LOW 2 fixed (css-align-3 §9.1 규범 귀속 · slot 18 요약 주석). 차등 39 케이스 + 게이트 2 = 41/41 (신규 12 중 RED 10) · cargo 362 · parity 975 · type-check 0. **후속** (사용자 승인): ① `height:0` 명시 self-collapsing — 자식 solve 의 재귀 플래그 (Chrome b.y 40) → 차등 **42 케이스 + 게이트 2 = 44/44** · cargo 363 · parity 978 · ② TS DC-6 overflow cap (§4.5 TS 중복, clip=hidden 취급) 은 Phase 4 인벤토리 → Phase 5 제거 목록 ([reviews/923.md](../reviews/923.md)). Phase 4 진입은 사용자 승인 후.

> **2026-09-01 — ADR-923 Codex 판독 round 8 → Phase 3 재닫힘 (`efb56a888`, 실행 Claude · 판독 Codex)**. HIGH 2 확증·수리: r8h1 vertical-align:middle 은 line 중앙이 아니라 **baseline 앵커** (Chrome valign-middle-tall a.y 10 — 기존 40px 케이스는 우연히 동치) · r8h2 마지막 line box flush 높이가 auto-height 에서 증발 → trailing meta 4번째 `inFlowBottom` (strut-last-line root 40). MEDIUM 2: r8m1 대조군 오집계 (16/7 → 실측 15/8, 27 케이스 18/9 정정) · r8m2 overflow:clip 은 BFC 도 baseline 도 만들지 않는다 — **baseline 쪽은 오라클 케이스가 Codex "clip 포함 타당" 판정을 반증**해 확장 수리. LOW 2 fixed (주석 6곳 · 프로덕션 wrap intrinsic-min pipelineLeg 게이트). 차등 27/27 · cargo 352 · parity 962 · type-check 0 ([reviews/923.md](../reviews/923.md)). Phase 4 진입은 사용자 승인 후.

> **2026-09-01 — ADR-923 Phase 3 완료 (Chrome 차등 증명 G1 전반, 실행 Claude)**. `adr923ChromeDifferential.browser.test.ts` 23 케이스 — 실 Chrome rect ↔ **어댑터 우회 엔진 직결** ≤1px + 현 어댑터 대조군 발산 기록 — 합계는 round 8 에서 18/27 로 정정 ([evidence/923-phase3-differential.md](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase3-differential.md)). 1차 9 fail → 엔진 결함 5건 수리: valign-bottom baseline 밀림 · atomic line-height 불관여(Phase 2 슬롯 18 의미론 반전) · 컨테이너 strut · 폴백 baseline margin edge+overflow 강제 · atomic shrink-to-fit(wrap min-content 최대 item). 프로덕션 실효 변화 = wrap flex min-content 정정뿐 (parity 957 회귀 0). cargo 346 · 차등 23/23 · type-check 0 · live 빌더 확인. Phase 4 진입은 사용자 승인 후.
>
> **2026-09-01 — ADR-923 Codex 판독 round 7 → Phase 2 닫힘 (`9a51479a5`)**. MEDIUM 2 수리 — r7m1: grid 컨테이너 baseline 을 placement row-major(셀 y,x) 첫 원천으로 (children source 순서 아님; 명시 `gridRowStart` 역순 RED 42→기대 4) · r7m2: unitless lineHeight 를 상속 computed fontSize 로 환산 (기본 16 폴백 제거 — `applyCommonTaffyStyle` `computedFontSize` param, 3 브랜치 + `patchBatchStyleFromImplicit` 2 call site 배선). LOW: seam `createNodeRaw` 3번째 writer spy · NodeStyle 주석 49→54 · r7l2(vertical-align RED 무력 주장)는 실측 기각 — slot16 단독 원복은 FAIL, 관찰 PASS 는 슬롯 16+17 동시 원복의 마스킹. 관찰 4건은 Phase 3 케이스로. cargo 341 · parity 934 (기존 2) · layout unit 401 · type-check 0. Phase 3 진입은 사용자 승인 후.
>
> **2026-09-01 — ADR-923 Phase 2 완료 (baseline 출력 계약 + 입력 3종, 실행 Claude · Codex 판독 대기)**. `NodeLayout.baseline` (내부 센티널, 경계는 height 폴백 — §10.8.1) · leaf `leafBaseline` 입력(+pad-top) · 컨테이너 전파 (flex/grid 첫 원천 item — tree.rs placement 산출, block 마지막 line box — `block_layout` meta 3번째) · `write_block_item` 슬롯 16/17/18 "미소비" 해소 · wasm `get_layouts_batch` stride 4→5 + NodeStyle 3필드(54) · TS `applyCommonTaffyStyle`/`taffyStyleToRecord` 통과 + `enrichWithIntrinsicSize` 첫 줄 baseline 주입(half-leading + ascent), dead `calculateBaseline` 폐기. cargo 340(+7) · parity 934 pass (기존 2 실패만). **r6h1 동일 기전 재발 수리**: 2-pass patch 가 CSS-형 `lineHeight("20px")` raw 복사 → `updateStyleRaw` serde 폭발 → WASM 전면 null (parity 12건 연쇄, RED 재현) → px coerce 분기 + `seamBaselineContract` 두-writer 가드. Phase 3 진입은 사용자 승인 후.
>
> **2026-09-01 — ADR-923 Accepted + Phase 1 완료 (`5822f2496`, 실행 Claude · Codex 판독 대기)**. 사용자 승인으로 Phase 1 착수 — `display.rs` 를 `tree.rs` 에 배선: `classify_container_display`/`node_establishes_bfc` 가 `parse_display(d).inner` 로 solver 를 고르고, `write_block_item` 이 `is_atomic_inline_level` (outer=inline ∧ inner∈{flow-root,flex,grid}) 로 line item 을 판정 (inline-block·inline-flex·inline-grid; 순수 inline 은 S4 까지 block 격상), `solve_node` 는 `effective_display` 로 flex/grid 부모 아래 blockify. `classify_child_display` 삭제. cargo RED 3/6 → GREEN 333/333 (+8) · golden 전량 · wasm 재빌드 후 builder parity 930 pass 회귀 0 (`displayContract` it.fails 유지). 프로덕션 동작 무변경. **Codex 판독 round 6**: r6h1 HIGH — `patchBatchStyleFromImplicit` 가 raw `inline-flex` 를 batch 에 다시 써 (Label 공통 주입 clone 경로) Phase 1 line item 을 조기 활성화 → "seam 무변경" 주장 반증. 수리: `toBatchDisplay` 로 운반 union `TaffyDisplay` 강제 (수리 전 동작과 등가) + `seamDisplayInvariant.browser.test.ts` HC7 가드 (Phase 5 에서 S9 와 함께 제거). LOW 2 문서 정정. 관찰: inline-level shrink-to-fit (wrap · percentage) 은 Phase 3 차등 대상.

> **2026-08-31 — ADR-923 Phase 0 (b) inventory 완료 (`e6d08237d`, 실행 Claude)**. [evidence/923-phase0-inventory.md](https://github.com/rblood79/composition/blob/baacf782bd06a19fd39956ad3cccf3e8315e74e2/docs/adr/evidence/923-phase0-inventory.md) + `scripts/adr-923/scan-block-inline.mjs` + `adr923LayoutBaseline.browser.test.ts`(기본 skip). §A override 전수 (Codex 판독 round 4 반영): rule 123 중 top-level display 16, **정확값 불일치 13** — (i) Button·ToggleButton · (iii) Menu(B7) · structure≠DOM FileTrigger·Skeleton · catalog 없음 8 (ColorPicker·ColorSlider·ColorSwatchPicker·GridList·Label·Slot·Tag·TagList); outer 차이 6. DOM 충돌 3·미선언 17 은 live/UA 판정 대기. Canvas 는 ADR-171 Phase 3 이후 structure 층을 읽는다 — HC2 비교 대상 재정의 필요. §B `INLINE_BLOCK_TAGS` 24 = B 6 (display 역할이 틀린 항목) · AB 11 · ? 7. §C factory 조합 0 · 실 문서 미측정(사용자 export 필요) · "평균 재직렬화 파일 수" 는 무의미 → 영향 %/문서 수로 대체. §D baseline arm F p95 23.9 ms · arm B p95 97.2 ms (5k). §E pencil import 는 display 정규화 0, 레지스트리 캐시(비영속) 경로. 관찰: generated CSS 27 파일 미import, `pnpm test:parity -- <file>` 은 파일 필터 무시. G0 (a)+(b) 완료 + Codex 판독 round 4 (MEDIUM 1 · LOW 4 fixed) — Phase 1 진입은 사용자 승인 후. **Codex 판정 round 5 (2026-08-31) → r4 개정**: ① HC2 정확값 유지 + 비교 대상 = 같은 역할 box 의 production 소비 경로 exact display (13 은 Q4 후보, 확정 전환 Button·ToggleButton 2) ② Menu 는 `MenuTrigger > Button` inline-flex 대조 (값 예외 아님) ③ G3 단일 run 폐기 → 고정 N=3 before/after 교대 paired ratio 중앙값 ≤ 1.05.

> **2026-08-31 — ADR-923 r3 개정 (Codex 리뷰 round 3 반영)**. 범위 한정 리뷰(Decision C′ 확정, 재개 조건 = 사실 반증 file:line 만) — 재개 조건 미충족 확인. r3m1 MEDIUM: 실행 분기(S9) 를 고쳐도 TS 운반 타입 `TaffyDisplay`(`layoutTypes.ts:11`)·`TaffyDisplayConfig.taffyDisplay`(`taffyDisplayAdapter.ts:124`) 가 block-level 4 값만 허용 → Phase 5 S9 에 union 확장 + §4 표 행 추가. r3l1 LOW: G0 (a) 캡처 지점을 `pipelineLeg` 중 `EngineLayout.buildTreeBatch` 인자 spy 로 고정(`engineLeg` 는 프로덕션 변환 우회라 부적합). Phase 1 은 `classify_child_display`(inline-flex→Block) 대신 `parse_display` 직접. 과제 2·3·5 PASS. 착수 금지 유지 — round 3 종결 후 G0 실행 모델 결정.
>
> **2026-08-31 — ADR-923 r2 개정 (Claude 리뷰 round 2 반영, reviews/923.md)**. r1 본문을 새 컨텍스트 1-shot 리뷰로 코드에 대조 — 구조 11/11 PASS, 24 주장 중 반증 1: catalog Button 은 `toTaffyDisplay` 를 타지 않고 `fullTreeLayout.ts:1060` flex 분기 → `TaffyFlexEngine.ts:112` 가 `inline-flex → "flex"` 로 정규화하므로 r1 의 제거 목록만으로는 엔진이 여전히 `flex` 를 받는다 (m1). 분리 commit 의 중간 상태(catalog `inline-flex` + `getElementDisplay` 파생) 는 IFC 시뮬레이션이 꺼져 Button 이 세로로 쌓인다 (m2). 반영: S9(flex/grid 분기 3 사이트) 를 Phase 5 제거 목록에, 동작 변경은 전부 Phase 5 단일 commit, Phase 4 는 동작 무변경 준비, `useFlexAlignmentKeys :99`, 순수 inline code 0 명세, ToggleButton `:13108` 동일 override, Taffy 식별자 14→7 파일 재집계. 착수 금지 유지 — Codex r2 리뷰 병행 후 round 3 종결.
>
> **2026-08-31 — ADR-923 r1 개정 (C → C′ display 이원 계약)**. Codex 설계 리뷰 5건(outer/inner 미분리 · `INLINE_BLOCK_TAGS` 겸용 · baseline 역방향 · hydration 비단일·비가역 · registry 감시 단위) 전부 코드에서 성립 확인 — 추가로 `display.rs` 가 tree.rs 어디에서도 호출되지 않음(참조 0) 확인. 사용자 결정으로 C′ 개정 + B 갈래 분리. 리뷰 기록 `reviews/923.md`.
>
> **2026-08-31 — ADR-923 Proposed (레이아웃 어휘 닫기 — TS IFC 시뮬레이션 제거·엔진 block/inline 경로 직결(A) + 미구현 의미 ingress 정규화(B))**. 사용자 명시 요청("adr-922 번호로 … 신규 adr 생성해줘" → 922 사용 중이라 923). ADR-198 catalog 발산의 원인 추적이 어댑터가 아니라 어댑터의 전제(Taffy IFC 부재) 에 닿았고, 그 전제는 ADR-916 endgame(2026-07-06) 으로 소멸. `block.rs:141-215` 의 자체 line box 가 `fullTreeLayout.ts:1156 → TaffyBlockEngine.ts:118 display="flex" → tree.rs:3598` 체인에 가려 live 도달 불가 — Phase 0 inventory 후 리뷰, 착수 금지.
>
> **최종 업데이트**: 2026-08-28 — **ADR-196 Implemented (command registry 의 agent 호출 표면)**: 명령의 정적 사실(호출 가능 여부·변경 범위·되돌림·승인)을 UI handler 에서 분리한 `COMMAND_META` 71 + store-level adapter 40 + executor 1개(기본 거부 → precondition → 승인 → 기록). live 45 호출 · 키보드 대조 12쌍 일치 · 승인 거부/승인 실측 · 팔레트 62 무변경. 완료 207→**208** / 미구현 9→**8** · **ADR-117 Implemented (CanvasKit 0.42.0 PathBuilder 전환 — Phase 0~~4 / G0~~G5 종결, p95 9.3 ms·baseline 대비 +0.0%)** · **ADR-195 Implemented (명령 팔레트 실행 경로 — command registry 승격)**: 팔레트가 71개를 나열하고 12개만 실행하던 결함 해소, switch 12→0 · 목록 62 · 실행 축 SSOT 확보 (Phase 0~~4 당일 종결, 번들 +764 B gz) · **ADR-193 Implemented (테마별 semantic 팔레트 단계 매핑 단일 원천화)** · **ADR-194 Accepted (차트 컴포넌트 headless 기하 SSOT — review round 1 전부 fixed)** · **권장 착수 순서 재산정 (2026-07-19 → 2026-08-28)**. 현황 집계는 표 행 수 기준으로 재계산했다 (완료 207 = 완료표 193 + Superseded/Deprecated 14, 합계 220).

> **이전 업데이트**: 2026-08-24 — **ADR-187 Implemented (에디터 프레젠테이션 트랜잭션)**: Phase 0~~6/G0~~G8을 종결했다. 정확한 Builder URL의 Compare Mode에서 Button fill ColorArea를 5초 이상 5회(native raw input 1,080/run) 드래그했고, drag 중 canonical/legacy/layout/full-document/full-rebuild `0`, target patch 573~~766, frame apply p95 `0.2ms`, p99 최대 `0.3ms`, max `1.6ms`를 확인했다. terminal canonical/full-document는 각 1회, stale callback과 console error/warning/violation은 0이다. CSS Preview와 Skia의 Home 배경·Badge·Button·Icon 출력도 동일했다. evidence `design/187-phase-6-g8-live-parity.md`.

> **이전 업데이트**: 2026-08-24 — **ADR-189 Implemented (커밋 레인 record 증분화)**: Phase 0~~5/G0~~G5를 종결했다. Round 2 corrective closure에서 global span/command scan을 제거하고 N=50/500/5,000 sparse command 수를 상수로 고정했으며, hit bounds 밖 paint 장면은 full fallback으로 차단했다. 실제 Chrome의 `80×40`/`240×240` paint 각 8회는 duration p50/p95 `0.4/0.5ms`, command `11`, fallback `0`이었고 patch/full pixel diff 0 및 신규 Button DOM↔Skia 80×40 draw/hit parity를 확인했다. evidence `design/189-phase-5-g5-round2-closure.md`.

> **이전 업데이트**: 2026-08-22 — **ADR-188 Implemented (타깃 레이아웃 입력과 Skia 서브트리 패치)**: Phase 0~~5/G0~~G6를 종결했다. Rust subtree-dirty O(1) summary, affected-delta layout publication, clip-aware Skia subtree command/hit 원자 패치와 ADR-187 runtime wiring을 production 경로에 연결했다. 최종 Builder 상단 split Preview live trace(N=50/500/5,000 × 5회)는 N=5,000 runtime apply p95/p99 `0.165/0.179ms`, Skia frame `1.487/1.548ms`, long task 및 console error/warn 0이다. DOM/Skia clipping·SpatialIndex hit·canvas pixel cancel 복원 15/15와 canonical 불변을 확인했다. 초기 G6 RED는 paint lane·`V=N` dense fixture·synthetic `Box`·별도 Vite module instance를 측정한 하니스 결함으로 분리·교정했다. evidence `design/188-phase-5-g6-live-parity.md`.

> **이전 업데이트**: 2026-08-22 — **ADR-187 Accepted (에디터 프레젠테이션 트랜잭션과 타입 기반 무효화)**: Style Panel color picker의 중첩 RAF, stale preview-after-commit race, paint-only fill의 `layoutVersion` 승격, legacy-first canonical sync, Skia/Preview whole-document fan-out을 하나의 구조 문제로 묶었다. 선택안은 canonical과 분리된 session overlay + semantic target 기반 renderer-local projection index + neutral effect registry에서 파생되는 layout 5-symbol view + `committedDocumentRevision` Preview atomic handoff + finish-only `runCanonicalMutation` commit이다. paint hot path는 실제 render node `O(k)`, drag 중 canonical/layout/projection/full-scene/Preview-document 작업 0을 hard constraint로 고정하고 Phase 0~~6/G0~~G8을 설계했다. Round 3 재리뷰에서 Round 2의 HIGH 2건·MEDIUM 1건 종결과 신규 차단 이슈 0건을 확인해 Accepted로 승격했다. 현황표 미구현 14→15, 합계 210→211.

> **이전 업데이트**: 2026-08-19 — **ADR-186 Implemented (Photoshop 기본 및 Pencil 9-zone 패널 배치 정책)**: G0~G5를 통과해 production store/coordinator/runtime/persistence를 zone-owned v3 graph로 전환했다. `floatAnchoredPanelWorkspaceClusters`, persisted floating position writer와 unsnapped drop commit을 제거했고 actual Builder move/resize/snap/reload/reset, native 120Hz trace(-0.17pp), persisted XY 0, exact/post-edit/v3-born old-code rollback rehearsal을 통과했다. ADR-922의 coordinator/resize/visibility base는 유지하고 placement와 interaction 부분만 대체한다. 현황표 완료/미구현 192/15→193/14, 합계 210 유지.

> **이전 업데이트**: 2026-08-18 — **ADR-922 초기 의도 재검증 PASS**: actual rail만 occupied inset에 반영하고 cross-rail snap의 resize owner를 snapshot anchor/shared splitter로 통일했다. applied latency를 presentation RAF로 정정한 final 5초 trace는 123.46Hz, p95 14.7ms, mismatch/long task/DOM query 0, delivery delta -0.56pp로 G2b를 재통과했다. 완료/미구현 194/12 유지.

> **이전 업데이트**: 2026-08-16 — **ADR-182 Implemented (빌더 우클릭 컨텍스트 메뉴 — Phase 0~5 종결)**: 브라우저 기본 메뉴 낙하(캔버스 "이미지저장/복사/검사")를 근본 해소 — 항목 스키마 + 순수 빌더 + RAC `Menu`/`Popover` 렌더러 1개로 표면 4종(T1 요소 / T2 빈 영역 / T3 레이어 행=T1 재사용 / T4 셸 전역 억제) 통합. 우클릭 대상 해석을 좌클릭과 같은 `resolveClickTarget` 으로 단일화해 **다중 선택 파괴 결함** 해소, 파편 메뉴 2곳·중복 CSS 2벌 대체, 미정의 토큰 `--bg-elevated`(투명 배경) 정정. 메뉴가 부를 액션 8종이 비-export 클로저였던 실측을 받아 `canvasActions` 공유 계층을 추출 — 단축키 등록부 2곳 + 메뉴 + Properties 패널 버튼이 같은 구현을 소비한다. 신규 액션: z-order 4종(`]`/⌘]/⌘[/`[` — `moveElementToSiblingEdge` 는 ADR-184/185 러너 경유) + cut ⌘X(복사 성공이 삭제의 전제) + Delete destructive. G2 live 실측(Chrome): 4표면 · 다중 선택 유지 · 눈금자 억제 후 메뉴 미개방 · 페이지 occlusion · T4 3분기(패널/`input`/DEV ⌥) · undo 1회 복귀. 축소 1건 = z-order 단일 선택 한정(다중 상대 순서 규칙 미정의 → §6), 이연 1건 = Copy as PNG(정본 항목 표에 없음). 후속 수리: 단축키 표기-실바인딩 불일치 3건(줌 `⌘+`→`⌘=` / 다중선택 `⌘⇧C`·`⌘⇧V`→`⌘C`·`⌘V` / 세로분배 `⌥⇧V`)을 `formatShortcut` 파생으로 전환. 완료 192→**193** / 미구현 12→**11** ---- 이전 업데이트: 2026-08-12 — **ADR-179 Implemented (캔버스 스냅·정렬 가이드 — 리뷰→승격→Phase 0~3·5 당일 종결, Phase 4 등간격 이연)**: 정렬 보조를 snap-to-grid 단독에서 객체 스냅 체계로 확장 — `resolveSnappedPosition` 순수 함수(6축 edge/center, 축별 독립 최근접, stateless)가 페이지 드래그(`calculateLeaderPosition` — Shift 축 고정 → 객체 → 미흡착 축만 그리드)와 absolute 요소 드래그(`useDragBridge` — 형제/부모 후보 queryRect, 시각 오프셋·커밋이 `session.snapDelta` 공유) 양쪽에 배선. 정렬선은 `snapGuidePresentation` transient 채널 + 오버레이 1 screen px `--accent` 선 (조작 표식 — occlusion clip 미적용). Cmd/Ctrl 홀드 = 전 스냅 억제, `snapToObjects` 설정 기본 ON. 임계 8 screen px (scene = 8/zoom — zoom 무관 동일 흡착 거리). live 실측 (Chrome MCP): 페이지 y=0/요소 body centerX 325.7·형제 라인 238.2 정확 커밋 / Cmd 억제 raw 커밋 / 그리드 동시 활성 시 y 객체(0)·x 그리드(2136) 축별 우선 / 정렬선 표시↔해제 왕복. G2 판정 0.56µs(10 후보)/1.80µs(50 후보) — 프레임 예산 0.011% 이하, 후보 수집 드래그당 1회. 유닛 12건. 완료 186→**187** / 미구현 13→**12** ---- 이전 업데이트: 2026-08-12 — **ADR-178 Implemented (캔버스 다중 선택 이동 — 리뷰→승격→Phase 0~4 당일 종결)**: 드래그 파이프라인을 단일 대상에서 집합으로 확장 — 요소 다중 드래그(정규화+오프셋 Set·공유 델타+batch canonical move, 히스토리 1 entry), 페이지 다중 드래그(owner pageIds+presentation activeOverrides 소집합+updatePagePositionsBatch — ADR-177 batch entry), 이동 modifier(Shift 축 고정+Alt 드래그 복제 — duplicate 파이프라인 재사용 entry 1개), body 혼합 선택 엣지 폐쇄. 페이지 다중 선택 신설 — 타이틀 shift 클릭 body 토글(cross-page). 발견·수리: batch undo 형제 순서(from index 내림차순 기록), element gesture 세션 잔류로 tryClaimPage 상시 실패(promote fallback — 단일 타이틀 드래그 간헐 실패도 해소), frame 슬롯 드롭 redo 훼손(단일 경로 사전 결함 — 후속 기록). live 실측(Chrome MCP): 요소·페이지 다중 동일 델타 이동 / Cmd+Z 1회 전체 복귀 / Shift 축 고정 y 불변 / Alt 복제 원본 잔류+undo 1회 / 60 move 연사 프리즈 0. 완료 185→**186** / 미구현 14→**13** ---- 이전 업데이트: 2026-08-12 — **ADR-177 Implemented (페이지 위치의 문서 데이터화 — 리뷰→승격→Phase 0~4 당일 종결)**: 페이지 캔버스 배치를 canonical document `pagePositions` root additive 필드로 편입 (breakpoint 별 scene px, lazy write — 이동 페이지만 기록, BC 0% 폴백). 히스토리는 `page-position` entry (batch) 로 기존 파이프라인 편입 — undo/redo/goToIndex 3 진입점 early-branch (element 노드 경로 미진입, `CanonicalHistoryNodeEvent` union 불변) + 정적 가드. `alignPagesToScreen` 은 batch 1 entry (Cmd+Z 1회 전체 복귀). 소비자: 인스펙터 Position X/Y (page body 한정) + 화살표 nudge 1px/Shift 10px (element 형제 순서는 현행 유지). live 실측 (Chrome MCP): 드래그→새로고침 배치 유지 / Cmd+Z 원위치→redo 재적용 / 정렬 1-entry 복귀 / nudge·입력 조작당 entry 1개 (카운터 18→23) / IndexedDB 문서 축 before-after 추종. 완료 184→**185** / 미구현 15→**14** ---- 이전 업데이트: 2026-08-12 — **ADR-177/178/179 신규 (Proposed — 이동 기능 gap 3분리)**: Pencil/Figma 대비 이동 기능 격차를 병렬 코드 실측(페이지 축 9항목 + 요소 축 11항목)으로 전수 조사한 결과의 ADR 화. 골격(드래그 진입점 3개 / deferred commit / drop indicator / Esc 취소 / absolute left-top 이동)은 대등 이상이나, **177 = 페이지 위치가 인메모리 뷰 상태** (`updatePagePosition` 히스토리 미기록 + persist 부재 — 새로고침 시 배치 소실 실측; ADR-176 이 의도적으로 이연한 스키마 축 → canonical additive 필드 + `page-position-set` canonical event 편입, BC 0%) / **178 = 드래그 파이프라인이 구조적 단일 대상** (`selectedElementIds[0]` / 시각 오프셋 단일 슬롯 / `pageOwner` 단수 → 오프셋 Map + batch canonical move + Shift 축 고정·Alt 복제 modifier, body 혼합 선택 엣지 폐쇄 동반) / **179 = 정렬 보조가 snap-to-grid 뿐** (객체 스냅·정렬선·등간격 0건 — 2026-07-16 감사 H1 착수 결정: publish 직전 순수 함수 보정 + 오버레이 정렬선, 페이지 축 → absolute 요소 단계 확장). 3-ADR 분리는 사용자 AskUserQuestion confirm ("3개 분리") — 세 ADR 직교(의존 없음), ADR-176 owner/presentation/commit 계약은 셋 다 승계. 미구현 12→**15** / 합계 199→**202** ---- 이전 업데이트: 2026-07-31 — **ADR-174 Implemented (Paragraph 수명 retained 전환 — 전역 LRU 폐지)**: paragraph 소유를 전역 content-키 LRU(상한 1,000 + 프레임 중 즉시 delete)에서 **텍스트 노드**로 이관 (수명=노드, 상한·퇴거 개념 소멸 — Pen 형) + deferredDisposal(flush 후 폐기). 실행 중 **선행 잠복 버그를 발견·수리** — per-call `ParagraphBuilder.Make(style, fontMgr)` 가 호출마다 새 FontCollection 을 만들고 fontVariations pushStyle 이 **paragraph 마다 variable font 인스턴스 ~5.78MB 를 복제 보유**시키던 결함 → 공유 FontCollection (`a3414a526`, 실문서 22페이지 힙 1,090→**128MB**). Phase 2 첫 적용은 이 잠복 단가와 결합해 wasm32 2GiB 상한 도달(텍스트 소실·렌더 정지)로 당일 되돌렸으나, 산수 불일치(설계 13MB ≪ 관측 +1GB)를 파고들어 진범 확정 후 재적용 — **노드 소유 설계 무죄 실증** (retained 5,336 보유 = 힙 128MB 평탄, 사용자 승인 "텍스트가 잘 보인다면 설계대로 진행해야지"). G4 A/B(LRU+수리 팔 대비): record p50/p95 동등~~우위 · 최악 프레임 총비용 동등 · 불리 경로(cold walk record max 1건 +41ms = dedup 2.8× 1회성 비용) 정직 기록. G5: 편집 즉시 반영(stale 0) / 페이지 전환 왕복 / 줌 10~~14%↔100% ×2 전 텍스트 유지 + 저줌 retained 5,336→복귀 490 (노드 사망 해제 실동작). canvas-rendering.md §3 정정(캐싱 금지는 측정 경로 한정 + 공유 FontCollection 의무) + 기준선 §8 수리 완료 갱신. 완료 181→**182** / 미구현 14→**13** ---- 이전 업데이트: 2026-07-30 — **ADR-172 / ADR-173 Deprecated (코드 전량 되돌림)**: 두 ADR 은 같은 날 Implemented 승격 후 **당일 되돌렸다** (`61a191b35` 기준점, 되돌림 커밋 본 세션). 사용자 보고 = 재래스터 후 텍스트 불특정 소실 · Page 6~~18 미표시 · **성능 개선 체감 0**. **ADR-173 Phase 1 이 설계 실수** — 컬링 반경 200→512 는 blit 적중률을 위해 래스터 면적을 약 2배로 늘린 **거래**인데 정합(단일 소스화)으로 판정했고, 검증 기록의 `layout publish 14→17 (×1.21 예측 일치)` 를 **비용이 아니라 이득**으로 읽었다. 직접 귀결로 walk 당 가시 텍스트가 1,416 개가 되어 paragraph 캐시 상한(1,000)을 넘겨 프레임마다 스래싱 → delete 된 paragraph 의 WASM 힙 주소 재사용으로 CanvasKit 내부 텍스트 blob 캐시가 stale 히트 → 글리프만 조용히 소실. **ADR-172 는 측정 설계 결함** — G1~~G5 를 전부 통과했으나 팬 프레임 + 가시 집합 불변(캐싱에 가장 유리) + 합성 벤치 문서(`bench-*` 필러 5,000개)만 쟀고, 실사용 경로(새 영역 스크롤 / 브레이크포인트 전환 / 편집)와 **프레임 총비용**은 재지 않았다 — 작업량 지표 count=0 이어도 총비용은 안 줄 수 있다. 두 문서는 **음성 결과 기록**으로 보존 (재시도 선결 조건은 각 본문 §되돌림 기록). 완료 카운트 무변동(Deprecated 도 완료 구분에 포함) — 완료 181 / 미구현 13 ---- 이전 업데이트: 2026-07-30 — **ADR-172 Implemented (Phase 0~5 완결)**: 팬 경로 파생 비용 제거. Phase 5 검증으로 **G1~G5 전부 통과** — (a) 정적 5항목: `LayoutPublisherInput` 카메라 필드 0건(재도입 금지 주석만 잔존) · `useLayoutPublisher` 세 키 전부 `useMemo` · `commandChildrenMap` 이 커맨드 스트림과 동일 키(별도 키 0건) · `scene`/`skia`/`renderers`/`hooks` 48 파일 444 PASS. (b) **G4 live 8 경로** (5,046 요소 문서): 브레이크포인트 3종(body 390x844 → 1920x1080 → 768x1024 → 복귀, 자식 폭 350→1880→728→350) · undo/redo 키보드 왕복(layoutMap 200↔350) · 프레임 편집 진입(frame 3요소 3/3 발행) + 편집(slot 60→140, 형제 724@100→644@180) + undo 원복. 콘솔 에러 0 · 문서 원상복구. **G4 는 G2 와 반대 방향 단언** — 세 경로 모두 재발행이 정상이라 지표가 `layout-key` count 의 증가분이고, memo 가 삼키면 조용한 무반영(R1 실패 양식)으로 나타난다. (c) **스케일 회귀 테스트 신설** (`scene/panFrameScale.test.ts`, 11 케이스): 벽시계가 아니라 **작업량**을 센다 — 요소를 Proxy 로 감싸 프로퍼티 접근 횟수를 세고 팬 60프레임에서 **0** 임을 N=1,000/5,000 두 규모에서 단언. 0 은 요소 수와 무관한 유일한 값이라 두 규모가 같은 값을 낸다. 계측이 죽어 0 이 나오는 경우와 구분하려 `createPageLayoutSignature`(요소 수 비례 작업) 대조군을 같이 두고, 민감도 실측으로 Phase 3 되돌림 시 접근 **1,921,920** 을 확인했다. 완료 180→181 / 미구현 14→13 ---- 이전 업데이트: 2026-07-30 — **ADR-173 Implemented (Phase 0~5 완결)**: 제스처 중 재래스터 이연. freeze 게이트(카메라 유발 가시 집합 갱신을 `SceneStructureCore` identity 판정으로 제스처 종료까지 이연 — 격상 지점 5곳을 한 게이트로 흡수, R5/R6 소멸) + 컬링 반경·캐시 패딩 단일 소스(512, `renderCoverage.ts`) + store 변경 debounce 200ms 제스처 신호. 팬 A/B: 재래스터 14→2(사유 coverage-refresh) · 드롭 10→0 · max 1130→16.1ms. G3 잔여(줌 비용 축)는 사용자 결정으로 새 ADR 분리 없이 **Phase 5 로 흡수** — 재래스터 1회 분해 실측(record walk 46.8ms ≫ flush 6.4ms)으로 대안 B 성능 H 의 전제 소멸 확인 후 **content Picture replay** 채택(scene 좌표 SkPicture 1회 기록 → 카메라 유발 재래스터는 native drawPicture, 콘텐츠 변경은 walk 직행 + Picture 폐기라 편집 비용 무변). 구현 중 node Picture 캐시 수명 결합 WASM OOB 크래시 격리·차단(`runWithNodePictureCacheSuspended` — content 기록 자기완결). 줌 오실레이션 드롭 26/32→0 · 프레임 갭 max 21ms(=rAF 주기) · picture replay 22/30. G1~~G5 전부 통과. 완료 179→180 / 미구현 15→14 ---- 이전 업데이트: 2026-07-30 — **ADR-173 신규 (Proposed)**: 제스처 중 재래스터 이연 — 컬링 기준면 정합과 기하 무효화. ADR-172 §G5 종결 실측(5,046 요소 갈래 B — 재래스터 35회/60프레임 × 65.1ms · 드롭 70%)의 직접 후속으로, 사용자 체감 보고("줌 in/out 끊김, 이동 프레임 드랍")를 해소한다. 원인 사슬 3개 전부 코드 특정 — ① 컬링 반경 200px ≠ 캐시 패딩 512px (패딩 바깥 312px 가 빈 채 래스터 → blit 로 못 때움) ② 무효화가 기하 조건이 아니라 집합 사건 (zoom 0.176 에서 페이지 경계가 화면 ~~79px 간격 — coverage 512px 기준 대비 ~~6.5배 빈도) ③ 실행 시점이 제스처 한복판 (Pen v1.2.1 은 종료 후 200ms debounce). **핵심 발견 — 하류는 이미 Pen 모델**: `SkiaRenderer.classify()` 가 camera-only blit / zoom×3 / coverage-refresh / 200ms cleanup 을 전부 보유 (주석 "Pencil 모델") — 상류(React 축) 가시 집합 사건이 `invalidateContent()` 로 강제 격상시키는 것만 문제라 신규 캐시 없이 **무효화 정책 정합**만으로 성립. 대안 A(기준면 정합 + 카메라/콘텐츠 사유 분리 + 제스처 이연 — HIGH+ 0) 채택, B(비용 절감만 — 40% 줄여도 39ms > 8.33ms 예산)/C(반경 정합 단독 — 집합 사건 빈도는 반경과 무관)/D(현상 유지) 기각. R1(HIGH — 편집 무효화 즉시성, 축 분리 + G2 로 관리). 제스처 종료 1회 재래스터(65ms 급) 잔존 시 비용 축(content Picture 캐시 + 모션 중 makeImageSnapshot 생략)은 후속 판정. 미구현/진행 14→15 / 합계 196→197 ---- 이전 업데이트: 2026-07-30 — **ADR-172 Phase 4 완료 + G5 종결(20배 규모 실증)**: 팬 경로 파생 비용 제거의 축 ① 4지점이 전부 반영된 뒤, 실문서를 **246 → 5,046 요소(20.5배, 19페이지 × 250)** 로 확장해 end-to-end 재측정했다. **가시 페이지 집합 불변 팬** — 파생 3축 count **0** · commandStream hit **100%** · 16.7ms 초과 드롭 **0** · 프레임 간격 max 9.3ms(246 요소 때 9.4ms와 동일) → **Hard Constraint 1("팬 프레임당 파생 비용이 요소 수에 비례하지 않는다") 실증**. Phase 0 이 이 규모에서 추정한 팬당 약 35ms 가 실측 0 이 됐다. 계측은 `PERF_LABEL` 라벨 3종(`render.derived.{layout-key,scene,children-map}`)으로 상설화 — **카운터는 신설하지 않았다**(`PerfStats.count` 가 이미 호출 횟수를 낸다). `children-map` 은 **횟수 전용** 라벨(실사용 규모 조립 0.006ms 는 `performance.now()` 양자화 0.1ms 아래라 duration 으로 hit/miss 판별 불가 — A/B 실측 mean 0.03 vs 0.02). **부수 발견 — 축 ③ 이연 사유가 실측으로 반증**: 가시 집합이 **바뀌는** 팬은 60프레임 중 재래스터 **35회 · 1회 65.1ms(21× 스케일) · 드롭 70%**, `layout-key` 15ms 가 같은 프레임에 겹친다. 원인은 `SkiaCanvas.tsx:267` 의 `useEffect([rendererInput])` → 가시 페이지가 드나들 때마다 커맨드 스트림 캐시가 `forced` 무효화(miss 34회 전부 forced). 범위 경계표의 "③은 재래스터 시에만 발생하고 빈도가 낮다"는 **가시 집합 불변 팬에서만 참** — 미포함 판정은 유지하되 후속 판정의 출발점이 달라진다. **R4(hidden 탭 제약) 성립 안 함** — 탭이 `visible` 이고 rAF 가 120Hz 로 동작했다(이전 세션 제약의 무검증 승계). 프레임 예산은 16.7ms 가 아니라 **8.33ms**. G1·G2·G3·G5 통과 / G4 + 6-1 정적 + 6-3 CI 테스트 잔여. 측정용 요소 4,800개는 문서에 유지(후속 재측정 재사용) ---- 이전 업데이트: 2026-07-29 — **ADR-172 Accepted + Phase 0·1·3 완료**: 팬 경로 파생 비용 제거. 카메라 이동이 rAF 당 1회 리렌더를 유발하고 **요소 수 비례 파생 재구축 4건(React 축 3 + Skia 축 1)**이 프레임마다 실행됨을 실측 — P-1 `layoutInputKey` 가 **useMemo 없이 훅 본문**에서 요소당 키 73+43 문자열을 조립(N=9,728 에서 **63.1ms · 12.8MB 문자열**, useEffect deps 비교에만 사용) · P-2 `sceneStructureSnapshot` 카메라 deps(2.1~~3.9ms) · P-3 `new Map(elementById)` 방어적 복사(0.4ms). 합계 **980 노드 6.4ms(예산 38%) / 9,728 노드 66ms(약 15fps)** — 단 **현 실사용 62 노드는 0.4ms 로 무해**(규모 의존 결함) · P-4 `commandChildrenMap` 재구축(Skia 축 — blit 프레임에도 매 rAF, 현 규모는 JS 조립 0.07~~0.13ms/frame 실측 무해 — 대규모 N 스케일링만 미측정). **핵심 실측** — `LayoutPublisherInput.panOffset`/`.zoom` 은 선언만 되고 소비 **0건**이라 P-3 는 순수 삭제. 대조군 Pen v1.2.1 은 같은 구간 **0ms**(`scenegraph.updateLayout()` 이 `redrawContentIfNeeded()` 안에만 있어 팬 중 미실행 + 파생 계층 0개, 씬 그래프 직접 순회). 대안 B(카메라 React 이탈 — 기술 HIGH, 좌표 변환·패널·히트테스트 등 정당한 소비자 다수)/C(시그니처 폐기 → mutation dirty 집합 — 기술+마이그레이션 HIGH, layout-engine 5-심볼 2계층 체인 결합)/D(현상 유지 — 성능 HIGH, 비용이 규모에 선형) 기각, **A(국소 수정 4종: dead 필드 제거 → 메모이제이션 → 카메라 축 분리 → `commandChildrenMap` 커맨드 스트림 5중 키 재사용)** 채택 (HIGH+ 0). **Phase 1 → 2 순서가 강제** — identity 안정화 없이 memo 하면 매번 miss. R1(HIGH — `addElement` 2-commit publish trigger 보존, deps 를 `layoutVersion` 단독으로 좁히면 신규 요소 투명/미등록)~~R7 / G1~~G5. **범위 경계** — Pen 스케일 무관성 4축 중 ①(카메라 이동 중 파생 재구축 0)만 대상, ②편집 dirty·③서브트리 컬링·④파생 계층은 이연·미포함(사유 명시). 측정 한계 명시: MCP 탭 hidden 제약으로 end-to-end 프레임 미검증(함수 비용 × 코드 확정 빈도). 편집 경로는 이연(design §7). 미구현·진행 13→14 / 합계 195→196. design breakdown `design/172-pan-path-derived-cost-breakdown.md` ---- 이전 업데이트: 2026-07-28 — **ADR-171 신규 (Proposed)**: catalog 레이아웃 값의 소비자 비대칭 해소. ADR-142 가 D3 SSOT 를 catalog 로 재정의했으나 그 값이 **두 소비자에 비대칭 도달** — 실측 4종: ① 생성 CSS 는 DOM 에 가고 엔진은 미도달 **21종**(MenuItem 라이브 `390×96` vs CSS 실효 `height:32·inline-flex·pad 4/12·gap 8`) ② 그중 **9종은 생성 CSS root ≠ 실효 computed**(수동 CSS override — Slider `position:absolute→static`(실효 `display:grid`), Pagination `justify:center→space-between`) → **root 값을 그대로 엔진에 실으면 9종이 틀린 값을 받는다** ③ 생성 CSS **94개 중 62개만 `index.css` import**(layout 값 보유 30종은 DOM 도 미도달 — 현재 시각은 factory 인라인이 생성) ④ catalog 전달 경로 **3갈래**(A top-level `containerStyles` 24 · B `structure.composition` 게이트 25 · `implicitStyles` 수기 배선 18). **엔진 결함 없음 실측** — MenuItem 에 catalog 8키 주입만으로 `280×32`, 자식 x=`12/44/121/199` CSS 값 정확 재현 → 전달만 끊김. 검증 오라클도 부재(parity 918 전부 generic `box` — catalog 전달 축 fixture **0건**). 대안 A(경로 B 게이트 제거 단독 — 기술 HIGH, 9종에 틀린 값)/C(수기 배선 확대 — 유지보수 HIGH, SSOT 사본 40종)/D(엔진 CSS 해석기 — CRITICAL 1+HIGH 3) 기각, **B(실효값 정합화 → 전달 일원화 → 인라인 제거, 오라클 선행)** 채택 (HIGH+ 0). **fixture 를 factory 인라인 제거 앞에 두는 순서가 결정의 핵심** — 뒤면 인라인이 결과를 가려 전부 GREEN 으로 통과한다. ADR-912 Phase 3-A-3b 이연분 계승(보류 사유 유효 → 선행 조건을 채워서 넘음), fork 4질문 lock-in 은 design §1. Phase 0~~6 / R1~~R6(HIGH 0) / G1~~G5. 미구현·진행 12→13 / 합계 194→195. design breakdown `design/171-catalog-layout-delivery-unification-breakdown.md` ---- 이전 업데이트: 2026-07-28 — **ADR-170 Accepted→Implemented (엔진 기본 축 전수 정합 격자 — Phase 0~3 완결)**: display × width × height × min/max × leaf 종류 × 부모 컨텍스트 **직교 격자 2,702 조합** 도입, 발산 **727 (26.9%) → 0** (9군집 wave 1~~7, 이연 0건 — G3 자동 충족). 격자 3 (중첩 전파) 은 도입 시점부터 전건 정합 — 발산은 전부 "한 노드가 자기 크기를 정하는 단계" 에 있었다. 주요 수정: 인라인 축 used-size clamp 를 dispatch 전으로(A 339) / 컨테이너 `min·max·fit-content` 폭을 `measure_intrinsic_width` 로 해소(B 157) / flex 3.5 재-solve 의 `%` 누수 차단(C 108, CSS §10.5) / 단독 `fr` = `minmax(auto, fr)` + §12.7.1 freeze-restart(D 29) / 커널 `cross_definite` 통일(E 16) / aspect 를 clamp 뒤·stretch 폭에서 파생 + §5.2.2 content 하한(F·G 10) / 트랙 기여 margin-box(H 45) / TS 선해석 제거(I 23). **부수 성과** — grid 재진입 트랙 freeze 가 §12.7.1 base 부재의 우회였음이 확인되어 제거, 구 잔존 "`%` 트랙 내부 배분" 이 함께 해소. G4 live 통과 (신규 빈 페이지 — `Width: Fit` 390→31 / `Direction: row` 62, 새로고침 후 동형). 검증: parity 32파일 918 PASS / cargo 344 / builder 유닛 3017 / 벤치 동일-머신 A/B 회귀 0 (grow −10%·depth1 −16% 개선). layout-engine.md 신규 절 4 + 사각 목록 이관. 완료 178→179 / 미구현 13→12. ---- 이전 업데이트: 2026-07-28 — **ADR-170 Proposed→Accepted (리뷰 승인 round 1)**: reviews/170.md round 1 이슈 3건(MED 1 — Phase 2 회귀 목록에 엔진 마이크로벤치 부재 / LOW 2 — parity 파일 수 30→29 실측 정정, HC3 상한 절대 수치 미고정) 전건 라운드 내 fixed → HIGH/CRITICAL 0, 전제 확정 종결 계약 성립. 구조 7/7 PASS · 코드 정합 8건 VERIFIED (flexSweep 1152=576+576 `flexSweep.browser.test.ts:14` / `INDEFINITE_MAIN_CASES` `crossAxisOverflow.browser.test.ts:280` / harness 4심볼+`domAtoms` 스칼라 / `tree.rs:92` `INDEFINITE_AVAIL` / `[잔존]` 스냅샷 패턴 8파일 / vitest.browser.config.ts / ADR-164 G3 벤치 실존). 미구현·진행 범주 내 이동, 카운트 13/194 불변 (ADR-157/158/164/165 선례). ---- 이전 업데이트: **ADR-170 신규 (Proposed)**: 엔진 기본 축 전수 정합 격자 — display×size Chrome 오라클 sweep. 반응형 발견 사이클(라이브 증상→역추적→좁은 fixture, 30일 engine 34+layout 19 fix — 종결 조건 부재)과 components 페이지 공통 컴포넌트 테스트 수준(라이브 증상 오라클 불가, memory `project-components-page-origins-are-test-level`) 2축 분리의 **1단계(엔진 축)**. flexSweep(1152 조합, 정렬 결함 3계열 일괄 적발) 방식을 기본 축으로 확장 — 부분 격자 3종(~~1,650 케이스): 컨테이너 자기 크기(display 5종 × width 6종 × height 3종 × min/max × definite·shrink-to-fit 부모) / 자식 크기(width·height·margin·min/max) / 중첩 1단 전파. **발견-수정 분리**: Phase 1 은 엔진 수정 0(발산은 known-divergence 스냅샷으로 잠가 상시 green) → Phase 2 군집별 수정 wave(커밋 1 + 민감도). 기각: 현행 반응형 유지(유지보수 HIGH — 종결 조건 부재)/WPT 이식(기술+마이그레이션 HIGH — 어댑터·하니스 이질)/property-based fuzz(커버리지 설명력 부재 — 종결 증명 목적 불일치). R1 HIGH = "격자 green 과신"(flexSweep 이 미결정 main 을 1152 전부 green 통과시킨 사각 실증) → 사각 목록 Phase 0 freeze + layout-engine.md 이관(G1). 후속 "공통 컴포넌트 완성형 재구축" ADR 의 착수 전제. 미구현/진행 12→13 / 합계 193→194. design breakdown `design/170-engine-basic-axis-conformance-sweep-breakdown.md` ---- 이전 업데이트: **ADR-168 Accepted→Implemented (Frame Preset 반응형 재구성 — execute-adr Phase 0~5 완결)**: 프리셋 9개 중 **6개가 mobile(390px)에서 파손** — 사이드바 콘텐츠 140px / Holy Grail·대시보드(위젯)은 고정폭 합이 뷰포트 초과(400·480 > 390) / 대시보드 콘텐츠 150px, 정상은 flex column 3개뿐. 원인은 `containerStyle` 단일 값(breakpoint 개념 부재) + `usePresetApply` 가 `node.responsive` 미기록. **선행 ADR 전제 개정**: ADR-154 개정 1 의 "eligible ≡ Style 패널 편집 키" 는 _write 주체가 Style 패널 단일_ 이라는 조건부 전제였고, 프리셋이 두 번째 write 주체가 되면서 "편집 UI 유무" 와 "BP 별 가변 필요" 가 분리 → `RESPONSIVE_ELIGIBLE_STYLE_PROPS` 를 `SECTION_EDITABLE`(32키) ∪ `PRESET_AUTHORED`(grid 7키 — `gridArea` shorthand 는 emit source order 충돌로 제외)로 2분할, 드리프트 가드는 단언 2개로 분리해 보호 강도 유지. **착수 전 인프라 실측 8건**(BP 전환 캐시 무효화 `useLayoutPublisher:140` / `display` 변경 full rebuild `fullTreeLayout:2429` / canonical `responsive` 보존 `canonicalMutations:723` / ResponsiveSection picker 가 eligible 전수 미순회 → grid 키 UI 미노출) → 대안 A 4축 전부 LOW. **패널 결함 7건 동시 실측**: 썸네일 좌표 이중 진실(BP 도입 시 9→27벌) · 원시 토큰 15곳으로 **다크모드 미추종** · 카테고리 하드코딩 크래시원 · 아이콘 중복 · dead CSS. 레퍼런스(M3 canonical / Apple HIG size class / Wroblewski 5패턴 / Framer)는 "좁은 폭에서 사이드바를 줄이지 않고 교체" 로 수렴 — 카탈로그 9→10(list-detail·feed 신규, complex-3col 흡수). 기각: 중첩 flex 전면 재작성(슬롯 트리 평면→중첩, 유지보수 HIGH) / 반응형 별도 시스템(문제 미해결) / 렌더 시점 조회(publish `@media` 미생성 — HC5 위반). **구현 결과 (Phase 0~5, 21 파일)**: 카탈로그 10개 × 3 BP = **30 조합 live 실측 전수 통과** (고정폭 합 초과 0건 / 콘텐츠 슬롯 0 크기 0건) — 목록-상세 list 320→260→전폭스택, Holy Grail 200·1fr·200 → 160·1fr·160 → 5단 세로스택, 대시보드(위젯) tablet 에서 widgets 가 하단 전폭 748×60 으로 실제 이동(R8/G8 계약 확증). 멱등(G2) 은 A→B→A 스냅샷 문자열 동일 + grid 잔여키 0 으로 3회 확증. publish CSS 는 `@media` 조건 정확 + **grid line 4키 전부 unitless**(R7 — `px` 0건), tablet DOM 폭 260/468 = 엔진 bounds 동일. 썸네일은 수동 `previewAreas` 10벌을 폐지하고 `derivePreviewAreas(preset, bp)` 파생으로 전환(기준 폭 = **캔버스 프레임 1920**, 미디어 쿼리 경계 1280 아님 — `canvasBreakpoints.ts` SSOT 신설로 기존 2벌 복제까지 흡수), 격자 슬롯은 내부 카드 셀까지 그려 feed 의 4→2→1 열 변화가 썸네일에 드러난다. **구현 중 선행 결함 2건 노출·수정**: ① 슬롯 `responsive` 가 canonical 로 미이관(`canonicalMutations` slot 분기 early return — ADR-154 시절 gap, 슬롯 override 첫 writer 가 생겨 드러남) ② `responsive`-only write 가 `layoutVersion` 미증가로 preview `@media` 가 새로고침 전까지 stale(`inspectorActions` 에만 있던 처리를 `updateElement` 일반 경로로 승격). **사용자 지적 반영**: 패널 안 BP 세그먼트는 헤더 토글과 중복이라 철회하고 썸네일이 헤더를 추종. 잔존: props 없는 write 의 history 미기록 → undo 시 body `responsive` 미복원. 완료 175→176 / 미구현·진행 14→13 / 합계 192 유지 ---- 이전 업데이트: **ADR-166 Accepted→Implemented (그림자 토큰 theme-aware 승격 + 값 언어 TokenRef 통일 + 스케일 Spectrum 재정의 — execute-adr Phase 0~5 단일 세션 완결)**: 그림자를 D3 SSOT 단일 채널(catalog `containerStyles.boxShadow` = `{shadow.*}` TokenRef)로 수렴시키고 **파서 수정 0** 으로 Skia 발산 3결함을 동시 해소 — ① `resolveToken` 의 `shadow` 카테고리를 `color` 와 동형 theme 분기(flat map → light/dark 이원화) ② `emitContainerStyles` 토큰 해석 경유(구: 원문 emit → CSS 에 리터럴 `{shadow.md}` 가 박혀 선언 무효) ③ `resolveEffectiveBoxShadow` 신설로 Skia 가 catalog elevation 을 theme-aware 소비(`resolveEffectiveOverflow` 동형). **scope 확장(사용자 결정)**: 외부 레퍼런스 원본 실측 대조에서 출처 혼재(이름=Tailwind / overlay 값=Adobe 기하) 확인 → D3 스케일을 **Spectrum 2 역할 토큰 값**으로 재정의(`sm`←emphasized / `md`←elevated / `lg`←dragged, 이름은 크기 축 유지), **`xl`·`focus-ring` 제거로 3단계**, dark = 전 레이어 alpha ×3(구 3~~5배 불균일 정규화). **실측 정정 2건**(둘 다 설계 예측을 반증): (a) `sm` 소비처는 `none` 다수 예상이었으나 `--bg-overlay`≡`--bg-inset` 이라 칩이 소실 → 8건 전부 `sm` 유지(코드 변경 0) (b) `popover_shadow`/`dialog_shadow` 는 **캔버스에 닿은 적이 없었다** — `target:"bg"` shadow 가 bg 추출 시 orphan 사본에 push 되어 버려짐(border 는 write-through 분기 존재, shadow 는 부재) → Phase 4 는 이중 그리기 해소가 아니라 **죽은 코드 제거(시각 변화 0)**, 착수 시점 overlay 캔버스 그림자는 Popover 포함 전부 공백이었다. 동반 수정 3건: 패널 preset 의 TokenRef 미해석 / `Popover.css` filled variant 명시도 override / `StoreRenderBridge` spec 폴백의 `theme` 누락. 검증: **cross-check 8조합 전수 통과**(Preview probe computed ↔ Skia effects — light·dark 양쪽 Popover=md / Tooltip=sm / Modal=lg / Dialog=양쪽 모두 없음, σ=blur/2.355 변환까지 일치, 테마 전환 리로드 불요) + 가드 4파일(catalog 값 언어 키-이름 깊이 탐색 · **CSS↔토큰 수치 대칭 — 서로 참조하지 않는 손-유지 사본 2벌의 조용한 발산 차단** · generator 경유 source-order · `resolveToken` theme 분기) + specs 662 / shared 749 PASS + type-check PASS. 범위 밖: 파서 2벌 통합 · `staticSelectors` `var(--shadow-*)` 8건 · **`specShapeConverter` 의 `target:"bg"` shadow 삼킴**(재개 조건 = spec/primitive shadow shape 신규 등장) · `App.css` 이름 충돌. 완료 173→174 / 미구현·진행 14→13 / 합계 190 유지. 커밋 `2491fed39`(P2)/`40435b6ff`·`dbece189a`(P3)/`a1f00dd15`(P4)/`c7bdb13cc`(P5)/본 커밋(종결) ---- 이전 업데이트: **ADR-163 Accepted→Implemented (빌더 패널 표준 구조화 — execute-adr Phase 1~4-c 단일 세션 완결)**: panel-system.css 의 영구 무매칭 dead 블록(`.section` 안에 `.panel-wrapper` 중첩 = 조상-자손 역순) 제거로 "쓰여 있으나 적용된 적 없는 CSS" 간극을 소멸시키고, 표준을 코드(panel-system.css top-level) + 규칙(`.claude/rules/panel-structure.md`) 이중 정본으로 실체화. 패널 6종 root `.panel` 병기(Chrome computed before==after, diff 0) / 예약 prefix 정본 회수(`.section-divider` panel-system 승격 · `panel-tabs`·`panel-selection`·`section-tab*`·`section-header*` → 도메인 접두 rename · `tab-*` 8종 70곳 → `editor-*`) / 인스펙터 3열 grid 템플릿 9회 재선언 → `--inspector-row-columns` 토큰 1개(A방식, 사용자 confirm) / TagEditor `div.properties-aria`+`legend` invalid HTML → `fieldset` / Tailwind 인라인 7파일 제거(패널 영역 grep 0 도달). 재발 차단은 정적 가드 2개 — `panel-system.static.test.ts`(dead 중첩) + `reservedPrefix.static.test.ts`(예약 prefix base 정의, negative control 확증). **실측 정정 5건**(전부 §0 census miscount, adr-writing.md M3 로 각 phase 안 흡수): `panel-tabs` 4중→단일 정의 / `.iconButton` 5중→base 0 + 정당한 context override 5 / `.empty-state` 2중→`EmptyState` 컴포넌트 단일 소스 / settings=대시보드(scope 밖)·monitor=dev tool 예외 / row 래퍼 5종→8개+pattern-A. 그 결과 Consequences 의 "중복 정의 통합" 은 실체가 작았고 실제 산출은 **예약 prefix 회수 + 토큰 single-source + 정적 가드**. 검증: G4 live(ItemsManager Add 클릭 exercise / datatable 탭 전환 `.active` 토글 / Chrome computed diff 0) + type-check + 정적 가드 4 tests. 후속 이관: `.control-button` 정의 부재(18곳 중 live 5곳이 순수 `<button>` 과 계산값 동일), `properties/editors` dead chain(배럴 소비처 0). 완료 172→173 / 미구현·진행 14→13 / 합계 189 유지. 커밋 `8c69fb544`(4-c-1)/`d697e5fee`(4-c-2)/`a6ba2a8e3`(4-c-3)/본 커밋(종결) ---- 이전 업데이트: **ADR-165 Accepted→Implemented (레이아웃 intrinsic sizing 측정 계약 — execute-adr Phase 0~3 단일 세션 완결)**: min/max-content 스칼라 2종(contentMinWidth=최장 단어/contentMaxWidth=단일줄, 기존 Canvas 2D 측정 재사용)을 NodeStyle(49→51)로 공급하고 엔진이 CSS-SIZING-3 §5 fit-content 공식 + §4.5 floor 정확 min-content 를 소유(`tree.rs::resolve_leaf_intrinsic_width` + flex off 19, `FLEX_FIELD_COUNT` 20 — dormant MIN/MAX_CONTENT 센티널 소비 배선). TEXT_LEAF 폭·minWidth 주입 제거(구 상한 근사 채널 소멸 — R1 본체)가 노출한 잠복 발산 2건 동반 정정(명시 width:auto 스칼라 미공급 + **Label CSS base width:fit-content 채널 부재** → implicitStyles B22 역방향 선주입 신설). Phase 2 = Step 4.5 를 "폭 확정 후 높이 1회 재측정" 계약으로 축소(스칼라 기반 재줄바꿈 불가능 skip — 트리거 25/47→23/47, 잔여는 % 추정 기저 오차로 무해·이연 명문화). grid 조건부 = 사용자 confirm **의도적 이연**(intrinsic track 실사용 0건 — 재개 조건 breakdown §3). Phase 3 = layout-engine.md §TS 잔존 계약 표 재작성(minWidth 채널 → 스칼라 계약, 2-pass → height-for-width 축소 계약) + canvas-rendering.md §3 스칼라 경로 + ADR-164 후속 체인 ① 완결 기록. 검증: parity 100(기존 90 회귀 0 + 신규 10 Chrome diff 0) / cargo 321 / layout 유닛 299 / bench 회귀 0 + S4·S5 신규 기준치 / G4 live(fresh reload 콘솔 0 + layout map 배치 불변 + CSS↔Skia 대칭). 완료 171→172 / 미구현·진행 15→14 / 합계 189 유지. 커밋 `54c358741`(P0)/`15ca9c429`(P1)/`7ef247fc2`(P2)/Phase 3 본 커밋 ---- 이전 업데이트: **ADR-165 Proposed→Accepted (리뷰 승인 round 1, execute-adr 착수)**: reviews/165.md round 1 이슈 2건(MED 1·LOW 1) 전건 fixed(라운드 내 정정 `e8037fda0`) → HIGH/CRITICAL 0, 전제 확정 종결 계약 성립. execute-adr Phase 0(인벤토리 freeze) 착수 — Phase 1 은 R1·R2 HIGH 매핑으로 사용자 surface 대상. 미구현·진행 범주 내 이동, 카운트 15/189 불변 (ADR-157/158/164 선례). ---- 이전 업데이트: **ADR-165 신규 (Proposed)**: 레이아웃 intrinsic sizing 측정 계약 — ADR-164 Consequences 후속 체인 ① (사용자 요청, fork 4질문 breakdown §1 lock-in). 폭 축 intrinsic 은 스칼라 2종으로 명세상 완결된다는 성질 이용 — min-content(최장 단어)/max-content(단일줄) 정확 측정 2회를 프로토콜 공급하고 엔진이 CSS-SIZING-3 §5 fit-content 공식 + §4.5 floor 정확 하한 소유(dormant 센티널 MIN/MAX_CONTENT 파싱-미소비 gap 해소, `style.rs:26~30` vs `tree.rs` 소비 0건 실측). 측정 주체는 TS 불변(CanvasKit oracle — ADR-164 HC2 승계), height-for-width 재줄바꿈은 2-pass 를 "폭 확정 후 높이 1회 재측정" 계약으로 축소 잔존. 대안 A(재진입 measure callback — 이중 WASM 경계, HIGH 3축)/B(측정 테이블 — 닭-달걀 미해소) 기각, C(스칼라 2종 + 점진, HIGH 0) 채택. R1(재줄바꿈 결과 변화)·R2(공급·소비·축소 phase 불일치) HIGH / G1~~G5. 저장 스키마 무변경(BC 0%). **Phase 실행은 사용자 승인 후 시작**. 미구현/진행 14→15 / 합계 188→189. design breakdown `design/165-intrinsic-sizing-measure-contract-breakdown.md` ---- 이전 업데이트: **ADR-164 Accepted→Implemented (레이아웃 TS 보정 레이어의 엔진 흡수 — execute-adr Phase 0~3)**: CSS-FLEXBOX-1 §4.5 automatic minimum size 를 engine 에 흡수 — `flex.rs` content-based minimum floor(`FLEX_FIELD_COUNT` 18→19, off 18 주축 overflow; width-auto item 한정 `content_main` + max clamp) + `fullTreeLayout.ts` Step 5.7(부모-overflow flexShrink:0 전면 주입) 같은 phase 제거(R2 이중 적용/dormant 창 차단). **G2 재정의(사용자 confirm)**: `utils.ts` minWidth 동시 주입은 보정이 아니라 **leaf content 제안값 전달 채널**로 §6 잔존 계약 편입(엔진은 텍스트 측정 부재로 leaf content 무지 — CanvasKit oracle 불변). absolute 잔여 2건(containing block 조상 체인·fixed viewport)은 실사용 0건 실측 → 의도적 미지원 명문화 종결(tree.rs doc + layout-engine.md 신설 절). Phase 3 = `layout-engine.md` §4.5 엔진 소속 절 교체 + **§TS 잔존 계약 신설**(재침식 차단) + `canvas-rendering.md` 금지 패턴 갱신 + ADR-916 후속 체인 기록. 검증: cargo 316(floor 유닛 7) / parity 90/90(autoMin fixture 8케이스×engine·pipeline 2 leg — Chrome 실측 diff 0) / layout 유닛 299 / bench 회귀 0 / live G4(fresh reload 콘솔 0 + CSS↔Skia 대칭). 완료 170→171 / 미구현·진행 15→14 / 합계 188 유지. 커밋 `c63025228`(P0)/`388b0d6f7`·`01f1c697c`·`923e4a8be`(P1 — 코드 본체는 병렬 세션 커밋 `3045fd979` 동승, ADR 진행 로그가 정본 추적)/`9096b0e42`(P2)/Phase 3 본 세션. ---- 이전 업데이트: **ADR-164 Proposed→Accepted (리뷰 승인 round 1, execute-adr 착수)**: reviews/164.md round 1 이슈 2건(LOW 2) 전건 fixed(라운드 내 breakdown 정정 `662d9395b`) → HIGH/CRITICAL 0, 전제 확정 종결 계약 성립 → Accepted 승격(미구현·진행 범주 내 이동, 카운트 15/188 불변 — ADR-157/158 선례와 동일). execute-adr 로 Phase 0(인벤토리 freeze)부터 순차 실행 시작. ---- 이전 업데이트: **ADR-164 신규 (Proposed)**: 레이아웃 TS 보정 레이어의 엔진 흡수 — CSS-FLEXBOX-1 §4.5 automatic minimum size(content-based minimum floor, definite 입력 재귀 한정 — CanvasKit 측정 oracle 불변)를 engine 에 구현하고 **같은 phase 에서** TS 보정 2곳(`fullTreeLayout.ts` Step 5.7 부모-overflow flexShrink:0 강제 / `utils.ts` enrichWithIntrinsicSize minWidth 동시 주입) 제거. position:absolute 잔여 2건(containing block 조상 체인·fixed viewport)은 Phase 0 실사용 실측 조건부(0건이면 의도적 미지원 명문화 종결). TS 잔존 계약(측정 주입/implicitStyles catalog 의미론/2-pass/f32 ceil/layoutCache) 규칙화로 경계 재침식 차단. intrinsic sizing(①, measure 계약 재설계)은 후속 ADR 분리 — 대안 B 기각(기술/성능/마이그레이션 HIGH 3축, reviews/912 16라운드 전례). 검증 = ADR-156 Chrome 차등 oracle 재사용 + raw style 직행 fixture(dual-run diff 0 의 상류 보정 blind 회피). R1(shrink 결과 변화)·R2(이중 적용/dormant) HIGH / G1~~G5. 미구현/진행 14→15 / 합계 187→188. design breakdown `design/164-engine-ts-compensation-absorption-breakdown.md` ---- 이전 업데이트: **ADR-159 Accepted→Implemented (Collection 필드 템플릿 바인딩 — execute-adr Phase 0~6)**: slot 텍스트 `{field}` 보간(다중 필드+literal+이스케이프, 미지 필드 빈 문자열, G3 BC fallback)을 shared 단일 resolver(`fieldTemplate.ts`)로 Skia projection ↔ DOM 렌더 양쪽 배선(G2 grep 0건 — P3 에서 선재 ad-hoc 파서 교체 포함) + 오소링 필드 피커(`PropertyFieldTemplateInput` + reusable master 소비자 역추적, live 경로 GenericFieldRenderer) + 데이터 소스 dataTable 단일화(P4b — 신규 기록 고정, 구소스 read 호환) + P5 문법 B(경로 `{a.b.c}`/`{arr[0].x}` + 포맷 `{d\|date}`/`{d\|number}` registry 확장 지점 + array/object Table 셀 placeholder: array=TagGroup 칩, object=휴리스틱 label — Select/Toggle 은 BindingNode 확장 지점 이연). **P4c residual(사용자 확정)**: api/variable/route 물리 제거는 G4(Cloud 저장 문서 전수 실측 — RLS 차단) 후 별도 커밋, 신규 유입은 P4b 로 0. live: {num} 피커 삽입 10행 / {createdAt\|date} 실데이터 10행 보간 확증 + fresh reload 콘솔 0. 완료 169→170 / 미구현·진행 14→13 / 합계 186 유지. 커밋 `39708e749`(P0)/`dc7d53e88`(P1)/`d8e9584ee`(P2)/`5242f582e`(P3)/`2e84f1afa`(P4)/`fb24d29b2`·`52ecc5fb1`(P5) ---- 이전 업데이트: **ADR-162 신규 (Proposed)**: GridList 카드 템플릿 임의 자식 실체화 + row-data 동적 매핑 — 사용자가 카드 템플릿(`component-gridlist-item-default`)에 추가한 Image/Button 등 임의 컴포넌트가 인스턴스 카드에 반영되지 않는 설계 한계(slot vocabulary 고정 재구성) 해소. 카드 = origin 서브트리 행별 실체화(composed opt-in, slot-only BC 0%) + 카드 높이 formula→실측 전환 + 패널 임의 자식 prop 오소링. **ADR-159 base 의존 재획정(사용자 confirm)** — 보간·오소링은 159 소비, 본 ADR 은 구조 축만. ---- 이전 업데이트: **ADR-154 개정 1 Implemented (write 모델 반전 — 기본 전역 + 명시적 override)**: 실사용 피드백(암묵 tier-scoped write 의 "왜 여기서 이렇게 나오지" 혼란 + 전역 예외 blocklist 증가 추세)으로 authoring 정책 계층만 교체 — 어느 breakpoint 에서 편집하든 기본 base(전역) 저장, breakpoint 전용값은 **Layout·Transform 섹션 키 한정**(32키) Responsive 섹션 "Add override" 명시 opt-in 시에만 override. Appearance(border·radius)·Typography·배경(fills)은 항상 전역 — `GLOBAL_STYLE_PROPS` blocklist → eligible allowlist 반전 소멸, fills/border dirty 특례가 단일 규칙로 흡수. write 3함수 공통 `shouldWriteBreakpointOverride` + read 필터(non-eligible stale skip, R8). 저장 스키마/cascade resolve/@media 출력 무변경. Phase R0~~R4 delivered(`6a9e951f5` R0+R1+R3 / `f0f273da9` R2). live G5(write 6-exercise + picker) + G6/G7(useResetStyles 68 회귀 + shared responsiveCss 6 + 신규 20 유닛 + R9 드리프트 가드). 리뷰 round 2 승인. 카운트 불변 (Implemented ADR 의 본문 개정) ---- 이전 업데이트: **ADR-160 Accepted→Implemented (collection projection 행 텍스트 측정 SSOT 단일화 — execute-adr Phase 0~5)**: escape(listBoxItem/gridListCard) + M1(layout §1.55b-2/§1.55b2) 를 공유 SSOT `resolveCollectionRowMetric`(collectionItemMetrics.ts) 공동 호출로 전환 → geometry 재측정 통로 봉쇄 + differential 계약 테스트(layout==escape) 3건. **설계 편차**: 대안 D 의 `_slotMetrics` prop 주입 대신 escape 직접 호출(확정 style.width 이미 수신 → 주입 불필요, count-neutral, G1 을 더 강한 형태로 충족). **잔존(latent, 후속)**: 입력 산출 residual(icon/check maxWidth in M1 / GridList gap-source / iconSize slot override) — geometry 통로는 봉쇄, 현 project unfold 라 미노출. 검증: 신규 13 + 회귀 700+ + differential 3 + type-check baseline(61) + 라이브(무오류·전 collection layout==skia). 완료 167→168 / 미구현·진행 14→13 / 합계 184 유지. 커밋 `e5fa15e57`(P0)/`822359006`(P1)/`6b3ffd978`(P3a)/`fe43c833f`(P3b)/`a7f634520`(P4). ---- 이전 업데이트: **ADR-159 신규 (Proposed) + ADR-152 경계 재획정**: Collection 필드 템플릿 바인딩 — slot 텍스트 `{field}` 보간(다중 필드+literal 혼합, ComboBox 피커+자유 입력 오소링) + 데이터 소스 dataTable 단일화(`SOURCE_OPTIONS` 4종→1종). 계기: Users(num/email) 바인딩 라이브 실측 — 보간 기계 부재로 DOM/Skia 가 대칭적으로 name 휴리스틱만 렌더(`getItemLabel` 고정 키 목록에 임의 컬럼 없음). 재귀 BindingNode 목표 모델(문법 B: 경로+포맷+array/object 컴포넌트 placeholder), write-back·교차 lookup 은 후속 ADR. consumer 분리 = Skia 샘플 시각(빌더 배치) / DOM RAC 동작. **ADR-152 경계 재획정(사용자 confirm)**: 152=계약 인프라(id 참조 v2·읽기 경로 일원화·publish 직렬화·store 정리 — fieldMap 은 icon/value 비텍스트 한정 축소 개정, scope 변경 재리뷰 대상) / 159=표시 축. 미구현/진행 12→13 / 합계 182→183. design breakdown `design/159-collection-field-template-binding-breakdown.md` ---- 이전 업데이트: **ADR-158 Proposed→Accepted (리뷰 승인 round 1)**: reviews/158.md round 1 이슈 3건(MED 1/LOW 2) 전부 fixed(라운드 내 breakdown 정정) → HIGH/CRITICAL 0, 전제 확정 종결 계약 성립 → Accepted 승격(미구현·진행 범주 내 이동, 카운트 12/182 불변 — ADR-157 선례와 동일). ---- 이전 업데이트: **ADR-158 신규 (Proposed)**: Interactions 재설계 — EventsPanel 대체. 사용자 재제기("ADR-149 이후에도 여전히 너무 복잡, 달라진 것 없음" — 복잡성 4축 전부)로 전제 재개. 한 줄 규칙(`When RAC callback → Do 앱 액션 2종|대상 capability`) + capability registry(RAC controlled prop 1:1 근거, 레퍼런스 전수 검증) + Preview 실제 동작 수직 슬라이스(소비 런타임 0 해소). 기존 panels/events 92파일/14.3K LOC·registry(DOM 별칭 혼재 + 액션 28종/별칭 19종) 은퇴, canonical events root collection(ADR-131)·단일 write 진입점(ADR-149)은 계승. HIGH 0 / R1~~R5 / G1~~G4. 미구현/진행 11→12 / 합계 181→182. design breakdown `design/158-interactions-rules-capability-registry-breakdown.md` ---- 이전 업데이트: **ADR-157 Proposed→Accepted (리뷰 승인 round 1, execute-adr 착수)**: reviews/157.md round 1 이슈 3건(MED 1/LOW 2) 전부 fixed → Accepted/In-Progress 승격(미구현·진행 범주 내 이동, 카운트 11/181 불변 — ADR-150 Accepted 선례와 동일). Phase 1~~5 순차 실행 시작. ---- 이전 업데이트: **ADR-157 신규 (Proposed)**: Data-bound Collection 빌더 표시 정책 — A2 가상화 미적용(auto-height/unbounded) 소유자를 샘플 N행(기본 10) + 계산 높이 hatch placeholder 로 표시 (Pencil 1차 소스 실측 2건: shadcn 정의 단계 hatch / heroui 사용 단계 샘플 7행 — 사용자 대화 확정). hatch = 빌더 저작 보조 시각(D3 대칭 비대상) 경계 판정 Context lock-in. 미구현/진행 10→11 / 합계 180→181. ---- 이전 업데이트: **ADR-150 Phase A1 철회 (재판정 · 사용자 재제기)**: 빌더(Skia)가 pointer 연동으로 hover/pressed/focus 를 실시간 재현한 A1 은 D1/D3 경계 오판(그 역할은 Preview DOM = D1 RAC 소관)이라 커밋 4건 역순 revert(`5e635ebbc`). 편집 보조 hover outline·선언적 상태(selected/disabled) 시각은 보존. 문서 재판정: ADR-150 A1 Implemented→철회(Status·Context·R1·G-A1·HC#3) · ADR-911 R-4 HIGH→MED / G-state 를 선언적 상태 parity 로 재정의 · CHANGELOG 철회 엔트리. **A2(가상화)/A3(drill-in)은 유효 — 진행 유지.** ADR-150 은 여전히 Accepted/In-Progress 이므로 대시보드 카운트 불변(완료 167 / 부분완료 3 / 미구현·진행 10 / 합계 180). ---- 이전 업데이트: **ADR 대시보드 카운트 전수 재검 (추가 stale 0)**: 요약(완료 167 / 부분완료 3 / 미구현 10 / 합계 180) · 완료 표 157행 + Superseded/Deprecated 10행 = 167 · 인라인 체인(083~~096 = 14건 / 099~~104 = 6슬롯 / 105·106 + sub a~~d) · 029 동일번호 실 2문서(builder-css-dead-code-cleanup + text-edit-overlay-improvements) · 4개 섹션 교차 중복 0 · 파일시스템(root 11 + completed 174 − 부속 5 = 180) — 전부 산술 정합, 추가 stale 카운트 없음. ADR-150(Status Accepted · A1 Implemented 2026-07-19, A2/A3 미착수)은 의도적 In-Progress 계상으로 미구현/진행 10 에 유지(부분완료 041 은 전 Phase 완료+잔여라 성격 상이) — 섹션 헤더만 "미구현 (Proposed)" → "미구현 / 진행 (Proposed / In Progress)" 로 요약 범주와 정합화(카운트 불변). ---- 이전 업데이트: **완료 ADR 아카이브 정합성 재검 (정리 스윕) — 현황 요약 표 stale 카운트 정정**. 아카이브 본문/링크는 정합(오배치 0)이나 `## 현황 요약` 표가 ADR-149·154 Implemented 반영 누락으로 stale(완료 165/미구현 12) → **완료 165→167 / 미구현 12→10** 정정(부분완료 3·합계 180 불변 — 165+3+12 = 167+3+10 = 180 이 component drift 를 가렸음). 실측 재검산: `completed/` **174** 파일 − 부속 5(`035/037/039/040-phase-0-baseline` + `023-s2-props-audit-report`) = body **169** = 완료 167 + 부분완료 completed 소재 2(`019`/`041`); 루트 ADR **11** = 미구현 10 + 부분완료 1(`027`); 합계 = 완료 167 + 부분완료 3(`019`/`041`/`027`) + 미구현 10 = **180**. 검증: 미참조 body **0**(부속 3만 무행 — 정상) / broken link **0** / root 중 Implemented **0**(completed 이동 대상 없음) / completed 소재 미완료 **0**(오배치 0). ---- 이전 업데이트: **ADR-154 Accepted→Implemented (반응형 Breakpoint 저작 배선 — Phase 1~3 delivered, execute-adr) — 완료 166→167 / 루트 미구현 11→10 / 합계 180 유지**. Phase 1 canonical `CanonicalNode.responsive?` 필드 → Phase 2 기존 BuilderHeader 스위처→`activeBreakpoint` bridge + `resolveResponsiveLayoutNode`(R1: 시그니처 계산 이전 resolve 로 merged style 캐시 자연 무효화) + Inspector override 편집·canonical write → Phase 3 `responsiveCss.ts` SSOT(Preview·Publish 공용, Skia `resolveResponsiveLayoutNode` 와 동일 `getResponsiveValueWithCascade`) + `@media !important`(R6: stylesheet important-author 가 non-important inline 이김, base inline BC 0). live G2: Preview/Publish 리사이즈 3-breakpoint(desktop 200/tablet 200/mobile 80) + Skia↔DOM 동시 대칭(width 80==80px) + persist roundtrip. **잔여 전부 해소 (2026-07-19 후속, 잔여 없음)**: render-visual `fontSize`/`textAlign`(2/14) Skia glyph 대칭(`StoreRenderBridge.buildNodeForElement` 동일 `resolveResponsiveLayoutNode`) `62b6ebe34` / breakpoint 배지 UI + `ResponsiveSection` + `ResponsiveVisibilityEditor` desktop-lock 배선 `8d9e7a417` / `updateSelectedStylePreview` 비-desktop live preview(commit 과 동일 `buildResponsiveStyleOverride`) `6e25bf020` / apps/publish 리액트 SSG @media(`collectResponsiveCssFromElements` flat + `deriveProjectRenderModelFromDocument` responsive 전달 + shared `Element.responsive?`) `7f474a9cc`. publish 3경로(generateStaticHtml/preview/SSG) + Skia layout·render-visual 전 축 완결. 초기 delivered 커밋 `e065fdb74`/`c262b1566`·`b693f0862`·`e8e70b9ed`/`cb049019d`·`f04af96b0`·`66da1a7d6`. ---- 이전 업데이트: **ADR-149 Accepted→Implemented (Wave 1 편집 delivered, Option A 재정의) — 완료 165→166 / 루트 미구현 12→11 / 합계 180 유지**. Wave 1 편집(2-depth EventsPanel + canonical primary 편집 + ActionsPanel 제거 + dead retire + 역방향 adapter) delivered → body `completed/` 이동. **Phase 3 recon 에서 원 전제(런타임 canonical 소비) 거짓 판명** — 패널 이벤트를 올바로 소비하는 런타임 0개(EventHandlerFactory dead / Preview 미동작 / publish `element.events` mismatch) → 실제 런타임 동작 bridge + true 방향 역전 + cross-event reuse + Wave 2 convention = **별도 ADR 이관**(사용자 confirm, backlog note). ---- 이전 업데이트: **ADR-149 Proposed→Accepted 승격 (리뷰 round 3) + ADR-150 Phase A1 Implemented + 현황 카운트 정정 (완료 164→165 / 합계 179→180)**. (1) **ADR-150 은 전체 Accepted 유지, Phase A1(Skia hover/pressed/focusVisible 상태 threading)만 Implemented** — 2026-07-19, 커밋 `d2b7a1b2f`(S2 hover)/`99947f241`(S3 pressed)/`e98ab8887`(S4 focusVisible)/`433ba3a6c`(focus ring 색 정정)/`fd1c391c6`(A1 마킹). 무효화 = hovered/pressed/focused 노드 한정 overlay draw pass(`overlayVersion` 재사용, sceneVersion signature 미변경 → scene rebuild 0, ADR-136 §9 준수). A2(가상화 window)/A3(drill-in·data edit) 미착수. (2) **현황 요약 완료 164→165 / 합계 179→180 정정** — 완료 표는 body 기준(029 번호에 실 ADR 2개를 269/270 별도 행 등재)인데 2026-07-18 156 노트가 완료를 163→164 로 1 부족 산정(off-by-one)했던 것을 실측 재검산으로 교정: `completed/` 172 파일 − 부속 5 = **167 body**; 완료 = 완료표 155행 + Superseded/Deprecated 10행 = **165**; 부분완료 completed 소재 2(019/041) → 167 ✓; 루트 13 = 미구현 12 + 부분완료 1(027). (3) **ADR-149 Proposed→Accepted 승격** — reviews/149.md round 3 재리뷰(구조 7/7, 핵심 코드 정합 4/4 VERIFIED, round 1·2 이슈 전건 fixed, drift 0). 착수 시 G1(Wave 1 UI design 사용자 confirm) 이 구현 전 게이트로 존속. ---- 이하 2026-07-17 정리 기록: **완료 ADR 정리 + 대시보드 정합화**. 파일 실측 대조로 표 누락 5건 정정: **915**(Implemented 2026-07-16 인데 미구현 표 잔존 → 완료 이동) + **029**(Text Edit Overlay UX, Accepted 2026-03-08) · **080/081/082**(Implemented 2026-04-20~22) 완료 표 신규 등재. 현황 요약 재산정 — 완료 157→**162** / 미구현 14→**13** / 합계 174→**178**. 검산: `completed/` 169 파일 − 부속 문서 5(아래 주) = 164 = 완료 162 + 부분완료 중 completed 소재 2(019/041) ✓ · 루트 14 = 부분완료 1(027) + 미구현 13 ✓. 오배치(완료인데 루트 잔존 / 미완료인데 completed 소재) 0건 — 이동 대상 없음. 링크 무결성 0 broken. 리뷰 round 1 승인(이슈 2건 전건 fixed) → Accepted 승격 후 execute-adr 로 Phase 0(inventory) / Phase 1(카메라 dead 필드 제거) / Phase 3(snapshot core·visibility 분리) 반영 — 커밋 `49b845089`, `02f634f10`. Phase 2(`layoutInputKey` memo, `fc51d75a8`)는 사용자 승인 후 반영 — R1 HIGH 게이트 G1(요소 추가 직후 신규 child 발행) live 통과 + 정적 가드 2건. Phase 1.5(P-4)까지 반영해 **축 ① 4지점 전부 완료** — R7 은 대규모 N 재측정(9,600 자식 p50 2.06ms)으로 진행 판정 후 종결. 남은 것은 계측(Phase 4)과 프레임 단위 확인(Phase 5, visible 창 필요).
>
> **부속 문서 주**: `023-s2-props-audit-report` · `035/037/039/040-phase-0-baseline` 5건은 ADR 본체가 아니라 각 ADR 의 감사 보고서 / Phase 0 baseline 측정 문서다 — `completed/` 에 보존하되 ADR 카운트에서 제외한다.
>
> **2026-07-18 — ADR-156 Implemented 승격 (engine CSS 정합 복구 — 발산 17군 + Chrome 차등 oracle)**. Phase 0~~6 완결 — 실 Chrome(`@vitest/browser`+Playwright, DOM `getBoundingClientRect` ground truth) 자동 차등 oracle 을 도입해 순환 oracle(`golden.rs` 명세 손계산) 을 끊고 엔진↔CSS 발산 17군(E1~~E17)을 수정. Phase 2 E1 align-self·E6 percent height(축별 ctx)+R6 캐시 키 / Phase 3 grid 커널 E2·E12·E13·E14(옵션 3-b = 정렬만·JS DFS 존속) / Phase 4 E3 부모-자식 상쇄·E7 음수 margin·E8 reverse·E17 overflow BFC / Phase 4.5 E10 relative·E11 absolute 3종 / Phase 5 E4 margin auto·E5 root 자기 크기 결함군·E15 aspect-ratio / Phase 6 R7 `nodestyle_field_contract_guard`(NodeStyle 49필드 전수 구조분해 → 필드 추가 시 컴파일 RED + 미소비 allowlist `[justifySelf, justifyItems]` = §Residual 1:1, Phase 2~~5 배선으로 원 미소비 9→2). 대안 B 채택(A 순환 oracle 존속 / C DOM 위임 성능·마이그레이션 H / D 기능 축소 목표 충돌 기각). 검증: cargo **304**(lib 277) + 파리티 스위트 **50**(phase2/3/4/4_5/5 + 672 조합) flaky 0 + type-check baseline 63. [reviews/156.md](../reviews/156.md) round 2 전건 `fixed`(전제 확정) → execute-adr auto 6-phase. §Residual = Layer 2 block-height 마스킹(R5)·grid justify 가로축(옵션 3-b)·E9 baseline·E16 order. 커밋 `614bbd3c3`(P1)/`6a2c50d0b`(P2)/`efb73aebc`~~`7d391f78d`(P3)/`6abd83aac`(P4)/`be8c95824`(P4.5)/`db40890c8`(P5)/Phase 6 본 세션. 현황 재산정: 완료 163→**164** / 미구현 13→**12**.
>
> **2026-07-17 — ADR-148 Implemented 승격 (Reusable·Slot 시스템 단일화 — 전면 reusable entry 등록 + slot 모델 일반화)**. Phase 0~4 같은 날 완결 (리뷰 r1/r2 승인 → execute-adr, 커밋 00958de80/12e38e18a/d6a59e05a/e4d55676a + Phase 4). P4 = collection item slot 이식: GridListItem(label/description)/MenuItem(icon/label/shortcut/description — itemSchema 시각 4키) origin seed + hydration 3곳 체인 + gridlist projection `_slots` 주입 + `gridlist_card` escape·DOM emit·layout gating 소비 + `renderMenuItemSlotParts` 공용 helper. ADR-150 A2/A3 는 docs-only 재실측 — "역순" 분기 (150 G-A2/G-A3 이 본 결과 위에서 검증). live G4: origin slot 자식 삭제→양축 즉시 gating(카드 1줄/shortcut 미 emit), origin slot style 편집→instance 전파+persist 왕복, origin 삭제→ensure 멱등 재시드. 잔존 R9(MED): publish 앱은 registry 직접 렌더라 slot 구성 미소비 (Phase 0 부터의 기존 gap — 후속 분리). 현황 재산정: 완료 162→**163** / 미구현 13→**12**.
>
> **2026-07-16** — **Proposed/Accepted 착수 순서 재산정 + 추천 model·착수 프롬프트 기록** (사용자 요청). 기존 5건 순서(915→148→150→149)에 신규 3건(151/152/153)을 편입해 재산정. 재산정 사유 2건: (1) ADR-150 이 리뷰 round 2 승인(2026-07-14)으로 기존 "리뷰 미실시" 상태 해소, (2) ADR-915 잔여 scope 정정 — 2026-07-14 리뷰 정합에서 "P1 완료" 표기가 과소였음이 드러나 실제 잔여(P1-a SearchField value/name · P1-g 폼 공통 4종×8+Table/Image/Card asset/Link/FileTrigger · P1.5-d showValueLabel)가 이전보다 큼. **재산정 순서: ① 915 잔여 종결 ✅ Implemented(2026-07-16, execute-adr) → 다음 ② 151 → ③ 148 → ④ 150 → ⑤ 152 → ⑥ 149 → ⑦ 153** (911 은 비착수 — 150 완료 시 proof gate G-state/G-projected 자동 충족). 151 을 148 앞에 둔 근거 = 사용자-가시 발산 즉시 수정이면서 150-A2 선행 조건(R6)·153 검증 기준선을 함께 해소하는 의존 그래프 상류. 상세 준비도·추천 model·복붙 착수 프롬프트: [당시 권장 착수 순서](https://github.com/rblood79/composition/blob/5ef76e5f4f29fcc38f77db3eea96c1e147ac25f5/docs/adr/README.md#L436). **152/153 은 "생성까지만 — 착수 금지" 사용자 지시 유지 (151 은 2026-07-16 착수 승인 → Accepted)** → 본 순서는 착수 승인 시점의 실행 순서 제안이며 지금 실행 지시 아님.
>
> **2026-07-17 — ADR-155 Implemented 승격 (숨은 패널 selection fan-out 차단 — 패널 활성 gating)**. Phase 0~3 같은 날 완결 (리뷰 round 1 승인 → execute-adr). 비활성 패널을 React 19.2 `<Activity mode="hidden">` 으로 무조건부 래핑 — hidden 중 uSES 구독 자체가 해제되어 선택 클릭 시 숨은 패널 작업 완전 0. G3 실측 (550 요소 문서): 선택 클릭 longtask 0건 + commit effect busy 샘플 74%→12% (MutationEffects 0%, pointerdown duration 24ms). G4: Activity display:none 의 스크롤 offset 소실 회귀 실측 → `PanelWrapper` scroll 기록→rAF 복원으로 보완, 입력 세션 보존·popover 잔존 없음·토글 회귀 0. 부수효과 이전 = 캔버스 전역 단축키 host (`CanvasSelectionShortcuts.tsx`, BuilderCore mount). left/right 12패널 dead `if (!isActive)` 가드 정리 동반. 커밋 `2e1fbacde`/`f01b2f64d`/`e1e4fa97f`/`b563085fe`/`92b62469b`.
>
> **2026-07-17 — ADR-151 Implemented 승격 (빌더 잔여 CSS↔Skia 발산·잠재 결함 일소)**. Phase 0~~6 완결 — Phase 0 재실측 freeze(B1~~B22 인벤토리 확정) → 원인 축 그룹 수정(P1 Calendar/RangeCalendar 3겹 원인 · P2 Card/Link/Tree/GridList row · P4 StatusLight/Badge/Checkbox + B10/B11 수용 · P5 B18 fontVariant 방어+B19/B20 보류 · B7 Menu 트리거 통일=사용자 결정 · B22 CSS base width:100% 채널 Skia 배선) → Phase 6 최종 sweep(block+flex 2-컨텍스트 battery)에서 B8 Table dh-2 해소(border 보정 402)·Heading/Paragraph/Description 잔여 배선·**Disclosure(Group) B22 전제 착오 철회**(generated CSS 에 base width 규칙 없음 — DOM 정본 fit-content) + tree_golden N10·JS golden 편입. 잔여 4건(엔진 percent-in-intrinsic / TableView / IllustratedMessage preview 미렌더 / preview 페이지 전환)은 breakdown §Phase 6 잔여 기록 표로 후속 이관. 커밋 d14594f88..3158414b6.
>
> **2026-07-16 — ADR-153 Proposed (유사 빌더 렌더링 최적화 도입 — 측정 보강 우선 + Picture 캐시 단계 도입)**. 사용자 명시 요청("유사 빌더 장점 심층 분석 → 적용 요소 ADR 생성까지만 — 착수 금지"). 리서치 문서 2건(`docs/explanation/research/PENCIL_ECOSYSTEM_ANALYSIS.md` 5/27 + `PENCIL_RENDERING_OPTIMIZATION.md` 5/28)의 처방 후보 7건을 2026-07-16 코드 실측으로 재판정 — 절반은 stale: RBush 는 Rust WASM `SpatialIndex`(ADR-916)로, RenderLayer 분리·T2 backing 은 `SkiaRenderer` dual-surface + 5종 프레임 분류(idle/present/camera-only/content/full) + camera-only blit 으로 기해소. 잔존 실제 격차 4건 확정: ① Picture(display list) 캐시 0건 — 요소 1개 편집 = command stream 전체 재빌드(`renderCommands.ts` 단일 global 캐시) + contentSurface 전체 재페인트 ② incremental build budget 부재 ③ GPU 시간/draw-call/cache miss 사유/speedscope export 측정 부재 ④ Paint 풀·통합 lifecycle 부재(`Paint()` 75건 산재). 대안 3 + 4축 평가: A(open-pencil 3-tier 일괄 이식 — 기존 contentSurface 와 이중 캐시 invalidate 경합, 기술·유지보수 HIGH 2) 기각 / **B(측정 보강 우선 + evidence 단계 도입: Phase 1 측정 → Phase 2 Paint 풀링 → Phase 3 node Picture 캐시(T3 등가) → Phase 4 incremental budget 조건부, HIGH 0) 채택** / C(측정+Paint 만 — 본질 격차 미해소) 기각. Gates G1(production 번들 diff 0 + 계측 오버헤드 <0.5ms)/G2(cross-check 시각 대칭 + 재기록 범위 = 변경 노드 한정 실측)/G3(WASM heap 상한 + leak 0)/G4(Phase 4 진입 = contentRenderTime p95 >8ms 실측 시에만 — 미달 시 미도입 종결). invalidate 키 = ADR-136 sceneVersion signature SSOT 재사용, BC 0%. 렌더링 외 후보 처분: AI dual embed → ADR-134 영역 / Worker process 분리 → 향후 별도 ADR / P2P 협업·native Skia 기각. design breakdown `design/153-render-optimization-measurement-first-adoption-breakdown.md`. **Phase 실행은 사용자 승인 후 시작**.
>
> **2026-07-16 — ADR-151 Proposed (빌더 잔여 CSS↔Skia 발산·잠재 결함 일소 전략)**. 사용자 명시 요청("빌더 버그 전수 체크 + 수정방안 ADR 생성까지만 — 착수 금지"). 인벤토리 20건 = 2026-07-13/14 라이브 sweep 잔여 발산 13건(B1~~B13: Calendar/RangeCalendar 대형, Card/Link/Tree/Tabs/Menu 중형, ±2~~3px 소형 6종) + fresh factory 폭 분류 비대칭 4건(B14~~B17) + 코드 실측 잠재 결함 3건(B18~~B20: fontVariant 측정 비대칭 / position:fixed 카메라 역보정 미활성 / 스타일 소스 배지 부모 체크 미구현). stale 진단 1건 정정 동반 — Button catalog height=0 sentinel 붕괴는 `deriveSizeConfig()` 가 height 미매핑으로 현 코드 비활성. 대안 3 + 4축 평가: A(산발 수정, 유지보수 HIGH — 3경로 동기화 누락 반복) 기각 / **B(원인 축 그룹 일괄 + 허용 오차 판정 기준 명문화(ADR-042 승계: ±2px 이내+텍스트 측정 기인 규명 시 수용, 원인 미상 수용 금지) + tree_golden 독립 oracle 편입, HIGH 0) 채택** / C(0px 완전 일치, 기술·유지보수 HIGH 2 — layout 보정 금지 규칙 충돌) 기각. Gates G1(Phase 0 재실측 인벤토리 freeze)/G2(그룹별 Chrome MCP live 실측)/G3(golden 편입+잔여 오차 전수 기록). B7 Menu 표현(factory 목록 vs 렌더러 트리거 chip)은 사용자 결정 대기 항목으로 격리. design breakdown `design/151-builder-residual-parity-defect-remediation-breakdown.md`. **Phase 실행은 사용자 승인 후 시작**.
>
> **2026-07-08 — ADR-149 Proposed (EventsPanel 전면 재설계 — 2-depth UX + canonical events/actions primary + RAC callback 정합)**. Deprecated ADR-133 의 후속 — 사용자 지시 "설계목적만 파악후 전면 재설계". 설계 목적 4개(depth 축소 / canonical primary / ActionsPanel 흡수 / RAC 정합) 승계, 구조는 2026-07-08 코드 실측 기반 신규: **2-Wave 격리** (Wave 1 = canonical end-to-end + 2-depth UI, EventType union 무변경 불변식 / Wave 2 = convention 정합 조건부) 로 구 133 폐기 원인(scope 과대) 구조 차단. 실측 신규 발견 2건이 설계 축 승격: ① Preview EventEngine 이 legacy props.events 만 소비(canonical 런타임 미소비, eventHandlers.ts:44) → 런타임 전환을 1급 축으로 / ② 역방향 adapter(migrateRootCollectionToLegacy) 주석만 존재 → HC5 신규 구현. 대안 3 + 4축 평가 (A: 2-Wave HIGH 0 채택 / B: 구 133 구조 승계 기각 / C: UI-only 기각). Gates G0~G4 (G1 = UI design 사용자 confirm, G2/G3 = live behavior 게이트). ADR-133 후속 링크 확정.
>
> **2026-07-08 — ADR-133 Deprecated (개별 재설계 대상) + ADR-138/144 → ADR-148 흡수 기록 정리**. 사용자 결정("133은 폐기 후 재설계 대상, 138/144 → 148 흡수"): ADR-133 은 설계 목적(EventsPanel depth 4→2 / canonical events·actions primary / ActionsPanel 흡수 / RAC callback 정합)만 보존하고 Deprecated — sub-decision D1~D9 + RAC/RSC 벤치마크 evidence 는 재설계 ADR 의 전제 검증 자료. ADR-138(Implemented) 은 기록 존속 + completed/ 이동 — 진입점·fork UX 는 ADR-148 이 변경 0 승계, 등록 축(REUSABLE_COMPOSITE_ORIGINS)은 ADR-148 Phase 1 이 catalog reusable entry 로 대체 예정. ADR-144 는 기 Superseded — 145→146→147→148 계보 확인(잔여 collection item slot 확산 = 148 Phase 4). README: 133 행 Superseded/Deprecated 표 이동, 138 완료 행 신설(기존 누락 정비).
>
> **2026-07-08 — ADR-148 Proposed (Reusable·Slot 시스템 단일화 — 전면 reusable entry 등록 + slot 모델 일반화) + ADR-147 Superseded by ADR-148**. 사용자 요청("미진행 관련 ADR 폐기 + 단일 신규 ADR") 통합 — 폐기 범위 explicit confirm: 147 만 supersede (910/911 은 비실행 참조 위상 존속, 144/920 은 기존 Superseded). 전면 reusable entry(kind-분리 인덱스 `CATALOG_BY_TYPE`↔`REUSABLE_BY_TYPE` + placeable 단일성) + `REUSABLE_COMPOSITE_ORIGINS`/entryUniverse facet/palette 의 catalog 파생 대체 + slotRole 공용 vocabulary(shared `slotRoles.ts`) + origin extension 메타 propsSchema D2 계약(위치: x-composition vs metadata — Phase 2 확정). ADR-147 반영분(Phase 1~~5) + stale 3건 정정 승계. Phase 0~~4 + G1~G5, HIGH 0. 근거: [당시 재사용·슬롯 조사](https://github.com/rblood79/composition/blob/45129dcf1009aef29f60eb5940f8bb3a3ae66389/docs/reference/audits/2026-07-07-reusable-slot-landscape.md) + [당시 슬롯 설계](https://github.com/rblood79/composition/blob/efd45f36740fe653291919feed83bc102ae63f49/docs/reference/components/REUSABLE_SLOT_DESIGN.md). design breakdown `design/148-reusable-slot-system-unification-breakdown.md`.
>
> **2026-06-02 — ADR-142 Implemented 승격 (scope 축소 종결)**. 공통 기반(G2) + family 단위 cutover land. **DOM/Inspector 7 family 전부 catalog generic 전환** + **Skia generic = box+text+skiaPrimitive 재현 가능 family 까지**(primitives/fields/selection·Slider제외/Tree/overlays Dialog·Modal·Popover·DropZone). **Skia 잔여(collections 7 + Table + date 4 + Tooltip + Slider 의 데이터-결합형 backend) → ADR-146(ListBox proof, Implemented) + ADR-920(Projected Tree → ADR-910 흡수·Superseded 2026-06-02) 이관**. color(arc/wheel/gradient)는 사용자 지시로 scope 외. ADR-036/907/908 status 재평가는 Skia 완전 전환(ADR-920) 시점 이연. 검증: 7 family cutover 커밋(`94d3833d9`..`79abf9a79`) + family 단위 Chrome MCP cross-check + type-check 5/5 + 관련 vitest PASS. 본문 §7 갱신 주석 + Status 축소 경계.
>
> **2026-05-28 — ADR-146 Implemented (ListBoxItem Ref Template and Row Projection)**. `Components` system page를 프로젝트 생성/legacy hydration에서 자동 보정하고, Builder editor page derivation에는 포함하되 Preview/Publish/runtime/export/page-number 계산에서는 제외한다. `ListBoxItem/Default`와 selected variant, `ListBox` origin은 Components page에 1회 보관하며 content page의 `ListBox`는 locked `ref` template anchor를 가진다. Layer Tree는 template anchor와 `Rows` projection group을 표시하고, data-bound row는 canonical child로 저장하지 않는다. Skia active path는 `ListBox` parent composite row paint를 제거하고 visible row마다 `ListBoxItem` renderer를 통과한다. ADR-145 local template child는 Components bootstrap 선행 후 origin/ref anchor 구조로 idempotent migration된다. 검증: targeted builder 26 files / 133 tests PASS, specs 3 files / 22 tests PASS, `pnpm run codex:typecheck` PASS(baseline 480). 본문 `completed/146-listboxitem-ref-template-row-projection.md`, design breakdown `design/146-listboxitem-ref-template-row-projection-breakdown.md`.
>
> **2026-05-19 — ADR-143 Implemented (Canonical 시각 토큰 필드 정명 + theme/token SSOT 재정렬)**. canonical `CompositionDocument.variables`(시각 design token) → `tokens` 정명 — W3C Design Tokens 표준 + React Spectrum(D2) + 기존 `DesignToken` 코드 3중 정합. 런타임 `variables` store(`authToken` 류 앱 상태)와 도메인 분리. Phase 0~6 전수 완결 — canonical 타입/adapter 정명(`resolveCanonicalToken`) + 토큰 델타 저장(`buildTokensSnapshot`/`mergeTokensSnapshot` — 미커스터마이즈 `tokens` ≤ 5KB) + IndexedDB `design_tokens`/`design_themes` objectStore 폐기(`DB_VERSION` 18→19) + dead ThemeStudio chain 제거(`themeStore`/`TokenService`/`ThemeService`/`useTokens`/`VariableBindingButton` — UI 진입점 0 으로 전 chain dead 확인, -1528 LOC) + 런타임 `variables` 도메인 경계 주석 + ADR-142 Decision #5 wording sync + ADR-110 partial supersede 마커. 대안 A 채택, 잔존 HIGH 0. type-check 3/3 PASS(baseline 547 유지). commits `1ad327e09`/`b986c2e00`/`012fbe38e`/`6788fda1c`/`fb59fd206`. 본문 `docs/adr/completed/`, design breakdown `design/143-canonical-token-field-realignment-breakdown.md`.
>
> **2026-05-19 — ADR-142 Proposed 재작성 (RAC primitive binding + canonical 문서 기반 컴포넌트 시스템 family 단위 cutover)**. 컴포넌트를 코드 정의 파일이 아니라 canonical 문서로 통합하는 base ADR. 조합 컴포넌트(Card 등)는 `reusable` canonical frame 노드 — 사용자 콘텐츠와 같은 데이터다. 코드 정의는 leaf RAC primitive 약 35개의 `PrimitiveBinding`(`react-aria-components` import + RAC parts/slots + `toRacProps` 투영)으로 한정한다. `react-aria-components`(npm)가 D1 runtime primitive 이고, `packages/react-aria-starter/src` 는 D3 시각/구조 참조 코드(runtime import 아님)다. 등록은 단일 `componentCatalog`(기존 6개 목록 대체), 렌더는 resolved canonical tree + theme 를 소비하는 generic 렌더러 1개(DOM+Skia backend), 시각 SSOT 는 theme/tokens root collection 이다. 기존 124 `ComponentSpec`/`ReactRenderer`/`render.shapes()`/`rendererMap` 은 새 시스템이 참조하지 않는 legacy 다. 직전 개정안(컴포넌트당 `StarterComponentContract` contract 모델)은 "스키마만 두꺼워진 ComponentSpec — 실패 반복"으로 기각, 대안 C 로 보존한다. ADR-111~~131 canonical 전환의 마무리이며, ADR-036 의 컴포넌트당 spec 파일 메커니즘을 폐기한다. cutover 는 공통 기반(generic 렌더러 + Preview resolved-tree 소비 + catalog) 1회 고정 후 family 단위(primitives→fields→selection→collections→Tree·Table→overlays→date·color→composition-native) atomic. 대안 E 채택 — 잔존 HIGH 1건(R1 공통 기반) Gate G2 1:1. 7 Phase + G0~~G7 gate. design breakdown `design/142-starter-spec-component-system-cutover-breakdown.md`.
>
> **2026-05-18 — ADR-141 Implemented (react-aria-starter 참조 스타일의 Spec D3 반영)**. react-aria-starter/src 업데이트 스타일을 composition Spec(D3 시각 SSOT)에 반영하는 ADR. Phase 0 감사(registered ~45 컴포넌트 ↔ starter, HIGH 18 + MED 27 + LOW ~20, 6 패턴 수렴) → 대안 B(패턴 선별 채택). **Phase 1~5 전수 완결** — 반영분: H16 Disclosure chevron rotate(P2) / H5 Link underline·H7 DropZone drop-target(P6) / H14·H15 Modal radius·max-width(P4). P1 형태(pill/원형)·P3 입체 box-shadow 는 G3 디자인 결정으로 기각 — composition 의 사각 계열·flat 이 의도적 디자인 언어로 확정. P4 치수·P5 구조의 대부분은 composition 의 의도적 multi-size 스케일·다른 디자인 모델(indicator-mode 등) / R2(CSSGenerator emit 불가)·R5 로 exclude·defer — 기계적 채택 0건(Phase 3·4 조사·문서화 phase). CSSGenerator `compositionOwnsContainerBox()` 헬퍼 정밀화 — `composition` 객체 존재만으로 variant/size emit 을 skip 하던 broad 조건을 layout/containerStyles/containerVariants 기준으로 4 site 통합 교정. type-check baseline 547 무증가 · `@composition/specs` 326/326. defer 잔여: DateRangePicker H10(런타임 검증) / RangeCalendar·Menu 구조(CSSGenerator 능력 확장 별도 ADR). 본문 `docs/adr/completed/`, design breakdown `design/141-rac-starter-spec-style-sync-breakdown.md`.
>
> **2026-05-17 (직전) — **ADR-140 Implemented (react-aria-starter press-scale micro-interaction 도입)\*_. react-aria-starter(공식 React Aria starter, `localhost:6006`) 대비 composition 이 받아들여야 할 스타일 업데이트 후보를 전수 점검([당시 점검](https://github.com/rblood79/composition/blob/45129dcf1009aef29f60eb5940f8bb3a3ae66389/docs/reference/audits/2026-05-17-rac-starter-style-update-check.md) · [적용안](https://github.com/rblood79/composition/blob/45129dcf1009aef29f60eb5940f8bb3a3ae66389/docs/reference/audits/2026-05-17-rac-starter-style-update-design.md))한 결과, starter 에 있고 composition 이 일관되게 결여한 유일한 디자인 언어는 press-scale micro-interaction(`[data-pressed]`시`scale: 0.9~0.98`축소)으로 확인됐다. 하이브리드(대안 A) 채택 — leaf(Button/ToggleButton/DisclosureHeader)는 spec`states.pressed.scale`(`StateEffect.scale`+ CSSGenerator`transform: scale()`emit 기존 활용 — 신규 capability 불요), sub-element(Calendar 셀/GridList 항목/Tag/Switch thumb)는 수동 CSS. Skia`componentState`는 default|disabled 만이라 press 미렌더 → Skia 작업 0, D3 비대칭 없음. 대안 B(전수 수동 CSS) 유지보수 HIGH 기각, 대안 C(전수 spec) scope 과대 기각. 잔존 HIGH 위험 없음. design breakdown: `design/140-press-scale-micro-interaction-breakdown.md`. C3(Checkbox 체크마크)는 채택 기각, C4(Separator)/C5(Toast)는 범위 외. Phase 1~5 구현·검증 완료 — 설계 결정 DD1(inset-shadow 제거)·DD2·DD3 확정, type-check baseline 547 무증가, @composition/specs 326/326 PASS, CSSGenerator snapshot 20개 갱신. 본문 docs/adr/completed/.
>
> **2026-05-17 (직전) — ADR-139 Implemented (컴포넌트 등록·대칭 build-time gate)**. composition 컴포넌트는 정상 동작하려면 `rendererMap` / `BASE_TAG_SPEC_MAP` / 빌더 merged `TAG_SPEC_MAP` / `getDefaultProps` / `ComponentFactory` creators / `styles/index.css @import` 등 여러 독립 레지스트리에 각각 수동 등록되어야 하는데, 누락을 build/CI 시점에 잡는 장치가 없어 silent 하게 누적됐다. 대안 B (Contract test + baseline allowlist) 채택. Phase 0-3 전수 완결 — Phase 0 inventory (7 레지스트리 enumerate + per-registry expected-set 모델, G0) + Phase 1 `componentRegistrationContract.test.ts` (불변식 A spec⟹TAG_SPEC_MAP / 불변식 B placeable⟹rendererMap+TAG_SPEC_MAP+getDefaultProps + builder merged 정합 + negative fixture, 10/10 PASS, G1) + Phase 2 `test:registration-contract` script + `codex:preflight` 체인 편입 (G2) + Phase 3 `BASELINE_RATCHET` (baseline append 시 FAIL / 감소 시 재측정 FAIL, G3). 현 미등록 32건은 baseline known debt 로 수용, `Image` 1건 intended exception. infrastructure ADR — D1/D2/D3 content 변경 0, BC 0%, type-check baseline 547 유지. 본문 `docs/adr/completed/`. design breakdown: `design/139-component-registration-symmetry-gate-breakdown.md`.
>
> **2026-05-15 (직전) — ADR-138 Proposed 제안 (컴포넌트 패널 복합 컴포넌트 reusable origin-instance 부착 — dynamic 검증 + 진입점/fork UX)**. brainstorming (Google Stitch / Pencil app 벤치마크 → A안 "Pencil 모델 완성" 선택) 결과를 Risk-First ADR 로 제안했다. 이미 95% land 된 reusable 인프라(ADR-111/112/116~130)의 잔여 검증·UX 를 완성하는 **응용 ADR** — canonical schema 변경 0. Tabs (primary, dynamic items) + Card (baseline, slot) pilot 으로 base schema 를 8+3 시나리오 vitest end-to-end 검증하고, 진입점 context menu(`AddAsComponentMenu`) + fork badge(`InstanceForkBadge`) UX 를 보강한다. 시나리오 3 (instance items 부분 patch + origin 나머지 반영) 은 옵션 A — shallow override(fork) 채택. A-1 검증 + A-2 진입점 + A-3 fork UX 단일 ADR 통합 land, A-4 잔여 ComponentTag sweep 은 별도 제안. 잔존 HIGH 위험 없음 (전 축 LOW). Phase 0-3 실행은 사용자 plan review 후 단계. design breakdown: `design/138-component-palette-reusable-breakdown.md`.
>
> **2026-05-15 (직전) — ADR-137 Implemented (Selection Consumer Contract — Page-bound Action stale-mismatch 차단)**. `ImmediateSelectionSnapshot` / `DeferredSelectedElement` 타입과 `readImmediateSelectionSnapshot()` helper를 도입하고, page-frame binding을 `applyPageFrameBindingFromSelection` / `applyPageFrameBindingExplicit` 2 진입점으로 분리했다. PageBodyEditor stale mismatch 시 page-bound controls를 숨기고, PageLayoutSelector는 stale `pageId` closure 대신 commit 시점 snapshot을 사용하며, PageParentSelector의 page-bound parent/slug write도 live page mismatch에서 no-op + dev warn 처리한다. `.agents/*` 우선 + `.claude/*` legacy 병행 규칙과 contract/static/UI/roundtrip fixture를 추가했다. 검증: targeted Vitest 5 files / 19 tests PASS, `pnpm run codex:preflight` PASS, browser quick check errors 0 / warnings 4, baseline 550 유지.
>
> **2026-05-15 (직전) — ADR-136 Implemented (Scene Projection Version SSOT Hardening)**. ADR-135 완료 이후 남은 projection/version contract hardening 후속 ADR을 완료했다. `sceneVersion`을 stable resolved projection content signature 기반으로 강화하고, downstream frame root 수집의 `sceneNodesMap` fallback을 제거했으며, render-to-scene fallback 재도입을 static gate로 차단해 `sceneSnapshot -> rendererInput -> StoreRenderBridge` 단일 projection/version 흐름을 더 엄격히 고정했다.
>
> **2026-05-14 (직전) — ADR-135 Implemented (Page-Frame Projection Interaction Boundary)**. Skia Frame 적용 Page의 selection/drop/Slot persistence 경계를 render-space interaction map, projection metadata, canonical mutation target resolver, Slot descendants roundtrip, stale mirror/scope/atomicity/page activation 회귀 fixture로 닫았다. 추가로 refresh/bootstrap/lazy-load가 render model elements를 store mirror에 주입해 `elementsMap`만 projected ID로 오염되던 마지막 경로를 canonical-only hydrate로 차단했다. targeted Vitest 16 files / 62 tests, type-check/preflight, authenticated browser smoke PASS.
>
> **2026-05-13 (직전) — ADR-134 Proposed 제안 (AI Assistant 차세대 아키텍처 — LLM 인프라 + 도구/UI 통합) + ADR-011 / ADR-054 Deprecated**. 사용자 framing "기존 계획은 폐기후 신규 ADR 을 생성하는 것이 맞다고 본다" 정합 — ADR-011 (AI Assistant 설계, 2026-01-31) + ADR-054 (로컬 LLM 아키텍처, 2026-04-05) 의 4 격차 (canonical document SSOT / data_tables SSOT / events/actions root collection / frame canonical / AIPanel UX 1년차 신입 baseline) 정합 미반영 → 단일 통합 ADR-134 제안. framing checkpoint 4 질문 통과 (base/응용 분류: ADR-054 base + ADR-011 응용, 직교 specialization, 단일 통합 사용자 explicit confirm) + plan-only land (Phase 0-9 실행 작업은 사용자 plan review 후). D1-D9 sub-decision + Risks R1-R11 + Gates G1-G7.
>
> **2026-05-13 (직전) — ADR-131 / ADR-042 Implemented 승격 + 4 ADR Deprecated (010 / 032 / 034 / 038) + ADR-133 Proposed 제안 (EventsPanel UX 단순화)**. 본 세션 4 commits: `2d86ea98a` (ADR-042 git mv + ADR-038 본문 보강) / `e2932cc62` (ADR-042 본문 Implemented 보강) / `217ac682a` (ADR-131 Implemented 승격 + ADR-133 ref path 갱신) / 직전 `53bc5d6eb` (ADR-133 제안 + 010/032/034 Deprecated 이동). **ADR-131 Implemented** — Phase 0-8 전수 완결 (events/actions root collection schema + adapter + store + bridge + Inspector UI land. data 영역 Phase 8 사용자 framing 으로 revert 완결). **ADR-042 Implemented (타협)** — Tier 1 text width 추정 제거 100% land + Tier 2/3 본문 ROI 보류 결정 유지 (사용자 결정: "현실적으로 Skia 와 HTML 의 1-2px 를 일치시킬 수는 없음. 그래서 현재는 미완이지만 타협안으로 완료로 이동"). **ADR-133 Proposed** — EventsPanel UX 단순화 base ADR. RAC/RSC 벤치마크 evidence (`~/.claude/plans/rac-rsc-event-callback-benchmark.md`) + 사용자 framing 5 결정 explicit confirm (Q1 onClick deprecation / Q2 onMouseEnter/Leave rename / Q3 callback gap ADR-133 안 흡수 / Q4 mental model 1년차 baseline / Q5 implemented:false 4 종 제거). D1~D9 sub-decision + Phase 0-7 + Gate G1-G7 + Risk R1-R11. ActionsPanel UI 흡수 (ADR-131 Phase 5 G3 partial reverse, schema 영역은 유지). Phase 0-7 실행 작업 + README 갱신 + CHANGELOG 엔트리는 사용자 plan review 후 단계. **4 ADR Deprecated**: 010 (P0/P1 land → ADR-133 D5 흡수, P1.5/P2 → ADR-134) / 032 v2 (events/actions schema → ADR-131 / UI 표면 → ADR-133 D2/D3/D4 / Capability/Recipe/Effect/BindingRef/Condition DSL → ADR-134) / 034 (Panel UX → ADR-133 D1/D2 / 7 섹션 IA → ADR-134) / 038 (사용자 결정 "현재 불필요 + ADR 설계 규칙 부정합 → 재설계 영역").
>
> **2026-05-13 (직전) — ADR-132 Implemented — useCollectionData useAsyncList 정합 + collections sink 통일 + `data_tables` → `collections` rename + Transformer 제거 (8 Phase 전수 완결, commits `12d1ff833..c52fd344f`. -814 LOC net. type-check 3/3 PASS. G6 6-way / G7 5-way grep gate 통과)**. — **ADR-132 (이전 Proposed 본문)**: ADR-131 Phase 8 revert framing ("data_tables = 데이터 단일 SSOT") 의 직접 후속 응용 ADR. (a) `useCollectionData` PropertyDataBinding `source="api"` 분기가 RSP `useAsyncList` 정통 패턴을 우회 (별도 `useEffect` + `apiEndpointData` local useState) 하고 `data_tables.runtimeData` 도 우회 (executeApiEndpoint sink 경로 존재하나 read 측 미연결) 하는 2중 우회 패턴 정합. (b) `data_tables` (snake) / `dataTables` (camel) → `collections` rename — RSP Dynamic Collections 용어 1:1 정합. **rule lock-in (옵션 1)**: `DataTable` Pascal 은 **사용자 노출 (UI component / Editor / Panel / Action 이름 / 디렉토리)** 만 유지, internal Pascal type (`DataTablesMap` / `DataTableState` / `DataTableConfig` / `DataTableData` / `DataTableRow` / `targetDataTable` nested property) 은 `Collection*` rename. 개발 단계라 IndexedDB store drop (migration 코드 없음). (c) **Transformer 3-Level 변환 시스템 전수 제거 (Phase 7 신규)** — 사용자 explicit framing 2026-05-13 "초기 over-engineering, 불필요". `executeTransformer` 외부 caller (events/actions 흐름) **0건** grep 검증 완료. type / IndexedDB `transformers` store / Zustand state+actions / DataTable Panel "Transformers" 탭 / `TransformerList.tsx` 전수 제거 (영향 15 파일, ~700 LOC). ApiEndpoint `responseMapping` 필드가 Level 1 (노코드 mapping) 기능 흡수 — 기능 손실 없음. 대안 A 채택 (useAsyncList.load callback 단일화 + collections sink read 통일 + rename + Transformer 제거) — HIGH 0, MED 5, LOW 5. 8 Phase: Phase 0 inventory + Phase 1 useAsyncList 단일화 (G1) + Phase 2 Legacy collection 결정 (G2) + Phase 3 Canvas 분기 통합 (G3) + Phase 4 cache + collections subscribe (G4) + Phase 5 rename sweep (G6 6-way grep gate: snake / camel / targetDataTable / internal Pascal type / postMessage literal / UI surface allowlist) + **Phase 7 Transformer 제거 sweep (G7 5-way grep gate: Transformer / transformers / TransformLevel류 / 5 actions / TransformerList.tsx 파일 부재)** + Phase 8 Implemented (G5). scope: useCollectionData 내부 정합 + 어휘 rename (코드 31 파일 + targetDataTable 6 파일 + internal Pascal ~10 파일) + Transformer 제거 (15 파일). 별 ADR 분리 (out-of-scope): AI tool createElement dataBinding 구조 정정 W3 / publish ProjectData 직렬화 schema W4 / Element.dataBinding source enum 재평가. 사용자 framing 4 질문 lock-in 통과 + rename scope 확장 + 옵션 1 explicit confirm + Transformer 제거 explicit confirm ([[project-data-tables-ssot-framing]] 2026-05-13).
>
> **2026-05-13 (직전) — ADR-131 Phase 8 — SerializedData / `CompositionDocument.data` 영역 전수 revert (사용자 framing 완결)**. 사용자 framing: "RAC/RSC 컴포넌트에서 사용되는 data 의 SSOT = `data_tables`" + `useCollectionData({ datatableId \| dataBinding })` 통합 소비 + `Element.dataBinding` 은 element 별 binding reference. 제거: `SerializedData` type / `CompositionDocument.data` root field / `setData/addData/updateData/removeData` mutation / `useDocumentData` hook / `migrateLegacyDataBindingToRootData` / `rootDataToLegacyByElement` / `syncDataBindingToRootCollection` / `DataPanel` (디렉토리 전체 git rm) / PanelId "data" / AI tools `createElement` 의 root data sync. ADR-116 §3 partial supersede marker 정정 — `dataBinding` 영역 §3 결정 유지 (events/actions 만 supersede). `Element.dataBinding` 보존 (binding reference). `events` / `actions` root collection 유지 — 기존 SSOT 미존재, root collection 격상 정당. type-check 3/3 PASS, vitest 82/82 PASS.
>
> **2026-05-13 (직전) — ADR-131 Phase 7-revert — `data` store 제거 (사용자 framing 정정 — `data_tables` 중복 개념)**. 사용자 발언 "기존에 이미 data_tables 가 존재했다. 새로 생성한 data 와 중복 개념이다" 정합. DB_VERSION 16 → 17 + `data` store `deleteObjectStore` + `SerializedDataRecord` / `db.data` adapter CRUD 제거 + `syncRootCollectionsToIndexedDB` 의 data fan-out 제거. `events` / `actions` 별 store 는 정당 (기존 미존재) — 유지. `CompositionDocument.data` root field / `SerializedData` type / `DataPanel` / `useDocumentData` 는 schema 영역에서 별도 framing 정리 (현 commit scope 외). metaStore.test DB_VERSION assertion 16 → 17 update. type-check 3/3 PASS.
>
> **2026-05-13 (직전) — ADR-131 Phase 7 land — design §4 D1=(a) → (b) swap (IndexedDB store 3개 신규)**. 사용자 framing ("design_themes 등은 빈 테이블인데 생성되어있음") 정합 — `design_themes / variables / data_tables / api_endpoints / transformers` 패턴 통일. DB_VERSION 15 → 16 + `events / data / actions` 별 store keyPath:`id` + index:`project_id`/`target`(events)/`kind`(3 stores). `persistActiveCanonicalDocument` 가 canonical document save 시 root collection 을 별 store 로 fan-out sync (full-set replacement). DevTools 표시 + cross-project query 일관성 확보. canonical document root field 는 SSOT 로 유지. type-check 3/3 PASS, metaStore.test DB_VERSION assertion 15→16 update.
>
> **2026-05-13 (직전) — ADR-131 Accepted 승격 (events / data / actions 일급 컴포넌트 루트 컬렉션)**. Pencil format 정통에 events / data / actions 카테고리 자체가 없다는 framing 정정 → ADR-116 §3 `x-composition.events|actions|dataBinding` namespace extension 결정을 partial supersede 하고 `CompositionDocument.events|data|actions` root collection 으로 격상 (ADR-110 themes/variables 패턴 정합). Phase 0 inventory baseline (`5a4eab270`) → Phase 1 schema land G1 (`7c7bd69b0`, `SerializedEvent/Data/Action` 신규 타입 + `CompositionExtension` events/actions/dataBinding `@deprecated ADR-131` 마커) → Phase 2 adapter migration G2 (`b51aea868`, `rootCollectionMigration.ts` round-trip 17/17 PASS) → Phase 3 store/bridge API (`7b6bf2057`, 12 mutation surface + 4 hook, 11/11 PASS) → Phase 4 consumer rewrite dual-write (`2e20fe393`, Inspector 5 함수 + AI createElement root mirror) → Phase 5 Inspector UI 3 panel G3 (`80199c8a6`, DataPanel + ActionsPanel 신규) → Phase 6 ADR-116 §3 cleanup G4 (ADR-116 본문 + design breakdown supersede 마커 + `adr131XCompositionGrepGate.test.ts` production runtime direct access 0건 차단). 검증: type-check 3/3 PASS (baseline 602), canonical adapter+store 143/143, grep gate 1/1 PASS.
>
> **2026-05-12 (직전) — ADR-128 Implemented 승격 + completed archive (Cloud backend decommission, auth-only 격하)**. 사용자 명시 정합 ("Cloud 로그인 외에는 제거해도 된다") 으로 cloud data layer 전수 dead 인정. Phase 1 (builder canvas 영역 cloud 호출 25+ 제거, `704350cbb`) → Phase 2 (cloud adapter file 11개 / projectSync / projectMerger / dashboard cloud UI 제거, `a58ae1975`, -2,441 line) → Phase 3 (export/import + TokenService 결정 lock-in, TokenService IndexedDB-native 통일) → Phase 4 (ADR-121~127 part-supersede addendum, ADR-123 in full / 나머지 in part) → Phase 5 (baseline 측정: type-error 699→683 -16 cumulative / 번들 raw 5.4MB / gzipped 1.5MB land-후 reference) → Phase 6 (Status Implemented + README + CHANGELOG). MCP 브라우저 smoke (create/edit/undo) PASS, cloud 호출 0건.
>
> **2026-05-11 (직전) — ADR-126 Implemented 승격 + completed archive**. final authenticated browser smoke 를 fresh Playwright context + seeded dev auth session 으로 통과했다. create/edit/delete/undo/redo/reorder/origin-instance/refresh PASS, IndexedDB canonical document persisted + refresh 유지, rAF median 120.48fps, console/page/http error 0. ADR-126 본문을 `docs/adr/completed/126-element-type-deprecate.md` 로 이동하고 완료 섹션에 반영했다.
>
> **2026-05-11 (직전) — ADR-126 Phase 6 scoped production import audit cleanup land**. `useCanvasElementSelectionHandlers.ts` 와 `useCanvasDragDropHelpers.ts` 의 남은 production `Element` 의존을 `CanvasInteractionNode` contract 로 정리했다. scoped production multiline `Element` import grep 0건, local deprecation lint gate PASS, builder type-check PASS, targeted Vitest 5 files / 18 tests PASS, `pnpm run codex:preflight` PASS. authenticated browser smoke 는 `/signin` redirect 로 계속 차단되어 ADR 완료 승격은 보류했다.
>
> **2026-05-11 (직전) — ADR-126 Phase 6 closure 판정 정리**. 설계 자체는 목적에 맞지만 ADR 완료 판정은 아니다. 당시에는 authenticated browser smoke / scoped final grep audit / preflight / Implemented 승격을 잔여로 기록했다. headless Playwright 는 `/builder/adr-126-final-smoke` 진입 시 `/signin` 으로 redirect 되어 smoke 실행이 차단됐다.
>
> **2026-05-11 (직전) — ADR-126 Phase 6 deprecation lint gate slice land**. `local/no-deprecated-element-import` 를 추가해 현재 compatibility/boundary baseline 외 새 production 파일의 `Element` import 를 ESLint error 로 차단한다. isolated ADR-126 lint gate PASS, stdin negative fixture FAIL 확인.
>
> **2026-05-11 (직전) — ADR-126 Phase 6 deprecation marker slice land**. `unified.types.ts` 의 `Element` 인터페이스에 `@deprecated ADR-126 Phase 6` JSDoc 을 추가해 신규 runtime code 의 canonical `CompositionDocument` / `CanonicalNode` 또는 structural contract 사용 원칙을 명시했다. builder type-check PASS.
>
> **2026-05-11 (직전) — ADR-126 Phase 5 derived-view cleanup slice land**. `canonicalHistoryEvents.ts` 가 `canonicalDocumentToElements(nextDoc)` 대신 traversal visitor 로 undo/redo result snapshot 을 수집하도록 전환했다. `useCanonicalElements()` / `useCanonicalSelectedElement()` production export 와 `canonicalSceneModelLegacy.ts` re-export 를 제거했고, non-boundary derived-view caller 는 0건. builder type-check + targeted Vitest 6 files / 24 tests PASS.
>
> **2026-05-11 (직전) — ADR-126 Phase 5 runtime derived-view hook caller slice land**. `stores/index.ts`, `canvasStore.ts`, `useDeltaMessenger.ts`, `useComponentMemory.ts` 가 `useCanonicalElements()` / `useCanonicalSelectedElement()` 대신 active canonical document traversal 을 사용하도록 전환했다. non-boundary hook caller 는 0건. builder type-check + targeted Vitest 5 files / 12 tests PASS.
>
> **2026-05-11 (직전) — ADR-126 Phase 5 nodes derived-view caller slice land**. 신규 `useCanonicalPanelElements()` 로 Layers/Frames/LayerTree read path 가 `useCanonicalElements()` 대신 active canonical document traversal 을 사용하도록 전환했다. direct `useCanonicalElements()` production caller 는 8 → 5. builder type-check + targeted Vitest 4 files / 21 tests PASS.
>
> **2026-05-11 (직전) — ADR-126 Phase 5 property derived-view caller slice land**. `useCanonicalPropertyRead` / `useCollectionItemManager` 는 `useCanonicalElements()` 대신 active canonical document traversal 을 사용하고, `PropertyCustomId` / `usePresetApply` 는 property read helper 를 재사용하도록 정리했다. direct `useCanonicalElements()` production caller 는 12 → 8. builder type-check + targeted Vitest 4 files / 8 tests PASS.
>
> **2026-05-11 (직전) — ADR-126 Phase 4 legacy scene boundary map alias slice land**. `canonicalSceneModelLegacy.ts` 의 legacy Element map return contract 를 boundary alias contract 로 전환했다. bootstrap fallback boundary semantics 는 유지. builder type-check + targeted Vitest 1 file / 1 test PASS.
>
> **2026-05-11 (직전) — ADR-126 Phase 4 inspector actions cache contract slice land**. `inspectorActions.ts` 의 inspector lookup/children map helpers 와 required state map contract 를 local alias contract 로 전환했다. selected props/style/fill write-through 및 canonical merge semantics 는 유지. builder type-check + targeted Vitest 1 file / 1 test PASS.
>
> **2026-05-11 (직전) — ADR-126 Phase 4 elements page removal local map slice land**. `elements.ts` 의 `removePageLocal` page removal/de-dup maps 를 local alias contract 로 전환했다. page shell removal 및 auto-detach semantics 는 유지. builder type-check + targeted Vitest 1 file / 1 test PASS.
>
> **2026-05-11 (직전) — ADR-126 Phase 4 history actions compatibility map slice land**. `historyActions.ts` 의 cloud compatibility upsert lookup map 을 local alias contract 로 전환했다. canonical history event/diff application semantics 는 유지. builder type-check + targeted Vitest 1 file / 1 test PASS.
>
> **2026-05-11 (직전) — ADR-126 Phase 4 element removal cache contract slice land**. `elementRemoval.ts` 의 removal target lookup, children map, post-removal cache rebuild, multi-remove de-dup map 을 local alias contract 로 전환했다. canonical remove event/history/persistence semantics 는 유지. builder type-check + targeted Vitest 1 file / 3 tests PASS.
>
> **2026-05-11 (직전) — ADR-126 Phase 4 element update cache contract slice land**. `elementUpdate.ts` 의 lookup/children map helper 와 batch rebuild local map 을 local alias contract 로 전환하고 descendant dirty tracking input 을 readonly `{ id }` contract 로 좁혔다. canonical mutation/history/persistence semantics 는 유지. builder type-check + targeted Vitest 1 file / 3 tests PASS.
>
> **2026-05-11 (직전) — ADR-126 Phase 4 history helper read-model slice land**. `historyHelpers.ts` 의 batch/instance/group undo lookup map input 을 generic readonly map contract 로 전환했다. history event payload `Element` boundary 는 유지. builder type-check + targeted Vitest 2 files / 3 tests PASS.
>
> **2026-05-11 (직전) — ADR-126 Phase 4 element loader cache contract slice land**. `elementLoader.ts` 의 minimal state `elementsMap` contract 를 Phase 3 `StoreElementCacheMap` 으로 전환하고 lazy load/unload behavior 는 유지했다. builder type-check + targeted Vitest 1 file / 1 test PASS.
>
> **2026-05-11 (직전) — ADR-126 Phase 4 element indexer contract slice land**. `elementIndexer.ts` 의 page/component/variable index helper map input 과 `ComponentIndex.masterComponents` 를 generic readonly map contract 로 전환했다. builder type-check + targeted Vitest 1 file / 1 test PASS.
>
> **2026-05-11 (직전) — ADR-126 Phase 4 element creation lookup slice land**. `elementCreation.ts` 의 ref master/customId generation lookup helper 를 generic readonly map contract 로 전환하고 raw `Map<string, Element>` helper 회귀를 static test 로 차단했다. builder type-check + targeted Vitest 1 file / 1 test PASS.
>
> **2026-05-11 (직전) — ADR-126 Phase 4 grouping read-model slice land**. `elementGrouping.ts` 의 group/ungroup input 을 generic readonly map contract 로 전환하고 raw `Map<string, Element>` input 회귀를 static test 로 차단했다. builder type-check + targeted Vitest 1 file / 1 test PASS.
>
> **2026-05-11 (직전) — ADR-126 Phase 4 utility read-model slice land**. `layoutInvalidation`, alignment/distribution, element helper lookup 의 map input 을 structural/readonly contract 로 좁혀 store utility 의 full `Element` map 의존을 줄였다. builder type-check + targeted Vitest 2 files / 3 tests PASS. 잔여는 creation/removal/update/indexer/history/inspector/loader consumer 와 bootstrap boundary allowlist 정렬.
>
> **2026-05-10 (직전) — ADR-126 Phase 3 store cache state contract slice land**. `ElementsState.elementsMap` / `childrenMap` 과 `buildIndexes()` cache 생성부를 `StoreElementCacheSnapshot` 기반 deprecated snapshot contract 로 전환하고, `elements.storeCache.static.test.ts` 로 raw `Map<string, Element>` state/buildIndexes 회귀를 차단했다. builder type-check + targeted Vitest 1 file / 1 test PASS.
>
> **2026-05-10 (직전) — ADR-126 Phase 3 scope cleanup**. 현재 코드 재측정 결과 `elementsMap|childrenMap` direct hot-path read 는 닫혔지만, `stores/**` 전체 grep 은 store state 와 inspector/loader/history/utility consumer 를 함께 잡아 Phase 3/4 범위가 섞였다. Phase 3 을 `elements.ts` store state/cache contract 정렬로 좁히고, mutation/action/history/inspector/loader/utility map consumer 는 Phase 4 소유로 재분리했다. 문서 정리만 수행하며 runtime behavior 변경 없음.
>
> **2026-05-10 (직전) — ADR-126 Phase 2 canvas renderer input/bootstrap projection follow-up land**. `rendererInput.ts` 의 render-tree `Element` shape 를 `CanvasSceneNode` contract 로 전환하고, `BuilderCanvas` 의 `getSceneModel*Legacy` fallback/store `Element` import 를 제거했다. legacy bootstrap 변환은 `canonicalSceneModelLegacy.ts` boundary 로 격리. production grep 0건 + builder type-check + targeted Vitest 4 files / 10 tests PASS.
> 잔여는 Phase 3 store-cache 타입, Phase 4 history/inspector/drag-drop/AI/messaging consumer, Phase 5 derived-view/transition alias, Phase 6 final audit 로 재정리.
>
> **2026-05-10 (직전) — ADR-126 Phase 2-D drop target resolver read model follow-up land**. `dropTargetResolver.ts` 의 store `Element` import를 제거하고 `DropTargetNode` structural contract 로 drag/drop target read model, children map, projection helper, reorder helper를 전환. production grep 0건 + builder type-check + targeted Vitest 1 file / 13 tests PASS.
>
> **2026-05-10 (직전) — ADR-126 Phase 2-D table generated editor payload follow-up land**. `TableEditor.tsx` / `TableHeaderEditor.tsx` 의 row/column/cell/group create payload 를 `TableEditorElementPayload` / `TableHeaderElementPayload` structural contract 로 전환하고, `TableHeaderEditor` 의 lookup/customId source 를 canonical property elements 로 전환. production grep 0건 + builder type-check + targeted Vitest 1 file / 6 tests PASS.
>
> **2026-05-10 (직전) — ADR-126 Phase 2-D collection child manager payload follow-up land**. `useCollectionItemManager.ts` 는 `CollectionItemNode`, `ChildItemManager.tsx` 는 `ChildItemPayload` structural contract 로 store `Element` import/cast 와 direct `useStore.getState().elements` read 를 제거. production grep 0건 + builder type-check + targeted Vitest 2 files / 4 tests PASS.
>
> **2026-05-10 (직전) — ADR-126 Phase 2-D generated child editors + tabs actions follow-up land**. 신규 `propertyEditorNode.ts` 의 `PropertyEditorElementPayload` / `PropertyEditorChildNode` contract 로 `ListBoxItemEditor`, `TagEditor`, `TreeItemEditor`, `tabsItemActions`, `TabsEditor` 의 child add payload 와 TabPanel lookup 을 store `Element` import 및 `useStore.getState().elements` direct read 에서 분리. production grep 0건 + builder type-check + targeted Vitest 1 file / 5 tests PASS.
>
> **2026-05-10 (직전) — ADR-126 Phase 2-D preset apply read/write payload follow-up land**. `LayoutPresetSelector/usePresetApply.ts` 의 store `Element` import/cast 를 제거하고 `PresetElementNode` / `PresetSlotElement` structural contract 로 기존 slot 탐지, canonical replace filter, slot create payload 를 분리. production grep 0건 + builder type-check + targeted Vitest 1 file / 4 tests PASS.
>
> **2026-05-10 (직전) — ADR-126 Phase 2-D frame panels read/load follow-up land**. `frameElementLoader.ts` 의 store `Element` import/cast 와 `loadFrameElements()` 의 기존 store 타입 반환을 `FrameElementNode` structural contract 로 전환. `FramesTab` / `FrameElementTree` 는 `PanelNode` 기반 frame tree read/delete/click props 를 소비하도록 정리. G2-D frame slice grep 0건 + builder type-check + targeted Vitest 5 files / 45 tests PASS.
>
> **2026-05-10 (직전) — ADR-126 Phase 2-D panels/interaction read-model core land**. `PanelNode` / `CanvasInteractionNode` contract 를 도입하고 Properties/LayerTree read path, selection/context menu/drag/hover/scroll interaction 을 Builder store `Element` import 에서 분리. interaction input 은 `sceneNodesMap` / `sceneChildrenByParent` 를 소비하며 frame body 호환을 위해 `CanvasSceneNode.layout_id` transition alias 를 보강. G2-D core grep 0건 + builder type-check + targeted Vitest 11 files / 82 tests PASS. 당시 canvas 잔여는 최신 renderer input/bootstrap follow-up 에서 제거.
>
> **2026-05-10 (직전) — ADR-126 Phase 2-E preview boundary core land**. `preview/App.tsx`, `preview/utils/layoutResolver.ts`, `services/messaging.ts`, `utils/urlGenerator.ts` 를 preview/message/url 전용 contract 로 분리하고 Builder store `Element` import/cast 를 제거. G2-E core grep 0건 + builder type-check + targeted Vitest 2 files / 9 tests PASS. 당시 renderer fallback 잔여는 최신 renderer input/bootstrap follow-up 에서 제거.
>
> **2026-05-10 (직전) — ADR-126 Phase 2-B layout contract core land**. `CanvasLayoutNode` layout contract 를 도입하고 `workspace/canvas/layout/**`, `scene/layoutCache.ts`, `hooks/useLayoutPublisher.ts` 를 Builder store `Element` import 에서 분리. `PixiPageRendererInput` legacy production symbol 제거. G2-B core grep 0건 + builder type-check + targeted Vitest 10 files / 63 tests PASS. 당시 renderer/BuilderCanvas 잔여는 최신 renderer input/bootstrap follow-up 에서 제거.
>
> **2026-05-10 (직전) — ADR-126 Phase 2-C renderer input/ref resolution core land**. `canonicalRefResolution.ts` 와 `resolvers/canonical/storeBridge.ts` 를 `Element` 전용 helper 에서 `CanonicalRefResolvableNode` generic path 로 전환하고 `createSkiaRendererInput()` 이 `CanvasSceneNode` scene graph 를 직접 resolve 하도록 정리. G2-C core grep 0건 + builder type-check + targeted Vitest 9 files / 113 tests PASS. 당시 renderer fallback 잔여는 최신 renderer input/bootstrap follow-up 에서 제거.
>
> **2026-05-10 (직전) — ADR-126 Phase 2-A Skia/scene core land**. `CanvasSceneNode` / `CanvasSceneGraph` projection 을 추가하고 `CanonicalSceneModel` 이 `sceneNodes` / `sceneNodesMap` / `sceneChildrenByParent` 를 expose 하도록 전환. Skia render bridge/command stream 은 `rendererInput.elementsMap|childrenMap` 대신 canonical scene maps 를 소비. G2-A grep 보조 gate 0건 + builder type-check + targeted Vitest 18 files / 152 tests + browser/FPS smoke median 120.5fps PASS. 당시 BuilderCanvas/renderer fallback 잔여는 최신 renderer input/bootstrap follow-up 에서 제거.
>
> **2026-05-10 (직전) — ADR-126 설계 진행내역 정합화**. ADR-126 본문/breakdown/inventory 의 Phase 1 prerequisite(ADR-123/124/125)와 Phase 2 prerequisite(ADR-127)을 분리 표기하고, store-cache bucket을 "자동 완료"가 아니라 direct read 0 + store state 타입 전환 잔여로 정정. README row도 Phase 0+1 완료 / Phase 2-6 잔여 / Phase 2 진입 가능 상태로 유지.
>
> **2026-05-10 (직전) — ADR-127 (Canonical-native traversal helper + scene model 재설계) Implemented 승격 — base ADR 직렬 land 완료**. 본 세션 (Auto mode) 진행: ADR-126 Phase 2 진입 직전 framing 4 의문 raise → 사용자 (b) 옵션 선택 → ADR-127 (α) 통합 제안 → 5 agent 병렬 dispatch (codex review + 4 Explore — Phase 0 inventory / Phase 2 hot path 분석 / Phase 4-5 + ADR-124 followup / scene caller 영향) → Phase 1 helper API 6 신설 (`canonicalTraversalHelpers.ts` + 28/28 unit test) → Phase 2 scene model 재설계 (Element[] → CanonicalNode[] + boundary 격리) → Phase 3 verification (type-check FULL TURBO + targeted vitest 30/30 + preflight FULL TURBO + console error 0) → Implemented 승격. **ADR-126 Phase 2 진입 가능 상태** (dependency baseline ADR-122 + Phase 1 prerequisite ADR-123/124/125 + Phase 2 prerequisite ADR-127 모두 Implemented).
>
> **2026-05-10 (직전) — ADR-127 Proposed 제안** (ADR-126 Phase 2 진입 직전 framing raise 결과 base ADR 분리). ADR-126 Phase 2 진입 시 발견된 4 본질 framing 의문 (작업량 70 file vs design 추정 28 file 의 2.5배 / Element vs CanonicalNode shape mismatch — flat parent_id+order_num+tag vs nested children+type / resolver helper API 부족 — `getChildren/getParent/getAncestors/findByPath/getNodeMap/getChildrenByParent` 미존재 / scene model `Element[]` expose 가 workspace scope 안 → 자체 재설계 필수) → 별도 base ADR 제안로 prerequisite 명시화. ADR-127 4 Phase (helper 6 신설 → scene model 인터페이스 재설계 → caller swap 동반 → verification) + HIGH 0 + MED 5. ADR-126 Phase 2 진입은 ADR-127 Implemented 후로 갱신. memory `feedback-adr-essence-priority-over-formal-pass` (drift root 선행) + `feedback-adr-consolidation-burden-not-essence` (자연 그루핑) + `feedback-adr-dependency-direction-stale-baseline` (fork checkpoint 4 질문) 인용.
>
> **2026-05-10 (직전) — ADR-126 Phase 1 (canonical-native model 검증) G1 PASS**. base 3 closure 잔존 검증 3-축 PASS + Element 타입 production import 37 file 카테고리 매핑 + annotation 기반 161 file 분류 + canonical-native API hot path 커버 가능 판정 + FPS baseline 측정 (median 120.5fps idle ≥60fps gate -5% bound 114.4 충분 여유) + type-check FULL TURBO. ADR-127 제안로 Phase 2 진입 prerequisite 갱신.
>
> **2026-05-10 (직전) — ADR-123/124/125 base 3 모두 Implemented 승격 완료**. ADR-123 cloud schema canonical-primary (Cloud migration 002 deployment 별도). ADR-124 canonical event sequence undo/redo primary (type 삭제 + historyActions cleanup 은 v2 안정화 후 followup). ADR-125 외부 contract canonical-native 도달 (Phase 2-a + 3 + 4 + 5 + 6 verification — FPS 96-120 idle ≥60fps gate + console error 0 + preflight FULL TURBO PASS). **Phase 2-b 의도된 skip**: fullTreeLayout 내부 elementsMap.get() 이 이미 canonical-native consumer (single-pass derive) → raw traversal 변경은 O(1)→O(depth) 회귀 위험 + 의미적 진전 미미. **ADR-126 응용 진입 가능 상태** (base 3 prerequisite 충족).
>
> **2026-05-10 (직전) — ADR-123/124/125/126 Proposed / ADR-122 후속 cleanup 4 ADR 동시 제안**. ADR-122 closure 후 잔존 영역을 4 base/응용 ADR 으로 분할 제안 (fork checkpoint 4 질문 통과 후 lock-in). ADR-123 Cloud document-level row schema 단일화 (HIGH 1, 마이그레이션 H 대응 G1 migration window). ADR-124 Canonical-only history entry schema (legacy snapshot field 제거 + `composition-history` DB v1→v2 migration / HIGH 0). ADR-125 Render input canonical-native contract (layout engine map shape 제거 + Preview UPDATE_ELEMENTS receive 제거 + order_num closure ADR-122 HC.5 / HIGH 0, 성능 M Phase 2 benchmark gate). ADR-126 Element type deprecate (응용 ADR — ADR-123/124/125 모두 Implemented prerequisite / HIGH 2, base 분리로 위험 누적 차단). 의존 그래프: 123/124/125 직교 base (병렬 제안/실행 가능), 126 응용 (base 셋 prerequisite). 4 ADR 동시 설계로 baseline framing 자동 승계 (ADR-111/112 사례) 차단. 4 architect agent 병렬 dispatch + 본인 직렬 마감. codex review (effort high) 본문 정합 layer 9/9 closure (FAIL 4 inventory/E라벨/DB version/수치 + WARN 5 row schema/path/RLS/deprecation/selfcheck).
>
> **2026-05-09 — ADR-122 Implemented / Canonical-only runtime 전환 및 legacy mirror 제거 완료**. ADR-116/118/119/120/121 이후 남은 canonical-first hybrid runtime을 정리하기 위해 내부 Builder mutation/read/render/preview path에서 mutable legacy `Element[]` mirror를 제거하고, legacy 생성은 cloud/export/import compatibility boundary로만 격리하는 계획을 추가했다. Phase 0 inventory를 607 raw hit 기준으로 freeze하고 latest cleanup 후 462 raw hit로 축소했다. Phase 1 mutation wrapper legacy write-back 제거, Phase 2 selected element legacy fallback cut/bootstrap fallback + exported lookup selectors canonical-first 전환 + LayerTree/LayersSection/FramesTab tree expansion/hydration fallback/resolution fallback/StylesPanel/style hooks/generic/items/simple/specialized/TableEditor/single-read/specialized editor/Slider child sync/Component-Frame slot section/LayoutPresetSelector/PropertiesPanel/useCanonicalPropertyRead fallback/useCollectionItemManager children read/BuilderCore direct traversal page-shell bridge/PagesSection direct traversal page-delete bridge/pageFrameBinding/frameLayoutCascade/inspector lookup/style-fill preview fallback/elementCreation-instance-TableHeader lookup/elementLoader page fallback/page activation hydration fallback/elements merge-replace selection props fallback/page shell-remove-move fallback/selection hierarchy direct traversal lookup/elementRemoval target collection/instanceActions lookup/elementUpdate pre-read/items action lookup/history compatibility sync/active snapshot helper removal/TextEdit live traversal mutation/ComponentsPanel-PropertyCustomId-TreeItem canonical source cleanup stale map 차단, Phase 3 Preview active `UPDATE_CANONICAL_DOCUMENT` sync + useIframeMessenger direct traversal selection/dedupe + useDeltaMessenger canonical count + performanceMonitor traversal count + useComponentMemory canonical read/subscription guard + useCanvasElements/useCanvasSelectedElement canonical read + Skia canonical-derived read-only input/source marker/pageIndex/store map fallback/canonical scene model/subscription guard + drag/drop interactive canonical map + auxiliary drop/selection/hover/scroll/StoreRenderBridge/context-menu/central pointer/drop target read-model slice + legacy canvas surface 제거, Phase 4 Preview inbound recovery와 unused full-snapshot messaging/coalescing facade cleanup, mutation/history source canonical-first 전환, History serialized diff/event undo-redo 및 add/remove/group canonical node event replay 적용, canonical full-replace prune/runtime smoke, `canonicalLegacyStoreCacheBridge`/`recoverElementsSnapshot` 제거와 direct fallback cleanup으로 direct legacy `state.elements` grep 74→0 축소, page-shell bridge preservation/deleted-page anti-resurrection, Runtime Compare Mode canonical Preview sync, Preview canonical-empty render guard, ADR-113/116 grep gate recovery, add/update/remove store helper canonical-before-cache closure, exact G6 builder/shared commands, full Phase 6 browser smoke와 `pnpm run codex:preflight` PASS를 진행했다. G0-G6와 final closure review를 완료했고 ADR 본문은 `completed/` archive로 이동했다. scope는 internal runtime canonical-only 전환이며, Cloud physical `pages`/`elements` schema 제거는 별도 decision gate로 분리한다. 구현 상세: [breakdown](../design/122-canonical-only-runtime-legacy-mirror-removal-breakdown.md), [inventory](../design/122-canonical-only-runtime-legacy-mirror-removal-inventory.md).
>
> **ADR-122 closure audit follow-up**: add/update/remove store helper가 derived
> store cache를 먼저 mutate한 뒤 canonical document를 맞추던 잔존 순서를 제거했다.
> `elementCreation`/`elementUpdate`/`elementRemoval`은 canonical mutation wrapper를
> 먼저 호출하고 `elements`/`elementsMap`/`childrenMap` cache를 이후 갱신한다.
> Main closure commit은 `d72b85441`이며, 커밋 직전 `pnpm run codex:preflight`
> 재실행으로 guard/format/type-check 통과를 확인했다.
> 관련 문서 동기화 commit은 `470b616ed`이다.
>
> **2026-05-08 — ADR-121 Implemented / IndexedDB legacy surface cleanup 완료**. ADR-120 이후 `composition` IndexedDB에 남은 dormant surface를 제거했다. `metadata` sync store/API, duplicate `composition.history` store/API, consumer 없는 `designVariables` adapter mismatch를 제거하고 `DB_VERSION` 15 delete-only cleanup으로 `metadata`/`history`/`design_variables` stale store를 삭제한다. active stores(`projects`, `documents`, `design_tokens`, `design_themes`, `data_tables`, `api_endpoints`, `variables`, `transformers`)와 별도 `composition-history` DB는 유지한다. [당시 IndexedDB 스키마](https://github.com/rblood79/composition/blob/4020f82c07f532475a40294607af6ae5a6e54c0b/docs/reference/schemas/INDEXDB.md)는 v15 current schema로 재작성했다. 구현 상세: [breakdown](../design/121-indexeddb-legacy-surface-cleanup-breakdown.md), [inventory](../design/121-indexeddb-legacy-surface-inventory.md).
>
> **2026-05-08 — ADR-120 Implemented / Legacy mirror persistence cleanup 완료**. ADR-120은 ADR-111/112/113/116/118/119 이후 남은 local `pages`/`elements`/`layouts` mirror persistence를 제거했다. production runtime `db.pages/elements/layouts` project-state call site 0건, `DatabaseAdapter.pages/elements/layouts` public surface 제거, IndexedDB `pages`/`elements`/`layouts` objectStore 삭제와 `DB_VERSION` 14 upgrade를 완료했다. Cloud physical schema drop은 별도 migration 승인 전까지 `CompositionDocument`에서 파생한 cloud compatibility projection boundary로만 허용하고, legacy-only cloud download는 remote `pages/elements` rows를 one-shot `CompositionDocument`로 변환해 local `db.documents.put()`만 수행한다. 구현 상세: [breakdown](../design/120-legacy-mirror-persistence-cleanup-breakdown.md), [inventory](../design/120-legacy-mirror-persistence-inventory.md).
>
> **2026-05-08 — ADR-119 Implemented / Page/Layout order mirror cleanup 완료**. ADR-119는 ADR-116 `documents` primary와 ADR-118 `children[]` order SSOT 이후 남은 `pages.order_num`, `layouts.order_num`, page/layout `metadata.order_num` runtime mirror를 제거했다. PageTree/Preview/Frames/page create/bootstrap/IndexedDB/API compatibility 경로는 canonical root `children[]` source order를 primary로 사용하고, Cloud physical column은 별도 migration 전까지 adapter boundary에서 call-time derived field로만 남긴다. ADR 본문은 `docs/adr/completed/119-page-layout-order-mirror-cleanup.md`로 이동했다.
>
> **2026-05-07 — ADR-118 Implemented / children[] structural order SSOT 전환 완료**. ADR-118은 page 추가 순서 hotfix를 page 전용 보정으로 끝내지 않고, Pencil-compatible parent `children[]` index를 page/frame/group/component origin/ref instance/slot descendants 전체 structural order의 SSOT로 승격했다. Phase 0 inventory와 allowlist를 확정하고, Phase 1 canonical order helper/store action surface, Phase 2 Page/root order cutover, Phase 3 LayerTree/Skia/Preview/Publish read path cutover, Phase 4 canonical-primary drag/drop/write path, Phase 5 component/ref materialization source-order 보존, Phase 6 non-adapter runtime `order_num` primary sort quarantine을 닫았다. Skia drag/drop final commit과 structural-only batch update는 canonical `children[]` splice를 먼저 수행하고 legacy `parent_id`/`order_num` row는 export mirror로 파생한다. PageTree DnD는 update rank/source order로 canonical page slot을 materialize하고, Browser smoke는 seeded local IndexedDB canonical document에서 refresh 후 page source order, derived page mirror order, Body child order, Skia canvas render를 확인했다. ADR 본문은 `docs/adr/completed/118-children-array-order-ssot.md`로 이동했다.
>
> **2026-05-05 — ADR-116 post-cutover fix 군 폐기 (12 commits rollback)**. 사용자 환경에서 누적 회귀 ("프로젝트가 너무 꼬여서 복구 불능" / page→body→frame 적용 후 새로고침 시 body 사라짐) 로 2026-05-03 에 land 했던 post-cutover persistence / canonical frame scope / Layout Preset / Style Panel write-through fix 군 + 그 위에 쌓인 build error 정합화 시리즈 + canonical-hydration page-frame binding fix 3종을 통째 폐기했다. main HEAD `eacedead7 → 225532ea9` (force push, 12 commits 폐기). cutover (`dc498e539` ~ ADR-116/111/113 Implemented 처리) 자체는 보존하며, ADR-116 본문 §Status 에 rollback 주석 추가하여 폐기 영역 (element 생성 후 refresh persistence + FramesTab/Skia body 중복 + `legacy-slot-hoisted` Slot 복원 + Layout Preset Slot 누적 + Style Panel Layout section write-through gap) 을 잔존 debt 로 재분류했다. 폐기 commits history 는 `backup/before-rollback-eacedead7-2026-05-05` branch 에 보존. ADR-116/111/113 Status `Implemented` 표시 자체는 유지. baseline `225532ea9` 에서 dashboard 진입 + 새 프로젝트 생성 + page/body 표시 정상 검증 (browser smoke). frame 적용 시나리오는 baseline 검증 미수행 (잔존 debt).
>
> **2026-05-03 (ROLLED BACK 2026-05-05)**: ~~ADR-116 post-cutover frame persistence/render/style fix~~ — 2026-05-02 direct cutover 후 사용자 가시 회귀 5건을 canonical SSOT 기준으로 닫았던 작업. element 생성 후 refresh persistence / FramesTab body 중복 / Layout Preset Slot 누적 / frame body/Slot Style Panel Layout section write-through. targeted vitest pass 했지만 사용자 browser-side 추가 회귀 발견 → 2026-05-05 rollback 결정. 본 fix 들이 다룬 root cause 는 본 ADR 의 잔존 debt 로 재진입 필요.
>
> **2026-05-02**: **ADR-116 Implemented + ADR-113 Implemented + ADR-111 Implemented + CompositionDocument final SSOT closure**. 개발 단계 결정에 따라 feature flag, backup/rollback, runtime DB migration 을 제거하고 canonical primary 를 기본 경로로 고정했다. ADR-116: IndexedDB `documents` store / `DatabaseAdapter.documents` / canonical-only hydrate / canonical store persistence / export-import `ProjectExportData.document` 까지 land 하여 `CompositionDocument` canonical schema 를 최종 SSOT 로 승격했다. 잔존 compatibility projection 도 제거해 export/import payload 는 `pages`/`elements` 를 싣지 않고, Builder hydrate 는 DB `pages`/`elements`/`layouts` fallback 을 타지 않으며, DB batch export/import / `_meta` migration API / `getByLayout` / `layout_id` index 도 제거했다. ADR-113: `runTagTypeMigration` / `normalizeLegacyElement` 제거, Phase 4 direct cutover, Phase 5 legacy mirror field quarantine, Element/shared type schema cleanup, broader raw fixture key bucket 0건으로 종결했다. ADR-111: `VITE_FRAMES_TAB_CANONICAL`/`migrationP111`/dev migration UI 제거, FramesTab/PageLayoutSelector canonical read 고정, `PanelSlot`/`BottomPanelSlot` → `PanelArea`/`BottomPanelArea` rename, `useLayoutsStore`/`layoutActions` 본체 삭제, G5 Pencil import/export adapter + 5 fixture roundtrip 검증까지 완료했다. 완료 ADR 본문 111/113/116 은 `docs/adr/completed/` archive 로 이동했다. 검증: ADR-116 residual projection targeted builder vitest 5 files / 16 tests PASS, shared export canonical project vitest 1 file / 4 tests PASS, ADR-111 Pencil adapter/import registry targeted builder vitest 3 files / 24 tests PASS.
>
> **2026-05-02 (직전)**: **ADR-116 Phase 5 G6-2 closure ✅ + framing drift 검증 + 본문 진행 로그 sync**. G6-2 third slice 진정 root cause 확정 (`canonicalMutations.ts` wrapper API ESM circular import — `useStore` 직접 import 가 `elements.ts → canonicalMutations → stores/index → elements.ts` chain 발생) + DI pattern (callback registration) fix land. wrapper 외부 시그니처 변경 0 (caller 16 site 무수정), logic 변경 0 (DI 만). G6-2 first slice (Preview canonical fallback) + second slice (history parity 자동 cover) + third slice (DI circular import 차단) 모두 land. 검증: setup fail 영역 10/10 PASS + canonical 광역 99/99 + adapter canonical 175/175 + G4 grep gate baseline 0 유지 + type-check exit 0.
>
> **2026-05-01**: **ADR-116 Phase 5 G7 Extension Boundary preflight 착수 + Phase 4 G5 raw 45 기록**. ADR-116 은 Phase 0 G1, Phase 1 G2, Phase 2 G3, Phase 3 G4 grep gate 를 통과했고, Phase 4 G5 legacy runtime field quarantine 은 raw exact gate `360 → 45` 까지 축소했다. 단 G5 raw 0 미도달로 정식 Phase 5 G6/G7 gate 는 blocked 유지. G7 preflight 로 `CanonicalDocumentActions.updateNodeExtension(nodeId, patch)` + canonical store `x-composition.events/actions/dataBinding/editor` write surface 를 land 했고, function callback / Symbol / non-JSON runtime object / circular payload 저장을 dev warn + skip 으로 차단했다. 검증: canonical/adapters vitest 8 files / 125 tests PASS + `pnpm run codex:preflight` PASS.
>
> **2026-04-30 — ADR-012/900 root archive cleanup + ADR-114 Superseded archive + ADR-116-first realignment**. ADR-012/900은 ADR root active queue에서 `completed/` archive로 이동했다. ADR-012는 ADR-900 이후 legacy residual로 Superseded 처리하고, ADR-900은 Accepted baseline으로 completed archive에 등록했다. ADR-111 은 ADR-112 base 위의 frame authoring 편의 확장(P3-ε/P3-ζ)을 사용자 브라우저 회귀 검증으로 닫고, `duplicateLayout` immediate merge, `deleteLayout` orphan page-ref cleanup, Page frame binding live invalidation 을 G3 slices #1~#3 로 보강한 뒤 `In Progress` 로 유지한다. 단, 남은 G3 canonical-native cascade / G4 legacy adapter 0 / G5 Pencil parity 는 ADR-116 G2/G5/G6 이후 재개한다. ADR-113 Phase 4 write-through 및 Phase 5 hybrid cleanup 도 ADR-116 canonical store/API + field quarantine 이후로 재정렬한다. ADR-114 는 standalone imports resolver 계획을 폐기하고 `completed/` Superseded archive 로 이동했다. DesignKit scope 는 ADR-115 로 무효화됐고, P5-D/P5-E imports resolver/cache 는 ADR-116 + ADR-111 G5 로 흡수한다. 완료 104→106 / 부분 완료 8→7 / 미구현 7 유지 / 합계 119→120.
>
> **세션 45 이전**: **ADR-110 Implemented: Canonical `themes`/`variables` 필드 Land Plan 전체 종결**. Phase 1 (read-only snapshot adapter, G-A 통과 — 2026-04-27 오전) + **Phase 2 (write-through + resolver + round-trip + 시각 회귀 0, 동일 세션 종결)**. ts-3.1 `applyCanonicalThemes(doc, setters)` + `ThemeConfigSetters` DI + BuilderCore env-flag entry (`53906e26`) → ts-3.2 `resolveCanonicalVariable(ref, doc)` + Gate G-B(b) light/dark `resolveToken` 동등 contract (`0e63a807`) → ts-3.3 round-trip 통합 4 tests (themes+variables 동시 + 멱등 + BC + Gate G-B 통합 pipeline) (`e99f1054`) → ts-3.4 Chrome MCP dev runtime 검증 (Builder Skia 2562×1768/CSS 토큰 정상/error overlay 0/페이지 reload BC) → ts-3.5 env flag `VITE_ADR110_P2_THEMES_WRITE_THROUGH` rollback 경로 (ts-3.1 동시 land). Gate G-A + G-B(a/b/c) 전원 통과. 검증: type-check 3/3 + canonical adapter vitest 111/111 (themes 18 + variables 23 + integration 47 + 기타 23) + db 142/142 PASS. ADR-903 §3.10 phase 미명시 gap 해소 — `themes`(ADR-021 Tint/dark mode) + `variables`(ADR-022 TokenRef) 가 canonical document 정합 SSOT 구조로 land. 본 세션 누적 main land 9 commits (`940ff0c4` → `09ce2536`). README 완료 102→103 / 미구현 8→7 / 합계 116 유지.
>
> **세션 23 이전**: **ADR-902 Implemented: Workspace Dot Background Layer**. 축 1 (DOM+CSS `background-image` 2-layer base + cursor glow) + 축 2 (Skia `clearFrame` / `present` / `renderLegacy` 3 call site `Color4f(0,0,0,0)` 투명화) 동시 land. **Body Spec SSOT 편입** (BodySpec `{color.base}` + `SHELL_ONLY_CONTAINER_TAGS` body lowercase + `BUILDER_ALIAS_MAP` alias) 로 3경로(Canvas/Preview/Publish) theme 대칭 복구 + `isBody` 하드코딩 override / `!isBody` 가드 / `BODY_THEME_MAP` 전부 제거. Gate G1(런타임 무간섭 a-d) + G2(Skia 투명화 안전성 a-c) 전원 PASS. UX 후속: glow idle fade-out 1s (Google Stitch 패턴) + `.dot-background--base { --dot-color: var(--fg-disabled) }` 시맨틱 확정. 후속 debt 4건 (D1 Publish spec className / D2 createDefaultBodyProps literal / D3 body.fills runtime-ignore / D4 SkiaRenderer.backgroundColor cleanup) 은 **ADR-109** 로 이관. Commits: `3256c8a7` `f367fd89` `25ddda93` `76a34f1d` + UX 튜닝. 검증: type-check 3/3 PASS. README 완료 98→99 / 미구현 10→9 / 합계 116 유지.
>
> **세션 22 이전**: **ADR-908 Implemented: D3 Fill SSOT 마지막 debt 완결 (동일 세션 9 commits)**. VariantSpec 의 `background/backgroundHover/backgroundPressed/backgroundAlpha/selectedBackground*/emphasizedSelectedBackground/outlineBackground/subtleBackground` 10 필드 + `IndicatorModeSpec.background/backgroundPressed` 2 필드 전수를 `FillTokenSpec` (fillStyle × state 2축) + `FillStateTokens` 단일 소스로 치환. Phase 전체 흐름: Phase 0 inventory (baseline 32건) → Phase 1 FillTokenSpec 타입 도입 → Phase 2 dual-read seam (variantSpecToFillTokens/resolveFillTokens) → Phase 3-A-1 (5 renderer/util consumer) → Phase 3-A-2 (31 component spec shapes) → Phase 3-B (IndicatorModeSpec seam) → Phase 4-a pilot (Button) + bulk 82 spec python script migration → Phase 4-b+c (VariantSpec/IndicatorModeSpec legacy 타입 삭제 + seam accessor 축소). **G4 Gate 3-way grep 전수 0** (variantSpec.\* / \\bvariant.\* / im.\* 각 0건). CSSGenerator snapshot 82 bit-identical 보존 (legacy 삭제에도 CSS output 동일). 검증: specs 327/327 + type-check 3/3 패키지 PASS + 117 CSS 재생성. Commits: `feebb1b8` `ccf7ae86` `14a0b59d` `fac5c9e7` `b25893d9` `52b84784` `c455113b` `050729ab` (+ Phase 0 `f2c8bd5d`). ADR-936 (Fill Spec Schema SSOT) Charter 종결. README 완료 96→97 / 미구현 11→10 / 합계 115 유지.
>
> **세션 18 이전**: **ADR-107 Implemented + Spec SSOT 100% 완결 선언 + ADR-036 Fully Implemented 달성**. Codex 4 라운드 리뷰 7건 반영 후 ADR-107 (Preview/Publish `:root` + body 대칭 복구 via shared-tokens) Phase 1-5 + Gate G1-G6 전원 통과. Chrome MCP 3 탭 (Builder `2123360908` / Preview `2123360930` / Publish `2123360933`) 실측 — 3축 `:root` computed fontFamily 동일 DEFAULT 체인 / firstFamily = Pretendard / fontSize = 16px / lineHeight = 24px 확증. Preview body fontFeatureSettings `cv02~cv11` 보존 + Publish BC 0. Builder cascade override (`@layer base < @layer shared-tokens`) 발생하나 1st family 동일성 유지. **ADR-079 README status stale 복구 (Proposed → Implemented, 본문 정합)**. Spec SSOT 해체 ADR 체인 섹션 갱신 — ADR-036 "Fully Implemented" 재승격 근거 충족 기록 (5축 + primitive 14 + RSP 정합 6 + audit Charter 2 + base typography 2 = 전원 Implemented, debt 0). 코드 3 파일 변경 (shared-tokens.css / preview/index.tsx / messageHandler.ts) + ADR-107 문서 2건 + README. 커밋 `a82bd9f3` push 완료. 검증: type-check 3/3 FULL TURBO + specs 205/205 + builder 247/247 + shared 52/52 PASS. README 완료 92→93 / 미구현 10→9 / 합계 110 유지.
>
> **세션 17 이전**: **ADR-082 Addendum A6 — debt 3건 전원 종결**. P1-1 cross-check Phase 5 readToggleGroups 통합 (`abfa2729`) + P1-2 padding/margin shorthand 4-way uniform fallback (`6d01f564` builder 242→247) + P1-3 WONTFIX (TextField/CheckboxGroup sizes.md 공급이 UX 이미 충족). ADR-082 debt 0 도달.
>
> **세션 16 이전**: **ADR-082 Implemented**. Style Panel Spec Consumer 통합 완결. Chrome MCP MVP 인프라 구성 + 10 Spec × 4 section 실 UI 검증으로 Gate G4 공식 통과. Addendum A4 (A1 useTransformAuxiliary 부모 Spec fallback + A2 useFillValues scope + B vitest P5 G4 matrix) 기반 위에 A5 (Chrome MCP 실측) 로 Status Proposed → Implemented 전환. 검증: type-check 3/3 + specs 205/205 + builder 242/242 + Chrome MCP 실 UI 10/10 PASS.
>
> **세션 15 이전**: **ADR-056 Implemented**. Phase 1-2 (`e0739205`) 에 이어 Phase 3-5 완결. `useThemeMessenger.sendBaseTypography` + Preview `messageHandler` `THEME_BASE_TYPOGRAPHY` 수신 + `useIframeMessenger` PREVIEW_READY 초기 전송 + `ThemesPanel` Typography 섹션(Font / Size / LineHeight PropertySelect) + `publish/styles/index.css :root` Pretendard 체인 + `utils.ts` / `styleConverter.ts` 의 `rootFontSize` 를 `getRootComputedStyle().fontSize` 로 교체 (ADR-021 tint/neutral/radiusScale 패턴 확장). Gate 4/4 PASS (Spec 정합 / Publish Pretendard / rem 연동 / 기존 테마 복원). 검증: type-check 3/3 + specs 205/205 + builder 227/227 + shared 52/52 PASS.
>
> **세션 14 Step 5 완결 (이전)**: **ADR-105-d Implemented: @sync 37→0 완전 청산 + ADR-105 Charter 전체 종결**. Proposed 발행(이번 세션 초반) 직후 implementer 세션으로 Phase 0~4 즉시 완결. 9건 전원 정당화 주석 교체: F4 2건 (Badge.css:407 BadgeSpec.sizes 파생 / ListBox.css:99 Generator state selector 미지원) + F5 factory 2건 (DateColorComponents.ts:123 / FormComponents.ts:416 D2 경계 정당화) + F5 builder 5건 (cssComponentPresets:708 / implicitStyles:183 / utils.ts 1520 자연 해소 + 1521/1529/1568 Spec SSOT 미러링 정당화). **@sync 실경고 마커 0건 도달** (formerly @sync 역사 서술만 잔존). BC 0%, 런타임 코드 0, 시각 0. 편집 7 파일 +34/-12. **ADR-105 Charter 완결**: 37건 = Step1 a(6) + Step2 b(10) + Step3 c(6) + Step4+5 d(9) + 2026-04-21 기타 6 = 37. **@sync + skipCSSGeneration 양 Charter 모두 종결**. 검증: type-check 3/3 FULL TURBO + specs 205/205 + builder 227/227 + shared 52/52 PASS. README 완료 88→89 / 미구현 12→11 / 합계 108 유지. 다음 단계: ADR-056 Base Typography Decision 확정 / ADR-082 Style Panel Spec Consumer.
>
> **세션 13+ Step 4 완결 (이전)**: SSOT 체인 SPEC화 Step 4 병렬 P4 완결 + ADR-106 Charter 전체 종결. ADR-105-c + ADR-106-d 병렬 Proposed + Implemented. **105-c**: F2 6건 전수 처리 — 자연 해소 5건 (Tag 2 / SelectValue 1 / ListBox 2) + 실질 정합 2건 (F2-6 GridListItem borderRadius **삼자 정합 복구** Spec/CSS/resolver 모두 8px 통일, Builder Skia 시각 0 + Preview D3 대칭 복구 6→8px / F2-7 ListBoxItem lineHeight 주석만 + resolver 전환 후속 대기). **106-d**: G4 3건 최종 분류 — Tag(106-b 완결) + SearchField(false 재확증, G4 제외) + Field(G2 정당화). **ADR-106 Charter Addendum 3**: 총계 27→26 조정 + G4 debt 0 + sub-ADR 106-a~d 전체 완결. **skipCSSGeneration 감사 사이클 전체 종료**. 누적 @sync 해소 28/37 = **76%** (Step1:6 + Step2:6 + Step3:10 + Step4:6). 검증 type-check 3/3 + specs 205/205 PASS.
>
> **세션 13+ Step 3**: **SSOT 체인 SPEC화 Step 3 병렬 P3 완결 + G3 debt 완전 청산**. ADR-105-b + ADR-106-c 병렬 Proposed + Implemented (architect 2 + implementer 2). **105-b**: F1 spec-to-spec 10건 해소 — `fieldSizes.ts` (FIELD_FAMILY_SIZES: ComboBox/Select/NumberField/SelectIcon 공유) + `tabSizes.ts` (TABS_SIZE_CONFIG: Tab/Tabs 공유) primitives 2건 신설. Option A 4건 (primitives 이관) + Option C 6건 (설명 주석). TextField xs:18 vs Button xs:20 불일치로 BUTTON_FAMILY_HEIGHTS 재사용 불가 판정. **106-c**: G3 잔존 유일 Label 시나리오 B (G2 재판정) 채택 — base.css `--label-font-size` CSS 상속 메커니즘 보존 + ADR-059 Tier 3 예외 등록 + Label.css 주석 확장 (22줄) + Label.spec 주석 3줄. **G3 debt 1→0 완전 청산** (ADR-106 Charter Addendum 2 에 반영 필요). 누적 @sync 해소 22/37 = 59% (Step 1-3 6+6+10). 검증 type-check 3/3 + specs 205/205 PASS. README 완료 84→86 / 미구현 11 / 합계 103→105.
>
> **세션 13+ Step 2**: **SSOT 체인 SPEC화 Step 2 105 F4/F2 + 106-b 통합 해소**. ADR-106-b Proposed + Implemented 동일 세션 완결 (architect → implementer 체인). TagGroup.css 307줄 전수 조사 결과 **spec token 파생 100% (독자 수치 0)** — ColorPicker 보다 완전한 G2 정당 케이스. Button ↔ TagGroup Tag sizes 1:1 완전 동일 확증. ADR-059 Tier 3 예외 표 TagGroup 행 강화 + TagGroup.css:148/150 F4 주석 2건 + Tag.spec.ts:57/65/76/77 F2 주석 **4건** (예상 2건 초과) 설명 주석 교체. **총 @sync 6건 해소** (105 F4 2건 + F2 4건). BC 0%. 검증 type-check 3/3 + specs 205/205 PASS. 누적 @sync 해소 12건 (Step 1 6건 + Step 2 6건) / 전체 37건 중 32%. README 완료 83→84 / 미구현 11 / 합계 102→103.
>
> **세션 13+ Step 1 완결**: **SSOT 체인 SPEC화 Step 1 병렬 P1 완결**. ADR-105/106 Charter 2건 + 후속 sub-ADR 105-a/106-a 2건 전부 Implemented. architect + implementer agent 각 2명 병렬 실행 (총 4 agent). **105-a 실구현** (`BUTTON_FAMILY_HEIGHTS` primitives 신설 + Input/Select/SelectTrigger/DatePicker `@sync` 주석 4건 교체 + utils.ts stale 주석 2건 삭제, 6건 @sync 해소, BC 0%). **106-a 실구현** (G3→G2 재판정 — CSSGenerator RAC 내부 selector / pseudo-element / orientation 분기 미지원 확증 → ADR-059 §Tier 3 예외 표 4건 공식 등록 + ColorPicker.css `@spec-align` 주석 14줄, CSS 값 불변). ADR-106 Charter Addendum 1: G3 5→1 / G2 9→13. 검증: type-check 3/3 + specs 205/205 PASS. README 완료 81→83 / 미구현 13→11 / 합계 102 유지. 다음 단계 — Step 2 병렬 P2 (105-b F1 spec-to-spec + 105-d / 106-b TagGroup @sync F4 연동).
>
> **세션 13**: **ADR-104 Implemented** (098-f 슬롯). Card 시리즈 네이밍 RSP/S2 정합 감사 완결. Phase 0 재조사: Card/CardView/CardPreview S2 공식 이름 완전 일치 확증. CardHeader/CardContent/CardFooter = S2 범용 슬롯 대비 Card-prefix 구체화 이름 — D3 Compositional Architecture 정당화. BC 재평가: 6개 식별자 전체 BC HIGH. 대안 A (정당화 유지) 채택 — BC 0%. spec 파일 ADR-104 주석 sweep 5건 + README ADR-104 Implemented 추가. **ADR-098-f 슬롯 완결 → ADR-098 전체 완결 (098-a~f 6개 슬롯 완료)**. 검증: type-check 3/3 + specs 205/205 + builder 227/227 + shared 52/52 PASS.
>
> **세션 12 이전**: **ADR-103 Implemented** (098-e 슬롯). CheckboxItems/RadioItems 정당화 — RAC 공식 미존재 composition 고유 D3 layout 중간 컨테이너. Phase 0 BC 재평가: 시나리오 B 확인. 대안 A (정당화 유지) 채택 — BC 0%. ADR-098-e 슬롯 완결. 검증: type-check 3/3 + specs 205/205 + builder 227/227 + shared 52/52 PASS.
>
> **세션 11 이전**: **ADR-099 Addendum 099-f Part 2 완결**. `CollectionRenderers.tsx` `renderMenu` 에 section/separator 분기 추가 — `isMenuSectionEntry` → `<AriaMenuSection><AriaMenuHeader>` + `isMenuSeparatorEntry` → `<AriaMenuSeparator>`. R-A2 Menu 한정 + R-A3 scope 축소 해소. breakdown 문서 갱신. 검증: type-check 3/3 + specs 205/205 + builder 227/227 + shared 52/52 PASS.
>
> **세션 10 이전**: **ADR-101 Implemented** (098-b 슬롯). ComboBox 자식 네이밍 RSP 정합 — BC 재평가: ComboBoxItem BC 0% (ADR-073 items SSOT 이관 확증, RAC alias 이름 동일) + ComboBoxTrigger 정당화 유지 (HIGH BC 회피). Phase 1 (ComboBoxItem runtime 주석 sweep 2 파일) + Phase 2 (ComboBoxTrigger selfcontained 정당화 섹션, code-level 증거 3건) + Phase 3 (README ADR-101 Implemented 추가). ADR-098-b 슬롯 완결. 검증: type-check 3/3 + specs 205/205 + builder 227/227 + shared 52/52 PASS.
>
> **세션 9 참고**: ADR-099 Implemented (Phase 4-6 완결). Phase 4 (`b0cb9153`): items-manager UI "Section 추가" 버튼 + Menu per-section selectionMode/selectedKeys UI + "Separator 추가" + LayerTree virtual children section 그룹. Phase 5 (`485898d6`): GridList section shapes + GridListSpec.childSpecs HeaderSpec 추가 + Menu types (StoredMenuSection/StoredMenuSeparator) + 테스트 29건 추가 (205/205 PASS). Phase 6 (현재 커밋): Preview 경로 SelectionRenderers.tsx ListBox section 분기 (`isListBoxSectionEntry` → `<AriaListBoxSection><AriaHeader>`) + R-A1 해소 + Status Implemented 전환. 잔존 HIGH 위험 없음. 후속: Addendum 099-e (Menu overlay shapes) / 099-f (GridList/Menu Preview DOM 경로). 검증: type-check 3/3 + specs 205/205 + builder 227/227 + shared 52/52 PASS.
>
> **세션 8 참고**: ADR-099 Phase 1-3 완료 + ADR-100 Implemented + ADR-098 Implemented. 상세: 세션 8 아카이브 참조.

> - **2026-04-21 ADR-099 Implemented (098-c 슬롯)** — Collection Section/Header 확장 — ListBox/GridList/Menu. items discriminated union + Hybrid section 엔트리 채택 — items SSOT 체인 6번째 확장. BC 영향 0%. 6 Phase 전부 완결: P1~~P3 (`e435d8b3`→`c53eee53`, 세션 8) + P4~~P6 (`b0cb9153`/`485898d6`/현재, 세션 9). specs 205/205 PASS. Addendum 099-e (Menu overlay shapes — DOM/CSS 전용 채택, R-A3 해소) + Addendum 099-f Part 1 (GridList Preview, R-A2 GridList 해소) + Addendum 099-f Part 2 (Menu Preview section/separator, R-A2 Menu 해소) 전부 완결. 잔존 후속: 099-c (GridListLoadMoreItem async) / 099-d (SubmenuTrigger 중첩 Menu).
> - **2026-04-21 ADR-096 Implemented** — ComponentSpec `defaultWidth?/defaultHeight?` Schema 확장 + `packages/specs/src/primitives/elementDefaults.ts` 신설(HTML 30 tag). 5 spec 1:1 이관 (Button/Input/Select/TextArea/Image) + `utils.ts:461/1428` DEFAULT_ELEMENT_WIDTHS/HEIGHTS Record 2건 완전 삭제. `LOWERCASE_TAG_SPEC_MAP` → `engines/tagSpecLookup.ts` hoist. **`rg "Record<string, number>" {utils,cssResolver}.ts` = 0건 → ADR-086 G4 완결 (3 파일 Record 0)**. ADR-091 Addendum 1 후속 debt 해소. 4 커밋 체인 `a5489f5a`→`4a0b7f86`. 검증: type-check 3/3 + specs 166/166 (snapshot 변동 0) + builder 227/227 PASS, BC 영향 0%.
> - **2026-04-21 ADR-095 Implemented** — Propagation schema 확장: `PropagationRule.styleValue/skipIfSet` 2 optional 필드 추가 + `parentProp` optional 완화. `buildPropagationUpdates`/`resolvePropagatedProps` 양쪽 engine 에 고정 주입 rule 처리 + `shouldSkipByConflict` 헬퍼. CardHeader→Heading flex:1 / CardContent→Description width:100% propagation 이전 완료 → `implicitStyles.ts` cardheader/cardcontent 2 분기 완전 제거. **ADR-092-A1 후속 debt 해소 + 재사용 가능 인프라 구축**. ADR-094 Addendum 1 (App.tsx TagList 수동 예외 제거) + ADR-091 Addendum 2 (DateField dfHeights SSOT, `SizeSpec.intrinsicHeight?` 신규) 동시 완료. 검증: type-check 3/3 + specs 166/166 + builder 227/227 PASS, cardheader/cardcontent 분기 0 건.)
> - **2026-04-20 ADR Review Layer 0 (Infra, not ADR)** — 설계 품질 self-improvement 4-Layer Promotion Pipeline 중 L0 완료. `.claude/rules/adr-writing.md` 반복 패턴 선차단 체크리스트 seed 4줄 (introduced 2026-04-20, review 2026-10-20) + `.claude/scripts/adr-review/{writer,validate}.mjs` (writer 4/4 tests, validate 9/9 PASS) + `docs/adr/reviews/` backfill 9 (20 issues: 4C/16H across 9 fixed taxonomy) + `review-adr` skill Phase 4.5 자동 영속화 wire. L1(Hypothesis 패턴 추출) · L2(Shadow advisory) · L3(Enforced) 후속 ADR 대기. 커밋 12건 (`4c3590a6`→`160730bb`). [초기 설계](https://github.com/rblood79/composition/blob/45129dcf1009aef29f60eb5940f8bb3a3ae66389/docs/reference/schemas/ADR_REVIEW_LAYER0.md)와 [현행 기록 형식](../reviews/README.md)을 구분한다. 실행 계획은 ADR review logs의 시점 기록으로만 보존한다.
> - **ADR-057~062** (Spec SSOT 체인) — Phase 1~4 전부 완료. skipCSSGeneration 55개 → Tier 3 예외(9개) 확정
> - **ADR-063** — SSOT Charter (**Accepted 2026-04-21**) — `.claude/rules/ssot-hierarchy.md` 정본 반영. 후속 ADR 체인(057~~062/078/079/083~~100/102) 정합 land 로 Gate 없이 합의 완료 승격
> - **ADR-064~070** — 전부 Implemented (shapes variant 제거, Panel 제거, Tabs/Menu items SSOT, Style Panel Skia-native, 입력 violation 완화, MenuItem CSS SSOT)
> - **ADR-071** — Implemented 2026-04-18. Generator `containerStyles` 인프라 + `{color.raised}` TokenRef + Menu 정방향 복원 (ADR-070 Addendum 1 debt 청산). 10 commits.
> - **ADR-072** — Implemented 2026-04-18. `_hasChildren` 컨벤션 SSOT + 13개 Shell-only 이동 + 2개 SYNTHETIC 제거
> - **ADR-073** — Implemented 2026-04-18. Select/ComboBox items SSOT + 자식 Element 소멸 + `renderMenu` wiring 정리 (ADR-070 Negative 해소). ADR-066/068 패턴 확장, 12 commits.
> - **ADR-074** — Implemented 2026-04-18. 캔버스 입력 파이프라인 SSOT 재편 P1~P5. observe 본체 p50 1.1ms/0.8ms. Addendum 2: longtask 실측으로 체감은 범위 밖 확증 → ADR-075 이관
> - **ADR-075** — Implemented 2026-04-18. Render longtask fan-out 해체 — Phase 0 prod 실측으로 Gate 충족, Phase 1~~5 구현 skip. prod `longtask.render` p99 dev 19742ms → **57ms (-99.7%)**, `longtask.input` p95 dev 621ms → **87ms (-86%)**, viol100ms 100%→2.5%. ADR-069 종결 패턴 재현 (dev scheduler.development.js 오버헤드가 dev stall 의 주 기여자). Codex 1~~3차 리뷰 반영 완료.
> - **ADR-076** — Implemented 2026-04-18 (P1~~P7 종결, Codex 1~~6차 리뷰 17건 반영). ListBox items SSOT + containerStyles 하이브리드 해체 **(듀얼 모드 + 혼합 금지)**. items SSOT 체인(ADR-066/068/073) 마지막 컬렉션 완결. **커밋 체인**: P1 `8fe38661` types+G0 / P2 `3c3bce19` Spec containerStyles+CSS base 삭제 / P3+P4 `699edadd` 3-path routing+canonical 14+itemsActions 3 / P5 `0a9d80b2` migrateCollectionItems 오케스트레이터+ListBox migration 14 / P6 `2fdc2205` Factory items+LayerTree items+registry pre-hook+ListBoxPropertyEditor / P7 Skip(Popover.css:30 이미 정합). **핵심 산출**: `registry.ts` `getCustomPreEditor` pre-generic hook 신설(spec-first early return 우회) + `ListBoxPropertyEditor.tsx` Field 자식 감지 → 섹션 filter / `useLayerTreeData.ts:213` props.items 기반 virtual children / `applyCollectionItemsMigration` 3종 공통 오케스트레이터 + 부모 단위 원자 판정 + Text/Description subtree 직렬화 + DFS orphan / 혼합 감지 console.warn. SSOT 복귀 실질 약 20% (컨테이너 base + size cssVars), 수동 유지 약 80% (`ListBoxItem.spec` 부재로 자식 selector emit 불가). **검증**: type-check 3/3 × 5회 + 101 tests 회귀 0 (canonical 14 + itemsActions 8 + shell-only 53 + migrateCollection 14 + migrateSelectCombo 12). Chrome MCP 시각 검증은 후속 Addendum.
> - **ADR-078** — Proposed 2026-04-19. ListBoxItem.spec 신설 + Generator 자식 selector emit 확장. ADR-076 후속 대기 1번 해제. Menu/MenuItem 분리 구조(ADR-068/071) 를 ListBox↔ListBoxItem 에 재현하여 item metric(padding/lineHeight/borderRadius/sizes)을 D3 SSOT 로 복귀시키고, `02bf697f` 에서 도입된 임시 workaround(`ITEM_PADDING_X/Y`, `LINE_HEIGHT` render.shapes 내부 하드코딩) 해체. Generator 자식 selector emit 확장은 GridList/Select/ComboBox/Tabs 후속 ADR 에 재사용. 수동 `ListBox.css` 유지 비율 80%→~30%. 대안 A(ListBoxItem.spec + Generator 확장) 채택 — HIGH 0. 4 Phase: Spec 신설 / Generator 자식 selector / 통합(ListBox.render.shapes 참조) / CSS 해체.
> - **ADR-079** — Implemented 2026-04-19. Spec defaults read-through + Layout primitive SSOT 완전화. ADR-078 post-fix 잔존 workaround 4종(수동 `align-items` / factory 중복 주입 / Style Panel Spec 무시 / `rearrangeShapesForColumn` 블랙리스트) 구조적 해체 종결. 커밋 체인 5건 (P1 `8a944f9b` / fix ListBox variant fallback `a0e89efa` / P2 `8bb7109b` / P3 `9b6c5230` / P4 `e639b8d8`). MCP 실측 G1/G2 PASS — 기존 ListBox instance (store.props.style 미저장) 선택 시 Style Panel Flex direction 토글 = column 정확 표시 (lucide-stretch-horizontal `data-selected="true"`). ContainerStylesSchema 에 `alignItems` + `justifyContent` 추가, ListBoxItemSpec.containerStyles 신설 (4속성 리프팅 — display/flexDirection/alignItems/justifyContent), `useContainerStyleDefault` hook fallback 체인, Factory 중복 주입 제거 + implicitStyles drift 감지 vitest 3/3, `COLUMN_REARRANGE_TAGS = {Checkbox,Radio,Switch}` 화이트리스트. type-check 3/3 + vitest 506/506 + build:specs 109 files + snapshot 1 updated. D3 symmetric consumer 3경로(Preview CSS / Canvas Skia / **Style Panel**) 완전 대칭화 + migration 불필요.
> - **ADR-080** — Implemented 2026-04-20. Layout engine containerStyles Spec direct read-through — `implicitStyles.ts:668-676` listbox 분기 하드코딩(display/flexDirection/gap/padding) 해체. `resolveContainerStylesFallback(tag, parentStyle)` export 된 testable seam 신설 + `ListBoxSpec.containerStyles` 직접 read-through + TokenRef `resolveToken()` 경유(예: `{spacing.xs}`→4). 구 drift test(`implicitStyles-listbox.test.ts`) 삭제 + `resolveContainerStylesFallback.test.ts` 7 tests 로 교체(전략 A). **커밋**: P1+P2 `16c52e27`. **검증**: type-check 3/3 + vitest 176/176 PASS. Gate G3 구조적 입증 — resolved 수치(display:"flex"/gap:2/padding:4) 가 기존 하드코딩 값과 동일 → 시각 결과 identical, drift 구조적 불가. ADR-081 C3 계약: helper 는 export seam 유지 필수 (tokenConsumerDrift.test.ts 진입점).
> - **ADR-082** — **Implemented 2026-04-22 (세션 16)**. Style Panel Spec Consumer 통합 — `containerStyles` / `composition.*` fallback chain. 109 Spec × 4 section 매트릭스 조사 + 대안 A (3-tier fallback) 채택 — HIGH 0. P1 cssVarToTokenRef / P2 createResolver 3-tier / P3 6 hook fallback (5/6 + 1/6 의도 스킵 = 6/6 scope 결정) / P4 useLayoutAuxiliary alignItems-justifyContent / P5 Chrome MCP 10 Spec 검증. Addendum A3 (ADR-083 Spec 불변 해제) → A4 (A1 useTransformAuxiliary 부모 Spec fallback + A2 useFillValues scope + B vitest P5 G4 matrix) → **A5 (Chrome MCP 실 UI 10/10 PASS)** 로 Status 전환. 커밋 체인: `5f1c47a4` → `c02d857c` → 세션 16 후속. ADR-080 P1 pattern 확장 + ADR-081 C4 scope 자동 확장 효과. 검증: type-check 3/3 + specs 205/205 + builder 227→242/242 + Chrome MCP 실측 10/10 PASS.
> - **ADR-083** — **Implemented 2026-04-20** (Phase 0-11 전부 land, 11 commit `20914c93`→`9675a3e6`). Layout Primitive 리프팅 + Skia consumer 일반화. Phase 0 인프라(LOWERCASE_TAG_SPEC_MAP + 10 필드 + `applyImplicitStyles` 공통 선주입 layer + listbox 중복 호출 제거) + Phase 1~11 archetype 리프팅. **63 spec 중 56 리프팅, 7 spec R8 이관**: Calendar/ProgressBar/Meter (분기 `display: flex` override → grid 충돌) + SelectTrigger/Breadcrumbs (분기 `display: flex` override → inline-flex 무시). Phase 1 보너스: CSSGenerator `containerHasColors` 분리 — color 필드 있을 때만 variants/defaultVariant skip, layout-only containerStyles 는 5-variant 색상 블록 유지 (InlineAlert 지원). Phase 9 overlay no-op(schema 미지원). ADR-082 Addendum A3 "Spec 내용 불변" 해제 land. 검증: type-check 3/3 + builder 217/217 + specs 166/166 매 Phase PASS, snapshot 의도된 update 만. **R8 후속 ADR 필요**: implicitStyles 하드코딩 분기 해체 (7 spec 완전 SSOT 복귀).
> - **ADR-084** — Proposed 2026-04-20. implicitStyles 하드코딩 분기 해체 (5 spec 완전 SSOT 복귀). ADR-083 R8 이월 작업 — Calendar/ProgressBar/Meter (분기 `display:flex` 직접 할당이 archetype `grid` 및 ADR-083 Phase 0 선주입 spec 값을 override) + SelectTrigger/Breadcrumbs (분기 `display:flex` 직접 할당이 archetype `inline-flex` override). 대안 B (spec containerStyles 를 실제 구조 값으로 선언, archetype 유지) 채택 — HIGH 0. 대안 A(archetype 재분류) HIGH 1 (classification 체계 붕괴) + 대안 C(완전 해체) HIGH 2 (spec 모델 확장 필요) 기각. Phase 0: `ContainerStylesSchema.flexWrap` + `CONTAINER_STYLES_FALLBACK_KEYS` 확장 + CSSGenerator `emitContainerStyles` 처리. Phase 1-4: Calendar/ProgressBar+Meter/SelectTrigger/Breadcrumbs 분기 해체. 3 세션 6h. archetype table 무변경, 비즈니스 로직(size-based padding/gap/children 처리) 잔존 → 완전 SSOT 는 후속 ADR. SelectTrigger/Breadcrumbs spec 값 `inline-flex` → `flex` 수정 동반 (ADR-083 Phase 8/11 선입견 교정).
> - **ADR-088** — Implemented 2026-04-20. SizeSpec.columnGap? 신규 필드 + SLIDER_COL_GAP Record 해체. ADR-086 Addendum 1 직접 해소. `SizeSpec.columnGap?` optional 필드 신설 + `SliderSpec.sizes.{sm,md,lg,xl}.columnGap = 16/16/20/20` + `CSSGenerator.generateSizeStyles` column-gap emit 확장 + `implicitStyles.ts:1611` 소비처 `specSizeField` 전환. **Preview/Canvas 대칭 복원** (이전 Canvas 16/16/20/20 vs Preview `gap:4` shorthand 비대칭 → 양쪽 16/16/20/20). `rg "Record<string, number>" implicitStyles.ts` = **0건** (ADR-086 G4 완결). 검증: type-check 3/3 + specs 166/166 (Slider snapshot 1 updated) + builder 217/217 PASS. 대안 A 채택 — HIGH 0.
> - **ADR-081** — Implemented 2026-04-20. TokenRef resolved-value build-time drift assertion. `packages/specs/src/renderers/__tests__/tokenSnapshot.test.ts` 신설(G1, spacing/radius/typography 34 token resolved 값 `.snap` 고정) + `apps/builder/.../tokenConsumerDrift.test.ts` 신설(G2, C1/C2/C3 3경로 cross-reference, 9 tests/7 snapshots). G3 실증: `spacing.xs` 4→6 임시 변경 → C2/C3 snapshot mismatch FAIL + C1 매핑 PASS 유지 (정확한 drift 위치 리포트 확인). 원복 후 specs 152/152 + builder 185/185 + type-check 3/3 PASS, 빌드 시간 +9%(<10%). **커밋**: G1+G2+G3 `491b39d4`, gitignore chore `4dd617a4`. ADR-079 P3.2 식별자만 검증 한계 구조적 해소. ADR-080 P1 export seam 의존 계약 R1 MED 충족 확인.

---

## 2. 완료 ADR 절 원문 (구 `### 완료`)

최근분 bullet + 나머지 표. 표의 **비고** 열이 패딩 폭발의 원인이었다 (최장 셀 14KB — ADR-912 행).
새 대시보드의 완료 표는 ADR·제목·상태·일자 4열로 줄였고, 비고 서술은 아래에 보존한다.

### 완료

- [ADR-208](../completed/208-radar-radial-grid-controls.md) — **Implemented 2026-09-09**.
  radar/radial 제어 prop 7개(`showSpokes`·`gridRings`·`fillGrid`·`fillArea`·`startAngle`·`endAngle`·`labelKey`)를
  더하되, 이미 있으나 **live 경로에 안 닿던** `visibleWhen` 을 `ResolvedField`→`GenericFieldRenderer` 로
  이어 차트 종류별로만 노출한다. ADR-207:190 이 남긴 "gridType 이 radar 전용인데 모든 차트에 보인다" 와
  `Card.binding.ts:110` 의 죽은 선언이 함께 살아났다. shadcn 예제 커버리지 33 → 45/70.
  G2 차등 오라클(값을 바꿔 scene 이 달라지는지)이 grep 으로 쓴 조건 표를 세 번 정정 —
  `stackType`(line·pie 누락) · `innerRadius`(radar 누락) · `startAngle`/`endAngle`(radar·pie 과다 노출).
  번들 gz builder +1,183 B / publish +696 B, frame p95 Δ radar −0.3ms / radial −0.5ms. live 11/11.

- [ADR-175](../completed/175-viewport-interaction-scheduling.md) — **Implemented
  2026-07-31**. `ViewportInteractionSession`으로 continuous input과 external command의
  viewport commit 경계를 통합했으며 ADR-172/173의 scene/culling/raster/cache는 변경하지
  않았다.

#### [001](../completed/001-state-management.md) — Zustand State Management

- **상태**: Accepted
- **완료일**: 2024-01
- **비고**: 기반 아키텍처

#### [002](../completed/002-styling-approach.md) — ITCSS + tailwind-variants

- **상태**: Accepted
- **완료일**: 2024-01
- **비고**: 기반 아키텍처

#### [003](../completed/003-canvas-rendering.md) — PixiJS Canvas Rendering

- **상태**: Superseded
- **완료일**: 2026-02-05
- **비고**: CanvasKit/Skia 메인 렌더러 전환 완료, PixiJS 이벤트 전용

#### [004](../completed/004-preview-isolation.md) — iframe Preview Isolation

- **상태**: Accepted
- **완료일**: 2024-01
- **비고**: 기반 아키텍처

#### [005](../completed/005-css-text-wrapping.md) — CSS Text Wrapping

- **상태**: Implemented
- **완료일**: 2026-03-03
- **비고**: Phase 1~3 전체 완료

#### [006](../completed/006-child-composition-remaining.md) — Child Composition Pattern

- **상태**: Implemented
- **완료일**: 2026-02-24
- **비고**: 49/62 spec 완료, Table/Tree 2개 보류, Phase 5 Known Issues 잔존

#### [007](../completed/007-project-export.md) — Project Export/Import

- **상태**: Implemented
- **완료일**: 2026-01-02
- **비고**: 100% 완성

#### [008](../completed/008-layout-engine.md) — 캔버스 레이아웃 엔진 전환 (전략 D)

- **상태**: Implemented
- **완료일**: 2026-02-17
- **비고**: Taffy WASM 단일 엔진 전환 완료

#### [014](../completed/014-fonts.md) — Fonts 실행 계획

- **상태**: Implemented
- **완료일**: 2026-03-05
- **비고**: Phase A+B+C+C2+D+E 전체 완료 (FontRegistryV2 + 멀티파일 Export)

#### [017](../completed/017-css-override-ssot.md) — React-Aria CSS Override SSOT

- **상태**: Implemented
- **완료일**: 2026-03-04
- **비고**: M3 38개 제거, 107개 CSS 치환, Tint Color System 도입

#### [018](../completed/018-component-css-restructure.md) — 컴포넌트 CSS 구조 재작성

- **상태**: Complete
- **완료일**: 2026-03-07
- **비고**: Phase 1~3 완료 (utilities.css + button-base + inset -249줄), Phase 4 스킵

#### [022](../completed/022-s2-color-token-migration.md) — React Spectrum S2 색상 토큰 전환

- **상태**: Accepted
- **완료일**: 2026-03-05
- **비고**: Phase 1~5 완료, M3→S2 토큰 rename + CSS↔Skia 불일치 해소

#### [023](../completed/023-s2-component-variant-props.md) — 컴포넌트 Variant Props S2 전환

- **상태**: Accepted
- **완료일**: 2026-03-05
- **비고**: Phase 1+2+3 완료, Badge 19 variants, ToggleButton S2, Button premium/genai

#### [025](../completed/025-s2-named-color-palette.md) — S2 Named Color Palette 확장

- **상태**: Accepted
- **완료일**: 2026-03-08
- **비고**: Phase 1~3 완료 (12색x2=24토큰, tokenResolver, Badge 19 variants), Phase 4 잔여

#### [028](../completed/028-builder-css-scope-isolation.md) — Builder CSS 스코프 격리

- **상태**: Implemented
- **완료일**: 2026-03-07
- **비고**: Phase 0+1 완료 (`[data-context="builder"]` 전환 + 변수 30→21 축소)

#### [024](../completed/024-s2-css-variable-migration.md) — CSS 변수명 S2 체계 전환

- **상태**: Superseded
- **완료일**: 2026-03-09
- **비고**: ADR-022/028/029에서 `--bg`/`--fg`/`--accent`/`--border` 4축 체계로 전환 완료

#### [029](../completed/029-builder-css-dead-code-cleanup.md) — Builder CSS Dead Code 정리

- **상태**: Complete
- **완료일**: 2026-03-07
- **비고**: Phase 1-3 완료 (유령변수 138건 치환 + dead code 24건 + 모놀리식 CSS 분리)

#### [029](../completed/029-text-edit-overlay-improvements.md) — Text Edit Overlay UX 개선

- **상태**: Accepted
- **완료일**: 2026-03-08
- **비고**: Phase 1(전환 애니메이션) + Phase 2(이벤트 기반 위치 추적) 구현 완료. ADR-027 후속

#### [021](../completed/021-theme-system-redesign.md) — 테마 시스템 개편 — Tint + Tailwind

- **상태**: Accepted
- **완료일**: 2026-03-09
- **비고**: Phase A+B+C+D+E 전체 완료 (Radix accent 오버라이드 포함)

#### [030](../completed/030-s2-spectrum-only-components.md) — S2 전용 컴포넌트 마이그레이션

- **상태**: Implemented
- **완료일**: 2026-03-09
- **비고**: Phase 0~4 전체 완료 (22개 컴포넌트 + 23 Property Editor + metadata 통합)

#### [031](../completed/031-card-s2-migration.md) — Card S2 마이그레이션

- **상태**: Implemented
- **완료일**: 2026-03-09
- **비고**: Phase 1~3 완료 (Variant 통일 + CardPreview/Footer + cardType 변형)

#### [033](../completed/033-css-property-ssot-consolidation.md) — CSS 속성 SSOT 통합 — 구조 변수화

- **상태**: Implemented
- **완료일**: 2026-03-11
- **비고**: Phase 0~3 완료 (M3 잔여 제거 + Input/Button/Label/FieldError 변수화)

#### [037](../completed/037-workspace-scene-runtime-rearchitecture.md) — Workspace Scene Runtime 재구성

- **상태**: Implemented
- **완료일**: 2026-03-13
- **비고**: Phase 0~6 완료 (SceneSnapshot, SelectionModel, invalidation packet, store split)

#### [035](../completed/035-workspace-canvas-refactor.md) — Workspace Canvas Runtime 리팩토링

- **상태**: Implemented
- **완료일**: 2026-03-13
- **비고**: Phase 0~8 완료 (baseline 수집, invalidation/panel runtime test gate, WASM 분리)

#### [039](../completed/039-page-scoped-rendering.md) — Multi-page Canvas Page-Scoped Rendering

- **상태**: Implemented
- **완료일**: 2026-03-13
- **비고**: Phase 0~6 완료 (document/page snapshot 분리, visible page Pixi/Skia 렌더링, page-scoped invalidation)

#### [040](../completed/040-visible-page-delta-runtime.md) — Visible Page + Delta Runtime 전환

- **상태**: Implemented
- **완료일**: 2026-03-14
- **비고**: Phase 0~6 완료 (snapshot recovery 분리, atomic activation, delta-first store/preview 계약)

#### [036](../completed/036-spec-first-single-source.md) — Spec-First Single Source — CSS 자동 생성

- **상태**: **Superseded by 142**
- **완료일**: 2026-03-16
- **비고**: Phase 1~4 완료 (CSSGenerator 확장 + SIZE_CONFIG 제거 + 단순/복합 컴포넌트 CSS 전환) 이력 보존. 2026-07-08: 컴포넌트당 spec 파일을 D3 SSOT 로 둔 메커니즘은 ADR-142 로 폐기 — D3 SSOT 는 이제 catalog(`COMPONENT_RULES_TABLE`) + theme/tokens root collection. ADR-142 §R8/G7 재평가 이행

#### [047](../completed/047-s2-popover-overlay-alignment.md) — S2 Popover/Overlay CSS 정합성 정렬

- **상태**: Implemented
- **완료일**: 2026-03-26
- **비고**: Layer 1+2 완료 — DatePicker/DateRangePicker 버그 수정 + Popover/Tooltip 계열 S2 패턴 정렬 (7개 CSS)

#### [045](../completed/045-s2-property-editor-alignment.md) — S2 Property Editor 프로퍼티 정합성 정렬

- **상태**: Implemented
- **완료일**: 2026-03-29
- **비고**: ADR-046에 통합 완료

#### [046](../completed/046-s2-contract-expansion-form-colorfield-tabs.md) — S2 계약 확장 — Form, ColorField, Tabs

- **상태**: Implemented
- **완료일**: 2026-03-29
- **비고**: Form/ColorField/Tabs + Tooltip/Popover/Breadcrumbs/Menu overlay props E2E 완료

#### [048](../completed/048-declarative-props-propagation.md) — S2 선언적 Props Propagation

- **상태**: Implemented
- **완료일**: 2026-03-29
- **비고**: Phase 0~5 완료. 26개 Spec 등록. WebGL+Skia+Factory 3경로 통합 (CSS/Preview 경로 미구현, labelPosition 전파 미구현)

#### [043](../completed/043-selection-drag-alignment.md) — Selection Drag Alignment

- **상태**: Implemented
- **완료일**: 2026-03-30
- **비고**: Phase 0~6 완료 (drag lifecycle, drop target resolver, drop indicator, reorder commit, Escape cancel)

#### [049](../completed/049-canvas-drag-drop-pencil-parity.md) — Canvas Drag & Drop Pencil 패턴 정합성

- **상태**: Accepted
- **완료일**: 2026-04-01
- **비고**: Phase A~D 완료 (deferred commit, spring 보간, drop indicator 개선, cross-container reparenting)

#### [050](../completed/050-container-overflow-property.md) — Container Overflow 프로퍼티 (Figma 스타일)

- **상태**: Implemented
- **완료일**: 2026-04-03
- **비고**: 에디터 UI(Appearance 섹션) + Preview CSS + 해칭 패턴 시각화 + body clipChildren 특수 처리 완료

#### [052](../completed/052-s2-props-api-alignment.md) — S2 Props API 정합성 마이그레이션

- **상태**: Implemented
- **완료일**: 2026-04-05
- **비고**: Phase 1~3 완료 — 이름 변경 4건 + formatOptions 통합 -7 + showValue 제거 -3 + autoCorrect 타입 (순 -10 props)

#### [053](../completed/053-s2-props-coverage-expansion.md) — S2 Props 커버리지 확장

- **상태**: Implemented
- **완료일**: 2026-04-05
- **비고**: Phase 1~5 완료 — size XL 17개 + contextualHelp/labelAlign/isEmphasized + staticColor auto + 개별 S2 props

#### [055](../completed/055-event-registry-ssot.md) — 이벤트 레지스트리 SSOT 통합

- **상태**: Implemented
- **완료일**: 2026-04-06
- **비고**: Phase 1~3 완료 — EVENT_REGISTRY 정본 도입, 수동 정의 제거, 타입 어서션 제거

#### [044](../completed/044-project-renaming-xstudio-to-composition.md) — 프로젝트 리네이밍 xstudio → composition

- **상태**: Implemented
- **완료일**: 2026-04-07
- **비고**: Phase 1~6 완료 — GitHub repo + 패키지명 + 131파일 변경 + 문서 + 인프라 일괄 전환

#### [163](../completed/163-builder-panel-structure-standardization.md) — 빌더 패널 표준 구조화 — 레퍼런스(Properties/Styles) 기반 전 패널 DOM/클래스/CSS 정본 통일

- **상태**: Implemented
- **완료일**: 2026-07-25
- **비고**: Phase 1~4-c 완결(같은 날 execute-adr). dead CSS 제거 + 정적 가드 2개(`panel-system` / `reservedPrefix`), 패널 6종 root `.panel` 병기(diff 0), 예약 prefix 정본 회수(`.section-divider` 승격 / `panel-tabs`·`panel-selection`·`section-tab*`·`section-header*` → 도메인 접두 / `tab-*` 8종 70곳 → `editor-*`), 인스펙터 3열 템플릿 9회 재선언 → `--inspector-row-columns` 토큰 1개, TagEditor invalid HTML 2곳 + Tailwind 인라인 7파일 해소(패널 영역 grep 0). 규칙 `.claude/rules/panel-structure.md` 신설. **실측 정정 5건**(§0 census miscount — `panel-tabs` 4→단일 / `.iconButton` base 0 / `.empty-state` 컴포넌트 단일소스 / settings·monitor scope 밖·예외 / row 래퍼 5→8+A). 후속 이관: `.control-button` 정의 부재(live 5곳 무스타일), `properties/editors` dead chain. BC 0%

#### [900](../completed/900-unified-skia-rendering-engine.md) — Unified Skia Rendering Engine — PixiJS/Taffy 제거 및 CSS3 단일 렌더러

- **상태**: Accepted
- **완료일**: 2026-04-07
- **비고**: Phase 8-9 Implemented 로 PixiJS 제거가 완료된 baseline ADR. ADR root active queue 에서 completed archive 로 이동. ADR-003/008/009/051 을 supersede 하며 후속 renderer/canonical 정리는 별도 ADR 에서 추적

#### [009](../completed/009-full-tree-wasm-layout.md) — Figma-Class Rendering & Layout Architecture

- **상태**: Superseded
- **완료일**: 2026-04-08
- **비고**: ADR-900으로 대체 — PixiJS 제거(Phase 8-9 완료), Taffy→Rust Layout(Phase 10) 예정. Phase 5 OffscreenCanvas 미구현 종료

#### [051](../completed/051-pretext-text-measurement-integration.md) — Pretext 텍스트 측정/레이아웃 통합 (SSOT)

- **상태**: Superseded
- **완료일**: 2026-04-08
- **비고**: ADR-900으로 대체 — Canvas 2D+CanvasKit 하이브리드 단일 소스가 Unified Skia 아키텍처에 통합

#### [072](../completed/072-hasChildren-convention-shell-only-tags.md) — `_hasChildren` 컨벤션 SSOT + Shell-only 태그 재분류

- **상태**: Implemented
- **완료일**: 2026-04-18
- **비고**: Phase 1~3 완료 4 commit(`47fcec86`→`b9a43743`). 13개 태그 SHELL_ONLY_CONTAINER_TAGS 이동(Calendar/RangeCalendar + Card/Dialog/Section/DisclosureGroup + ButtonGroup/CheckboxGroup/RadioGroup/ToggleButtonGroup + Disclosure/Form/Popover/Tooltip/ColorPicker, 총 15) + TabPanel/TabPanels SYNTHETIC 제거(shapes=[]). SYNTHETIC_CHILD_PROP_MERGE_TAGS 26→11로 축소. Calendar 중복 렌더 버그(2026-04-17) 구조적 해소 완료. shell-only-tags.test.ts 53 케이스 + calendar-symmetry 3 = 56 PASS. 구현 상세: [breakdown](../design/072-hasChildren-convention-shell-only-tags-breakdown.md)

#### [073](../completed/073-select-combobox-items-ssot.md) — Select/ComboBox items SSOT + `renderMenu` wiring 정리

- **상태**: Implemented
- **완료일**: 2026-04-18
- **비고**: Phase 1~7 완료 12 commit(`5956f362`→`df39b01a`) — PR #215 merged. ADR-066(Tabs) / ADR-068(Menu) items SSOT 패턴 Select/ComboBox 로 확장. Stored/Runtime 타입 분리 + spec `items: StoredSelectItem[]` 전환 + SelectionRenderers canonical contract + onInputChange reconcile + tag-agnostic store API + `applySelectComboBoxMigration` 프로젝트 로드 훅 연결 + SelectItem/ComboBoxItem element 소멸. Bonus: `renderMenu` selectionMode/selectedKeys/onSelectionChange wiring (ADR-070 Negative 해소). shared test 19/19 + builder itemsActions 5/5 + Chrome MCP G3/G5/G6 PASS. 구현 상세: [breakdown](../design/073-select-combobox-items-ssot-breakdown.md)

#### [074](../completed/074-canvas-input-pipeline-decomposition.md) — 캔버스 입력 파이프라인 SSOT 재편 (pointerdown→frame)

- **상태**: Implemented
- **완료일**: 2026-04-18
- **비고**: Phase 1~5 완료 5 commit(`f3bc6f0a`→`31141460`). empty-click 단일 action 일원화 + sceneSnapshot structure/selection 분할 + packet scene/overlay 분리 + 루트 selection/editing/ai 구독 6개 제거 + history notify microtask deferral + `input.page-transition` 라벨. observe 본체 G3/G4 PASS(`input.pointerdown` p50 1.1ms / `input.page-transition` p50 0.8ms). Addendum 2: longtask 실측으로 체감은 범위 밖 확증(`longtask.render` p99 19742ms) — 후속 ADR-075 이관. P6 보류. 구현 상세: [breakdown](../design/074-canvas-input-pipeline-decomposition-breakdown.md)

#### [075](../completed/075-render-longtask-fanout-decomposition.md) — Render longtask fan-out 해체 (rAF budget + subscriber 축소)

- **상태**: Implemented
- **완료일**: 2026-04-18
- **비고**: Phase 0 prod 실측으로 Gate 충족, Phase 1~~5 구현 skip — ADR-069 종결 패턴 재현. prod `longtask.render` p99 dev 19742ms → **57ms (-99.7%)** / `longtask.input` p95 dev 621ms → **87ms (-86%)** / viol100ms 100%→2.5%. dev scheduler.development.js 오버헤드가 dev stall 의 주 기여자였음 확증. Codex 1~~3차 리뷰 반영(P2 근거 과장 수정 + 마이그레이션 HIGH 재분류 + Phase 4 attribution payload 재정의 + Phase 1 진입 Gate G1.5 신설). 미 반영 debt: `render.*` observe 배선 감사 + font 404 prod base 오류. 구현 상세: [breakdown](../design/075-render-longtask-fanout-decomposition-breakdown.md) / baseline: [075-prod-baseline.md](../design/075-prod-baseline.md)

#### [076](../completed/076-listbox-items-ssot-hybrid.md) — ListBox items SSOT + containerStyles Hybrid (듀얼 모드)

- **상태**: Implemented
- **완료일**: 2026-04-18
- **비고**: P1~~P7 종결 6 commit(`8fe38661`→`23b04a00`). Codex 1~~6차 리뷰 17건 반영. items SSOT 체인(ADR-066/068/073) 마지막 컬렉션 완결. 정적 모드만 items[] 흡수, 템플릿 모드(Field 자식) 영구 보존 — **부모 단위 원자성** 3계층 가드(Migration + Factory + Editor). `registry.ts` `getCustomPreEditor` pre-generic hook 신설(spec-first early return 우회) + `ListBoxPropertyEditor.tsx` Field 자식 감지 → "Item Management" 섹션 filter. `useLayerTreeData.ts:213` virtual children `props.items` 기반 전환. `renderListBox` 3-path(템플릿 영구 / items canonical / legacy fallback) + 혼합 감지 console.warn. `applyCollectionItemsMigration` 3종 공통 오케스트레이터 + Text/Description subtree 직렬화 + DFS orphan. SSOT 복귀 실질 약 20% (컨테이너 base + size cssVars), 수동 유지 약 80% (`ListBoxItem.spec` 부재로 자식 selector emit 불가). `ListBox.css` 삭제 범위 1-58 라인만. type-check 3/3 × 5회 + 101 tests 회귀 0. Chrome MCP 시각 검증은 Addendum 후속. 구현 상세: [breakdown](../design/076-listbox-items-ssot-hybrid-breakdown.md)

#### [071](../completed/071-generator-container-styles-menu-restore.md) — Generator `containerStyles` 인프라 + Menu 정방향 복원

- **상태**: Implemented
- **완료일**: 2026-04-18
- **비고**: P1~P3 완료 10 commit(`2098af27`→`8ed33889`). `{color.raised}` TokenRef + `{spacing.2xs}` primitive 신설 + `ContainerStylesSchema` 인프라 + `generateBaseStyles` S3 axis 추가 + padding/borderRadius/border double-emit 방지 + Menu.spec `skipCSSGeneration` 제거 + 수동 `Menu.css` 해체 + Spec-first CSS 경로 복원. ADR-070 Addendum 1 (ADR-036/059/063 역행 debt) 청산. `tokenResolver.test.ts` + `CSSGenerator.containerStyles.test.ts` PASS. 후속: **ADR-076** ListBoxItem.spec + Popover containerStyles 재활용. 구현 상세: [breakdown](../design/071-generator-container-styles-menu-restore-breakdown.md)

#### [069](../completed/069-input-frame-violation-mitigation.md) — 입력·프레임 Violation 완화

- **상태**: Implemented
- **완료일**: 2026-04-17
- **비고**: Phase 1(3-set→1-set 병합) + Phase 2-0 관찰성 2.0(longtask PerformanceObserver) + Phase 2-B Step 1(20 subscriber 축소) + production 측정 기반 Gate G2' 재정의. `longtask.input` p95 dev 645ms → prod 88ms (-86%), violations100ms 0. 대안 B(FrameRenderPlan 부분 캐시)는 Addendum 1에서 철회 권고, 대안 C(SelectionModel 전면 활용)는 후속 ADR 이관

#### [068](../completed/068-menu-items-ssot-and-menuitem-spec.md) — Menu items SSOT + MenuItem Spec 신설

- **상태**: Implemented
- **완료일**: 2026-04-17
- **비고**: Phase 1~7 완료 6 commit(`14af1e62`→`8392c7d9`). items SSOT (RAC pattern, ADR-066 정합) + MenuItem Spec 신설로 Menu Skia 0-height 구조적 해결(shapes children/items 무관 unconditional 3 shapes). Gate #1 108 CSS / #2 type-check 3/3 / #3·#6 Node 단위 shapes 확증 / #8 index.css:139 @import / #9 Stored→Runtime 변환 확증. #4/#5/#7 UI runtime은 Chrome tab background 제약으로 육안 미수행. CHILD_COMPOSITION_EXCLUDE_TAGS에서 Menu 제거 SSOT 일관성 복구. 구현 상세: breakdown

#### [070](../completed/070-popover-item-css-ssot.md) — MenuItem CSS 색상 SSOT

- **상태**: Implemented
- **완료일**: 2026-04-17
- **비고**: P1(StateEffect hover/disabled 색상 emit 인프라) + P2(MenuItem hover.background). Addendum 1: Menu container 팔레트 ListBox 정합을 위해 수동 CSS 임시 전환(ADR-036/059/063 역행 debt 명시) — 후속 ADR-071(Generator `containerStyles` 인프라)에서 해체 예정

#### [057](../completed/057-text-spec-first-migration.md) — Text Shape Feature Parity 이식

- **상태**: Implemented
- **완료일**: 2026-04-10
- **비고**: Phase A+B 완료 (`475d8168`) — 13개 feature (Layout 6 + Paint 7) `specShapeConverter` 이식. `buildSpecNodeData.ts` 상류 조립 파이프라인 주입 누락 해소

#### [058](../completed/058-text-tags-legacy-dismantle.md) — TEXT_TAGS 예외 경로 해체

- **상태**: Implemented
- **완료일**: 2026-04-11
- **비고**: Phase 1~4 완료, Phase 5 Deferred. Text/Heading/Paragraph/Kbd/Code spec 전환, `buildTextNodeData` 폐지, 9/9 text 컴포넌트 Skia 경로 통일. Phase 5 DOM 축은 cost/benefit 비대칭으로 보류

#### [059](../completed/059-composite-field-skip-css-dismantle.md) — Composite Field CSS SSOT 확립

- **상태**: Implemented
- **완료일**: 2026-04-15
- **비고**: Phase 4 B1~B4 + Phase 5 ToggleButton indicator SSOT 완결. skipCSSGeneration 55개 → Tier 3 예외(9개) 확정. 수동 CSS 10개 삭제, variant prop 17개 제거

#### [060](../completed/060-form-control-indicator-schema.md) — Form Control Indicator 스키마 확장

- **상태**: Implemented
- **완료일**: 2026-04-13
- **비고**: Phase 1~5 완료 — `spec.sizes.*.indicator` 신설. Checkbox/Radio/Switch/Slider + SliderTrack/SliderThumb 6개 매직 테이블 해체

#### [061](../completed/061-focus-ring-tokenization.md) — Focus Ring 토큰화

- **상태**: Implemented
- **완료일**: 2026-04-13
- **비고**: Phase 1~5 완료 — 53개 spec TokenRef 전환, `StateEffect.outline/outlineOffset` 레거시 필드 제거, CSSGenerator fallback 토큰화. 리터럴 0건

#### [062](../completed/062-field-spec-rsp-conformance.md) — Field 컴포넌트 Spec RSP 정합

- **상태**: Implemented
- **완료일**: 2026-04-13
- **비고**: Phase 1~3 완료 — 11개 Field variant 제거 + 6개 isQuiet 보강. `data-variant="error"` → `data-invalid="true"` CSS 이주

#### [064](../completed/064-componentspec-shapes-variant-removal.md) — ComponentSpec shapes API variant 제거

- **상태**: Implemented
- **완료일**: 2026-04-15
- **비고**: `shapes(props, variant, size, state)` → `shapes(props, size, state)` + Spec 내부 self-lookup. `build:specs` 0 byte diff + type-check 3/3 통과

#### [065](../completed/065-panel-component-removal.md) — Panel 컴포넌트 제거 (D2 위반 해소)

- **상태**: Implemented
- **완료일**: 2026-04-15
- **비고**: Panel spec/wrapper/CSS/등록/runtime/UI/타입 전면 제거. 대체: Card/Section/Group. Tabs 역할은 TabPanel spec 신설로 이관

#### [066](../completed/066-tabs-items-ssot-migration.md) — Tabs items SSOT 전환 (RAC Collection Items)

- **상태**: Implemented
- **완료일**: 2026-04-15
- **비고**: Tab element 소멸 + `Tabs.props.items` 단일 SSOT. TabPanel element는 자식 subtree 호스팅 유지. items[i].id ↔ TabPanel.props.itemId 페어링

#### [067](../completed/067-style-panel-skia-native-read-path.md) — Style Panel Skia-native Read Path 전환

- **상태**: Implemented
- **완료일**: 2026-04-15
- **비고**: Phase 1~6 전부 완료 (Jotai 제거, Skia-native read). Transform pilot + Layout/Spacing/Typography/Appearance/Fill/ComponentState. G1/G2/G3 PASS

#### [078](../completed/078-listboxitem-spec-and-generator-child-selector.md) — ListBoxItem.spec 신설 + Generator 자식 selector emit 확장

- **상태**: Implemented
- **완료일**: 2026-04-19
- **비고**: ADR-076 후속 대기 1번 해제. Menu/MenuItem 분리 구조(ADR-068/071) 를 ListBox↔ListBoxItem 에 재현. 3 commit chain (`04d659fc` Phase 1-3 Spec+Generator+통합 / `dfe54137` Phase 4 수동 CSS 해체 / `d6345f49` Phase 5 Skia↔CSS 정합). `ListBoxItem.spec` 신설로 item metric(padding/lineHeight/borderRadius/sizes) 을 D3 SSOT 로 복귀 + `ITEM_PADDING_X/Y` / `LINE_HEIGHT` 하드코딩 해체. Generator 자식 selector emit 확장 → GridList/Select/ComboBox/Tabs 재사용. 수동 `ListBox.css` 80%→**~30%** 달성. Post-fix workaround 4종(align-items/factory/Style Panel/rearrangeShapes)은 ADR-079 에서 구조적 해체. HIGH 0, 대안 A 채택.

#### [080](../completed/080-layout-engine-spec-direct-read-through.md) — Layout engine containerStyles Spec direct read-through

- **상태**: Implemented
- **완료일**: 2026-04-20
- **비고**: implicitStyles 하드코딩 해체 — layout 이 Spec containerStyles 를 직접 read-through

#### [081](../completed/081-tokenref-build-time-drift-assertion.md) — TokenRef resolved-value build-time drift assertion

- **상태**: Implemented
- **완료일**: 2026-04-20
- **비고**: token 소비자 경로 전체 일관성 build-time 검증

#### [082](../completed/082-style-panel-spec-consumer-integration.md) — Style Panel Spec Consumer 통합

- **상태**: Implemented
- **완료일**: 2026-04-22
- **비고**: containerStyles/composition.\* fallback chain — Panel 이 Spec preset 소비

#### [083](../completed/083-archetype-base-styles-lifting.md) — Layout Primitive 리프팅 + Skia consumer 일반화

- **상태**: Implemented
- **완료일**: 2026-04-20
- **비고**: Phase 0-11 전부 land (11 commit `20914c93`→`9675a3e6`). 63 spec 중 56 리프팅, 7 spec R8 이관 (ADR-084). 구현 상세: [breakdown](../design/083-archetype-base-styles-lifting-breakdown.md)

#### [084](../completed/084-implicitstyles-branch-dissolution.md) — implicitStyles 하드코딩 분기 해체 — 4 spec parent container primitive

- **상태**: Implemented
- **완료일**: 2026-04-20
- **비고**: 3 commit land (`1b2cf60c` P0 flexWrap schema / `3a8510f0` P1 Calendar / `049e830c` P3+P4 SelectTrigger + Breadcrumbs parent). ADR-083 R8 이월분 해체. Calendar/RangeCalendar/SelectTrigger/Breadcrumbs 의 `containerTag === "..."` 분기 내 `display`/`flexDirection`/`alignItems`/`flexWrap` 직접 할당 10줄 제거 + spec.containerStyles SSOT 복귀. SelectTrigger/Breadcrumbs spec 값 `inline-flex` → `flex` 정정 (Taffy 미지원). Phase A2 ProgressBar/Meter (`grid-template-areas` 필요) 는 후속 ADR. 대안 B 채택 — HIGH 0. 구현 상세: [breakdown](../design/084-implicitstyles-branch-dissolution-breakdown.md)

#### [085](../completed/085-containerstyles-grid-template-lifting.md) — ContainerStylesSchema grid-template 확장 + ProgressBar/Meter parent 해체

- **상태**: Implemented
- **완료일**: 2026-04-20
- **비고**: P1-2 (`af23a046`): `ContainerStylesSchema.gridTemplate{Areas,Columns,Rows}` 3 필드 + `emitContainerStyles` 확장. P3 (`77f47ade`): Meter/ProgressBar.spec legacy `composition.containerStyles` → 정식 `containerStyles` 이관. P4 (`8689df4e`): PROGRESSBAR_TAGS 분기 flex row wrap emul 제거 → `gridArea` 주입 + `CONTAINER_STYLES_FALLBACK_KEYS` 3 필드 편입. 검증: type-check 3/3 + specs 166/166 + builder 217/217 PASS. 구현 상세: [breakdown](../design/085-containerstyles-grid-template-lifting-breakdown.md)

#### [086](../completed/086-implicitstyles-size-record-dissolution-and-breadcrumb-child.md) — implicitStyles size Record 해체 + Breadcrumb child layout SSOT 복귀

- **상태**: Implemented
- **완료일**: 2026-04-20
- **비고**: P1 (`d112b520`): 6 spec.sizes 보강 (DateField/TimeField/SearchField.height + ProgressBar/Meter/Slider.lineHeight). P2 (`f2e81348`): 9/10 Record 해체 + 헬퍼 `specSizeField/FontSize/LineHeight` 신규. P3-5: SpecRenderContext + Breadcrumb ctx.measureText fallback + implicitStyles Breadcrumb child 주입 제거. 검증: type-check 3/3 + specs 166/166 + builder 217/217 PASS. 구현 상세: [breakdown](../design/086-implicitstyles-size-record-dissolution-and-breadcrumb-child-breakdown.md)

#### [087](../completed/087-implicitstyles-residual-branches-categorized-sweep.md) — implicitStyles 잔존 ~25 분기 카테고리별 sweep — 완전 SSOT 복귀

- **상태**: Implemented
- **완료일**: 2026-04-20
- **비고**: 6 SP 전체 land: SP1~SP6 6 commit. **총 11 spec.containerStyles 리프팅** + 9 implicitStyles 분기 정리. 검증: type-check 3/3 × 6 + specs 166/166 (12 snapshot 갱신) + builder 217/217 × 6 PASS. 구현 상세: [breakdown](../design/087-implicitstyles-residual-branches-categorized-sweep-breakdown.md)

#### [088](../completed/088-sizespec-columngap-slider-col-gap-dissolution.md) — SizeSpec.columnGap? 신규 필드 + SLIDER_COL_GAP Record 해체

- **상태**: Implemented
- **완료일**: 2026-04-20
- **비고**: ADR-086 Addendum 1 직접 해소. `SizeSpec.columnGap?` optional 필드 신설 + `SliderSpec.sizes.{sm,md,lg,xl}.columnGap = 16/16/20/20` + `CSSGenerator.generateSizeStyles` column-gap emit 확장. Preview/Canvas 대칭 복원. `rg "Record<string, number>" implicitStyles.ts` = **0건** (ADR-086 G4 완결). 검증: type-check 3/3 + specs 166/166 + builder 217/217 PASS. 대안 A 채택 — HIGH 0.

#### [089](../completed/089-containerstyles-position-slidertrack-lifting.md) — ContainerStylesSchema.position? 신규 필드 + SliderTrack 리프팅

- **상태**: Implemented
- **완료일**: 2026-04-20
- **비고**: ADR-087 SP6 후속 후보 #2 직접 해소. `ContainerStylesSchema.position?` optional 필드 신설 + `SliderTrackSpec.containerStyles.position = "relative"` 선언 + CSSGenerator position emit 확장. `rg 'position: "relative"' implicitStyles.ts` = **0건**. 검증: type-check 3/3 + specs 166/166 + builder 217/217 PASS. 대안 A 채택 — HIGH 0.

#### [090](../completed/090-gridlistitem-spec-and-skia-metric-ssot.md) — GridListItem.spec 신설 + Skia card metric SSOT + implicitStyles 리프팅

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-087 후속 후보 #4 직접 해소. `GridListItem.spec.ts` 신설(containerStyles display/flexDirection, sizes.md paddingX/Y/gap/fontSize/lineHeight/borderRadius/fontWeight:600) + `resolveGridListItemMetric(fontSize)` 3분기 캡슐화 + `implicitStyles.ts:758-773` gridlistitem 분기 하드코딩 제거. 검증: type-check 3/3 + specs 166/166 + builder 217/217 PASS. 대안 A 채택 — HIGH 0.

#### [091](../completed/091-utils-record-dissolution.md) — utils.ts + cssResolver.ts Record 해체 — Class A/B/C 3-분류 sweep

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: Record 카운트 12→3 건 (75% 해소). Phase 1 Class C/2 Class B/3 Class A: `FONT_STRETCH_KEYWORD_MAP` → primitives/font.ts + `TABS_BAR_HEIGHT`/`TABS_PANEL_PADDING` 제거 + 6 소비처 spec.sizes 이관. 잔존 3건 = ADR-091-A1(ADR-096)/A2 후속. 검증: type-check 3/3 + specs 166/166 + builder 227/227 PASS. 대안 A 채택 — HIGH 0.

#### [092](../completed/092-card-slot-spec-modeling.md) — Card slot 모델링 — CardHeader / CardContent / CardFooter spec 신설

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-087 SP5 debt 직접 해소. `CardHeader/CardContent/CardFooter.spec.ts` 3 신설 + `Card.spec.childSpecs` 배선 (ADR-094 `expandChildSpecs` 첫 케이스) + Card factory inline default 제거 → spec.containerStyles 이관. 검증: type-check 3/3 + specs 166/166 + builder 227/227 PASS. 대안 A 채택 — HIGH 0.

#### [093](../completed/093-synthetic-merge-containers-spec.md) — 중간 컨테이너 spec 신설 — TagList / RadioItems / CheckboxItems

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-087 SP6 후속 후보 #2 대부분 해소. `TagList/RadioItems/CheckboxItems.spec.ts` 3 신설 + `TagGroup/RadioGroup/CheckboxGroup.spec.childSpecs` 배선 (ADR-094 인프라 2번째 케이스). 검증: type-check 3/3 + specs 166/166 + builder 227/227 PASS. 대안 A 채택 — HIGH 0.

#### [094](../completed/094-childspecs-registry-auto-registration.md) — childSpecs 자동 registry 등록 — Skia 축 SSOT 복구

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: `BASE_TAG_SPEC_MAP` + `expandChildSpecs()` 패턴으로 각 spec 의 `childSpecs` 를 PascalCase 키로 자동 추가. ListBoxItem/GridListItem 모든 consumer 자동 조회 대상. `tagSpecMap.test.ts` 9 tests 추가. 검증: type-check 3/3 + specs 166/166 + builder 227/227 PASS. 대안 A 채택 — HIGH 0.

#### [095](../completed/095-propagation-style-injection-rule.md) — Propagation schema 확장 — 자식 Element style 주입 rule (ADR-092-A1 해소)

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-092 Phase 5 후속 debt 해소. `PropagationRule.styleValue?/skipIfSet?` 2 optional 필드 추가 + `buildPropagationUpdates`/`resolvePropagatedProps` 양쪽 `isFixedStyleRule` 분기. CardHeader/CardContent 2 분기 완전 제거. 검증: type-check 3/3 + specs 166/166 + builder 227/227 PASS. 대안 A 채택 — HIGH 0.

#### [096](../completed/096-default-element-dimensions-ssot.md) — ComponentSpec defaultWidth?/defaultHeight? Schema 확장 — Record 해체 (ADR-091-A1)

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-091 Addendum 1 직접 해소. 4 커밋 체인. `ComponentSpec.defaultWidth?/defaultHeight?` optional 필드 신설 + `elementDefaults.ts` 신설. 5 spec 1:1 이관 + `DEFAULT_ELEMENT_WIDTHS/HEIGHTS` Record 2건 완전 삭제 + `LOWERCASE_TAG_SPEC_MAP` → `tagSpecLookup.ts` hoist. `rg "Record<string, number>" {utils,cssResolver}.ts` = **0건** (ADR-086 G4 완결). 검증: type-check 3/3 + specs 166/166 + builder 227/227 PASS. 대안 A 채택 — HIGH 0.

#### [097](../completed/097-taggroup-items-ssot-hybrid.md) — TagGroup items SSOT + TagList Hybrid Container (ADR-093-A1)

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-093 Addendum 1 해소 완료 — items SSOT 체인 5번째 컬렉션 완결. 8 커밋 순차 land. Phase 1~6 전부 완료 (types / migration / 3-path routing / TagList chip self-render + wrap/maxRows / Chrome MCP 실측 성공). BC 영향 0% 확증. 구현 상세: [breakdown](../design/097-taggroup-items-ssot-hybrid-breakdown.md)

#### [098](../completed/098-rsp-naming-audit-charter.md) — RSP 네이밍 정합 감사 Charter — 리네이밍 우선순위 + 분할 후속 ADR 체계

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-100(098-a) Implemented 완결로 Gate 통과. **Addendum 1**: SelectItem 실질 BC 0% (ADR-073 items SSOT 이관) / SelectTrigger HIGH 유지 — 098 breakdown 일괄 HIGH 분류 정정. 구현 상세: [breakdown](../design/098-rsp-naming-audit-charter-breakdown.md)

#### [100](../completed/100-select-child-naming-rsp-alignment.md) — Select 자식 네이밍 RSP 정합 — SelectItem/SelectTrigger 비대칭 (ADR-098-a 슬롯)

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-098 첫 완결 분할 ADR. SelectItem BC 0% (ADR-073 items SSOT 이관 확증) + SelectTrigger 정당화 유지 (HIGH BC 회피). P1 `74045739` (SelectItem RAC alias 주석 5경로) + P2 `87f415cf` (SelectTrigger selfcontained 정당화 + code-level 증거 3건). ADR-098 Charter Implemented 동시 전환. 검증: type-check 3/3 + specs 176/176 + builder 227/227 + shared 52/52 PASS.

#### [099](../completed/099-collection-section-expansion.md) — Collection Section/Header 확장 — ListBox/GridList/Menu (ADR-098-c 슬롯)

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-098 Charter 후속. items discriminated union + Hybrid section 엔트리 채택 (대안 A) — items SSOT 체인 6번째 확장. BC 영향 0% (discriminator 미지정 시 default "item" 폴백). 6 Phase 전부 완료: P0 RAC WebFetch ✅ / P1 types discriminated union + 테스트 10건 (`e435d8b3`) / P2 ListBoxSpec shapes section 렌더 + calculateContentHeight 공식 (`a74ce3bb`) / P3 HeaderSpec 신설 + childSpecs inline emit + Generator CSS 4 블록 (`c53eee53`) / P4 items-manager UI "Section 추가" + Menu Separator + LayerTree virtual children (`b0cb9153`) / P5 GridList section shapes + Menu types + 테스트 29건 (`485898d6`) / P6 SelectionRenderers.tsx ListBox section 분기 + R-A1 해소. 후속: Addendum 099-e (Menu overlay shapes) / 099-f (GridList/Menu Preview DOM). 검증: type-check 3/3 + specs 205/205 + builder 227/227 + shared 52/52 PASS. 구현 상세: [breakdown](../design/099-collection-section-expansion-breakdown.md)

#### [101](../completed/101-combobox-child-naming-rsp-alignment.md) — ComboBox 자식 네이밍 RSP 정합 — ComboBoxItem/ComboBoxTrigger 비대칭 (ADR-098-b 슬롯)

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-098 두 번째 완결 분할 ADR. BC 재평가: ComboBoxItem BC 0% (ADR-073 items SSOT 이관 확증, RAC alias 이름 동일) + ComboBoxTrigger 정당화 유지 (HIGH BC 회피). ADR-100 SelectItem/SelectTrigger 선례 패턴 대칭 적용. P1 (ComboBoxItem runtime 2 파일 ADR-101 주석: `migrateCollectionItems.ts:76-78` + `SelectionRenderers.tsx:991-993` + `elementRemoval.ts:26-28`) + P2 (ComboBoxTrigger selfcontained 정당화 섹션, code-level 증거 3건) + P3 (README ADR-101 Implemented). ADR-098-b 슬롯 완결. 검증: type-check 3/3 + specs 205/205 + builder 227/227 + shared 52/52 PASS.

#### [102](../completed/102-select-icon-justification.md) — SelectIcon 정당화 — RAC 미존재 D3 시각 element 유지 (ADR-098-d 슬롯)

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-098 세 번째 완결 분할 ADR. Phase 0 BC 재평가: 시나리오 B (BC HIGH, factory 직렬화 `tag:"SelectIcon"`) + SelectIconSpec 4 tag 공유 발견 (ComboBoxTrigger/SearchIcon/SearchClearButton). 대안 A (정당화 유지) 채택 — D3 시각 스타일 domain 100% 귀속 확증. P1 (selfcontained 정당화 섹션 + runtime 주석 3 경로: `tagSpecMap.ts:215-222` / `buildSpecNodeData.ts:458` / `implicitStyles.ts:1113`) + P2 (README ADR-102 Implemented). ADR-098-d 슬롯 완결. 검증: type-check 3/3 + specs 205/205 + builder 227/227 + shared 52/52 PASS.

#### [103](../completed/103-checkbox-radio-items-justification.md) — CheckboxItems/RadioItems 정당화 — RAC 미존재 D3 layout 중간 컨테이너 유지 (ADR-098-e 슬롯)

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-098 네 번째 완결 분할 ADR. Phase 0 BC 재평가: 시나리오 B (BC HIGH, factory 직렬화 `tag:"CheckboxItems"` / `tag:"RadioItems"`, `GroupComponents.ts:221,330`). 대안 A (정당화 유지) 채택 — D3 시각 스타일 domain 귀속 + ADR-093 Compositional Architecture 재확인. P0 (ADR-103 본문) + P1 (spec 파일 ADR-103 주석 sweep 2건: `CheckboxItems.spec.ts` / `RadioItems.spec.ts`) + P2 (README ADR-103 Implemented). ADR-098-e 슬롯 완결. 검증: type-check 3/3 + specs 205/205 + builder 227/227 + shared 52/52 PASS.

#### [104](../completed/104-card-naming-rsp-alignment.md) — Card 시리즈 네이밍 RSP/S2 정합 감사 — CardHeader/CardContent/CardFooter/CardView/CardPreview 정당화 (ADR-098-f 슬롯)

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-098 다섯 번째 완결 분할 ADR (098-f 슬롯). Phase 0 RSP/S2 재조사: Card/CardView/CardPreview = S2 공식 이름 완전 일치 확증. CardHeader/CardContent/CardFooter = S2 범용 슬롯(`Header`/`Content`/`Footer`) 대비 Card-prefix 구체화 이름 — D3 Compositional Architecture 고유 element 정당화. BC 재평가: 6개 식별자 전체 시나리오 B (BC HIGH, factory 직렬화 `LayoutComponents.ts:101,125,158,186,213` + `DisplayComponents.ts:753`). 대안 A (정당화 유지) 채택 — BC 0% (migration 0건). P0 (ADR-104 본문) + P1 (spec 파일 ADR-104 주석 sweep 5건: `Card.spec.ts`/`CardHeader.spec.ts`/`CardContent.spec.ts`/`CardFooter.spec.ts`/`CardView.spec.ts`) + P2 (README ADR-104 Implemented). ADR-098-f 슬롯 완결 → ADR-098 전체 완결 (098-a~f 6개 슬롯 완료). 검증: type-check 3/3 + specs 205/205 + builder 227/227 + shared 52/52 PASS.

#### [105](../completed/105-sync-annotation-audit-charter.md) — @sync 주석 체계적 감사 Charter (F 카테고리 consumer-to-consumer debt 해소 로드맵)

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: Charter ADR — 37건 @sync 주석 F1~~F5 카테고리 분류 + 후속 sub-ADR (105-a~~d) 로드맵. 코드 변경 0. ADR-098 Charter 패턴 재사용. **Implemented 전환 (2026-04-21 세션 13)**: 첫 후속 sub-ADR 105-a Proposed 발행 Gate 충족. 구현 상세: [breakdown](../design/105-sync-annotation-audit-charter-breakdown.md)

#### [106](../completed/106-skipcssgeneration-audit-charter.md) — skipCSSGeneration 감사 Charter (G 카테고리 27 spec 분류)

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: Charter ADR — 27건 `skipCSSGeneration: true` spec 을 G1(childSpecs 정당 10) / G2(RAC primitive 정당 9) / G3(D3 debt 5) / G4(조사 필요 3) 분류 + 후속 sub-ADR (106-a~d) 로드맵. **Addendum 1 — 2026-04-21 G3→G2 재판정**: 106-a 조사 결과 Color family 4건 G2 이동 → G3 5→1 축소 / G2 9→13 증가 (Label 만 잔존 G3). **Implemented 전환 (2026-04-21 세션 13)**: 첫 후속 sub-ADR 106-a Proposed 발행 Gate 충족. 구현 상세: [breakdown](../design/106-skipcssgeneration-audit-charter-breakdown.md)

#### [105-a](../completed/105-a-sync-utils-constants-primitives.md) — @sync F3 utils 상수 primitives 이관 (ADR-105 첫 후속)

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-105 Charter F3 카테고리 + F5 연계 총 6건 @sync 해소. `BUTTON_FAMILY_HEIGHTS` primitives 신설 (`packages/specs/src/primitives/buttonSizes.ts`) + Input/Select/SelectTrigger/DatePicker spec `@sync BUTTON_SIZE_CONFIG` 주석 4건 설명 주석 교체 + `utils.ts:1815/1986` stale `@sync` 주석 삭제 2건. P0 사전 검증 결과 `DATE_PICKER_INPUT_HEIGHT` vs `DateInputSpec.sizes.height` 값 범위 불일치 (xs/xl 누락) → P2-C 채택 (설명 주석만). BC 영향 0%. 검증: `@sync` grep 3회 0건 + type-check 3/3 + specs 205/205 PASS. 구현 상세: [breakdown](../design/105-a-sync-utils-constants-primitives-breakdown.md)

#### [106-a](../completed/106-a-color-family-skipcss-dismantle.md) — Color family skipCSSGeneration 해체 — G3→G2 정당화 (ADR-106 첫 후속)

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-106 Charter G3 4건 조사 결과 **G3 → G2 재판정 확정**. CSSGenerator RAC 내부 selector (`ColorThumb`/`ColorWheelTrack`/`ColorSwatchPickerItem`) / pseudo-element (`::after`) / orientation 분기 emit 미지원 확증 (ADR-078 범위 밖). Phase 1: ADR-059 §최종 SSOT 순도 Tier 3 예외 표에 Color family 4건 공식 등록 (ColorSwatchPicker 기존 행 강화 + ColorPicker/ColorSlider/ColorWheel 3행 신규). Phase 2: `ColorPicker.css` `@spec-align` 주석 14줄 추가 (`--cp-*` 로컬 변수와 `spec.sizes.*` 매핑 관계 명시). BC 영향 0% (CSS 값 불변, 코드 변경 없음). 검증: type-check 3/3 PASS. 구현 상세: [breakdown](../design/106-a-color-family-skipcss-dismantle-breakdown.md)

#### [106-b](../completed/106-b-taggroup-css-skipcss-justification.md) — TagGroup.css skipCSSGeneration G2 정당화 + ADR-105 F4/F2 연동 해소

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-106 Charter G2 슬롯 106-b + ADR-105 F4/F2 TagGroup 연관 6건 @sync 통합 해소. 선행 조사: TagGroup.css 307줄 전수 — **spec token 파생 100%, 독자 수치 0** (ColorPicker 보다 완전한 G2 정당). Button ↔ TagGroup Tag sizes 1:1 완전 동일 확증. Phase 1: ADR-059 §Tier 3 예외 표 TagGroup 행 강화 ("ADR-106-b" 근거 추가). Phase 2: `TagGroup.css:148,150` `@sync Button.css`/`@sync ButtonSpec.sizes` 2건 → 설명 주석 교체 (F4 해소). Phase 3: `Tag.spec.ts:57,65,76,77` `@sync TagGroup.css`/`@sync BUTTON_SIZE_CONFIG` 4건 → 설명 주석 교체 (F2 추가 2건 포함, 예상 2건 → 실측 4건). **총 @sync 6건 해소** (당초 예상 4건 초과). BC 영향 0%. 검증: `@sync` grep 3회 0건 + type-check 3/3 + specs 205/205 PASS. 구현 상세: [breakdown](../design/106-b-taggroup-css-skipcss-justification-breakdown.md)

#### [105-b](../completed/105-b-sync-spec-to-spec-primitives-sharing.md) — @sync F1 spec-to-spec primitives 공유 (ADR-105 10건 해소)

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-105 Charter §F1 spec-to-spec 참조 10건 해소. 실측 조사: S1/S3/S7/S8 4건 값 일치 → Option A (primitives 추출), S10 TextField xs:18 vs Button xs:20 불일치 + S2/S4/S5/S6/S9 구조 서술 → Option C (설명 주석). Phase 1: `packages/specs/src/primitives/fieldSizes.ts` 신설 (`FIELD_FAMILY_SIZES` — ComboBox/Select/NumberField/SelectIcon 공유 height+paddingX+paddingY+iconSize SSOT). Phase 2: `tabSizes.ts` 신설 (`TABS_SIZE_CONFIG` — Tab/Tabs 공유 sm/md/lg). Phase 3: 주석 교체 6건 (NumberField 4건 + TextField 1건 + Tabs 1건). Phase 4: primitives/index.ts re-export. 검증: F1 10건 `@sync` grep 0 + type-check 3/3 + specs 205/205 PASS. BC 영향 0%. 구현 상세: [breakdown](../design/105-b-sync-spec-to-spec-primitives-sharing-breakdown.md)

#### [106-c](../completed/106-c-label-skipcss-ssot-recovery.md) — Label skipCSSGeneration G3→G2 재판정 — base.css 상속 메커니즘 정당화

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-106 Charter §G3 **잔존 유일 Label 1건 G3→G2 재판정**으로 **G3 debt 완전 청산 (1→0)**. 시나리오 B 채택 (대안 A: skipCSSGeneration=false 전환 기각 — CSSGenerator font-size 직접 선언이 base.css `var(--label-font-size)` CSS specificity 상속 패턴 파괴 + 22개 부모 컴포넌트 font-size 회귀 위험 HIGH / 대안 C: spec variants 추가 기각 — skipCSSGeneration=true 상태에서 CSS 경로 미반영). Phase 1: ADR-059 §Tier 3 예외 표 Label 행 추가 (base.css `--label-font-size` 상속 메커니즘 보존 근거 명시). Phase 2: `Label.css` 헤더 주석 5→22줄 확장 (정당화 근거 + G3 residual debt 목록 + D3 대칭). Phase 3: `Label.spec.ts` `skipCSSGeneration: true` 위 3줄 주석 추가. BC 영향 0%. 검증: type-check 3/3 PASS. 구현 상세: [breakdown](../design/106-c-label-skipcss-justification-breakdown.md)

#### [105-c](../completed/105-c-sync-spec-to-css-resolution.md) — @sync F2 spec-to-CSS 6건 해소 — 자연 해소 5건 + 실질 정합 2건

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-105 Charter §F2 6건 전수 처리. 자연 해소 5건: F2-1/F2-2 Tag (ADR-106-b 해소 확증), F2-3 SelectValue (Select.spec staticSelectors 자동 emit 중), F2-4/F2-5 ListBox (containerStyles SSOT 이미 선언). 실질 정합 2건: **F2-6 GridListItem borderRadius 삼자 정합** (Spec `{radius.sm}` 4px → `{radius.lg}` 8px + CSS `var(--radius-md)` 6px → `var(--radius-lg)` 8px, resolver 8px 와 정합 — **Builder Skia 시각 변경 0 (기존 렌더값 유지) + Preview D3 대칭 복구 (borderRadius 6→8px)**). F2-7 ListBoxItem lineHeight: resolver 하드코딩 분기가 현재 테마 `{typography.text-sm--line-height}` 20px 과 일치 → 설명 주석 교체 + resolver Spec SSOT 소비 전환은 후속 ADR 대기. BC 영향 0%. 검증: type-check 3/3 + specs 205/205 PASS. 구현 상세: [breakdown](../design/105-c-sync-spec-to-css-resolution-breakdown.md)

#### [106-d](../completed/106-d-g4-residual-classification-final.md) — G4 미분류 3건 최종 분류 — Charter 총계 27→26 + G4 완전 청산 (ADR-106 Charter 완결)

- **상태**: Implemented
- **완료일**: 2026-04-21
- **비고**: ADR-106 Charter §G4 3건 최종 분류로 **skipCSSGeneration 감사 사이클 전체 종료**. Tag (ADR-106-b 완결) / SearchField (`skipCSSGeneration: false` 재확증, line 296 주석 오매칭 원인 파악, G4 제외 → Charter 총계 27→26) / Field (G2 정당화: Field.css `.react-aria-FieldGroup/.react-aria-DataField` 독립 구조 유틸리티 selector, FieldSpec `.react-aria-Field` scope 와 분리 / CSS 변수 5건 spec token 파생). Phase 1: Tag grep 0건 재확증. Phase 2: SearchField false 확증. Phase 3: ADR-059 Tier 3 예외 표 Field 행 추가 + Tag 행 "ADR-106-b/d" 갱신. Phase 4: `Field.css` 헤더 주석 11줄 + `Field.spec.ts` skipCSSGeneration 위 3줄 주석. ADR-106 Charter Addendum 3 추가 (G4 0, 총계 26). BC 영향 0%. 검증: type-check 3/3 PASS. 구현 상세: [breakdown](../design/106-d-g4-residual-classification-final-breakdown.md)

#### [105-d](../completed/105-d-sync-f4-f5-final-closure.md) — @sync F4/F5 최종 종결 — CSS/Builder 잔존 9건 정당화/해소 (ADR-105 Charter 완결)

- **상태**: Implemented
- **완료일**: 2026-04-22
- **비고**: ADR-105 Charter 마지막 sub-ADR. 대안 C (Hybrid 정당화 주석 교체) 채택 — 런타임 코드 변경 0, BC 0%, 시각 0. Phase 1 F4 2건 (Badge.css:407 BadgeSpec.sizes 파생 + ListBox.css:99 Generator state selector 미지원). Phase 2 F5 factory 2건 D2 경계 정당화 (DateColorComponents.ts:123 + FormComponents.ts:416, `@sync` 키워드만 제거). Phase 3 F5 builder 5건 (cssComponentPresets:708 ToggleButtonSpec.sizes SSOT + implicitStyles:183 SelectSpec/ComboBoxSpec SSOT + utils.ts:1520 자연 해소 + 1521/1529/1568 미러링 알고리즘 동기화 의무). **@sync 실경고 마커 0건 도달** (37→0 완전 청산 — Charter 전체 종결). 편집 7 파일 +34/-12. 검증: type-check 3/3 + specs 205/205 + builder 227/227 + shared 52/52 PASS. 구현 상세: [breakdown](../design/105-d-sync-f4-f5-final-closure-breakdown.md)

#### [108](../completed/108-container-runtime-derived-styles.md) — `containerVariants` consumer 확장 — Spec runtime variant 의 Canvas/Panel 소비 일원화

- **상태**: Implemented
- **완료일**: 2026-04-23
- **비고**: D3 SSOT 공백 — Spec `containerVariants` 가 이미 16 spec 사용 중 (CSSGenerator 소비), 그러나 Canvas (`resolveLabelFlexDir`/`applySideLabelChildStyles`) + Panel 이 동일 규칙을 함수로 **중복 구현**하던 문제 해소. 대안 A(`containerVariants` consumer 확장) 채택. 16 컨테이너 sweep (12 P3 / 2 P5 TagGroup+TextArea / 2 P6 ToggleButtonGroup+Toolbar). 공용 helper `resolveContainerVariants(spec, props)` + selector mini-matcher 신설. P0-P5 완료 + P6 follow-up. 구현 상세: [breakdown](../design/108-container-runtime-derived-styles-breakdown.md)

#### [109](../completed/109-body-spec-ssot-completion-publish-symmetry.md) — Body Spec SSOT 완결 + Publish consumer 대칭 복구

- **상태**: Implemented
- **완료일**: 2026-04-27
- **비고**: ADR-902 후속 debt 4건을 4-Phase 로드맵으로 통합 (D1~~D4 + Gate G1~~G4). 대안 B(통합 ADR) 채택. **D1** (PR #268, 세션 40): Publish `useBodyElement(elements)` hook 신설 — body element → `document.body` className `react-aria-Body` + style 직접 주입. **D2** (PR #269, 세션 41): `createDefaultBodyProps` 의 `backgroundColor`/`color` literal 제거 + `className: "react-aria-Body"` 추가 — Preview/Publish 양쪽에서 generated CSS rule (`.react-aria-Body { background: var(--bg); color: var(--fg); }`) 적용. **D4** (PR #269): SkiaRenderer.backgroundColor field + setBackgroundColor 메서드 + SkiaCanvas/BuilderCanvas backgroundColor prop dead code cleanup (ADR-902 이후 clearFrame() 투명 clear 로 read 0건 dead chain). **D3 + Gate G3 Defer**: body.fills runtime-ignore 안정성 검증 + fill inspector body="theme-managed" UI 별도 follow-up (BodySpec.shapes prefix skip 로직이 동등 동작 보장). Gate G1/G2/G4 PASS. ADR-063 D3 symmetric 마지막 축 회복 — Skia/Preview/Publish 3경로 1 Spec 파생.

#### [904](../completed/904-fill-ssot-preview-publish-adapter.md) — Fill SSOT + Preview/Publish 어댑터 전환

- **상태**: Implemented
- **완료일**: 2026-04-24
- **비고**: 색상 저장 정본을 `fills`로 승격하고 Preview/Publish는 `fills -> CSS background*` 어댑터로 단계 전환. 대안 A(SSOT+adapter) 채택. P1~P5 + 후속 정리 완료: `fillMigration` read-through, shared `fillAdapter` 기반 Preview/Publish/Inspector 정렬, Fill V2 feature flag retirement, Style Panel/store/update sink/AI/clipboard/import/add-element/preview-generated batch canonicalization. Border 는 Fill 과 분리 유지. 구현 상세: [breakdown](../design/904-fill-ssot-preview-publish-adapter-breakdown.md) / 리뷰: [reviews/904.md](../reviews/904.md)

#### [905](../completed/905-fill-noncanonical-background-payload-policy.md) — Fill 비정형 background payload 정책

- **상태**: Implemented
- **완료일**: 2026-04-24
- **비고**: ADR-904 후속 정책 분리. generic fill ingress canonicalize 범위를 allowlist 6종으로 고정, 밖 비정형 `backgroundImage`/data URL 은 residual pass-through. component-specific `backgroundColor` (Row/Cell) 은 분리 유지. Phase 0~3 완료. 구현 상세: [breakdown](../design/905-fill-noncanonical-background-payload-policy-breakdown.md)

#### [906](../completed/906-collection-spacing-runtime-contract.md) — Collection spacing 런타임 계약

- **상태**: Superseded
- **완료일**: 2026-04-24
- **비고**: by ADR-907. 원 대안 B (per-component resolver) 로 Proposed 되었으나, 리뷰 7라운드 과정에서 9+ `SYNTHETIC_CHILD_PROP_MERGE_TAGS` 컴포넌트 전수에 동일 drift 가 반복 재발 가능성이 식별되어 **ADR-907 (Container style pipeline 전수화)** 로 승격. GridList 증상은 ADR-907 Phase 3 pilot 으로 흡수. 리뷰 맥락은 [reviews/906.md](../reviews/906.md) 보존.

#### [907](../completed/907-collection-container-style-pipeline.md) — Collection/self-render 컨테이너 style pipeline 전수화

- **상태**: Implemented
- **완료일**: 2026-04-24
- **비고**: ADR-906 Supersedes. 9+ collection 컴포넌트 (GridList/ListBox/Menu/ComboBox/Select/Tree/Tabs/Toolbar/Breadcrumbs/TagGroup/Table) 의 `element.props.style` 3경로(Preview DOM / Skia `render.shapes()` / Layout `calculateContentHeight()`) drift 를 구조적으로 차단. 대안 E 채택 — Layer A parser SSOT + Layer B containerSpacing primitive + Layer C renderer contract (vitest) + Layer D Spec metric SSOT. Phase 1/2/3/4/5 전원 land. Gate G1-G8 전원 통과. 구현 상세: [breakdown](../design/907-collection-container-style-pipeline-breakdown.md). **2026-07-08**: 적용 범위가 ADR-142 catalog 전환으로 잔존 spec 3개(Frame/Group/Slot)로 축소

#### [908](../completed/908-fill-spec-schema-ssot.md) — Fill Spec Schema SSOT 전환

- **상태**: Implemented
- **완료일**: 2026-04-24
- **비고**: ADR-904/905 이후 남은 마지막 D3 Fill debt 해소. VariantSpec `background/Hover/Pressed/Alpha/selectedBackground*/emphasizedSelectedBackground/outlineBackground/subtleBackground` 10 필드 + IndicatorModeSpec 2 필드 → FillTokenSpec (fillStyle × state 2축) + FillStateTokens 단일 소스 치환. 동일 세션 9 commits (Phase 0 → Phase 4-b+c). G4 Gate 3-way grep (variantSpec.\*/`\bvariant.`\*/`im.`\*) 전수 0. CSSGenerator snapshot 82 bit-identical. specs 327/327 + type-check 3/3 PASS. 구현 상세: [breakdown](../design/908-fill-spec-schema-ssot-breakdown.md). **2026-07-08**: 적용 범위가 ADR-142 catalog 전환으로 잔존 spec 3개(Frame/Group/Slot)로 축소

#### [909](../completed/909-style-ssot-contract.md) — Style SSOT Contract — Store longhand ↔ consumer normalization

- **상태**: Implemented
- **완료일**: 2026-04-24
- **비고**: `.claude/rules/style-ssot.md` 정책 명문화 + 24+ consumer drift sweep (7 spec shorthand-only 읽기 + 11 layout utils 분기 + LAYOUT_PROPS longhand 보강) + PropertyUnitInput commit/preview race 수정 (document.activeElement 기반 focus guard + lastSavedValueRef 단독 commit 조건). Track 1 (D3 consumer drift) + Track 2 (Inspector preview→commit race) 양쪽 해소. 대안 B 채택 — Layer B primitive 재사용 + sweep + contract test + docs. specs 311/311 + type-check 3/3 + shared 72/72 PASS. Chrome MCP 실측 padding/gap 편집 persist + 새로고침 후 값 유지 확증. 구현 상세: [breakdown](../design/909-style-ssot-contract-breakdown.md)

#### [063](../completed/063-ssot-chain-charter.md) — SSOT 체인 정본 정의 — 3-Domain 분할

- **상태**: Accepted
- **완료일**: 2026-04-21
- **비고**: Charter ADR — 3-domain 분할(D1 DOM/접근성=RAC, D2 Props=RSP참조, D3 시각=Spec SSOT) 명문화. `.claude/rules/ssot-hierarchy.md` 정본 신설. 실질 코드 변경 0. 후속 ADR 체인(057~~062/078/079/083~~100/102) 정합 land — Gate 없이 합의 완료.

#### [056](../completed/056-base-typography-ssot.md) — Base Typography 단일 정본 (SSOT)

- **상태**: Implemented
- **완료일**: 2026-04-22
- **비고**: themeConfigStore.baseTypography (ADR-021 패턴 확장) + getRootComputedStyle() 동적화 + Preview THEME_BASE_TYPOGRAPHY postMessage + ThemesPanel Typography 섹션 + Publish :root Pretendard + cssValueParser rootFontSize 주입. Gate 4/4 PASS.

#### [079](../completed/079-spec-defaults-read-through-layout-primitive-ssot.md) — Spec defaults read-through + Layout primitive SSOT 완전화

- **상태**: Implemented
- **완료일**: 2026-04-19
- **비고**: ADR-078 post-fix 잔존 workaround 4종 구조적 해체 완결. P1 ContainerStylesSchema alignItems + ListBoxItem 리프팅 / P2 Style Panel hook Spec defaults read-through / P3 Factory 중복 주입 제거 + implicitStyles drift test / P4 rearrangeShapesForColumn 블랙리스트 → 화이트리스트. Gate G1-G5 전원 PASS. D3 3경로(Preview CSS / Canvas Skia / Style Panel) 대칭 복구.

#### [107](../completed/107-preview-publish-root-symmetry.md) — Preview/Publish `:root` + body 대칭 복구 via shared-tokens

- **상태**: Implemented
- **완료일**: 2026-04-22
- **비고**: ADR-056 잔존 debt (Preview `:root` Apple SD Gothic Neo + body 하드코딩 체인 DEFAULT 불일치) 해소. `shared-tokens.css :root` 에 DEFAULT_BASE_TYPOGRAPHY font-family + line-height 추가 + Preview body font-family/line-height 제거 → :root 상속 (font-feature-settings cv02~cv11 보존) + injectBaseStyles() :root font-size 16px + handleThemeBaseTypography documentElement.style 확장. Gate G1-G6 PASS — Builder + Preview + Publish 3축 :root computed 동일. 구현 상세: [breakdown](../design/107-preview-publish-root-symmetry-breakdown.md)

#### [902](../completed/902-workspace-dot-background-layer.md) — Workspace Dot Background Layer — Builder 전용 에디터 크롬

- **상태**: Implemented
- **완료일**: 2026-04-25
- **비고**: 축 1: DOM+CSS `background-image` 2-layer (base + cursor glow) + 축 2: Skia `clearFrame` / `present` / `renderLegacy` 3 call site `Color4f(0,0,0,0)` 투명화. Body Spec SSOT 편입 (BodySpec `{color.base}` + `SHELL_ONLY_CONTAINER_TAGS` body lowercase + `BUILDER_ALIAS_MAP` alias) 로 페이지 body fill theme 대칭 확보. Gate G1 (런타임 무간섭 a-d) + G2 (Skia 투명화 안전성 a-c) 전원 PASS. UX 후속: glow idle fade-out 1s (Google Stitch 패턴). 후속 debt 는 ADR-109 로 이관. 구현 상세: [breakdown](../design/902-workspace-dot-background-breakdown.md)

#### [903](../completed/903-ref-descendants-slot-composition-format-migration-plan.md) — ref/descendants + slot 기본 composition 포맷 전환 계획

- **상태**: Implemented
- **완료일**: 2026-04-26
- **비고**: Phase 0 G1 (canonical 타입 land) + Phase 1 (canonical adapter) + Phase 2 G2 (Resolver 공통화 + 옵션 C default, PR #227) + Phase 3 G3 (a)/(e) (frameset → reusable/ref/slot 표현 가능성 + preview/persistence sync) + Phase 5 G5 (a) (IndexedDB schema 자동 migration write-through, PR #239/#240/#241/#242/#244) 4 가지 core 완결. **잔여 영역은 신규 ADR 로 분리**: G3 (b)/(c)/(d) Layout/Slot frameset 재구성 (pencil app 호환 완전 재설계) + G4 Editing Semantics UI 5요소 + G5 (b)~(f) `tag → type` rename + hybrid 6 필드 cleanup + imports/DesignKit 통합. 구현 상세: [breakdown](../design/903-ref-descendants-slot-composition-format-migration-plan-breakdown.md)

#### [020](../completed/020-design-kit-improvement.md) — Design Kit 패널 분석 및 개선 계획

- **상태**: Superseded
- **완료일**: 2026-04-27
- **비고**: by ADR-115. Proposed 상태로 land 되지 않은 채 5-Layer 아키텍처 + 6-step 파이프라인 분석만 완료. ADR-020 §2.1 자가 분석 (CRITICAL 기능 가치 부재) 가 ADR-115 의 제거 결정 근거로 인용됨. 본문 historical reference 보존.

#### [115](../completed/115-remove-designkit-system.md) — DesignKit 시스템 제거 — Theme/Variable 시스템과 중복 해소

- **상태**: Implemented
- **완료일**: 2026-04-27
- **비고**: PR #263 머지 (commit `16bd9288`, 23 파일 +451 / -2022 LOC). ADR-020 Supersede + 5 코드 경로 ~1,989 LOC 제거 (panels/designKit + stores/designKitStore + types/designKit.types + utils/designKit + panelConfigs/types.ts 정리). 외부 직접 의존 0 / DB 영향 0 / 사용자 데이터 로컬 파일만. 대안 A (즉시 전수 제거) 채택 — B/C/D 대비 위험 모든 축 LOW. Gate G1 type-check 3/3 + G2 잔존 reference 0 + G4 CHANGELOG PASS. ADR-111/112/016/011 reference 일괄 정리. 구현 상세: [breakdown](../design/115-remove-designkit-system-breakdown.md)

#### [110](../completed/110-canonical-themes-variables-land-plan.md) — Canonical `themes`/`variables` 필드 Land Plan

- **상태**: Implemented
- **완료일**: 2026-04-27
- **비고**: ADR-903 §3.10 phase 미명시 gap 해소. **Phase 1** (read-only snapshot adapter, G-A 통과) + **Phase 2** (write-through + resolver + round-trip + 시각 회귀 0). ts-3.1 themes write-through (`53906e26`) + ts-3.2 variables resolver Gate G-B(b) light/dark contract (`0e63a807`) + ts-3.3 round-trip 통합 4 tests (`e99f1054`) + ts-3.4 Chrome MCP dev runtime 검증 (Skia 2562×1768/CSS 토큰 정상/error 0) + ts-3.5 env flag `VITE_ADR110_P2_THEMES_WRITE_THROUGH` rollback 경로. 대안 B(read-only adapter → write-through) 채택. Gate G-A + G-B(a/b/c) 전원 통과. 검증: type-check 3/3 + canonical adapter 111/111 + db 142/142 PASS. 구현 상세: [breakdown](../design/110-canonical-themes-variables-land-plan-breakdown.md)

#### [112](../completed/112-editing-semantics-ui-5elements.md) — Editing Semantics UI 6요소 + Slot section base — reusable component/slot 추상 base

- **상태**: Implemented
- **완료일**: 2026-04-30
- **비고**: ADR-903 G4 잔여 흡수 완료. 6요소(① reusable/ref 시각 마커 ② 양방향 탐색 ③ detachInstance `Cmd+Opt+X` ④ resetDescendantsOverride 필드별 reset ⑤ 영향 미리보기 ⑥ Origin 토글 `Cmd+Opt+K`) + Properties ##Component section## + ##Slot section## base 구현. final gate closure: detach warning dialog 공통화, global detach shortcut, origin→instance per-item semantic highlight, 1000 instance impact count smoke, 50-ref copy/clipboard/paste/delete/slot assign sweep. ADR-111 은 이제 본 기능 위 frame authoring 편의 확장으로만 재개 가능. 구현 상세: [breakdown](../design/112-editing-semantics-ui-breakdown.md)

#### [114](../completed/114-imports-resolver-designkit-integration.md) — `imports` resolver + DesignKit 통합 — standalone plan 폐기

- **상태**: Superseded
- **완료일**: 2026-04-30
- **비고**: ADR-115 로 P5-F DesignKit integration scope 가 무효화됐고, 2026-04-30 ADR-116 선행 결정으로 P5-D/P5-E imports fetch/cache/resolver scope 도 standalone ADR 로 실행하지 않는다. `imports` 는 ADR-116 canonical core hook + import/export adapter boundary 로 흡수하고, Pencil `.pen` schema-equivalent parity 는 ADR-111 G5 에서 닫는다.

#### [111](../completed/111-layout-frameset-pencil-redesign.md) — Layout/Slot Frameset 완전 재설계 (pencil 호환) — ADR-112 frame-bundled preset 편의 확장

- **상태**: Implemented
- **완료일**: 2026-05-02
- **비고**: Direct cutover 로 feature flag/dev migration/backup 없이 canonical reusable FrameNode surface 를 기본 경로로 고정했다. FramesTab/PageLayoutSelector canonical read 고정, `PanelSlot`/`BottomPanelSlot` → `PanelArea`/`BottomPanelArea` rename, `useLayoutsStore`/`layoutActions` 본체 삭제, `canonicalFrameStore` + active `CompositionDocument` SSOT 전환 완료. G5 는 Pencil document-level import/export adapter, shared Pencil mapper, 5개 `.pen` fixture roundtrip, ADR-116 import payload adapter 통합으로 닫았다. 2026-05-03 post-cutover fix 군은 2026-05-05 rollback 으로 폐기됐다. 2026-05-06 current main follow-up 패치로 page-frame refresh body/Slot projection, shared frame multi-page refresh, Layout Preset Slot replace, frame/page body auto-selection, synthetic projection `order_num` DB write 제외, Frames tab `TreeBase`/`frame-tree` parity 를 다시 닫았다. 검증: FramesTab targeted 4 files / 39 tests PASS + Pages parity 2 files / 6 tests PASS + component/frame canonical regression sweep + `pnpm run codex:preflight` PASS. 구현 상세: [breakdown](../design/111-layout-frameset-pencil-redesign-breakdown.md)

#### [113](../completed/113-tag-type-rename-hybrid-cleanup.md) — `Element.tag → Element.type` rename + hybrid 6 필드 cleanup

- **상태**: Implemented
- **완료일**: 2026-05-02
- **비고**: Phase 1+2 mechanical rename, Phase 3 manual review, Phase 4 direct cutover, Phase 5 legacy mirror field quarantine 완료. DB migration/backup/flag 없이 `type` 단일 기준으로 고정했고 `runTagTypeMigration` / `normalizeLegacyElement` 를 제거했다. `componentRole` / `masterId` / legacy `overrides` / frame/slot/descendants mirror schema 는 Element/shared type surface 에서 제거하고 adapter boundary 로 격리했다. broader non-adapter raw fixture key bucket 0건. 2026-05-03 follow-up 은 2026-05-05 rollback 으로 폐기됐고, 2026-05-06 current main follow-up 패치는 `layout_id` / `slot_name` / component marker type schema 를 되살리지 않고 canonical adapter boundary + active `CompositionDocument` write-through 기준으로 frame/component 회귀를 다시 닫았다. 검증: frame/component canonical regression sweep + FramesTab targeted 4 files / 39 tests PASS + `pnpm run codex:preflight` PASS.

#### [116](../completed/116-canonical-document-ssot-transition.md) — Canonical Document SSOT 전환 계획

- **상태**: Implemented
- **완료일**: 2026-05-02
- **비고**: `CompositionDocument` canonical schema 를 final SSOT 로 승격. IndexedDB `documents` store + `DatabaseAdapter.documents`, canonical-only hydrate, canonical store debounce persistence, page shell canonical bridge, export/import `ProjectExportData.document`, Publish import type 전환까지 완료. legacy `pages`/`elements` compatibility export/import payload, DB `pages`/`elements`/`layouts` hydrate fallback, DB batch projection, `_meta` migration API, `getByLayout`, `layout_id` index 를 제거했다. runtime field access / Element type schema / raw fixture key grep gate 0건. 2026-05-03 post-cutover fix 군은 2026-05-05 rollback 으로 폐기됐고, 2026-05-06 current main follow-up 패치로 page-frame refresh/persistence/projection, component origin/instance persistence/override/customId, synthetic projection `order_num` DB write 제외, Nodes panel tree parity 를 다시 닫았다. 검증: frame/component canonical regression sweep + FramesTab targeted 4 files / 39 tests PASS + Pages parity 2 files / 6 tests PASS + `pnpm run codex:preflight` PASS.

#### [118](../completed/118-children-array-order-ssot.md) — children 배열 순서 기반 ordering SSOT 전환

- **상태**: Implemented
- **완료일**: 2026-05-07
- **비고**: G0-G6 완료. canonical `children[]` index를 page/frame/group/component/ref/slot structural order SSOT로 고정하고, `order_num`은 adapter/import/export/DB mirror 또는 collection/Table data bucket으로 격리했다. PageTree/LayerTree/Skia render-hit-test-layout/Preview/Publish/component materialization은 source/effective child order를 사용한다. Skia drag/drop final commit과 structural-only batch update는 canonical splice를 먼저 수행하고 legacy mirror를 export한다. Browser smoke: seeded local IndexedDB canonical document refresh 후 Home/Page Two/Page Three source order, derived page mirror 0/1/2, Body child order, canvas render 확인. 구현 상세: [breakdown](../design/118-children-array-order-ssot-breakdown.md)

#### [119](../completed/119-page-layout-order-mirror-cleanup.md) — Page/Layout order mirror 제거 및 canonical source-order 통합

- **상태**: Implemented
- **완료일**: 2026-05-08
- **비고**: G0-G6 완료. PageTree `orderNum` payload, page/layout `metadata.order_num`, Preview `RuntimePage.order_num`, page/bootstrap/body `order_num` seed, reusable frame `layouts.order_num`, IndexedDB `pages.order_num`/`layouts.order_num` index를 제거했다. page/layout order는 root `CompositionDocument.children[]` source order와 parent별 sibling subsequence projection으로 고정하고, Cloud `pages.order_num`은 `projectSync` adapter boundary에서만 call-time derived compatibility field로 유지한다. 구현 상세: [breakdown](../design/119-page-layout-order-mirror-cleanup-breakdown.md), [inventory](../design/119-page-layout-order-inventory.md)

#### [120](../completed/120-legacy-mirror-persistence-cleanup.md) — Legacy mirror persistence 제거

- **상태**: Implemented
- **완료일**: 2026-05-08
- **비고**: G0-G6 완료. local project-state persistence를 `DatabaseAdapter.documents`/IndexedDB `documents`로 닫고 production runtime `db.pages/elements/layouts` project-state call site를 0건으로 만들었다. `DatabaseAdapter.pages/elements/layouts` public surface를 제거하고 IndexedDB `DB_VERSION` 14 upgrade에서 `pages`/`elements`/`layouts` objectStore를 delete-only cleanup allowlist로 삭제한다. `projectSync` upload는 document-derived Cloud row projection만 사용하고, legacy-only cloud download는 one-shot `CompositionDocument` 변환 후 `db.documents.put()`만 수행한다. Browser smoke: `1f180030-67c4-486d-b6a0-498bcea152f5` refresh 후 DB v14, mirror stores 없음, active document 존재, order payload 0, console events 0. 구현 상세: [breakdown](../design/120-legacy-mirror-persistence-cleanup-breakdown.md), [inventory](../design/120-legacy-mirror-persistence-inventory.md)

#### [121](../completed/121-indexeddb-legacy-surface-cleanup.md) — IndexedDB legacy surface cleanup

- **상태**: Implemented
- **완료일**: 2026-05-08
- **비고**: G0-G6 완료. `composition` IndexedDB에서 dormant `metadata` sync store/API, duplicate `composition.history` store/API, consumer 없는 `designVariables` adapter mismatch를 제거했다. `DB_VERSION` 15 upgrade는 `pages`/`elements`/`layouts`와 함께 `metadata`/`history`/`design_variables` stale store를 delete-only cleanup으로 삭제한다. `composition-history` 별도 DB와 active theme/data stores는 유지하고, [당시 IndexedDB 스키마](https://github.com/rblood79/composition/blob/4020f82c07f532475a40294607af6ae5a6e54c0b/docs/reference/schemas/INDEXDB.md)를 v15 current schema로 재작성했다. 구현 상세: [breakdown](../design/121-indexeddb-legacy-surface-cleanup-breakdown.md), [inventory](../design/121-indexeddb-legacy-surface-inventory.md)

#### [012](../completed/012-rendering-layout-pipeline-hardening.md) — 렌더링/레이아웃 파이프라인 하드닝

- **상태**: Superseded
- **완료일**: 2026-04-30
- **비고**: ADR-009 기반 Taffy/PixiJS hardening 실행계획은 ADR-900 Unified Skia baseline 이후 legacy residual 로 격하. P0~P2 + P3-2/P3-3 이력과 P3-1 dirty tracking 잔여 debt 는 historical reference 로 보존하고 active root queue 에서는 제거

#### [122](../completed/122-canonical-only-runtime-legacy-mirror-removal.md) — Canonical-only runtime 전환 및 legacy mirror 제거

- **상태**: Implemented
- **완료일**: 2026-05-09
- **비고**: G0-G6 완료. Builder internal runtime mutation/read/render/preview path를 canonical document source로 수렴시키고 mutable legacy `Element[]` mirror write-back을 제거했다. Preview active channel은 `UPDATE_CANONICAL_DOCUMENT`, Skia는 canonical scene model/read-only maps, History add/remove/group은 canonical node events를 사용한다. `canonicalLegacyStoreCacheBridge`/`recoverElementsSnapshot` 제거, direct legacy `state.elements` grep 0, ADR-113/116 grep gate recovery, add/update/remove store helper canonical-before-cache closure 완료. Main closure commit: `d72b85441`, docs sync commit: `470b616ed`. 검증: exact G6 builder 25 files / 311 tests PASS, shared 5 files / 54 tests PASS, full Phase 6 browser smoke PASS, `pnpm run codex:preflight` PASS. 구현 상세: [breakdown](../design/122-canonical-only-runtime-legacy-mirror-removal-breakdown.md), [inventory](../design/122-canonical-only-runtime-legacy-mirror-removal-inventory.md)

#### [123](../completed/123-cloud-document-row-schema.md) — Cloud document-level row schema 단일화

- **상태**: Implemented
- **완료일**: 2026-05-10
- **비고**: Phase 0-6 직렬 land — `documents` table + `DocumentsApiService` + cloud read/write canonical-primary + dashboard seed + boundary quarantine grep gate (5/5 PASS). Cloud migration `002_create_documents_table.sql` deployment 별도. ADR-126 응용 진입 prerequisite 1/4. 구현 상세: [breakdown](../design/123-cloud-document-row-schema-breakdown.md), [inventory](../design/123-inventory.md)

#### [124](../completed/124-canonical-only-history-schema.md) — Canonical-only history entry schema

- **상태**: Implemented
- **완료일**: 2026-05-10
- **비고**: Phase 0-5 직렬 land — `CanonicalUpdateEvent` + apply (G1) + entry layer canonical event 부착 (G2) + `migrateV1EntryToV2` adapter (G3) + `HistoryEntry` deprecation marker + IndexedDB v1→v2 onupgradeneeded migration. Phase 4 type 삭제 + `historyActions` cleanup 은 v2 migration 안정화 후 followup. ADR-126 응용 진입 prerequisite 2/4. 구현 상세: [breakdown](../design/124-canonical-only-history-schema-breakdown.md), [inventory](../design/124-inventory.md)

#### [125](../completed/125-render-input-canonical-native-contract.md) — Render input canonical-native contract

- **상태**: Implemented
- **완료일**: 2026-05-10
- **비고**: Phase 0-1-2a-3-4-5-6 land — 외부 contract canonical-native 도달 (`layoutCache` caller swap → `calculateFullTreeLayoutFromSceneModel` + Preview `UPDATE_ELEMENTS` receive 제거 + bootstrap fallback canonical-only + `order_num` closure ADR-122 HC.5). Phase 2-b 의도된 skip — `fullTreeLayout` 내부 `elementsMap.get()` 이 이미 canonical-native consumer (single-pass derive view), raw traversal 변경 시 O(1)→O(depth) 회귀 위험. 검증: FPS 96-120 idle ≥60fps + canvas 2612x1768 + console error 0 + preflight FULL TURBO PASS. ADR-126 응용 진입 prerequisite 3/4. 구현 상세: [breakdown](../design/125-render-input-canonical-native-contract-breakdown.md), [inventory](../design/125-inventory.md)

#### [126](../completed/126-element-type-deprecate.md) — Element 타입 Deprecate — final canonical-only runtime

- **상태**: Implemented
- **완료일**: 2026-05-11
- **비고**: Phase 0 inventory freeze + Phase 1 G1 PASS. Phase 2 Skia/layout/ref resolver/preview/panels/interaction/frame-tree/preset/generated-child/collection/table/drop-target/canvas bootstrap follow-up land. Phase 3 store cache state contract slice land. Phase 4 utility/grouping/creation/indexer/loader/history-helper/element-update/element-removal/history-actions/elements page-removal/inspector-actions/legacy-scene-boundary map contract slices land. Phase 5 derived-view cleanup 완료. Phase 6 `Element` interface deprecation marker + local import lint gate + scoped production import audit cleanup + final authenticated browser smoke land. 검증: builder type-check, targeted Vitest 누적 PASS, isolated ADR-126 lint gate PASS, scoped production multiline import grep 0건, `pnpm run codex:preflight` PASS, final browser smoke create/edit/delete/undo/redo/reorder/origin-instance/refresh PASS, rAF median 120.48fps, console/page/http error 0. broad `Element[]` / `: Element` grep 은 false positive triage seed 로만 유지. 구현 상세: [breakdown](../design/126-element-type-deprecate-breakdown.md), [inventory](../design/126-inventory.md), [Phase 1 validation](../design/126-phase1-validation.md)

#### [127](../completed/127-canonical-traversal-helper-and-scene-model-redesign.md) — Canonical-native traversal helper + scene model 재설계

- **상태**: Implemented
- **완료일**: 2026-05-10
- **비고**: Phase 0-3 직렬 land — Phase 1 helper API 6 신설 (`canonicalTraversalHelpers.ts` + 28/28 unit test) + Phase 2 scene model 재설계 (`elements: Element[]` → `nodes: CanonicalNode[]` + `nodesMap` + `childrenByParent` canonical-native + `canonicalSceneModelLegacy.ts` boundary 격리) + Phase 3 verification (type-check FULL TURBO + targeted vitest 30/30 + preflight FULL TURBO + console error 0). ADR-126 Phase 2 prerequisite 충족. 5 agent 병렬 dispatch (codex review + 4 Explore — Phase 0 inventory / Phase 2 hot path / Phase 4-5 + ADR-124 followup / scene caller 영향) 사전 분석 후 직접 진행. **Superseded in part by ADR-128 (cloud transport 영향 부분, 2026-05-12)**. 구현 상세: [breakdown](../design/127-canonical-traversal-helper-and-scene-model-redesign-breakdown.md)

#### [128](../completed/128-cloud-backend-decommission.md) — Cloud backend decommission — auth-only 격하 + cloud data layer dead code 인정

- **상태**: Implemented
- **완료일**: 2026-05-12
- **비고**: Phase 1-6 직렬 land — Phase 1 builder canvas 영역 cloud 호출 25+ 제거 (`704350cbb`) + Phase 2 cloud adapter file 11개 / projectSync / projectMerger / dashboard cloud UI 일괄 제거 (`a58ae1975`, -2,441 line) + Phase 3 export/import + TokenService 결정 lock-in (TokenService IndexedDB-native 통일) + Phase 4 ADR-121~127 part-supersede addendum (ADR-123 in full / 나머지 in part) + Phase 5 baseline 측정 (type-error 699→683 -16 cumulative / 번들 raw 5.4MB / gzipped 1.5MB land-후 reference baseline) + Phase 6 Status Implemented + README/CHANGELOG. MCP 브라우저 smoke (create/edit/undo) PASS, cloud 호출 0건. 구현 상세: [breakdown](../design/128-cloud-backend-decommission-breakdown.md)

#### [130](../completed/130-layer3-canonical-vocabulary-alignment.md) — Layer 3 Canonical Vocabulary 정렬 — Group → frame 분리

- **상태**: Implemented
- **완료일**: 2026-05-13
- **비고**: Phase 0~9 land — Frame.spec.ts + factory rename(createFrameLayoutDefinition) + elementGrouping transitional filter + preview/implicitStyles/utils frame case + hydration migration(isLegacyGroupForFrameMigration) + pencil-adapter toPencilType explicit Group case. type-check baseline 602 유지, codex:preflight PASS

#### [132](../completed/132-usecollectiondata-useasynclist-alignment.md) — useCollectionData useAsyncList 정합 + collections sink 통일 + rename + Transformer 제거

- **상태**: Implemented
- **완료일**: 2026-05-13
- **비고**: 8 Phase 전수 완결 (commits `12d1ff833..c52fd344f`. type-check 3/3 PASS. -814 LOC net) — Phase 0 inventory + Phase 1 useAsyncList 단일화 (G1) + Phase 2/3/4 lock-in + Phase 5 rename sweep 36 파일 + DB_VERSION 17→18 (G6 6-way) + Phase 7 Transformer 16 파일 제거 + TransformerList.tsx 삭제 (G7 5-way) + Phase 8 Implemented. 응용 ADR — ADR-131 Phase 8 revert framing 직접 후속. (a) RSP useAsyncList 정통 패턴 정합 + collections.runtimeData 단일 sink. (b) `data_tables`/`dataTables` → `collections` rename — RSP Dynamic Collections 용어 1:1 정합, 옵션 1 lock-in (UI surface Pascal `DataTable` 유지 / internal Pascal `Collection*` rename). (c) Transformer 3-Level 시스템 전수 제거 — dead infrastructure (외부 caller 0건). 구현 상세: [breakdown](../design/132-usecollectiondata-useasynclist-alignment-breakdown.md)

#### [131](../completed/131-events-data-actions-first-class-collections.md) — events/data/actions 일급 컴포넌트 루트 컬렉션 (ADR-116 §3 partial supersede)

- **상태**: Implemented
- **완료일**: 2026-05-13
- **비고**: Phase 0-8 전수 완결 — Phase 0 inventory baseline (`5a4eab270`) → Phase 1 schema land G1 (`7c7bd69b0`) → Phase 2 adapter migration G2 (`b51aea868`, round-trip 17/17 PASS) → Phase 3 store/bridge API (`7b6bf2057`, 11/11 PASS) → Phase 4 consumer rewrite dual-write (`2e20fe393`) → Phase 5 Inspector UI 3 panel G3 (`80199c8a6`, DataPanel + ActionsPanel 신규) → Phase 6 ADR-116 §3 cleanup G4 (grep gate production direct access 0건) → Phase 7 IndexedDB store land (events/data/actions store 3개, DB_VERSION 15→16) → Phase 7-revert (data store drop, DB_VERSION 16→17, 사용자 framing 정정) → Phase 8 SerializedData / `CompositionDocument.data` 영역 전수 revert (사용자 framing 완결 — RAC/RSC data SSOT = `data_tables`). ADR-133 (Proposed 2026-05-13) 가 Phase 5 G3 ActionsPanel UX 표면 결정만 partial reverse — schema root collection 격상은 유지. Implemented 승격 commit: `217ac682a`

#### [042](../completed/042-spec-dimension-injection.md) — Spec Container Dimension Injection

- **상태**: Implemented (타협)
- **완료일**: 2026-05-13
- **비고**: Tier 1 text width 추정 제거 (`fontSize * 0.55` / `text.length * 0.55` / `0.35`) 100% land — Tag / Breadcrumbs / Tabs 모두 `_containerWidth` injection 으로 정합. Tier 1 확장 `_containerWidth/_containerHeight` injection 패턴 다수 컴포넌트 확산 — ProgressBarTrack / SearchField / ColorField / Select / GridList / SelectTrigger / MeterTrack 등. Tier 2 `size.height/2` → `_containerHeight/2` 본문 ROI 보류 결정 유지 (Table / Toast / Skeleton / Disclosure 5+ 위치 의도된 잔존, 본문 §Phase별 ROI 분석 "1~2px 차이 육안 거의 불가" 명시). Tier 3 StatusLight (utils.ts) 본문 보류 결정 유지. 타협 사유 (사용자 결정 2026-05-13): "현실적으로 Skia 와 HTML 의 1-2px 를 일치시킬 수는 없음. 그래서 현재는 미완이지만 타협안으로 완료로 이동". Implemented 승격 commit: `e2932cc62`

#### [026](../completed/026-responsive-constraint-ui.md) — Responsive Constraint UI (Size Mode → CSS 매핑)

- **상태**: Implemented (타협)
- **완료일**: 2026-05-13
- **비고**: Phase 1-4 land 완료 — Size Mode (Fixed/Fill/Fit) + Min/Max + Aspect Ratio + Self-Alignment 3x3 그리드 + Fill 비활성 힌트 (Block 부모 Height Fill). 본문 §"Phase X 완료 (2026-03-08)" 진행 로그 4 Phase 전수 land. **이행 안 함 결정 4건** (사용자 결정 2026-05-13): (1) Phase 3 Box Model 다이어그램 — "핵심 가치 대비 복잡도 높음" / (2) Phase 4 부모 display 변경 시 자동 CSS 재매핑 — "위험도 높음, 수동 재선택 유지" / (3) Phase 4 다중 선택 일괄 적용 — "스타일 패널 단일 selectedElementId 제약" / (4) Phase 1 §변경 파일 목록 `sizeModeResolver.test.ts` (신규) — Gate evidence 미land, 회귀 발견 시점에 fixture 추가. 본문 §"이행 안 함 결정 (2026-05-13)" 섹션에 표 영속화

#### [135](../completed/135-page-frame-projection-interaction-boundary.md) — Page-Frame Projection Interaction Boundary

- **상태**: Implemented
- **완료일**: 2026-05-14
- **비고**: render-space interaction map, projection metadata, selection resolver, drag/drop canonical target resolver, Slot descendants roundtrip, frame scope/index convergence, `updateElement` atomicity, page activation regression, bootstrap/lazy-load canonical-only hydrate 완료. targeted Vitest 16 files / 62 tests + type-check/preflight + authenticated browser smoke PASS. 유지보수: projected render ID가 canonical document / IndexedDB / store mirror hydrate source로 유입되지 않는지 regression gate 유지. 구현 상세: [breakdown](../design/135-page-frame-projection-interaction-boundary-breakdown.md)

#### [136](../completed/136-scene-projection-version-ssot-hardening.md) — Scene Projection Version SSOT Hardening — ADR-135 후속 projection/version contract 강화

- **상태**: Implemented
- **완료일**: 2026-05-15
- **비고**: Phase 0-4 완료. `sceneVersion`에 stable resolved projection content signature를 포함해 same-count props/parent/ref/projection metadata 변경을 version 변경으로 고정했다. `visibleFrameRoots`는 `renderNodesMap`만 authoritative source로 사용하며 `sceneNodesMap` fallback을 제거했다. downstream render-to-scene fallback static gate를 추가해 단일 라인/멀티라인 `renderNodesMap.get(...) ?? sceneNodesMap.get(...)` 회귀를 차단한다. 검증: targeted Vitest 7 files / 27 tests PASS, `pnpm run codex:typecheck` PASS, `pnpm run codex:preflight` PASS. 구현 상세: [breakdown](../design/136-scene-projection-version-ssot-hardening-breakdown.md)

#### [137](../completed/137-selection-consumer-contract.md) — 선택 소비자 계약 — Page-bound Action 의 stale-mismatch 차단

- **상태**: Implemented
- **완료일**: 2026-05-15
- **비고**: Phase 0-6 완료. `ImmediateSelectionSnapshot` opaque snapshot과 `DeferredSelectedElement` display marker를 도입하고, page-frame binding을 selection/explicit 2 진입점으로 분리했다. PageBodyEditor stale mismatch에서는 PageLayoutSelector/PageParentSelector를 숨기고, PageLayoutSelector는 commit 시점 snapshot을 사용해 Page A→B 직후 Frame 변경이 stale `pageId` closure로 Page A에 적용되는 경로를 제거했다. `.agents/*` + `.claude/*` 규칙과 targeted Vitest/static fixtures를 추가했다. 검증: targeted Vitest 5 files / 19 tests PASS, `pnpm run codex:preflight` PASS, browser quick check errors 0 / warnings 4, baseline 550 유지. 구현 상세: [breakdown](../design/137-selection-consumer-contract-breakdown.md)

#### [139](../completed/139-component-registration-symmetry-gate.md) — 컴포넌트 등록·대칭 build-time gate — 레지스트리 등록 누락 build/CI 차단

- **상태**: Implemented
- **완료일**: 2026-05-17
- **비고**: Phase 0-3 전수 완결 — Phase 0 inventory (7 레지스트리 enumerate + per-registry expected-set 모델, G0) + Phase 1 `componentRegistrationContract.test.ts` (불변식 A spec⟹TAG_SPEC_MAP / 불변식 B placeable⟹rendererMap+TAG_SPEC_MAP+getDefaultProps + builder merged 정합 + negative fixture, G1) + Phase 2 `test:registration-contract` script + `codex:registration` → `codex:preflight` 체인 편입 (G2) + Phase 3 `BASELINE_RATCHET` (baseline append 시 FAIL / 감소 시 재측정 FAIL, G3). contract test 10/10 PASS, 미등록 32건 baseline known debt + `Image` intended exception. 대안 B (contract test + baseline allowlist) — infrastructure ADR, D1/D2/D3 content 변경 0, BC 0%, type-check baseline 547 유지. 구현 상세: [breakdown](../design/139-component-registration-symmetry-gate-breakdown.md)

#### [140](../completed/140-press-scale-micro-interaction.md) — react-aria-starter press-scale micro-interaction 도입

- **상태**: Implemented
- **완료일**: 2026-05-17
- **비고**: Phase 1~5 전수 완결 — leaf(Button/ToggleButton `scale:0.95` / DisclosureHeader `scale:0.97`)는 spec `states.pressed.scale` → CSSGenerator `transform: scale()` 자동 생성, sub-element(Calendar·RangeCalendar 셀 0.9 / GridList 항목 0.98 / Tag 0.96·remove-button 0.9 / Switch thumb 비균일 `1.2 1`)는 수동 CSS. 하이브리드(대안 A). DD1 inset-shadow 제거 + DD2 Switch thumb press 신축만 + DD3 button archetype 공통 transition에 `transform 0.15s ease` 추가. Skia `componentState`가 default·disabled만이라 press 미렌더 → Skia 작업 0, default·disabled D3 대칭 무영향 (pressed 비대칭 Risks R5 의도 수용). 검증: type-check baseline 547 무증가, `@composition/specs` 326/326 PASS, CSSGenerator snapshot 20개 갱신. 구현 상세: [breakdown](../design/140-press-scale-micro-interaction-breakdown.md)

#### [138](../completed/138-component-palette-reusable.md) — 컴포넌트 패널 복합 컴포넌트 reusable origin-instance 부착 — Tabs/Card dynamic 검증 + 진입점/fork UX

- **상태**: Implemented
- **완료일**: 2026-05-18
- **비고**: Phase 0-3 완결. AddAsComponentMenu 진입점 + InstanceForkBadge fork UX + vitest 11/11 (reusableTabs 8 + reusableCard 3) + Chrome MCP 5 시나리오. 등록·fork 축은 ADR-148 흡수 (2026-07-08 confirm — fork UX 변경 0 승계, 등록 축은 148 Phase 1 대체 예정). 완료 표 행 신설 (기존 누락 정비)

#### [141](../completed/141-rac-starter-spec-style-sync.md) — react-aria-starter 참조 스타일의 Spec D3 반영

- **상태**: Implemented
- **완료일**: 2026-05-18
- **비고**: Phase 1~5 전수 완결. 반영: H16 Disclosure chevron rotate / H5 Link underline / H7 DropZone drop-target / H14·H15 Modal radius·max-width. P1 형태·P3 입체감은 G3 디자인 결정으로 기각(composition 사각/flat 의도적 발산), P4·P5 구조분은 의도적 multi-size·다른 디자인 모델 / R2·R5 로 exclude·defer (Phase 3·4 기계적 채택 0건). CSSGenerator `compositionOwnsContainerBox` 헬퍼 4 site 정밀화. 대안 B (패턴 선별 채택). 본문 `completed/`. design breakdown: `design/141-rac-starter-spec-style-sync-breakdown.md`

#### [142](../completed/142-starter-spec-component-system-cutover.md) — RAC primitive binding + canonical 문서 기반 컴포넌트 시스템 family 단위 cutover

- **상태**: Implemented
- **완료일**: 2026-06-02
- **비고**: **scope 축소 종결 (2026-06-02)**. 공통 기반(G2) + family 단위 cutover land. **DOM/Inspector 7 family 전부 catalog generic 전환**(①~⑧ `cutover:"catalog"`). **Skia generic = box+text+skiaPrimitive 재현 가능 family 까지** — primitives/fields/selection(Slider 제외)/Tree/overlays(Dialog·Modal·Popover·DropZone). **Skia 잔여(`skiaLegacy:true`) = collections 7 + Table + date 4 + Tooltip + Slider 데이터-결합형 backend(items 순회/2D grid/날짜 grid) → [ADR-146](../completed/146-listboxitem-ref-template-row-projection.md)(ListBox proof) + [ADR-920](../completed/920-rac-format-interactive-projected-tree.md)(Projected Tree, Proposed) 이관**. color(arc/wheel/gradient)는 사용자 지시로 scope 외. 컴포넌트=canonical reusable 문서 / 코드 정의=leaf RAC `PrimitiveBinding` / 등록=단일 `componentCatalog` / 시각 SSOT=theme·tokens. 대안 E 채택. ADR-036/907/908 status 재평가는 Skia 완전 전환(ADR-920) 시점 이연. 검증: 7 family cutover 커밋(`94d3833d9`..`79abf9a79`) + Chrome MCP cross-check(family 단위) + type-check 5/5 + 관련 vitest PASS. 본문 §7 갱신 주석.

#### [143](../completed/143-canonical-token-field-realignment.md) — Canonical 시각 토큰 필드 정명 + theme/token SSOT 재정렬

- **상태**: Implemented
- **완료일**: 2026-05-19
- **비고**: Phase 0~6 전수 완결 — canonical `CompositionDocument.variables`→`tokens` 정명 + adapter/resolver(`resolveCanonicalToken`) + 토큰 델타 저장(`buildTokensSnapshot`/`mergeTokensSnapshot`, 미커스터마이즈 `tokens` ≤ 5KB) + IndexedDB `design_tokens`/`design_themes` objectStore 폐기(`DB_VERSION` 18→19) + dead ThemeStudio chain 제거(`themeStore`/`TokenService`/`ThemeService`/`useTokens`/`VariableBindingButton` — UI 진입점 0 으로 전 chain dead 확인, -1528 LOC) + 런타임 `variables` 도메인 경계 주석 + ADR-142 Decision #5 wording sync + ADR-110 partial supersede. 대안 A 채택, 잔존 HIGH 0. type-check 3/3 PASS(baseline 547). 본문 `completed/`. design breakdown `design/143-canonical-token-field-realignment-breakdown.md`.

#### [145](../completed/145-listbox-template-element-single-component-proof.md) — ListBox Template Element SSOT — 정상 tree화 적용 (industry-standard pattern, Round 3 Lite framing)

- **상태**: Implemented
- **완료일**: 2026-05-27
- **비고**: Phase 0 / A / B / E 전수 완결 — Phase 0 inventory + hydration helper (`isLegacyListBoxWithoutTemplate`, G0, commit `c91a673a2`) + Phase A factory `ListBoxItem` template + canonical 직렬화 + reusable master round-trip (G1, commit `1db2a6ac6`) + Phase B `ListBoxSpec.render.shapes` `_listBoxItemTemplateStyle` 우선 소비 + Skia `_viewport: { top, bottom }` row/section header culling + `StoreRenderBridge` `useScrollState.scrollMap` passthrough (G2, commit `606200bce`) + Phase E Implemented 승격 + ADR-076 patch 참조 + CHANGELOG/README 동기화 (G3, 본 commit). type-check baseline 547 무증가, ADR-145 Phase A round-trip 11/11 PASS, specs ListBox 19/19 PASS, buildSpecNodeData 17/17 PASS. **폐기 (Round 3)**: Round 2 의 G3 (4 fixture canonical SSOT verification) + G4 (1000/10000/100000 row perf proof + `computeDescendantsFingerprint` stub 해제 비용 측정) — already-known-good 패턴 재증명 over-engineering. ADR-076 baseline framing patch (전면 reverse 아님, items props SSOT 유지). base ADR = ADR-112/116/122/130. ADR-132 `collections.runtimeData` 진입점 보존. 대안 A 채택 (잔존 HIGH 0). 본문 `completed/145-listbox-template-element-single-component-proof.md`. design breakdown `design/145-listbox-template-element-single-component-proof-breakdown.md`.

#### [146](../completed/146-listboxitem-ref-template-row-projection.md) — ListBoxItem Ref Template and Row Projection

- **상태**: Implemented
- **완료일**: 2026-05-28
- **비고**: Phase 0~6 전수 완결 — Components system page bootstrap/runtime exclusion + `ListBoxItem/Default`/selected/ListBox origin seed + locked ref template anchor + shared slot host policy + Layer Tree `Rows` projection + projected id mutation guards + Skia `ListBoxItem` row renderer + parent composite row paint active path 제거 + ADR-145 local template → origin/ref anchor idempotent migration. targeted builder 26 files / 133 tests PASS, specs ListBox/ListBoxItem/spacing 22 tests PASS, type-check PASS(baseline 480). ADR-145 Phase B partially superseded by ADR-146.

#### [148](../completed/148-reusable-slot-system-unification.md) — Reusable·Slot 시스템 단일화 — 전면 reusable entry 등록 + slot 모델 일반화

- **상태**: Implemented
- **완료일**: 2026-07-17
- **비고**: Phase 0~4 완결 (execute-adr) — P0 ADR-147 승계 정정(slot 자식 배선: shared `slotRoles.ts` + projection `_slots` + Skia escape/DOM emit/layout 소비) → P1 등록 전환(catalog `kind:"reusable"` + `REUSABLE_BY_TYPE` 인덱스 2원화 + placeable 단일성) → P2 IconButton 첫 신규 reusable + propsSchema(`metadata.propsSchema`) 첫 소비 + 템플릿 바인딩 `{키}` 치환 엔진(resolve 양축) → P3 factory-대체군 재판정(InlineAlert/Card 적격 전환 + factory seam 삭제, Toast/IllustratedMessage 보류·부적격 기록) + renderCard variant 미전달 HIGH 수정 → P4 collection item slot 이식(GridListItem label/description + MenuItem icon/label/shortcut/description, `SLOT_ROLES` += shortcut, gridlist projection `_slots` + `gridlist_card` escape + `renderMenuItemSlotParts`). 잔존 R9: publish 앱 slot 구성 미소비(registry 직접 렌더 — 후속 분리). ADR-147 Superseded 승계 정본

#### [149](../completed/149-events-panel-canonical-simplification.md) — EventsPanel 전면 재설계 — 2-depth UX + canonical events/actions primary 편집 (Wave 1 delivered)

- **상태**: Implemented
- **완료일**: 2026-07-19
- **비고**: **Option A 재정의** (사용자 confirm). Wave 1 편집 delivered: 2-depth EventsPanel(878→~~330 LOC + EventAccordionItem 신규, HC1 depth≤2/overlay0) + canonical primary 편집(단일 write 진입점 updateEventsRootCollection) + ActionsPanel 제거(HC4) + dead EventHandlerFactory 은퇴 + 역방향 adapter migrateRootCollectionToLegacy(HC5) + round-trip 동등성(vitest 34/34). **Phase 3 recon 에서 원 전제(런타임 canonical 소비) 거짓 판명** — 패널 이벤트 올바른 소비 런타임 0개(EventHandlerFactory dead/Preview 미동작/publish element.events mismatch) → 실제 런타임 동작 bridge + true 방향 역전 + cross-event reuse + Wave 2 RAC convention = **별도 ADR 이관**(backlog). commit 2a~~closure(b261ec4a4..64a54eb08).

#### [151](../completed/151-builder-residual-parity-defect-remediation.md) — 빌더 잔여 CSS↔Skia 발산·잠재 결함 일소 전략

- **상태**: Implemented
- **완료일**: 2026-07-17
- **비고**: Phase 0~~6 완결 — 재실측 freeze(B1~~B22) + Calendar/RangeCalendar·Card·Link·Tree·GridList row·StatusLight·Badge·Checkbox·B8 Table 402 수정 + B10/B11/B4/B12 텍스트 측정 기인 수용(golden 고정) + B7 Menu 트리거 통일(사용자 결정) + B18 fontVariant 방어 + B22 CSS width:100% 채널 배선(Text/Table/Separator/Heading/Paragraph/Description — Disclosure(Group) 은 전제 착오 철회) + tree_golden N10·JS golden 편입. 잔여(엔진 percent-in-intrinsic/TableView/IllustratedMessage/preview 페이지 전환)는 breakdown §Phase 6 잔여 기록 표 정본. 검증: layout 244/244·shared 590/590·specs 563/563·tree_golden 11/11·Chrome MCP 2-컨텍스트 실측

#### [153](../completed/153-render-optimization-measurement-first-adoption.md) — 유사 빌더 렌더링 최적화 — 측정 보강 + Paint 풀 + node Picture 캐시 + ping-pong 스냅샷 (P4 incremental budget 은 G4 미달 미도입 종결)

- **상태**: Implemented
- **완료일**: 2026-07-28
- **비고**: Phase P1~P3 반영, P4 incremental budget 은 G4 미달로 미도입 종결

#### [154](../completed/154-responsive-breakpoint-authoring.md) — 반응형 Breakpoint 저작 배선 — viewport 별 스타일 편집 + 3경로 출력

- **상태**: Implemented
- **완료일**: 2026-07-19
- **비고**: Phase 1~~3 완결 (execute-adr) — P1 canonical `CanonicalNode.responsive?` + `responsive.types.ts` shared 이동 + .pen roundtrip → P2 BuilderHeader 스위처→`activeBreakpoint` bridge + `resolveResponsiveLayoutNode`(R1: 시그니처 계산 이전 resolve 로 merged style 이 캐시 자연 무효화) + Inspector override 편집·canonical write → P3 `responsiveCss.ts` SSOT(Preview·Publish 공용, Skia 와 동일 `getResponsiveValueWithCascade`) + `@media !important`(R6: stylesheet important-author 가 non-important inline 이김, base inline BC 0). live G2: Preview/Publish 리사이즈 3-breakpoint(desktop 200/tablet 200/mobile 80) + Skia↔DOM 동시 대칭(width 80==80px). **render-visual 대칭 해소(후속 fix)**: fontSize/textAlign(2/14) Skia glyph 를 `StoreRenderBridge.buildNodeForElement` 에서 동일 resolveResponsiveLayoutNode 적용 → 14/14 대칭(live window probe: fontSize desktop 14↔mobile 40). **잔여 전부 해소(2026-07-19 후속, 잔여 없음)**: breakpoint 배지 UI + `ResponsiveSection` + `ResponsiveVisibilityEditor` 배선 `8d9e7a417` / `updateSelectedStylePreview` 비-desktop live preview `6e25bf020` / apps/publish 리액트 SSG @media(`collectResponsiveCssFromElements` + derive responsive + shared `Element.responsive?`) `7f474a9cc` — publish 3경로 + Skia/render 전 축 완결. 커밋 `e065fdb74`(P1)/`c262b1566`·`b693f0862`·`e8e70b9ed`(P2)/`cb049019d`·`f04af96b0`·`66da1a7d6`(P3)/`62b6ebe34`(render-visual). design breakdown `design/154-responsive-breakpoint-authoring-breakdown.md`. **개정 1 Implemented (2026-07-23)**: write 모델 반전 — 기본 전역 + Layout·Transform 한정(32키) 명시적 override(Responsive 섹션 opt-in). Phase R0~~R4 (`6a9e951f5`/`f0f273da9`), live G5 write 6-exercise + picker, useResetStyles 68 회귀 + 신규 20 유닛 (본문 §개정 1 + breakdown §9)

#### [155](../completed/155-hidden-panel-selection-fanout-gating.md) — 숨은 패널 selection fan-out 차단 — 패널 활성 gating

- **상태**: Implemented
- **완료일**: 2026-07-17
- **비고**: Phase 0~3 완결 — 비활성 패널을 React 19.2 `<Activity mode="hidden">` 무조건부 래핑 (`PanelContainer` 1곳, 14패널+신규 자동 커버). 숨김 중 필요 부수효과는 `CanvasSelectionShortcuts` host 이전 (properties 11 핸들러 + styles copy/paste), nodes/datatable 부트스트랩은 BuilderCore primary 재확인. G3 실측 (550 요소): 선택 클릭 longtask 0건 (baseline ~110ms 상시) + commit effect busy 74%→12% (MutationEffects 0%). G4: 스크롤 offset display:none 소실 → scroll 기록→rAF 복원 보완, 입력 세션·popover·애니메이션 회귀 0. 12패널 dead 가드 정리 동반. 커밋 `2e1fbacde`..`92b62469b`

#### [156](../completed/156-engine-css-parity-alignment-margin.md) — engine CSS 정합 복구 — 발산 17군 + Chrome 차등 oracle 도입

- **상태**: Implemented
- **완료일**: 2026-07-18
- **비고**: Phase 0~~6 완결 — 실 Chrome(`@vitest/browser`+Playwright, DOM `getBoundingClientRect` ground truth)을 자동 차등 oracle 로 도입해 순환 oracle(`golden.rs` 명세 손계산) 해소 + 엔진↔CSS 발산 17군(E1~~E17) 수정. Phase 1 하니스+672 조합(flex 교차축 384+main 288) 재도출 / Phase 2 E1 align-self·E6 percent height(축별 ctx) + R6 `justifySelf` 캐시 키(`6a2c50d0b`) / Phase 3 grid 커널 E2·E12·E13·E14(옵션 3-b = 정렬만, 크기 stretch·JS DFS 존속, `efb73aebc`~~`7d391f78d`) / Phase 4 E3 부모-자식 상쇄·E7 음수 margin·E8 reverse·E17 overflow BFC(`6abd83aac`) / Phase 4.5 E10 relative·E11 absolute 3종(`be8c95824`) / Phase 5 E4 margin auto·E5 root 자기 크기 결함군·E15 aspect-ratio(`db40890c8`) / Phase 6 R7 `nodestyle_field_contract_guard`(전수 구조분해 컴파일 RED + `UNCONSUMED_NODESTYLE_FIELDS`=§Residual 1:1). 대안 B 채택(A 순환 oracle 존속 / C DOM 위임 성능·마이그레이션 H / D 기능 축소 enterprise 목표 충돌 기각). 검증: cargo 304(lib 277) + 파리티 50(phase2/3/4/4_5/5 + 672 조합) flaky 0 + type-check baseline 63. **R1~~R8**(R3 grid 이중 적용 / R6 캐시 키 계열 / R8 CssValueContext 축 분리 = HIGH 3) / **G0~G6** 전부 충족. §Residual = Layer 2 block-height 마스킹(R5)·grid justify 가로축(옵션 3-b)·E9 baseline·E16 order. [reviews/156.md](../reviews/156.md) round 2 전건 fixed. design breakdown `design/156-engine-css-parity-alignment-margin-breakdown.md`.

#### [159](../completed/159-collection-field-template-binding.md) — Collection 필드 템플릿 바인딩 — `{field}` 보간 + dataTable 단일 소스

- **상태**: Implemented
- **완료일**: 2026-07-24
- **비고**: Phase 0~6 완결(execute-adr 3세션) — slot 텍스트 `{field}` 템플릿(다중 필드+literal+이스케이프+미지 필드 빈 문자열) + shared 단일 resolver `fieldTemplate.ts`(Skia projection ↔ DOM 렌더 대칭, G2 grep 0건) + 가상 필드 overlay(seed `{label}` BC) + precedence(slot text > item props > 휴리스틱 G3). P3: SelectionRenderers 선재 ad-hoc 파서 교체 + ListBox/GridList 내부 렌더 rowTemplateSources. P4a: 필드 피커 `PropertyFieldTemplateInput` + `useOwnerCollectionColumns`(reusable master 소비자 역추적, live 경로 GenericFieldRenderer). P4b: `SOURCE_OPTIONS` 4종→dataTable 단일(신규 기록 고정, 구소스 read 호환). P5: 경로 `{a.b.c}`/`{arr[0].x}` + 포맷 `{d\
- **항목6**: date}`/`{d\
- **항목7**: number}`(FIELD_TEMPLATE_FORMATTERS 확장 지점) + array/object Table 셀 placeholder(array=TagGroup 칩 cap+overflow, object=휴리스틱 label — Select/Toggle 은 BindingNode 확장 지점 이연). **P4c residual(사용자 확정 2026-07-24)**: api/variable/route 잔존 경로 물리 제거는 G4(Cloud 전수 실측) 후 별도 커밋. live: {num} 피커 삽입·{createdAt\
- **항목8**: date} 실데이터 10행 보간 확증. 커밋 `39708e749`(P0)/`dc7d53e88`(P1)/`d8e9584ee`(P2)/`5242f582e`(P3)/`2e84f1afa`(P4)/`fb24d29b2`·`52ecc5fb1`(P5). design breakdown `design/159-collection-field-template-binding-breakdown.md`

#### [160](../completed/160-collection-projection-metric-ssot.md) — collection projection 행 텍스트 측정 SSOT 단일화 — escape 재측정 제거 + M1·escape 공동 호출

- **상태**: Implemented
- **완료일**: 2026-07-22
- **비고**: Phase 0~5 완결(execute-adr) — SSOT `resolveCollectionRowMetric`(collectionItemMetrics.ts)를 escape(listBoxItem/gridListCard) + M1(layout §1.55b-2/§1.55b2) 공동 호출로 전환해 geometry 재측정 통로 봉쇄. **설계 편차**: 대안 D 의 `_slotMetrics` prop 주입 대신 escape 직접 호출(확정 style.width 이미 수신 → 주입 불필요, count-neutral, G1 을 더 강한 형태로 충족 — escape 의 measureSpecWrappedTextHeight 직접 호출 0). differential 계약 테스트(layout==escape) 3건. **잔존(latent, 후속)**: 입력 산출 residual(icon/check maxWidth in M1 / GridList gap-source / iconSize slot override) — geometry 통로는 봉쇄, 현 project unfold 라 미노출. 검증: 신규 13 + 회귀 700+(specs 637 / collection builder 69) + differential 3 + type-check baseline(61) + 라이브(무오류·전 collection layout==skia). 커밋 `e5fa15e57`(P0)/`822359006`(P1)/`6b3ffd978`(P3a)/`fe43c833f`(P3b)/`a7f634520`(P4). design breakdown `design/160-collection-projection-metric-ssot-breakdown.md`

#### [161](../completed/161-gridlist-ref-composite-parity.md) — GridList ref 기반 재사용 composite 전환 — 컨테이너 origin + factory ref + preview/Skia projection + slot authoring

- **상태**: Implemented
- **완료일**: 2026-07-23
- **비고**: Phase 1/2/3/4/5/7 반영(execute-adr) — 컨테이너 origin(`component-gridlist`, slot→item) + factory standalone→ref + preview/Skia 컨테이너 slot 대칭 배선(`resolveGridListTemplateOriginId`) + scene type ref→master 근본 해석(visit) + 프로퍼티 slot 섹션(`slotHostPolicy`). **Phase 5 = 타입 미변환 ListBox-parity**(`migrateLegacyListBoxTemplatesToOrigins` 선례 — R2 HIGH→LOW, origin bootstrap 만). 리뷰 round 1 승인(`reviews/161.md`). 잔존 R5 publish slot 미소비(ADR-148 R9 동일). 커밋 `35d84ed87`(P1)/`4988aa7d8`(P2·P4)/`2c7400171`(P3)/`2b0da4a35`(P5)/`074f21034`(P7). design breakdown `design/161-gridlist-ref-composite-parity-breakdown.md`

#### [164](../completed/164-engine-ts-compensation-absorption.md) — 레이아웃 TS 보정 레이어의 엔진 흡수 — automatic minimum size + position:absolute 잔여

- **상태**: Implemented
- **완료일**: 2026-07-25
- **비고**: Phase 0~3 완결(execute-adr) — CSS-FLEXBOX-1 §4.5 automatic minimum size 를 엔진 흡수: `flex.rs` content-based minimum floor(`FLEX_FIELD_COUNT` 18→19, off 18 주축 overflow; width-auto item 한정 `content_main` + max clamp — §9.7 clamp/동결 기계가 자연 집행) + Step 5.7(부모-overflow flexShrink:0 전면 주입) 같은 phase 제거. **G2 재정의(사용자 confirm)**: `utils.ts` minWidth 동시 주입은 보정이 아니라 leaf content 제안값 전달 채널로 §6 잔존 계약 편입(엔진은 텍스트 측정 부재로 leaf content 무지). absolute 잔여 2건(containing block 조상 체인·fixed viewport)은 실사용 0건 실측 → 의도적 미지원 명문화 종결(`tree.rs` doc comment + `layout-engine.md` §position:absolute/fixed 절). Phase 3 = `layout-engine.md` §4.5 엔진 소속 절 교체 + §TS 잔존 계약 신설(재침식 차단, 역방향 포함) + `canvas-rendering.md` 금지 패턴 갱신 + ADR-916 후속 체인 기록. 검증: cargo 316(신규 floor 유닛 7) / parity 90/90(신규 `autoMin.browser.test.ts` 8케이스×engine·pipeline 2 leg — Chrome 실측 diff 0) / layout 유닛 299 / type-check PASS / bench 회귀 0(S1 15.9→16.7µs·S2 69.1→71.1µs·S3 14.9→15.2µs, ±10% 노이즈 내) / live G4(fresh reload 콘솔 0 + CSS↔Skia ListBox 대칭 + 선택 박스 bounds 정합). 커밋 `c63025228`(P0)/`388b0d6f7`·`01f1c697c`·`923e4a8be`(P1 — 코드 본체는 병렬 세션 커밋 `3045fd979` 동승, ADR 진행 로그가 정본 추적)/`9096b0e42`(P2)/Phase 3 본 세션. design breakdown `design/164-engine-ts-compensation-absorption-breakdown.md`

#### [165](../completed/165-intrinsic-sizing-measure-contract.md) — 레이아웃 intrinsic sizing 측정 계약 — min/max-content 스칼라 공급 + 엔진 fit-content 소유

- **상태**: Implemented
- **완료일**: 2026-07-25
- **비고**: Phase 0~3 완결(execute-adr 단일 세션) — ADR-164 후속 체인 ① 완결. 공급: enrichment 가 텍스트 leaf 에 contentMinWidth(최장 단어)/contentMaxWidth(단일줄) 스칼라 주입(기존 Canvas 2D 측정 재사용). 프로토콜: NodeStyle 49→51 + flex off 19 content_min_main(FLEX_FIELD_COUNT 20). 소비: `tree.rs::resolve_leaf_intrinsic_width`(fit-content=clamp(min,avail,max)/min·max-content/auto→max-content 제안) + cross 축 MIN/MAX_CONTENT→CONTENT + `flex.rs` §4.5 floor 정확 min-content 승격(dormant 센티널 해소). 축소: TEXT_LEAF 폭·minWidth 주입 제거(구 상한 근사 채널 소멸 — R1 본체) — 노출된 잠복 발산 2건 동반 정정(명시 width:auto 스칼라 미공급 + Label CSS base width:fit-content 채널 부재 → implicitStyles B22 역방향 선주입 신설). Phase 2: Step 4.5 를 height-for-width 1회 재측정 계약으로 축소(스칼라 기반 재줄바꿈 불가능 skip, 트리거 25/47→23/47 — 잔여는 % 추정 기저 오차로 무해·이연 명문화). grid 조건부 = 사용자 confirm 의도적 이연(재개 조건 breakdown §3). 검증: parity 100(기존 90 회귀 0 + 신규 intrinsicSizing 10 — Chrome diff 0) / cargo 321 / layout 유닛 299 / bench 회귀 0 + S4·S5 신규 기준치 / G4 live(dAAA fresh reload 콘솔 0 + layout map 배치 불변 + CSS↔Skia 대칭). 커밋 `54c358741`(P0)/`15ca9c429`(P1)/`7ef247fc2`(P2)/Phase 3 본 커밋. design breakdown `design/165-intrinsic-sizing-measure-contract-breakdown.md`

#### [166](../completed/166-shadow-token-theme-aware-ssot.md) — 그림자 토큰 theme-aware 승격 + 값 언어 TokenRef 통일 + 스케일 Spectrum 재정의

- **상태**: Implemented
- **완료일**: 2026-07-25
- **비고**: Phase 0~~5 완결(execute-adr, 단일 세션). D3 단독. 착수 결함 3건 — ① Skia 그림자 파서가 `color-mix`/`var` 미해석(실측 alpha 1.0 불투명 검정) ② `color-mix(var(--fg) N%)` 가 dark 에서 흰 후광으로 반전(`--shadow-*` 정책과 반대, G1 실측 확증) ③ catalog 값 언어 4종 공존 + `containerStyles.boxShadow` 만 토큰 해석 미경유. 대안 B 채택 — **파서 수정 0**, `shadows` flat map → light/dark 이원화로 `resolveToken` 의 `shadow` 분기를 `color` 와 동형화. **scope 확장(사용자 결정)**: 외부 레퍼런스 원본 실측 대조에서 스케일 출처 혼재(이름=Tailwind / overlay 값=Adobe 기하) 확인 → D3 스케일을 **Spectrum 2 역할 토큰 값**으로 재정의(`sm`←emphasized / `md`←elevated / `lg`←dragged), 이름은 크기 축 유지, **`xl`·`focus-ring` 제거로 3단계**, dark = 전 레이어 alpha ×3(구 3~~5배 불균일 정규화). overlay 는 Tooltip→sm / Popover→md / Modal→lg. **실측 정정 2건**: (a) §1-3 `sm` 소비처는 `none` 다수 예상이었으나 `--bg-overlay`≡`--bg-inset` 이라 칩이 소실 → 8건 전부 `sm` 유지(코드 변경 0) (b) `popover_shadow`/`dialog_shadow` 는 캔버스에 닿은 적이 없었다 — `target:"bg"` shadow 가 bg 추출 시 orphan 사본에 push 되어 버려짐 → Phase 4 는 이중 그리기 해소가 아니라 **죽은 코드 제거(시각 변화 0)**. 동반 수정 3건: 패널 preset 의 TokenRef 미해석 / `Popover.css` filled variant 명시도 override / `StoreRenderBridge` spec 폴백의 `theme` 누락. 검증: **cross-check 8조합 전수 통과**(Preview probe computed ↔ Skia effects, σ=blur/2.355 변환까지 일치) + 가드 4파일(catalog 값 언어 깊이 탐색 · **CSS↔토큰 수치 대칭** · generator 경유 source-order · `resolveToken` theme 분기) + specs 662 / shared 749 PASS + type-check PASS. 범위 밖: 파서 2벌 통합 · `staticSelectors` `var(--shadow-*)` 8건 · `specShapeConverter` 의 `target:"bg"` shadow 삼킴 · `App.css` 이름 충돌. design breakdown `design/166-shadow-token-theme-aware-ssot-breakdown.md`

#### [168](../completed/168-frame-preset-responsive-restructure.md) — Frame Preset 반응형 재구성 — 프리셋 카탈로그 · 반응형 계약 · 패널 재설계

- **상태**: Implemented
- **완료일**: Phase 0-5 — 반응형 eligibility 2분할(ADR-154 개정) + 프리셋 정의 구조 전환 + 카탈로그 9→10(신규 list-detail·feed / complex-3col 삭제) + 패널 전면 재설계(썸네일 파생·다크모드 결함) — 21 파일. Phase 0~5 완결, Gate 8/8 통과
- **비고**: **P1**

#### [169](../completed/169-container-intrinsic-sizing-propagation.md) — 컨테이너 intrinsic 크기 산출 (min/max-content)

- **상태**: Implemented
- **완료일**: Phase 0-4 — available 3-값 센티넬(`MIN_CONTENT_AVAIL`/`MAX_CONTENT_AVAIL`) + 노드별 측정 캐시 → flex off 13/19 공급 주체를 TS 스칼라에서 엔진 산출로 확장. **컨테이너 flex item 만 intrinsic 부재** — `solve_flex` 가 item 을 컨테이너 available 로 solve 해 그 값이 base size 와 §4.5 floor 양쪽에 들어가, **상한 근사가 하한으로 쓰인다**. 3-leg 하니스 실측(engine ≡ pipeline, TS 상쇄 없음): `sidebar-left`/`sidebar-right`/`list-detail` 프리셋에서 content 슬롯이 컨테이너를 sidebar 폭만큼 초과(250/1670 → 250/**1920**), `flexShrink:0` 없으면 고정 형제가 **0 붕괴**. leaf 는 ADR-165 로 이미 정합. **부분 반영 금지** — max-content 만 정정하면 floor 가 함께 커져 긴 텍스트 초과가 악화(G3). HIGH 0 / R1~~R6 / G1~~G6. ADR-164 ① → ADR-165(leaf) 후속 체인. design breakdown `design/169-container-intrinsic-sizing-propagation-breakdown.md` **Phase 0~4 완결 (2026-07-27)**: 센티넬 2종 + mutation-generation 측정 캐시(dirty 종속은 `propagate_dirty` 조기 종료로 구멍 발생 → 트리 세대 카운터) → `solve_flex` 2-b 가 컨테이너 item 의 off 13/19 을 **동시** 배선. 프리셋 실형태 250/**1920** → 250/**1670**, `flexShrink:0` 없는 형태 **0**/1920 → 240/1680, 고정 3000px 대조군은 0/3000 무변경(DOM 동일 붕괴 = 정상). **R8 결론 = 축소** — 하한이 결과를 정하는 형태(실텍스트+`fit-content`+압박)에서 dom 40/eng 80 발산을 만들고 TS `minWidth` 주입을 일시 차단해 정합됨을 대조로 확정 → 컨테이너 한정 제거(leaf 존치). **grid 축 = 이연** — 측정 모드에서 `resolve_grid_tracks` 가 fr·auto 트랙을 0 으로 해소해 grid item 이 1920 → **0 붕괴**(토글 2층 확정)라, `measure_intrinsic_width` 가 grid 서브트리에 `None` 을 돌려 측정 자체를 포기(재개 조건 = CSS-GRID-1 §12 track sizing 선행). **R6 height 축 = 결함 부재** — 블록 방향은 `height:auto` 가 내용 크기라 오인 형태가 구조상 성립 안 함. **G4 는 처음 크게 실패**(depth 12 47 µs → 36.5 ms) — 원인은 캐시가 아니라(2회차 miss 0) 3.5 재-solve 의 매 레벨 동작 → 측정 모드가 자식 컨테이너를 **캐시된 intrinsic 으로 소비** + 2-b 대상의 **step 1 중복 solve 제거**로 depth 12 **46.0 µs**(깊이당 ≈3.1 µs 선형), live 26.4 ms → 0.4 ms. 검증 Rust 334 / parity 127 / builder 2925 / type-check 0.
- **비고**: 사용자 지시 2026-07-27 (조사 결과 보고 후)

#### [170](../completed/170-engine-basic-axis-conformance-sweep.md) — 엔진 기본 축 전수 정합 격자 — display×size Chrome 오라클 sweep

- **상태**: Implemented
- **완료일**: Phase 0-3 — display × width × height × min/max × leaf 종류 × 부모 컨텍스트 **직교 격자 2,702 조합** (`basicAxis{ContainerSize,ChildSize,Nesting}.browser.test.ts`) + 양방향 ratchet. 도입 시 발산 **727 (26.9%)** → 9군집 wave 1~7 로 **0** (이연 0건, G3 자동 충족). 군집 = 인라인 축 clamp 후 재분배(A 339) / 컨테이너 키워드가 스칼라 기여 미소비(B 157) / `%` 높이 순환 해소(C 108) / 단독 `fr` base 부재(D 29) / flex 라인 cross definite(E 16) / aspect stretch·clamp(F·G 10) / 트랙 기여 margin 누락(H 45) / TS 선해석(I 23). 부수 — grid 재진입 트랙 freeze 제거로 구 잔존 "`%` 트랙 내부 배분" 해소. G4 live 통과 (신규 빈 페이지 fit-content 31 / row 62). 벤치 회귀 0
- **비고**: 사용자 요청 2026-07-28

#### [174](../completed/174-paragraph-retained-lifetime.md) — Paragraph 수명 retained 전환 — 전역 LRU 폐지와 안전 폐기

- **상태**: Implemented
- **완료일**: 2026-07-31
- **비고**: Phase 0~~4 + G1~~G5 — paragraph 소유를 전역 content-키 LRU(상한 1,000 + 프레임 중 즉시 delete)에서 **텍스트 노드**로 이관(수명=노드, 상한·퇴거 소멸) + deferredDisposal(flush 후 폐기). 실행 중 **선행 잠복 버그 발견·수리** — per-call `ParagraphBuilder.Make` 의 fontVariations 폰트 인스턴스 5.78MB/paragraph 복제 → 공유 FontCollection(`a3414a526`, 실문서 힙 1,090→128MB). Phase 2 는 그 잠복 단가와 결합해 wasm32 2GiB 상한 도달로 당일 되돌림 → 진범 수리 후 재적용(설계 무죄 실증 — retained 5,336 보유 = 힙 128MB 평탄). G4 A/B: record p50/p95 동등~~우위, 최악 프레임 총비용 동등, 불리 경로(cold walk record max 1건 +41ms = dedup 2.8× 1회성) 정직 기록. G5: 편집 즉시 반영/페이지 전환/줌 10~~14%↔100% ×2 전 텍스트 유지. canvas-rendering.md §3 정정 + 기준선 §8 수리 완료. design breakdown `design/174-paragraph-retained-lifetime-breakdown.md`

#### [912](../completed/912-rac-pencil-rebuild-cutover.md) — RAC core + Pencil format 백지 직행 컴포넌트 아키텍처 (rebuild)

- **상태**: Implemented
- **완료일**: 2026-06-18
- **비고**: **🟢 Implemented 승격 (2026-06-18, dist 런타임 재실측 확증 + 사용자 confirm)**: catalog cutover 대상 spec 전수 물리 삭제 + 전환기 seam 정화(`resolveComponentVisual` adapter production 경로 차단, `1a84c8f2b`) 완결 → dual-SSOT 소멸 land 완료. 승격 자격 실측: TAG_SPEC_MAP 잔존 `Group, Slot, frame` 3(childSpecs 자동확장 0) = cutover 대상 0 / frame·Slot = `nativeEntry`(componentCatalog.ts:1052/1057) / Group = D1 ARIA / Image = cutover 직교. 검증: type-check PASS(builder baseline 71, new 0) / specs test 448 PASS(snapshot byte diff 0) / production seam import 0 / live console error 0. 이하 historical: **🟢 2026-06-17 color container slice cutover — dist 재실측 spec map 3 / catalog 112 / 미등록 1**: ColorPicker/ColorSwatchPicker catalog cutover + spec 물리 삭제 완료. TAG_SPEC_MAP 잔존 3 = `Group, frame, Slot` / 미등록 1 = `Group`(frame/Slot 은 native 등록). 이전 snapshot: 앞선 2026-06-17 catch-up(spec map 17 / 미등록 4) 이후 같은 날 후반 8건 추가 삭제(TagGroup/Tag, Body/DateInput, Input, Select/ComboBox, DateField, ListBox, InlineAlert, Slider)로 dist 런타임 재실측 **spec map 5 / catalog 110 / 미등록 3**. TAG_SPEC_MAP 잔존 5 = `Group, frame, Slot, ColorPicker, ColorSwatchPicker` / **미등록 3 = `ColorPicker, ColorSwatchPicker, Group`**(frame/Slot 은 native 등록 · 전부 진짜 제외 = color scope 외 + Group D1 ARIA). 직전 catch-up 의 `Header` 는 ListBox 삭제(`d139a445b` "Header virtual 분리 선행")에서 section-header childSpec 이 generate-css virtual 로 정리되어 미등록 4→3. 별개 축: `Image.spec.ts` 는 TAG_SPEC_MAP/catalog 미등록(`specRegistry.ts` properties-panel export 만) — ADR-912 cutover 직교. color container까지 포함해 catalog cutover 대상 residual spec 0. Status 전이(Implemented) 판단은 사용자 confirm 보류. 상세 = inventory §"현재 정본 (2026-06-17 color container slice cutover 후 dist 재실측)". 이하 historical: **진행 (2026-06-16 R3 collection sub-part 4 cutover+삭제 + R4 CheckboxItems/RadioItems element 폐기 + R5 childSpec 컨테이너 6 cutover+삭제 + R6 Card 본체 S2 재설계 cutover+삭제 + R7 컨테이너 shell 6 cutover+삭제(AvatarGroup/CardView/TableView/Pagination/Toast/ButtonGroup) + projection 3 Tab/TabList/Breadcrumb cutover+삭제 + TagList cutover+삭제(collection sub-part 마지막) land; R1 Select family rebuild + R2 TreeItem catalog cutover + 6 registry collapse #1·#2·#3·#4 착수)**: **🟢 카운트·framing 정정 (2026-06-12~16, 사용자 정정)** — 이전 "미등록 16 / BASE 67 / cutover 차단(deletion-risk) 0" 은 (1) awk BASE 과소계상(childSpecs 누락) + (2) "삭제 시 Skia 소실=차단" framing 두 오류 → 폐기. dist 런타임 재실측 **미등록 5**(2026-06-16 SliderThumb cutover + Header 재분류 후, spec map 57 − catalog 111 교집합, case-insensitive: `ColorPicker, ColorSwatchPicker, Group, Header, List`) 중 **catalog cutover 작업 대기 1**(List) 잔존("삭제 위험" 아니라 "cutover 미완" — 복잡하면 제거 → starter 레퍼런스 + design.md 로 새로 만들기). `Header`=ListBox/GridList section-header childSpec(skipCSSGeneration:true + 부모 CSS inline emit, generate-css.ts:208 "삭제 대상 아님")으로 진짜 제외 재분류(Group D1 ARIA 동형). **R3 collection sub-part 4종**(ListBoxItem/GridListItem/TableCell/TableRow `eed06e2e2`~~`1da47a948`) catalog cutover + spec 삭제(미등록 29→25). **R4 CheckboxItems/RadioItems**(`9c0e15446`~~`de2ee8fb5`) 중간 컨테이너 element 폐기(RAC API 부재 자체 추상 → starter 원본 구조 정렬 + hydration migration, cutover 아님; 미등록 25→23) + horizontal orientation preview 대칭 복원(`DELEGATING_RAC_RENDERERS` 등록, 선재 `078781ebd` cutover 이슈 해소·회귀 아님). **R5 childSpec→catalog 컨테이너 6**(DialogFooter/FormField + Card 자식 4 CardHeader/CardContent/CardFooter/CardPreview, `b3643a452`/`70c899814`) empty-shell childSpec 패턴 cutover + spec 삭제(미등록 23→17). **R6 Card 본체 S2 재설계**(`0a455130c` cutover + `c638493b6` spec 삭제) — 구 cardType/isQuiet boolean 분기를 S2 정본 variant 모델(primary/secondary/tertiary/quiet)로 재설계해 catalog rule 2축(variants×fill)에 schema 확장 0 흡수(ToggleButton 선례), variant 모델 변경은 D2 BC(미등록 17→16). **R7 컨테이너 shell 6 catalog cutover + spec 삭제**(box-shell 동형 — factory 자식 자동생성 → 항상 `_hasChildren=true` → spec render.shapes standalone dead, 컨테이너 box 만 live): G1 AvatarGroup/CardView/TableView(`3da1d2d59`/`6621a4389`, 미등록 16→13) + G1-c Pagination(`e8cb3b3d9`/`30141592c`, 자식 Button×5 자동생성, recon 2개 BLOCKED 오판→직접 실측 PROCEED, 미등록 13→12) + G1-c Toast(`75965acfc`/`60b21d70c`, 자식 Heading+Description 자동생성, accent bar 는 RAC 정본[`react-aria.adobe.com/Toast`] 미준수 자체 변형이라 Skia/DOM 양쪽 제거→순수 box-shell, 미등록 12→11) + G1-c ButtonGroup(`d7467ff83`/`6d7c92885`, 자식 Button×2 Cancel/Save 자동생성, variant default 전부 transparent→투명 box-shell, container shell 군 가장 단순, virtual diff=size별 gap 제거만 factory props.style SSOT, 미등록 11→10). 각각 사용자 명시 삭제 승인. **projection 3 Tab/TabList/Breadcrumb catalog cutover + spec 삭제**(`02f4431e8` stage 1 / `277ac9a57` stage 2): projection 흡수 sub-part 3종(canonical element 부재 — Breadcrumb 0개, Tab/TabList projection 전용 SceneNode, R3 collection sub-part 동형). projection 인프라(appendTabRowProjection/appendBreadcrumbRowProjection)는 적용됐으나 시각 source 가 spec.render.shapes 라 spec 삭제 시 Skia 소실 → catalog rule + escape 3종(`tablist_divider` append line / `tab_indicator` append 조건부 accent rect / `breadcrumb_crumb` replace label+separator)으로 이전 + consumer 이관(TAB_SIZE_CONFIG→rule / specTextStyle→catalogType / Tabs.spec.childSpecs[TabListSpec] 제거). generated CSS diff 0(원본 완전 일치). 미등록 10→7(spec map 62→59). live(Chrome MCP): hasSpec 3종 false + isCatalogCutover 3종 true + escape 3종 spec 1:1 정합 + raw tag 0 + RAC DOM 정상. **TagList cutover+삭제 (2026-06-16, collection sub-part 마지막)**(`2664361a7` Stage 1 binding+entry+rule transparent → `a02174bfe`/`58da348b8`/`632679c05` consumer·childSpecs 이관 → `91348a8e8` Stage 2 spec 물리 삭제): TagGroup 내부 chip 컨테이너 catalog cutover + spec 삭제, TagGroup allowsRemoving remove 버튼 CSS Preview 미표시는 `67c6bbad2`(DELEGATING_RAC_RENDERERS 위임 복원)로 해소(카운트 무관). 미등록 7→6(spec map 59→58, catalog 109→110). **SliderThumb cutover+삭제 + Header 재분류 (2026-06-16)**: 작업 대기 3 중 SliderThumb(Slider 핸들 leaf circle 실렌더 — circle + border 2px {color.base}, buildCatalogShapes box+text 미표현) → `slider_thumb` skiaPrimitive escape(replace, radio/avatar 동형) 신규 작성 + componentRulesTable.SliderThumb stale height(16/20/24)→Slider.indicator.thumbSize SSOT(14/18/22/26+xl) 정정 + default variant fill({color.accent}) 추가 + binding(internal source/DOM no-op) + primitiveEntry(FAMILY_3) + spec/export/tagToElement 제거 + 고아 SliderThumb.css(slider archetype grid 오상속) 삭제로 cutover. 렌더 소유권: slider_fill_bar(SliderTrack)는 track+value 막대만, thumb 핸들은 slider_thumb escape(2026-06-10 SliderTrack→SliderThumb 이전 정합). DOM=renderSlider 가 RAC Slider self-compose → SliderThumb element DOM 미도달(Slider DELEGATING_RAC_RENDERERS, DOM 변경 0). stale 회귀 테스트(`skiaPrimitives.sliderFill.test.ts` 9 case silently red)→2 describe(slider_fill_bar track+fill / slider_thumb circle+border) 13 case green 재작성. live(Chrome MCP): hasSpec=false + isCatalogSkiaCutover=true + escape spec 1:1(radius 7/9/11/13, fill accent, border 2px base) + DOM↔Skia thumb 시각 대칭 스크린샷. Header 진짜 제외 재분류(↑). 미등록 6→5(spec map 58→57, catalog 110→111). 사용자 4-step 순서대로 test-first proof + live land — **#1·#2 ComponentList catalog 파생**(`2a03a723c`, 정적 배열 7개→`getPaletteItems()` catalog `entry.panel` 파생 + overlay 7 + panel meta 19 정정 + `layoutOnly?`/ICON_MAP) / **#3 factory default props 파생**(`f31772317`, `createDefault*Props`→`deriveDefaultPropsFromCatalog` 2층, family 6, 옵션 B 정합 보강) / **#4 ALIAS 정규화**(`2b0bb7f81` TabBar 제거 + _*R1 `4ee5b2b27` ComboBox*/Search_ 7 factory retype 해체 → ALIAS 8→1, body 만 잔존**) + **Switcher cleanup**(`2e08f840b` RAC ToggleButtonGroup 중복 전 레지스트리 제거 / `0c60de41c` 개발단계라 BC migration 제거). **R1 Select family rebuild(`4ee5b2b27` + 후속 fix 5)**: SelectTrigger(box)/SelectValue(text)/SelectIcon(icon_font escape) catalog cutover + spec 3 삭제 + DELEGATING wrapper 회귀 수정 → ③ 영역 B 의 Select 3 차단 해소(순 차단 14→1). **R2 TreeItem catalog cutover(`588305c43` + spec 삭제 `36bb516c8`)**: 기존 깨진 spec(재귀 projector/ADR-920 depth schema) 보존 대신 starter 레퍼런스(`react-aria-starter/Tree.css`) 기반 catalog rule 재생성(leadingIcon chevron + `indentPerLevel:16` + flat parent-chain depth, 재귀 schema 우회) + spec 물리 삭제 → 마지막 cutover 차단 해소(순 차단 1→0). 기존 Skia depth indent 부재 버그도 동시 수정(DOM↔Skia 대칭 복원). 잔여 collapse = body alias 1 / Factory·rendererMap. **(2026-06-06) 단계 5 분해된 삭제 step 1~3 완료, step 4 no-go; Tab/TabList/Breadcrumb projection land**: Status Proposed 유지 — 단계 5 step 4(구 정본 spec 일괄 삭제 = ADR 핵심 결정)가 **미등록 5 type(2026-06-16 SliderThumb cutover + Header 재분류 후 dist 런타임 재실측, "29/25/23/16/7/6/43" stale) catalog cutover 선행 미충족으로 no-go** → Implemented 아님. land: 단계 1(공통 기반 1A/1B/1C `53f59930f`..`d7be36b53`) + 단계 2(편집 계약 `5b89e707e`) + 단계 3(racStateAttrs `5eebef96a`) **완료**, 단계 4 = collection 7종 전부 전환(ListBox proof `d5da74c72`/`173765201`/`831079766` + 비-data-bound 4종 `0e9c501d4` + GridList C1 `b958cc006`/`f984f6462`/`3d933df54`/`2818c6bf0` + Table 2D C1 `3efce7a0d`/`5bde0cbd8`/`d7cfd470c` + Menu `595805242`) **완료**, **단계 5 = 분해된 삭제(사용자 결정 2026-06-04 "전면 삭제 아니라 분해된 삭제")**: (1b) 잔여 5 skiaLegacy escape(Tooltip + date 4, `calendar_grid`/`datefield_trigger` replace, skiaLegacy 0건 도달, escape parity 15/15 byte-exact) → **step 1 dead gate 제거**(skiaLegacy 필드 제거 + isCatalogSkiaCutover→isCatalogCutover collapse + invariant 잠금) → **step 2 runtime spec 의존 끊기**(`d346a80ad`, catalog registered runtime 에서 spec.render.shapes 도달 0건 + measurement rule 전환 + fallback 을 catalog 미등록 type 전용 임시 경로로 격하) → **step 3 source generator 제거**(`1721cf940`, generate-rules.ts 물리 삭제 + generate:rules script 제거 + componentRulesTable 직접 정본 독립 확인, generated CSS diff 0 DOM 불변). **step 4 (element type 폐기 phase; 구 "spec 124+ 물리 삭제", 명칭 정정 2026-06-08 옵션 B) no-go** — 차단 사유 = catalog 미등록 5 type(2026-06-16 SliderThumb cutover + Header 재분류 후 dist 런타임 재실측: recon #107 deletion-risk 7군[Select 3/TreeItem/DateInput/DateSegment·TimeSegment]은 catalog cutover 로 전수 해소됐고, R3 collection sub-part 4 cutover+삭제 + R4 CheckboxItems/RadioItems element 폐기 + R5 childSpec 컨테이너 6 cutover+삭제 + R6 Card 본체 cutover+삭제 + R7 컨테이너 shell 6 cutover+삭제(AvatarGroup/CardView/TableView/Pagination/Toast/ButtonGroup) + projection 3 Tab/TabList/Breadcrumb cutover+삭제 + TagList cutover+삭제 + SliderThumb cutover+삭제(leaf circle, slider_thumb escape) 완료. **catalog cutover 작업 대기 1**[`List`=미완성 collection — collection sub-part/projection 흡수/container shell/leaf circle 군 전수 소진. `Header`=section-header childSpec 진짜 제외 재분류] 잔존 + 진짜 제외 4[color 2+Group D1+Header])이 아직 spec fallback 으로 그려짐 → 미등록 type catalog cutover(starter 레퍼런스 + design.md → rule 재생성, R2 TreeItem 패턴) + 명시 삭제 승인 선행 필요. "삭제 시 Skia 소실" 은 차단 아니라 cutover 미완 증상(사용자 정정). **step 4 재정의(폐기 정책 고정)**: 단위 = "spec 파일 삭제"가 아니라 "element type 폐기 decision"(spec + factory/migration + registry + layout/text consumer 이관 4-axis 묶음). 폐기 가능 = 4 gate(G-render/G-factory/G-registry/G-consumer) 전부 PASS(true-dead, 현재 0건). 첫 proof 후보 = Autocomplete(G-registry 단독 FAIL, cascade 0). 상세 = inventory §"step4 element 폐기 정책". **✅ 첫 proof land (2026-06-09, 사용자 명시 삭제 승인)**: Autocomplete element type 폐기 완료 — 9 참조처 atomic(spec/tagToElement/specRegistry/barrel×2/ComponentTag union+카운트 118→117/componentRulesTable rule/metadata/styles @import) + 파일 3 + 생성 CSS. 검증 5종 PASS(type-check 신규 0 / build:specs 124 CSS·orphan 0 / dist fresh / registration-contract 10/10 / live builder element 11·canonical element 0·palette 미노출·콘솔 에러 0). 미등록 43→42(이후 DateSegment/TimeSegment dead 폐기 + R1 Select 3 cutover + R2 TreeItem cutover 등 누적, dist 런타임 재실측 **29**[case-insensitive set-diff; case-sensitive 30 은 Body `Body`↔`body` 키 표기 아티팩트, 정본 아님]). step4 = no-go(이론) → element type 폐기 다건 land(Autocomplete/DateSegment/TimeSegment/DateInput + R1 Select 3 + R2 TreeItem + R3 collection sub-part 4 + R4 CheckboxItems/RadioItems + R5 childSpec 컨테이너 6 + R6 Card 본체 + R7 컨테이너 shell 6 + projection 3 Tab/TabList/Breadcrumb + TagList). recon #107 deletion-risk 7군 cutover 완료이나 **미등록 5 중 catalog cutover 작업 대기 1 잔존**(2026-06-16 SliderThumb cutover + Header 재분류 후, 차단 아니라 cutover 미완), 각 cutover 완료 + 별도 명시 삭제 승인 후 진행. **착수(rebuild) 실행 설계서** (사용자 결정 2026-06-02 "기존 방식 레거시로 남기거나 마이그레이션으로 코드 늘이지 마라, 갈아엎어도 된다, 완성도 최우선. ADR-912 로 새로 생성 — 현재 구현 방식 답습 금지, 문제 반복 위험"). ADR-911 목표 구조(대안 E)를 ADR-910 의 점진 cutover(`cutover` 3-상태/`skiaLegacy`/family atomic) **없이 백지 직행**. ADR-910/911 둘 다 supersede 하지 않고 유지(옵션 B) — 910=점진 cutover(legacy 격리) / 911=목표 자체 / **912=백지 직행(레거시 미보존, 갈아엎기)**. **유일 착수 ADR(execute-adr 대상)은 912** — 910 의 "유일 착수" 표기는 옵션 B 로 912 이관(codex review 2026-06-02 결함 1 정정). **1순위 목표: 6중복 등록 해소** — Factory creators **58** / rendererMap **93** / DEFAULT_PROPS_MAP **94** / BASE_TAG_SPEC_MAP **81**(dist 런타임 `Object.keys`, childSpecs 자동확장 포함 — 이전 "67" 은 awk 과소계상) / builder TAG_SPEC_MAP(ALIAS **1**) / Component Panel(**62**) 6 registry 를 단일 등록 entry 파생 view 로 collapse → "1 컴포넌트 = 1 등록". **착수 land**: Component Panel(ComponentList) + DEFAULT_PROPS_MAP(catalog binding 파생) + builder ALIAS(TabBar 제거 + R1 sub-part 7 해체 → body 1만 잔존). 잔여: Factory creators / rendererMap / body alias 1. 누락/drift 평행 위치 0 목표, ADR-139 게이트는 6중복 소멸 land 완료 후 졸업(land 중에는 유효). **theme rule base source = `componentRulesTable.ts` 직접 정본 승격**(②-6-A, 1A 진입 실측 재채택 — variant→token 매핑이 starter CSS·design.md 어디에도 없음[실측]이라 starter→table generate 불가. `generate-rules.ts` 1회 생성 결과를 freeze[헤더 정본 표시 + build chain `generate:rules` step 제거] 후 손 편집 정본화. starter CSS·`design.md` 는 토큰 팔레트 audit 으로만. DOM source swap 은 build script `generate-css` 가 같은 table 의 variant 색상 주입[`specs←shared` 경계상 `generateCSS` optional source 파라미터] → DOM=generated CSS·Skia=runtime rule 이 같은 정본 table 파생으로 비대칭 해소. 1A 색상 채널 한정, size/구조 CSS 는 단계 5). **1차 원리 기준선** (사용자 framing "참고내용이 현재 구현 답습 유도 아닌가") — ADR-142 전환기 seam 부채(`buildCatalogShapes` spec seam / `resolveComponentVisual` VisualRule seam / variant·size accepts 혼입)는 자동 KEEP 아니라 1차 원리(RAC+Pencil format) 로 재설계. 1차 원리 직결 자산(`react-aria-components` / canonical schema / theme/tokens / Components page reusable origin 위치(ADR-146) / ADR-135·136 projected 인프라)만 토대. 신규: `resolveMergedStyle`(theme rule 직접)/`toReactStyle`/`toSkiaStyle`(보편속성 직접, spec seam 미경유)/`resolveEditContract`(패널 두 view)/`racStateAttrs`/generic `collectionProjector`. 잔존 HIGH 4(R-1 generic 공통기반 / R-2 단일 어댑터 / R-3 collection projected tree 60fps / R-4 Skia state) — Gate G-slice/G-adapter/G-projected/G-state 1:1. 외부 리서치(PENCIL_ECOSYSTEM_ANALYSIS)는 schema 외부 검증(openpencil RefNode/reusable/slot 1:1)에만 인용. design breakdown `design/912-rac-pencil-rebuild-cutover-breakdown.md`.

#### [913](../completed/913-catalog-reference-rebuild.md) — catalog 컴포넌트 레퍼런스 기준 재구축 (체크리스트 + family 단위 수동 재작성)

- **상태**: Implemented
- **완료일**: 2026-06-22
- **비고**: **🟢 Implemented 승격 (2026-06-22, slice 1~5 land 완료 + slice 6 제외 종결)**: catalog rule **값** family 단위 재정렬을 slice 1~5(Button/Field/Selection-control/Collection/Overlay)로 완결. slice 6(Color)은 ADR-912 cutover 직교 + ColorPicker/ColorSwatchPicker TAG_SPEC_MAP 제외분이라 **slice 대상 제외** (재정렬 trigger 없음). 누락 컴포넌트 4(ColorThumb/CommandPalette/InputGroup/Sheet) 신규 등록 + Table 5건/ListBox 4건/Modal cascade 등은 값 재정렬 scope 밖 별도 작업(surface-minimization). 이하 historical: **ADR-912 다음 단계** (사용자 제안 2026-06-18). catalog `COMPONENT_RULES_TABLE` 시각 값이 catalog/spec 부재 초기에 starter 를 여러 번 수동 가공한 누적분이라 RAC 업데이트 대응 개념 없이 drift([[project-catalog-reference-rebuild-framing]]) → CSS preview ↔ Skia 정합성 불일치 + 레퍼런스 스타일 갭 큼. 부분 패치는 공유 토큰 scale 연계성으로 갭 증폭 → **family 단위 재구축**. **대안 B 채택(체크리스트 + 수동 재작성)** — 적대적 검증(Workflow wc24s1828, 3렌즈 proof-overclaims)으로 변환기(대안 A)의 "starter→rule 결정론 변환" 전제가 무너짐: 토큰 정본은 starter 가 아니라 composition primitives(Skia)/shared-tokens(CSS)이고 starter 값(radius sm 6 ≠ primitives 4)과 불일치 → 자동화 영역이 color base+스칼라로 축소돼 도구 ROI 없음. 일괄 교체(대안 C)는 proof gate 부재로 마이그레이션 HIGH 기각. **토큰 정본 = composition 유지**(starter 는 variant 축·state·orientation 구조 + 누락 컴포넌트 레퍼런스로만), **custom variant(premium/genai) 보존**(S2 4 + catalog 2), **schema 변경 0**. Gate G1(토큰 환원 정합)/G2(variant 보존)/G3(CSS↔Skia 대칭 cross-check)/G4(cross-component 회귀 byte diff 0)/G5(자동화율 floor). slice 순서 = Button proof → Field → Selection-control → Collection → Overlay → Color. 누락 4(ColorThumb/CommandPalette/InputGroup/Sheet) 신규 등록 + orientation/labelPosition containerVariants 비대칭(Slider/TimeField/SearchField/ColorField/Toolbar/DatePicker) 보정 흡수. design breakdown `design/913-catalog-reference-rebuild-breakdown.md`.

#### [914](../completed/914-component-entry-universe-collapse.md) — Component Entry Universe Collapse - rendererMap/factory/default props/propagation/child-runtime 독립 registry collapse

- **상태**: Implemented
- **완료일**: 2026-06-22
- **비고**: **🟢 Implemented 승격 (2026-06-22)**. Accepted 2026-06-20 → entry universe spine + contract + 5 facet(render/defaults/creation/propagation/childRuntime) proof Phase 0~7 land. deletion 가능분 소진: `DEFAULT_PROPS_MAP` 5 row 삭제(Phase 2 Button/Badge/Link/ToggleButton/Text) + `createPropagationOnlySpec` shadow 31 family 전멸(Phase 5) + Avatar creator 제거(Phase 4) + childRuntime (a) field visible filter facet. deletion 축 적대 검증(4 agents, refute-default byte-identical)으로 confirmed 추가 후보 0건 확인. **Residual(의도된 잔존)**: Decision 4 rendererMap dead row=scope-out(legacy `?canonical=0` 안전망, dead≈0) / Decision 6 86 row=conflict-gated(catalog↔factory default 충돌 CheckboxGroup·Meter, fixture 0/86 → §6 Deletion Rule 차단) / Decision 7 dead adapter=parity-BC / Decision 8 (b)(c)=DROP. 검증: type-check 회귀 0 + contract/proof 6 suite 55 tests PASS + live builder exercise(Button palette add → 파생 props Primary/M/Fill 정상). 구현 상세: [breakdown](../design/914-component-entry-universe-collapse-breakdown.md)

#### [915](../completed/915-catalog-prop-parity-restoration.md) — catalog binding.accepts prop parity 복원 (ADR-912 후속)

- **상태**: Implemented
- **완료일**: 2026-07-16
- **비고**: P0 정정 + P1 폼 기능 결손 복원. 잔여 live·대칭 셀(NumberField locale · Slider showValueLabel + implicitStyles prop-name 정정)은 execute-adr 세션 종결. dead/redundant/asymmetric 은 "dead restoration 금지" 로 제외. 후속 분리(사용자 승인): Card asset · Image catalog 등록 · TableView 명칭

#### [916](../completed/916-unified-rust-engine.md) — 자체 단일 Rust 엔진 통합 — Taffy 제거 + 렌더 파이프라인 Rust 이관 (단일 engine WASM)

- **상태**: Implemented
- **완료일**: 2026-07-06
- **비고**: Phase 0 (배선 + flag 활성화: composition-layout batch adapter 정합 + scheduler 소비 배선, USE_RUST_LAYOUT_ENGINE + LAYOUT_WORKER — flag 단독 전환 무효, 소규모 통합 작업) → Phase 1 (Taffy 제거 — flex.rs 자체 구현 + dual-run 게이트 G2) → Phase 2 (style/tree/scene/commands/text 5 모듈 이관, G5 사용자 confirm 선행). WASM 경계 횡단 5회→2회, JS 렌더 파이프라인 ~64K→~15K줄 목표. Skia(CanvasKit) 유지. design breakdown `design/916-unified-rust-engine-breakdown.md`. **완결 (2026-07-06, endgame)**: layout 엔진 Taffy → 자체 `engine` 전환 live + Taffy crate 2종/WASM pkg/JS 13파일 물리 완전 제거(폴백 이중화 R4 소멸, 자체 엔진 단독 운영). Phase 2 렌더 계층(scene/commands/text)은 실측 벤치(병목 아님) + D3 시각 대칭 제약으로 **이관 대상 제외** 종결 — 원안 "5 모듈 이관" 목표를 "layout 엔진 이관 + 렌더 계층 JS 잔류 정본"으로 재정의. propagation/catalog 도 JS 잔류(왕복 비용 > 이득).

#### [181](../completed/181-ruler-manual-guides.md) — 눈금자(Ruler) + 수동 가이드 — 뷰포트 chrome 과 페이지 귀속 가이드 라인

- **상태**: Implemented — 2026-08-14
- **완료일**: 정렬 보조를 순간 스냅(ADR-179)에서 **고정 기준선**으로 확장. 두 산출물의 성격이 갈려 **렌더 표면까지 갈랐다** — ruler=뷰포트 chrome 이라 **DOM 레이어**(`RulerOverlay` + 한 주기 `linear-gradient` 타일링 + `background-position` 위상 이동, ADR-902 도트 배경 기법 승계 / 1차 Skia 구현은 최적화 4단계 후에도 예산 4.9% 로 HC1 미달 → 사용자 판정으로 표면 전환, Skia 증가분 **0**), 가이드=페이지 귀속 문서 데이터라 **Skia**(`pageGuides` canonical additive 필드 — breakpoint 별 페이지-로컬 px, 페이지 이동 자동 추종 / `page-guide` 히스토리 entry — 비-element kind 3번째, 소비 지점 **6곳**(초안 3곳 → 실측 확대) / 페이지 rect + `withPageOcclusionClip` 이중 클립 / 시안 #59A8D7 — 스냅 웜 레드와 갈라야 "기준선 있음"↔"지금 흡착 중" 이 구분된다). 인터랙션은 생성·이동·삭제가 **한 세션**(삭제는 별도 조작이 아니라 눈금자로 되돌리는 드래그의 결말). 스냅은 정렬선 판정에만 참여(등간격 미참여 — 선에는 폭이 없다), 페이지 드래그만 자기 가이드 제외(함께 움직이므로). **C10 게이트로 눈금자 OFF 면 pointer 체인이 ADR-181 이전과 바이트 동등** — R1(HIGH) 노출면을 "가이드 유무" 가 아니라 "눈금자 ON" 으로 좁혔다. **G5 실측**: ruler ON/OFF 및 가이드 20개 모두 `render.frame` p50 +0.025ms(**0.15%**), 드래그 100 move 에서 canonical write/히스토리/persist 각 **0**. 사이드카(B)/scene 전역(C) 기각 — undo 불일치·페이지 추종 상실. Phase 0~~7 / G1~~G6 전수 PASS. design breakdown `design/181-ruler-manual-guides-breakdown.md`
- **비고**: 사용자 제안 2026-08-13

#### [187](../completed/187-editor-presentation-transaction-and-typed-invalidation.md) — 에디터 프레젠테이션 트랜잭션과 타입 기반 무효화

- **상태**: Implemented — 2026-08-24
- **완료일**: Phase 0~~6/G0~~G8 완료. continuous editor를 canonical과 분리된 transaction overlay로 전환하고 semantic target, typed invalidation, Preview revision handoff, targeted Skia patch를 연결했다. 최종 exact-URL 5초 이상 trace 5회는 drag hot-path 전역 write/rebuild 0, p95 `0.2ms`, p99 최대 `0.3ms`, CSS Preview↔Skia parity, console/violation 0을 통과했다. evidence `design/187-phase-6-g8-live-parity.md`
- **비고**: G0~~G8 완료 2026-08-24

#### [189](../completed/189-commit-lane-incremental-record.md) — 커밋 레인 record 증분화 — dirty-root 서브트리 재기록

- **상태**: Implemented — 2026-08-24
- **완료일**: 증분 승격 대상 canonical commit의 whole-tree 재기록을 ADR-188 subtree patcher의 commit lane 일반화와 region-synchronized sparse damage playback으로 `k`·damage 경계에 제한했다. Phase 0~~5/G0~~G5 완료. Round 2 corrective closure에서 global span/command scan 0, N=50/500/5,000 compact command 수 상수, actual damage duration, patch/full pixel diff 0, 신규 Button DOM↔Skia 80×40 draw/hit parity를 확인했다. evidence `design/189-phase-5-g5-round2-closure.md`
- **비고**: G0~~G5 완료 2026-08-24

#### [158](../completed/158-interactions-rules-capability-registry.md) — Interactions 재설계 — EventsPanel 대체 (한 줄 규칙 + RAC capability registry + Preview 실행 수직 슬라이스)

- **상태**: Implemented
- **완료일**: Phase 0~4 전부 완료 (2026-08-16). capability registry(RAC controlled prop 1:1) + InteractionRule 스키마 + 신규 패널 11파일 + Preview dispatcher + 구 시스템 은퇴 96파일/19.5K LOC. **G2 4종 live 확증 (Chrome MCP, cutover 트리거 Button×3/Link×1)**: toast / hide·show(toggle 4연타 교대) / modal open(자식 없는 Modal, FocusScope 수리 동반) / navigate(Home→Page 2). Phase 3 에서 배선 결손 3건 발견·수리 — 대상 축 `Modal.binding.accepts.isOpen` 누락, 트리거 축 catalog generic 경로의 `createEventHandlerMap` 미호출(116 타입 전체), 실행 override 미판독(`toRacProps`/`toReactStyle` 두 소비자). Phase 4 삭제는 **사용자 명시 승인** 후 실행. EVENT_REGISTRY 는 RAC 실존 11종으로 축소해 존치(`event-id` 드롭다운 live consumer). **리뷰 승인 round 1 (이슈 3건 전건 fixed, HIGH/CRITICAL 0 — reviews/158.md) → Accepted 2026-07-20 → Implemented 2026-08-16**. design breakdown `design/158-interactions-rules-capability-registry-breakdown.md`
- **비고**: 사용자 제안 2026-07-20

#### [176](../completed/176-canvas-authoring-gesture-and-page-position-optimization.md) — Canvas authoring gesture 및 page position 렌더링 최적화

- **상태**: Implemented — 2026-08-01
- **완료일**: shared gesture owner + transient page-position presentation + finish-only canonical commit + render/hit-test arbitration. Phase 0~~5, R1~~R11, G0~G7 완료. G0는 기존 원인 분석 evidence를 고정하는 문서 gate이며 중복 baseline 측정을 요구하지 않는다. ADR-175 viewport scheduling과 ADR-172/173 renderer policy는 보존한다. design breakdown `design/176-canvas-authoring-gesture-and-page-position-optimization-breakdown.md`
- **비고**: **P1**

#### [177](../completed/177-page-position-document-data.md) — 페이지 위치의 문서 데이터화 — 히스토리 기록 + 영속화

- **상태**: Implemented — 2026-08-12
- **완료일**: 2026-08-12 이동 기능 gap 실측 1순위 — `updatePagePosition` 히스토리 미기록(Cmd+Z 불가) + persist 부재(새로고침 시 배치 소실 실측). ADR-176 이 의도적으로 이연한 스키마 축: canonical document additive 필드 + `page-position-set` canonical event 로 기존 히스토리 파이프라인 편입(별도 undo 스택 금지). BC 0%(필드 부재 폴백 + lazy write). 소비자로 인스펙터 페이지 X/Y 입력 + 화살표 nudge(1px/Shift 10px) 동반. Phase 0~~4, R1 HIGH(히스토리 element 전용 가정) / G1~~G4. design breakdown `design/177-page-position-document-data-breakdown.md`
- **비고**: 완료 — Phase 0~~4 + G1~~G4 당일 종결

#### [178](../completed/178-multi-select-move.md) — 캔버스 다중 선택 이동 — 요소·페이지 멀티 드래그 + 이동 modifier

- **상태**: Implemented — 2026-08-12
- **완료일**: 드래그 파이프라인의 구조적 단일 대상(`selectedElementIds[0]` / 시각 오프셋 단일 슬롯 / `pageOwner` 단수)을 집합으로 확장. `resolveMultiDragTargets` 정규화(body 제외+조상 우선) + 오프셋 Set·공유 델타 + `moveElementsToCanonicalTarget` batch(히스토리 1 entry) + 페이지 owner `pageIds`·presentation `activeOverrides` 소집합 + `updatePagePositionsBatch`(ADR-177 batch entry). 타이틀 shift 클릭 = 페이지 다중 선택. modifier: Shift 축 고정(요소=드롭 판정 좌표까지, 페이지=리더 델타) + Alt 드래그 복제(duplicate 파이프라인 재사용, entry 1개). 발견·수리 3건 — batch undo 순서(내림차순 기록), element 세션 잔류로 tryClaimPage 상시 실패(promote fallback), 슬롯 드롭 redo 훼손(단일 경로 사전 결함 — 후속 기록). live 실측: 다중 델타 동시 이동/Cmd+Z 1회 전체 복귀/축 고정 y 불변/Alt 복제 원본 잔류
- **비고**: 사용자 확정 2026-08-12 (AskUserQuestion 3분리)

#### [179](../completed/179-snap-alignment-guides.md) — 캔버스 스냅·정렬 가이드 — 페이지 축 우선, absolute 요소 확장

- **상태**: Implemented — 2026-08-12
- **완료일**: 정렬 보조가 snap-to-grid(기본 OFF) 뿐 — 객체 스냅·정렬선·등간격 grep 0건(2026-07-16 감사 H1 착수 결정). `resolveSnappedPosition` 순수 함수(6축, screen px 임계 zoom 보정)를 ADR-176 transient publish 직전 보정으로 배선 + 오버레이 정렬선. 우선순위 객체>그리드, Cmd 억제(Figma 관례). 페이지 축 → absolute 요소(SpatialIndex 후보) 단계 확장, 등간격은 후속 phase. 범용 일괄(B — scope 과대 M4)/그리드 강화(C — 기능 미달) 기각. Phase 0~~5, R1 HIGH(드래그 프레임 예산 — 후보 수집 드래그당 1회 상한) / G1~~G4. design breakdown `design/179-snap-alignment-guides-breakdown.md`
- **비고**: 사용자 확정 2026-08-12 (AskUserQuestion 3분리)

#### [180](../completed/180-history-snapshots.md) — 히스토리 스냅샷 — 선형 truncation 생존 복원 지점

- **상태**: Implemented — 2026-08-13
- **완료일**: Photoshop 웹 History 패널 실측 조사(2026-08-13) 2단계 — 1단계 시각 어법은 `6405722d9` 반영 완료. undo 후 재편집 시 폐기되는 redo 분기(history.ts:449 truncation)의 보상 장치: canonical document 전체 직렬화 스냅샷(프로젝트 스코프, IndexedDB v3 `snapshots` store, user 상한 10) + 클릭 복원(`snapshot-restore` entry — ADR-177 early-branch 패턴, before 자동 캡처로 undo 보장) + 패널 스냅샷 섹션(즉시 생성/더블클릭 rename/삭제). 비선형 히스토리(B — 전면 재설계 HIGH 3)/페이지 서브트리(C — cross-page split-brain HIGH) 기각. R1~~R5 MED 이하 / G1~~G4. design breakdown `design/180-history-snapshots-breakdown.md`
- **비고**: P3

#### [182](../completed/182-builder-context-menu.md) — 빌더 우클릭 컨텍스트 메뉴 — 대상별 통합 컨텍스트 메뉴 시스템

- **상태**: Implemented
- **완료일**: 현재 브라우저 기본 메뉴 낙하(캔버스 "이미지저장/복사/검사")의 근본 해소. 리서치 2종 고정 — Figma 관례(클러스터 순서/조건 숨김/파괴 액션 배제) + **Pen v1.2.4 앱 번들 실측**(단일 메뉴 빌더를 캔버스·레이어 리스트가 공유, destructive Delete 포함, 우클릭 선택 규칙). 단일 스키마+순수 빌더+RAC `Menu`/`Popover` 렌더러 1개, 표면 4종(T1 캔버스 요소 / T2 빈 영역 / T3 레이어 행=T1 재사용 / T4 셸 전역 억제+editable·DEV ⌥ 예외). 우클릭 대상 해석을 좌클릭과 동일 `resolveClickTarget` 로 단일화(다중 선택 보존 — 기존 무조건 단일 덮어쓰기 결함 해소), 기존 파편 메뉴 2곳(BuilderCanvas detach 1항목 / LayerTree 3항목)·중복 CSS 2벌 대체. 신규 소형 액션 bringToFront/sendToBack/cut + `[`·`]` 단축키. canonical 스키마 무변경(BC 0%) — lock/hide·rename·Select layer ▸ 는 비스코프. **리뷰 승인 (round 2, 2026-08-15 — 이슈 10건 전건 fixed / pending 0)**: 메뉴가 부를 액션 8종이 비-export 클로저라는 실측으로 `canvasActions` 공유 계층 추출(Phase 1.5, elements map 인자 주입 계약) 신설, projection 정적 가드 이설·눈금자/occlusion 계승(HC8)·`--bg-elevated` 미정의 토큰 정정 추가, snap-to-grid 제거 반영(T2 6→5). Phase 0~~5(+1.5), HIGH 0 / R1~~R7 / G1(RAC 가상 앵커+dismiss 격리 spike)~~G3. design breakdown `design/182-builder-context-menu-breakdown.md` **Implemented 2026-08-16**: Phase 0~~5 완결 — Phase 4 (z-order 4종 + `[`·`]`·⌘[·⌘] 단축키 + cut ⌘X 소생 + Delete destructive) / Phase 5 G2 live 4표면 + 다중 선택 유지 + 눈금자 + occlusion + undo 복귀 실측. 정본 대비 축소 1건: z-order 는 단일 선택 한정 (다중 상대 순서 규칙 미정의 — §6 비스코프 이관). Copy as PNG 이연 (정본 항목 표에 없음).
- **비고**: 사용자 제안 2026-08-14

#### [192](../completed/192-contextual-action-bar.md) — Contextual Action Bar — 선택 컨텍스트 기반 온캔버스 액션 표면 (Photoshop 모델)

- **상태**: Implemented
- **완료일**: 2026-08-27
- **비고**: ADR-016 Superseded 의 유일 미반영 기능을 리서치([ACTION_BAR_BENCHMARK](../../explanation/research/ACTION_BAR_BENCHMARK.md)) 후 재설계 — 캔버스 하단 중앙 플로팅 + ADR-182 provider 부분집합(≤5 + ⋯ = 182 메뉴) + 핸들 드래그/Pin/Reset/Hide + localStorage 영속 + Settings 재표시. Phase 0~~4 당일 완결, live 검증 (C0~~C4 항목·컴포넌트 토글·다중 그룹·⋯·포커스 유지·텍스트 편집 게이팅·드래그 영속·G3 DOM 변이 0). 부수: 182 후속 `duplicateSelection` multiSelectMode 게이트 제거 (`af7303a0f`). 구현 상세: [breakdown](../design/192-contextual-action-bar-breakdown.md)

#### [183](../completed/183-layout-explain-channel.md) — 레이아웃 explain 디버그 채널 — 엔진 판정 트레이스

- **상태**: Implemented — 2026-08-15
- **완료일**: 엔진 판정(증분 skip HIT·MISS / used-size clamp / §4.5 floor / stretch↔shrink-to-fit / 측정 캐시 gen)을 런타임 게이트 트레이스로 기록, `window.__layoutExplain(elementId)` 판독 — 30일 engine 34·skia 33 fix 의 "추측+printf 역추적" 단계를 트레이스 판독 1회로 단축. 상시 기록(A — 성능 C)/cargo feature 분리 빌드(B — 유지보수 H, G1 실패 시 후퇴처로 보존)/사후 replay(D — 캐시 계열 결함 재현 불가 기술 H) 기각. R1 HIGH(off 분기 오버헤드 — G1 벤치 ≤2%) / G1~~G3 (G3 = 오진 대표 3건 트레이스 판별). 사용자 패널 승격은 비스코프(별도 ADR). design breakdown `design/183-layout-explain-channel-breakdown.md`
- **비고**: 사용자 제안 2026-08-15

#### [184](../completed/184-canonical-mutation-runner.md) — canonical mutation 순서 러너 — 신규 경로의 구조적 순서 보증

- **상태**: Implemented — 2026-08-15
- **완료일**: 4단 순서(canonical→set→rebuild→persist)가 관례+사후 정적 가드로만 강제되어 위반이 반복(`createInstance` set-1차 잔존, stale-canonical race 로 instance 가 일반 element 화 — `a859f8b97`/`ee91020c4` 수습). x-algorithm candidate-pipeline 패턴 — 순서를 러너가 소유해 신규 mutation 의 위반을 시그니처상 표현 불가로. **신규 경로 한정** (기존 잔존 이관은 "회귀 위험>이득" 선행 판정 유지, allowlist 고정 + 우회 차단 정적 가드). AST lint(B — 호출 체인 너머 사각 기술 H)/현상 유지(C — 가드 노동 누적 유지보수 H)/전면 이관(D — 기존 판정 반전 마이그레이션 H) 기각. R1 HIGH(시그니처 표현력 — G1 Phase 0 인벤토리 15파일 선판정) / G1~~G3. design breakdown `design/184-canonical-mutation-runner-breakdown.md`
- **비고**: 사용자 제안 2026-08-15

#### [185](../completed/185-history-coverage-contract.md) — history coverage 계약 — mutation 의 undo 기록 의무화

- **상태**: Implemented — 2026-08-15
- **완료일**: 사용자-가시 mutation 이 history entry 없이 출시되는 계열의 재발 실증 4건 — move 사후 수리(`elements.ts:1621` 주석) / 복합 생성 dead saveSnapshot(`fbedcfcaa` 수리) / ADR-181 가이드 사후 편입(`b2172cc91`) / **페이지 생성·삭제 = undo 불가 live gap**(`appendPageShell`/`removePageLocal` entry 0건). ADR-184 러너의 `history` 스테이지를 optional → **명시 필수 union**(기록 함수 또는 `{ skip: 사유 }`)으로 강화 — 신규 경로의 조용한 생략을 타입 에러로 전환, 의도적 생략(silent live edit/skipHistory batch)은 1급 표현. **Phase 0~2 당일 종결**: 26 지점 전수 분류(기록함 15/의도 생략 5/비-mutation 5/gap 1 — G-1 페이지 생성·삭제 단독, 수리는 비스코프 백로그) + 러너 필수화(RED 4→GREEN 347 + live undo 실측) + 규칙 문서 집행. 감사+개별 수리(A — 재발 차단 없음 유지보수 H)/dev 런타임 감지(C — 오탐 mute 목록=제2 allowlist 유지보수 H) 기각. HIGH 0 / R1~~R4 / G1~~G3. design breakdown `design/185-history-coverage-contract-breakdown.md`
- **비고**: 사용자 제안 2026-08-15

#### [186](../completed/186-photoshop-default-zone-panel-placement.md) — Photoshop 기본 및 Pencil 9-zone 패널 배치 정책

- **상태**: Implemented — 2026-08-19
- **완료일**: G0~~G5 완료. production v3 graph에서 rail identity와 9-zone placement를 분리하고 persisted arbitrary XY/free-position writer를 제거했다. Photoshop default activation, Pencil zone drop, panel-edge snap, common 4px surface, reference resize/reset과 exact/projection rollback을 통과했다. 5초 actual pointer trace는 native delivery baseline -0.17pp, persisted XY 0. evidence `design/186-phase-0-panel-placement-baseline.md`~~`design/186-phase-5-production-cutover.md`
- **비고**: 사용자 확인 2026-08-19

#### [188](../completed/188-targeted-layout-and-skia-subtree-patching.md) — 타깃 레이아웃 입력과 Skia 서브트리 패치

- **상태**: Implemented — 2026-08-22
- **완료일**: Phase 0~~5/G0~~G6 완료. Rust subtree-dirty O(1) summary, affected-delta publication, clip-aware Skia subtree draw/hit 원자 패치와 ADR-187 runtime wiring을 반영했다. 최종 N=50/500/5,000 × 5회 split Preview trace는 p95/p99·long task·console gate를 통과했고 DOM/Skia clipping·SpatialIndex hit·pixel cancel 복원을 15/15 확인했다. evidence `design/188-phase-5-g6-live-parity.md`
- **비고**: G0~~G6 완료 2026-08-22

#### [190](../completed/190-commit-descriptor-emitter-expansion.md) — commit descriptor emitter 확장 — 일반 편집 경로의 sparse commit lane 진입

- **상태**: Implemented — 2026-08-24
- **완료일**: Phase 0~~4 / G1~~G4 완료. ADR-189 가 만든 sparse commit lane 의 진입점이 presentation 터미널 descriptor 하나뿐이라 `updateElementProps` 계열 일반 편집 (Properties 패널 / 캔버스 텍스트 / **AI tool** / preview ingress) 은 patch 큐 미진입이었다 (probe `queueCount=0`). canonical store 경계에 descriptor emitter 를 배선해 같은 lane 을 태운다. **N=5,000 스타일 편집 73.1ms → 2.8ms**, content record 69.2ms → 0, 1,000-node 컨테이너 자식 추가/삭제 22.3→1.2ms / 19.4→1.1ms, patch↔full pixel diff **0**. fail-closed (prop 축 혼입 / effect registry 미등재 style 키 / projected id → 미발행) 라 안전 하한이 종전 성능. structure 는 dirty root 가 **부모**이고 remove 는 mutation 전 스냅샷의 parentId 가 유일 단서. R2(이중 큐)는 Phase 0 조사에서 구조적 분리로 확인 (presentation adapter 가 store action 미경유) — 정적 계약 6건으로 방어. R6 은 sink 계약을 배열로 바꿔 해소. **R4 는 임계 불요로 판정** — 경계가 batch 크기가 아니라 dirty root 개수 1이고 2개부터 소비자가 이미 fail-closed 하므로 임계 로직이 도달 불가 코드. 대신 무익한 시도를 막아 다중 항목 queue/fallback 4/4 → 0/0. live: 팔레트 클릭 추가 / Delete / ⌘Z 실제 조작 확인. 잔존 = commit patcher 다중 dirty root 지원 (ADR-189 영역, 다중 선택·정렬·다중 드래그의 레버). design breakdown `design/190-commit-descriptor-emitter-expansion-breakdown.md`
- **비고**: 사용자 제안 2026-08-24

#### [922](../completed/922-photoshop-style-panel-layout-coordinator.md) — Photoshop식 패널 레이아웃 코디네이터 전환

- **상태**: Implemented
- **완료일**: Phase 0~~6 / G0~~G6 완료. panel frame·visibility·rail order·column/stack/floating placement·snap·live resize·workspace occupancy를 v2 coordinator로 통합하고 legacy host/state/runtime을 제거했다. 초기 의도 재검증에서 actual rail inset·rail/anchor resize owner·shared splitter·presentation RAF oracle을 정정하고 final 5초 trace를 재통과했다. v1 parser와 durable backup은 compatibility window 동안 read-only boundary로 유지한다. evidence: `design/922-phase-0-panel-workspace-baseline.md`~~`design/922-post-implementation-intent-correction-evidence.md`
- **비고**: **P1**

#### [923](../completed/923-layout-vocabulary-closure.md) — display 이원 계약 — TS IFC 시뮬레이션 제거·엔진 outer/inner 직결 (C′)

- **상태**: Implemented — 2026-09-03
- **완료일**: Phase 0~~6 / G0~~G6 (2026-08-31 ~ 09-03, 실행 Claude · Codex 판독 34 round): 엔진 `display.rs` 가 outer(line item)/inner(solver) 를 해석하고 TS 는 CSS display 값을 그대로 운반 (`normalizeCssDisplay`), TS IFC 시뮬레이션 (S1·S2·S3·S6·S9) 삭제, catalog Button/ToggleButton `inline-flex`, `resolveDefaultDisplay`, `NodeLayout.baseline` 출력 계약, HC2 33 rule 판정 (후속 5 + FieldError 투영 1), Chrome 차등 97/97 + production 게이트, capability matrix seed (S4·S7·S8 — Δ 실측 고정 + policy 경계 대조), Taffy 식별자 개명. Live: block 300 > 140×40 + Button 2 가 Skia·DOM 같은 줄 (Phase 5 · 6d 재확인). ADR-198 catalog 발산 종결. B 갈래 (S4/S7/S8 집행·정규화·migration) 는 breakdown §8 별도 결정.

#### [157](../completed/157-collection-builder-display-policy.md) — Data-bound Collection 빌더 표시 정책 — 샘플 N행(기본 10) + 계산 높이 hatch placeholder (Pencil 동형 표시 범위)

- **상태**: Implemented — 2026-08-26
- **완료일**: Phase 5 live 종결(2026-08-26): 샘플 10행+hatch clip 없음·행 스타일 Skia↔DOM 일치. residual: G1 Preview 대조는 ADR-152 격차 7(provider 미마운트) 선행 후 재확인. Phase 0-5 — 샘플 상수+remainder 메타 → ListBox hatch proof → layout 배치 진실성(Layer D) → GridList/Table 확산 → 검증·측정
- **비고**: 사용자 확정 2026-07-20 (Pencil 1차 소스 실측 2건 기반)

#### [171](../completed/171-catalog-layout-delivery-unification.md) — catalog 레이아웃 값의 소비자 비대칭 해소 — 실효값 정합화 + 전달 경로 일원화 + parity 오라클 신설

- **상태**: Implemented — 2026-08-26
- **완료일**: Phase 6 종결(2026-08-26): Heading/Description display:block 은 DUP(catalog structure + 생성 CSS) — 라이브 A/B byte-identical 후 카드 origin 인라인 2키 제거, G5 live PASS. 실측 2026-07-28: 비대칭 **21종**(생성 CSS 는 DOM 에 가고 엔진은 미도달) / 그중 **9종은 생성 CSS root ≠ 실효 computed**(수동 CSS override — Slider `absolute→static`, Pagination `center→space-between`) / 생성 CSS **94개 중 62개만 import**(30종은 DOM 도 미도달) / 전달 경로 3갈래(A 24 · B 25 · 수기 18) / catalog 전달 축 parity fixture **0건**. 엔진 결함 없음 실측(MenuItem 8키 주입 → 390×96 → **280×32** CSS 값 정확 재현). Phase 0~~6, HIGH 0 / R1~~R6 / G1~G5. **fixture 를 factory 인라인 제거 앞에 두는 순서가 핵심**(뒤면 인라인이 가려 전부 GREEN). ADR-912 Phase 3-A-3b 이연분 계승 — fork 4질문 lock-in 은 design §1. design breakdown `design/171-catalog-layout-delivery-unification-breakdown.md`
- **비고**: 사용자 제안 2026-07-28

#### [191](../completed/191-tailwind-theme-single-source-palette.md) — Tailwind v4 theme.css 단일 원천 팔레트 파생 — App.css :root / shared-tokens hex / colors.ts hex 손 복사본 3개 제거

- **상태**: Implemented — 2026-08-26
- **완료일**: Phase 0~~4 / G0~~G4 종결: 생성기 1 + 산출물 2 (plain CSS 286 oklch / TS hex) + drift 게이트; `App.css :root` 387 · shared-tokens Tailwind 이름 93 삭제, `colors.ts` 71 · `neutralToSkiaColors` 55 파생, Skia DOM 토큰 파서 oklch 지원. G2 live: Builder DOM = preview.html = Skia Δ≤1 (Badge red-600 / StatusLight purple-600 요소 단위). 잔존: semantic alias 층 (`--negative`/`--color-info-600`) Skia↔CSS 비대칭은 범위 밖
- **비고**: HIGH — D3 3자 대칭 결함 실측

#### [193](../completed/193-theme-aware-semantic-palette-map.md) — 테마별 semantic·named hue 팔레트 단계 매핑 단일 원천화 — dark 모드 Skia↔CSS 대칭 복원

- **상태**: Implemented — 2026-08-27
- **완료일**: Phase 0~~3 / G0~~G4 당일 종결: `semanticPaletteMap.ts` 표 46 행 → Skia `colors.ts` 파생 + 생성 `semantic-palette.css` (`:root`/`[data-theme=dark]`, 참조만 4,666B) + 매핑 2 파일 semantic var (`--positive`/`--hue-*`) 전환; G1 light computed 17 probe diff 0, G2 dark 11 probe Δ0, G4 override 훅 생존; Badge gray 캔버스 비가시 해소
- **비고**: MED — dark 콘텐츠 D3 비대칭 + Badge gray 비가시

#### [195](../completed/195-command-palette-execution-registry.md) — 명령 팔레트 실행 경로 — command registry 승격 (단축키 핸들러 SSOT)

- **상태**: Implemented — 2026-08-27
- **완료일**: Phase 0~~4 / G0~~G4 당일 종결. 팔레트가 정의 71 을 나열하면서 `executeCommand` switch **12 case 만 실행**하던 결함 (핸들러가 등록 hook 의 `useEffect` 클로저에 갇혀 조회 불가) 을 해소 — 등록 hook 이 listener 부착과 같은 자리에서 `commandRegistry` (Zustand vanilla) 에 `(id→handler, scope, priority)` 를 게시하고 cleanup 에서 해제, 팔레트는 `scopeAtOpen` + `resolve(id)` 로 실행. switch 12→0, `usePanelLayout` 의존 제거. 목록 71→**62** (`palette:false` 9 = 팔레트 자신 + 레이어 트리 8, RAC `TreeBase` 네이티브라 registry 밖). 항목 3상태(실행 가능 / scope 힌트 / 미등록) 흐림 표시. 정적 게이트 조항 4 를 "노출 정의 62 전부 등록 보유" 로 일반화 + allowlist 조항 신설. **HC1 키보드 경로 무변경** — keydown diff 0, oracle 26/26 · 입력창 7/7. G3 live: 팔레트 실행 23건(줌 3·undo/redo 5·패널 10·눈금자 2·모두 선택/해제·맨 앞으로·복제, 문서 변경은 undo 원복), scope 불일치 4(캔버스)/37(패널)·미등록 2 표시. G4: 번들 **+764 B gz** (동일 worktree 조건), 목록 판정 0.88 µs. 구현 상세: [breakdown](../design/195-command-palette-execution-registry-breakdown.md)
- **비고**: 사용자 판정 "버그" 2026-08-27

#### [196](../completed/196-agent-command-surface.md) — command registry 의 agent 호출 표면 — metadata 분리 · allowlist · 승인 · 기록

- **상태**: Implemented — 2026-08-28
- **완료일**: Phase 0~~4 / G0~~G4 당일 종결. ADR-195 registry 의 entry `(id→handler)` 는 마운트된 React 클로저라 headless 계약이 없다는 실측에서 출발 — 정의 71 전부에 `COMMAND_META` (`agentCallable`/`mutation`/`undo`/`confirm`/`precondition`) 를 두고(누락 = type error), agent 가 부를 수 있는 40 개만 `AGENT_COMMANDS` adapter 가 **handler 와 같은 store 심볼**(`canvasActions` · `historyManager` · `moveElementToSiblingEdge` · `zoomViewportAtContainerCenter` · `activatePanelWorkspacePanelV3`) 로 바인딩. `executeAgentCommand` 하나가 모든 호스트의 진입점 — 기본 거부 → precondition → 승인 Promise → 실행 → 기록 1건. 정적 게이트 5조항(노출↔adapter 양방향 · 되돌릴 수 없으면 승인 필수 · external/palette:false 노출 금지 · adapter 값 export 1개) + 민감도 4건 RED. live(Chrome MCP) 45 호출에서 키보드 경로와 12쌍 대조 차이 0, `delete` 승인 거부 시 문서 무변경 · 승인 시 키보드와 동일, agent `duplicate` 를 사용자 ⌘Z 1회로 복원. HC1(키보드·팔레트·registry diff 0) 유지, 초기 번들 +1,255B gz. G4(AI 패널 end-to-end)는 2026-08-28 에 클라우드 LLM 모델 id 만료 + 사용자 결정 "해당 벤더 미사용" 으로 실패 시 대안 적용했다가, **2026-08-29 원 조건으로 통과** — ADR-134 가 세운 OpenAI 호환 provider(로컬 Ollama `qwen3:14b`)로 패널 경로 실측: descriptor `run_command` id enum 40 = allowlist 동수, "확대해줘" → `run_command {"id":"zoomIn"}` → 기록 `status ok / host ai-panel`, 선택 없는 정렬 요청 → `precondition-failed / multi-select-mode-off` 가 채팅과 기록 목록에 표시. `host` 가 `ai-panel` 로 08-28 측정의 `chrome-mcp` 와 구분된다

#### [199](../completed/199-component-semantics-action-registry.md) — 컴포넌트 시맨틱 액션 레지스트리 + 투영 불변식

- **상태**: Implemented — 2026-08-30
- **완료일**: Phase 0~~5 / G0~~G5 당일 종결. 컴포넌트 액션 4종(원본 이동·인스턴스 분리·컴포넌트 만들기/분리·인스턴스 선택)의 **표면 노출 축**(라벨·아이콘·순서·가용성)을 `COMPONENT_SEMANTICS_ACTIONS` 로 세우고 패널·컨텍스트 메뉴·액션 바가 렌더/필터만 하도록 이관 — 정의 지점 라벨 2·순서 2·가용성 3·실행 4~5 → **각 1**. 실행·확인은 `runComponentSemanticsAction` 한 벌이 소유해 분리 다이얼로그 문구가 표면마다 갈리던 것(R2) 해소. **투영 불변식** 동시 확정 — 술어는 사영 불변 필드만 읽고(`type` 참조 0건) 사영은 그 필드를 싣는다: `resolveCanonicalRefElement` 가 인스턴스 자신의 `reusable` 까지 지워 dual 노드의 우클릭 메뉴만 `컴포넌트 만들기`(no-op)를 띄우던 **live 발견 결함(R7)** 수리. 게이트 3종 신설(표면 파생 동일성 7 · 사영 3종 fixture 9 · 실행 경로 잠금). live: 4상태 × 3표면 대조 · 메뉴/⌘⌥X 다이얼로그 동일 문구 · dual 라벨 정정. 번들 +809 B gz(상한 2,048), Skia 프레임 경로 참조 0. 신규 7 · 수정 12, 사용자 영향 0%. 완료 206→**207** / 미구현 15→**14**

#### [200](../completed/200-command-label-locale-resolution.md) — 명령·메뉴 라벨 locale 해소

- **상태**: Implemented — 2026-08-30
- **완료일**: 컨텍스트 메뉴·액션 바·명령 팔레트·툴팁 4표면이 언어 설정을 무시한다 — 라벨의 언어를 고르는 지점이 표시 계층 밖 4채널 (병기 리터럴 16 / 한국어 단독 8 / `i18n.ko` 72 / 레지스트리 `{en,ko}` 4) 로 흩어져 있고 어느 것도 locale 을 읽지 않음. `label` → `labelKey` 로 바꿔 표시 계층 (`ContextMenuOverlay` / `ContextualActionBar` / 속성 패널 / `CommandPalette`) 이 `t()` 로 해소, 정의 지점 4 → `localizedStrings` 1. 신규 키 118 (`contextMenu.*` 25 · `command.*` 72 · `commandPalette.*` 16 · `componentAction.*` 5), Phase 0~~5 / G1~~G5 당일 종결 (Phase 4 는 2 에 흡수). Live Exercise: en-US/ko-KR 양방향 4표면 (메뉴 9 · 액션 바 4 · 팔레트 63 · 툴팁). design breakdown `design/200-command-label-locale-resolution-breakdown.md`
- **비고**: P2

#### [117](../completed/117-canvaskit-pathbuilder-upgrade.md) — CanvasKit PathBuilder 전환 및 0.42.0 업그레이드

- **상태**: Implemented
- **완료일**: 2026-08-28
- **비고**: Phase 0~~4 / G0~~G5 완결. mutable `Path` 20곳을 `buildPath` + `PathBuilder` 단일 lifecycle로 수렴하고 `canvaskit-wasm@0.42.0`/7,317,345-byte WASM을 dev·production에서 검증. G4에서 CanvasKit 초기화 전 raster가 placeholder로 고착되는 경합을 수정하고 PNG/JPEG/WebP·9개 표면·workflow edge·zoom blit을 desktop/mobile에서 확인. G5 canonical 67 elements의 Orthogonal/Bezier p95는 각 `9.3/9.3/9.3 ms`, median `9.3 ms`, 0.40 baseline 대비 `+0.0%`; 6회 long task·blank 0.

#### [134](../completed/134-ai-assistant-llm-infrastructure-unification.md) — AI Assistant 차세대 아키텍처 — LLM 인프라 + 도구/UI 통합 (ADR-011 + ADR-054 통합)

- **상태**: Implemented (delivered scope)
- **완료일**: 2026-08-29
- **비고**: **delivered scope = Phase 0–8** (사용자 confirm). 벤더 SDK 완전 제거 + `LLMProvider` 추상화 (Anthropic / OpenAI 호환 — Ollama·vLLM·LM Studio·사내 gateway 를 baseUrl 로 포섭) + 에이전트 프로파일 6종 BYOK (키 값 미보관, 원격 직접 호출 차단 HC13/R12) + AI 도구 canonical 어휘 정합 (frame·clip/placeholder/slot/reusable, `InteractionRule`, `collections`) + catalog SSOT 파생 컴포넌트 카탈로그 (G5) + Plan→Execute→Verify 오케스트레이션 + 작업 유형별 프로파일 라우팅 (**G6 통과** — 2026-08-29 Ollama 0.33.0 + `qwen3:14b` 실물 endpoint wire 정합 확인) + AIPanel 기본 표면 depth 4→2. **Phase 9 (외부 에이전트 ACP/SDK embed, G7) 는 별도 ADR 이관** — 전제인 Electron 이 코드에 부재 (의존성 0 · `apps/desktop` 부재), G7 은 embed 없이 측정 불가. **잔여 3건 종결 (2026-08-29, Ollama 실측)**: ① G6 통과 (실물 wire 정합) ② **G5 통과** (props 키 정확도 18/18 = 1.000, 절삭 카탈로그 대조군 포함) ③ Phase 6 시나리오 4기준 중 3 충족 — 미충족 1건 "도구 오류 0" 의 단일 원인(요소 id 자리표시자)은 2026-08-29 `646e2b8c2` 로 수정, 시나리오 전체 재측정은 미실시

#### [204](../completed/204-virtualized-collection-min-content-floor.md) — 가상화 collection 의 min-content floor — 투영 행이 §4.5 자동 최소 크기에 도달하는 경로

- **상태**: Implemented — 2026-09-04
- **완료일**: Phase 0~~3 / G0~~G4 (2026-09-04, 실행 Claude · /review-adr round 1): 엔진 `flex.rs` §4.5 specified size suggestion 절 (정확 스칼라 보유 definite item 만 `min(specified, content)`, `FloorSource::SpecifiedSizeMin`) + column definite 컨테이너 자식 extent writer + 가상화 collection `contentMinHeight` 공급 (enrich, 행 수 × stride, JSON 경계 · binaryProtocol 비등재 주석). G1 은 `rendererMap` 실렌더 DOM 24 행 ≤1px — 착수 시 RED 2 의 원인은 Canvas 만의 implicit 주입 (Table `minHeight:402` → catalog 40 · GridList `overflow:hidden` → 없음) 이라 제거. 전제 재정정 3회 (Table 자식 2 · 기본 격차 Table+GridList · 우선순위 C→A). 기준선 갱신: DC-6 visible/clip·GridList raw 80→164 · ratchet 19→18 · Table minHeight 40px. G3 frame A/B 회귀 신호 없음 · 노드 210 불변. Live: frame 80 안 GridList 80→164 · Table 402→80. **이연**: row definite 컨테이너 writer (ADR-188 2N→4N 사용자 판정).

#### [205](../completed/205-text-visual-axis-computed-seam.md) — 텍스트 시각 축 computed 단일 seam — letterSpacing 결선

- **상태**: Implemented
- **완료일**: 2026-09-05
- **비고**: Styles 패널 letter-spacing 이 Preview 에만 반영되던 D3 대칭 위반을 해소. seam `resolveTextRenderStyle`(인라인 → computed → 초기값) 하나가 텍스트 축 해소를 소유하고 소비자 3곳(폭 leg 리팩터 · wrap/height leg 결선 · Skia ADR-057 블록)이 그것만 읽는다. Phase 0 격차표를 코드에서 생성(속성 22개 = 상속 16 ∪ ADR-057 블록 14) → wrap leg·Skia 인라인 양쪽 미도달 3개(letterSpacing·fontStyle·textTransform) 확증 → Phase 1 범위 letterSpacing 확정. G4 대칭 게이트는 집합 대조(생성기 `--check`)와 **값 수준 도달 검사** 2축 — 도달을 배선 방식으로 재면 seam 으로 옮기는 순간 가짜 결손이 나기 때문(실측). live: 인라인 ls 2px 의 Skia node letterSpacing=2 + 줄바꿈이 Chrome DOM 오라클과 일치, 대조군 ls 0 도 일치, **부모 상속은 예상대로 불일치(R7 → 조건부 Phase 5 입력)**. G2 텍스트당 +2.0µs · seam 48ns, G3 visual-parity 98 PASS(신규 자간 fixture 는 Phase 1 원복 시 L1:fail), G5 회귀 0(builder 5,340). Phase 4(fontSize 21곳 수렴)·Phase 5(Skia cascade) 는 조건부 후속

#### [203](../completed/203-selection-fanout-layer-tree-virtualized-rows.md) — 선택 변경 fan-out 제거 — Navigator 트리·Properties 행 단위 구독

- **상태**: Implemented — 2026-09-06
- **완료일**: LayerTree 한정 RAC Virtualizer+ListLayout 창 렌더와 Properties id/type·field scalar 구독. G1 60/600 paired 3회 select p50 16.4–16.6ms, RAF p95/p99 16.7–16.8ms, longtask 0. G4 persistent 5k headless p50 16.0/16.2/16.2ms, headed 8.2ms, 실제 Canvas pointer `perf-seed-1` 선택 일치. G6 Phase 4 완료. p95·할당 tail은 잔존으로 기록. Live Exercise: Chrome 키보드/DnD/숨김복원 + headed pointer + Properties 5k 편집. design breakdown `design/203-selection-fanout-layer-tree-virtualized-rows-breakdown.md`

#### [206](../completed/206-engine-stretched-definite-propagation-grid-implicit-tracks.md) — 엔진 늘어난 크기 definite 전파 + grid 암묵 트랙 준수

- **상태**: Implemented — 2026-09-07
- **완료일**: Taffy 0.10→0.14 upstream 대조 (`docs/explanation/research/TAFFY_UPSTREAM_DELTA_2026-09.md`, Chrome 실측 24 케이스 중 19 어긋남) 의 B 묶음. ① stretch 된 flex item · grid area · aspect 파생 높이가 손자 `%` 의 base 가 되지 않음 (Chrome 100 vs 엔진 0, Taffy #1003·#1123·#965 — ledger §백분율 "`explicit_h > 0` 하나" 를 flexbox §9.8 · grid §6.6 으로 확장) ② grid 명시 배치가 explicit grid 초과 시 행 10001 로 텔레포트 (10,000 가드 → 암묵 트랙 성장 + Chrome 동일 clamp) ④ 정폭 grid 의 암묵 열 100px 폴백 · `grid-auto-columns` 목록 무시 · auto 축 `repeat()` 접힘. 대안 A (엔진 definite 채널 + 암묵 트랙) 채택, B (TS 보정 — ADR-164 재침식 금지 위반) · C (over-span 자르기 — 대칭 미해결) · D (Taffy 재도입 — ADR-916 반전) 기각. 잔존 HIGH 0, Gate G0~~G5. A 묶음 (③ abs clamp · ⑤ leaf aspect) 은 `0b1cecb4a` 로 선행 완료. C 묶음 (⑥ 파서 · ⑦ 정렬 키워드 · ⑧ flow-root/align-content) 은 사용자 결정으로 scope 밖. design breakdown `design/206-engine-stretched-definite-propagation-grid-implicit-tracks-breakdown.md`. **진행**: 리뷰 round 1 승인 (2026-09-07) · Phase 0 G0 통과 (④ 잠복 · N 0/M 269 · bench baseline) · **Phase 1 완료** (definite 채널 — `percentSize` §ADR-206 21 · K Δ40→0 · bench +1.5 %) · **Phase 3 종결 (2026-09-07)** — `perf:baseline frame` lane 600 요소 재측정 + Implemented 승격. Phase 0~~3 / G0~G5 당일 종결
- **비고**: **P1** · **Phase 2 완료 (2026-09-07)** — grid 암묵 트랙 ②④ (`gridImplicitTracks` 30/30 · 원복 RED A/B/C · parity 1,193 · bench baseline 동일 · live (b)(c)). 잔여 Phase 3: `perf:baseline frame` · Implemented 승격

#### [194](../completed/194-chart-component-headless-geometry.md) — 차트 컴포넌트 — headless 기하 SSOT + Skia/DOM 대칭 consumer

- **상태**: Implemented — 2026-09-08
- **완료일**: 신규 런타임 의존 0. `packages/specs/src/chart/` 순수 기하 함수가 SSOT 이고 DOM `<svg>` / Skia `chart_scene` 두 consumer 가 좌표를 복사만 한다 (path `d` byte 동일이 게이트). `PathShape` 신설(Shape 13번째) · `ComponentRule.chart` 채널 신설(`--chart-series-N` emit) · publish registry 커버리지 oracle 신설. live 11/11 이 단위 테스트가 못 본 결함 3건 적발. 번들 gz builder +6.71KB · publish +5.90KB, 200행×4시리즈 frame p95 Δ +0.2ms. **후속 확장 2026-09-08** (shadcn 대조 — 누적·보간 3종·점·값 레이블·범주별 색·도넛·다중 링·툴팁, 커밋 5): 대칭 게이트 28→64, 기하 단위 43→106, live 20/20. 잔여 radar/radial 은 ADR-207

#### [207](../completed/207-polar-chart-radar-radial.md) — 극좌표 차트 — radar · radial (ADR-194 기하 SSOT 의 극좌표 확장)

- **상태**: Implemented — 2026-09-08
- **완료일**: shadcn charts 7 범주의 마지막 미반영 2종. `AxisScene.grid` 를 `Array<LineMark \
- **비고**: PathMark>`로 **가산 확장**해 동심 다각형·원 격자를 담고,`polar.ts`(각도·반지름 스케일, 12시=0 시계) 신설로 pie 의 지역 `polar()`를 공용 계층으로 올렸다. radar = 범주가 각도·값이 반지름(닫힌 다각형, 결측은 중심으로 접음 — line/area 의 끊기와 갈리는 규약), radial = 범주가 링·값이 각도(트랙 호 + 값 호 2겹, 누적은`stackBands`를 각도 축에). 유니온 확장은 컴파일 신호를 안 남기므로(F15)`chartType`exhaustive switch 를 방어선으로 신설(R7, 집행 게이트 =`pnpm -F @composition/specs build`). 대칭 게이트 64→84 · 기하 단위 106→160 · live 17/17 · 번들 gz builder +2.40KB / publish +2.11KB · frame p95 Δ radar −0.2ms / radial +0.3ms (drift ±0.2ms). live 1차가 잡은 결함 1건 = radial 트랙이 선으로만 그려짐 → `PathMark.fillRole` 신설. **ADR-194 후속 확장이 문서 로드 경로(`renderChart`)를 빠뜨린 것도 같이 수리**

---

## 3. 과거 진행 목표 · 우선순위 근거 (2026-04-06 기준)

당시 세운 P1~P5 계획이다. 대부분 그 뒤 종결됐고, 현행 실행 순서는 대시보드의
`### 권장 착수 순서` 가 정본이다.

## 다음 진행 목표 (2026-04-06 기준)

#### - — ADR-050

- **내용**: Container Overflow 프로퍼티 — 해칭 패턴 + clipChildren (2026-04-03)
- **규모**: 소
- **상태**: **완료**

#### - — ADR-052

- **내용**: S2 Props API 정합성 — 이름 변경 4건, formatOptions 통합, showValue 제거 (2026-04-05)
- **규모**: 중
- **상태**: **완료**

#### - — ADR-053

- **내용**: S2 Props 커버리지 확장 — size XL 17개, contextualHelp, staticColor auto (2026-04-05)
- **규모**: 중
- **상태**: **완료**

#### - — ADR-055

- **내용**: 이벤트 레지스트리 SSOT — EVENT_REGISTRY 정본 도입, 수동 정의 제거 (2026-04-06)
- **규모**: 중
- **상태**: **완료**

#### - — -

- **내용**: 이벤트 패널 등록 누락 보강 — TextArea 등록, onChangeEnd/onExpandedChange/onRemove, form Props (2026-04-06)
- **규모**: 소
- **상태**: **완료**

#### - — -

- **내용**: 컴포넌트 프로퍼티 전수조사 — 65+ spec RSP 정합성 감사, 과잉 props 제거, 브라우저 props sections 제거
- **규모**: 대
- **상태**: **완료**

#### - — ADR-057

- **내용**: Text Shape Feature Parity 이식 — 13개 feature `specShapeConverter` 이식 (2026-04-10)
- **규모**: 중
- **상태**: **완료**

#### - — ADR-058

- **내용**: TEXT_TAGS 예외 경로 해체 — 9/9 text 컴포넌트 Skia 경로 통일 (2026-04-11)
- **규모**: 중
- **상태**: **완료**

#### - — ADR-060

- **내용**: Form Control Indicator 스키마 확장 — 6개 매직 테이블 해체 (2026-04-13)
- **규모**: 중
- **상태**: **완료**

#### - — ADR-061

- **내용**: Focus Ring 토큰화 — 53개 spec TokenRef 전환 (2026-04-13)
- **규모**: 중
- **상태**: **완료**

#### - — ADR-062

- **내용**: Field Spec RSP 정합 — 11개 Field variant 제거 + 6개 isQuiet 보강 (2026-04-13)
- **규모**: 중
- **상태**: **완료**

#### - — ADR-064

- **내용**: ComponentSpec shapes API variant 제거 + self-lookup (2026-04-15)
- **규모**: 중
- **상태**: **완료**

#### - — ADR-065

- **내용**: Panel 컴포넌트 제거 — D2 위반 해소 (2026-04-15)
- **규모**: 중
- **상태**: **완료**

#### - — ADR-066

- **내용**: Tabs items SSOT 전환 — RAC Collection Items 패턴 정합 (2026-04-15)
- **규모**: 중
- **상태**: **완료**

#### - — ADR-067

- **내용**: Style Panel Skia-native Read Path — Jotai 제거 (2026-04-15)
- **규모**: 대
- **상태**: **완료**

#### - — ADR-068

- **내용**: Menu items SSOT + MenuItem Spec 신설 — Skia 0-height 구조적 해결 (2026-04-17)
- **규모**: 대
- **상태**: **완료**

#### - — ADR-069

- **내용**: 입력·프레임 Violation 완화 — longtask p95 dev 645ms → prod 88ms (2026-04-17)
- **규모**: 중
- **상태**: **완료**

#### - — ADR-070

- **내용**: MenuItem CSS 색상 SSOT — StateEffect hover/disabled 색상 emit 인프라 (2026-04-17)
- **규모**: 중
- **상태**: **완료**

#### - — ADR-059

- **내용**: Composite Field CSS SSOT 확립 — skipCSSGeneration 55개→9개 (2026-04-15)
- **규모**: 대
- **상태**: **완료**

#### 1 — ADR-048

- **내용**: Props Propagation 잔여 — CSS/Preview 경로 통합 + labelPosition 전파 규칙 추가
- **규모**: 중

#### - — ADR-042

- **내용**: Spec Container Dimension Injection — Tier 1 100% + Tier 2/3 본문 ROI 보류 (2026-05-13)
- **규모**: 소
- **상태**: **Implemented (타협)**

#### - — ADR-131

- **내용**: events/data/actions 일급 컴포넌트 루트 컬렉션 — Phase 0-8 전수 완결 (2026-05-13)
- **규모**: 대
- **상태**: **완료**

#### - — ADR-038

- **내용**: Figma 디자인 임포트 — 사용자 결정 "현재 불필요 + ADR 설계 규칙 부정합" (2026-05-13)
- **규모**: -
- **상태**: **Deprecated**

#### - — ADR-032

- **내용**: Events Platform 재설계 — events/actions schema → ADR-131 / UI 표면 → ADR-133 (2026-05-13)
- **규모**: -
- **상태**: **Deprecated**

#### - — ADR-034

- **내용**: Events Panel Renovation — Panel UX → ADR-133 D1/D2 / 7 섹션 IA → ADR-134 (2026-05-13)
- **규모**: -
- **상태**: **Deprecated**

#### - — ADR-010

- **내용**: Events Panel Smart Recommendations — P0/P1 land → ADR-133 D5 흡수, P1.5/P2 → ADR-134 (2026-05-13)
- **규모**: -
- **상태**: **Deprecated**

#### - — ADR-011

- **내용**: AI Assistant 설계 (Tool Calling) — Phase A1~A4 land → ADR-134 Phase 2/3/8 점진 전환 (2026-05-13)
- **규모**: -
- **상태**: **Deprecated**

#### - — ADR-054

- **내용**: 로컬 LLM 아키텍처 (Ollama → node-llama-cpp) — Provider base + Hard Constraints + Gates → ADR-134 흡수 (2026-05-13)
- **규모**: -
- **상태**: **Deprecated**

#### 2 — ADR-134

- **내용**: AI Assistant 차세대 아키텍처 — LLM 인프라 + 도구/UI 통합 (ADR-011 + ADR-054 통합, 설계 문서 단계 — 2026-08-18 에이전트 중심 BYOK + 외부 에이전트 노선 개정)
- **규모**: 대
- **상태**: **Proposed**

#### 2 — ADR-133

- **내용**: EventsPanel UX 단순화 (1년차 신입 baseline) + canonical events/actions 단일화 + ActionsPanel 흡수 + RAC convention 정합
- **규모**: 대
- **상태**: **Deprecated**

#### 3 — ADR-013

- **내용**: Quick Connect 데이터 바인딩 — 1클릭 Collection 연결 자동화 (ADR-133 선행)
- **규모**: 대

#### - — ADR-138

- **내용**: 컴포넌트 패널 복합 컴포넌트 reusable origin-instance 부착 — Tabs/Card dynamic 검증 + 진입점/fork UX, Phase 0-3 완결 (2026-05-18)
- **규모**: 중
- **상태**: **완료**

> 완료된 이전 목표는 변경 이력 참조
>
> **2026-04-08 우선순위 재산정**: ADR-051(Pretext 텍스트 측정) ADR-900으로 Superseded — 항목 제거. ADR-038을 3순위로 재번호 부여.
>
> **2026-05-13 재산정**: ADR-131 / ADR-042 Implemented 승격, 4 ADR Deprecated (010 / 032 / 034 / 038), ADR-133 신규 제안 (EventsPanel UX 단순화 base). 이전 P3 우선순위 "ADR-032 → ADR-034 → ADR-013" 체인이 "ADR-133 → ADR-013 + ADR-134 응용 (미제안)" 로 재구성됨.
>
> **2026-05-13 (본 turn) 재산정**: ADR-134 신규 제안 (AI Assistant 차세대 아키텍처 — LLM 인프라 + 도구/UI 통합, plan-only land) + ADR-011 / ADR-054 Deprecated. 이전 P5 ADR-011 A5 (CanvasKit 스키마 변환 / 멀티모달 / 인스턴스 도구) 영역 → ADR-137+ 응용 ADR 이관. 이전 P2 ADR-054 Proposed → ADR-134 base 영역 흡수. ADR-134 Phase 0-9 실행 작업은 사용자 plan review 후 단계.

---

## 우선순위 근거

### P1: 완료

- ~~ADR-014 Fonts~~, ~~ADR-023 Variant Props~~, ~~ADR-017/018 CSS~~, ~~ADR-022 S2 토큰~~, ~~ADR-025 Named Color~~, ~~ADR-028/029 CSS 정리~~ 모두 완료

### P2: Workspace Runtime (ADR-035 + ADR-037 + ADR-039 + ADR-040)

- ~~**ADR-027**: Canvas Inline Text Editing — Phase A+B+C 완료~~
- ~~**ADR-019**: Icon 시스템 — Phase A+B+C+D 완료 (C2 simple element 확인, C4+C5 Spec 연동)~~
- ~~**ADR-030**: React Spectrum S2 전용 컴포넌트 마이그레이션~~ — Phase 0~4 전체 완료 (22개 컴포넌트, 23 Property Editor, metadata 통합)
- ~~**ADR-031**: Card S2 마이그레이션~~ — Phase 1~3 완료 (Variant 통일 + CardPreview/Footer + cardType 변형)
- ~~**ADR-035**: Workspace Canvas Runtime 리팩토링~~ — 2026-03-13 Phase 0~8 완료
- ~~**ADR-037**: Workspace Scene Runtime 재구성~~ — 2026-03-13 구현 완료. `SceneSnapshot`, `SelectionModel`, `PointerSession`, renderer input contract, `canvasSync` split 반영
- ~~**ADR-039**: Multi-page Canvas Page-Scoped Rendering~~ — 2026-03-13 Phase 0~6 완료. visible page 중심 Pixi/Skia 렌더링, document/page snapshot 분리, page-scoped invalidation 반영
- ~~**ADR-040**: Visible Page + Delta Runtime~~ — 2026-03-14 Phase 0~6 완료. snapshot recovery 분리, atomic activation, delta-first store/preview 계약 정착

### P2: Property Editor 체인 (ADR-041 → ADR-048 → ADR-045 → ADR-046) — 전체 완료

**핵심 의존 체인** (전체 완료):

```
ADR-041 (Spec-Driven Property Editor, ✅ 완료 — Spec 97개, Generic 71 + Hybrid 2 = 73/97 자동화)
  → ADR-048 (선언적 Props Propagation, ✅ 완료 — 26개 Spec, WebGL+Skia+Factory 3경로)
    → ADR-045 (Property Editor 정합성 정렬, ✅ ADR-046에 통합)
ADR-046 (S2 계약 확장, ✅ 완료)
```

- ~~**ADR-041**~~: Phase 0~4 전체 완료. **97개 Spec 등록, 71 Generic + 2 Hybrid, 25 Custom**. S2 섹션 재분류(Content/Appearance/State/Locale). PropertySizeToggle non-indicator 모드 전환
- ~~**ADR-048**~~: Phase 0~5 완료. PropagationSpec 엔진 + Registry. 26개 컴포넌트 전파 규칙. **잔여: CSS/Preview 경로 미구현, labelPosition 전파 미구현**
- ~~**ADR-045**~~: ADR-046에 통합 완료 (2026-03-29)
- ~~**ADR-046**~~: Form/ColorField/Tabs + overlay props E2E 완료 (2026-03-29)

### P2: Drag & Drop 체인 (ADR-043 → ADR-049) — 전체 완료

- ~~**ADR-043**~~: Phase 0~6 전체 완료 (2026-03-30). drag lifecycle, drop target resolver, drop indicator, reorder commit, Escape cancel
- ~~**ADR-049**~~: Phase A~D 완료 (2026-04-01). deferred commit, spring 보간(0.15 lerp), cross-container reparenting, getSceneBounds 좌표계 통일

### P3: ADR-048 잔여 + ADR-133 → ADR-013 + ADR-134 응용 (2026-05-13 재구성)

- ~~**ADR-036**: Spec-First Single Source~~ — 2026-03-16 완료
- ~~**ADR-024**: CSS 변수명 S2 체계 전환~~ — Superseded
- ~~**ADR-043**: Selection Drag Alignment~~ — 2026-03-30 완료
- ~~**ADR-050**: Container Overflow~~ — 2026-04-03 완료
- ~~**ADR-052/053**: S2 Props API 정합성 + 커버리지~~ — 2026-04-05 완료
- ~~**ADR-055**: 이벤트 레지스트리 SSOT~~ — 2026-04-06 완료
- ~~**ADR-051**: Pretext 텍스트 측정 통합~~ — 2026-04-08 Superseded by ADR-900
- ~~**ADR-042**: Spec Container Dimension Injection~~ — 2026-05-13 Implemented (타협) — Tier 1 100% land + Tier 2/3 본문 ROI 보류 결정 유지
- ~~**ADR-131**: events/data/actions 일급 컴포넌트 루트 컬렉션~~ — 2026-05-13 Implemented (Phase 0-8 전수 완결)
- ~~**ADR-038**: Figma 디자인 임포트~~ — 2026-05-13 Deprecated (사용자 결정 "현재 불필요 + ADR 설계 규칙 부정합 → 재설계")
- ~~**ADR-032**: Events Platform 재설계 v2~~ — 2026-05-13 Deprecated (events/actions schema → ADR-131 / UI 표면 → ADR-133 / Capability/Recipe/Effect/BindingRef/Condition DSL → ADR-134)
- ~~**ADR-034**: Events Panel Renovation~~ — 2026-05-13 Deprecated (Panel UX → ADR-133 D1/D2 / 7 섹션 IA → ADR-134)
- ~~**ADR-010**: Events Panel Smart Recommendations~~ — 2026-05-13 Deprecated (P0/P1 land → ADR-133 D5 / P1.5/P2 → ADR-134)
- **ADR-048 잔여**: CSS/Preview 경로 propagation 통합 + labelPosition 전파 규칙 — 렌더링 정합성 직결

**Events 의존 체인 (2026-05-13 재구성)**:

```
ADR-131 (events/actions root collection schema, Implemented)
  → ADR-133 (EventsPanel UX 단순화 + canonical UI 단일화, Proposed)
    → ADR-013 (Quick Connect 데이터 바인딩, Proposed)
  ↘
    → ADR-134 응용 (Capability/Recipe/Effect Registry + Condition DSL 완전 AST + IA 7 섹션 + ADR-010 P1.5/P2 + Property Editor 이벤트 설정 제거, 미제안)
```

1. ~~**ADR-131**: events/actions root collection schema + adapter + store + bridge + Inspector UI~~ — Implemented 2026-05-13
2. **ADR-133**: EventsPanel UX 단순화 (1년차 신입 baseline) + canonical events/actions 단일화 + ActionsPanel 흡수 + RAC convention 정합. RAC/RSC 벤치마크 evidence + 5 사용자 explicit confirm. Phase 0-7 + Gate G1-G7 + Risk R1-R11. 사용자 plan review 후 실행
3. **ADR-013**: 이벤트 플랫폼 + 패널 UI 위에 Collection 데이터 바인딩 자동화 — ADR-133 후행
4. **ADR-134 응용 (미제안)**: Capability/Recipe/Effect Registry / BindingRef AST / Condition DSL 완전 AST / IA 7 섹션 renovation / ADR-010 P1.5/P2 / Property Editor 이벤트 설정 제거 (108 에디터) — 별 ADR 제안 시 framing checkpoint 4 질문 + scope 분류 검증 의무

**P3 실행 시 병행되는 Property Editor 구조 변경**:

- ~~**Child Item Management 제거 (10개 에디터)**~~: ✅ ADR-041에서 `children-manager` Spec 필드로 전환 완료 (ComboBox, Select, ListBox, GridList, TagGroup, Tree, Breadcrumbs)
- **이벤트 설정 제거 (108개 에디터)**: ADR-134 응용 영역 (ADR-034 partial supersede)

### P4: ADR-009 잔여 + ADR-044

- **ADR-009**: SharedArrayBuffer + OffscreenCanvas Worker 잔여 (대부분 성능 이미 확보)
- ~~**ADR-020**: Design Kit 패널~~ — **2026-04-27 ADR-115 로 Superseded** (제거 결정)
- ~~**ADR-026 잔여**: 자동 CSS 재매핑, 다중 선택, Box Model 다이어그램~~ — **2026-05-13 Implemented (타협)** — 보류 3건 + 단위 테스트 1건 이행 안 함 결정, completed/ 이동
- ~~**ADR-044**: 프로젝트 리네이밍 composition → composition~~ — 2026-04-07 완료

### P5: 부가 기능 백로그 (ADR-015 Deprecated / ADR-016 → ADR-192 이관 / ADR-011 A5 → ADR-134 / ADR-137+ 이관)

- **근거**: 핵심 기능 완료, 부가 기능/장기 계획
- ~~**ADR-010**: EventsPanel P1.5 UX 폴리싱 + P2 AI 이벤트 생성~~ — 2026-05-13 Deprecated (P1.5/P2 영역 ADR-134 응용 이관)
- ~~**ADR-011 A5**: 캔버스 통합 (CanvasKit 스키마 변환, 멀티모달, 인스턴스/변수 도구)~~ — 2026-05-13 Deprecated (ADR-011 자체 폐기). Phase A1~A4 land 산출물은 ADR-134 Phase 2/3/8 에서 점진 전환, Phase A5 잔여 영역은 **ADR-137+ 응용 ADR 이관** (미제안, design breakdown §1 scope 경계 참조)
- ~~**ADR-054**: 로컬 LLM 아키텍처 (Ollama → node-llama-cpp)~~ — 2026-05-13 Deprecated (ADR-054 → ADR-134 통합 흡수). Provider 추상화 base + Hard Constraints 7개 + Gates G1-G6 모두 ADR-134 안 Phase 1/2/5/7/9 + Gates G1-G7 로 정합 갱신
- ~~**ADR-015**: Sitemap 계층 시각화~~ — **2026-09-07 Deprecated** (의도적 미착수). IA는 Navigator `PageTree`, `addPage` 방향은 별도 수리. hierarchy 엣지 미구현 확정
- ~~**ADR-016**: Photoshop UI/UX (Action Bar, Context Menu, Floating Panel)~~ — **2026-08-26 Superseded** (182/922/186/180/128 반영·소멸). Action Bar 만 ADR-192 로 재설계

---

---

## 4. 변경 이력 (구 `## 변경 이력`)

## 변경 이력

> **2026-09-07 — ADR-198 Partial · Phase 6 보류 → `completed/` 이동 (사용자 결정)**: 게이트 본래 가치 (두 leg 맞대기 · pre-push · 결함 4건 · ADR-205 재사용) 는 가동 중이라 7 가족 matrix 확장은 하지 않는다. 재판정 실측: CI smoke 가 Linux runner 에서 0/N (성공 run 은 전부 scope 밖 skip · 본문 08-31 "관측 못 함" 기록은 stale), deploy 는 09-05 ADR-205 drift step 가드 부재로 09-04 이후 전부 실패 (배포 비용 0 — publish 보류). 잔여 ratchet 9 region 의 성격 (disabled Button 채우기 = ADR-908 계열 · SVG 래스터 미조사 · 텍스트 AA 예산) 을 Status 에 고정. 부분 완료 4→**5** / 미구현 11→**10**.

> **2026-09-07 — ADR-015 Deprecated (의도적 미착수)**: hierarchy 워크플로우 엣지 P1은 구현하지 않고 `completed/` 로 이동. 페이지 IA는 Navigator `PageTree`가 담당, `addPage` 방향은 별도 수리로 종료. 재개 시 본문 경로 미승계. 완료 216→**217** / 미구현 12→**11** / 합계 232.

> **2026-08-27 — ADR-194 Accepted (review-adr round 1)**: 순환 의존 (기하 모듈 shared→specs 이동) HIGH 1 · primitive ctx rows 채널/PathShape bbox MED 2 · size layout 등재/라인 인용 LOW 2 — 전부 같은 round 에 반영. `docs/adr/reviews/194.md`.

> **2026-08-27 — ADR-194 Proposed (차트 컴포넌트)**: 컴포넌트 패널에 chart 부재 → 외부 라이브러리 리서치 (Adobe React Spectrum Charts / Vega / Recharts·visx·Nivo / ECharts·Chart.js / Observable Plot) 비교. RSC "커스터마이징 불가" 전제는 정정 (`colors`/`config`/`renderer` 노출) 하되 peerDep RSP v3 + vega 로 600KB+ 라 채택 불가. Skia 쪽 병목 (Shape 유니온에 임의 path 없음) 을 `PathShape` additive 신설로 열고, 기하는 `packages/shared/src/chart/` 순수 함수 (의존 0) 가 SSOT — DOM SVG 와 Skia 가 같은 path 문자열을 소비해 parity 를 byte-identical 단위 테스트로 검증. Proposed 11→**12** / 합계 215→**216**.

> **2026-08-26 — ADR-016 / ADR-921 전제 재정렬**: 016 은 §0 표로 P0 Context Menu(ADR-182)·P1 Floating Panel(ADR-922/186) 반영 완료, Comments/Presence(ADR-128)·PixiJS(ADR-900) 전제 소멸을 고정하고 잔여를 Action Bar·History UI 재실측·WCAG 로 축소(AI Variations 는 ADR-134 후속 판정). 921 은 08-17 기준선이 ADR-187~190 으로 낡았음을 Status 에 기록하고 breakdown §1-2 선행 결정 표에 4건 추가 — Phase 0 착수 시 기준선 재freeze.

> **2026-08-26 — ADR-016 Superseded 종결**: §0 재정렬 직후 잔여 3건을 코드 재실측 — History UI 는 ADR-180 으로 이미 완료(아이콘 12종·`data-future` 흐림·점프, Skeleton 은 disabled 패턴 대체), `canvasActions.ts` 는 9종, `SHORTCUT_DEFINITIONS` 는 69개(원문 "85+" stale). 실질 잔여가 Action Bar 1건뿐이라 사용자 결정으로 016 을 Superseded 로 닫고 `completed/` 이동. Action Bar 는 Photoshop Web·Figma 리서치(`docs/explanation/research/ACTION_BAR_BENCHMARK.md`) 후 ADR-192 로 재설계, WCAG 감사는 ADR-191 후속. → 같은 날 ADR-192 Proposed (리서치 문서 + 본문 + breakdown, fork lock-in §1 + 사용자 결정 기록).

> **2026-08-27 — ADR-192 Implemented**: Contextual Action Bar Phase 0~4 당일 완결 (`88f211a94`→`43f9f0eb4` + Phase 4). live 에서 드러난 182 결함(단일 선택 복제 no-op) 은 `af7303a0f` 로 함께 수정. `completed/` 이동, 미구현 표 → 완료 표.

> **2026-08-26 — ADR-157 / ADR-171 Implemented 승격**: 157 은 Phase 5 live(샘플 10행+hatch, 행 스타일 Skia↔DOM 대칭) 로 종결하되 G1 Preview 대조는 ADR-152 격차 7 선행 후 재확인하는 residual 로 기록. 171 은 Phase 6 3단계 판정(Heading/Description `display:block` = DUP → 카드 origin 인라인 제거) + G5 live 로 종결. 둘 다 `completed/` 이동.

> **2026-08-26 — ADR 폴더·대시보드 정리**: Implemented 상태로 루트에 남아 있던 ADR-176/182/189 를 `completed/` 로 이동하고 design breakdown·reviews·ADR-177/181 의 상대 링크를 갱신했다. "미구현 / 진행" 표에 남아 있던 Implemented 행 14건(158·176·177·178·179·180·182·183·184·185·186·188·190·922)을 "완료" 표로 이관 — 미구현 표는 실제 미구현 13건(013·015·016·117·134·150·152·157·162·171·910·911·921)만 남는다.

> **2026-08-24 — ADR-182 컨텍스트 메뉴 후속 보정**: RAC `Popover`의 modal underlay가 `#root`를 inert로 만들어 열린 메뉴가 다른 대상의 우클릭을 무시하던 문제를 `isNonModal` + 활성 요청 한정 바깥 `pointerdown` 닫기 + 메뉴 포커스 복원으로 수정. 캔버스→캔버스/LayerTree 메뉴 교체, 바깥 클릭·Escape 닫힘을 Chrome에서 확인했으며 관련 테스트 8개 파일 / 43개 테스트, type-check, preflight PASS.

#### 2026-07-19 — **ADR-149 Proposed→Accepted 승격** — reviews/149.md round 3: 구조 7/7 PASS + 핵심 코드 정합 4/4 VERIFIED(eventHandlers legacy props.events / canonicalDocumentStore history 미통합 / migrateRootCollectionToLegacy 미구현 / workflowEdges live 소비자) + round 1(3건)·round 2(3건) 이슈 전건 fixed 재확인 + 2026-07-14 이후 drift 0. Accepted-in-root 이라 현황 카운트 불변.

#### 2026-07-19 — **ADR-150 Phase A1 Implemented + 현황 카운트 정정** — ADR-150 전체 Accepted 유지, Phase A1(Skia hover/pressed/focusVisible 상태 threading)만 Implemented(A2/A3 미착수). 현황 요약 완료 164→165 / 합계 179→180 정정 — 029 번호 이중 body(269/270 별도 행) off-by-one 교정: completed 172−부속5=167 body, 완료 155(완료표)+10(Superseded/Deprecated)=165.

#### 2026-07-17 — **완료 ADR 정리 + 대시보드 정합화** — `docs/adr/` 전수 실측(파일 183 = completed 169 + 루트 14) 대조. 표 누락 5건 정정: 915(Implemented 인데 미구현 표 잔존 → 완료 이동) + 029/080/081/082 완료 표 신규 등재. 현황 요약 완료 157→162 / 미구현 14→13 / 합계 174→178. 링크 무결성 0 broken. 오배치 0건. 부속 문서 5건(023-audit / 035·037·039·040-baseline)은 ADR 카운트 제외로 명문화.

#### 2026-07-03 — **ADR-916 신규 (Proposed)** — 자체 단일 Rust 엔진 통합. 외부 라이브러리 래핑(Taffy) 제거 + JS 렌더 파이프라인(scene/style/tree/commands/text) Rust 이관을 단계적(Phase 0 flag Quick Win → Phase 1 Taffy 제거 → Phase 2 5 모듈 이관) 게이트 기반으로 진행. WASM 경계 횡단 5회→2회 목표. Skia(CanvasKit) 유지. design breakdown 동시 생성.

#### 2026-05-01 — **ADR-116 Phase 5 G7 preflight 착수 + 관련 문서 동기화** — `CanonicalDocumentActions.updateNodeExtension(nodeId, patch)` + canonical store `x-composition.events/actions/dataBinding/editor` write surface 추가. `updateNodeProps` props 금지 key 방어와 분리해 합법 저장 위치를 `x-composition` 으로 고정했고, function callback / Symbol / non-JSON runtime object / circular payload 는 dev warn + skip. ADR 본문, breakdown, changelog, README 상태 row 를 현재 작업 기준으로 동기화. G5 raw exact gate 는 `45` 로 유지되어 정식 Phase 5 G6/G7 gate 는 blocked. 검증: canonical/adapters vitest 8 files / 125 tests PASS + `pnpm run codex:preflight` PASS.

#### 2026-03-03 — 최초 작성 — 13개 ADR 전수 분석, 우선순위 결정

#### 2026-03-03 — ADR-011 추가 — AI_ASSISTANT_DESIGN.md → adr/011-ai-assistant-design.md 이동

#### 2026-03-03 — ADR-008 추가 — LAYOUT_ENGINE.md → adr/008-layout-engine.md 이동

#### 2026-03-03 — 코드 대조 검증 — ADR-009~016 전수 검증, ADR-012 Proposed→Partial 승격, ADR-009 Phase 3 Binary Protocol 부분 구현 확인, ADR-011 A5a 부분 완료 확인

#### 2026-03-03 — Risk-First ADR 템플릿 추가 — Alternatives→Risk→Decision→Gates 순서 필수화

#### 2026-03-04 — ADR-012 P1-2/P2-3 구현 완료 확인 — 코드 대조 결과 이미 구현됨 확인, 67%→80% 갱신. 잔여: P3 장기 최적화 3건

#### 2026-03-04 — ADR-014 Phase C2 완료 — Font Manager Panel + PropertyListItem 재사용 컴포넌트 + OS/2 메타데이터 추출. 우선순위 근거 갱신

#### 2026-03-04 — ADR-017 추가 — Input CSS Override SSOT 정리 (CSS Custom Properties SSOT + 셀렉터 정규화 + Dead Code 제거)

#### 2026-03-04 — ADR-017 재작성 — M3 제거 + Tailwind 통합 방향으로 전면 개정. ADR-009 P3→P4 조정, ADR-017 P3 신설. 로드맵에 Phase 1~2 추가

#### 2026-03-04 — ADR-018 추가 — 컴포넌트 CSS 구조 재작성 (react-aria-starter 패턴 기반, utilities.css 3대 유틸리티 도입, 15,652→~6,000줄 목표). P3에 017+018 통합

#### 2026-03-04 — ADR-017/018 갭 분석 12건 반영 — Gate 번호 수정, M3 실참조 64파일 정정, Publish 앱 영향 추가, Card.css 레거시 셀렉터 마이그레이션, AI Theme Generator 5파일 열거, :focus-visible 3파일 처리 추가, M3_COMPONENT_TEMPLATE.css 폐기 명시

#### 2026-03-04 — ADR-019 추가 — 아이콘 시스템 (Builder UI 아이콘 선택/변경/추가). Icon 독립 컴포넌트 + IconPicker UI + Preview/Publish 렌더링. 5 Phase (A~E), P2 우선순위

#### 2026-03-04 — ADR-017/018 코드베이스 재검증 — builder CSS M3 사용 7개→52개(총 107개) 정정, base.css Phase 1 대상 제외, Gate G0(자동화 dry-run) 추가 + Tier 4(builder 패널 45파일) 신설, Card.tsx data-variant 전달 확인됨

#### 2026-03-04 — ADR-017/018 최종 갭 해소 — ① Theme Studio 12파일 작업 경계 명시(ADR-017 단독 소유, ADR-018 제외 확인), ② builder-system.css 기존 버그 문서화(8토큰 누락: tertiary 6개 + error-hover/pressed 2개, Phase 2에서 자연 해소), ③ Phase 1+Tier 1 원자적 적용 필수 명시(G1 Gate 재정의)

#### 2026-03-04 — **ADR-017 Implemented** — M3 38개 토큰 제거, 107개 CSS 시맨틱 치환, Tint Color System 도입, Spec 전환, Theme Studio 확인. **ADR-018 Partial** — Phase 1 (utilities.css) + Button/Card 완료. 로드맵 갱신, 현황 요약 카운트 조정

#### 2026-03-04 — ADR-020 추가 — Design Kit 패널 분석 및 개선 (10개 문제점 식별, 3 Phase 로드맵, Kit v2 스키마 + Factory 통합 설계). P4 우선순위

#### 2026-03-04 — ADR-021 추가 — 테마 시스템 개편 (Tint + Tailwind 인라인 패널). 업계 리서치 (Webflow/Framer/Figma/Squarespace/shadcn), ThemeStudio 새 창 → 인라인 패널 전환, CSS 변수 네이티브 테마. P2 우선순위

#### 2026-03-04 — **ADR-018 Implemented** — Phase 2~5 전체 완료 (38파일 11,657→8,101줄, -30%). 로컬 CSS 변수 패턴 전환, 셀렉터 정규화(class→data-\*), M3 토큰 Spec/Builder/PerformanceDashboard/Group 전체 제거. ADR-018 완료→완료 섹션 이동, 로드맵/우선순위 갱신

#### 2026-03-04 — **ADR-017 Phase 3 패치** — SelectIcon Skia 색상 불일치 수정 (`field-background`→`surface-container`, `text-color`→`on-surface-variant`), `transparent` 토큰 추가 (ColorTokens+colors.ts+tokenResolver), specShapeConverter `colorValueToFloat32()` 안전 처리. Phase 3 실제 구현 내역으로 ADR 갱신

#### 2026-03-05 — **ADR-022 Accepted** — Phase 1~5 구현 완료 (M3→S2 토큰 전환, CSS↔Skia 불일치 해소, Label 색상 상속). 완료 섹션 이동. **ADR-023/024/025 Proposed** — S2 후속 3건: 컴포넌트 Variant Props 전환(P2), CSS 변수명 전환(P3), Named Color Palette 확장(P3). 현황 카운트 갱신 (완료 11, 미구현 9, 합계 25)

#### 2026-03-05 — **코드 대조 재검증 4건 반영** — ① ADR-009: Phase 3(Flat Render List), Phase 4(R-tree), Phase 5(Worker) 구현 확인 → 완료 범위 Phase 0~~2→Phase 0~~5 확대 ② ADR-012: P3-2(Viewport Culling) + P3-3(PersistentTaffyTree) 구현 확인 → 80%→93% ③ ADR-018: Phase 2~5 미착수 확인(utility className 미적용, CSS 13,383줄) → Implemented→Partial 정정, 완료→부분완료 이동 ④ ADR-021: Phase D 부분 완료 확인(ThemeStudio 삭제, themeStore 축소, /theme 라우트 제거). 현황 카운트 갱신 (완료 10, 부분 7)

#### 2026-03-05 — **ADR-021 Phase A+B+C 완료** — 인라인 ThemesPanel(Tint 10색+Mode+Tone+Radius), MiniThemePreview, CSS Preview iframe 동기화, Skia/WebGL 3경로 동시 반영, Dark Mode Skia 적용(resolveSkiaTheme+BodyLayer base 전환), localStorage 영속화, Publish/Export themeCSS 통합. 8건 패치(필드명 불일치, merge 로직, hex 직접 전송, inline CSS 변수, iframe timing, SET_DARK_MODE, specShapesToSkia theme 전달, Body 배경 전환). Proposed→Partial 이동, 현황 카운트 갱신 (부분완료 6, 미구현 8)

#### 2026-03-05 — **ADR-023 Partial** — Phase 1 완료: componentVariants.types.ts S2 전환, 30+ 컴포넌트 TSX variant/isEmphasized 변경, 렌더러 S2 props 반영, 5개 에디터(Button/Badge/Card/Meter/Link) S2 옵션 전환. Proposed→Partial 이동. 로드맵/우선순위 재정리 (P2: ADR-023 Ph2→ADR-026→ADR-013→ADR-019, P3: ADR-018+024+025)

#### 2026-03-05 — **ADR-023 Accepted** — Phase 2 완료: ToggleButton.spec.ts isEmphasized, Label.spec.ts 주석 S2 정리, NavigationComponents.ts Factory Pagination 버튼 S2 전환(variant: outline→secondary+fillStyle, default→accent). Partial→Accepted(완료) 이동. P2 우선순위 ADR-026→ADR-013→ADR-019으로 갱신

#### 2026-03-05 — **ADR-023 Phase 3 완료** — Button premium/genai variant 추가, ToggleButton S2 전환(variant 제거→isEmphasized/isQuiet boolean), ToggleButtonGroup default size S→M, Badge S2 named color 13종 추가(총 19 variants), Badge size padding S2 spacing 토큰 동기화, tokenResolver 13색 매핑, cssVariableReader S2 fallback 전환. ADR-025 Badge 부분 supersede 반영

#### 2026-03-06 — **ADR-027 Proposed** — Canvas Inline Text Editing (WebGL 위 텍스트 직접 편집). Pencil 앱 분석 기반, DOM Overlay + contenteditable 방식 채택. 4 Phase (A: MVP Text/Heading, B: 줌/팬/멀티페이지, C: Spec 컴포넌트 내부 텍스트, D: 리치 텍스트). P2 우선순위. 현황 카운트 갱신 (미구현 9, 합계 27)

#### 2026-03-06 — **전수 코드베이스 대조 검증 (5개 병렬 에이전트)** — ① ADR-010: EventsPanel.tsx + getRecommendedActions() 발견 → 미구현→부분완료 재승격 ② ADR-027: TextEditOverlay.tsx + useTextEdit.ts 구현 확인 → 미구현→부분완료 승격 ③ ADR-012 P3-1: dirtyElementIds 인프라 구현 확인 (핵심 DFS 최적화 미구현) → "미구현"→"부분 구현" 정정 ④ ADR-009: layoutWorker.ts는 레이아웃 전용 Worker, OffscreenCanvas 렌더링 Worker와 별도 확인 ⑤ ADR-011: G.3 시각 피드백 구현 확인 ⑥ ADR-018: Phase 2 Button만 완료(14%, 1/7), CSS 총 13,718줄 확인 ⑦ ADR-021: Phase D UnifiedThemeStore/Service 잔존 확인, Phase E 미구현 ⑧ ADR-019: Skia 렌더링 인프라(lucideIcons, renderIconPath) 존재 비고 추가 ⑨ ADR-020: 기존 DesignKitPanel/Store 완성 비고 추가. 현황 카운트 갱신 (부분완료 5→7, 미구현 11→9)

#### 2026-03-07 — **ADR-030 Proposed** — React Spectrum S2 전용 컴포넌트 WebGL 마이그레이션. React Aria 78개 구현 완료 후 S2 고유 22개 추가 (Avatar, ActionButton, RangeSlider, CardView 등). 4 Phase 점진 구현 (난이도+활용도 기반). P3 우선순위. 현황 카운트 갱신 (미구현 8→9, 합계 29→30)

#### 2026-03-08 — **전수 코드베이스 대조 검증 (4개 병렬 에이전트)** — ① ADR-018 Complete 확인 → 부분완료→완료 승격 ② ADR-025 Phase 1~3 구현 확인 (12색x24토큰+tokenResolver+Badge) → Proposed→Accepted 완료 승격 ③ ADR-027 Phase A+B 구현 확인 (TextEditOverlay+Quill+멀티페이지+subscribeBounds) → Proposed→Partial 승격 ④ ADR-028 Phase 0+1 완료 확인 → 부분완료→완료 승격 ⑤ ADR-029(CSS) Phase 1-3 완료 확인 → 부분완료→완료 승격 ⑥ ADR-029(text-edit) Phase 1-2 완료 확인 → Proposed→Accepted ⑦ ADR-006: ElementSprite.tsx COMPLEX_COMPONENT_TAGS 체크 누락(Phase 5 Known Issues) 확인 ⑧ ADR-010: 템플릿 18개 정합 확인. 현황 카운트 갱신 (완료 12→16, 부분완료 9→6, 미구현 9→8)

#### 2026-03-08 — **전수 코드베이스 재대조 (5개 병렬 에이전트, 30개 ADR 전수)** — ① ADR-019: Phase C 부분 미구현 발견 (C2 Icon Factory 미등록 — 캔버스 드래그 불가, C4 기존 Spec iconName prop 연동 6개 미구현) → "Phase A-D 완료"→"Phase A+B+D + C 부분" 정정 ② ADR-027: Phase C 70% 진행 중 확인 (TEXT_ELEMENT_TAGS에 Button/Badge/ToggleButton 등록 + extractFullSpecTextStyle 완성, extractSpecTextBounds 잔여) → 미완료 범위 갱신 ③ ADR-009/010/011/012: 문서-코드 일치 확인 ④ ADR-021/026: 문서-코드 일치 확인 ⑤ ADR-030/024/013: 미구현 0% 확인 ⑥ ADR-014/018/025/028/029/006: 완료 상태 재확인

#### 2026-03-08 — **ADR-019 버그 수정 2건** — ① Skia 렌더링 미표시: `IMAGE_TAGS`에 `Icon` 포함 → `spriteType=image` → Spec shapes 경로 진입 불가. `IMAGE_TAGS`에서 제거 + `UI_BADGE_TAGS`에 추가 ② Publish export 누락: `components/Icon.tsx` 존재했으나 `index.tsx`에 export 미등록 → ComponentRegistry import 에러. `export { Icon }` 추가. 색상 변경은 스타일 패널 `color` 속성으로 지원 (추가 UI 불필요)

#### 2026-03-09 — **ADR-024 Superseded** — 코드 대조 결과 ADR-022/028/029에서 구 변수(`--highlight-background` 등) → 새 4축 체계(`--bg`/`--fg`/`--accent`/`--border`) 전환 이미 완료 확인. `--s2-` 접두사 방식은 미채택. 잔존 구 변수 3건은 React Aria Checkbox 내부 로컬 변수(변경 불가). 미구현→완료 이동, 현황 카운트 갱신 (완료 17, 미구현 6). **ADR-030 Phase 0 완료** — G0-2(S2 Props 렌더러 전달) + G0-4(Factory `name` 기본값) + G0-5(Toast/Pagination 렌더러 추가) 구현. G0-3(이벤트) 스킵 (이벤트 엔진 미성숙으로 리스크 없음)

#### 2026-03-09 — **ADR 디렉토리 정리** — 완료된 ADR 19건(17건 완료 + audit report + text-edit overlay)을 `completed/` 하위 디렉토리로 이동. 루트에는 진행 중/미구현 ADR만 유지. README.md 링크 갱신. **컴포넌트 패널 카테고리 재구성** — React Aria/Spectrum 공식 분류 기준 + 실용적 병합으로 9개→7개 카테고리 (Content, Layout, Buttons, Forms, Collections, Date&Time, Overlays). metadata.ts 카테고리명 동기화. Div(division) 제거, Group은 Layout에 배치

#### 2026-03-09 — **ADR-021 Phase E 완료** — Radix Themes `color` prop 패턴 도입. CSS `[data-accent]` 10개 규칙 + Preview 7개 컨테이너 렌더러 + Publish ElementRenderer `data-accent` 속성 + Skia `withAccentOverride()` 동기 mutation 패턴 + ElementSprite 부모 체인 accent 탐색 + PanelEditor/CardEditor "Accent Color" PropertySelect UI. ADR-021 부분완료→완료 승격 (완료 18, 부분완료 6)

#### 2026-03-09 — **ADR-030 Phase 0~4 전체 완료 (Implemented)** — 22개 S2 전용 컴포넌트 구현 완료. 23개 Property Editor 생성, 23개 ComponentMeta(metadata.ts) 등록. Spec Props 보강 3건(SegmentedControl isJustified, CardView variant/selectionMode/selectionStyle, TableView selectionMode). SelectBoxGroup/SelectBoxItem 전체 통합 (Spec+Factory+Renderer+Publish+TAG_SPEC_MAP+COMPLEX_COMPONENT_TAGS). RangeCalendar Publish 누락 수정. 미구현→완료 이동 (완료 19, 미구현 5)

#### 2026-03-12 — **ADR-035 추가 + 부분 완료 확인** — Workspace Canvas Runtime 리팩토링 (9 Phase). 코드 대조 결과: Phase 0~~2 부분 구현 (GPUMetrics, Workspace hooks 분리, ViewportController 단일 원천), Phase 4~~5 부분 구현 (renderCommands.ts, skiaFrameHelpers.ts, boundsMap 재사용). Phase 3 InvalidationReason enum 미구현, Phase 5 nodeRenderers 도형별 분해 미완, Phase 6~8 미구현. ADR-031 링크 `completed/` 경로로 수정. 현황 카운트 갱신 (부분완료 6→7, 합계 33→34). 우선순위 P2로 배치 (핵심 런타임 구조 개선)

#### 2026-03-12 — **ADR-035 Phase 2/4/5/6 완료 + 프로젝트 전체 ESLint 정리** — Phase 2: canvasSync deprecation, viewport 단일 원천 확립. Phase 4: SkiaOverlay → skiaOverlayBuilder.ts(426줄)/skiaFramePlan.ts/skiaFramePipeline.ts 추출, SharedSceneDerivedData/FrameRenderPlan 타입 정의, SkiaOverlay 1268→1026줄. Phase 5: nodeRenderers.ts → 8파일 barrel (extract-only). Phase 6: cssVariableReader.ts(7502줄) → 4모듈 barrel. ESLint: builder 27에러→5에러(React Compiler 한계), shared 7에러→0에러, publish 2에러→0에러. 수정 ~43건 (unused vars ~20, set-state-in-effect 8, refs-during-render 7, any→Record 2, rules-of-hooks 1 등). 잔존 5개 Compilation Skipped는 ElementSprite/TextSprite 수동 useMemo 정상 작동 확인, 리팩터링 불필요 판정

#### 2026-03-13 — **ADR-035 Phase 6 key normalization + 상태 문서 정리** — `cssComponentPresets.ts`의 size preset getter에 `xs/sm/md/lg/xl` ↔ `XS/S/M/L/XL` 정규화 레이어 추가. `computedStyleService`가 읽는 Button/Input/Radio/ProgressBar/Badge/Card/TextField/TextArea 등 공용 preset 경로에서 lower/upper key 계약 불일치 제거. ADR-035/README 상태를 실제 코드 기준으로 갱신: Phase 3/7은 부분 구현, Phase 8은 격리 규칙 반영 후 gate 대기 상태로 정정.

#### 2026-03-13 — **ADR-037 Implemented** — Workspace Scene Runtime 재구성 Phase 0~6 전체 완료. `SceneSnapshot`/`SceneIndex` 도입, `SelectionModel`/`PointerSession` 분리, `rendererInput`/`invalidationPacket`로 renderer 입력 단일화, `layoutCache`/`cullingCache`/`subtreeInvalidation` 연결, `canvasSync`를 viewport/lifecycle/metrics store로 분리, legacy helper 및 compatibility usage 정리. 완료 섹션 이동, 현황 카운트 갱신 (완료 22, 미구현 7)

#### 2026-03-13 — **ADR-036 Proposed** — Spec-First Single Source: CSS 자동 생성 기반 이중 렌더링 통합. 3중 동기화 문제(CSS 13K줄 + Spec 19K줄 + SIZE_CONFIG) 해결 방안. 대안 C 채택: Spec `variants`/`sizes`/`states` 메타데이터를 Single Source로 승격, `CSSGenerator.ts`(기존 276줄 POC) 확장하여 CSS 자동 생성. 4 Phase 로드맵 (Phase 0: SIZE_CONFIG 제거, Phase 1: CSSGenerator 확장, Phase 2: 단순 ~40개 전환, Phase 3: 복합 ~30개 2-layer 분리). 현황 카운트 수정 (부분완료 7→8, 합계 36→37). P3 우선순위 배치, 다음 진행 목표 #21 추가

#### 2026-03-13 — **ADR-038 Proposed** — Figma 디자인 임포트 시스템. Figma REST API → composition Element 변환 엔진. 4 Phase: Core Structure(MVP ~60% 재현) → Visual Fidelity(~80%) → Component System(~90%) → Edge Cases(~95%). 하이브리드 아키텍처: Cloud Edge Function(API 프록시+이미지) + 클라이언트(변환 엔진). Auto Layout→flex 직접 매핑, Component/Instance→master/instance, Pencil(.pen) 호환 파이프라인 공유 가능. 미구현→8, 합계→38

#### 2026-03-11 — **ADR-033 Implemented** — Phase 0~3 전체 완료. Phase 0: M3 잔여 토큰 제거(Tree.css, GridList.css) + 순수 중복 제거(RadioGroup, CheckboxGroup, Slider FieldError/Label 블록). Phase 1: Input/TextArea 구조 변수화(`--input-padding/font-size/line-height/border`, 12개 필드 컴포넌트 부모 위임). Phase 2: Button 구조 변수화(`--btn-display/justify/gap/border/radius/padding/font-size/line-height/cursor/transition`, size variants 변수 전환, 7개 컴포넌트 부모 위임). Phase 3: Label(`--label-font-size/font-weight/color/margin`) + FieldError(`--error-font-size/margin`) 변수화, 13개 컴포넌트 부모 위임. 현황 카운트 갱신 (완료 21, 미구현 5)

#### 2026-03-14 — **ADR-035/037/039 `completed/` 이동** — Implemented 상태의 3건을 `completed/` 디렉토리로 이동, README 링크 갱신. **ADR-041 미구현 섹션 등록** — Spec-Driven Property Editor (107개 에디터 자동 생성, ADR-036 후속). 다음 진행 목표를 2026-03-14 기준으로 전면 갱신 — 완료 #1~#20 축약, 잔여 7건 우선순위 재배치 (ADR-040→032→034→013→038→036→041). 현황 카운트 갱신 (미구현 9→10, 합계 40→41)

#### 2026-03-26 — **ADR-047 Implemented** — S2 Popover/Overlay CSS 정합성 정렬. Layer 1+2 완료 — DatePicker/DateRangePicker 버그 수정 + Popover/Tooltip 계열 S2 패턴 정렬 (7개 CSS)

#### 2026-03-29 — **ADR-045 Implemented** — ADR-046에 통합. **ADR-046 Implemented** — Form/ColorField/Tabs + overlay props E2E 완료. **ADR-048 Implemented** — Phase 0~5 완료. 26개 Spec 등록, WebGL+Skia+Factory 3경로 통합

#### 2026-03-30 — **ADR-043 Implemented** — Phase 0~6 전체 완료 (drag lifecycle, drop target, reorder commit, Escape cancel)

#### 2026-04-01 — **ADR-049 Accepted** — Phase A~D 완료 (deferred commit, spring, reparenting). **ADR-050 Implemented** — Container Overflow (해칭 패턴 + clipChildren)

#### 2026-04-05 — **ADR-052 Implemented** — S2 Props API 정합성 Phase 1~~3 완료 (이름 변경 4건, formatOptions 통합, showValue 제거). **ADR-053 Implemented** — S2 Props 커버리지 확장 Phase 1~~5 완료 (size XL 17개, contextualHelp/labelAlign/isEmphasized 등). **ADR-054 Proposed** — 로컬 LLM 아키텍처

#### 2026-04-06 — **ADR-055 Implemented** — 이벤트 레지스트리 SSOT 통합 Phase 1~3 완료. EVENT_REGISTRY 정본 도입, eventTypes.ts/events.types.ts 수동 EventType union + EVENT_TYPE_LABELS 제거 → re-export, EventsPanel 타입 어서션 제거, 레거시 ActionType/ACTION_TYPE_LABELS 수동 정의 정리. **ADR-900/101 Proposed** — Unified Skia / Browser-Native 렌더링 엔진 대안. 이벤트 패널 등록 누락 보강 — TextArea metadata 등록, onChangeEnd/onExpandedChange/onRemove 3개 이벤트 타입 추가, DateField/DatePicker/TimeField name prop 추가. **Overflow Scroll 수정** — flex 자식 shrink 방지(fullTreeLayout+TaffyFlexEngine), hover guideline scroll offset 동기화(boundsMap+renderCommands+scrollVersion 캐시). 현황 카운트 갱신 (완료 36, 부분 9, 미구현 12, 합계 57)

#### 2026-04-17 — **docs/adr 실제 코드 대조 검증 및 completed 이동** — ADR-057~~062, 064~~070 (13개) completed 디렉토리로 이동. README.md 링크 전체 갱신 (completed/, Spec SSOT 체인, breakdown 상대 경로 조정). 완료 섹션에 13개 ADR 추가 (Text Shape Feature Parity, TEXT_TAGS 해체, Composite Field CSS SSOT, Form Control Indicator, Focus Ring 토큰화, Field RSP 정합, shapes variant 제거, Panel 제거, Tabs/Menu items SSOT, Style Panel Skia-native, 입력 violation 완화, MenuItem CSS SSOT). 미구현 섹션에 ADR-063 (SSOT Charter), ADR-902 (Workspace Dot Background) 추가. 현황 카운트 갱신 (완료 43→52, 미구현 19→12, 합계 70→72). "다음 진행 목표"에 완료 항목 14건 추가

#### 2026-05-13 — **ADR-026 Implemented (타협) 승격 + completed archive** — Phase 1-4 land 완료 (Size Mode Fixed/Fill/Fit + Min/Max + Aspect Ratio + Self-Alignment 3x3 + Fill 비활성 힌트). **이행 안 함 결정 4건** (사용자 결정 2026-05-13): (1) Phase 3 Box Model 다이어그램 — "핵심 가치 대비 복잡도 높음" / (2) Phase 4 부모 display 변경 시 자동 CSS 재매핑 — "위험도 높음, 수동 재선택 유지" / (3) Phase 4 다중 선택 일괄 적용 — "스타일 패널 단일 selectedElementId 제약" / (4) Phase 1 §변경 파일 목록 `sizeModeResolver.test.ts` — G1-1~G1-7 Gate evidence 미land, 회귀 발견 시점에 fixture 추가. 본문 §"이행 안 함 결정 (2026-05-13)" 섹션에 표 영속화. Status `Partial (2026-03-08)` → `Implemented (타협) — 2026-05-13`. README "부분 완료" → "완료" 섹션 이동, P4 로드맵 영역 ADR-026 줄 그어 종결 표시. 본 entry 패턴 — ADR-042 동일 "Implemented (타협)" 사후 종결 trail.

#### 2026-05-13 — **ADR-131 / ADR-042 Implemented 승격 + 4 ADR Deprecated + ADR-133 Proposed 제안 (EventsPanel UX 단순화 base)**. 본 세션 4 commits (`53bc5d6eb` ADR-133 제안 + 010/032/034 mv / `2d86ea98a` ADR-042 mv + ADR-038 본문 보강 / `e2932cc62` ADR-042 본문 Implemented 보강 / `217ac682a` ADR-131 Implemented 승격 + ADR-133 ref path 갱신). **ADR-131 Implemented** — Phase 0-8 전수 완결 (events/actions root collection schema + adapter + store + bridge + Inspector UI land. data 영역 Phase 8 사용자 framing 으로 revert 완결 — RAC/RSC data SSOT = `data_tables`). **ADR-042 Implemented (타협)** — Tier 1 text width 추정 제거 100% land + Tier 2/3 본문 ROI 보류 결정 유지 (사용자 결정: "현실적으로 Skia 와 HTML 의 1-2px 를 일치시킬 수는 없음. 그래서 현재는 미완이지만 타협안으로 완료로 이동"). **ADR-133 Proposed** — EventsPanel UX 단순화 base ADR. RAC/RSC 벤치마크 evidence (`~/.claude/plans/rac-rsc-event-callback-benchmark.md`, 42 RAC + 9 RSP 컴포넌트 callback inventory) + 사용자 framing 5 결정 explicit confirm (Q1 onClick deprecation / Q2 onMouseEnter/Leave rename / Q3 callback gap ADR-133 안 흡수 / Q4 mental model 1년차 baseline / Q5 implemented:false 4 종 제거). D1~D9 sub-decision + Phase 0-7 + Gate G1-G7 + Risk R1-R11. ActionsPanel UI 흡수 (ADR-131 Phase 5 G3 partial reverse, schema 영역 유지). **4 ADR Deprecated**: 010 (P0/P1 land → ADR-133 D5 흡수, P1.5/P2 → ADR-134) / 032 v2 (events/actions schema → ADR-131 / UI 표면 → ADR-133 D2/D3/D4 / Capability/Recipe/Effect/BindingRef/Condition DSL → ADR-134) / 034 (Panel UX → ADR-133 D1/D2 / 7 섹션 IA → ADR-134) / 038 (사용자 결정 "현재 불필요 + ADR 설계 규칙 부정합 → 재설계"). 학습 패턴 — `git mv` 100% similarity rename 시 working tree edit 자동 stage 안 됨 → `git mv` 후 `git add <file>` 명시 필수 (ADR-038/042 두 번 누락 발견 후 보강 commit). Phase 0-7 실행 작업은 사용자 plan review 후 단계.

#### 2026-05-13 — **ADR-134 Proposed 제안 (AI Assistant 차세대 아키텍처 — LLM 인프라 + 도구/UI 통합) + ADR-011 / ADR-054 Deprecated**. 사용자 framing "기존 계획은 폐기후 신규 ADR 을 생성하는 것이 맞다고 본다" 정합 — ADR-011 (AI Assistant 설계, 2026-01-31, Phase A1~A4 land + P5 부분완료) + ADR-054 (로컬 LLM 아키텍처, 2026-04-05, Proposed) 의 4 격차 (canonical document SSOT [ADR-116/122] / data_tables SSOT [ADR-132] / events/actions root collection [ADR-131] / frame canonical [ADR-130] / AIPanel UX 1년차 신입 baseline [ADR-133]) 정합 미반영 → 단일 통합 ADR-134 제안. framing checkpoint 4 질문 통과 (Q1 base/응용 분류: ADR-054 base + ADR-011 응용 / Q2 schema 직교성: Provider ↔ 도구/UI / Q3 baseline framing reverse 검증 / Q4 단일 통합 사용자 explicit confirm). Risk Threshold Check: 대안 A (단일 통합) HIGH 0, 대안 B (base+응용 분리 fork) HIGH 1 (유지보수), 대안 C (ADR-054 유지 + ADR-011 만 Deprecated) HIGH 1 (유지보수, 사용자 framing 충돌) → 대안 A 채택. D1-D9 sub-decision (LLMProvider 추상화 / 도구 canonical 정합 / data_tables / events/actions / frame canonical / 컴포넌트 카탈로그 / Plan→Execute→Verify / 모델 라우팅 / AIPanel UX). Phase 0-9 + Gates G1-G7. Risks R1-R11 (R1 HIGH Electron 시점 미확정 → G7). plan-only land — Phase 0-9 실행 작업 + 코드 변경은 사용자 plan review 후 별 step (ADR-133 동일 패턴). git mv staging 패턴 학습 재적용 — `git mv` 후 `git add <dst>` 명시 → mv staging 함정 회피 검증 (`+6/-1` ADR-011 + `+12/-4` ADR-054 staged diff).

#### 2026-05-14 — **ADR-135 Proposed 제안 (Page-Frame Projection Interaction Boundary)**. Skia Frame 적용 Page에서 발생한 element 선택 불가 / helper guard 미표시 / Frame Slot 사라짐을 render-space ↔ canonical-space 경계 부재로 정리. Risk Threshold Check: 대안 A(interaction map만 renderNodesMap 교체) HIGH 2, 대안 B(projected ID canonical 승격) CRITICAL 1 + HIGH 2, 대안 C(render-space interaction + canonical target resolver + Slot roundtrip 보존) HIGH 0, 대안 D(Page Frame binding 일시 disable) HIGH 1 → 대안 C 채택. D1-D9 sub-decision (scene/render/interaction map 명명 분리, `CanvasSceneNode.projection`, selection target resolver, drag/drop `CanonicalMoveTarget`, pageFrameBinding Slot path 무손실 roundtrip, projected ID dev assert, browser smoke, props 없는 Slot host scope inclusion, stale pre-callback snapshot 금지). Phase 0-6 + Gates G1-G6. Risks R1-R11 (R8-R10 adjacent HIGH blocking, R11 MED page activation race). plan-only land — Phase 0-6 실행 작업 + 코드 변경은 사용자 plan review 후 별 step. 현황 카운트 갱신 (미구현 7→8, 합계 135→136).

#### 2026-05-14 — **ADR-135 In Progress — Phase 1-5 execution land**. render-space interaction read model, projection metadata, selection target resolver, drag/drop canonical mutation target resolver, pageFrameBinding Slot descendants roundtrip, frame scope/index convergence, canonical atomicity, page activation regression fixture를 land. targeted Vitest 11 files / 22 tests, type-check, `git diff --check`, `pnpm run codex:preflight` PASS. Phase 6 authenticated browser smoke(selection/slot visibility/drag-drop/refresh hydration/IndexedDB `documents`/mirror-index snapshot) 전까지 Implemented 승격 보류. README 상태는 미구현(Proposed)에서 부분 완료(In Progress)로 이동.

#### 2026-05-14 — **ADR-135 Implemented — refresh mirror projection leak closure + completed archive**. `usePageManager.initializeProject()`와 `elementLoader`가 `deriveProjectRenderModelFromDocument().elements`를 store mirror hydrate source로 사용해 refresh 후 `elementsMap`에 `::page-frame::` projected ID가 섞이던 마지막 경로를 `canonicalDocumentToElements()` 기반 hydrate로 전환했다. targeted Vitest 16 files / 62 tests PASS, `pnpm run codex:typecheck` PASS, authenticated browser smoke에서 refresh 전후 runtime `elementsMap` synthetic 0 / IndexedDB `documents` synthetic 0 / console/page/http error 0 확인. ADR-135를 Implemented로 승격하고 본문을 `docs/adr/completed/135-page-frame-projection-interaction-boundary.md`로 이동했다.

#### 2026-05-15 — **ADR-136 Proposed 제안 (Scene Projection Version SSOT Hardening)**. ADR-135 완료 후속 hardening으로, `sceneVersion`이 projection content 변경을 대표하지 못하는 coarse invalidation 위험과 downstream `renderNodesMap` → `sceneNodesMap` fallback split-brain 위험을 분리했다. 대안 B(projection content signature + fallback 제거) 채택 — HIGH 0. Phase 0-4 + Gates G1-G5. 기존 임시 plan은 ADR-136 본문/design breakdown으로 승격하고 제거했다. 현황 카운트 갱신 (미구현 7→8, 합계 136→137).

#### 2026-05-15 — **ADR-136 Implemented 승격 + completed archive**. Phase 0-4 완료 — same-count projection content fixture, stable resolved projection content signature 기반 `sceneVersion`, `visibleFrameRoots` render-only root 수집, downstream render-to-scene fallback static gate를 land했다. targeted Vitest 7 files / 27 tests PASS, `pnpm run codex:typecheck` PASS, `pnpm run codex:preflight` PASS. ADR 본문을 `docs/adr/completed/136-scene-projection-version-ssot-hardening.md`로 이동했다. 현황 카운트 갱신 (완료 121→122 / 미구현 8→7 / 합계 137 유지).
