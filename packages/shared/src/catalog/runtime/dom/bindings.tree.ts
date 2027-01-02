// ADR-353 Phase 2 — DOM bindings of the `tree` family (treeitemcontent).
// Moved out of `domBinding.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { TreeIssue } from "../treeIssue.components";
import { createElement, type ElementType } from "react";
import * as RAC from "react-aria-components";
import { CATALOG_TREE_ISSUE_PROP } from "../tableTreeCell";
import { type DomBinding } from "../domBinding.runtime";
import type { Forwarded } from "../forwarded";

export const BINDINGS_TREE: Readonly<Record<string, DomBinding>> = {
  // ADR-256 Phase 5h: RAC `TreeItemContent` — no element of its own; its children are the row's
  // (RAC gives them the row's chevron `Button` and selection `Checkbox` contexts).
  treeitemcontent: (node, _style, children) =>
    createElement(
      RAC.TreeItemContent as ElementType,
      { key: node.id } satisfies Forwarded<"TreeItemContent">,
      ...children,
      node.props[CATALOG_TREE_ISSUE_PROP]
        ? createElement(TreeIssue, {
            issue: node.props[CATALOG_TREE_ISSUE_PROP],
          })
        : null,
    ),
};
