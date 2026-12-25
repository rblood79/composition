// ADR-353 Phase 2 — delegated DOM bindings of the `tags` family (taggroup · taglist).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { createElement } from "react";
import { TagGroupRun, TagListRun } from "../delegatedDom.components";
import { tagGroupTags } from "../delegatedDom.base";
import { type DelegatedDomBinding } from "../delegatedDom.runtime";

export const DELEGATED_TAGS: Record<string, DelegatedDomBinding> = {
  // Codex Round 20 H1: the reference's tree — `TagGroup > Label + TagList > Tag… +
  // Text[description] + Text[errorMessage]` and free content, each child its own node in the
  // author's order (a deleted Label is not drawn again from the `label` prop). Its selection is
  // RAC's (Preview run state — M1); removed tags leave the list (`TagGroupRun`).
  taggroup: {
    // (Its Tags — a Tag's change reaches the group's rows; its selection is its own, ADR-308.)
    watchesChildren: (node, root) =>
      tagGroupTags(root, node).flatMap((tag) => [tag.id, tag.parentId]),
    render: (input) => createElement(TagGroupRun, { input }),
  },
  // The TagList node is the chip box (`div.tag-list-wrapper` — RAC's TagList is `display: contents`)
  // with the TagGroup's `maxRows` (a measuring mirror · Show all).
  taglist: {
    render: (input) => createElement(TagListRun, { input }),
  },
};
