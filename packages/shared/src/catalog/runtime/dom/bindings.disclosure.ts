// ADR-353 Phase 2 — DOM bindings of the `disclosure` family (disclosureheader · disclosurepanel).
// Moved out of `domBinding.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { createElement, type ElementType } from "react";
import * as RAC from "react-aria-components";
import { type DomBinding } from "../domBinding.runtime";
import type { Forwarded } from "../forwarded";

export const BINDINGS_DISCLOSURE: Readonly<Record<string, DomBinding>> = {
  // 2026-11-18: S2 `DisclosureHeader` — the title Heading's row (a plain `div`; RAC's Disclosure
  // contexts reach the Heading through it).
  disclosureheader: (node, style, children) =>
    createElement(
      "div",
      {
        key: node.id,
        "data-catalog-id": node.id,
        className: "react-aria-DisclosureHeader",
        style,
      },
      ...children,
    ),
  // ADR-256 Phase 8c: RAC `DisclosurePanel` around the starter's content `div`, which is the
  // node's box (the Disclosure sheet's `.react-aria-DisclosurePanel > div` padding).
  disclosurepanel: (node, style, children) =>
    createElement(
      RAC.DisclosurePanel as ElementType,
      {
        key: node.id,
        "data-catalog-id": node.id,
      } satisfies Forwarded<"DisclosurePanel">,
      createElement("div", { style }, ...children),
    ),
};
