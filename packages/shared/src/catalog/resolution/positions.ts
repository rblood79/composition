import { projectOverrideOf } from "../document/originRootDefaults";
import { isLibrarySampleSlot } from "../runtime/originViewNode";
import { catalogOriginKeepsChild } from "../document/originKeptChildren";
import { tableHasEditingForm } from "./tableEditorPresence";
import { catalogColumnHasMenu } from "./tableColumns";
import type {
  CatalogReader,
  DefinitionId,
  DescendantOverride,
  DescendantPatchFields,
  EditTarget,
  EntryId,
  LibraryDescendantPatch,
  LibrarySlotFill,
  LibraryTemplateId,
  NodeEntry,
  NodeId,
  TemplateId,
} from "../document/types";
import { CatalogValidationError } from "../document/validation";
import { isPropVar } from "../document/valueType";
import {
  hasStateTemplateSyntax,
  resolveStateTemplateProps,
} from "../../state/template";
import { readTargetProp } from "./fieldSource";
import { validateInstanceAddress } from "./address";
import {
  innerOwnerPlace,
  layeredOverride,
  overridesAt,
} from "./templateOwners";

/**
 * ADR-248 Phase 4c — the element positions a reader shows (Layers rows, selection targets), one
 * level at a time, in the resolver's order: an owned node, then (an instance) its template root's
 * children — the root collapses into the instance — and its own children; a template position's
 * fill, else its nested composite root's children (collapsed) and its template children. A
 * replaced position is its replacement; a position switched off (`enabled: false`) is not shown.
 *
 * `identity` is the resolved node's (`instancePath` + `sourceId`), the key the composition root
 * and Canvas records use. Enumeration reads only the entries on the way (no document scan).
 */
export interface CatalogPosition {
  /** What an edit on this position addresses. */
  target: EditTarget;
  sourceId: NodeId | TemplateId;
  instancePath: readonly (NodeId | TemplateId)[];
  definitionId: DefinitionId;
  identity: string;
  /** An owned node switched off (`enabled: false`): listed so it can be switched on again. */
  disabled?: boolean;
  /**
   * A template position listed with `includeDisabled`: whether it shows without the owner's own
   * `enabled` write (the template's, else the library patch's value).
   */
  inheritedEnabled?: boolean;
  /** Context of a template position (its owner instance, template path, library patch scope). */
  scope?: PositionScope;
}
interface PositionScope {
  owner: NodeId;
  path: readonly TemplateId[];
  patches?: {
    instances: readonly (NodeId | TemplateId)[];
    patches: readonly LibraryDescendantPatch[];
  };
  /**
   * Slot fills of the library template node whose composite template this scope is in
   * (`LibraryTemplateNode.slotFills`): at `templatePath`, that node's children `childIds` —
   * positions of the node's own template (`scope` · `instancePath`) — stand in place of the slot
   * position's default children.
   */
  fills?: {
    instances: readonly (NodeId | TemplateId)[];
    fills: readonly {
      templatePath: readonly TemplateId[];
      childIds: readonly TemplateId[];
      scope: PositionScope;
      instancePath: readonly (NodeId | TemplateId)[];
    }[];
  };
}
type TemplateRecord = {
  definitionId: DefinitionId;
  children: readonly TemplateId[];
  props?: Readonly<Record<string, unknown>>;
  enabled?: boolean;
  presentWith?: string;
  descendantPatches?: readonly LibraryDescendantPatch[];
  slotFills?: readonly LibrarySlotFill[];
};

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, index) => id === b[index]);
const identityOf = (
  instancePath: readonly string[],
  sourceId: string,
): string => `${instancePath.join("/")}::${sourceId}`;

function readNode(reader: CatalogReader, id: string): NodeEntry {
  const node = reader.getEntry(id);
  if (node?.kind !== "node")
    throw new CatalogValidationError("DANGLING_CHILD", id);
  return node;
}
function readTemplate(reader: CatalogReader, id: TemplateId): TemplateRecord {
  const template = id.startsWith("lib:")
    ? reader.library.templates.get(id as LibraryTemplateId)
    : reader.getEntry(id);
  if (!template || ("kind" in template && template.kind !== "node"))
    throw new CatalogValidationError("DANGLING_TEMPLATE", id);
  return template as TemplateRecord;
}
function templateRootOf(
  reader: CatalogReader,
  definitionId: DefinitionId,
): TemplateId | undefined {
  const definition = definitionId.startsWith("lib:")
    ? reader.library.definitions.get(definitionId as `lib:definition:${string}`)
    : reader.getEntry(definitionId);
  if (!definition || ("kind" in definition && definition.kind !== "definition"))
    throw new CatalogValidationError("DANGLING_DEFINITION", definitionId);
  const { mode, templateRootId } = definition as {
    mode: string;
    templateRootId?: TemplateId;
  };
  return mode === "composite" ? templateRootId : undefined;
}

function ownedPosition(
  node: NodeEntry,
  instancePath: readonly (NodeId | TemplateId)[],
): CatalogPosition {
  return {
    target: { kind: "node", id: node.id },
    sourceId: node.id,
    instancePath,
    definitionId: node.definitionId,
    identity: identityOf(instancePath, node.id),
    ...(node.enabled === false ? { disabled: true } : {}),
  };
}

/**
 * The overrides at a template position, as the resolver layers them (ADR-260 Decision 11): the
 * owner's and those of the project template nodes on the way, the outer ones winning. `inner` is
 * where an inner owner's replacement · slot contents stand (positions of the instance).
 */
function positionOverride(
  reader: CatalogReader,
  owner: NodeEntry,
  instancePath: readonly (NodeId | TemplateId)[],
  path: readonly TemplateId[],
): {
  change?: DescendantOverride;
  patch?: DescendantPatchFields;
  inner?: {
    instancePath: readonly (NodeId | TemplateId)[];
    templatePath: readonly TemplateId[];
  };
} {
  const get = (id: string) => reader.getEntry(id);
  const found = overridesAt(get, owner, instancePath, path);
  const { structural, patch } = layeredOverride(found);
  const change = structural?.override ?? found[0]?.override;
  const inner =
    structural && structural.owner !== owner
      ? innerOwnerPlace(
          get,
          (id) => reader.ownerOf(id),
          reader.library,
          instancePath,
          structural.owner,
        )
      : undefined;
  if (structural && structural.owner !== owner && !inner)
    throw new CatalogValidationError(
      "DANGLING_TEMPLATE",
      path[path.length - 1],
    );
  return {
    ...(change ? { change } : {}),
    ...(patch ? { patch } : {}),
    ...(inner ? { inner } : {}),
  };
}

/** `presentWith` keys a Table answers from its own columns and props, not from an origin prop. */
export const TABLE_PRESENT_WITH: ReadonlySet<string> = new Set([
  "filterColumn",
  "column-menu",
  "row-menu",
  "cell-editor",
]);

/**
 * S2 체크리스트 §9.3 (contract 77) — whether the origin prop a position's `presentWith` names is
 * given, as the resolver reads it (its template's bindings): the composite whose template holds the
 * position — the owner instance, or the last composite position on the path — its prop, else its
 * definition's default.
 */
export function presentWithGiven(
  reader: CatalogReader,
  owner: NodeEntry,
  instancePath: readonly (NodeId | TemplateId)[],
  path: readonly TemplateId[],
  key: string,
): boolean {
  if (TABLE_PRESENT_WITH.has(key) && path.length >= 2) {
    const parentPath = path.slice(0, -1);
    const table = readTemplate(reader, parentPath[parentPath.length - 1]!);
    if (table.definitionId === "lib:definition:type-Table") {
      if (key === "cell-editor") {
        const bodyId = table.children.find(
          (id) =>
            readTemplate(reader, id).definitionId ===
            "lib:definition:type-TableBody",
        );
        const body =
          bodyId &&
          templatePosition(
            reader,
            { owner: owner.id, path: [...parentPath, bodyId] },
            instancePath,
          );
        return (
          !!body &&
          tableHasEditingForm(
            [body],
            (node) => {
              const root = templateRootOf(reader, node.definitionId);
              return (
                root
                  ? readTemplate(reader, root).definitionId
                  : node.definitionId
              )
                .split("type-")
                .at(-1)!;
            },
            (node) => childPositions(reader, node),
          )
        );
      }
      // (Only the menus read the Table's own props — `cell-editor` returned above.)
      const tableTarget = templatePosition(
        reader,
        { owner: owner.id, path: parentPath },
        instancePath,
      )?.target;
      const tableProp = (name: string) =>
        tableTarget &&
        canvasStateValue(
          reader,
          owner.id,
          readTargetProp(reader, tableTarget, name),
        );
      if (key === "row-menu") return tableProp("allowsRowPinning") === true;
      const headerId = table.children.find(
        (id) =>
          readTemplate(reader, id).definitionId ===
          "lib:definition:type-TableHeader",
      );
      const header =
        headerId &&
        templatePosition(
          reader,
          { owner: owner.id, path: [...parentPath, headerId] },
          instancePath,
        );
      if (key === "column-menu") {
        return (
          !!header &&
          childPositions(reader, header).some((column) => {
            const props = Object.fromEntries(
              [
                "allowsResizing",
                "allowsHiding",
                "allowsPinning",
                "allowsFiltering",
                "allowsGrouping",
              ].map((name) => [
                name,
                canvasStateValue(
                  reader,
                  owner.id,
                  readTargetProp(reader, column.target, name),
                ),
              ]),
            );
            return (
              catalogColumnHasMenu(props, {
                allowsColumnReordering: tableProp("allowsColumnReordering"),
              }) ||
              childPositions(reader, column).some((child) => {
                const root = templateRootOf(reader, child.definitionId);
                return (
                  (root
                    ? readTemplate(reader, root).definitionId
                    : child.definitionId) === "lib:definition:type-MenuItem"
                );
              })
            );
          })
        );
      }
      return (
        !!header &&
        childPositions(reader, header).some(
          (column) =>
            canvasStateValue(
              reader,
              owner.id,
              readTargetProp(reader, column.target, "allowsFiltering"),
            ) === true,
        )
      );
    }
  }
  const unwrap = (value: unknown) => {
    const write = value as { kind?: string; value?: unknown } | undefined;
    return write && typeof write === "object" && "kind" in write
      ? write.kind === "set"
        ? write.value
        : undefined
      : value;
  };
  let definitionId: DefinitionId = owner.definitionId;
  let props: Readonly<Record<string, unknown>> = owner.props;
  // (Inside a library template position's instance — ADR-320's chip in its bar: that position's.)
  const inner = instancePath[instancePath.length - 1];
  if (inner?.startsWith("lib:template:")) {
    const position = readTemplate(reader, inner as TemplateId);
    definitionId = position.definitionId;
    props = position.props ?? {};
  } else if (inner && inner !== owner.id) {
    // (ADR-326 판독 h6 — inside a project template node's instance (a component around a
    //  Cascader): that node's props, an outer instance's path patch over them — the resolver reads
    //  the bindings of the props the instance wrote.)
    const node = reader.getEntry(inner as NodeId);
    if (node?.kind === "node") {
      definitionId = node.definitionId;
      props = nodePropsOnPath(reader, owner, node, instancePath);
    }
  }
  for (let index = 0; index + 1 < path.length; index++) {
    const position = readTemplate(reader, path[index]!);
    const next = path[index + 1]!;
    const rootId = templateRootOf(reader, position.definitionId);
    // (ADR-326 판독 h6 — a project template node's own copies (its fill, a structure edit copied
    //  its positions) stand by its props too, as the resolver's `ownedPresence`.)
    const ownCopy =
      !!rootId &&
      !path[index]!.startsWith("lib:") &&
      !next.startsWith("lib:") &&
      reader.ownerOf(next as unknown as NodeId) === path[index];
    if (rootId !== next && !ownCopy) continue;
    definitionId = position.definitionId;
    props = position.props ?? {};
    // (A project template node: an outer instance's path patch over its props.)
    if (!path[index]!.startsWith("lib:")) {
      const { patch } = layeredOverride(
        overridesAt(
          (id) => reader.getEntry(id),
          owner,
          instancePath,
          path.slice(0, index + 1),
        ),
      );
      if (patch?.props) props = { ...props, ...patch.props };
    }
  }
  const definition = definitionId.startsWith("lib:")
    ? reader.library.definitions.get(definitionId as `lib:definition:${string}`)
    : undefined;
  // (The project's defaults for the origin over the definition's, as the resolver binds them.)
  const defaults = projectOverrideOf(reader, definitionId)?.defaults;
  const read = (name: string) => {
    const own = canvasStateValue(reader, owner.id, unwrap(props[name]));
    if (own !== undefined) return own;
    const project = defaults?.[name];
    return project
      ? project.kind === "set"
        ? project.value
        : undefined
      : definition?.defaults[name];
  };
  // (A key another prop's value picks — `bindingMaps`, as the resolver's template bindings.)
  const map = definition?.bindingMaps?.[key];
  const value = map
    ? Object.hasOwn(map.values, String(read(map.from)))
      ? map.values[String(read(map.from))]
      : map.otherwise
    : read(key);
  return String(value ?? "") !== "";
}

/**
 * ADR-326 판독 h7 — a `{{ }}` value as the Canvas reads it (the record's prop — `mode` =
 * `{{ panelMode }}`): the variables' defaults, the nearest of a name first — the node's and its
 * owners' element variables up to its page, the page's, the project's. 수리 검증 h4 — a variable
 * reference (`PropVar` — `!var.<id>[.path]`) reads that variable's default the same way.
 */
function canvasStateValue(
  reader: CatalogReader,
  ownerId: string,
  value: unknown,
): unknown {
  const reference = isPropVar(value);
  if (!reference && !hasStateTemplateSyntax(value)) return value;
  const byName = new Map<string, unknown>();
  const byId = new Map<string, unknown>();
  const add = (entry: { id: string; name: string; defaultValue?: unknown }) => {
    if (!byName.has(entry.name)) byName.set(entry.name, entry.defaultValue);
    if (!byId.has(entry.id)) byId.set(entry.id, entry.defaultValue);
  };
  for (let id: string | undefined = ownerId; id; id = reader.ownerOf(id)) {
    for (const ref of reader.referrersOf(id)) {
      const entry = reader.getEntry(ref);
      if (entry?.kind === "stateVariable" && entry.ownerId === id) add(entry);
    }
    if (reader.getEntry(id)?.kind === "page") break;
  }
  const project = reader.getEntry(reader.projectId);
  for (const id of project?.kind === "project"
    ? (project.projectVariableIds ?? [])
    : []) {
    const entry = reader.getEntry(id);
    if (entry?.kind === "projectVariable") add(entry);
  }
  if (reference) {
    const [id, ...path] = value.ref.slice("!var.".length).split(".");
    let read = id ? byId.get(id) : undefined;
    for (const segment of path)
      read =
        read !== null && typeof read === "object"
          ? (read as Record<string, unknown>)[segment]
          : undefined;
    return read;
  }
  return resolveStateTemplateProps(
    { value },
    { get: (name) => byName.get(name) },
  ).value;
}

/**
 * A project template node's props as an instance above it on `instancePath` writes them: the path
 * patches of `owner` (and the template nodes after it) at the node's place in its template, the
 * outer ones winning (ADR-260 Decision 11 — as the resolver layers them).
 */
function nodePropsOnPath(
  reader: CatalogReader,
  owner: NodeEntry,
  node: NodeEntry,
  instancePath: readonly (NodeId | TemplateId)[],
): Readonly<Record<string, unknown>> {
  const at = instancePath.lastIndexOf(node.id);
  if (at <= 0) return node.props;
  // (Its place in its template: the template root down to it, along the owner chain.)
  const templatePath: TemplateId[] = [node.id as unknown as TemplateId];
  for (let id = reader.ownerOf(node.id); id; id = reader.ownerOf(id)) {
    const entry = reader.getEntry(id);
    if (entry?.kind !== "node") break;
    templatePath.unshift(id as unknown as TemplateId);
  }
  const { patch } = layeredOverride(
    overridesAt(
      (id) => reader.getEntry(id),
      owner,
      instancePath.slice(0, at),
      templatePath,
    ),
  );
  return patch?.props ? { ...node.props, ...patch.props } : node.props;
}

/**
 * ADR-326 R10 — an owned copy of a `presentWith` position (a structure edit copied the instance's
 * positions — `materialize.ts`) stands while the composite whose copy it is gives that prop: the
 * nearest composite instance up its owner chain, read as the position was.
 */
function ownedPresentWithGiven(
  reader: CatalogReader,
  node: NodeEntry,
  options: ChildPositionOptions,
): boolean {
  if (!node.presentWith) return true;
  for (let id = reader.ownerOf(node.id); id; id = reader.ownerOf(id)) {
    const owner = reader.getEntry(id);
    if (owner?.kind !== "node") return true;
    const rootId = templateRootOf(reader, owner.definitionId);
    if (rootId) {
      options.trackPresenceOwner?.(owner.id);
      return presentWithGiven(
        reader,
        owner,
        [owner.id],
        [rootId],
        node.presentWith,
      );
    }
  }
  return true;
}

/** Options of a child listing. */
export interface ChildPositionOptions {
  /** List switched-off template positions too (`disabled: true`), so they can be switched on. */
  includeDisabled?: boolean;
  /** A condition can change the row list when the owner's values change. */
  trackPresenceOwner?: (id: NodeId) => void;
}

/**
 * A template position as the resolver projects it: its replacement, `undefined` when switched
 * off (unless listed with `includeDisabled`), else the position.
 */
function templatePosition(
  reader: CatalogReader,
  scope: PositionScope,
  instancePath: readonly (NodeId | TemplateId)[],
  options: ChildPositionOptions = {},
): CatalogPosition | undefined {
  const owner = readNode(reader, scope.owner);
  const instances = instancePath.slice(instancePath.lastIndexOf(owner.id));
  const templateId = scope.path[scope.path.length - 1];
  const { change, patch, inner } = positionOverride(
    reader,
    owner,
    instancePath,
    scope.path,
  );
  if (change?.kind === "replace")
    return inner
      ? templatePosition(
          reader,
          {
            owner: owner.id,
            path: [...inner.templatePath, change.replacementId],
          },
          inner.instancePath,
          options,
        )
      : ownedPosition(readNode(reader, change.replacementId), [
          ...instancePath,
          change.replacementId,
        ]);
  const template = readTemplate(reader, templateId);
  const libraryPatch =
    scope.patches && sameIds(scope.patches.instances, instancePath)
      ? scope.patches.patches.find((item) =>
          sameIds(item.templatePath, scope.path),
        )
      : undefined;
  const inheritedEnabled = libraryPatch?.enabled ?? template.enabled ?? true;
  const enabled = patch?.enabled ?? inheritedEnabled;
  if (!enabled && !options.includeDisabled) return undefined;
  if (
    template.presentWith &&
    !isLibrarySampleSlot(
      owner.id,
      instancePath,
      template.presentWith,
      reader.library,
    )
  ) {
    options.trackPresenceOwner?.(owner.id);
    if (
      !presentWithGiven(
        reader,
        owner,
        instancePath,
        scope.path,
        template.presentWith,
      )
    )
      return undefined;
  }
  return {
    target: {
      kind: "descendant",
      ownerId: owner.id,
      address: { instances, templatePath: scope.path },
    },
    sourceId: templateId,
    instancePath,
    definitionId: template.definitionId,
    identity: identityOf(instancePath, templateId),
    scope,
    ...(options.includeDisabled ? { inheritedEnabled } : {}),
    ...(enabled ? {} : { disabled: true }),
  };
}

/** The children a collapsed composite root shows in its instance's place. */
function collapsedRootChildren(
  reader: CatalogReader,
  scope: PositionScope,
  instancePath: readonly (NodeId | TemplateId)[],
  options: ChildPositionOptions,
): CatalogPosition[] {
  const root = templatePosition(reader, scope, instancePath);
  if (!root) return [];
  // A replaced root is an element of its own.
  if (root.target.kind === "node") return [root];
  return childPositions(reader, root, options);
}

/** The positions a page shows at its top level. */
export function pagePositions(
  reader: CatalogReader,
  pageId: EntryId<"page">,
): CatalogPosition[] {
  const page = reader.getEntry(pageId);
  if (page?.kind !== "page")
    throw new CatalogValidationError("PAGE_REQUIRED", pageId);
  return page.children.map((id) => ownedPosition(readNode(reader, id), [id]));
}

/**
 * The top position of a project definition's template (the definition edit view): its template
 * root, an ordinary owned node. None when the definition has no template.
 */
export function definitionPositions(
  reader: CatalogReader,
  definitionId: EntryId<"definition">,
): CatalogPosition[] {
  const definition = reader.getEntry(definitionId);
  if (definition?.kind !== "definition")
    throw new CatalogValidationError("DEFINITION_REQUIRED", definitionId);
  const rootId = definition.templateRootId;
  return rootId ? [ownedPosition(readNode(reader, rootId), [rootId])] : [];
}

/** The top position of one owned node (a derived view's root). */
export function nodePosition(
  reader: CatalogReader,
  id: NodeId,
): CatalogPosition {
  return ownedPosition(readNode(reader, id), [id]);
}

/** The positions one position shows as its children (one level). */
export function childPositions(
  reader: CatalogReader,
  position: CatalogPosition,
  options: ChildPositionOptions = {},
): CatalogPosition[] {
  const { instancePath } = position;
  if (!position.scope) {
    const owned = readNode(reader, position.sourceId);
    const node = reader.viewNodes?.get(owned.id)?.(owned) ?? owned;
    const rootId = templateRootOf(reader, node.definitionId);
    return [
      ...(rootId
        ? collapsedRootChildren(
            reader,
            { owner: node.id, path: [rootId] },
            instancePath,
            options,
          )
        : []),
      ...node.children
        .map((id) => readNode(reader, id))
        .filter((child) => ownedPresentWithGiven(reader, child, options))
        .map((child) => ownedPosition(child, [...instancePath, child.id])),
    ];
  }
  const { scope } = position;
  const templateId = scope.path[scope.path.length - 1];
  const owner = readNode(reader, scope.owner);
  const { change, inner } = positionOverride(
    reader,
    owner,
    instancePath,
    scope.path,
  );
  const keptChildren =
    change?.kind === "fillSlot"
      ? readTemplate(reader, templateId).children.flatMap((id) => {
          if (!catalogOriginKeepsChild(reader.library, templateId, id))
            return [];
          const control = templatePosition(
            reader,
            { ...scope, path: [...scope.path, id] },
            instancePath,
            options,
          );
          return control ? [control] : [];
        })
      : [];
  if (change?.kind === "fillSlot" && inner)
    // An inner owner's slot contents: template positions of the instance (ADR-260 Decision 11).
    return [
      ...change.childIds.flatMap((id) => {
        const child = templatePosition(
          reader,
          { owner: owner.id, path: [...inner.templatePath, id] },
          inner.instancePath,
          options,
        );
        return child ? [child] : [];
      }),
      ...keptChildren,
    ];
  if (change?.kind === "fillSlot")
    return [
      ...change.childIds
        .map((id) => readNode(reader, id))
        .filter((child) => ownedPresentWithGiven(reader, child, options))
        .map((child) => ownedPosition(child, [...instancePath, child.id])),
      ...keptChildren,
    ];
  const template = readTemplate(reader, templateId);
  const nestedRoot = templateRootOf(reader, template.definitionId);
  const nestedPath = [...instancePath, templateId];
  // A slot position the enclosing template node fills (`slotFills`) shows that node's children.
  const libraryFill =
    scope.fills && sameIds(scope.fills.instances, instancePath)
      ? scope.fills.fills.find((item) => sameIds(item.templatePath, scope.path))
      : undefined;
  const slotFills = template.slotFills ?? [];
  const filledIds = new Set<TemplateId>(
    slotFills.flatMap((fill) => fill.childIds),
  );
  const templateChildren = (
    ids: readonly TemplateId[],
    at: PositionScope,
    atInstancePath: readonly (NodeId | TemplateId)[],
  ) =>
    ids.flatMap((childId) => {
      const child = templatePosition(
        reader,
        { ...at, path: [...at.path, childId] },
        atInstancePath,
        options,
      );
      return child ? [child] : [];
    });
  return [
    ...(nestedRoot
      ? collapsedRootChildren(
          reader,
          {
            owner: scope.owner,
            path: [nestedRoot],
            ...(template.descendantPatches
              ? {
                  patches: {
                    instances: nestedPath,
                    patches: template.descendantPatches,
                  },
                }
              : {}),
            ...(slotFills.length
              ? {
                  fills: {
                    instances: nestedPath,
                    fills: slotFills.map((fill) => ({
                      templatePath: fill.templatePath,
                      childIds: fill.childIds,
                      scope,
                      instancePath,
                    })),
                  },
                }
              : {}),
          },
          nestedPath,
          options,
        )
      : []),
    ...(libraryFill
      ? templateChildren(
          libraryFill.childIds,
          libraryFill.scope,
          libraryFill.instancePath,
        )
      : templateChildren(
          template.children.filter((childId) => !filledIds.has(childId)),
          scope,
          instancePath,
        )),
  ];
}

/**
 * Whether an edit target still addresses a shown element: an owned node that exists, or a
 * template position whose owner exists, whose address resolves and which no switched-off
 * position on its path hides (a replaced position is its replacement, so it is gone).
 */
export function targetExists(
  reader: CatalogReader,
  target: EditTarget,
): boolean {
  if (target.kind === "node")
    return reader.getEntry(target.id)?.kind === "node";
  const owner = reader.getEntry(target.ownerId);
  if (owner?.kind !== "node") return false;
  const { instances, templatePath } = target.address;
  try {
    validateInstanceAddress(
      owner,
      target.address,
      reader.getEntry.bind(reader),
      reader.library,
    );
    const step = instances[instances.length - 1];
    const enclosing =
      instances.length > 1 && step.startsWith("lib:")
        ? readTemplate(reader, step as TemplateId).descendantPatches
        : undefined;
    for (let depth = 1; depth <= templatePath.length; depth++) {
      const position = templatePosition(
        reader,
        {
          owner: owner.id,
          path: templatePath.slice(0, depth),
          ...(enclosing ? { patches: { instances, patches: enclosing } } : {}),
        },
        instances,
      );
      if (!position || position.target.kind === "node") return false;
    }
    return true;
  } catch (error) {
    if (error instanceof CatalogValidationError) return false;
    throw error;
  }
}
