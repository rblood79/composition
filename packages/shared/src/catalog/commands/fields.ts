import type {
  BreakpointName,
  CatalogFillLayer,
  DataBindingRef,
  DescendantOverride,
  FillSizing,
  NodeEntry,
  NodeResponsiveLayer,
  NodeThemeOverride,
  ResponsiveBreakpointName,
} from "../document/types";
import { descendantPatchOf } from "../document/types";
import type {
  CatalogOperation,
  PatchWholeField,
} from "../transactions/transaction";
import type { CatalogCommand } from "./compose";
import { fail, overrideAt, type EditTarget } from "./context";

import { tableHidingTargets } from "./structure";
import { type Patch } from "./setFields";
export { type SetFieldsInput, setFields } from "./setFields";

/** Whole-value fields: an owned node takes all; a template position takes its patch fields. */
export type WholeFieldValue = {
  fills: readonly CatalogFillLayer[];
  fillSizing: FillSizing;
  visibility: NodeEntry["visibility"];
  themeOverride: NodeThemeOverride;
  binding: DataBindingRef;
  enabled: boolean;
};
export interface SetWholeFieldInput<F extends keyof WholeFieldValue> {
  targets: readonly EditTarget[];
  field: F;
  /** `undefined` clears the field (the definition's or template's value shows again). */
  value: WholeFieldValue[F] | undefined;
  label?: string;
}
const PATCH_FIELDS: ReadonlySet<string> = new Set<PatchWholeField>([
  "fills",
  "fillSizing",
  "visibility",
  "enabled",
]);
export const setWholeField =
  <F extends keyof WholeFieldValue>(
    input: SetWholeFieldInput<F>,
  ): CatalogCommand =>
  (reader) => {
    const ops: CatalogOperation[] = [];
    // ADR-256 Phase 5 Round 12: hiding in a RAC Table keeps a cell per shown column (G0 ⑨).
    const targets =
      input.field === "enabled" || input.field === "visibility"
        ? tableHidingTargets(
            reader,
            input.targets,
            input.field,
            input.value as NodeEntry["enabled"] | NodeEntry["visibility"],
          )
        : input.targets;
    for (const target of targets) {
      if (target.kind === "node") {
        const node = reader.getEntry(target.id);
        if (node?.kind !== "node") return fail("NODE_REQUIRED", target.id);
        if (input.field === "binding")
          ops.push({
            kind: "setNodeBinding",
            id: target.id,
            binding: input.value as DataBindingRef | undefined,
          });
        else if (input.field === "enabled")
          ops.push({
            kind: "put",
            entry:
              input.value === undefined
                ? (({ enabled: _enabled, ...rest }) => rest)(node)
                : { ...node, enabled: input.value as boolean },
          });
        else
          ops.push({
            kind: "setNodeField",
            id: target.id,
            field: input.field as "fills",
            value: input.value as never,
          });
        continue;
      }
      if (!PATCH_FIELDS.has(input.field))
        fail("FIELD_NOT_PATCHABLE", String(input.field));
      ops.push({
        kind: "upsertDescendant",
        id: target.ownerId,
        override: {
          kind: "patch",
          address: target.address,
          ...(input.value !== undefined
            ? { [input.field]: structuredClone(input.value) }
            : {}),
        } as Patch,
        ...(input.value === undefined
          ? { clear: [input.field as PatchWholeField] }
          : {}),
      });
    }
    return { label: input.label ?? "Edit", ops };
  };

export interface SetFillSizingInput {
  targets: readonly EditTarget[];
  /** Absent or `desktop` = the base value; tablet/mobile write that layer's value. */
  breakpoint?: BreakpointName;
  axis: "width" | "height";
  /** A weight, `null` to release an inherited fill, `undefined` to drop the layer's own value. */
  value: { factor: number } | null | undefined;
  label?: string;
}
function withFillAxis(
  current: FillSizing | undefined,
  axis: "width" | "height",
  value: SetFillSizingInput["value"],
): FillSizing | undefined {
  const next: Partial<Record<"width" | "height", { factor: number } | null>> = {
    ...current,
  };
  if (value === undefined) delete next[axis];
  else next[axis] = value;
  return Object.keys(next).length ? next : undefined;
}
/** A breakpoint layer set with its fill intent replaced (empty layers are dropped). */
function withLayerFill(
  responsive: NodeEntry["responsive"],
  breakpoint: ResponsiveBreakpointName,
  axis: "width" | "height",
  value: SetFillSizingInput["value"],
): NodeEntry["responsive"] {
  const next = { ...responsive };
  const { fillSizing, ...layer } = { ...next[breakpoint] };
  const fill = withFillAxis(fillSizing, axis, value);
  const merged: NodeResponsiveLayer = fill
    ? { ...layer, fillSizing: fill }
    : layer;
  if (Object.keys(merged).length) next[breakpoint] = merged;
  else delete next[breakpoint];
  return Object.keys(next).length ? next : undefined;
}

/**
 * One axis of the fill intent (ADR-224 `fillSizing`) at a breakpoint: the Size panel's fill, fixed
 * and reset edits. The base value is a whole-field edit; a tablet/mobile value lives in that
 * responsive layer (`resolver` cascades it over the base).
 */
export const setFillSizing =
  (input: SetFillSizingInput): CatalogCommand =>
  (reader) => {
    const breakpoint =
      input.breakpoint && input.breakpoint !== "desktop"
        ? (input.breakpoint as ResponsiveBreakpointName)
        : undefined;
    const ops: CatalogOperation[] = [];
    for (const target of input.targets) {
      if (target.kind === "node") {
        const node = reader.getEntry(target.id);
        if (node?.kind !== "node") return fail("NODE_REQUIRED", target.id);
        if (!breakpoint) {
          ops.push({
            kind: "setNodeField",
            id: target.id,
            field: "fillSizing",
            value: withFillAxis(node.fillSizing, input.axis, input.value),
          });
          continue;
        }
        const { responsive: _responsive, ...rest } = node;
        const responsive = withLayerFill(
          node.responsive,
          breakpoint,
          input.axis,
          input.value,
        );
        ops.push({
          kind: "put",
          entry: responsive ? { ...rest, responsive } : rest,
        });
        continue;
      }
      const owner = reader.getEntry(target.ownerId);
      if (owner?.kind !== "node") return fail("NODE_REQUIRED", target.ownerId);
      const current = overrideAt(owner, target.address);
      const patch = descendantPatchOf(current);
      if (!breakpoint) {
        const fill = withFillAxis(patch?.fillSizing, input.axis, input.value);
        ops.push({
          kind: "upsertDescendant",
          id: target.ownerId,
          override: {
            kind: "patch",
            address: target.address,
            ...(fill ? { fillSizing: fill } : {}),
          },
          ...(fill ? {} : { clear: ["fillSizing"] }),
        });
        continue;
      }
      const responsive = withLayerFill(
        patch?.responsive,
        breakpoint,
        input.axis,
        input.value,
      );
      ops.push({
        kind: "upsertDescendant",
        id: target.ownerId,
        override: {
          kind: "patch",
          address: target.address,
          ...(responsive ? { responsive } : {}),
        },
        ...(responsive ? {} : { clear: ["responsive"] }),
      });
    }
    return { label: input.label ?? "Edit size", ops };
  };

/** The author's class names or accessible name (`metadata`); empty clears it. */
export const setNodeAttribute =
  (input: {
    id: NodeEntry["id"];
    field: "className" | "ariaLabel";
    value: string;
    label?: string;
  }): CatalogCommand =>
  (reader) => {
    const node = reader.getEntry(input.id);
    if (node?.kind !== "node") return fail("NODE_REQUIRED", input.id);
    const metadata = { ...node.metadata };
    const value = input.value.trim();
    if (value) metadata[input.field] = value;
    else delete metadata[input.field];
    return {
      label: input.label ?? "Edit properties",
      ops: [
        {
          kind: "setNodeField",
          id: input.id,
          field: "metadata",
          value: Object.keys(metadata).length ? metadata : undefined,
        },
      ],
    };
  };

/** The author's DOM id (`metadata.htmlId`); empty clears it. */
export const setHtmlId =
  (input: {
    id: NodeEntry["id"];
    htmlId: string;
    label?: string;
  }): CatalogCommand =>
  (reader) => {
    const node = reader.getEntry(input.id);
    if (node?.kind !== "node") return fail("NODE_REQUIRED", input.id);
    const metadata = { ...node.metadata };
    if (input.htmlId) metadata.htmlId = input.htmlId;
    else delete metadata.htmlId;
    return {
      label: input.label ?? "Edit id",
      ops: [
        {
          kind: "setNodeField",
          id: input.id,
          field: "metadata",
          value: Object.keys(metadata).length ? metadata : undefined,
        },
      ],
    };
  };

/**
 * Instance override reset: drop a template position's local values. Without keys the whole patch
 * goes (the position shows its template and library values again).
 */
export const resetDescendant =
  (input: {
    ownerId: NodeEntry["id"];
    address: DescendantOverride["address"];
    scope?: "props" | "visual" | "layout" | "sizing";
    keys?: readonly string[];
    label?: string;
  }): CatalogCommand =>
  (reader) => {
    const owner = reader.getEntry(input.ownerId);
    if (owner?.kind !== "node") return fail("NODE_REQUIRED", input.ownerId);
    const current = overrideAt(owner, input.address);
    if (!current || current.kind === "replace")
      return fail("OVERRIDE_NOT_FOUND", input.ownerId);
    if (!input.scope)
      return {
        label: input.label ?? "Reset",
        ops: [
          {
            kind: "removeDescendant",
            id: input.ownerId,
            address: input.address,
          },
          // (A position holding the instance's own child list keeps it: only its writes go.)
          ...(current.kind === "fillSlot"
            ? [
                {
                  kind: "upsertDescendant" as const,
                  id: input.ownerId,
                  override: {
                    kind: "fillSlot" as const,
                    address: input.address,
                    childIds: current.childIds,
                  },
                },
              ]
            : []),
        ],
      };
    const keys = input.keys ?? Object.keys(current[input.scope] ?? {});
    return {
      label: input.label ?? "Reset",
      ops: [
        {
          kind: "upsertDescendant",
          id: input.ownerId,
          override: {
            kind: "patch",
            address: input.address,
            [input.scope]: Object.fromEntries(
              keys.map((key) => [key, { kind: "remove" }]),
            ),
          } as Patch,
        },
      ],
    };
  };

/** A node's layer name (display only); empty clears it. */
export const renameNode =
  (input: {
    id: NodeEntry["id"];
    name: string;
    label?: string;
  }): CatalogCommand =>
  (reader) => {
    if (reader.getEntry(input.id)?.kind !== "node")
      return fail("NODE_REQUIRED", input.id);
    const name = input.name.trim();
    return {
      label: input.label ?? "Rename",
      ops: [
        {
          kind: "setNodeField",
          id: input.id,
          field: "name",
          value: name || undefined,
        },
      ],
    };
  };

/**
 * A node's slot declaration (a named content position instances fill) or its named regions. A
 * structural edit: instances that fill the slot are re-validated.
 */
export const setSlotDeclaration =
  (input: {
    id: NodeEntry["id"];
    slot?: NodeEntry["slot"];
    regions?: NodeEntry["regions"];
    placeholder?: boolean;
    /** The frame element a new slot is named after (`catalogNewSlotRole`). */
    elementType?: string;
    label?: string;
  }): CatalogCommand =>
  (reader) => {
    const node = reader.getEntry(input.id);
    if (node?.kind !== "node") return fail("NODE_REQUIRED", input.id);
    const {
      slot: _slot,
      regions: _regions,
      placeholder: _placeholder,
      ...rest
    } = node;
    return {
      label: input.label ?? "Edit slot",
      ops: [
        {
          kind: "put",
          entry: {
            ...rest,
            ...(input.elementType
              ? {
                  props: {
                    ...rest.props,
                    elementType: {
                      kind: "set" as const,
                      value: input.elementType,
                    },
                  },
                }
              : {}),
            ...(input.slot ? { slot: input.slot } : {}),
            ...(input.regions?.length ? { regions: input.regions } : {}),
            ...(input.placeholder ? { placeholder: true } : {}),
          },
        },
      ],
    };
  };
