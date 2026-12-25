// ADR-353 Phase 2 — the `tree` DOM family: Tree.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { Tree } from "../../../components/Tree";
import { type CatalogDomFamily } from "../domInstall";
import { BINDINGS_TREE } from "./bindings.tree";
import { DELEGATED_TREE } from "./delegated.tree";
import {
  Tree as RacTree,
  TreeContext,
  TreeLoadMoreItem,
} from "react-aria-components/Tree";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "tree",
  delegated: DELEGATED_TREE,
  bindings: BINDINGS_TREE,
  internal: {
    tree: Tree,
  },
  rac: {
    Tree: RacTree,
  },
  slotContexts: {
    Tree: TreeContext,
  },
  parts: {
    TreeLoadMoreItem,
  },
};
