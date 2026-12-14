/**
 * ADR-345 Phase 4 — the project-stored design system sets: add · edit · remove. A stored set is the
 * stored form (`DesignSystemDefinition`) in a `designSystem` entry; the set's id is
 * `definition.id` (a theme's `preset.designSystem` names it, not the entry id).
 *
 * The command checks the whole stored form (`validateDesignSystem` — every refusal reason in one
 * `INVALID_DESIGN_SYSTEM`). What needs the generator (the output and contrast checks, the bundle) is
 * the Builder's preparation, which the host runs before a command: a set the Builder refused never
 * reaches the document. Removing a set puts the themes that named it back to the default set in the
 * same step (one History step).
 */
import { RESERVED_DESIGN_SYSTEM_IDS } from "../designSystem/defaultId";
import type { DesignSystemDefinition } from "../designSystem/types";
import { validateDesignSystem } from "../designSystem/validate";
import type { DesignSystemEntry, EntryId } from "../document/types";
import type { CatalogCommand } from "./compose";
import { CommandDraft, fail } from "./context";

/** The stored set with this set id (`definition.id`) the project lists, if any. */
function storedSetOf(
  draft: CommandDraft,
  setId: string,
): DesignSystemEntry | undefined {
  for (const id of draft.project().designSystemIds ?? []) {
    const entry = draft.read(id);
    if (entry?.kind === "designSystem" && entry.definition.id === setId)
      return entry;
  }
  return undefined;
}

function refuseInvalid(definition: unknown): void {
  const rejections = validateDesignSystem(definition);
  if (rejections.length)
    fail(
      "INVALID_DESIGN_SYSTEM",
      rejections
        .slice(0, 8)
        .map((item) => `${item.check} ${item.path}: ${item.message}`)
        .join("; "),
    );
}

export const createDesignSystem =
  (input: { entry: DesignSystemEntry; label?: string }): CatalogCommand =>
  (reader) => {
    const draft = new CommandDraft(reader);
    const { definition } = input.entry;
    if (RESERVED_DESIGN_SYSTEM_IDS.has(definition.id))
      return fail("DESIGN_SYSTEM_ID_RESERVED", definition.id);
    refuseInvalid(definition);
    if (storedSetOf(draft, definition.id))
      return fail("DESIGN_SYSTEM_ID_TAKEN", definition.id);
    draft.create(input.entry);
    const project = draft.project();
    draft.write({
      ...project,
      designSystemIds: [...(project.designSystemIds ?? []), input.entry.id],
    });
    return { label: input.label ?? "Add design system", ops: draft.ops() };
  };

/** Replace a stored set's content. Its set id stays — themes name it. */
export const updateDesignSystem =
  (input: {
    id: EntryId<"designSystem">;
    definition: DesignSystemDefinition;
    label?: string;
  }): CatalogCommand =>
  (reader) => {
    const draft = new CommandDraft(reader);
    const entry = draft.read(input.id);
    if (entry?.kind !== "designSystem")
      return fail("DANGLING_DESIGN_SYSTEM", input.id);
    if (input.definition.id !== entry.definition.id)
      return fail("DESIGN_SYSTEM_ID_FIXED", input.id);
    refuseInvalid(input.definition);
    draft.write({ ...entry, definition: input.definition });
    return { label: input.label ?? "Edit design system", ops: draft.ops() };
  };

export const removeDesignSystem =
  (input: { id: EntryId<"designSystem">; label?: string }): CatalogCommand =>
  (reader) => {
    const draft = new CommandDraft(reader);
    const entry = draft.read(input.id);
    if (entry?.kind !== "designSystem")
      return fail("DANGLING_DESIGN_SYSTEM", input.id);
    const project = draft.project();
    const rest = (project.designSystemIds ?? []).filter(
      (id) => id !== input.id,
    );
    const { designSystemIds: _gone, ...base } = project;
    draft.write({ ...base, ...(rest.length ? { designSystemIds: rest } : {}) });
    // The themes that named the set go back to the default set (absent = the default).
    for (const themeId of project.themeIds) {
      const theme = draft.read(themeId);
      if (
        theme?.kind === "theme" &&
        theme.preset.designSystem === entry.definition.id
      ) {
        const { designSystem: _set, ...preset } = theme.preset;
        draft.write({ ...theme, preset });
      }
    }
    draft.remove(input.id);
    return { label: input.label ?? "Delete design system", ops: draft.ops() };
  };
