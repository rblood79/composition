/**
 * ADR-142 family ④(collections) — GridList primitive 의 `PrimitiveBinding`.
 *
 * delegatedDom `gridlist` 가 composition wrapper(`GridList.tsx`, RAC GridList) 안에 GridListItem /
 * GridListSection 자식 노드를 그린다(internal source). Canvas 는 rule 로 그린다(skiaLegacy 제거,
 * ADR-912 단계 4 C1).
 */

import {
  S2_HIDDEN_COLLECTION_ACCEPTS,
  S2_HIDDEN_KEYBOARD_NAVIGATION_ACCEPTS,
  S2_HIDDEN_TYPE_AHEAD_ACCEPTS,
} from "./s2RacProps";
import type { PrimitiveBinding } from "../types";
import { LOADING_STATE_PROP } from "./loadingStateProps";
import { HIDE_LINK_OUT_ICON_CONTRACT } from "../document/itemLinks";
import { DISABLED_KEYS_PROP } from "./disabledKeysProp";

export const gridListBinding: PrimitiveBinding = {
  source: {
    kind: "internal",
    renderer: "gridlist",
  },
  props: {
    accepts: {
      // S2 체크리스트 §9 숨김 (2026-11-24) — 받기만, RAC 로 (`s2RacProps.ts`).
      ...S2_HIDDEN_COLLECTION_ACCEPTS,
      ...S2_HIDDEN_KEYBOARD_NAVIGATION_ACCEPTS,
      ...S2_HIDDEN_TYPE_AHEAD_ACCEPTS,

      // ADR-308 Phase 1: the group's selection (S2 · RAC) — accepted; the panel offers it in Phase 2.
      selectedKeys: {
        editorHidden: true,
        kind: "selection-keys",
        label: "Selected items",
        section: "value",
      },
      // ADR-308 Phase 2: the group's selection — its items as a check list (사용자 결정 3).
      defaultSelectedKeys: {
        kind: "selection-keys",
        label: "Selected items",
        section: "selection",
      },
      // S2 ListView `loadingState` — the bound collection's load (derived; the end loads more).
      loadingState: LOADING_STATE_PROP,
      dataBinding: {
        kind: "binding",
        label: "Data source",
        section: "collection",
      },
      // 항목은 slot (자식 노드 — RAC 정적 collection) 또는 dataBinding (collection 행 + 항목 노드
      //   template — RAC 동적 collection) 이다. 옛 items-manager (`props.items` 인라인 배열) 는
      //   2026-10-09 삭제 — ADR-256 노드 트리 전환 뒤 어느 renderer 도 읽지 않았다 (contract 32).
      // RSP ListView `isQuiet` (2026-08-22) — 카드에서 배경·테두리를 걷어낸 표현.
      //   컨테이너 시각 (2026-10-12 부터 variant 축 없음)과 **직교**한 축이라 그 enum 에
      //   섞지 않는다. 소비 주체가 카드이므로 catalog 정의는 `GridListItem.variants.quiet`
      //   에 있고, 여기 boolean 은 그 variant 를 고르는 owner 표면이다
      //   (DOM=GridList.tsx 가 항목에 data-variant, Skia=projection 이 카드 props.variant).
      isQuiet: { kind: "boolean", label: "Quiet", section: "appearance" },
      size: {
        kind: "size",
        label: "Size",
        section: "appearance",
        default: "M",
      },
      // RAC 공식 prop(react-aria.adobe.com/GridList) — 항목 배치 방식(수직 stack ↔ 카드 grid).
      //   GridList.tsx 가 `layout={layout}` 소비 → RAC GridList `data-layout` 방출 →
      //   GridList.css `[data-layout=grid|stack]` 스타일. RAC 소비 prop 이라 DOM raw attr
      //   누출 없음(selectionMode 동형).
      // 2026-07-29 사용자 결정: 기본값 stack → **grid**. GridList 의 카드 배치가 이 컴포넌트를
      //   ListBox 와 구분 짓는 지점인데 기본이 stack 이면 둘이 같은 모양으로 시작한다.
      //   기본값은 한 곳에 없다 — 아래 9곳이 같이 움직여야 한다(§commit 참조).
      layout: {
        kind: "enum",
        label: "Layout",
        section: "appearance",
        default: "grid",
        options: [
          { value: "stack", label: "Stack" },
          { value: "grid", label: "Grid" },
          // 2026-10-26 (사용자 「RAC photos · S2 CardView 의 waterfall(masonry) 누락 — 적용해」):
          //   RAC 는 GridList 를 `Virtualizer layout={WaterfallLayout}` 로 감싸 놓는다 — 열은 grid
          //   트랙, 항목은 가장 짧은 열 아래 (`runtime/waterfall.ts`).
          { value: "waterfall", label: "Waterfall" },
        ],
      },
      // ADR-923 r24m1 — 기본값 "single" 은 어느 표면에도 없던 값이었다. RAC 기본은 "none",
      //   delegatedDom `gridlist` 도 `props.selectionMode ?? "none"` 로 렌더한다 (delegating 렌더러라
      //   toRacProps 를 거치지 않아 이 default 가 Preview 에 도달하지 않았다). Inspector 만
      //   contract.default 를 "현재값" 으로 보여 주어 패널 "Single" ↔ DOM none 이 갈렸다.
      // S2 `disabledKeys` (부록 D.3 2단계, 2026-11-23) — its items' keys, a check list; a bound one
      //   also by a data field (the binding's `fieldMap.disabled`).
      disabledKeys: DISABLED_KEYS_PROP,
      selectionMode: {
        kind: "enum",
        label: "Selection Mode",
        section: "selection",
        default: "none",
        options: [
          { value: "none", label: "None" },
          { value: "single", label: "Single" },
          { value: "multiple", label: "Multiple" },
        ],
      },
      // 컬렉션 전체 isDisabled 는 2026-09-10 제거 — RAC/RSP 컬렉션은 `disabledKeys`·항목별
      //   isDisabled 만 두고(D2), 이 값은 DOM(wrapper 미소비)·Skia(항목 투영에 부모 상태 없음)
      //   어느 쪽도 읽지 않던 dead surface 였다. 항목별 Disabled 는 항목 노드 자신의 isDisabled 다.
      // RSP ListView `selectionStyle` (design-data 감사 §1-2 축②, 2026-08-21).
      //   선택을 무엇으로 표시하는가 — checkbox(행 체크박스) | highlight(배경 강조만).
      //   RAC 는 같은 축을 `selectionBehavior`("toggle"|"replace") 로 부르고, 변환은
      //   `resolveSelectionBehavior` 단일 helper 가 한다(컴포넌트 + 렌더러 공유).
      //   기본 checkbox = 이 컴포넌트가 종전에 넘기던 selectionBehavior:"toggle" 과 동일 시각.
      selectionStyle: {
        kind: "enum",
        label: "Selection Style",
        section: "selection",
        default: "checkbox",
        options: [
          { value: "checkbox", label: "Checkbox" },
          { value: "highlight", label: "Highlight" },
        ],
      },
      // ADR-257 후속 — S2 ListView `overflowMode` (default truncate): each item's label ·
      //   description on one line with an ellipsis, or wrapped (the card grows). Carried to the
      //   GridListItems (resolver), whose rule gives their Text children the text box.
      overflowMode: {
        kind: "enum",
        label: "Overflow",
        section: "appearance",
        default: "truncate",
        options: [
          { value: "truncate", label: "Truncate" },
          { value: "wrap", label: "Wrap" },
        ],
      },
      // ADR-259 Phase 1: S2 `hideLinkOutIcon` — its link items opening a new tab draw no link-out
      //   glyph (carried to the items — `CATALOG_LINK_OUT_OWNERS`).
      hideLinkOutIcon: HIDE_LINK_OUT_ICON_CONTRACT,
      // RAC/RSP 프로퍼티 패널 정합 감사 (2026-07-15): RAC 공식 prop — delegatedDom `gridlist` 가 넘긴다.
      disallowEmptySelection: {
        kind: "boolean",
        label: "Disallow Empty Selection",
        section: "selection",
      },
    },
    toRacProps: "default",
  },
};
