import { isRowContentKey } from "../../../../../packages/shared/src/catalog/document/rowSampleContent";
import type {
  CatalogLibrary,
  CatalogReader,
  LibraryTemplateId,
  LibraryDefinitionId,
} from "../../../../../packages/shared/src/catalog/document/types";
import { catalogFieldOfInput } from "../../../../../packages/shared/src/catalog/runtime/presence";
import type { CatalogConsumerNode } from "./compositionRoot";

/** A template text that is one binding and nothing else: `{title}`. */
const WHOLE_BINDING = /^\{(\w+)\}$/;

/** Template id → its parent template id, per library (the trees the origins' templates form). */
const templateParents = new WeakMap<CatalogLibrary, Map<string, string>>();
/** Template root id → the names its origin accepts (the bindings its templates may read). */
const originAccepts = new WeakMap<CatalogLibrary, Map<string, Set<string>>>();

function acceptsOf(library: CatalogLibrary, root: string): Set<string> {
  let byRoot = originAccepts.get(library);
  if (!byRoot) {
    byRoot = new Map();
    for (const definition of library.definitions.values())
      if ("templateRootId" in definition && definition.templateRootId)
        byRoot.set(
          definition.templateRootId,
          new Set(Object.keys(definition.accepts)),
        );
    originAccepts.set(library, byRoot);
  }
  return byRoot.get(root) ?? new Set();
}

function templateRoot(library: CatalogLibrary, id: string): string {
  let parents = templateParents.get(library);
  if (!parents) {
    parents = new Map();
    for (const template of library.templates.values()) {
      for (const child of template.children) parents.set(child, template.id);
      for (const fill of template.slotFills ?? [])
        for (const child of fill.childIds) parents.set(child, template.id);
    }
    templateParents.set(library, parents);
  }
  let current = id;
  for (let parent = parents.get(current); parent; parent = parents.get(current))
    current = parent;
  return current;
}

/** Where a bound text is written: the record whose prop the template binds it to. */
export interface CatalogTextBinding {
  readonly source: CatalogConsumerNode;
  readonly prop: string;
}

/**
 * ADR-254 Decision 5: the prop a drawn record's text is bound to. A template position whose text is
 * `{name}` (a Card's title `{title}`, a field's Label `{label}`) shows the `name` prop of the
 * instance that unfolds the template — that prop is the text's one source; the position's own text
 * would hide it. Followed outward while the source's prop is itself bound (an instance inside
 * another origin's template). `undefined` = the text is the record's own (a free text, a Dialog's
 * title, a Text the author put in a slot).
 */
export function catalogTextBinding(
  library: CatalogLibrary,
  records: ReadonlyMap<string, CatalogConsumerNode>,
  record: CatalogConsumerNode,
  key: string,
): CatalogTextBinding | undefined {
  let found: CatalogTextBinding | undefined;
  let current = record;
  let currentKey = key;
  // A field's Input is controlled through RAC context, not a template `{value}` prop.
  // Its Canvas value channel must write the same owner rather than a child override.
  if (record.bindingId === "input" && key === "value") {
    const owner = catalogFieldOfInput(
      record,
      (id) => records.get(id),
      (node) =>
        node.ruleId ??
        library.definitions.get(node.definitionId as LibraryDefinitionId)
          ?.name ??
        "",
    );
    if (owner?.bindingId === "textarea" || owner?.bindingId === "colorfield") {
      found = { source: owner, prop: "value" };
      current = owner;
      currentKey = "value";
    }
  }
  // (Bounded: each step moves to an ancestor.)
  for (let depth = 0; depth < 16; depth++) {
    const template = library.templates.get(
      current.sourceId as LibraryTemplateId,
    );
    const written = template?.props[currentKey];
    const match =
      typeof written === "string" ? WHOLE_BINDING.exec(written) : null;
    if (!template || !match) break;
    const root = templateRoot(library, template.id);
    let owner = records.get(current.parentId);
    while (
      owner &&
      owner.sourceId !== root &&
      !owner.collapsedSourceIds?.includes(root)
    )
      owner = records.get(owner.parentId);
    // (The origin does not take the name: the template shows it as written — not bound. The
    // value lives on the instance, not on its drawn record: a Card's record is its `Card` root.)
    if (!owner || !acceptsOf(library, root).has(match[1])) break;
    found = { source: owner, prop: match[1] };
    current = owner;
    currentKey = match[1];
  }
  return found;
}

/**
 * Whether a drawn text is a connected item's row (a crumb's page name, an option's field): a literal typed over
 * it is only the item's sample, which the rows replace (`withoutSampleContent`) — nothing would change. The text
 * is the item's own prop (`binding`), or a position in the item that shows other words than the document holds
 * there. A text the author put in the item (it shows what is written) is its own.
 */
export function catalogTextFromRow(
  graph: Pick<CatalogReader, "library" | "getEntry">,
  records: ReadonlyMap<string, CatalogConsumerNode>,
  record: CatalogConsumerNode | undefined,
  key: string,
  binding: CatalogTextBinding | undefined,
): boolean {
  if (!record) return false;
  if (binding)
    return (
      binding.source.rowIndex !== undefined && isRowContentKey(binding.prop)
    );
  if (!isRowContentKey(key)) return false;
  let item: CatalogConsumerNode | undefined = record;
  while (item && item.rowIndex === undefined) item = records.get(item.parentId);
  if (!item) return false;
  const entry = graph.getEntry(record.sourceId);
  const write = entry?.kind === "node" ? entry.props[key] : undefined;
  const written = write
    ? write.kind === "set"
      ? write.value
      : undefined
    : graph.library.templates.get(record.sourceId as LibraryTemplateId)?.props[
        key
      ];
  return (
    typeof written === "string" &&
    // (A `{field}` the author wrote is theirs to replace; an origin's `{label}` is the row's place.)
    !(write && written.includes("{")) &&
    written !== record.props[key]
  );
}

/**
 * 2026-10-14 (사용자 「radioGroup, checkbox Group 선택영역의 빈공간에 더블클릭했을때 전체영역으로 label편집창」):
 * whether a record's `key` text is drawn by a node inside it — a field's · group's `label` is its
 * Label part's `{label}` (`catalogTextBinding`), not text the record paints itself. A double click on
 * the record's own area (not on that part) then edits nothing: the old rule opened the editor over
 * the whole group box.
 */
export function catalogTextDrawnInside(
  library: CatalogLibrary,
  records: ReadonlyMap<string, CatalogConsumerNode>,
  record: CatalogConsumerNode,
  key: string,
  textKeyOf: (record: CatalogConsumerNode) => string | undefined,
): boolean {
  const visit = (ids: readonly string[]): boolean =>
    ids.some((id) => {
      const child = records.get(id);
      if (!child) return false;
      const childKey = textKeyOf(child);
      const bound =
        childKey && catalogTextBinding(library, records, child, childKey);
      return (
        (!!bound && bound.source.id === record.id && bound.prop === key) ||
        visit(child.children)
      );
    });
  return visit(record.children);
}

/**
 * The Canvas double click's "has its own text" test (`resolveCatalogTextEditRecord`): a text key,
 * and not one a part inside draws (`catalogTextDrawnInside`).
 */
export function catalogHasOwnText(
  library: CatalogLibrary,
  records: ReadonlyMap<string, CatalogConsumerNode>,
  id: string,
  textKeyOf: (record: CatalogConsumerNode | undefined) => string | undefined,
): boolean {
  const record = records.get(id);
  const key = textKeyOf(record);
  return (
    !!key && !catalogTextDrawnInside(library, records, record!, key, textKeyOf)
  );
}
