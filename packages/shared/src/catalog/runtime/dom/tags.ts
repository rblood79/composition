// ADR-353 Phase 2 — the `tags` DOM family: TagGroup.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { Tag, TagGroup } from "../../../components/TagGroup";
import { type CatalogDomFamily } from "../domInstall";
import { DELEGATED_TAGS } from "./delegated.tags";
import {
  TagGroup as RacTagGroup,
  TagGroupContext,
  TagList,
} from "react-aria-components/TagGroup";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "tags",
  delegated: DELEGATED_TAGS,
  internal: {
    taggroup: TagGroup,
    tag: Tag,
  },
  rac: {
    TagGroup: RacTagGroup,
  },
  slotContexts: {
    TagGroup: TagGroupContext,
  },
  parts: {
    RacTagList: TagList,
  },
};
