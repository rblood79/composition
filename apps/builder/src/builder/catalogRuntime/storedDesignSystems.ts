/**
 * ADR-345 Phase 4 — the pure side of the Themes panel's stored design systems: a new set's
 * definition (a copy of a built-in set or of another stored one), a unique set id and name, one
 * token value changed, and a pasted / imported JSON read into a definition. The host runs the
 * commands; the validator (`validateDesignSystem`, in the command) judges the result.
 */
import {
  DESIGN_SYSTEM_ID_PATTERN,
  RESERVED_DESIGN_SYSTEM_IDS,
} from "../../../../../packages/shared/src/catalog/designSystem/defaultId";
import type {
  DesignSystemDefinition,
  DesignSystemTokens,
} from "../../../../../packages/shared/src/catalog/designSystem/types";

/** The token tables a panel row edits (px numbers — `typography` is its two numbers). */
export const DESIGN_SYSTEM_TOKEN_GROUPS = [
  "radius",
  "controlHeight",
  "iconSize",
  "spacing",
  "borderWidth",
] as const;
export type DesignSystemTokenGroup =
  (typeof DESIGN_SYSTEM_TOKEN_GROUPS)[number];

export type DesignSystemTokenPath =
  | { readonly group: DesignSystemTokenGroup; readonly key: string }
  | { readonly group: "typography"; readonly key: "base" | "ratio" };

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** `base`, `base-2`, `base-3` … — a set id the project does not have and no built-in set has. */
export function uniqueDesignSystemId(
  base: string,
  taken: ReadonlySet<string>,
): string {
  const stem =
    base
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^[^a-z]+/, "")
      .replace(/-+$/, "")
      .slice(0, 56) || "custom";
  for (let n = 1; ; n += 1) {
    const candidate = n === 1 ? stem : `${stem}-${n}`;
    if (
      DESIGN_SYSTEM_ID_PATTERN.test(candidate) &&
      !taken.has(candidate) &&
      !RESERVED_DESIGN_SYSTEM_IDS.has(candidate)
    )
      return candidate;
  }
}

/** A new stored set from `source`'s content — its own id and name, nothing shared with `source`. */
export function copiedDefinition(
  source: DesignSystemDefinition,
  takenIds: ReadonlySet<string>,
  name?: string,
): DesignSystemDefinition {
  const copy = clone(source);
  const label = name ?? `${source.name} copy`;
  return {
    ...copy,
    id: uniqueDesignSystemId(label, takenIds),
    name: label,
  };
}

/** `definition` with one token changed (a new object — the stored one is not touched). */
export function withDesignSystemToken(
  definition: DesignSystemDefinition,
  path: DesignSystemTokenPath,
  value: number,
): DesignSystemDefinition {
  const tokens: DesignSystemTokens =
    path.group === "typography"
      ? {
          ...definition.tokens,
          typography: { ...definition.tokens.typography, [path.key]: value },
        }
      : {
          ...definition.tokens,
          [path.group]: { ...definition.tokens[path.group], [path.key]: value },
        };
  return { ...definition, tokens };
}

/** The panel's number text as a finite number, or `undefined` (the row keeps its value). */
export function parseTokenNumber(raw: string): number | undefined {
  const text = raw.trim();
  if (!text) return undefined;
  const value = Number(text);
  return Number.isFinite(value) ? value : undefined;
}

/** The longest set text the panel · agent import reads (characters). */
export const MAX_DEFINITION_TEXT = 2_000_000;

/**
 * A set file's text as a definition under a free id. Accepts the stored form itself or an object
 * holding it as `definition`. A set that names a taken or reserved id takes a free one (the file's
 * author does not know this project). The command judges the content.
 */
export function definitionFromJson(
  text: string,
  takenIds: ReadonlySet<string>,
): DesignSystemDefinition {
  // (a set is a few tens of KB — shadcn/ui's is ~60 KB; a file far past that is not one)
  if (text.length > MAX_DEFINITION_TEXT) throw new Error("TOO_LARGE");
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("NOT_JSON");
  }
  const record = (
    value && typeof value === "object" && "definition" in value
      ? (value as { definition: unknown }).definition
      : value
  ) as Record<string, unknown> | null;
  if (!record || typeof record !== "object" || Array.isArray(record))
    throw new Error("NOT_A_DESIGN_SYSTEM");
  const name =
    typeof record.name === "string" && record.name.trim()
      ? record.name.trim().slice(0, 100)
      : "Imported";
  const wanted = typeof record.id === "string" ? record.id : name;
  const id =
    DESIGN_SYSTEM_ID_PATTERN.test(wanted) &&
    !takenIds.has(wanted) &&
    !RESERVED_DESIGN_SYSTEM_IDS.has(wanted)
      ? wanted
      : uniqueDesignSystemId(wanted, takenIds);
  return { ...(record as unknown as DesignSystemDefinition), id, name };
}
