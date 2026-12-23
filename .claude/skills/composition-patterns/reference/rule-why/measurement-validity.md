# measurement-validity.md — 사건 · 실측 기록 (Why)

<!-- stale-symbols: ledger -->

> [measurement-validity.md](../../../../rules/measurement-validity.md) §2 표의 「이 저장소에서 실제로 난 형태」 와 §5 **Why** 의 근거 사건 (사실 · 날짜 · 커밋). 2026-12-15 에 저장소 밖 메모리 파일에서 기술 근거만 옮겼다 — 같은 규칙을 읽는 다른 하니스는 그 디렉터리를 볼 수 없다. §1 ~ §8 은 규칙 §2 표의 패턴 번호와 같다. 이력 기록이라 지금은 삭제된 심볼 · 파일 이름이 그대로 나온다.

## 1. Recall, not reason

- **이름 · 주석을 구현 대신 인용 (2026-05-15, page frame race 분석)**: 당시 `useDebouncedSelectedElementData` hook 은 이름과 주석이 「디바운스: 100ms 지연」 이었지만 구현은 `useDeferredValue(currentData)` — React scheduler 가 정하는 비결정적 지연이었다. 분석 응답의 「100ms」 는 사실 오류였다. 수치 표현은 구현 body 에서 확인한 것만 쓴다.
- **참조 0건은 dead 가 아니었다 (2026-08-14, skia 디렉터리 정리)**: 조사 에이전트가 파일 3개 + 심볼 약 10개를 「참조 0건 → 삭제」 로 보고했다. grep 은 정확했지만 해석이 전부 틀렸다. 당시 `skia/export.ts` 는 ADR-182 breakdown 이 「dead code (소비자 0)」 로 알면서 Phase 4 「Copy as PNG」 소생 계획에 올린 파일, `skia/gpuTextureCache.ts` 는 ADR-153 이 「인스턴스 0건 휴면 — 조치 불요」 로 판정한 파일, `skia/radialGradientKeywords.ts` 는 ADR-900 Phase 3 Step 2 의 미완 기능, `computeTransitionValue` 등 4종은 [과거 CSS 지원표](https://github.com/rblood79/composition/blob/45129dcf1009aef29f60eb5940f8bb3a3ae66389/docs/reference/CSS_SUPPORT_MATRIX.md)가 「구현. 렌더 루프 연동 대기」 로 기록한 것이었다. 「참조 0」 은 계획됨 · 판정됨 · 미완 세 상태와 구분되지 않는다.
- 그 뒤 `gpuTextureCache.ts` 는 `f935f2971` (2026-09-20, 진입점 도달성 근거) 에서, `buildFrameContent` 는 `af33f4fdd` (2026-08-14) 에서 소비 경로를 확인한 뒤 삭제됐다 — 삭제 금지가 아니라 문서의 판정 확인이 먼저라는 사례다. 도입 커밋도 본다: `feat(...)` 단독 커밋 + 소비자 0 은 미완 기능 신호이지 레거시 신호가 아니다.

## 2. Wrong null hypothesis

- **dual-run diff 0 이 box-sizing 계약 불일치를 못 잡았다 (2026-07-06, ADR-916 자체 엔진)**: C-2b dual-run fixture (당시 `dualRunLive.test.ts` N1 ~ N5) 가 전부 padding 0 · border 0 이었다. box-sizing 계약 (specified size 를 border-box 로 볼지 content-box 로 볼지) 은 padding 이나 border 가 있어야 결과가 갈리므로 어떤 계약이든 diff 0 이었다. Taffy 제거 뒤 padding 을 가진 Button 이 Skia > CSS 로 발산 (md 높이 30 → 40) 한 것이 사용자 육안으로 드러났다.
- 수리 확증은 test 통과가 아니라 브라우저에 로드된 wasm 모듈 (`buildTreeBatch` → `computeLayout` → `getLayoutsBatch`) 을 직접 호출해 Button md border-box 높이 30 (이전 40) 을 읽은 것이다. A ↔ B 대조가 사라진 뒤 (엔진 단독) 에는 dual-run 자체가 무력해 독립 oracle (실제 브라우저 `getBoundingClientRect` · 손계산) 이 필요하다.

## 3. Shared hallucination

- **순환 oracle (ADR-156, 2026-07-17)**: `packages/engine/tests/golden.rs` (당시 15 test) 의 기대값은 Chrome 실측이 아니라 「CSS 명세 손계산」 이다 (파일 머리말 「기대값 근거 (Chrome/Taffy 실측 대신 명세 계산)」) — 엔진과 테스트가 같은 해석을 공유해 해석이 틀리면 둘 다 틀린다. 실증: `flex.rs` 의 wrap 승격 결함 (수리 `bb6ab7e40`) 이 flex unit 36 + golden 15 를 전부 통과한 채 live 에 있었다. 당시 독립 oracle 은 Chrome 실측 상수를 고정한 `tests/tree_golden.rs` 6 fixture 뿐이었다.
- **차등 하니스의 가짜 실패 (같은 조사 — 초기 sweep 288 중 132 오탐)**: 엔진 입력은 파이프라인이 정규화한 뒤의 형태라 빌더 style 키를 그대로 넣으면 조용히 무시됐다. `gap` 이 아니라 `rowGap` · `columnGap`, padding · margin 은 longhand 4방향, border 는 `borderTop` 형, grid track 은 문자열이 아니라 배열, `flexGrow` · `flexShrink` 는 숫자만 받는다. 지금은 모르는 키를 엔진 `set_strict_input` 으로 잡을 수 있다 (2026-11-15 확인).
- 같은 하니스의 함정 둘 (2026-07-17 2차 sweep 49 케이스): `display: none` 노드는 `getBoundingClientRect` 가 0-rect 라 root 상대 정규화에서 host offset (−20000) 이 거대 가짜 diff 로 나온다 — 그 노드 자신의 좌표는 비교에서 뺀다. 검증하려는 속성을 한 leg 에만 넣으면 당연히 diff 가 난다 (NST-5 오탐). 하니스는 기존 Chrome 검증 fixture (N1 flex-in-flex) 를 먼저 통과시켜 캘리브레이션한다.
- **root 와 중첩은 다른 축 (2026-07-17)**: `compute_layout(root, w, -1)` 의 root 자기 크기 경로만 결함군이었고 (auto 높이의 padding · border 누락, 자기 min/max clamp 무시, 폭 없는 flex · grid root 의 fit-content 수축) 같은 형상이 중첩이면 전부 정합이었다 (NST-1 ~ 4). live root (body) 는 늘 명시 높이라 드러나지 않는다 — 발산 판정은 root 와 중첩을 나눠서 한다.

## 4. Tautology

- **픽스처가 만든 숫자로 소유 모델을 뒤집었다 (2026-07-31, ADR-174 Phase 0)**: 5,069 요소 문서에서 텍스트 중복 계수 21.2× 를 재고, 그것을 근거로 paragraph 소유 모델을 per-node → content 키 공유로 바꾸고 스코프 정책까지 정했다. 그 문서는 「Button · Home · About · Contact」 같은 소수 텍스트를 복제해 요소 수만 늘린 부하용 합성물이었다. 실문서는 화면마다 글이 달라 중복도가 1 에 가깝고, 그러면 두 모델의 메모리 차이가 사라진다.
- 같은 ADR Context 에 「필러 문서 경계 수치는 실문서로 일반화 불가」 라고 적어 두고도 필러 종류 (고유 문자열 bench → 복제 합성) 가 바뀌자 다시 걸렸다. 합성 문서는 규모 (요소 수 · draw 수 · 프레임 비용) 전용이고, 분포를 못 재면 보수적 극단 (전부 고유 = 중복도 1) 으로 설계한다.

## 5. Verifier = designer

- **감사 분류 6건 중 3건이 착수 때 뒤집혔다 (2026-08-20, design-data 감사 §1-1)**: 「렌더러가 이미 소비 중 → binding 선언만 결손」 으로 분류된 항목 가운데 셋. Toast `position` 은 `data-position` 을 emit 하지만 CSS 규칙 6종이 전부 런타임 컨테이너 (`.react-aria-ToastRegion[data-position]`) 선택자라 Toast 요소에 매칭되는 규칙이 0건이었다. Select · ComboBox `selectedKey` 는 `defaultSelectedKey` (uncontrolled) 로 받아 mount 때만 읽어 패널 편집이 반영되지 않았다. DatePicker `placeholderValue` 는 string 을 `placeholder` 로 넘기는데 RSP 의 같은 이름은 DateValue 라 이름만 같고 뜻이 달랐다. emit 은 하는데 받는 쪽이 없는 형태와 받기는 하는데 uncontrolled 인 형태는 grep 으로 구별되지 않는다.
- **부분 개정 ADR 의 「유지」 섹션 (ADR-134 — 2026-08-18 개정, 2026-08-26 리뷰)**: 2026-05-13 에 쓴 ADR 을 인프라 노선만 다시 결정하고 응용 영역 4 격차는 그대로 뒀다. 그 사이 ADR-158 (Implemented 2026-08-16) 이 root `events` 의 schema 를 교체했고, AI services 는 `b994285ef` (2026-06-18) 에서 이미 정리됐으며, ADR-133 은 Deprecated (2026-07-08) 였다. 리뷰 round 1 의 HIGH 1 + MEDIUM 3 + LOW 4 가 전부 「유지」 섹션에서 나왔고 다시 결정한 노선에서는 0건이었다. 개정 이력의 「D1/D8 개정, D10/D11 신규」 가 오히려 나머지가 검증됐다는 착시를 줬다.
- 새 ADR 이 인접 ADR 의 수치를 물려받는 것도 같다 — ADR-199 가 ADR-195 · 196 시점 수치 (`SHORTCUT_DEFINITIONS` 70 · `COMMAND_META` 51 · ADR-182 item id 19) 를 hard constraint 에 옮겼는데 실측은 72 · 72 · 18 이었다 (`COMMAND_META` 는 `Record<ShortcutId, …>` 라 구조상 늘 같은 수 — 51 은 성립할 수 없었다).

## 6. Shared-pool bias

- **게이트 전부 통과 뒤 같은 날 전량 되돌림 (ADR-172 · 173, 2026-07-30)**: G1 ~ G5 를 통과해 Implemented 로 올렸으나 실사용 회귀로 같은 날 되돌렸다. 잰 것은 팬 프레임 + 가시 집합 불변 (캐시에 가장 유리) · 합성 벤치 문서 (필러 텍스트 5,000개) · 파생 재계산 횟수였고, 재지 않은 것은 새 영역 스크롤 (가시 집합 변경) · 실제 컴포넌트 트리 · 프레임 총비용 · breakpoint 전환 · 편집이었다. 파생 재계산 0회를 달성했지만 없앤 층이 병목이 아니었다.
- **거래를 정합으로 판정**: ADR-173 Phase 1 은 컬링 반경 (200) 과 content surface 패딩 (512) 을 「단일 소스로 정합」 한다며 반경을 512 로 넓혔다. 실제로는 blit 적중률을 위해 래스터 면적을 약 2배로 늘린 거래였다. 검증 기록의 「layout publish 대상 페이지 14 → 17, 증가폭 ×1.21 은 예측과 일치」 는 구현이 의도대로 돈다는 확인일 뿐이고, 14 → 17 자체는 매 프레임 21% 더 많은 작업이었다.
- **증상 처치**: 되돌리기 직전의 텍스트 소실 (가시 텍스트 1,416 > paragraph 캐시 상한 1,000) 을 캐시 상한 동적화로 고쳤는데, 되돌린 뒤에는 그 수정 없이도 재현되지 않았다 — 원인은 컬링 반경이었다. 성능 작업 직후 나타난 결함은 그 작업을 되돌려 사라지는지부터 확인한다.

## 7. Frame injection

- **축 매핑 (ADR-181 눈금자 → 가이드, 2026-08-14 사용자 지적)**: 가이드 축을 「자가 재는 축과 직교」 (가로 자는 x 를 재니 세로선) 로 잡았고, 논리가 자체 완결적이라 구현 · 주석 · live 검증을 다 통과했다. 그 매핑에서는 위쪽 자를 아래로 끄는 동안 세로선이 움직이지 않는다 — 선 위치는 x 로만 정해지는데 끌기는 y 를 바꾼다. 관례 (Figma · Photoshop · Illustrator · Sketch) 는 자와 나란한 선이다. 반증은 외부 문서가 아니라 동작에 있었다.
- 수리 뒤 매핑은 이름 있는 순수 함수다 (`guideAxisForRulerStrip("horizontal") === "y"`). 호출부 리터럴 두 줄은 값이 서로 바뀌어도 타입이 잡지 못한다 — 시험은 각 방향과 함께 두 값이 서로 다른지도 본다.

## 8. Demand characteristics

- **WASM 힙 측정 (2026-07-31, 수리 `a3414a526`)**: CanvasKit `ParagraphBuilder.Make(style, fontMgr)` 는 호출마다 새 FontCollection 을 만들고, `fontVariations` 를 쓰면 collection 마다 폰트 인스턴스 약 5.78 MB 가 생겨 paragraph 와 함께 살았다. ADR-174 Phase 2 의 보유 확대와 겹쳐 wasm32 2 GiB 상한에 닿았고, 「도형은 있는데 글자만 없는」 소실과 `PictureRecorder` abort 가 났다. 수리는 공유 FontCollection (`getFontCollection()`) + `MakeFromFontCollection` — 수리 뒤 LRU 1,090 → 134 MB. 처음에는 「노드 소유 설계가 상한을 옮겼다」 로 잘못 귀속했고, 설계 13 MB 대 관측 +1 GB 의 산수 불일치를 따져 다시 조사했다. 단가 가정 (20 KB) 이 350배 틀려 있었다 — 보유 정책을 논하기 전에 개당 단가부터 잰다.
- 그때 확인한 힙 측정 함정 넷: `HEAPU8.byteLength` 는 고수위선이라 free 재사용 때 delta 0 이다 (한 번도 안 쓴 힙은 same-origin iframe 의 새 CanvasKit 인스턴스로 만든다) · allocator 는 약 100 MB 단위로 grow 해 소배치가 경계에 앨리어싱된다 (60개 이상 대량 기울기로 판별) · 개수 카운터는 개당 부속 비용을 못 본다 (판정은 힙 총량 A/B) · hidden 탭은 rAF 가 멈춰 생성 · drain 이 다 서서 배선 결함처럼 보인다.
- **hidden 탭 (Chrome MCP, 2026-07-18 ~ 09-05 누적)**: MCP 가 조작하는 builder 탭은 자주 `document.visibilityState === "hidden"` 이다 (`document.hasFocus()` 가 true 여도 그렇다). rAF 가 멈춰 Skia 렌더 루프가 새 프레임을 그리지 않으므로 스크린샷은 상태 변화 전 surface 이고, 히트 테스트용 공간 색인과 ResizeObserver 콜백도 같이 멈춘다 — 보이는 위치와 다른 요소가 선택돼도 제품 결함이 아니다. pointer 입력은 프레임을 만들지만 keydown · 프로그램 변경은 만들지 않아, ADR-150 검증에서 pointer 기반 hover · pressed 는 보이고 키보드 focus ring 만 stale 로 잡혔다.
- `requestAnimationFrame` 을 await 하다 45 s CDP timeout 이 난 스크립트는 취소되지 않는다 — 탭이 다시 보이는 순간 남은 단계 (클릭 · 토글) 가 실행된다 (2026-09-02: 접어 둔 섹션 7개가 다음 검증에 원인 불명 상태로 남았다). hidden 탭에서 돌리는 스크립트는 `setTimeout` 으로 기다리고 상태 변경은 끝에서 원복한다.
- 판정은 `visibilityState` 하나다. `resize_window` 는 hidden 창에서도 성공하고 새 탭도 그룹 창이 맨 앞이 아니면 hidden 이라 전면 상태의 증거가 아니다 (2026-09-05). 확인 스니펫은 rAF 와 1 s `setTimeout` 의 `Promise.race` — timeout 쪽이 이기고 `document.hidden` 이면 rAF 정지다. 창을 꺼낼 수 없으면 Playwright headless 로 같은 빌더를 띄운다 (rAF 정상 — `apps/builder/scripts/perf-baseline.mjs` 의 부팅 절차).

## 규칙 §5 — 카운트를 먼저 RED 로 (ADR-246, Implemented 2026-09-27)

커밋 `ba7fb9828` · `cfa012e55` · `15ae18924`. 게이트는 `apps/builder/scripts/perf-ratchet-gate.mjs` 가 `apps/builder/perf/ratchet.json` 과 비교한다. 2026-10-24 부터 pre-push 는 `PERF_RATCHET=1` 일 때만 돈다 (`219c1a3dc`, 사용자 결정 — push 판정 시간이 작업보다 길었다). 평소에는 `pnpm gate:perf-ratchet` 로 직접 돌린다. 운용 함정 (2026-09-27 ~ 10-05 실측):

1. `v8.fn.*` 는 상위 20 만 기록한다 — 순위 밖 키를 0 으로 읽으면 하향 뒤 재진입 때 가짜 차단이 난다. 상한 0 은 「상위 20 밖에 머문다」 는 뜻이다.
2. 미커밋 수정을 게이트로 재면 수정이 아니라 HEAD 를 잰다 (2026-10-04) — 런타임 파일이 dirty 면 worktree 에 HEAD 를 checkout 해서 재기 때문이다. 출력 첫 줄 (`메인 워킹트리` / `worktree <sha>`) 로 확인한다. 수정 검증은 로컬 커밋 뒤에, 원인 커밋 판별은 `--run --sha <sha>` 로 한다.
3. 같은 커밋이 push 측정에서 block, 직후 재측정에서 pass 가 난다. push 출력은 파일로 받아 넘은 지표를 남긴다 — tail 로 자르면 지표가 사라진다.
4. 「측정 불가」 의 한 원인은 측정 창 끝의 rAF 경주였다 (`1a67d41b7`) — 마지막 갱신의 Canvas 프레임 · DOM 커밋이 창 안팎을 오갔다 (edit 렌더 14 ↔ 15, 함수 호출 수 868 ↔ 930). 비율이 정확히 n:(n+1) 이면 경계 경주부터 의심한다.
5. 3회 연속 같은 값도 하향 근거로 부족하다 — page-switch 의 한 지표가 3회 840 뒤 push 측정에서 861 이었다. 값이 갈리는 키의 상한을 한 번 잰 값으로 낮추지 않는다.
6. `cdp.LayoutCount` · `RecalcStyleCount` 흔들림 (2026-10-05 trace 조사): Layout 은 헤더 저장 상태 글자가 IndexedDB 쓰기 1 ~ 10 ms 뒤에 바뀌어 프레임 경계를 넘는지에, Recalc 는 CSS opacity transition (스크롤바 fade — 약 13 recalc) 의 창 안 프레임 수에 달렸다. 창 전 대기를 500 → 1300 ms 로 늘리면 스크롤바가 창 전에 사라져 edit 이 오히려 더 흔들렸다.
7. worktree 를 `.git/` 안에 두면 Vite `server.fs.deny` 가 403 을 낸다. 공유 5173 은 다른 세션이 내리고 올리므로 게이트는 dev root 를 확인한 뒤에만 재사용한다.
8. 호출 6만 번 감소 (선택 60회) 도 taskMs 로는 노이즈 폭 (600 요소 191 ms) 안이다 — 방향만 보고 크기는 주장하지 않는다. 카운트 게이트가 필요한 이유다.
