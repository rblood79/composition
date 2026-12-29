// ADR-353 Phase 2 — delegated DOM bindings of the `filterbar` family (filterbar · filterchip).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { type ComponentProps, createElement, type ReactElement } from "react";
import { chunkLazy } from "../../../chunk/chunkLazy";
import { children, type DelegatedDomInput, marker } from "../delegatedDom.base";
import {
  LazyRootHost,
  chrome,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";

/**
 * ADR-320 — a filter bar · its chip: the element's props and its children with their authored part,
 * drawn by the chip line's chunk (it runs them in a running Preview — `filterBar.components.tsx`).
 */
function filterBarDom(input: DelegatedDomInput, type: string): ReactElement {
  const { key, ...base } = marker(input);
  const dom: ComponentProps<typeof CatalogFilterBarDom> = {
    base: { ...base, ...chrome(input, type), style: input.style },
    props: input.node.props,
    // (None set: the environment's — what RAC and the Canvas read too.)
    locale: input.root.environmentLocale ?? "en",
    root: input.root,
    renderPart: input.renderChild,
    access: input.filterBar && (() => input.filterBar!(input.node.id)),
    parts: children(input).map((child) => ({
      id: child.id,
      source: child.sourceId,
      element: input.renderChild(child.id),
    })),
  };
  return createElement(LazyRootHost, {
    key,
    draw: (given) =>
      createElement(
        type === "FilterBar" ? CatalogFilterBarDom : CatalogFilterChipDom,
        { ...dom, base: { ...dom.base, ...given } },
      ),
  });
}

/** ADR-320 — the filter bar's · its chip's DOM (a lazy chunk — one import for both). */
const loadFilterBarDom = () => import("../filterBar.components");

const CatalogFilterBarDom = chunkLazy(() =>
  loadFilterBarDom().then((module) => ({
    default: module.CatalogFilterBarDom,
  })),
);

const CatalogFilterChipDom = chunkLazy(() =>
  loadFilterBarDom().then((module) => ({
    default: module.CatalogFilterChipDom,
  })),
);

export const DELEGATED_FILTERBAR: Record<string, DelegatedDomBinding> = {
  // ADR-320 Phase 2 — a filter bar: RAC `Toolbar` named in the site's language (arrows move between
  //  its buttons, Tab leaves it — breakdown §4), a chip RAC `Group` named 「field comparison value」
  //  (its row's — resolver). Their look is the generated sheet (`FilterBar` · `FilterChip` rules).
  // (ADR-320 — a filter bar · its chip: RAC `Toolbar` · `Group`, drawn by the chip line's chunk
  //  — `filterBar.components.tsx` (it runs them in a running Preview).)
  filterbar: { render: (input) => filterBarDom(input, "FilterBar") },
  filterchip: { render: (input) => filterBarDom(input, "FilterChip") },
};
