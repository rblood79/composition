import { GANTT_VIEW_ID, GANTT_NAV_TEMPLATE } from "../document/ganttIdentity";
import type {
  CatalogEntry,
  CatalogLibrary,
  DefinitionId,
  InstanceAddress,
  LibraryTemplateId,
  NodeEntry,
  TemplateId,
} from "../document/types";
import { CatalogValidationError } from "../document/validation";
import { nodeOwnedChildren } from "./templateOwners";

export interface AddressTarget {
  id: TemplateId;
  definitionId: DefinitionId;
  slot?: { name: string; required: boolean };
}
type Lookup = (id: string) => CatalogEntry | undefined;

/** Follows IDs, never names or slash-string descendant keys. */
export function validateInstanceAddress(
  root: NodeEntry,
  address: InstanceAddress,
  get: Lookup,
  library: CatalogLibrary,
): AddressTarget {
  if (address.instances[0] !== root.id)
    throw new CatalogValidationError("INSTANCE_ROOT_MISMATCH", root.id);
  const readTemplate = (
    id: TemplateId,
  ): AddressTarget & { children: readonly TemplateId[] } => {
    if (id.startsWith("lib:")) {
      const node = library.templates.get(id as LibraryTemplateId);
      if (!node) throw new CatalogValidationError("DANGLING_TEMPLATE", id);
      return node;
    }
    const node = get(id);
    if (node?.kind !== "node")
      throw new CatalogValidationError("DANGLING_TEMPLATE", id);
    // ADR-260 Decision 11: a project template node's slot contents and replacements are positions
    // of the template it sits in (the steps follow its owned children).
    return { ...node, children: nodeOwnedChildren(node) };
  };
  const getRoot = (definitionId: DefinitionId): TemplateId => {
    const definition = definitionId.startsWith("lib:")
      ? library.definitions.get(definitionId as `lib:definition:${string}`)
      : get(definitionId);
    if (
      !definition ||
      ("kind" in definition && definition.kind !== "definition") ||
      definition.mode !== "composite" ||
      !definition.templateRootId
    )
      throw new CatalogValidationError("INSTANCE_NOT_COMPOSITE", definitionId);
    return definition.templateRootId;
  };
  const findInside = (
    rootId: TemplateId,
    sought: TemplateId,
  ): (AddressTarget & { children: readonly TemplateId[] }) | null => {
    const stack = [rootId];
    const seen = new Set<TemplateId>();
    while (stack.length) {
      const id = stack.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      const node = readTemplate(id);
      if (id === sought) return node;
      stack.push(...node.children);
    }
    return null;
  };
  // The original standalone Gantt owns its table and its projected navigation template.
  let rootId = getRoot(root.definitionId);
  if (
    root.definitionId === GANTT_VIEW_ID &&
    (address.templatePath[0] === GANTT_NAV_TEMPLATE ||
      (address.instances[1] &&
        findInside(GANTT_NAV_TEMPLATE, address.instances[1])))
  ) {
    rootId = GANTT_NAV_TEMPLATE;
  }
  for (const nestedId of address.instances.slice(1)) {
    const nested = findInside(rootId, nestedId);
    if (!nested)
      throw new CatalogValidationError("INSTANCE_STEP_NOT_OWNED", nestedId);
    rootId = getRoot(nested.definitionId); // nested step must itself be composite
  }
  const [first, ...rest] = address.templatePath;
  if (first !== rootId)
    throw new CatalogValidationError("TEMPLATE_ROOT_MISMATCH", first);
  let current = readTemplate(first);
  for (const id of rest) {
    if (!current.children.includes(id))
      throw new CatalogValidationError("TEMPLATE_STEP_NOT_OWNED", id);
    current = readTemplate(id);
  }
  return current;
}
