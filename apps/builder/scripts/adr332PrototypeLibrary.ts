import { buildCatalogLibrary } from "../../../packages/shared/src/catalog/document/library";
import type {
  CatalogLibrary,
  LibraryDefinition,
  LibraryTemplateId,
  LibraryTemplateNode,
} from "../../../packages/shared/src/catalog/document/types";

const rootId = (name: string): LibraryTemplateId =>
  `lib:template:component-${name}`;
export const eventEditorDefinition: LibraryDefinition = {
  id: "lib:definition:origin-event-editor",
  name: "Event editor",
  mode: "composite",
  templateRootId: rootId("event-editor"),
  accepts: {},
  defaults: {},
  visual: {},
  stateRules: {},
};
const edit = "timelineColumn",
  filter = "filterColumn";

// G0 P4 전용 Library. 두 표가 같은 원본 부품을 참조하며 노드 주소는 각 instance에 속한다.
export function dialogPrototypeTemplates(
  source: readonly LibraryTemplateNode[],
): LibraryTemplateNode[] {
  const templates = new Map(source.map((node) => [node.id, node]));
  function add(
    id: LibraryTemplateId,
    definition: string,
    children: LibraryTemplateId[] = [],
    presentWith?: string,
  ) {
    templates.set(id, {
      id,
      definitionId: `lib:definition:${definition}`,
      props: {},
      visual: {},
      children,
      ...(presentWith ? { presentWith } : {}),
    });
    return id;
  }
  function append(parent: LibraryTemplateId, ...children: LibraryTemplateId[]) {
    const node = templates.get(parent)!;
    templates.set(parent, {
      ...node,
      children: [...new Set([...node.children, ...children])],
    });
  }
  for (const type of ["gantt", "table"]) {
    const root = rootId(type);
    const id = (name: string): LibraryTemplateId => `${root}__${name}`;
    const part = (
      name: string,
      definition: string,
      children: string[] = [],
      presentWith?: string,
    ) => add(id(name), definition, children.map(id), presentWith);
    if (!templates.has(id("task-editor"))) {
      part("task-editor", "type-Modal", ["edit-dialog"], edit);
      part("edit-dialog", "type-Dialog", ["edit-form"]);
      part("edit-form", "type-Form", [
        "title",
        "period",
        "progress",
        "color",
        "save",
      ]);
      part("title", "origin-component-textfield");
      part("period", "origin-component-daterangepicker");
      part("progress", "origin-component-numberfield");
      part("color", "origin-component-colorswatchpicker");
      part("save", "origin-component-button");
    }
    if (!templates.has(id("column-filter"))) {
      part("column-filter", "type-Popover", ["filter-dialog"], filter);
      part("filter-dialog", "type-Dialog", ["filter-form"]);
      part("filter-form", "type-Form", ["op", "from", "to", "apply"]);
      part("op", "origin-component-select");
      part("from", "origin-component-textfield");
      part("to", "origin-component-textfield");
      part("apply", "origin-component-button");
    }
    append(root, id("task-editor"), id("column-filter"));
  }
  function attach(
    parent: LibraryTemplateId,
    suffix: string,
    definition: string,
  ) {
    const child = add(`${parent}__${suffix}`, definition);
    append(parent, child);
    return child;
  }
  if (!templates.has(rootId("event-editor"))) {
    attach(rootId("eventcalendar"), "event-dialog", "origin-event-editor");
    const modal = add(rootId("event-editor"), "type-Modal");
    const dialog = attach(modal, "body", "type-Dialog");
    attach(dialog, "title", "origin-component-textfield");
  }
  const nav = "lib:template:gantt-nav";
  const navRoot = templates.get(nav)!;
  if (templates.has(`${nav}__create`)) return [...templates.values()];
  const button = `${nav}__addTask` as const;
  const trigger = add(`${nav}__create`, "type-DialogTrigger", [button]);
  templates.set(nav, {
    ...navRoot,
    children: navRoot.children.map((id) => (id === button ? trigger : id)),
  });
  const addDialog = attach(
    attach(trigger, "modal", "type-Modal"),
    "body",
    "type-Dialog",
  );
  attach(addDialog, "name", "origin-component-textfield");
  return [...templates.values()];
}

export function dialogPrototypeLibrary(
  library: CatalogLibrary,
  assemble: typeof dialogPrototypeTemplates = dialogPrototypeTemplates,
  definition = eventEditorDefinition,
): CatalogLibrary {
  return buildCatalogLibrary({
    revision: library.revision + "-adr332",
    contractVersion: library.contractVersion,
    definitions: library.definitions.has(definition.id)
      ? [...library.definitions.values()]
      : [...library.definitions.values(), definition],
    templates: assemble([...library.templates.values()]),
    tokens: [...library.tokens.values()],
    rules: Object.fromEntries(library.rules),
    bindingIds: [...library.execution.bindingIds],
    triggerIds: [...library.execution.triggerIds],
    capabilityIds: [...library.execution.capabilityIds],
    actionOpCodes: [...library.execution.actionOpCodes],
  });
}
