import type { CatalogReader, EditTarget, NodeParent } from "../document/types";
import type { CatalogCommand } from "./compose";
import { childList, CommandDraft } from "./context";
import { ensureChildList, templateChildList, type NewId } from "./materialize";

/**
 * The template children of a library slot an instance has not owned yet — the first structural edit there makes
 * them its nodes, with the instance's current values (`ensureChildList`, 사용자 결정 2026-10-12 「A」): the ones
 * `librarySlotAddresses` leaves to the origin (an AssetCard's `Content` — its menu's size follows the card's).
 * `undefined` = `parent` is no such slot, or its children are nodes already.
 */
export function slotTemplateChildren(
  reader: CatalogReader,
  parent: EditTarget,
): readonly string[] | undefined {
  if (parent.kind !== "descendant") return undefined;
  const at: NodeParent = parent;
  const slot = parent.address.templatePath.at(-1);
  if (!slot?.startsWith("lib:")) return undefined;
  if (!reader.library.templates.get(slot as `lib:template:${string}`)?.slot)
    return undefined;
  const draft = new CommandDraft(reader);
  if (childList(draft, at)) return undefined;
  const { childIds } = templateChildList(
    draft,
    at as Extract<NodeParent, { kind: "descendant" }>,
  );
  return childIds;
}

/** Make a slot's template children the instance's own nodes (`slotTemplateChildren`), in their order. */
export const ownSlotChildren =
  (input: { parent: NodeParent; newId: NewId }): CatalogCommand =>
  (reader) => {
    const draft = new CommandDraft(reader);
    ensureChildList(draft, input.parent, input.newId);
    return { label: "Move", ops: draft.ops() };
  };
