// ADR-353 Phase 2 — delegated DOM bindings of the `shared.catalogWithActionBar` family ().
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import {
  createElement,
  type ElementType,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  catalogActionBarSpaceCss,
  catalogLinkedActionBarOf,
} from "../actionBarContainer";
import { CatalogActionBarHost } from "../actionBarHost.components";
import { type DelegatedDomInput } from "../delegatedDom.base";
import { catalogDomSelectionCount, domLookup } from "../delegatedDom.runtime";

/**
 * S2 `renderActionBar` (CardView · TableView · TreeView — 부록 D.3 2단계, 2026-11-23): a collection
 * with an ActionBar child is drawn in S2's wrapper with its bar (`CatalogActionBarHost`) — `element`
 * keeps its props (rule handlers reach the collection through it).
 */
export function catalogWithActionBar(
  input: DelegatedDomInput,
  host: ElementType,
  props: Record<string, unknown>,
  ...content: ReactNode[]
): ReactElement {
  const { get, typeOf } = domLookup(input);
  const bar = catalogLinkedActionBarOf(input.node, get, typeOf);
  if (!bar) return createElement(host, props, ...content);
  const count = catalogDomSelectionCount(input, input.node);
  return createElement(
    CatalogActionBarHost,
    {
      ...props,
      host,
      actionBar: input.renderChild(bar.id),
      actionBarSpace:
        count === 0
          ? undefined
          : catalogActionBarSpaceCss(typeOf(input.node), input.node.props),
    },
    ...content,
  );
}
