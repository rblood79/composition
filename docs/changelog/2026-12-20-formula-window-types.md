## [한 벌 「X」 의 창 종류 (Dialog · Popover · Tooltip) — ADR-345] - 2026-12-20

### Changed

- **X 는 창 종류의 안쪽 여백도 식이다** — `Dialog` 는 둘레 `H` · 안쪽 간격 `H/2` (M 은 32 · 16 으로 Spectrum 2 와 같고, S 28 · 14, L 36 · 18), 아래 버튼 묶음 위 여백은 그 간격 한 번 더 (본문 ↔ 버튼 `H`). `Popover` 는 둘레 `py` (S · M · L = 6 · 7 · 8, Spectrum 2 는 8). `Tooltip` 은 12px 글자 한 줄 컨트롤이라 `(py, px)` = 6 · 9. `Sheet` 는 M 한 단이라 식의 값이 지금 값 (32 · 16) 과 같고, `Modal` · `Toast` 는 Spectrum 2 값 그대로
- **`Tooltip.css` · `Popover.css` · `overlays.css` 의 카탈로그 선언을 rule 로 옮겼다 — 한 벌이 Dialog · Popover · Tooltip 을 교체할 수 있다** — 카탈로그 노드에 닿던 선언만 `catalog/rule/overlayDom.ts` 로 옮기고 시트의 선택자는 카탈로그 밖 (`:where(:not([data-catalog-id]))` — Builder 화면 · 실행 popover) 으로 좁혔다. Spectrum 2 의 계산 스타일은 크기 · 방향 · 상태 · 고대비 조합에서 이전과 같다

### Fixed

- **X 의 Tooltip 좌우 여백이 Canvas (9) 와 Preview (10.5) 에서 달랐다** — Preview 가 높이 토큰에서 파생한 값을 읽었다. X 가 좌우 여백을 `px` 로 직접 적는다
- **`Dialog` 의 Size 가 Preview · Publish 에 닿지 않고 늘 M 이었다** — DOM 렌더러가 `Popover` · `Tooltip` 에만 size 를 넘겼다. Why: Spectrum 2 는 여백이 모든 크기에서 같아 드러나지 않았고 (글자 크기만 다름), X 에서 Canvas 28 / Preview 32 로 갈렸다. 위치: `catalog/runtime/domBinding.runtime.ts`
