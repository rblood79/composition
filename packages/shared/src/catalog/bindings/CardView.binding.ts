import {
  S2_HIDDEN_COLLECTION_ACCEPTS,
  S2_HIDDEN_TYPE_AHEAD_ACCEPTS,
  S2_HIDDEN_ORIENTATION_ACCEPTS,
  S2_PANEL_DISALLOW_EMPTY_ACCEPTS,
} from "./s2RacProps";
import type { PrimitiveBinding } from "../types";
import { LOADING_STATE_PROP } from "./loadingStateProps";
import { DISABLED_KEYS_PROP } from "./disabledKeysProp";

/**
 * CardView — Card 그리드/워터폴 컬렉션 레이아웃 컨테이너 (Card 자식 묶음). composition 자체 추상
 * + S2 참조(`react-spectrum.adobe.com/CardView`) — RAC/starter 에 `CardView` 없음(S2 전용).
 * origin template 이 자식 Card×3 을 둔다 (reusableOriginLibrary.ts).
 *
 * **ADR-912 R7 G1-b (container shell catalog cutover, 2026-06-15)**:
 *   DOM CSS · Skia 시각 모두 `COMPONENT_RULES_TABLE.CardView`(variant transparent + sizes sm/md/lg)가
 *   정본이다 (AvatarGroup R7 G1-a 동형).
 *
 * **시각 = generic shell(자식 Card 가 내용 렌더)**: container layout(`display:flex` / `flexWrap:wrap` /
 *   gap / width)은 origin template 의 layout · visual 값이다. rule.sizes 는 gap 을 갖지 않는다.
 *
 * **DOM 렌더 = `CATALOG_DELEGATED_DOM.cardview` (delegatedDom.tsx)**: 자식 Card 노드를
 *   `<div role="grid">` flex-wrap 안에 그린다. 고유 renderer id(`"cardview"`)가 그 항목의 key 다.
 *
 * D1: composition `<div role="grid">` (internal source — delegatedDom 이 role 을 부여).
 * D2: variant/size/layout(appearance) + selectionMode(state) surface. columns 는 2026-09-10 제거 —
 *     S2 CardView 에도 columns 없음. S2 density 는 2026-10-14 제거 (selectionStyle 도 같은 날 제거했다가 2026-11-18 다시 — 선택 부품 묶음) — 어느 consumer 도
 *     읽지 않았다 (사용자 「불필요하게 등록된 프러퍼티 제거」 · 「지금은 제거」). S2 `layout` 은 같은 날
 *     제거했다가 2026-10-26 다시 들였다 (사용자 「waterfall(masonry) 패턴 누락 — 적용해」): `waterfall`
 *     이면 열은 grid 트랙 그대로, 카드는 가장 짧은 열 아래로 쌓인다 (`runtime/waterfall.ts` — Canvas
 *     엔진 `grid-template-rows: masonry` · DOM `CatalogWaterfallGrid`).
 * D3: 시각(variant transparent + radius 0)은 theme rule(COMPONENT_RULES_TABLE.CardView).
 *     Skia generic box shell ↔ DOM flex-wrap `div` (delegatedDom) 시각 대칭.
 */
export const cardViewBinding: PrimitiveBinding = {
  source: {
    kind: "internal",
    // 고유 renderer id — CATALOG_DELEGATED_DOM.cardview 가 자식 Card 노드를 flex-wrap grid 로 그린다.
    renderer: "cardview",
  },
  props: {
    accepts: {
      // S2 체크리스트 §9 패널 (2026-11-24) — RAC 로 (`s2RacProps.ts`).
      ...S2_PANEL_DISALLOW_EMPTY_ACCEPTS,

      // S2 체크리스트 §9.1 (2026-11-24): S2 CardView `density` — the space between its cards (the rule's
      //   `containerVariants` — size × density).
      density: {
        kind: "enum",
        label: "Density",
        section: "appearance",
        default: "regular",
        options: [
          { value: "compact", label: "Compact" },
          { value: "regular", label: "Regular" },
          { value: "spacious", label: "Spacious" },
        ],
      },
      // S2 체크리스트 §9 숨김 (2026-11-24) — 받기만, RAC 로 (`s2RacProps.ts`).
      ...S2_HIDDEN_COLLECTION_ACCEPTS,
      ...S2_HIDDEN_TYPE_AHEAD_ACCEPTS,
      ...S2_HIDDEN_ORIENTATION_ACCEPTS,

      // S2 CardView `loadingState` (ADR-314 Phase 4) — derived from its collection's load: its
      //   SkeletonCollection's items while `loading` · `loadingMore`, the end sentinel's state.
      loadingState: LOADING_STATE_PROP,
      // ADR-310 Phase 1: the S2 `items` collection (rows repeat the item template).
      dataBinding: {
        kind: "binding",
        label: "Data source",
        section: "collection",
      },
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
      variant: {
        kind: "variant",
        label: "Variant",
        section: "appearance",
        // S2 1.8.0 (2026-10-10): primary · secondary · tertiary · quiet — 안의 Card 들이 입는다
        //   (resolver `applyOwnerVariant`, 빈 자리만). 옛 default 는 로드 시 삭제 → primary.
        default: "primary",
      },
      size: {
        kind: "size",
        label: "Size",
        section: "appearance",
        default: "M",
      },
      // S2 CardView `layout` (RAC `GridLayout` · `WaterfallLayout`).
      layout: {
        kind: "enum",
        label: "Layout",
        section: "appearance",
        default: "grid",
        options: [
          { value: "grid", label: "Grid" },
          { value: "waterfall", label: "Waterfall" },
        ],
      },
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
      // S2 CardView `selectionStyle` (2026-11-18 — back, 사용자 「S2 대로」): checkbox draws each Card's
      //   selection Checkbox (`CardCheckbox` — the Card origin's node), highlight only its selection
      //   indicator; the DOM gives RAC `selectionBehavior` toggle · replace.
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
    },
    toRacProps: "default",
  },
};
