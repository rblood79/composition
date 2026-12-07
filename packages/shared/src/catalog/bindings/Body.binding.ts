import type { PrimitiveBinding } from "../types";
import {
  CATALOG_COLOR_SCHEME_PROP,
  CATALOG_PAGE_INHERITED_PROP_CONTRACTS,
} from "./inheritedProps";

/**
 * Body — 페이지 루트 컨테이너 leaf (`<body>` → generic `<div>`).
 *
 * **ADR-912 container shell 3 catalog 등록 (Body/Section/Nav, 2026-06-04)**:
 *   Canvas 시각은 rule(`COMPONENT_RULES_TABLE.body`, fill `{color.page-background}`) 의 generic box 다 —
 *   자식이 있으면 배경(box)만 그린다.
 *
 * **DOM contract (2026-09-18)**: INTERNAL_RENDERERS 미등록 → domBinding.tsx `ruleDom` 의 generic
 *   `div` fallback 을 쓴다. lowercase canonical type 은 `isBodyType` 으로 `react-aria-Body` class 가 되고,
 *   loaded generated CSS가 display/font/width/overflow 및 조건부 viewport min-height를 담당한다.
 *   기존 canonical 문서의 infrastructure class/기본 inline style은 DOM 투영에서 정규화한다.
 *
 * D1: composition `<body>` 페이지 루트 (internal source, generic `div` fallback).
 *     Preview/Publish의 nested body div와 실제 document.body 동기화가 같은 class resolver를 쓴다.
 * D2: children(페이지 콘텐츠) + 자손에 내려주는 prop (ADR-281 — `inheritedProps.ts`: v3 Provider 의
 *     `isDisabled` · `isReadOnly` · `isRequired` · S2 Provider 의 `colorScheme` — 넷 다 규칙의 Do 가 쓰는 운반 값 (`editorHidden`, 2026-11-11), `locale` 은 사이트 언어 (ADR-286, compositionRoot 가 넣는다)).
 * D3: 시각(배경 `{color.page-background}`)은 theme rule(COMPONENT_RULES_TABLE.body).
 */
export const bodyBinding: PrimitiveBinding = {
  source: {
    kind: "internal",
    renderer: "body",
  },
  props: {
    accepts: {
      // ADR-286 (user 2026-10-28): no page `locale` — the site's language is the page root's
      // (the composition root sets it; a frame still overrides a part).
      // (2026-11-11: carried, not authored — the panel shows no Behavior section on a page.)
      ...CATALOG_PAGE_INHERITED_PROP_CONTRACTS,
      colorScheme: CATALOG_COLOR_SCHEME_PROP,
    },
    toRacProps: "default",
  },
};
