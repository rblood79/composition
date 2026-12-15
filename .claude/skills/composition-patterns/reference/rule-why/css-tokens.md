# css-tokens.md — 사건 · 실측 기록 (Why)

> [css-tokens.md](../../../../rules/css-tokens.md) 의 규칙 항목에서 옮긴 사건 기록 (2026-12-03, 경로별 rule 자동 로드 크기 축소 — 2026-12-15 분할 뒤 §Chrome island 는 [css-tokens-builder-chrome.md](../../../../rules/css-tokens-builder-chrome.md), §Dark Mode 는 [css-tokens-theme.md](../../../../rules/css-tokens-theme.md)). 규칙 문장은 rule 에 그대로 있고, 각 항목 앞의 인용이 그 규칙의 첫머리다. 같은 증상을 디버깅할 때 · 규칙을 바꾸거나 예외를 판단할 때 읽는다.

## CSS 토큰 규칙 — S2 + React Aria Hybrid Naming (ADR-022)

- 「복합 버튼의 Text가 owner 글꼴을 상속할 때 DOM binding도 명시적 `inherit`를 유지하고, 저작한 값은 보존한다.」 — **Why (2026-11-07):** SegmentedControl 내용 Frame의 Text에서 bound 값을 삭제만 하면 기본 Text 스타일이 16px/20px로 복귀해 owner의 14px/18px 및 Canvas와 항목 폭이 달라졌다.

## Chrome island (떠 있는 표면)

- 「그림자 토큰의 dark 값은 `[data-builder-theme="dark"]` 에 건다 — 빌더 문서는 `data-theme` 을 세우지 않는다.」 — **Why (2026-11-10)**: `builder-shadow-tokens.css` 의 dark 값이 `[data-theme="dark"]` 에 걸려 빌더 dark 에서도 light 값 (8% · 4%) 이 그려졌고, 패널 · toolbar 가 캔버스에 묻혔다 (스냅샷 69 화면 실측 — Hub 는 dark 에서 3 배).

## Dark Mode — Skia 적용 (ADR-021)

- 「다크 모드 · 테마 전환은 문서의 활성 테마가 정본이다 — `workspace.applyTheme` 이 테마 key 변화를 보고 `install()` (토큰 맵 `installThemeMaps` + 패널 store `applyResolvedTheme` 의 `themeVersion` +1 …」 — **Why (2026-11-05, Select)**: 빌더 전역 Select 상태 선택자가 catalog 요소에 누출돼 Compare 32px/0px border · Preview 34px/1px 로 갈렸다. ADR-305 (2026-11-10) 뒤 `/publish` 는 빌더 번들을 싣지 않고 빌더 문서의 `[data-catalog-id]` 는 0 이라, 그때 넣은 제외 선택자는 전부 지웠다.
