# Layout Engine — CSS 정합 실측 기록 (엔진 ↔ Chrome 대조, 2026-07-25 ~ 07-28)

> 정본 규칙: [.claude/rules/layout-engine-css-parity.md](../../../rules/layout-engine-css-parity.md) §"엔진 CSS 정합 규칙 색인" 의 각 행이 이 문서의 절 하나에 대응한다. 이 문서는 절별로 **규칙 · 거처(Rust/TS 심볼) · Chrome 실측 표 · fixture 민감도 · 금지 패턴** 전문을 담는다. `packages/engine/**` 또는 `fullTreeLayout.ts` 의 배치 알고리즘을 바꾸기 전에 해당 절의 금지 패턴을 읽는다.
>
> 2026-08-31 `.claude/rules/layout-engine.md` 에서 원문 그대로 이관 — rule 이 path 매칭 시 116KB 전량 주입되던 것을 분리 (절 제목·본문 무변경). 새 실측 절은 여기에 추가하고 rule 색인에 한 줄만 등재한다.

## 목차

- 컨테이너의 used size 는 min/max clamp **뒤**의 값이다 — 네 축 모두 (2026-07-28)
- body 는 뷰포트가 아니다 — 상자는 뷰포트, 배치는 내용 (2026-07-28)
- 늘어날 available 이 없으면 기여는 **content** 다 — Container Align 교차축 (2026-07-28)
- shrink-to-fit 은 크기를 정한 **뒤** 한 번 더 돈다 (CSS-SIZING-3 §5.1, 2026-07-28)
- automatic minimum size (CSS-FLEXBOX-1 §4.5) — 엔진 소속 (ADR-164 Phase 1 / ADR-165 정밀화, 2026-07-25)
- 컨테이너 intrinsic — 측정 모드 센티넬 (ADR-169, 2026-07-27 / grid 축 2026-07-28)
- 증분 skip 의 키는 dirty **와 available** 둘이다 — 재부모화 (2026-07-28)
- 컨테이너의 `width: min/max/fit-content` 는 엔진이 **측정으로** 해소한다 (CSS-SIZING-3 §5, 2026-07-28)
- 그리드 자신의 min/max-content — 여유가 없을 때의 트랙 sizing (CSS-GRID-1 §12.5–§12.7.1, 2026-07-28)
- 그리드 컨테이너의 블록 크기는 **행 트랙 extent** 다 (CSS-GRID-1 §11.1, 2026-07-28)
- 교차축 라인 cross 는 컨테이너 cross **대입** (CSS-FLEXBOX §9.4 step 8, 2026-07-27)
- 넘칠 때의 정렬 — 위치 정렬은 음수 offset, 분배 정렬은 fallback (CSS-ALIGN-3 §4.2/§4.4, 2026-07-27)
- 백분율 크기 — 두 축의 "definite" 조건이 다르다 (2026-07-27)
- flex item 재-solve 는 **자기가 푼 available** 을 기준으로 한다 — `%` 의 세 번째 누수 경로 (2026-07-28)
- `margin: auto` 는 정렬보다 먼저 여유를 가져간다 — 흡수 단위는 **라인** (CSS-FLEXBOX-1 §8.1, 2026-07-27)
- `*-reverse` 는 위치만 뒤집는다 — margin 의 축 역할은 별도로 바꿔야 한다 (2026-07-27)
- 그리드 영역은 containing block 일 뿐 — 자식 크기를 강제하지 않는다 (2026-07-28)
- `auto` 트랙은 내용 크기가 **하한**일 뿐 — 남는 여유를 나눠 갖는다 (CSS-GRID-1 §12.8, 2026-07-28)
- `minmax()` 트랙은 상한까지 자란다 — 트랙 sizing 은 3단계다 (CSS-GRID-1 §12.6, 2026-07-28)
- 트랙 크기는 자식의 **content 기여**에서 나온다 (CSS-GRID-1 §12.5, 2026-07-28)
- 단독 `fr` 도 base 를 갖는다 — §12.7.1 freeze-restart (CSS-GRID-1 §7.2.4/§12.7.1, 2026-07-28)
- grid 자식의 TS 공급 3결함 — 스칼라 / 트랙 수 / 가정 폭 (2026-07-28)
- grid item 의 크기 키워드도 stretch 를 이긴다 (CSS-ALIGN-3 §4.1, 2026-07-28)

## 컨테이너의 used size 는 min/max clamp **뒤**의 값이다 — 네 축 모두 (2026-07-28)

컨테이너의 **used** size = (명시 크기 또는 내용 크기) 를 자기 `min-*`/`max-*` 로 clamp 한 값이고, 내부 배치 알고리즘은 **그 값**에 대해 돌아야 한다 (CSS-SIZING-3 §5.1, CSS-FLEXBOX-1 §9.4→§9.7, CSS-GRID-1 §11.1). 엔진은 clamp 를 **배치 뒤에만** 걸고 있었다 — root 는 `fixup_root_self_size`, flex item 은 `flex.rs` off 10·12, grid 트랙은 `track_contribution`, 인라인 축은 부모 intake (`block.rs::clamp_size`). 넷 다 "이미 배치된 결과의 상자"만 늘리고 줄이므로 안쪽 분배는 clamp 이전 값 기준으로 굳는다.

| 축         | 형태                                            | Chrome |   구 엔진 | 거처                           |
| ---------- | ----------------------------------------------- | -----: | --------: | ------------------------------ |
| flex main  | `column + minHeight:400` 안의 `flexGrow:1`      |    340 |     **0** | `solve_flex` **3.6**           |
| flex main  | `column + maxHeight:200` 안의 `height:100px` ×3 |   67씩 | **100씩** | 〃                             |
| flex cross | `row + minHeight:400` 안의 크기 미지정 자식     |    400 |     **0** | `solve_flex` **3.7**           |
| grid block | `minHeight:400` + `rows: 60px 1fr`              | 60/340 | **60/60** | `solve_grid` 재진입            |
| **인라인** | `width:120px + minWidth:200` 안의 자식          |    200 |   **120** | `solve_node` — dispatch **전** |
| 〃         | `width:auto + maxWidth:60` (block 부모) 의 자식 |     60 |   **300** | 〃                             |

- **flex** 는 `flex_layout` 을 clamp 된 값으로 한 번 더 돌린다. main 은 미결정이면 배치 extent, 확정이면 그 값이 기준이고, cross 는 `cross_definite` 를 **켜서** 다시 돈다 — §9.4 step 8 이 라인 cross 를 컨테이너 inner cross 로 잡아야 `stretch` 가 산다.
- **grid** 는 트랙 sizing 자체가 definite 여부에 매달려 있어(`1fr` 행 · `align-content` · §12.8 stretch 셋 다 `explicit_h > 0.0` 게이트) `solve_grid` 를 clamp 된 높이로 **재진입**한다. 두 번째 호출은 `explicit_h > 0.0` 이라 1회로 끝난다. 재진입 전 자식 subtree 를 `mark_subtree_dirty` — 1차 pass 가 자식을 clean 으로 만들어 그대로 부르면 증분 skip 이 stale 캐시를 돌려준다.
- 컨테이너 상자도 같은 값이어야 한다 — flex 는 `clamped_auto_main` 이 4) 의 bounding box 를 대신한다. 분배는 400 에 대해 돌리고 상자는 내용 60 으로 보고하면 부모가 그 60 을 다시 쓴다.
- **auto-main item 은 이 재분배로 찌그러지지 않는다** — §4.5 automatic minimum size 가 min-content floor 를 건다. ListBox 형태(`maxHeight:300` + auto 높이 행)는 clamp 후에도 행이 100 을 유지하고 넘쳐서 스크롤한다(실측 DOM·엔진 동형). 압축되는 것은 **주축 크기를 명시한** item 뿐이고 그게 CSS 결과다.
- **cross 축 재분배가 `height:%` 자식을 살리지는 않는다** — 해소 불가 백분율은 Chrome 도 0 이다(실측). `%` 해석은 `cross_ctx` 소관이고 여기서 바뀌는 것은 **cross 를 명시하지 않은** 자식의 stretch 대상 크기뿐이다.
- **인라인 축은 dispatch 전에 `solve_node` 가 clamp 한다** (ADR-170 군집 A). 명시 폭(키워드 해소값 포함)은 max→min 순으로 clamp 하고, **auto 폭은 조건부 definite 승격**이다 — 부모가 block(=stretch 문맥) + available 확정 + clamp 가 실제로 **바인딩**할 때만. 비바인딩이면 auto 로 두어 flex/grid item 문맥의 used 크기를 커널에 남긴다 (그쪽은 이미 자기 clamp 를 갖는다). shrink-to-fit 경로도 같은 값을 써야 해서 `shrink_to_fit_settled` 가 min/max 를 인자로 받는다.
- 블록 축의 명시 높이 clamp 도 여기서 돈다 — 자식 `%` base(`child_containing_h`) · grid definite 게이트 · flex main 이 **clamp 뒤 값**을 소비해야 하기 때문이고, flex 3.6 의 재-clamp 는 멱등이라 중복이 아니다.
- Chrome 실측 fixture: `bodyViewportBox.browser.test.ts` — 각 축을 무력화하면 flex main 2 red / flex cross 1 red / grid 1 red. 인라인 축은 `basicAxisContainerSize.browser.test.ts` (ADR-170 격자 1) — 되돌리면 ratchet 138키 재발산.

### aspect-ratio 는 이 clamp **뒤**에서 파생하고, content 를 하한으로 갖는다

`aspect-ratio` 의 축 전송은 **used size** 를 입력으로 한다 (CSS-SIZING-4 §5) — 그래서 파생이 clamp 뒤에 있어야 하고, clamp 로 정해진 폭도 stretch 로 정해진 폭도 똑같이 입력이 된다.

| 형태 (`ratio 2`, 내용 50)  | Chrome | 구 엔진 | 원인                      |
| -------------------------- | -----: | ------: | ------------------------- |
| `w:120px + maxW60`         |     50 |  **60** | clamp 전 폭으로 파생      |
| 양축 auto (block 부모 300) |    150 |  **50** | stretch 폭이 입력이 안 됨 |

- **w→h 전송은 §5.2.2 자동 최소의 대상**이다 — ratio 의존 축의 min-size = content (조건: `min-height` 미지정 + `overflow-y: visible`). 그래서 자식을 가진 상자는 전송값을 `explicit_h` 로 굳히지 않고 **dispatch 뒤 content 와 max** 한다 (`aspect_h_floor`). 굳히면 하한이 죽어 내용이 넘친다.
- 양축 auto 상자를 살리는 것은 위 auto 폭 승격의 두 번째 조건(`aspect_needs_w`) 이다 — clamp 가 없어도 aspect 가 폭을 요구하면 승격한다. 반대로 `h→w` 전송이 예정된 상자(높이 명시)는 제외 — 전송값이 stretch 를 이긴다.
- 부모 intake(`block.rs`)의 w→h 파생은 **제거**됐다. 자식이 `solve_node` 에서 낸 값이 정본이고, intake 가 `explicit` 로 덮으면 위 content 하한이 죽는다.
- fixture: `basicAxisContainerSize.browser.test.ts` aspect 소블록 30 조합 — 되돌리면 clamp 갈래 5 red / stretch 갈래 5 red.

### 금지 패턴

- ❌ clamp 후 재분배 생략 → `min-height` 로 커진 컨테이너에서 `flex-grow` 가 안 자라고, `max-height` 로 줄어든 컨테이너에서 shrink 가 안 돈다
- ❌ 한 축만 넣기 → 네 축이 같은 규칙이고, body 주입처럼 한 규칙을 전 축에 적용하는 소비자가 나머지 축에서 무너진다
- ❌ 재분배는 하고 컨테이너 상자는 bounding box 로 보고 → 분배 기준과 상자가 갈린다
- ❌ grid 재진입 전 `mark_subtree_dirty` 생략 → 증분 skip 이 stale 캐시를 돌려준다
- ❌ auto-main item 이 찌그러지는 것을 이 변경 탓으로 진단 → §4.5 floor 가 막는다 (명시 주축 크기 item 만 압축)
- ❌ auto 폭을 clamp 바인딩과 무관하게 definite 승격 → flex/grid item 의 used 크기를 커널에서 뺏는다 (부모 block 한정이 정본)
- ❌ aspect 전송값을 `explicit_h` 로 굳히기 → §5.2.2 content 하한이 죽어 내용이 상자를 넘긴다
- ❌ 부모 intake 에서 자식의 w→h 를 다시 파생 → 자식이 이미 낸 값을 덮어 하한이 사라진다
- ❌ grid 의 clamp 재진입 결과를 그대로 반환 (2026-11-18) → 재진입은 clamp 값을 explicit (border-box) 높이로 받아 그대로 돌려주는데, 이 상자의 높이는 auto 라 부모는 content-box (§26) 로 읽고 padding · border 를 다시 더한다. 실측: `display: grid` · `min-height: 32px` · padding 7/7 · 글자 18 → 엔진 46 / Chrome 32 (flex · block 은 32). 글자 높이가 늦게 오는 Canvas 증분에서 첫 해석 (내용 0) 이 늘 이 경로를 탄다 — 재진입 반환에서 pad/border 를 빼 content-box 로 (`solve_grid_tracks`, Rust `grid_min_height_clamp_returns_content_box_with_padding`)

## body 는 뷰포트가 아니다 — 상자는 뷰포트, 배치는 내용 (2026-07-28)

Chrome 은 페이지를 **두 노드**로 처리한다.

| 역할        | Chrome                                  | 캔버스         |
| ----------- | --------------------------------------- | -------------- |
| 뷰포트(ICB) | 확정 높이 · clip + scroll               | **노드 없음**  |
| body        | `min-height:100vh` · height auto → 자람 | 두 역할을 겸함 |

`fullTreeLayout` **Step 1.5** 는 뷰포트 노드가 없어 body 에 `height = pageH` 를 주입해 두 역할을 겸하게 했다. `display:block` 에서는 충돌하지 않지만, body 가 **세로 flex 컨테이너**가 되는 순간 "뷰포트 크기"가 "main-size 예산"으로 재해석되어 자식을 압축한다 — 실측(components 페이지 390×844): 자식 합 1423 이 정확히 844 로 눌리고(ListBox 162→35.6 / GridList 164→29.4 / Card 322→85.6) 카드 **내용 305 가 85.6 상자를 넘어 다음 형제 위로 겹쳤다**.

- **주입은 배치 문법을 가리지 않는다**: 폭은 `width = pageW`(확정), 블록 축은 `min-height = pageH` **하나**다. Chrome 의 body 가 block/flex/grid 어느 쪽이든 `min-height:100vh` 인 것과 같다. 축별로 갈래를 두면 나머지 축이 각자 어긋난 채 남는다 — block/row flex 는 `height:%` 자식이 페이지 기준으로 **해소되어 버리고**(Chrome 0), 프레임 슬롯 정책도 축마다 달라진다. 대신 **엔진이 세 축 모두 clamp 뒤 값으로 재분배**해야 한다(위 절) — 그게 없으면 row flex 슬롯이 0 으로 접히고 grid `1fr` 행이 안 자란다.
- **보고 높이는 뷰포트 상자로 되돌린다** (Step 5). 이 값이 clip 높이이자 `maxScrollTop = 내용 extent − 이 높이` 의 기준이다. 내용 높이를 그대로 보고하면 스크롤이 0 이 되고 넘친 내용이 프레임 밖 캔버스로 흘러나온다 — **도달 수단이 없다**. 프레임 높이는 `input.pageHeight` 고정이라(`buildSceneSnapshot.ts`) 내용 따라 자라지 않는다.
- 짧은 내용에서는 `min-height` 가 body 를 페이지 높이로 채워 `justify-content`/`flex-grow` 가 종전대로 산다. 단 그러려면 위 재분배가 **먼저** 있어야 한다.
- **프레임 슬롯의 블록 축 크기 주입도 같이 빠진다** (`resolvePageSlotStyle`): body 가 `min-height` 로 서면 슬롯의 `height:100%` 는 해소되지 않는데, "크기를 명시" 한 것은 맞아 `stretch` 까지 꺼져 **0** 이 된다(Chrome 동일). 주입을 빼면 stretch 가 슬롯을 라인 cross 로 채운다(실측 80x400 / 310x400). 인라인 축(`width:100%`)은 부모 폭이 확정이라 그대로 둔다. 가드: `pageSlotStyle.test.ts`.
- **breakpoint height 가 아직 정하는 것 / 더는 정하지 않는 것**: ① 뷰포트 상자(clip + `maxScrollTop` 기준) ② 내용이 짧을 때의 **하한** — `justify-content`/`flex-grow` 여유가 여기서 나온다(실측 pageH 400→900: center 자식 y 150→400, grow 자식 400→900) ③ 아트보드 사각형. 잃은 것은 하나 — **내용이 넘칠 때 자식 크기를 정하는 힘**(실측: pageH 400 ↔ 900 이 자식 배치를 전혀 바꾸지 않는다). 그게 이번 분리의 목적이다.
- 주입 주석이 들던 근거("자식의 `height:100%` 가 페이지 크기 기준")는 **Chrome 에 없는 의미**였다 — body 가 `min-height:100vh` 인 실제 페이지에서 백분율 높이는 풀리지 않는다(실측 DOM 0). 이제 어느 배치 문법에서도 해소되지 않는다. 실사용도 0건이다 — catalog 의 `height:"100%"` 2건은 ProgressBar/Meter `.fill` 이고 부모가 `height: var(--spacing-sm)` 로 확정된 트랙 내부다.
- Chrome 실측 fixture: `bodyViewportBox.browser.test.ts` — 자식 좌표는 `viewport(확정) > body(min-height:100%)` DOM 오라클과 대조하고, body 상자 높이는 오라클 대응물이 없어 **빌더 계약**으로 따로 단언한다. 주입을 `height` 로 되돌리면 3 red.
- **잔존**: `height:%` 를 **명시한** cross 자식이 Chrome 은 0 인데 엔진은 stretch 로 채운다(실측 row 슬롯 dom 0x0 / 엔진 80x400). "해소 불가여도 _명시_ 했으면 stretch 를 끈다"는 규칙이 커널에 없어서인데, 커널은 해소된 값(AUTO)만 보고 style 문자열을 모른다. 본 변경 **이전에도 동일**했고 프레임 슬롯 주입이 사라져 실사용 경로도 없다.

### 금지 패턴

- ❌ 주입을 배치 문법별로 갈래 두기 (`display` 를 보고 `height` ↔ `min-height` 선택) → 갈래마다 Chrome 발산이 따로 남는다. 한 규칙 + 엔진 재분배가 정본
- ❌ 엔진 재분배(위 절) 없이 주입만 `min-height` 로 바꾸기 → row flex 슬롯 0 붕괴 + grid `1fr` 행 미성장
- ❌ body 보고 높이를 엔진 결과 그대로 두기 → 스크롤 0 + 프레임 밖 유출
- ❌ 프레임 높이를 내용 따라 키워 회피 → 아트보드는 breakpoint 크기이고, 그러면 뷰포트 개념 자체가 사라진다
- ❌ TS 에서 내용 높이를 미리 재서 `height` 로 주입 (2-pass 자작) → 폭·높이 축 모두 엔진 소유 (§TS 잔존 계약)

## 늘어날 available 이 없으면 기여는 **content** 다 — Container Align 교차축 (2026-07-28)

`align-items` 가 non-stretch 면 auto-cross 자식은 **shrink-to-fit** 이라 `INDEFINITE_AVAIL(-1)` 을 받는다. 그 상태에서 크기를 만들어 내는 경로가 둘 다 비어 있었다.

| 경로                         | 증상                                              | 수정                                   |
| ---------------------------- | ------------------------------------------------- | -------------------------------------- |
| 엔진 `solve_block`           | auto 폭 자식을 **센티넬로 stretch** → 폭 `-1`     | 측정 패스 전용 fit-content 대체를 확대 |
| TS `enrichWithIntrinsicSize` | `width:%` 텍스트 leaf 에 스칼라 미공급 → 폭 **0** | 백분율도 스칼라 공급 대상              |

- 근거는 한 규칙이다 — 늘어날 available 이 없으면 intrinsic 기여는 stretch 가 아니라 **content** 이고(CSS-SIZING-3 §5), containing block 이 미결정이면 `%` 는 **`auto` 처럼** 동작한다(§5.1 순환 백분율).
- **ADR-169 Phase 1 이 같은 처방을 이미 갖고 있었다** — 측정 패스(`-2`/`-3`)에만 걸려 있었을 뿐이다. `INDEFINITE_AVAIL(-1)` 도 "available 이 없다" 는 같은 상태다.
- **stretch 부모에서는 무해**하다: `%` 가 해소되면 엔진이 그 값을 쓰고(`resolve_leaf_intrinsic_width` 의 `Some(n) if n >= 0.0 => explicit_w`) 스칼라는 소비되지 않는다. 그래서 스칼라 공급을 넓혀도 stretch 경로 결과가 바뀌지 않는다.
- **B22 가 이 결함의 통로였다**: catalog `Text.containerStyles.width = "100%"` 를 `applyImplicitStyles` 가 선주입하는데, `100%` 는 키워드도 `auto` 도 아니라 스칼라 게이트에서 탈락했다. 라이브 실측 — `align-items` 지정 시 GridList **12px** / MenuItem **24px** / ListBoxItem **48px** (폭을 가진 아이콘만 남고 텍스트가 0). 수정 후 MenuItem 91 / ListBoxItem 115 / GridListItem 125.
- **Direction 미지정 + Container Align 은 row 가 된다** — 패널이 `flexDirection` 기본값 `row` 로 쓰므로 페이지 전 자식이 한 줄에 들어가 크게 shrink 한다. 그건 **CSS 대로**이고 본 결함과 무관하다. 세로 스택을 의도했다면 Direction 을 먼저 column 으로.
- Chrome 실측 fixture: `containerAlign.browser.test.ts` (engine block 4 · engine flex 3 · pipeline 3 · 잔존 1). 민감도 — 엔진 확대 되돌림 3 red / TS 게이트 되돌림 2 red.

### 잔존 1건

- **projection collection 행은 owner 폭에 의존**: 투영된 행(`projection:gridlist-row:*`)은 레이아웃 자식이 없어 shrink-to-fit 에서 폭을 못 만든다(실측 GridList 34). 별개 축이다 — 폭이 변하는 projection 의 접힘 (TagGroup `maxRows`) 은 추정 wrap 공식이 아니라 엔진이 배치한 chip 의 실측 행 y 로 판정하고, 높이는 남긴 chip 의 `max(y + height)` 로 잡는다 (2026-07-02 당시 Taffy 경로의 기록, 커밋 `4d20d713d` → `f279c105d` → `a03d653df`). 추정으로는 폭 310 대 실제 배치 폭 350, 15 item 에서 추정 4줄 132 대 실측 5줄 166 으로 갈렸다. 자식을 뺀 뒤에도 컨테이너 auto height 는 옛 값 (132) 에 머물러 자식 좌표를 읽어야 했고, 명시 height 가 강제된 side-label 컨테이너는 자식 교정만으로 줄지 않아 (98 → 64) 부모의 명시 height 를 지웠다.

구 잔존 ①(`%` 가 확정 크기로 재해소되지 않음)은 2026-07-28 해소 — 아래 §shrink-to-fit 은 크기를 정한 **뒤** 한 번 더 돈다.

### 금지 패턴

- ❌ 미결정 available 을 그대로 stretch 폭으로 사용 → 폭이 음수 센티넬이 된다
- ❌ 스칼라 공급 게이트를 키워드/`auto` 로만 판정 → `width:%` 텍스트 leaf 가 shrink-to-fit 부모에서 0 으로 접힌다
- ❌ 이 붕괴를 `align-items` 구현 문제로 진단 → `align-items` 자체는 정합이고(합성 도형 6케이스 전부 Chrome 일치) 무너지는 것은 **크기 공급** 쪽이다
- ❌ Container Align 이 row 로 붙어 생긴 shrink 를 결함으로 판정 → Direction 기본값이 `row` 이고 그 결과는 CSS 대로다

## shrink-to-fit 은 크기를 정한 **뒤** 한 번 더 돈다 (CSS-SIZING-3 §5.1, 2026-07-28)

인라인 available 이 미결정이면 컨테이너 크기가 **자식으로부터** 나온다. 그 pass 에서 자식의 `%` 는 참조할 확정 크기가 없어 `auto` 로 풀리고(순환 백분율), auto 폭 블록 자식은 stretch 대신 fit-content 가 된다. 둘 다 **intrinsic 기여를 구하는 동안만** 맞는 해석이고, CSS 는 크기가 정해진 뒤 그 크기를 containing block 으로 삼아 자식을 정상 배치한다. 엔진은 1차 pass 에서 멈춰 있었다.

| 자식 (상자 폭 120 확정) |        Chrome |     구 엔진 |
| ----------------------- | ------------: | ----------: |
| `width:50%`             |            60 |     **120** |
| `width:150%`            |    180 (넘침) |     **120** |
| `marginLeft:10%`        | x=147 / w=108 | x=135 / 120 |
| auto 폭 **짧은** 형제   | 120 (stretch) |      **40** |

- 거처는 `shrink_to_fit_settled` + 세 `solve_*` 말미의 **재진입** 한 형태다. 확정 폭을 `explicit_w` 로 넘겨 다시 부르므로 2차 pass 에서 게이트가 닫혀 1회로 끝난다 (flex 3.6/3.7, grid 블록 축 clamp 와 같은 모양).
- **컨테이너 상자는 1차 pass 값을 유지한다** — intrinsic 크기는 `%` 를 `auto` 로 본 값이고, 재해소로 자식이 더 커지면 CSS 도 넘치게 둔다. 그래서 재진입 뒤 `layout.width` 를 1차 값으로 되돌리고 그 값을 반환한다(auto 축 반환은 **content-box** 계약).
- **게이트가 축마다 다르다**: block/flex 는 상속 available 이 미결정(`INDEFINITE_AVAIL`)일 때, grid 는 `inline_intrinsic` — `width: max-content` 처럼 **키워드**로 shrink-to-fit 이면 상속 available 은 definite 라 앞의 조건으로는 안 잡힌다.
- **측정 모드 센티넬(`-2`/`-3`)은 대상이 아니다** — 거기서는 `%` 가 `auto` 인 것이 최종 답이다. 그래서 게이트가 `INDEFINITE_AVAIL` **등가 비교**이고 `avail < 0` 이 아니다.
- **grid 는 원본 토큰으로 다시 세운다** (2026-07-28 정정 — 구 "트랙을 얼려서 넘긴다" 는 폐기). 한때 확정 px 트랙을 2차 pass 에 주입했는데, 그 freeze 는 **§12.7.1 base 부재의 우회**였다 — `fr` 이 base 없이 균등 분배되니 재계산하면 값이 달라졌던 것이다. 단독 `fr` 이 `minmax(auto, fr)` 로 base 를 받은 뒤로는(아래 §단독 `fr`) 원본 토큰 재계산이 **같은 값을 알고리즘으로 낸다**(`1fr 1fr` / min-content → freeze-restart 가 40·30 재현). 얼리지 않아야 clamp 로 커진 컨테이너의 §12.8 stretch 와 `%` 트랙 재해소가 2차 pass 에서 살아난다.
- **암묵 열만 예외**: 원본 template 이 비어 있으면(`grid-template-columns` 미지정) 1차 pass 가 합성한 px 열을 2차 pass 에 주입한다 — 토큰이 없어 재계산이 `grid.rs` 기본 트랙으로 떨어지기 때문이다. 이 예외를 빼면 `shrinkToFitInline` 7 red (wave 5 실측, `eng=100` 기본 트랙).
- **`inline_intrinsic` 에 definite 게이트**: `explicit_w > 0.0` 이면 즉시 `None`. 2차 pass 는 settled 폭을 받은 definite 컨테이너라 intrinsic 경로로 재진입하면 안 된다 (무한 왕복).
- **명시 열이 없는 grid 도 열이 있다**: `grid-template-columns` 미지정이면 auto-placement 가 만든 암묵 열을 `grid-auto-columns`(기본 `auto`)가 정한다. 종전엔 intrinsic 경로가 "명시 토큰 없음" 으로 그냥 빠져나가 `container_w` 가 **미결정 센티넬(-1) 그대로** 폭으로 보고됐다 — 라이브 실측: `align-items:center` 아래 Toolbar 를 `display:grid` 로 바꾸면 폭 **-1** (수정 후 64). 행 축의 암묵 트랙 생성과 같은 규칙이다.
- Chrome 실측 fixture: `shrinkToFitInline.browser.test.ts` (§1 재해소 39 + 중첩 1 + grid 키워드 2 + §2 암묵 열 5 + 잔존 2). 민감도 — 재진입 무력화 19 red / 암묵 열 freeze 해제 7 red / 암묵 열 합성 무력화 6 red.

### 금지 패턴

- ❌ 재진입 뒤 컨테이너 상자를 2차 pass 결과로 갱신 → 넘치는 자식을 따라 상자가 커진다 (CSS 는 intrinsic 크기 유지)
- ❌ 재진입에 넘기는 확정 폭을 content-box 로 전달 → `explicit_w` 는 border-box 계약이라 padding 만큼 어긋난다
- ❌ 게이트를 `avail_w < 0` 로 넓히기 → 측정 패스(`-2`/`-3`)까지 재진입해 intrinsic 기여가 오염된다
- ❌ grid 재진입에서 확정 px 트랙을 다시 얼리기 → §12.8 stretch 와 `%` 재해소가 2차 pass 에서 죽는다 (base 공급 전의 우회였다)
- ❌ 암묵 열까지 원본 토큰(=빈 template)으로 재계산 → `grid.rs` 기본 트랙으로 떨어진다
- ❌ `inline_intrinsic` 의 definite 게이트 제거 → 2차 pass 가 intrinsic 경로로 되돌아간다
- ❌ 명시 열이 없다고 intrinsic 경로를 건너뛰기 → 컨테이너 폭이 음수 센티넬로 보고된다

## automatic minimum size (CSS-FLEXBOX-1 §4.5) — 엔진 소속 (ADR-164 Phase 1 / ADR-165 정밀화, 2026-07-25)

flex item 의 automatic minimum size (min-width/height:auto = content 하한) 는 **엔진 구현** (`flex.rs::parse_item` effective min 해석): 조건 `명시 min 부재 ∧ item 주축 overflow visible ∧ 주축 크기 auto` → floor = **정확 min-content** (`content_min_main`, off 19 — 공급 시) 또는 `content_main` (absent fallback — 단일줄 상한 근사), max clamp 동반. 프로토콜: off 18 = 주축 overflow (0=visible zero-init / 1=clipped), off 19 = `content_min_main` (0=absent zero-init) — `tree.rs::write_flex_item` 이 기록, `FLEX_FIELD_COUNT=20`.

- 구 **Step 5.7** (부모 overflow≠visible 기준 flexShrink:0 전면 주입, `fullTreeLayout.ts`) 은 **제거됨** — coarse 근사가 min-content 이상의 정당한 shrink 까지 막아 CSS 와 발산했다. TS 에서 overflow 기준 flexShrink 주입 보정 재도입 금지 (해당 위치 tombstone 주석 참조).
- **floor 공급 주체는 두 갈래 (ADR-169)**: 텍스트 leaf 는 TS 스칼라(`content_min_width`), **컨테이너 item 은 엔진의 측정 모드 재실행**(`measure_intrinsic_width` → off 19)이다. absent fallback(`content_main` = 상한 근사)이 남는 경우는 두 채널 모두 비었을 때뿐 — grid 서브트리(§컨테이너 intrinsic)와 leaf 아닌 비측정 형태가 여기에 해당한다.
- **측정 스칼라 계약 (ADR-165 — 구 minWidth 채널 흡수)**: 텍스트 leaf 의 intrinsic 은 `enrichWithIntrinsicSize` 가 `contentMinWidth`(최장 단어 폭)/`contentMaxWidth`(단일줄 폭) 스칼라 2종 (content-box, `Math.ceil`) 을 NodeStyle 로 공급하고, 엔진이 CSS-SIZING-3 §5 공식을 소유한다 — `tree.rs::resolve_leaf_intrinsic_width` (auto→max-content 제안 / fit-content→clamp(min-content, stretch-fit, max-content) / min·max-content 키워드) + §4.5 floor 의 정확 min-content. **Why**: 엔진은 텍스트 측정 부재로 leaf content 를 모른다 (CanvasKit/Canvas 2D = 측정 oracle 불변 — 측정 주체는 TS, 소비 알고리즘만 엔진). 구 width(단일줄 ceil)+minWidth(상한 근사) 주입 채널은 텍스트 leaf 에서 제거됨 — 재도입 금지 (스칼라와 이중 적용). INLINE_BLOCK/CIRCLE/IMAGE 합성 leaf 주입과 컨테이너 numeric 선해석은 잔존.
- **CSS base width 채널**: 텍스트 leaf 의 폭 주입 제거로 generated CSS base 규칙은 별도 채널이 담당 — `width:100%` 계열(text/heading/paragraph/description)은 B22, `width:fit-content`(label)는 ADR-165 신설 선주입 (`implicitStyles.ts` — catalog Label 은 containerStyles 부재라 CSS 실측 근거 직접 주입). 신규 텍스트 leaf 계열 추가 시 CSS base width 규칙의 엔진 채널 존재를 확인할 것.
- Chrome 실측 fixture: `apps/builder/tests/parity/autoMin.browser.test.ts` (8케이스) + `intrinsicSizing.browser.test.ts` (engine 6 — DOM 원자/스칼라 격리 + pipeline 4 — 실텍스트 end-to-end) — floor/스칼라 동작 변경 시 여기부터 갱신
- **잔존 — 스칼라 leaf 의 padding 이중 계산**: `resolve_leaf_intrinsic_width` 는 **border-box** 를 반환하는데(`+ pad_border_h`) 부모 커널의 content 슬롯은 **content-box** 를 기대한다 (`flex.rs::border_main` 이 `pad_border_main` 을 더한다). 그래서 padding 을 가진 스칼라 leaf 가 flex **주축** 에서 padding 만큼 커진다 (실측 `paddingLeft:12px` + 내용 120 → DOM 132 / 엔진 144). shrink-to-fit 과 무관하며 definite 부모에서도 같다. block 부모에서는 자식이 stretch 되어 content 슬롯을 안 읽어 드러나지 않는다. 반환값이 leaf 자신의 최종 layout(=border-box) 과 부모 슬롯(=content-box) 두 소비처를 겸하는 것이 원인이라, 고치려면 두 소비처를 분리해야 한다. 스냅샷: `shrinkToFitInline.browser.test.ts` §잔존.

## 컨테이너 intrinsic — 측정 모드 센티넬 (ADR-169, 2026-07-27 / grid 축 2026-07-28)

컨테이너 flex item 의 intrinsic 은 **엔진이 자기 알고리즘을 측정 모드로 재실행**해 얻는다 (Taffy `AvailableSpace::{MinContent,MaxContent}` / Yoga `MeasureMode` / Blink `ComputeMinMaxSizes` 와 같은 형태). `INDEFINITE_AVAIL(-1)` 옆에 `MIN_CONTENT_AVAIL(-2)` / `MAX_CONTENT_AVAIL(-3)` 센티넬을 두어 `solve_node` 시그니처는 그대로다.

- **소비 지점**: `solve_flex` 의 `is_row` 분기가 **auto-main + 자식 보유 + 스칼라 미공급** item 에 대해 `measure_intrinsic_width` 를 호출해 off 13(`content_main` = max-content)과 off 19(`content_min_main` = 정확 min-content)를 **함께** 채운다. 한쪽만 채우면 긴 텍스트 초과가 악화된다 (ADR-169 G3).
- **캐시**: 노드당 `(mutation_gen, min, max)`. 무효화 기준은 `dirty` 가 아니라 **트리 단위 세대 카운터**다 — `propagate_dirty` 는 이미 dirty 인 조상에서 조기 종료하므로 "dirty ⟹ 캐시 없음" 이 성립하지 않는다. 측정 전후로 서브트리 `layout`/`dirty` 를 스냅샷·복구해 부작용 0 을 유지한다.
- **grid 축도 열렸다 (2026-07-28)** — 종전엔 `subtree_has_grid` 가드로 grid 서브트리를 측정에서 제외했다. `resolve_grid_tracks` 2단계가 음수 available 에서 `fr_size = 0` 을 내 fr·auto 트랙이 붕괴했기 때문이다. 지금은 `solve_grid` 가 미결정 인라인 축을 감지해 트랙을 **자식 기여**로 세우므로(아래 §그리드 자신의 min/max-content) 붕괴 경로가 없고, 가드와 `subtree_has_grid` 헬퍼는 삭제됐다. `containerIntrinsic.browser.test.ts` I/J 는 이연 스냅샷에서 **발산 0** 으로 승격.
- **height 축(column main)은 결함 부재** — 빈도가 아니라 **구조상**이다. 인라인 방향은 블록 박스의 초기 동작이 stretch 라 auto 폭 자식이 available 을 채우지만, 블록 방향은 `height:auto` 가 내용 크기다. "늘어나기만 하는 내용을 고유 크기로 오인" 하는 형태가 세로에서는 성립하지 않는다 (K 케이스 실측 — 컨테이너·형제 정합). K 에 남는 `height:100%` 발산은 flex 분배 후 백분율 재해소 부재로, 별개 영역이다.

### 금지 패턴

- ❌ 캐시 무효화를 `dirty` 플래그에 종속 → `propagate_dirty` 조기 종료로 구멍이 생긴다 (`mutation_gen` 비교가 정본)
- ❌ 측정 후 `mark_subtree_dirty` 로 복구 갈음 → 자손 캐시까지 날아가 중첩 깊이에 지수적
- ❌ 측정 배선을 `is_row` 밖으로 확장 → 세로 축은 결함 부재이며, 확장 시 height-for-width 2-pass 계약(ADR-165)과 충돌

## 증분 skip 의 키는 dirty **와 available** 둘이다 — 재부모화 (2026-07-28)

`solve_node` 는 서브트리가 전부 clean 이면 저장된 layout 을 그대로 돌려준다. 그 값은 **그때 받은 available 에서만** 유효한데, 키가 dirty 하나뿐이면 노드를 **다른 부모로 옮겼을 때** 그 사실이 게이트에 안 잡힌다 — 옮겨온 노드는 자기 style/children 이 그대로라 clean 이기 때문이다.

| 상태             | 부모                                   | 결과                               |
| ---------------- | -------------------------------------- | ---------------------------------- |
| 최초             | flex column + `align-items:flex-start` | 24 (shrink-to-fit)                 |
| GridList 로 이동 | GridList(34)                           | 34 (stretch)                       |
| **undo** (복귀)  | 원래 부모                              | **34** ← 이전 부모 기준이 눌러앉음 |
| 새로고침         | 원래 부모                              | 24 (전체 재빌드라 정상)            |

- 거처는 `TreeNode::last_avail` — 저장된 layout 이 계산될 때 받은 `(avail_w, avail_h)`. 게이트는 `!subtree_has_dirty && last_avail == Some((avail_w, avail_h))`.
- **트리 단위 `last_compute` 로는 못 잡는다** — 그건 root·available 이 바뀔 때만 전체를 무효화한다. 빌더는 page body 가 고정 root 이고 available 도 그대로라 항상 통과한다. 그래서 증상이 "새로고침하면 고쳐지는" 형태로 나타난다.
- `set_children` 은 새 부모와 그 **조상**만 dirty 로 만든다 (`propagate_dirty`). 옮겨온 자식을 dirty 로 만드는 방법도 있지만, available 키가 더 넓게 정확하다 — 부모가 리사이즈돼 자식의 available 만 달라지는 경우도 같이 덮는다.
- **측정 패스 복구 3종 묶음**: `snapshot_subtree`/`restore_subtree` 가 `dirty`·`layout`·`last_avail` 을 같이 되돌린다. 측정은 센티넬 available 로 돌기 때문에 `last_avail` 을 안 되돌리면 키가 측정값으로 오염된다.
- **stretch 자식에서는 안 보인다** — 부모가 자식 폭을 덮어쓰므로 stale 반환값이 소비되지 않는다. 크기를 자식이 정하는 형태(shrink-to-fit / `align-items` non-stretch / auto 폭)에서만 드러난다.
- 회귀 감시: `tree.rs::reparent_invalidates_child_skip` (한 root 아래 두 부모 사이 이동 — root 를 바꾸면 `last_compute` 가 가려 RED 가 안 뜬다).
- 비용: 동일-머신 A/B 로 flex 마이크로벤치 3종 **+8%** (`grow_nowrap` 17.6→19.0µs 등), `tree_solve` 는 depth 12 까지 평탄. 증가분은 **종전에 잘못 skip 되던 재계산이 실제로 도는 몫**이다.

### 돌려주는 값은 `layout` 이 아니라 **직전 반환값**이다 (2026-07-28)

키를 맞춰도, skip 이 **무엇을 돌려주는가**가 따로 틀려 있었다. `solve_*` 는 auto 축에서 **content-box** 를 반환하는데, 그 뒤 배치 단계에서 **부모가 같은 노드의 `layout` 을 border-box 로 덮어쓴다**. skip 이 `node.layout` 을 돌려주면 부모가 `pad+border` 를 **다시** 더한다.

| 상태                      | GridListItem origin (pad 12·border 1) | ListBoxItem (pad 4) | Form (pad 0) |
| ------------------------- | ------------------------------------: | ------------------: | -----------: |
| 정상 (내용 42)            |                                    68 |                  76 |          168 |
| 다른 요소 1회 편집        |                              120→ 146 |                  92 |          168 |
| 2회                       |                                   198 |                 108 |          168 |
| 증가분 = `2×(pad+border)` |                               **+52** |             **+16** |       **+0** |

- 거처는 `TreeNode::last_solved` — `solve_node` 의 **반환값**을 따로 저장하고 skip 은 그것을 돌려준다. 두 return 지점(leaf early return · dispatch tail) 모두에서 기록한다.
- **증상이 "편집한 요소가 아니라 다른 요소가 자란다"** 로 나타난다 — 편집 대상은 dirty 라 skip 되지 않고, 그 **형제/무관 요소**가 skip 대상이기 때문이다. 그래서 원인 요소를 찾을 때 편집한 쪽을 보면 안 된다.
- **패딩 0 인 요소는 무증상**이다(Form). padding/border 를 가진 auto-크기 컨테이너에서만 드러나 컴포넌트별 결함처럼 보인다.
- 빌더는 편집당 `computeLayout` 을 2회 돌리므로(1-pass + Step 4.5) 화면 증가분은 `2×(pad+border)` 다. 엔진 단위 테스트는 1회라 `1×` 로 잡힌다.
- 회귀 감시: `tree.rs::incremental_skip_is_idempotent_for_padded_auto_container` (형제만 3회 바꾸고 skip 대상 높이 불변 단언 — 되돌리면 회당 +26 으로 RED).
- 이 결함은 **기준값도 오염시킨다**: 최초 로드 직후 이미 1회 skip 이 섞여 GridListItem 94(정답 68) / iconButton 40(정답 30) 이었다. "누적" 만 고쳐졌는지 보지 말고 **첫 값이 CSS 계산과 맞는지** 같이 확인할 것.

### grid 는 item 을 두 번 푼다 — `last_avail` 한 칸으로는 둘 다 못 기억한다 (2026-11-19)

`solve_grid` 는 item 마다 행 높이를 재는 1차 solve (`available = (area 폭, 컨테이너 높이)`) 와 셀에 놓는 2차 solve (`available = 셀`) 를 한다. `last_avail` 은 칸이 하나라 두 값이 다르면 서로를 덮고, 다음 계산의 1차는 `AvailChanged` MISS · 2차는 「측정 pass 가 clean 으로 만든 서브트리」 를 되살리는 `mark_subtree_dirty` 로 서브트리 전체를 다시 푼다. 셀 높이 = 컨테이너 available 일 때만 우연히 HIT 였다.

- **드러난 자리 — page 격자**: catalog root 는 page 프레임의 grid 다. 프레임이 화면 높이 고정 px 이던 때는 셀 = available 이라 HIT 였고, 프레임을 내용만큼 (`height: fit-content`, `8ec1eed18` 2026-11-13) 으로 바꾸자 dirty 노드 하나에 **모든 page 서브트리** 를 다시 풀었다. Height 를 px 로 준 body 도 같았다 (셀 1400 ≠ available 1080). 실측 (production · 22 page · 노드 3,317): `computeLayout` 1회 25 ms (변경 없으면 0 ms), 편집 1 step 에 4회.
- **수정**: item 의 1차 결과를 `TreeNode::grid_row_measure = (max(subtree_gen, viewport_gen), area_w, container_h, w, h)` 로 기억한다. 서브트리 · viewport 세대와 available 이 같고 dirty 가 없으면 1차 solve 를 건너뛴다 — 서브트리에는 직전 2차 (셀) 상태가 남아 있어 2차는 `last_avail` 로 HIT 하고, 셀이 달라졌으면 그 키가 MISS 로 잡는다 (건너뛴 item 은 `mark_subtree_dirty` 로 되살리지 않는다). 측정 pass (`measure_depth > 0`) 에서는 쓰지도 기록하지도 않고, 숨김 (`zero_subtree_layout`) 은 지운다.
- **결과**: 엔진 `solve_visits` — 편집 1회에 4 · 8 · 16 page 71 · 135 · 263 → 23 · 27 · 35 (다른 page 는 프레임의 2차 진입 1 = HIT). 22 page 편집 1회 `computeLayout` 25 ms → 1 ms 미만.
- 회귀 감시: `tree.rs::page_grid_edit_leaves_other_pages_unsolved` (page 수 차등 — 되돌리면 64 · 128 증가로 RED) · `page_grid_incremental_edit_matches_fresh_build` (행 높이를 바꾸는 편집 · 둘째 행 편집 · 되돌림이 처음부터 지은 결과와 같다) · catalog 경로 `phase4PageFrames.test.tsx` 「does not lay the other pages out again」.
- 남은 것: flex 의 used-main 재-solve 도 같은 모양 (`mark_subtree_dirty` 뒤 재-solve) 이다 — 한 컨테이너의 자식 범위라 page 안에 머문다.

### 금지 패턴

- ❌ 증분 skip 게이트를 dirty 단독으로 판정 → 재부모화·부모 리사이즈에서 stale 크기 반환
- ❌ skip 이 `node.layout` 을 반환 → 부모가 배치 때 border-box 로 덮어쓴 값이라 `pad+border` 가 매번 재가산된다 (`last_solved` 가 정본)
- ❌ 재부모화를 `set_children` 에서 자식 subtree dirty 마킹으로만 해결 → available 이 바뀌는 다른 경로(부모 리사이즈)는 여전히 샌다
- ❌ 측정 패스 복구에서 `last_avail`·`last_solved` 누락 → 센티넬 available 과 측정 반환값이 키·값에 남아 이후 solve 판정이 오염된다
- ❌ 이 증상을 store/canonical 문제로 진단 → 새로고침으로 정상값이 돌아오면 **레이아웃 캐시**다 (데이터는 멀쩡 — store·canonical 스냅샷 diff 로 1분 안에 배제된다)
- ❌ 자라는 요소를 컴포넌트 결함으로 진단 → padding 유무로 갈릴 뿐이라 "컬렉션 item 만 이상하다" 로 잘못 귀속된다

## 컨테이너의 `width: min/max/fit-content` 는 엔진이 **측정으로** 해소한다 (CSS-SIZING-3 §5, 2026-07-28)

키워드 폭은 "부모가 주는 available" 이 아니라 **자기 내용의 min/max-content** 다. 종전 엔진은 이 값을 부모 intake 의 `CONTENT` 센티넬로만 처리해서, 실제 소비된 값이 일반 solve 의 **content bounding box** (auto 자식이 stretch 된 폭까지 포함) 였다.

| 자식 종류        | `width:min-content` 의 소비값    | Chrome | 구 엔진 |
| ---------------- | -------------------------------- | -----: | ------: |
| 확정 폭 자식     | min==max==bbox — **우연히** 일치 |     90 |      90 |
| 측정 스칼라 leaf | stretch 폭이 bbox 를 밀어 올린다 |     50 | **300** |

두 줄이 갈린다는 것이 진단의 핵심이었다 — 확정 폭 대조군이 없으면 "엔진이 키워드를 무시한다" 로 **잘못 귀속**된다 (실제로는 처리하되 스칼라 기여를 못 읽는다).

- 거처는 `solve_node` — `resolve_self_size` 직후, clamp **앞**. `width_intrinsic_keyword` 가 키워드를 알아보면 `measure_intrinsic_width` 로 해소해 `explicit_w` 로 굳힌다. `fit-content` 는 `clamp(min-content, stretch-fit, max-content)` (available 미결정이면 max-content).
- **측정 패스 안에서는 재진입하지 않는다** — 키워드가 요구하는 모드로 상속 센티넬을 **갈아끼운다** (§5.2: min-content 상자의 max-content 기여도 min-content 다). 측정 안에서 측정을 부르면 캐시 계약이 깨진다.
- **grid 는 제외** — §12.5 트랙 경로가 자체로 처리한다(아래 §그리드 자신의 min/max-content). 여기서 선해소하면 확정 폭을 `fr` 이 재분배해 §12.7.1 계약과 충돌한다 (probe 실측으로 grid 갈래는 이미 정합).
- **TS 선해석은 제거됐다**: `enrichWithIntrinsicSize` 의 폭 주입 통과 게이트가 grid 한정(`isIntrinsicGrid`)에서 **자식 보유 컨테이너 전체**(`isIntrinsicContainer`)로 넓어졌다. `calculateContentWidth` 근사가 엔진의 정확값을 덮고 있었다 (실측 손자 70px 를 품은 block 의 `fit-content`: DOM 70 / 주입값 80). **합성 leaf(INLINE_BLOCK/CIRCLE — 자식 0)는 주입 잔존** — 엔진이 그 content 를 모른다.
- fixture: `basicAxisContainerSize.browser.test.ts` (ADR-170 격자 1). 민감도 — 엔진 해소를 되돌리면 109키 재발산 / TS 선해석을 되살리면 pipeline 20키 재발산.

### 금지 패턴

- ❌ 키워드 폭을 부모 intake 의 `CONTENT` 센티넬로만 처리 → 소비값이 stretch 포함 bbox 가 된다
- ❌ 측정 패스 안에서 `measure_intrinsic_width` 재진입 → 센티넬 교체가 정본
- ❌ grid 컨테이너의 키워드를 `solve_node` 에서 선해소 → `fr` 재분배로 §12.7.1 붕괴
- ❌ TS 에서 컨테이너 키워드를 px 로 주입 → 근사가 엔진 정확값을 덮는다 (합성 leaf 만 예외)
- ❌ 키워드 발산을 확정 폭 자식만으로 진단 → 그 갈래는 우연히 정합이라 결함이 안 보인다

## 그리드 자신의 min/max-content — 여유가 없을 때의 트랙 sizing (CSS-GRID-1 §12.5–§12.7.1, 2026-07-28)

인라인 축이 미결정이면 **나눠 줄 여유가 없다**. 세 진입이 같은 상태이고 한 경로로 모인다:

| 진입                         | 예                                   |
| ---------------------------- | ------------------------------------ |
| 측정 모드 센티넬             | flex item 의 shrink-to-fit base size |
| `width` 가 intrinsic 키워드  | `width: max-content` 인 그리드       |
| 상속 available 이 indefinite | 미결정 폭 컨테이너 안의 그리드       |

판정은 `solve_grid` 의 `inline_intrinsic` 한 곳. `Some(mode)` 면 트랙을 자식 기여로 세워 **px 로 확정**하고 `container_w` 를 그 합으로 둔다 — 이후 경로는 definite 컨테이너를 받은 것과 똑같이 돈다.

| 트랙             | min-content 모드 | max-content 모드                 |
| ---------------- | ---------------- | -------------------------------- |
| `px`             | 그 값            | 그 값                            |
| `%`              | min-content 기여 | max-content 기여 (`auto` 동형)   |
| `auto`           | min-content 기여 | max-content 기여                 |
| `min-content`    | min-content      | min-content                      |
| `max-content`    | max-content      | max-content                      |
| `fit-content(L)` | min-content      | clamp(min, L, max)               |
| `minmax(a,b)`    | a 의 base        | b 의 상한 (b 가 fr 이면 §12.7.1) |
| `fr`             | min-content 기여 | flex factor × used fraction      |

- **`%` 는 `auto` 처럼 동작한다** — 백분율의 기준이 지금 구하려는 크기 자신이라 해소할 수 없다 (실측 `50% auto` / max-content → 180 = `auto auto` 와 동일).
- **min-content 모드에서 `fr` 은 펴지 않는다** — base 그대로다 (실측 `3fr 1fr` → 70). §12.7.1 의 used flex fraction 은 max-content 모드에서만 돈다: 후보는 (a) 각 flexible 트랙의 base ÷ factor(factor ≤ 1 이면 base 그대로), (b) 그 트랙 아이템의 max-content 기여 ÷ Σfactor(Σ < 1 이면 1 로 본다). 실측 — `3fr 1fr` uff 60 → 180·60 / `0.5fr 0.5fr` uff 120 → 60·60.
- **재계산해도 값이 안 변해야 한다** (2026-07-28 정정 — 구 "fr 은 얼리는 것이 맞다" 는 폐기). 컨테이너 확정 후 트랙을 다시 세우면 `1fr 1fr` / min-content 가 35·35 로 갈라졌는데, 그건 fr 분배가 §12.7.1 의 "base 를 밑도는 fr 은 inflexible 로 freeze 후 재시작" 을 안 돌던 탓이다. 지금은 재계산이 40·30 을 그대로 재현하므로 **얼릴 이유가 없다** (§shrink-to-fit 의 재진입).
- **컨테이너 폭은 트랙 extent** 다 — 셀 bounding box(`max_right`)는 자식이 **점유한** 칸까지라 빈 트랙이 빠진다 (실측 `1fr 1fr` + 자식 1개 / max-content → DOM 240, 점유 셀 기준이면 120). definite 경로의 `max_right` 는 기존 계약 유지.
- **인라인 축은 stretch-fit 도 definite** 다 — block-level `width:auto` 는 containing block 을 채우므로(§10.3.3) §12.8 stretch 대상이다. 그 구분을 `inline_intrinsic` 이 준다(`Some` = shrink-to-fit). **블록 축은 아니다** — `height:auto` 는 내용 크기라 진짜 미결정 (§여유가 없는 것과 음수인 것은 다르다).
- **TS 는 컨테이너의 intrinsic 키워드를 선해석하지 않는다** — grid 는 트랙을 몰라 자식 폭 합 근사를 냈고(실측 자식 120·60 / `auto auto` → DOM 180, 주입값 80), 2026-07-28 부터 **자식을 가진 컨테이너 전체**가 같은 판정이다 (§컨테이너의 `width: min/max/fit-content`).
- Chrome 실측 fixture: `gridContainerIntrinsic.browser.test.ts` (engine 키워드 47 + flex item 11 + 규칙 2 + `%` 트랙 내부 배분 5, pipeline 6). 민감도 — intrinsic 경로 차단 5 red / §12.7.1 제거 25 red / 트랙 extent → 셀 bbox 4 red / stretch-fit 게이트 축소 1 red / TS 선해석 복원 6 red.
- **구 잔존 해소 (2026-07-28)**: `%` 트랙의 **내부 배분**은 재진입 freeze 제거로 함께 풀렸다 (`50% auto` / max-content → DOM 90·90 = 엔진). 확정 폭으로 재진입하면 `%` 가 그 폭에 해소되고 `fr` 은 §12.7.1 이 같은 값을 재현하므로, "트랙 sizing 2-pass 재설계" 로 봤던 것이 실은 base 공급 하나였다. 스냅샷이던 5케이스는 정합 단언으로 승격됐다.

### 금지 패턴

- ❌ 미결정 available 을 그대로 `resolve_grid_tracks` 에 넘기기 → `remaining.max(0.0)` 이 0 을 내 fr·auto 트랙이 붕괴한다 (ADR-169 이 grid 를 이연했던 바로 그 경로)
- ❌ `fr` 분배에서 §12.7.1 freeze-restart 생략 → base 를 밑도는 트랙이 균등 분배로 눌려 재계산마다 값이 갈린다 (35·35 vs 40·30)
- ❌ intrinsic 컨테이너 폭을 셀 bounding box 로 산출 → 빈 트랙이 빠진다
- ❌ 블록 축(`align_content`)에 stretch-fit definite 완화를 적용 → `height:auto` 는 진짜 미결정이다
- ❌ TS 에서 컨테이너의 `min-content`/`max-content`/`fit-content` 를 px 로 선해석해 주입 → 근사가 엔진 결과를 덮는다 (grid 는 트랙을, flex/block 은 자식 stretch 를 모른다)

## 그리드 컨테이너의 블록 크기는 **행 트랙 extent** 다 (CSS-GRID-1 §11.1, 2026-07-28)

`height:auto` 그리드의 높이는 자식 셀들의 bounding box 가 아니라 **행 트랙 합 + row gap + 자기 padding/border** 다. 종전 엔진은 `max_bottom`(셀 bbox)을 썼고, 그건 CSS 와 **두 방향으로** 어긋난다.

| 형태                       | 셀 bbox | CSS (트랙 extent) |
| -------------------------- | ------: | ----------------: |
| 30px 행 + 20px 자식        |      20 |            **30** |
| 30px 행 + 100px 자식(넘침) |     100 |            **30** |
| `30px 40px` + 자식 1개     |      20 |  **70** (빈 트랙) |
| 자식 `marginBottom:50px`   |      10 |            **30** |

넘치는 자식은 흘러넘치고(`overflow` 소관), 빈 트랙도 자리를 차지하며, margin 은 트랙을 늘리지 않는다 — "트랙이 크기를 정하고 자식은 그 안에 놓인다" 는 한 규칙의 세 얼굴이다.

- **미결정 블록 축의 행 토큰은 전부 자식 기여로 세운다** — 인라인 축의 §12.5–§12.7.1 과 같은 규칙(위 §그리드 자신의 min/max-content). `1fr`/`%` 는 나눠 줄 여유가 없어 content 크기가 되고, `minmax(auto,60px)` 는 §12.6 으로 상한까지 자란다. **두 변경은 한 묶음**이다: 종전엔 `1fr` 이 상속 available 로 0 이 되고 그 0 위에서 셀 bbox 가 우연히 CSS 값과 맞았다 — extent 로 바꾸면 그 우연이 사라진다.
- 블록 축은 **min-content == max-content** 다 (`(h, h)` 공급). 높이는 폭이 정해진 뒤의 내용 크기 하나뿐이다.
- 반환값은 **content-box** 다 — 부모 커널(`write_block_item` off 15 `content_h` 등)이 자식의 pad_border 를 더한다. 여기서 `own_pb_v` 를 더하면 이중 계산이다(실측 padding 12 → 42 대신 54).
- **행 목록 = 명시 토큰 ++ 암묵 토큰**. 암묵 행 크기는 `grid-auto-rows` 가 정하고(기본 `auto`, 여러 값이면 **첫 암묵 행부터** 순환), 자식이 쓰는 최대 row 까지 만든다. 종전엔 명시 토큰이 하나라도 있으면 암묵 행을 안 만들어 범위 밖 자식이 크기 0 트랙에 얹혔다 — 같은 y 에 겹치고 컨테이너도 짧아진다(실측 `30px` 1행 + 자식 3개: DOM 70 / 엔진 50). 암묵 **행**은 row-flow 에서만 생긴다 — col-flow 는 행을 명시 트랙으로 고정하고 열을 늘린다(그 확장은 grid.rs 소관).
- **자식 → 트랙 매핑은 `grid::resolve_child_cells`** (실제 배치) 로 구한다. 트랙을 재려면 어느 자식이 어느 트랙에 있는지 알아야 하는데, 거기엔 CSS §8.5 커서 규칙(definite column 이 커서보다 왼쪽이면 다음 행)이 들어간다. `i / col_count` 근사는 그걸 몰라 **측정한 행과 배치된 행이 갈린다** (실측: definite-column 자식 2개가 CSS 는 2행인데 근사는 1행 → DOM 400 / 근사 200). `place_children` 과 **같은 함수**를 쓴다.
- Chrome 실측 fixture: `gridContainerBlockSize.browser.test.ts` (engine 30 + pipeline 16 + 잔존 1). 민감도 — 트랙 extent 되돌림 25 red / 미결정 축 기여 해소 무력화 130 red / 암묵 행 생성 무력화 4 red / 배치 매핑 근사 복원 6 red.
- **잔존**: 자식이 **없는** 그리드는 트랙을 세우지 않는다 — `solve_node` 가 in-flow 자식 0 이면 leaf 로 조기 반환해 `solve_grid` 자체가 안 돈다(실측 `30px 40px` → DOM 70 / 엔진 0). 같은 방향의 미구현이지만 거처가 트랙 sizing 이 아니라 dispatch 다.

### 금지 패턴

- ❌ 컨테이너 크기를 셀 bounding box(`max_bottom`/`max_right`)로 산출 → 빈 트랙 누락 + 넘치는 자식을 따라 늘어남
- ❌ `final_h` 에 `own_pb_v` 를 더해 border-box 로 반환 → 부모 커널이 또 더한다 (auto 축 반환은 content-box 계약)
- ❌ 미결정 블록 축에서 `1fr`/`%` 행을 상속 available 로 해소 → 없는 여유를 나눈다
- ❌ 명시 행이 있을 때 암묵 행 생성을 건너뛰기 → 범위 밖 자식이 크기 0 트랙에 겹친다
- ❌ 자식 → 트랙 매핑을 `i / col_count` 로 근사 → 측정한 행과 배치된 행이 갈린다 (`resolve_child_cells` 가 정본)
- ❌ col-flow 에서 암묵 **행**을 늘리기 → 행은 명시 트랙 고정, 늘어나는 건 열이다

## 교차축 라인 cross 는 컨테이너 cross **대입** (CSS-FLEXBOX §9.4 step 8, 2026-07-27)

single-line(`flex-wrap:nowrap`) + definite cross 컨테이너에서 flex 라인의 outer cross size 는 컨테이너의 inner cross size **그 자체**다 — "**is** the flex container's inner cross size". `flex.rs::flex_layout` 의 라인 승격은 `max` 가 아니라 대입이어야 한다.

- `max` 로 라인을 아이템에 맞춰 키우면 `align-items:stretch` 가 그 커진 라인을 채워 **auto-cross 아이템이 내용까지 자란다**. CSS 는 컨테이너에서 자르고 내용이 라인 밖으로 흘러넘친다. 실측: 확정 높이 100 밴드 + `height:auto` 자식 + 내용 300 → DOM 100 / 구 엔진 300 (row·column 동형, 파이프라인까지 전파).
- `align-items:flex-start` 는 아이템이 자기 크기를 유지하므로 **종전에도 정합**이었다 — 증상이 stretch 에서만 나오는 이유. 확정 밴드 + auto 자식은 프리셋 row 레이아웃의 기본 형태라 라이브 도달 가능.
- **사각지대였다가 닫혔다**: `flexSweep` 가 오래 definite cross 를 줄 합보다 **크게**만 잡아 양수 free space 조합만 훑었고, 정렬 결함 3건이 전부 거기 있었다. 2026-07-27 에 음수 free space 축을 더해 1152 조합(교차축 576 + main 576)으로 확장했다 — `CROSS_SIZE`에 `definite-overflow`, main 축에 `MAIN_SPACE`.

## 넘칠 때의 정렬 — 위치 정렬은 음수 offset, 분배 정렬은 fallback (CSS-ALIGN-3 §4.2/§4.4, 2026-07-27)

여유 공간이 **음수**(내용이 컨테이너보다 큼)일 때 정렬은 두 계열로 갈린다. 3축(`justify-content` / `align-items` / `align-content`) 모두 동형이고, 한 계열의 값만으로 처리하면 반대쪽이 깨진다.

| 계열                                     | 음수 여유에서                      | 엔진 표현                                   |
| ---------------------------------------- | ---------------------------------- | ------------------------------------------- |
| **위치** (`center` / `flex-end`)         | 그대로 음수 offset (기본 `unsafe`) | `*_raw` (클램프 없는 값)                    |
| **분배** (`space-between/around/evenly`) | fallback → start 처럼 배치         | `*_free` (`.max(0.0)` 유지)                 |
| **`align-content: stretch`**             | 라인 부풀리기 없음                 | `.max(0.0)` 유지 (`stretch_extra > 0` 조건) |

- 분배값의 `.max(0.0)` 은 **결함이 아니라 정답**이다 — Chrome 실측에서 `space-between/around/evenly` 는 음수 여유에서 셋 다 start(0). 지우면 라인/아이템이 역방향으로 겹친다.
- `align-items` 에는 분배값이 없어 `place_line_cross_axis` 의 `cross_free` 는 클램프 없이 쓴다.
- Chrome 실측 기준값 — 컨테이너 100 / 아이템 300: `center` −100, `flex-end` −200. 컨테이너 cross 60 / 두 줄 합 100: `align-content:center` 줄 y = −20·30, `flex-end` = −40·10.
- Chrome 실측 fixture 2종 — **역할이 다르니 둘 다 갱신할 것**:
  - `crossAxisOverflow.browser.test.ts` — 규칙별 **기대 좌표를 명시**로 잠근다 (교차축 13 · main 6 · align-content 6 · 미결정 main 6 × engine·pipeline 2 leg). "무엇이 몇으로 틀렸나" 를 읽는 쪽.
  - `flexSweep.browser.test.ts` — 파라미터 격자를 **넓게** 훑는다 (1152 조합). "어딘가 틀렸다" 를 잡는 쪽. 음수 여유 조합의 민감도 실측: 라인 cross 승격을 `max` 로 되돌리면 교차축 48/576 red, 정렬 클램프를 되살리면 교차축 80/576 + main 32/576 red.

### 여유가 **없는 것**과 음수인 것은 다르다 — 미결정 main 센티넬 (2026-07-27)

여유 공간은 **definite main size 에서만** 산출된다 (CSS §9.7). `flex-direction:column` + `height:auto` 처럼 main 축 크기가 미결정이면 컨테이너가 내용으로 축소되므로 여유라는 개념 자체가 없고, `justify-content` 6종은 **전부 no-op** 이다. 위의 "음수 여유" 규칙과 **다른 상황**이다.

- 엔진은 미결정 main 을 **음수 센티넬**(`INDEFINITE_AVAIL = -1`)로 받는다. 그대로 빼면 `-1 − 내용합` 이라는 **가짜 음수 여유**가 생겨 위치 정렬이 자식을 컨테이너 **위로** 밀어내고, auto height 는 밀려난 만큼 줄어든다.
- 센티넬 가드는 main 축 소비 지점 **전부**에 있어야 한다: `resolve_flexible_lengths` / `collect_lines` / `place_line_main_axis` / main 축 auto margin 흡수(`tree.rs`). 셋은 원래 있었고 `place_line_main_axis` 만 없었는데, 분배값의 `.max(0.0)` 이 **결과적으로** 가려주고 있었다 — 위치 정렬에서 클램프를 걷어내자 드러났다.
- **실측(ListBoxItem origin)**: catalog `containerStyles.justifyContent:center` + `height:auto` 행에서 자식이 `(−1 − 76)/2 = −38.5` 만큼 위로 밀려 아이콘/라벨/설명이 행 밖으로 나가고 높이가 84 → 45.5 로 축소. `justifyContent` 가 없는 GridListItem 은 무증상이라 **비대칭**으로 나타났다.
- **`flexSweep` 는 이 축을 못 잡는다** — 컨테이너 main 을 항상 확정으로 주기 때문에 결함이 있어도 1152 조합 전부 green (실측). 미결정 main 은 `crossAxisOverflow.browser.test.ts` 의 `INDEFINITE_MAIN_CASES` 가 유일한 감시자다(되돌리면 center/end × 2 leg = 4 red).
- cross 축에는 같은 함정이 없다 — `place_line_cross_axis` 가 받는 `this_line_cross` 는 definite 면 컨테이너 cross, 아니면 라인 내용 max 라 **항상 실값**이다. `align_content` 는 `cross_is_definite` 로 이미 분기한다.

**grid 도 같은 규칙이되 표현이 다르다** — `solve_grid` 는 `height:auto` 일 때 트랙 sizing 을 위해 **상속 available 을 `container_h` 로 대입**한다(센티넬이 아니다). 그래서 `align-content` 여유를 `container_h − 트랙합` 으로 잡으면 없는 공간을 나눠 넣는다. 판정 기준은 `explicit_h > 0.0`(자기 height 가 definite) 이고, 그렇지 않으면 `align_content` 를 빈 문자열로 눌러 전달한다.

- **실측(2026-07-27)**: `height:auto` + `align-content:center` 그리드에서 트랙이 `(600−70)/2 = 265` 아래로 밀리고 컨테이너 높이가 `70 → 335`. `space-between` 은 `560 / 600`.
- 인라인 축(`justify-content`)은 대상 아님 — block 레벨 stretch 로 폭이 늘 definite 이다. shrink-to-fit 그리드가 생기면 그때 같은 판정을 붙인다.
- **잔존**: definite 높이 + auto 행에서 `align-content: normal`(= grid 에선 `stretch`)의 **auto 트랙 균등 분배**는 미구현. 실측 차이는 `gridAlignContent.browser.test.ts` 의 스냅샷(DOM 95 / engine 30)이 고정한다.

### 금지 패턴

- ❌ 라인 cross 승격을 `this_line_cross.max(available_cross)` 로 재도입 (§9.4 step 8 은 대입)
- ❌ 넘치는 아이템을 라인/컨테이너 크기로 **자르는** 보정 — 넘침은 흘러넘치는 것이 정상이고, 자르는 것은 `overflow` 소관
- ❌ 위치 정렬(center/end)에 클램프된 여유(`.max(0.0)`) 사용 → overflow 에서 조용히 start 로 무너진다
- ❌ 분배 정렬·`align-content:stretch` 에 클램프 없는 여유 사용 → 음수 분배로 역방향 겹침
- ❌ 두 계열을 한 변수로 통일 (`free_main`/`free_main_raw`, `cross_free`/`cross_free_raw` 쌍이 정본)
- ❌ main 축 available 을 **센티넬 가드 없이** 소비 (`available_main - total` 직접 사용) → 미결정 main 에서 가짜 음수 여유
- ❌ grid `align-content` 여유를 `container_h` 로 산출 (`height:auto` 면 상속값이라 가짜 여유) → `explicit_h > 0.0` 판정 필수
- ❌ 미결정 main 결함을 `flexSweep` 로 검증했다고 판단 — 그 격자는 main 을 항상 확정으로 준다

## 백분율 크기 — 두 축의 "definite" 조건이 다르다 (2026-07-27)

`%` 크기는 containing block 의 해당 축이 definite 일 때만 해소되고, 아니면 `auto` 다. **성립 조건이 축마다 다르다**:

| 축             | 부모가 definite available 을 내려주면 | 근거                                           |
| -------------- | ------------------------------------- | ---------------------------------------------- |
| 인라인 (width) | **확정**                              | block 레벨 자식은 부모 폭으로 stretch          |
| 블록 (height)  | **미확정**                            | `height:auto` 는 내용 크기 — 세로 stretch 없음 |

- 판정은 `explicit_h > 0.0` 이다 — 상속 available(`avail_h >= 0`)은 높이를 확정하지 않는다 (CSS §10.5). **단 `explicit_h` 자리에는 명시 높이만 오는 것이 아니다** (ADR-206, 2026-09-07): 부모 배치가 그 축을 확정한 used 값도 같은 자리다 — 아래 §늘어난 크기.
- **게이트는 두 경로에 다 있어야 한다** — `%` 를 푸는 ctx (`cross_ctx`/`main_ctx`) 와 **자식 재귀 solve 에 내려주는 available** (`child_containing_h`). 한쪽만 막으면 자식이 자기 `solve_node` 에서 상속 available 로 다시 해소한다. `solve_block` 은 원래 두 곳 다 있었고 `solve_flex` 는 둘 다 없었다.
  - 민감도 실측: ctx 게이트만 되돌리면 8 red(row 만), 재귀 available 게이트만 되돌리면 16 red(row+column).
- 폭 축의 `avail_w >= 0` 조항은 **유지**한다 — 지우면 stretch 부모 안의 `width:100%` 손자가 다시 수축한다 (DatePicker 2026-07-14). `percentSize.browser.test.ts` 의 `SHRINK_WRAP_CASES` 가 양쪽(stretch/shrink-wrap)을 같이 잠근다.
- **실측(2026-07-27)**: `flex(row, width:300, height 미지정)` 안의 `height:50%` 자식이 상속 600 의 절반인 300 (DOM 0). 컨테이너도 그만큼 부풀었다.

### 금지 패턴

- ❌ 두 축을 한 규칙으로 묶어 `explicit || avail >= 0` 판정 → 블록 축에서 가짜 확정
- ❌ `%` ctx 만 막고 자식 재귀 available 은 그대로 전달 (또는 그 반대) → 한 경로로 새어 나간다
- ❌ 폭 축에서 `avail_w >= 0` 제거 → stretch 부모의 `width:100%` 수축 회귀

### 늘어난 크기는 definite 다 — stretch · grid area · post-flexing main · aspect 전송 (ADR-206 Phase 1, 2026-09-07)

위 게이트는 "상속 available 은 확정이 아니다" 를 말할 뿐, **부모 배치가 확정한 used 크기**까지 미확정으로 두면 안 된다. CSS 는 셋을 definite 로 규정한다 — flexbox §9.8 (stretch 된 item 의 cross · definite 컨테이너의 post-flexing main), grid §6.6 (grid area), CSS-SIZING-4 §5.2.2 (aspect 전송값은 `%` base, 상자는 내용 하한). 종전 엔진은 `explicit_h` 에 style 명시값만 실어 2단 (부모 stretch → item → 손자 `%`) 부터 전부 0 이었다 — ADR-170 격자는 1단만 잠갔다.

| 케이스 (Chrome 실측 2026-09-07)                                             |        Chrome |     구 엔진 | 경로                                     |
| --------------------------------------------------------------------------- | ------------: | ----------: | ---------------------------------------- |
| `flex row h200` > item(auto) > `h50%` (F5)                                  |           100 |       **0** | (a) 단일 라인 stretch                    |
| 위 item 이 `flex row` 이고 손자 auto h                                      |           200 |       **0** | (a) 중첩 stretch                         |
| `flex-wrap: wrap` 2 라인 (W3) / `align-content: stretch` 분배 (W4)          |     50 / 57.5 |       **0** | (b) multi-line — 분배 뒤 라인            |
| `row minHeight 400` (height auto) > item > `h50%`                           |           200 |       **0** | (b) 3.7 min/max 확정 cross               |
| `column h200` > item `flexGrow 1` > `h50%` · h300 > item(내용 100) > `h50%` |      100 · 50 |       **0** | (c) post-flexing main                    |
| `grid rows 200px` > item > `h50%` (B1d) · auto row + 내용 100               |      100 · 50 |       **0** | grid area                                |
| `w300 aspect 2` > `h50%` (B6c) · 내용 200 초과                              | 75 · 상자 275 | **0** · 200 | aspect `%` base (상자는 max(전송, 내용)) |
| stretch item `aspect 1` + width auto                                        |       200×200 |      40×200 | stretch cross → aspect h→w 전송          |

- **채널은 style 이 아니라 배치 결과다** — `TreeNode.definite_h` (per-solve 입력, 부모가 `solve_node` 직전에 넣고 진입부가 `take()`). `explicit_h` 가 auto 일 때 그 자리를 채우므로 기존 두 게이트 · `cross_ctx`/`main_ctx` · grid definite 분기 · min/max clamp 가 **한 줄도 안 바뀌고** 열린다. `NodeStyle` 55 필드 무변경. 증분 skip 키에 `last_definite_h` 가 셋째로 들어간다 (같은 available 이어도 definite 입력이 다르면 손자 `%` 가 다르다).
- **(a) 단일 라인 row 의 definite cross 는 커널 전에 안다** (§9.4 step 8·11) — `stretch_definite[i]` = inner cross − cross margin 을 1차 solve 에 넣는다. 재-solve 0. 조건: align-self 가 stretch 로 해소 · height auto · cross margin auto 없음 (`flex_item_stretches_block_cross`).
- **(b) 커널 뒤에야 아는 cross** (wrap 의 분배 뒤 라인 · 3.7 이 min/max 로 확정한 cross) 는 used cross 로 한 번 더 푼다 — **커널은 다시 돌리지 않는다** (item 상자는 `out`, 재-solve 는 그 안만). 소비자 (`%` 블록 크기 또는 자식 있는 flex/grid 자손 — `definite_consumer_flags`, `mutation_gen` 캐시) 가 있는 item 만.
- **(c) column definite 컨테이너의 post-flexing main** 은 3.5 재-solve 에 `Some(used_main)` 으로 싣는다. used == content 인 item 도 `%` 자손이 있으면 다시 푼다 — 단 **content 슬롯 (13/14) 은 갱신하지 않는다** (flex base size 는 `%`→auto 의 1차 content 기여, Chrome 도 같다). 소비자 없는 item 은 건너뛴다 — 전부 다시 풀면 column 중첩 깊이에 2^d (ADR-169 G4 재발).
- **grid area** 는 셀 solve 직전에 stretch 판정 (align stretch · height auto/키워드 아님 · auto margin 없음) 이면 셀 − margin 을 넣는다. auto row 도 트랙 확정 뒤라 definite 다.
- **aspect 전송값은 `pct_base_h`** — 상자 자신은 auto 로 풀어 내용 하한 (§5.2.2) 을 받고, 자식 `%` 의 containing block 만 전송값이다 (`child_containing_h` · `cross_ctx` · `main_ctx` 가 읽는다). 전송값이 내용을 이겨 상자를 키우면 `self_collapsing=false` 를 같이 내려야 한다 — 남기면 block intake 코드 2 가 높이를 0 으로 되돌린다 (실측 `ratio 2` + 내용 0 → 150 대신 0).
- Chrome 은 §9.8 본문의 "single-line" 한정과 달리 **multi-line 도 확정**으로 본다 (W3·W4). oracle 은 Chrome.
- 대조군 (채널이 가짜 확정을 만들지 않음): align-items/align-self start · cross margin auto · height auto 부모 · grid align start → 전부 0 유지. 게이트 `percentSize.browser.test.ts` §ADR-206 (positive 12 · 대조군 9, baseline positive 전부 RED) · `containerIntrinsic` K (ADR-169 잔존 Δ40 → 0) · unit `adr206_*` 7 · golden N11·N12.
- bench `tree_solve` depth 12 median 27.7 → 28.2 µs (+1.5 %, 3-run 평균 · G3 상한 +5 %).

#### 금지 패턴

- ❌ definite 채널을 `NodeStyle` 필드나 style 문자열 (`height: Npx` 주입) 로 흉내 → 원복 잊으면 style 이 오염되고 skip 키에 안 잡힌다. 채널은 per-solve 입력 + `take()`.
- ❌ (b)/(c) 재-solve 를 소비자 게이트 없이 전 item 에 → 중첩 깊이 2^d (ADR-169 G4 사고 형태).
- ❌ (c) 재-solve 결과로 content 슬롯을 덮기 → base size 가 used 로 바뀌어 3.6 재분배가 달라진다.
- ❌ multi-line 을 §9.8 문장대로 미확정 처리 → Chrome 과 갈린다 (W3 50 / W4 57.5).
- ❌ aspect 전송값을 `explicit_h` 로 굳혀 dispatch → flex column 이 전송값으로 shrink 한다. `%` base 와 상자 크기는 다른 채널이다.

## flex item 재-solve 는 **자기가 푼 available** 을 기준으로 한다 — `%` 의 세 번째 누수 경로 (2026-07-28)

`solve_flex` 3.5 는 item 의 used main 이 1차 solve 때 쓴 available 과 다르면 그 item 을 다시 푼다. 이 재-solve 는 `used_main` 을 **상속 available 로 내려주므로**, 발생 조건이나 override 범위가 틀리면 위 §백분율 규칙의 두 게이트를 **우회한다** — 게이트가 있어도 `%` 가 컨테이너의 content 크기에 풀린다.

| 결함                            | 형태                                  | Chrome | 구 엔진 |
| ------------------------------- | ------------------------------------- | -----: | ------: |
| fallback 이 음수 센티넬         | `column(h:auto)` 안의 `h=50%`         |     50 |  **25** |
| override 가 "해소된 값" 만      | `h=50% + maxH40`                      |     40 |  **20** |
| 커널 `cross_definite` 가 명시만 | `column(w:auto)` 안 auto-cross 스칼라 |    300 |  **90** |

- **fallback = 자식이 실제로 solve 된 main available**, 그것이 미결정이었으면 **content 크기**. 종전엔 음수 센티넬을 기준으로 잡아 auto 컨테이너에서 **항상** 재-solve 가 발생했고, 그 재-solve 가 위 누수를 열었다. 고치면 `used == content` 라 불필요 재-solve 자체가 사라진다 — 게이트 우회 경로가 소멸하는 형태다.
- **override 는 auto 가 아닌 모든 main 스타일**에 건다. "해소된 값" 만 override 하면 `main_ctx` 에서 못 푼 `%` 가 style 에 남아 재-solve 의 상속 available(=clamp 된 used 40)에 다시 풀린다 (`h=50%+maxH40` → 20. CSS 는 `%` → auto → content 50 → clamp 40).
- **커널 `cross_definite` 는 `cross_definite_self` 와 같아야 한다.** column 컨테이너의 cross(=width)는 명시가 없어도 block-level stretch 로 확정이다(§백분율 (b) 인라인 축). 커널 플래그만 `explicit_w` 를 보면 라인 cross 가 content 로 떨어지고, §9.4 step 11 stretch 가 auto-cross leaf 를 거기까지만 늘린다. **row cross(=height)는 블록 축이라 명시만 확정** — 축 비대칭은 유지된다.
- fixture: `basicAxisContainerSize.browser.test.ts` (ADR-170 격자 1). 민감도 — fallback 되돌리면 198키 / override 축소 12키 / `cross_definite` 되돌리면 12키 재발산.

### 금지 패턴

- ❌ 재-solve 발생 판정을 자식이 **받은** available 이 아니라 부모가 계산한 센티넬로 → auto 컨테이너에서 상시 발생
- ❌ 재-solve override 를 "해소된 값" 으로 한정 → 미해소 `%` 가 상속 available 에 다시 풀린다
- ❌ 커널 cross definite 판정을 `explicit_w` 단독으로 → column 의 stretch 확정 폭을 놓친다
- ❌ 이 누수를 §백분율 게이트 결함으로 진단 → 게이트는 정상이고 우회 경로가 문제다

## `margin: auto` 는 정렬보다 먼저 여유를 가져간다 — 흡수 단위는 **라인** (CSS-FLEXBOX-1 §8.1, 2026-07-27)

auto margin 은 해당 축의 양의 여유를 흡수하고, 그 결과 그 축의 정렬 속성은 **무효**가 된다. 세 규칙이 한 묶음이라 하나만 넣으면 나머지가 어긋난다:

| 규칙         | 내용                                                                      |
| ------------ | ------------------------------------------------------------------------- |
| §9.6 step 13 | cross auto margin 이 **라인** cross 여유를 균등 흡수 (음수 여유면 0)      |
| §9.6 step 14 | cross margin 중 하나라도 auto 면 `align-self` 무효                        |
| §9.4 step 11 | `stretch` 는 cross margin 이 **둘 다 auto 가 아닐 때만** 적용 (크기 유지) |
| §8.1 (main)  | main auto margin 흡수 시 `justify-content` 무효                           |

- **거처는 flex 커널** (`flex.rs::place_line_main_axis` / `place_line_cross_axis`) — 흡수량이 그 라인의 여유와 라인 cross 에 달려 있어 라인을 소유한 층이 아니면 계산할 수 없다. 구 구현은 tree.rs 후처리(step 3.8)로 main 축만, 그것도 **단일 라인 근사**여서 (a) cross 축은 통째로 미구현, (b) wrap 컨테이너는 main 축 흡수조차 없었다. tree.rs 에 auto margin 후처리를 재도입하면 커널 흡수와 **이중 적용**된다.
- **채널이 따로 있어야 한다**: `resolve_signed` 가 `auto` 를 0 으로 주므로 값만으로는 `margin: 0` 과 구분되지 않는다. flex 입력 off 20 `margin_auto_mask`(물리 4비트, 0=없음 zero-init)가 그 채널이고, 기록(`tree.rs::write_flex_item`)과 해석(`parse_item`)이 **같은 상수**(`flex::MARGIN_AUTO_*`)를 쓴다.
- 크기 계산(라인 cross, outer main 합)은 auto 를 **0 으로 본 값이 정답**이다 — 흡수는 배치 단계에서만 일어난다.
- **실측(2026-07-27)**: `align-items` 무엇이든 `marginTop:auto` 아이템이 y=0 (DOM 160) / `height:auto`+cross auto margin 이 라인 높이로 stretch (DOM 은 내용 0) / wrap 2줄에서 `marginLeft:auto` x=100 (DOM 150). 민감도 — cross 분기 무력화 38 red, main 흡수 무력화 20 red (`autoMargin.browser.test.ts` 79건 기준).
- **패널에서는 아직 authoring 불가**: Inspector margin 입력(`FourWayGrid.commitValue`)이 `replace(/[^0-9.-]/g, "")` 로 숫자만 남겨 `auto` 가 빈 값이 된다. catalog `containerStyles` 에도 auto margin 0건 — 그래서 이 발산이 오래 안 보였다. 반대로 preview/publish DOM 쪽 CSS 는 `margin-left:auto` 를 4곳(GridList/Tree/Toast/ChatMessage) 쓰고 있어, 그 offset 은 Skia 축에 대응물이 없다(D3 비대칭, 본 변경과 별개).
- **잔존**: grid item 의 auto margin 미구현. 단 그 케이스는 **선행 결함에 가려져 있다** — 명시 width 를 가진 grid item 이 트랙 폭으로 stretch 되는 ADR-156 §Residual 이 먼저 걸린다. 두 결함의 선후는 `autoMargin.browser.test.ts` 의 스냅샷이 고정한다.

### 금지 패턴

- ❌ tree.rs 후처리로 auto margin 재도입 → 커널 흡수와 이중 적용
- ❌ auto 판정을 margin **값이 0 인가**로 대체 → `margin: 0` 과 구분 불가
- ❌ 흡수량을 컨테이너 여유로 산출 → multi-line 에서 라인마다 여유가 다르다
- ❌ cross auto margin 을 넣으면서 stretch·align-self 억제를 빼기 (§9.4 step 11 / §9.6 step 14 는 같은 묶음)
- ❌ 음수 여유에서 auto margin 에 음수 분배 → 0 흡수 = 아이템이 라인 시작에 붙고 넘치는 것이 정답

## `*-reverse` 는 위치만 뒤집는다 — margin 의 축 역할은 별도로 바꿔야 한다 (2026-07-27)

엔진은 `flex-direction: *-reverse` / `flex-wrap: wrap-reverse` 를 **정방향 배치 + 기하 반사**로 구현한다 (`tree.rs` 3.9 — 커널은 reverse 를 모른다). 반사는 좌표를 뒤집지만 **margin 이 아이템의 어느 쪽에 붙는지**는 못 바꾼다.

- `row-reverse` 의 main-start 는 **오른쪽**이므로 main-start margin = physical `margin-right` 다. 물리 margin 을 그대로 커널에 넘기면 커널이 `margin-left` 를 main-start 로 써서, 반사 후 margin 이 반대편에 남는다.
- 그래서 `write_flex_item` 이 **반전 축의 물리 margin 쌍을 맞바꿔** 커널에 정방향 논리로 넘긴다 (`MarginAxisReverse::vertical/horizontal` — 논리축↔물리축 매핑이 `is_row` 에 달려 있어 호출부가 직접 계산하지 않는다). **값과 auto 마스크를 같이** 뒤집어야 흡수 쪽도 맞는다.
- **auto margin 과 무관한 결함**이다 — 고정 margin 에서도 재현되고, 어긋남이 **정확히 margin 값**이라 진단이 쉽다. 실측: `row-reverse`+`marginLeft:20px` DOM 260/구 엔진 240 · `column-reverse`+`marginTop:20px` 160/140 · `wrap-reverse`+`marginTop:20px` 260/240.
- 컨테이너 수준 정렬(`justify-content`)과 비대칭 padding 은 **종전에도 정합**이었다 — 반사 자체는 정상이고 어긋난 것은 아이템별 margin 의 축 역할 하나다. 두 대조군이 `reverseMargin.browser.test.ts` 에 들어 있는 이유다(민감도: 스왑을 되돌리면 18/44 red, `autoMargin` 은 전부 green 유지).

### 금지 패턴

- ❌ reverse 를 커널에 알려 커널이 직접 배치 방향을 바꾸게 하기 → 반사(3.9)와 이중 적용
- ❌ margin 값만 스왑하고 auto 마스크는 그대로 → 흡수가 반대편에서 일어난다
- ❌ 스왑 축을 `is_row` 없이 판정 → column 계열에서 main/cross 가 뒤바뀐다 (`flex-direction:column-reverse` 는 **세로** 쌍, `wrap-reverse` 는 **가로** 쌍)

## 그리드 영역은 containing block 일 뿐 — 자식 크기를 강제하지 않는다 (2026-07-28)

grid item 의 크기·위치는 **자식 자신의 상자 모델**이 정하고, 영역(셀)은 그 기준면일 뿐이다 (CSS-GRID §10.1/§10.2 + CSS-ALIGN-3 §4.1/§4.2). 종전 엔진은 네 갈래로 어긋나 있었고, 넷 다 `solve_grid` 의 자식 배치 블록 한 곳에 있었다:

| 결함                              | 실측 (트랙 150)                             | CSS             |
| --------------------------------- | ------------------------------------------- | --------------- |
| 명시 크기 무시 → 트랙 폭 stretch  | `width:40px` → **150**                      | 40              |
| margin 미소비 (양축)              | `marginLeft:20px` → x=**0**                 | x=20            |
| auto margin 미흡수                | `marginLeft:auto` → x=**0**                 | x=110           |
| 자식 min/max 미적용 + 넘침을 자름 | `maxWidth:60` → **150** / `width:300` → 150 | 60 / 300 (넘침) |

- **거처는 `place_grid_axis` 하나** — 가로/세로가 완전 대칭이라 한 함수로 둔다. 축마다 따로 두면 한쪽에만 규칙이 붙는데, **실제로 그랬다**: 세로축은 "explicit 크기가 stretch 를 이긴다"(ADR-156 옵션 3-a)를 받았고 가로축은 못 받았다.
- **min/max 는 grid 만 빠져 있었다** — block·flex 부모에서는 각 커널이 이미 적용한다. 부모 3종 대조가 진단 도구다 (실측: block·flex 10/10 정합 vs grid 5/5 발산 — 같은 자식 스타일).
- **넘치는 아이템은 자르지 않는다**. 구 `.min(cell)` 클램프는 `min-width` 가 셀을 넘기는 경우까지 삼켰다. 위치 정렬(center/end)이 음수 offset 인 것도 flex 축과 같은 규칙(§4.2 `unsafe`).
- **트랙 폭 ≠ 자식 폭**. 이 혼동이 Rust golden 2건에 그대로 굳어 있었다 (`grid_mixed_px_and_auto_columns_preserve_px` / `grid_progressbar_realstruct_row_and_col_auto` — 자식 폭에 트랙 폭을 기대). 트랙 폭의 근거는 **형제의 x 좌표**가 대신 증명한다.
- 민감도 (`gridItemBox.browser.test.ts` 113건 기준): explicit 규칙 104 red / margin 14 / min·max 10 / 넘침 6.
- **잔존 2건** (같은 fixture 가 고정): ① 내용 없는 auto-width 자식의 shrink-to-fit (엔진은 0 붕괴 방지로 셀을 채운다 — 측정 협업 영역) ② **block-level** 박스의 `justify-self` 미지원 (CSS-ALIGN §5.1 은 block 에도 적용 — 별개 코드 경로). 구 잔존 ②(stretch-fit definite 판정)는 2026-07-28 해소 — §그리드 자신의 min/max-content.

### 금지 패턴

- ❌ 가로/세로 배치를 각각 인라인으로 재구현 → `place_grid_axis` 단일 함수 (비대칭이 이 결함의 원인이었다)
- ❌ 자식 크기를 셀 크기로 클램프 → 넘침이 정상 (`overflow` 소관)
- ❌ grid 에서 자식 min/max 생략 — 커널이 안 해준다 (block/flex 와 다르다)
- ❌ `real_size <= 0` 폴백 제거 → 빈 컨테이너가 캔버스에서 사라진다 (0 붕괴 방지, 의도된 잔존)
- ❌ 자식 폭 assertion 에 트랙 폭 기대 → 트랙 근거는 형제 x 좌표로

## `auto` 트랙은 내용 크기가 **하한**일 뿐 — 남는 여유를 나눠 갖는다 (CSS-GRID-1 §12.8, 2026-07-28)

축의 content-distribution 이 `normal`/`stretch` 일 때, 남는 **definite** 여유는 max 트랙 sizing 이 `auto` 인 트랙들에 **균등 분배**된다. 엔진은 auto 트랙을 자식 intrinsic 으로 측정한 뒤 거기서 멈춰 있었다 — 컨테이너가 트랙 합보다 커도 트랙이 자라지 않았다.

| 조건                                     | 결과                                     |
| ---------------------------------------- | ---------------------------------------- |
| distribution = `normal`/`stretch`/미설정 | auto 트랙에 여유 균등 분배               |
| `start`/`center`/`end`/`space-*`         | 트랙은 내용 크기 유지, **트랙셋**을 정렬 |
| `fr` 트랙 공존                           | fr 이 여유를 먼저 흡수 → auto 는 내용    |
| 여유 음수(넘침) / 축이 indefinite        | no-op — 트랙을 줄이지도 않는다           |

- **거처는 `solve_grid` 의 측정 직후** (`stretch_auto_tracks`, tree.rs). 측정이 `auto` 토큰을 `{n}px` 로 치환해 버리므로 **어느 트랙이 auto 였는지 인덱스로 따로 들고 가야 한다** (`row_auto_idx`/`col_auto_idx`). 치환 후 토큰만 보면 px 트랙과 구분이 안 된다.
- 참여 자격은 **max 트랙 sizing 이 `auto`** 하나다. `px`/`%`/`minmax(_, px)` 는 빠진다 — 실측 `auto minmax(50px,80px)` / 300 에서 minmax 는 80, auto 가 220. `fr` 은 별도 조건이 필요 없다: fr 이 여유를 전부 흡수해 `free == 0` 이 되므로 **자동으로** no-op 이다.
- **definite 판정은 `explicit_*` 하나** — `align-content` 게이트와 같은 근거이자 같은 신호다 (여유는 definite size 에서만 생긴다). `height:auto` 그리드, flex item 그리드 모두 stretch 없음.
- **가로축 게이트는 2026-07-28 에 넓어졌다**: 종전엔 `explicit_w > 0.0` 하나였다 — block-level `width:auto` 그리드는 CSS 상 stretch-fit 이라 definite 인데 엔진에 그 신호가 없었기 때문이다. 지금은 `inline_intrinsic`(§그리드 자신의 min/max-content)이 shrink-to-fit 여부를 주므로 `explicit_w > 0.0 || (inline_intrinsic.is_none() && avail_w >= 0.0)` 로 판정한다. 세로축은 그대로 — `height:auto` 는 진짜 미결정이다.
- **암묵 트랙**(`gridTemplateRows` 미명시)도 대상이다 — 크기를 정하는 건 `grid-auto-rows`(기본 `auto`)이므로, 고정 크기를 지정했으면 제외한다.
- Chrome 실측 fixture: `gridAutoTrackStretch.browser.test.ts` (61 정합 + 규칙 요약 + 잔존 2). 민감도 — stretch 무력화 35 red / distribution 게이트 제거 31 red / definite 게이트를 상속 available 로 완화 5 red.
- 라이브 영향: 카탈로그 grid 4곳(ProgressBar/Slider)이 전부 `1fr auto` 라 free==0 → no-op, 행은 암묵 auto 지만 컨테이너 높이가 auto 라 게이트에 걸린다.
- **암묵 트랙의 크기는 `grid-auto-rows` 가 정한다** (기본 `auto`, 값이 여러 개면 순환). 종전엔 암묵 행을 자식 intrinsic 으로만 재서 px 로 박아 `gridAutoRows` 가 통째로 무시됐다 (실측 `30px` → DOM 30 / 엔진 20). 지금은 명시 트랙과 **같은 해소기**(§12.5 기여)를 태워 `30px` / `min-content` / `minmax(auto,60px)` 가 한 규칙으로 처리되고, 고정 크기면 `auto` 가 아니라 §12.8 stretch 대상에서도 빠진다. 민감도 — 해소기를 빼고 측정값을 그대로 박으면 4 red.

### 금지 패턴

- ❌ 측정으로 px 치환된 뒤 토큰 문자열로 auto 여부 판정 → 인덱스(`*_auto_idx`)가 유일한 근거
- ❌ `fr` 을 stretch 대상에서 명시적으로 제외하는 분기 추가 → free==0 으로 이미 no-op, 중복 조건은 규칙만 흐린다
- ❌ definite 판정을 `container_*`(상속 available)로 완화 → `height:auto`/flex item 그리드가 없는 공간을 나눠 갖는다
- ❌ 여유가 음수일 때 트랙 축소 → §12.8 은 **확대만** 한다 (넘침은 넘치는 게 정상)
- ❌ distribution 게이트 생략 → `start`/`center`/`end` 에서 트랙이 자라 정렬이 무의미해진다

## `minmax()` 트랙은 상한까지 자란다 — 트랙 sizing 은 3단계다 (CSS-GRID-1 §12.6, 2026-07-28)

트랙 크기는 base size 에서 끝나지 않는다. 남는 공간이 있으면 **세 단계**가 순서대로 돈다:

| 단계  | 대상                 | content-distribution 게이트 | 거처                                 |
| ----- | -------------------- | --------------------------- | ------------------------------------ |
| §12.6 | `minmax(_, px)`      | **없음** — 항상 돈다        | `grid.rs::maximize_tracks`           |
| §12.7 | `fr`                 | 없음                        | `grid.rs::resolve_grid_tracks` 2단계 |
| §12.8 | max sizing 이 `auto` | `normal`/`stretch` 에서만   | `tree.rs::stretch_auto_tracks`       |

- **§12.6 은 정렬과 무관하다** — `justify-content:start` 여도 `minmax(50px,80px)` 는 80 까지 자란 뒤 트랙셋이 좌측 정렬된다(실측). §12.8 만 게이트가 있다. 셋을 "여유 분배" 한 덩어리로 묶어 생각하면 이 차이를 놓친다.
- 분배는 **균등 + freeze + 재분배**다. 상한에 닿은 트랙은 얼리고 남은 몫을 나머지에 다시 나눈다 (실측 `minmax(0,200) minmax(0,50)` / 300 → 200·50, 남는 50 은 §12.8 대상이 없어 **미분배로 남는다**).
- 대상은 **definite growth limit**, 즉 `minmax(_, px)` 뿐이다. `fr`/`auto` 는 상한이 유한하지 않아 §12.7/§12.8 소관이고, 여기서 같이 키우면 이중 적용된다. px/% 는 base == limit 이라 여지가 없다.
- **부작용이 컸던 곳은 fr 쪽이었다**: 구 코드는 minmax 를 base(=min)에 둔 채 fr 여유를 `container - min` 으로 잡아, 트랙 합이 컨테이너를 넘었다 (`minmax(100px,150px) 1fr` / 400 → 150+300 = **450**). 그래서 §12.6 을 넣으면 fr 분배식도 같이 맞아 떨어진다 — 성장분을 뺀 `container - Σsize` 가 정본.
- Chrome 실측 fixture: `gridMinmaxTracks.browser.test.ts` (46 정합 + 합-초과 회귀 + 잔존 1). 민감도 — §12.6 무력화 43 red.
- 라이브 영향 없음: catalog 및 앱 소스에 `minmax(` 사용 0건 (실측 grep).
- base size 를 자식 content 로 채우는 앞 단계(§12.5)는 아래 §"트랙 크기는 자식의 content 기여에서 나온다" 소관이다.

### 금지 패턴

- ❌ `fr`/`auto` 를 §12.6 대상에 포함 → §12.7/§12.8 과 이중 적용
- ❌ §12.6 에 content-distribution 게이트 부착 → `start`/`center` 에서 minmax 가 안 자란다 (§12.8 과 혼동)
- ❌ fr 여유를 `container - Σmin` 으로 산출 → 성장분 미반영으로 트랙 합이 컨테이너를 넘는다
- ❌ freeze 없이 한 번만 균등 분배 → 상한 초과분이 다른 트랙으로 흘러가지 않는다
- ❌ 트랙 폭 assertion 을 자식 폭으로 확인 → 트랙 근거는 **형제의 x 좌표** (§그리드 영역은 containing block)

## 트랙 크기는 자식의 **content 기여**에서 나온다 (CSS-GRID-1 §12.5, 2026-07-28)

`<track-size>` 는 언제나 min·max **두 개**의 sizing function 이고, 단일 값은 CSS 가 펼쳐 준다: `auto` = `minmax(auto, auto)` · `1fr` = `minmax(auto, 1fr)` · `min-content` = `minmax(min-content, min-content)` · `fit-content(L)` = `minmax(auto, fit-content(L))`. 그리고 **자리에 따라 `auto` 의 뜻이 다르다** — min 자리는 자동 최소 크기(=min-content 기여), max 자리는 max-content 기여.

| 자리 | `auto`           | `min-content` | `max-content` | `fit-content(L)`           |
| ---- | ---------------- | ------------- | ------------- | -------------------------- |
| base | min-content 기여 | min-content   | max-content   | (min 자리에 올 수 없음)    |
| 상한 | max-content 기여 | min-content   | max-content   | clamp(min-content, L, max) |

- **거처는 tree.rs** (`resolve_track_with_contribution`) — 자식을 아는 층이 content 함수를 px 로 풀어 `grid.rs` 에 넘기고, grid.rs 는 **확정된 트랙만** sizing 한다. 모듈 헤더의 "자식 intrinsic → 트랙 크기 도출은 트리 레벨 책임" 계약과 같은 방향이며, 그래서 `grid_layout` 의 wasm 시그니처가 그대로다.
- **인라인 축은 두 값이 갈려야 한다.** 자식 min 40 / max 120, 두 열에서 컨테이너를 바꾸면 한 측정값으로는 못 맞춘다 — 150 → 75·75(§12.6 균등, 상한 미도달) / 300 → 150·150(§12.6 이 120 에서 freeze 후 §12.8 이 60 분배) / 500 → 250·250. 구현은 `measure_intrinsic_width`(ADR-169) 를 그대로 재사용한다.
- **블록 축은 `(h, h)`** — 높이는 폭이 정해진 뒤의 내용 크기 하나라 두 값이 갈리지 않는다. `auto` row 는 종전대로 측정값에 고정되고, 달라지는 것은 `minmax(auto, px)` row 의 base 뿐이다.
- **§6.6 자동 최소 크기 clamp 는 아이템 단위**다. "고정 max 트랙만 span 하는" 아이템의 content-based minimum 은 그 상한으로 잘리지만, **아이템의 선호 크기가 `auto` 처럼 동작할 때만**이다. 트랙 토큰만 보고 판정하면 틀린다 — 실측(트랙 `minmax(auto,20px)`, 내용 min 40): `width:auto`→**20** · `width:90px`→**90** · `min-width:70px`→**70** · `width:50%`→20 · `width:fit-content`→20. 트랙 쪽 조건도 좁다: min sizing 이 **`auto` 일 때만** 이고(`minmax(min-content,20px)`→40), max 는 **고정 길이**여야 한다(`%` 포함 — `minmax(auto,10%)`→30 / `1fr`·`fit-content()` 는 clamp 없음).
- `minmax()` 안의 `%` 는 grid.rs 가 **파싱 시점에** container 로 푼다. 종전엔 `%` max 가 `-1`(=1fr)로 떨어져 `minmax(auto,10%)` 가 여유를 전부 먹었다(DOM 30 / 엔진 200).
- 토큰화는 tree.rs 도 `grid::tokenize_template` 을 쓴다 — `split_whitespace` 는 `minmax(50px, 80px)` 처럼 **내부에 공백이 있는** 토큰을 쪼갠다.
- Chrome 실측 fixture: `gridTrackContribution.browser.test.ts` (engine 38 + row 7 + 규칙 요약 2 + pipeline 대조 2 + 잔존 1). 민감도 — min/max 기여를 한 값으로 합치면 14 red / §6.6 clamp 무력화 2 red / clamp 의 auto-min 게이트 제거 1 red / `minmax` % 해석 제거 1 red.
- 라이브 영향: catalog 의 content 기반 트랙은 `1fr auto` 4곳(ProgressBar/Meter/Slider)뿐이고, `auto` 열은 §12.6 이 max-content 까지 키워 종전과 같은 값에 수렴한다(실측 `1fr auto`/320 → 180·120).
- TS 층의 공급 결함 3건은 아래 §grid 자식의 TS 공급 3결함 참조 — 엔진이 준비돼도 그쪽이 끊기면 텍스트 leaf 가 0 으로 무너진다.

### 금지 패턴

- ❌ 트랙 토큰만 보고 §6.6 clamp 판정 → 아이템의 선호 크기(`auto`/%/`fit-content` 여부)가 조건의 절반이다
- ❌ min sizing 이 `min-content`/`max-content` **명시**인데 clamp 적용 → §6.6 은 _자동_ 최소 크기 규정이다
- ❌ 인라인 축 기여를 단일 값으로 축약 → 여유 구간에 따라 트랙이 base↔상한 사이에서 움직이지 못한다
- ❌ content 함수 해소를 grid.rs 로 이동 → grid.rs 는 자식을 모른다 (측정 주체는 tree.rs)
- ❌ tree.rs 에서 트랙 문자열을 `split_whitespace` 로 분해 → 괄호 안 공백에서 깨진다

## 단독 `fr` 도 base 를 갖는다 — §12.7.1 freeze-restart (CSS-GRID-1 §7.2.4/§12.7.1, 2026-07-28)

위 §12.5 표가 적어 둔 `1fr` = `minmax(auto, 1fr)` 이 **파서에는 없었다**. `split_track_sizing` 이 단독 `fr` 을 min 자리 없는 flexible 로만 갈라, 기여 machinery 가 base 를 채울 자리가 없었다. 그래서 `fr` 트랙이 자식 내용보다 작아졌고, 2단계 분배도 base 를 모르는 근사("min 보장 + share 가산")였다.

| 형태                                 |   CSS |   구 엔진 |
| ------------------------------------ | ----: | --------: |
| `1fr 1fr` / 컨테이너 120, 기여 90·30 | 90·30 | **60·60** |
| `1fr 1fr` / min-content 모드 (합 70) | 40·30 | **35·35** |
| `grid-auto` + 자식 `marginLeft:10px` |   165 |   **160** |

- **파싱**: 단독 `fr` → `(Auto, Definite(fr))`. min 자리가 `Auto` 라 §12.5 기여 경로가 base(min-content 기여)를 공급한다.
- **2단계는 freeze-restart**: `hf = leftover / Σfactor` (Σ < 1 이면 1 로 본다) → `hf × factor` 가 base 를 밑도는 트랙은 **base 로 freeze** 하고 남은 여유로 재시작. 전부 frozen 이면 base 를 그대로 쓴다. 이 알고리즘이 있어야 **재계산이 같은 값을 재현**한다 — §shrink-to-fit 재진입에서 트랙을 얼리지 않아도 되는 근거가 이것이다.
- **기여는 margin-box** (§12.5): `col_contribution` 이 가로 margin 을 min·max 양쪽에 더한다. `%` margin 은 지금 구하려는 크기가 기준이라 순환 — **0 으로 본다**. 종전엔 누락된 margin 이 §12.8 균등 분배로 갈라져 정확히 절반씩 어긋났다.
- fixture: `basicAxisContainerSize/ChildSize.browser.test.ts` — 되돌리면 232키 재발산 (D+H 합산). `gridContainerIntrinsic.browser.test.ts` 의 "§12.7.1 제거 25 red" 도 같은 알고리즘을 잠근다.

### 금지 패턴

- ❌ 단독 `fr` 을 min 자리 없이 파싱 → 기여 base 가 공급될 자리가 없다
- ❌ 2단계를 "min 보장 + share 가산" 으로 근사 → base 이중 반영 또는 base 없는 균등 분배
- ❌ 트랙 기여를 content-box 로 산출 → margin 이 §12.8 여유로 흘러 절반씩 갈라진다
- ❌ 기여 계산에서 `%` margin 을 해소 시도 → 순환 (0 이 정본)

### 걸친 항목의 모자란 크기는 content 크기 트랙에만 — 고정 트랙은 자기 길이로 센다 (CSS-GRID-1 §12.5.1, 2026-11-25)

S2 SelectBox 가로 (`min-content 2px min-content`, 48 그림이 1 · 2 행을 걸침 — Chromium): 행 = 46 · 2 · 0. 엔진은 모자란 만큼을 걸친 트랙 전부에 나눠 (고정 `2px` 트랙 포함) 24 · 2 였고, 높이가 확정된 두 번째 배치 (부모 grid 가 상자 높이를 준 뒤) 에서는 고정 트랙에 그 행 항목의 기여 (설명 18) 가 들어가 있어 30 · 2 였다. 거처: `tree.rs` `distribute_spanning_extra` (미결정 축 `grow_tracks_for_spanning_items` · 정해진 축 `spread_spanning_contributions` 공용) — 고정 트랙 (min 자리가 고정 길이) 은 받지 않고, 모자란 양을 셀 때는 자기 px 길이로 센다. 시험: `grid_spanning_item_skips_fixed_tracks` (두 경로), 원복 RED 2행.

## grid 자식의 TS 공급 3결함 — 스칼라 / 트랙 수 / 가정 폭 (2026-07-28)

엔진이 트랙 content 기여를 소비할 준비가 돼도(§트랙 크기는 자식의 content 기여) TS 층이 셋을 잘못 넘기고 있었다. 셋 다 **grid 자식에서만** 드러나며, 증상이 서로 달라 따로 봐야 한다.

| 결함                         | 거처                                | 증상                                                      |
| ---------------------------- | ----------------------------------- | --------------------------------------------------------- |
| 측정 스칼라 미공급           | `utils.ts` `needsWidth` 절          | content 트랙 안 텍스트 leaf 폭 **0**                      |
| 트랙 수를 **문자 수**로 셈   | `fullTreeLayout.ts` DFS grid 추정   | 자식 available 이 1/N 로 쪼그라들어 줄바꿈 높이 과대      |
| Step 4.5 가 가정 폭을 역추정 | `fullTreeLayout.ts` Step 4.5 트리거 | 비균등 트랙에서 재측정 자체가 안 돌아 좁은 폭 높이가 굳음 |

- **스칼라**: 주입 조건이 `isFlexChild && TEXT_LEAF_TAGS.has(type)` 였다. block 자식은 stretch 되어 스칼라가 없어도 되지만 grid 는 트랙이 content 로 정해질 수 있다. `isFlexChild` **자체를 넓히면 안 된다** — 같은 플래그가 `growsInFlex`(flex-grow 억제)와 non-container `minWidth` 주입에도 쓰인다. 스칼라 조건에만 `isGridChild` 를 별도로 쓴다.
- **트랙 수**: catalog 는 `gridTemplateColumns: "1fr auto"` 처럼 **문자열**로 저장한다. 그대로 `.length` 를 세면 8(문자 수)이 나온다 — `coerceGridTrack` 으로 배열 정규화 후 센다. gap 도 `columnGap` 을 먼저 읽어야 한다 (store 는 longhand 만 — style-ssot.md).
- **가정 폭**: Step 4.5 는 "enrichment 가 가정한 폭" 과 실배치 폭을 비교해 재측정 여부를 정하는데, 그 가정 폭을 style 로부터 역추정하면 grid 에서 어긋난다(부모 폭이 아니라 **트랙 추정폭**을 넘겼으므로). DFS 가 `enrichAvailWidth` 로 실제 사용값을 batch 노드에 남기고 트리거가 그것을 읽는다. WASM payload 는 `{style, children}` 만 뽑으므로 직렬화되지 않는다.
- 셋이 겹쳐 있어 **한 결함의 fixture 가 다른 결함을 가린다** — 실측: 가정 폭을 고치면 트랙 수 결함이 재측정으로 흡수되어 parity 가 전부 green 이 된다. 그래도 트랙 수는 고쳐 둔다(재측정이 못 도는 경로의 1-pass 정확도).
- catalog 컴포넌트가 멀쩡했던 것은 값 자식이 `fit-content` 를 달고 있어 `hasExplicitIntrinsicWidthKeyword` 로 우회했기 때문이다 — 정상 동작이 **우연**이었다.
- Chrome 실측 fixture: `gridTrackContribution.browser.test.ts` pipeline 그룹 (content 트랙 4 + 대조군 2 + 비균등 재측정 7 + 잔존 2). 민감도 — 스칼라 게이트 5 red / 가정 폭 2 red.
- grid item 의 **width 키워드**도 stretch 대상이 아니다 — 아래 §grid item 의 크기 키워드.

### 금지 패턴

- ❌ `isFlexChild` 를 grid 포함으로 재정의 → flex-grow 억제·minWidth 주입까지 grid 자식에 번진다
- ❌ 텍스트 leaf 에 width 를 다시 주입해 우회 → ADR-165 스칼라 계약과 이중 적용 (§TS 잔존 계약)
- ❌ `gridTemplateColumns` 를 정규화 없이 `.length` 로 세기 → 문자열 저장 형태에서 문자 수가 나온다
- ❌ Step 4.5 의 가정 폭을 style 로부터 역추정 → grid 자식에서 트랙 추정폭과 어긋난다

## grid item 의 크기 키워드도 stretch 를 이긴다 (CSS-ALIGN-3 §4.1, 2026-07-28)

`justify-self`/`align-self` 의 stretch 는 "the item's size in that axis is **`auto`**" 일 때만 적용된다. `fit-content` / `min-content` / `max-content` 는 auto 가 아니므로 셀 폭으로 늘어나지 않는다.

- 판정 신호가 **크기 값 하나**면 안 된다. `place_grid_axis` 의 `explicit` 은 `resolve_self_size` 결과(`child_ew > 0.0`)로 정해지는데, 그 함수는 키워드를 길이로 풀 수 없어 **0** 을 돌려준다 — 미설정과 구분되지 않아 키워드가 stretch 로 떨어졌다. `size_is_intrinsic_keyword` 를 OR 로 더한다.
- 실측(트랙 150, 자식 min-content 40 / max-content 120): `fit-content` DOM 120 / 구 엔진 150 · `min-content` 40 / 150 · `max-content` 120 / 150. **`auto` 는 종전에도 정합**(150 = 트랙 폭)이라 어긋난 것은 키워드 축 하나다.
- 같은 자식이 **flex 부모에서는 120·40 으로 정상**이었다 — 이 비대칭이 진단 신호이자 fixture 의 대조군이다.
- 명시 px(`width:40px`)는 이미 존중받고 있었다 (§그리드 영역은 containing block). 즉 "확정 크기" 개념이 px 에만 걸려 있었던 것.
- Chrome 실측 fixture: `gridTrackContribution.browser.test.ts` I 그룹 (키워드 4 × 부모 3 = 12). 민감도 — 키워드 OR 를 빼면 7 red.

### 금지 패턴

- ❌ stretch 대상 판정을 해소된 길이 값(`> 0.0`)만으로 하기 → 키워드가 미설정과 같아진다
- ❌ 키워드를 미리 길이로 치환해 우회 → 셀 크기가 정해지기 전이라 값이 없다 (판정은 style 문자열, 크기는 `solve_node` 결과)

## absolute 의 used size 는 min/max clamp **뒤** 값이다 · 빈 상자도 aspect-ratio 로 높이를 판다 (CSS §10.4/§10.7 · CSS-SIZING-4 §6.1, 2026-09-07)

Taffy 0.10→0.14 upstream 대조 (`docs/explanation/research/TAFFY_UPSTREAM_DELTA_2026-09.md` §2 B4·B4c·B6) 에서 Chrome 실측으로 잡은 두 결함. 둘 다 "정본은 이미 clamp/전송을 아는데 **한 경로만** 빠져 있던" 형태다.

| 결함                                                       | 거처                                                      |     Chrome |       구 엔진 |
| ---------------------------------------------------------- | --------------------------------------------------------- | ---------: | ------------: |
| abs 명시 `width:300 + max-width:100 + margin auto`         | `place_absolute_children` 의 `resolve_dimension` 덮어쓰기 | 100 / x150 | **300 / x50** |
| abs stretch (`left0 right0`, width auto) `+ max-width:100` | `resolve_abs_axis` stretch 분기 clamp 부재                |   100 / x0 |       **400** |
| block leaf `aspect-ratio:2` (width auto) in w300           | `solve_node` 군집 F 분기의 `!children.is_empty()`         |    300×150 |     **300×0** |

- **abs**: `solve_node` 는 자기 clamp 를 이미 하는데 abs 경로가 `resolve_dimension(width)` raw 값으로 그 결과를 덮어썼다. clamp 를 `resolve_abs_axis((min,max))` 한 곳으로 옮겼다 — 명시 크기든 stretch 결과든 같은 클로저가 clamp 하고, **stretch 가 clamp 로 바뀌면 그 축은 over-constrained** 가 되어 명시 크기 분기 (margin auto 흡수 · start 우선) 를 다시 탄다 (§10.3.7 "재적용"). `%` min/max 는 inset 과 같은 containing block ctx.
- **aspect leaf**: 군집 F (stretch 폭이 w→h 전송 입력) 는 자식 있는 상자만 진입했다. leaf 의 ① (min/max 바인딩 승격) 은 block.rs stretch+clamp 가 담당하므로 그대로 두고, **② aspect 전송이 필요한 경우만** leaf 도 진입시킨다 (`!children.is_empty() || own_aspect.is_some() && explicit_h <= 0.0`). 전송값은 leaf 에 content 하한이 없으므로 `explicit_h` 로 굳는다.
- Chrome 실측 fixture: `absClampAspectLeaf.browser.test.ts` (abs 7 + aspect 5). 민감도 — 패치 원복 시 11/12 RED (E15 h→w 회귀 케이스만 GREEN 유지). unit: `absolute_explicit_width_clamped_by_max_width_before_auto_margin` · `absolute_stretch_clamped_by_max_width` · `aspect_ratio_block_leaf_auto_width_derives_height_from_stretch`.
- **남은 것 (같은 문서 §4 ①)**: aspect 로 파생한 높이·stretch 된 flex item·grid area 가 손자 `%` 의 base 가 되는 것은 §백분율 규칙 (`explicit_h > 0` 하나) 의 확장이라 별도 ADR — 이 절은 그 전제를 바꾸지 않는다.

### 금지 패턴

- ❌ abs 경로에서 `resolve_dimension(width)` 를 used size 로 직접 쓰기 → clamp 가 사라진다. used size 는 `resolve_abs_axis` 반환값
- ❌ stretch 결과를 clamp 만 하고 배치 분기를 안 바꾸기 → clamp 된 상자가 여전히 start 에 붙는다 (margin auto 중앙이 안 된다)
- ❌ leaf 의 min/max 바인딩까지 군집 F 로 승격 → block.rs stretch+clamp 와 이중

## grid 암묵 트랙 — 명시 grid 를 넘는 배치는 트랙을 만든다, 텔레포트하지 않는다 (CSS-GRID-1 §7.6 · §8.5, ADR-206 Phase 2, 2026-09-07)

Taffy 0.10→0.14 대조 (`docs/explanation/research/TAFFY_UPSTREAM_DELTA_2026-09.md` §2 G4 · G10 · G11 · G12, §4 ② · ④) 에서 Chrome 실측으로 잡은 결함군. 공통 병인은 "**암묵 grid 는 배치 결과에서 나온다**" 를 두 층이 각자 근사한 것 — grid.rs 는 명시 열 수를 배치 한계로 쓰고 (넘으면 10,000 반복 뒤 실패 위치 반환), tree.rs 는 암묵 열 합성을 auto 폭 분기 안에만 두고 암묵 행은 row-flow 에만 만들었다.

| 결함                                                 | 거처                                                                               |         Chrome |             구 엔진 |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------- | -------------: | ------------------: |
| 2열 grid 에 `grid-column: 1 / span 3`                | `block_fits` 열 한계 + `+ 10_000` 가드 5곳                                         |    y 0 · w 400 | y **100,000** · 200 |
| 2열 grid 에 `grid-column-start: 4`                   | 같은 곳 (definite-col 스캔)                                                        |          x 300 |               x 200 |
| 정폭 grid, template 없음                             | tree.rs 합성이 `inline_intrinsic` 분기 안 · grid.rs 셀 폴백 `unwrap_or(100.0)` 3곳 |          w 400 |           w **100** |
| `grid-template-rows: repeat(2, 40px)` (height auto)  | `repeat()` 토큰 하나 = 행 하나로 세어 content 행으로 접힘                          |  b.y 40 · h 80 |       b.y 20 · h 40 |
| `grid-auto-flow: column; grid-auto-columns: 1fr 2fr` | `parse_implicit_track_size` 첫 토큰 px 만 · col-flow 는 행 트랙 0                  | 133/267 · h 20 |   100/100 · h **0** |
| `grid-column-end: span 2` 단독                       | `combine_grid_line` 이 end-only 를 auto 로 버림                                    |          w 200 |               w 100 |

- **배치가 먼저, 트랙은 그 다음.** `resolve_cells_from_intents` 가 자동 배치 축의 폭을 `implicit_minor_count` = max(명시 트랙 수, 명시 배치 item 의 end 라인, auto item 의 span) 로 넓혀 스캔한다 (Chrome `GridPlacement` 의 minor end-line 과 같은 규칙). 명시 축 (`col_start` / `row_start` 있음) 에는 한계가 없다 — `block_fits` 에 `i32::MAX`. 점유는 유한하고 라인은 `MAX_GRID_LINE` 을 못 넘으므로 "실패 위치 반환" 가드는 사라졌다.
- **암묵 트랙 수 = 배치 결과의 `max(start + span)`** — 열·행 모두, flow 와 무관. tree.rs 가 `placed_cells` 에서 그 수를 세어 명시 토큰 뒤에 `grid-auto-columns` / `grid-auto-rows` 토큰을 **순환**으로 붙인다 (기본 `auto` → 기여 측정 + §12.8 stretch 로 정폭 grid 를 채운다). grid.rs 의 `with_implicit_tracks` 는 직접 호출자 (`grid_layout` 단독) 의 같은 규칙 폴백이고, 폴백 100 셀은 없다.
- **정수 `repeat(N, …)` 은 토큰 수준에서 먼저 펼친다** (`expand_repeat_tokens`) — 트랙 sizing 이 토큰 하나를 트랙 하나로 세기 때문. auto-fill / auto-fit 은 컨테이너 크기가 있어야 펼쳐져 토큰으로 남고 트랙 수만 `parse_tracks` 로 센다 (auto-repeat 자체는 scope 밖 ⑥ — 그때는 암묵 열을 붙이지 않는다).
- **라인 정규화** (`parse_axis_placement`): 음수 라인은 명시 grid 끝에서 (`-1` = `explicit + 1`), `0` 은 auto, 정수는 ±`MAX_GRID_LINE` clamp, start 가 1 앞이면 1 로 당기고 span 축소, end 만 명시하면 그 앞 한 칸. `combine_grid_line` 은 end-only 를 `auto / end` 로 넘긴다.
- **엔진 라인 상한 10,000 은 의도된 Chrome 편차**다. Chrome 실측 (2026-09-07) 은 10,000,000 (`kGridMaxTracks` — line 10000001 → y 9999999). 암묵 트랙은 라인 수만큼 토큰·기여 벡터를 만들므로 백만 단위는 엔진 부담이고 실사용 배치가 아니다 (Firefox `kMaxLine` · Taffy 와 같은 값). fixture 는 상한 안쪽 (5000) 만 대조하고 상한 자체는 grid.rs unit 이 잠근다.
- Chrome 실측 fixture: `gridImplicitTracks.browser.test.ts` (positive 11 + 대조군 4, engine · pipeline 두 leg). baseline: positive 9 × 2 leg RED (G4' · auto-rows 순환 · 먼 라인 은 baseline 도 GREEN — 암묵 행 경로는 이미 있었다). `shrinkToFitInline` 의 구 `[잔존] flow:column 행 extent 0` 단언은 20 으로 전환. unit: `test_axis_placement_line_normalization` · `test_resolve_cells_implicit_grid` · `test_grid_layout_implicit_tracks`.
- **자동 배치는 여전히 명시 열 한계를 지킨다** — 대조군 (3 item / 2열 → 3번째는 다음 행, `1 / 3` 명시 span, column flow `60px`) 이 GREEN 인 것이 한계 해제가 자동 축으로 새지 않았다는 증거다. `col-start 4` 뒤의 auto item 은 §8.5 sparse 커서 규칙대로 **다음 행** (2,1) 이다 — 커서는 되돌아가지 않는다.
- 남은 결함 (LOW deferred): 내용 0 인 auto item 이 grid 셀을 채우는 `real_size <= 0` 폴백 (Chrome 0) — ADR-206 리뷰 round 1 기록.

### 금지 패턴

- ❌ 명시 배치 (`grid-column` / `grid-row` start · span) 에 명시 트랙 수를 한계로 걸기 → 암묵 트랙 대신 실패 위치 배치 (텔레포트)
- ❌ 배치 루프에 `+ 10_000` 류 반복 가드를 되살려 실패 위치를 반환하기 → 종료 상한은 라인 clamp 하나 (`MAX_GRID_LINE`)
- ❌ 트랙이 없을 때 셀 크기를 상수 (100) 나 첫 트랙으로 채우기 → 암묵 트랙 생성이 항상 먼저다
- ❌ 암묵 트랙 크기를 `grid-auto-*` 첫 토큰 px 로만 읽기 → 목록 순환 + `fr`/`auto` 는 명시 트랙과 같은 sizing
- ❌ 암묵 행을 row-flow 에만, 암묵 열을 auto 폭 분기에만 만들기 → 배치 결과의 extent 가 유일 기준
- ❌ `repeat(N, …)` 을 토큰 하나로 둔 채 트랙 sizing 에 넘기기 → 행 수가 접힌다

## auto 축의 solve 반환은 content-box 다 — leaf 도, 그리고 grid 는 그 위에 pad/border 를 더한다 (Taffy #1018, 2026-09-07)

Taffy 0.10→0.14 대조 §4 ⑨ 의 "실측 전 판정 보류" 항목. pipeline (실제 텍스트 측정 스칼라) 로 재현해 **확정**했고, 같은 질문을 컨테이너에도 던지자 grid 쪽에 반대 부호의 잠복 결함이 같이 나왔다.

| 결함                                             | 거처                                                                              | Chrome | 구 엔진 |
| ------------------------------------------------ | --------------------------------------------------------------------------------- | -----: | ------: |
| flex row > Text `paddingLeft 12` (스칼라 leaf)   | `resolve_leaf_intrinsic_width` 가 border-box 보고 → flex `border_main` 이 또 더함 |   94.4 | **107** |
| flex row > Text `padding 12 / 8`                 | 같은 곳                                                                           |  102.4 | **123** |
| grid `auto` 트랙 > padded **컨테이너** (auto 폭) | `col_contribution` 이 content-box 반환에 pad 를 안 더함                           |     70 |  **50** |
| grid `justify-items:start` > padded 컨테이너     | `place_grid_axis(real_size: cw)` 같은 이유                                        |     70 |  **50** |
| grid auto 행 > padded 컨테이너 (auto 높이)       | 행 기여 · `real_size: ch` 같은 이유 (블록 축)                                     |     40 |  **20** |

- **계약 하나로 통일**: `solve_node` 의 **auto 축 반환은 content-box** (컨테이너 `solve_*` 가 이미 그랬다 — "auto 축 반환은 content-box"), 명시 크기와 intrinsic 키워드는 border-box. leaf 의 스칼라 경로 (`width: auto` + `contentMin/MaxWidth`) 만 border-box 를 보고하던 유일한 생산자였다. 이제 `(보고값, 자기 layout 의 border-box)` 두 값을 돌려 layout 은 border-box, 보고는 content-box.
- **소비처 셋 중 둘은 원래 맞았다** — flex `border_main` · block `content_w + pad_border_h` 는 content-box 를 기대해 leaf 에서만 이중이었고, grid 는 반환을 border-box 로 읽어 leaf 는 우연히 맞고 컨테이너는 padding 만큼 모자랐다. grid 기여 (`col_contribution` · 행 기여) 와 배치 (`place_grid_axis` 의 `real_size`) 가 auto 축 자식에 pad/border 를 더한다 — `child_auto_inline_pad_border` / `child_auto_block_pad_border` (명시·키워드는 0).
- **기여의 `%` padding 은 0** — margin 과 같은 규칙 (순환 백분율, CSS-SIZING-3 §5.2.1). 재진입 pass 에서 확정 폭으로 풀면 auto 트랙이 부푼다 (실측 shrink-to-fit grid + `paddingLeft:10%`: Chrome 120 / 확정 기준 132). 배치 (`real_size`) 는 셀 폭 기준으로 푼다.
- flex `off+19` (§4.5 정확 min-content) 의 row 값도 content 공간 — 종전 `+ pad_border_main` 은 leaf border-box 보고와 짝이었다. column 은 leaf 높이가 명시 (border-box) 라 유지.
- Chrome 실측 fixture: `paddedLeafIntrinsic.browser.test.ts` (pipeline — 부모 4 × padding 3 + 대조군 4 = 16, baseline 13 RED). engine: `shrinkToFitInline` 구 `[잔존] padding 이중 계산` → 132 (positive). unit: `padded_scalar_leaf_in_flex_row_…` · `padded_auto_container_in_flex_row_…` · `grid_auto_track_contribution_is_border_box_…` · `grid_justify_start_uses_border_box_…` · `grid_auto_row_padded_container_block_axis` · `padded_scalar_leaf_in_fit_content_block_parent`.
- live (2026-09-07, Playwright 격리 프로젝트 — Chrome MCP 탭은 hidden 이라 shared layout version 이 store 를 못 따라와 (7 < 14) 대체): flex row Frame > `width:auto` Text 82 · padded (12/8) Text **102** (Chrome 102.4, 종전 122) · grid `auto 1fr` > padded Frame 70 · inner x 10. production 의 Text 는 base width 100% (B22) 라 `width:auto` 를 명시해야 스칼라 경로다.
- **별개 발견 → 같은 날 판정** (아래 §block 부모 아래 텍스트 leaf): "fit-content 컨테이너 400" 은 pipeline leg 가 마지막 노드를 페이지 body 로 다뤄 `width = pageW` 를 주입한 **fixture 배치 오류** (§2) — 바깥 root 를 씌우면 95 / 94.4 정합. `max-content` 부모 아래 Text 스칼라 소실 (12) 은 진짜 결함으로 분리해 수리.

### 금지 패턴

- ❌ leaf 의 auto 폭 보고에 pad/border 를 다시 넣기 → 세 커널 전부 이중
- ❌ grid 기여를 반환값 그대로 (border-box 로 가정) 쓰기 → padded 컨테이너의 트랙이 모자란다
- ❌ 기여의 `%` padding 을 확정 폭으로 풀기 → 재진입 pass 에서 auto 트랙 팽창
- ❌ `off+19` 에 pad_border 를 다시 더하기 → §4.5 floor 가 padding 만큼 부푼다

## block 부모 아래 텍스트 leaf 의 측정 스칼라 — 부모가 shrink-to-fit 이면 필요하다 (2026-09-07)

`enrichWithIntrinsicSize` 의 텍스트 스칼라 (`contentMinWidth/contentMaxWidth`) 공급이 `(isFlexChild || isGridChild)` 로 게이트돼 있었다. 근거였던 "block 자식은 stretch 되어 스칼라가 없어도 된다" 는 **부모가 definite 일 때만** 참이다.

| 부모                                                          | Chrome |       구 파이프라인 |
| ------------------------------------------------------------- | -----: | ------------------: |
| block `width: max-content` > Text                             |   82.4 |             **400** |
| 위 + Text `paddingLeft 12`                                    |   94.4 | **12** (padding 만) |
| block `width: min-content` > Text                             |   41.5 |             **400** |
| column `align-items: center` > block > Text (Container Align) |   82.4 |               **0** |

- engine leg (스칼라 atom) 는 네 부모 전부 정합 — 엔진 결함이 아니라 **TS 공급 결함**. 2026-07-28 의 `isFlexChild`/`isGridChild` 확장 때 block 은 "stretch 라 무해" 로 남겼는데, 그 판단이 shrink-to-fit 부모 (키워드 폭 블록 · non-stretch align 아래 auto 폭 블록) 를 빠뜨렸다. 후자가 그 주석이 적은 live 증상 (Container Align 안 텍스트 0) 그대로다.
- 수리: TEXT_LEAF_TAGS 절의 부모 종류 게이트만 제거 (rawWidth 조건은 유지 — 미설정/auto/`%`/키워드). `isFlexChild` 자체는 넓히지 않는다 (growsInFlex · minWidth 주입에 딸려온다 — §grid 자식의 TS 공급 3결함).
- stretch 부모에서 무해한 이유: block.rs 의 AUTO 분기는 `content_w` 를 읽지 않고 available 로 stretch 한다 (대조군 definite block 400 유지). `%` 폭은 확정 해소라 스칼라 미소비 (대조군 200).
- Chrome 실측 fixture: `textLeafScalarBlockParent.browser.test.ts` (pipeline — positive 5 + 대조군 3, baseline 4 RED). 같은 원인으로 닫힌 것: `containerIntrinsic` H (§4.5 floor 채널, 중첩 block 텍스트) 의 구 잔존 Δ1.5 — "파이프라인 층이 중첩 텍스트에 다른 하한을 공급" 의 정체가 이 게이트였다. ADR-923 G5 fingerprint baseline 은 text/label @absent·@auto 에 스칼라가 붙는 것만 의도 갱신 (`capturedAt` 에 기록).
- **하니스 함정**: pipeline leg 의 마지막 노드는 페이지 body 라 `width = pageW` 가 주입된다 (§2). shrink-to-fit 컨테이너를 root 자리에 두면 그 주입이 결함처럼 보인다 (400) — 항상 바깥 root 를 하나 더 씌운다.

### 금지 패턴

- ❌ 텍스트 leaf 스칼라 공급을 부모 display 로 게이트하기 → shrink-to-fit block 부모에서 0 붕괴
- ❌ 이를 고치려고 `isFlexChild` 를 block 포함으로 넓히기 → flex-grow 억제·minWidth 주입까지 번진다
- ❌ shrink-to-fit 컨테이너를 pipeline fixture 의 root 자리에 두기 → body 폭 주입을 결함으로 잘못 읽는다

## BFC 원인은 넷 — scroll container · flex/grid item · **flow-root/inline-block** · **abs-pos**, 그리고 block `align-content` 는 margin 을 가둔다 (CSS 2.1 §9.4.1 · CSS-ALIGN-3 §6.1, upstream 대조 ⑧, 2026-09-07)

`solve_block` 의 부모-자식 margin collapse 차단 (`block_is_bfc`) 과 `node_establishes_bfc` (leaf self-collapsing 제외) 가 scroll container 와 flex/grid 만 봤다. `display.rs` 는 `flow-root` 를 파싱했지만 소비처가 없었고 (Taffy #997 의 전제), abs-pos 상자는 live 대조군이 드러냈다. block `align-content` (Chrome 123+) 는 `solve_block` 에 0건이었다 (Taffy #959).

| fixture (Chrome 실측)                                                            | Chrome                                  | 종전 엔진    |
| -------------------------------------------------------------------------------- | --------------------------------------- | ------------ |
| B8 `flow-root` > child mt40 h10 · sib                                            | fr h 50 · sib y 50                      | 10 · 10      |
| `flow-root` > child h10 mb20                                                     | fr h 30                                 | 10           |
| 빈 `flow-root` mt20 mb30 사이 형제                                               | b.y 60 · root 70 (self-collapsing 아님) | 40 · 50      |
| `inline-block` w100 > child mt40 h10 (root line-height 0)                        | ib h 50 · y 0                           | 10 · 40      |
| abs w300 > plain block > child mt40 h10                                          | abs h 50 · plain y 40                   | 10 · 0       |
| B5 block h200 `align-content: center` > child h50                                | y 75                                    | 0            |
| h200 `end` / `flex-end` · `space-around` / `space-evenly` (단일) · `safe center` | 150 · 75 · 75                           | 0            |
| h200 `space-between` (단일) · `start` · `normal`                                 | 0                                       | 0            |
| h200 center > child mt20 h50 · outer 안 blk `start`                              | 85 · child y 20 (margin 안에)           | 0 · 0 (탈출) |
| h auto center > child mt20 h50 · child h50 mb30                                  | blk h 70 · 80                           | 50 · 50      |
| h100 center > child h150 · `unsafe center`                                       | 0 · −25                                 | 0 · 0        |
| h auto `min-height 200` center > h50                                             | 75                                      | 0            |
| h200 pt20 center > h50                                                           | 85 (20 + 55)                            | 20           |

- **BFC 술어** — `display_creates_bfc` = inner `FlowRoot` (`flow-root` · `inline-block`) ∨ `is_out_of_flow(position)`. `node_establishes_bfc` 와 `solve_block` 의 `creates_bfc` 가 같이 읽는다. BFC 자신의 top/bottom margin 은 형제와 정상 collapse (a mb20 · fr mt10 → fr y 30) — 종전 r9 규칙 그대로.
- **block `align-content`** — `parse_block_align_content` → `(계수 0/0.5/1, unsafe)`; `None` = normal/stretch/baseline/미인식. 여유 = used content 높이 (명시 height 면 content box, auto 면 `max(내용, min-height)` 후 max-height) − in-flow 내용 (block.rs in-flow bottom = margin box 포함). 음수 여유는 기본 safe (start), `unsafe` 접두만 음수. 오프셋은 in-flow 자식 y 와 컨테이너 baseline 에 더한다 — abs 자식은 대상 아님.
- **margin containment** — normal 이 아닌 값이면 (`start` 포함, 여유 0 이어도) `can_collapse_top/bottom` 이 닫힌다. Chrome 실측: 정렬 대상 "내용 묶음" 이 margin box 라 첫/마지막 자식 margin 이 컨테이너 밖으로 새지 않는다 (auto 높이 center > mt20 h50 → blk h 70).
- **TS 공급** — `normalizeCssDisplay` 가 `flow-root` 를 `block` 으로 접었다 (`EngineDisplay` 에 `flow-root` 추가) · `elementToEngineBlockStyle` 이 style `alignContent` 를 안 실었다 (inline-block 시뮬레이션 잔재 `engineConfig.alignContent` 만). 둘 다 없으면 engine leg 만 GREEN 이고 pipeline 이 갈린다 (23 RED).
- 인접 발견: ⑨ 삽입 때 `#[test]` 두 개 (`padded_scalar_leaf_in_fit_content_block_parent` · F5 `adr206_stretched_flex_item_cross_is_definite_for_percent_child`) 가 attribute 를 잃어 안 돌고 있었다 — 복구 (cargo 400 → 405).
- Chrome 실측 fixture: `blockFlowRootAlignContent.browser.test.ts` (engine + pipeline, 36 케이스 × 2 = 72 — baseline 48 RED, 엔진만 수리 시 pipeline 23 RED). unit `flow_root_contains_child_margins` · `inline_block_is_bfc_and_empty_flow_root_not_self_collapsing` · `block_align_content_*` 2.

### 금지 패턴

- ❌ BFC 원인을 scroll container 로만 판정 → `flow-root` · `inline-block` · abs 안에서 자식 margin 이 새어 상자 높이가 준다
- ❌ block `align-content` 를 flex 파서 (`parse_align_content`) 로 처리 → `safe`/`unsafe` 접두가 0 (stretch) 로 떨어지고 분배 폴백이 없다
- ❌ 정렬 오프셋을 여유 > 0 일 때만 margin containment 와 묶기 → `start` 와 여유 0 인 케이스에서 margin 이 탈출해 Chrome 과 20 어긋난다
- ❌ TS 운반 union 에서 CSS display 값을 접기 (`flow-root` → `block`) → 엔진 술어가 못 본다

## grid 라인 이름은 트랙이 아니다 · auto-repeat 는 "definite 한 쪽" 으로 세고 밖 트랙을 먼저 뺀다 · auto-fit 빈 트랙은 gutter 까지 사라진다 (CSS-GRID-1 §7.2.1 · §7.2.3.2, upstream 대조 ⑥, 2026-09-07)

`tokenize_template` 이 `[a]` 를 트랙 토큰으로 남겨 `auto` 트랙이 됐고 (Taffy #1138), auto-fill/auto-fit 반복 수가 minmax 의 **min px 만** 합산해 `minmax(auto, 200px)` · `25%` 가 1 반복이었으며 (Taffy #946), `expand_repeat` 이 계산한 `is_auto_fit` 을 버려 빈 트랙이 남았다 (Taffy #1035).

| fixture (Chrome 실측)                                                              | Chrome                        | 종전 엔진          |
| ---------------------------------------------------------------------------------- | ----------------------------- | ------------------ |
| G3 `[a] 1fr [b] 1fr [c]` w300 > a                                                  | 150 (2 트랙)                  | 60 (5 트랙)        |
| `[a b] 100px [c] 100px [d e]` > a, b                                               | 100 / 100                     | 40 / 40            |
| `grid-column-start: b` · `a / c` · 행 `mid` · `x 2`                                | x 100 · w 200 · y 30 · x 100  | 0 · 66.7 · 0 · 0   |
| G1 `repeat(auto-fit, minmax(100px,1fr))` w600 > a, b                               | 300 / 300                     | 100 / 100          |
| 위 + `column-gap 20`                                                               | 290 / 290, b.x 310            | 104 / 104, 124     |
| auto-fit + `grid-column-start: 3` (1 item)                                         | x 0, w 600                    | x 200, w 100       |
| G1b `repeat(auto-fill, minmax(auto,200px))` w600 > a, b, c                         | b.x 200 · c.x 400 · 한 행     | 0,20 · 0,40 · 3 행 |
| `repeat(auto-fill, 25%)` w400 > 5 item                                             | 4 트랙 100, e 2행             | 1 트랙             |
| `50px repeat(auto-fill, 100px) 50px` w400 > 5 item                                 | 3 반복, e.w 50 (뒤 50px 트랙) | 4 반복, e.w 100    |
| 대조군 auto-fill `minmax(100px,1fr)` 2 item · `150px` · 행 auto-fill · 정수 repeat | 종전과 같음                   | 일치               |

- **라인 이름** — `tokenize_template_with_line_names` 가 `[…]` 를 통째로 떼어 `(이름, 1-based 라인)` 목록으로 돌려주고 (대괄호 안 공백은 이름 구분), `tokenize_template` 은 트랙만. grid.rs 배치는 숫자 라인만 알므로 tree.rs `build_grid_placement_spec` 이 컨테이너 template 의 이름 목록으로 `b` · `x 2` 를 번호로 푼다 (`resolve_line_name`). 없는 이름은 auto (암묵 `-start`/`-end` 이름 · area 이름은 미대상).
- **반복 수** — `auto_repeat_count`: 트랙당 `repeat_count_size` = max 가 definite (px/%) 면 max (min 으로 floor), 아니면 min, 둘 다 아니면 0. **반복 밖 명시 트랙 + 그 gutter 를 먼저 뺀다** — 컨테이너 전체로 세면 `50px repeat(auto-fill,100px) 50px` w400 이 4 반복 (Chrome 3, e.w 50). 컨테이너 미결정이면 1 (§7.2.3.2 의 min-width 경로는 미대상).
- **토큰 펼침** — tree.rs 는 트랙 sizing 이 토큰 = 트랙이라 `expand_auto_repeat_tokens` 로 컨테이너 크기에서 펼친다 (열: `container_w > 0`, 행: `explicit_h > 0`). 반환 `AutoRepeatRange` 가 collapse 후보 구간.
- **auto-fit collapse** — 배치 (`placed_cells`) 뒤 구간 안 미점유 트랙을 **토큰에서 지우고** 배치 인덱스를 당긴 뒤 `placement_spec` 을 숫자 라인으로 다시 쓴다 — 마지막 `grid_layout` 이 같은 배치를 재현한다. 토큰 삭제라 gutter 도 자연히 없어진다 (`0px` 로 두면 gap 이 남아 260/260). 열만 — 행 auto-fit 은 auto-fill 로 동작.
- Chrome 실측 fixture: `gridLineNamesAutoRepeat.browser.test.ts` (engine + pipeline, 19 × 2 = 38 — baseline 22 RED). unit `test_tokenize_line_names` · `test_auto_repeat_count_rule` · `grid_line_names_and_auto_repeat`. live (Playwright): 150/150 · 290/290 b.x 310 · 200/200/200 — Chrome 동일. `presetDefinitions.ts` 회피 사유 소멸 (명시 나열은 설계 선택, R3 게이트 유지).

### 금지 패턴

- ❌ `[name]` 을 트랙 토큰으로 두기 → `auto` 트랙이 끼어 fr 분배가 깨진다
- ❌ auto-repeat 반복 수를 min 만으로 세기 → `minmax(auto, 200px)` · `%` 가 1 반복
- ❌ 반복 수를 컨테이너 전체로 세기 → 반복 밖 고정 트랙만큼 한 반복 과다
- ❌ auto-fit 빈 트랙을 `0px` 토큰으로 남기기 → gutter 가 남아 Chrome 과 gap × 빈 트랙 수 어긋난다
- ❌ collapse 뒤 원 `placement_spec` 을 그대로 `grid_layout` 에 넘기기 → 명시 라인이 지워진 트랙을 가리켜 배치가 갈린다

## flex `baseline` 은 그룹이고 라인을 키운다 · `safe` 는 넘칠 때만 start · `self-*` 는 start/end (CSS-FLEXBOX-1 §8.3 · §8.5 · CSS-ALIGN-3 §4.4, upstream 대조 ⑦, 2026-09-07)

flex.rs 에 `baseline` 코드가 없었고 (Taffy #1109 · #1127 의 전제 — `align-items: baseline` 이 stretch 0 으로 떨어짐), 정렬 파서가 정확 문자열 매치라 `safe center` 가 start (Taffy #952), `self-end` 가 default 로 떨어졌다 (#1077).

| fixture (Chrome 실측)                                                           | Chrome              | 종전 엔진    |
| ------------------------------------------------------------------------------- | ------------------- | ------------ |
| F4 row `align-items: baseline` > a h30 · b h60                                  | a.y 30              | 0            |
| 위 + b `margin-top 10`                                                          | a.y 40 · root h 70  | 0 · 70       |
| a h100 · b h20                                                                  | b.y 80 · root h 100 | 0            |
| a pb20 (합성 baseline = border-box 아래)                                        | a.y 30              | 0            |
| definite h200 — 그룹은 cross-start                                              | a.y 30 · b.y 0      | 0 · 0        |
| b `margin-top: auto` — 그룹 밖 (#1109)                                          | a.y 0               | 0 (우연)     |
| column + baseline                                                               | start (x 0)         | 0 (우연)     |
| 중첩 flex item (자식 h60) 의 baseline                                           | a.y 30              | 0            |
| wrap 2 줄 — 줄마다 독립                                                         | a.y 30 · c.y 110    | 0 · 60       |
| F8b `justify-content: safe center` w400 > w100                                  | 150                 | 0            |
| `safe center` 넘침 (w100 > w300) · `unsafe center` · 접두 없음                  | 0 · −100 · −100     | 0 · 0 · −100 |
| `safe flex-end` 넘침 · `unsafe flex-end`                                        | 0 · −200            | 0 · 0        |
| `align-items: safe center` 여유 h200 > h50 · 넘침 h100 > h300                   | 75 · 0              | 0 · 0        |
| `align-self: safe flex-end` 넘침 (컨테이너 center)                              | 0                   | −100         |
| `align-content: safe center` wrap h200 두 줄 60 · 넘침 h20                      | 70 · 0              | 0 · 0        |
| `align-items: self-end` h200 > h50 · `align-self: self-end` · column `self-end` | 150 · 150 · x 350   | 0            |

- **슬롯 계약** — `FLEX_FIELD_COUNT` 21 → **22**: 슬롯 21 `baseline_plus_one` (cross 축 baseline, border-top 기준, +1 — 0 = absent 가 zero-init 겸 기본). tree.rs `write_flex_item` 이 자식 `layout.baseline` (ADR-923 — 텍스트 leaf 첫 줄 · block 컨테이너 마지막 line box · flex 컨테이너 첫 item) 을 row 방향에서만 싣는다. golden `golden_field_contract_guard` 22.
- **코드** — align_items `ALIGN_BASELINE 4 · ALIGN_SAFE_CENTER 5 · ALIGN_SAFE_END 6`, align_self `5/6/7`, justify `JUSTIFY_SAFE_CENTER 6 · SAFE_END 7`, align_content `SAFE_CENTER 6 · SAFE_END 7`. grid 는 `grid_align_items_code` 로 0~3 계약에 접는다 (baseline → start 근사).
- **baseline 그룹** — `baseline_group(line, direction, align_items)`: 참여 = `align-self` 가 baseline 으로 해소되고 cross auto margin 없음 (§9.6 — auto margin 이 이긴다), column 은 `None` (cross 가 인라인 축 → start). item 거리 `b = margin_cross_start + (baseline ∨ border-box 높이)`, 그룹 = `max b`, extent = `max b + max(outer − b)`. 라인 cross 는 `max(outer cross, extent)` — 그룹이 라인을 키운다. 배치는 `margin_cross_start + (max_b − b)`, 그룹은 cross-start 에.
- **safe** — `strip_overflow_position` (⑧ 에서 도입) 을 네 파서가 같이 쓴다. safe 코드는 여유를 `max(0)` 로 clamp 한 center/end — 접두 없음은 종전대로 unsafe (crossAxisOverflow 실측 유지). `self-start`/`self-end` 는 writing-mode 미지원이라 start/end 동치.
- Chrome 실측 fixture: `flexBaselineSafeAlign.browser.test.ts` (engine + pipeline, 26 × 2 = 52 — baseline 34 RED). unit `flex_align_items_baseline_group` (leafBaseline 12 → y 48, extent 78) · `flex_safe_prefix_and_self_keywords`. live (Playwright): a.y 40 · b.y 10 · Text y 55.9 (DOM 55) · safe 0 · unsafe −100 · self-end 150.
- **LOW deferred (production 재현 없음)**: `first baseline`/`last baseline` 구분 (둘 다 첫 baseline 근사 — 다중 줄 block item 에서 last 가 다르다) · grid `align-items: baseline` (start 근사) · flex `align-content: space-evenly` 가 stretch 0 으로 떨어지는 기존 gap · 컨테이너 자기 baseline 을 내는 item 은 아래 「컨테이너 baseline = 첫 item」.
- **컨테이너 baseline = 첫 item (2026-12-20 — ADR-923 Phase 2 의 「원천 없는 item 은 건너뛴다」 를 대체)**: flex 는 첫 라인에서 baseline 정렬 참여 item, 없으면 첫 item (`flex::container_baseline_item` — reverse 는 라인의 마지막), grid 는 첫 row 첫 item. 그 item 에 원천이 없으면 border-box 아래로 합성한다 (item 이 없는 컨테이너만 원천 없음). 종전 건너뛰기는 아이콘 버튼의 baseline 을 상자 바닥으로 만들어 뒤 내용이 6px 내려갔다. Chrome 실측 (26 px `align-items: center`, item 14): 아이콘 하나 20 · 아이콘 + 글자 20 · 글자 + 아이콘 17 · column 14 · margin-bottom 4 → 18 (margin edge 아님) · row-reverse = 왼쪽 끝 item · grid 20. 게이트 `tests/parity/containerBaselineSynthesized` · Rust `container_baseline_synthesized_from_first_item`. Canvas 가 primitive 로 그리는 부품이 DOM 에서 flex 자식 (pseudo 포함) 이면 leaf 에 `leafBaseline` 을 준다 (Switch 손잡이 `catalogSwitchThumbBaseline`).

### 금지 패턴

- ❌ 컨테이너 baseline 에서 원천 없는 첫 item 을 건너뛰고 뒤 item 의 글자를 쓰기 → Chrome 은 첫 item 을 합성

- ❌ baseline 을 item 별 offset 으로만 처리하고 라인 cross 를 안 키우기 → auto 높이 컨테이너가 그룹 아래를 잘라낸다 (root 70 이 60)
- ❌ `safe` 를 파서에서 접두만 떼고 같은 코드로 보내기 → 넘침에서 unsafe 와 같아진다
- ❌ column 방향에 baseline 그룹 적용 → Chrome 은 start
- ❌ 슬롯 21 을 raw baseline 으로 두기 → zero-init 0 이 "top 이 baseline" 이 되어 정렬 미참여 item 까지 옮긴다

## intrinsic 키워드 폭 (`min/max/fit-content`) 의 보고는 auto 와 같은 content-box — 컨테이너 · leaf · 세 부모 커널 (CSS-SIZING-3 §5, 2026-09-18)

`catalogComponentBox` Tooltip 케이스 (implicitStyles 가 `width: fit-content` 주입 · catalog padding 6/10) 가 HEAD 에서 RED 였다 — flex row 부모 안에서 엔진 80 / Chrome 60. 키워드 폭의 박스 계약이 소비처마다 달랐다: `measure_intrinsic_width` 의 mn/mx 는 auto solve 의 반환 (content-box) 인데 `solve_node` 키워드 블록은 border-box 로 읽어 `explicit_w` 에 그대로 넣었고 (내부 content 가 pad 만큼 모자람 — body 직계 Tooltip 의 Description 29 / 49), flex 3.5 는 키워드 item 을 px 로 덮어 다시 풀어 border-box 를 content 슬롯에 실었다 (+20), grid 기여 `child_auto_inline_pad_border` 는 키워드를 명시 크기로 보고 pad 를 안 더했다 (−20), leaf `resolve_leaf_intrinsic_width` 는 키워드를 border-box 로 보고했다. block 부모만 우연히 60 (block.rs 가 FIT_CONTENT 를 content + pad 로 계산).

| fixture (Chrome 실측)                                                              | Chrome | 종전 엔진            |
| ---------------------------------------------------------------------------------- | ------ | -------------------- |
| flex row > `width:fit-content`/max/min + padding 10·10 컨테이너 (자식 40)          | 60     | 80                   |
| grid > 같은 컨테이너 (`justify-items:start`)                                       | 60     | 40                   |
| block > 같은 컨테이너                                                              | 60     | 60 (내부 content 20) |
| flex row · column · grid · block > 같은 키워드 + padding 의 측정 leaf (스칼라 40)  | 60     | 80 / — / 40 / 60     |
| grid > `height:fit-content` + padding 6·6 컨테이너 (자식 14)                       | 26     | 14                   |
| R8-d `fit-content` + grow + overflow hidden, leftover 40 (used 가 키워드를 이긴다) | 40     | 40 (유지)            |

- **계약** — 키워드 폭도 auto 처럼 **content-box 로 보고**하고 자기 layout 만 border-box 다. `solve_node` 키워드 블록: `explicit_w = resolved + own_pb_h` (내부 배치는 border-box), dispatch 뒤 `keyword_content_w` 면 `cw −= own_pb_h`. fit-content 의 stretch-fit 도 content 산술 (`avail − margin − pad_border`). leaf `bb()` 는 `(content, content + pad_border)`.
- **소비처** — grid `child_auto_inline_pad_border` 는 `resolve_dimension_opt` None (auto 와 키워드) 에 pad 를 더한다 · `place_grid_axis` 의 `cw_box`/`ch_box` 는 키워드도 pad 를 더한다 (키워드는 `explicit` 게이트 — stretch 억제 — 에만) · flex 3.5 는 키워드 main 을 여전히 used px 로 덮되 (used 는 분배 결과 — R8-d) 재-solve 의 border-box 반환에서 `data[off+7]` 을 빼서 content 슬롯에 싣는다 · flex 2-b base size 는 키워드별 (`min-content` → min, `fit-content` → clamp(min, avail − margin − pad, max), 그 외 max).
- 실측: Rust `padded_keyword_container_as_flex_and_grid_item` (3 키워드 × 3 부모 × 컨테이너/leaf + column cross + grid 블록 축) · parity `catalogComponentBox` Tooltip GREEN (1395 → 1396, 기존 실패 4 동일) · live `apps/builder/scripts/tooltip-keyword-width-live.mjs` — row frame 안 Tooltip 89×44 → **69×44**, body 직계 Description 29 → **49** (둘 다 Description + 20, x 10). Preview 는 standalone Tooltip DOM 을 안 그려 DOM leg 는 `catalogComponentBox` 가 진실.

### 금지 패턴

- ❌ `measure_intrinsic_width` 의 mn/mx 를 border-box 로 읽어 `explicit_w` 에 그대로 넣기 → 내부 content 가 pad 만큼 모자란다
- ❌ flex 3.5 재-solve 의 반환을 키워드 item 의 content 슬롯에 그대로 싣기 → padding 이중 가산
- ❌ grid 기여/배치에서 키워드를 "명시 크기" 로 분류해 pad 생략 → 트랙·상자가 pad 만큼 모자란다
- ❌ 키워드 item 의 3.5 override 를 빼고 키워드를 다시 해소하기 → used main (분배 결과) 이 아니라 preferred size 로 되돌아간다 (R8-d 42 / Chrome 40)

## 부록 — rule 에서 옮긴 원문 (2026-11-15)

> `.claude/rules/layout-engine.md` 가 다시 84KB 로 불어나 (2026-08-31 분리 뒤 재증가) 사건 기록 · 실측 수치 · 색인 행 전문을 글자 그대로 옮겼다. rule 에는 불변식 한 줄만 남는다. 새 실측 기록 (Why · 수치 · fixture) 은 이 파일에 쓴다.

### A. 머리말 규칙 (2026-11-03 ~ 11-15)

- page body 는 엔진 노드 둘이다 — 화면 상자 (body record: page 프레임 크기 · 배치 · overflow, `display: block`) 와 내용 상자 (`::part:page-content`: body 의 display · gap · padding · max-height · line box, 자식은 여기 산다). 늘 두 상자다 (미리보기가 구조를 바꾸지 않는다 — `pageBodySplit`). 프레임은 Publish 가 그리는 body 그대로다 (사용자 결정 2026-11-13 — Builder 전용 프레임 높이 없음): Height 가 없거나 `auto` · `fit-content` 면 프레임 `height: fit-content` + 내용 상자 `min-height` = Min H (px · `%` · `vh` 는 화면 기준 px, 없으면 화면 — `catalogPageContentMinHeight`) 라 프레임이 내용을 따라간다. Height 를 저작하면 (`catalogPageBodyHeightAuthored`) 프레임 = 그 높이 (`%` · `vh` 는 breakpoint 화면 기준 px — page 의 부모는 화면이다, `catalogPageFrameHeight`) · 내용 상자 `height: 100%` 라 넘치는 내용은 프레임 안에서 스크롤한다 (Publish 는 `html` ~ `#root` 의 `height: 100%` 체인으로 같은 높이). 프레임이 화면보다 길면 화면 끝에 점선 (`pageBorders.fold`). page 아래 손잡이는 Height 를 저작했으면 Height, 아니면 Min H 를 쓴다 (`pageBodySizing`). `fit-content` 는 키워드여야 한다 — `auto` 는 page 격자 행으로 늘어나 빈 page 가 옆 긴 page 높이를 따라갔다 (빈 내용 상자도 `standsEmpty` 로 엔진 트리에 둔다). 자식을 감싼 part 는 `wrapperPartOf` 로 찾는다. 내용 상자를 바꾸는 값 (gap · display …) 은 그 part 의 style 이라 미리보기 (`previewRecord`) · Canvas 의 형제 판정 (`blockFlowSiblingsFixed` — 자식을 감싼 part 의 입력) 도 part 를 읽는다. **Why (2026-11-13)**: catalog runtime 이 body 에 `height = 페이지 높이` 를 넣어 세로 flex body 가 넘치는 자식을 압축했다 (Accordion 101 → 55 · ListBox 191 → 0 근처, Chrome 도 definite 높이면 overflow ≠ visible 자식을 0 까지 누른다) — 옛 파이프라인이 07-28 에 고친 「body 는 뷰포트가 아니다」 (원장) 가 ADR-248 이관에서 빠졌다. 높이 하나 (`minHeight`) 로만 바꾸면 page 격자의 auto 행이 내용 높이로 자라 다음 page 가 밀린다 — 그래서 두 상자.
- 측정 leaf 의 세로 flex 최소 높이는 min(내용, 직렬화된 px 높이) 를 `contentMinHeight` 로 넘긴다 — 높이가 글리프 · ColorWheel 지름에서 온 경우도 (`styleOf` 의 `out.height`). **Why (2026-11-13)**: 조건이 `box.height` 숫자일 때만이라 높이 고정 세로 flex 에서 Icon 이 18 → 11.9 (Chrome 18 — svg 내용이 최소값).
- flex 주축에 직접 넣은 크기 (`sizing` px · 직접 쓴 `%` · `vh`) 는 `flex-shrink: 0` 이다 — 해석 단계 `catalogFixedMainShrink` (`fillLayout.ts`) 가 record `fillLayout` 에 싣고 Canvas `styleOf` · DOM 이 같이 읽는다. 크기를 쓸 때 shrink 를 함께 저장하지 않는다 (부모 display · 방향이 나중에 바뀐다). rule 기본 길이 · 직접 넣은 Shrink 는 제외. **Why (2026-11-13)**: catalog Height 쓰기가 크기만 써서 옛 Fixed 계약 (`sizeModeResolver.resolveFixed`) 이 빠졌고, 넘치는 세로 flex body 에서 Height 400 Table 이 128 로 줄었다 (`bodyColumnFlexSqueeze.test.tsx`).
- Ratio 잠금은 따라가는 축을 `fit-content` 로 문서에 쓴다 (`catalogRatioCommand` — 직접 정한 축이 기준, Height 만 정했으면 Width 가 따라감). 따라가는 축 판정 (`getRatioDependentAxis`) 은 `auto` · `fit-content` · `min-content` · `max-content` 를 정해지지 않은 축으로 센다 (`isFixedRatioAxis`). 계산은 엔진 · 브라우저의 CSS 규칙 그대로 — TS 에서 규칙 기본 크기를 몰래 빼지 않는다. **Why (2026-11-13)**: 잠금이 직접 넣은 Height 만 지워 규칙이 높이를 주는 Chart (240) 는 Width 640 · 1:1 에서 두 축이 정해진 채 640 × 240 이었다 (Chrome 도 같은 규칙 — 둘 다 정해지면 비율 무시).

- 세로 flex 안 `align-self` 가 stretch 가 아닌 auto 폭 자식은 fit-content (min(max-content, max(min-content, available))) 다 — `solve_flex` 는 max-content (`measure_intrinsic_width`) 가 사용 가능한 폭을 넘을 때만 그 fit 폭으로 한 번 배치한다 (`column_item_overflow_fit` — `solve_block_child` 의 shrink-to-fit 과 같은 식, 넘지 않으면 지금처럼 indefinite 폭: `%` 폭 자손의 indefinite 계약은 그대로). 먼저 indefinite 로 재고 다시 배치하면 넘치는 자식마다 두 번 solve 하고 `last_avail` 이 번갈아 증분 skip 이 맞지 않는다. **Why (2026-11-15):** toggle 버튼 (indicator + 긴 라벨) 이 내용 폭 298 로 field (204) 를 넘어 라벨이 줄바꿈되지 않았다 — Chrome 204 · 글자 178. Rust `column_flex_start_item_cross_size_is_fit_content_and_lays_children_at_it`.

- intrinsic 폭 컨테이너의 preferred aspect ratio는 최소 높이를 인라인 최소 기여로 전송한다. 확정 폭은 유지하고 max-width로 전송을 제한하며, 커진 used 폭에서 자식을 다시 배치한다. **Why (2026-11-07):** icon-only ActionButton의 1:1 비율·min-height32가 있어도 엔진은18×32를 반환해 ActionBar clear/count가 어긋났다. Chrome의 flex/block/grid21조건과 같은32×32, 명시 폭10·최대 폭20·높이48 및 padding/border 조건으로 고정한다.

- `display: contents`의 보고용 경계에 `position: fixed` 자식의 중간 상자를 합치지 않는다. fixed 좌표의 기준 변경은 최종 viewport 배치가 담당한다. **Why (2026-11-04)**: padding 24×56 안의 100×32 트리거가 fixed overlay를 열면 0,0의 124×88 선택 경계로 변했다. 중첩 contents·fixed 위치 변경에서도 트리거 경계와 viewport 좌표가 각각 유지되어야 한다.

- flex item 재배치의 used 크기는 백분율 min/max의 새 containing block이 아니다. 원래 부모 문맥에서 해소한 제약을 임시 적용하고 저작 값을 복원한다. 미해소 %를 px로 치환한 반환도 content 슬롯으로 되돌릴 때 padding을 제외한다. **Why (2026-11-03)**: Open Sheet의 `max-height:90%`가 두 번 적용되고 SheetContent의 padding이 중복되어 Preview와 높이가 달랐다.

- 숨김 처리로 서브트리 layout을 0으로 덮어쓸 때는 기존 solve 결과와 available 키도 함께 무효화한다. **Why (2026-11-03)**: Sheet Open의 활성→비활성→활성에서 clean 자손이 이전 `last_solved`로 skip되어 제목·본문·닫기 버튼의 좌표가 0에 남았다. 숨긴 서브트리는 clean 상태를 유지하되 재표시 첫 solve는 다시 실행해야 한다.

### B. 재계산 경로 · 기타 규칙의 Why

- Grid auto 행 기여는 auto뿐 아니라 min/max/fit-content 높이 자식도 padding·border를 포함한다.
  **Why (2026-10-14)**: 두 경우 모두 solve 반환이 content-box다. intrinsic을 제외하면 Select Side의 행·선택 영역이 버튼보다 낮은 Label 높이로 축소된다.
- **waterfall = `grid-template-rows: masonry` (2026-10-26)**: CardView · GridList `layout: waterfall` 이면 `styleOf` 가 이 키워드를 보내고 엔진 `solve_grid_masonry` 가 열 트랙 그대로 · 항목은 가장 짧은 열 아래 (1px 안 동률은 왼쪽) · 컨테이너 = 가장 긴 열로 놓는다. DOM 은 같은 규칙을 `runtime/waterfall.ts` `catalogWaterfallPlace` 가 한다 (브라우저 masonry 트랙 미사용) — lane 규칙을 바꾸면 Rust `masonry_lanes` 와 TS `catalogWaterfallLanes` 를 같이.
- 중첩 flex의 min-content 측정은 자식 컨테이너의 min-content를 사용하고, flex 재배치 후에는 원래 main basis를 보존한다.
  **Why (2026-10-14)**: 텍스트+Icon을 감싼 span의 최소 폭이 68px 대신 113px가 되어 shrink가 막혔다. used 폭을 다시 basis로 쓰면 부모 최종 폭과 손자 배치 폭도 달라졌다.
- fixed 배치는 viewport 단계에서 수행하고 부모 기준 임시 배치로 최종 제약 캐시를 덮어쓰지 않는다. 크기 재사용은 subtree/environment 세대와 containing block 제약이 같을 때만 허용하고, 부모 이동에 따른 좌표 환산은 현재 값을 사용한다.
  **Why (2026-11-04):** Select 50개 Open의 무관한 형제 편집에서 부모/viewport 이중 배치와 min-width 재solve가 반복됐다. 실제 WASM fixture 중앙값 17.57ms → 1.05ms; auto/%/inset·viewport·DPR·숨김 전환은 fresh layout과 대조했다.
- `zero_subtree_layout`은 최종 fixed 크기 캐시도 무효화한다. intrinsic 측정 결과와 실제 자손 좌표를 보유한 최종 배치 캐시의 수명은 다르다.
  **Why (2026-11-04):** 부모 display:none → block에서 fixed 자손의 세대는 그대로인데 내부 좌표가 0으로 초기화돼, 크기 캐시만 재사용하면 자손이 0 좌표에 남았다. 부모 숨김 후 fresh layout 대조가 원복 RED를 확인했다.
- rule §TS 잔존 계약 에서 옮긴 원문: **2026-07-28 제거 (ADR-170)**: 컨테이너의 **intrinsic 키워드** 선해석은 잔존 목록에서 빠졌다 — 엔진이 측정으로 정확값을 소유한다 (§컨테이너의 `width: min/max/fit-content`). 컴포넌트별 TS 주입 (`implicitStyles`) 은 2026-10-05 옛 파이프라인과 함께 삭제 — 컴포넌트 구조값은 catalog rule (containerStyles · part rules) 이 공급한다.
- rule §기타 규칙 에서 옮긴 원문: Block-child normalization (구 fullTreeLayout §5.5 width:100% 보정) 은 ADR-923 Phase 5 에서 삭제 — block 컨테이너 안 block 자식의 auto→stretch 는 엔진 block.rs
- rule §TS 잔존 계약 의 옛 `rewrap` 행 원문: `rewrap` — **height-for-width 1회 재측정** (`compositionRoot.ts`, 옛 Step 4.5 와 같은 축소 계약, ADR-165 Phase 2) — 폭 확정 후 높이 재줄바꿈 재측정만 담당 — 폭 재보정 확장 금지 (폭 축은 엔진 소유). 재계산 경로 표의 옛 서술: `rewrap` = height-for-width 1회 재측정 (텍스트 leaf 를 확정 폭으로 다시 재 `wrapHeights` → `updateNodeStyle` → `computeLayout` 한 번 더). 옛 Step 4.5 와 같은 축소 계약. 지금 `rewrap` 은 텍스트 leaf 외에 가상 grid 의 열 (ADR-310 Phase 8) 과 calendargrid 의 폭 기준 높이도 다시 낸다 — rule 의 `rewrap` 행이 현재 계약이다.

### C. position: absolute / fixed / sticky

- out-of-flow 배치는 **엔진 구현** (`tree.rs::place_absolute_children` + `resolve_abs_axis` — 양측 inset stretch / margin-auto 센터링 / 음수 inset·margin, 2026-07-14 `67ddfe899`). TS 에서 absolute 배치 보정 재도입 금지.
- 양측 inset 으로 늘어난 auto 크기 absolute 상자는 **늘어난 상자로** 자기 absolute 자식을 다시 놓는다 (CSS 2 §10.1 — 2026-10-08 ADR-256 Phase 7 판독 M1: 늘이기 전 solve 는 absolute 자식만 가진 상자를 0 으로 봐 손자 `%` 가 0). Rust `absolute_stretched_container_places_its_children_in_the_stretched_box`
- **양쪽 inset + 자기 정렬 (ADR-275 Phase 1, 2026-10-19)**: `justify-self` (가로) · `align-self` (세로) 가 stretch · normal · auto 가 아니면 auto 크기는 fit-content 로 두고 inset 영역 안에 정렬한다 (css-position-3 §4.3 — `parse_abs_self_align` · `resolve_abs_axis` ④). `unsafe` 만 넘칠 때 그대로 두고, 접두 없음 · `safe` 는 margin box 를 containing block 안으로 당긴다 (Chrome 156 · WebKit 27.2 실측). 늘이기 제외 판정 (`size_fixed_*` = 명시 길이 ∨ `min/max/fit-content` ∨ 자기 정렬) 과 padding · border 가산 · leaf layout 읽기 판정 (`has_*` = 명시 길이) 을 합치지 않는다. **Why**: 합치면 키워드 크기 · Hug 의 solve 반환 (content-box) 에 padding · border 가 빠져 88 → 60 (리뷰 r1 H2, 변이 RED). 양쪽 margin auto 의 음수 여유는 가로 시작 margin 0 · 세로 반씩 (Chrome). oracle `absoluteSelfAlign.browser.test.ts` · Rust `absolute_unsafe_center_*` · `absolute_fit_content_margin_auto_centers` · `absolute_margin_auto_negative_free_inline_starts`
- **의도적 미지원 2건** (ADR-164 Phase 0 실측 — 실사용 0건 확인 후 종결, breakdown §7 0-3 — 첫째는 2026-10-12 재개):
  - containing block **조상 체인** 탐색 (nearest positioned ancestor) — **2026-10-12 재개** (ADR-256 G5 예제 12: 작성자가 SliderFill 을 frame 으로 감싸 positioned ancestor 2단). 부모가 `position: static` 을 **명시**하면 그 absolute 자식은 가장 가까운 positioned (`relative` · `absolute` · `fixed` · `sticky`) 조상의 padding box 기준 (`tree.rs::place_static_descendant_absolutes`, 좌표는 여전히 직계 부모 기준). `static` 은 catalog 가 positioned 부품 상자 (SliderTrack 등 rule `position: relative`) 안에서 부품을 감싼 layout frame 에만 싣는다 (`presence.ts` `catalogStaticPartFrame` → `styleFor`) — 위치 미지정 부모는 종전대로 직계 부모 (저작 absolute 의 inset 은 부모 padding box 기준 — ADR-275). Rust `absolute_child_of_static_parent_*` 3 · `adr256Phase7Review` G5 예제 12
  - `position:fixed` — **ADR-275 Phase 7 (사용자 결정 6, 2026-10-20)**: viewport = page root (compute root 의 직계 자식) 의 border-box 원점 + `set_viewport` 크기 (breakpoint 화면 — page 가 더 길어도 스크롤 0 의 화면). 엔진은 정상 배치 뒤 `place_fixed_boxes` 가 다시 놓는다 (`place_absolutes_in` 의 `cb_borders = false` — 크기 · `%` · inset · 자기 정렬 · static 위치, 기록은 직계 부모 기준). `fixed_count` 0 이면 건너뛴다. Canvas 는 `renderCommands` 의 page 층 (`FixedLayer`) 에서 그린다 — 조상 clip · 스크롤 밖, 담은 page 자식 뒤, page 스크롤은 `unscrollOwnerId` 로 되돌림 · page 스크롤 때 옮기지 않음. 부분 재기록은 fixed 가 top layer 라 거부 → 다시 묶음. 미지원: transform · filter 조상 (저작 입력 없음). oracle `fixedPosition.browser.test.ts` · Rust `fixed_is_placed_in_the_page_viewport` · `adr275FixedAuthored`
- **`position: sticky` — 엔진 constraints + 렌더 오프셋 (ADR-267, 2026-10-17)**: sticky 상자는 in-flow 그대로 배치되고, 엔진이 Blink `ComputeStickyPositionConstraints` 계약의 constraints 를 별도 API 로 낸다 (`tree.rs::sticky_constraints` → `getStickyConstraints` · `PersistentLayoutTree.getStickyConstraints` — sticky 노드만, geometry batch 불변). owner = 가장 가까운 `is_scroll_container` (`hidden · scroll · auto`, `clip` 제외 — Canvas 스크롤 UI 의 `catalogOverflowScrolls` 와 다른 술어), 기준 영역 = 부모 padding box (부모가 owner 면 scrollable overflow) − padding − sticky margin, inset 전부 auto 면 constraints 없음. `%` 는 배치와 같은 기준 — owner · 부모 padding 은 그 상자를 풀 때의 available (`used_box_ctx` = `last_avail`, Blink `PaddingOutsets`), sticky margin 은 부모 content 폭 (Blink `ContentLogicalWidth`). **Why (2026-10-19)**: 셋 다 그 상자 자신의 폭으로 풀어 Chrome 과 10px 어긋났다 (oracle `%` 3 케이스) — 문서 스키마는 padding · margin `%` 를 받지 않아 지금은 엔진 API 층에만 닿는다. Canvas 는 `resolveStickyOffset` 로 owner 의 스크롤만큼 옮기고 그 delta 를 paint · bounds · hit · 자식 문맥에 같이 쓴다 (`renderCommands.ts` `visitElement`). TS 에서 sticky 위치를 재계산하지 않는다. oracle `stickyPosition.browser.test.ts` · Rust `sticky_constraints_*`. **저작 sticky (ADR-275 Phase 6, 2026-10-20)**: 노드 `layout.position: sticky` + `inset*` 를 검증이 받고 (Position 절 Sticky — 네 칸 = 붙는 거리) 같은 경로로 간다. z-index 없는 sticky 상자는 같은 z 안에서 흐름 형제 뒤에 그린다 (CSS positioned layer — `sortChildElementsByZIndex`), 그리기 층 (z-index · sticky) 이 바뀐 record 는 장면을 다시 묶는다 (`canvasBinding.ts` `paint-order`). **Why**: 묶인 장면에서 sticky 로 바꾼 상자가 제자리 재기록만 돼 스크롤된 항목 아래로 숨었다 (live). `adr275StickyAuthored` · `stickyPaintOrder`

### D. 색인 표 행 원문 (§1 ~ §35)

엔진(`packages/engine/**`)의 배치 알고리즘을 바꾸기 전에 (거처 열의 `fullTreeLayout` · Step N · `layoutCache` 는 기록 당시의 TS 거처다 — 지금 production TS 쪽 거처는 `compositionRoot.ts` 의 `styleOf` · `rewrap`) 이 원장의 해당 절 — 규칙 · 거처 · Chrome 실측 표 · fixture 민감도 · **금지 패턴** — 을 읽는다. 아래는 절당 한 줄, 규칙과 fixture 만이다.

| §   | 규칙 (한 줄)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 거처                                                                                                                                                                                               | Chrome 실측 fixture                                                                 |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 1   | 컨테이너 used size 는 min/max clamp **뒤** 값 — flex main·cross / grid block / 인라인 네 축 모두 clamp 값으로 재분배. aspect-ratio 는 clamp 뒤 파생 + content 하한                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `solve_flex` 3.6/3.7 · `solve_grid` 재진입 · `solve_node`                                                                                                                                          | bodyViewportBox · basicAxisContainerSize                                            |
| 2   | body 는 뷰포트가 아니다 — 주입은 `width=pageW` + `min-height=pageH` 하나, 보고 높이는 뷰포트 상자(Step 5), 프레임 슬롯 블록 축 주입 제거                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `fullTreeLayout` Step 1.5/5 · `resolvePageSlotStyle`                                                                                                                                               | bodyViewportBox · pageSlotStyle                                                     |
| 3   | 늘어날 available 이 없으면 기여는 **content** — `INDEFINITE_AVAIL` 에서 auto 폭은 fit-content, `width:%` 텍스트 leaf 도 스칼라 공급                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `solve_block` · `enrichWithIntrinsicSize`                                                                                                                                                          | containerAlign                                                                      |
| 4   | shrink-to-fit 은 크기 확정 **뒤** 한 번 더 — 컨테이너 상자는 1차 값 유지, grid 는 원본 토큰 재계산(암묵 열만 freeze), `inline_intrinsic` definite 게이트                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `shrink_to_fit_settled` + 세 `solve_*` 말미                                                                                                                                                        | shrinkToFitInline                                                                   |
| 5   | automatic minimum size §4.5 는 엔진 소속 — 구 Step 5.7 제거·재도입 금지, 텍스트 leaf 는 스칼라 2종(`contentMinWidth`/`contentMaxWidth`) 계약 · row definite 컨테이너 item 의 content 제안은 2-b 가 아니라 커널 결과 기반 지연 floor (`flex_layout_with_definite_floor` — floor 없는 결과 < specified 인 item 만, ADR-268)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `flex.rs::parse_item` · `resolve_leaf_intrinsic_width` · `definite_item_floor_may_bind`                                                                                                            | autoMin · intrinsicSizing                                                           |
| 6   | 컨테이너 intrinsic 은 측정 모드 센티넬 `-2`/`-3` 재실행 — 캐시 키는 `mutation_gen`(dirty 아님), grid 축 포함, `is_row` 밖 확장 금지 · 자기 폭 제외 슬롯 `intrinsic_content_w` 의 키는 `subtree_gen` (mutation 진입점의 조기 종료 없는 조상 walk 만 쓴다 — 측정 pass 는 안 쓴다, ADR-268)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `measure_intrinsic_width` · `measure_intrinsic_content_width`                                                                                                                                      | containerIntrinsic                                                                  |
| 7   | 증분 skip 키는 dirty **와** `last_avail` 둘, 반환은 `last_solved` — 재부모화 stale / padded auto 컨테이너 `2×(pad+border)` 누적 성장 · 트리 단위 `last_compute` 는 **root handle 자신을 지울 때만** 비운다 (2026-10-21 — 모든 `remove_node` 가 비우면 다음 compute 가 트리 전체를 dirty 로 풀어 삭제 · 데이터 연결 1건이 22 페이지 문서 전체 1 pass, solve 46k · 80 ms)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `TreeNode::last_avail/last_solved`                                                                                                                                                                 | tree.rs `reparent_*` · `incremental_skip_*`                                         |
| 8   | 컨테이너 `width: min/max/fit-content` 는 엔진이 측정으로 해소(clamp 앞) — TS 선해석 제거(합성 leaf 만 예외), grid 제외                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `solve_node` + `width_intrinsic_keyword`                                                                                                                                                           | basicAxisContainerSize                                                              |
| 9   | 그리드 자신의 min/max-content — `inline_intrinsic` 한 곳에서 트랙을 자식 기여로 px 확정, `%`=`auto`, min-content 모드에서 `fr` 안 폄, 폭은 트랙 extent                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `solve_grid::inline_intrinsic`                                                                                                                                                                     | gridContainerIntrinsic                                                              |
| 10  | 그리드 블록 크기 = **행 트랙 extent**(셀 bbox 아님) — 암묵 행은 `grid-auto-rows`, 매핑은 `resolve_child_cells`, 반환은 content-box                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `solve_grid` · `grid::resolve_child_cells`                                                                                                                                                         | gridContainerBlockSize                                                              |
| 11  | 교차축 라인 cross 는 컨테이너 cross **대입**(`max` 아님)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `flex.rs::flex_layout`                                                                                                                                                                             | flexSweep(음수 여유 축)                                                             |
| 12  | 넘칠 때의 정렬 — 위치 정렬은 음수 offset(`*_raw`), 분배 정렬은 `.max(0)` 유지; 미결정 main 센티넬 가드 4곳; grid `align-content` 는 `explicit_h>0` 판정                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `place_line_*_axis` · `solve_grid`                                                                                                                                                                 | crossAxisOverflow · gridAlignContent                                                |
| 13  | 백분율 — 인라인 축은 상속 available 로 확정, 블록 축은 `explicit_h>0` 만; `%` ctx 와 자식 재귀 available **두 게이트** 모두. **`explicit_h` 자리엔 부모 배치가 확정한 used 값도 온다** (ADR-206 — stretch (a) 커널 전 · (b) 커널 뒤 wrap/min-max · (c) column post-flexing main · grid area · aspect `%` base 는 `pct_base_h` 별도 채널, 소비자 게이트로 2^d 차단)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `solve_flex`/`solve_block` ctx + `child_containing_h` · `TreeNode.definite_h` · `solve_node_definite` · `definite_consumer_flags`                                                                  | percentSize §ADR-206 · containerIntrinsic K · golden N11/N12                        |
| 14  | flex item 재-solve 는 **자기가 푼 available** 기준 — fallback=content, override 는 auto 아닌 모든 main, `cross_definite`=`cross_definite_self`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `solve_flex` 3.5                                                                                                                                                                                   | basicAxisContainerSize                                                              |
| 15  | `margin:auto` 는 커널이 **라인 단위**로 흡수 — `margin_auto_mask` off 20, stretch·align-self 억제 동반, tree.rs 후처리 재도입 금지                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `flex.rs::place_line_*` · `write_flex_item`                                                                                                                                                        | autoMargin                                                                          |
| 16  | `*-reverse` 는 위치만 반사 — 반전 축의 물리 margin 쌍 **+ auto 마스크**를 `MarginAxisReverse` 로 스왑해 커널에 정방향 전달                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `tree.rs::write_flex_item`                                                                                                                                                                         | reverseMargin                                                                       |
| 17  | 그리드 영역은 containing block — `place_grid_axis` 단일 함수, 명시 크기·margin·min/max 존중, 넘침은 자르지 않음                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `place_grid_axis`                                                                                                                                                                                  | gridItemBox                                                                         |
| 18  | `auto` 트랙 §12.8 stretch — 측정 후 `*_auto_idx` 인덱스로 판정, `normal`/`stretch` 게이트, definite 는 `explicit_*`(가로는 `inline_intrinsic.is_none()` 포함)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `tree.rs::stretch_auto_tracks`                                                                                                                                                                     | gridAutoTrackStretch                                                                |
| 19  | `minmax()` §12.6 는 상한까지 — 게이트 없음, 균등+freeze+재분배, `fr` 여유는 성장분 뺀 `container - Σsize`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `grid.rs::maximize_tracks`                                                                                                                                                                         | gridMinmaxTracks                                                                    |
| 20  | 트랙 크기는 자식 **content 기여** §12.5 — min·max 두 값, §6.6 clamp 는 아이템 단위(선호 크기 auto 일 때만), `minmax` 안 `%` 는 파싱 시 해소                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `tree.rs::resolve_track_with_contribution`                                                                                                                                                         | gridTrackContribution                                                               |
| 21  | 단독 `fr` = `minmax(auto, fr)` — §12.7.1 freeze-restart, 기여는 margin-box(`%` margin 은 0)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `split_track_sizing` · `col_contribution`                                                                                                                                                          | basicAxisContainerSize/ChildSize                                                    |
| 23  | grid item 의 크기 키워드도 stretch 를 이김 — `explicit` 판정에 `size_is_intrinsic_keyword` OR                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `place_grid_axis`                                                                                                                                                                                  | gridTrackContribution I                                                             |
| 24  | absolute used size 는 min/max clamp **뒤** 값 (`resolve_abs_axis((min,max))` 단일 지점, stretch→clamp 면 over-constrained 재적용) · 빈 block 상자도 stretch 폭에서 aspect 높이 전송 (군집 F 에 leaf ② 만 진입)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `resolve_abs_axis` · `solve_node` 군집 F                                                                                                                                                           | absClampAspectLeaf                                                                  |
| 25  | grid 암묵 트랙은 **배치 결과**에서 — 명시 배치 축은 한계 없음 (`block_fits` `i32::MAX`), 자동 축은 `implicit_minor_count`, 암묵 트랙 수 = `max(start+span)` 열·행·flow 무관, 크기는 `grid-auto-*` 순환 (기본 `auto` 기여+stretch), 정수 `repeat()` 토큰 펼침, 라인 ±10,000 clamp (Chrome 10M — 의도된 편차), 셀 폴백 100 없음 (ADR-206 Phase 2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `grid::resolve_cells_from_intents` · `with_implicit_tracks` · `expand_repeat_tokens` · `solve_grid` 암묵 열/행 합성                                                                                | gridImplicitTracks · shrinkToFitInline flow:column                                  |
| 26  | auto 축 solve 반환은 **content-box** — leaf 스칼라 경로도 (layout 은 border-box 별도) · grid 기여/배치 (`col_contribution` · 행 기여 · `place_grid_axis` real_size) 가 auto 축 자식에 pad/border 가산 (`child_auto_*_pad_border`, 기여의 `%` padding 은 0) · flex `off+19` row 는 content 공간 (Taffy #1018)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `resolve_leaf_intrinsic_width` · `solve_grid` · `write_flex_item`                                                                                                                                  | paddedLeafIntrinsic · shrinkToFitInline (padding 132)                               |
| 28  | BFC 원인 넷 — scroll container · flex/grid item · **flow-root/inline-block** · **abs-pos** (`display_creates_bfc`) — 자식 margin 이 안에 남는다 · block `align-content` (Chrome 123+) 는 in-flow 묶음 (margin box) 을 여유에 정렬하고 normal 이 아니면 (`start` 포함) 첫/마지막 자식 margin 을 가둔다, 음수 여유는 safe 기본 · `unsafe` 만 음수, 분배 키워드는 폴백 (upstream 대조 ⑧)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `display_creates_bfc` · `node_establishes_bfc` · `solve_block` `align_offset` · `parse_block_align_content` · TS `normalizeCssDisplay` (flow-root 보존) · `elementToEngineBlockStyle` alignContent | blockFlowRootAlignContent                                                           |
| 29  | grid `[name]` 은 트랙이 아니다 (`tokenize_template_with_line_names` → 이름은 tree.rs 가 번호로) · auto-repeat 반복 수 = 트랙당 "definite 한 쪽" (max definite 면 max, 아니면 min) 으로 세고 **반복 밖 트랙 + gutter 를 먼저 뺀다**, 미결정 컨테이너는 1 · auto-fit 빈 트랙은 토큰 삭제 (gutter 포함) + 배치 인덱스 당김 + `placement_spec` 숫자 재작성 (upstream 대조 ⑥)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `tokenize_template_with_line_names` · `resolve_line_name` · `auto_repeat_count` · `expand_auto_repeat_tokens` · `solve_grid` collapse 블록 · `build_grid_placement_spec`                           | gridLineNamesAutoRepeat                                                             |
| 30  | flex `align-items/self: baseline` 은 **그룹** (참여 = baseline 해소 ∧ cross auto margin 없음, column 은 start) — item 거리 `margin_start + (baseline ∨ border-box 아래)`, 그룹 `max b` 에 맞추고 라인 cross = `max(outer, extent)`, 슬롯 21 `baseline_plus_one` (`FLEX_FIELD_COUNT` 당시 22 — §32 뒤 23) · `safe` 접두는 넘칠 때만 start (별도 코드), 접두 없음은 unsafe · `self-start`/`self-end` = start/end (upstream 대조 ⑦)                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `flex::baseline_group` · `item_baseline_metrics` · `place_line_cross_axis` · `parse_align_items/self/content` · `parse_justify_content` · `write_flex_item` 슬롯 21                                | flexBaselineSafeAlign                                                               |
| 31  | intrinsic 키워드 폭 (`min/max/fit-content`) 의 보고는 auto 와 같은 **content-box** — 컨테이너 (`solve_node` 키워드 블록 `explicit_w = resolved + pad`, 보고 `cw − pad`) · leaf (`bb` = `(content, content+pad)`) · grid 기여/배치 (`child_auto_inline_pad_border` · `cw_box`/`ch_box` 가 키워드에도 pad 가산) · flex 3.5 (키워드 main 은 used px 로 덮되 반환에서 `pad_border_main` 감산) · 2-b base 는 키워드별 (2026-09-18)                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `solve_node` · `resolve_leaf_intrinsic_width` · `child_auto_inline_pad_border` · `place_grid_axis` 호출부 · `solve_flex` 2-b/3.5                                                                   | catalogComponentBox Tooltip · Rust `padded_keyword_container_as_flex_and_grid_item` |
| 32  | flex item 의 preferred aspect ratio 는 슬롯 22 `aspect_main_per_cross` (`FLEX_FIELD_COUNT` 23, 논리 main/cross — column 은 역수) 로 커널이 받는다 (ADR-224 Ratio, 2026-09-18): used main → cross 전송 (`transfer_aspect_cross` — auto·fit-content cross, stretch 는 이김, §5.2.2 내용 하한, border-box 전송 = box-sizing border-box) · definite cross → basis (§9.2.3 B) · stretch 로 definite 한 cross → basis (`transfer_aspect_basis_from_stretch`, nowrap 한정, §4.5 floor 동반 — shrink 가 전송값 아래로 못 내린다) · column 양축 auto 는 inline 축 fit-content 폭 먼저 (§9.2.3 E). leaf 는 전송·승격으로 굳힌 축 (`derived_w/h`) 을 **content-box** 로 보고 — border-box 그대로 보고하면 padding 이중 (`w200 + ratio 2` Button 110 / Chrome 100). oracle = Chrome 이 그린 실제 Button CSS rect (옛 fixture `fillIntrinsicSizing.browser.test.ts` 는 2026-10-04 삭제 — 현재 fixture 없음) |
| 33  | absolute 자식의 auto 축 — 컨테이너는 반환 content-box + pad/border, **leaf 는 자기 layout (border-box)** 을 읽는다 (`place_absolute_children`, ADR-224 §6.1 live 2026-09-18): leaf 가 auto 축을 content-box 로 보고하는 박스 계약 (`contentHeight` 스칼라 · `resolve_leaf_intrinsic_width` · aspect 전송값) 이라 "leaf 반환은 이미 border-box" 가정은 absolute Button 높이를 20 (Chrome 30) 으로 낸다. 명시 축은 스타일 값 그대로 · **auto 폭 컨테이너는 shrink-to-fit** (§10.3.7, 2026-09-24 — left · right 동시 지정이 아니면 `absolute_shrink_to_fit_width` 가 `measure_intrinsic_width` 로 fit 을 구해 그 폭으로 solve · 종전 containing block 폭 solve 는 absolute Disclosure 1920 / Chrome 168)                                                                                                                                                                                          |
| 35  | `%` padding / margin 은 **엔진이 containing block 폭으로 푼다** — TS 직렬화 (`resolveEngineBoxEdges`: px 숫자 · `%` 문자열 그대로 · margin `auto`) 는 px 로 선해석하지 않는다 (종전 `parsePadding(style)` containerWidth 없음 → 0). Skia shape 합성은 px 만 읽으므로 Canvas binding 이 layout map 부모 상자로 `%` 를 px 로 풀어 넘긴다 (옛 `skia/resolvePercentBoxEdges.ts` 는 2026-10-02 삭제). grid **행** 트랙 기여도 margin-box (`child_block_margin`, 세로 margin 을 clamp 뒤에 — 종전 Chrome 60 / 40) 이고 행은 **열을 먼저 확정한 뒤 각 자식의 area 폭**으로 잰다 (§12.1 step 1→2 — 종전 컨테이너 폭: 2열 wrap 자식 Chrome 80 / 40, 블록 축 `%` 는 area 기준). flex/block 의 auto 크기도 자식 **margin-box** extent (`flex_margin_box_extent` · block `m_right` — 종전 border-box bbox 가 end margin 을 빼먹어 Chrome 80 / 50) (2026-09-20)                                             | `applyCommonEngineStyle` · block/flex 어댑터 · grid branch · `StoreRenderBridge`                                                                                                                   | percentPaddingMargin · marginBoxContributionAxes                                    |

- **ADR-268 viewport 환경 의존성:** 위 표의 content intrinsic 서브트리 키는 `max(subtree_gen, viewport_gen)`으로 확장한다. `set_viewport`는 값이 바뀔 때만 환경 세대와 기존 intrinsic 측정 세대를 올린다. **Why:** viewport 300→600에서 `50vw` 자손의 item 폭이 150에 남고 fresh 계산은 200이었다. 동일 viewport 재설정과 형제 편집은 HIT를 유지한다.

- **border 폭 = device pixel snap (2026-10-19)**: 엔진이 border 를 읽는 곳은 전부 `resolve_border` (→ `style.rs` `snap_line_width`, Blink `ClampLineWidth`: device px 로 0 < w < 1 → 1, 아니면 floor) 를 거친다. 기준 비율은 `set_device_pixel_ratio` (root 옵션 `devicePixelRatio` — Builder 창의 값, 바뀌면 `workspace.setDevicePixelRatio` 가 새 root) 이고 미설정이면 snap 없음 (하니스 · Preview root). Canvas 그리기는 같은 규칙의 `snapBorderWidth` (`packages/rendering` `primitives/border.ts`) — 새 border 소비자 (stroke · inset) 는 둘 중 하나를 거친다. **Why**: hairline 0.5px 를 DPR 1 Chrome 은 1px 로 배치·그리는데 엔진은 0.5 로 두어 ListBox Header 가 Canvas 27 / Preview 28. oracle `borderWidthSnap.browser.test.ts` · Rust `border_widths_snap_to_device_pixels`.

- **삭제된 TS 전처리 규칙 (rule 색인에서 옮긴 원문)**: 삭제된 TS 전처리 규칙 (기록만 — production 코드 없음, 부활 금지): grid 자식 스칼라 게이트 `isGridChild` · `coerceGridTrack` · `enrichAvailWidth` (옛 행 22) · `needsWidth` TEXT_LEAF_TAGS 절 (옛 행 27) · root containing block 되돌림 `resolveRootContainingBlock` · `calculateFullTreeLayout` DFS (옛 행 34). 같은 원칙 (텍스트 leaf 스칼라는 부모 display 와 무관 · root 폭은 containing block) 은 `styleOf` 가 엔진에 넘기는 입력으로 유지된다.

- **삭제된 fixture (2026-10-04 `78469745d` — 옛 pipeline leg 과 함께)**: rule 색인이 §1 · §2 에 적던 `bodyViewportBox`, §26 의 `paddedLeafIntrinsic`, §31 의 `catalogComponentBox` (Tooltip), §35 의 `percentPaddingMargin` 은 삭제된 parity 파일이다 (§2 의 `pageSlotStyle` 은 2026-10-02 `d58bb8b61` 에서 삭제). 기본 축 격자의 조합 수도 같은 커밋에서 pipeline leg 116 (20 + 60 + 36) 이 빠져 2,702 → 2,586 이 됐다.

- **필드 상자의 기본 폭 · `%` 폭 grid 자식의 기여 (2026-12-22)**: (1) `containedContentWidth` = CSS `contain: inline-size` + `contain-intrinsic-width` 를 가진 **자식 있는** 상자의 content-box 폭 — 측정 (센티넬 available) 에서 자식을 풀지 않고 min = max 로 돌려준다 (자기 min/max-width clamp 는 적용, 명시 폭이 이긴다). 자식 없는 leaf 는 `contentMinWidth` · `contentMaxWidth` (`catalogInlineSizeContainment`). (2) grid 트랙 기여 (`col_contribution`) 의 측정 가지에서 `width: N%` 자식은 auto 로 풀려 content-box 로 돌아오므로 pad/border 를 더한다 (`child_percent_inline_pad_border`). **Why**: fit-content field 의 옆 라벨 grid (`auto minmax(0,1fr)`) 에서 상자가 Chrome 208 / 180. fixture `tests/adr248-g3/fieldDefaultWidth` · Rust `contained_container_contributes_its_intrinsic_width` · `percent_width_grid_item_contributes_its_padding_and_border`.
