/**
 * DESIGN_SYSTEM_COMMAND_META — the `designSystem.*` agent command's static metadata (ADR-345 Phase 4).
 *
 * Same three layers as ADR-196 `COMMAND_META` / `DATA_COMMAND_META` (definition · static facts ·
 * adapter) on an id axis of its own: `designSystem.import` puts a design system set (the stored form,
 * JSON) into the open project. It changes the document (one history step, so `undo: "history"`) and
 * restyles every component the active theme's set reaches, so the executor asks first
 * (`confirm: true`) — the dialog names the command, the set is checked as the Themes panel checks an
 * imported file (`validateDesignSystem`, then the Builder's checks) before anything is written.
 */
import type {
  JsonSchema,
  MutationScope,
  PreconditionResult,
  UndoKind,
} from "./commandMeta";

export const DESIGN_SYSTEM_AGENT_COMMAND_IDS = ["designSystem.import"] as const;

export type DesignSystemAgentCommandId =
  (typeof DESIGN_SYSTEM_AGENT_COMMAND_IDS)[number];

export function isDesignSystemAgentCommandId(
  id: string,
): id is DesignSystemAgentCommandId {
  return (DESIGN_SYSTEM_AGENT_COMMAND_IDS as readonly string[]).includes(id);
}

export type DesignSystemCommandArgs = Record<string, unknown>;

/** What the executor reads for the precondition: is a project open (a host that can import)? */
export interface DesignSystemAgentReadModel {
  readonly projectOpen: boolean;
}

export interface DesignSystemCommandMeta {
  description: string;
  mutation: MutationScope;
  undo: UndoKind;
  confirm: boolean;
  args: JsonSchema;
  precondition: (
    read: DesignSystemAgentReadModel,
    args: DesignSystemCommandArgs,
  ) => PreconditionResult;
}

const OK: PreconditionResult = { ok: true };
const fail = (reason: string): PreconditionResult => ({ ok: false, reason });

export const DESIGN_SYSTEM_COMMAND_META: Readonly<
  Record<DesignSystemAgentCommandId, DesignSystemCommandMeta>
> = {
  "designSystem.import": {
    description:
      "Add a design system set to the project from its stored-form JSON (id · name · tokens · rules); the set is checked first, then stored as one undoable step — name it in a theme's Style to use it",
    mutation: "document",
    undo: "history",
    confirm: true,
    args: {
      type: "object",
      properties: {
        text: {
          type: "string",
          description:
            "the design system set as JSON text (the stored form, or an object holding it as `definition`)",
        },
      },
      required: ["text"],
    },
    precondition: (read, args) => {
      if (!read.projectOpen) return fail("no-project");
      const text = args.text;
      if (typeof text !== "string" || !text.trim())
        return fail("text-required");
      try {
        const value = JSON.parse(text) as unknown;
        return value && typeof value === "object" && !Array.isArray(value)
          ? OK
          : fail("not-a-design-system");
      } catch {
        return fail("not-json");
      }
    },
  },
};

/** The ADR-196 gate's rules on this table: 1 adapter parity · 2 irreversible needs confirm · 3 no external. */
export function validateDesignSystemCommandMeta(
  meta: Readonly<Record<string, DesignSystemCommandMeta>>,
  adapterIds: ReadonlySet<string>,
): { rule: number; id: string; message: string }[] {
  const out: { rule: number; id: string; message: string }[] = [];
  for (const id of Object.keys(meta)) {
    if (!adapterIds.has(id))
      out.push({ rule: 1, id, message: "meta 는 있지만 adapter 없음" });
    const m = meta[id]!;
    if (
      (m.mutation === "document" || m.mutation === "project") &&
      m.undo !== "history" &&
      m.undo !== "inverse" &&
      !m.confirm
    )
      out.push({ rule: 2, id, message: "되돌릴 수 없는 변경은 confirm 필수" });
    if (m.mutation === "external")
      out.push({ rule: 3, id, message: "external 은 agent 노출 금지" });
  }
  for (const id of adapterIds)
    if (!(id in meta))
      out.push({ rule: 1, id, message: "adapter 는 있지만 meta 없음" });
  return out;
}
