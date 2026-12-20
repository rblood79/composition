var e=`/*
 * 앱 실행 toast (\`components/Toast.tsx\` — ToastProvider / ToastRegion, 규칙 Do 「toast」 · 실패 안내).
 *
 * ADR-295 후속 C2 (2026-10-31, 사용자 「Toast - RSC 기준으로 수정해」): S2 1.8.1 \`Toast.tsx\` 의
 * \`toastRegion\` · \`toastList\` · \`toastStyle\` · \`toastBody\` · \`toastContent\` · \`controls\` 값. 색 · 글자 ·
 * 기기 배율 치수 (최소 높이 · 최대 폭 · 닫기 버튼) 는 컴포넌트 inline (테마 토큰 · 기기 식) —
 * 이 시트는 기기와 무관한 배치를 둔다 (S2 spacing 은 \`size()\` 가 아니라 터치에서 그대로).
 * toast 상자의 여백 · 간격은 활성 디자인 시스템의 Toast rule (\`sizes.M.toastEdge\` · \`gap\`) 이 정본이고
 * 컴포넌트가 \`--catalog-toast-*\` 변수로 내려 준다 (ADR-345).
 *
 * class 는 \`catalog-toast*\` 만 쓴다 — \`.react-aria-Toast\` 는 문서의 Toast 노드 (생성 sheet) 것이다.
 */

/* S2 \`toastRegion\` — 화면 가장자리에서 16, placement 의 가로 정렬 (\`end\` = 오른쪽). */
.catalog-toast-region {
  position: fixed;
  z-index: 9999;
  inset-inline: 0;
  width: fit-content;
  max-height: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  margin-inline: auto;
  border-radius: 10px;
  outline: none;
}
.catalog-toast-region[data-placement="top"] {
  top: 16px;
}
.catalog-toast-region[data-placement="bottom"] {
  bottom: 16px;
  flex-direction: column-reverse;
}
.catalog-toast-region[data-align="end"] {
  margin-inline: auto 16px;
}
.catalog-toast-region[data-expanded][data-placement="top"] {
  top: 0;
}
.catalog-toast-region[data-expanded][data-placement="bottom"] {
  bottom: 0;
}
.catalog-toast-region[data-focus-visible] {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

/* S2 \`toastList\` — 간격 8 · 펼치면 focus 링 몫의 여백과 스크롤. */
.catalog-toast-list {
  position: relative;
  flex-grow: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}
.catalog-toast-region[data-placement="bottom"] .catalog-toast-list {
  flex-direction: column-reverse;
}
.catalog-toast-region[data-expanded] .catalog-toast-list {
  padding: 16px 8px 8px;
  margin-inline: -8px;
  overflow: auto;
}
.catalog-toast-region[data-expanded][data-placement="bottom"]
  .catalog-toast-list {
  padding: 8px 8px 16px;
}

/* The close control is in flow. Share the document Toast’s end space. */
.catalog-toast {
  display: flex;
  gap: max(
    0px,
    var(--catalog-toast-room) - var(--catalog-toast-end) -
      var(--catalog-token-size-height-M)
  );
  padding-block: var(--catalog-toast-block);
  padding-inline: var(--catalog-toast-start) var(--catalog-toast-end);
  border-radius: 10px;
  box-sizing: border-box;
  flex-shrink: 0;
  font-family: inherit;
  font-weight: normal;
  box-shadow: var(--shadow-lg);
  outline: none;
}
.catalog-toast[data-focus-visible] {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}
/* The app's own shape (user 2026-11-01): RAC's Toast is a bare holder — the shape's element is the box. */
.catalog-toast.catalog-toast-shaped {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0;
  padding: 0;
  border-radius: 0;
  box-shadow: none;
  background: none;
}
.catalog-toast-shaped > .react-aria-Toast {
  box-shadow: var(--shadow-lg);
}
/* (Behind a collapsed stack: the shape's box is the sliver — its contents are not shown, S2 color only.) */
.catalog-toast.catalog-toast-behind-shaped {
  display: flex;
  flex-direction: column;
  padding: 0;
  background: none;
  box-shadow: none;
}
.catalog-toast-behind-shaped > * {
  flex-grow: 1;
}
.catalog-toast-behind-shaped > * > * {
  visibility: hidden;
}
.catalog-toast-shaped-expand {
  align-self: flex-start;
}
.catalog-toast-region[data-expanded] .catalog-toast {
  box-shadow: none;
}
.catalog-toast-region[data-expanded] .catalog-toast[data-focus-visible] {
  outline-color: white;
}

/* S2 \`toastBody\` — 맨 위 toast 는 grid (내용 / 「모두 표시」), 나머지는 flex 줄바꿈. */
.catalog-toast-body {
  display: grid;
  grid-template-columns: auto 1fr auto;
  grid-template-areas:
    "content content content"
    "expand . action";
  flex-grow: 1;
  flex-wrap: wrap;
  align-items: center;
  column-gap: var(--catalog-toast-body-gap);
  row-gap: var(--catalog-toast-row-gap);
}
.catalog-toast-body[data-single] {
  display: flex;
}

/* S2 \`toastContent\` — 아이콘 · 글자 간격, 기준선 정렬. */
.catalog-toast-content {
  display: flex;
  gap: var(--catalog-toast-icon-gap);
  align-items: baseline;
  grid-area: content;
  cursor: default;
  width: fit-content;
  overflow-wrap: break-word;
  word-break: break-word;
  min-width: 0;
}

.catalog-toast-title {
  color: inherit;
  font: inherit;
}

/* S2 action \`Button\` — \`styles={style({marginStart: 'auto', gridArea: 'action'})}\`; its look is the
   document Button sheet (secondary · fill · static white). */
.catalog-toast-action {
  margin-inline-start: auto;
  grid-area: action;
}

/* S2 \`CenterBaseline\` — 글자 한 줄 높이의 가운데에 아이콘. */
.catalog-toast-icon {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}
.catalog-toast-icon::before {
  content: "\\00a0";
  width: 0;
  visibility: hidden;
}

/* S2 \`ActionButton isQuiet staticColor="white"\` (「모두 표시」) · \`CloseButton staticColor="white"\`. */
.catalog-toast-expand,
.catalog-toast-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: default;
  outline: none;
  transition: background-color 130ms ease-in-out;
}
.catalog-toast-expand {
  grid-area: expand;
  gap: 4px;
  padding-inline: 12px;
  margin-inline-start: -12px;
  border-radius: 8px;
}
.catalog-toast-expand svg {
  width: 1em;
  height: 1em;
}
.catalog-toast-close {
  flex-shrink: 0;
  padding: 0;
  border-radius: 9999px;
}
.catalog-toast-close svg {
  width: 12px;
  height: 12px;
}
.catalog-toast-expand[data-hovered],
.catalog-toast-expand[data-pressed],
.catalog-toast-close[data-hovered],
.catalog-toast-close[data-pressed] {
  background-color: rgb(255 255 255 / 0.1);
}
.catalog-toast-expand[data-focus-visible],
.catalog-toast-close[data-focus-visible] {
  outline: 2px solid white;
  outline-offset: 2px;
}

/* S2 펼친 목록 — 뒤 화면을 덮는 반투명 검정 · 「모두 지우기」 · 「접기」 (ActionButton size S, 밝은 배경).
   (덮개는 Modal · Sheet 와 같은 \`{color.overlay-backdrop}\` — S2 Toast · Modal 이 같은 \`transparent-black-500\`.) */
.catalog-toast-backdrop {
  position: fixed;
  inset: 0;
  background-color: var(--overlay-backdrop);
}
/* S2 \`controls\` — 펼쳤을 때만 (view transition 동안은 아래 규칙이 보이게 한다). */
.catalog-toast-controls {
  position: relative;
  display: none;
  justify-content: end;
  gap: 8px;
  color-scheme: light;
  opacity: 0;
}
.catalog-toast-controls[data-expanded] {
  display: flex;
  opacity: 1;
}
.catalog-toast-control {
  min-height: 24px;
  padding-inline: 8px;
  border: none;
  border-radius: 6px;
  background: white;
  color: black;
  font: inherit;
  font-size: 12px;
  outline: none;
}
.catalog-toast-control[data-hovered] {
  background: rgb(233 233 233);
}
.catalog-toast-control[data-focus-visible] {
  outline: 2px solid white;
  outline-offset: 2px;
}

@media (forced-colors: active) {
  .catalog-toast {
    border: 1px solid CanvasText;
  }
}

/*
 * ADR-295 후속 C6 — S2 1.8.1 \`Toast.module.css\` 의 view transition (이름만 \`catalog-toast-*\`).
 * \`ToastRegion.lazy.tsx\` 가 queue 갱신 (add · remove · clear) · 펼침 · 접힘을 view transition 으로 돌리고
 * 그 종류를 html class 로 단다 (Safari 에 \`:active-view-transition-type()\` 이 없다 — S2 와 같은 우회).
 * 새 toast 는 가장자리에서 미끄러져 들어오고 닫힌 toast 는 나가며, 펼침 · 접힘은 맨 위 toast 의 부품
 * (내용 · 「모두 표시」 · 닫기) 이 따로 움직인다. 동작 줄이기면 교차 fade.
 */
html.catalog-toast-add,
html.catalog-toast-remove,
html.catalog-toast-expand,
html.catalog-toast-collapse,
html.catalog-toast-clear {
  view-transition-name: none;

  .catalog-toast-controls {
    view-transition-name: catalog-toast-controls;
  }

  .catalog-toast-backdrop {
    view-transition-name: catalog-toast-backdrop;
  }

  &::view-transition-group(catalog-toast-backdrop) {
    z-index: 0;
    will-change: transform;
  }

  &::view-transition-group(.catalog-toast),
  &::view-transition-group(catalog-toast-list-expanded),
  &::view-transition-group(catalog-toast-list-collapsed) {
    z-index: 1;
    will-change: transform;
  }

  &::view-transition-group(catalog-toast-controls) {
    z-index: 2;
    will-change: transform;
  }

  &::view-transition-group(catalog-toast-vt-content),
  &::view-transition-group(catalog-toast-vt-expand),
  &::view-transition-group(catalog-toast-vt-action),
  &::view-transition-group(catalog-toast-vt-close) {
    z-index: 3;
    will-change: transform;
  }

  &::view-transition-group(*) {
    animation-duration: 400ms;
  }
}

html.catalog-toast-add,
html.catalog-toast-remove {
  &:not(.catalog-toast-reduce-motion) {
    &::view-transition-new(.catalog-toast):only-child {
      animation-name: catalog-toast-slide-in;
    }

    &::view-transition-old(.catalog-toast):only-child {
      animation-name: catalog-toast-slide-out;
    }
  }

  &::view-transition-group(.catalog-toast.catalog-toast-bottom) {
    --slideX: 0;
    --slideY: calc(100% + 12px);
  }

  &::view-transition-group(.catalog-toast.catalog-toast-top) {
    --slideX: 0;
    --slideY: calc(-100% - 12px);
  }

  &::view-transition-group(.catalog-toast.catalog-toast-end) {
    --slideX: calc(100% + 12px);
    --slideY: 0;
  }
}

/* 「모두 표시」 는 펼칠 때 조금 빨리 · 접을 때 늦게 — 글자가 다시 놓이는 동안 겹쳐 보이지 않게 (S2). */
html.catalog-toast-expand {
  &::view-transition-group(catalog-toast-vt-expand) {
    animation-duration: 300ms;
  }
}

html.catalog-toast-collapse {
  &::view-transition-group(catalog-toast-vt-expand) {
    animation-duration: 600ms;
  }
}

html.catalog-toast-expand,
html.catalog-toast-collapse {
  &:not(.catalog-toast-reduce-motion) {
    .catalog-toast-vt-content {
      view-transition-name: catalog-toast-vt-content;
    }

    .catalog-toast-vt-expand {
      view-transition-name: catalog-toast-vt-expand;
    }

    .catalog-toast-vt-action {
      view-transition-name: catalog-toast-vt-action;
    }

    .catalog-toast-vt-close {
      view-transition-name: catalog-toast-vt-close;
    }

    .catalog-toast-controls {
      display: flex;
    }

    &::view-transition-old(.catalog-toast),
    &::view-transition-new(.catalog-toast) {
      height: 100%;
      width: 100%;
    }

    &::view-transition-old(.catalog-toast-bg),
    &::view-transition-new(.catalog-toast-bg) {
      object-fit: cover;
      object-position: top center;
      clip-path: inset(0px round 10px);
    }
  }

  &.catalog-toast-reduce-motion {
    .catalog-toast {
      view-transition-name: none !important;
    }

    .catalog-toast-list-expanded {
      view-transition-name: catalog-toast-list-expanded;
    }

    .catalog-toast-list-collapsed {
      view-transition-name: catalog-toast-list-collapsed;
    }
  }
}

@keyframes catalog-toast-slide-in {
  from {
    translate: var(--slideX) var(--slideY);
    opacity: 0;
  }
}

@keyframes catalog-toast-slide-out {
  to {
    translate: var(--slideX) var(--slideY);
    opacity: 0;
  }
}
`;export{e as default};