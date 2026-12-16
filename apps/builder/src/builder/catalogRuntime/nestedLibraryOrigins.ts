import type { CatalogGraph } from "../../../../../packages/shared/src/catalog/document/graph";
import type {
  LibraryDefinitionId,
  LibraryTemplateId,
  LibraryTemplateNode,
  NodeEntry,
  NodeId,
  PropValues,
  PropWrites,
} from "../../../../../packages/shared/src/catalog/document/types";
import type { CatalogPickRecord, CatalogPickRecords } from "./canvasPick";
import {
  componentPageNodeId,
  holdsLibraryOrigin,
  isPageCard,
  originCardId,
  originSampleId,
  ORIGIN_VIEW_NODE,
} from "./originViewNode";

// Only dedicated parts move into the host. Shared components keep their own cards.
interface Pair {
  host: string;
  part: string;
  item?: string;
  list?: readonly string[];
}
const pairs: readonly Pair[] = [
  { host: "stepper", part: "steplist" },
  { host: "accordion", part: "disclosure" },
  { host: "tabs", part: "tab-item-default", item: "tab", list: ["TabList"] },
  { host: "breadcrumbs", part: "breadcrumb-item-default", item: "breadcrumb" },
  { host: "sidenav", part: "sidenavitem", item: "sidenavitem" },
  {
    host: "menu",
    part: "menu-item-default",
    item: "menuitem",
    list: ["Popover", "Menu"],
  },
  { host: "tree", part: "tree-item-default", item: "treeitem" },
  { host: "listbox", part: "listbox-item-default", item: "listboxitem" },
  { host: "gridlist", part: "gridlist-item-default", item: "gridlistitem" },
  {
    host: "taggroup",
    part: "tag-item-default",
    item: "tag",
    list: ["TagList"],
  },
];
const origin = (key: string): LibraryDefinitionId =>
  `lib:definition:origin-component-${key}`;

export function libraryCardOwner(id: LibraryDefinitionId): LibraryDefinitionId {
  const pair = pairs.find(({ part }) => origin(part) === id);
  return pair ? origin(pair.host) : id;
}

export function librarySample(graph: CatalogGraph, id: LibraryDefinitionId) {
  return graph.getDefinitionOverride(id)?.templateRootId ?? originSampleId(id);
}

export function isNestedLibrarySample(
  record: CatalogPickRecord,
  records: CatalogPickRecords,
) {
  const parent = records.get(record.parentId);
  if (!parent || parent.children?.[0] !== record.id) return false;
  return pairs.some(({ host, part, item, list }) => {
    if ((item ?? part) !== record.bindingId) return false;
    // Menu and ActionMenu share a MenuTrigger. Only the host card owns the origin.
    const owner = (list ?? []).reduce<CatalogPickRecord | undefined>(
      (node) => node && records.get(node.parentId),
      parent,
    );
    const stage = owner && records.get(owner.parentId);
    if (!stage || !holdsLibraryOrigin(stage.sourceId)) return false;
    const card = isPageCard(stage.sourceId)
      ? stage
      : records.get(stage.parentId);
    const expected = originCardId(origin(host));
    return (
      card?.sourceId === expected ||
      card?.sourceId === componentPageNodeId(expected)
    );
  });
}

/** Resolve the actual position in the code template, through any intermediate containers. */
export function nestedLibraryOrigin(
  graph: CatalogGraph,
  id: LibraryDefinitionId,
) {
  const pair = pairs.find(({ host }) => origin(host) === id);
  if (!pair) return;
  const code = graph.codeLibrary;
  const rootId = code.definitions.get(id)?.templateRootId as LibraryTemplateId;
  const path = [rootId];
  let holder = code.templates.get(rootId);
  for (const type of pair.list ?? []) {
    const next = holder?.children.find(
      (child) =>
        code.templates.get(child)?.definitionId ===
        `lib:definition:type-${type}`,
    );
    if (!next) return;
    path.push(next);
    holder = code.templates.get(next);
  }
  const first = holder?.children[0] && code.templates.get(holder.children[0]);
  if (!holder || !first) return;
  const partId = origin(pair.part);
  if (pair.item && first.definitionId !== partId) return;
  // Menu selection belongs to the popup list, below the trigger.
  const selection = pair.item ? exampleSelection(graph, pair.host, holder) : {};
  return {
    pair,
    holder,
    partId,
    first,
    path: [...path, first.id],
    holderSelection: pair.host === "menu" ? selection : undefined,
    rootSelection: pair.host === "menu" ? undefined : selection,
  };
}

const writes = (props: PropValues = {}): PropWrites =>
  Object.fromEntries(
    Object.entries(props).map(([key, value]) => [key, { kind: "set", value }]),
  );

/** Use the host's example text, icons and disabled parts on the locked ◆. */
export function libraryItemSample(
  graph: CatalogGraph,
  id: NodeId,
  item: LibraryTemplateNode,
): NodeEntry {
  const source = graph.library.templates.get(item.id) ?? item;
  return {
    kind: "node",
    id,
    definitionId: source.definitionId,
    props: writes(source.props),
    visual: {},
    sizing: {},
    children: [],
    descendantOverrides: (source.descendantPatches ?? []).map((patch) => ({
      kind: "patch",
      address: { instances: [id], templatePath: patch.templatePath },
      ...(patch.props && { props: writes(patch.props) }),
      ...(patch.enabled !== undefined && { enabled: patch.enabled }),
    })),
  };
}

/** The Library alone shows a selected sibling. Selection and expansion on placed
 * components still come from their own templates and authored values. */
function exampleSelection(
  graph: CatalogGraph,
  host: string,
  holder: LibraryTemplateNode,
) {
  const secondId = holder.children[1];
  const second = secondId && graph.codeLibrary.templates.get(secondId);
  if (!second || host === "breadcrumbs") return {};
  if (host === "sidenav") {
    const link =
      second.children[0] && graph.codeLibrary.templates.get(second.children[0]);
    return link?.props.href ? writes({ selectedRoute: link.props.href }) : {};
  }
  if (host === "colorswatchpicker") {
    const color = second.props.color;
    return typeof color === "string" ? writes({ defaultValue: color }) : {};
  }
  if (host === "checkboxgroup" || host === "radiogroup") {
    const value = second.props.value;
    return typeof value === "string"
      ? writes({ value: host === "checkboxgroup" ? [value] : value })
      : {};
  }
  const key = second.props.id;
  if (typeof key !== "string") return {};
  return writes(
    host === "tabs"
      ? { selectedKey: key }
      : {
          selectedKeys: [key],
          ...((host === "gridlist" ||
            host === "menu" ||
            host === "cardview") && {
            selectionMode: "single",
          }),
        },
  );
}

// Preserve authored selection on edited origins. RadioGroup starts with an
// empty value, which still leaves room for the Library example.
function withSelection(node: NodeEntry, selection?: PropWrites): PropWrites {
  const props = node.props;
  if (
    !selection ||
    props.selectedKey ||
    props.defaultSelectedKey ||
    props.selectedKeys ||
    props.defaultSelectedKeys ||
    props.selectedRoute
  )
    return props;
  if (selection.value || selection.defaultValue) {
    const current = props.value ?? props.defaultValue;
    if (current && !(current.kind === "set" && current.value === ""))
      return props;
  }
  return { ...props, ...selection };
}

/** Draw the real copy in the Library only. Commands, saved templates and palette
 * instances keep the original ownership of each collection and its items. */
export function libraryViewNodes(
  graph: CatalogGraph,
  noItemLine: ReadonlySet<string>,
) {
  const views = new Map<NodeId, (node: NodeEntry) => NodeEntry>();
  const code = graph.codeLibrary;
  const hidden = new Set<NodeId>();
  const hideItemLine = (hostId: LibraryDefinitionId) => {
    const line = componentPageNodeId(
      `${ORIGIN_VIEW_NODE}/origin/${hostId}/lines`,
    );
    const entry = graph.storedEntry(line);
    if (entry?.kind === "node" && entry.name === "Item") hidden.add(line);
  };
  for (const name of noItemLine) hideItemLine(origin(name.toLowerCase()));
  // Some groups already contain all examples as instances. Select one without
  // changing the reusable origin or any component placed from the palette.
  for (const host of [
    "togglebuttongroup",
    "checkboxgroup",
    "radiogroup",
    "cardview",
    "colorswatchpicker",
  ]) {
    const id = origin(host);
    const root = code.templates.get(
      code.definitions.get(id)?.templateRootId as LibraryTemplateId,
    );
    if (!root) continue;
    const options = root.children
      .map((child) => code.templates.get(child))
      .find((child) => child?.slot?.name === "Options");
    const selection = exampleSelection(graph, host, options ?? root);
    views.set(librarySample(graph, id), (node) => ({
      ...node,
      props: withSelection(node, selection),
    }));
  }
  for (const { host } of pairs) {
    const hostId = origin(host);
    const nested = nestedLibraryOrigin(graph, hostId);
    if (!nested) continue;
    const { pair, partId, holder, first } = nested;
    const child = librarySample(graph, partId);
    const fork = graph.getDefinitionOverride(hostId);
    const parent = fork?.templateRootId;
    const hostSample = parent ?? originSampleId(hostId);
    const container = pair.list ? fork?.templateMap?.[holder.id] : parent;
    const replaceFirst = (node: NodeEntry) => {
      const at = node.children.findIndex((id) => {
        const entry = graph.storedEntry(id);
        return (
          entry?.kind === "node" &&
          (entry.definitionId === partId ||
            entry.definitionId === first.definitionId)
        );
      });
      return {
        ...node,
        props: withSelection(node, nested.holderSelection),
        children: [child, ...node.children.filter((_, index) => index !== at)],
      };
    };
    views.set(hostSample, (node) => ({
      ...(container === hostSample ? replaceFirst(node) : node),
      name: node.name ?? code.definitions.get(hostId)?.name,
      props: withSelection(node, nested.rootSelection),
    }));
    if (container && container !== hostSample)
      views.set(container, replaceFirst);
    const example = pair.item
      ? writes(first.props)
      : typeof first.props.id === "string"
        ? writes({ id: first.props.id })
        : {};
    // A TreeItem may own a nested branch in the example. Keep it under the
    // editable row without making the branch a default of every TreeItem.
    const branch: NodeId[] = [];
    if (pair.item && fork) {
      const source = graph.storedEntry(fork.templateMap?.[first.id] ?? "");
      if (source?.kind === "node") branch.push(...source.children);
    } else if (pair.item) {
      for (const id of first.children) {
        const item = code.templates.get(id)!;
        const viewId: NodeId = `${ORIGIN_VIEW_NODE}/branch/${id}`;
        graph.setViewEntry(viewId, () =>
          libraryItemSample(graph, viewId, item),
        );
        branch.push(viewId);
      }
    }
    views.set(child, (node) => ({
      ...node,
      name: node.name ?? code.definitions.get(partId)?.name.split("/")[0],
      props: { ...example, ...node.props },
      children: branch.length ? [...node.children, ...branch] : node.children,
    }));
    if (pair.item) {
      // Some parts have literal text (Breadcrumb), others bind a slot (Tab).
      // Apply the example only while that part still has its original value.
      const copy = graph.getDefinitionOverride(partId)?.templateMap;
      for (const patch of first.descendantPatches ?? []) {
        const path = patch.templatePath.at(-1) as LibraryTemplateId;
        const target = copy?.[path];
        if (!target) continue;
        const defaults = code.templates.get(path)?.props;
        views.set(target, (node) => {
          const props = { ...node.props };
          for (const [key, value] of Object.entries(patch.props ?? {})) {
            const write = props[key];
            if (write?.kind === "set" && write.value === defaults?.[key])
              props[key] = { kind: "set", value };
          }
          return { ...node, props, enabled: node.enabled ?? patch.enabled };
        });
      }
      hideItemLine(hostId);
    } else {
      const card = componentPageNodeId(originCardId(partId));
      if (
        graph.storedEntry(card) &&
        graph.storedEntry(componentPageNodeId(originCardId(hostId)))
      )
        hidden.add(card);
    }
  }
  for (const card of hidden) {
    const parent = graph.ownerOf(card);
    if (parent)
      views.set(parent as NodeId, (node) => ({
        ...node,
        children: node.children.filter((id) => !hidden.has(id)),
      }));
  }
  return views;
}
