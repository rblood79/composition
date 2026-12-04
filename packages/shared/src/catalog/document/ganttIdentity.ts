import type {
  CatalogReader,
  DefinitionId,
  EditTarget,
  NodeEntry,
  NodeId,
} from "./types";

/**
 * ADR-334 — the Gantt is a type (`Gantt`) whose origin holds a Toolbar and a Table. Which Table a
 * Gantt owns is read from the tree (the Gantt's direct Table child), not from template ids: a placed
 * Gantt's parts are its own nodes, and an unlocked origin's parts are project nodes too.
 */
export const GANTT_ID = "lib:definition:origin-component-gantt";
export const GANTT_ROOT_TEMPLATE = "lib:template:component-gantt-chart";
/**
 * The Gantt's Table: an instance of its own Table origin (as a palette Table is of the Table
 * origin) — the resolver's Table path (bound rows · virtual window · column projection) runs on a
 * composite Table instance. Its template keeps the old id: row keys, remembered state and virtual
 * windows address its rows.
 */
export const GANTT_TABLE_ID = "lib:definition:origin-component-gantt-table";
export const GANTT_TABLE_TEMPLATE = "lib:template:component-gantt";
export const GANTT_NAV_TEMPLATE = "lib:template:gantt-nav";

/**
 * A node's element type: a composite (library or project) is its template root's type. (The
 * commands' `definitionTypeName` — not imported: the commands load the library origins, this
 * module is one of them.)
 */
function typeOf(reader: CatalogReader, node: NodeEntry): string {
  let id: DefinitionId | undefined = node.definitionId;
  for (let hops = 0; id && hops < 8; hops++) {
    const definition = id.startsWith("lib:")
      ? reader.library.definitions.get(id as `lib:definition:${string}`)
      : reader.getEntry(id);
    if (!definition || !("name" in definition)) return "";
    const { name, mode, templateRootId } = definition as {
      name: string;
      mode?: string;
      templateRootId?: string;
    };
    if (mode !== "composite" || !templateRootId) return name;
    const root: { definitionId?: DefinitionId } | undefined =
      templateRootId.startsWith("lib:")
        ? reader.library.templates.get(
            templateRootId as `lib:template:${string}`,
          )
        : (reader.getEntry(templateRootId) as NodeEntry | undefined);
    id = root?.definitionId;
  }
  return "";
}

/** Whether a document node is a Gantt (a placed origin instance, a type node, an unlocked copy). */
export function catalogIsGantt(
  reader: CatalogReader,
  node: NodeEntry | undefined,
): node is NodeEntry {
  return !!node && typeOf(reader, node) === "Gantt";
}

/** The Gantt's own Table: its one direct Table child (none — zero or several — is no target). */
export function catalogGanttTableOf(
  reader: CatalogReader,
  gantt: NodeEntry,
): NodeEntry | undefined {
  // (A placed Gantt's parts fill its origin root's `Parts` slot — the instance's root-level fill.)
  const parts = [
    ...gantt.children,
    ...gantt.descendantOverrides.flatMap((item) =>
      item.kind === "fillSlot" &&
      item.address.instances.length === 1 &&
      item.address.templatePath.length === 1
        ? item.childIds
        : [],
    ),
  ];
  const tables = parts
    .map((id) => reader.getEntry(id))
    .filter(
      (child): child is NodeEntry =>
        child?.kind === "node" && typeOf(reader, child) === "Table",
    );
  return tables.length === 1 ? tables[0] : undefined;
}

/** The Gantt that owns a Table (the Table's parent), if any. */
export function catalogGanttOfTable(
  reader: CatalogReader,
  tableId: NodeId | string,
): NodeEntry | undefined {
  const parent = reader.getEntry(reader.ownerOf(tableId) ?? "");
  if (parent?.kind !== "node" || !catalogIsGantt(reader, parent)) return;
  return catalogGanttTableOf(reader, parent)?.id === tableId
    ? parent
    : undefined;
}

/** The unbound Gantt Table that owns an authored task (a Row in its body, or the Table itself). */
export function authoredGanttTableOf(
  reader: CatalogReader,
  target: EditTarget,
): NodeEntry | undefined {
  let id: string | undefined =
    target.kind === "node" ? target.id : target.ownerId;
  while (id) {
    const node = reader.getEntry(id);
    if (node?.kind !== "node") return;
    if (catalogGanttOfTable(reader, node.id))
      return node.binding ? undefined : node;
    id = reader.ownerOf(id);
  }
}
