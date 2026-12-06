// setFields 명령 — fields.ts 가 다시 export 한다. collections.ts · items.ts 는 여기서 직접 읽는다
// (fields.ts 를 거치면 collections → fields → structure → collections 순환이 된다).
import type {
  AuthoredValue,
  BreakpointName,
  DescendantOverride,
  LayoutField,
  LayoutWriteValue,
  NodeResponsiveLayer,
  ResponsiveBreakpointName,
  SizingField,
  VisualField,
  WriteValue,
} from "../document/types";
import { descendantPatchOf } from "../document/types";
import type { CatalogOperation } from "../transactions/transaction";
import type { CatalogCommand } from "./compose";
import {
  CommandDraft,
  fail,
  overrideAt,
  parentAncestorTypes,
  type EditTarget,
} from "./context";
import { requiredPartOwner } from "../nesting/requiredParts";

/**
 * ADR-248 Phase 4b field commands: the Properties, Style and Fill panels' edits on owned nodes
 * and on instance template positions (a path `patch`). Value edits never stage a structural
 * operation: an owned node uses the per-key node ops, a template position `upsertDescendant`
 * with a patch — so the transaction impact stays a value/layout delta.
 */

export type Patch = Extract<DescendantOverride, { kind: "patch" }>;

/** Per-key writes; `{ kind: "remove" }` resets the local value (instance override reset). */
export type Writes<K extends string, T> = Readonly<
  Partial<Record<K, WriteValue<T>>>
>;

export interface SetFieldsInput {
  targets: readonly EditTarget[];
  /** Absent or `desktop` = the base layer; tablet/mobile write that layer. */
  breakpoint?: BreakpointName;
  props?: Writes<string, AuthoredValue>;
  visual?: Writes<VisualField, AuthoredValue>;
  layout?: Writes<LayoutField, LayoutWriteValue>;
  sizing?: Writes<SizingField, number | null>;
  label?: string;
}

export const entries = <T>(
  writes: Readonly<Partial<Record<string, T>>> | undefined,
) =>
  Object.entries(writes ?? {}).filter(
    (entry): entry is [string, T] => entry[1] !== undefined,
  );

/** Merge writes into a layer record: `remove` drops the key. */
export function mergeLayer<T>(
  base: Readonly<Record<string, WriteValue<T>>> | undefined,
  writes: ReadonlyArray<[string, WriteValue<T>]>,
): Record<string, WriteValue<T>> | undefined {
  const next: Record<string, WriteValue<T>> = { ...base };
  for (const [key, write] of writes)
    if (write.kind === "remove") delete next[key];
    else next[key] = write;
  return Object.keys(next).length ? next : undefined;
}

/**
 * ADR-256 Decision 4 · 5 — an explicit detach (`slot = false`) on a part RAC needs cuts it from its
 * owner's context (a Select's trigger loses its popup ARIA): refused on every path (Properties,
 * property paste, AI), not only hidden in the panel. The owners of a slot-reading required part
 * (Select · ComboBox · pickers' Button) give a context without names, so only the detach cuts it.
 */
export function assertRequiredSlotKept(
  draft: CommandDraft,
  target: EditTarget,
): void {
  const types =
    target.kind === "node"
      ? parentAncestorTypes(draft, { kind: "node", id: target.id })
      : parentAncestorTypes(draft, target);
  const [type, ...above] = types;
  const owner = type ? requiredPartOwner(type, above) : undefined;
  if (owner) fail("REQUIRED_PART_NOT_REMOVABLE", `${owner}>${type}`);
}

export const setFields =
  (input: SetFieldsInput): CatalogCommand =>
  (reader) => {
    const slot = input.props?.slot;
    if (slot?.kind === "set" && slot.value === false) {
      const draft = new CommandDraft(reader);
      for (const target of input.targets) assertRequiredSlotKept(draft, target);
    }
    const breakpoint =
      input.breakpoint && input.breakpoint !== "desktop"
        ? (input.breakpoint as ResponsiveBreakpointName)
        : undefined;
    if (breakpoint && entries(input.props).length)
      fail("PROPS_NOT_RESPONSIVE", breakpoint);
    const ops: CatalogOperation[] = [];
    for (const target of input.targets) {
      if (target.kind === "node") {
        if (reader.getEntry(target.id)?.kind !== "node")
          fail("NODE_REQUIRED", target.id);
        for (const [key, write] of entries(input.props))
          ops.push({ kind: "patchNodeProp", id: target.id, key, write });
        for (const [key, write] of entries(input.visual))
          ops.push({
            kind: "patchNodeVisual",
            id: target.id,
            key: key as VisualField,
            write,
            ...(breakpoint ? { breakpoint } : {}),
          });
        for (const [key, write] of entries(input.layout))
          ops.push({
            kind: "patchNodeLayout",
            id: target.id,
            key: key as LayoutField,
            write,
            ...(breakpoint ? { breakpoint } : {}),
          });
        for (const [key, write] of entries(input.sizing))
          ops.push({
            kind: "patchNodeSizing",
            id: target.id,
            key: key as SizingField,
            write,
            ...(breakpoint ? { breakpoint } : {}),
          });
        continue;
      }
      const owner = reader.getEntry(target.ownerId);
      if (owner?.kind !== "node") return fail("NODE_REQUIRED", target.ownerId);
      if (!breakpoint) {
        ops.push({
          kind: "upsertDescendant",
          id: target.ownerId,
          override: {
            kind: "patch",
            address: target.address,
            ...(entries(input.props).length
              ? { props: Object.fromEntries(entries(input.props)) }
              : {}),
            ...(entries(input.visual).length
              ? { visual: Object.fromEntries(entries(input.visual)) }
              : {}),
            ...(entries(input.layout).length
              ? { layout: Object.fromEntries(entries(input.layout)) }
              : {}),
            ...(entries(input.sizing).length
              ? { sizing: Object.fromEntries(entries(input.sizing)) }
              : {}),
          } as Patch,
        });
        continue;
      }
      // A breakpoint layer of a path patch is part of its whole `responsive` value.
      const current = overrideAt(owner, target.address);
      const responsive = {
        ...descendantPatchOf(current)?.responsive,
      };
      const layer: NodeResponsiveLayer = { ...responsive[breakpoint] };
      const next = {
        visual: mergeLayer(layer.visual, entries(input.visual)),
        layout: mergeLayer(layer.layout, entries(input.layout)),
        sizing: mergeLayer(layer.sizing, entries(input.sizing)),
      };
      const merged = Object.fromEntries(
        Object.entries({ ...layer, ...next }).filter(
          ([, value]) => value !== undefined,
        ),
      ) as NodeResponsiveLayer;
      if (Object.keys(merged).length) responsive[breakpoint] = merged;
      else delete responsive[breakpoint];
      ops.push({
        kind: "upsertDescendant",
        id: target.ownerId,
        override: {
          kind: "patch",
          address: target.address,
          ...(Object.keys(responsive).length ? { responsive } : {}),
        },
        ...(Object.keys(responsive).length ? {} : { clear: ["responsive"] }),
      });
    }
    if (!ops.length) fail("EMPTY_EDIT", "fields");
    return { label: input.label ?? "Edit", ops };
  };
