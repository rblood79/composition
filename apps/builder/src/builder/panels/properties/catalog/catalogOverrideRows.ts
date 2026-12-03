import type {
  CatalogReader,
  DefinitionId,
  EditTarget,
  InstanceAddress,
  NodeEntry,
  NodeId,
  ResponsiveBreakpointName,
  StateName,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import { definitionTypeName } from "../../../../../../../packages/shared/src/catalog/commands/context";
import { catalogComponentLabel } from "../../../catalogRuntime/componentProperties";

/** The fields an instance's template-position patch writes (each key a resettable row). */
export const PATCH_FIELDS = ["props", "visual", "sizing", "layout"] as const;
/** The whole-value override kinds (ADR-262 Phase 2 — one row each: Figma lists every change). */
const WHOLE_FIELDS = ["fills", "fillSizing", "visibility"] as const;

/** The group of the instance itself (its own fields and its root's whole · state · breakpoint rows). */
export const OVERRIDE_ROOT_GROUP = "root";

export interface OverrideRow {
  /** The row's key — a template position's path, since two positions can share a label. */
  id: string;
  key: string;
  /**
   * `replace` = a swapped nested instance (ADR-261 Phase 5 — its reset folds it back); `enabled`
   * = a hidden position; `stateRules` · `responsive` rows carry their state · breakpoint.
   */
  field:
    | (typeof PATCH_FIELDS)[number]
    | (typeof WHOLE_FIELDS)[number]
    | "replace"
    | "enabled"
    | "stateRules"
    | "responsive";
  state?: StateName;
  breakpoint?: ResponsiveBreakpointName;
  /** `responsive`: the layer field the key is in (absent = `visual`). */
  axis?: "sizing" | "layout";
  replacementId?: NodeId;
  /** The whole label (`Text.color`) — the item's name for assistive tech and the reset toast. */
  label: string;
  /** The label inside its group (`color` under the 「Text」 header). */
  name: string;
  /** The template position the row is at ({@link OVERRIDE_ROOT_GROUP} = the instance itself). */
  group: string;
  /** The group's header (the position's node name, else its type; empty for the instance). */
  groupLabel: string;
  target: EditTarget;
}

type RowSeed = Omit<OverrideRow, "target" | "group" | "groupLabel">;
export type InstanceOverrideRow = Omit<OverrideRow, "target"> & {
  /** Absent = the instance itself; else the position the row resets at. */
  address?: InstanceAddress;
};

/**
 * The rows of one override holder's whole · state · breakpoint fields (`prefix` = the position).
 * A position's breakpoint `sizing` · `layout` are overrides too; the root's are its placement,
 * which reset keeps (ADR-262 decision 3), so they list only at a position (review Round 3 m2).
 */
function extraRows(
  fields: Pick<
    NodeEntry,
    "fills" | "fillSizing" | "visibility" | "stateRules" | "responsive"
  > & { enabled?: boolean },
  prefix: string,
  id: string,
  t: (key: string) => string,
  placementIsOverride = false,
): RowSeed[] {
  const rows: RowSeed[] = [];
  const push = (row: Omit<RowSeed, "label">) =>
    rows.push({ ...row, label: `${prefix}${row.name}` });
  if (fields.enabled === false)
    push({
      id: `enabled:${id}`,
      key: "enabled",
      field: "enabled",
      name: t("propertiesPanel.overrideHidden"),
    });
  const names = {
    fills: t("propertiesPanel.overrideFill"),
    fillSizing: t("propertiesPanel.overrideFillSizing"),
    visibility: t("propertiesPanel.overrideVisibility"),
  };
  for (const field of WHOLE_FIELDS)
    if (fields[field])
      push({ id: `${field}:${id}`, key: field, field, name: names[field] });
  for (const [state, writes] of Object.entries(fields.stateRules ?? {}))
    for (const key of Object.keys(writes ?? {}))
      push({
        id: `state:${id}:${state}:${key}`,
        key,
        field: "stateRules",
        state: state as StateName,
        name: `${state}.${key}`,
      });
  for (const [name, layer] of Object.entries(fields.responsive ?? {})) {
    const breakpoint = name as ResponsiveBreakpointName;
    for (const key of Object.keys(layer?.visual ?? {}))
      push({
        id: `layer:${id}:${name}:${key}`,
        key,
        field: "responsive",
        breakpoint,
        name: `${name}.${key}`,
      });
    if (placementIsOverride)
      for (const axis of ["sizing", "layout"] as const)
        for (const key of Object.keys(layer?.[axis] ?? {}))
          push({
            id: `layer:${id}:${name}:${axis}:${key}`,
            key,
            field: "responsive",
            breakpoint,
            axis,
            name: `${name}.${key}`,
          });
    if (layer?.fillSizing)
      push({
        id: `layer:${id}:${name}:fillSizing`,
        key: "",
        field: "responsive",
        breakpoint,
        name: `${name}.${names.fillSizing}`,
      });
  }
  return rows;
}

function templateLabel(graph: CatalogReader, id: string | undefined): string {
  if (!id) return "";
  const entry = id.startsWith("lib:")
    ? graph.library.templates.get(id as `lib:template:${string}`)
    : graph.getEntry(id);
  const named = entry as { name?: string; definitionId?: string } | undefined;
  if (named?.name) return named.name;
  try {
    return named?.definitionId
      ? definitionTypeName(graph, named.definitionId as DefinitionId)
      : id;
  } catch {
    return id;
  }
}

const positionIdOf = (address: InstanceAddress) =>
  `${address.instances.join("/")}|${address.templatePath.join("/")}`;

/**
 * An instance's override rows besides its own `props` · `visual` keys: its root's whole · state ·
 * breakpoint overrides and its writes at its template positions (the old list's `path.field`
 * rows — ADR-262, every kind a Reset reaches). Read when the Overrides menu opens; the trigger
 * counts with {@link catalogInstanceOverrideCount}. (One graph read per position label — the
 * ADR-246 selection ratchet counts `getEntry`, and selection no longer calls this.)
 */
export function catalogInstanceOverrideRows(
  graph: CatalogReader,
  nodeId: NodeId,
  t: (key: string) => string,
): InstanceOverrideRow[] {
  const node = graph.getEntry(nodeId);
  if (node?.kind !== "node") return [];
  const root = { group: OVERRIDE_ROOT_GROUP, groupLabel: "" };
  return [
    ...extraRows(node, "", OVERRIDE_ROOT_GROUP, t).map((row) => ({
      ...row,
      ...root,
    })),
    ...node.descendantOverrides.flatMap((item): InstanceOverrideRow[] => {
      const at = templateLabel(graph, item.address.templatePath.at(-1));
      const positionId = positionIdOf(item.address);
      const position = {
        group: positionId,
        groupLabel: at,
        address: item.address,
      };
      if (item.kind === "replace") {
        const shown = graph.getEntry(item.replacementId);
        const name = `→ ${shown?.kind === "node" ? catalogComponentLabel(graph, shown.definitionId) : ""}`;
        return [
          {
            id: `replace:${positionId}`,
            key: "",
            field: "replace",
            replacementId: item.replacementId,
            label: `${at} ${name}`,
            name,
            ...position,
          },
        ];
      }
      return [
        ...PATCH_FIELDS.flatMap((field) =>
          Object.keys(item[field] ?? {}).map((key) => ({
            id: `${field}:${positionId}:${key}`,
            key,
            field,
            label: `${at}.${key}`,
            name: key,
            ...position,
          })),
        ),
        ...extraRows(item, `${at}.`, positionId, t, true).map((row) => ({
          ...row,
          ...position,
        })),
      ];
    }),
  ];
}

/** How many rows {@link extraRows} makes — counted without building them (the closed trigger). */
function extraCount(
  fields: Parameters<typeof extraRows>[0],
  placementIsOverride = false,
): number {
  let count = fields.enabled === false ? 1 : 0;
  for (const field of WHOLE_FIELDS) if (fields[field]) count += 1;
  for (const writes of Object.values(fields.stateRules ?? {}))
    count += Object.keys(writes ?? {}).length;
  for (const layer of Object.values(fields.responsive ?? {})) {
    count += Object.keys(layer?.visual ?? {}).length;
    if (placementIsOverride)
      count +=
        Object.keys(layer?.sizing ?? {}).length +
        Object.keys(layer?.layout ?? {}).length;
    if (layer?.fillSizing) count += 1;
  }
  return count;
}

/**
 * How many rows {@link catalogInstanceOverrideRows} lists — what the closed trigger shows. The same
 * walk counted, with no row objects, position labels or template · definition reads.
 */
export function catalogInstanceOverrideCount(
  graph: CatalogReader,
  nodeId: NodeId,
): number {
  const node = graph.getEntry(nodeId);
  if (node?.kind !== "node") return 0;
  let count = extraCount(node);
  for (const item of node.descendantOverrides) {
    if (item.kind === "replace") {
      count += 1;
      continue;
    }
    for (const field of PATCH_FIELDS)
      count += Object.keys(item[field] ?? {}).length;
    count += extraCount(item, true);
  }
  return count;
}
